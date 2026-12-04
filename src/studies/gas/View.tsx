import { useEffect, useRef } from 'react';
import type { ViewProps } from '../types';
import { LJ, mb2d } from '../../engines/md';
import { MAPS } from '../../lib/color';
import { useBox, sizeCanvas, ColorBar } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts } from '../../ui/controls';
import { useSim, useOnReset, useTicker, useExport } from '../../ui/run';
import { fitRect, themeColors } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { Trace } from '../../lib/ring';
import { fix, fmt } from '../../lib/format';
import { buildCSV } from '../../lib/host';

const DT = 0.004, TAU = 0.5;

export default function GasView({ p, meta }: ViewProps) {
  const [boxRef, box] = useBox<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);
  const sys = useRef<LJ | null>(null);
  const hist = useRef(new Trace(1500, 5)); // T, P, K/N, U/N, E/N
  const msd0 = useRef<{ x: Float64Array; y: Float64Array; t: number } | null>(null);
  const msd = useRef(new Trace(800, 1));
  const speedAcc = useRef({ bins: new Float64Array(40), n: 0 });
  useTicker(6);

  const A = p.N / p.rho;
  const Lx = Math.sqrt(A * 1.5), Ly = A / Lx;

  const restart = () => {
    sys.current = new LJ(p.N, Lx, Ly, p.T, p.start === 'crystal');
    hist.current.clear(); msd.current.clear();
    msd0.current = { x: Float64Array.from(sys.current.ux), y: Float64Array.from(sys.current.uy), t: 0 };
    speedAcc.current = { bins: new Float64Array(40), n: 0 };
  };
  useEffect(restart, [p.N, p.rho, p.start]);
  useOnReset(restart);
  // changing the target or ensemble keeps the molecules but restarts the statistics
  useEffect(() => {
    const s = sys.current;
    if (!s) return;
    hist.current.clear(); msd.current.clear(); speedAcc.current = { bins: new Float64Array(40), n: 0 };
    msd0.current = { x: Float64Array.from(s.ux), y: Float64Array.from(s.uy), t: s.t };
  }, [p.T, p.thermo]);

  const vmax = 4 * Math.sqrt(Math.max(p.T, 0.2));
  useSim({
    perFrame: 6,
    step: (n) => {
      const s = sys.current;
      if (!s) return;
      for (let k = 0; k < n; k++) { s.step(DT); if (p.thermo === 'nvt') s.berendsen(p.T, DT, TAU); }
      const K = s.kinetic(), U = s.pot;
      hist.current.push(s.t, s.temperature(), s.pressure(), K / s.N, U / s.N, (K + U) / s.N);
      if (s.t - (msd0.current?.t ?? 0) > 2 * TAU) {
        const a = speedAcc.current;
        for (let k = 0; k < s.N; k++) { const v = Math.hypot(s.vx[k], s.vy[k]); const b = Math.floor((v / vmax) * 40); if (b < 40) a.bins[b]++; a.n++; }
      }
      const m0 = msd0.current;
      if (m0) {
        let acc = 0;
        for (let k = 0; k < s.N; k++) acc += (s.ux[k] - m0.x[k]) ** 2 + (s.uy[k] - m0.y[k]) ** 2;
        msd.current.push(s.t - m0.t, acc / s.N);
      }
    },
    draw: () => draw(),
  });

  const rect = fitRect(box.w, box.h, Lx / Ly, box.w < 600 ? 8 : 22, box.w < 600 ? 16 : 24);
  function draw() {
    const g = sizeCanvas(cv.current, box.w, box.h, box.dpr);
    const s = sys.current;
    if (!g || !s || box.w < 10) return;
    const col = themeColors(cv.current!);
    g.clearRect(0, 0, box.w, box.h);
    g.strokeStyle = col.rule; g.strokeRect(rect.x - 0.5, rect.y - 0.5, rect.w + 1, rect.h + 1);
    const k = rect.w / Lx;
    const r = Math.max(1.2, 0.5 * k * 0.95);
    const lut = MAPS.incandescent;
    for (let i = 0; i < s.N; i++) {
      const X = rect.x + s.x[i] * k, Y = rect.y + rect.h - s.y[i] * k;
      if (p.colour === 'speed') {
        const v = Math.min(1, Math.hypot(s.vx[i], s.vy[i]) / vmax);
        const q = Math.round((0.25 + 0.75 * v) * 255) * 4;
        g.fillStyle = `rgb(${lut[q]},${lut[q + 1]},${lut[q + 2]})`;
      } else g.fillStyle = i % 25 === 0 ? col.sodium : col.ink3;
      g.beginPath(); g.arc(X, Y, r, 0, Math.PI * 2); g.fill();
    }
  }

  const H = hist.current;
  const last = (c: number) => H.last(c);
  const avg = (c: number) => { const v = H.values(c); if (v.length < 20) return NaN; let s = 0, n = 0; for (let i = Math.floor(v.length / 2); i < v.length; i++) { s += v[i]; n++; } return s / n; };
  const Tm = avg(0), Pm = avg(1);
  const Es = H.values(4);
  const drift = Es.length > 10 ? (Es[Es.length - 1] - Es[0]) / Math.max(Math.abs(Es[0]), 1e-9) : NaN;
  const M = msd.current;
  const D = (() => { const t = M.times(), m = M.values(); if (t.length < 50 || t[t.length - 1] < 2) return NaN; const i0 = Math.floor(t.length / 2); return (m[m.length - 1] - m[i0]) / (4 * (t[t.length - 1] - t[i0])); })();
  const sa = speedAcc.current;
  const bw = vmax / 40;
  const vx = Float64Array.from({ length: 40 }, (_, i) => (i + 0.5) * bw);
  const fh = Float64Array.from(sa.bins, (c) => (sa.n ? c / sa.n / bw : 0));
  const Tref = Number.isFinite(Tm) ? Tm : p.T;
  const fmb = Float64Array.from(vx, (v) => mb2d(v, Tref));

  useExport(() => (H.length < 2 ? null : {
    filename: `qphy-md-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, units: 'reduced Lennard-Jones units (σ, ε, m, τ)', system: `N=${p.N}, ρ=${p.rho}, box ${fix(Lx, 2)}×${fix(Ly, 2)}`, ensemble: p.thermo === 'nvt' ? `Berendsen T0=${p.T}, τ_T=${TAU}` : 'NVE', exported: new Date().toISOString() },
      [{ name: 't', unit: 'τ' }, { name: 'T', unit: 'ε/kB' }, { name: 'P', unit: 'ε/σ²' }, { name: 'K_per_N', unit: 'ε' }, { name: 'U_per_N', unit: 'ε' }, { name: 'E_per_N', unit: 'ε' }], H.rows()),
  }));

  return (
    <StudyLayout
      stageLabel="Molecules in a periodic box."
      stage={<div ref={boxRef} className="stage-fill"><canvas ref={cv} className="layer" style={{ width: box.w, height: box.h }} role="img" aria-label={`${p.N} molecules at temperature ${fix(last(0), 2)}.`} /></div>}
      legend={p.colour === 'speed' ? <ColorBar map="incandescent" min={0} max={vmax} label="Speed |v|" unit="σ/τ" ticks={[0, vmax]} /> : <div className="cbar"><div className="cbar-label">Every 25th molecule is tagged (amber)</div></div>}
      instruments={
        <>
          <Plot data={{ series: [
            { name: 'measured', color: 'var(--cobalt)', x: vx, y: fh, kind: 'bars' },
            { name: `Maxwell–Boltzmann at T = ${fix(Tref, 2)}`, color: 'var(--sodium)', x: vx, y: fmb, width: 2 },
          ] }} xLabel="speed (σ/τ)" yLabel="probability density" height={140} title="Speed distribution" />
          <Plot get={() => ({ series: [
            { name: 'kinetic', color: 'var(--sodium)', x: hist.current.times(), y: hist.current.values(2) },
            { name: 'potential', color: 'var(--cobalt)', x: hist.current.times(), y: hist.current.values(3) },
            { name: 'total', color: 'var(--ink)', x: hist.current.times(), y: hist.current.values(4), dash: [4, 3] },
          ] })} data={{ series: [{ name: 'kinetic', color: 'var(--sodium)', y: [] }, { name: 'potential', color: 'var(--cobalt)', y: [] }, { name: 'total', color: 'var(--ink)', y: [], dash: [4, 3] }] }}
            xLabel="t (τ)" yLabel="energy per molecule (ε)" height={140} title="Energy" />
          <Plot get={() => ({ series: [{ name: 'MSD', color: 'var(--verdigris)', x: msd.current.times(), y: msd.current.values() }] })} xLabel="t (τ)" yLabel="⟨r²⟩ (σ²)" height={140} title="Mean-square displacement" legend={false} />
        </>
      }
      readouts={
        <Readouts items={[
          { label: 'Temperature (measured)', value: fix(last(0), 3), unit: 'ε/k_B', note: p.thermo === 'nvt' ? `target ${p.T}` : 'isolated' },
          { label: 'Pressure', value: fix(Number.isFinite(Pm) ? Pm : last(1), 3), unit: 'ε/σ²', note: `ideal gas would be ${fix(p.rho * (Number.isFinite(Tm) ? Tm : p.T), 3)}` },
          { label: 'Box', value: `${fix(Lx, 1)} × ${fix(Ly, 1)}`, unit: 'σ' },
          { label: 'Diffusion constant D', value: Number.isFinite(D) ? fmt(D, 3) : 'collecting', unit: Number.isFinite(D) ? 'σ²/τ' : undefined },
          ...(p.thermo === 'nve' ? [{ label: 'Energy drift', value: Number.isFinite(drift) ? fmt(drift, 2) : '…', tone: Math.abs(drift) < 1e-3 ? 'ok' as const : 'warn' as const }] : []),
          { label: 'Speed samples', value: String(sa.n) },
        ]} caption="Averages use the second half of the recorded history." />
      }
    />
  );
}
