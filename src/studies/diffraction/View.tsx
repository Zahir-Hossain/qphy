import { useEffect, useMemo, useRef } from 'react';
import type { ViewProps } from '../types';
import { slitsIntensity, fresnelNumber, VIS } from '../../engines/optics';
import { cmf, xyzToLinearSrgb, gamutFit, linearToSrgb, wavelengthRGB, rgbCss } from '../../lib/color';
import { useBox, sizeCanvas, StageNote } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts, Btn } from '../../ui/controls';
import { useExport, useRun } from '../../ui/run';
import { themeColors } from '../../ui/stage';
import { Plot, type Series } from '../../ui/Plot';
import { fix, fmt } from '../../lib/format';
import { buildCSV } from '../../lib/host';

interface Phys { source: string; lambda: number; lambda2: number; N: number; a: number; d: number; L: number }
const phys = (p: any): Phys => ({ source: p.source, lambda: p.lambda, lambda2: p.lambda2, N: p.N, a: p.a, d: Math.max(p.d, p.a + 1), L: p.L });
const YW = VIS.reduce((s, l) => s + cmf(l)[1], 0);

/** Spectral power at the screen position x (m) as list of [λ nm, weight] pairs times I/I₁(0). */
function lines(f: Phys): [number, number][] {
  if (f.source === 'mono') return [[f.lambda, 1]];
  if (f.source === 'two') return [[f.lambda, 0.5], [f.lambda2, 0.5]];
  return VIS.map((l) => [l, 1 / VIS.length]);
}
function intensityAt(f: Phys, x: number) {
  const sinT = x / Math.hypot(x, f.L);
  let I = 0;
  for (const [l, w] of lines(f)) I += w * slitsIntensity(sinT, l * 1e-9, f.a * 1e-6, f.d * 1e-6, f.N);
  return I;
}
function colourAt(f: Phys, x: number, exposure: number): [number, number, number] {
  const sinT = x / Math.hypot(x, f.L);
  if (f.source === 'mono') {
    const I = slitsIntensity(sinT, f.lambda * 1e-9, f.a * 1e-6, f.d * 1e-6, f.N);
    const k = 1 - Math.exp(-I * exposure);
    const c = wavelengthRGB(f.lambda);
    return [c[0] * k, c[1] * k, c[2] * k];
  }
  let X = 0, Y = 0, Z = 0;
  for (const [l, w] of lines(f)) {
    const I = w * slitsIntensity(sinT, l * 1e-9, f.a * 1e-6, f.d * 1e-6, f.N);
    const c = cmf(l);
    const norm = f.source === 'white' ? VIS.length / YW : 1 / Math.max(0.2, cmf(l)[1]);
    X += I * c[0] * norm; Y += I * c[1] * norm; Z += I * c[2] * norm;
  }
  if (Y <= 0) return [0, 0, 0];
  const Yt = 1 - Math.exp(-Y * exposure);
  const s = Yt / Y;
  const lin = gamutFit(xyzToLinearSrgb([X * s, Y * s, Z * s]));
  const m = Math.max(1, lin[0], lin[1], lin[2]);
  return [linearToSrgb(lin[0] / m), linearToSrgb(lin[1] / m), linearToSrgb(lin[2] / m)];
}

export default function DiffractionView({ p, set, meta }: ViewProps) {
  useRun();
  const [boxRef, box] = useBox<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);
  const f = phys(p);
  const ref: Phys | null = p.ref;
  const half = p.half / 1000;
  const dragging = useRef(false);

  const geom = () => {
    const padX = box.w < 600 ? 14 : 40;
    const sx0 = padX, sx1 = box.w - padX;
    const stripTop = 58, stripH = Math.max(70, Math.min(170, box.h * 0.3));
    const refH = ref ? Math.min(60, stripH * 0.4) : 0;
    const diagTop = stripTop + stripH + refH + (ref ? 46 : 40);
    return { sx0, sx1, stripTop, stripH, refH, diagTop };
  };

  useEffect(() => {
    const g = sizeCanvas(cv.current, box.w, box.h, box.dpr);
    if (!g || box.w < 10) return;
    const col = themeColors(cv.current!);
    const { sx0, sx1, stripTop, stripH, refH, diagTop } = geom();
    g.clearRect(0, 0, box.w, box.h);
    const W = Math.round((sx1 - sx0) * box.dpr);
    const drawStrip = (ff: Phys, y0: number, h: number, label: string) => {
      const img = g.createImageData(W, 1);
      for (let i = 0; i < W; i++) {
        const x = -half + (2 * half * (i + 0.5)) / W;
        const c = colourAt(ff, x, p.exposure);
        img.data[4 * i] = c[0] * 255; img.data[4 * i + 1] = c[1] * 255; img.data[4 * i + 2] = c[2] * 255; img.data[4 * i + 3] = 255;
      }
      const tmp = document.createElement('canvas');
      tmp.width = W; tmp.height = 1;
      tmp.getContext('2d')!.putImageData(img, 0, 0);
      g.imageSmoothingEnabled = true;
      g.drawImage(tmp, sx0, y0, sx1 - sx0, h);
      // soft vertical edge: the screen is lit by a beam of finite height
      const gr = g.createLinearGradient(0, y0, 0, y0 + h);
      gr.addColorStop(0, col.ground); gr.addColorStop(0.18, 'rgba(0,0,0,0)'); gr.addColorStop(0.82, 'rgba(0,0,0,0)'); gr.addColorStop(1, col.ground);
      g.fillStyle = gr; g.fillRect(sx0, y0, sx1 - sx0, h);
      g.fillStyle = col.ink3; g.font = `12px ${col.ui}`; g.textAlign = 'left'; g.textBaseline = 'bottom';
      g.fillText(label, sx0, y0 - 6);
    };
    drawStrip(f, stripTop, stripH, `Screen at L = ${fix(f.L, 2)} m: ${f.N} slit${f.N > 1 ? 's' : ''}, a = ${f.a} µm${f.N > 1 ? `, d = ${f.d} µm` : ''}, ${f.source === 'white' ? 'white light' : f.source === 'two' ? `${f.lambda} and ${f.lambda2} nm` : `${f.lambda} nm`}`);
    if (ref) drawStrip(ref, stripTop + stripH + 26, refH, `Reference: ${ref.N} slit${ref.N > 1 ? 's' : ''}, a = ${ref.a} µm${ref.N > 1 ? `, d = ${ref.d} µm` : ''}, L = ${fix(ref.L, 2)} m`);
    // mm ticks
    const ty = stripTop + stripH + refH + (ref ? 30 : 4);
    g.strokeStyle = col.ink3; g.fillStyle = col.ink3; g.textBaseline = 'top'; g.textAlign = 'center'; g.font = `11px ${col.ui}`;
    const step = niceStep(p.half);
    for (let m = -Math.floor(p.half / step) * step; m <= p.half + 1e-9; m += step) {
      const X = sx0 + ((m / 1000 + half) / (2 * half)) * (sx1 - sx0);
      g.beginPath(); g.moveTo(X, ty); g.lineTo(X, ty + 4); g.stroke();
      g.fillText(`${fix(m, step < 1 ? 1 : 0)}`, X, ty + 6);
    }
    g.textAlign = 'right'; g.fillText('mm', sx1, ty + 20);
    // detector
    const DX = sx0 + ((p.det / 1000 + half) / (2 * half)) * (sx1 - sx0);
    if (DX >= sx0 && DX <= sx1) {
      g.strokeStyle = col.sodium; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(DX, stripTop - 4); g.lineTo(DX, stripTop + stripH + refH + (ref ? 26 : 0) + 4); g.stroke();
      g.fillStyle = col.sodium; g.beginPath(); g.moveTo(DX - 6, stripTop - 12); g.lineTo(DX + 6, stripTop - 12); g.lineTo(DX, stripTop - 4); g.fill();
    }
    drawBench(g, col, f, p.det / 1000, sx0, sx1, diagTop, box.h - 14);
  }, [box, p.source, p.lambda, p.lambda2, p.N, p.a, p.d, p.L, p.half, p.exposure, p.det, ref]);

  const onPointer = (e: React.PointerEvent, down = false) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    const { sx0, sx1, stripTop, stripH, refH } = geom();
    const inStrip = y > stripTop - 18 && y < stripTop + stripH + refH + 40 && x >= sx0 && x <= sx1;
    if (down && inStrip) { dragging.current = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }
    (e.currentTarget as HTMLElement).style.cursor = inStrip || dragging.current ? 'ew-resize' : 'default';
    if (dragging.current) {
      const mm = (((x - sx0) / (sx1 - sx0)) * 2 * half - half) * 1000;
      set({ det: Math.max(-p.half, Math.min(p.half, +mm.toFixed(2))) });
    }
  };

  // profile for the plot
  const prof = useMemo(() => {
    const n = 900;
    const xs = new Float64Array(n), I = new Float64Array(n), Ir = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const x = -half + (2 * half * i) / (n - 1);
      xs[i] = x * 1000; I[i] = intensityAt(f, x); if (ref) Ir[i] = intensityAt(ref, x);
    }
    return { xs, I, Ir };
  }, [p.source, p.lambda, p.lambda2, p.N, p.a, p.d, p.L, p.half, ref]);

  const lamC = f.source === 'white' ? 550 : f.lambda;
  const vlines: { x: number; color?: string; dash?: number[] }[] = [];
  for (let m = 1; m < 40; m++) {
    const s = (m * lamC * 1e-9) / (f.a * 1e-6);
    if (s >= 1) break;
    const x = f.L * Math.tan(Math.asin(s)) * 1000;
    if (x > p.half) break;
    vlines.push({ x, dash: [2, 3] }, { x: -x, dash: [2, 3] });
  }
  vlines.push({ x: p.det, color: 'var(--sodium)', dash: [] });
  const series: Series[] = [{ name: f.source === 'white' ? 'white light' : 'this setup', color: 'var(--sodium)', x: prof.xs, y: prof.I }];
  if (ref) series.push({ name: 'reference', color: 'var(--cobalt)', x: prof.xs, y: prof.Ir, dash: [5, 4], width: 1.6 });

  const sinD = (p.det / 1000) / Math.hypot(p.det / 1000, f.L);
  const Idet = intensityAt(f, p.det / 1000);
  const D = (f.N - 1) * f.d * 1e-6 + f.a * 1e-6;
  const F = fresnelNumber(D, lamC * 1e-9, f.L);

  useExport(() => ({
    filename: `qphy-diffraction-${Date.now()}.csv`,
    csv: buildCSV({
      study: meta.title, model: 'Fraunhofer N-slit: I/I1(0) = sinc²(β)·[sin(Nα)/sin(α)]²',
      setup: `N=${f.N}, a=${f.a} µm, d=${f.d} µm, L=${f.L} m, light=${f.source} ${f.source === 'white' ? '380–780 nm equal energy' : f.source === 'two' ? `${f.lambda} & ${f.lambda2} nm` : `${f.lambda} nm`}`,
      intensity: 'relative to the central intensity of one slit of the same width', fresnel_number: fmt(F, 3), exported: new Date().toISOString(),
    }, [{ name: 'x', unit: 'mm' }, { name: 'I_rel' }], Array.from(prof.xs, (x, i) => [x, prof.I[i]])),
  }));

  return (
    <StudyLayout
      stageLabel="Diffraction bench. Drag along the screen to move the detector."
      hide={[...(p.source === 'white' ? ['lambda', 'lambda2'] : p.source === 'mono' ? ['lambda2'] : []), ...(p.N === 1 ? ['d'] : [])]}
      stage={
        <div ref={boxRef} className="stage-fill">
          <canvas ref={cv} className="layer" style={{ width: box.w, height: box.h, touchAction: 'none' }}
            onPointerDown={(e) => onPointer(e, true)} onPointerMove={(e) => onPointer(e)} onPointerUp={() => { dragging.current = false; }}
            role="img" aria-label={`Screen pattern for ${f.N} slits of width ${f.a} micrometres, spacing ${f.d} micrometres, at ${f.L} metres.`} />
          {F > 0.5 ? <StageNote tone="warn">Fresnel number {fix(F, 2)}: the screen is too close for the far-field formula. Move it further away or shrink the aperture before trusting this pattern.</StageNote> : null}
        </div>
      }
      instruments={
        <Plot data={{ series, vlines }} xLabel="x on screen (mm)" yLabel="I / I₁(0)" x={[-p.half, p.half]} y={p.logI ? undefined : 'auto'} logY={p.logI} height={150}
          title="Intensity across the screen" ariaLabel="Intensity profile across the screen. Dashed lines mark predicted single-slit minima." />
      }
      after={
        <div className="row-btns" style={{ marginTop: 10 }}>
          <Btn onClick={() => set({ ref: { ...f } })}>Hold as reference</Btn>
          {ref ? <Btn onClick={() => set({ ref: null })}>Clear reference</Btn> : null}
        </div>
      }
      readouts={
        <Readouts items={[
          { label: 'Detector angle θ', value: fix((Math.asin(sinD) * 180) / Math.PI, 3), unit: '°' },
          { label: 'Intensity at detector', value: fmt(Idet, 3), unit: '× I₁(0)' },
          { label: 'Path difference d sinθ', value: f.N > 1 ? fix((f.d * 1e-6 * sinD) / (lamC * 1e-9), 3) : 'n/a', unit: f.N > 1 ? 'λ' : undefined },
          { label: 'Fringe spacing λL/d', value: f.N > 1 ? fix((lamC * 1e-9 * f.L) / (f.d * 1e-6) * 1000, 3) : 'n/a', unit: f.N > 1 ? 'mm' : undefined, note: 'small-angle prediction' },
          { label: 'First envelope zero λL/a', value: fix(((lamC * 1e-9 * f.L) / (f.a * 1e-6)) * 1000, 2), unit: 'mm' },
          { label: 'Peak intensity N²', value: String(f.N * f.N), unit: '× I₁(0)' },
          { label: 'Fresnel number', value: fmt(F, 3), note: F < 0.1 ? 'far field: valid' : F < 0.5 ? 'marginal' : 'not far field', tone: F < 0.1 ? 'ok' : 'warn' },
        ]} caption={f.source === 'white' ? 'Predictions use λ = 550 nm for white light.' : 'Readouts are exact Fraunhofer values, not samples of the drawing.'} />
      }
    />
  );
}

function niceStep(half: number) {
  const raw = half / 4;
  const m = Math.pow(10, Math.floor(Math.log10(raw)));
  const r = raw / m;
  return (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * m;
}

/** Schematic bench: slit plate drawn to its own scale, rays to the detector, path difference. */
function drawBench(g: CanvasRenderingContext2D, col: ReturnType<typeof themeColors>, f: Phys, xDet: number, x0: number, x1: number, y0: number, y1: number) {
  const h = y1 - y0;
  if (h < 90) return;
  g.save();
  const cy = y0 + h / 2;
  const plateX = x0 + (x1 - x0) * 0.32;
  const D = (f.N - 1) * f.d + f.a; // µm
  const s = Math.min((h * 0.62) / D, 4); // px per µm (schematic)
  g.font = `11px ${col.ui}`; g.fillStyle = col.ink3; g.textAlign = 'left'; g.textBaseline = 'top';
  if (!col.quiet) g.fillText('Bench, schematic: slits to scale with each other; distances and angle not to scale', x0, y0 - 2);
  // incoming plane wave
  const lamCol = rgbCss(wavelengthRGB(f.source === 'white' ? 560 : f.lambda));
  g.strokeStyle = f.source === 'white' ? col.ink2 : lamCol; g.globalAlpha = 0.55; g.lineWidth = 1;
  for (let k = 0; k < 6; k++) { const X = x0 + 20 + k * ((plateX - x0 - 40) / 6); g.beginPath(); g.moveTo(X, cy - h * 0.33); g.lineTo(X, cy + h * 0.33); g.stroke(); }
  g.globalAlpha = 1;
  // plate
  g.fillStyle = col.ink2;
  const top = cy - (D * s) / 2;
  const centres = Array.from({ length: f.N }, (_, k) => top + (f.a / 2 + k * f.d) * s);
  let yy = cy - h * 0.42;
  for (const c of centres) { g.fillRect(plateX - 2, yy, 4, c - (f.a * s) / 2 - yy); yy = c + (f.a * s) / 2; }
  g.fillRect(plateX - 2, yy, 4, cy + h * 0.42 - yy);
  // rays toward the detector, angle exaggerated so it can be seen
  const th = Math.atan2(xDet, f.L);
  const shown = Math.max(-0.5, Math.min(0.5, th * 12));
  const len = (x1 - plateX) * 0.9;
  g.strokeStyle = col.sodium; g.lineWidth = 1.2;
  for (const c of centres) { g.beginPath(); g.moveTo(plateX + 2, c); g.lineTo(plateX + 2 + len * Math.cos(shown), c - len * Math.sin(shown)); g.stroke(); }
  // path difference between the first two slits
  if (f.N > 1 && Math.abs(shown) > 0.02) {
    const c1 = centres[0], c2 = centres[1];
    const dd = c2 - c1;
    const ux = Math.cos(shown), uy = -Math.sin(shown);
    // the slit further from the detector travels the extra path; drop a perpendicular onto its ray
    const [far, near] = shown > 0 ? [c2, c1] : [c1, c2];
    const L = dd * Math.abs(Math.sin(shown));
    const fx = plateX + 2 + L * ux, fy = far + L * uy;
    g.strokeStyle = col.ink; g.setLineDash([2, 2]); g.lineWidth = 1;
    g.beginPath(); g.moveTo(plateX + 2, near); g.lineTo(fx, fy); g.stroke(); g.setLineDash([]);
    g.lineWidth = 3; g.beginPath(); g.moveTo(plateX + 2, far); g.lineTo(fx, fy); g.stroke(); g.lineWidth = 1;
    g.fillStyle = col.ink; g.textAlign = 'left'; g.textBaseline = 'middle';
    const sinT = Math.sin(th);
    if (!col.quiet) g.fillText(`d sinθ = ${fix((f.d * 1e-6 * sinT) / ((f.source === 'white' ? 550 : f.lambda) * 1e-9), 2)} λ`, plateX + 12, (c1 + c2) / 2 + 14);
  }
  g.fillStyle = col.ink3; g.textAlign = 'center'; g.textBaseline = 'top';
  if (!col.quiet) g.fillText(`${f.N} × a = ${f.a} µm${f.N > 1 ? `, d = ${f.d} µm` : ''}`, plateX, cy + h * 0.42 + 4);
  g.textAlign = 'right';
  if (!col.quiet) g.fillText(`θ = ${fix((th * 180) / Math.PI, 3)}° (drawn ×12)`, x1, cy + h * 0.42 + 4);
  g.restore();
}
