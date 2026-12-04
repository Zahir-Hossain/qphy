// Thin films, drum modes and laser dynamics.
import { describe, it, expect } from 'vitest';
import { stackRT, reflectance, airyR, braggStack, reflectedLinear, reflectedXYZ } from '../src/engines/thinfilm';

describe('thin films (characteristic matrices)', () => {
  it('a single film matches the closed-form Airy result for s and p at several angles', () => {
    for (const [n1, n2, d] of [[1.33, 1, 420], [1.38, 1.52, 99.6], [1.47, 1.33, 1300]]) for (const th of [0, 0.5, 1.2]) for (const l of [400, 555, 700]) for (const pol of ['s', 'p'] as const)
      expect(Math.abs(stackRT(1, [{ n: n1, d }], n2, l, th, pol).R - airyR(1, n1, n2, d, l, th, pol))).toBeLessThan(1e-12);
  });
  it('R + T = 1 for absorption-free stacks', () => {
    const st = [...braggStack(2.4, 1.46, 5, 550), { n: 1.8, d: 77 }];
    for (const th of [0, 0.4, 1.0]) for (const l of [420, 550, 690]) for (const pol of ['s', 'p'] as const) { const { R, T } = stackRT(1, st, 1.52, l, th, pol); expect(Math.abs(R + T - 1)).toBeLessThan(1e-12); }
  });
  it('zero thickness gives the bare Fresnel reflectance; a vanishing free film reflects nothing', () => {
    expect(Math.abs(reflectance(1, [{ n: 1.38, d: 0 }], 1.52, 550, 0) - ((1.52 - 1) / 2.52) ** 2)).toBeLessThan(1e-14);
    expect(reflectance(1, [{ n: 1.33, d: 1 }], 1, 550, 0)).toBeLessThan(2e-4);
  });
  it('a quarter-wave coating has R = ((n₀nₛ − n₁²)/(n₀nₛ + n₁²))² at its design wavelength', () => {
    const n1 = 1.38, ns = 1.52, l0 = 550;
    expect(Math.abs(reflectance(1, [{ n: n1, d: l0 / (4 * n1) }], ns, l0, 0) - ((ns - n1 * n1) / (ns + n1 * n1)) ** 2)).toBeLessThan(1e-14);
  });
  it('a Bragg mirror (HL)ᴺ reaches R = ((1 − Y)/(1 + Y))², Y = nₛ(n_H/n_L)²ᴺ, at λ₀', () => {
    const nH = 2.4, nL = 1.46, ns = 1.52, N = 6, Y = ns * (nH / nL) ** (2 * N);
    expect(Math.abs(reflectance(1, braggStack(nH, nL, N, 600), ns, 600, 0) - ((1 - Y) / (1 + Y)) ** 2)).toBeLessThan(1e-12);
  });
  it('a perfect reflector under D65 is sRGB white, and its luminance is 1', () => {
    const w = reflectedLinear(() => 1, 'D65');
    for (const c of w) expect(Math.abs(c - 1)).toBeLessThan(0.002);
    expect(reflectedXYZ(() => 1, 'D65')[1]).toBeCloseTo(1, 12);
  });
});

import { besselJ, besselZeros, modeSet, PolarGrid, malletVelocity, strike } from '../src/engines/drum';

describe('circular membrane', () => {
  it('Bessel functions match reference values (mpmath, 30 digits) to 10⁻¹³', () => {
    for (const [m, x, v] of [[0, 1, 0.7651976865579666], [1, 1, 0.4400505857449335], [0, 10, -0.2459357644513483], [2, 3, 0.4860912605858911], [5, 12.5, 0.03473769976223973]]) expect(Math.abs(besselJ(m, x) - v), `J${m}(${x})`).toBeLessThan(1e-13);
  });
  it('zeros of J_m match reference values (mpmath) to 10⁻¹²', () => {
  // Solver reference values at full precision; the nearest double is what the solver
  // actually produces, so the literal is kept rather than trimmed to round-trip.
  // eslint-disable-next-line no-loss-of-precision
    const ref: [number, number[]][] = [[0, [2.404825557695773, 5.520078110286311, 8.653727912911012]], [1, [3.831705970207512, 7.015586669815619]], [2, [5.135622301840683]], [3, [6.380161895923984]]];
    for (const [m, zs] of ref) besselZeros(m, zs.length).forEach((z, i) => expect(Math.abs(z - zs[i]), `j${m},${i + 1}`).toBeLessThan(1e-12));
  });
  it('mode shapes are orthogonal with the stated norms on the quadrature grid', () => {
    const modes = modeSet(4, 3), g = new PolarGrid(48, 64), sh = modes.map((m) => g.shape(m));
    for (let a = 0; a < modes.length; a++) for (let b = a; b < modes.length; b++) {
      const v = g.dot(sh[a], sh[b]);
      if (a === b) expect(Math.abs(v / modes[a].norm - 1)).toBeLessThan(1e-10); else expect(Math.abs(v)).toBeLessThan(1e-10);
    }
  });
  it('a strike at the centre excites only axisymmetric modes; the modes rebuild the mallet profile', () => {
    const modes = modeSet(8, 6), g = new PolarGrid(48, 72), sh = modes.map((m) => g.shape(m));
    const b = strike(g, modes, sh, malletVelocity(g, 0, 0, 0.12));
    modes.forEach((m, k) => { if (m.m > 0) expect(Math.abs(b[k])).toBeLessThan(1e-12); });
    const v0 = malletVelocity(g, 0.5, 0.7, 0.15), bb = strike(g, modes, sh, v0);
    const rec = new Float64Array(v0.length); modes.forEach((m, k) => { for (let i = 0; i < rec.length; i++) rec[i] += bb[k] * m.j * sh[k][i]; });
    const diff = Float64Array.from(v0, (x, i) => x - rec[i]);
    expect(g.dot(diff, diff) / g.dot(v0, v0)).toBeLessThan(0.01);
  });
});

import { Laser, relaxation, steady, qswitch } from '../src/engines/laser';

describe('laser rate equations', () => {
  it('settles to the exact steady state above and below threshold', () => {
    for (const r of [0.5, 2, 5]) {
      const p = { r, kappa: 2000, beta: 1e-8 }, L = new Laser(p, 0, 1e-12);
      L.advance(60);
      const ss = steady(p);
      expect(Math.abs(L.phi / ss.phi - 1), `r = ${r}`).toBeLessThan(1e-6);
      expect(Math.abs(L.n / ss.n - 1), `r = ${r}`).toBeLessThan(1e-6);
    }
  });
  it('relaxation oscillations match the linearised frequency within 1 %', () => {
    const p = { r: 3, kappa: 5000, beta: 1e-9 }, L = new Laser(p, 0, 1e-12);
    L.advance(40);
    L.n *= 1.002; // small kick
    const peaks: number[] = []; let a = 0, b = 0;
    L.advance(4, 1, p.r, 1e-10, (s, _n, phi) => { if (b > a && b > phi && peaks.length < 20) peaks.push(s); a = b; b = phi; });
    const T = (peaks[peaks.length - 1] - peaks[1]) / (peaks.length - 2);
    expect(Math.abs((2 * Math.PI) / T / relaxation(p.r, p.kappa).omega - 1)).toBeLessThan(0.01);
  });
  it('a Q-switched pulse matches the Wagner–Lengyel peak and extraction within 2 %', () => {
    const p = { r: 3, kappa: 4000, beta: 1e-10 }, L = new Laser(p, 0, 1e-15);
    L.advance(3, 1e6); // pump with the cavity blocked
    const ni = L.n; let peak = 0, nmin = ni;
    // the pulse is over within 0.01 τ; the final inversion is the minimum reached just after it
    L.advance(0.05, 1, p.r, 1e-10, (_s, n, phi) => { peak = Math.max(peak, phi); nmin = Math.min(nmin, n); });
    const th = qswitch(ni, p.kappa);
    expect(Math.abs(peak / th.peak - 1)).toBeLessThan(0.02);
    expect(Math.abs((ni - nmin) / ni / th.efficiency - 1)).toBeLessThan(0.02);
  });
});
