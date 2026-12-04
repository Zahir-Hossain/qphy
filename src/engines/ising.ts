// Two-dimensional Ising model on an L×L square lattice with periodic boundaries.
// H = −J Σ⟨ij⟩ sᵢsⱼ − h Σ sᵢ, with J = k_B = 1 (temperature in units of J/k_B).
// Metropolis single-spin updates, or Wolff cluster updates (h = 0 only).

export const TC = 2 / Math.log(1 + Math.SQRT2); // Onsager critical temperature ≈ 2.269185

/** Onsager–Yang spontaneous magnetisation per spin for T < Tc (h = 0, infinite lattice). */
export const onsagerM = (T: number) => (T >= TC ? 0 : Math.pow(1 - Math.pow(Math.sinh(2 / T), -4), 1 / 8));

/** Complete elliptic integral of the first kind K(k) by the arithmetic–geometric mean. */
export function ellipK(k: number) { let a = 1, b = Math.sqrt(1 - k * k); for (let i = 0; i < 40 && Math.abs(a - b) > 1e-16; i++) [a, b] = [(a + b) / 2, Math.sqrt(a * b)]; return Math.PI / (2 * a); }
/** Onsager's exact internal energy per spin of the infinite square lattice (h = 0). */
export function onsagerU(T: number) {
  const K = 1 / T, kap = (2 * Math.sinh(2 * K)) / Math.cosh(2 * K) ** 2;
  if (Math.abs(kap - 1) < 1e-12) return -Math.SQRT2;
  return -(1 / Math.tanh(2 * K)) * (1 + (2 / Math.PI) * (2 * Math.tanh(2 * K) ** 2 - 1) * ellipK(kap));
}

/**
 * xoshiro128** (Blackman & Vigna 2018), seeded through splitmix32, 32-bit output.
 * Seedable so that every Monte Carlo run in QPhy is reproducible.
 */
export class RNG {
  private s = new Uint32Array(4);
  constructor(seed = 12345) {
    let a = seed | 0;
    const sm = () => { a = (a + 0x9e3779b9) | 0; let t = a ^ (a >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return (t ^ (t >>> 15)) >>> 0; };
    for (let i = 0; i < 4; i++) this.s[i] = sm();
    if (!(this.s[0] | this.s[1] | this.s[2] | this.s[3])) this.s[0] = 1;
  }
  /** Uniform on [0, 1). */
  next() {
    const s = this.s;
    const x = Math.imul(s[1], 5), r = Math.imul((x << 7) | (x >>> 25), 9) >>> 0;
    const t = s[1] << 9;
    s[2] ^= s[0]; s[3] ^= s[1]; s[1] ^= s[2]; s[0] ^= s[3];
    s[2] ^= t; s[3] = (s[3] << 11) | (s[3] >>> 21);
    return r / 4294967296;
  }
}

export class Ising {
  L: number; s: Int8Array; rng: RNG;
  constructor(L: number, seed = 1, init: 'random' | 'up' = 'random') {
    this.L = L; this.rng = new RNG(seed);
    this.s = new Int8Array(L * L);
    for (let k = 0; k < L * L; k++) this.s[k] = init === 'up' ? 1 : this.rng.next() < 0.5 ? 1 : -1;
  }
  private nb(i: number, j: number) {
    const L = this.L, s = this.s;
    return s[j * L + ((i + 1) % L)] + s[j * L + ((i - 1 + L) % L)] + s[((j + 1) % L) * L + i] + s[((j - 1 + L) % L) * L + i];
  }
  /** One Metropolis sweep (L² attempted flips). */
  metropolis(T: number, h: number) {
    const L = this.L, s = this.s, r = this.rng;
    // precomputed acceptance for the 5 neighbour sums × 2 spin states
    const acc = new Float64Array(10);
    for (let n = -4; n <= 4; n += 2) for (const sp of [-1, 1]) acc[(n + 4) + (sp > 0 ? 1 : 0)] = Math.min(1, Math.exp((-2 * sp * (n + h)) / T));
    for (let k = 0; k < L * L; k++) {
      const i = (r.next() * L) | 0, j = (r.next() * L) | 0;
      const idx = j * L + i, sp = s[idx];
      const n = this.nb(i, j);
      if (r.next() < acc[(n + 4) + (sp > 0 ? 1 : 0)]) s[idx] = -sp as -1 | 1;
    }
  }
  /** One Wolff cluster flip; returns cluster size. */
  wolff(T: number) {
    const L = this.L, s = this.s, r = this.rng;
    const p = 1 - Math.exp(-2 / T);
    const seed = (r.next() * L * L) | 0;
    const sp = s[seed];
    const stack = [seed];
    s[seed] = -sp as -1 | 1;
    let n = 1;
    while (stack.length) {
      const k = stack.pop()!;
      const i = k % L, j = (k / L) | 0;
      const nbrs = [j * L + ((i + 1) % L), j * L + ((i - 1 + L) % L), ((j + 1) % L) * L + i, ((j - 1 + L) % L) * L + i];
      for (const q of nbrs) if (s[q] === sp && r.next() < p) { s[q] = -sp as -1 | 1; stack.push(q); n++; }
    }
    return n;
  }
  magnetisation() { let m = 0; for (const v of this.s) m += v; return m / this.s.length; }
  energy(h = 0) {
    const L = this.L, s = this.s;
    let e = 0;
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { const v = s[j * L + i]; e -= v * (s[j * L + ((i + 1) % L)] + s[((j + 1) % L) * L + i]) + h * v; }
    return e / (L * L);
  }
}
