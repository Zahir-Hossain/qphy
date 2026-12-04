import { useEffect, useRef } from 'react';
import type { ViewProps } from '../types';
import { rk4, doubleDeriv, doubleEnergy, singleDeriv, singleEnergy, exactPeriod, type Vec } from '../../engines/pendulum';
import { useBox, sizeCanvas, StageNote } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts } from '../../ui/controls';
import { useSim, useOnReset, useTicker, useExport, useRun } from '../../ui/run';
import { glowTrail, glowDot, themeColors, localPoint, stageUnit } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { Trace } from '../../lib/ring';
import { fmt, fix } from '../../lib/format';
import { buildCSV } from '../../lib/host';

const DT = 5e-4;
const rad = (d: number) => (d * Math.PI) / 180;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export default function PendulumView({ p, set, meta }: ViewProps) {
  const run = useRun();
  const [boxRef, box] = useBox<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);
  const dbl = p.kind === 'double';
  const st = useRef<{ y: Vec; ys: Vec | null; t: number; E0: number }>({ y: [], ys: null, t: 0, E0: 0 });
  const tr = useRef<number[]>([]);
  const trS = useRef<number[]>([]);
  const hist = useRef(new Trace(4000, 6)); // θ, ω, K, U, E, sep
  const periods = useRef<number[]>([]);
  const drag = useRef<1 | 2 | null>(null);
  useTicker(6);

  const P = { m1: p.m1, m2: p.m2, L1: p.L1, L2: p.L2, g: p.g };
  const f = dbl ? doubleDeriv(P) : singleDeriv(p.g, p.L1, p.gamma);
  const energy = (y: Vec) => (dbl ? doubleEnergy(P, y) : singleEnergy(p.m1, p.g, p.L1, y));

  const restart = () => {
    const y = dbl ? [rad(p.t1), rad(p.t2), 0, 0] : [rad(p.t1), 0];
    const ys = p.shadow ? (dbl ? [rad(p.t1 + p.delta), rad(p.t2), 0, 0] : [rad(p.t1 + p.delta), 0]) : null;
    st.current = { y, ys, t: 0, E0: energy(y).E };
    tr.current = []; trS.current = []; hist.current.clear(); periods.current = [];
  };
  useEffect(restart, [p.kind, p.t1, p.t2, p.m1, p.m2, p.L1, p.L2, p.g, p.gamma, p.shadow, p.delta]);
  useOnReset(restart);

  const pos = (y: Vec) => {
    const x1 = p.L1 * Math.sin(y[0]), y1 = -p.L1 * Math.cos(y[0]);
    if (!dbl) return [x1, y1, x1, y1];
    return [x1, y1, x1 + p.L2 * Math.sin(y[1]), y1 - p.L2 * Math.cos(y[1])];
  };

  useSim({
    perFrame: 33, // 16.5 ms of simulated time per frame: real time at 60 frames per second
    step: (n) => {
      const s = st.current;
      for (let k = 0; k < n; k++) {
        const prevW = s.y[dbl ? 2 : 1];
        s.y = rk4(f, s.y, DT);
        if (s.ys) s.ys = rk4(f, s.ys, DT);
        s.t += DT;
        // period of the single pendulum: successive turning points on the same side
        if (!dbl && prevW > 0 && s.y[1] <= 0) periods.current.push(s.t);
      }
      const [, , bx, by] = pos(s.y);
      tr.current.push(bx, by);
      if (s.ys) { const q = pos(s.ys); trS.current.push(q[2], q[3]); }
      const maxPts = Math.max(2, Math.round(p.trail / (33 * DT))) * 2;
      if (tr.current.length > maxPts) tr.current.splice(0, tr.current.length - maxPts);
      if (trS.current.length > maxPts) trS.current.splice(0, trS.current.length - maxPts);
      const e = energy(s.y);
      const sep = s.ys ? Math.sqrt(s.y.reduce((a, v, i) => a + (dbl && i < 2 ? wrap(v - s.ys![i]) : i < (dbl ? 2 : 1) ? wrap(v - s.ys![i]) : v - s.ys![i]) ** 2, 0)) : NaN;
      const th = dbl ? s.y[1] : s.y[0], om = dbl ? s.y[3] : s.y[1];
      hist.current.push(s.t, wrap(th), om, e.K, e.U, e.E, sep);
    },
    draw: () => draw(),
  });

  const scale = () => Math.min(box.w, box.h) / (2.25 * (p.L1 + (dbl ? p.L2 : 0)));
  const pivot = () => [box.w / 2, box.h * (dbl ? 0.47 : 0.36)];

  function draw() {
    const g = sizeCanvas(cv.current, box.w, box.h, box.dpr);
    if (!g || box.w < 10) return;
    const col = themeColors(cv.current!);
    g.clearRect(0, 0, box.w, box.h);
    const k = scale();
    const [ox, oy] = pivot();
    const S = (x: number, y: number) => [ox + x * k, oy - y * k];
    // trails of the lower bob: the paths actually computed, wider where the bob moved faster
    const trailPts = (t: number[]) => { const out = new Float32Array(t.length); for (let i = 0; i < t.length; i += 2) { const [X, Y] = S(t[i], t[i + 1]); out[i] = X; out[i + 1] = Y; } return out; };
    // lengths scale with the stage; the trail still thickens with speed
    const u = stageUnit(box);
    const speedW = (pts: Float32Array) => (i: number) => (i < 1 ? 1 : Math.min(3.6, 0.9 + 0.09 * Math.hypot(pts[2 * i] - pts[2 * i - 2], pts[2 * i + 1] - pts[2 * i - 1]))) * u;
    if (!col.quiet) { g.strokeStyle = col.rule; g.lineWidth = u; g.setLineDash([2 * u, 4 * u]); g.beginPath(); g.arc(ox, oy, (p.L1 + (dbl ? p.L2 : 0)) * k, 0, Math.PI * 2); g.stroke(); g.setLineDash([]); }
    const pS = trailPts(trS.current), pA = trailPts(tr.current);
    glowTrail(g, pS, col.cobalt, { width: speedW(pS), glow: col.dark, alpha: 0.75, segments: 32 });
    glowTrail(g, pA, col.sodium, { width: speedW(pA), glow: col.dark, segments: 32 });
    const drawPend = (y: Vec, ghost: boolean) => {
      const [x1, y1, x2, y2] = pos(y);
      const [X1, Y1] = S(x1, y1), [X2, Y2] = S(x2, y2);
      g.strokeStyle = ghost ? col.cobalt : col.ink; g.lineWidth = (ghost ? 1.2 : 2.2) * u; g.globalAlpha = ghost ? 0.6 : 1;
      if (ghost) g.setLineDash([4 * u, 3 * u]);
      g.beginPath(); g.moveTo(ox, oy); g.lineTo(X1, Y1); if (dbl) g.lineTo(X2, Y2); g.stroke(); g.setLineDash([]);
      const r1 = (7 + 3 * Math.cbrt(p.m1)) * u, r2 = (7 + 3 * Math.cbrt(p.m2)) * u;
      g.fillStyle = ghost ? col.ground : col.ink;
      g.beginPath(); g.arc(X1, Y1, r1, 0, Math.PI * 2); g.fill(); if (ghost) g.stroke();
      if (dbl) { if (ghost) { g.fillStyle = col.ground; g.beginPath(); g.arc(X2, Y2, r2, 0, Math.PI * 2); g.fill(); g.stroke(); } else glowDot(g, X2, Y2, r2, col.sodium, col.dark, 3 * u); }
      g.globalAlpha = 1;
    };
    if (st.current.ys) drawPend(st.current.ys, true);
    drawPend(st.current.y, false);
    g.fillStyle = col.ink; g.beginPath(); g.arc(ox, oy, 3.5 * u, 0, Math.PI * 2); g.fill();
    g.fillStyle = col.ink2; g.font = `${(12 * u).toFixed(1)}px ${col.ui}`; g.textAlign = 'right';
    g.fillText(`t = ${fix(st.current.t, 2)} s`, box.w - 18 * u, box.h - 16 * u);
  }

  const onDown = (e: React.PointerEvent) => {
    const [X, Y] = localPoint(e);
    const k = scale(); const [ox, oy] = pivot();
    const [x1, y1, x2, y2] = pos(st.current.y);
    const d1 = Math.hypot(ox + x1 * k - X, oy - y1 * k - Y), d2 = Math.hypot(ox + x2 * k - X, oy - y2 * k - Y);
    if (dbl && d2 < 18) drag.current = 2; else if (d1 < 18) drag.current = 1; else return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    run.pause();
  };
  const onMove = (e: React.PointerEvent) => {
    const [X, Y] = localPoint(e);
    const el = e.currentTarget as HTMLElement;
    const k = scale(); const [ox, oy] = pivot();
    if (!drag.current) {
      const [x1, y1, x2, y2] = pos(st.current.y);
      const near = Math.hypot(ox + x1 * k - X, oy - y1 * k - Y) < 18 || (dbl && Math.hypot(ox + x2 * k - X, oy - y2 * k - Y) < 18);
      el.style.cursor = near ? 'grab' : 'default';
      return;
    }
    el.style.cursor = 'grabbing';
    if (drag.current === 1) { const a = Math.atan2(X - ox, -(Y - oy) * -1); set({ t1: +((a * 180) / Math.PI).toFixed(1) }); }
    else { const [x1, y1] = pos(st.current.y); const bx = ox + x1 * k, by = oy - y1 * k; const a = Math.atan2(X - bx, Y - by); set({ t2: +((a * 180) / Math.PI).toFixed(1) }); }
  };

  // readouts
  const H = hist.current;
  const Es = H.values(4);
  const scaleE = (p.m1 + (dbl ? p.m2 : 0)) * p.g * (p.L1 + (dbl ? p.L2 : 0));
  const drift = Es.length > 1 ? (Es[Es.length - 1] - st.current.E0) / scaleE : 0;
  const lyap = (() => {
    if (!st.current.ys) return NaN;
    const t = H.times(), sp = H.values(5);
    const xs: number[] = [], ys: number[] = [];
    for (let i = 0; i < t.length; i++) if (sp[i] > 1e-7 && sp[i] < 0.1) { xs.push(t[i]); ys.push(Math.log(sp[i])); }
    if (xs.length < 30 || xs[xs.length - 1] - xs[0] < 1) return NaN;
    const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
    let num = 0, den = 0;
    for (let i = 0; i < xs.length; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
    return num / den;
  })();
  const pr = periods.current;
  const Tm = pr.length >= 2 ? (pr[pr.length - 1] - pr[0]) / (pr.length - 1) : NaN;
  const Tex = exactPeriod(p.g, p.L1, rad(p.t1));
  const T0 = 2 * Math.PI * Math.sqrt(p.L1 / p.g);

  useExport(() => (H.length < 2 ? null : {
    filename: `qphy-pendulum-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, system: p.kind, parameters: JSON.stringify(P), start_deg: `${p.t1}, ${p.t2}`, method: 'RK4, Δt = 0.5 ms', exported: new Date().toISOString() },
      [{ name: 't', unit: 's' }, { name: dbl ? 'theta2' : 'theta', unit: 'rad' }, { name: dbl ? 'omega2' : 'omega', unit: 'rad/s' }, { name: 'K', unit: 'J' }, { name: 'U', unit: 'J' }, { name: 'E', unit: 'J' }, { name: 'shadow_sep' }], H.rows()),
  }));

  return (
    <StudyLayout
      stageLabel="Pendulum. Drag a bob to set its starting angle."
      hide={[...(dbl ? ['gamma'] : ['t2', 'm2', 'L2']), ...(p.shadow ? [] : ['delta'])]}
      stage={
        <div ref={boxRef} className="stage-fill">
          <canvas ref={cv} className="layer" style={{ width: box.w, height: box.h, touchAction: 'none' }}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
            role="img" aria-label={`${dbl ? 'Double' : 'Single'} pendulum at t = ${fix(st.current.t, 1)} seconds.`} />
          {dbl && p.gamma > 0 ? <StageNote>Damping applies to the single pendulum only.</StageNote> : null}
        </div>
      }
      instruments={
        <>
          <Plot get={() => ({ series: [{ name: 'trajectory', color: 'var(--sodium)', x: hist.current.values(0), y: hist.current.values(1), kind: dbl ? 'points' : 'line', width: 1.2 }] })}
            xLabel={dbl ? 'θ₂ (rad)' : 'θ (rad)'} yLabel={dbl ? 'ω₂ (rad/s)' : 'ω (rad/s)'} x={[-Math.PI, Math.PI]} y="sym" height={140} title="Phase space" legend={false} />
          <Plot get={() => ({ series: [
            { name: 'kinetic', color: 'var(--sodium)', x: hist.current.times(), y: hist.current.values(2) },
            { name: 'potential', color: 'var(--cobalt)', x: hist.current.times(), y: hist.current.values(3) },
            { name: 'total', color: 'var(--ink)', x: hist.current.times(), y: hist.current.values(4), dash: [4, 3] },
          ] })} data={{ series: [{ name: 'kinetic', color: 'var(--sodium)', y: [] }, { name: 'potential', color: 'var(--cobalt)', y: [] }, { name: 'total', color: 'var(--ink)', y: [], dash: [4, 3] }] }}
            xLabel="t (s)" yLabel="energy (J)" height={140} title="Energy" />
          {p.shadow ? (
            <Plot get={() => ({ series: [{ name: 'separation', color: 'var(--verdigris)', x: hist.current.times(), y: hist.current.values(5) }] })}
              xLabel="t (s)" yLabel="|δ| (log)" logY height={140} title="Distance to the shadow run" legend={false} />
          ) : null}
        </>
      }
      readouts={
        <Readouts items={[
          { label: 'Simulated time', value: fix(st.current.t, 2), unit: 's' },
          { label: 'Energy drift ΔE / (mgL)', value: fmt(drift, 2), tone: Math.abs(drift) < 1e-5 || (!dbl && p.gamma > 0) ? 'ok' : 'warn', note: !dbl && p.gamma > 0 ? 'damped: energy is meant to fall' : 'RK4 is not symplectic' },
          ...(dbl ? [
            { label: 'Lyapunov estimate λ', value: Number.isFinite(lyap) ? fix(lyap, 2) : p.shadow ? 'collecting' : 'shadow off', unit: Number.isFinite(lyap) ? '1/s' : undefined },
            ...(Number.isFinite(lyap) && lyap > 0.05 ? [{ label: 'Horizon per ×10 precision', value: fix(Math.log(10) / lyap, 2), unit: 's' }] : []),
          ] : [
            { label: 'Small-angle period 2π√(L/g)', value: fix(T0, 4), unit: 's' },
            { label: 'Exact period (elliptic)', value: fix(Tex, 4), unit: 's', note: p.gamma > 0 ? 'valid without damping' : undefined },
            { label: 'Measured period', value: Number.isFinite(Tm) ? fix(Tm, 4) : 'collecting', unit: Number.isFinite(Tm) ? 's' : undefined },
          ]),
        ]} />
      }
    />
  );
}
