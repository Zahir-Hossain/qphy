import { useEffect, useMemo, useRef, useState } from 'react';
import type { ViewProps } from '../types';
import { GPU } from '../../gl/gpu';
import { GPUWave } from '../../gl/wave';
import { buildGrid, cellSources, planeSource, DOMAIN, type Seg, type Src } from './geometry';
import { useBox, sizeCanvas, ColorBar, StageNote } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts, NumberControl, Btn } from '../../ui/controls';
import { useSim, useOnReset, useTicker, useExport, useRun } from '../../ui/run';
import { fitRect, Tools, drawScaleBar, themeColors } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { Trace, zeroCrossFreq } from '../../lib/ring';
import { fmt, fix } from '../../lib/format';
import { buildCSV } from '../../lib/host';
import { I } from '../../ui/icons';

type Tool = 'move' | 'source' | 'wall' | 'erase';
type Drag = { kind: 'src'; i: number } | { kind: 'probe' } | { kind: 'section' } | { kind: 'wall'; x0: number; y0: number; x1: number; y1: number } | null;

const PER_FRAME = 4;

export default function RippleView({ p, set, meta }: ViewProps) {
  const run = useRun();
  const [boxRef, box] = useBox<HTMLDivElement>();
  const glRef = useRef<HTMLCanvasElement>(null);
  const ovRef = useRef<HTMLCanvasElement>(null);
  const sim = useRef<GPUWave | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tool, setTool] = useState<Tool>('move');
  const [sel, setSel] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const drag = useRef<Drag>(null);
  const trace = useRef(new Trace(600, 1));
  const section = useRef<{ x: Float64Array; u: Float64Array; rms: Float64Array }>({ x: new Float64Array(0), u: new Float64Array(0), rms: new Float64Array(0) });
  const frame = useRef(0);
  useTicker(6);

  const { W, H } = DOMAIN;
  const dx = DOMAIN.Lx / W;
  const grid = useMemo(() => buildGrid(p), [p.barrier, p.barrierX, p.slitWidth, p.slitSep, p.nSlits, p.walls, p.medium, p.index, p.boundary]);
  const pRef = useRef(p);
  pRef.current = p;

  useEffect(() => {
    const r = GPU.create(glRef.current!);
    if (typeof r === 'string') { setErr(r); return; }
    try { sim.current = new GPUWave(r, grid); } catch (e) { setErr(String(e)); }
    return () => { sim.current = null; r.dispose(); };
  }, []);
  useEffect(() => { sim.current?.setMedium(grid); }, [grid]);

  // physics changes restart the probe record so it never mixes configurations
  const physKey = JSON.stringify([p.freq, p.amp, p.mode, p.sources, grid === null, p.barrier, p.barrierX, p.slitWidth, p.slitSep, p.nSlits, p.walls, p.medium, p.index, p.boundary, p.wallType, p.probe]);
  const firstKey = useRef(true);
  useEffect(() => {
    if (firstKey.current) { firstKey.current = false; return; }
    if (trace.current.length) { trace.current.clear(); setNote('Probe record restarted: the configuration changed.'); }
  }, [physKey]);
  useEffect(() => { if (!note) return; const id = setTimeout(() => setNote(null), 3200); return () => clearTimeout(id); }, [note]);

  useOnReset(() => { sim.current?.reset(); trace.current.clear(); });

  const rect = fitRect(box.w, box.h, W / H, box.w < 600 ? 8 : 22, box.w < 600 ? 48 : 56);
  const toScreen = (xm: number, ym: number) => [rect.x + (xm / DOMAIN.Lx) * rect.w, rect.y + rect.h - (ym / DOMAIN.Ly) * rect.h] as const;
  const toWorld = (sx: number, sy: number) => [((sx - rect.x) / rect.w) * DOMAIN.Lx, ((rect.y + rect.h - sy) / rect.h) * DOMAIN.Ly] as const;


  useSim({
    perFrame: PER_FRAME,
    step: (n) => {
      const s = sim.current;
      if (!s) return;
      const P = pRef.current;
      s.step(n, cellSources(P), 2 * Math.PI * P.freq, P.wallType === 'free', planeSource(P), (grid.dt * P.freq) / 3);
      const [u] = s.probe(P.probe.x / dx, P.probe.y / dx);
      trace.current.push(s.t, u);
    },
    draw: () => {
      const s = sim.current;
      const P = pRef.current;
      const c = glRef.current;
      if (!s || !c) return;
      const dpr = box.dpr;
      const Wd = Math.max(1, Math.round(box.w * dpr)), Hd = Math.max(1, Math.round(box.h * dpr));
      if (c.width !== Wd || c.height !== Hd) { c.width = Wd; c.height = Hd; }
      s.draw(P.view, P.gain, P.gain * 0.9, [rect.x * dpr, (box.h - rect.y - rect.h) * dpr, rect.w * dpr, rect.h * dpr], [0.059, 0.086, 0.106]);
      if (++frame.current % 3 === 0) {
        const row = s.row(P.section.y / dx);
        const n = W;
        const sx = new Float64Array(n), su = new Float64Array(n), sr = new Float64Array(n);
        for (let i = 0; i < n; i++) { sx[i] = (i + 0.5) * dx * 100; su[i] = row[4 * i]; sr[i] = Math.sqrt(Math.max(0, row[4 * i + 2])); }
        section.current = { x: sx, u: su, rms: sr };
      }
      drawOverlay();
    },
  });

  function drawOverlay() {
    const g = sizeCanvas(ovRef.current, box.w, box.h, box.dpr);
    if (!g) return;
    const P = pRef.current;
    const col = themeColors(ovRef.current!);
    g.clearRect(0, 0, box.w, box.h);
    g.strokeStyle = col.rule; g.lineWidth = 1;
    g.strokeRect(Math.round(rect.x) - 0.5, Math.round(rect.y) - 0.5, Math.round(rect.w) + 1, Math.round(rect.h) + 1);
    const pxm = rect.w / DOMAIN.Lx;
    // predicted nodal lines
    if (P.nodal && P.mode === 'points' && P.sources.length === 2) {
      const [a, b] = P.sources as Src[];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      const lam = DOMAIN.c0 / P.freq;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const ax = Math.atan2(b.y - a.y, b.x - a.x); // source axis
      const dphi = b.ph - a.ph;
      g.save(); g.setLineDash([4, 5]); g.strokeStyle = col.ink2; g.globalAlpha = 0.7; g.lineWidth = 1;
      for (let m = -12; m <= 12; m++) {
        // path difference r_a - r_b = d sinθ (θ from the bisector); nodes where it equals (m + 1/2)λ + Δφλ/2π
        const sn = ((m + 0.5) * lam - (dphi / (2 * Math.PI)) * lam) / d;
        if (Math.abs(sn) > 1) continue;
        const th = Math.asin(sn);
        for (const side of [1, -1]) {
          const dir = ax + side * (Math.PI / 2) - side * th;
          const [x0, y0] = toScreen(mx, my);
          g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(dir) * 2000, y0 - Math.sin(dir) * 2000); g.stroke();
        }
      }
      g.restore();
    }
    // section line
    const [, sy] = toScreen(0, P.section.y);
    g.save(); g.setLineDash([2, 4]); g.strokeStyle = col.cobalt; g.globalAlpha = 0.85;
    g.beginPath(); g.moveTo(rect.x, sy); g.lineTo(rect.x + rect.w, sy); g.stroke(); g.restore();
    g.fillStyle = col.cobalt; g.beginPath(); g.moveTo(rect.x - 1, sy - 6); g.lineTo(rect.x + 8, sy); g.lineTo(rect.x - 1, sy + 6); g.fill();
    // walls being drawn
    const d = drag.current;
    if (d && d.kind === 'wall') {
      const [x0, y0] = toScreen(d.x0, d.y0), [x1, y1] = toScreen(d.x1, d.y1);
      g.strokeStyle = col.ink; g.lineWidth = 2.5; g.setLineDash([6, 4]);
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]);
    }
    // sources
    if (P.mode === 'points') {
      (P.sources as Src[]).forEach((s, i) => {
        const [x, y] = toScreen(s.x, s.y);
        g.strokeStyle = col.sodium; g.lineWidth = sel === i ? 2.5 : 1.6;
        g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.stroke();
        g.fillStyle = col.sodium; g.beginPath(); g.arc(x, y, 2.2, 0, Math.PI * 2); g.fill();
        if (sel === i) { g.font = `11px ${col.ui}`; g.fillStyle = col.ink; g.textAlign = 'left'; g.fillText(`S${i + 1}`, x + 10, y - 8); }
      });
    } else {
      const [x] = toScreen(0.035, 0);
      g.strokeStyle = col.sodium; g.globalAlpha = 0.8; g.lineWidth = 1.5; g.setLineDash([3, 3]);
      g.beginPath(); g.moveTo(x, rect.y); g.lineTo(x, rect.y + rect.h); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      g.font = `11px ${col.ui}`; g.fillStyle = col.sodium; g.textAlign = 'center'; g.fillText('line source', x, rect.y - 6);
    }
    // probe
    const [px, py] = toScreen(P.probe.x, P.probe.y);
    g.strokeStyle = col.ink; g.lineWidth = 1.4;
    g.beginPath(); g.arc(px, py, 8, 0, Math.PI * 2); g.moveTo(px - 12, py); g.lineTo(px - 4, py); g.moveTo(px + 4, py); g.lineTo(px + 12, py); g.moveTo(px, py - 12); g.lineTo(px, py - 4); g.moveTo(px, py + 4); g.lineTo(px, py + 12); g.stroke();
    g.font = `11px ${col.ui}`; g.fillStyle = col.ink; g.textAlign = 'left'; g.fillText('probe', px + 12, py - 10);
    drawScaleBar(g, rect.x + 14, rect.y + rect.h - 14, pxm, 0.05, '5 cm', col.ink2, col.ui);
  }

  // ---- pointer interaction ----
  const hit = (sx: number, sy: number) => {
    const P = pRef.current;
    if (P.mode === 'points') {
      const k = (P.sources as Src[]).findIndex((s) => { const [x, y] = toScreen(s.x, s.y); return Math.hypot(x - sx, y - sy) < 13; });
      if (k >= 0) return { kind: 'src' as const, i: k };
    }
    const [px, py] = toScreen(P.probe.x, P.probe.y);
    if (Math.hypot(px - sx, py - sy) < 13) return { kind: 'probe' as const };
    const [, ly] = toScreen(0, P.section.y);
    if (Math.abs(ly - sy) < 6 && sx >= rect.x - 4 && sx <= rect.x + rect.w) return { kind: 'section' as const };
    return null;
  };
  const clampW = (x: number, y: number) => [Math.min(DOMAIN.Lx - 0.004, Math.max(0.004, x)), Math.min(DOMAIN.Ly - 0.004, Math.max(0.004, y))] as const;
  const local = (e: React.PointerEvent) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };

  const onDown = (e: React.PointerEvent) => {
    const [sx, sy] = local(e);
    const [wx, wy] = clampW(...toWorld(sx, sy));
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const h = hit(sx, sy);
    if (tool === 'move') {
      drag.current = h;
      setSel(h && h.kind === 'src' ? h.i : null);
    } else if (tool === 'source') {
      if (p.mode !== 'points') set({ mode: 'points', sources: [{ x: wx, y: wy, ph: 0 }] });
      else if (p.sources.length < 8) { set({ sources: [...p.sources, { x: wx, y: wy, ph: 0 }] }); setSel(p.sources.length); }
      else setNote('Eight sources is the limit.');
    } else if (tool === 'wall') {
      drag.current = { kind: 'wall', x0: wx, y0: wy, x1: wx, y1: wy };
    } else if (tool === 'erase') {
      if (h && h.kind === 'src') { set({ sources: p.sources.filter((_: Src, i: number) => i !== h.i) }); setSel(null); return; }
      const walls = p.walls as Seg[];
      const k = walls.findIndex((s) => distSeg(wx, wy, s) < 0.006);
      if (k >= 0) set({ walls: walls.filter((_, i) => i !== k) });
    }
  };
  const onMove = (e: React.PointerEvent) => {
    const [sx, sy] = local(e);
    const d = drag.current;
    const el = e.currentTarget as HTMLElement;
    if (!d) {
      const h = tool === 'move' ? hit(sx, sy) : null;
      el.style.cursor = tool === 'move' ? (h ? (h.kind === 'section' ? 'ns-resize' : 'grab') : 'default') : tool === 'erase' ? 'not-allowed' : 'crosshair';
      return;
    }
    const [wx, wy] = clampW(...toWorld(sx, sy));
    el.style.cursor = 'grabbing';
    if (d.kind === 'src') set({ sources: p.sources.map((s: Src, i: number) => (i === d.i ? { ...s, x: wx, y: wy } : s)) });
    else if (d.kind === 'probe') set({ probe: { x: wx, y: wy } });
    else if (d.kind === 'section') set({ section: { y: wy } });
    else if (d.kind === 'wall') { d.x1 = wx; d.y1 = wy; }
  };
  const onUp = () => {
    const d = drag.current;
    if (d && d.kind === 'wall' && Math.hypot(d.x1 - d.x0, d.y1 - d.y0) > 0.004) {
      set({ walls: [...p.walls, { x1: d.x0, y1: d.y0, x2: d.x1, y2: d.y1 }] });
    }
    drag.current = null;
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (sel === null || p.mode !== 'points') return;
    const st = e.shiftKey ? 0.005 : 0.001;
    const mv: Record<string, [number, number]> = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, st], ArrowDown: [0, -st] };
    if (mv[e.key]) {
      e.preventDefault();
      set({ sources: p.sources.map((s: Src, i: number) => (i === sel ? { ...s, x: clampW(s.x + mv[e.key][0], s.y)[0], y: clampW(s.x, s.y + mv[e.key][1])[1] } : s)) });
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      set({ sources: p.sources.filter((_: Src, i: number) => i !== sel) }); setSel(null);
    }
  };

  // ---- measurements ----
  const lam = DOMAIN.c0 / p.freq;
  const t = trace.current;
  const times = t.times(), vals = t.values();
  const fMeas = zeroCrossFreq(times, vals);
  const probeRms = (() => { if (vals.length < 20) return NaN; let s = 0; for (const v of vals) s += v * v; return Math.sqrt(s / vals.length); })();
  const two = p.mode === 'points' && p.sources.length === 2;
  const dsep = two ? Math.hypot(p.sources[1].x - p.sources[0].x, p.sources[1].y - p.sources[0].y) : 0;
  const nodalCount = two ? (() => { let n = 0; for (let m = -20; m <= 20; m++) if (Math.abs(((m + 0.5) * lam) / dsep) <= 1) n++; return n; })() : 0;
  const playback = (PER_FRAME * run.speed * grid.dt * 60);

  useExport(() => {
    if (t.length < 2) return null;
    return {
      filename: `qphy-ripple-probe-${Date.now()}.csv`,
      csv: buildCSV({
        study: meta.title, model: 'u_tt + σu_t = c²∇²u + s, leapfrog, 512×320 cells, Δx = 0.625 mm, Δt = 1.25 ms',
        quantity: 'surface displacement u at the probe (arbitrary units; the equation is linear)',
        probe_m: `${fix(p.probe.x, 4)}, ${fix(p.probe.y, 4)}`, frequency_Hz: String(p.freq), sources: JSON.stringify(p.sources), barrier: p.barrier, medium: `${p.medium} n=${p.index}`,
        exported: new Date().toISOString(),
      }, [{ name: 't', unit: 's' }, { name: 'u', unit: 'a.u.' }], t.rows()),
    };
  });

  const legend = p.view === 'height'
    ? <ColorBar map="signedNight" min={-1 / p.gain} max={1 / p.gain} signed label="Displacement u" unit="a.u." />
    : p.view === 'intensity'
      ? <ColorBar map="incandescent" min={0} max={1 / (p.gain * 0.9)} label="RMS displacement √⟨u²⟩" unit="a.u." />
      : <div className="cbar"><div className="cbar-label">Projected light: bright where the surface focuses (crest curvature)</div></div>;

  const instruments = (
    <>
      <Plot
        get={() => ({ series: [{ name: 'u at probe', color: 'var(--sodium)', x: trace.current.times(), y: trace.current.values() }] })}
        xLabel="t (s)" yLabel="u (a.u.)" y="sym" minSpan={0.05} height={130} title="Probe record" legend={false}
      />
      <Plot
        get={() => ({ series: [
          { name: 'u(x)', color: 'var(--sodium)', x: section.current.x, y: section.current.u, width: 1.5 },
          { name: '√⟨u²⟩(x)', color: 'var(--cobalt)', x: section.current.x, y: section.current.rms, width: 2 },
        ] })}
        data={{ series: [{ name: 'u(x)', color: 'var(--sodium)', y: [] }, { name: '√⟨u²⟩(x)', color: 'var(--cobalt)', y: [] }] }}
        xLabel="x (cm)" yLabel="u (a.u.)" y="sym" x={[0, 32]} height={130} title="Section along the dashed line"
      />
    </>
  );

  return (
    <StudyLayout
      hide={[
        ...(p.barrier === 'none' ? ['barrierX', 'slitWidth', 'slitSep', 'nSlits'] : p.barrier === 'single' ? ['slitSep', 'nSlits'] : p.barrier === 'double' ? ['nSlits'] : []),
        ...(p.medium === 'uniform' ? ['index'] : []),
        ...(p.mode === 'points' && p.sources.length === 2 ? [] : ['nodal']),
      ]}
      stageLabel="Ripple tank. Drag sources and the probe, or use the source list in the notebook for keyboard control."
      stage={
        <div ref={boxRef} className="stage-fill" tabIndex={0} onKeyDown={onKey}>
          <canvas ref={glRef} className="layer" style={{ width: box.w, height: box.h }} aria-hidden />
          <canvas ref={ovRef} className="layer" style={{ width: box.w, height: box.h, touchAction: 'none' }}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
            role="img" aria-label={`Wave field. ${p.mode === 'points' ? `${p.sources.length} point sources` : 'plane wave'} at ${p.freq} hertz, barrier ${p.barrier}, medium ${p.medium}.`}
          />
          <Tools<Tool> value={tool} onChange={setTool} tools={[
            { id: 'move', label: 'Move' }, { id: 'source', label: 'Add source' }, { id: 'wall', label: 'Draw wall' }, { id: 'erase', label: 'Erase' },
          ]} />
          {err ? <StageNote tone="warn">{err}</StageNote> : note ? <StageNote>{note}</StageNote> : null}
        </div>
      }
      legend={legend}
      instruments={instruments}
      setup={
        <div className="ctl-group">
          <h4>Point sources</h4>
          {p.mode === 'points' ? (
            <ul className="srclist">
              {(p.sources as Src[]).map((s, i) => (
                <li key={i} className={sel === i ? 'on' : ''}>
                  <button className="linkish" onClick={() => setSel(i)}>S{i + 1}</button>
                  <span>{fix(s.x * 100, 1)}, {fix(s.y * 100, 1)} cm</span>
                  <NumberControl label="phase" value={s.ph} min={-Math.PI} max={Math.PI} step={0.05} unit="rad" digits={2}
                    onChange={(v) => set({ sources: p.sources.map((q: Src, k: number) => (k === i ? { ...q, ph: v } : q)) })} />
                  <button className="icon-btn" aria-label={`Remove source ${i + 1}`} onClick={() => set({ sources: p.sources.filter((_: Src, k: number) => k !== i) })}><I.minus /></button>
                </li>
              ))}
            </ul>
          ) : <p className="ctl-hint">A line source drives a plane wave from the left.</p>}
          <div className="row-btns">
            <Btn onClick={() => set({ mode: 'points', sources: [...(p.mode === 'points' ? p.sources : []), { x: 0.16, y: 0.1, ph: 0 }].slice(0, 8) })}><I.plus /> Add source</Btn>
            {p.walls.length ? <Btn onClick={() => set({ walls: [] })}>Clear drawn walls</Btn> : null}
          </div>
        </div>
      }
      readouts={
        <Readouts items={[
          { label: 'Wavelength λ = c₀/f', value: fix(lam * 1000, 1), unit: 'mm' },
          { label: 'Cells per wavelength', value: fix(lam / dx, 1) },
          { label: 'Courant number', value: fix(DOMAIN.courant, 2), note: 'stable below 0.707' },
          { label: 'Simulated time', value: fix(sim.current?.t ?? 0, 3), unit: 's' },
          { label: 'Playback', value: fix(playback, 2), unit: '× real time' },
          { label: 'Probe frequency (zero crossings)', value: Number.isFinite(fMeas) ? fix(fMeas, 2) : 'collecting', unit: Number.isFinite(fMeas) ? 'Hz' : undefined, note: `set ${fix(p.freq, 1)} Hz` },
          { label: 'Probe RMS displacement', value: Number.isFinite(probeRms) ? fmt(probeRms, 3) : 'collecting', unit: Number.isFinite(probeRms) ? 'a.u.' : undefined },
          ...(two ? [{ label: 'Source spacing d / λ', value: fix(dsep / lam, 2), note: `${nodalCount} far-field nodal lines per side` }] : []),
        ]} caption="Wavelength and Courant number come from the model; frequency and RMS are measured from the probe record." />
      }
    />
  );
}

function distSeg(x: number, y: number, s: Seg) {
  const vx = s.x2 - s.x1, vy = s.y2 - s.y1;
  const t = Math.max(0, Math.min(1, ((x - s.x1) * vx + (y - s.y1) * vy) / (vx * vx + vy * vy || 1e-12)));
  return Math.hypot(x - (s.x1 + t * vx), y - (s.y1 + t * vy));
}
