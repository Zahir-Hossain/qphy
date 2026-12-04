import { useEffect, useMemo, useRef } from 'react';
import type { ViewProps } from '../types';
import { age, comoving, luminosityDistance, scaleHistory, hubbleTime, Ok, C_KMS, MPC_KM, GYR_S, type Cosmo } from '../../engines/cosmology';
import { useBox, sizeCanvas, StageNote } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts } from '../../ui/controls';
import { useSim, useOnReset, useTicker, useExport } from '../../ui/run';
import { themeColors, glowDot, stageUnit } from '../../ui/stage';
import { RNG } from '../../engines/ising';
import { blackbodyLinear, linearToSrgb } from '../../lib/color';
import { Plot } from '../../ui/Plot';
import { fix, fmt } from '../../lib/format';
import { buildCSV } from '../../lib/host';

const C_MPC_GYR = (C_KMS * GYR_S) / MPC_KM; // c in Mpc per Gyr ≈ 306.6
const T_GAL = 6000; // K: galaxy light approximated as a blackbody; redshifting it gives a blackbody at T/(1+z)
const CHI_MAX = 21000; // Mpc, comoving radius of the slice of galaxies drawn
const HALF_VIEW = 7500; // Mpc, physical half-size of the view
// colour of redshifted light against 1+z, tabulated once (linear sRGB, brightest channel 1)
const ZLUT = Array.from({ length: 256 }, (_, i) => { const opz = 0.3 + (i / 255) * 11.7; return blackbodyLinear(T_GAL / opz); });
const zColor = (opz: number, b: number) => { const i = Math.max(0, Math.min(255, Math.round(((opz - 0.3) / 11.7) * 255))); const c = ZLUT[i]; return `rgb(${c.map((v) => Math.round(255 * linearToSrgb(Math.min(1, v * b)))).join(',')})`; };
const GALAXIES = (() => { const r = new RNG(1977), out: { chi: number; th: number; b: number; s: number }[] = []; for (let i = 0; i < 11000; i++) out.push({ chi: CHI_MAX * Math.sqrt(r.next()), th: 2 * Math.PI * r.next(), b: 0.55 + 0.45 * r.next(), s: 0.8 + 1.4 * r.next() ** 3 }); return out; })();

export default function CosmologyView({ p, meta }: ViewProps) {
  const [boxRef, box] = useBox<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);
  const c: Cosmo = { H0: p.H0, Om: p.Om, Or: p.Or, OL: p.OL };
  const hist = useMemo(() => scaleHistory(c, 3.5, 500), [p.H0, p.Om, p.Or, p.OL]);
  const t0 = useMemo(() => age(c, 1), [p.H0, p.Om, p.Or, p.OL]);
  const aAt = (t: number) => {
    const { ts, as } = hist;
    if (t <= ts[0]) return as[0];
    for (let i = 1; i < ts.length; i++) if (ts[i] >= t) { const f = (t - ts[i - 1]) / (ts[i] - ts[i - 1]); return as[i - 1] + f * (as[i] - as[i - 1]); }
    return as[as.length - 1];
  };
  const tEnd = hist.ts[hist.ts.length - 1];
  // conformal distance travelled by light since the Big Bang, η(t) = ∫ c dt / a (Mpc), on the same grid
  const eta = useMemo(() => {
    const { ts, as } = hist, e = [2 * C_MPC_GYR * ts[0] / as[0]];
    for (let i = 1; i < ts.length; i++) e.push(e[i - 1] + (C_MPC_GYR * (ts[i] - ts[i - 1])) / (0.5 * (as[i] + as[i - 1])));
    return e;
  }, [hist]);
  const etaAt = (t: number) => { const { ts } = hist; if (t <= ts[0]) return eta[0]; let lo = 0, hi = ts.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ts[m] <= t) lo = m; else hi = m; } const f = (t - ts[lo]) / (ts[hi] - ts[lo]); return eta[lo] + f * (eta[hi] - eta[lo]); };
  /** scale factor when light now arriving from comoving distance χ was emitted */
  const aEmit = (etaNow: number, chi: number) => { const e = etaNow - chi; if (e <= eta[0]) return hist.as[0]; let lo = 0, hi = eta.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (eta[m] <= e) lo = m; else hi = m; } const f = (e - eta[lo]) / (eta[hi] - eta[lo]); return hist.as[lo] + f * (hist.as[hi] - hist.as[lo]); };
  const zE = p.zEmit;
  const chiE = useMemo(() => comoving(c, zE), [p.H0, p.Om, p.Or, p.OL, zE]);
  const tE = useMemo(() => age(c, 1 / (1 + zE)), [p.H0, p.Om, p.Or, p.OL, zE]);
  const st = useRef({ t: 0.4, chiPh: chiE, trail: [] as number[], arrived: false });
  const ph = useRef<{ t: number[]; d: number[] }>({ t: [], d: [] });
  useTicker(6);

  const restart = () => { st.current = { t: Math.min(1.8, tE * 0.7), chiPh: chiE, trail: [], arrived: false }; ph.current = { t: [], d: [] }; };
  // the first visit starts a little later, when the visible universe already fills part of the view
  useEffect(() => { st.current.t = Math.max(st.current.t, Math.min(5, tEnd * 0.2)); }, []);
  useEffect(restart, [p.H0, p.Om, p.Or, p.OL, zE]);
  useOnReset(restart);

  const recollapse = hist.as[hist.as.length - 1] < 3.4;

  useSim({
    perFrame: 1,
    step: (n) => {
      const s = st.current;
      for (let k = 0; k < n; k++) {
        const dt = Math.max(0.003, tEnd / 4200);
        const a = aAt(s.t);
        if (s.t >= tE && !s.arrived) {
          s.chiPh -= (C_MPC_GYR * dt) / a;
          if (s.chiPh <= 0) { s.chiPh = 0; s.arrived = true; }
          ph.current.t.push(s.t); ph.current.d.push(a * s.chiPh);
        }
        s.t += dt;
        if (s.t > tEnd) { restart(); break; }
      }
    },
    draw: () => draw(),
  });

  function draw() {
    const g = sizeCanvas(cv.current, box.w, box.h, box.dpr);
    if (!g || box.w < 10) return;
    const col = themeColors(cv.current!);
    g.clearRect(0, 0, box.w, box.h);
    const s = st.current;
    const a = aAt(s.t), etaNow = etaAt(s.t);
    const cx = box.w / 2, cy = box.h / 2;
    const k = (0.5 * Math.min(box.w, box.h)) / HALF_VIEW; // px per physical Mpc
    // galaxies: physical position a·χ; drawn only once their light has reached us (χ < η);
    // colour from the redshift that light carries, brightness dimmed as (1+z)⁻² for display
    // batched: one path per colour bucket and brightness level, so thousands of galaxies cost a few dozen fills
    const NB = 48, NL = 4, halo: Path2D[] = [], core: Path2D[] = [];
    for (let i = 0; i < NB * NL; i++) { halo.push(new Path2D()); core.push(new Path2D()); }
    for (const q of GALAXIES) {
      if (q.chi >= etaNow) continue;
      const d = a * q.chi * k, X = cx + d * Math.cos(q.th), Y = cy + d * Math.sin(q.th);
      if (X < -10 || X > box.w + 10 || Y < -10 || Y > box.h + 10) continue;
      const opz = a / aEmit(etaNow, q.chi);
      const bright = q.b * Math.min(1, opz ** -2) * Math.min(1, (etaNow - q.chi) / 400);
      if (bright < 0.03) continue;
      const bi = Math.max(0, Math.min(NB - 1, Math.round(((opz - 0.3) / 11.7) * (NB - 1)))), li = Math.min(NL - 1, Math.floor(bright * NL));
      const j = bi * NL + li, rh = 4.6 * q.s, rc = 1.5 * q.s;
      halo[j].moveTo(X + rh, Y); halo[j].arc(X, Y, rh, 0, Math.PI * 2);
      core[j].moveTo(X + rc, Y); core[j].arc(X, Y, rc, 0, Math.PI * 2);
    }
    g.save(); if (col.dark) g.globalCompositeOperation = 'lighter';
    for (let bi = 0; bi < NB; bi++) {
      const c = zColor(0.3 + (bi / (NB - 1)) * 11.7, 1);
      for (let li = 0; li < NL; li++) { const j = bi * NL + li, lv = (li + 0.5) / NL; g.fillStyle = c; g.globalAlpha = 0.2 * lv; g.fill(halo[j]); g.globalAlpha = lv; g.fill(core[j]); }
    }
    g.restore();
    // the edge of what we can see: light from beyond has not reached us yet
    const u = stageUnit(box);
    const hR = a * etaNow * k;
    if (hR < Math.hypot(box.w, box.h) / 2) { g.save(); g.strokeStyle = col.ink3; g.globalAlpha = 0.5; g.lineWidth = u; g.setLineDash([2 * u, 5 * u]); g.beginPath(); g.arc(cx, cy, hR, 0, Math.PI * 2); g.stroke(); g.restore(); g.fillStyle = col.ink3; g.font = `${(11 * u).toFixed(1)}px ${col.ui}`; g.textAlign = 'center'; g.fillText('edge of the visible universe', cx, cy - hR - 6 * u); }
    // the light ray: emitted by a galaxy at redshift zE, travelling toward us
    const XE = cx + a * chiE * k;
    if (XE < box.w - 4) { g.strokeStyle = col.cobalt; g.lineWidth = 1.4 * u; g.beginPath(); g.arc(XE, cy, 7 * u, 0, Math.PI * 2); g.stroke(); g.font = `${(11 * u).toFixed(1)}px ${col.ui}`; g.textAlign = 'center'; g.fillStyle = col.cobalt; g.fillText(`source, z = ${zE}`, XE, cy - 14 * u); }
    if (s.t >= tE && !s.arrived) {
      const XP = cx + a * s.chiPh * k;
      g.strokeStyle = col.sodium; g.globalAlpha = 0.45; g.beginPath(); g.moveTo(XP, cy); g.lineTo(Math.min(XE, box.w), cy); g.stroke(); g.globalAlpha = 1;
      glowDot(g, XP, cy, 3.5 * u, col.sodium, col.dark, 4 * u);
    }
    // us
    g.strokeStyle = col.ink; g.lineWidth = 1.5 * u; g.beginPath(); g.arc(cx, cy, 6 * u, 0, Math.PI * 2); g.stroke();
    g.fillStyle = col.ink; g.font = `${(12 * u).toFixed(1)}px ${col.ui}`; g.textAlign = 'center'; g.fillText('us', cx, cy + 22 * u);
    // clock and scale
    g.textAlign = 'right'; g.fillStyle = col.ink; g.font = `${(13 * u).toFixed(1)}px ${col.ui}`;
    g.fillText(`${fix(s.t, 2)} billion years after the Big Bang${Math.abs(s.t - t0) < 0.12 ? ' (today)' : ''}`, box.w - 18, 30);
    g.fillStyle = col.ink3; g.font = `${(11 * u).toFixed(1)}px ${col.ui}`;
    g.fillText(`the universe is ${fix(a, 3)} times its present size`, box.w - 18, 48);
    if (!col.quiet) g.fillText('Galaxies keep fixed comoving positions; colour is the redshift of the light we receive from each.', box.w - 18, 66);
    const L = 2000 * k;
    g.strokeStyle = col.ink2; g.lineWidth = u; g.beginPath(); g.moveTo(box.w - 18 * u - L, box.h - 22 * u); g.lineTo(box.w - 18 * u, box.h - 22 * u); g.stroke();
    g.fillStyle = col.ink2; g.textAlign = 'center'; g.fillText('2 Gpc ≈ 6.5 billion light-years, physical', box.w - 18 - L / 2, box.h - 28);
  }

  const q0 = p.Or + p.Om / 2 - p.OL;
  const DL = luminosityDistance(c, zE);
  const aCurve = useMemo(() => ({ t: hist.ts, a: hist.as }), [hist]);

  useExport(() => ({
    filename: `qphy-cosmology-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, parameters: `H0=${p.H0}, Ωm=${p.Om}, ΩΛ=${p.OL}, Ωr=${p.Or}, Ωk=${fix(Ok(c), 5)}`, age_Gyr: fix(t0, 4), exported: new Date().toISOString() }, [{ name: 't', unit: 'Gyr' }, { name: 'a' }], aCurve.t.map((t, i) => [t, aCurve.a[i]])),
  }));

  return (
    <StudyLayout
      stageLabel="Galaxies on an expanding grid and a light ray travelling toward us."
      stage={
        <div ref={boxRef} className="stage-fill">
          <canvas ref={cv} className="layer" style={{ width: box.w, height: box.h }} role="img" aria-label={`Expanding universe at ${fix(st.current.t, 1)} billion years.`} />
          {recollapse ? <StageNote>This universe stops expanding and recollapses; the run ends at maximum expansion.</StageNote> : null}
        </div>
      }
      instruments={
        <>
          <Plot data={{ series: [{ name: 'a(t)', color: 'var(--sodium)', x: aCurve.t, y: aCurve.a }], vlines: [{ x: t0, color: 'var(--ink-3)' }], hlines: [{ y: 1, color: 'var(--ink-3)' }] }} xLabel="t (Gyr)" yLabel="scale factor a" x={[0, Math.min(tEnd, 40)]} y={[0, 3.5]} height={140} title="Expansion history (dashed: today)" legend={false} />
          <Plot get={() => ({ series: [{ name: 'photon distance', color: 'var(--cobalt)', x: ph.current.t, y: ph.current.d.map((d) => d / 1000) }] })} xLabel="t (Gyr)" yLabel="physical distance (Gpc)" height={140} title="Distance from the photon to us" legend={false} />
        </>
      }
      readouts={
        <Readouts items={[
          { label: 'Age today', value: fix(t0, 3), unit: 'Gyr' },
          { label: 'Hubble time 1/H₀', value: fix(hubbleTime(c), 3), unit: 'Gyr' },
          { label: 'Curvature Ω_k', value: fix(Ok(c), 4), note: Math.abs(Ok(c)) < 1e-3 ? 'flat' : Ok(c) > 0 ? 'open' : 'closed' },
          { label: 'Deceleration q₀', value: fix(q0, 3), note: q0 < 0 ? 'accelerating today' : 'decelerating today' },
          { label: `Light from z = ${zE} left at`, value: fix(tE, 3), unit: 'Gyr', note: `lookback ${fix(t0 - tE, 2)} Gyr` },
          { label: 'Comoving distance', value: fmt(chiE, 4), unit: 'Mpc' },
          { label: 'Luminosity distance', value: fmt(DL, 4), unit: 'Mpc' },
        ]} />
      }
    />
  );
}
