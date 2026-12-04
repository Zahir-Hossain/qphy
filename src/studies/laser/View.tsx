import { useEffect, useMemo, useRef } from 'react';
import type { ViewProps } from '../types';
import { Laser, relaxation, steady, qswitch } from '../../engines/laser';
import { useBox, sizeCanvas } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts } from '../../ui/controls';
import { useSim, useOnReset, useTicker, useExport, useRun } from '../../ui/run';
import { themeColors, glowTrail, mix, stageUnit } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { fix, fmt } from '../../lib/format';
import { buildCSV } from '../../lib/host';

const KINDS: Record<string, { tau: number; tauc: number }> = { ndyag: { tau: 230, tauc: 30 }, diode: { tau: 0.002, tauc: 0.002 } }; // µs, ns
const BLOCK = 1e6;

interface Run { s: Float64Array; n: Float64Array; phi: Float64Array; sw: number; ni: number }
function simulate(r: number, kappa: number, beta: number, mode: string, hold: number): Run {
  const S: number[] = [], N: number[] = [], F: number[] = [];
  const rec = (s: number, n: number, phi: number) => { S.push(s); N.push(n); F.push(phi); };
  const p = { r, kappa, beta };
  let sw = NaN, ni = NaN;
  if (mode === 'q') {
    const L = new Laser(p, 0, 1e-15); rec(0, 0, 1e-15);
    L.advance(hold, BLOCK, r, 1e-8, rec);
    sw = L.s; ni = L.n;
    L.advance(Math.min(1.5, 0.5 + 6 / Math.max(r, 0.5)), 1, r, 1e-8, rec);
  } else if (mode === 'step') {
    const r0 = r / 1.05, ss = steady({ r: r0, kappa, beta });
    const L = new Laser({ r: r0, kappa, beta }, ss.n, ss.phi); rec(0, ss.n, ss.phi);
    L.advance(0.2, 1, r0, 1e-8, rec);
    sw = L.s;
    L.p = p; L.advance(Math.min(12, 8 / Math.max(r, 0.3)), 1, r, 1e-8, rec);
  } else {
    const L = new Laser(p, 0, Math.max(1e-15, beta * 1e-3)); rec(0, 0, L.phi);
    L.advance(Math.max(2, Math.min(14, 11 / Math.max(r, 0.5))), 1, r, 1e-8, rec);
  }
  return { s: Float64Array.from(S), n: Float64Array.from(N), phi: Float64Array.from(F), sw, ni };
}
const hz = (f: number) => (f >= 1e9 ? { v: fmt(f / 1e9, 4), u: 'GHz' } : f >= 1e6 ? { v: fmt(f / 1e6, 4), u: 'MHz' } : { v: fmt(f / 1e3, 4), u: 'kHz' });
const find = (a: Float64Array, x: number) => { let lo = 0, hi = a.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m] <= x) lo = m; else hi = m; } return lo; };

export default function LaserView({ p, meta }: ViewProps) {
  const run = useRun();
  const [boxRef, box] = useBox<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);
  const k = KINDS[p.kind] ?? { tau: p.tau, tauc: p.tauc };
  const kappa = (k.tau * 1000) / k.tauc;
  const ns = k.tau < 1; // show times in ns for short lifetimes, else µs
  const tu = ns ? k.tau * 1000 : k.tau, tUnit = ns ? 'ns' : 'µs';
  const sim = useMemo(() => simulate(p.r, kappa, p.beta, p.run, p.hold), [p.r, kappa, p.beta, p.run, p.hold]);
  const ss = steady({ r: p.r, kappa, beta: p.beta });
  const rel = relaxation(p.r, kappa);

  const f = useRef(0); // playback position, fraction of the window
  useTicker(6);
  const restart = () => { f.current = 0; };
  useEffect(restart, [sim]);
  useOnReset(restart);
  const T = sim.s[sim.s.length - 1];
  useSim({ perFrame: 1, step: (n) => { f.current = Math.min(1, f.current + n / 600); if (f.current >= 1) run.stop('end of the observation window'); }, draw: () => draw() });

  const phiMax = useMemo(() => { let m = 0; for (const v of sim.phi) m = Math.max(m, v); return m; }, [sim]);
  function draw() {
    const g = sizeCanvas(cv.current, box.w, box.h, box.dpr);
    if (!g || box.w < 10) return;
    const col = themeColors(cv.current!);
    g.clearRect(0, 0, box.w, box.h);
    // the rod height was capped at a flat 80 px, so the whole apparatus stayed
    // small on a tall stage even though its length tracked the width
    const u = stageUnit(box);
    const i = find(sim.s, f.current * T), n = sim.n[i], phi = sim.phi[i], s = sim.s[i];
    const W = box.w, H = box.h, y = H * (col.quiet ? 0.36 : 0.46), x0 = W * 0.1, x1 = W * 0.74, rodA = W * 0.24, rodB = W * 0.52, rh = Math.min(80 * u, H * 0.15);
    const blocked = p.run === 'q' && s < sim.sw;
    const add = (fn: () => void) => { g.save(); if (col.dark) g.globalCompositeOperation = 'lighter'; fn(); g.restore(); };
    const beam = (xa: number, xb: number, half: number, alpha: number) => {
      const grd = g.createLinearGradient(0, y - half, 0, y + half);
      grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(0.5, col.sodium); grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = alpha; g.fillStyle = grd; g.fillRect(xa, y - half, xb - xa, 2 * half);
    };
    // light inside the cavity: brightness on a logarithmic scale from the spontaneous floor to the largest value in the window
    const lg = Math.max(0, Math.min(1, (Math.log10(Math.max(phi, 1e-30)) + 12) / (Math.log10(phiMax) + 12)));
    add(() => { beam(x0 + 6, blocked ? W * 0.58 : x1, rh * 0.5, 0.05 + 0.85 * lg * lg); beam(x0 + 6, blocked ? W * 0.58 : x1, rh * 0.16, 0.1 + 0.9 * lg * lg); });
    // output beam: linear in Φ (steady output at half brightness; spikes and pulses saturate), spreading slightly
    const out = Math.min(1, p.run === 'q' ? Math.sqrt(phi / phiMax) : phi / Math.max(2 * ss.phi, 1e-30));
    if (!blocked) add(() => {
      const L = W - x1 - 10;
      for (let k2 = 0; k2 < 12; k2++) { const xa = x1 + 6 + (k2 / 12) * L, half = rh * (0.14 + 0.1 * (k2 / 12)); beam(xa, xa + L / 12 + 1, half * 2.4, 0.25 * out); beam(xa, xa + L / 12 + 1, half, 0.9 * out); }
    });
    // gain medium: a glass rod glowing with its inversion
    const nn = Math.max(0, Math.min(1, n / Math.max(1.2, p.r)));
    const glass = g.createLinearGradient(0, y - rh / 2, 0, y + rh / 2);
    glass.addColorStop(0, mix(col.ink, col.ground, 0.72)); glass.addColorStop(0.45, mix(col.ink, col.ground, 0.9)); glass.addColorStop(1, mix(col.ink, col.ground, 0.8));
    g.fillStyle = glass; g.fillRect(rodA, y - rh / 2, rodB - rodA, rh);
    add(() => { const inv = g.createLinearGradient(0, y - rh / 2, 0, y + rh / 2); inv.addColorStop(0, 'rgba(0,0,0,0)'); inv.addColorStop(0.5, col.cobalt); inv.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 0.1 + 0.8 * nn; g.fillStyle = inv; g.fillRect(rodA, y - rh / 2, rodB - rodA, rh); });
    g.strokeStyle = col.ink3; g.lineWidth = u; g.strokeRect(rodA, y - rh / 2, rodB - rodA, rh);
    g.beginPath(); g.ellipse(rodA, y, rh * 0.12, rh / 2, 0, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.ellipse(rodB, y, rh * 0.12, rh / 2, 0, -Math.PI / 2, Math.PI / 2); g.stroke();
    // pump light from below
    add(() => { const pg = g.createLinearGradient(0, y + rh / 2, 0, y + rh / 2 + 30); pg.addColorStop(0, 'rgba(0,0,0,0)'); pg.addColorStop(0.6, col.verdigris); pg.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 0.15 + 0.07 * Math.min(10, p.r); g.fillStyle = pg; g.fillRect(rodA, y + rh / 2 + 4 * u, rodB - rodA, 30 * u); });
    // mirrors
    g.strokeStyle = col.ink; g.lineWidth = 5 * u; g.beginPath(); g.arc(x0 + 40 * u, y, 52 * u, Math.PI * 0.82, Math.PI * 1.18); g.stroke();
    g.lineWidth = 2.5 * u; g.beginPath(); g.moveTo(x1, y - 52 * u); g.lineTo(x1, y + 52 * u); g.stroke(); g.lineWidth = u; g.beginPath(); g.moveTo(x1 + 4 * u, y - 52 * u); g.lineTo(x1 + 4 * u, y + 52 * u); g.stroke();
    if (p.run === 'q') { const qx = W * 0.58; g.fillStyle = blocked ? col.ink2 : col.rule; g.fillRect(qx, y - 32 * u, W * 0.05, 64 * u); g.fillStyle = col.ink2; g.font = `${(11 * u).toFixed(1)}px ${col.ui}`; g.textAlign = 'center'; g.fillText(blocked ? 'Q-switch closed' : 'Q-switch open', qx + W * 0.025, y - 40 * u); }
    // Watch mode: the photon record so far, drawn under the laser (log scale), so the spikes appear as they happen
    if (col.quiet) {
      const sx0 = W * 0.1, sx1 = W * 0.9, sy0 = H * 0.62, sy1 = H * 0.9, lmin = -12, lmax = Math.log10(phiMax) + 0.3;
      const pts: number[] = [];
      for (let j = 0; j <= i; j += Math.max(1, Math.floor(i / 1500))) pts.push(sx0 + (sim.s[j] / T) * (sx1 - sx0), sy1 - ((Math.max(lmin, Math.log10(Math.max(sim.phi[j], 1e-30))) - lmin) / (lmax - lmin)) * (sy1 - sy0));
      g.strokeStyle = col.rule; g.lineWidth = u; g.beginPath(); g.moveTo(sx0, sy1); g.lineTo(sx1, sy1); g.stroke();
      glowTrail(g, pts, col.sodium, { width: 1.6 * u, glow: col.dark, segments: 12, minAlpha: 0.5 });
      g.fillStyle = col.ink3; g.font = `${(11 * u).toFixed(1)}px ${col.ui}`; g.textAlign = 'left'; g.fillText('light in the cavity (logarithmic scale), over time', sx0, sy0 - 8 * u);
    }
    g.font = `${(12 * u).toFixed(1)}px ${col.ui}`; g.fillStyle = col.ink2; g.textAlign = 'center';
    g.fillText('gain medium', (rodA + rodB) / 2, y - rh / 2 - 10); g.fillText('pump', (rodA + rodB) / 2, y + rh / 2 + 40);
    g.fillText('mirror', x0, y + 66); g.fillText('output coupler', x1, y + 66);
    g.textAlign = 'left'; g.fillStyle = col.ink;
    if (!col.quiet) g.fillText(`t = ${fix(s * tu, ns ? 3 : 2)} ${tUnit}    inversion n = ${fix(n, 3)} × threshold    photons Φ = ${fmt(phi, 3)}`, 16, 26);
    g.fillStyle = col.ink3; if (!col.quiet) g.fillText('The laser light is infrared for both presets; it is drawn in amber. Beam opacity inside the cavity is logarithmic in Φ.', 16, 44);
  }

  // measurements from the trajectory
  const meas = useMemo(() => {
    const peaks: number[] = [];
    const start = p.run === 'step' ? find(sim.s, sim.sw) : 1;
    for (let i = Math.max(1, start); i < sim.phi.length - 1; i++) if (sim.phi[i] > sim.phi[i - 1] && sim.phi[i] >= sim.phi[i + 1] && sim.phi[i] > 1e-6) peaks.push(i);
    let fR = NaN;
    if (p.run !== 'q' && peaks.length >= 4) { const a = peaks.slice(1, 9); fR = (a.length - 1) / (sim.s[a[a.length - 1]] - sim.s[a[0]]); } // cycles per τ
    let peak = 0, ip = 0, nmin = Infinity;
    for (let i = 0; i < sim.phi.length; i++) { if (sim.phi[i] > peak) { peak = sim.phi[i]; ip = i; } if (p.run === 'q' && sim.s[i] > sim.sw) nmin = Math.min(nmin, sim.n[i]); }
    let a = ip, b = ip; while (a > 0 && sim.phi[a] > peak / 2) a--; while (b < sim.phi.length - 1 && sim.phi[b] > peak / 2) b++;
    const spikes = p.run === 'on' && p.r > 1 ? peaks.filter((i) => sim.phi[i] > 2 * ss.phi).length : 0;
    return { fR, peak, ip, fwhm: sim.s[b] - sim.s[a], nmin, spikes };
  }, [sim]);
  const qs = p.run === 'q' ? qswitch(sim.ni, kappa) : null;

  const pulse = useMemo(() => {
    if (p.run !== 'q') return null;
    const i0 = find(sim.s, sim.sw), t0 = sim.s[meas.ip], half = Math.max(meas.fwhm * 5, 1e-6);
    const xs: number[] = [], ys: number[] = [];
    for (let i = i0; i < sim.s.length && sim.s[i] < t0 + half; i++) { xs.push((sim.s[i] - sim.sw) * tu * (ns ? 1 : 1000)); ys.push(sim.phi[i]); }
    return { xs, ys };
  }, [sim, meas]);
  const li = useMemo(() => { const rs: number[] = [], ph: number[] = []; for (let i = 0; i <= 200; i++) { const r = (i / 200) * 10; rs.push(r); ph.push(steady({ r, kappa, beta: p.beta }).phi); } return { rs, ph }; }, [kappa, p.beta]);

  useExport(() => ({
    filename: `qphy-laser-${p.run}-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, laser: p.kind, tau: `${k.tau} µs`, tau_c: `${k.tauc} ns`, kappa: fix(kappa, 1), pump_ratio: String(p.r), beta: String(p.beta), experiment: p.run, exported: new Date().toISOString() },
      [{ name: 't', unit: tUnit }, { name: 'inversion_n' }, { name: 'photons_Phi' }], Array.from(sim.s, (s, i) => [s * tu, sim.n[i], sim.phi[i]])),
  }));

  const ts = useMemo(() => Array.from(sim.s, (s) => s * tu), [sim, tu]);
  const cursor = () => [{ x: f.current * T * tu, color: 'var(--ink-3)' }];
  return (
    <StudyLayout
      stageLabel="A laser cavity: mirror, gain medium, optional Q-switch and output coupler, with intracavity and output light."
      hide={[...(p.kind === 'custom' ? [] : ['tau', 'tauc']), ...(p.run === 'q' ? [] : ['hold'])]}
      stage={<div ref={boxRef} className="stage-fill"><canvas ref={cv} className="layer" style={{ width: box.w, height: box.h }} role="img" aria-label="Laser cavity." /></div>}
      instruments={
        <>
          <Plot get={() => ({ series: [{ name: 'photons Φ', color: 'var(--sodium)', x: ts, y: sim.phi }], vlines: cursor(), hlines: p.r > 1 ? [{ y: ss.phi, label: 'steady', color: 'var(--ink-3)', dash: [3, 3] }] : [] })} data={{ series: [] }}
            xLabel={`time (${tUnit})`} yLabel="Φ (log)" logY height={130} title="Photons in the cavity" legend={false} />
          <Plot get={() => ({ series: [{ name: 'inversion n', color: 'var(--cobalt)', x: ts, y: sim.n }], vlines: cursor(), hlines: [{ y: 1, label: 'threshold', color: 'var(--ink-3)', dash: [3, 3] }] })} data={{ series: [] }}
            xLabel={`time (${tUnit})`} yLabel="n" height={110} title="Inversion (units of the threshold value)" legend={false} />
          {pulse ? <Plot data={{ series: [{ name: 'pulse', color: 'var(--sodium)', x: pulse.xs, y: pulse.ys }] }} xLabel="time after opening (ns)" yLabel="Φ" height={110} title="The giant pulse" legend={false} />
            : <Plot data={{ series: [{ name: 'steady output', color: 'var(--sodium)', x: li.rs, y: li.ph }, { name: 'this pump', color: 'var(--ink)', kind: 'points', x: [p.r], y: [ss.phi] }] }} xLabel="pump r (× threshold)" yLabel="steady Φ (log)" logY height={110} title="Output against pump" legend={false} />}
        </>
      }
      readouts={
        <Readouts items={p.run === 'q' && qs ? [
          { label: 'κ = τ/τ_c', value: fmt(kappa, 4) },
          { label: 'Inversion when the cavity opens', value: fix(sim.ni, 4), unit: '× threshold' },
          { label: 'Peak photons', value: fmt(meas.peak, 4), note: `Wagner–Lengyel ${fmt(qs.peak, 4)}; ${fmt(meas.peak / Math.max(ss.phi, 1e-30), 3)} × the steady value` },
          { label: 'Energy extracted', value: fix(((sim.ni - meas.nmin) / sim.ni) * 100, 2), unit: '%', note: `predicted ${fix(qs.efficiency * 100, 2)} %` },
          { label: 'Pulse width (FWHM)', value: fmt(meas.fwhm * k.tau * 1000, 3), unit: 'ns', note: `${fix((meas.fwhm * k.tau * 1000) / k.tauc, 1)} photon lifetimes` },
          { label: 'Build-up delay', value: fmt((sim.s[meas.ip] - sim.sw) * k.tau * 1000, 3), unit: 'ns' },
        ] : [
          { label: 'κ = τ/τ_c', value: fmt(kappa, 4) },
          { label: 'Steady photons', value: fmt(ss.phi, 4), note: p.r > 1 ? `r − 1 = ${fix(p.r - 1, 3)} without spontaneous emission` : 'below threshold: spontaneous photons only' },
          { label: 'Steady inversion', value: fix(ss.n, 6), unit: '× threshold', note: p.r > 1 ? 'clamped near 1' : 'equals the pump r' },
          ...(p.r > 1 ? [
            { label: 'Relaxation oscillation, theory', value: hz(rel.omega / (2 * Math.PI) / (k.tau * 1e-6)).v, unit: hz(rel.omega / (2 * Math.PI) / (k.tau * 1e-6)).u, note: `decay time ${fmt((2 / p.r) * tu, 3)} ${tUnit}` },
            { label: 'Relaxation oscillation, measured', value: Number.isFinite(meas.fR) ? hz(meas.fR / (k.tau * 1e-6)).v : '…', unit: Number.isFinite(meas.fR) ? hz(meas.fR / (k.tau * 1e-6)).u : undefined, note: p.run === 'on' ? 'from the spikes, which are larger than the linear regime' : 'from the small ringing after the step' },
          ] : []),
          ...(p.run === 'on' && p.r > 1 ? [{ label: 'Spikes above twice the steady level', value: String(meas.spikes) }] : []),
        ]} />
      }
    />
  );
}
