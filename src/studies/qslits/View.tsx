import { useEffect, useRef, useState } from 'react';
import type { ViewProps } from '../types';
import { GPU } from '../../gl/gpu';
import { GPUQuantum2D } from '../../gl/quantum2d';
import { packet2D, visscherMaxDt, ALPHA, HBAR, type Q2Grid } from '../../engines/quantum2d';
import { useBox, sizeCanvas, StageNote } from '../../ui/bits';
import { StudyLayout, useStudy } from '../../ui/StudyLayout';
import { Readouts, Btn } from '../../ui/controls';
import { useSim, useOnReset, useTicker, useExport, useRun } from '../../ui/run';
import { fitRect, themeColors } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { fix, fmt } from '../../lib/format';
import { buildCSV } from '../../lib/host';

const W = 512, H = 384, DX = 0.05;
const XB = 8, TB = 0.3, XS = 22, LAYER = 2;
const DT = 0.75 * visscherMaxDt(DX, 0);

export function buildQ2(p: any): Q2Grid {
  const n = W * H;
  const g: Q2Grid = { W, H, dx: DX, dt: DT, V: new Float32Array(n), wall: new Uint8Array(n), damp: new Float32Array(n).fill(1) };
  const yc = (H * DX) / 2;
  const open = (y: number) => {
    const up = Math.abs(y - (yc + p.d / 2)) < p.a / 2, lo = Math.abs(y - (yc - p.d / 2)) < p.a / 2;
    return p.slits === 'double' ? up || lo : p.slits === 'upper' ? up : p.slits === 'lower' ? lo : true;
  };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i, x = (i + 0.5) * DX, y = (j + 0.5) * DX;
    if (p.slits !== 'none' && x >= XB && x < XB + TB && !open(y)) g.wall[k] = 1;
    const dEdge = Math.min(x, y, W * DX - x, H * DX - y);
    const Wabs = dEdge < LAYER ? 2.5 * ((LAYER - dEdge) / LAYER) ** 2 : 0;
    g.damp[k] = Math.exp((-Wabs * DT) / HBAR);
  }
  return g;
}

export default function QSlitsView({ p, set, meta }: ViewProps) {
  const run = useRun();
  const [boxRef, box] = useBox<HTMLDivElement>();
  const glRef = useRef<HTMLCanvasElement>(null);
  const ovRef = useRef<HTMLCanvasElement>(null);
  const sim = useRef<GPUQuantum2D | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const arrive = useRef(new Float64Array(H));
  const dots = useRef<number[]>([]);
  const total = useRef({ arrived: 0, gridNorm: 1, frame: 0 });
  const [ref, setRef] = useState<Float64Array | null>(null);
  useTicker(6);

  const k0 = Math.sqrt(p.E0 / ALPHA);
  const vg = (2 * ALPHA * k0) / HBAR; // nm/fs

  const watchRef = useRef(false);
  watchRef.current = useStudy().mode === 'watch';
  const runs = useRef(1);
  const peak = useRef(0);
  const restart = () => {
    const s = sim.current;
    if (!s) return;
    runs.current = 1;
    const g = buildQ2(p);
    s.setMedium(g);
    const { R, I } = packet2D(g, 4, (H * DX) / 2, 1.2, p.sy, k0, p.E0);
    s.load(R, I);
    arrive.current = new Float64Array(H);
    dots.current = [];
    total.current = { arrived: 0, gridNorm: 1, frame: 0 };
  };

  useEffect(() => {
    const r = GPU.create(glRef.current!);
    if (typeof r === 'string') { setErr(r); return; }
    sim.current = new GPUQuantum2D(r, buildQ2(p));
    restart();
    return () => { sim.current = null; r.dispose(); };
  }, []);
  useEffect(restart, [p.slits, p.a, p.d, p.E0, p.sy]);
  useOnReset(restart);

  const stripW = box.w < 600 ? 44 : 84;
  const rect = fitRect(box.w - stripW - 18, box.h, W / H, box.w < 600 ? 8 : 22, box.w < 600 ? 40 : 48);

  useSim({
    perFrame: 40,
    step: (n) => {
      const s = sim.current;
      if (!s) return;
      s.step(n);
      const col = s.column(Math.round(XS / DX));
      const dtF = n * DT;
      const inc = new Float64Array(H);
      let sum = 0;
      for (let j = 0; j < H; j++) { const d = col[4 * j] ** 2 + col[4 * j + 1] ** 2; inc[j] = d * vg * dtF * DX; sum += inc[j]; arrive.current[j] += inc[j]; }
      total.current.arrived += sum;
      // detections: expected number = rate × arrived probability this frame
      const expect = p.rate * sum;
      let nNew = Math.floor(expect) + (Math.random() < expect - Math.floor(expect) ? 1 : 0);
      while (nNew-- > 0 && sum > 0) {
        let u = Math.random() * sum, j = 0;
        while (j < H - 1 && u > inc[j]) { u -= inc[j]; j++; }
        dots.current.push((j + Math.random()) * DX, Math.random());
      }
      if (++total.current.frame % 20 === 0) {
        const all = s.readAll();
        let nrm = 0, mx = 0;
        for (let k = 0; k < W * H; k++) { const d = all[4 * k] ** 2 + all[4 * k + 1] ** 2; nrm += d; if (d > mx) mx = d; }
        peak.current = mx;
        total.current.gridNorm = nrm * DX * DX;
        if (total.current.gridNorm < 0.01 && s.t > 5) {
          // Watch mode repeats the experiment, one electron after another, and keeps every detection,
          // as in the single-electron experiments; the lab stops after one run so its measurements refer to it.
          if (watchRef.current) { const { R, I } = packet2D(buildQ2(p), 4, (H * DX) / 2, 1.2, p.sy, k0, p.E0); s.load(R, I); total.current.gridNorm = 1; runs.current++; }
          else run.stop('the electron has left the grid');
        }
      }
    },
    draw: () => {
      const s = sim.current, c = glRef.current;
      if (!s || !c) return;
      const dpr = box.dpr;
      const Wd = Math.round(box.w * dpr), Hd = Math.round(box.h * dpr);
      if (c.width !== Wd || c.height !== Hd) { c.width = Wd; c.height = Hd; }
      // Watch mode: exposure follows the wave's current peak, so it stays visible as it spreads (display only)
      s.draw(p.view, watchRef.current && peak.current > 0 ? Math.max(p.gain, 2.5 / peak.current) : p.gain, [rect.x * dpr, (box.h - rect.y - rect.h) * dpr, rect.w * dpr, rect.h * dpr], [0.059, 0.086, 0.106]);
      overlay();
    },
  });

  function overlay() {
    const g = sizeCanvas(ovRef.current, box.w, box.h, box.dpr);
    if (!g) return;
    const col = themeColors(ovRef.current!);
    g.clearRect(0, 0, box.w, box.h);
    g.strokeStyle = col.rule; g.strokeRect(Math.round(rect.x) - 0.5, Math.round(rect.y) - 0.5, Math.round(rect.w) + 1, Math.round(rect.h) + 1);
    const X = (x: number) => rect.x + (x / (W * DX)) * rect.w;
    const Y = (y: number) => rect.y + rect.h - (y / (H * DX)) * rect.h;
    g.strokeStyle = col.sodium; g.setLineDash([3, 4]); g.globalAlpha = 0.8;
    g.beginPath(); g.moveTo(X(XS), rect.y); g.lineTo(X(XS), rect.y + rect.h); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    g.font = `11px ${col.ui}`; g.fillStyle = col.ink2; g.textAlign = 'center'; g.textBaseline = 'bottom';
    g.fillText('screen line', X(XS), rect.y - 4);
    g.fillText('slits', X(XB), rect.y - 4);
    // scale bar 2 nm
    const L = (2 / (W * DX)) * rect.w;
    g.strokeStyle = col.ink2; g.beginPath(); g.moveTo(rect.x + 14, rect.y + rect.h - 14); g.lineTo(rect.x + 14 + L, rect.y + rect.h - 14); g.stroke();
    g.fillText('2 nm', rect.x + 14 + L / 2, rect.y + rect.h - 18);
    // detector strip
    const sx = rect.x + rect.w + 14;
    g.fillStyle = col.ground; g.fillRect(sx, rect.y, stripW, rect.h);
    g.strokeStyle = col.rule; g.strokeRect(sx + 0.5, rect.y + 0.5, stripW - 1, rect.h - 1);
    g.fillStyle = col.sodium;
    const d = dots.current;
    for (let k = 0; k < d.length; k += 2) g.fillRect(sx + 3 + d[k + 1] * (stripW - 6), Y(d[k]) - 0.8, 1.6, 1.6);
    g.fillStyle = col.ink2; g.textAlign = 'center'; g.fillText('detections', sx + stripW / 2, rect.y - 4);
    g.textBaseline = 'top'; g.fillText(String(d.length / 2), sx + stripW / 2, rect.y + rect.h + 4);
  }

  // plot data
  const ys = Float64Array.from({ length: H }, (_, j) => (j + 0.5) * DX);
  const P = arrive.current;
  const tot = total.current.arrived || 1;
  const density = Float64Array.from(P, (v) => v / tot / DX);
  const hist = (() => {
    const bins = 64, h = new Float64Array(bins), xs = new Float64Array(bins);
    const d = dots.current, n = d.length / 2;
    for (let k = 0; k < d.length; k += 2) h[Math.min(bins - 1, Math.floor((d[k] / (H * DX)) * bins))]++;
    const bw = (H * DX) / bins;
    for (let b = 0; b < bins; b++) { xs[b] = (b + 0.5) * bw; h[b] = n ? h[b] / n / bw : 0; }
    return { xs, h };
  })();
  const lam = (2 * Math.PI) / k0;
  const Lsc = XS - XB - TB;
  const spacing = (lam * Lsc) / p.d;

  useExport(() => ({
    filename: `phy-quantum-slits-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, units: 'nm, fs, eV', barrier: `${p.slits}, a=${p.a} nm, d=${p.d} nm`, electron: `E0=${p.E0} eV, λ=${fix(lam, 4)} nm`, screen: `x = ${XS} nm`, detections: String(dots.current.length / 2), note: 'P = normalised arrival probability density; detections are samples from it', exported: new Date().toISOString() },
      [{ name: 'y', unit: 'nm' }, { name: 'P', unit: '1/nm' }], Array.from(ys, (y, j) => [y, density[j]])),
  }));

  return (
    <StudyLayout
      stageLabel="Electron wavefunction passing a double slit, with a strip of detection events on the right."
      hide={p.slits === 'none' ? ['a', 'd'] : p.slits === 'double' ? [] : ['d']}
      stage={
        <div ref={boxRef} className="stage-fill">
          <canvas ref={glRef} className="layer" style={{ width: box.w, height: box.h }} aria-hidden />
          <canvas ref={ovRef} className="layer" style={{ width: box.w, height: box.h }} role="img" aria-label={`Electron of ${p.E0} electronvolts, ${dots.current.length / 2} detections so far.`} />
          {err ? <StageNote tone="warn">{err}</StageNote> : null}
        </div>
      }
      legendLeft
      legend={p.view === 'phase' ? <div className="cbar"><div className="cbar-label">Hue: phase of ψ. Brightness: 1 − exp(−k|ψ|²), exposure k = {p.gain}</div></div> : null}
      instruments={
        <Plot data={{ series: [
          { name: 'detections (histogram)', color: 'var(--cobalt)', x: hist.xs, y: hist.h, kind: 'bars' },
          { name: 'arrival probability', color: 'var(--sodium)', x: ys, y: density },
          ...(ref ? [{ name: 'reference', color: 'var(--ink-2)', x: ys, y: ref, dash: [4, 3] }] : []),
        ] }} xLabel="y on screen (nm)" yLabel="probability density (1/nm)" x={[0, H * DX]} height={150} title="Arrivals at the screen line" />
      }
      after={<div className="row-btns" style={{ marginTop: 10 }}><Btn onClick={() => setRef(Float64Array.from(density))}>Hold pattern as reference</Btn>{ref ? <Btn onClick={() => setRef(null)}>Clear reference</Btn> : null}</div>}
      readouts={
        <Readouts items={[
          { label: 'de Broglie wavelength λ', value: fix(lam, 3), unit: 'nm' },
          { label: 'Group speed', value: fix(vg, 3), unit: 'nm/fs' },
          { label: 'Simulated time', value: fix(sim.current?.t ?? 0, 2), unit: 'fs' },
          { label: 'Probability past the screen line', value: fix(total.current.arrived, 3) },
          { label: 'Probability still on the grid', value: fix(total.current.gridNorm, 3) },
          { label: 'Fringe spacing λL/d', value: p.slits === 'double' ? fix(spacing, 2) : 'n/a', unit: p.slits === 'double' ? 'nm' : undefined, note: 'approximate: screen is not in the far field' },
          { label: 'Detections', value: String(dots.current.length / 2) },
          { label: 'Time step', value: fmt(DT, 3), unit: 'fs', note: '75 % of the stability limit' },
        ]} />
      }
    />
  );
}
