import { useEffect, useMemo, useRef } from 'react';
import type { ViewProps } from '../types';
import { chainOf, bateman, DecayMC, fitHalfLife } from '../../engines/decay';
import { useBox, sizeCanvas } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts } from '../../ui/controls';
import { useSim, useOnReset, useTicker, useExport, useRun } from '../../ui/run';
import { themeColors } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { Trace } from '../../lib/ring';
import { fix } from '../../lib/format';
import { buildCSV } from '../../lib/host';

export default function DecayView({ p, meta }: ViewProps) {
  const run = useRun();
  const [boxRef, box] = useBox<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);
  const ch = chainOf(p as any);
  const N = +p.N;
  const lA = Math.LN2 / ch.hA, lB = ch.B ? Math.LN2 / ch.hB : 0;
  const dt = Math.min(ch.hA, ch.B ? ch.hB : Infinity) / 60;
  const state = useRef(new DecayMC(N, p.seed));
  const tr = useRef(new Trace(3000, 3)); // NA, NB, decays in step
  useTicker(6);

  const restart = () => { state.current = new DecayMC(N, p.seed); tr.current.clear(); tr.current.push(0, N, 0, 0); };
  useEffect(restart, [p.chain, p.hA, p.hB, p.N, p.seed]);
  useOnReset(restart);
  const tMax = Math.max(ch.hA, ch.B ? ch.hB : 0) * (ch.B && ch.hA > 20 * ch.hB ? 1.2 : 6);

  useSim({
    perFrame: 1,
    step: (n) => {
      const S = state.current;
      for (let k = 0; k < n; k++) {
        const { nA, nB, dec } = S.step(dt, lA, lB, !!ch.B);
        tr.current.push(S.t, nA, nB, dec / dt);
        if (S.t >= tMax) { run.stop('observation window complete'); break; }
      }
      for (let i = 0; i < N; i++) S.flash[i] *= 0.82;
    },
    draw: () => draw(),
  });

  function draw() {
    const g = sizeCanvas(cv.current, box.w, box.h, box.dpr);
    if (!g || box.w < 10) return;
    const col = themeColors(cv.current!);
    g.clearRect(0, 0, box.w, box.h);
    const S = state.current;
    const cols = Math.ceil(Math.sqrt(N * (box.w / Math.max(1, box.h - 110))));
    const rows = Math.ceil(N / cols);
    const cell = Math.min((box.w - 40) / cols, (box.h - 120) / rows);
    const ox = (box.w - cols * cell) / 2, oy = 70;
    const r = Math.max(0.8, cell * 0.36);
    for (let i = 0; i < N; i++) {
      const X = ox + (i % cols + 0.5) * cell, Y = oy + (Math.floor(i / cols) + 0.5) * cell;
      const v = S.s[i];
      g.fillStyle = v === 0 ? col.sodium : v === 1 ? col.cobalt : col.rule;
      g.beginPath(); g.arc(X, Y, r, 0, Math.PI * 2); g.fill();
      if (S.flash[i] > 0.05) { g.globalAlpha = S.flash[i]; g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(X, Y, r * 1.8, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
    }
    g.font = `12px ${col.ui}`; g.textAlign = 'left'; g.fillStyle = col.ink2;
    g.fillText(`t = ${fix(S.t, 2)} ${ch.unit}`, ox, oy - 14);
    g.fillStyle = col.sodium; g.fillText(`● ${ch.A}`, ox + 130, oy - 14);
    if (ch.B) { g.fillStyle = col.cobalt; g.fillText(`● ${ch.B}`, ox + 230, oy - 14); }
    g.fillStyle = col.ink3; g.fillText('● decayed to a stable product', ox + (ch.B ? 340 : 230), oy - 14);
  }

  const exact = useMemo(() => {
    const ts: number[] = [], A: number[] = [], B: number[] = [];
    for (let i = 0; i <= 300; i++) {
      const t = (i / 300) * tMax; ts.push(t);
      const e = bateman(N, lA, lB, t, !!ch.B); A.push(e.A); B.push(e.B);
    }
    return { ts, A, B };
  }, [p.chain, p.hA, p.hB, N]);

  const H = tr.current;
  const fitHalf = fitHalfLife(H.times(), H.values(0));

  useExport(() => (H.length < 2 ? null : {
    filename: `qphy-decay-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, chain: `${ch.A}${ch.B ? ' → ' + ch.B : ''}`, half_lives: `${ch.hA}${ch.B ? ', ' + ch.hB : ''} ${ch.unit}`, nuclei: String(N), seed: String(p.seed), exported: new Date().toISOString() },
      [{ name: 't', unit: ch.unit }, { name: 'N_parent' }, { name: 'N_daughter' }, { name: 'decay_rate', unit: `1/${ch.unit}` }], H.rows()),
  }));

  return (
    <StudyLayout
      stageLabel="A grid of nuclei; each flashes when it decays."
      hide={p.chain === 'custom' ? [] : ['hA', 'hB']}
      stage={<div ref={boxRef} className="stage-fill"><canvas ref={cv} className="layer" style={{ width: box.w, height: box.h }} role="img" aria-label={`${H.last(0)} ${ch.A} nuclei remain.`} /></div>}
      instruments={
        <>
          <Plot get={() => ({ series: [
            { name: `${ch.A}, Monte Carlo`, color: 'var(--sodium)', x: tr.current.times(), y: tr.current.values(0) },
            ...(ch.B ? [{ name: `${ch.B}, Monte Carlo`, color: 'var(--cobalt)', x: tr.current.times(), y: tr.current.values(1) }] : []),
            { name: 'exact', color: 'var(--ink-3)', x: exact.ts, y: exact.A, dash: [4, 3], width: 1.4 },
            ...(ch.B ? [{ name: 'exact daughter', color: 'var(--ink-3)', x: exact.ts, y: exact.B, dash: [4, 3], width: 1.4, muted: true }] : []),
          ] })} data={{ series: [{ name: `${ch.A}`, color: 'var(--sodium)', y: [] }, ...(ch.B ? [{ name: `${ch.B}`, color: 'var(--cobalt)', y: [] }] : []), { name: 'Bateman exact', color: 'var(--ink-3)', y: [], dash: [4, 3] }] }}
            xLabel={`t (${ch.unit})`} yLabel="nuclei" x={[0, tMax]} y={[0, N * 1.05]} height={140} title="Population" />
          <Plot get={() => ({ series: [{ name: 'activity', color: 'var(--verdigris)', x: tr.current.times(), y: tr.current.values(2), kind: 'steps' }] })} xLabel={`t (${ch.unit})`} yLabel={`decays per ${ch.unit}`} x={[0, tMax]} height={140} title="Measured activity (counts per step ÷ Δt)" legend={false} />
        </>
      }
      readouts={
        <Readouts items={[
          { label: `${ch.A} half-life`, value: String(ch.hA), unit: ch.unit },
          ...(ch.B ? [{ label: `${ch.B} half-life`, value: String(ch.hB), unit: ch.unit }] : []),
          { label: 'Fitted parent half-life', value: Number.isFinite(fitHalf) ? fix(fitHalf, 3) : 'collecting', unit: Number.isFinite(fitHalf) ? ch.unit : undefined },
          { label: `${ch.A} remaining`, value: String(H.last(0)), note: `exact ${fix(N * Math.exp(-lA * state.current.t), 1)}, √N ≈ ${fix(Math.sqrt(Math.max(1, H.last(0))), 1)}` },
          { label: 'Time step', value: fix(dt, 4), unit: ch.unit },
        ]} />
      }
    />
  );
}
