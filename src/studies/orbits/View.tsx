import { useEffect, useMemo, useRef, useState } from 'react';
import type { ViewProps } from '../types';
import { NBody, keplerElements, G, type Body } from '../../engines/nbody';
import { useBox, sizeCanvas, StageNote } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts, Btn, NumberControl } from '../../ui/controls';
import { useSim, useOnReset, useTicker, useExport, useRun } from '../../ui/run';
import { drawScaleBar, themeColors, worldMap, localPoint, arrow, glowTrail, glowDot } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { Trace } from '../../lib/ring';
import { fmt, fix } from '../../lib/format';
import { buildCSV } from '../../lib/host';
import { I } from '../../ui/icons';

const COLORS = ['--sodium', '--cobalt', '--verdigris', '--ink', '--warn'];

function toCom(bs: Body[]): Body[] {
  let M = 0, px = 0, py = 0, x = 0, y = 0;
  for (const q of bs) { M += q.m; px += q.m * q.vx; py += q.m * q.vy; x += q.m * q.x; y += q.m * q.y; }
  return bs.map((q) => ({ ...q, vx: q.vx - px / M, vy: q.vy - py / M, x: q.x - x / M, y: q.y - y / M }));
}

export default function OrbitsView({ p, set, meta }: ViewProps) {
  const run = useRun();
  const [boxRef, box] = useBox<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);
  const init = useMemo(() => toCom(p.bodies as Body[]), [p.bodies]);
  const sim = useRef<NBody>(new NBody(init, p.soft));
  const shadow = useRef<NBody | null>(null);
  const trails = useRef<number[][]>([]);
  const shTrail = useRef<number[]>([]);
  const diag = useRef(new Trace(2000, 3));
  const E0 = useRef(0), L0 = useRef(0);
  const revs = useRef<{ theta: number; last: number; crossings: number[] }>({ theta: 0, last: 0, crossings: [] });
  const drag = useRef<{ kind: 'pos' | 'vel'; i: number } | null>(null);
  const [sel, setSel] = useState(1);
  useTicker(6);

  const restart = () => {
    sim.current = new NBody(init, p.soft);
    if (p.shadow && init.length > 0) {
      const sb = init.map((q) => ({ ...q }));
      sb[0].x += p.nudge;
      shadow.current = new NBody(sb, p.soft);
    } else shadow.current = null;
    trails.current = init.map((q) => [q.x, q.y]);
    shTrail.current = [];
    diag.current.clear();
    const e = sim.current.energy();
    E0.current = e.E; L0.current = sim.current.angularMomentum();
    const r = init.length > 1 ? Math.atan2(init[1].y - init[0].y, init[1].x - init[0].x) : 0;
    revs.current = { theta: 0, last: r, crossings: [] };
  };
  useEffect(restart, [init, p.soft, p.shadow, p.nudge, p.order]);
  useOnReset(restart);

  const trailPts = Math.max(50, Math.round(p.trail / Math.max(p.dt, 0.004)));

  useSim({
    perFrame: Math.max(1, Math.round(0.004 / p.dt)),
    step: (n) => {
      const s = sim.current;
      const order = p.order === '2' ? 2 : 4;
      for (let k = 0; k < n; k++) {
        s.step(p.dt, order);
        shadow.current?.step(p.dt, order);
        if (s.b.length > 1) {
          const ang = Math.atan2(s.b[1].y - s.b[0].y, s.b[1].x - s.b[0].x);
          let d = ang - revs.current.last;
          if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
          const before = Math.floor(revs.current.theta / (2 * Math.PI));
          revs.current.theta += d;
          revs.current.last = ang;
          const after = Math.floor(revs.current.theta / (2 * Math.PI));
          if (after !== before) revs.current.crossings.push(s.t);
        }
        if (p.soft === 0 && s.b.length > 1) {
          const ms = s.minSeparation();
          const tdyn = Math.sqrt((ms.r ** 3) / (G * (s.b[ms.i].m + s.b[ms.j].m)));
          if (tdyn < 30 * p.dt) { run.stop(`bodies ${ms.i + 1} and ${ms.j + 1} came closer than Δt can resolve`); break; }
        }
      }
      s.b.forEach((q, i) => { const tr = trails.current[i] ?? (trails.current[i] = []); tr.push(q.x, q.y); if (tr.length > trailPts * 2) tr.splice(0, tr.length - trailPts * 2); });
      if (shadow.current) {
        const q = shadow.current.b[0];
        shTrail.current.push(q.x, q.y);
        if (shTrail.current.length > trailPts * 2) shTrail.current.splice(0, shTrail.current.length - trailPts * 2);
      }
      const e = s.energy();
      const dE = (e.E - E0.current) / Math.abs(E0.current || 1);
      const dL = (s.angularMomentum() - L0.current) / Math.max(Math.abs(L0.current), 1e-30);
      let sep = NaN;
      if (shadow.current) {
        let acc = 0;
        s.b.forEach((q, i) => { const r = shadow.current!.b[i]; acc += (q.x - r.x) ** 2 + (q.y - r.y) ** 2; });
        sep = Math.sqrt(acc);
      } else if (s.b.length > 1) sep = Math.hypot(s.b[1].x - s.b[0].x, s.b[1].y - s.b[0].y);
      diag.current.push(s.t, dE, dL, sep);
    },
    draw: () => draw(),
  });

  const half = p.span;
  const aspect = box.h > 0 ? box.w / box.h : 1.6;
  const dom = { x0: -half, x1: half, y0: -half / aspect, y1: half / aspect };
  const wm = worldMap({ x: 0, y: 0, w: box.w, h: box.h }, dom);
  const vscale = half / 20; // world length of a velocity arrow per AU/yr

  function draw() {
    const g = sizeCanvas(cv.current, box.w, box.h, box.dpr);
    if (!g || box.w < 10) return;
    const col = themeColors(cv.current!);
    const css = getComputedStyle(cv.current!);
    const colr = (i: number) => css.getPropertyValue(COLORS[i % COLORS.length]).trim();
    g.clearRect(0, 0, box.w, box.h);
    const { toS } = wm;
    // Lengths scale with the stage: at fixed pixel sizes a two-body system was
    // two 5 px dots joined by a 1.8 px thread on a 1068 by 948 canvas.
    const u = Math.max(1, Math.min(2.2, Math.min(box.w / 640, box.h / 560)));
    // faint reference rings at round distances
    g.strokeStyle = col.rule; g.lineWidth = u;
    const ringStep = half > 10 ? 5 : half > 3 ? 1 : half > 1.2 ? 0.5 : 0.25;
    const [cx, cy] = toS(0, 0);
    if (!col.quiet) for (let r = ringStep; r < half * 1.5; r += ringStep) { g.beginPath(); g.arc(cx, cy, r * wm.kx, 0, Math.PI * 2); g.stroke(); }
    // Kepler ellipse
    const s = sim.current;
    if (p.kepler && init.length === 2 && !col.quiet) {
      const el = keplerElements(init[0], init[1]);
      if (el.bound) {
        const M = init[0].m + init[1].m;
        g.save(); g.setLineDash([5 * u, 5 * u]); g.lineWidth = 1.2 * u;
        for (const [k, f] of [[1, init[0].m / M], [0, -init[1].m / M]] as const) {
          g.strokeStyle = colr(k);
          g.globalAlpha = 0.7;
          g.beginPath();
          for (let i = 0; i <= 360; i++) {
            const th = (i / 360) * 2 * Math.PI;
            const r = (el.a * (1 - el.e * el.e)) / (1 + el.e * Math.cos(th - el.omega));
            const [X, Y] = toS(f * r * Math.cos(th), f * r * Math.sin(th));
            if (i === 0) g.moveTo(X, Y); else g.lineTo(X, Y);
          }
          g.stroke();
        }
        g.restore();
      }
    }
    // trails: the computed paths, fading with age
    trails.current.forEach((tr, i) => {
      const pts = new Float32Array(tr.length);
      for (let k = 0; k < tr.length; k += 2) { const [X, Y] = toS(tr[k], tr[k + 1]); pts[k] = X; pts[k + 1] = Y; }
      glowTrail(g, pts, colr(i), { width: 1.8 * u, glow: col.dark, segments: 32 });
    });
    g.globalAlpha = 1;
    if (shTrail.current.length > 4) {
      g.strokeStyle = col.ink; g.globalAlpha = 0.45; g.setLineDash([3 * u, 3 * u]); g.lineWidth = 1.2 * u;
      g.beginPath();
      const t = shTrail.current;
      for (let k = 0; k < t.length; k += 2) { const [X, Y] = toS(t[k], t[k + 1]); if (k === 0) g.moveTo(X, Y); else g.lineTo(X, Y); }
      g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    }
    // bodies
    const atStart = s.t === 0;
    s.b.forEach((q, i) => {
      const [X, Y] = toS(q.x, q.y);
      const r = Math.max(3, Math.min(11, 4 + 2.4 * Math.log10(q.m / 1e-6 + 1))) * u;
      glowDot(g, X, Y, r, colr(i), col.dark, (q.m > 0.05 ? 5 : 3) * u);
      if (sel === i) { g.strokeStyle = col.ink; g.lineWidth = 1.5 * u; g.beginPath(); g.arc(X, Y, r + 4 * u, 0, Math.PI * 2); g.stroke(); }
      if (atStart) {
        const [VX, VY] = toS(q.x + q.vx * vscale, q.y + q.vy * vscale);
        if (Math.hypot(VX - X, VY - Y) > 4 * u) {
          g.strokeStyle = col.ink2; g.fillStyle = col.ink2; g.lineWidth = 1.3 * u;
          arrow(g, X, Y, VX, VY, 7 * u);
          g.strokeStyle = col.ink; g.beginPath(); g.arc(VX, VY, 5 * u, 0, Math.PI * 2); g.stroke();
        }
      }
      g.fillStyle = col.ink2; g.font = `${(11 * u).toFixed(1)}px ${col.ui}`; g.textAlign = 'left';
      g.fillText(String(i + 1), X + r + 4 * u, Y - r - 2 * u);
    });
    // centre of mass
    const [mx, my] = s.com();
    const [MX, MY] = toS(mx, my);
    g.strokeStyle = col.ink3; g.lineWidth = u;
    g.beginPath(); g.moveTo(MX - 5 * u, MY); g.lineTo(MX + 5 * u, MY); g.moveTo(MX, MY - 5 * u); g.lineTo(MX, MY + 5 * u); g.stroke();
    drawScaleBar(g, 18 * u, box.h - 16 * u, wm.kx, ringStep, `${ringStep} AU`, col.ink2, col.ui);
    g.fillStyle = col.ink2; g.textAlign = 'right'; g.font = `${(12 * u).toFixed(1)}px ${col.ui}`;
    g.fillText(`t = ${fix(s.t, 3)} yr`, box.w - 18 * u, box.h - 16 * u);
  }

  // ---- editing initial conditions by dragging ----
  const hit = (X: number, Y: number) => {
    const s = sim.current;
    if (s.t === 0) {
      for (let i = 0; i < s.b.length; i++) {
        const q = s.b[i];
        const [VX, VY] = wm.toS(q.x + q.vx * vscale, q.y + q.vy * vscale);
        if (Math.hypot(VX - X, VY - Y) < 10) return { kind: 'vel' as const, i };
      }
    }
    for (let i = 0; i < s.b.length; i++) { const [x, y] = wm.toS(s.b[i].x, s.b[i].y); if (Math.hypot(x - X, y - Y) < 13) return { kind: 'pos' as const, i }; }
    return null;
  };
  const onDown = (e: React.PointerEvent) => {
    const [X, Y] = localPoint(e);
    const h = hit(X, Y);
    if (!h) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = h; setSel(h.i);
    run.pause();
  };
  const onMove = (e: React.PointerEvent) => {
    const [X, Y] = localPoint(e);
    const el = e.currentTarget as HTMLElement;
    const d = drag.current;
    if (!d) { const h = hit(X, Y); el.style.cursor = h ? (h.kind === 'vel' ? 'crosshair' : 'grab') : 'default'; return; }
    const [x, y] = wm.toW(X, Y);
    const bs = init.map((q) => ({ ...q }));
    if (d.kind === 'pos') { bs[d.i].x = x; bs[d.i].y = y; }
    else { bs[d.i].vx = (x - bs[d.i].x) / vscale; bs[d.i].vy = (y - bs[d.i].y) / vscale; }
    set({ bodies: bs });
  };

  // ---- readouts ----
  const s = sim.current;
  const e = s.energy();
  const D = diag.current;
  const el = s.b.length >= 2 ? keplerElements(init[0], init[1]) : null;
  const cr = revs.current.crossings;
  const Tmeas = cr.length >= 2 ? (cr[cr.length - 1] - cr[0]) / (cr.length - 1) : cr.length === 1 ? cr[0] : NaN;
  const dEmax = (() => { const v = D.values(0); let m = 0; for (const x of v) m = Math.max(m, Math.abs(x)); return m; })();

  useExport(() => (D.length < 2 ? null : {
    filename: `phy-orbits-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, units: 'AU, yr, solar masses; G = 4π²', integrator: `${p.order === '2' ? 'leapfrog' : 'Yoshida 4th order'}, Δt = ${p.dt} yr, ε = ${p.soft} AU`, initial_bodies: JSON.stringify(init), exported: new Date().toISOString() },
      [{ name: 't', unit: 'yr' }, { name: 'dE_over_E0' }, { name: 'dL_over_L0' }, { name: p.shadow ? 'shadow_separation' : 'r12', unit: 'AU' }], D.rows()),
  }));

  return (
    <StudyLayout
      stageLabel="Orbital plane. Before running, drag a body to move it or drag the ring at the tip of its arrow to change its velocity."
      hide={p.shadow ? [] : ['nudge']}
      stage={
        <div ref={boxRef} className="stage-fill">
          <canvas ref={cv} className="layer" style={{ width: box.w, height: box.h, touchAction: 'none' }}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
            role="img" aria-label={`${s.b.length} bodies at t = ${fix(s.t, 2)} years.`} />
          {s.t === 0 ? <StageNote>Drag bodies or the rings on their velocity arrows to set the start, then play.</StageNote> : null}
        </div>
      }
      instruments={
        <>
          <Plot get={() => ({ series: [{ name: 'ΔE/|E₀|', color: 'var(--sodium)', x: diag.current.times(), y: diag.current.values(0) }, { name: 'ΔL/|L₀|', color: 'var(--cobalt)', x: diag.current.times(), y: diag.current.values(1), dash: [4, 3] }] })}
            data={{ series: [{ name: 'ΔE/|E₀|', color: 'var(--sodium)', y: [] }, { name: 'ΔL/|L₀|', color: 'var(--cobalt)', y: [], dash: [4, 3] }] }}
            xLabel="t (yr)" yLabel="relative error" y="sym" minSpan={1e-12} height={128} title="Conservation check" />
          <Plot get={() => ({ series: [{ name: p.shadow ? 'distance to shadow run' : 'separation r₁₂', color: 'var(--verdigris)', x: diag.current.times(), y: diag.current.values(2) }] })}
            xLabel="t (yr)" yLabel={p.shadow ? 'separation (AU), log' : 'r₁₂ (AU)'} logY={p.shadow} height={128}
            title={p.shadow ? 'Divergence of nudged run' : 'Separation of bodies 1 and 2'} legend={false} />
        </>
      }
      setup={
        <div className="ctl-group">
          <h4>Bodies (initial conditions)</h4>
          <ul className="srclist">
            {init.map((q, i) => (
              <li key={i} className={sel === i ? 'on' : ''}>
                <button className="linkish" onClick={() => setSel(i)}>{i + 1}</button>
                <span>v = {fix(Math.hypot(q.vx, q.vy), 2)} AU/yr</span>
                <NumberControl label="mass" value={(p.bodies as Body[])[i].m} min={1e-10} max={10} log unit="M☉"
                  onChange={(v) => set({ bodies: (p.bodies as Body[]).map((x, k) => (k === i ? { ...x, m: v } : x)) })} />
                <button className="icon-btn" disabled={init.length <= 2} aria-label={`Remove body ${i + 1}`} onClick={() => set({ bodies: (p.bodies as Body[]).filter((_, k) => k !== i) })}><I.minus /></button>
              </li>
            ))}
          </ul>
          <div className="row-btns">
            <Btn disabled={init.length >= 5} onClick={() => set({ bodies: [...p.bodies, { m: 1e-6, x: half * 0.6, y: 0, vx: 0, vy: Math.sqrt(G / (half * 0.6)) }] })}><I.plus /> Add body</Btn>
          </div>
        </div>
      }
      readouts={
        <Readouts items={[
          { label: 'Simulated time', value: fix(s.t, 3), unit: 'yr' },
          { label: 'Total energy E', value: fmt(e.E, 4), unit: 'M☉ AU²/yr²', note: e.E < 0 ? 'bound' : 'unbound' },
          { label: 'Largest |ΔE/E₀| so far', value: fmt(dEmax, 2), tone: dEmax < 1e-4 ? 'ok' : 'warn' },
          ...(el && init.length === 2 ? [
            { label: 'Eccentricity e', value: fix(el.e, 4) },
            { label: 'Semi-major axis a', value: el.bound ? fix(el.a, 4) : '∞', unit: el.bound ? 'AU' : undefined },
            { label: 'Kepler period (exact)', value: el.bound ? fix(el.T, 5) : 'unbound', unit: el.bound ? 'yr' : undefined },
            { label: 'Measured period', value: Number.isFinite(Tmeas) && cr.length >= 1 ? fix(Tmeas, 5) : 'collecting', unit: Number.isFinite(Tmeas) ? 'yr' : undefined, note: cr.length ? `${cr.length} revolution${cr.length > 1 ? 's' : ''}` : undefined },
          ] : []),
        ]} caption="Kepler values come from the initial state; measured values come from the integration." />
      }
    />
  );
}
