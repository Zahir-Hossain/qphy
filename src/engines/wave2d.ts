// Two-dimensional scalar wave equation with spatially varying speed, walls and an
// absorbing sponge:  u_tt + σ(x) u_t = c(x)² ∇²u + s(x, t).
// Centred differences in time and space (second order, explicit leapfrog).
// This CPU solver is the reference: the GPU shader implements the same update and is
// checked against it.

export interface WaveGrid {
  W: number; H: number;
  dx: number; // m
  dt: number; // s
  c0: number; // m/s, reference speed
  wall: Float32Array; // 1 where rigid barrier
  C2: Float32Array; // (c Δt/Δx)² per cell
  K: Float32Array; // σΔt/2 per cell
}

export interface WaveSource { x: number; y: number; amp: number; phase: number } // cell units

export const SPONGE = 30; // cells

export function makeGrid(W: number, H: number, dx: number, c0: number, courant = 0.5): WaveGrid {
  const dt = (courant * dx) / c0;
  return { W, H, dx, dt, c0, wall: new Float32Array(W * H), C2: new Float32Array(W * H).fill(courant * courant), K: new Float32Array(W * H) };
}

/** Quadratic sponge profile at the outer edges. kMax is σΔt/2 at the very edge. */
export function applySponge(g: WaveGrid, on: boolean, kMax = 0.25) {
  const { W, H } = g;
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const d = Math.min(i, j, W - 1 - i, H - 1 - j);
      g.K[j * W + i] = on && d < SPONGE ? kMax * Math.pow((SPONGE - d) / SPONGE, 2) : 0;
    }
}

/** Rasterise a thick segment into the wall mask (cell units). */
export function wallSegment(g: WaveGrid, x1: number, y1: number, x2: number, y2: number, half = 1.0) {
  const { W, H } = g;
  const minx = Math.max(0, Math.floor(Math.min(x1, x2) - half - 1)), maxx = Math.min(W - 1, Math.ceil(Math.max(x1, x2) + half + 1));
  const miny = Math.max(0, Math.floor(Math.min(y1, y2) - half - 1)), maxy = Math.min(H - 1, Math.ceil(Math.max(y1, y2) + half + 1));
  const vx = x2 - x1, vy = y2 - y1, L2 = vx * vx + vy * vy || 1e-9;
  for (let j = miny; j <= maxy; j++)
    for (let i = minx; i <= maxx; i++) {
      const px = i + 0.5, py = j + 0.5;
      const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / L2));
      const dx = px - (x1 + t * vx), dy = py - (y1 + t * vy);
      if (dx * dx + dy * dy <= half * half) g.wall[j * W + i] = 1;
    }
}

export interface WaveState { u: Float64Array; up: Float64Array; I: Float64Array; t: number }

export function makeState(g: WaveGrid): WaveState {
  const n = g.W * g.H;
  return { u: new Float64Array(n), up: new Float64Array(n), I: new Float64Array(n), t: 0 };
}

export const SRC_RADIUS = 1.5; // cells, Gaussian source width

/**
 * One leapfrog step. wallNeumann: walls reflect without inversion (∂u/∂n = 0) when true,
 * with inversion (u = 0) when false. Outer edges use the same rule.
 */
export function stepWave(g: WaveGrid, s: WaveState, src: WaveSource[], omega: number, wallNeumann: boolean, plane: { x: number; amp: number } | null, ema: number) {
  const { W, H, wall, C2, K, dt } = g;
  const u = s.u, up = s.up;
  const next = new Float64Array(W * H);
  const dt2 = dt * dt;
  const r2 = 2 * SRC_RADIUS * SRC_RADIUS;
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const k = j * W + i;
      if (wall[k] > 0.5) { next[k] = 0; s.I[k] = 0; continue; }
      const uc = u[k];
      const nb = (ii: number, jj: number) => {
        if (ii < 0 || jj < 0 || ii >= W || jj >= H) return wallNeumann ? uc : 0;
        const q = jj * W + ii;
        return wall[q] > 0.5 ? (wallNeumann ? uc : 0) : u[q];
      };
      const lap = nb(i + 1, j) + nb(i - 1, j) + nb(i, j + 1) + nb(i, j - 1) - 4 * uc;
      let f = 0;
      const px = i + 0.5, py = j + 0.5;
      for (const q of src) {
        const dx = px - q.x, dy = py - q.y;
        f += q.amp * Math.exp(-(dx * dx + dy * dy) / r2) * Math.sin(omega * s.t + q.phase);
      }
      if (plane) { const dx = px - plane.x; f += plane.amp * Math.exp(-(dx * dx) / r2) * Math.sin(omega * s.t); }
      const kk = K[k];
      const v = (2 * uc - (1 - kk) * up[k] + C2[k] * lap + dt2 * f) / (1 + kk);
      next[k] = v;
      s.I[k] += (v * v - s.I[k]) * ema;
    }
  s.up = u;
  s.u = next;
  s.t += dt;
}

/**
 * Discrete energy conserved exactly by the leapfrog scheme (no sources, no sponge):
 * E = ½ Σ ((uⁿ − uⁿ⁻¹)/Δt)² + ½ Σ_edges c² (∇uⁿ)·(∇uⁿ⁻¹), per unit density, summed over cell area.
 * Edges touching a wall or the outer boundary carry no gradient (consistent with ∂u/∂n = 0).
 */
export function waveEnergy(g: WaveGrid, s: WaveState) {
  const { W, H, dt, dx } = g;
  let K = 0, P = 0;
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const k = j * W + i;
      if (g.wall[k] > 0.5) continue;
      const v = (s.u[k] - s.up[k]) / dt;
      K += 0.5 * v * v;
      const c2 = (g.C2[k] * dx * dx) / (dt * dt);
      if (i + 1 < W && g.wall[k + 1] < 0.5) P += 0.5 * c2 * ((s.u[k + 1] - s.u[k]) * (s.up[k + 1] - s.up[k])) / (dx * dx);
      if (j + 1 < H && g.wall[k + W] < 0.5) P += 0.5 * c2 * ((s.u[k + W] - s.u[k]) * (s.up[k + W] - s.up[k])) / (dx * dx);
    }
  return (K + P) * dx * dx;
}
