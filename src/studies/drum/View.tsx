import { useEffect, useMemo, useRef } from 'react';
import type { ViewProps } from '../types';
import { modeSet, PolarGrid, malletVelocity, strike, besselJ, besselZeros, type Mode } from '../../engines/drum';
import { MAPS, mapColor } from '../../lib/color';
import { useBox, sizeCanvas } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts, Btn } from '../../ui/controls';
import { useSim, useOnReset, useTicker, useExport } from '../../ui/run';
import { themeColors, localPoint } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { fix } from '../../lib/format';
import { buildCSV } from '../../lib/host';

const MODES = modeSet(8, 6);
const J01 = MODES[0].j;
const QUAD = new PolarGrid(48, 72, 'gauss');
const QSHAPES = MODES.map((m) => QUAD.shape(m));
const DNR = 26, DNT = 72;
const DISP = new PolarGrid(DNR, DNT, 'uniform');
const DSHAPES = MODES.map((m) => DISP.shape(m));
const PICK: [number, number] = [0.32, 2.2]; // pickup point (r/a, θ)
const pickShape = (md: Mode) => besselJ(md.m, md.j * PICK[0]) * (md.parity === 'c' ? Math.cos(md.m * PICK[1]) : Math.sin(md.m * PICK[1]));
const PICKS = MODES.map(pickShape);

export default function DrumView({ p, set, meta }: ViewProps) {
  const [boxRef, box] = useBox<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);
  const hit = (Array.isArray(p.hit) ? p.hit : [0.55, 0.4]) as [number, number];
  const single = p.show === 'single';
  const w01 = 2 * Math.PI * p.f01; // rad/s; ω_k = w01 j_k / j01
  const gam = (md: Mode) => md.j / J01 / p.tau;

  // modal amplitudes: velocity strike (sin ωt) or one mode released from rest (cos ωt)
  const amp = useMemo(() => {
    if (single) {
      const k = MODES.findIndex((md) => md.m === p.m && md.n === p.n && md.parity === 'c');
      return MODES.map((_, i) => (i === k ? 1 : 0));
    }
    const b = strike(QUAD, MODES, QSHAPES, malletVelocity(QUAD, hit[0], hit[1], p.w), 1);
    const scale = Math.max(...b.map(Math.abs)) || 1;
    return b.map((v) => v / scale);
  }, [single, p.m, p.n, p.w, hit[0], hit[1]]);
  const energy = useMemo(() => {
    const e = MODES.map((md, k) => 0.5 * md.j * md.j * amp[k] ** 2 * md.norm);
    const tot = e.reduce((a, b) => a + b, 0) || 1;
    return e.map((v) => v / tot);
  }, [amp]);
  const bound = useMemo(() => { let mx = 0; for (let i = 0; i < DNR * DNT; i++) { let s = 0; for (let k = 0; k < MODES.length; k++) if (amp[k]) s += Math.abs(amp[k] * DSHAPES[k][i]); mx = Math.max(mx, s); } return mx || 1; }, [amp]);

  const t = useRef(0);
  const view = useRef({ az: 0.5, drag: null as null | [number, number], moved: false });
  useTicker(6);
  const restart = () => { t.current = 0; };
  useEffect(restart, [amp, p.f01, p.tau]);
  useOnReset(restart);
  // displacement u(t) in units of the fundamental period: phase ω_k t = 2π (j_k/j01) τ, τ = t f01
  const coef = (tt: number) => MODES.map((md, k) => (amp[k] ? amp[k] * Math.exp(-gam(md) * tt) * (single ? Math.cos(w01 * (md.j / J01) * tt) : Math.sin(w01 * (md.j / J01) * tt)) : 0));

  useSim({ perFrame: 1, step: (n) => { t.current += n / 60 / p.slow; }, draw: () => draw() });

  const geom = () => {
    const cx = box.w * (box.w > 760 ? 0.42 : 0.5), cy = box.h * 0.52, R = Math.min(box.w * (box.w > 760 ? 0.34 : 0.42), box.h * 0.6), el = 0.5;
    return { cx, cy, R, el };
  };
  function draw() {
    const g = sizeCanvas(cv.current, box.w, box.h, box.dpr);
    if (!g || box.w < 10) return;
    const col = themeColors(cv.current!);
    g.clearRect(0, 0, box.w, box.h);
    const { cx, cy, R, el } = geom(), az = view.current.az, ca = Math.cos(az), sa = Math.sin(az), se = Math.sin(el), ce = Math.cos(el);
    const c = coef(t.current);
    const u = new Float64Array(DNR * DNT);
    for (let k = 0; k < MODES.length; k++) if (c[k]) { const sh = DSHAPES[k], ck = c[k]; for (let i = 0; i < u.length; i++) u[i] += ck * sh[i]; }
    const zs = 0.75 / bound;
    const P = (r: number, th: number, z: number) => { const x = r * Math.cos(th), y = r * Math.sin(th); const xr = x * ca - y * sa, yr = x * sa + y * ca; return [cx + R * xr, cy + R * yr * se - R * z * zs * ce, yr] as const; };
    // drum shell: a short cylinder below the rim
    g.strokeStyle = col.ink3; g.lineWidth = 1.2;
    g.beginPath(); g.ellipse(cx, cy + R * 0.18, R, R * se, 0, 0, Math.PI); g.stroke();
    g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx - R, cy + R * 0.18); g.moveTo(cx + R, cy); g.lineTo(cx + R, cy + R * 0.18); g.stroke();
    // membrane quads, far to near
    const quads: { d: number; pts: number[]; v: number }[] = [];
    for (let i = 0; i < DNR - 1; i++) for (let k = 0; k < DNT; k++) {
      const k2 = (k + 1) % DNT;
      const ids = [i * DNT + k, i * DNT + k2, (i + 1) * DNT + k2, (i + 1) * DNT + k];
      const pts: number[] = []; let d = 0, v = 0;
      for (const id of ids) { const r = DISP.r[Math.floor(id / DNT)], th = DISP.t[id % DNT]; const q = P(r, th, u[id]); pts.push(q[0], q[1]); d += q[2]; v += u[id]; }
      quads.push({ d, pts, v: v / 4 });
    }
    quads.sort((a, b) => a.d - b.d);
    for (const q of quads) {
      g.fillStyle = mapColor(col.dark ? MAPS.signedNight : MAPS.signedPaper, 0.5 + 0.5 * Math.max(-1, Math.min(1, (q.v * zs) / 0.3)));
      g.beginPath(); g.moveTo(q.pts[0], q.pts[1]); for (let j = 2; j < 8; j += 2) g.lineTo(q.pts[j], q.pts[j + 1]); g.closePath(); g.fill();
      g.strokeStyle = col.dark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)'; g.lineWidth = 0.5; g.stroke();
    }
    // rim
    g.strokeStyle = col.ink; g.lineWidth = 2; g.beginPath(); for (let k = 0; k <= 96; k++) { const q = P(1, (2 * Math.PI * k) / 96, 0); if (k) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); } g.stroke();
    // nodal lines of a single mode lie at z = 0
    if (single) {
      g.strokeStyle = col.ink; g.lineWidth = 1; g.setLineDash([3, 3]);
      const zs2 = besselZeros(p.m, p.n);
      for (let i = 0; i < p.n - 1; i++) { const rr = zs2[i] / zs2[p.n - 1]; g.beginPath(); for (let k = 0; k <= 96; k++) { const q = P(rr, (2 * Math.PI * k) / 96, 0); if (k) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); } g.stroke(); }
      for (let i = 0; i < p.m; i++) { const th = (Math.PI * (i + 0.5)) / p.m, a = P(1, th, 0), b = P(1, th + Math.PI, 0); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
      g.setLineDash([]);
    } else {
      const hq = P(hit[0], hit[1], 0); g.fillStyle = col.sodium; g.beginPath(); g.arc(hq[0], hq[1], 5, 0, Math.PI * 2); g.fill();
    }
    const pq = P(PICK[0], PICK[1], 0); g.strokeStyle = col.cobalt; g.lineWidth = 1.6; g.beginPath(); g.arc(pq[0], pq[1], 5, 0, Math.PI * 2); g.stroke();
    g.font = `12px ${col.ui}`; g.fillStyle = col.ink2; g.textAlign = 'left';
    if (!col.quiet) g.fillText(`t = ${fix(t.current * 1000, 2)} ms, slowed ${Math.round(p.slow)}×. ${single ? `Mode (${p.m}, ${p.n}); dashed: nodal lines.` : 'Amber: strike point.'} Blue ring: pickup.`, 16, 26);
    g.fillStyle = col.ink3; if (!col.quiet) g.fillText(single ? 'Height exaggerated. Drag sideways to turn.' : 'Click the drum to strike elsewhere. Height exaggerated. Drag to turn.', 16, 44);
  }

  const onDown = (e: React.PointerEvent) => { view.current.drag = localPoint(e) as [number, number]; view.current.moved = false; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); };
  const onMove = (e: React.PointerEvent) => { const d = view.current.drag; if (!d) return; const [X] = localPoint(e); if (Math.abs(X - d[0]) > 2) view.current.moved = true; view.current.az += (X - d[0]) * 0.008; view.current.drag = [X, d[1]]; };
  const onUp = (e: React.PointerEvent) => {
    const wasDrag = view.current.moved; view.current.drag = null;
    if (wasDrag || single) return;
    // invert the projection on the plane z = 0
    const [X, Y] = localPoint(e), { cx, cy, R, el } = geom(), az = view.current.az;
    const xr = (X - cx) / R, yr = (Y - cy) / (R * Math.sin(el));
    const x = xr * Math.cos(az) + yr * Math.sin(az), y = -xr * Math.sin(az) + yr * Math.cos(az), r = Math.hypot(x, y);
    if (r < 0.97) set({ hit: [Math.round(r * 1000) / 1000, Math.round(Math.atan2(y, x) * 1000) / 1000] });
  };

  // the pickup signal over the first 60 ms, and the spectrum
  const wave = useMemo(() => {
    const ts: number[] = [], us: number[] = [];
    for (let i = 0; i <= 600; i++) { const tt = (i / 600) * 0.06; ts.push(tt * 1000); let s = 0; const c = coef(tt); for (let k = 0; k < MODES.length; k++) s += c[k] * PICKS[k]; us.push(s); }
    return { ts, us };
  }, [amp, p.f01, p.tau]);
  const stems = useMemo(() => {
    const x: number[] = [], y: number[] = [];
    MODES.forEach((md, k) => { if (energy[k] > 1e-4) { const f = md.j / J01; x.push(f, f, NaN); y.push(0, energy[k] * 100, NaN); } });
    return { x, y };
  }, [energy]);
  const strongest = MODES.map((md, k) => ({ md, e: energy[k] }))
    .reduce((acc: { key: string; m: number; n: number; f: number; e: number }[], q) => { const key = `${q.md.m},${q.md.n}`; const ex = acc.find((a) => a.key === key); if (ex) ex.e += q.e; else acc.push({ key, m: q.md.m, n: q.md.n, f: q.md.j / J01, e: q.e }); return acc; }, [])
    .sort((a, b) => b.e - a.e).slice(0, 5);

  const audio = useRef<AudioContext | null>(null);
  const play = () => {
    const A = (audio.current ??= new AudioContext());
    const sr = A.sampleRate, N = Math.floor(sr * 2.5), buf = A.createBuffer(1, N, sr), d = buf.getChannelData(0);
    const ks = MODES.map((_, k) => k).filter((k) => amp[k] && PICKS[k] && (w01 * MODES[k].j) / J01 < Math.PI * sr * 0.9);
    let mx = 0;
    for (let i = 0; i < N; i++) {
      const tt = i / sr; let s = 0;
      for (const k of ks) { const md = MODES[k], wk = (w01 * md.j) / J01; s += amp[k] * wk * PICKS[k] * Math.exp(-gam(md) * tt) * (single ? -Math.sin(wk * tt) : Math.cos(wk * tt)); }
      d[i] = s; mx = Math.max(mx, Math.abs(s));
    }
    const fade = Math.floor(sr * 0.003);
    for (let i = 0; i < N; i++) d[i] = (d[i] / (mx || 1)) * 0.7 * (single && i < fade ? i / fade : 1);
    const src = A.createBufferSource(); src.buffer = buf; src.connect(A.destination); src.start();
  };

  useExport(() => ({
    filename: `qphy-drum-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, excitation: single ? `mode (${p.m}, ${p.n})` : `strike at r = ${hit[0]} a, θ = ${hit[1]} rad, mallet width ${p.w} a`, fundamental_Hz: String(p.f01), exported: new Date().toISOString() },
      [{ name: 'm' }, { name: 'n' }, { name: 'parity' }, { name: 'j_mn' }, { name: 'f/f01' }, { name: 'frequency', unit: 'Hz' }, { name: 'energy_fraction' }],
      MODES.map((md, k) => [md.m, md.n, md.parity === 'c' ? 1 : 0, md.j, md.j / J01, (p.f01 * md.j) / J01, energy[k]])),
  }));

  const jmn = single ? besselZeros(p.m, p.n)[p.n - 1] : NaN;
  return (
    <StudyLayout
      stageLabel="A circular drumhead in three dimensions, vibrating."
      hide={single ? ['w'] : ['m', 'n']}
      stage={<div ref={boxRef} className="stage-fill"><canvas ref={cv} className="layer" style={{ width: box.w, height: box.h, cursor: single ? 'grab' : 'pointer', touchAction: 'none' }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} role="img" aria-label={single ? `Drum mode ${p.m}, ${p.n}.` : 'A struck drumhead.'} /></div>}
      instruments={
        <>
          <Plot data={{ series: [{ name: 'energy share', color: 'var(--sodium)', x: stems.x, y: stems.y, width: 2.4 }], vlines: [1, 2, 3, 4, 5].map((h) => ({ x: h, color: 'var(--ink-3)', dash: [3, 4], label: h === 1 ? 'string harmonics' : undefined })) }}
            xLabel="frequency / f₀₁" yLabel="energy share (%)" x={[0, 6.2]} y={[0, Math.max(5, ...stems.y.filter(Number.isFinite)) * 1.1]} height={140} title="Mode spectrum (dashed: where a string’s harmonics would be)" legend={false} />
          <Plot data={{ series: [{ name: 'pickup', color: 'var(--cobalt)', x: wave.ts, y: wave.us }], vlines: [{ x: t.current * 1000, color: 'var(--sodium)' }] }} get={() => ({ series: [{ name: 'pickup', color: 'var(--cobalt)', x: wave.ts, y: wave.us }], vlines: [{ x: Math.min(60, t.current * 1000), color: 'var(--sodium)' }] })}
            xLabel="time (ms)" yLabel="displacement" y="sym" height={120} title="Displacement at the pickup over the first 60 ms" legend={false} />
        </>
      }
      readouts={
        <Readouts items={single ? [
          { label: `Zero j${p.m}${p.n}`, value: fix(jmn, 6) },
          { label: 'Frequency', value: fix((p.f01 * jmn) / J01, 1), unit: 'Hz', note: `${fix(jmn / J01, 4)} × f₀₁` },
          { label: 'Inner nodal circles at r/a', value: p.n > 1 ? besselZeros(p.m, p.n).slice(0, p.n - 1).map((z) => fix(z / jmn, 3)).join(', ') : 'none' },
          { label: 'Sound', value: <Btn onClick={play} kind="quiet">Play this mode</Btn> },
        ] : [
          { label: 'Strike point', value: `r = ${fix(hit[0], 2)} a` },
          ...strongest.slice(0, 4).map((q, i) => ({ label: i === 0 ? `Strongest mode (${q.m}, ${q.n})` : `Next (${q.m}, ${q.n})`, value: `${fix(q.e * 100, 1)} %`, note: `${fix(q.f, 3)} × f₀₁ = ${fix(q.f * p.f01, 1)} Hz` })),
          { label: 'Modes holding 99 % of the energy', value: String((() => { const s = [...energy].sort((a, b) => b - a); let c = 0, n = 0; while (c < 0.99 && n < s.length) c += s[n++]; return n; })()), note: `of ${MODES.length}` },
          { label: 'Sound', value: <Btn onClick={play} kind="quiet">Play the strike</Btn>, note: 'velocity at the pickup, synthesised from the modes' },
        ]} />
      }
    />
  );
}
