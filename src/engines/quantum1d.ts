// Time-dependent Schrödinger equation in one dimension for an electron.
// Units: x in nm, t in fs, energy in eV. ħ = 0.6582119569 eV fs, ħ²/2mₑ = 0.0380998 eV nm².
// Crank–Nicolson (Cayley form): unitary and second-order accurate in time.
// Optional complex absorbing potential −iW(x) near the edges removes outgoing probability
// deliberately; that loss is tracked separately from numerical error.

export const HBAR = 0.6582119569; // eV fs
export const ALPHA = 0.0380998212; // ħ²/(2 mₑ) in eV nm²

export class Schrodinger1D {
  N: number; L: number; dx: number; dt: number;
  x: Float64Array; V: Float64Array; W: Float64Array;
  re: Float64Array; im: Float64Array;
  t = 0;
  absorbed = { left: 0, right: 0 };
  // work arrays
  private cr: Float64Array; private ci: Float64Array; private dr: Float64Array; private di: Float64Array;

  constructor(N: number, L: number, dt: number) {
    this.N = N; this.L = L; this.dx = L / (N - 1); this.dt = dt;
    this.x = new Float64Array(N); for (let i = 0; i < N; i++) this.x[i] = i * this.dx;
    this.V = new Float64Array(N); this.W = new Float64Array(N);
    this.re = new Float64Array(N); this.im = new Float64Array(N);
    this.cr = new Float64Array(N); this.ci = new Float64Array(N); this.dr = new Float64Array(N); this.di = new Float64Array(N);
  }

  /** Quadratic absorbing layers of width w (nm) and strength Wmax (eV) at both edges. */
  setAbsorber(on: boolean, w = 6, Wmax = 1.2) {
    for (let i = 0; i < this.N; i++) {
      const d = Math.min(this.x[i], this.L - this.x[i]);
      this.W[i] = on && d < w ? Wmax * ((w - d) / w) ** 2 : 0;
    }
  }

  /** Gaussian packet centred at x0 with width σ and mean wavenumber k0, normalised. */
  gaussian(x0: number, sigma: number, k0: number) {
    let n = 0;
    for (let i = 0; i < this.N; i++) {
      const u = (this.x[i] - x0) / sigma;
      const a = Math.exp(-0.25 * u * u);
      this.re[i] = a * Math.cos(k0 * this.x[i]);
      this.im[i] = a * Math.sin(k0 * this.x[i]);
      n += a * a;
    }
    const s = 1 / Math.sqrt(n * this.dx);
    for (let i = 0; i < this.N; i++) { this.re[i] *= s; this.im[i] *= s; }
    this.re[0] = this.im[0] = this.re[this.N - 1] = this.im[this.N - 1] = 0;
    this.t = 0; this.absorbed = { left: 0, right: 0 };
  }

  norm() { let s = 0; for (let i = 0; i < this.N; i++) s += this.re[i] ** 2 + this.im[i] ** 2; return s * this.dx; }

  /** One Crank–Nicolson step with ψ = 0 at both ends. */
  step() {
    const { N, dx, dt, V, W, re, im } = this;
    const b = dt / (2 * HBAR);
    const off = (ALPHA / (dx * dx)) * b; // magnitude of the off-diagonal (imaginary)
    const dloss = (2 * dt) / HBAR;
    let lossL = 0, lossR = 0;
    for (let i = 0; i < N; i++) { const p = (re[i] ** 2 + im[i] ** 2) * W[i] * dx * dloss; if (i < N / 2) lossL += p; else lossR += p; }
    // right-hand side d = B ψ, B = 1 − ib(H − iW): diag 1 − bW − ib(2α/dx² + V), off +i·off
    const dr = this.dr, di = this.di;
    for (let i = 1; i < N - 1; i++) {
      const hd = 2 * (ALPHA / (dx * dx)) + V[i];
      const ar = 1 - b * W[i], ai = -b * hd;
      // diag·ψ
      let r = ar * re[i] - ai * im[i], m = ar * im[i] + ai * re[i];
      // off-diagonals: (i·off)·(ψ_{i-1}+ψ_{i+1})
      const sr = re[i - 1] + re[i + 1], si = im[i - 1] + im[i + 1];
      r += -off * si; m += off * sr;
      dr[i] = r; di[i] = m;
    }
    // solve A ψ' = d, A: diag 1 + bW + ib(2α/dx² + V), off −i·off (Thomas algorithm, complex)
    const cr = this.cr, ci = this.ci; // modified super-diagonal
    // super-diagonal value u = −i·off  (0, −off)
    let prevCr = 0, prevCi = 0, prevDr = 0, prevDi = 0;
    for (let i = 1; i < N - 1; i++) {
      const hd = 2 * (ALPHA / (dx * dx)) + V[i];
      // m = diag − l·c'_{i−1}, l = −i·off = (0, −off)
      const lr = 0, li = -off;
      const mr = 1 + b * W[i] - (lr * prevCr - li * prevCi);
      const mi = b * hd - (lr * prevCi + li * prevCr);
      const den = mr * mr + mi * mi;
      // c'_i = u / m, u = (0, −off)
      const ur = 0, ui = -off;
      cr[i] = (ur * mr + ui * mi) / den; ci[i] = (ui * mr - ur * mi) / den;
      // d'_i = (d_i − l·d'_{i−1}) / m
      const nr = dr[i] - (lr * prevDr - li * prevDi), ni = di[i] - (lr * prevDi + li * prevDr);
      dr[i] = (nr * mr + ni * mi) / den; di[i] = (ni * mr - nr * mi) / den;
      prevCr = cr[i]; prevCi = ci[i]; prevDr = dr[i]; prevDi = di[i];
      void mr; void mi;
    }
    re[N - 2] = dr[N - 2]; im[N - 2] = di[N - 2];
    for (let i = N - 3; i >= 1; i--) {
      re[i] = dr[i] - (cr[i] * re[i + 1] - ci[i] * im[i + 1]);
      im[i] = di[i] - (cr[i] * im[i + 1] + ci[i] * re[i + 1]);
    }
    re[0] = im[0] = re[N - 1] = im[N - 1] = 0;
    this.absorbed.left += lossL; this.absorbed.right += lossR;
    this.t += dt;
  }

  /** ⟨x⟩, σx, ⟨E⟩ = ⟨ψ|H|ψ⟩ (real part) over the grid. */
  moments() {
    const { N, dx, re, im, V, x } = this;
    let n = 0, mx = 0, mx2 = 0, E = 0;
    for (let i = 1; i < N - 1; i++) {
      const p = re[i] ** 2 + im[i] ** 2;
      n += p; mx += p * x[i]; mx2 += p * x[i] * x[i];
      const lr = (re[i + 1] - 2 * re[i] + re[i - 1]) / (dx * dx), li = (im[i + 1] - 2 * im[i] + im[i - 1]) / (dx * dx);
      E += re[i] * (-ALPHA * lr + V[i] * re[i]) + im[i] * (-ALPHA * li + V[i] * im[i]);
    }
    const mean = mx / n;
    return { norm: n * dx, x: mean, sx: Math.sqrt(Math.max(0, mx2 / n - mean * mean)), E: E / n };
  }

  /** Probability in [a, b) (nm). */
  prob(a: number, b: number) { let s = 0; for (let i = 0; i < this.N; i++) if (this.x[i] >= a && this.x[i] < b) s += this.re[i] ** 2 + this.im[i] ** 2; return s * this.dx; }
}

/** Plane-wave transmission through a rectangular barrier of height V0 (eV), width a (nm). */
export function barrierT(E: number, V0: number, a: number) {
  if (E <= 0) return 0;
  if (Math.abs(E - V0) < 1e-9) return 1 / (1 + (V0 * a * a) / (4 * ALPHA)); // limit E → V0
  if (E < V0) {
    const kap = Math.sqrt((V0 - E) / ALPHA);
    const s = Math.sinh(kap * a);
    return 1 / (1 + (V0 * V0 * s * s) / (4 * E * (V0 - E)));
  }
  const kp = Math.sqrt((E - V0) / ALPHA);
  const s = Math.sin(kp * a);
  return 1 / (1 + (V0 * V0 * s * s) / (4 * E * (E - V0)));
}

/** Transmission of a Gaussian packet: plane-wave T averaged over its momentum distribution. */
export function packetT(k0: number, sigmaX: number, V0: number, a: number) {
  const sk = 1 / (2 * sigmaX); // momentum spread of |φ(k)|²
  let num = 0, den = 0;
  for (let i = -400; i <= 400; i++) {
    const k = k0 + (i / 100) * sk;
    if (k <= 0) continue; // left-moving components never reach the barrier from the left
    const w = Math.exp(-0.5 * ((k - k0) / sk) ** 2);
    num += w * barrierT(ALPHA * k * k, V0, a);
    den += w;
  }
  return num / den;
}

// ---------- transfer matrix for piecewise-constant potentials ----------
type Cx = [number, number];
const cm = (a: Cx, b: Cx): Cx => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const ca = (a: Cx, b: Cx): Cx => [a[0] + b[0], a[1] + b[1]];
const cd = (a: Cx, b: Cx): Cx => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
const cexp = (z: Cx): Cx => { const e = Math.exp(z[0]); return [e * Math.cos(z[1]), e * Math.sin(z[1])]; };
const kOf = (E: number, V: number): Cx => (E >= V ? [Math.sqrt((E - V) / ALPHA), 0] : [0, Math.sqrt((V - E) / ALPHA)]);

export interface Seg { x0: number; x1: number; V: number }

/**
 * Exact plane-wave transmission probability for energy E through a piecewise-constant
 * potential: V = 0 outside, segments in order. Flux-normalised: T = (k_out/k_in)|t|².
 */
export function transferT(E: number, segs: Seg[], Vright = 0) {
  if (E <= 0 || E <= Vright) return 0;
  const regions: { V: number; x: number }[] = []; // interface positions with the potential to their right
  let Vcur = 0;
  for (const s of segs) {
    regions.push({ V: s.V, x: s.x0 });
    regions.push({ V: 0, x: s.x1 });
  }
  if (Vright !== 0) regions.push({ V: Vright, x: segs.length ? segs[segs.length - 1].x1 + 1e-6 : 30 });
  let M: [Cx, Cx, Cx, Cx] = [[1, 0], [0, 0], [0, 0], [1, 0]];
  for (const r of regions) {
    const k1 = kOf(E + 1e-12, Vcur), k2 = kOf(E + 1e-12, r.V);
    const q = cd(k1, k2);
    const x = r.x;
    const e1p = cexp(cm([0, 1], [k1[0] * x, k1[1] * x])), e1m = cexp(cm([0, -1], [k1[0] * x, k1[1] * x]));
    const e2p = cexp(cm([0, 1], [k2[0] * x, k2[1] * x])), e2m = cexp(cm([0, -1], [k2[0] * x, k2[1] * x]));
    const half: Cx = [0.5, 0];
    const onePlus = ca([1, 0], q), oneMinus = ca([1, 0], [-q[0], -q[1]]);
    // interface matrix S: [A2,B2] = S [A1,B1]
    const s11 = cm(cm(half, e2m), cm(onePlus, e1p));
    const s12 = cm(cm(half, e2m), cm(oneMinus, e1m));
    const s21 = cm(cm(half, e2p), cm(oneMinus, e1p));
    const s22 = cm(cm(half, e2p), cm(onePlus, e1m));
    M = [ca(cm(s11, M[0]), cm(s12, M[2])), ca(cm(s11, M[1]), cm(s12, M[3])), ca(cm(s21, M[0]), cm(s22, M[2])), ca(cm(s21, M[1]), cm(s22, M[3]))];
    Vcur = r.V;
  }
  // incoming A0 = 1, outgoing only on the right: B_N = 0 → B0 = −M21/M22, A_N = M11 + M12·B0
  const B0 = cd([-M[2][0], -M[2][1]], M[3]);
  const AN = ca(M[0], cm(M[1], B0));
  const kin = Math.sqrt(E / ALPHA), kout = Math.sqrt((E - Vright) / ALPHA);
  return (kout / kin) * (AN[0] * AN[0] + AN[1] * AN[1]);
}

/** Packet transmission from the transfer matrix, averaged over |φ(k)|² (right-moving part). */
export function packetTransfer(k0: number, sigmaX: number, segs: Seg[], Vright = 0) {
  const sk = 1 / (2 * sigmaX);
  let num = 0, den = 0;
  for (let i = -400; i <= 400; i++) {
    const k = k0 + (i / 100) * sk;
    if (k <= 0) continue;
    const w = Math.exp(-0.5 * ((k - k0) / sk) ** 2);
    num += w * transferT(ALPHA * k * k, segs, Vright);
    den += w;
  }
  return den > 0 ? num / den : NaN;
}
