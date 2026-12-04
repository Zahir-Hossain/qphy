import { useRef } from 'react';
import type { ViewProps } from '../types';
import { useBox, sizeCanvas } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts } from '../../ui/controls';
import { useSim, useExport } from '../../ui/run';
import { themeColors, localPoint, stageUnit } from '../../ui/stage';
import { fix } from '../../lib/format';
import { buildCSV } from '../../lib/host';

interface Ev { name: string; x: number; t: number }
const boost = (b: number, x: number, t: number) => { const g = 1 / Math.sqrt(1 - b * b); return { x: g * (x - b * t), t: g * (t - b * x) }; };
const S = 4.2; // half-extent in light-years

export default function RelativityView({ p, set, meta }: ViewProps) {
  const [boxRef, box] = useBox<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);
  const drag = useRef<number | null>(null);
  const sweep = useRef(0);
  const b = p.beta, g = 1 / Math.sqrt(1 - b * b);
  const evs: Ev[] = p.events;

  const side = Math.min(box.w - 40, box.h - 60);
  const ox = box.w / 2, oy = 40 + side; // t = 0 at the bottom
  const k = side / (2 * S);
  const toS = (x: number, t: number) => [ox + x * k, oy - (t + 0.4) * k * 0.5 * 2 / 1] as const;
  const toW = (X: number, Y: number) => ({ x: (X - ox) / k, t: (oy - Y) / k - 0.4 });

  useSim({ perFrame: 1, step: () => { sweep.current = (sweep.current + 0.006) % (2 * S); }, draw: () => draw() });

  function draw() {
    const gx = sizeCanvas(cv.current, box.w, box.h, box.dpr);
    if (!gx || box.w < 10) return;
    const col = themeColors(cv.current!);
    gx.clearRect(0, 0, box.w, box.h);
    // only the stroke weights were fixed here; the diagram's geometry already
    // scales through S and k, so a Minkowski chart drew hairlines on a big stage
    const u = stageUnit(box);
    gx.save(); gx.beginPath(); gx.rect(ox - S * k, oy - (2 * S - 0.4) * k - 0.4 * k, 2 * S * k, 2 * S * k); gx.clip();
    // lab grid
    gx.strokeStyle = col.rule; gx.lineWidth = 1 * u;
    for (let v = -6; v <= 8; v++) {
      let [x0, y0] = toS(v, -1), [x1, y1] = toS(v, 9); gx.beginPath(); gx.moveTo(x0, y0); gx.lineTo(x1, y1); gx.stroke();
      [x0, y0] = toS(-6, v); [x1, y1] = toS(6, v); gx.beginPath(); gx.moveTo(x0, y0); gx.lineTo(x1, y1); gx.stroke();
    }
    // moving-frame grid: lines of constant x' and constant t'
    const line = (pts: [number, number][], c: string, w: number, dash: number[] = []) => { gx.strokeStyle = c; gx.lineWidth = w; gx.setLineDash(dash); gx.beginPath(); pts.forEach(([x, t], i) => { const [X, Y] = toS(x, t); if (i === 0) gx.moveTo(X, Y); else gx.lineTo(X, Y); }); gx.stroke(); gx.setLineDash([]); };
    const inv = (xp: number, tp: number) => ({ x: g * (xp + b * tp), t: g * (tp + b * xp) });
    if (p.grid) for (let v = -8; v <= 10; v++) {
      const a = inv(v, -12), c = inv(v, 12); line([[a.x, a.t], [c.x, c.t]], col.cobalt, 0.6 * u, [2 * u, 4 * u]);
      const d = inv(-12, v), e = inv(12, v); line([[d.x, d.t], [e.x, e.t]], col.cobalt, 0.6 * u, [2 * u, 4 * u]);
    }
    // axes
    line([[0, -1], [0, 9]], col.ink, 1.4 * u); line([[-6, 0], [6, 0]], col.ink, 1.4 * u);
    { const a = inv(0, -2), c = inv(0, 12); line([[a.x, a.t], [c.x, c.t]], col.cobalt, 1.6 * u); const d = inv(-12, 0), e = inv(12, 0); line([[d.x, d.t], [e.x, e.t]], col.cobalt, 1.6 * u); }
    // light cone through the origin
    line([[-1, -1], [9, 9]], col.sodium, 1.2 * u, [6 * u, 4 * u]); line([[1, -1], [-9, 9]], col.sodium, 1.2 * u, [6 * u, 4 * u]);
    // sweeping "now" lines: lab (horizontal) and moving frame (tilted), same proper rate
    const tn = sweep.current - 0.4;
    line([[-6, tn], [6, tn]], col.ink, 1 * u, [1 * u, 3 * u]);
    { const d = inv(-12, tn), e = inv(12, tn); line([[d.x, d.t], [e.x, e.t]], col.cobalt, 1 * u, [1 * u, 3 * u]); }
    // twins
    if (p.twins) {
      const v = p.tripBeta, T = 2 * S * 0.9;
      line([[0, 0], [0, T]], col.ink2, 2 * u);
      line([[0, 0], [(v * T) / 2, T / 2], [0, T]], col.verdigris, 2 * u);
      gx.fillStyle = col.ink2;
      for (let y = 1; y <= T; y++) { const [X, Y] = toS(0, y); gx.beginPath(); gx.arc(X, Y, 2.6 * u, 0, Math.PI * 2); gx.fill(); }
      const gt = Math.sqrt(1 - v * v);
      gx.fillStyle = col.verdigris;
      for (let tau = 1; tau <= T * gt; tau++) { const t = tau / gt; const x = t <= T / 2 ? v * t : v * (T - t); const [X, Y] = toS(x, t); gx.beginPath(); gx.arc(X, Y, 3.2 * u, 0, Math.PI * 2); gx.fill(); }
    }
    gx.restore();
    // events
    evs.forEach((e, i) => {
      const [X, Y] = toS(e.x, e.t);
      gx.fillStyle = col.ink; gx.beginPath(); gx.arc(X, Y, 6 * u, 0, Math.PI * 2); gx.fill();
      gx.fillStyle = col.ground; gx.font = `600 ${(10 * u).toFixed(1)}px ${col.ui}`; gx.textAlign = 'center'; gx.textBaseline = 'middle'; gx.fillText(e.name, X, Y + 0.5);
      // its time in the moving frame: dashed line of constant t' through it
      const e2 = boost(b, e.x, e.t);
      const d = inv(-12, e2.t), f = inv(12, e2.t);
      gx.save(); gx.globalAlpha = 0.5; line([[d.x, d.t], [f.x, f.t]], col.cobalt, 1, [3, 3]); gx.restore();
      void i;
    });
    gx.font = `12px ${col.ui}`; gx.textBaseline = 'alphabetic'; gx.fillStyle = col.ink2; gx.textAlign = 'left';
    const [lx, ly] = toS(-S + 0.1, 2 * S - 0.8);
    if (!col.quiet) gx.fillText('ct (years), x (light-years). Black: lab frame. Blue: frame moving at β. Amber: light.', lx, ly);
  }

  const onDown = (e: React.PointerEvent) => {
    const [X, Y] = localPoint(e);
    const i = evs.findIndex((q) => { const [x, y] = toS(q.x, q.t); return Math.hypot(x - X, y - Y) < 12; });
    if (i >= 0) { drag.current = i; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }
  };
  const onMove = (e: React.PointerEvent) => {
    const [X, Y] = localPoint(e);
    const el = e.currentTarget as HTMLElement;
    if (drag.current === null) { el.style.cursor = evs.some((q) => { const [x, y] = toS(q.x, q.t); return Math.hypot(x - X, y - Y) < 12; }) ? 'grab' : 'default'; return; }
    const w = toW(X, Y);
    set({ events: evs.map((q, i) => (i === drag.current ? { ...q, x: +Math.max(-S, Math.min(S, w.x)).toFixed(2), t: +Math.max(-0.3, Math.min(2 * S - 0.6, w.t)).toFixed(2) } : q)) });
  };

  const pairs: [number, number][] = [];
  for (let i = 0; i < evs.length; i++) for (let j = i + 1; j < evs.length; j++) pairs.push([i, j]);
  const items = pairs.map(([i, j]) => {
    const A = evs[i], B = evs[j];
    const s2 = (B.t - A.t) ** 2 - (B.x - A.x) ** 2;
    const a2 = boost(b, A.x, A.t), b2 = boost(b, B.x, B.t);
    const s2p = (b2.t - a2.t) ** 2 - (b2.x - a2.x) ** 2;
    const kind = Math.abs(s2) < 1e-9 ? 'lightlike' : s2 > 0 ? 'timelike' : 'spacelike';
    const ord = (dt: number) => (Math.abs(dt) < 1e-9 ? 'together' : dt > 0 ? `${A.name} first` : `${B.name} first`);
    return { label: `${A.name}${B.name}: s² = ${fix(s2, 3)} (${kind})`, value: `lab: ${ord(B.t - A.t)}, moving: ${ord(b2.t - a2.t)}`, note: `s² in moving frame ${fix(s2p, 3)}` };
  });
  const T = 2 * S * 0.9;

  useExport(() => ({
    filename: `qphy-spacetime-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, units: 'years and light-years (c = 1)', frame_beta: String(b), exported: new Date().toISOString() }, [{ name: 'event' }, { name: 'x' }, { name: 't' }, { name: 'x_prime' }, { name: 't_prime' }],
      evs.map((e, i) => { const q = boost(b, e.x, e.t); return [i, e.x, e.t, q.x, q.t]; })),
  }));

  return (
    <StudyLayout
      stageLabel="Spacetime diagram. Drag events to move them."
      hide={p.twins ? [] : ['tripBeta']}
      stage={<div ref={boxRef} className="stage-fill"><canvas ref={cv} className="layer" style={{ width: box.w, height: box.h, touchAction: 'none' }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => { drag.current = null; }} role="img" aria-label="Minkowski diagram with lab and moving frame axes and light cone." /></div>}
      readouts={
        <Readouts items={[
          { label: 'Lorentz factor γ', value: fix(g, 4) },
          ...evs.map((e) => { const q = boost(b, e.x, e.t); return { label: `Event ${e.name}`, value: `(${fix(e.x, 2)}, ${fix(e.t, 2)}) → (${fix(q.x, 2)}, ${fix(q.t, 2)})`, note: 'lab (x, ct) → moving (x′, ct′)' }; }),
          ...items,
          ...(p.twins ? [{ label: 'Home twin ages', value: fix(T, 2), unit: 'years' }, { label: 'Travelling twin ages', value: fix(T * Math.sqrt(1 - p.tripBeta ** 2), 2), unit: 'years' }] : []),
        ]} />
      }
    />
  );
}
