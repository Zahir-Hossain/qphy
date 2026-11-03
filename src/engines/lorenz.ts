// Lorenz (1963) convection model: ẋ = σ(y − x), ẏ = x(ρ − z) − y, ż = xy − βz. RK4 integration.
import { rk4 } from './pendulum';

export interface LorenzP { sigma: number; rho: number; beta: number }
export const lorenzF = (p: LorenzP) => (y: number[]) => [p.sigma * (y[1] - y[0]), y[0] * (p.rho - y[2]) - y[1], y[0] * y[1] - p.beta * y[2]];

/**
 * Largest Lyapunov exponent by the two-trajectory method of Benettin et al. (1976):
 * a shadow trajectory a distance d0 away is rescaled back to d0 every `every` time units,
 * and the logarithmic growth factors are averaged.
 */
export class Benettin {
  a: number[]; b: number[]; sum = 0; t = 0; private since = 0;
  constructor(public p: LorenzP, y0: number[], public d0 = 1e-8, public every = 0.5) { this.a = y0.slice(); this.b = [y0[0] + d0, y0[1], y0[2]]; }
  step(dt: number, f = lorenzF(this.p)) {
    this.a = rk4(f, this.a, dt); this.b = rk4(f, this.b, dt); this.t += dt; this.since += dt;
    if (this.since >= this.every - 1e-12) {
      const d = Math.hypot(this.b[0] - this.a[0], this.b[1] - this.a[1], this.b[2] - this.a[2]);
      this.sum += Math.log(d / this.d0);
      for (let i = 0; i < 3; i++) this.b[i] = this.a[i] + ((this.b[i] - this.a[i]) * this.d0) / d;
      this.since = 0;
    }
  }
  /** Average exponent over the time accumulated so far (renormalisation epochs only). */
  get value() { const T = this.t - this.since; return T > 0 ? this.sum / T : NaN; }
}

export const fixedPoints = (p: LorenzP) => (p.rho > 1 ? [1, -1].map((s) => [s * Math.sqrt(p.beta * (p.rho - 1)), s * Math.sqrt(p.beta * (p.rho - 1)), p.rho - 1]) : []);
export const hopfRho = (p: LorenzP) => (p.sigma * (p.sigma + p.beta + 3)) / (p.sigma - p.beta - 1);
