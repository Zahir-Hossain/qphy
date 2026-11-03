// Driven, damped harmonic oscillator: m ẍ + c ẋ + k x = F₀ cos(ωt).

export interface Osc { m: number; k: number; c: number; F0: number; w: number }

export const omega0 = (o: Osc) => Math.sqrt(o.k / o.m);
export const zeta = (o: Osc) => o.c / (2 * Math.sqrt(o.k * o.m));

/** Steady-state amplitude and phase lag (radians, 0 to π) of the response x = A cos(ωt − δ). */
export function steady(o: Osc, w = o.w) {
  const re = o.k - o.m * w * w, im = o.c * w;
  return { A: o.F0 / Math.hypot(re, im), delta: Math.atan2(im, re) };
}

/** RK4 step of the state [x, v] at time t. */
export function oscStep(o: Osc, s: { x: number; v: number; t: number }, h: number) {
  const a = (x: number, v: number, t: number) => (o.F0 * Math.cos(o.w * t) - o.c * v - o.k * x) / o.m;
  const { x, v, t } = s;
  const k1x = v, k1v = a(x, v, t);
  const k2x = v + 0.5 * h * k1v, k2v = a(x + 0.5 * h * k1x, v + 0.5 * h * k1v, t + 0.5 * h);
  const k3x = v + 0.5 * h * k2v, k3v = a(x + 0.5 * h * k2x, v + 0.5 * h * k2v, t + 0.5 * h);
  const k4x = v + h * k3v, k4v = a(x + h * k3x, v + h * k3v, t + h);
  s.x = x + (h / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
  s.v = v + (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
  s.t = t + h;
}

/**
 * Lock-in measurement: project x(t) on cos and sin of the drive over whole periods.
 * Returns amplitude and phase lag of the component at the drive frequency.
 */
export function lockIn(t: ArrayLike<number>, x: ArrayLike<number>, w: number) {
  let C = 0, S = 0, n = 0;
  for (let i = 0; i < t.length; i++) { C += x[i] * Math.cos(w * t[i]); S += x[i] * Math.sin(w * t[i]); n++; }
  if (!n) return { A: NaN, delta: NaN };
  C *= 2 / n; S *= 2 / n;
  return { A: Math.hypot(C, S), delta: Math.atan2(S, C) };
}
