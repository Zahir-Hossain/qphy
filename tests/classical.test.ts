import { describe, it, expect } from 'vitest';
import { makeGrid, makeState, stepWave, waveEnergy, applySponge } from '../src/engines/wave2d';
import { slitsIntensity } from '../src/engines/optics';
import { potential, field, verletStep, type Charge } from '../src/engines/electrostatics';
import { NBody, keplerElements, G } from '../src/engines/nbody';
import { rk4, doubleDeriv, doubleEnergy, singleDeriv, exactPeriod } from '../src/engines/pendulum';
import { oscStep, steady, lockIn, type Osc } from '../src/engines/oscillator';
import { borisStep, uniform, mirror, speed2, type Particle } from '../src/engines/boris';
import { zeroCrossFreq } from '../src/lib/ring';

describe('wave equation (ripple tank)', () => {
  it('conserves the discrete energy of a free pulse in a closed tank to 1e-10', () => {
    const g = makeGrid(96, 64, 0.001, 0.25);
    const s = makeState(g);
    for (let j = 0; j < 64; j++) for (let i = 0; i < 96; i++) { const r2 = (i - 48) ** 2 + (j - 32) ** 2; s.u[j * 96 + i] = Math.exp(-r2 / 18); s.up[j * 96 + i] = s.u[j * 96 + i]; }
    stepWave(g, s, [], 0, true, null, 0);
    const E0 = waveEnergy(g, s);
    let maxDev = 0;
    for (let n = 0; n < 3000; n++) { stepWave(g, s, [], 0, true, null, 0); if (n % 100 === 0) maxDev = Math.max(maxDev, Math.abs(waveEnergy(g, s) / E0 - 1)); }
    expect(maxDev).toBeLessThan(1e-10);
  });
  it('absorbs a pulse in the sponge: less than 1 % of the energy returns', () => {
    const g = makeGrid(160, 160, 0.001, 0.25);
    applySponge(g, true);
    const s = makeState(g);
    for (let j = 0; j < 160; j++) for (let i = 0; i < 160; i++) { const r2 = (i - 80) ** 2 + (j - 80) ** 2; s.u[j * 160 + i] = Math.exp(-r2 / 18); s.up[j * 160 + i] = s.u[j * 160 + i]; }
    stepWave(g, s, [], 0, true, null, 0);
    const E0 = waveEnergy(g, s);
    for (let n = 0; n < 1400; n++) stepWave(g, s, [], 0, true, null, 0);
    expect(waveEnergy(g, s) / E0).toBeLessThan(0.01);
  });
  it('drives the probe at the source frequency', () => {
    const g = makeGrid(128, 96, 0.00125, 0.25);
    applySponge(g, true);
    const s = makeState(g);
    const f = 12, ts: number[] = [], us: number[] = [];
    for (let n = 0; n < 900; n++) { stepWave(g, s, [{ x: 40, y: 48, amp: 1e5, phase: 0 }], 2 * Math.PI * f, true, null, 0); if (n > 300) { ts.push(s.t); us.push(s.u[48 * 128 + 80]); } }
    expect(zeroCrossFreq(ts, us)).toBeCloseTo(f, 1);
  });
  it('two coherent sources: far-field nodal direction is quieter than the antinodal one', () => {
    const W = 220, H = 220, dx = 0.001, c = 0.25, f = 25; // λ = 10 mm = 10 cells
    const g = makeGrid(W, H, dx, c);
    applySponge(g, true);
    const s = makeState(g);
    const d = 20; // cells: d/λ = 2
    const src = [{ x: 110, y: 110 - d / 2, amp: 1e5, phase: 0 }, { x: 110, y: 110 + d / 2, amp: 1e5, phase: 0 }];
    const ema = (g.dt * f) / 3;
    for (let n = 0; n < 1600; n++) stepWave(g, s, src, 2 * Math.PI * f, true, null, ema);
    const R = 70, lam = c / f / dx;
    const at = (th: number) => { const i = Math.round(110 + R * Math.cos(th)), j = Math.round(110 + R * Math.sin(th)); return s.I[j * W + i]; };
    const node = Math.asin((0.5 * lam) / d), anti = Math.asin((1 * lam) / d); // angles from the bisector (x axis)
    expect(at(node) / at(anti)).toBeLessThan(0.25);
    // A 220x220 grid stepped 1600 times takes about 5.5 s here, which sits on top of
    // vitest's 5 s default. Measured on both vite 5 / vitest 2 and vite 8 / vitest 5:
    // 5.4-5.7 s in isolation on either. The assertion is unchanged; only the budget
    // is declared, so a slow runner cannot turn a passing simulation into a failure.
  }, 30_000);
});

describe('Fraunhofer diffraction', () => {
  const lam = 500e-9, a = 40e-6, d = 200e-6;
  it('single-slit zeros at a sinθ = mλ', () => { for (const m of [1, 2, 3]) expect(slitsIntensity((m * lam) / a, lam, a, d, 1)).toBeLessThan(1e-20); });
  it('grating maxima at d sinθ = mλ with height N² × envelope', () => {
    for (const N of [2, 5, 9]) for (const m of [1, 2]) {
      const s = (m * lam) / d;
      const env = (Math.sin((Math.PI * a * s) / lam) / ((Math.PI * a * s) / lam)) ** 2;
      expect(slitsIntensity(s, lam, a, d, N)).toBeCloseTo(N * N * env, 6);
    }
  });
  it('central intensity is N² and integrated power grows as N', () => {
    const P = (N: number) => { let s = 0; for (let i = -40000; i <= 40000; i++) s += slitsIntensity(i * 1e-5, lam, a, d, N); return s; };
    expect(slitsIntensity(0, lam, a, d, 6)).toBeCloseTo(36, 9);
    expect(P(4) / P(1)).toBeCloseTo(4, 1);
  });
});

describe('electrostatics', () => {
  const cs: Charge[] = [{ x: 0.1, y: 0.1, q: 2e-9 }, { x: 0.2, y: 0.12, q: -1e-9 }, { x: 0.15, y: 0.05, q: 0.5e-9 }];
  const eps = 0.002;
  it('field equals minus the gradient of the potential', () => {
    for (const [x, y] of [[0.13, 0.08], [0.3, 0.2], [0.11, 0.1]]) {
      const h = 1e-6;
      const gx = -(potential(cs, x + h, y, eps) - potential(cs, x - h, y, eps)) / (2 * h);
      const gy = -(potential(cs, x, y + h, eps) - potential(cs, x, y - h, eps)) / (2 * h);
      const [ex, ey] = field(cs, x, y, eps);
      expect(Math.hypot(gx - ex, gy - ey) / Math.hypot(ex, ey)).toBeLessThan(1e-6);
    }
  });
  it('superposes charge by charge', () => {
    const [ex, ey] = field(cs, 0.17, 0.16, eps);
    let sx = 0, sy = 0;
    for (const c of cs) { const [a, b] = field([c], 0.17, 0.16, eps); sx += a; sy += b; }
    expect(ex).toBeCloseTo(sx, 9); expect(ey).toBeCloseTo(sy, 9);
  });
  it('field vanishes midway between equal charges; potential vanishes on a dipole bisector', () => {
    const like = [{ x: 0.15, y: 0.1, q: 1e-9 }, { x: 0.25, y: 0.1, q: 1e-9 }];
    expect(Math.hypot(...field(like, 0.2, 0.1, eps))).toBeLessThan(1e-9);
    const dip = [{ x: 0.15, y: 0.1, q: 1e-9 }, { x: 0.25, y: 0.1, q: -1e-9 }];
    expect(Math.abs(potential(dip, 0.2, 0.17, eps))).toBeLessThan(1e-9);
  });
  it('test charge energy drift is tiny in a dipole field', () => {
    const dip = [{ x: 0.15, y: 0.125, q: 2e-9 }, { x: 0.25, y: 0.125, q: -2e-9 }];
    const s = { x: 0.2, y: 0.17, vx: 0, vy: 0 }, q = 0.2e-9, m = 2e-6;
    const E = () => 0.5 * m * (s.vx ** 2 + s.vy ** 2) + q * potential(dip, s.x, s.y, eps);
    const E0 = E();
    let kmax = 0;
    for (let n = 0; n < 10000; n++) { verletStep(dip, s, q, m, 2e-4, eps); kmax = Math.max(kmax, 0.5 * m * (s.vx ** 2 + s.vy ** 2)); if (Math.hypot(s.x - 0.25, s.y - 0.125) < 4 * eps) break; }
    expect(Math.abs(E() - E0) / kmax).toBeLessThan(1e-4);
  });
});

describe('gravity', () => {
  it('circular orbit has period 1 yr and constant radius', () => {
    const sys = new NBody([{ m: 1, x: 0, y: 0, vx: 0, vy: 0 }, { m: 1e-12, x: 1, y: 0, vx: 0, vy: 2 * Math.PI }]);
    let prevY = 0, tCross = NaN, rdev = 0;
    for (let n = 0; n < 1200; n++) { sys.step(1e-3); const b = sys.b[1]; rdev = Math.max(rdev, Math.abs(Math.hypot(b.x - sys.b[0].x, b.y - sys.b[0].y) - 1)); if (prevY < 0 && b.y >= 0) { tCross = sys.t - 1e-3 * (b.y / (b.y - prevY)); break; } prevY = b.y; }
    expect(Math.abs(tCross - 1)).toBeLessThan(1e-6);
    expect(rdev).toBeLessThan(1e-8);
  });
  it('eccentric orbit: energy error bounded below 3e-7 over 100 orbits (4th order); angular momentum conserved', () => {
    const sys = new NBody([{ m: 1, x: 0, y: 0, vx: 0, vy: 0 }, { m: 3e-6, x: 1, y: 0, vx: 0, vy: 2 * Math.PI * 0.75 }]);
    const el = keplerElements(sys.b[0], sys.b[1]);
    const E0 = sys.energy().E, L0 = sys.angularMomentum();
    let dE = 0;
    const steps = Math.round((100 * el.T) / 1e-3);
    for (let n = 0; n < steps; n++) { sys.step(1e-3, 4); if (n % 500 === 0) dE = Math.max(dE, Math.abs(sys.energy().E / E0 - 1)); }
    expect(dE).toBeLessThan(3e-7);
    expect(Math.abs(sys.angularMomentum() / L0 - 1)).toBeLessThan(1e-11);
  });
  it('figure-eight returns near its start after one period (6.3259 in G = m = 1 units)', () => {
    const TAU = 2 * Math.PI, x1 = [-0.97000436, 0.24308753], v3 = [-0.93240737, -0.86473146];
    const b = [{ m: 1, x: x1[0], y: x1[1], vx: (-v3[0] / 2) * TAU, vy: (-v3[1] / 2) * TAU }, { m: 1, x: -x1[0], y: -x1[1], vx: (-v3[0] / 2) * TAU, vy: (-v3[1] / 2) * TAU }, { m: 1, x: 0, y: 0, vx: v3[0] * TAU, vy: v3[1] * TAU }];
    const sys = new NBody(b);
    const T = 6.32591398 / TAU; // time unit 1/(2π) yr
    const dt = T / 20000;
    for (let n = 0; n < 20000; n++) sys.step(dt);
    expect(Math.hypot(sys.b[0].x - x1[0], sys.b[0].y - x1[1])).toBeLessThan(1e-4);
    expect(G).toBeCloseTo(4 * Math.PI * Math.PI, 12);
  });
});

describe('pendulums', () => {
  it('single pendulum: measured period matches the elliptic-integral formula up to 170°', () => {
    for (const deg of [10, 90, 170]) {
      const f = singleDeriv(9.81, 1, 0);
      let y = [(deg * Math.PI) / 180, 0], t = 0;
      const h = 2e-4, cross: number[] = [];
      while (cross.length < 3 && t < 30) { const w0 = y[1]; y = rk4(f, y, h); t += h; if (w0 > 0 && y[1] <= 0) cross.push(t - h * (y[1] / (y[1] - w0))); }
      const Tm = cross[2] - cross[1];
      expect(Math.abs(Tm / exactPeriod(9.81, 1, (deg * Math.PI) / 180) - 1)).toBeLessThan(1e-4);
    }
  });
  it('double pendulum: energy drift below 1e-6 of mgL over 20 s of chaotic motion', () => {
    const P = { m1: 1, m2: 1, L1: 1, L2: 1, g: 9.81 };
    const f = doubleDeriv(P);
    let y = [(120 * Math.PI) / 180, (-20 * Math.PI) / 180, 0, 0];
    const E0 = doubleEnergy(P, y).E;
    for (let n = 0; n < 40000; n++) y = rk4(f, y, 5e-4);
    expect(Math.abs(doubleEnergy(P, y).E - E0) / (2 * 9.81 * 2)).toBeLessThan(1e-6);
  });
  it('small-amplitude double pendulum oscillates at the two normal-mode frequencies', () => {
    // equal masses and lengths: ω² = (g/L)(2 ∓ √2)
    const P = { m1: 1, m2: 1, L1: 1, L2: 1, g: 9.81 };
    const f = doubleDeriv(P);
    for (const [ratio, w2] of [[Math.SQRT2, 9.81 * (2 - Math.SQRT2)], [-Math.SQRT2, 9.81 * (2 + Math.SQRT2)]]) {
      let y = [0.001, 0.001 * ratio, 0, 0];
      const ts: number[] = [], xs: number[] = [];
      for (let n = 0; n < 20000; n++) { y = rk4(f, y, 5e-4); ts.push((n + 1) * 5e-4); xs.push(y[0]); }
      expect(zeroCrossFreq(ts, xs) * 2 * Math.PI).toBeCloseTo(Math.sqrt(w2), 2);
    }
  });
});

describe('driven oscillator', () => {
  const base: Osc = { m: 1, k: 40, c: 2 * 0.05 * Math.sqrt(40), F0: 0.5, w: 0 };
  it('lock-in amplitude and phase match the steady state within 0.5 %', () => {
    for (const fr of [0.4, 0.95, 1.0066, 1.6]) {
      const o = { ...base, w: 2 * Math.PI * fr };
      const s = { x: 0, v: 0, t: 0 }, h = 1 / (400 * 1.0066);
      const T = 1 / fr, settle = Math.max(8 / (0.05 * Math.sqrt(40)), 10 * T);
      const ts: number[] = [], xs: number[] = [];
      while (s.t < settle + 20 * T) { oscStep(o, s, h); if (s.t > settle) { ts.push(s.t); xs.push(s.x); } }
      const nper = Math.floor((ts[ts.length - 1] - ts[0]) / T); const tEnd = ts[0] + nper * T;
      const keep = ts.map((t, i) => [t, xs[i]]).filter(([t]) => t < tEnd);
      const L = lockIn(keep.map((q) => q[0]), keep.map((q) => q[1]), o.w);
      const th = steady(o);
      expect(Math.abs(L.A / th.A - 1)).toBeLessThan(0.005);
      expect(Math.abs(L.delta - th.delta)).toBeLessThan(0.01);
    }
  });
  it('free ringing decays at the rate ζω₀', () => {
    const o = { ...base, F0: 0 };
    const s = { x: 0.2, v: 0, t: 0 };
    const h = 1e-3, peaks: [number, number][] = [];
    let prev = s.v;
    while (s.t < 12) { oscStep(o, s, h); if (prev > 0 && s.v <= 0) peaks.push([s.t, s.x]); prev = s.v; }
    const rate = Math.log(peaks[0][1] / peaks[peaks.length - 1][1]) / (peaks[peaks.length - 1][0] - peaks[0][0]);
    expect(rate).toBeCloseTo(0.05 * Math.sqrt(40), 3);
  });
  it('steady state: mean drive power equals mean dissipated power', () => {
    const o = { ...base, w: 2 * Math.PI * 0.9 };
    const s = { x: 0, v: 0, t: 0 }, h = 1e-3;
    while (s.t < 60) oscStep(o, s, h);
    let pin = 0, pout = 0;
    const T = 1 / 0.9, t1 = s.t + 20 * T;
    while (s.t < t1) { pin += o.F0 * Math.cos(o.w * s.t) * s.v; pout += o.c * s.v * s.v; oscStep(o, s, h); }
    expect(Math.abs(pin / pout - 1)).toBeLessThan(0.005);
  });
});

describe('charged particles (Boris)', () => {
  const qm = 1.602176634e-19 / 1.67262192e-27, B = 0.2;
  it('pure magnetic field: kinetic energy constant to 1e-12', () => {
    const p: Particle = { r: [0, 0, 0], v: [3e5, 0, 1e5] };
    const K0 = speed2(p.v), Tc = (2 * Math.PI) / (qm * B);
    for (let n = 0; n < 10000; n++) borisStep(p, qm, Tc / 200, uniform([0, 0, 0], [0, 0, B]));
    expect(Math.abs(speed2(p.v) / K0 - 1)).toBeLessThan(1e-12);
  });
  it('Larmor radius and gyro-period match within 0.1 %', () => {
    const v = 3e5, p: Particle = { r: [0, 0, 0], v: [v, 0, 0] }, Tc = (2 * Math.PI) / (qm * B);
    let ymin = 0, ymax = 0;
    for (let n = 0; n < 200; n++) { borisStep(p, qm, Tc / 200, uniform([0, 0, 0], [0, 0, B])); ymin = Math.min(ymin, p.r[1]); ymax = Math.max(ymax, p.r[1]); }
    expect(Math.abs((ymax - ymin) / 2 / (v / (qm * B)) - 1)).toBeLessThan(1e-3);
    expect(Math.hypot(p.r[0], p.r[1])).toBeLessThan(2e-3 * (v / (qm * B)));
  });
  it('E×B drift equals E/B within 0.5 %', () => {
    const E = 4e4, p: Particle = { r: [0, 0, 0], v: [3e5, 0, 0] }, Tc = (2 * Math.PI) / (qm * B);
    for (let n = 0; n < 200 * 20; n++) borisStep(p, qm, Tc / 200, uniform([0, E, 0], [0, 0, B]));
    expect(Math.abs(p.r[0] / (20 * Tc) / (E / B) - 1)).toBeLessThan(0.005);
  });
  it('magnetic bottle: magnetic moment varies by less than 2 %', () => {
    const v = 3e5, a = (50 * Math.PI) / 180, L = (v / (qm * B)) * 15, Tc = (2 * Math.PI) / (qm * B);
    const p: Particle = { r: [0, 0, 0], v: [v * Math.sin(a), 0, v * Math.cos(a)] };
    const f = mirror(B, L);
    const mu = () => { const Bv = f(p.r).B; const Bm = Math.hypot(...Bv); const vpar = (p.v[0] * Bv[0] + p.v[1] * Bv[1] + p.v[2] * Bv[2]) / Bm; return (speed2(p.v) - vpar * vpar) / Bm; };
    const m0 = mu(); let dev = 0, zmax = 0;
    for (let n = 0; n < 200 * 300; n++) { borisStep(p, qm, Tc / 200, f); dev = Math.max(dev, Math.abs(mu() / m0 - 1)); zmax = Math.max(zmax, Math.abs(p.r[2])); }
    expect(dev).toBeLessThan(0.02);
    expect(zmax).toBeLessThan(2 * L); // trapped
  });
});
