// Two-qubit state-vector simulator. Basis order |q1 q0⟩: index = 2·q1 + q0... QPhy labels
// qubits A (index bit 1) and B (index bit 0), so the amplitudes are |AB⟩ = |00⟩, |01⟩, |10⟩, |11⟩.

export type C = [number, number];
export type State = C[]; // 4 amplitudes
export type Gate1 = [C, C, C, C]; // [[a, b], [c, d]] row-major

const cm = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const ca = (a: C, b: C): C => [a[0] + b[0], a[1] + b[1]];
const s2 = Math.SQRT1_2;

export const GATES: Record<string, (th?: number) => Gate1> = {
  I: () => [[1, 0], [0, 0], [0, 0], [1, 0]],
  X: () => [[0, 0], [1, 0], [1, 0], [0, 0]],
  Y: () => [[0, 0], [0, -1], [0, 1], [0, 0]],
  Z: () => [[1, 0], [0, 0], [0, 0], [-1, 0]],
  H: () => [[s2, 0], [s2, 0], [s2, 0], [-s2, 0]],
  S: () => [[1, 0], [0, 0], [0, 0], [0, 1]],
  T: () => [[1, 0], [0, 0], [0, 0], [Math.cos(Math.PI / 4), Math.sin(Math.PI / 4)]],
  RX: (t = 0) => [[Math.cos(t / 2), 0], [0, -Math.sin(t / 2)], [0, -Math.sin(t / 2)], [Math.cos(t / 2), 0]],
  RY: (t = 0) => [[Math.cos(t / 2), 0], [-Math.sin(t / 2), 0], [Math.sin(t / 2), 0], [Math.cos(t / 2), 0]],
  RZ: (t = 0) => [[Math.cos(t / 2), -Math.sin(t / 2)], [0, 0], [0, 0], [Math.cos(t / 2), Math.sin(t / 2)]],
};

export const zero = (): State => [[1, 0], [0, 0], [0, 0], [0, 0]];

/** Apply a single-qubit gate to qubit 'A' (bit 1) or 'B' (bit 0). */
export function apply1(s: State, g: Gate1, q: 'A' | 'B'): State {
  const out: State = s.map(() => [0, 0] as C);
  const bit = q === 'A' ? 2 : 1;
  for (let i = 0; i < 4; i++) {
    const b = i & bit ? 1 : 0;
    const i0 = i & ~bit, i1 = i | bit;
    // new amplitude at i = g[b][0]·s[i0] + g[b][1]·s[i1]
    out[i] = ca(cm(g[b * 2], s[i0]), cm(g[b * 2 + 1], s[i1]));
  }
  return out;
}
export function cnot(s: State, control: 'A' | 'B'): State {
  const out = s.map((x) => [...x] as C);
  if (control === 'A') { out[2] = s[3]; out[3] = s[2]; } else { out[1] = s[3]; out[3] = s[1]; }
  return out;
}
export function cz(s: State): State { const out = s.map((x) => [...x] as C); out[3] = [-s[3][0], -s[3][1]]; return out; }

export const probs = (s: State) => s.map((a) => a[0] * a[0] + a[1] * a[1]);

/** Bloch vector of qubit A or B from the reduced density matrix. Length 1 for a product state. */
export function bloch(s: State, q: 'A' | 'B'): [number, number, number] {
  // ρ = Tr_other |ψ⟩⟨ψ|; for qubit A: ρ_ab = Σ_k ψ(a,k) ψ*(b,k)
  const amp = (a: number, k: number) => (q === 'A' ? s[2 * a + k] : s[2 * k + a]);
  let r00 = 0, r11 = 0, r01: C = [0, 0];
  for (let k = 0; k < 2; k++) {
    const a0 = amp(0, k), a1 = amp(1, k);
    r00 += a0[0] ** 2 + a0[1] ** 2; r11 += a1[0] ** 2 + a1[1] ** 2;
    // ρ01 = a0 · conj(a1)
    r01 = ca(r01, [a0[0] * a1[0] + a0[1] * a1[1], a0[1] * a1[0] - a0[0] * a1[1]]);
  }
  return [2 * r01[0], -2 * r01[1], r00 - r11];
}
/** Concurrence of a pure two-qubit state: 2|ψ00ψ11 − ψ01ψ10|. */
export function concurrence(s: State) {
  const d = ca(cm(s[0], s[3]), cm([-s[1][0], -s[1][1]], s[2]));
  return 2 * Math.hypot(d[0], d[1]);
}

export interface Op { g: string; q: 'A' | 'B'; th?: number }
export function run(ops: Op[], upto = ops.length): State {
  let s = zero();
  for (const op of ops.slice(0, upto)) {
    if (op.g === 'CNOT') s = cnot(s, op.q);
    else if (op.g === 'CZ') s = cz(s);
    else s = apply1(s, GATES[op.g](op.th), op.q);
  }
  return s;
}
