// Kronig–Penney model: an electron in a 1D periodic array of square barriers.
// Wells of width w (V = 0) alternate with barriers of width b and height V0; period a = w + b.
// Units: nm and eV, with ħ²/2mₑ = ALPHA. Bloch's theorem gives the exact condition
//   cos(ka) = f(E)
// and energies with |f(E)| ≤ 1 form the allowed bands.

import { ALPHA } from './quantum1d';

export function kpF(E: number, V0: number, w: number, b: number) {
  const al = Math.sqrt(Math.max(E, 1e-12) / ALPHA);
  if (E < V0) {
    const be = Math.sqrt((V0 - E) / ALPHA);
    return Math.cos(al * w) * Math.cosh(be * b) + ((be * be - al * al) / (2 * al * be)) * Math.sin(al * w) * Math.sinh(be * b);
  }
  if (Math.abs(E - V0) < 1e-9) return Math.cos(al * w) - (al * b / 2) * Math.sin(al * w);
  const ga = Math.sqrt((E - V0) / ALPHA);
  return Math.cos(al * w) * Math.cos(ga * b) - ((al * al + ga * ga) / (2 * al * ga)) * Math.sin(al * w) * Math.sin(ga * b);
}

/** Allowed energy intervals up to Emax, found by scanning f(E) and refining edges by bisection. */
export function bandEdges(V0: number, w: number, b: number, Emax: number, n = 20000) {
  const bands: [number, number][] = [];
  const inside = (E: number) => Math.abs(kpF(E, V0, w, b)) <= 1;
  const refine = (lo: number, hi: number) => { for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (inside(m) === inside(lo)) lo = m; else hi = m; } return (lo + hi) / 2; };
  let prev = inside(1e-6), start = prev ? 1e-6 : NaN;
  let Eprev = 1e-6;
  for (let i = 1; i <= n; i++) {
    const E = (i / n) * Emax;
    const cur = inside(E);
    if (cur !== prev) {
      const edge = refine(Eprev, E);
      if (cur) start = edge; else bands.push([start, edge]);
      prev = cur;
    }
    Eprev = E;
  }
  if (prev) bands.push([start, Emax]);
  return bands;
}

/** k(E) in [0, π/a] within a band (NaN in a gap). */
export function kOfE(E: number, V0: number, w: number, b: number) {
  const f = kpF(E, V0, w, b);
  return Math.abs(f) <= 1 ? Math.acos(f) / (w + b) : NaN;
}
