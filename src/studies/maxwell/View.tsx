import { useEffect, useRef, useState } from 'react';
import type { ViewProps } from '../types';
import { GPU } from '../../gl/gpu';
import { FDTD, FD } from '../../gl/fdtd';
import { useBox, sizeCanvas, ColorBar, StageNote } from '../../ui/bits';
import { StudyLayout } from '../../ui/StudyLayout';
import { Readouts } from '../../ui/controls';
import { useSim, useOnReset, useTicker, useExport } from '../../ui/run';
import { fitRect, themeColors, drawScaleBar } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { Trace } from '../../lib/ring';
import { fix } from '../../lib/format';
import { buildCSV } from '../../lib/host';

const { W, H } = FD;
const IFACE = Math.round(H * 0.45);

function scene(p: any) {
  const eps = new Float32Array(W * H).fill(1), pec = new Uint8Array(W * H);
  const n2 = p.n * p.n;
  const lamC = p.lambda / FD.dx;
  const th = (p.angle * Math.PI) / 180;
  let src = { x: W * 0.3, y: H - 36, line: true, steer: Math.sin(th), beamW: lamC * 2.2 }; // at the edge of the absorber, so the upward half of the line source is absorbed at once
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i;
    if (p.scene === 'refraction' && j < IFACE) eps[k] = n2;
    if (p.scene === 'tir' && j >= IFACE) eps[k] = n2;
    if (p.scene === 'guide' && Math.abs(j - H / 2) < 0.25 / FD.dx) eps[k] = n2;
    if (p.scene === 'mirror' && j < 40 && j >= 36) pec[k] = 1;
  }
  if (p.scene === 'tir') src = { ...src, steer: p.n * Math.sin(th) };
  if (p.scene === 'guide') src = { x: 60, y: H / 2, line: false, steer: 0, beamW: 1 };
  if (p.scene === 'mirror') src = { x: W / 2, y: 40 + 1.25 * lamC, line: false, steer: 0, beamW: 1 };
  if (p.scene === 'dipole') src = { x: W / 2, y: H / 2, line: false, steer: 0, beamW: 1 };
  return { eps, pec, src, lamC };
}

export default function MaxwellView({ p, meta }: ViewProps) {
  const [boxRef, box] = useBox<HTMLDivElement>();
  const glRef = useRef<HTMLCanvasElement>(null);
  const ovRef = useRef<HTMLCanvasElement>(null);
  const sim = useRef<FDTD | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const sc = useRef(scene(p));
  const probe = useRef(new Trace(1500, 1));
  useTicker(5);

  const PR = () => (p.scene === 'refraction' ? { i: W * 0.6, j: IFACE * 0.5 } : p.scene === 'tir' ? { i: W * 0.6, j: IFACE - 6 } : p.scene === 'guide' ? { i: W * 0.8, j: H / 2 } : { i: W * 0.7, j: H * 0.6 });
  const reset = () => {
    sc.current = scene(p);
    const s = sim.current;
    if (!s) return;
    s.setMedium(sc.current.eps, sc.current.pec);
    s.reset();
    probe.current.clear();
  };
  useEffect(() => {
    const r = GPU.create(glRef.current!);
    if (typeof r === 'string') { setErr(r); return; }
    sim.current = new FDTD(r);
    reset();
    return () => { sim.current = null; r.dispose(); };
  }, []);
  useEffect(reset, [p.scene, p.lambda, p.angle, p.n]);
  useOnReset(reset);

  const rect = fitRect(box.w, box.h, W / H, box.w < 600 ? 8 : 22, box.w < 600 ? 40 : 48, 36);
  const omega = (2 * Math.PI) / sc.current.lamC;

  useSim({
    perFrame: 8,
    step: (n) => {
      const s = sim.current;
      if (!s) return;
      const period = sc.current.lamC / FD.S;
      s.step(n, sc.current.src, omega, 0.6, 1 / (3 * period));
      const q = PR();
      probe.current.push((s.n * FD.S * FD.dx) / 0.299792458, s.probe(q.i, q.j));
    },
    draw: () => {
      const s = sim.current, c = glRef.current;
      if (!s || !c || box.w < 10) return;
      const dpr = box.dpr;
      const Wd = Math.round(box.w * dpr), Hd = Math.round(box.h * dpr);
      if (c.width !== Wd || c.height !== Hd) { c.width = Wd; c.height = Hd; }
      s.draw(p.view, p.gain, [rect.x * dpr, (box.h - rect.y - rect.h) * dpr, rect.w * dpr, rect.h * dpr], [0.059, 0.086, 0.106]);
      overlay();
    },
  });

  function overlay() {
    const g = sizeCanvas(ovRef.current, box.w, box.h, box.dpr);
    if (!g) return;
    const col = themeColors(ovRef.current!);
    g.clearRect(0, 0, box.w, box.h);
    g.strokeStyle = col.rule; g.strokeRect(rect.x - 0.5, rect.y - 0.5, rect.w + 1, rect.h + 1);
    const X = (i: number) => rect.x + (i / W) * rect.w, Y = (j: number) => rect.y + rect.h - (j / H) * rect.h;
    const th = (p.angle * Math.PI) / 180;
    g.font = `11px ${col.ui}`; g.fillStyle = col.ink2; g.textAlign = 'left';
    if (p.scene === 'refraction' || p.scene === 'tir') {
      const n1 = p.scene === 'refraction' ? 1 : p.n, n2 = p.scene === 'refraction' ? p.n : 1;
      const hitX = sc.current.src.x + (sc.current.src.y - IFACE) * Math.tan(th);
      g.setLineDash([5, 5]); g.lineWidth = 1.2;
      g.strokeStyle = col.ink2; g.beginPath(); g.moveTo(X(sc.current.src.x), Y(sc.current.src.y)); g.lineTo(X(hitX), Y(IFACE)); g.stroke();
      const s2 = (n1 * Math.sin(th)) / n2;
      if (s2 < 1) { const t2 = Math.asin(s2); g.strokeStyle = col.sodium; g.beginPath(); g.moveTo(X(hitX), Y(IFACE)); g.lineTo(X(hitX + IFACE * Math.tan(t2)), Y(0)); g.stroke(); }
      g.strokeStyle = col.cobalt; g.beginPath(); g.moveTo(X(hitX), Y(IFACE)); g.lineTo(X(hitX + (H - IFACE) * Math.tan(th)), Y(H)); g.stroke();
      g.setLineDash([]);
      g.fillText(p.scene === 'refraction' ? 'air, n = 1' : `glass, n = ${p.n}`, rect.x + 8, rect.y + 16);
      g.fillText(p.scene === 'refraction' ? `glass, n = ${p.n}` : 'air, n = 1', rect.x + 8, Y(IFACE) + 16);
      g.fillStyle = col.ink3; if (!col.quiet) g.fillText('dashed: Snell’s law transmitted (amber) and mirror reflection (blue)', rect.x + 8, rect.y + rect.h + 30);
    }
    const q = PR();
    g.strokeStyle = col.sodium; g.lineWidth = 1.4; g.beginPath(); g.arc(X(q.i), Y(q.j), 5, 0, Math.PI * 2); g.stroke();
    drawScaleBar(g, rect.x + rect.w - 14 - (2 / (W * FD.dx)) * rect.w, rect.y + rect.h + 16, rect.w / (W * FD.dx), 2, '2 µm', col.ink2, col.ui);
  }

  const n1 = p.scene === 'tir' ? p.n : 1, n2 = p.scene === 'tir' ? 1 : p.n;
  const s2 = (n1 * Math.sin((p.angle * Math.PI) / 180)) / n2;
  const tc = n1 > n2 ? (Math.asin(n2 / n1) * 180) / Math.PI : NaN;

  useExport(() => (probe.current.length < 2 ? null : {
    filename: `qphy-maxwell-${Date.now()}.csv`,
    csv: buildCSV({ study: meta.title, scene: p.scene, light: `λ0 = ${p.lambda} µm, angle = ${p.angle}°`, material: `n = ${p.n}`, method: 'Yee FDTD TMz, Δx = 40 nm, S = 0.5', quantity: 'Ez at the probe (arbitrary units: linear in the source)', exported: new Date().toISOString() },
      [{ name: 't', unit: 'fs' }, { name: 'Ez', unit: 'a.u.' }], probe.current.rows()),
  }));

  return (
    <StudyLayout
      stageLabel="Electromagnetic field in the plane."
      hide={p.scene === 'refraction' || p.scene === 'tir' ? [] : ['angle']}
      stage={
        <div ref={boxRef} className="stage-fill">
          <canvas ref={glRef} className="layer" style={{ width: box.w, height: box.h }} aria-hidden />
          <canvas ref={ovRef} className="layer" style={{ width: box.w, height: box.h }} role="img" aria-label={`Electromagnetic wave, scene ${p.scene}.`} />
          {err ? <StageNote tone="warn">{err}</StageNote> : null}
        </div>
      }
      legend={p.view === 'field' ? <ColorBar map="signedNight" min={-1 / p.gain} max={1 / p.gain} signed label="Electric field Ez (a.u.)" /> : <ColorBar map="incandescent" min={0} max={1 / p.gain} label="RMS field √⟨Ez²⟩ (a.u.)" />}
      instruments={<Plot get={() => ({ series: [{ name: 'Ez', color: 'var(--sodium)', x: probe.current.times(), y: probe.current.values() }] })} xLabel="t (fs)" yLabel="Ez at probe (a.u.)" y="sym" minSpan={0.02} height={136} title="Probe (amber circle)" legend={false} />}
      readouts={
        <Readouts items={[
          { label: 'Frequency', value: fix(299.792458 / p.lambda, 1), unit: 'THz' },
          { label: 'Wavelength in the dielectric', value: fix(p.lambda / p.n, 3), unit: 'µm' },
          { label: 'Cells per wavelength (densest medium)', value: fix(p.lambda / p.n / FD.dx, 1), tone: p.lambda / p.n / FD.dx < 10 ? 'warn' : undefined, note: p.lambda / p.n / FD.dx < 10 ? 'coarse: numerical dispersion grows' : undefined },
          ...(p.scene === 'refraction' || p.scene === 'tir' ? [
            { label: 'Snell transmitted angle', value: s2 < 1 ? fix((Math.asin(s2) * 180) / Math.PI, 2) : 'none', unit: s2 < 1 ? '°' : undefined, note: s2 >= 1 ? 'total internal reflection' : undefined },
            ...(Number.isFinite(tc) ? [{ label: 'Critical angle', value: fix(tc, 2), unit: '°' }] : []),
          ] : []),
          { label: 'Simulated time', value: fix(((sim.current?.n ?? 0) * FD.S * FD.dx) / 0.299792458, 1), unit: 'fs' },
        ]} />
      }
    />
  );
}
