import { useEffect, useMemo, useRef } from 'react';
import type { ViewProps } from '../types';
import { stackRT, braggStack, reflectedLinear, reflectedXYZ, LAMBDAS, type Layer, type Illuminant } from '../../engines/thinfilm';
import { linearToSrgb, rgbCss, wavelengthRGB, type RGB } from '../../lib/color';
import { useBox, sizeCanvas } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts } from '../../ui/controls';
import { useExport } from '../../ui/run';
import { themeColors, localPoint } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { fix } from '../../lib/format';
import { buildCSV } from '../../lib/host';

const NH = 2.4, NL = 1.46, GLASS = 1.52, WATER = 1.33;
const DMAX = 2000, MAP_W = 150, MAP_H = 64, FILM_ROWS = 220, DOME = 120;

interface Geo { stack: (x: number) => Layer[]; ns: number; mirror: boolean }
function geometry(p: any): Geo {
  if (p.kind === 'mirror') return { stack: (l0) => braggStack(NH, NL, p.pairs, l0), ns: GLASS, mirror: true };
  const ns = p.kind === 'soap' ? 1 : p.kind === 'oil' ? WATER : GLASS;
  return { stack: (d) => [{ n: p.n1, d }], ns, mirror: false };
}
const spectrum = (st: Layer[], ns: number, th: number) => LAMBDAS.map((l) => 0.5 * (stackRT(1, st, ns, l, th, 's').R + stackRT(1, st, ns, l, th, 'p').R));
const toCss = (lin: RGB) => rgbCss(lin.map((v) => linearToSrgb(Math.min(1, Math.max(0, v)))) as RGB);
function colourOf(R: number[], ill: Illuminant, gain: number) {
  return reflectedLinear((l) => R[Math.round((l - 380) / 10)], ill, gain);
}

export default function ThinFilmView({ p, set, meta }: ViewProps) {
  const [boxRef, box] = useBox<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);
  const geo = geometry(p);
  const th = (p.theta * Math.PI) / 180;
  const probe = typeof p.probe === 'number' ? p.probe : 0.5;
  const dAt = (f: number) => p.dTop + (p.dBot - p.dTop) * f;
  // the probe: a row of the wedge, or a radius on the mirror dome (local angle asin(r))
  const probeTheta = geo.mirror ? Math.asin(Math.min(0.985, probe)) : th;
  const probeStack = geo.mirror ? geo.stack(p.l0) : geo.stack(dAt(probe));
  const R = useMemo(() => spectrum(probeStack, geo.ns, probeTheta), [p.kind, p.n1, p.dTop, p.dBot, p.pairs, p.l0, p.theta, probe]);
  const Rs = useMemo(() => LAMBDAS.map((l) => stackRT(1, probeStack, geo.ns, l, probeTheta, 's').R), [R]);
  const Rp = useMemo(() => LAMBDAS.map((l) => stackRT(1, probeStack, geo.ns, l, probeTheta, 'p').R), [R]);

  // the object: wedge rows (single film) or dome radii (mirror), linear sRGB before exposure
  const film = useMemo(() => {
    const n = geo.mirror ? DOME : FILM_ROWS, out: RGB[] = [];
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      const st = geo.mirror ? geo.stack(p.l0) : geo.stack(dAt(f));
      out.push(colourOf(spectrum(st, geo.ns, geo.mirror ? Math.asin(Math.min(0.985, f)) : th), p.illum, 1));
    }
    return out;
  }, [p.kind, p.n1, p.dTop, p.dBot, p.pairs, p.l0, p.theta, p.illum]);

  // the chart: thickness (or design wavelength) across, angle down
  const map = useMemo(() => {
    const W = geo.mirror ? 110 : MAP_W, H = geo.mirror ? 48 : MAP_H, out = new Float32Array(W * H * 3);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = geo.mirror ? 350 + ((i + 0.5) / W) * 550 : ((i + 0.5) / W) * DMAX;
      const c = colourOf(spectrum(geo.stack(x), geo.ns, (((j + 0.5) / H) * 80 * Math.PI) / 180), p.illum, 1);
      out.set(c, 3 * (j * W + i));
    }
    return { W, H, data: out };
  }, [p.kind, p.n1, p.pairs, p.illum]);

  useEffect(() => {
    const g = sizeCanvas(cv.current, box.w, box.h, box.dpr);
    if (!g || box.w < 10) return;
    const col = themeColors(cv.current!);
    g.clearRect(0, 0, box.w, box.h);
    const gain = p.exposure;
    const wide = box.w > 760;
    const top = 70, bottom = 56;
    const fw = wide ? Math.min(box.w * 0.34, (box.h - top - bottom) * 0.72) : box.w - 80;
    const fh = wide ? box.h - top - bottom : (box.h - top - bottom) * 0.5;
    const fx = wide ? 48 : 40, fy = top;
    g.font = `12px ${col.ui}`; g.textAlign = 'left';
    if (!geo.mirror) {
      // wedge film inside a wire frame
      for (let i = 0; i < FILM_ROWS; i++) { g.fillStyle = toCss(film[i].map((v) => v * gain) as RGB); g.fillRect(fx, fy + (i / FILM_ROWS) * fh, fw, fh / FILM_ROWS + 1); }
      g.strokeStyle = col.ink3; g.lineWidth = 3; g.strokeRect(fx - 2, fy - 2, fw + 4, fh + 4);
      const py = fy + probe * fh;
      g.strokeStyle = col.ink; g.lineWidth = 1; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(fx - 10, py); g.lineTo(fx + fw + 10, py); g.stroke(); g.setLineDash([]);
      g.fillStyle = col.ink2; g.fillText(`${fix(p.dTop, 0)} nm`, fx, fy - 10); g.fillText(`${fix(p.dBot, 0)} nm`, fx, fy + fh + 18);
      g.fillStyle = col.ink3; if (!col.quiet) g.fillText(box.w < 600 ? 'Film seen at θ. Tap to move the probe.' : 'Film seen at θ, dark background behind. Click to move the probe.', fx, 26);
    } else {
      // dome of multilayer seen along its axis: local angle of incidence = asin(r/R)
      const r0 = Math.min(fw, fh) / 2, cx = fx + fw / 2, cy = fy + fh / 2;
      const img = g.createImageData(Math.ceil(2 * r0), Math.ceil(2 * r0));
      for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
        const r = Math.hypot(x + 0.5 - r0, y + 0.5 - r0) / r0;
        if (r >= 1) continue;
        const c = film[Math.min(DOME - 1, Math.floor(r * DOME))], k = 4 * (y * img.width + x);
        for (let q = 0; q < 3; q++) img.data[k + q] = 255 * linearToSrgb(Math.min(1, Math.max(0, c[q] * gain)));
        img.data[k + 3] = 255;
      }
      const off = document.createElement('canvas'); off.width = img.width; off.height = img.height; off.getContext('2d')!.putImageData(img, 0, 0);
      g.drawImage(off, cx - r0, cy - r0, 2 * r0, 2 * r0);
      g.strokeStyle = col.ink; g.setLineDash([4, 3]); g.beginPath(); g.arc(cx, cy, probe * r0, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
      g.fillStyle = col.ink3; if (!col.quiet) g.fillText(box.w < 600 ? 'Domed mirror: the angle grows toward the rim.' : 'A domed (HL)ᴺ mirror seen along its axis: the angle grows toward the rim. Click to probe.', fx, 26);
    }
    // the chart
    const mx = wide ? fx + fw + 70 : fx, my = wide ? top : fy + fh + 64, mw = wide ? box.w - mx - 30 : fw, mh = wide ? Math.min(box.h - top - bottom, mw * 0.5) : box.h - my - bottom;
    if (mw > 40 && mh > 30) {
      const off = document.createElement('canvas'); off.width = map.W; off.height = map.H;
      const oc = off.getContext('2d')!, id = oc.createImageData(map.W, map.H);
      for (let k = 0; k < map.W * map.H; k++) { for (let q = 0; q < 3; q++) id.data[4 * k + q] = 255 * linearToSrgb(Math.min(1, Math.max(0, map.data[3 * k + q] * gain))); id.data[4 * k + 3] = 255; }
      oc.putImageData(id, 0, 0);
      g.imageSmoothingEnabled = true; g.drawImage(off, mx, my, mw, mh);
      g.strokeStyle = col.rule; g.lineWidth = 1; g.strokeRect(mx - 0.5, my - 0.5, mw + 1, mh + 1);
      g.fillStyle = col.ink3; g.font = `11px ${col.ui}`; g.textAlign = 'center';
      const ticks = geo.mirror ? [400, 500, 600, 700, 800, 900] : [0, 500, 1000, 1500, 2000];
      for (const t of ticks) { const x = geo.mirror ? mx + ((t - 350) / 550) * mw : mx + (t / DMAX) * mw; g.fillText(String(t), x, my + mh + 14); }
      g.fillText(geo.mirror ? 'design wavelength λ₀ (nm)' : 'film thickness (nm)', mx + mw / 2, my + mh + 30);
      g.textAlign = 'right';
      for (const a of mh < 120 ? [0, 40, 80] : [0, 20, 40, 60, 80]) g.fillText(`${a}°`, mx - 6, my + (a / 80) * mh + 4);
      g.textAlign = 'left'; g.fillStyle = col.ink2; g.fillText(geo.mirror ? 'Reflected colour against design wavelength and angle' : 'Reflected colour against thickness and angle', mx, my - 10);
      // crosshair at the probe
      const xv = geo.mirror ? p.l0 : dAt(probe), cxh = geo.mirror ? mx + ((xv - 350) / 550) * mw : mx + (xv / DMAX) * mw, cyh = my + ((probeTheta * 180) / Math.PI / 80) * mh;
      g.strokeStyle = col.ink; g.beginPath(); g.arc(cxh, cyh, 5, 0, Math.PI * 2); g.stroke();
    }
  }, [box, film, map, p.exposure, probe, p.theta, p.l0]);

  const onPick = (e: React.PointerEvent) => {
    const [x, y] = localPoint(e);
    const wide = box.w > 760, top = 70, bottom = 56;
    const fw = wide ? Math.min(box.w * 0.34, (box.h - top - bottom) * 0.72) : box.w - 80, fh = wide ? box.h - top - bottom : (box.h - top - bottom) * 0.5, fx = wide ? 48 : 40;
    if (x < fx - 10 || x > fx + fw + 10 || y < top - 10 || y > top + fh + 10) return;
    if (geo.mirror) { const r0 = Math.min(fw, fh) / 2; set({ probe: Math.min(0.98, Math.hypot(x - (fx + fw / 2), y - (top + fh / 2)) / r0) }); }
    else set({ probe: Math.min(1, Math.max(0, (y - top) / fh)) });
  };

  // interpretation for the readouts
  const d = dAt(probe), n1 = p.n1, ns = geo.ns;
  const cos1 = Math.sqrt(1 - (Math.sin(th) / n1) ** 2), opd = 2 * n1 * d * cos1;
  const shifts = (n1 > 1 ? 1 : 0) + (ns > n1 ? 1 : 0); // reflections from a denser medium invert the wave
  const half = shifts % 2 === 1;
  const maxima: number[] = [];
  if (!geo.mirror) for (let m = 0; m < 40; m++) { const l = opd / (m + (half ? 0.5 : 0)); if (l >= 380 && l <= 780) maxima.push(l); }
  const lin = colourOf(R, p.illum, 1), Y = reflectedXYZ((l) => R[Math.round((l - 380) / 10)], p.illum)[1];
  const Ymir = ns * (NH / NL) ** (2 * p.pairs), Rpeak = ((1 - Ymir) / (1 + Ymir)) ** 2, bw = ((4 * p.l0) / Math.PI) * Math.asin((NH - NL) / (NH + NL));

  useExport(() => ({
    filename: `qphy-thin-film-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, structure: p.kind, probe: geo.mirror ? `local angle ${fix((probeTheta * 180) / Math.PI, 1)}°, λ₀ = ${p.l0} nm, N = ${p.pairs}` : `d = ${fix(d, 1)} nm, n₁ = ${n1}, θ = ${p.theta}°`, exported: new Date().toISOString() },
      [{ name: 'lambda', unit: 'nm' }, { name: 'R_s' }, { name: 'R_p' }, { name: 'R_unpolarised' }], LAMBDAS.map((l, i) => [l, Rs[i], Rp[i], R[i]])),
  }));

  const vis = useMemo(() => [400, 450, 500, 550, 600, 650, 700].map((l) => ({ x: l, color: rgbCss(wavelengthRGB(l)), dash: [1, 3] })), []);
  return (
    <StudyLayout
      stageLabel={geo.mirror ? 'A domed multilayer mirror and a chart of reflected colour against design wavelength and angle.' : 'A thin film with a thickness wedge and a chart of reflected colour against thickness and angle.'}
      hide={geo.mirror ? ['n1', 'dTop', 'dBot', 'theta', 'probe'] : ['pairs', 'l0', 'probe']}
      stage={<div ref={boxRef} className="stage-fill"><canvas ref={cv} className="layer" style={{ width: box.w, height: box.h, cursor: 'crosshair' }} onPointerDown={onPick} role="img" aria-label={`Interference colours of a ${p.kind} structure.`} /></div>}
      instruments={
        <Plot data={{ series: [
          { name: 'unpolarised', color: 'var(--sodium)', x: LAMBDAS, y: R, width: 2.2 },
          { name: 's', color: 'var(--cobalt)', x: LAMBDAS, y: Rs, dash: [4, 3] },
          { name: 'p', color: 'var(--verdigris)', x: LAMBDAS, y: Rp, dash: [2, 3] },
        ], vlines: [...vis, ...maxima.map((l) => ({ x: l, color: 'var(--sodium)' }))] }}
          xLabel="wavelength (nm)" yLabel="reflectance" x={[380, 780]} y={[0, Math.max(0.05, ...R, ...Rs, ...Rp) * 1.1]} height={160} title={geo.mirror ? 'Reflectance at the probe' : 'Reflectance at the probe (solid amber lines: predicted maxima)'} />
      }
      readouts={
        <Readouts items={geo.mirror ? [
          { label: 'Local angle at the probe', value: fix((probeTheta * 180) / Math.PI, 1), unit: '°' },
          { label: 'Peak reflectance at λ₀, normal incidence', value: fix(Rpeak * 100, 3), unit: '%', note: '((1 − Y)/(1 + Y))², Y = nₛ(n_H/n_L)²ᴺ' },
          { label: 'Stop-band width at normal incidence', value: fix(bw, 0), unit: 'nm', note: '(4λ₀/π) asin((n_H − n_L)/(n_H + n_L))' },
          { label: 'Luminous reflectance Y', value: fix(Y * 100, 2), unit: '%' },
          { label: 'Colour', value: <span style={{ display: 'inline-block', width: 40, height: 14, borderRadius: 3, background: toCss(lin), verticalAlign: -2 }} />, note: 'at exposure 1' },
        ] : [
          { label: 'Thickness at the probe', value: fix(d, 0), unit: 'nm' },
          { label: 'Path difference 2n₁d cos θ₁', value: fix(opd, 0), unit: 'nm' },
          { label: 'Inverting reflections', value: String(shifts), note: half ? 'one: maxima at (m + ½)λ, black when thin' : 'none or two: maxima at mλ' },
          { label: 'Predicted maxima in the visible', value: maxima.length ? maxima.map((l) => fix(l, 0)).join(', ') : 'none', unit: maxima.length ? 'nm' : undefined },
          { label: 'Luminous reflectance Y', value: fix(Y * 100, 2), unit: '%' },
          { label: 'Colour', value: <span style={{ display: 'inline-block', width: 40, height: 14, borderRadius: 3, background: toCss(lin.map((v) => v * p.exposure) as RGB), verticalAlign: -2 }} />, note: `at exposure ${fix(p.exposure, 1)}` },
        ]} />
      }
    />
  );
}
