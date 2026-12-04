import { useEffect, useMemo, useRef } from 'react';
import type { ViewProps } from '../types';
import { Schrodinger1D, ALPHA, packetTransfer, type Seg } from '../../engines/quantum1d';
import { MAPS } from '../../lib/color';
import { useBox, sizeCanvas } from '../../ui/bits';
import { StudyLayout, useStudy } from '../../ui/StudyLayout';
import { Readouts } from '../../ui/controls';
import { useSim, useOnReset, useTicker, useExport } from '../../ui/run';
import { themeColors } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { Trace } from '../../lib/ring';
import { fmt, fix } from '../../lib/format';
import { buildCSV } from '../../lib/host';

const N = 2048, LEN = 60, DT = 0.02, XC = 30;

function segments(p: any): { segs: Seg[]; Vright: number; region: [number, number] } {
  switch (p.pot) {
    case 'barrier': return { segs: [{ x0: XC, x1: XC + p.w, V: p.V0 }], Vright: 0, region: [XC, XC + p.w] };
    case 'well': return { segs: [{ x0: XC, x1: XC + p.w, V: -p.V0 }], Vright: 0, region: [XC, XC + p.w] };
    case 'double': return { segs: [{ x0: XC, x1: XC + p.w, V: p.V0 }, { x0: XC + p.w + p.gap, x1: XC + 2 * p.w + p.gap, V: p.V0 }], Vright: 0, region: [XC, XC + 2 * p.w + p.gap] };
    case 'step': return { segs: [], Vright: p.V0, region: [XC, XC] };
    default: return { segs: [], Vright: 0, region: [XC, XC] };
  }
}

export default function WavepacketView({ p, meta }: ViewProps) {
  const [boxRef, box] = useBox<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);
  const watching = useStudy().mode === 'watch';
  const sim = useRef<Schrodinger1D>(new Schrodinger1D(N, LEN, DT));
  const hist = useRef(new Trace(3000, 4)); // P_R, P_in, P_T, error
  useTicker(6);
  const geo = segments(p);
  const k0 = Math.sqrt(Math.max(0, p.E0) / ALPHA);

  const restart = () => {
    const s = new Schrodinger1D(N, LEN, DT);
    for (let i = 0; i < N; i++) {
      const x = s.x[i];
      let v = 0;
      if (p.pot === 'harmonic') v = ((p.omega * p.omega) / (4 * ALPHA)) * (x - XC) ** 2;
      else if (p.pot === 'step') v = x >= XC ? p.V0 : 0;
      else for (const sg of geo.segs) if (x >= sg.x0 && x < sg.x1) v = sg.V;
      s.V[i] = v;
    }
    s.setAbsorber(p.edges === 'absorb');
    s.gaussian(p.x0, p.sigma, k0);
    sim.current = s;
    hist.current.clear();
  };
  useEffect(restart, [p.pot, p.V0, p.w, p.gap, p.omega, p.E0, p.sigma, p.x0, p.edges]);
  useOnReset(restart);

  const scatter = p.pot !== 'harmonic' && p.pot !== 'free';
  // predict for the potential exactly as represented on the grid (whole cells around grid points)
  const predicted = useMemo(() => {
    if (!scatter) return NaN;
    const dx = LEN / (N - 1);
    const snap = (sg: Seg): Seg => { const i0 = Math.ceil(sg.x0 / dx - 1e-9), i1 = Math.ceil(sg.x1 / dx - 1e-9) - 1; return { x0: (i0 - 0.5) * dx, x1: (i1 + 0.5) * dx, V: sg.V }; };
    return packetTransfer(k0, p.sigma, geo.segs.map(snap), geo.Vright);
  }, [p.pot, p.V0, p.w, p.gap, k0, p.sigma]);

  useSim({
    perFrame: 20,
    step: (n) => {
      const s = sim.current;
      for (let k = 0; k < n; k++) s.step();
      const [a, b] = geo.region;
      const PR = s.prob(0, a) + s.absorbed.left, PT = s.prob(b, LEN + 1) + s.absorbed.right, Pin = s.prob(a, b);
      const err = 1 - (s.norm() + s.absorbed.left + s.absorbed.right);
      hist.current.push(s.t, PR, Pin, PT, err);
      // With absorbing edges the packet eventually leaves the grid entirely and
      // the stage is left empty, which is the whole experiment gone. In watch
      // mode, where the page is an exhibit, run it again once almost nothing is
      // left: the scattering settles long before that point, so every cycle
      // converges to the same reflected and transmitted fractions. The lab is
      // left alone, because there the plots are being read and a restart would
      // wipe a result mid-measurement.
      if (watching && p.edges === 'absorb' && s.norm() < 0.02) restart();
    },
    draw: () => draw(),
  });

  function draw() {
    const g = sizeCanvas(cv.current, box.w, box.h, box.dpr);
    if (!g || box.w < 10) return;
    const col = themeColors(cv.current!);
    g.clearRect(0, 0, box.w, box.h);
    const s = sim.current;
    const padL = 56, padR = 24, x0 = padL, x1 = box.w - padR;
    const vTop = 52, vH = Math.max(60, box.h * 0.24), gap = 34;
    const pTop = vTop + vH + gap, pH = box.h - pTop - 36;
    const X = (x: number) => x0 + (x / LEN) * (x1 - x0);
    // ---- potential panel (eV) ----
    let vmin = 0, vmax = 0;
    for (let i = 0; i < N; i++) { const v = s.V[i]; if (v < vmin) vmin = v; if (v > vmax) vmax = v; }
    if (p.pot === 'harmonic') vmax = Math.max(1.5 * p.E0 + 3 * p.omega, 0.5);
    vmax = Math.max(vmax, p.E0 * 1.2, 0.3); vmin = Math.min(vmin, -0.05);
    const Yv = (v: number) => vTop + vH - ((Math.min(v, vmax) - vmin) / (vmax - vmin)) * vH;
    g.font = `11px ${col.ui}`; g.fillStyle = col.ink3; g.textAlign = 'left'; g.textBaseline = 'bottom';
    if (!col.quiet) g.fillText('Potential V(x) and mean energy ⟨E⟩ (eV)', x0, vTop - 6);
    g.fillStyle = col.ground; g.strokeStyle = col.ink2; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(x0, Yv(0));
    for (let i = 0; i < N; i += 2) g.lineTo(X(s.x[i]), Yv(s.V[i]));
    g.stroke();
    g.globalAlpha = 0.18; g.fillStyle = col.ink2; g.lineTo(x1, Yv(vmin)); g.lineTo(x0, Yv(vmin)); g.fill(); g.globalAlpha = 1;
    const m = s.moments();
    g.strokeStyle = col.sodium; g.setLineDash([5, 4]); g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(x0, Yv(m.E)); g.lineTo(x1, Yv(m.E)); g.stroke(); g.setLineDash([]);
    g.fillStyle = col.sodium; g.textAlign = 'right'; g.textBaseline = 'bottom'; g.fillText(`⟨E⟩ = ${fix(m.E, 3)} eV`, x1, Yv(m.E) - 3);
    g.fillStyle = col.ink3; g.textAlign = 'right'; g.textBaseline = 'middle';
    for (const v of [vmin < -0.1 ? vmin : null, 0, vmax].filter((v) => v !== null) as number[]) g.fillText(fix(v, 2), x0 - 8, Yv(v));
    // absorbing zones
    if (p.edges === 'absorb') {
      g.fillStyle = col.ink3; g.globalAlpha = 0.08;
      g.fillRect(x0, vTop, X(6) - x0, pTop + pH - vTop); g.fillRect(X(LEN - 6), vTop, x1 - X(LEN - 6), pTop + pH - vTop);
      g.globalAlpha = 1;
    }
    // ---- probability panel ----
    let pmax = 0;
    for (let i = 0; i < N; i++) pmax = Math.max(pmax, s.re[i] ** 2 + s.im[i] ** 2);
    const pScale = Math.max(1 / (Math.sqrt(2 * Math.PI) * p.sigma) * 1.15, pmax * 1.05); // fixed while the packet narrows less than its start
    const ampScale = Math.sqrt(pScale);
    const Yp = (v: number) => pTop + pH - (v / pScale) * pH;
    const Ya = (v: number) => pTop + pH / 2 - (v / ampScale) * (pH / 2);
    g.fillStyle = col.ink3; g.textAlign = 'left'; g.textBaseline = 'bottom';
    g.fillText(p.view === 'phase' ? 'Probability density |ψ|² (nm⁻¹), fill colour = phase of ψ' : 'Real and imaginary parts of ψ (nm⁻¹ᐟ²)', x0, pTop - 6);
    g.strokeStyle = col.rule; g.beginPath(); g.moveTo(x0, p.view === 'phase' ? Yp(0) : Ya(0)); g.lineTo(x1, p.view === 'phase' ? Yp(0) : Ya(0)); g.stroke();
    if (p.view === 'phase') {
      const lut = MAPS.phase;
      const step = Math.max(1, Math.floor(N / (x1 - x0)));
      for (let i = 0; i < N - step; i += step) {
        const d = s.re[i] ** 2 + s.im[i] ** 2;
        if (d < pScale * 1e-3) continue;
        const ph = (Math.atan2(s.im[i], s.re[i]) / (2 * Math.PI) + 1) % 1;
        const k = Math.floor(ph * 255) * 4;
        g.fillStyle = `rgb(${lut[k]},${lut[k + 1]},${lut[k + 2]})`;
        const xa = X(s.x[i]), xb = X(s.x[i + step]);
        g.fillRect(xa, Yp(d), Math.max(1, xb - xa + 0.6), Yp(0) - Yp(d));
      }
      g.strokeStyle = col.ink; g.lineWidth = 1.3;
      g.beginPath();
      for (let i = 0; i < N; i++) { const Y = Yp(s.re[i] ** 2 + s.im[i] ** 2); if (i === 0) g.moveTo(X(s.x[i]), Y); else g.lineTo(X(s.x[i]), Y); }
      g.stroke();
    } else {
      for (const [arr, c] of [[s.re, col.sodium], [s.im, col.cobalt]] as const) {
        g.strokeStyle = c; g.lineWidth = 1.4; g.beginPath();
        for (let i = 0; i < N; i++) { const Y = Ya(arr[i]); if (i === 0) g.moveTo(X(s.x[i]), Y); else g.lineTo(X(s.x[i]), Y); }
        g.stroke();
      }
      g.fillStyle = col.sodium; g.textAlign = 'right'; g.fillText('Re ψ', x1, pTop + 12); g.fillStyle = col.cobalt; g.fillText('Im ψ', x1, pTop + 26);
    }
    // barrier region guides
    g.strokeStyle = col.ink3; g.setLineDash([2, 4]); g.lineWidth = 1;
    for (const xx of [geo.region[0], geo.region[1]]) { if (p.pot === 'free' || p.pot === 'harmonic') break; g.beginPath(); g.moveTo(X(xx), vTop); g.lineTo(X(xx), pTop + pH); g.stroke(); }
    g.setLineDash([]);
    // x axis
    g.fillStyle = col.ink3; g.textAlign = 'center'; g.textBaseline = 'top';
    for (let x = 0; x <= LEN; x += 10) { g.fillText(String(x), X(x), pTop + pH + 6); }
    g.textAlign = 'right'; g.fillText('x (nm)', x1, pTop + pH + 20);
    g.textAlign = 'left'; g.fillStyle = col.ink2; g.font = `12px ${col.ui}`; g.fillText(`t = ${fix(s.t, 1)} fs`, x0, pTop + pH + 20);
  }

  // readouts
  const H = hist.current;
  const s = sim.current;
  const m = s.moments();
  const last = (c: number) => H.last(c);
  const settled = H.length > 10 && last(1) < 0.002 && (last(0) + last(2)) > 0.99 - Math.abs(last(3));
  const sigmaFree = p.sigma * Math.sqrt(1 + ((2 * ALPHA * s.t) / (0.6582119569 * 2 * p.sigma * p.sigma)) ** 2);

  useExport(() => (H.length < 2 ? null : {
    filename: `qphy-wavepacket-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, units: 'nm, fs, eV; electron', potential: `${p.pot} V0=${p.V0} eV width=${p.w} nm`, packet: `x0=${p.x0} nm, sigma=${p.sigma} nm, E0=${p.E0} eV`, method: 'Crank–Nicolson, 2048 points, Δt = 0.02 fs', predicted_T: fmt(predicted, 5), exported: new Date().toISOString() },
      [{ name: 't', unit: 'fs' }, { name: 'P_reflected' }, { name: 'P_inside' }, { name: 'P_transmitted' }, { name: 'numerical_error' }], H.rows()),
  }));

  return (
    <StudyLayout
      stageLabel="Potential energy above, probability density of the electron below."
      hide={[
        ...(p.pot === 'double' ? [] : ['gap']),
        ...(p.pot === 'harmonic' ? ['V0', 'w'] : ['omega']),
        ...(p.pot === 'step' || p.pot === 'free' ? ['w'] : []),
        ...(p.pot === 'free' ? ['V0'] : []),
      ]}
      stage={
        <div ref={boxRef} className="stage-fill">
          <canvas ref={cv} className="layer" style={{ width: box.w, height: box.h }} role="img" aria-label={`Wavepacket at t = ${fix(s.t, 1)} femtoseconds, mean position ${fix(m.x, 1)} nanometres.`} />
        </div>
      }
      legend={p.view === 'phase' ? <PhaseKey /> : null}
      instruments={
        <>
          <Plot get={() => ({ series: [
            { name: 'reflected', color: 'var(--cobalt)', x: hist.current.times(), y: hist.current.values(0) },
            { name: 'in the potential', color: 'var(--ink-3)', x: hist.current.times(), y: hist.current.values(1), dash: [3, 3] },
            { name: 'transmitted', color: 'var(--sodium)', x: hist.current.times(), y: hist.current.values(2) },
          ], hlines: Number.isFinite(predicted) ? [{ y: predicted, color: 'var(--sodium)', dash: [6, 4] }] : [] })}
            data={{ series: [{ name: 'reflected', color: 'var(--cobalt)', y: [] }, { name: 'in the potential', color: 'var(--ink-3)', y: [], dash: [3, 3] }, { name: 'transmitted', color: 'var(--sodium)', y: [] }] }}
            xLabel="t (fs)" yLabel="probability" y={[0, 1.02]} height={136} title="Where the electron would be found (dashed: predicted T)" />
          <Plot get={() => ({ series: [{ name: 'error', color: 'var(--verdigris)', x: hist.current.times(), y: hist.current.values(3) }] })}
            xLabel="t (fs)" yLabel="1 − P_grid − P_absorbed" y="sym" minSpan={1e-9} height={136} title="Probability bookkeeping error" legend={false} />
        </>
      }
      readouts={
        <Readouts items={[
          { label: 'Mean wavenumber k₀', value: fix(k0, 3), unit: 'nm⁻¹', note: `λ = ${fix((2 * Math.PI) / Math.max(k0, 1e-9), 2)} nm` },
          { label: '⟨x⟩, σₓ', value: `${fix(m.x, 2)}, ${fix(m.sx, 2)}`, unit: 'nm', note: p.pot === 'free' ? `free-packet theory σ = ${fix(sigmaFree, 2)} nm` : undefined },
          { label: '⟨E⟩', value: fix(m.E, 4), unit: 'eV' },
          ...(scatter ? [
            { label: 'Transmitted so far', value: fix(last(2) || 0, 4) },
            { label: 'Reflected so far', value: fix(last(0) || 0, 4) },
            { label: 'Predicted transmission', value: fix(predicted, 4), note: 'exact T(E) averaged over the packet’s momenta' },
            { label: 'Status', value: settled ? 'scattering complete' : 'in progress', tone: settled ? 'ok' as const : undefined },
          ] : []),
          { label: 'Absorbed at edges', value: fix(s.absorbed.left + s.absorbed.right, 4), note: 'deliberate, counted in R and T' },
          { label: 'Numerical error', value: fmt(last(3) || 0, 2) },
        ]} />
      }
    />
  );
}

function PhaseKey() {
  return (
    <div className="cbar">
      <div className="cbar-label">Phase of ψ, arg ψ</div>
      <div style={{ height: 10, borderRadius: 2, background: 'linear-gradient(90deg, ' + Array.from({ length: 9 }, (_, i) => { const k = Math.floor((i / 8) * 255) * 4; const l = MAPS.phase; return `rgb(${l[k]},${l[k + 1]},${l[k + 2]})`; }).join(',') + ')' }} />
      <div className="cbar-ticks"><span style={{ left: '0%' }}>0</span><span style={{ left: '50%' }}>π</span><span style={{ left: '100%' }}>2π</span></div>
    </div>
  );
}
