// Kuramoto model of coupled phase oscillators, mean-field form.
import type { RNG } from './ising';

export const W0 = Math.PI; // ω₀ = 2π × 0.5 Hz

export function lorentzFreqs(N: number, gamma: number, rng: RNG) {
  const w = Array.from({ length: N }, (_, i) => W0 + gamma * Math.tan(Math.PI * ((i + 0.5) / N - 0.5)));
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [w[i], w[j]] = [w[j], w[i]]; }
  return w;
}
export function kuramotoStep(th: Float64Array, w: number[], K: number, dt: number) {
  const N = th.length;
  const deriv = (t: Float64Array) => { let c = 0, s = 0; for (const v of t) { c += Math.cos(v); s += Math.sin(v); } c /= N; s /= N; const out = new Float64Array(N); for (let i = 0; i < N; i++) out[i] = w[i] + K * (s * Math.cos(t[i]) - c * Math.sin(t[i])); return out; };
  const add = (a: Float64Array, b: Float64Array, h: number) => Float64Array.from(a, (v, i) => v + h * b[i]);
  const k1 = deriv(th), k2 = deriv(add(th, k1, dt / 2)), k3 = deriv(add(th, k2, dt / 2)), k4 = deriv(add(th, k3, dt));
  for (let i = 0; i < N; i++) th[i] += (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
}
export const order = (th: Float64Array) => { let c = 0, s = 0; for (const v of th) { c += Math.cos(v); s += Math.sin(v); } return { r: Math.hypot(c, s) / th.length, psi: Math.atan2(s, c) }; };

