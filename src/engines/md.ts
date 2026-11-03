// Two-dimensional molecular dynamics of Lennard-Jones particles in reduced units
// (σ = ε = m = k_B = 1; time unit τ = σ√(m/ε)). Periodic box, truncated and shifted
// potential at r_c = 2.5σ, velocity Verlet, linked-cell neighbour search.

export const RC = 2.5;
const RC2 = RC * RC;
const VSHIFT = 4 * (Math.pow(RC, -12) - Math.pow(RC, -6));

export class LJ {
  N: number; Lx: number; Ly: number;
  x: Float64Array; y: Float64Array; vx: Float64Array; vy: Float64Array; fx: Float64Array; fy: Float64Array;
  ux: Float64Array; uy: Float64Array; // unwrapped positions for diffusion
  pot = 0; virial = 0; t = 0;

  constructor(N: number, Lx: number, Ly: number, T: number, lattice: boolean, rand: () => number = Math.random) {
    this.N = N; this.Lx = Lx; this.Ly = Ly;
    const z = () => new Float64Array(N);
    this.x = z(); this.y = z(); this.vx = z(); this.vy = z(); this.fx = z(); this.fy = z(); this.ux = z(); this.uy = z();
    // triangular lattice fill (a crystal) or the same with random jitter (a fluid start)
    const nx = Math.ceil(Math.sqrt((N * Lx) / Ly / 0.866));
    const ny = Math.ceil(N / nx);
    const ax = Lx / nx, ay = Ly / ny;
    for (let k = 0; k < N; k++) {
      const i = k % nx, j = Math.floor(k / nx);
      let px = (i + 0.5 + (j % 2) * 0.5) * ax, py = (j + 0.5) * ay;
      if (!lattice) { px += (rand() - 0.5) * ax * 0.3; py += (rand() - 0.5) * ay * 0.3; }
      this.x[k] = ((px % Lx) + Lx) % Lx; this.y[k] = ((py % Ly) + Ly) % Ly;
    }
    let sx = 0, sy = 0;
    for (let k = 0; k < N; k++) {
      // Box–Muller Gaussian velocities
      const r = Math.sqrt(-2 * Math.log(rand() + 1e-12)), th = 2 * Math.PI * rand();
      this.vx[k] = r * Math.cos(th) * Math.sqrt(T); this.vy[k] = r * Math.sin(th) * Math.sqrt(T);
      sx += this.vx[k]; sy += this.vy[k];
    }
    for (let k = 0; k < N; k++) { this.vx[k] -= sx / N; this.vy[k] -= sy / N; }
    this.scaleTo(T);
    this.ux.set(this.x); this.uy.set(this.y);
    this.forces();
  }

  forces() {
    const { N, Lx, Ly, x, y, fx, fy } = this;
    fx.fill(0); fy.fill(0);
    let pot = 0, vir = 0;
    const ncx = Math.max(1, Math.floor(Lx / RC)), ncy = Math.max(1, Math.floor(Ly / RC));
    const head = new Int32Array(ncx * ncy).fill(-1), next = new Int32Array(N);
    for (let k = 0; k < N; k++) {
      const cx = Math.min(ncx - 1, Math.floor((x[k] / Lx) * ncx)), cy = Math.min(ncy - 1, Math.floor((y[k] / Ly) * ncy));
      const c = cy * ncx + cx; next[k] = head[c]; head[c] = k;
    }
    const pair = (i: number, j: number) => {
      let dx = x[j] - x[i], dy = y[j] - y[i];
      dx -= Lx * Math.round(dx / Lx); dy -= Ly * Math.round(dy / Ly);
      const r2 = dx * dx + dy * dy;
      if (r2 >= RC2 || r2 === 0) return;
      const ir2 = 1 / r2, ir6 = ir2 * ir2 * ir2;
      const f = 24 * ir2 * ir6 * (2 * ir6 - 1); // |F|/r
      fx[i] -= f * dx; fy[i] -= f * dy; fx[j] += f * dx; fy[j] += f * dy;
      pot += 4 * ir6 * (ir6 - 1) - VSHIFT;
      vir += f * r2;
    };
    if (ncx < 3 || ncy < 3) {
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) pair(i, j);
    } else {
      for (let cy = 0; cy < ncy; cy++) for (let cx = 0; cx < ncx; cx++) {
        const c = cy * ncx + cx;
        for (let i = head[c]; i >= 0; i = next[i]) {
          for (let j = next[i]; j >= 0; j = next[j]) pair(i, j);
          // half of the neighbouring cells, so each pair is visited once
          for (const [ox, oy] of [[1, 0], [-1, 1], [0, 1], [1, 1]]) {
            const c2 = ((cy + oy + ncy) % ncy) * ncx + ((cx + ox + ncx) % ncx);
            for (let j = head[c2]; j >= 0; j = next[j]) pair(i, j);
          }
        }
      }
    }
    this.pot = pot; this.virial = vir;
  }

  step(dt: number) {
    const { N, Lx, Ly, x, y, vx, vy, fx, fy } = this;
    for (let k = 0; k < N; k++) {
      vx[k] += 0.5 * dt * fx[k]; vy[k] += 0.5 * dt * fy[k];
      const dx = dt * vx[k], dy = dt * vy[k];
      x[k] += dx; y[k] += dy; this.ux[k] += dx; this.uy[k] += dy;
      if (x[k] < 0) x[k] += Lx; else if (x[k] >= Lx) x[k] -= Lx;
      if (y[k] < 0) y[k] += Ly; else if (y[k] >= Ly) y[k] -= Ly;
    }
    this.forces();
    for (let k = 0; k < N; k++) { vx[k] += 0.5 * dt * fx[k]; vy[k] += 0.5 * dt * fy[k]; }
    this.t += dt;
  }

  kinetic() { let K = 0; for (let k = 0; k < this.N; k++) K += 0.5 * (this.vx[k] ** 2 + this.vy[k] ** 2); return K; }
  /** Kinetic temperature in 2D with total momentum removed: K = (N − 1) k_B T. */
  temperature() { return this.kinetic() / (this.N - 1); }
  /** Virial pressure in 2D: P = (N k_B T + ½ Σ r·F) / A. */
  pressure() { return (this.N * this.temperature() + 0.5 * this.virial) / (this.Lx * this.Ly); }
  scaleTo(T: number) { const cur = this.kinetic() / (this.N - 1); if (cur <= 0) return; const s = Math.sqrt(T / cur); for (let k = 0; k < this.N; k++) { this.vx[k] *= s; this.vy[k] *= s; } }
  /** Berendsen weak coupling toward T0 with relaxation time tau. */
  berendsen(T0: number, dt: number, tau: number) {
    const T = this.temperature();
    if (T <= 0) return;
    const s = Math.sqrt(1 + (dt / tau) * (T0 / T - 1));
    for (let k = 0; k < this.N; k++) { this.vx[k] *= s; this.vy[k] *= s; }
  }
}

/** 2D Maxwell–Boltzmann speed density: f(v) = (v/k_BT) exp(−v²/2k_BT), m = 1. */
export const mb2d = (v: number, T: number) => (v / T) * Math.exp((-v * v) / (2 * T));
