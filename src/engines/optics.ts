// Wave optics in closed form.

/** sin(x)/x with the limit at 0. */
export const sinc = (x: number) => (Math.abs(x) < 1e-8 ? 1 - (x * x) / 6 : Math.sin(x) / x);

/**
 * Fraunhofer intensity of N identical slits (width a, centre spacing d) under coherent,
 * normally incident plane waves, relative to the central intensity of ONE such slit.
 * I/I₁(0) = sinc²(β) · [sin(Nα)/sin(α)]²,  β = πa sinθ/λ,  α = πd sinθ/λ.
 */
export function slitsIntensity(sinT: number, lambda: number, a: number, d: number, N: number) {
  const beta = (Math.PI * a * sinT) / lambda;
  const env = sinc(beta) ** 2;
  if (N <= 1) return env;
  const alpha = (Math.PI * d * sinT) / lambda;
  const s = Math.sin(alpha);
  // at principal maxima sin(Nα)/sin(α) → ±N
  const af = Math.abs(s) < 1e-9 ? N * N : (Math.sin(N * alpha) / s) ** 2;
  return env * af;
}

/** Fresnel number of an aperture of full width D at distance L. Far field needs F ≪ 1. */
export const fresnelNumber = (D: number, lambda: number, L: number) => (D * D) / (lambda * L);

// ---------- thin films ----------
type C = [number, number];
const cmul = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const cadd = (a: C, b: C): C => [a[0] + b[0], a[1] + b[1]];
const cdiv = (a: C, b: C): C => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
const cexp = (phi: number): C => [Math.cos(phi), Math.sin(phi)];

/**
 * Reflectance of a single homogeneous film (index n1, thickness t) between media n0 and n2,
 * at incidence angle th0 (radians) from medium n0, including all multiple reflections
 * (Airy summation). Unpolarised light: mean of s and p. Lossless, non-magnetic media.
 */
export function filmReflectance(lambda: number, t: number, n0: number, n1: number, n2: number, th0: number) {
  const s0 = n0 * Math.sin(th0);
  const c0 = Math.cos(th0);
  const c1 = Math.sqrt(Math.max(0, 1 - (s0 / n1) ** 2));
  const c2sq = 1 - (s0 / n2) ** 2;
  if (c2sq < 0) return 1; // total internal reflection at the back face (n2 < n0 sin θ0)
  const c2 = Math.sqrt(c2sq);
  const rs01 = (n0 * c0 - n1 * c1) / (n0 * c0 + n1 * c1);
  const rs12 = (n1 * c1 - n2 * c2) / (n1 * c1 + n2 * c2);
  const rp01 = (n1 * c0 - n0 * c1) / (n1 * c0 + n0 * c1);
  const rp12 = (n2 * c1 - n1 * c2) / (n2 * c1 + n1 * c2);
  const delta = (2 * Math.PI * n1 * t * c1) / lambda;
  const e = cexp(2 * delta);
  const R = (r01: number, r12: number) => {
    const num = cadd([r01, 0], cmul([r12, 0], e));
    const den = cadd([1, 0], cmul([r01 * r12, 0], e));
    const r = cdiv(num, den);
    return r[0] * r[0] + r[1] * r[1];
  };
  return 0.5 * (R(rs01, rs12) + R(rp01, rp12));
}

/** Wavelength samples (nm) for spectral integration across the visible range. */
export const VIS = Array.from({ length: 81 }, (_, i) => 380 + i * 5);
