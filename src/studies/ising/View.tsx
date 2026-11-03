import { useEffect, useRef, useState } from 'react';
import type { ViewProps } from '../types';
import { Ising, TC, onsagerM } from '../../engines/ising';
import { hexToRgb } from '../../lib/color';
import { useBox, sizeCanvas, StageNote } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts } from '../../ui/controls';
import { useSim, useOnReset, useTicker, useExport, useRun } from '../../ui/run';
import { Tools, themeColors, localPoint } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { Trace } from '../../lib/ring';
import { fix } from '../../lib/format';
import { buildCSV } from '../../lib/host';

const UP = hexToRgb('#c48a22').map((v) => Math.round(v * 255));
const DOWN = hexToRgb('#2e4a86').map((v) => Math.round(v * 255));
const BURN = 50;
type Tool = 'look' | 'up' | 'down';

export default function IsingView({ p, set, meta }: ViewProps) {
  const run = useRun();
  const [boxRef, box] = useBox<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);
  const L = +p.L;
  const sys = useRef<Ising>(new Ising(L));
  const sweeps = useRef(0);
  const trace = useRef(new Trace(1500, 2));
  const acc = useRef({ n: 0, m: 0, m2: 0, e: 0, e2: 0 });
  const curve = useRef<{ T: number[]; m: number[] }>({ T: [], m: [] });
  const sweepT = useRef(4);
  const sweepAcc = useRef({ n: 0, m: 0, k: 0 });
  const off = useRef<HTMLCanvasElement | null>(null);
  const painting = useRef(false);
  const [tool, setTool] = useState<Tool>('look');
  useTicker(6);

  const resetAcc = () => { acc.current = { n: 0, m: 0, m2: 0, e: 0, e2: 0 }; };
  const restart = () => {
    sys.current = new Ising(L, (Math.random() * 1e9) | 0, p.sweep ? 'random' : p.start);
    sweeps.current = 0; trace.current.clear(); resetAcc();
    curve.current = { T: [], m: [] }; sweepT.current = 4; sweepAcc.current = { n: 0, m: 0, k: 0 };
  };
  useEffect(restart, [L, p.start, p.sweep]);
  useOnReset(restart);
  useEffect(resetAcc, [p.T, p.h, p.algo]);

  const oneSweep = (T: number) => {
    const s = sys.current;
    if (p.algo === 'wolff' && p.h === 0) {
      let flipped = 0, guard = 0;
      while (flipped < (L * L) / 2 && guard++ < 400) flipped += s.wolff(T);
    } else s.metropolis(T, p.h);
    sweeps.current++;
  };

  useSim({
    perFrame: p.sweep ? (L <= 64 ? 12 : 3) : 1,
    step: (n) => {
      const s = sys.current;
      for (let k = 0; k < n; k++) {
        oneSweep(p.sweep ? sweepT.current : p.T);
        const m = s.magnetisation(), e = s.energy(p.h);
        trace.current.push(sweeps.current, m, e);
        if (p.sweep) {
          const a = sweepAcc.current;
          a.k++;
          if (a.k > BURN) { a.n++; a.m += Math.abs(m); }
          if (a.k >= BURN + 100) {
            curve.current.T.push(sweepT.current); curve.current.m.push(a.m / a.n);
            sweepT.current = +(sweepT.current - 0.05).toFixed(3);
            sweepAcc.current = { n: 0, m: 0, k: 0 };
            if (sweepT.current < 1) { run.stop('cooling run complete'); break; }
          }
        } else {
          const a = acc.current;
          if (sweeps.current > BURN) { a.n++; a.m += Math.abs(m); a.m2 += m * m; a.e += e; a.e2 += e * e; }
        }
      }
    },
    draw: () => draw(),
  });

  const side = Math.max(10, Math.min(box.w - 40, box.h - 56 - 40));
  const ox = (box.w - side) / 2, oy = 56 + (box.h - 56 - 34 - side) / 2;

  function draw() {
    const g = sizeCanvas(cv.current, box.w, box.h, box.dpr);
    if (!g || box.w < 10) return;
    const col = themeColors(cv.current!);
    const s = sys.current;
    if (!off.current || off.current.width !== L) { off.current = document.createElement('canvas'); off.current.width = L; off.current.height = L; }
    const og = off.current.getContext('2d')!;
    const img = og.createImageData(L, L);
    for (let k = 0; k < L * L; k++) { const c = s.s[k] > 0 ? UP : DOWN; img.data[4 * k] = c[0]; img.data[4 * k + 1] = c[1]; img.data[4 * k + 2] = c[2]; img.data[4 * k + 3] = 255; }
    og.putImageData(img, 0, 0);
    g.clearRect(0, 0, box.w, box.h);
    g.imageSmoothingEnabled = false;
    g.drawImage(off.current, ox, oy, side, side);
    g.strokeStyle = col.rule; g.strokeRect(ox - 0.5, oy - 0.5, side + 1, side + 1);
    g.font = `12px ${col.ui}`; g.fillStyle = col.ink2; g.textAlign = 'left'; g.textBaseline = 'top';
    if (!col.quiet) g.fillText(`${L} × ${L} spins, ${sweeps.current} sweeps, T = ${fix(p.sweep ? sweepT.current : p.T, 3)}${Math.abs((p.sweep ? sweepT.current : p.T) - TC) < 0.01 ? ' (≈ Tc)' : ''}`, ox, oy + side + 8);
  }

  const paint = (e: React.PointerEvent) => {
    const [X, Y] = localPoint(e);
    const i0 = Math.floor(((X - ox) / side) * L), j0 = Math.floor(((Y - oy) / side) * L);
    const r = Math.max(2, Math.round(L / 40));
    const v = tool === 'up' ? 1 : -1;
    for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) {
      if ((i - i0) ** 2 + (j - j0) ** 2 > r * r) continue;
      const ii = (i + L) % L, jj = (j + L) % L;
      sys.current.s[jj * L + ii] = v;
    }
    resetAcc();
  };

  const a = acc.current;
  const N = L * L;
  const mAbs = a.n ? a.m / a.n : NaN;
  const chi = a.n ? (N * (a.m2 / a.n - mAbs * mAbs)) / p.T : NaN;
  const C = a.n ? (N * (a.e2 / a.n - (a.e / a.n) ** 2)) / (p.T * p.T) : NaN;
  const onsT = Array.from({ length: 121 }, (_, i) => 1 + i * 0.025);

  useExport(() => (trace.current.length < 2 ? null : {
    filename: `phy-ising-${Date.now()}.csv`,
    csv: p.sweep
      ? buildCSV({ study: meta.title, experiment: 'slow cooling 4 → 1 in steps of 0.05; 50 burn-in + 100 measured sweeps per temperature', lattice: `${L}², ${p.algo}`, exported: new Date().toISOString() },
        [{ name: 'T', unit: 'J/kB' }, { name: 'mean_abs_m' }, { name: 'onsager_m' }], curve.current.T.map((T, i) => [T, curve.current.m[i], onsagerM(T)]))
      : buildCSV({ study: meta.title, conditions: `T=${p.T}, h=${p.h}`, lattice: `${L}², ${p.algo}`, exported: new Date().toISOString() },
        [{ name: 'sweep' }, { name: 'm' }, { name: 'e_per_spin', unit: 'J' }], trace.current.rows()),
  }));

  return (
    <StudyLayout
      stageLabel="Spin lattice. Amber is spin up, blue is spin down. Choose Paint up or Paint down to draw domains."
      hide={p.sweep ? ['T', 'start'] : []}
      stage={
        <div ref={boxRef} className="stage-fill">
          <canvas ref={cv} className="layer" style={{ width: box.w, height: box.h, touchAction: 'none' }}
            onPointerDown={(e) => { if (tool === 'look') return; painting.current = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); paint(e); }}
            onPointerMove={(e) => { (e.currentTarget as HTMLElement).style.cursor = tool === 'look' ? 'default' : 'crosshair'; if (painting.current) paint(e); }}
            onPointerUp={() => { painting.current = false; }}
            role="img" aria-label={`Ising lattice, magnetisation ${fix(sys.current.magnetisation(), 3)}.`} />
          <Tools<Tool> value={tool} onChange={setTool} tools={[{ id: 'look', label: 'Observe' }, { id: 'up', label: 'Paint up' }, { id: 'down', label: 'Paint down' }]} />
          {p.algo === 'wolff' && p.h !== 0 ? <StageNote tone="warn">Wolff updates ignore the field; using Metropolis while h ≠ 0.</StageNote> : null}
        </div>
      }
      legend={<div className="cbar"><div className="cbar-label"><span style={{ display: 'inline-block', width: 10, height: 10, background: '#c48a22', marginRight: 6 }} />up, +1 <span style={{ display: 'inline-block', width: 10, height: 10, background: '#2e4a86', margin: '0 6px 0 14px' }} />down, −1</div></div>}
      instruments={p.sweep ? (
        <Plot get={() => ({ series: [
          { name: 'Onsager exact', color: 'var(--ink-3)', x: onsT, y: onsT.map(onsagerM), dash: [5, 4] },
          { name: 'measured ⟨|m|⟩', color: 'var(--sodium)', x: curve.current.T, y: curve.current.m, kind: 'points' },
        ], vlines: [{ x: TC, color: 'var(--ink-3)', dash: [2, 3] }] })}
          data={{ series: [{ name: 'Onsager exact', color: 'var(--ink-3)', y: [], dash: [5, 4] }, { name: 'measured ⟨|m|⟩', color: 'var(--sodium)', y: [] }] }}
          xLabel="T (J/k_B)" yLabel="⟨|m|⟩" x={[1, 4]} y={[0, 1.05]} height={150} title="Order parameter against temperature" />
      ) : (
        <>
          <Plot get={() => ({ series: [{ name: 'm', color: 'var(--sodium)', x: trace.current.times(), y: trace.current.values(0) }], hlines: [{ y: onsagerM(p.T), color: 'var(--ink-3)' }, { y: -onsagerM(p.T), color: 'var(--ink-3)' }] })}
            xLabel="sweeps" yLabel="magnetisation m" y={[-1.05, 1.05]} height={132} title="Magnetisation (dashed: ±Onsager value)" legend={false} />
          <Plot get={() => ({ series: [{ name: 'e', color: 'var(--cobalt)', x: trace.current.times(), y: trace.current.values(1) }] })}
            xLabel="sweeps" yLabel="energy per spin (J)" y={[-2.05, 0.1]} height={132} title="Energy per spin" legend={false} />
        </>
      )}
      readouts={
        <Readouts items={[
          { label: 'Magnetisation m', value: fix(sys.current.magnetisation(), 4) },
          { label: 'Energy per spin', value: fix(sys.current.energy(p.h), 4), unit: 'J' },
          ...(p.sweep ? [{ label: 'Cooling progress', value: fix(sweepT.current, 2), unit: 'J/k_B', note: `${curve.current.T.length} temperatures recorded` }] : [
            { label: '⟨|m|⟩ (running average)', value: Number.isFinite(mAbs) ? fix(mAbs, 4) : `after ${BURN} sweeps` },
            { label: 'Onsager exact m', value: fix(onsagerM(p.T), 4), note: p.T >= TC ? 'zero above Tc' : 'infinite lattice, h = 0' },
            { label: 'Susceptibility χ', value: Number.isFinite(chi) ? fix(chi, 2) : '…', note: 'from fluctuations of m' },
            { label: 'Heat capacity per spin', value: Number.isFinite(C) ? fix(C, 3) : '…', unit: 'k_B', note: 'from fluctuations of E' },
          ]),
          { label: 'Critical temperature', value: fix(TC, 4), unit: 'J/k_B' },
        ]} />
      }
    />
  );
}
