// Hydrogen atom bound states (non-relativistic, infinite nuclear mass for the wavefunctions).
// ψ_nlm = R_nl(r) Y_lm(θ, φ) with real spherical harmonics; r in units of the Bohr radius a0.

export const A0_PM = 52.9177210903; // Bohr radius in pm
export const RH = 1.09677583e7; // Rydberg constant for hydrogen (reduced mass), m⁻¹
export const RY_EV = 13.605693122994; // Rydberg energy, eV (infinite mass)

const fact = (n: number) => { let f = 1; for (let i = 2; i <= n; i++) f *= i; return f; };

/** Generalised Laguerre polynomial L_k^α(x) by recurrence. */
export function laguerre(k: number, a: number, x: number) {
  if (k === 0) return 1;
  let l0 = 1, l1 = 1 + a - x;
  for (let i = 1; i < k; i++) { const l2 = ((2 * i + 1 + a - x) * l1 - (i + a) * l0) / (i + 1); l0 = l1; l1 = l2; }
  return l1;
}
/** Associated Legendre P_l^m(x), m ≥ 0, without the Condon–Shortley phase. */
export function legendre(l: number, m: number, x: number) {
  let pmm = 1;
  const s = Math.sqrt(Math.max(0, 1 - x * x));
  for (let i = 1; i <= m; i++) pmm *= (2 * i - 1) * s;
  if (l === m) return pmm;
  let pm1 = x * (2 * m + 1) * pmm;
  if (l === m + 1) return pm1;
  let pl = 0;
  for (let ll = m + 2; ll <= l; ll++) { pl = ((2 * ll - 1) * x * pm1 - (ll + m - 1) * pmm) / (ll - m); pmm = pm1; pm1 = pl; }
  return pl;
}
/** Radial function R_nl(r), r in a0, normalised so ∫ R² r² dr = 1. */
export function radial(n: number, l: number, r: number) {
  const rho = (2 * r) / n;
  const norm = Math.sqrt(Math.pow(2 / n, 3) * fact(n - l - 1) / (2 * n * fact(n + l)));
  return norm * Math.exp(-rho / 2) * Math.pow(rho, l) * laguerre(n - l - 1, 2 * l + 1, rho);
}
/** Real spherical harmonic: m > 0 cos-type, m < 0 sin-type, orthonormal on the sphere. */
export function realY(l: number, m: number, theta: number, phi: number) {
  const am = Math.abs(m);
  const N = Math.sqrt(((2 * l + 1) / (4 * Math.PI)) * (fact(l - am) / fact(l + am)));
  const P = legendre(l, am, Math.cos(theta));
  if (m === 0) return N * P;
  return Math.SQRT2 * N * P * (m > 0 ? Math.cos(am * phi) : Math.sin(am * phi));
}
export const energyEV = (n: number) => -RY_EV / (n * n);
export const meanR = (n: number, l: number) => 0.5 * (3 * n * n - l * (l + 1));
/** Vacuum wavelength (nm) of the transition n2 → n1 using the reduced-mass Rydberg constant. */
export const lineNm = (n1: number, n2: number) => 1e9 / (RH * (1 / (n1 * n1) - 1 / (n2 * n2)));
