import { useEffect, useMemo, useRef } from 'react';
import type { ViewProps } from '../types';
import { Modes, chainMatrix } from '../../engines/modes';
import { useBox, sizeCanvas } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts } from '../../ui/controls';
import { useSim, useOnReset, useTicker, useExport } from '../../ui/run';
import { themeColors, glowDot } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { Trace } from '../../lib/ring';
import { fix } from '../../lib/format';
import { buildCSV } from '../../lib/host';

export default function ModesView({ p, meta }: ViewProps) {
  const [boxRef, box] = useBox<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);
  const N = p.N, mode = Math.min(p.mode, N);
  const sys = useMemo(() => {
    const A = chainMatrix(N, p.k, p.kEnd, 1);
    const x0 = new Array(N).fill(0);
    if (p.start === 'pluck') x0[0] = 1;
    else if (p.start === 'middle') x0[Math.floor((N - 1) / 2)] = 1;
    const M = new Modes(A, x0, new Array(N).fill(0));
    if (p.start === 'mode') { const u = M.vecs[mode - 1]; const s = 1 / Math.max(...u.map(Math.abs)); return new Modes(A, u.map((v) => v * s), new Array(N).fill(0)); }
    return M;
  }, [N, p.k, p.kEnd, p.start, mode]);
  const t = useRef(0);
  const tr = useRef(new Trace(2500, 2));
  useTicker(6);
  const hist = useRef<number[][]>([]);
  const restart = () => { t.current = 0; tr.current.clear(); hist.current = []; };
  useEffect(restart, [sys]);
  useOnReset(restart);

  useSim({
    perFrame: 1,
    step: (n) => { t.current += n / 60; const x = sys.x(t.current); tr.current.push(t.current, x[0], x[N - 1]); },
    draw: () => draw(),
  });

  function draw() {
    const g = sizeCanvas(cv.current, box.w, box.h, box.dpr);
    if (!g || box.w < 10) return;
    const col = themeColors(cv.current!);
    g.clearRect(0, 0, box.w, box.h);
    const x = sys.x(t.current);
    // Lengths scale with the stage. The amplitude was capped at a flat 150 px,
    // so on a 948 px canvas the string vibrated inside a narrow band with most
    // of the stage empty; the cap now grows with the canvas too.
    const u = Math.max(1, Math.min(2.2, Math.min(box.w / 640, box.h / 560)));
    const x0 = 60 * u, x1 = box.w - 60 * u, cy = box.h * 0.47, A = Math.min(box.h * 0.3, 150 * u);
    const X = (i: number) => x0 + ((i + 1) / (N + 1)) * (x1 - x0);
    // long exposure: the string's shape over the last few seconds, oldest faintest (each one a computed state)
    const H = hist.current; H.push(x.slice()); if (H.length > 90) H.shift();
    g.save(); if (col.dark) g.globalCompositeOperation = 'lighter';
    g.strokeStyle = col.sodium; g.lineWidth = 1.2 * u;
    H.forEach((xs, j) => { g.globalAlpha = 0.012 + 0.11 * (j / H.length) ** 2; g.beginPath(); g.moveTo(x0, cy); for (let i = 0; i < N; i++) g.lineTo(X(i), cy - xs[i] * A); g.lineTo(x1, cy); g.stroke(); });
    g.restore();
    g.fillStyle = col.ink2; g.fillRect(x0 - 6 * u, cy - 40 * u, 6 * u, 80 * u); g.fillRect(x1, cy - 40 * u, 6 * u, 80 * u);
    g.strokeStyle = col.ink; g.lineWidth = 1.6 * u; g.beginPath(); g.moveTo(x0, cy);
    for (let i = 0; i < N; i++) g.lineTo(X(i), cy - x[i] * A);
    g.lineTo(x1, cy); g.stroke();
    g.strokeStyle = col.rule; g.lineWidth = u; g.setLineDash([2 * u, 4 * u]); g.beginPath(); g.moveTo(x0, cy); g.lineTo(x1, cy); g.stroke(); g.setLineDash([]);
    for (let i = 0; i < N; i++) glowDot(g, X(i), cy - x[i] * A, (N > 20 ? 4 : 8) * u, i === 0 ? col.sodium : i === N - 1 ? col.cobalt : col.ink, col.dark, 2.5 * u);
    g.font = `${(12 * u).toFixed(1)}px ${col.ui}`; g.fillStyle = col.ink2; g.textAlign = 'left';
    if (!col.quiet) g.fillText(`t = ${fix(t.current, 2)} s. Displacement drawn across the string; amber first bead, blue last.`, 20 * u, 70 * u);
  }

  const E = sys.modeEnergy();
  const Etot = E.reduce((a, b) => a + b, 0);
  const disp = useMemo(() => { const qs: number[] = [], ws: number[] = []; for (let i = 0; i <= 100; i++) { const q = (i / 100) * Math.PI; qs.push(q / Math.PI); ws.push(2 * Math.sqrt(p.k) * Math.sin(q / 2)); } return { qs, ws }; }, [p.k]);
  const uniform = Math.abs(p.k - p.kEnd) < 1e-9;
  const beat = N === 2 ? (2 * Math.PI) / Math.abs(sys.w[1] - sys.w[0]) : NaN;

  useExport(() => (tr.current.length < 2 ? null : {
    filename: `phy-modes-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, chain: `N=${N}, k=${p.k} N/m, anchors=${p.kEnd} N/m, m=1 kg`, start: p.start, frequencies_rad_s: sys.w.map((w) => fix(w, 6)).join(' '), exported: new Date().toISOString() }, [{ name: 't', unit: 's' }, { name: 'x_first' }, { name: 'x_last' }], tr.current.rows()),
  }));

  return (
    <StudyLayout
      stageLabel="Beads on a string oscillating."
      hide={p.start === 'mode' ? [] : ['mode']}
      stage={<div ref={boxRef} className="stage-fill"><canvas ref={cv} className="layer" style={{ width: box.w, height: box.h }} role="img" aria-label={`${N} coupled oscillators.`} /></div>}
      instruments={
        <>
          <Plot get={() => ({ series: [{ name: 'first bead', color: 'var(--sodium)', x: tr.current.times(), y: tr.current.values(0) }, { name: 'last bead', color: 'var(--cobalt)', x: tr.current.times(), y: tr.current.values(1) }] })}
            data={{ series: [{ name: 'first bead', color: 'var(--sodium)', y: [] }, { name: 'last bead', color: 'var(--cobalt)', y: [] }] }} xLabel="t (s)" yLabel="displacement" y={[-1.1, 1.1]} height={136} title="Energy transfer" />
          <Plot data={{ series: [{ name: 'mode energy', color: 'var(--verdigris)', x: E.map((_, i) => i + 1), y: E.map((e) => e / (Etot || 1)), kind: 'bars' }] }} xLabel="mode n" yLabel="share of energy" x={[0.5, N + 0.5]} y={[0, 1.05]} height={136} title="Energy in each mode (constant in time)" legend={false} />
          <Plot data={{ series: [
            ...(uniform ? [{ name: 'ω = 2√(k/m) sin(qa/2)', color: 'var(--ink-3)', x: disp.qs, y: disp.ws, dash: [4, 3] }] : []),
            { name: 'modes', color: 'var(--sodium)', x: sys.w.map((_, i) => (i + 1) / (N + 1)), y: sys.w, kind: 'points' },
          ] }} xLabel="wavenumber qa/π" yLabel="ω (rad/s)" x={[0, 1]} height={136} title="Dispersion relation" />
        </>
      }
      readouts={
        <Readouts items={[
          { label: 'Lowest frequency', value: fix(sys.w[0] / (2 * Math.PI), 4), unit: 'Hz' },
          { label: 'Highest frequency', value: fix(sys.w[N - 1] / (2 * Math.PI), 4), unit: 'Hz' },
          ...(N === 2 ? [{ label: 'Beat period 2π/(ω₂ − ω₁)', value: fix(beat, 3), unit: 's' }] : []),
          { label: 'Total energy (per kg)', value: fix(Etot, 5), unit: 'J/kg', note: 'exactly conserved' },
        ]} />
      }
    />
  );
}
