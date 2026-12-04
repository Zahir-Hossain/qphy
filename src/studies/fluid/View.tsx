import { useEffect, useRef, useState } from 'react';
import type { ViewProps } from '../types';
import { GPU } from '../../gl/gpu';
import { Fluid } from '../../gl/fluid';
import { useBox, sizeCanvas, ColorBar, StageNote } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts } from '../../ui/controls';
import { useSim, useOnReset, useTicker, useExport } from '../../ui/run';
import { fitRect, themeColors, localPoint } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { Trace, zeroCrossFreq } from '../../lib/ring';
import { fix, fmt } from '../../lib/format';
import { buildCSV } from '../../lib/host';

const W = 256, H = 128;
const PROBE = { x: 0.9, y: 0.5 };

function mask(p: any) {
  const m = new Float32Array(W * H);
  const R = (p.D / 2) * H;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = i + 0.5, y = j + 0.5;
    let s = false;
    if (p.obstacle === 'cylinder') s = (x - 0.4 * H) ** 2 + (y - 0.5 * H) ** 2 < R * R;
    else if (p.obstacle === 'pair') s = (x - 0.4 * H) ** 2 + (y - 0.36 * H) ** 2 < R * R || (x - 0.4 * H) ** 2 + (y - 0.64 * H) ** 2 < R * R;
    else if (p.obstacle === 'plate') {
      const a = (25 * Math.PI) / 180, cx = 0.4 * H, cy = 0.5 * H;
      const u = (x - cx) * Math.cos(a) + (y - cy) * Math.sin(a), v = -(x - cx) * Math.sin(a) + (y - cy) * Math.cos(a);
      s = Math.abs(u) < 1.6 && Math.abs(v) < R;
    }
    m[j * W + i] = s ? 1 : 0;
  }
  return m;
}

export default function FluidView({ p, meta }: ViewProps) {
  const [boxRef, box] = useBox<HTMLDivElement>();
  const glRef = useRef<HTMLCanvasElement>(null);
  const ovRef = useRef<HTMLCanvasElement>(null);
  const sim = useRef<Fluid | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const probe = useRef(new Trace(2000, 1));
  const diag = useRef({ div: NaN, rms: NaN, frame: 0 });
  const stir = useRef<{ x: number; y: number; px: number; py: number; on: boolean }>({ x: 0, y: 0, px: 0, py: 0, on: false });
  useTicker(5);

  const reset = () => { const s = sim.current; if (!s) return; s.setMask(mask(p)); s.reset(p.U); probe.current.clear(); };
  useEffect(() => {
    const r = GPU.create(glRef.current!);
    if (typeof r === 'string') { setErr(r); return; }
    sim.current = new Fluid(r, W, H);
    reset();
    return () => { sim.current = null; r.dispose(); };
  }, []);
  useEffect(reset, [p.obstacle, p.D]);
  useEffect(() => { probe.current.clear(); }, [p.U, p.nu]);
  useOnReset(reset);

  const dt = (0.5 * (1 / H)) / Math.max(p.U, 0.5);
  const rect = fitRect(box.w, box.h, W / H, box.w < 600 ? 8 : 22, box.w < 600 ? 40 : 48);

  useSim({
    perFrame: 2,
    step: (n) => {
      const s = sim.current;
      if (!s) return;
      for (let k = 0; k < n; k++) {
        const st = stir.current;
        let force = null, dye = null;
        if (st.on) {
          const i = ((st.x - rect.x) / rect.w) * W, j = ((rect.y + rect.h - st.y) / rect.h) * H;
          const fx = ((st.x - st.px) / rect.w) * 2 / (dt * 6), fy = (-(st.y - st.py) / rect.h) / (dt * 6);
          force = { at: [i, j] as [number, number], f: [fx, fy] as [number, number], rad: 6 };
          dye = { at: [i, j] as [number, number], rad: 5, amount: 0.25 };
          st.px = st.x; st.py = st.y;
        }
        s.step(dt, p.U, p.U > 0, p.nu, force, dye, p.streaks);
      }
      const d = diag.current;
      if (++d.frame % 4 === 0) {
        const v = s.velocity();
        const k = Math.floor(PROBE.y * H) * W + Math.floor(PROBE.x * H);
        probe.current.push(s.t, v[4 * k + 1]);
      }
      if (d.frame % 40 === 0) {
        const dv = s.divergence(p.U, p.U > 0);
        let mx = 0, ss = 0;
        for (let k = 0; k < W * H; k++) { const a = Math.abs(dv[4 * k]); mx = Math.max(mx, a); ss += a * a; }
        const sc = 1 / H / Math.max(p.U, 0.1);
        d.div = mx * sc; d.rms = Math.sqrt(ss / (W * H)) * sc;
      }
    },
    draw: () => {
      const s = sim.current, c = glRef.current;
      if (!s || !c || box.w < 10) return;
      const dpr = box.dpr;
      const Wd = Math.round(box.w * dpr), Hd = Math.round(box.h * dpr);
      if (c.width !== Wd || c.height !== Hd) { c.width = Wd; c.height = Hd; }
      const sc = p.view === 'vorticity' ? 0.04 / Math.max(p.U, 0.3) : 0.7 / Math.max(p.U, 0.3);
      s.draw(p.view, sc, [rect.x * dpr, (box.h - rect.y - rect.h) * dpr, rect.w * dpr, rect.h * dpr], [0.059, 0.086, 0.106]);
      const g = sizeCanvas(ovRef.current, box.w, box.h, box.dpr);
      if (g) {
        const col = themeColors(ovRef.current!);
        g.clearRect(0, 0, box.w, box.h);
        g.strokeStyle = col.ink2; g.lineWidth = 2;
        g.beginPath(); g.moveTo(rect.x, rect.y); g.lineTo(rect.x + rect.w, rect.y); g.moveTo(rect.x, rect.y + rect.h); g.lineTo(rect.x + rect.w, rect.y + rect.h); g.stroke();
        const PX = rect.x + (PROBE.x / 2) * rect.w, PY = rect.y + rect.h - PROBE.y * rect.h;
        g.strokeStyle = col.sodium; g.lineWidth = 1.4; g.beginPath(); g.arc(PX, PY, 6, 0, Math.PI * 2); g.stroke();
        g.font = `11px ${col.ui}`; g.fillStyle = col.ink2; g.textAlign = 'left';
        g.fillText('probe: vertical velocity', PX + 9, PY - 9);
        if (p.U > 0) { g.textAlign = 'left'; g.fillText(`inflow U = ${p.U} H/s`, rect.x + 6, rect.y - 8); }
        g.textAlign = 'right'; g.fillText(`t = ${fix(s.t, 2)} s`, rect.x + rect.w, rect.y - 8);
      }
    },
  });

  const fSh = zeroCrossFreq(probe.current.times(), probe.current.values());
  const St = (fSh * p.D) / Math.max(p.U, 1e-9);
  const Re = p.nu > 0 ? (p.U * p.D) / p.nu : Infinity;

  useExport(() => (probe.current.length < 2 ? null : {
    filename: `qphy-fluid-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, setup: `${p.obstacle}, D = ${p.D} H, U = ${p.U} H/s, ν = ${p.nu} H²/s`, probe: 'vertical velocity at x = 0.9 H, y = 0.5 H', method: 'stable fluids 256×128', exported: new Date().toISOString() }, [{ name: 't', unit: 's' }, { name: 'v_y', unit: 'H/s' }], probe.current.rows()),
  }));

  return (
    <StudyLayout
      stageLabel="Flow in a channel. Drag across the water to push it and add dye."
      hide={p.obstacle === 'none' ? ['D'] : []}
      stage={
        <div ref={boxRef} className="stage-fill">
          <canvas ref={glRef} className="layer" style={{ width: box.w, height: box.h }} aria-hidden />
          <canvas ref={ovRef} className="layer" style={{ width: box.w, height: box.h, cursor: 'crosshair', touchAction: 'none' }}
            onPointerDown={(e) => { const [x, y] = localPoint(e); stir.current = { x, y, px: x, py: y, on: true }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }}
            onPointerMove={(e) => { if (!stir.current.on) return; const [x, y] = localPoint(e); stir.current.x = x; stir.current.y = y; }}
            onPointerUp={() => { stir.current.on = false; }}
            role="img" aria-label={`Channel flow past ${p.obstacle}, showing ${p.view}.`} />
          {err ? <StageNote tone="warn">{err}</StageNote> : null}
        </div>
      }
      legend={p.view === 'vorticity' ? <ColorBar map="signedNight" min={-25 * Math.max(p.U, 0.3)} max={25 * Math.max(p.U, 0.3)} signed label="Vorticity ω (positive anticlockwise)" unit="1/s" /> : p.view === 'speed' ? <ColorBar map="incandescent" min={0} max={1.43 * Math.max(p.U, 0.3)} label="Speed |u|" unit="H/s" /> : <div className="cbar"><div className="cbar-label">Dye: a passive tracer carried by the flow</div></div>}
      instruments={
        <Plot get={() => ({ series: [{ name: 'v_y', color: 'var(--sodium)', x: probe.current.times(), y: probe.current.values() }] })} xLabel="t (s)" yLabel="v_y at probe (H/s)" y="sym" minSpan={0.05} height={140} title="Wake probe" legend={false} />
      }
      readouts={
        <Readouts items={[
          { label: 'Reynolds number UD/ν', value: Number.isFinite(Re) ? fix(Re, 0) : '∞ (numerical only)', note: 'upper bound: numerical diffusion adds viscosity' },
          { label: 'Shedding frequency', value: Number.isFinite(fSh) ? fix(fSh, 3) : 'collecting', unit: Number.isFinite(fSh) ? 'Hz' : undefined },
          { label: 'Strouhal number fD/U', value: Number.isFinite(St) && p.obstacle !== 'none' ? fix(St, 3) : 'n/a', note: 'cylinder experiments: about 0.2' },
          { label: 'Blockage D/H', value: p.obstacle === 'none' ? 'n/a' : fix(p.D, 2) },
          { label: 'Divergence check (RMS)', value: Number.isFinite(diag.current.rms) ? fmt(diag.current.rms, 2) : '…', note: `|∇·u| Δx / U after projection; largest ${Number.isFinite(diag.current.div) ? fmt(diag.current.div, 2) : '…'}, in the cells touching an obstacle`, tone: diag.current.rms < 0.005 ? 'ok' : 'warn' },
          { label: 'Time step', value: fmt(dt, 3), unit: 's' },
        ]} />
      }
    />
  );
}
