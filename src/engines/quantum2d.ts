// Two-dimensional time-dependent Schrödinger equation for an electron (nm, fs, eV),
// Visscher's staggered explicit scheme (Computers in Physics 5, 596, 1991):
//   R(t+Δt)    = R(t)    + (Δt/ħ) H I(t+Δt/2)
//   I(t+3Δt/2) = I(t+Δt/2) − (Δt/ħ) H R(t+Δt)
// Walls are hard (ψ = 0). Absorbing layers multiply ψ by exp(−W Δt/ħ) near the edges.
// This CPU version is the reference that the GPU shaders are tested against.

import { ALPHA, HBAR } from './quantum1d';
export { ALPHA, HBAR };

export interface Q2Grid { W: number; H: number; dx: number; dt: number; V: Float32Array; wall: Uint8Array; damp: Float32Array }

/** Largest stable time step: Δt ≤ 2ħ / E_max with E_max = 8α/Δx² + V_max. */
export const visscherMaxDt = (dx: number, vmax: number) => (2 * HBAR) / ((8 * ALPHA) / (dx * dx) + Math.max(0, vmax));

export function hamiltonian(g: Q2Grid, f: Float64Array, i: number, j: number) {
  const { W, H, dx, wall, V } = g;
  const k = j * W + i;
  const at = (ii: number, jj: number) => (ii < 0 || jj < 0 || ii >= W || jj >= H || wall[jj * W + ii] ? 0 : f[jj * W + ii]);
  const lap = (at(i + 1, j) + at(i - 1, j) + at(i, j + 1) + at(i, j - 1) - 4 * f[k]) / (dx * dx);
  return -ALPHA * lap + V[k] * f[k];
}

export function stepCPU(g: Q2Grid, R: Float64Array, I: Float64Array) {
  const { W, H, dt, wall, damp } = g;
  const c = dt / HBAR;
  const R2 = new Float64Array(W * H), I2 = new Float64Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i; R2[k] = wall[k] ? 0 : (R[k] + c * hamiltonian(g, I, i, j)) * damp[k]; }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i; I2[k] = wall[k] ? 0 : (I[k] - c * hamiltonian(g, R2, i, j)) * damp[k]; }
  R.set(R2); I.set(I2);
}

/** Gaussian packet; I is set at t = Δt/2 by the free phase factor exp(−iE₀Δt/2ħ). */
export function packet2D(g: Q2Grid, x0: number, y0: number, sx: number, sy: number, k0: number, E0: number) {
  const { W, H, dx, dt, wall } = g;
  const R = new Float64Array(W * H), I = new Float64Array(W * H);
  const ph0 = (-E0 * dt) / (2 * HBAR);
  let n = 0;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i;
    if (wall[k]) continue;
    const x = (i + 0.5) * dx, y = (j + 0.5) * dx;
    const a = Math.exp(-((x - x0) ** 2) / (4 * sx * sx) - ((y - y0) ** 2) / (4 * sy * sy));
    R[k] = a * Math.cos(k0 * x);
    I[k] = a * Math.sin(k0 * x + 0) * Math.cos(ph0) + a * Math.cos(k0 * x) * Math.sin(ph0);
    n += a * a;
  }
  const s = 1 / Math.sqrt(n * dx * dx);
  for (let k = 0; k < W * H; k++) { R[k] *= s; I[k] *= s; }
  return { R, I };
}

export function norm2D(g: Q2Grid, R: Float64Array, I: Float64Array) {
  let s = 0;
  for (let k = 0; k < R.length; k++) s += R[k] * R[k] + I[k] * I[k];
  return s * g.dx * g.dx;
}
