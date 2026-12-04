import { useEffect, useRef } from 'react';
import type { ViewProps } from '../types';
import { rk4 } from '../../engines/pendulum';
import { lorenzF, Benettin, hopfRho } from '../../engines/lorenz';
import { useBox, sizeCanvas } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts } from '../../ui/controls';
import { useSim, useOnReset, useTicker, useExport } from '../../ui/run';
import { themeColors, localPoint, glowTrail, glowDot, mix, stageUnit } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { Trace } from '../../lib/ring';
import { fix, fmt } from '../../lib/format';
import { buildCSV } from '../../lib/host';

const DT = 0.002;

export default function LorenzView({ p, meta }: ViewProps) {
  const [boxRef, box] = useBox<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);
  const f = lorenzF(p as any);
  // Above the Hopf threshold, start on the attractor: run 30 time units from (1, 1, 1) first, then trace 60 more
  // as the faint shape. Below it the approach to rest is the story, so start at (1, 1, 1) itself.
  const prep = () => {
    let y = [1, 1, 1];
    if (p.rho > 24.74) for (let k = 0; k < 15000; k++) y = rk4(f, y, DT);
    const ghost: number[] = [];
    let g = y.slice(); ghost.push(g[0], g[1], g[2]);
    for (let k = 0; k < 30000; k++) { g = rk4(f, g, DT); if (k % 4 === 0) ghost.push(g[0], g[1], g[2]); }
    let R = 1; const zc = Math.max(1, p.rho - 1);
    for (let i = 0; i < ghost.length; i += 3) R = Math.max(R, Math.hypot(ghost[i], ghost[i + 1], ghost[i + 2] - zc));
    return { y0: y, ghost, R };
  };
  const pre = useRef(prep());
  const st = useRef({ a: pre.current.y0.slice(), b: [pre.current.y0[0] + p.delta, pre.current.y0[1], pre.current.y0[2]], t: 0 });
  const ly = useRef(new Benettin(p as any, pre.current.y0));
  const ta = useRef<number[]>([]), tb = useRef<number[]>([]);
  const tr = useRef(new Trace(3000, 3));
  const view = useRef({ az: 0.05, el: 0.22, drag: null as null | [number, number], spin: true });
  useTicker(6);

  const restart = () => {
    pre.current = prep();
    const y0 = pre.current.y0;
    st.current = { a: y0.slice(), b: [y0[0] + p.delta, y0[1], y0[2]], t: 0 }; ly.current = new Benettin(p as any, y0); ta.current = []; tb.current = []; tr.current.clear();
  };
  useEffect(restart, [p.sigma, p.rho, p.beta, p.delta]);
  useOnReset(restart);
  const maxPts = Math.round(p.trail / (DT * 5)) * 3;

  useSim({
    perFrame: 5,
    step: (n) => {
      const s = st.current;
      for (let k = 0; k < n * 2; k++) {
        s.a = rk4(f, s.a, DT); s.b = rk4(f, s.b, DT); s.t += DT; ly.current.step(DT, f);
        if (Math.round(s.t / DT) % 5 === 0) { ta.current.push(...s.a); tb.current.push(...s.b); }
      }
      if (ta.current.length > maxPts) { ta.current.splice(0, ta.current.length - maxPts); tb.current.splice(0, tb.current.length - maxPts); }
      tr.current.push(s.t, s.a[0], s.b[0], Math.hypot(s.a[0] - s.b[0], s.a[1] - s.b[1], s.a[2] - s.b[2]));
      if (view.current.spin && !view.current.drag) view.current.az += 0.002;
    },
    draw: () => draw(),
  });

  function draw() {
    const g = sizeCanvas(cv.current, box.w, box.h, box.dpr);
    if (!g || box.w < 10) return;
    const col = themeColors(cv.current!);
    g.clearRect(0, 0, box.w, box.h);
    const { az, el } = view.current;
    const ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el);
    const zc = Math.max(1, p.rho - 1);
    const k = (0.44 * Math.min(box.w, box.h * 1.15)) / pre.current.R;
    const P = (x: number, y: number, z: number): [number, number] => { const X = ca * x - sa * y, Y1 = sa * x + ca * y; return [box.w / 2 + X * k, box.h / 2 - (ce * (z - zc) - se * Y1) * k]; };
    const proj = (pts: number[]) => { const out = new Float32Array((pts.length / 3) * 2); for (let i = 0, j = 0; i < pts.length; i += 3, j += 2) { const q = P(pts[i], pts[i + 1], pts[i + 2]); out[j] = q[0]; out[j + 1] = q[1]; } return out; };
    // the attractor itself, traced once in advance: the shape every forecast lives on
    const gh = pre.current.ghost;
    // opaque and thinned: a transparent self-crossing path is far slower to draw, and looks the same here
    const u = stageUnit(box);
    g.save(); g.strokeStyle = mix(col.ink3, col.ground, col.dark ? 0.78 : 0.7); g.lineWidth = 0.8 * u; g.beginPath();
    for (let i = 0; i < gh.length; i += 9) { const q = P(gh[i], gh[i + 1], gh[i + 2]); if (i === 0) g.moveTo(q[0], q[1]); else g.lineTo(q[0], q[1]); }
    g.stroke(); g.restore();
    glowTrail(g, proj(tb.current), col.cobalt, { width: 1.8 * u, glow: col.dark, segments: 32 });
    glowTrail(g, proj(ta.current), col.sodium, { width: 2 * u, glow: col.dark, segments: 32 });
    const s = st.current;
    const qb = P(s.b[0], s.b[1], s.b[2]), qa = P(s.a[0], s.a[1], s.a[2]);
    glowDot(g, qb[0], qb[1], 4 * u, col.cobalt, col.dark);
    glowDot(g, qa[0], qa[1], 4.5 * u, col.sodium, col.dark);
    if (p.rho > 1 && !col.quiet) for (const sg of [1, -1]) { const c0 = Math.sqrt(p.beta * (p.rho - 1)); const [X, Y] = P(sg * c0, sg * c0, p.rho - 1); g.strokeStyle = col.ink3; g.lineWidth = u; g.beginPath(); g.arc(X, Y, 5 * u, 0, Math.PI * 2); g.stroke(); }
    g.font = `${(12 * u).toFixed(1)}px ${col.ui}`; g.fillStyle = col.ink2; g.textAlign = 'left';
    if (!col.quiet) g.fillText(`t = ${fix(s.t, 2)}   gold: forecast 1, blue: forecast 2 (x offset ${fmt(p.delta, 1)}). Faint: the attractor. Circles: fixed points C±. Drag to turn.`, 16, 72);
    const d = Math.hypot(s.a[0] - s.b[0], s.a[1] - s.b[1], s.a[2] - s.b[2]);
    g.textAlign = 'right'; g.fillStyle = col.ink2;
    g.fillText(d < 1e-3 ? `the forecasts differ by ${fmt(d, 2)}` : d < 3 ? `the forecasts are drifting apart: ${fix(d, 2)}` : `the forecasts disagree completely: ${fix(d, 1)}`, box.w - 18, box.h - 18);
  }

  const T = tr.current;
  // Benettin two-trajectory estimate on a separate renormalised pair; shown once 10 time units are averaged
  const lyap = ly.current.t > 10 ? ly.current.value : NaN;
  const rhoH = hopfRho(p as any);

  useExport(() => (T.length < 2 ? null : {
    filename: `qphy-lorenz-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, parameters: `σ=${p.sigma}, ρ=${p.rho}, β=${p.beta}`, start: p.rho > 24.74 ? `a point on the attractor (reached from (1,1,1) after 30 time units), and the same point offset by ${p.delta} in x` : `(1,1,1) and (1+${p.delta},1,1)`, method: 'RK4, Δt = 0.002', exported: new Date().toISOString() }, [{ name: 't' }, { name: 'x1' }, { name: 'x2' }, { name: 'separation' }], T.rows()),
  }));

  return (
    <StudyLayout
      stageLabel="Lorenz attractor in three dimensions with two trajectories. Drag to rotate."
      stage={<div ref={boxRef} className="stage-fill"><canvas ref={cv} className="layer" style={{ width: box.w, height: box.h, cursor: 'grab', touchAction: 'none' }}
        onPointerDown={(e) => { view.current.drag = localPoint(e) as [number, number]; view.current.spin = false; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { const d = view.current.drag; if (!d) return; const [X, Y] = localPoint(e); view.current.az += (X - d[0]) * 0.01; view.current.el = Math.max(-1.4, Math.min(1.4, view.current.el + (Y - d[1]) * 0.01)); view.current.drag = [X, Y]; }}
        onPointerUp={() => { view.current.drag = null; }} role="img" aria-label="Lorenz attractor." /></div>}
      instruments={
        <>
          <Plot get={() => ({ series: [{ name: 'forecast 1', color: 'var(--sodium)', x: tr.current.times(), y: tr.current.values(0) }, { name: 'forecast 2', color: 'var(--cobalt)', x: tr.current.times(), y: tr.current.values(1), dash: [4, 3] }] })}
            data={{ series: [{ name: 'forecast 1', color: 'var(--sodium)', y: [] }, { name: 'forecast 2', color: 'var(--cobalt)', y: [], dash: [4, 3] }] }} xLabel="t" yLabel="x" y="sym" height={136} title="Convection speed x(t)" />
          <Plot get={() => ({ series: [{ name: 'separation', color: 'var(--verdigris)', x: tr.current.times(), y: tr.current.values(2) }] })} xLabel="t" yLabel="|δ| (log)" logY height={136} title="Distance between the forecasts" legend={false} />
        </>
      }
      readouts={
        <Readouts items={[
          { label: 'Largest Lyapunov exponent', value: Number.isFinite(lyap) ? fix(lyap, 3) : 'collecting', note: `Benettin method over t = ${fix(ly.current.t, 0)}; literature 0.906 at the classic values` },
          ...(Number.isFinite(lyap) && lyap > 0.05 ? [{ label: 'Horizon per ×10 precision', value: fix(Math.log(10) / lyap, 2), unit: 'time units' }] : []),
          { label: 'Hopf threshold ρ_H', value: fix(rhoH, 3), note: p.rho > rhoH ? 'above: fixed points unstable' : 'below: fixed points stable' },
          { label: 'Fixed points C±', value: p.rho > 1 ? `(±${fix(Math.sqrt(p.beta * (p.rho - 1)), 2)}, ±${fix(Math.sqrt(p.beta * (p.rho - 1)), 2)}, ${fix(p.rho - 1, 2)})` : 'none (only the origin)' },
        ]} />
      }
    />
  );
}
