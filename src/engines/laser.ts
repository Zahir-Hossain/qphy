// Single-mode four-level laser rate equations (Statz & deMars 1960; Siegman, Lasers, ch. 24–26),
// in normalised form. Time s = t/τ (upper-level lifetime), inversion n = N/N_th, photons Φ = Bτq.
//   dn/ds = r − n − nΦ
//   dΦ/ds = κ (n − g) Φ + κ β n        g = cavity loss relative to its low-loss value (Q-switch)
// κ = τ/τ_c is the ratio of upper-level lifetime to photon lifetime; β the spontaneous fraction.
// Integrated in (n, ln Φ) with an adaptive Dormand–Prince 5(4) method, because Φ spans many decades.

export interface LaserP { r: number; kappa: number; beta: number }
type Y = [number, number];

const rhs = (p: LaserP, g: number, r: number) => (y: Y): Y => {
  const [n, L] = y, F = Math.exp(L);
  return [r - n - n * F, p.kappa * (n - g) + p.kappa * p.beta * n * Math.exp(-L)];
};

// Dormand–Prince coefficients
const A = [[], [1 / 5], [3 / 40, 9 / 40], [44 / 45, -56 / 15, 32 / 9], [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729], [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656], [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84]];
const B5 = [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84, 0];
const B4 = [5179 / 57600, 0, 7571 / 16695, 393 / 640, -92097 / 339200, 187 / 2100, 1 / 40];

export class Laser {
  n: number; L: number; s = 0; h = 1e-4;
  constructor(public p: LaserP, n0 = 0, phi0 = 1e-12) { this.n = n0; this.L = Math.log(phi0); }
  get phi() { return Math.exp(this.L); }
  /** Advance to time s + ds with relative tolerance tol. g: loss factor, r: pump (defaults to p.r). Calls `sample` at every accepted step. */
  advance(ds: number, g = 1, r = this.p.r, tol = 1e-9, sample?: (s: number, n: number, phi: number) => void) {
    if (g > 100 * Math.max(1, r, this.n)) return this.blocked(ds, g, r, sample);
    const f = rhs(this.p, g, r), end = this.s + ds;
    let y: Y = [this.n, this.L];
    const maxH = ds / 4;
    let guard = 0;
    while (this.s < end - 1e-15 && guard++ < 2e6) {
      const h = Math.min(this.h, end - this.s, maxH);
      const k: Y[] = [];
      for (let i = 0; i < 7; i++) {
        const yi: Y = [y[0], y[1]];
        for (let j = 0; j < i; j++) { yi[0] += h * A[i][j] * k[j][0]; yi[1] += h * A[i][j] * k[j][1]; }
        k.push(f(yi));
      }
      const y5: Y = [y[0], y[1]], y4: Y = [y[0], y[1]];
      for (let i = 0; i < 7; i++) { y5[0] += h * B5[i] * k[i][0]; y5[1] += h * B5[i] * k[i][1]; y4[0] += h * B4[i] * k[i][0]; y4[1] += h * B4[i] * k[i][1]; }
      // error on n relative to its scale and on ln Φ absolutely (a relative error on Φ)
      const e0 = Math.max(Math.abs(y5[0] - y4[0]) / (tol * (Math.abs(y5[0]) + 1e-3)), Math.abs(y5[1] - y4[1]) / tol);
      const err = Number.isFinite(e0) ? e0 : 1e10; // an overflowing trial step is simply rejected
      if (err <= 1 || h < 1e-14) {
        y = y5; this.s += h;
        sample?.(this.s, y[0], Math.exp(y[1]));
        this.h = h * Math.min(5, Math.max(0.2, 0.9 * Math.pow(err || 1e-10, -0.2)));
      } else this.h = h * Math.max(0.1, 0.9 * Math.pow(err, -0.25));
    }
    this.n = y[0]; this.L = y[1];
  }
  /** Blocked cavity (g ≫ n): photons follow the inversion adiabatically, Φ = βn/(g − n), and dn/ds = r − n − nΦ ≈ r − n, exact to O(β/g). */
  blocked(ds: number, g: number, r: number, sample?: (s: number, n: number, phi: number) => void) {
    const n0 = this.n, s0 = this.s;
    for (let i = 1; i <= 64; i++) { const t = (ds * i) / 64, n = r + (n0 - r) * Math.exp(-t); sample?.(s0 + t, n, (this.p.beta * n) / (g - n)); }
    this.n = r + (n0 - r) * Math.exp(-ds); this.s = s0 + ds; this.L = Math.log((this.p.beta * this.n) / (g - this.n));
  }
}

/** Linearised relaxation oscillation about the steady state (β → 0): angular frequency and decay rate, in units of 1/τ. */
export function relaxation(r: number, kappa: number) {
  const w2 = kappa * (r - 1) - (r * r) / 4;
  return { omega: Math.sqrt(Math.max(0, w2)), gamma: r / 2 };
}
/** Steady state above threshold with spontaneous seeding: n = g − βn/Φ… solved exactly from the two equations. */
export function steady(p: LaserP, g = 1) {
  // r − n − nΦ = 0 and (n − g)Φ + βn = 0  →  n(Φ) = r/(1 + Φ); (r/(1+Φ) − g)Φ + βr/(1+Φ) = 0
  // → gΦ² + (g − r)Φ − βr = 0
  const a = g, b = g - p.r, c = -p.beta * p.r;
  const phi = (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
  return { phi, n: p.r / (1 + phi) };
}
/** Giant-pulse (Q-switch) results for an initial inversion n_i above threshold (Wagner & Lengyel 1963), pump and decay neglected. */
export function qswitch(ni: number, kappa: number) {
  // final inversion: ni − nf = ln(ni/nf), solved by Newton on nf in (0, 1)
  let nf = ni * Math.exp(-ni);
  for (let i = 0; i < 100; i++) { const F = ni - nf - Math.log(ni / nf), dF = -1 + 1 / nf; const d = F / dF; nf -= d; if (nf <= 0) nf = 1e-300; if (Math.abs(d) < 1e-15) break; }
  return { peak: kappa * (ni - 1 - Math.log(ni)), nf, efficiency: (ni - nf) / ni };
}
