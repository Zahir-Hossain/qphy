import { useEffect, useMemo, useRef, useState } from 'react';
import type { ViewProps } from '../types';
import { GPU } from '../../gl/gpu';
import { BlackHoleRenderer, type BHView } from '../../gl/blackhole';
import { traceRay, deflection, B_CRIT, diskRedshift } from '../../engines/schwarzschild';
import { useBox, sizeCanvas, StageNote } from '../../ui/bits';
import { StudyLayout, useStudy } from '../../ui/StudyLayout';
import { Readouts } from '../../ui/controls';
import { useSim } from '../../ui/run';
import { themeColors, localPoint } from '../../ui/stage';
import { Plot } from '../../ui/Plot';
import { fix } from '../../lib/format';

interface Pick { b: number; outcome: string; rHit?: number; g?: number; path: number[]; r0: number; crossings: number[] }

/** Repeat the shader's ray march on the CPU for one pixel, returning its path in the orbital plane. */
function pickRay(view: BHView, R: BlackHoleRenderer, ux: number, uy: number, aspect: number): Pick {
  const c = R.camera(view);
  const th = Math.tan(((view.fov / 2) * Math.PI) / 180);
  const d0 = [0, 1, 2].map((k) => c.f[k] + ux * th * aspect * c.R[k] + uy * th * c.U[k]);
  const dl = Math.hypot(d0[0], d0[1], d0[2]);
  const d = d0.map((x) => x / dl);
  const r0 = view.r;
  const e1 = c.pos.map((x) => x / r0);
  const cosA = d[0] * e1[0] + d[1] * e1[1] + d[2] * e1[2];
  const perp = d.map((x, k) => x - cosA * e1[k]);
  const pl = Math.hypot(perp[0], perp[1], perp[2]) || 1e-9;
  const e2 = perp.map((x) => x / pl);
  const b = (r0 * pl) / Math.sqrt(1 - 2 / r0);
  const nz = e1[0] * e2[1] - e1[1] * e2[0];
  const Lz = -b * nz;
  let u = 1 / r0, w = Math.sqrt(Math.max(0, 1 / (b * b) - u * u * (1 - 2 * u)));
  if (cosA > 0) w = -w;
  let phi = 0, zPrev = r0 * e1[2], rPrev = r0;
  const path = [r0, 0];
  const crossings: number[] = [];
  for (let i = 0; i < 20000; i++) {
    const h = 0.004;
    const f = (q: number) => -q + 3 * q * q;
    const k1u = w, k1w = f(u), k2u = w + 0.5 * h * k1w, k2w = f(u + 0.5 * h * k1u), k3u = w + 0.5 * h * k2w, k3w = f(u + 0.5 * h * k2u), k4u = w + h * k3w, k4w = f(u + h * k3u);
    u += (h / 6) * (k1u + 2 * k2u + 2 * k3u + k4u); w += (h / 6) * (k1w + 2 * k2w + 2 * k3w + k4w); phi += h;
    if (i % 4 === 0) path.push(1 / Math.max(u, 1e-6), phi);
    if (u >= 0.5) return { b, outcome: 'captured by the black hole', path, r0, crossings };
    if (u <= 0 || 1 / u > 200) return { b, outcome: 'escaped to the sky', path, r0, crossings };
    const r = 1 / u, z = r * (Math.cos(phi) * e1[2] + Math.sin(phi) * e2[2]);
    if (z * zPrev < 0) {
      const t = zPrev / (zPrev - z), rc = rPrev + (r - rPrev) * t;
      crossings.push(rc, phi - h * (1 - t));
      if (rc >= view.rIn && rc <= view.rOut) {
        let g = 1;
        const Om = Math.sqrt(1 / rc ** 3);
        if (view.gravz && view.doppler) g = diskRedshift(rc, Lz);
        else if (view.gravz) g = Math.sqrt(1 - 2 / rc);
        else if (view.doppler) g = Math.sqrt(1 - 1 / rc) / (1 - Om * Lz);
        return { b, outcome: 'hit the disk', rHit: rc, g, path, r0, crossings };
      }
    }
    zPrev = z; rPrev = r;
  }
  return { b, outcome: 'still orbiting after the step limit', path, r0, crossings };
}

export default function BlackHoleView({ p, set }: ViewProps) {
  const [boxRef, box] = useBox<HTMLDivElement>();
  const glRef = useRef<HTMLCanvasElement>(null);
  const ovRef = useRef<HTMLCanvasElement>(null);
  const ren = useRef<BlackHoleRenderer | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const dirty = useRef(true);
  const quality = useRef<{ scale: number; t: number }>({ scale: 0.3, t: 0 });
  const anim = useRef(0);

  const v: BHView = { r: p.r, incl: p.incl, fov: p.fov, rIn: p.rIn, rOut: Math.max(p.rOut, p.rIn + 1), Tin: p.Tin, exposure: p.exposure, doppler: p.doppler, gravz: p.gravz, grid: p.grid === 'grid' };
  useEffect(() => {
    const r = GPU.create(glRef.current!);
    if (typeof r === 'string') { setErr(r); return; }
    ren.current = new BlackHoleRenderer(r);
    return () => { ren.current = null; r.dispose(); };
  }, []);
  // Watch mode: the camera image fills the stage; the lab adds the ray diagram beside a square image
  const watch = useStudy().mode === 'watch';
  // progressive: a quick coarse frame right after a change, then full resolution once settled
  useEffect(() => { dirty.current = true; quality.current = { scale: 0.3, t: performance.now() }; }, [p.r, p.incl, p.fov, p.rIn, p.rOut, p.Tin, p.exposure, p.doppler, p.gravz, p.grid, box, watch]);

  const wide = box.w > 820;
  const img = watch ? { x: 0, y: 0, w: box.w, h: box.h } : wide ? { x: 0, y: 0, w: Math.round(box.w * 0.62), h: box.h } : { x: 0, y: 0, w: box.w, h: Math.round(box.h * 0.62) };
  const pan = wide ? { x: img.w, y: 0, w: box.w - img.w, h: box.h } : { x: 0, y: img.h, w: box.w, h: box.h - img.h };
  const sq = Math.min(img.w - 24, img.h - 70);
  const view: [number, number, number, number] = watch ? [0, 0, box.w, box.h] : [(img.w - sq) / 2, (img.h - sq) / 2 + 18, sq, sq];

  const pk: Pick | null = useMemo(() => (p.pick && ren.current ? pickRay(v, ren.current, p.pick.ux, p.pick.uy, 1) : null),
    [p.pick, p.r, p.incl, p.fov, p.rIn, p.rOut, p.doppler, p.gravz, ren.current]);
  const pkRef = useRef(pk);
  pkRef.current = pk;

  const fan = useMemo(() => {
    const bs = [1.5, 3, 4.2, 5.0, 5.18, B_CRIT + 0.002, 5.3, 5.8, 7, 9, 12];
    return bs.map((b) => ({ b, ray: traceRay(24, b, 0.004, 6 * Math.PI) }));
  }, []);

  useSim({
    perFrame: 1,
    step: () => { anim.current = (anim.current + 0.004) % 1; },
    draw: () => {
      const R = ren.current, c = glRef.current;
      if (!dirty.current && quality.current.scale < 1 && performance.now() - quality.current.t > 350) { quality.current.scale = 1; dirty.current = true; }
      if (R && c && dirty.current && box.w > 0) {
        const dpr = box.dpr;
        const Wd = Math.round(box.w * dpr), Hd = Math.round(box.h * dpr);
        if (c.width !== Wd || c.height !== Hd) { c.width = Wd; c.height = Hd; }
        const gl = R.gpu.gl;
        gl.viewport(0, 0, Wd, Hd);
        gl.clearColor(0.059, 0.086, 0.106, 1); gl.clear(gl.COLOR_BUFFER_BIT);
        R.draw(v, [view[0] * dpr, (box.h - view[1] - view[3]) * dpr, view[2] * dpr, view[3] * dpr], [0.059, 0.086, 0.106], Math.min(quality.current.scale, (window as any).__phyMaxScale ?? 1));
        dirty.current = false;
      }
      overlay();
    },
  });

  function overlay() {
    const g = sizeCanvas(ovRef.current, box.w, box.h, box.dpr);
    if (!g) return;
    const col = themeColors(ovRef.current!);
    g.clearRect(0, 0, box.w, box.h);
    if (!watch) { g.strokeStyle = col.rule; g.strokeRect(view[0] - 0.5, view[1] - 0.5, view[2] + 1, view[3] + 1); }
    g.font = `11px ${col.ui}`; g.fillStyle = col.ink3; g.textAlign = 'left'; g.textBaseline = 'bottom';
    if (!col.quiet) g.fillText(`Camera at r = ${p.r} M, inclination ${p.incl}°, field of view ${p.fov}°. Click to trace a pixel.`, view[0], view[1] - 6);
    if (p.pick) {
      const X = view[0] + ((p.pick.ux + 1) / 2) * view[2], Y = view[1] + ((1 - p.pick.uy) / 2) * view[3];
      g.strokeStyle = col.sodium; g.lineWidth = 1.5; g.beginPath(); g.arc(X, Y, 7, 0, Math.PI * 2); g.stroke();
    }
    if (watch) return;
    // ---- orbital plane panel ----
    const cx = pan.x + pan.w / 2, cy = pan.y + pan.h / 2 + 8;
    const ext = 13;
    const k = (Math.min(pan.w, pan.h) - 50) / (2 * ext);
    if (k <= 0.5) return;
    g.save();
    g.beginPath(); g.rect(pan.x + 1, pan.y + 28, pan.w - 2, pan.h - 30); g.clip();
    g.fillStyle = col.ink3; g.textAlign = 'left'; g.textBaseline = 'top';
    if (!col.quiet) g.fillText('Light rays in their orbital plane (units of M)', pan.x + 14, pan.y + 30);
    g.strokeStyle = col.ink3; g.setLineDash([4, 4]); g.beginPath(); g.arc(cx, cy, 3 * k, 0, Math.PI * 2); g.stroke();
    g.setLineDash([1, 4]); g.beginPath(); g.arc(cx, cy, 6 * k, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy, 2 * k, 0, Math.PI * 2); g.fill();
    g.strokeStyle = col.rule; g.stroke();
    g.fillStyle = col.ink3; g.textAlign = 'center';
    g.fillText('photon sphere 3M', cx, cy - 3 * k - 15);
    g.fillText('ISCO 6M', cx, cy - 6 * k - 15);
    const toXY = (r: number, ph: number, flip = 1) => [cx + r * Math.cos(ph) * k, cy - flip * r * Math.sin(ph) * k];
    for (const f of fan) {
      const pts = f.ray.path;
      const crit = Math.abs(f.b - B_CRIT) < 0.01;
      g.strokeStyle = crit ? col.sodium : col.ink2; g.globalAlpha = crit ? 0.95 : 0.45; g.lineWidth = crit ? 1.4 : 1;
      g.beginPath();
      for (let i = 0; i < pts.length; i += 2) { const [X, Y] = toXY(pts[i], pts[i + 1]); if (i === 0) g.moveTo(X, Y); else g.lineTo(X, Y); }
      g.stroke();
      // a photon moving along each ray
      const n = pts.length / 2;
      const idx = Math.floor(anim.current * (n - 1));
      const [X, Y] = toXY(pts[2 * idx], pts[2 * idx + 1]);
      g.globalAlpha = 1; g.fillStyle = crit ? col.sodium : col.ink; g.beginPath(); g.arc(X, Y, 2, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    const pk = pkRef.current;
    if (pk) {
      g.strokeStyle = col.sodium; g.lineWidth = 2.2;
      g.beginPath();
      for (let i = 0; i < pk.path.length; i += 2) { const [X, Y] = toXY(pk.path[i], pk.path[i + 1], -1); if (i === 0) g.moveTo(X, Y); else g.lineTo(X, Y); }
      g.stroke();
      for (let i = 0; i < pk.crossings.length; i += 2) {
        const [X, Y] = toXY(pk.crossings[i], pk.crossings[i + 1], -1);
        g.fillStyle = pk.rHit && i === pk.crossings.length - 2 ? col.sodium : col.ground; g.strokeStyle = col.sodium; g.lineWidth = 1.2;
        g.beginPath(); g.arc(X, Y, 4, 0, Math.PI * 2); g.fill(); g.stroke();
      }
    }
    g.restore();
  }

  const onClick = (e: React.PointerEvent) => {
    const [X, Y] = localPoint(e);
    if (X < view[0] || X > view[0] + view[2] || Y < view[1] || Y > view[1] + view[3] || !ren.current) return;
    const ux = ((X - view[0]) / view[2]) * 2 - 1, uy = 1 - ((Y - view[1]) / view[3]) * 2;
    set({ pick: { ux: +ux.toFixed(4), uy: +uy.toFixed(4) } });
  };

  const defl = useMemo(() => {
    const bs: number[] = [], d: number[] = [], wf: number[] = [];
    for (let b = 5.4; b <= 40; b *= 1.06) { bs.push(b); d.push(deflection(b)); wf.push(4 / b); }
    return { bs, d, wf };
  }, []);

  const shadowAng = (Math.asin(Math.min(1, (B_CRIT * Math.sqrt(1 - 2 / p.r)) / p.r)) * 180) / Math.PI;

  return (
    <StudyLayout
      stageLabel="Rendered view of a black hole with an accretion disk, and a diagram of light rays bending around it."
      stage={
        <div ref={boxRef} className="stage-fill">
          <canvas ref={glRef} className="layer" style={{ width: box.w, height: box.h }} aria-hidden />
          <canvas ref={ovRef} className="layer" style={{ width: box.w, height: box.h, cursor: 'crosshair' }} onPointerDown={onClick}
            role="img" aria-label={`Black hole seen from ${p.r} M at inclination ${p.incl} degrees.`} />
          {err ? <StageNote tone="warn">{err}</StageNote> : null}
        </div>
      }
      instruments={
        <Plot data={{ series: [
          { name: 'bending, full GR', color: 'var(--sodium)', x: defl.bs, y: defl.d },
          { name: 'weak-field 4M/b', color: 'var(--cobalt)', x: defl.bs, y: defl.wf, dash: [5, 4] },
        ], vlines: [{ x: B_CRIT, color: 'var(--ink-3)' }, ...(pk && pk.outcome.startsWith('escaped') ? [{ x: pk.b, color: 'var(--sodium)', dash: [] }] : [])] }}
          xLabel="impact parameter b (M)" yLabel="deflection (rad)" logY logX height={140} title="How much light bends" />
      }
      readouts={
        <Readouts items={[
          { label: 'Shadow radius (impact parameter)', value: fix(B_CRIT, 3), unit: 'M' },
          { label: 'Shadow seen from the camera', value: fix(shadowAng, 2), unit: '° radius' },
          { label: 'Gas speed at the inner edge', value: fix(Math.sqrt(1 / (p.rIn - 2)) * 100, 1), unit: '% of c', note: 'measured by a static observer' },
          ...(pk ? [
            { label: 'Clicked ray: impact parameter', value: fix(pk.b, 3), unit: 'M' },
            { label: 'Outcome', value: pk.outcome },
            ...(pk.rHit ? [{ label: 'Emitted at radius', value: fix(pk.rHit, 2), unit: 'M' }, { label: 'Frequency ratio g', value: fix(pk.g!, 3), note: pk.g! > 1 ? 'blueshifted' : 'redshifted' }] : []),
          ] : [{ label: 'Clicked ray', value: 'click the image' }]),
        ]} />
      }
    />
  );
}
