// Computed tomography: the modified Shepp–Logan phantom (Toft 1996), its exact Radon
// transform (analytic line integrals through ellipses), optional Poisson photon noise,
// and filtered back projection.

export interface Ellipse { rho: number; A: number; B: number; x0: number; y0: number; phi: number }
export const SHEPP_LOGAN: Ellipse[] = [
  [1, 0.69, 0.92, 0, 0, 0], [-0.8, 0.6624, 0.874, 0, -0.0184, 0], [-0.2, 0.11, 0.31, 0.22, 0, -18], [-0.2, 0.16, 0.41, -0.22, 0, 18],
  [0.1, 0.21, 0.25, 0, 0.35, 0], [0.1, 0.046, 0.046, 0, 0.1, 0], [0.1, 0.046, 0.046, 0, -0.1, 0], [0.1, 0.046, 0.023, -0.08, -0.605, 0],
  [0.1, 0.023, 0.023, 0, -0.606, 0], [0.1, 0.023, 0.046, 0.06, -0.605, 0],
].map(([rho, A, B, x0, y0, phi]) => ({ rho, A, B, x0, y0, phi: (phi * Math.PI) / 180 }));

export function phantomAt(x: number, y: number, E = SHEPP_LOGAN) {
  let v = 0;
  for (const e of E) {
    const c = Math.cos(e.phi), s = Math.sin(e.phi);
    const u = (x - e.x0) * c + (y - e.y0) * s, w = -(x - e.x0) * s + (y - e.y0) * c;
    if ((u * u) / (e.A * e.A) + (w * w) / (e.B * e.B) <= 1) v += e.rho;
  }
  return v;
}

/** Exact line integral of the phantom along the line x cosθ + y sinθ = t. */
export function radon(t: number, th: number, E = SHEPP_LOGAN) {
  let p = 0;
  for (const e of E) {
    const a2 = e.A * e.A * Math.cos(th - e.phi) ** 2 + e.B * e.B * Math.sin(th - e.phi) ** 2;
    const tt = t - e.x0 * Math.cos(th) - e.y0 * Math.sin(th);
    if (tt * tt < a2) p += (2 * e.rho * e.A * e.B * Math.sqrt(a2 - tt * tt)) / a2;
  }
  return p;
}

/** Discrete ramp (Ram-Lak) kernel, optionally with the Shepp–Logan window, for detector spacing τ. */
export function rampKernel(n: number, tau: number, shepp: boolean) {
  const h = new Float64Array(2 * n + 1);
  for (let k = -n; k <= n; k++) {
    let v: number;
    if (shepp) v = -2 / (Math.PI * Math.PI * tau * tau * (4 * k * k - 1));
    else v = k === 0 ? 1 / (4 * tau * tau) : k % 2 === 0 ? 0 : -1 / (k * k * Math.PI * Math.PI * tau * tau);
    h[k + n] = v;
  }
  return h;
}

export function filterProjection(p: Float64Array, h: Float64Array, tau: number) {
  const n = p.length, m = (h.length - 1) / 2;
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let k = -m; k <= m; k++) { const j = i - k; if (j >= 0 && j < n) s += h[k + m] * p[j]; } out[i] = s * tau; }
  return out;
}

/** Add one filtered projection at angle θ into the image (back projection, linear interpolation). */
export function backProject(img: Float64Array, N: number, q: Float64Array, tMin: number, tau: number, th: number, weight: number) {
  const c = Math.cos(th), s = Math.sin(th);
  for (let j = 0; j < N; j++) {
    const y = 1 - (2 * (j + 0.5)) / N;
    for (let i = 0; i < N; i++) {
      const x = (2 * (i + 0.5)) / N - 1;
      const t = x * c + y * s;
      const f = (t - tMin) / tau;
      const k = Math.floor(f);
      if (k < 0 || k >= q.length - 1) continue;
      const w = f - k;
      img[j * N + i] += weight * (q[k] * (1 - w) + q[k + 1] * w);
    }
  }
}

/** Poisson sample (normal approximation for large means). */
export function poisson(mean: number, rand: () => number) {
  if (mean > 50) { const u = Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand()); return Math.max(0, Math.round(mean + Math.sqrt(mean) * u)); }
  const L = Math.exp(-mean); let k = 0, p = 1; do { k++; p *= rand(); } while (p > L); return k - 1;
}
