// Friedmann–Lemaître–Robertson–Walker cosmology with radiation, matter, curvature and Λ.
// H in km/s/Mpc; times returned in Gyr, distances in Mpc.

export const C_KMS = 299792.458;
// The IAU megaparsec, written to its full defined precision. A double holds about
// 16 significant digits and this has 17, so the nearest double is 1832 km lighter --
// a relative error of 5.9e-17, below one ULP, and the Hubble time is unchanged to
// twelve decimal places. Truncating the literal would make the source a less faithful
// record of the constant actually intended, so the literal stays and the rule yields.
// eslint-disable-next-line no-loss-of-precision
export const MPC_KM = 3.0856775814913673e19;
export const GYR_S = 3.15576e16;

export interface Cosmo { H0: number; Om: number; Or: number; OL: number }
export const Ok = (c: Cosmo) => 1 - c.Om - c.Or - c.OL;
export const E = (c: Cosmo, a: number) => Math.sqrt(c.Or / a ** 4 + c.Om / a ** 3 + Ok(c) / a ** 2 + c.OL);
/** 1/H0 in Gyr. */
export const hubbleTime = (c: Cosmo) => (MPC_KM / c.H0) / GYR_S;

/** Cosmic time at scale factor a (Gyr): t = ∫₀ᵃ da′ / (a′ H(a′)), Simpson on a = u². */
export function age(c: Cosmo, a = 1, n = 4000) {
  // substitute a = u², da = 2u du, integrand 2u / (u² H) = 2 / (u H(u²)) → finite at u → 0 when radiation present
  const f = (u: number) => (u === 0 ? (c.Or > 0 ? (2 * u) / Math.sqrt(c.Or) : 0) : (2 * u) / (u * u * E(c, u * u)));
  const U = Math.sqrt(a);
  let s = f(0) + f(U);
  for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * f((i / n) * U);
  return ((s * U) / (3 * n)) * hubbleTime(c);
}

/** Comoving distance to redshift z (Mpc). */
export function comoving(c: Cosmo, z: number, n = 2000) {
  let s = 0;
  const h = z / n;
  for (let i = 0; i <= n; i++) { const w = i === 0 || i === n ? 1 : i % 2 ? 4 : 2; s += w / E(c, 1 / (1 + i * h)); }
  return ((s * h) / 3) * (C_KMS / c.H0);
}
/** Transverse comoving distance including curvature. */
export function transverse(c: Cosmo, chi: number) {
  const k = Ok(c), DH = C_KMS / c.H0;
  if (Math.abs(k) < 1e-8) return chi;
  const sk = Math.sqrt(Math.abs(k));
  return k > 0 ? (DH / sk) * Math.sinh((sk * chi) / DH) : (DH / sk) * Math.sin((sk * chi) / DH);
}
export const luminosityDistance = (c: Cosmo, z: number) => (1 + z) * transverse(c, comoving(c, z));

/** Tabulate a(t) by integrating da/dt = a H(a) from early times (RK4 in log a for accuracy). */
export function scaleHistory(c: Cosmo, aMax = 3, n = 600) {
  const ts: number[] = [], as: number[] = [];
  const la0 = Math.log(1e-4), la1 = Math.log(aMax);
  // t(a) by quadrature on a grid of a
  for (let i = 0; i <= n; i++) {
    const a = Math.exp(la0 + ((la1 - la0) * i) / n);
    if (E(c, a) ** 2 <= 0) break; // recollapse turning point reached
    as.push(a); ts.push(age(c, a, 400));
  }
  return { ts, as };
}

/** Comoving distance light has travelled since the Big Bang by scale factor a (the particle horizon), Mpc. */
export function particleHorizon(c: Cosmo, a = 1, n = 4000) {
  // ∫₀^a c da' / (a'² H(a')), with a' = u² to tame the early-time behaviour
  const f = (u: number) => { const x = u * u; return (2 * u) / (x * x * E(c, x)); };
  const U = Math.sqrt(a), h = U / n;
  let s = 0;
  for (let i = 0; i <= n; i++) { const u = i === 0 ? 1e-9 : i * h; s += (i === 0 || i === n ? 1 : i % 2 ? 4 : 2) * f(u); }
  return ((C_KMS / c.H0) * s * h) / 3;
}
