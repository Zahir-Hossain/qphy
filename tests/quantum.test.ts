import { describe, it, expect } from 'vitest';
import { Schrodinger1D, ALPHA, HBAR, packetTransfer, transferT, barrierT } from '../src/engines/quantum1d';
import { stepCPU, packet2D, norm2D, visscherMaxDt, type Q2Grid } from '../src/engines/quantum2d';
import { radial, meanR, lineNm, realY } from '../src/engines/hydrogen';
import { kpF, bandEdges } from '../src/engines/bands';
import { run, probs, bloch, concurrence, apply1, GATES, zero, type Op } from '../src/engines/qubits';
import { traceRay, deflection, B_CRIT, diskRedshift } from '../src/engines/schwarzschild';
import { age, comoving, hubbleTime, particleHorizon, C_KMS, type Cosmo } from '../src/engines/cosmology';
import { planck } from '../src/lib/color';

describe('1D Schrödinger (Crank–Nicolson)', () => {
  it('conserves the norm to 1e-10 per step with hard walls', () => {
    const s = new Schrodinger1D(2048, 60, 0.02);
    for (let i = 0; i < 2048; i++) s.V[i] = s.x[i] > 30 && s.x[i] < 30.6 ? 1 : 0;
    s.gaussian(20, 3.5, Math.sqrt(0.8 / ALPHA));
    const n0 = s.norm();
    for (let k = 0; k < 2000; k++) s.step();
    expect(Math.abs(s.norm() - n0) / 2000).toBeLessThan(1e-10);
  });
  it('measured barrier transmission matches the momentum-averaged exact value for the grid barrier within 0.005', () => {
    const s = new Schrodinger1D(2048, 60, 0.02);
    for (let i = 0; i < 2048; i++) s.V[i] = s.x[i] >= 30 && s.x[i] < 30.6 ? 1 : 0;
    s.setAbsorber(true);
    const k0 = Math.sqrt(0.8 / ALPHA);
    s.gaussian(20, 3.5, k0);
    for (let k = 0; k < 6000; k++) s.step();
    const T = s.prob(30.6, 61) + s.absorbed.right;
    // the barrier as represented on the grid: whole cells centred on the grid points it covers
    const idx = Array.from(s.V).map((v, i) => (v > 0 ? i : -1)).filter((i) => i >= 0);
    const seg = { x0: (idx[0] - 0.5) * s.dx, x1: (idx[idx.length - 1] + 0.5) * s.dx, V: 1 };
    expect(Math.abs(T - packetTransfer(k0, 3.5, [seg]))).toBeLessThan(0.005);
  });
  it('transfer matrix reproduces the closed-form rectangular barrier', () => {
    for (const E of [0.3, 0.8, 1.4, 2.5]) expect(transferT(E, [{ x0: 30, x1: 30.7, V: 1 }])).toBeCloseTo(barrierT(E, 1, 0.7), 8);
  });
  it('a free Gaussian spreads as σ(t) = σ₀√(1 + (ħt/2mσ₀²)²) within 0.5 %', () => {
    const s = new Schrodinger1D(2048, 60, 0.02);
    s.gaussian(30, 1, 0);
    for (let k = 0; k < 1000; k++) s.step();
    const th = 1 * Math.sqrt(1 + ((ALPHA * s.t) / (HBAR * 1)) ** 2);
    expect(Math.abs(s.moments().sx / th - 1)).toBeLessThan(0.005);
  });
  it('energy expectation is constant within 0.2 % during scattering', () => {
    const s = new Schrodinger1D(2048, 60, 0.02);
    for (let i = 0; i < 2048; i++) s.V[i] = s.x[i] >= 30 && s.x[i] < 30.6 ? 1 : 0;
    s.gaussian(20, 3.5, Math.sqrt(0.8 / ALPHA));
    const E0 = s.moments().E;
    let dev = 0;
    for (let k = 0; k < 3000; k++) { s.step(); if (k % 100 === 0) dev = Math.max(dev, Math.abs(s.moments().E / E0 - 1)); }
    expect(dev).toBeLessThan(0.002);
  });
});

describe('2D Schrödinger (Visscher, CPU reference)', () => {
  it('conserves Visscher’s discrete probability R² + I₋I₊ to 1e-6 before any absorption', () => {
    const W = 96, H = 72, dx = 0.05;
    const g: Q2Grid = { W, H, dx, dt: 0.75 * visscherMaxDt(dx, 0), V: new Float32Array(W * H), wall: new Uint8Array(W * H), damp: new Float32Array(W * H).fill(1) };
    for (let j = 0; j < H; j++) for (let i = 40; i < 42; i++) if (Math.abs(j - 36) > 6) g.wall[j * W + i] = 1;
    const E0 = 3, k0 = Math.sqrt(E0 / ALPHA);
    const { R, I } = packet2D(g, 1.2, 1.8, 0.3, 0.5, k0, E0);
    const vprob = () => { const Ib = Float64Array.from(I); stepCPU(g, R, I); let p = 0; for (let k = 0; k < R.length; k++) p += R[k] * R[k] + Ib[k] * I[k]; return p * dx * dx; };
    const p0 = vprob();
    for (let k = 0; k < 400; k++) stepCPU(g, R, I);
    expect(Math.abs(vprob() / p0 - 1)).toBeLessThan(1e-6);
    expect(norm2D(g, R, I)).toBeGreaterThan(0.9);
  });
});

describe('hydrogen', () => {
  it('radial functions are normalised and ⟨r⟩ matches the closed form', () => {
    for (const [n, l] of [[1, 0], [2, 1], [3, 0], [4, 2], [6, 4]]) {
      let s = 0, m = 0;
      const R = 4 * n * n + 30, N = 40000;
      for (let i = 1; i <= N; i++) { const r = (i / N) * R; const v = radial(n, l, r) ** 2 * r * r * (R / N); s += v; m += v * r; }
      expect(Math.abs(s - 1)).toBeLessThan(1e-6);
      expect(m).toBeCloseTo(meanR(n, l), 3);
    }
  });
  it('real spherical harmonics are normalised on the sphere', () => {
    for (const [l, m] of [[0, 0], [1, -1], [2, 1], [3, -2], [4, 3]]) {
      let s = 0; const N = 300;
      for (let i = 0; i < N; i++) for (let j = 0; j < 2 * N; j++) { const th = ((i + 0.5) / N) * Math.PI, ph = ((j + 0.5) / (2 * N)) * 2 * Math.PI; s += realY(l, m, th, ph) ** 2 * Math.sin(th) * (Math.PI / N) * (Math.PI / N); }
      expect(s).toBeCloseTo(1, 3);
    }
  });
  it('Balmer α is 656.47 nm in vacuum', () => { expect(lineNm(2, 3)).toBeCloseTo(656.47, 1); });
});

describe('Kronig–Penney bands', () => {
  it('band edges satisfy |f(E)| = 1', () => {
    for (const [lo, hi] of bandEdges(3, 0.4, 0.1, 16)) { expect(Math.abs(Math.abs(kpF(lo, 3, 0.4, 0.1)) - 1)).toBeLessThan(1e-6); if (hi < 16) expect(Math.abs(Math.abs(kpF(hi, 3, 0.4, 0.1)) - 1)).toBeLessThan(1e-6); }
  });
  it('vanishing barrier gives the free-electron parabola folded into the zone', () => {
    const a = 0.5, bands = bandEdges(1e-6, 0.4, 0.1, 20);
    // gaps close: consecutive bands touch at E = ħ²(nπ/a)²/2m
    for (let n = 1; n < bands.length; n++) { expect(bands[n][0] - bands[n - 1][1]).toBeLessThan(1e-3); expect(bands[n - 1][1]).toBeCloseTo(ALPHA * ((n * Math.PI) / a) ** 2, 2); }
  });
  it('wide barriers shrink the lowest band onto the finite-well ground state', () => {
    const V0 = 8, w = 0.6;
    // even ground state of a finite well: α tan(αw/2) = β
    let lo = 1e-6, hi = V0 - 1e-6;
    const g = (E: number) => { const al = Math.sqrt(E / ALPHA), be = Math.sqrt((V0 - E) / ALPHA); return al * Math.tan((al * w) / 2) - be; };
    for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (g(m) > 0 || !Number.isFinite(g(m))) hi = m; else lo = m; }
    const E1 = (lo + hi) / 2;
    const [b0, b1] = bandEdges(V0, w, 1.2, 8)[0];
    expect(b1 - b0).toBeLessThan(1e-3);
    expect(Math.abs((b0 + b1) / 2 - E1)).toBeLessThan(2e-3);
  });
});

describe('qubits', () => {
  it('gates are unitary', () => {
    let s = zero();
    for (const g of ['H', 'T', 'S', 'X', 'Y']) { s = apply1(s, GATES[g](), 'A'); s = apply1(s, GATES.RY(0.7), 'B'); }
    expect(probs(s).reduce((a, b) => a + b)).toBeCloseTo(1, 14);
  });
  it('Bell state: concurrence 1, zero-length Bloch vectors, outcomes 00 and 11 only', () => {
    const s = run([{ g: 'H', q: 'A' }, { g: 'CNOT', q: 'A' }]);
    expect(concurrence(s)).toBeCloseTo(1, 12);
    expect(Math.hypot(...bloch(s, 'A'))).toBeLessThan(1e-12);
    const P = probs(s); expect(P[0]).toBeCloseTo(0.5, 12); expect(P[3]).toBeCloseTo(0.5, 12); expect(P[1] + P[2]).toBeLessThan(1e-24);
  });
  it('H·H = I and phase kickback gives |11⟩', () => {
    expect(probs(run([{ g: 'H', q: 'A' }, { g: 'H', q: 'A' }]))[0]).toBeCloseTo(1, 12);
    const ops: Op[] = [{ g: 'H', q: 'A' }, { g: 'X', q: 'B' }, { g: 'H', q: 'B' }, { g: 'CNOT', q: 'A' }, { g: 'H', q: 'A' }, { g: 'H', q: 'B' }];
    expect(probs(run(ops))[3]).toBeCloseTo(1, 12);
  });
  it('|+⟩ has Bloch vector +x', () => { const b = bloch(run([{ g: 'H', q: 'B' }]), 'B'); expect(b[0]).toBeCloseTo(1, 12); expect(b[2]).toBeCloseTo(0, 12); });
});

describe('Schwarzschild light rays', () => {
  it('bending agrees with the post-Newtonian series 4M/b + 15πM²/4b² + 128M³/3b³ + 3465πM⁴/64b⁴ within 0.3 % for b = 20 to 100 M', () => {
    for (const b of [20, 40, 100]) { const th = 4 / b + (15 * Math.PI) / (4 * b * b) + 128 / (3 * b ** 3) + (3465 * Math.PI) / (64 * b ** 4); expect(Math.abs(deflection(b) / th - 1)).toBeLessThan(0.003); }
  });
  it('rays just inside the critical impact parameter are captured, just outside escape', () => {
    expect(traceRay(50, B_CRIT * 0.999).outcome).toBe('captured');
    expect(traceRay(50, B_CRIT * 1.001).outcome).toBe('escaped');
  });
  it('redshift reduces to √(1 − 3M/r) for light emitted perpendicular to the motion', () => { expect(diskRedshift(10, 0)).toBeCloseTo(Math.sqrt(1 - 0.3), 12); });
});

describe('relativity', () => {
  const boost = (b: number, x: number, t: number) => { const g = 1 / Math.sqrt(1 - b * b); return [g * (x - b * t), g * (t - b * x)]; };
  it('interval is invariant', () => {
    const [x1, t1] = boost(0.73, 2, 1), [x2, t2] = boost(0.73, -1, 3.5);
    expect((t2 - t1) ** 2 - (x2 - x1) ** 2).toBeCloseTo((3.5 - 1) ** 2 - (-1 - 2) ** 2, 12);
  });
  it('two boosts compose by relativistic velocity addition', () => {
    const [x1, t1] = boost(0.5, ...(boost(0.6, 1.3, 2.1) as [number, number]));
    const [x2, t2] = boost((0.5 + 0.6) / (1 + 0.3), 1.3, 2.1);
    expect(x1).toBeCloseTo(x2, 12); expect(t1).toBeCloseTo(t2, 12);
  });
});

describe('cosmology', () => {
  it('matter-only universe has age 2/(3H₀)', () => {
    const c: Cosmo = { H0: 70, Om: 1, Or: 0, OL: 0 };
    expect(Math.abs(age(c) / ((2 / 3) * hubbleTime(c)) - 1)).toBeLessThan(1e-4);
  });
  it('particle horizon is exactly 2c/H₀ in a matter-only universe, and about 14.1 Gpc (46 billion light-years) for Planck 2018', () => {
    expect(Math.abs(particleHorizon({ H0: 70, Om: 1, Or: 0, OL: 0 }) / ((2 * C_KMS) / 70) - 1)).toBeLessThan(1e-6);
    const h = particleHorizon({ H0: 67.4, Om: 0.315, Or: 9.17e-5, OL: 0.685 });
    expect(h).toBeGreaterThan(13900); expect(h).toBeLessThan(14400);
  });
  it('redshifted blackbody light has exactly the spectral shape of a blackbody at T/(1+z)', () => {
    const T = 6000, z = 1.7, r = (l: number) => planck(l / (1 + z), T) / planck(l, T / (1 + z));
    const r0 = r(400e-9);
    for (const l of [450e-9, 550e-9, 700e-9, 1500e-9]) expect(Math.abs(r(l) / r0 - 1)).toBeLessThan(1e-12);
  });
  it('Planck 2018 parameters give 13.79 Gyr within 0.05', () => { expect(Math.abs(age({ H0: 67.4, Om: 0.315, Or: 9.17e-5, OL: 0.685 }) - 13.787)).toBeLessThan(0.05); });
  it('low-redshift distance approaches cz/H₀', () => { const c: Cosmo = { H0: 70, Om: 0.3, Or: 0, OL: 0.7 }; expect(comoving(c, 0.001) / ((299792.458 * 0.001) / 70)).toBeCloseTo(1, 3); });
});

describe('blackbody', () => {
  it('∫πB dλ equals σT⁴ within 0.1 % and the peak sits at b/T within 0.1 %', () => {
    for (const T of [3000, 5772, 20000]) {
      let s = 0; for (let l = 10e-9; l < 1e-3; l *= 1.0005) s += planck(l, T) * l * 0.0005;
      expect(Math.abs((Math.PI * s) / (5.670374419e-8 * T ** 4) - 1)).toBeLessThan(0.001);
      let best = 0, bl = 0; for (let l = 50e-9; l < 5e-6; l += 0.05e-9) { const v = planck(l, T); if (v > best) { best = v; bl = l; } }
      expect(Math.abs(bl / (2.897771955e-3 / T) - 1)).toBeLessThan(0.001);
    }
  });
});
