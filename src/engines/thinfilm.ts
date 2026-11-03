// Interference in thin films and multilayers by the characteristic-matrix method
// (Born & Wolf §1.6; Macleod, Thin-Film Optical Filters, ch. 2). Non-absorbing, isotropic media,
// ambient and substrate indices ≥ the ambient so that no wave is evanescent.
// Colours: reflected spectrum under a CIE illuminant, through the CIE 1931 observer to sRGB.
import { cmf, xyzToLinearSrgb, planck, type RGB } from '../lib/color';

export interface Layer { n: number; d: number } // d in nm

/** Reflectance and transmittance of a stack for one polarisation. λ in nm, θ0 in radians. */
export function stackRT(n0: number, layers: Layer[], ns: number, lambda: number, theta0: number, pol: 's' | 'p') {
  const s0 = n0 * Math.sin(theta0);
  const eta = (n: number) => { const c = Math.sqrt(1 - (s0 / n) ** 2); return pol === 's' ? n * c : n / c; };
  // M = Π [[cos δ, i sin δ / η], [i η sin δ, cos δ]] as complex 2×2 (re, im pairs)
  let a = 1, ai = 0, b = 0, bi = 0, c = 0, ci = 0, d = 1, di = 0;
  for (const L of layers) {
    const cosT = Math.sqrt(1 - (s0 / L.n) ** 2), del = (2 * Math.PI * L.n * L.d * cosT) / lambda, e = eta(L.n);
    const cs = Math.cos(del), sn = Math.sin(del);
    // multiply current M by layer matrix [[cs, i sn/e], [i e sn, cs]]
    const na = a * cs - bi * e * sn, nai = ai * cs + b * e * sn;
    const nb = -ai * (sn / e) + b * cs, nbi = a * (sn / e) + bi * cs;
    const nc = c * cs - di * e * sn, nci = ci * cs + d * e * sn;
    const nd = -ci * (sn / e) + d * cs, ndi = c * (sn / e) + di * cs;
    a = na; ai = nai; b = nb; bi = nbi; c = nc; ci = nci; d = nd; di = ndi;
  }
  const e0 = eta(n0), es = eta(ns);
  // [B; C] = M [1; ηs]
  const B = a + b * es, Bi = ai + bi * es, C = c + d * es, Ci = ci + di * es;
  const den = (e0 * B + C) ** 2 + (e0 * Bi + Ci) ** 2;
  const R = ((e0 * B - C) ** 2 + (e0 * Bi - Ci) ** 2) / den;
  const T = (4 * e0 * es) / den;
  return { R, T };
}

/** Unpolarised reflectance (mean of s and p). */
export const reflectance = (n0: number, layers: Layer[], ns: number, lambda: number, theta0: number) =>
  0.5 * (stackRT(n0, layers, ns, lambda, theta0, 's').R + stackRT(n0, layers, ns, lambda, theta0, 'p').R);

/** Closed-form Airy reflection amplitude of a single film, for checking the matrix method. */
export function airyR(n0: number, n1: number, n2: number, d: number, lambda: number, theta0: number, pol: 's' | 'p') {
  const s0 = n0 * Math.sin(theta0);
  const cos = (n: number) => Math.sqrt(1 - (s0 / n) ** 2);
  const c0 = cos(n0), c1 = cos(n1), c2 = cos(n2);
  const rr = (na: number, ca: number, nb: number, cb: number) => (pol === 's' ? (na * ca - nb * cb) / (na * ca + nb * cb) : (nb * ca - na * cb) / (nb * ca + na * cb));
  const r01 = rr(n0, c0, n1, c1), r12 = rr(n1, c1, n2, c2), del = (2 * Math.PI * n1 * d * c1) / lambda;
  // r = (r01 + r12 e^{-2iδ}) / (1 + r01 r12 e^{-2iδ})
  const er = Math.cos(2 * del), ei = -Math.sin(2 * del);
  const nr = r01 + r12 * er, ni = r12 * ei, dr = 1 + r01 * r12 * er, dI = r01 * r12 * ei;
  return (nr * nr + ni * ni) / (dr * dr + dI * dI);
}

/** Quarter-wave stack (HL)^N on a substrate, designed for λ0 at normal incidence. */
export const braggStack = (nH: number, nL: number, N: number, lambda0: number): Layer[] =>
  Array.from({ length: 2 * N }, (_, i) => (i % 2 === 0 ? { n: nH, d: lambda0 / (4 * nH) } : { n: nL, d: lambda0 / (4 * nL) }));

// CIE standard illuminant D65, relative spectral power at 10 nm from 380 to 780 nm (CIE 15:2004).
export const D65 = [49.9755, 54.6482, 82.7549, 91.486, 93.4318, 86.6823, 104.865, 117.008, 117.812, 114.861, 115.923, 108.811, 109.354, 107.802, 104.79, 107.689, 104.405, 104.046, 100, 96.3342, 95.788, 88.6856, 90.0062, 89.5991, 87.6987, 83.6992, 83.6992, 80.2146, 80.2477, 82.2778, 78.2842, 69.7213, 71.6091, 74.349, 61.604, 69.8856, 75.087, 63.5927, 46.4182, 66.8054, 63.3828];
export const LAMBDAS = D65.map((_, i) => 380 + 10 * i);
export type Illuminant = 'D65' | 'A';
/** Relative power of the illuminant at λ (nm). A is Planck at 2856 K (CIE illuminant A). */
export const illum = (name: Illuminant, l: number) => (name === 'D65' ? D65[Math.round((l - 380) / 10)] : planck(l * 1e-9, 2856) / planck(560e-9, 2856) * 100);

// XYZ of the D65 white point (CIE 1931 2°), used to calibrate the analytic observer fit.
const WHITE: RGB = [0.95047, 1, 1.08883];
const raw = (spec: (l: number) => number, name: Illuminant): RGB => {
  let X = 0, Y = 0, Z = 0;
  for (const l of LAMBDAS) { const w = illum(name, l) * spec(l), c = cmf(l); X += w * c[0]; Y += w * c[1]; Z += w * c[2]; }
  return [X, Y, Z];
};
const D65raw = raw(() => 1, 'D65');
const CAL: RGB = [WHITE[0] / (D65raw[0] / D65raw[1]), 1, WHITE[2] / (D65raw[2] / D65raw[1])];

/** XYZ of light reflected with spectral reflectance spec(λ) under an illuminant, with Y = 1 for a perfect white under D65. */
export function reflectedXYZ(spec: (l: number) => number, name: Illuminant): RGB {
  const r = raw(spec, name), w = D65raw[1];
  return [(r[0] / w) * CAL[0], r[1] / w, (r[2] / w) * CAL[2]];
}
/** Linear sRGB of the reflected light, scaled by `gain` (reflectances of films are small). Unclamped. */
export const reflectedLinear = (spec: (l: number) => number, name: Illuminant, gain = 1): RGB => xyzToLinearSrgb(reflectedXYZ(spec, name)).map((v) => v * gain) as RGB;
