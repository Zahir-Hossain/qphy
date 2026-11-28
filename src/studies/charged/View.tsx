import { useEffect, useRef } from 'react';
import type { ViewProps } from '../types';
import { borisStep, uniform, mirror, gradient, speed2, type Particle, type V3, type FieldFn } from '../../engines/boris';
import { useBox, sizeCanvas } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts } from '../../ui/controls';
import { useSim, useOnReset, useTicker, useExport, useRun } from '../../ui/run';
import { themeColors, localPoint, arrow } from '../../ui/stage';
import { glowTrail, glowDot } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { Trace } from '../../lib/ring';
import { fix, fmt } from '../../lib/format';
import { buildCSV } from '../../lib/host';

const E_CH = 1.602176634e-19;
const SPECIES: Record<string, { q: number; m: number; name: string }> = {
  proton: { q: E_CH, m: 1.67262192e-27, name: 'proton' },
  electron: { q: -E_CH, m: 9.1093837e-31, name: 'electron' },
  alpha: { q: 2 * E_CH, m: 6.6446573e-27, name: 'alpha particle' },
};
const STEPS_PER_TC = 200;

function niceLen(m: number) {
  const units: [number, string][] = [[1, 'm'], [1e-3, 'mm'], [1e-6, 'µm']];
  for (const [u, n] of units) if (m >= u) { const v = m / u; const p = Math.pow(10, Math.floor(Math.log10(v))); const r = v / p; const nv = (r < 2 ? 1 : r < 5 ? 2 : 5) * p; return { len: nv * u, label: `${nv} ${n}` }; }
  return { len: 1e-6, label: '1 µm' };
}

export default function ChargedView({ p, meta }: ViewProps) {
  const run = useRun();
  const [boxRef, box] = useBox<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);
  const sp = SPECIES[p.particle];
  const qm = sp.q / sp.m;
  const v0 = p.speed * 1e3 * (p.particle === 'electron' ? 1 / 40 : 1);
  const Tc = (2 * Math.PI) / (Math.abs(qm) * p.B);
  const dt = Tc / STEPS_PER_TC;
  const vperp0 = v0 * Math.sin((p.pitch * Math.PI) / 180);
  const rL = Math.abs(vperp0 / (qm * p.B)) || Math.abs(v0 / (qm * p.B));
  const Lsc = Math.abs(v0 / (qm * p.B)) * 15;
  const Ey = p.config === 'crossed' ? p.E * 1e3 : 0;
  const field: FieldFn = p.config === 'mirror' ? mirror(p.B, Lsc) : p.config === 'gradient' ? gradient(p.B, Lsc * 1.5) : uniform([0, Ey, 0], [0, 0, p.B]);
  const part = useRef<Particle>({ r: [0, 0, 0], v: [0, 0, 0] });
  const t = useRef(0);
  const trail = useRef<number[]>([]);
  const tr = useRef(new Trace(2500, 5)); // dK/K, x, y, z, mu/mu0
  const view = useRef({ az: -0.6, el: 0.35 });
  const dragging = useRef<[number, number] | null>(null);
  const K0 = useRef(0), mu0 = useRef(0);
  useTicker(6);

  const restart = () => {
    const a = (p.pitch * Math.PI) / 180;
    part.current = { r: [0, 0, 0], v: [v0 * Math.sin(a), 0, v0 * Math.cos(a)] };
    t.current = 0; trail.current = [0, 0, 0]; tr.current.clear();
    K0.current = 0.5 * sp.m * speed2(part.current.v);
    mu0.current = (0.5 * sp.m * (part.current.v[0] ** 2 + part.current.v[1] ** 2)) / p.B;
  };
  useEffect(restart, [p.config, p.B, p.E, p.particle, p.speed, p.pitch]);
  useOnReset(restart);

  const maxTrail = Math.round(p.trail * STEPS_PER_TC / 4) * 3;
  useSim({
    perFrame: 8,
    step: (n) => {
      const P = part.current;
      for (let k = 0; k < n; k++) {
        borisStep(P, qm, dt, field);
        t.current += dt;
        if (k % 4 === 0) { trail.current.push(P.r[0], P.r[1], P.r[2]); }
      }
      if (trail.current.length > maxTrail) trail.current.splice(0, trail.current.length - maxTrail);
      const K = 0.5 * sp.m * speed2(P.v);
      const Bv = field(P.r).B;
      const Bm = Math.hypot(Bv[0], Bv[1], Bv[2]);
      const vpar = (P.v[0] * Bv[0] + P.v[1] * Bv[1] + P.v[2] * Bv[2]) / Bm;
      const mu = (0.5 * sp.m * (speed2(P.v) - vpar * vpar)) / Bm;
      tr.current.push(t.current / Tc, (K - K0.current) / K0.current, P.r[0] / rL, P.r[1] / rL, P.r[2] / rL, mu / (mu0.current || 1));
      if (p.config === 'mirror' && Math.abs(P.r[2]) > 2 * Lsc) run.stop('escaped through the end of the bottle (loss cone)');
    },
    draw: () => draw(),
  });

  function draw() {
    const g = sizeCanvas(cv.current, box.w, box.h, box.dpr);
    if (!g || box.w < 10) return;
    const col = themeColors(cv.current!);
    g.clearRect(0, 0, box.w, box.h);
    // Fixed pixel sizes again: a 1.8 px trail and 1 px field lines read as
    // 3.6 % ink on a large stage. Lengths scale with the canvas, capped so a
    // very wide screen does not turn the helix into a rope.
    const u = Math.max(1, Math.min(2.2, Math.min(box.w / 640, box.h / 560)));
    const { az, el } = view.current;
    const ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el);
    const tr3 = trail.current;
    // camera follows the recent mean position for drifting cases
    let cx = 0, cy = 0, cz = 0;
    if (p.config === 'crossed' || p.config === 'gradient' || p.config === 'uniform') {
      const n = Math.min(tr3.length / 3, STEPS_PER_TC / 2);
      for (let i = tr3.length / 3 - n; i < tr3.length / 3; i++) { cx += tr3[3 * i]; cy += tr3[3 * i + 1]; cz += tr3[3 * i + 2]; }
      cx /= n || 1; cy /= n || 1; cz /= n || 1;
      if (p.config === 'uniform') { cx = 0; cy = 0; }
    }
    const span = p.config === 'mirror' ? 1.25 * Lsc : 8 * Math.max(rL, Math.abs(v0 / (qm * p.B)) * 0.3);
    const k = Math.min(box.w, box.h) / (1.9 * span);
    const proj = (x: number, y: number, z: number): [number, number, number] => {
      x -= cx; y -= cy; z -= cz;
      const X = ca * x - sa * y, Y1 = sa * x + ca * y;
      const Yv = ce * z - se * Y1, depth = se * z + ce * Y1;
      return [box.w / 2 + X * k, box.h / 2 + 20 - Yv * k, depth];
    };
    // field lines
    g.strokeStyle = col.rule; g.lineWidth = 1.1 * u;
    if (p.config === 'mirror') {
      // Flux surfaces out to a radius where the flare is visible: the bottle's
      // shape is the point of the configuration, and three radii at four
      // angles left it as a thin bundle hugging the axis.
      const radii = [0.15, 0.32, 0.5, 0.7, 0.95].map((f) => f * Lsc);
      const angles = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);
      for (const r0 of radii) for (const ang of angles) {
        g.beginPath();
        for (let i = 0; i <= 60; i++) { const z = -2 * Lsc + (4 * Lsc * i) / 60; const r = r0 / Math.sqrt(1 + (z * z) / (Lsc * Lsc)); const [X, Y] = proj(r * Math.cos(ang), r * Math.sin(ang), z); if (i === 0) g.moveTo(X, Y); else g.lineTo(X, Y); }
        g.stroke();
      }
    } else {
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
        const x = cx + (i * span) / 2.5, y = cy + (j * span) / 2.5;
        const [X0, Y0] = proj(x, y, cz - span), [X1, Y1] = proj(x, y, cz + span);
        g.beginPath(); g.moveTo(X0, Y0); g.lineTo(X1, Y1); g.stroke();
      }
    }
    // the computed path, fading with age and glowing on the dark stage
    const n = tr3.length / 3, pts = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const q = proj(tr3[3 * i], tr3[3 * i + 1], tr3[3 * i + 2]); pts[2 * i] = q[0]; pts[2 * i + 1] = q[1]; }
    const pc = p.particle === 'electron' ? col.cobalt : col.sodium;
    glowTrail(g, pts, pc, { width: 1.8 * u, glow: col.dark, segments: 40 });
    const P = part.current;
    const [PX, PY] = proj(P.r[0], P.r[1], P.r[2]);
    glowDot(g, PX, PY, 5 * u, pc, col.dark, 4 * u);
    // axis triad
    const ox = 60 * u, oy = box.h - 60 * u, L = 34 * u;
    const axes: [V3, string, string][] = [[[1, 0, 0], 'x', col.ink2], [[0, 1, 0], p.config === 'crossed' ? 'y, E' : 'y', col.ink2], [[0, 0, 1], 'z, B', col.ink]];
    for (const [d, lab, c] of axes) {
      const X = ca * d[0] - sa * d[1], Y1 = sa * d[0] + ca * d[1], Yv = ce * d[2] - se * Y1;
      g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 1.4 * u;
      arrow(g, ox, oy, ox + X * L, oy - Yv * L, 5 * u);
      g.font = `${(11 * u).toFixed(1)}px ${col.ui}`; g.textAlign = 'center'; g.fillText(lab, ox + X * (L + 12 * u), oy - Yv * (L + 12 * u) + 4 * u);
    }
    const sb = niceLen(span / 2);
    g.strokeStyle = col.ink2; g.fillStyle = col.ink2; g.lineWidth = u;
    g.beginPath(); g.moveTo(box.w - 30 * u - sb.len * k, box.h - 30 * u); g.lineTo(box.w - 30 * u, box.h - 30 * u); g.stroke();
    g.textAlign = 'center'; g.fillText(sb.label, box.w - 30 * u - (sb.len * k) / 2, box.h - 36 * u);
    g.textAlign = 'left'; g.fillStyle = col.ink3; if (!col.quiet) g.fillText('Drag to turn the view. Orthographic projection.', 16 * u, 70 * u);
  }

  const onDown = (e: React.PointerEvent) => { dragging.current = localPoint(e) as [number, number]; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); };
  const onMove = (e: React.PointerEvent) => {
    const d = dragging.current;
    (e.currentTarget as HTMLElement).style.cursor = d ? 'grabbing' : 'grab';
    if (!d) return;
    const [X, Y] = localPoint(e);
    view.current.az += (X - d[0]) * 0.01;
    view.current.el = Math.max(-1.5, Math.min(1.5, view.current.el + (Y - d[1]) * 0.01));
    dragging.current = [X, Y];
  };

  // measurements
  const H = tr.current;
  const dK = H.last(0);
  const xs = H.values(1), ts = H.times();
  const drift = (() => {
    if (ts.length < 40 || ts[ts.length - 1] < 4) return NaN;
    const i0 = ts.findIndex((v) => v >= ts[ts.length - 1] - Math.floor(ts[ts.length - 1] - 1));
    const dT = (ts[ts.length - 1] - ts[i0]) * Tc;
    const ys = H.values(2);
    return p.config === 'crossed' ? ((xs[xs.length - 1] - xs[i0]) * rL) / dT : ((ys[ys.length - 1] - ys[i0]) * rL) / dT;
  })();
  const vE = Ey / p.B;
  const vGrad = ((sp.m * vperp0 * vperp0) / (2 * sp.q * p.B)) * (1 / (Lsc * 1.5)); // (m v⊥²/2qB³) B×∇B, along +y for q > 0
  const muVals = H.values(4);
  const muVar = muVals.length ? Math.max(...muVals.map((v) => Math.abs(v - 1))) : NaN;
  const lossCone = (Math.asin(Math.sqrt(1 / 5)) * 180) / Math.PI;

  useExport(() => (H.length < 2 ? null : {
    filename: `phy-charged-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, particle: sp.name, field: `${p.config}, B0 = ${p.B} T, E = ${p.E} kV/m`, start: `v = ${fmt(v0, 4)} m/s, pitch = ${p.pitch}°`, units: 'time in gyro-periods, positions in units of the initial Larmor radius', larmor_radius_m: fmt(rL, 5), exported: new Date().toISOString() },
      [{ name: 't', unit: 'Tc' }, { name: 'dK_over_K0' }, { name: 'x', unit: 'rL' }, { name: 'y', unit: 'rL' }, { name: 'z', unit: 'rL' }, { name: 'mu_over_mu0' }], H.rows()),
  }));

  return (
    <StudyLayout
      stageLabel="Three-dimensional trajectory of a charged particle. Drag to rotate the view."
      hide={p.config === 'crossed' ? [] : ['E']}
      stage={<div ref={boxRef} className="stage-fill"><canvas ref={cv} className="layer" style={{ width: box.w, height: box.h, touchAction: 'none', cursor: 'grab' }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => { dragging.current = null; }} role="img" aria-label={`${sp.name} in a ${p.config} field.`} /></div>}
      instruments={
        <>
          <Plot get={() => ({ series: [
            { name: 'x', color: 'var(--sodium)', x: tr.current.times(), y: tr.current.values(1) },
            { name: 'y', color: 'var(--cobalt)', x: tr.current.times(), y: tr.current.values(2) },
            { name: 'z', color: 'var(--verdigris)', x: tr.current.times(), y: tr.current.values(3) },
          ] })} data={{ series: [{ name: 'x', color: 'var(--sodium)', y: [] }, { name: 'y', color: 'var(--cobalt)', y: [] }, { name: 'z', color: 'var(--verdigris)', y: [] }] }}
            xLabel="t (gyro-periods)" yLabel="position (r_L)" height={132} title="Position" />
          <Plot get={() => ({ series: [{ name: 'ΔK/K₀', color: 'var(--sodium)', x: tr.current.times(), y: tr.current.values(0) }, ...(p.config === 'mirror' ? [{ name: 'μ/μ₀ − 1', color: 'var(--cobalt)', x: tr.current.times(), y: Float64Array.from(tr.current.values(4), (v) => v - 1) }] : [])] })}
            data={{ series: [{ name: 'ΔK/K₀', color: 'var(--sodium)', y: [] }, ...(p.config === 'mirror' ? [{ name: 'μ/μ₀ − 1', color: 'var(--cobalt)', y: [] }] : [])] }}
            xLabel="t (gyro-periods)" yLabel="relative change" y="sym" minSpan={1e-12} height={132} title="Invariants" />
        </>
      }
      readouts={
        <Readouts items={[
          { label: 'Larmor radius r_L', value: fmt(rL, 3), unit: 'm' },
          { label: 'Gyro-period T_c', value: fmt(Tc, 3), unit: 's' },
          { label: 'Kinetic energy change', value: fmt(dK, 2), note: p.config === 'crossed' ? 'E does work: oscillates' : 'magnetic force does no work', tone: p.config !== 'crossed' && Math.abs(dK) < 1e-9 ? 'ok' : undefined },
          ...(p.config === 'crossed' ? [{ label: 'E×B drift, theory E/B', value: fmt(vE, 4), unit: 'm/s' }, { label: 'Measured drift', value: Number.isFinite(drift) ? fmt(drift, 4) : 'collecting', unit: Number.isFinite(drift) ? 'm/s' : undefined }] : []),
          ...(p.config === 'gradient' ? [{ label: '∇B drift, theory', value: fmt(vGrad, 3), unit: 'm/s', note: 'along y; guiding-centre formula' }, { label: 'Measured drift', value: Number.isFinite(drift) ? fmt(drift, 3) : 'collecting', unit: Number.isFinite(drift) ? 'm/s' : undefined }] : []),
          ...(p.config === 'mirror' ? [{ label: 'Loss-cone angle (B_max = 5B₀)', value: fix(lossCone, 1), unit: '°', note: p.pitch > lossCone && p.pitch < 180 - lossCone ? 'trapped' : 'escapes' }, { label: 'Largest |μ/μ₀ − 1|', value: fmt(muVar, 2), note: 'adiabatic invariant' }] : []),
        ]} />
      }
    />
  );
}
