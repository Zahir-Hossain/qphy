import { useEffect, useMemo, useRef, useState } from 'react';
import type { ViewProps } from '../types';
import { RNG } from '../../engines/ising';
import { W0, lorentzFreqs, kuramotoStep, order } from '../../engines/kuramoto';
import { useBox, sizeCanvas } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts, Btn } from '../../ui/controls';
import { useSim, useOnReset, useTicker, useExport, useRun } from '../../ui/run';
import { themeColors, arrow } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { Trace } from '../../lib/ring';
import { fix } from '../../lib/format';
import { buildCSV } from '../../lib/host';

const DT = 0.02;

/** A soft warm halo, rendered once and reused for every flash. */
let SPRITE: HTMLCanvasElement | null = null;
function glowSprite(): HTMLCanvasElement {
  if (SPRITE) return SPRITE;
  const n = 64, c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  grad.addColorStop(0.00, 'rgba(255,244,206,1)');
  grad.addColorStop(0.18, 'rgba(243,210,122,0.85)');
  grad.addColorStop(0.45, 'rgba(226,165,60,0.26)');
  grad.addColorStop(1.00, 'rgba(226,165,60,0)');
  g.fillStyle = grad; g.fillRect(0, 0, n, n);
  SPRITE = c;
  return c;
}

export default function KuramotoView({ p, set, meta }: ViewProps) {
  const run = useRun();
  const [boxRef, box] = useBox<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);
  const init = () => { const rng = new RNG(p.seed); const w = lorentzFreqs(p.N, p.gamma, rng); const th = Float64Array.from({ length: p.N }, () => rng.next() * 2 * Math.PI); const pos = Array.from({ length: p.N }, () => [rng.next(), rng.next()]); return { w, th, pos, t: 0 }; };
  const st = useRef(init());
  const tr = useRef(new Trace(2000, 1));
  const sweep = useRef<{ on: boolean; K: number; t0: number; acc: number; n: number; pts: { K: number; r: number }[] }>({ on: false, K: 0, t0: 0, acc: 0, n: 0, pts: [] });
  const [, force] = useState(0);
  useTicker(6);

  const restart = () => { st.current = init(); tr.current.clear(); };
  useEffect(restart, [p.N, p.gamma, p.seed]);
  useEffect(() => { tr.current.clear(); }, [p.K]);
  useOnReset(() => { restart(); sweep.current.on = false; });

  useSim({
    perFrame: sweep.current.on ? 30 : 1,
    step: (n) => {
      const s = st.current, sw = sweep.current;
      for (let k = 0; k < n; k++) {
        const K = sw.on ? sw.K : p.K;
        kuramotoStep(s.th, s.w, K, DT);
        s.t += DT;
        if (sw.on) {
          const el = s.t - sw.t0;
          if (el > 30) { sw.acc += order(s.th).r; sw.n++; }
          if (el > 60) {
            sw.pts.push({ K: sw.K, r: sw.acc / sw.n });
            sw.K = +(sw.K + 0.2).toFixed(2); sw.t0 = s.t; sw.acc = 0; sw.n = 0;
            if (sw.K > 4.001) { sw.on = false; run.stop('sweep complete'); force((x) => x + 1); break; }
          }
        }
      }
      tr.current.push(s.t, order(s.th).r);
    },
    draw: () => draw(),
  });

  function draw() {
    const g = sizeCanvas(cv.current, box.w, box.h, box.dpr);
    if (!g || box.w < 10) return;
    const col = themeColors(cv.current!);
    g.clearRect(0, 0, box.w, box.h);
    const s = st.current;
    const wide = box.w > 760;
    // Everything below scales with the stage. Fixed pixel sizes left the field
    // reading as 1.9 % ink on a large canvas: a few hundred 6 px dots lost in
    // the dark, which is not what a field of fireflies looks like.
    const u = Math.max(1, Math.min(2.2, Math.min(box.w / 640, box.h / 560)));
    const fx0 = 20 * u, fy0 = 54 * u;
    const fw = (wide ? box.w * 0.6 : box.w - 40 * u) - fx0 * 0.5;
    const fh = (wide ? box.h - 80 * u : (box.h - 80 * u) * 0.55);

    // A field of fireflies. Brightness is cos(theta) raised to a power, so a
    // firefly is bright only while its phase passes zero; that part is the
    // physics. The exponent is 8 rather than 12 so a flash lasts long enough
    // to see, and the halo radius is a display choice, both stated in the
    // model card. Nothing about the positions or the phases is decorative.
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < s.th.length; i++) {
      const x = fx0 + s.pos[i][0] * fw, y = fy0 + s.pos[i][1] * fh;
      g.fillStyle = col.ink3; g.globalAlpha = 0.42;
      g.beginPath(); g.arc(x, y, 1.5 * u, 0, Math.PI * 2); g.fill();
    }
    g.globalCompositeOperation = 'lighter';     // light adds, as light does
    const sprite = glowSprite();
    for (let i = 0; i < s.th.length; i++) {
      const c = Math.cos(s.th[i]);
      if (c <= 0) continue;
      const b = Math.pow(c, 8);
      if (b < 0.015) continue;
      const x = fx0 + s.pos[i][0] * fw, y = fy0 + s.pos[i][1] * fh;
      const r = (2.5 + 13 * b) * u;
      g.globalAlpha = Math.min(1, 0.22 + 0.78 * b);
      g.drawImage(sprite, x - r, y - r, 2 * r, 2 * r);
    }
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;

    // phase circle
    const R = Math.min(wide ? box.w * 0.15 : box.w * 0.25, (wide ? box.h : box.h * 0.4) * 0.3);
    const cx = wide ? box.w * 0.82 : box.w / 2, cy = wide ? box.h * 0.5 : fy0 + fh + 30 * u + R;
    g.strokeStyle = col.rule; g.lineWidth = u; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < s.th.length; i++) {
      const d = (s.w[i] - W0) / (p.gamma * 3);
      g.fillStyle = d > 0 ? col.sodium : col.cobalt; g.globalAlpha = 0.5;
      g.beginPath(); g.arc(cx + R * Math.cos(s.th[i]), cy - R * Math.sin(s.th[i]), 2 * u, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    const o = order(s.th);
    g.strokeStyle = col.ink; g.fillStyle = col.ink; g.lineWidth = 2.2 * u;
    arrow(g, cx, cy, cx + R * o.r * Math.cos(o.psi), cy - R * o.r * Math.sin(o.psi), 8 * u);
    g.font = `${(12 * u).toFixed(1)}px ${col.ui}`; g.fillStyle = col.ink2; g.textAlign = 'center';
    if (!col.quiet) g.fillText(`phases (amber faster, blue slower); arrow r = ${fix(o.r, 3)}`, cx, cy + R + 22 * u);
    g.textAlign = 'left';
    if (!col.quiet) g.fillText(`t = ${fix(s.t, 1)} s${sweep.current.on ? `, sweeping K = ${sweep.current.K}` : ''}`, fx0, fy0 - 14 * u);
  }

  const theory = useMemo(() => { const Ks: number[] = [], rs: number[] = []; for (let i = 0; i <= 200; i++) { const K = (i / 200) * 4; Ks.push(K); rs.push(K > 2 * p.gamma ? Math.sqrt(1 - (2 * p.gamma) / K) : 0); } return { Ks, rs }; }, [p.gamma]);
  const sw = sweep.current;
  const rMean = (() => { const v = tr.current.values(); if (v.length < 100) return NaN; let s = 0; for (let i = Math.floor(v.length / 2); i < v.length; i++) s += v[i]; return s / (v.length - Math.floor(v.length / 2)); })();

  useExport(() => (sw.pts.length ? {
    filename: `phy-kuramoto-sweep-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, population: `N=${p.N}, Lorentzian γ=${p.gamma} rad/s`, method: 'RK4 Δt=0.02 s; r averaged over 30–60 s at each K', exported: new Date().toISOString() }, [{ name: 'K', unit: 'rad/s' }, { name: 'r_measured' }, { name: 'r_theory' }], sw.pts.map((q) => [q.K, q.r, q.K > 2 * p.gamma ? Math.sqrt(1 - (2 * p.gamma) / q.K) : 0])),
  } : tr.current.length > 2 ? { filename: `phy-kuramoto-${Date.now()}.csv`, csv: buildCSV({ study: meta.title, K: String(p.K), exported: new Date().toISOString() }, [{ name: 't', unit: 's' }, { name: 'r' }], tr.current.rows()) } : null));

  return (
    <StudyLayout
      stageLabel="A field of fireflies and a phase circle with the order parameter."
      stage={<div ref={boxRef} className="stage-fill"><canvas ref={cv} className="layer" style={{ width: box.w, height: box.h }} role="img" aria-label={`${p.N} coupled oscillators, order parameter ${fix(order(st.current.th).r, 2)}.`} /></div>}
      instruments={
        <>
          <Plot get={() => ({ series: [{ name: 'r', color: 'var(--sodium)', x: tr.current.times(), y: tr.current.values() }] })} xLabel="t (s)" yLabel="order parameter r" y={[0, 1.02]} height={136} title="Synchrony" legend={false} />
          <Plot data={{ series: [{ name: 'theory, N → ∞', color: 'var(--ink-3)', x: theory.Ks, y: theory.rs, dash: [5, 4] }, { name: 'measured', color: 'var(--sodium)', x: sw.pts.map((q) => q.K), y: sw.pts.map((q) => q.r), kind: 'points' }], vlines: [{ x: p.K, color: 'var(--cobalt)' }] }} xLabel="K (rad/s)" yLabel="r" x={[0, 4]} y={[0, 1.02]} height={136} title="Order parameter against coupling" />
        </>
      }
      after={<div className="row-btns" style={{ marginTop: 10 }}><Btn kind="solid" disabled={sw.on} onClick={() => { st.current = init(); sweep.current = { on: true, K: 0, t0: 0, acc: 0, n: 0, pts: [] }; run.play(); force((x) => x + 1); }}>{sw.on ? `Sweeping K = ${sw.K} (30× speed)` : 'Measure r(K)'}</Btn></div>}
      readouts={
        <Readouts items={[
          { label: 'Critical coupling 2γ', value: fix(2 * p.gamma, 3), unit: 'rad/s' },
          { label: 'Order parameter r now', value: fix(order(st.current.th).r, 3) },
          { label: 'Time-averaged r', value: Number.isFinite(rMean) ? fix(rMean, 3) : 'collecting', note: `theory ${fix(p.K > 2 * p.gamma ? Math.sqrt(1 - (2 * p.gamma) / p.K) : 0, 3)}, finite N adds ≈ 1/√N = ${fix(1 / Math.sqrt(p.N), 3)}` },
        ]} />
      }
    />
  );
}
