// Null geodesics of the Schwarzschild metric, G = c = 1, mass M = 1 (lengths in units of M).
// In the orbital plane, with u = 1/r:  d²u/dφ² = −u + 3Mu²,
// and (du/dφ)² = 1/b² − u²(1 − 2Mu) fixes the start from the impact parameter b.

export const M = 1;
export const B_CRIT = 3 * Math.sqrt(3) * M; // critical impact parameter (shadow edge)
export const R_PHOTON = 3 * M;
export const R_ISCO = 6 * M;

/** Impact parameter of a ray leaving a static observer at radius r at angle α from the outward radial direction. */
export const impactFromAngle = (r: number, alpha: number) => (r * Math.sin(alpha)) / Math.sqrt(1 - (2 * M) / r);

export interface Ray { outcome: 'captured' | 'escaped' | 'maxsteps'; phi: number; path: number[] } // path: [r, φ] pairs

/** Trace an incoming ray from radius r0 with impact parameter b (RK4 in φ). */
export function traceRay(r0: number, b: number, h = 0.002, maxPhi = 12 * Math.PI): Ray {
  let u = 1 / r0;
  const disc = 1 / (b * b) - u * u * (1 - 2 * M * u);
  let w = Math.sqrt(Math.max(0, disc)); // moving inward: u = 1/r increases
  let phi = 0;
  const path = [r0, 0];
  const f = (uu: number) => -uu + 3 * M * uu * uu;
  let k = 0;
  while (phi < maxPhi) {
    const uPrev = u;
    const k1u = w, k1w = f(u);
    const k2u = w + 0.5 * h * k1w, k2w = f(u + 0.5 * h * k1u);
    const k3u = w + 0.5 * h * k2w, k3w = f(u + 0.5 * h * k2u);
    const k4u = w + h * k3w, k4w = f(u + h * k3u);
    u += (h / 6) * (k1u + 2 * k2u + 2 * k3u + k4u);
    w += (h / 6) * (k1w + 2 * k2w + 2 * k3w + k4w);
    phi += h;
    if (++k % 10 === 0) path.push(1 / Math.max(u, 1e-9), phi);
    if (u >= 1 / (2 * M)) { path.push(2 * M, phi); return { outcome: 'captured', phi, path }; }
    if (u <= 0) { const frac = uPrev / (uPrev - u); return { outcome: 'escaped', phi: phi - h + frac * h, path }; }
  }
  return { outcome: 'maxsteps', phi, path };
}

/** Total deflection of a ray coming from infinity with impact parameter b > b_crit. */
export function deflection(b: number) {
  // start far away: u0 small, integrate until u returns to 0
  const r0 = 1e5;
  const ray = traceRay(r0, b, 0.0005);
  if (ray.outcome !== 'escaped') return NaN;
  // a straight line from a point at r0, past periapsis, out to infinity sweeps π − asin(b/r0);
  // the excess is the bending (the part accumulated between infinity and r0 is of order M/r0)
  return ray.phi - (Math.PI - Math.asin(b / r0));
}

/** Observed / emitted frequency for light from a thin disk on circular geodesics. */
export function diskRedshift(r: number, Lz: number) {
  const omega = Math.sqrt(M / (r * r * r));
  const ut = 1 / Math.sqrt(1 - (3 * M) / r);
  return 1 / (ut * (1 - omega * Lz));
}
