// Pendulums with point masses on massless rigid rods, angles from the downward vertical.

export type Vec = number[];

/** Classic fourth-order Runge–Kutta for y' = f(y). */
export function rk4(f: (y: Vec) => Vec, y: Vec, h: number): Vec {
  const k1 = f(y);
  const k2 = f(y.map((v, i) => v + 0.5 * h * k1[i]));
  const k3 = f(y.map((v, i) => v + 0.5 * h * k2[i]));
  const k4 = f(y.map((v, i) => v + h * k3[i]));
  return y.map((v, i) => v + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
}

export interface DP { m1: number; m2: number; L1: number; L2: number; g: number }

/** State [θ1, θ2, ω1, ω2] → derivative. */
export function doubleDeriv(P: DP) {
  return (y: Vec): Vec => {
    const [t1, t2, w1, w2] = y;
    const { m1, m2, L1, L2, g } = P;
    const d = t1 - t2;
    const den = 2 * m1 + m2 - m2 * Math.cos(2 * d);
    const a1 = (-g * (2 * m1 + m2) * Math.sin(t1) - m2 * g * Math.sin(t1 - 2 * t2) - 2 * Math.sin(d) * m2 * (w2 * w2 * L2 + w1 * w1 * L1 * Math.cos(d))) / (L1 * den);
    const a2 = (2 * Math.sin(d) * (w1 * w1 * L1 * (m1 + m2) + g * (m1 + m2) * Math.cos(t1) + w2 * w2 * L2 * m2 * Math.cos(d))) / (L2 * den);
    return [w1, w2, a1, a2];
  };
}

export function doubleEnergy(P: DP, y: Vec) {
  const [t1, t2, w1, w2] = y;
  const { m1, m2, L1, L2, g } = P;
  const K = 0.5 * m1 * L1 * L1 * w1 * w1 + 0.5 * m2 * (L1 * L1 * w1 * w1 + L2 * L2 * w2 * w2 + 2 * L1 * L2 * w1 * w2 * Math.cos(t1 - t2));
  const U = -(m1 + m2) * g * L1 * Math.cos(t1) - m2 * g * L2 * Math.cos(t2);
  return { K, U, E: K + U };
}

/** Single nonlinear pendulum with linear damping: θ'' = −(g/L) sin θ − γ θ'. State [θ, ω]. */
export function singleDeriv(g: number, L: number, gamma: number) {
  return (y: Vec): Vec => [y[1], -(g / L) * Math.sin(y[0]) - gamma * y[1]];
}
export function singleEnergy(m: number, g: number, L: number, y: Vec) {
  const K = 0.5 * m * L * L * y[1] * y[1];
  const U = -m * g * L * Math.cos(y[0]);
  return { K, U, E: K + U };
}

/** Complete elliptic integral of the first kind K(k) by the arithmetic–geometric mean. */
export function ellipticK(k: number) {
  let a = 1, b = Math.sqrt(1 - k * k);
  for (let i = 0; i < 30 && Math.abs(a - b) > 1e-15; i++) { const an = (a + b) / 2; b = Math.sqrt(a * b); a = an; }
  return Math.PI / (2 * a);
}

/** Exact period of an undamped pendulum released from rest at amplitude θ0. */
export const exactPeriod = (g: number, L: number, theta0: number) => (4 * Math.sqrt(L / g)) * ellipticK(Math.sin(Math.abs(theta0) / 2));
