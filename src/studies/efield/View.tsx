import { useMemo, useRef, useState } from 'react';
import type { ViewProps } from '../types';
import { potential, field, fieldLine, verletStep, type Charge } from '../../engines/electrostatics';
import { contour } from '../../lib/contour';
import { MAPS } from '../../lib/color';
import { useBox, sizeCanvas, ColorBar, StageNote } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts, Btn, NumberControl } from '../../ui/controls';
import { useSim, useOnReset, useTicker, useExport, useRun } from '../../ui/run';
import { fitRect, Tools, drawScaleBar, themeColors, worldMap, localPoint, arrow } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { Trace } from '../../lib/ring';
import { fmt, fix } from '../../lib/format';
import { buildCSV } from '../../lib/host';
import { I } from '../../ui/icons';

const DOM = { x0: 0, x1: 0.4, y0: 0, y1: 0.25 };
const GW = 200, GH = 125;
type Tool = 'move' | 'plus' | 'minus' | 'erase';
interface Q { x: number; y: number; q: number } // q in nC

export default function EFieldView({ p, set, meta }: ViewProps) {
  const run = useRun();
  const [boxRef, box] = useBox<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<Tool>('move');
  const [sel, setSel] = useState<number | null>(0);
  const drag = useRef<{ kind: 'q'; i: number } | { kind: 'probe' } | null>(null);
  const part = useRef<{ x: number; y: number; vx: number; vy: number; t: number; E0: number } | null>(null);
  const path = useRef<number[]>([]);
  const energy = useRef(new Trace(1500, 3));
  const [note, setNote] = useState<string | null>(null);
  useTicker(8);

  const eps = p.eps / 1000;
  const cs: Charge[] = useMemo(() => (p.charges as Q[]).map((c) => ({ x: c.x, y: c.y, q: c.q * 1e-9 })), [p.charges]);
  const csRef = useRef(cs);
  csRef.current = cs;

  // potential grid
  const grid = useMemo(() => {
    const phi = new Float32Array(GW * GH);
    for (let j = 0; j < GH; j++)
      for (let i = 0; i < GW; i++) {
        const x = DOM.x0 + ((i + 0.5) / GW) * (DOM.x1 - DOM.x0);
        const y = DOM.y0 + ((j + 0.5) / GH) * (DOM.y1 - DOM.y0);
        phi[j * GW + i] = potential(cs, x, y, eps);
      }
    return phi;
  }, [cs, eps]);

  const lines = useMemo(() => {
    if (!p.lines) return [];
    const out: { pts: number[] }[] = [];
    const bounds: [number, number, number, number] = [DOM.x0 - 0.01, DOM.y0 - 0.01, DOM.x1 + 0.01, DOM.y1 + 0.01];
    const r0 = Math.max(eps * 2.5, 0.004);
    for (const c of cs) {
      const n = Math.max(2, Math.round(Math.abs(c.q) * 1e9 * p.density));
      for (let k = 0; k < n; k++) {
        const a = (2 * Math.PI * (k + 0.5)) / n;
        const sx = c.x + r0 * Math.cos(a), sy = c.y + r0 * Math.sin(a);
        if (c.q > 0) out.push(fieldLine(cs, sx, sy, 1, eps, bounds, 0.0016, 1.2));
        else {
          const l = fieldLine(cs, sx, sy, -1, eps, bounds, 0.0016, 1.2);
          if (l.end !== 'charge') out.push(l);
        }
      }
    }
    return out;
  }, [cs, eps, p.lines, p.density]);

  const rect = fitRect(box.w, box.h, (DOM.x1 - DOM.x0) / (DOM.y1 - DOM.y0), box.w < 600 ? 8 : 22, box.w < 600 ? 48 : 56);
  const wm = worldMap(rect, DOM);
  const phiS = p.dV * 6;

  const bg = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = GW; c.height = GH;
    const g = c.getContext('2d')!;
    const img = g.createImageData(GW, GH);
    const lut = MAPS.signedPaper;
    for (let j = 0; j < GH; j++)
      for (let i = 0; i < GW; i++) {
        const v = grid[j * GW + i];
        const t = 0.5 + 0.5 * Math.tanh(v / phiS);
        const k = Math.round(t * 255) * 4;
        const o = ((GH - 1 - j) * GW + i) * 4;
        img.data[o] = lut[k]; img.data[o + 1] = lut[k + 1]; img.data[o + 2] = lut[k + 2]; img.data[o + 3] = 255;
      }
    g.putImageData(img, 0, 0);
    return c;
  }, [grid, phiS]);

  const contours = useMemo(() => {
    if (!p.contours) return [];
    let mx = 0;
    for (const v of grid) mx = Math.max(mx, Math.abs(v));
    const out: { level: number; segs: number[] }[] = [];
    const nmax = Math.min(60, Math.floor(mx / p.dV));
    for (let k = -nmax; k <= nmax; k++) out.push({ level: k * p.dV, segs: contour(grid, GW, GH, k * p.dV) });
    return out;
  }, [grid, p.contours, p.dV]);

  useOnReset(() => { part.current = null; path.current = []; energy.current.clear(); });

  const DT = 2e-4;
  useSim({
    perFrame: 25,
    step: (n) => {
      const s = part.current;
      if (!s) return;
      const q = p.qt * 1e-9, m = p.mt * 1e-6;
      for (let k = 0; k < n; k++) {
        verletStep(csRef.current, s, q, m, DT, eps);
        s.t += DT;
        if (k % 5 === 0) path.current.push(s.x, s.y);
        if (s.x < DOM.x0 || s.x > DOM.x1 || s.y < DOM.y0 || s.y > DOM.y1) { run.stop('test charge left the region'); break; }
        if (csRef.current.some((c) => Math.hypot(s.x - c.x, s.y - c.y) < 2 * eps)) { run.stop('test charge reached a softened core'); break; }
      }
      const KE = 0.5 * m * (s.vx * s.vx + s.vy * s.vy), PE = q * potential(csRef.current, s.x, s.y, eps);
      energy.current.push(s.t, KE * 1e6, PE * 1e6, (KE + PE) * 1e6);
    },
    draw: () => draw(),
  });

  const layer = useRef<{ key: string; c: HTMLCanvasElement | null }>({ key: '', c: null });

  function draw() {
    const g0 = sizeCanvas(cv.current, box.w, box.h, box.dpr);
    if (!g0 || box.w < 10) return;
    const col = themeColors(cv.current!);
    const key = [box.w, box.h, box.dpr, bg, contours, lines, p.arrows, p.shade].map((v) => (typeof v === 'object' ? (v as any)?.length ?? 1 : v)).join('|') + JSON.stringify(p.charges) + p.dV + p.density;
    if (layer.current.key !== key || !layer.current.c) {
      const c = layer.current.c ?? document.createElement('canvas');
      layer.current = { key, c };
      const gs = sizeCanvas(c, box.w, box.h, box.dpr)!;
      gs.clearRect(0, 0, box.w, box.h);
      drawStatic(gs, col);
    }
    g0.clearRect(0, 0, box.w, box.h);
    g0.save(); g0.setTransform(1, 0, 0, 1, 0, 0); g0.drawImage(layer.current.c!, 0, 0); g0.restore();
    drawDynamic(g0, col);
  }

  function drawStatic(g: CanvasRenderingContext2D, col: ReturnType<typeof themeColors>) {
    const { toS } = wm;
    if (p.shade) { g.imageSmoothingEnabled = true; g.drawImage(bg, rect.x, rect.y, rect.w, rect.h); }
    else { g.fillStyle = col.ground; g.fillRect(rect.x, rect.y, rect.w, rect.h); }
    g.save();
    g.beginPath(); g.rect(rect.x, rect.y, rect.w, rect.h); g.clip();
    // equipotentials
    const cx = rect.w / GW, cy = rect.h / GH;
    for (const c of contours) {
      g.strokeStyle = col.ink; g.globalAlpha = c.level === 0 ? 0.75 : 0.32; g.lineWidth = c.level === 0 ? 1.4 : 1;
      g.setLineDash(c.level === 0 ? [5, 4] : []);
      g.beginPath();
      const sgs = c.segs;
      for (let k = 0; k < sgs.length; k += 4) {
        g.moveTo(rect.x + (sgs[k] + 0.5) * cx, rect.y + rect.h - (sgs[k + 1] + 0.5) * cy);
        g.lineTo(rect.x + (sgs[k + 2] + 0.5) * cx, rect.y + rect.h - (sgs[k + 3] + 0.5) * cy);
      }
      g.stroke();
    }
    g.setLineDash([]); g.globalAlpha = 1;
    // field lines
    g.strokeStyle = col.ink2; g.fillStyle = col.ink2; g.lineWidth = 1.1;
    for (const l of lines) {
      const pts = l.pts;
      g.beginPath();
      for (let k = 0; k < pts.length; k += 2) { const [X, Y] = toS(pts[k], pts[k + 1]); if (k === 0) g.moveTo(X, Y); else g.lineTo(X, Y); }
      g.stroke();
      const mid = Math.floor(pts.length / 4) * 2;
      if (pts.length > 12) {
        const [x0, y0] = toS(pts[mid], pts[mid + 1]); const [x1, y1] = toS(pts[mid + 2], pts[mid + 3]);
        const a = Math.atan2(y1 - y0, x1 - x0);
        g.beginPath(); g.moveTo(x1 + 4 * Math.cos(a), y1 + 4 * Math.sin(a)); g.lineTo(x1 - 4 * Math.cos(a - 0.5), y1 - 4 * Math.sin(a - 0.5)); g.lineTo(x1 - 4 * Math.cos(a + 0.5), y1 - 4 * Math.sin(a + 0.5)); g.fill();
      }
    }
    // direction grid
    if (p.arrows) {
      g.strokeStyle = col.ink; g.fillStyle = col.ink;
      for (let j = 1; j < 14; j++)
        for (let i = 1; i < 22; i++) {
          const x = DOM.x0 + (i / 22) * (DOM.x1 - DOM.x0), y = DOM.y0 + (j / 14) * (DOM.y1 - DOM.y0);
          const [ex, ey] = field(cs, x, y, eps);
          const m = Math.hypot(ex, ey);
          const a = Math.max(0.12, Math.min(1, (Math.log10(m + 1e-9) - 2) / 3));
          const [X, Y] = toS(x, y);
          g.globalAlpha = a;
          arrow(g, X - (6 * ex) / m, Y + (6 * ey) / m, X + (6 * ex) / m, Y - (6 * ey) / m, 4);
        }
      g.globalAlpha = 1;
    }
    g.restore();
  }

  function drawDynamic(g: CanvasRenderingContext2D, col: ReturnType<typeof themeColors>) {
    const { toS } = wm;
    g.save();
    g.beginPath(); g.rect(rect.x, rect.y, rect.w, rect.h); g.clip();
    // test charge path
    const pp = path.current;
    if (pp.length > 2) {
      g.strokeStyle = col.verdigris; g.lineWidth = 2;
      g.beginPath();
      for (let k = 0; k < pp.length; k += 2) { const [X, Y] = toS(pp[k], pp[k + 1]); if (k === 0) g.moveTo(X, Y); else g.lineTo(X, Y); }
      g.stroke();
    }
    if (part.current) {
      const [X, Y] = toS(part.current.x, part.current.y);
      g.fillStyle = col.verdigris; g.beginPath(); g.arc(X, Y, 4.5, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    g.strokeStyle = col.rule; g.lineWidth = 1; g.strokeRect(Math.round(rect.x) - 0.5, Math.round(rect.y) - 0.5, Math.round(rect.w) + 1, Math.round(rect.h) + 1);
    // charges
    (p.charges as Q[]).forEach((c, i) => {
      const [X, Y] = toS(c.x, c.y);
      const r = 7 + Math.min(6, Math.abs(c.q) * 1.4);
      g.fillStyle = c.q >= 0 ? col.sodium : col.cobalt;
      g.beginPath(); g.arc(X, Y, r, 0, Math.PI * 2); g.fill();
      if (sel === i) { g.strokeStyle = col.ink; g.lineWidth = 2; g.beginPath(); g.arc(X, Y, r + 3.5, 0, Math.PI * 2); g.stroke(); }
      g.strokeStyle = '#fff'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(X - 4, Y); g.lineTo(X + 4, Y); if (c.q >= 0) { g.moveTo(X, Y - 4); g.lineTo(X, Y + 4); } g.stroke();
    });
    // probe
    const [PX, PY] = toS(p.probe.x, p.probe.y);
    const [ex, ey] = field(cs, p.probe.x, p.probe.y, eps);
    const em = Math.hypot(ex, ey);
    if (em > 0) {
      const L = 14 + 12 * Math.max(0, Math.log10(em) - 1);
      g.strokeStyle = col.ink; g.fillStyle = col.ink; g.lineWidth = 2;
      arrow(g, PX, PY, PX + (L * ex) / em, PY - (L * ey) / em, 8);
    }
    g.strokeStyle = col.ink; g.lineWidth = 1.4; g.fillStyle = col.ground;
    g.beginPath(); g.arc(PX, PY, 6, 0, Math.PI * 2); g.fill(); g.stroke();
    g.font = `11px ${col.ui}`; g.fillStyle = col.ink; g.textAlign = 'left'; g.fillText('probe', PX + 9, PY + 16);
    drawScaleBar(g, rect.x + 14, rect.y + rect.h - 14, wm.kx, 0.05, '5 cm', col.ink, col.ui);
  }

  // ---- interaction ----
  const hit = (X: number, Y: number) => {
    const [PX, PY] = wm.toS(p.probe.x, p.probe.y);
    if (Math.hypot(PX - X, PY - Y) < 12) return { kind: 'probe' as const };
    const k = (p.charges as Q[]).findIndex((c) => { const [x, y] = wm.toS(c.x, c.y); return Math.hypot(x - X, y - Y) < 14; });
    return k >= 0 ? { kind: 'q' as const, i: k } : null;
  };
  const clampW = (x: number, y: number) => [Math.min(DOM.x1 - 0.005, Math.max(DOM.x0 + 0.005, x)), Math.min(DOM.y1 - 0.005, Math.max(DOM.y0 + 0.005, y))] as const;
  const onDown = (e: React.PointerEvent) => {
    const [X, Y] = localPoint(e);
    const [x, y] = clampW(...wm.toW(X, Y));
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const h = hit(X, Y);
    if (tool === 'move') { drag.current = h; if (h?.kind === 'q') setSel(h.i); }
    else if (tool === 'plus' || tool === 'minus') {
      if (p.charges.length >= 24) { setNote('24 charges is the limit.'); return; }
      set({ charges: [...p.charges, { x, y, q: tool === 'plus' ? 1 : -1 }] }); setSel(p.charges.length);
    } else if (tool === 'erase' && h?.kind === 'q') { set({ charges: p.charges.filter((_: Q, i: number) => i !== h.i) }); setSel(null); }
  };
  const onMove = (e: React.PointerEvent) => {
    const [X, Y] = localPoint(e);
    const d = drag.current;
    const el = e.currentTarget as HTMLElement;
    if (!d) { el.style.cursor = tool === 'move' ? (hit(X, Y) ? 'grab' : 'default') : tool === 'erase' ? 'not-allowed' : 'copy'; return; }
    const [x, y] = clampW(...wm.toW(X, Y));
    el.style.cursor = 'grabbing';
    if (d.kind === 'probe') set({ probe: { x, y } });
    else set({ charges: p.charges.map((c: Q, i: number) => (i === d.i ? { ...c, x, y } : c)) });
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (sel === null || !p.charges[sel]) return;
    const st = e.shiftKey ? 0.01 : 0.002;
    const mv: Record<string, [number, number]> = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, st], ArrowDown: [0, -st] };
    if (mv[e.key]) { e.preventDefault(); set({ charges: p.charges.map((c: Q, i: number) => (i === sel ? { ...c, ...Object.fromEntries(['x', 'y'].map((k, j) => [k, clampW(c.x + mv[e.key][0], c.y + mv[e.key][1])[j]])) } : c)) }); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { set({ charges: p.charges.filter((_: Q, i: number) => i !== sel) }); setSel(null); }
  };

  const release = () => {
    part.current = { x: p.probe.x, y: p.probe.y, vx: 0, vy: 0, t: 0, E0: 0 };
    path.current = [p.probe.x, p.probe.y];
    energy.current.clear();
    run.play();
  };

  // ---- probe readouts ----
  const phi = potential(cs, p.probe.x, p.probe.y, eps);
  const [ex, ey] = field(cs, p.probe.x, p.probe.y, eps);
  const h = 1e-5;
  const gx = -(potential(cs, p.probe.x + h, p.probe.y, eps) - potential(cs, p.probe.x - h, p.probe.y, eps)) / (2 * h);
  const gy = -(potential(cs, p.probe.x, p.probe.y + h, eps) - potential(cs, p.probe.x, p.probe.y - h, eps)) / (2 * h);
  const em = Math.hypot(ex, ey);
  const gradErr = Math.hypot(gx - ex, gy - ey) / Math.max(em, 1e-9);
  const E = energy.current;
  const drift = (() => { if (E.length < 2) return NaN; const tv = E.values(2); const ke = E.values(0); let mk = 0; for (const v of ke) mk = Math.max(mk, Math.abs(v)); return (tv[tv.length - 1] - tv[0]) / Math.max(mk, 1e-30); })();

  // profiles along the horizontal line through the probe
  const prof = useMemo(() => {
    const n = 400;
    const xs = new Float64Array(n), ph = new Float64Array(n), exs = new Float64Array(n);
    for (let i = 0; i < n; i++) { const x = DOM.x0 + ((i + 0.5) / n) * (DOM.x1 - DOM.x0); xs[i] = x * 100; ph[i] = potential(cs, x, p.probe.y, eps); exs[i] = field(cs, x, p.probe.y, eps)[0]; }
    return { xs, ph, exs };
  }, [cs, eps, p.probe.y]);
  const clip = (a: Float64Array) => { const s = [...a].map(Math.abs).sort((u, v) => u - v); return s[Math.floor(s.length * 0.9)] * 1.6 || 1; };
  const phLim = clip(prof.ph), exLim = clip(prof.exs);

  useExport(() => ({
    filename: `qphy-efield-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, model: `softened Coulomb, ε = ${p.eps} mm`, charges_nC_m: JSON.stringify(p.charges), line: `y = ${fix(p.probe.y, 4)} m`, exported: new Date().toISOString() },
      [{ name: 'x', unit: 'cm' }, { name: 'phi', unit: 'V' }, { name: 'Ex', unit: 'V/m' }], Array.from(prof.xs, (x, i) => [x, prof.ph[i], prof.exs[i]])),
  }));

  return (
    <StudyLayout
      stageLabel="Charges in a plane. Drag charges and the probe, or select a charge and use the arrow keys."
      hide={p.lines ? [] : ['density']}
      stage={
        <div ref={boxRef} className="stage-fill" tabIndex={0} onKeyDown={onKey}>
          <canvas ref={cv} className="layer" style={{ width: box.w, height: box.h, touchAction: 'none' }}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
            role="img" aria-label={`${p.charges.length} charges. Potential at the probe ${fix(phi, 0)} volts, field ${fmt(em, 3)} volts per metre.`} />
          <Tools<Tool> value={tool} onChange={setTool} tools={[{ id: 'move', label: 'Move' }, { id: 'plus', label: 'Add +' }, { id: 'minus', label: 'Add −' }, { id: 'erase', label: 'Remove' }]} />
          {note ? <StageNote>{note}</StageNote> : null}
        </div>
      }
      legend={p.shade ? <ColorBar map="signedPaper" min={-1} max={1} label="Potential φ (tanh display scale)" unit="V" ticks={[-phiS, 0, phiS]} scale={(v) => 0.5 + 0.5 * Math.tanh(v / phiS)} note={p.contours ? `Contours every ${fmt(p.dV, 2)} V; dashed contour is 0 V` : undefined} /> : null}
      instruments={
        <>
          <Plot data={{ series: [{ name: 'φ', color: 'var(--sodium)', x: prof.xs, y: prof.ph }], vlines: [{ x: p.probe.x * 100, color: 'var(--ink-3)' }] }} xLabel="x (cm)" yLabel="φ (V)" y={[-phLim, phLim]} height={128} title="Potential along the probe’s line" legend={false} />
          <Plot data={{ series: [{ name: 'Eₓ', color: 'var(--cobalt)', x: prof.xs, y: prof.exs }], vlines: [{ x: p.probe.x * 100, color: 'var(--ink-3)' }] }} xLabel="x (cm)" yLabel="Eₓ (V/m)" y={[-exLim, exLim]} height={128} title="Field component Eₓ = −∂φ/∂x" legend={false} />
          {E.length > 1 ? (
            <Plot get={() => ({ series: [
              { name: 'kinetic', color: 'var(--sodium)', x: energy.current.times(), y: energy.current.values(0) },
              { name: 'potential qφ', color: 'var(--cobalt)', x: energy.current.times(), y: energy.current.values(1) },
              { name: 'total', color: 'var(--ink)', x: energy.current.times(), y: energy.current.values(2), dash: [4, 3] },
            ] })} data={{ series: [{ name: 'kinetic', color: 'var(--sodium)', y: [] }, { name: 'potential qφ', color: 'var(--cobalt)', y: [] }, { name: 'total', color: 'var(--ink)', y: [], dash: [4, 3] }] }}
              xLabel="t (s)" yLabel="energy (µJ)" height={128} title="Test charge energy" />
          ) : null}
        </>
      }
      setup={
        <div className="ctl-group">
          <h4>Charges</h4>
          <ul className="srclist">
            {(p.charges as Q[]).map((c, i) => (
              <li key={i} className={sel === i ? 'on' : ''}>
                <button className="linkish" onClick={() => setSel(i)}>{c.q >= 0 ? '+' : '−'}{i + 1}</button>
                <span>{fix(c.x * 100, 1)}, {fix(c.y * 100, 1)} cm</span>
                <NumberControl label="q" value={c.q} min={-5} max={5} step={0.1} unit="nC" digits={1} onChange={(v) => set({ charges: p.charges.map((x: Q, k: number) => (k === i ? { ...x, q: Math.abs(v) < 0.05 ? 0.1 * Math.sign(c.q || 1) : v } : x)) })} />
                <button className="icon-btn" aria-label={`Remove charge ${i + 1}`} onClick={() => set({ charges: p.charges.filter((_: Q, k: number) => k !== i) })}><I.minus /></button>
              </li>
            ))}
          </ul>
          <div className="row-btns">
            <Btn onClick={release}>Release test charge at probe</Btn>
          </div>
        </div>
      }
      readouts={
        <Readouts items={[
          { label: 'Potential φ', value: fix(phi, 1), unit: 'V' },
          { label: 'Field |E|', value: fmt(em, 4), unit: 'V/m' },
          { label: 'Eₓ, Eᵧ', value: `${fmt(ex, 3)}, ${fmt(ey, 3)}`, unit: 'V/m' },
          { label: '|E + ∇φ| / |E|', value: fmt(gradErr, 2), note: 'numerical gradient check', tone: gradErr < 1e-4 ? 'ok' : 'warn' },
          ...(E.length > 1 ? [{ label: 'Energy drift / max KE', value: fmt(drift, 2), note: 'velocity Verlet, Δt = 0.2 ms' }] : []),
        ]} caption="Values are evaluated exactly at the probe, not read from the shading." />
      }
    />
  );
}
