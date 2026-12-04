import { useEffect, useRef, useState } from 'react';
import type { ViewProps } from '../types';
import { run as runCircuit, probs, bloch, concurrence, type Op } from '../../engines/qubits';
import { RNG } from '../../engines/ising';
import { useBox, sizeCanvas } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts, Btn } from '../../ui/controls';
import { useSim, useOnReset, useTicker, useExport } from '../../ui/run';
import { themeColors, arrow, glowTrail, glowDot, mix } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { fix } from '../../lib/format';
import { buildCSV } from '../../lib/host';
import { I } from '../../ui/icons';

const LABELS = ['00', '01', '10', '11'];

export default function QubitsView({ p, set, meta }: ViewProps) {
  const [boxRef, box] = useBox<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);
  const ops: Op[] = p.ops;
  const [stepIdx, setStepIdx] = useState(ops.length);
  const prog = useRef({ step: ops.length, timer: 0, shots: [0, 0, 0, 0], done: 0, rng: new RNG(11) });
  useTicker(8);

  const restart = () => { prog.current = { step: 0, timer: 0, shots: [0, 0, 0, 0], done: 0, rng: new RNG(11) }; setStepIdx(0); };
  useEffect(() => { prog.current = { step: ops.length, timer: 0, shots: [0, 0, 0, 0], done: 0, rng: new RNG(11) }; setStepIdx(ops.length); }, [p.ops, p.shots]);
  useOnReset(restart);

  const state = runCircuit(ops, stepIdx);
  const P = probs(state);
  useSim({
    perFrame: 1,
    step: () => {
      const g = prog.current;
      if (g.step < ops.length) { if (++g.timer > 45) { g.timer = 0; g.step++; setStepIdx(g.step); } return; }
      if (g.done < p.shots) {
        const n = Math.min(p.shots - g.done, Math.max(1, Math.ceil(p.shots / 120)));
        const pr = probs(runCircuit(ops));
        for (let k = 0; k < n; k++) { let u = g.rng.next(), i = 0; while (i < 3 && u > pr[i]) { u -= pr[i]; i++; } g.shots[i]++; }
        g.done += n;
      }
    },
    draw: () => draw(),
  });

  function draw() {
    const g = sizeCanvas(cv.current, box.w, box.h, box.dpr);
    if (!g || box.w < 10) return;
    const col = themeColors(cv.current!);
    g.clearRect(0, 0, box.w, box.h);
    // circuit
    const x0 = 60, y0 = 80, gap = 60, x1 = Math.max(x0 + 120, Math.min(box.w - 40, x0 + 70 * (ops.length + 1)));
    g.strokeStyle = col.ink; g.lineWidth = 1.2; g.font = `13px ${col.ui}`; g.fillStyle = col.ink; g.textAlign = 'right'; g.textBaseline = 'middle';
    for (const [q, y] of [['A', y0], ['B', y0 + gap]] as const) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); g.fillText(`${q}  |0⟩`, x0 - 6, y); }
    const dx = (x1 - x0) / (ops.length + 1);
    ops.forEach((o, i) => {
      const x = x0 + dx * (i + 1);
      const done = i < stepIdx;
      g.globalAlpha = done ? 1 : 0.35;
      if (o.g === 'CNOT' || o.g === 'CZ') {
        const yc = o.q === 'A' ? y0 : y0 + gap, yt = o.q === 'A' ? y0 + gap : y0;
        g.beginPath(); g.moveTo(x, yc); g.lineTo(x, yt); g.stroke();
        g.fillStyle = col.ink; g.beginPath(); g.arc(x, yc, 5, 0, Math.PI * 2); g.fill();
        if (o.g === 'CNOT') { g.beginPath(); g.arc(x, yt, 11, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(x - 11, yt); g.lineTo(x + 11, yt); g.moveTo(x, yt - 11); g.lineTo(x, yt + 11); g.stroke(); }
        else { g.beginPath(); g.arc(x, yt, 5, 0, Math.PI * 2); g.fill(); }
      } else {
        const y = o.q === 'A' ? y0 : y0 + gap;
        g.fillStyle = col.ground; g.fillRect(x - 17, y - 15, 34, 30); g.strokeRect(x - 17, y - 15, 34, 30);
        g.fillStyle = col.ink; g.textAlign = 'center'; g.font = `${o.g.length > 1 ? 11 : 14}px ${col.ui}`; g.fillText(o.g, x, y + 1);
      }
      g.globalAlpha = 1;
    });
    if (stepIdx < ops.length) { const x = x0 + dx * (stepIdx + 0.5); g.strokeStyle = col.sodium; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x, y0 - 30); g.lineTo(x, y0 + gap + 30); g.stroke(); g.setLineDash([]); }
    // Bloch spheres, shaded as spheres; the arrow is the qubit's own state, and it shrinks when the qubit is entangled
    const R = Math.min(150, (box.w - 80) / 5.2, (box.h - y0 - gap - 120) / 2.5);
    if (R > 30) [['A', box.w * 0.3], ['B', box.w * 0.7]].forEach(([q, cx]) => {
      const cy = y0 + gap + 50 + R * 1.25;
      const v = bloch(state, q as 'A' | 'B');
      const X = cx as number;
      const tilt = 0.32;
      // body: soft light from the upper left
      const grd = g.createRadialGradient(X - R * 0.35, cy - R * 0.4, R * 0.1, X, cy, R);
      grd.addColorStop(0, mix(col.ink, col.ground, col.dark ? 0.82 : 0.9)); grd.addColorStop(1, mix(col.ink, col.ground, col.dark ? 0.94 : 0.97));
      g.fillStyle = grd; g.beginPath(); g.arc(X, cy, R, 0, Math.PI * 2); g.fill();
      g.strokeStyle = col.rule; g.lineWidth = 1;
      g.beginPath(); g.arc(X, cy, R, 0, Math.PI * 2); g.stroke();
      for (const lat of [-0.5, 0, 0.5]) { const rr = R * Math.sqrt(1 - lat * lat); g.globalAlpha = lat === 0 ? 1 : 0.5; g.beginPath(); g.ellipse(X, cy - lat * R, rr, rr * tilt, 0, 0, Math.PI * 2); g.stroke(); }
      g.globalAlpha = 0.5; g.beginPath(); g.ellipse(X, cy, R * 0.34, R, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
      // projection: x out of the page (down-left), y right, z up
      const P3 = (a: number, b: number, c: number) => [X + b * R - a * R * 0.34, cy - c * R + a * R * tilt * 0.75] as const;
      g.strokeStyle = col.ink3; g.setLineDash([2, 3]);
      for (const [a, b, c] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) { const [ex, ey] = P3(a, b, c), [fx, fy] = P3(-a, -b, -c); g.beginPath(); g.moveTo(fx, fy); g.lineTo(ex, ey); g.stroke(); }
      g.setLineDash([]);
      g.fillStyle = col.ink3; g.font = `12px ${col.ui}`; g.textAlign = 'center';
      g.fillText('|0⟩', X, cy - R - 10); g.fillText('|1⟩', X, cy + R + 18); { const [ex, ey] = P3(1, 0, 0); g.fillText('x', ex - 10, ey + 10); } { const [ex, ey] = P3(0, 1, 0); g.fillText('y', ex + 10, ey); }
      const len = Math.hypot(...v);
      // the region the arrow can reach after entanglement: a sphere of radius |r|
      if (len < 0.98) { g.save(); g.setLineDash([3, 4]); g.strokeStyle = col.sodium; g.globalAlpha = 0.5; g.beginPath(); g.arc(X, cy, Math.max(3, len * R), 0, Math.PI * 2); g.stroke(); g.restore(); }
      const [vx, vy] = P3(v[0], v[1], v[2]);
      if (len > 0.02) {
        glowTrail(g, [X, cy, vx, vy], col.sodium, { width: 3, glow: col.dark, segments: 1, minAlpha: 1 });
        g.strokeStyle = col.sodium; g.fillStyle = col.sodium; g.lineWidth = 3; arrow(g, X, cy, vx, vy, 11);
        glowDot(g, vx, vy, 4.5, col.sodium, col.dark, 4);
      } else glowDot(g, X, cy, 4, col.sodium, col.dark, 4);
      g.fillStyle = col.ink2; g.font = `14px ${col.ui}`; g.textAlign = 'center';
      g.fillText(`qubit ${q}`, X, cy + R + 44);
      g.fillStyle = col.ink3; g.font = `12px ${col.ui}`;
      g.fillText(len < 0.02 ? 'no state of its own: fully entangled' : len < 0.98 ? `partly entangled, arrow length ${fix(len, 2)}` : 'a definite state of its own', X, cy + R + 62);
    });
  }

  const add = (g: string, q: 'A' | 'B') => { if (ops.length >= 12) return; set({ ops: [...ops, g.startsWith('R') ? { g, q, th: p.theta } : { g, q }] }); };
  const C = concurrence(state);
  const sh = prog.current.shots, tot = prog.current.done;

  useExport(() => (tot === 0 ? null : {
    filename: `qphy-qubits-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, circuit: ops.map((o) => `${o.g}(${o.q}${o.th !== undefined ? ',' + fix(o.th, 4) : ''})`).join(' '), shots: String(tot), exported: new Date().toISOString() },
      [{ name: 'outcome_AB' }, { name: 'count' }, { name: 'born_probability' }], LABELS.map((_, i) => [i, sh[i], probs(runCircuit(ops))[i]])),
  }));

  return (
    <StudyLayout
      stageLabel="Circuit diagram and Bloch spheres for qubits A and B."
      stage={<div ref={boxRef} className="stage-fill"><canvas ref={cv} className="layer" style={{ width: box.w, height: box.h }} role="img" aria-label={`Circuit of ${ops.length} gates; probabilities ${P.map((x, i) => `${LABELS[i]} ${fix(x, 2)}`).join(', ')}.`} /></div>}
      setup={
        <div className="ctl-group">
          <h4>Add a gate</h4>
          {(['A', 'B'] as const).map((q) => (
            <div key={q} className="row-btns" style={{ marginTop: 4 }}>
              <span style={{ width: 54, fontSize: 13, color: 'var(--ink-3)', alignSelf: 'center' }}>qubit {q}</span>
              {['H', 'X', 'Y', 'Z', 'S', 'T', 'RX', 'RY', 'RZ'].map((g) => <button key={g} className="chip" onClick={() => add(g, q)}>{g}</button>)}
              <button className="chip" onClick={() => add('CNOT', q)} title={`CNOT with ${q} as control`}>CNOT</button>
            </div>
          ))}
          <div className="row-btns">
            <Btn onClick={() => set({ ops: ops.slice(0, -1) })} disabled={!ops.length}><I.undo /> Remove last</Btn>
            <Btn onClick={() => set({ ops: [] })} disabled={!ops.length}>Clear circuit</Btn>
          </div>
        </div>
      }
      instruments={
        <>
          <Plot data={{ series: [
            { name: 'Born probability', color: 'var(--ink-3)', x: [0, 1, 2, 3], y: probs(runCircuit(ops)), kind: 'points' },
            { name: 'measured frequency', color: 'var(--sodium)', x: [0, 1, 2, 3], y: sh.map((c) => (tot ? c / tot : 0)), kind: 'bars' },
          ] }} xLabel="outcome |AB⟩" yLabel="probability" x={[-0.6, 3.6]} y={[0, 1.05]} xFmt={(v) => (Number.isInteger(v) && v >= 0 && v < 4 ? LABELS[v] : '')} height={150} title={`Measurement: ${tot} of ${p.shots} shots`} />
        </>
      }
      readouts={
        <Readouts items={[
          ...LABELS.map((l, i) => ({ label: `Amplitude c${l}`, value: `${fix(state[i][0], 3)} ${state[i][1] < 0 ? '−' : '+'} ${fix(Math.abs(state[i][1]), 3)}i`, note: `P = ${fix(P[i], 4)}` })),
          { label: 'Concurrence', value: fix(C, 4), note: C > 0.999 ? 'maximally entangled' : C < 1e-6 ? 'product state' : 'partly entangled' },
          { label: 'Gates applied', value: `${stepIdx} of ${ops.length}` },
        ]} />
      }
    />
  );
}
