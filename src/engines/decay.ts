// Radioactive decay of a parent, optionally feeding an unstable daughter, A → B → (stable).
// Monte Carlo: each nucleus decays in a step Δt with probability 1 − e^{−λΔt}.
// Exact expectation (Bateman 1910): N_A = N₀e^{−λ_A t},  N_B = N₀ λ_A/(λ_B − λ_A) (e^{−λ_A t} − e^{−λ_B t}).
import { RNG } from './ising';

export interface Chain { A: string; B: string | null; hA: number; hB: number; unit: string }
export function chainOf(p: { chain: string; hA: number; hB: number }): Chain {
  switch (p.chain) {
    case 'i131': return { A: 'I-131', B: null, hA: 8.0252, hB: Infinity, unit: 'd' };
    case 'mo99': return { A: 'Mo-99', B: 'Tc-99m', hA: 65.976, hB: 6.0072, unit: 'h' };
    case 'c14': return { A: 'C-14', B: null, hA: 5700, hB: Infinity, unit: 'y' };
    default: return { A: 'Parent', B: 'Daughter', hA: p.hA, hB: p.hB, unit: 'units' };
  }
}

export function bateman(N0: number, lA: number, lB: number, t: number, hasB: boolean) {
  const A = N0 * Math.exp(-lA * t);
  if (!hasB) return { A, B: 0 };
  const B = Math.abs(lB - lA) < 1e-12 * lA ? N0 * lA * t * Math.exp(-lA * t) : ((N0 * lA) / (lB - lA)) * (Math.exp(-lA * t) - Math.exp(-lB * t));
  return { A, B };
}

/** States: 0 parent, 1 daughter, 2 stable. */
export class DecayMC {
  N: number; s: Uint8Array; flash: Float32Array; t = 0; rng: RNG;
  constructor(N: number, seed: number) { this.N = N; this.s = new Uint8Array(N); this.flash = new Float32Array(N); this.rng = new RNG(seed); }
  step(dt: number, lA: number, lB: number, hasB: boolean) {
    const pA = 1 - Math.exp(-lA * dt), pB = 1 - Math.exp(-lB * dt);
    const { s, flash, rng, N } = this;
    let nA = 0, nB = 0, dec = 0;
    for (let i = 0; i < N; i++) {
      const v = s[i];
      if (v === 0 && rng.next() < pA) { s[i] = hasB ? 1 : 2; flash[i] = 1; dec++; }
      else if (v === 1 && rng.next() < pB) { s[i] = 2; flash[i] = 1; dec++; }
      if (s[i] === 0) nA++; else if (s[i] === 1) nB++;
    }
    this.t += dt;
    return { nA, nB, dec };
  }
}

/** Least-squares fit of ln N_A against t over samples with more than minCount nuclei; returns the half-life. */
export function fitHalfLife(t: ArrayLike<number>, a: ArrayLike<number>, minCount = 10) {
  let sx = 0, sy = 0, sxx = 0, sxy = 0, n = 0;
  for (let i = 0; i < t.length; i++) if (a[i] > minCount) { const y = Math.log(a[i]); sx += t[i]; sy += y; sxx += t[i] * t[i]; sxy += t[i] * y; n++; }
  if (n < 20) return NaN;
  const slope = (n * sxy - sx * sy) / (n * sxx - sx * sx);
  return -Math.LN2 / slope;
}
