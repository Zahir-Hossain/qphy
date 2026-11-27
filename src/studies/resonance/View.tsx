import { useEffect, useMemo, useRef, useState } from 'react';
import type { ViewProps } from '../types';
import { oscStep, steady, lockIn, type Osc } from '../../engines/oscillator';
import { useBox, sizeCanvas } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts, Btn } from '../../ui/controls';
import { useSim, useOnReset, useTicker, useExport, useRun } from '../../ui/run';
import { themeColors, arrow } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { Trace } from '../../lib/ring';
import { fix, fmt } from '../../lib/format';
import { buildCSV } from '../../lib/host';

export default function ResonanceView({ p, meta }: ViewProps) {
  const run = useRun();
  const [boxRef, box] = useBox<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);
  const c = 2 * p.zeta * Math.sqrt(p.k * p.m);
  const w0 = Math.sqrt(p.k / p.m), f0 = w0 / (2 * Math.PI);
  const st = useRef({ x: p.x0, v: 0, t: 0 });
  const tr = useRef(new Trace(3000, 2));
  const sweep = useRef<{ on: boolean; i: number; fs: number[]; tStart: number; buf: { t: number[]; x: number[] }; pts: { f: number; A: number; d: number }[] }>({ on: false, i: 0, fs: [], tStart: 0, buf: { t: [], x: [] }, pts: [] });
  const [, force] = useState(0);
  useTicker(8);

  const fDrive = () => (sweep.current.on ? sweep.current.fs[sweep.current.i] : p.f);
  const osc = (): Osc => ({ m: p.m, k: p.k, c, F0: p.F0, w: 2 * Math.PI * fDrive() });
  const restart = () => { st.current = { x: p.x0, v: 0, t: 0 }; tr.current.clear(); };
  useEffect(() => { restart(); sweep.current.on = false; }, [p.m, p.k, p.zeta, p.F0, p.f, p.x0]);
  useOnReset(() => { restart(); sweep.current = { ...sweep.current, on: false }; });

  const h = (2 * Math.PI) / w0 / 400;
  const tauDecay = 1 / Math.max(p.zeta * w0, 1e-6);

  useSim({
    perFrame: Math.max(1, Math.round((1 / 60) / h)) * (sweep.current.on ? 30 : 1), // real time; 30× while an automated sweep runs
    step: (n) => {
      const o = osc();
      const s = st.current;
      for (let k = 0; k < n; k++) {
        oscStep(o, s, h);
        if (k % 4 === 0) tr.current.push(s.t, s.x, (p.F0 * Math.cos(o.w * s.t)) / p.k);
        const sw = sweep.current;
        if (sw.on) {
          const T = (2 * Math.PI) / o.w;
          const settle = Math.max(8 * tauDecay, 10 * T);
          const el = s.t - sw.tStart;
          if (el > settle) { sw.buf.t.push(s.t); sw.buf.x.push(s.x); }
          if (el > settle + 6 * T) {
            // trim to whole periods for an unbiased projection
            const nper = Math.floor((sw.buf.t[sw.buf.t.length - 1] - sw.buf.t[0]) / T);
            const tEnd = sw.buf.t[0] + nper * T;
            const tt: number[] = [], xx: number[] = [];
            sw.buf.t.forEach((t, i) => { if (t < tEnd) { tt.push(t); xx.push(sw.buf.x[i]); } });
            const L = lockIn(tt, xx, o.w);
            sw.pts.push({ f: fDrive(), A: L.A, d: L.delta });
            sw.i++;
            sw.buf = { t: [], x: [] };
            sw.tStart = s.t;
            if (sw.i >= sw.fs.length) { sw.on = false; run.stop('resonance sweep complete'); force((x) => x + 1); break; }
          }
        }
      }
    },
    draw: () => draw(),
  });

  const startSweep = () => {
    const fs: number[] = [];
    const lo = Math.max(0.05, f0 * 0.3), hi = Math.min(3, f0 * 2.2);
    const N = 22;
    for (let i = 0; i < N; i++) {
      // denser near the peak
      const u = i / (N - 1);
      const s = Math.sign(u - 0.5) * Math.pow(Math.abs(2 * u - 1), 1.8) / 2 + 0.5;
      fs.push(lo * Math.pow(hi / lo, s));
    }
    st.current = { x: 0, v: 0, t: 0 }; tr.current.clear();
    sweep.current = { on: true, i: 0, fs, tStart: 0, buf: { t: [], x: [] }, pts: [] };
    run.play();
    force((x) => x + 1);
  };

  const ss = steady(osc());
  const xScale = p.scale === 'fixed' ? 0.3 : Math.max(0.02, 1.15 * Math.max(Math.abs(p.x0), ss.A));

  function draw() {
    const g = sizeCanvas(cv.current, box.w, box.h, box.dpr);
    if (!g || box.w < 10) return;
    const col = themeColors(cv.current!);
    g.clearRect(0, 0, box.w, box.h);
    const wide = box.w > 700;
    // Every length below was a fixed pixel count, so on a large stage the
    // apparatus sat as a small sketch in a wide empty field: measured at 1.1 %
    // of the stage carrying any ink, the emptiest of the thirty studies.
    // Lengths are now in units of u, which grows with the stage and stops at
    // 2.2 so the spring does not turn into a cartoon on a very large screen.
    const u = Math.max(1, Math.min(2.2, Math.min(box.w / 620, box.h / 360)));
    const mid = wide ? box.w * 0.62 : box.w;
    const cy = wide ? box.h * 0.5 : box.h * 0.35;
    const x0 = 60 * u, eq = (x0 + mid) / 2 - 20 * u;
    const pxPerM = (mid - 60 * u - eq - 40 * u) / xScale;
    const s = st.current;
    const X = eq + Math.max(-1.3, Math.min(1.3, s.x / xScale)) * xScale * pxPerM;
    // wall
    g.fillStyle = col.ink2; g.fillRect(x0 - 10 * u, cy - 60 * u, 6 * u, 120 * u);
    g.strokeStyle = col.ink3; g.lineWidth = u; for (let k = 0; k < 8; k++) { g.beginPath(); g.moveTo(x0 - 10 * u, cy + (-60 + k * 15) * u); g.lineTo(x0 - 20 * u, cy + (-50 + k * 15) * u); g.stroke(); }
    // spring
    const sx0 = x0 - 4 * u, sx1 = X - 28 * u, coils = 14, amp = 13 * u;
    g.strokeStyle = col.ink; g.lineWidth = 1.6 * u; g.beginPath(); g.moveTo(sx0, cy);
    for (let k = 1; k <= coils * 2; k++) { const t = k / (coils * 2); g.lineTo(sx0 + 12 * u + t * (sx1 - sx0 - 24 * u), cy + (k % 2 ? -amp : amp)); }
    g.lineTo(sx1, cy); g.stroke();
    // mass
    g.fillStyle = col.ink; g.fillRect(X - 28 * u, cy - 28 * u, 56 * u, 56 * u);
    g.fillStyle = col.ground; g.font = `${(12 * u).toFixed(1)}px ${col.ui}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(`${fix(p.m, 2)} kg`, X, cy);
    // force arrow (drive)
    const o = osc();
    const F = p.F0 * Math.cos(o.w * s.t);
    if (p.F0 > 0) { g.strokeStyle = col.sodium; g.fillStyle = col.sodium; g.lineWidth = 2.5 * u; arrow(g, X, cy - 44 * u, X + F * 40 * u, cy - 44 * u, 8 * u); g.fillText('F(t)', X, cy - 64 * u); }
    // ruler
    const ry = cy + 56 * u;
    g.strokeStyle = col.ink3; g.lineWidth = u; g.fillStyle = col.ink3; g.font = `${(11 * u).toFixed(1)}px ${col.ui}`;
    g.beginPath(); g.moveTo(eq - xScale * pxPerM, ry); g.lineTo(eq + xScale * pxPerM, ry); g.stroke();
    for (const t of [-1, -0.5, 0, 0.5, 1]) { const XX = eq + t * xScale * pxPerM; g.beginPath(); g.moveTo(XX, ry - 4 * u); g.lineTo(XX, ry + 4 * u); g.stroke(); g.fillText(fix(t * xScale, xScale < 0.1 ? 3 : 2), XX, ry + 15 * u); }
    if (!col.quiet) g.fillText(`displacement x (m), ${p.scale === 'fixed' ? 'fixed scale' : 'scaled to the motion'}`, eq, ry + 32 * u);
    g.strokeStyle = col.cobalt; g.lineWidth = u; g.setLineDash([3 * u, 3 * u]); g.beginPath(); g.moveTo(eq, cy - 70 * u); g.lineTo(eq, ry); g.stroke(); g.setLineDash([]);
    if (Math.abs(s.x) > xScale * 1.3) { g.fillStyle = col.warn; if (!col.quiet) g.fillText('motion exceeds the stage scale', eq, cy - 86 * u); }
    // phasor diagram
    const pcx = wide ? mid + (box.w - mid) / 2 : box.w / 2, pcy = wide ? cy : box.h * 0.78, R = Math.min(wide ? (box.w - mid) / 2 - 30 * u : 80 * u, 110 * u);
    g.strokeStyle = col.rule; g.lineWidth = u; g.beginPath(); g.arc(pcx, pcy, R, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(pcx - R - 8 * u, pcy); g.lineTo(pcx + R + 8 * u, pcy); g.moveTo(pcx, pcy - R - 8 * u); g.lineTo(pcx, pcy + R + 8 * u); g.stroke();
    const ph = o.w * s.t;
    g.lineWidth = 2.2 * u; g.strokeStyle = col.sodium; g.fillStyle = col.sodium;
    arrow(g, pcx, pcy, pcx + R * Math.cos(ph), pcy - R * Math.sin(ph), 8 * u);
    // measured response phasor from the instantaneous state (x, v/ω) — exact in steady state
    const ax = s.x / Math.max(ss.A, 1e-9), ay = -s.v / o.w / Math.max(ss.A, 1e-9);
    g.strokeStyle = col.cobalt; g.fillStyle = col.cobalt;
    arrow(g, pcx, pcy, pcx + R * 0.8 * Math.max(-1.5, Math.min(1.5, ax)), pcy - R * 0.8 * Math.max(-1.5, Math.min(1.5, ay)), 8 * u);
    g.fillStyle = col.ink2; g.textAlign = 'center'; if (!col.quiet) g.fillText('phasors: drive (amber), response (blue)', pcx, pcy + R + 24 * u);
    if (!col.quiet) g.fillText(`steady-state lag δ = ${fix((ss.delta * 180) / Math.PI, 1)}°`, pcx, pcy + R + 41 * u);
  }

  const curve = useMemo(() => {
    const fs: number[] = [], A: number[] = [], D: number[] = [];
    for (let i = 0; i <= 300; i++) { const f = 0.05 + (i / 300) * 2.95; const r = steady({ m: p.m, k: p.k, c, F0: p.F0, w: 2 * Math.PI * f }); fs.push(f); A.push(r.A); D.push((r.delta * 180) / Math.PI); }
    return { fs, A, D };
  }, [p.m, p.k, c, p.F0]);
  const sw = sweep.current;
  const lastPt = sw.pts[sw.pts.length - 1];

  useExport(() => (sw.pts.length ? {
    filename: `phy-resonance-sweep-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, oscillator: `m=${p.m} kg, k=${p.k} N/m, ζ=${p.zeta}, F0=${p.F0} N`, method: 'lock-in projection over whole periods after 8 decay times', exported: new Date().toISOString() },
      [{ name: 'f', unit: 'Hz' }, { name: 'A_measured', unit: 'm' }, { name: 'phase_measured', unit: 'deg' }, { name: 'A_theory', unit: 'm' }, { name: 'phase_theory', unit: 'deg' }],
      sw.pts.map((q) => { const t = steady({ m: p.m, k: p.k, c, F0: p.F0, w: 2 * Math.PI * q.f }); return [q.f, q.A, (q.d * 180) / Math.PI, t.A, (t.delta * 180) / Math.PI]; })),
  } : tr.current.length > 2 ? {
    filename: `phy-oscillator-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, oscillator: `m=${p.m} kg, k=${p.k} N/m, ζ=${p.zeta}, F0=${p.F0} N, f=${p.f} Hz`, exported: new Date().toISOString() }, [{ name: 't', unit: 's' }, { name: 'x', unit: 'm' }, { name: 'F_over_k', unit: 'm' }], tr.current.rows()),
  } : null));

  return (
    <StudyLayout
      stageLabel="Mass on a spring with a driving force, and a phasor diagram."
      stage={<div ref={boxRef} className="stage-fill"><canvas ref={cv} className="layer" style={{ width: box.w, height: box.h }} role="img" aria-label={`Oscillator displaced ${fix(st.current.x, 3)} metres.`} /></div>}
      instruments={
        <>
          <Plot get={() => ({ series: [
            { name: 'x(t)', color: 'var(--cobalt)', x: tr.current.times(), y: tr.current.values(0) },
            { name: 'F(t)/k', color: 'var(--sodium)', x: tr.current.times(), y: tr.current.values(1), dash: [4, 3], width: 1.4 },
          ] })} data={{ series: [{ name: 'x(t)', color: 'var(--cobalt)', y: [] }, { name: 'F(t)/k', color: 'var(--sodium)', y: [], dash: [4, 3] }] }}
            xLabel="t (s)" yLabel="metres" y="sym" minSpan={0.01} height={132} title="Displacement and static deflection of the drive" />
          <Plot data={{ series: [
            { name: 'theory A(f)', color: 'var(--ink-3)', x: curve.fs, y: curve.A, dash: [5, 4] },
            { name: 'measured', color: 'var(--sodium)', x: sw.pts.map((q) => q.f), y: sw.pts.map((q) => q.A), kind: 'points' },
          ], vlines: [{ x: sw.on ? fDrive() : p.f, color: 'var(--cobalt)' }] }} xLabel="f (Hz)" yLabel="amplitude (m)" logY height={132} title="Resonance curve" />
          <Plot data={{ series: [
            { name: 'theory δ(f)', color: 'var(--ink-3)', x: curve.fs, y: curve.D, dash: [5, 4] },
            { name: 'measured', color: 'var(--sodium)', x: sw.pts.map((q) => q.f), y: sw.pts.map((q) => (q.d * 180) / Math.PI), kind: 'points' },
          ] }} xLabel="f (Hz)" yLabel="phase lag (°)" y={[0, 185]} height={132} title="Phase lag" />
        </>
      }
      after={<div className="row-btns" style={{ marginTop: 10 }}><Btn kind="solid" onClick={startSweep} disabled={sw.on}>{sw.on ? `Sweeping ${sw.i + 1} of ${sw.fs.length} (30× speed)` : 'Measure resonance curve'}</Btn></div>}
      readouts={
        <Readouts items={[
          { label: 'Natural frequency f₀', value: fix(f0, 4), unit: 'Hz' },
          { label: 'Quality factor Q ≈ 1/2ζ', value: fix(1 / (2 * p.zeta), 1) },
          { label: 'Amplitude peak at', value: p.zeta < 0.707 ? fix(f0 * Math.sqrt(1 - 2 * p.zeta * p.zeta), 4) : 'no peak', unit: p.zeta < 0.707 ? 'Hz' : undefined },
          { label: 'Steady amplitude (theory)', value: fmt(ss.A, 4), unit: 'm' },
          { label: 'Decay time 1/ζω₀', value: fix(tauDecay, 2), unit: 's' },
          ...(lastPt ? [{ label: 'Last lock-in point', value: `${fmt(lastPt.A, 4)} m at ${fix(lastPt.f, 3)} Hz`, note: `theory ${fmt(steady({ m: p.m, k: p.k, c, F0: p.F0, w: 2 * Math.PI * lastPt.f }).A, 4)} m` }] : []),
        ]} />
      }
    />
  );
}
