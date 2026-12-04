import { useEffect, useMemo, useRef } from 'react';
import type { ViewProps } from '../types';
import { phantomAt, radon, rampKernel, filterProjection, backProject, poisson } from '../../engines/ct';
import { RNG } from '../../engines/ising';
import { MAPS } from '../../lib/color';
import { useBox, sizeCanvas } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts } from '../../ui/controls';
import { useSim, useOnReset, useTicker, useExport, useRun } from '../../ui/run';
import { themeColors } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { fix } from '../../lib/format';
import { buildCSV } from '../../lib/host';

const NI = 200, ND = 256, T = 1.05;
const TAU = (2 * T) / (ND - 1);

function toCanvas(vals: Float64Array, w: number, h: number, lo: number, hi: number, lut: Uint8Array) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!; const im = g.createImageData(w, h);
  for (let k = 0; k < w * h; k++) { const t = Math.max(0, Math.min(1, (vals[k] - lo) / (hi - lo))); const q = Math.round(t * 255) * 4; im.data[4 * k] = lut[q]; im.data[4 * k + 1] = lut[q + 1]; im.data[4 * k + 2] = lut[q + 2]; im.data[4 * k + 3] = 255; }
  g.putImageData(im, 0, 0); return c;
}
const GRAY = (() => { const l = new Uint8Array(256 * 4); for (let i = 0; i < 256; i++) { const v = Math.round(255 * Math.pow(i / 255, 0.9)); l.set([v, v, v * 0.98, 255], 4 * i); } return l; })();

export default function CTView({ p, meta }: ViewProps) {
  const run = useRun();
  const [boxRef, box] = useBox<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);
  const truth = useMemo(() => { const a = new Float64Array(NI * NI); for (let j = 0; j < NI; j++) for (let i = 0; i < NI; i++) a[j * NI + i] = phantomAt((2 * (i + 0.5)) / NI - 1, 1 - (2 * (j + 0.5)) / NI); return a; }, []);
  const truthImg = useMemo(() => toCanvas(truth, NI, NI, 0, 0.4, GRAY), [truth]);
  const st = useRef({ k: 0, img: new Float64Array(NI * NI), sino: new Float64Array(p.angles * ND), rng: new RNG(5) });
  useTicker(6);

  const restart = () => { st.current = { k: 0, img: new Float64Array(NI * NI), sino: new Float64Array(p.angles * ND), rng: new RNG(5) }; };
  useEffect(restart, [p.angles, p.filter, p.photons, p.mu]);
  useOnReset(restart);
  const kern = useMemo(() => (p.filter === 'none' ? null : rampKernel(ND, TAU, p.filter === 'shepp')), [p.filter]);

  useSim({
    perFrame: 1,
    step: (n) => {
      const S = st.current;
      const per = Math.max(1, Math.round(p.angles / 90));
      for (let s = 0; s < n * per && S.k < p.angles; s++) {
        const th = (Math.PI * S.k) / p.angles;
        const proj = new Float64Array(ND);
        for (let d = 0; d < ND; d++) {
          let v = radon(-T + d * TAU, th);
          if (p.photons !== 'inf') { const I0 = +p.photons; const cnt = poisson(I0 * Math.exp(-p.mu * v), () => S.rng.next()); v = -Math.log(Math.max(cnt, 0.5) / I0) / p.mu; }
          proj[d] = v; S.sino[S.k * ND + d] = v;
        }
        const q = kern ? filterProjection(proj, kern, TAU) : proj;
        backProject(S.img, NI, q, -T, TAU, th, kern ? Math.PI / p.angles : 1 / p.angles);
        S.k++;
      }
      if (S.k >= p.angles) run.stop('scan complete');
    },
    draw: () => draw(),
  });

  function draw() {
    const g = sizeCanvas(cv.current, box.w, box.h, box.dpr);
    if (!g || box.w < 10) return;
    const col = themeColors(cv.current!);
    g.clearRect(0, 0, box.w, box.h);
    const S = st.current;
    const wide = box.w > 800;
    const side = wide ? Math.min((box.w - 100) / 3, box.h - 120) : Math.min(box.w - 40, (box.h - 160) / 2);
    const y0 = 70;
    const xs = wide ? [30, 50 + side, 70 + 2 * side] : [(box.w - side) / 2, (box.w - side) / 2, (box.w - side) / 2];
    const ys = wide ? [y0, y0, y0] : [y0, y0 + side + 40, y0 + side + 40];
    g.font = `12px ${col.ui}`; g.fillStyle = col.ink2; g.textAlign = 'left';
    g.imageSmoothingEnabled = true;
    if (wide) { g.drawImage(truthImg, xs[0], ys[0], side, side); g.fillText('Phantom (the truth)', xs[0], ys[0] - 10); }
    // sinogram so far
    let smax = 0.5; for (let i = 0; i < S.k * ND; i++) if (S.sino[i] > smax) smax = S.sino[i];
    const sinoImg = toCanvas(S.sino, ND, p.angles, 0, smax, MAPS.incandescent);
    g.drawImage(sinoImg, xs[1], ys[1], side, side);
    if (!col.quiet) g.fillText(`Sinogram: ${S.k} of ${p.angles} angles`, xs[1], ys[1] - 10);
    g.strokeStyle = col.rule; g.strokeRect(xs[1] - 0.5, ys[1] - 0.5, side + 1, side + 1);
    // reconstruction (scale by fraction acquired for plain back projection)
    const recon = S.k ? Float64Array.from(S.img, (v) => (v * p.angles) / S.k) : S.img;
    let hi = 0.4; if (!kern) { hi = 1e-9; for (const v of recon) if (v > hi) hi = v; }
    g.drawImage(toCanvas(recon, NI, NI, 0, hi, GRAY), xs[2], ys[2], side, side);
    g.fillText(kern ? 'Filtered back projection' : 'Plain back projection (auto contrast)', xs[2], ys[2] - 10);
    g.strokeRect(xs[2] - 0.5, ys[2] - 0.5, side + 1, side + 1);
    // scanner angle indicator on the phantom
    if (wide && S.k < p.angles) {
      const th = (Math.PI * S.k) / p.angles, cx = xs[0] + side / 2, cy = ys[0] + side / 2;
      g.strokeStyle = col.sodium; g.globalAlpha = 0.6;
      for (let d = -6; d <= 6; d++) { const t = (d / 6) * side * 0.5; const ox = cx + t * Math.cos(th), oy = cy - t * Math.sin(th); g.beginPath(); g.moveTo(ox - Math.sin(th) * side * 0.5, oy - Math.cos(th) * side * 0.5); g.lineTo(ox + Math.sin(th) * side * 0.5, oy + Math.cos(th) * side * 0.5); g.stroke(); }
      g.globalAlpha = 1;
    }
  }

  const S = st.current;
  const recon = S.k ? Float64Array.from(S.img, (v) => (v * p.angles) / S.k) : S.img;
  const rmse = (() => { if (!kern || !S.k) return NaN; let s = 0, n = 0; for (let j = 0; j < NI; j++) for (let i = 0; i < NI; i++) { const x = (2 * (i + 0.5)) / NI - 1, y = 1 - (2 * (j + 0.5)) / NI; if ((x * x) / 0.6 + (y * y) / 0.8 > 1) continue; s += (recon[j * NI + i] - truth[j * NI + i]) ** 2; n++; } return Math.sqrt(s / n); })();
  const row = Math.floor(NI * 0.5 + 0.0184 * NI * 0.5 + NI * 0.05);
  const xs = Array.from({ length: NI }, (_, i) => (2 * (i + 0.5)) / NI - 1);

  useExport(() => (!S.k ? null : {
    filename: `qphy-ct-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, scan: `${S.k} of ${p.angles} angles, ${ND} detector bins`, filter: p.filter, photons_per_ray: p.photons, profile: `image row ${row}`, exported: new Date().toISOString() },
      [{ name: 'x' }, { name: 'phantom' }, { name: 'reconstruction' }], xs.map((x, i) => [x, truth[row * NI + i], recon[row * NI + i]])),
  }));

  return (
    <StudyLayout
      stageLabel="Phantom, growing sinogram and reconstruction."
      stage={<div ref={boxRef} className="stage-fill"><canvas ref={cv} className="layer" style={{ width: box.w, height: box.h }} role="img" aria-label={`CT scan with ${S.k} of ${p.angles} projections.`} /></div>}
      instruments={
        <Plot get={() => { const s2 = st.current; const r2 = s2.k ? Float64Array.from({ length: NI }, (_, i) => (s2.img[row * NI + i] * p.angles) / s2.k) : new Float64Array(NI); return { series: [
          { name: 'phantom', color: 'var(--ink-3)', x: xs, y: Array.from({ length: NI }, (_, i) => truth[row * NI + i]), dash: [4, 3] },
          { name: 'reconstruction', color: 'var(--sodium)', x: xs, y: kern ? r2 : r2.map((v) => v / Math.max(1e-9, ...Array.from(r2)) * 0.4) },
        ] }; }} data={{ series: [{ name: 'phantom', color: 'var(--ink-3)', y: [], dash: [4, 3] }, { name: 'reconstruction', color: 'var(--sodium)', y: [] }] }}
          xLabel="x (phantom units)" yLabel="attenuation (relative)" y={[-0.1, 1.1]} height={150} title="Profile through the middle of the slice" />
      }
      readouts={
        <Readouts items={[
          { label: 'Angles acquired', value: `${S.k} of ${p.angles}` },
          { label: 'RMS error inside the head', value: Number.isFinite(rmse) ? fix(rmse, 4) : kern ? 'collecting' : 'n/a for plain back projection', note: 'phantom contrast range is 1' },
          { label: 'Detector spacing', value: fix(TAU, 4), unit: 'phantom units' },
          { label: 'Photon noise', value: p.photons === 'inf' ? 'none' : `Poisson, I₀ = ${(+p.photons).toLocaleString('en')}` },
        ]} />
      }
    />
  );
}
