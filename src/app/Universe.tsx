import { useEffect, useRef, useState } from 'react';
import { scaleHistory, C_KMS, MPC_KM, GYR_S, type Cosmo } from '../engines/cosmology';
import { RNG } from '../engines/ising';
import { blackbodyLinear, linearToSrgb } from '../lib/color';

// The home page sky: galaxies carried apart by the expansion of space, computed live from the Friedmann
// equation with Planck 2018 parameters. A galaxy appears once its light has had time to reach us, and its
// colour is that of 6000 K light redshifted by the factor it carries on arrival (a blackbody at T/(1+z)).
const PLANCK: Cosmo = { H0: 67.4, Om: 0.315, Or: 9.17e-5, OL: 0.685 };
const C = (C_KMS * GYR_S) / MPC_KM; // Mpc per Gyr
const hist = scaleHistory(PLANCK, 3, 700);
const eta: number[] = [2 * C * hist.ts[0] / hist.as[0]];
for (let i = 1; i < hist.ts.length; i++) eta.push(eta[i - 1] + (C * (hist.ts[i] - hist.ts[i - 1])) / (0.5 * (hist.as[i] + hist.as[i - 1])));
const interp = (xs: number[], ys: number[], x: number) => { if (x <= xs[0]) return ys[0]; let lo = 0, hi = xs.length - 1; if (x >= xs[hi]) return ys[hi]; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xs[m] <= x) lo = m; else hi = m; } return ys[lo] + ((x - xs[lo]) / (xs[hi] - xs[lo])) * (ys[hi] - ys[lo]); };
const NB = 40;
const LUT = Array.from({ length: NB }, (_, i) => { const opz = 1 + (i / (NB - 1)) * 7; const c = blackbodyLinear(6000 / opz); return `rgb(${c.map((v) => Math.round(255 * linearToSrgb(Math.min(1, v)))).join(',')})`; });
const T0 = 2.6, T_TODAY = 13.79, T_END = 24; // Gyr

export function Universe({ onTime }: { onTime?: (t: number) => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const [, force] = useState(0);
  useEffect(() => {
    const c = cv.current!;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0, H = 0, dpr = 1, gal: { chi: number; c: number; s: number; b: number }[] = [];
    let t = T0, raf = 0, last = performance.now(), visible = true;
    const build = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1); W = c.clientWidth; H = c.clientHeight;
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
      const r = new RNG(1977), n = Math.round(Math.min(14000, Math.max(3500, (W * H) / 85)));
      gal = Array.from({ length: n }, () => ({ chi: 24000 * Math.sqrt(r.next()), c: 2 * Math.PI * r.next(), s: 0.7 + 1.6 * r.next() ** 4, b: 0.5 + 0.5 * r.next() }));
    };
    const draw = () => {
      const g = c.getContext('2d')!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      const a = interp(hist.ts, hist.as, t), en = interp(hist.ts, eta, t);
      const k = (0.62 * Math.max(W, H)) / 9000, cx = W * 0.62, cy = H * 0.42;
      const halo: Path2D[] = [], core: Path2D[] = [], lv = 3;
      for (let i = 0; i < NB * lv; i++) { halo.push(new Path2D()); core.push(new Path2D()); }
      for (const q of gal) {
        if (q.chi >= en) continue;
        const d = a * q.chi * k, X = cx + d * Math.cos(q.c), Y = cy + d * Math.sin(q.c);
        if (X < -8 || X > W + 8 || Y < -8 || Y > H + 8) continue;
        const ae = interp(eta, hist.as, en - q.chi), opz = a / ae;
        const br = q.b * Math.min(1, opz ** -1.2) * Math.min(1, (en - q.chi) / 300);
        if (br < 0.04) continue;
        const bi = Math.max(0, Math.min(NB - 1, Math.round(((opz - 1) / 7) * (NB - 1)))), li = Math.min(lv - 1, Math.floor(br * lv)), j = bi * lv + li;
        const rh = 5 * q.s, rc = 1.4 * q.s;
        halo[j].moveTo(X + rh, Y); halo[j].arc(X, Y, rh, 0, Math.PI * 2);
        core[j].moveTo(X + rc, Y); core[j].arc(X, Y, rc, 0, Math.PI * 2);
      }
      g.globalCompositeOperation = 'lighter';
      for (let bi = 0; bi < NB; bi++) for (let li = 0; li < lv; li++) { const j = bi * lv + li, l = (li + 0.6) / lv; g.fillStyle = LUT[bi]; g.globalAlpha = 0.2 * l; g.fill(halo[j]); g.globalAlpha = 0.95 * l; g.fill(core[j]); }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    };
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (visible) {
        // slow near today so the present universe lingers, then drift on into the future and begin again
        const rate = t < T_TODAY - 2 ? 0.34 : t < T_TODAY + 1.5 ? 0.12 : 0.3;
        t += rate * dt;
        if (t > T_END) t = T0;
        draw(); onTime?.(t);
      }
      raf = requestAnimationFrame(loop);
    };
    build();
    if (reduce) { t = T_TODAY; draw(); onTime?.(t); } else raf = requestAnimationFrame(loop);
    const ro = new ResizeObserver(() => { build(); if (reduce) draw(); });
    ro.observe(c);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(c);
    force(1);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, []);
  return <canvas ref={cv} className="universe-canvas" aria-hidden />;
}

export const UNIVERSE_TODAY = T_TODAY;
