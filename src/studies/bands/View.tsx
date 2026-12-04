import { useEffect, useMemo, useRef } from 'react';
import type { ViewProps } from '../types';
import { kpF, bandEdges, kOfE } from '../../engines/bands';
import { ALPHA } from '../../engines/quantum1d';
import { useBox, sizeCanvas } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts } from '../../ui/controls';
import { useExport } from '../../ui/run';
import { themeColors } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { fix, fmt } from '../../lib/format';
import { buildCSV } from '../../lib/host';

export default function BandsView({ p, meta }: ViewProps) {
  const [boxRef, box] = useBox<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);
  const a = p.w + p.b;
  const bands = useMemo(() => bandEdges(p.V0, p.w, p.b, p.Emax), [p.V0, p.w, p.b, p.Emax]);

  const disp = useMemo(() => {
    const ks: number[] = [], Es: number[] = [];
    for (const [lo, hi] of bands) {
      const n = 200;
      for (let s = -1; s <= 1; s += 2) {
        for (let i = 0; i <= n; i++) { const E = lo + ((hi - lo) * i) / n; const k = kOfE(E, p.V0, p.w, p.b); ks.push(s * k * a / Math.PI); Es.push(E); }
        ks.push(NaN); Es.push(NaN);
      }
    }
    return { ks, Es };
  }, [bands]);
  const freeCurve = useMemo(() => {
    const ks: number[] = [], Es: number[] = [];
    for (let n = -6; n <= 6; n++) { for (let i = 0; i <= 80; i++) { const k = -1 + (2 * i) / 80; const kk = (k + 2 * n) * Math.PI / a; const E = ALPHA * kk * kk; if (E <= p.Emax) { ks.push(k); Es.push(E); } else { ks.push(NaN); Es.push(NaN); } } ks.push(NaN); Es.push(NaN); }
    return { ks, Es };
  }, [a, p.Emax]);
  const dos = useMemo(() => {
    const nb = 120, h = new Float64Array(nb), xs = new Float64Array(nb);
    for (const [lo, hi] of bands) for (let i = 0; i < 4000; i++) { const E = lo + ((hi - lo) * (i + 0.5)) / 4000; const k1 = kOfE(Math.max(lo, E - 1e-4), p.V0, p.w, p.b), k2 = kOfE(Math.min(hi, E + 1e-4), p.V0, p.w, p.b); const dk = Math.abs(k2 - k1); const g = dk > 0 ? dk / 2e-4 : 0; const bi = Math.floor((E / p.Emax) * nb); if (bi < nb) h[bi] += (g * (hi - lo)) / 4000; }
    for (let i = 0; i < nb; i++) xs[i] = ((i + 0.5) / nb) * p.Emax;
    let mx = 0; for (const v of h) mx = Math.max(mx, v);
    return { xs, h: Array.from(h, (v) => v / (mx || 1)) };
  }, [bands]);
  // m*/mₑ = (ħ²/mₑ) / (d²E/dk²); near the bottom E − E0 ≈ ħ²k²/2m* → m*/mₑ = ALPHA k² / (E − E0)
  const mEff = (() => { if (!bands.length) return NaN; const E0 = bands[0][0]; const dE = Math.min(1e-3, (bands[0][1] - E0) / 50); const k = kOfE(E0 + dE, p.V0, p.w, p.b); return (ALPHA * k * k) / dE; })();

  useEffect(() => {
    const g = sizeCanvas(cv.current, box.w, box.h, box.dpr);
    if (!g || box.w < 10) return;
    const col = themeColors(cv.current!);
    g.clearRect(0, 0, box.w, box.h);
    const x0 = 70, x1 = box.w - 30, y0 = 70, y1 = box.h - 40;
    const per = 6;
    const X = (x: number) => x0 + (x / (per * a)) * (x1 - x0);
    const Y = (E: number) => y1 - (E / p.Emax) * (y1 - y0);
    // allowed bands as shaded strips
    for (const [lo, hi] of bands) { g.fillStyle = col.sodium; g.globalAlpha = 0.22; g.fillRect(x0, Y(hi), x1 - x0, Math.max(1, Y(lo) - Y(hi))); g.globalAlpha = 1; g.strokeStyle = col.sodium; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, Y(lo)); g.lineTo(x1, Y(lo)); g.moveTo(x0, Y(hi)); g.lineTo(x1, Y(hi)); g.stroke(); }
    // potential
    g.strokeStyle = col.ink; g.lineWidth = 2; g.beginPath();
    for (let c = 0; c < per; c++) { const xs = c * a; g.moveTo(X(xs), Y(0)); g.lineTo(X(xs + p.w), Y(0)); g.lineTo(X(xs + p.w), Y(Math.min(p.V0, p.Emax))); g.lineTo(X(xs + a), Y(Math.min(p.V0, p.Emax))); g.lineTo(X(xs + a), Y(0)); }
    g.stroke();
    g.font = `11px ${col.ui}`; g.fillStyle = col.ink3; g.textAlign = 'right';
    for (let E = 0; E <= p.Emax + 1e-9; E += p.Emax > 20 ? 5 : 2) g.fillText(`${E} eV`, x0 - 8, Y(E) + 4);
    g.textAlign = 'left'; g.fillStyle = col.ink2; g.font = `12px ${col.ui}`;
    if (!col.quiet) g.fillText(`Periodic potential (six periods of a = ${fix(a, 2)} nm) and the allowed energy bands`, x0, y0 - 18);
    bands.slice(0, 6).forEach(([lo, hi], i) => { g.fillStyle = col.ink; g.font = `11px ${col.ui}`; g.fillText(`band ${i + 1}`, x1 - 52, (Y(lo) + Y(hi)) / 2 + 4); });
  }, [box, bands, p.V0, p.w, p.b, p.Emax]);

  const gap1 = bands.length > 1 ? bands[1][0] - bands[0][1] : NaN;

  useExport(() => ({
    filename: `qphy-bands-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, lattice: `V0=${p.V0} eV, w=${p.w} nm, b=${p.b} nm, a=${fix(a, 3)} nm`, exported: new Date().toISOString() }, [{ name: 'band' }, { name: 'E_bottom', unit: 'eV' }, { name: 'E_top', unit: 'eV' }], bands.map(([lo, hi], i) => [i + 1, lo, hi])),
  }));

  return (
    <StudyLayout
      stageLabel="Periodic potential with shaded allowed energy bands."
      stage={<div ref={boxRef} className="stage-fill"><canvas ref={cv} className="layer" style={{ width: box.w, height: box.h }} role="img" aria-label={`${bands.length} allowed bands below ${p.Emax} electronvolts.`} /></div>}
      instruments={
        <>
          <Plot data={{ series: [
            ...(p.free ? [{ name: 'free electron (folded)', color: 'var(--ink-3)', x: freeCurve.ks, y: freeCurve.Es, dash: [4, 3], width: 1.2 }] : []),
            { name: 'Kronig–Penney bands', color: 'var(--sodium)', x: disp.ks, y: disp.Es, width: 2.2 },
          ] }} xLabel="k (π/a)" yLabel="E (eV)" x={[-1, 1]} y={[0, p.Emax]} height={170} title="Band structure in the first Brillouin zone" />
          <Plot data={{ series: [{ name: 'density of states', color: 'var(--cobalt)', x: dos.xs, y: dos.h, kind: 'bars' }] }} xLabel="E (eV)" yLabel="DOS (normalised)" x={[0, p.Emax]} y={[0, 1.05]} height={170} title="Density of states (1D)" legend={false} />
        </>
      }
      readouts={
        <Readouts items={[
          { label: 'Period a', value: fix(a, 3), unit: 'nm' },
          { label: 'Bands found', value: String(bands.length), note: `below ${p.Emax} eV` },
          { label: 'Lowest band', value: bands[0] ? `${fix(bands[0][0], 3)} to ${fix(bands[0][1], 3)}` : 'none', unit: 'eV' },
          { label: 'First gap', value: Number.isFinite(gap1) ? fix(gap1, 3) : 'n/a', unit: Number.isFinite(gap1) ? 'eV' : undefined },
          { label: 'Effective mass at band 1 bottom', value: Number.isFinite(mEff) ? fmt(mEff, 3) : 'n/a', unit: 'mₑ' },
          { label: 'Check |f(E)| at first edge', value: bands[0] ? fix(Math.abs(kpF(bands[0][1], p.V0, p.w, p.b)), 6) : 'n/a', note: 'must be 1' },
        ]} />
      }
    />
  );
}
