// Ideal circular membrane of radius a = 1 fixed at its rim: ∂²u/∂t² = c²∇²u.
// Normal modes φ_mn = J_m(j_mn r) {cos mθ, sin mθ}, angular frequency ω_mn = c j_mn.

/** Bessel function of the first kind, integer order, by the trapezoidal rule on Bessel's integral (exponentially convergent). */
export function besselJ(m: number, x: number) {
  const N = 2 * Math.ceil(Math.abs(x) + Math.abs(m)) + 48;
  let s = 0;
  for (let k = 0; k < N; k++) { const t = (2 * Math.PI * k) / N; s += Math.cos(m * t - x * Math.sin(t)); }
  return s / N;
}

/** First `count` positive zeros of J_m, by scanning for sign changes and bisecting. */
export function besselZeros(m: number, count: number) {
  const out: number[] = [];
  let x = m === 0 ? 0.5 : m, f = besselJ(m, x);
  while (out.length < count) {
    const x2 = x + 0.05, f2 = besselJ(m, x2);
    if (f === 0 || f * f2 < 0) {
      let lo = x, hi = x2, flo = f;
      for (let i = 0; i < 60; i++) { const mid = 0.5 * (lo + hi), fm = besselJ(m, mid); if (flo * fm <= 0) hi = mid; else { lo = mid; flo = fm; } }
      out.push(0.5 * (lo + hi));
    }
    x = x2; f = f2;
  }
  return out;
}

export interface Mode { m: number; n: number; j: number; parity: 'c' | 's'; norm: number }
/** All modes with m ≤ M and n ≤ Nn, sorted by frequency. norm = ∫∫ φ² r dr dθ = (π/2)·ε_m·J_{m+1}(j)², ε_0 = 2. */
export function modeSet(M: number, Nn: number): Mode[] {
  const out: Mode[] = [];
  for (let m = 0; m <= M; m++) {
    const zs = besselZeros(m, Nn);
    zs.forEach((j, i) => {
      const norm = (Math.PI / 2) * (m === 0 ? 2 : 1) * besselJ(m + 1, j) ** 2;
      out.push({ m, n: i + 1, j, parity: 'c', norm });
      if (m > 0) out.push({ m, n: i + 1, j, parity: 's', norm });
    });
  }
  return out.sort((a, b) => a.j - b.j || a.m - b.m || (a.parity < b.parity ? -1 : 1));
}

/** Gauss–Legendre nodes and weights on [0, 1]. */
export function gaussLegendre(n: number) {
  const x = new Float64Array(n), w = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let z = Math.cos((Math.PI * (i + 0.75)) / (n + 0.5)), pp = 0;
    for (let it = 0; it < 100; it++) {
      let p1 = 1, p2 = 0;
      for (let k = 1; k <= n; k++) { const p3 = p2; p2 = p1; p1 = ((2 * k - 1) * z * p2 - (k - 1) * p3) / k; }
      pp = (n * (z * p1 - p2)) / (z * z - 1);
      const dz = p1 / pp; z -= dz;
      if (Math.abs(dz) < 1e-16) break;
    }
    x[i] = 0.5 * (1 - z); w[i] = 1 / ((1 - z * z) * pp * pp);
  }
  return { x, w };
}

/**
 * Tabulates mode shapes on a polar grid: `radial: 'gauss'` uses Gauss–Legendre radii (for accurate
 * projections), `'uniform'` uses evenly spaced radii including the rim (for drawing).
 */
export class PolarGrid {
  r: Float64Array; t: Float64Array; w: Float64Array; // w: quadrature weight for r dr dθ
  constructor(public Nr: number, public Nt: number, radial: 'gauss' | 'uniform' = 'gauss') {
    this.t = Float64Array.from({ length: Nt }, (_, k) => (2 * Math.PI * k) / Nt);
    if (radial === 'gauss') { const gl = gaussLegendre(Nr); this.r = gl.x; this.w = Float64Array.from(gl.w, (wi, i) => wi * gl.x[i] * ((2 * Math.PI) / Nt)); }
    else { this.r = Float64Array.from({ length: Nr }, (_, i) => i / (Nr - 1)); this.w = new Float64Array(Nr); }
  }
  shape(md: Mode) {
    const out = new Float64Array(this.Nr * this.Nt), radial = Array.from(this.r, (r) => besselJ(md.m, md.j * r));
    for (let i = 0; i < this.Nr; i++) for (let k = 0; k < this.Nt; k++) out[i * this.Nt + k] = radial[i] * (md.parity === 'c' ? Math.cos(md.m * this.t[k]) : Math.sin(md.m * this.t[k]));
    return out;
  }
  dot(a: Float64Array, b: Float64Array) { let s = 0; for (let i = 0; i < this.Nr; i++) { let q = 0; for (let k = 0; k < this.Nt; k++) q += a[i * this.Nt + k] * b[i * this.Nt + k]; s += q * this.w[i]; } return s; }
}

/** Initial velocity of a soft mallet: a Gaussian of width w centred at (rs, θs). */
export function malletVelocity(g: PolarGrid, rs: number, ts: number, w: number) {
  const out = new Float64Array(g.Nr * g.Nt), xs = rs * Math.cos(ts), ys = rs * Math.sin(ts);
  for (let i = 0; i < g.Nr; i++) for (let k = 0; k < g.Nt; k++) { const x = g.r[i] * Math.cos(g.t[k]), y = g.r[i] * Math.sin(g.t[k]); out[i * g.Nt + k] = Math.exp(-((x - xs) ** 2 + (y - ys) ** 2) / (2 * w * w)); }
  return out;
}

/** Modal amplitudes b_k for u(0) = 0, u̇(0) = v0: u = Σ b_k φ_k sin(ω_k t). */
export function strike(g: PolarGrid, modes: Mode[], shapes: Float64Array[], v0: Float64Array, c = 1) {
  return modes.map((md, k) => g.dot(v0, shapes[k]) / md.norm / (c * md.j));
}
