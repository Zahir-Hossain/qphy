import { useEffect, useMemo, useRef } from 'react';
import type { ViewProps } from '../types';
import { planck, blackbodyLinear, linearToSrgb, wavelengthRGB, rgbCss } from '../../lib/color';
import { useBox, sizeCanvas } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts } from '../../ui/controls';
import { useExport } from '../../ui/run';
import { themeColors } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { fix, fmt } from '../../lib/format';
import { buildCSV } from '../../lib/host';

const SIGMA = 5.670374419e-8, B_WIEN = 2.897771955e-3, KB = 1.380649e-23, C = 299792458;
const STARS: [string, number][] = [['candle flame', 1900], ['incandescent bulb', 2700], ['Betelgeuse', 3600], ['Sun', 5772], ['Sirius A', 9940], ['Rigel', 12100], ['Zeta Puppis', 40000]];
const swatch = (T: number) => rgbCss(blackbodyLinear(T).map((v) => linearToSrgb(Math.min(1, v))) as [number, number, number]);

export default function BlackbodyView({ p, meta }: ViewProps) {
  const [boxRef, box] = useBox<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);

  const curves = useMemo(() => {
    const ls: number[] = [], b1: number[] = [], b2: number[] = [], rj: number[] = [];
    for (let i = 0; i <= 500; i++) { const l = 100 + i * 5.8; ls.push(l); b1.push(planck(l * 1e-9, p.T) * 1e-12); b2.push(planck(l * 1e-9, p.T2) * 1e-12); rj.push((2 * C * KB * p.T) / Math.pow(l * 1e-9, 4) * 1e-12); }
    return { ls, b1, b2, rj };
  }, [p.T, p.T2]);
  const integral = useMemo(() => { let s = 0; for (let l = 10e-9; l < 1e-3; l *= 1.001) s += planck(l, p.T) * l * (1.001 - 1); return Math.PI * s; }, [p.T]);

  useEffect(() => {
    const g = sizeCanvas(cv.current, box.w, box.h, box.dpr);
    if (!g || box.w < 10) return;
    const col = themeColors(cv.current!);
    g.clearRect(0, 0, box.w, box.h);
    const cx = box.w * (box.w > 700 ? 0.32 : 0.5), cy = box.h * 0.44, R = Math.min(box.w * 0.2, box.h * 0.3);
    // the body: a disc of the computed colour with gentle limb darkening (display only)
    const grad = g.createRadialGradient(cx, cy, 0, cx, cy, R);
    grad.addColorStop(0, swatch(p.T)); grad.addColorStop(0.85, swatch(p.T)); grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
    const c2x = cx + R * 1.45, r2 = R * 0.42;
    g.fillStyle = swatch(p.T2); g.beginPath(); g.arc(c2x, cy + R * 0.55, r2, 0, Math.PI * 2); g.fill();
    g.font = `13px ${col.ui}`; g.fillStyle = col.ink; g.textAlign = 'center';
    g.fillText(`${Math.round(p.T)} K`, cx, cy + R + 24);
    g.fillStyle = col.ink2; g.fillText(`${Math.round(p.T2)} K`, c2x, cy + R * 0.55 + r2 + 20);
    // temperature strip with reference objects
    const sx0 = 40, sx1 = box.w - 40, sy = box.h - 70;
    const X = (T: number) => sx0 + ((Math.log(T) - Math.log(1000)) / (Math.log(40000) - Math.log(1000))) * (sx1 - sx0);
    for (let x = sx0; x < sx1; x += 2) { const T = Math.exp(Math.log(1000) + ((x - sx0) / (sx1 - sx0)) * (Math.log(40000) - Math.log(1000))); g.fillStyle = swatch(T); g.fillRect(x, sy, 2.5, 14); }
    g.font = `11px ${col.ui}`;
    STARS.forEach(([name, T], i) => { const x = X(T); g.strokeStyle = col.ink3; g.beginPath(); g.moveTo(x, sy + 14); g.lineTo(x, sy + 22 + (i % 2) * 12); g.stroke(); g.fillStyle = col.ink2; g.textAlign = 'center'; g.fillText(name, x, sy + 34 + (i % 2) * 12); });
    g.strokeStyle = col.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(X(p.T), sy - 6); g.lineTo(X(p.T), sy + 14); g.stroke();
    g.fillStyle = col.ink3; g.textAlign = 'left'; if (!col.quiet) g.fillText('Colour of a blackbody, normalised brightness, 1000 to 40 000 K (log scale)', sx0, sy - 10);
  }, [box, p.T, p.T2]);

  const peak = (B_WIEN / p.T) * 1e9;
  const vis = useMemo(() => [380, 450, 500, 550, 600, 650, 700].map((l) => ({ x: l, color: rgbCss(wavelengthRGB(l)) })), []);

  useExport(() => ({
    filename: `qphy-blackbody-${Math.round(p.T)}K-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, temperature_K: String(p.T), quantity: 'spectral radiance per unit wavelength', exported: new Date().toISOString() },
      [{ name: 'lambda', unit: 'nm' }, { name: 'B_planck', unit: 'kW sr⁻¹ m⁻² nm⁻¹' }, { name: 'B_rayleigh_jeans', unit: 'kW sr⁻¹ m⁻² nm⁻¹' }], curves.ls.map((l, i) => [l, curves.b1[i], curves.rj[i]])),
  }));

  const maxB = Math.max(...curves.b1, ...curves.b2);
  return (
    <StudyLayout
      stageLabel="Two glowing bodies coloured by their blackbody temperature, and a temperature colour strip."
      stage={<div ref={boxRef} className="stage-fill"><canvas ref={cv} className="layer" style={{ width: box.w, height: box.h }} role="img" aria-label={`A blackbody at ${Math.round(p.T)} kelvin.`} /></div>}
      instruments={
        <Plot data={{
          series: [
            { name: `Planck, ${Math.round(p.T)} K`, color: 'var(--sodium)', x: curves.ls, y: curves.b1, width: 2.4 },
            { name: `Planck, ${Math.round(p.T2)} K`, color: 'var(--cobalt)', x: curves.ls, y: curves.b2 },
            ...(p.classical ? [{ name: 'Rayleigh–Jeans', color: 'var(--ink-3)', x: curves.ls, y: curves.rj, dash: [5, 4] }] : []),
          ],
          vlines: [{ x: peak, color: 'var(--sodium)' }, ...vis.map((v) => ({ x: v.x, color: v.color, dash: [1, 3] }))],
        }} xLabel="wavelength (nm)" yLabel="B_λ (TW sr⁻¹ m⁻³)" x={[100, 3000]} y={p.logy ? undefined : [0, maxB * 1.15]} logY={p.logy} height={170} title="Spectral radiance (dotted lines: visible colours; amber line: Wien peak)" />
      }
      readouts={
        <Readouts items={[
          { label: 'Wien peak λmax', value: fix(peak, 1), unit: 'nm', note: peak < 380 ? 'ultraviolet' : peak > 750 ? 'infrared' : 'visible' },
          { label: 'Radiated power σT⁴', value: fmt(SIGMA * p.T ** 4, 4), unit: 'W/m²' },
          { label: 'Numerical ∫πB_λ dλ', value: fmt(integral, 4), unit: 'W/m²', note: `${fix((integral / (SIGMA * p.T ** 4) - 1) * 100, 3)} % from σT⁴` },
          { label: 'Power ratio (T/T₂)⁴', value: fmt((p.T / p.T2) ** 4, 4) },
          { label: 'Colour swatch', value: <span style={{ display: 'inline-block', width: 40, height: 14, borderRadius: 3, background: swatch(p.T), verticalAlign: -2 }} /> },
        ]} />
      }
    />
  );
}
