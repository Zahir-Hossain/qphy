import { useEffect, useMemo, useRef } from 'react';
import type { ViewProps } from '../types';
import { radial, realY, energyEV, meanR, lineNm } from '../../engines/hydrogen';
import { hexToRgb, wavelengthRGB, rgbCss } from '../../lib/color';
import { useBox, sizeCanvas, StageNote } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts } from '../../ui/controls';
import { useExport } from '../../ui/run';
import { themeColors } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { fix } from '../../lib/format';
import { buildCSV } from '../../lib/host';

const RES = 300;
const SPD = 'spdfghi';

export default function HydrogenView({ p, meta }: ViewProps) {
  const [boxRef, box] = useBox<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);
  const n = p.n, l = Math.min(p.l, n - 1), m = Math.max(-l, Math.min(l, p.m));
  const valid = l === p.l && m === p.m;
  const ext = Math.max(4, 2.2 * n * n + 6); // half-width in a0
  const phi0 = m > 0 ? 0 : m < 0 ? Math.PI / (2 * Math.abs(m)) : 0;

  const img = useMemo(() => {
    const c = document.createElement('canvas'); c.width = RES; c.height = RES;
    const g = c.getContext('2d')!;
    const im = g.createImageData(RES, RES);
    const vals = new Float64Array(RES * RES);
    let mx = 0;
    for (let j = 0; j < RES; j++) for (let i = 0; i < RES; i++) {
      const x = ((i + 0.5) / RES * 2 - 1) * ext, z = (1 - (j + 0.5) / RES * 2) * ext;
      const r = Math.hypot(x, z);
      const th = Math.acos(r > 0 ? z / r : 1);
      const ph = x >= 0 ? phi0 : phi0 + Math.PI;
      const psi = radial(n, l, r) * realY(l, m, th, ph);
      vals[j * RES + i] = psi;
      mx = Math.max(mx, psi * psi);
    }
    const pos = hexToRgb('#e2a640'), neg = hexToRgb('#8aa7ec'), bg = hexToRgb('#0f161b');
    for (let k = 0; k < RES * RES; k++) {
      const d = Math.pow((vals[k] * vals[k]) / mx, p.gamma);
      const c2 = vals[k] >= 0 ? pos : neg;
      for (let q = 0; q < 3; q++) im.data[4 * k + q] = Math.round((bg[q] + (Math.min(1, c2[q] * 1.15) - bg[q]) * d) * 255);
      im.data[4 * k + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    return c;
  }, [n, l, m, p.gamma, ext, phi0]);

  const radialPlot = useMemo(() => {
    const rs: number[] = [], P: number[] = [];
    const rmax = Math.max(10, 2.6 * n * n + 8);
    let num = 0, den = 0;
    for (let i = 1; i <= 600; i++) { const r = (i / 600) * rmax; const R = radial(n, l, r); const pr = r * r * R * R; rs.push(r); P.push(pr); num += r * pr; den += pr; }
    return { rs, P, mean: num / den };
  }, [n, l]);

  useEffect(() => {
    const g = sizeCanvas(cv.current, box.w, box.h, box.dpr);
    if (!g || box.w < 10) return;
    const col = themeColors(cv.current!);
    g.clearRect(0, 0, box.w, box.h);
    const wide = box.w > 760;
    const side = Math.min(wide ? box.w * 0.6 : box.w - 40, box.h - 90);
    const ox = wide ? 30 + (box.w * 0.62 - side) / 2 : (box.w - side) / 2, oy = 60;
    g.imageSmoothingEnabled = true;
    g.drawImage(img, ox, oy, side, side);
    g.strokeStyle = col.rule; g.strokeRect(ox - 0.5, oy - 0.5, side + 1, side + 1);
    g.font = `12px ${col.ui}`; g.fillStyle = col.ink2; g.textAlign = 'left';
    if (!col.quiet) g.fillText(`${n}${SPD[l]}, m = ${m}: slice through the nucleus containing the z axis`, ox, oy - 10);
    // scale: 5 a0 or a round value
    const step = ext > 40 ? 20 : ext > 15 ? 10 : 2;
    const L = (step / (2 * ext)) * side;
    g.strokeStyle = col.ink2; g.beginPath(); g.moveTo(ox + 12, oy + side - 14); g.lineTo(ox + 12 + L, oy + side - 14); g.stroke();
    g.textAlign = 'center'; if (!col.quiet) g.fillText(`${step} a₀ = ${fix(step * 0.0529177, 2)} nm`, ox + 12 + L / 2, oy + side - 20);
    g.fillStyle = col.ink3; g.textAlign = 'left'; g.fillText('z ↑', ox + 6, oy + 16);
    // energy level diagram
    const lx = wide ? box.w * 0.66 : 20, lw = wide ? box.w * 0.3 : box.w - 40, ly0 = wide ? oy + 10 : oy + side + 30, lh = wide ? side - 30 : 0;
    if (lh > 80) {
      const E = (k: number) => ly0 + lh * (1 - (energyEV(k) + 14) / 14.5);
      g.textAlign = 'left'; g.fillStyle = col.ink3; g.fillText('Energy levels (eV)', lx, ly0 - 8);
      for (let k = 1; k <= 8; k++) {
        const y = E(k);
        g.strokeStyle = k === n ? col.sodium : col.ink3; g.lineWidth = k === n ? 2 : 1;
        g.beginPath(); g.moveTo(lx + 40, y); g.lineTo(lx + lw, y); g.stroke();
        if (k <= 5 || k === n) { g.fillStyle = k === n ? col.sodium : col.ink3; g.fillText(`n = ${k}`, lx + lw - 40, y - 4); g.textAlign = 'right'; g.fillText(fix(energyEV(k), 2), lx + 36, y + 4); g.textAlign = 'left'; }
      }
      if (p.up > p.low) {
        const lam = lineNm(p.low, p.up);
        const c = lam >= 380 && lam <= 750 ? rgbCss(wavelengthRGB(lam)) : col.ink;
        g.strokeStyle = c; g.lineWidth = 2.5;
        const x = lx + 60 + lw * 0.3;
        g.beginPath(); g.moveTo(x, E(p.up)); g.lineTo(x, E(p.low) - 6); g.stroke();
        g.fillStyle = c; g.beginPath(); g.moveTo(x - 5, E(p.low) - 8); g.lineTo(x + 5, E(p.low) - 8); g.lineTo(x, E(p.low)); g.fill();
        g.fillText(`${fix(lam, 1)} nm`, x + 10, (E(p.up) + E(p.low)) / 2);
      }
    }
  }, [box, img, p.up, p.low]);

  const series = useMemo(() => {
    const out: { name: string; xs: number[] }[] = [];
    for (const [n1, name] of [[1, 'Lyman'], [2, 'Balmer'], [3, 'Paschen']] as const) { const xs: number[] = []; for (let k = n1 + 1; k <= n1 + 8; k++) xs.push(lineNm(n1, k)); out.push({ name, xs }); }
    return out;
  }, []);
  const lam = p.up > p.low ? lineNm(p.low, p.up) : NaN;

  useExport(() => ({
    filename: `qphy-hydrogen-${n}${SPD[l]}-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, orbital: `n=${n}, l=${l}, m=${m}`, quantity: 'radial probability density r²R² (units 1/a0)', exported: new Date().toISOString() }, [{ name: 'r', unit: 'a0' }, { name: 'P' }], radialPlot.rs.map((r, i) => [r, radialPlot.P[i]])),
  }));

  return (
    <StudyLayout
      stageLabel="Hydrogen orbital slice and energy level diagram."
      stage={
        <div ref={boxRef} className="stage-fill">
          <canvas ref={cv} className="layer" style={{ width: box.w, height: box.h }} role="img" aria-label={`Hydrogen ${n}${SPD[l]} orbital with m = ${m}. Amber lobes positive, blue negative.`} />
          {!valid ? <StageNote tone="warn">Adjusted to an allowed state: l ≤ n − 1 and |m| ≤ l. Showing {n}{SPD[l]}, m = {m}.</StageNote> : null}
          {p.up <= p.low ? <StageNote tone="warn">Choose an upper level above the lower one to see an emission line.</StageNote> : null}
        </div>
      }
      legend={<div className="cbar"><div className="cbar-label">Brightness: probability density. Amber: ψ &gt; 0. Blue: ψ &lt; 0.</div></div>}
      instruments={
        <>
          <Plot data={{ series: [{ name: 'r²R²', color: 'var(--sodium)', x: radialPlot.rs, y: radialPlot.P }], vlines: [{ x: meanR(n, l), color: 'var(--cobalt)', dash: [4, 3] }] }} xLabel="r (a₀)" yLabel="r²R² (1/a₀)" height={140} title="Radial probability (dashed: ⟨r⟩)" legend={false} />
          <Plot data={{ series: series.map((s, i) => ({ name: s.name, color: ['var(--cobalt)', 'var(--sodium)', 'var(--verdigris)'][i], x: s.xs, y: s.xs.map(() => 1), kind: 'points' as const })), vlines: Number.isFinite(lam) ? [{ x: lam, color: 'var(--ink)', dash: [] }] : [] }}
            xLabel="vacuum wavelength (nm)" yLabel="" logX x={[85, 4000]} y={[0, 2]} height={140} title="Spectral series (black line: chosen transition)" />
        </>
      }
      readouts={
        <Readouts items={[
          { label: 'Energy Eₙ', value: fix(energyEV(n), 4), unit: 'eV' },
          { label: 'Radial nodes', value: String(n - l - 1) },
          { label: 'Angular nodes', value: String(l) },
          { label: '⟨r⟩ exact', value: fix(meanR(n, l), 3), unit: 'a₀' },
          { label: '⟨r⟩ numerical', value: fix(radialPlot.mean, 3), unit: 'a₀' },
          ...(Number.isFinite(lam) ? [
            { label: `Photon ${p.up} → ${p.low}`, value: fix(lam, 2), unit: 'nm', note: lam < 380 ? 'ultraviolet' : lam > 750 ? 'infrared' : 'visible' },
            { label: 'Photon energy', value: fix(energyEV(p.up) - energyEV(p.low), 4), unit: 'eV' },
          ] : []),
        ]} />
      }
    />
  );
}
