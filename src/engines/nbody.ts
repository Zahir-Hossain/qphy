// Newtonian N-body gravity in two dimensions of motion (bodies move in a plane, 1/r² force).
// Units: astronomical unit, year, solar mass, so G = 4π² AU³ M☉⁻¹ yr⁻².
// Integrator: Yoshida's fourth-order symplectic composition of leapfrog (kick-drift-kick).

export const G = 4 * Math.PI * Math.PI;

export interface Body { m: number; x: number; y: number; vx: number; vy: number }

export function accelerations(b: Body[], eps2: number, ax: Float64Array, ay: Float64Array) {
  const n = b.length;
  ax.fill(0); ay.fill(0);
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const dx = b[j].x - b[i].x, dy = b[j].y - b[i].y;
      const r2 = dx * dx + dy * dy + eps2;
      const inv = G / (r2 * Math.sqrt(r2));
      ax[i] += b[j].m * dx * inv; ay[i] += b[j].m * dy * inv;
      ax[j] -= b[i].m * dx * inv; ay[j] -= b[i].m * dy * inv;
    }
}

const W1 = 1 / (2 - Math.cbrt(2));
const W0 = -Math.cbrt(2) / (2 - Math.cbrt(2));
const YOSHIDA = [W1, W0, W1];

export class NBody {
  b: Body[];
  eps2: number;
  t = 0;
  private ax: Float64Array;
  private ay: Float64Array;
  constructor(bodies: Body[], eps = 0) {
    this.b = bodies.map((x) => ({ ...x }));
    this.eps2 = eps * eps;
    this.ax = new Float64Array(bodies.length);
    this.ay = new Float64Array(bodies.length);
  }
  private leap(h: number) {
    const b = this.b;
    accelerations(b, this.eps2, this.ax, this.ay);
    for (let i = 0; i < b.length; i++) { b[i].vx += 0.5 * h * this.ax[i]; b[i].vy += 0.5 * h * this.ay[i]; b[i].x += h * b[i].vx; b[i].y += h * b[i].vy; }
    accelerations(b, this.eps2, this.ax, this.ay);
    for (let i = 0; i < b.length; i++) { b[i].vx += 0.5 * h * this.ax[i]; b[i].vy += 0.5 * h * this.ay[i]; }
  }
  step(dt: number, order: 2 | 4 = 4) {
    if (order === 2) this.leap(dt);
    else for (const w of YOSHIDA) this.leap(w * dt);
    this.t += dt;
  }
  energy() {
    const b = this.b;
    let K = 0, U = 0;
    for (let i = 0; i < b.length; i++) {
      K += 0.5 * b[i].m * (b[i].vx ** 2 + b[i].vy ** 2);
      for (let j = i + 1; j < b.length; j++) U -= (G * b[i].m * b[j].m) / Math.sqrt((b[j].x - b[i].x) ** 2 + (b[j].y - b[i].y) ** 2 + this.eps2);
    }
    return { K, U, E: K + U };
  }
  angularMomentum() {
    let L = 0;
    for (const q of this.b) L += q.m * (q.x * q.vy - q.y * q.vx);
    return L;
  }
  momentum() {
    let px = 0, py = 0;
    for (const q of this.b) { px += q.m * q.vx; py += q.m * q.vy; }
    return [px, py];
  }
  com() {
    let M = 0, x = 0, y = 0;
    for (const q of this.b) { M += q.m; x += q.m * q.x; y += q.m * q.y; }
    return [x / M, y / M];
  }
  minSeparation() {
    let r = Infinity, i0 = 0, j0 = 1;
    for (let i = 0; i < this.b.length; i++) for (let j = i + 1; j < this.b.length; j++) {
      const d = Math.hypot(this.b[j].x - this.b[i].x, this.b[j].y - this.b[i].y);
      if (d < r) { r = d; i0 = i; j0 = j; }
    }
    return { r, i: i0, j: j0 };
  }
}

/** Orbital elements of the relative two-body orbit (body 2 about body 1). */
export function keplerElements(b1: Body, b2: Body) {
  const mu = G * (b1.m + b2.m);
  const rx = b2.x - b1.x, ry = b2.y - b1.y, vx = b2.vx - b1.vx, vy = b2.vy - b1.vy;
  const r = Math.hypot(rx, ry), v2 = vx * vx + vy * vy;
  const eps = v2 / 2 - mu / r; // specific orbital energy
  const h = rx * vy - ry * vx; // specific angular momentum (z)
  const ex = (vy * h) / mu - rx / r, ey = (-vx * h) / mu - ry / r; // eccentricity vector
  const e = Math.hypot(ex, ey);
  const a = -mu / (2 * eps);
  const T = eps < 0 ? 2 * Math.PI * Math.sqrt((a * a * a) / mu) : Infinity;
  return { mu, a, e, T, h, omega: Math.atan2(ey, ex), energy: eps, bound: eps < 0 };
}
