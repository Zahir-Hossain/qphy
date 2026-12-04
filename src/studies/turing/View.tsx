import { useEffect, useRef, useState } from 'react';
import type { ViewProps } from '../types';
import { GPU } from '../../gl/gpu';
import { GrayScott, GS } from '../../gl/grayscott';
import { RNG } from '../../engines/ising';
import { useBox, sizeCanvas, ColorBar, StageNote } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts } from '../../ui/controls';
import { useSim, useOnReset, useTicker, useExport } from '../../ui/run';
import { themeColors, localPoint } from '../../ui/stage';
import { Trace } from '../../lib/ring';
import { Plot } from '../../ui/Plot';
import { fix } from '../../lib/format';
import { buildCSV } from '../../lib/host';
import { turing } from './meta';

export default function TuringView({ p, set, meta }: ViewProps) {
  const [boxRef, box] = useBox<HTMLDivElement>();
  const glRef = useRef<HTMLCanvasElement>(null);
  const ovRef = useRef<HTMLCanvasElement>(null);
  const mapRef = useRef<HTMLCanvasElement>(null);
  const sim = useRef<GrayScott | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const stats = useRef(new Trace(1200, 2));
  const frame = useRef(0);
  const painting = useRef(false);
  useTicker(4);

  const seed = () => { const r = new RNG(p.seed); sim.current?.seed(() => r.next()); stats.current.clear(); };
  useEffect(() => {
    const r = GPU.create(glRef.current!);
    if (typeof r === 'string') { setErr(r); return; }
    sim.current = new GrayScott(r);
    seed();
    return () => { sim.current = null; r.dispose(); };
  }, []);
  useEffect(seed, [p.seed]);
  useOnReset(seed);

  const side = Math.max(10, Math.min(box.w - 40, box.h - 80));
  const sq = { x: (box.w - side) / 2, y: 56 + (box.h - 56 - side - 24) / 2, w: side, h: side };

  useSim({
    perFrame: 12,
    step: (n) => {
      const s = sim.current;
      if (!s) return;
      s.step(n, p.F, p.k);
      if (++frame.current % 15 === 0) {
        const a = s.readAll();
        let mv = 0, cov = 0;
        const N = GS.N * GS.N;
        for (let k = 0; k < N; k++) { const v = a[4 * k + 1]; mv += v; if (v > 0.2) cov++; }
        stats.current.push(s.t, mv / N, cov / N);
      }
    },
    draw: () => {
      const s = sim.current, c = glRef.current;
      if (!s || !c || box.w < 10) return;
      const dpr = box.dpr;
      const Wd = Math.round(box.w * dpr), Hd = Math.round(box.h * dpr);
      if (c.width !== Wd || c.height !== Hd) { c.width = Wd; c.height = Hd; }
      s.draw([sq.x * dpr, (box.h - sq.y - sq.h) * dpr, sq.w * dpr, sq.h * dpr], [0.933, 0.941, 0.925]);
      const g = sizeCanvas(ovRef.current, box.w, box.h, box.dpr);
      if (g) {
        const col = themeColors(ovRef.current!);
        g.clearRect(0, 0, box.w, box.h);
        g.strokeStyle = col.rule; g.strokeRect(sq.x - 0.5, sq.y - 0.5, sq.w + 1, sq.h + 1);
        g.fillStyle = col.ink2; g.font = `12px ${col.ui}`; g.textAlign = 'left'; g.textBaseline = 'top';
        if (!col.quiet) g.fillText(`F = ${p.F.toFixed(4)}, k = ${p.k.toFixed(4)}, t = ${Math.round(s.t)}`, sq.x, sq.y + sq.h + 8);
      }
    },
  });

  // ---- F–k map: click to choose rates ----
  const FR: [number, number] = [0.005, 0.08], KR: [number, number] = [0.03, 0.075];
  useEffect(() => {
    const c = mapRef.current;
    const g = sizeCanvas(c, 260, 140, Math.min(2, devicePixelRatio || 1));
    if (!g || !c) return;
    const col = themeColors(c);
    const X = (k: number) => 30 + ((k - KR[0]) / (KR[1] - KR[0])) * 220, Y = (F: number) => 120 - ((F - FR[0]) / (FR[1] - FR[0])) * 110;
    g.clearRect(0, 0, 260, 140);
    g.strokeStyle = col.rule; g.strokeRect(30.5, 10.5, 220, 110);
    // saddle-node line of the uniform state, F = 4(F + k)², separating where spots can exist
    g.strokeStyle = col.ink3; g.setLineDash([3, 3]); g.beginPath();
    for (let i = 0; i <= 100; i++) { const k = KR[0] + (i / 100) * (KR[1] - KR[0]); const F = (1 - 8 * k - Math.sqrt(1 - 16 * k)) / 8; if (F > 0) { const yy = Y(F); if (i === 0) g.moveTo(X(k), yy); else g.lineTo(X(k), yy); } }
    g.stroke(); g.setLineDash([]);
    g.fillStyle = col.ink3; g.font = `10px ${col.ui}`;
    for (const pr of turing.presets ?? []) {
      const F = pr.values.F ?? 0.0367, k = pr.values.k ?? 0.0649;
      g.beginPath(); g.arc(X(k), Y(F), 2.5, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = col.sodium; g.beginPath(); g.arc(X(p.k), Y(p.F), 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = col.ink2; g.textAlign = 'center'; g.fillText('removal rate k', 140, 134);
    g.save(); g.translate(10, 65); g.rotate(-Math.PI / 2); g.fillText('feed rate F', 0, 0); g.restore();
  }, [p.F, p.k]);
  const onMap = (e: React.PointerEvent) => {
    const [x, y] = localPoint(e);
    const k = KR[0] + ((x - 30) / 220) * (KR[1] - KR[0]), F = FR[0] + ((120 - y) / 110) * (FR[1] - FR[0]);
    if (k < KR[0] || k > KR[1] || F < FR[0] || F > FR[1]) return;
    set({ F: +F.toFixed(4), k: +k.toFixed(4) });
  };

  const paint = (e: React.PointerEvent) => {
    const [X, Y] = localPoint(e);
    const i = ((X - sq.x) / sq.w) * GS.N, j = ((sq.y + sq.h - Y) / sq.h) * GS.N;
    if (i < 0 || j < 0 || i > GS.N || j > GS.N) return;
    sim.current?.paint(i, j, p.brush);
  };

  useExport(() => (stats.current.length < 2 ? null : {
    filename: `qphy-turing-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, rates: `F = ${p.F}, k = ${p.k}`, setup: 'Pearson 1993: 256², L = 2.5, Du = 2e-5, Dv = 1e-5, Δt = 1, periodic', exported: new Date().toISOString() },
      [{ name: 't' }, { name: 'mean_v' }, { name: 'fraction_v_above_0.2' }], stats.current.rows()),
  }));

  return (
    <StudyLayout
      stageLabel="Concentration of the activator chemical. Drag to paint new spots."
      stage={
        <div ref={boxRef} className="stage-fill">
          <canvas ref={glRef} className="layer" style={{ width: box.w, height: box.h }} aria-hidden />
          <canvas ref={ovRef} className="layer" style={{ width: box.w, height: box.h, cursor: 'crosshair', touchAction: 'none' }}
            onPointerDown={(e) => { painting.current = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); paint(e); }}
            onPointerMove={(e) => { if (painting.current) paint(e); }} onPointerUp={() => { painting.current = false; }}
            role="img" aria-label={`Reaction diffusion pattern at F ${p.F} and k ${p.k}.`} />
          {err ? <StageNote tone="warn">{err}</StageNote> : null}
        </div>
      }
      legend={<ColorBar map="mineral" min={0} max={1 / 2.2} label="Activator concentration v" ticks={[0, 0.45]} />}
      instruments={
        <>
          <figure className="plot">
            <figcaption><span className="plot-title">Rate map: click to choose F and k</span><span className="legend">dashed: F = 4(F + k)², where reacting uniform states appear</span></figcaption>
            <canvas ref={mapRef} style={{ width: 260, height: 140, cursor: 'crosshair' }} onPointerDown={onMap} role="img" aria-label="Map of feed and removal rates. Dots mark presets." />
          </figure>
          <Plot get={() => ({ series: [{ name: 'mean v', color: 'var(--verdigris)', x: stats.current.times(), y: stats.current.values(0) }, { name: 'area with v > 0.2', color: 'var(--sodium)', x: stats.current.times(), y: stats.current.values(1) }] })}
            data={{ series: [{ name: 'mean v', color: 'var(--verdigris)', y: [] }, { name: 'area with v > 0.2', color: 'var(--sodium)', y: [] }] }}
            xLabel="t" yLabel="fraction" y={[0, 1]} height={140} title="Pattern growth" />
        </>
      }
      readouts={
        <Readouts items={[
          { label: 'Dimensionless time', value: String(Math.round(sim.current?.t ?? 0)) },
          { label: 'Mean activator v', value: fix(stats.current.last(0), 4) },
          { label: 'Area covered (v > 0.2)', value: fix(stats.current.last(1) * 100, 1), unit: '%' },
          { label: 'Diffusion number DΔt/Δx²', value: fix(GS.Du / (GS.L / GS.N) ** 2, 3), note: 'stable below 0.25' },
        ]} />
      }
    />
  );
}
