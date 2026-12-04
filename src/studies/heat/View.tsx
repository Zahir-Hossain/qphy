import { useEffect, useMemo, useRef, useState } from 'react';
import type { ViewProps } from '../types';
import { Heat } from '../../engines/heat';
import { MATERIALS } from './meta';
import { MAPS } from '../../lib/color';
import { useBox, sizeCanvas, ColorBar } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts } from '../../ui/controls';
import { useSim, useOnReset, useTicker, useExport } from '../../ui/run';
import { fitRect, Tools, themeColors, worldMap, localPoint, drawScaleBar } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { Trace } from '../../lib/ring';
import { fix, fmt } from '../../lib/format';
import { buildCSV } from '../../lib/host';

const GW = 160, GH = 100, DX = 0.00125;
const DOM = { x0: 0, x1: GW * DX, y0: 0, y1: GH * DX };
interface Mark { x: number; y: number; r: number; T: number; hold: boolean; band?: 'left' | 'right' }
type Tool = 'probe' | 'paint';

function fmtTime(s: number) { return s < 120 ? `${fix(s, 2)} s` : s < 7200 ? `${fix(s / 60, 2)} min` : `${fix(s / 3600, 2)} h`; }

export default function HeatView({ p, set, meta }: ViewProps) {
  const [boxRef, box] = useBox<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);
  const sim = useRef<Heat | null>(null);
  const probeT = useRef(new Trace(1500, 1));
  const total0 = useRef(0);
  const [tool, setTool] = useState<Tool>('paint');
  const painting = useRef(false);
  const alpha = MATERIALS[p.material].alpha;
  useTicker(6);

  const apply = (s: Heat, marks: Mark[]) => {
    for (const m of marks) for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const x = (i + 0.5) * DX, y = (j + 0.5) * DX;
      const inside = m.band === 'left' ? x < 0.012 : m.band === 'right' ? x > DOM.x1 - 0.012 : (x - m.x) ** 2 + (y - m.y) ** 2 < m.r * m.r;
      if (inside) { const k = j * GW + i; s.T[k] = m.T; if (m.hold) s.hold[k] = 1; }
    }
  };
  const restart = () => {
    const s = new Heat(GW, GH, DX, alpha, p.T0);
    apply(s, p.marks);
    sim.current = s; probeT.current.clear(); total0.current = s.total();
  };
  // painting changes the running plate directly; only a replaced setup (preset, undo, link) restarts it
  const selfPaint = useRef(false);
  useEffect(() => { if (selfPaint.current) { selfPaint.current = false; return; } restart(); }, [p.marks]);
  useEffect(restart, [p.material, p.T0, p.edge === 'fixed' ? p.Tedge : 0]);
  useEffect(() => { probeT.current.clear(); }, [p.probe]);
  useOnReset(restart);

  useSim({
    perFrame: 40,
    step: (n) => {
      const s = sim.current;
      if (!s) return;
      for (let k = 0; k < n; k++) s.step(p.edge, p.Tedge);
      const i = Math.min(GW - 1, Math.floor(p.probe.x / DX)), j = Math.min(GH - 1, Math.floor(p.probe.y / DX));
      probeT.current.push(s.t, s.T[j * GW + i]);
    },
    draw: () => draw(),
  });

  const rect = fitRect(box.w, box.h, GW / GH, box.w < 600 ? 8 : 22, box.w < 600 ? 48 : 56, 40);
  const wm = worldMap(rect, DOM);
  const Tlo = Math.min(-20, p.Tedge, p.T0, ...p.marks.map((m: Mark) => m.T)), Thi = Math.max(100, p.Tedge, p.T0, ...p.marks.map((m: Mark) => m.T));
  const Tmid = 20;
  const mapT = (T: number) => (T >= Tmid ? 0.5 + 0.5 * (T - Tmid) / (Thi - Tmid) : 0.5 - 0.5 * (Tmid - T) / (Tmid - Tlo));
  const off = useMemo(() => { const c = document.createElement('canvas'); c.width = GW; c.height = GH; return c; }, []);

  function draw() {
    const g = sizeCanvas(cv.current, box.w, box.h, box.dpr);
    const s = sim.current;
    if (!g || !s || box.w < 10) return;
    const col = themeColors(cv.current!);
    const og = off.getContext('2d')!;
    const img = og.createImageData(GW, GH);
    const lut = MAPS.thermal;
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const t = Math.max(0, Math.min(1, mapT(s.T[j * GW + i])));
      const q = Math.round(t * 255) * 4, o = ((GH - 1 - j) * GW + i) * 4;
      img.data[o] = lut[q]; img.data[o + 1] = lut[q + 1]; img.data[o + 2] = lut[q + 2]; img.data[o + 3] = 255;
    }
    og.putImageData(img, 0, 0);
    g.clearRect(0, 0, box.w, box.h);
    g.imageSmoothingEnabled = true;
    g.drawImage(off, rect.x, rect.y, rect.w, rect.h);
    // held regions outlined
    g.strokeStyle = col.ink; g.setLineDash([3, 3]); g.lineWidth = 1;
    for (const m of p.marks as Mark[]) {
      if (!m.hold) continue;
      if (m.band) { const x = m.band === 'left' ? 0 : DOM.x1 - 0.012; const [X0, Y0] = wm.toS(x, DOM.y1), [X1, Y1] = wm.toS(x + 0.012, DOM.y0); g.strokeRect(X0, Y0, X1 - X0, Y1 - Y0); }
      else { const [X, Y] = wm.toS(m.x, m.y); g.beginPath(); g.arc(X, Y, m.r * wm.kx, 0, Math.PI * 2); g.stroke(); }
    }
    g.setLineDash([]);
    g.strokeStyle = p.edge === 'fixed' ? col.ink : col.rule; g.lineWidth = p.edge === 'fixed' ? 2 : 1;
    g.strokeRect(rect.x - 0.5, rect.y - 0.5, rect.w + 1, rect.h + 1);
    const [PX, PY] = wm.toS(p.probe.x, p.probe.y);
    g.strokeStyle = col.ink; g.lineWidth = 1.5; g.fillStyle = col.ground;
    g.beginPath(); g.arc(PX, PY, 6, 0, Math.PI * 2); g.fill(); g.stroke();
    g.strokeStyle = col.ink; g.setLineDash([2, 4]); g.beginPath(); g.moveTo(rect.x, PY); g.lineTo(rect.x + rect.w, PY); g.stroke(); g.setLineDash([]);
    drawScaleBar(g, rect.x + 12, rect.y + rect.h + 22, wm.kx, 0.05, '5 cm', col.ink2, col.ui);
    g.fillStyle = col.ink2; g.font = `12px ${col.ui}`; g.textAlign = 'right';
    if (!col.quiet) g.fillText(`${MATERIALS[p.material].name}, t = ${fmtTime(s.t)}`, rect.x + rect.w, rect.y + rect.h + 22);
  }

  const paintAt = (e: React.PointerEvent) => {
    const [X, Y] = localPoint(e);
    const [x, y] = wm.toW(X, Y);
    if (x < 0 || y < 0 || x > DOM.x1 || y > DOM.y1) return;
    if (tool === 'probe') { set({ probe: { x, y } }); return; }
    const s = sim.current;
    const m: Mark = { x, y, r: 0.006, T: p.Tpaint, hold: p.hold };
    if (s) apply(s, [m]);
    selfPaint.current = true;
    set({ marks: [...p.marks, m].slice(-60) });
  };

  const s = sim.current;
  const row = useMemo(() => ({ xs: Float64Array.from({ length: GW }, (_, i) => (i + 0.5) * DX * 100) }), []);
  const rowT = () => { const s2 = sim.current; const j = Math.min(GH - 1, Math.floor(p.probe.y / DX)); return s2 ? Float64Array.from({ length: GW }, (_, i) => s2.T[j * GW + i]) : new Float64Array(GW); };
  const anyHold = (p.marks as Mark[]).some((m) => m.hold);
  const dTot = s ? (s.total() - total0.current) / (GW * GH) : 0;

  useExport(() => (probeT.current.length < 2 ? null : {
    filename: `qphy-heat-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, material: `${MATERIALS[p.material].name}, α = ${alpha} m²/s`, edges: p.edge === 'fixed' ? `held at ${p.Tedge} °C` : 'insulated', probe_m: `${fix(p.probe.x, 4)}, ${fix(p.probe.y, 4)}`, method: `FTCS, Δx = 1.25 mm, Δt = ${fmt(s?.dt ?? 0, 3)} s`, exported: new Date().toISOString() },
      [{ name: 't', unit: 's' }, { name: 'T_probe', unit: '°C' }], probeT.current.rows()),
  }));

  return (
    <StudyLayout
      stageLabel="Temperature of the plate. Paint to heat or cool regions; choose Move probe to measure elsewhere."
      hide={p.edge === 'fixed' ? [] : ['Tedge']}
      stage={
        <div ref={boxRef} className="stage-fill">
          <canvas ref={cv} className="layer" style={{ width: box.w, height: box.h, touchAction: 'none', cursor: 'crosshair' }}
            onPointerDown={(e) => { painting.current = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); paintAt(e); }}
            onPointerMove={(e) => { if (painting.current) paintAt(e); }} onPointerUp={() => { painting.current = false; }}
            role="img" aria-label={`Plate temperatures; probe reads ${fix(probeT.current.last(), 1)} degrees Celsius.`} />
          <Tools<Tool> value={tool} onChange={setTool} tools={[{ id: 'paint', label: `Paint ${p.Tpaint} °C` }, { id: 'probe', label: 'Move probe' }]} />
        </div>
      }
      legend={<ColorBar map="thermal" min={0} max={1} label="Temperature" unit="°C" ticks={[Tlo, Tmid, Thi]} scale={(T) => mapT(T)} />}
      instruments={
        <>
          <Plot get={() => ({ series: [{ name: 'T', color: 'var(--sodium)', x: probeT.current.times(), y: probeT.current.values() }] })} xLabel="t (s)" yLabel="T at probe (°C)" height={132} title="Probe" legend={false} />
          <Plot get={() => ({ series: [{ name: 'T(x)', color: 'var(--cobalt)', x: row.xs, y: rowT() }] })} xLabel="x (cm)" yLabel="T (°C)" x={[0, 20]} y={[Tlo - 5, Thi + 5]} height={132} title="Section through the probe" legend={false} />
        </>
      }
      readouts={
        <Readouts items={[
          { label: 'Thermal diffusivity α', value: fmt(alpha, 3), unit: 'm²/s' },
          { label: 'Time step Δt', value: fmt(s?.dt ?? 0, 3), unit: 's', note: 'r = αΔt/Δx² = 0.24' },
          { label: 'Simulated time', value: fmtTime(s?.t ?? 0) },
          { label: 'Diffusion length √(4αt)', value: fix(Math.sqrt(4 * alpha * (s?.t ?? 0)) * 100, 2), unit: 'cm' },
          { label: 'Probe temperature', value: fix(probeT.current.last(), 2), unit: '°C' },
          { label: 'Change in mean temperature', value: fmt(dTot, 3), unit: '°C', note: p.edge === 'insulated' && !anyHold ? 'must stay 0: closed system' : 'heat flows through held regions or edges', tone: p.edge === 'insulated' && !anyHold ? (Math.abs(dTot) < 1e-8 ? 'ok' : 'warn') : undefined },
        ]} />
      }
    />
  );
}
