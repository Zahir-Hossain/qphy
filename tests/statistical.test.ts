// Statistical physics, dynamical systems and the remaining CPU engines.
// Every claim in a study's "How it is checked" list that says "unit test" is exercised here
// or in classical.test.ts / quantum.test.ts.
import { describe, it, expect } from 'vitest';
import { Ising, onsagerM, onsagerU, RNG } from '../src/engines/ising';
import { LJ, mb2d } from '../src/engines/md';
import { Heat } from '../src/engines/heat';
import { bateman, DecayMC, fitHalfLife } from '../src/engines/decay';
import { lorenzF, Benettin, fixedPoints } from '../src/engines/lorenz';
import { rk4 } from '../src/engines/pendulum';
import { lorentzFreqs, kuramotoStep, order } from '../src/engines/kuramoto';
import { chainMatrix, jacobiEigen, Modes } from '../src/engines/modes';
import { phantomAt, radon, rampKernel, filterProjection, backProject } from '../src/engines/ct';
import { grayScottStepCPU } from '../src/engines/grayscott';
import { YeeTMz } from '../src/engines/fdtd';

const TC_ = 2 / Math.log(1 + Math.SQRT2);
const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
/** Standard error of a correlated series by blocking into 20 blocks. */
const blockErr = (a: number[], nb = 20) => { const m = Math.floor(a.length / nb); const b = Array.from({ length: nb }, (_, i) => mean(a.slice(i * m, (i + 1) * m))); const mb = mean(b); return Math.sqrt(b.reduce((s, v) => s + (v - mb) ** 2, 0) / (nb * (nb - 1))); };

describe('Random numbers', () => {
  it('xoshiro128** output is uniform and serially uncorrelated (10⁶ draws)', () => {
    const r = new RNG(2024), n = 1e6, bins = new Array(100).fill(0);
    let s = 0, c = 0, prev = r.next();
    for (let i = 0; i < n; i++) { const x = r.next(); s += x; c += (x - 0.5) * (prev - 0.5); prev = x; bins[Math.floor(x * 100)]++; }
    const chi = bins.reduce((a, b) => a + (b - n / 100) ** 2 / (n / 100), 0);
    expect(Math.abs(s / n - 0.5)).toBeLessThan(5 * Math.sqrt(1 / 12 / n));
    expect(Math.abs((12 * c) / n)).toBeLessThan(5 / Math.sqrt(n));
    expect(chi).toBeLessThan(148); // p = 0.001 point for 99 degrees of freedom
  });
});

describe('Ising model', () => {
  it('⟨|m|⟩ at T = 1.5 on 64² matches Onsager–Yang within 0.01', () => {
    const s = new Ising(64, 7, 'up');
    for (let k = 0; k < 500; k++) s.metropolis(1.5, 0);
    const m: number[] = [];
    for (let k = 0; k < 3000; k++) { s.metropolis(1.5, 0); m.push(Math.abs(s.magnetisation())); }
    expect(Math.abs(mean(m) - onsagerM(1.5))).toBeLessThan(0.01);
  });
  it('Onsager’s exact energy reduces to the high-temperature series at T = 5', () => {
    const t = Math.tanh(1 / 5);
    expect(Math.abs(onsagerU(5) - (-2 * t - (1 - t * t) * (4 * t ** 3 + 12 * t ** 5 + 36 * t ** 7)))).toBeLessThan(1e-3);
    expect(onsagerU(TC_)).toBeCloseTo(-Math.SQRT2, 6);
  });
  it('energy per spin at T = 5 agrees with Onsager’s exact result within 0.01', () => {
    const T = 5, eHT = onsagerU(T);
    const s = new Ising(64, 3);
    for (let k = 0; k < 200; k++) s.metropolis(T, 0);
    const e: number[] = [];
    for (let k = 0; k < 2000; k++) { s.metropolis(T, 0); e.push(s.energy()); }
    expect(Math.abs(mean(e) - eHT)).toBeLessThan(0.01);
  });
  it('Metropolis and Wolff agree on ⟨|m|⟩ at T = 2.0 within statistical error', () => {
    const L = 32, T = 2.0;
    const a = new Ising(L, 11, 'up'), b = new Ising(L, 12, 'up');
    for (let k = 0; k < 500; k++) { a.metropolis(T, 0); for (let q = 0; q < 10; q++) b.wolff(T); }
    const ma: number[] = [], mbv: number[] = [];
    for (let k = 0; k < 6000; k++) { a.metropolis(T, 0); ma.push(Math.abs(a.magnetisation())); }
    for (let k = 0; k < 6000; k++) { for (let q = 0; q < 3; q++) b.wolff(T); mbv.push(Math.abs(b.magnetisation())); }
    const d = Math.abs(mean(ma) - mean(mbv)), err = Math.hypot(blockErr(ma), blockErr(mbv));
    expect(d).toBeLessThan(4 * err + 1e-3);
  });
});

describe('Lennard-Jones molecular dynamics', () => {
  it('isolated system: total energy drift below 0.1 % over 10⁴ steps', () => {
    const r = new RNG(4); const g = new LJ(200, 20, 20, 1.0, false, () => r.next());
    for (let k = 0; k < 500; k++) g.step(0.002);
    const E0 = g.kinetic() + g.pot;
    let worst = 0;
    for (let k = 0; k < 10000; k++) { g.step(0.002); if (k % 100 === 0) worst = Math.max(worst, Math.abs(g.kinetic() + g.pot - E0)); }
    expect(worst / Math.abs(g.kinetic())).toBeLessThan(1e-3); // relative to the kinetic energy
  });
  it('total momentum stays zero to rounding error', () => {
    const r = new RNG(5); const g = new LJ(150, 16, 16, 1.2, false, () => r.next());
    for (let k = 0; k < 2000; k++) g.step(0.002);
    let px = 0, py = 0; for (let k = 0; k < g.N; k++) { px += g.vx[k]; py += g.vy[k]; }
    expect(Math.hypot(px, py)).toBeLessThan(1e-10);
  });
  it('speeds of a dilute hot gas follow 2D Maxwell–Boltzmann (chi-square)', () => {
    const r = new RNG(6); const g = new LJ(1000, 110, 110, 2.0, false, () => r.next());
    for (let k = 0; k < 1000; k++) g.step(0.002);
    const nb = 16, counts = new Array(nb).fill(0);
    let n = 0, Tm = 0;
    // ten snapshots about one collision time apart
    for (let s = 0; s < 10; s++) { for (let k = 0; k < 1500; k++) g.step(0.002); Tm += g.temperature() / 10; }
    const g2 = g; // reuse the equilibrated gas; collect with the mean temperature fixed
    const vmax = 4 * Math.sqrt(Tm);
    for (let s = 0; s < 10; s++) { for (let k = 0; k < 1500; k++) g2.step(0.002); for (let k = 0; k < g2.N; k++) { const v = Math.hypot(g2.vx[k], g2.vy[k]); const b = Math.floor((v / vmax) * nb); if (b < nb) counts[b]++; n++; } }
    let chi = 0, dof = 0;
    for (let b = 0; b < nb; b++) {
      const v0 = (b / nb) * vmax, v1 = ((b + 1) / nb) * vmax;
      const e = n * (Math.exp((-v0 * v0) / (2 * Tm)) - Math.exp((-v1 * v1) / (2 * Tm)));
      if (e > 5) { chi += (counts[b] - e) ** 2 / e; dof++; }
    }
    // The 37.7 below is the p = 0.001 point of χ² for ~15 degrees of freedom, so it is
    // only the right threshold while roughly that many bins actually contribute. dof was
    // computed here and then discarded, which meant a run where few bins passed the e > 5
    // cut would have been tested far more leniently with nobody the wiser. Measured: 16.
    expect(dof).toBeGreaterThanOrEqual(14);
    // p = 0.001 point of χ² with ~15 degrees of freedom is 37.7; allow ×2 for residual correlation between snapshots
    expect(chi / 2).toBeLessThan(37.7);
    expect(mb2d(Math.sqrt(Tm), Tm)).toBeCloseTo(Math.exp(-0.5) / Math.sqrt(Tm), 12);
  }, 120000);
  it('dilute gas pressure approaches the ideal value ρk_BT', () => {
    const r = new RNG(7); const g = new LJ(100, 60, 60, 2.0, false, () => r.next());
    for (let k = 0; k < 1000; k++) g.step(0.002);
    const P: number[] = [], Pid: number[] = [];
    for (let k = 0; k < 5000; k++) { g.step(0.002); if (k % 10 === 0) { P.push(g.pressure()); Pid.push((g.N * g.temperature()) / (g.Lx * g.Ly)); } }
    // second virial correction at ρ = 0.028, T = 2 is about +2 %; 5 % covers it plus noise
    expect(Math.abs(mean(P) / mean(Pid) - 1)).toBeLessThan(0.05);
  });
});

describe('Heat equation', () => {
  it('insulated edges conserve ΣT to 10⁻¹⁰', () => {
    const h = new Heat(60, 40, 1, 1, 20);
    for (let j = 15; j < 25; j++) for (let i = 20; i < 30; i++) h.T[j * 60 + i] = 300;
    const s0 = h.total();
    for (let k = 0; k < 2000; k++) h.step('insulated', 0);
    expect(Math.abs(h.total() / s0 - 1)).toBeLessThan(1e-10);
  });
  it('a Gaussian spot decays as the exact 2D solution within 1 %', () => {
    const W = 101, h = new Heat(W, W, 1, 1, 0), s0 = 4;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) h.T[j * W + i] = Math.exp(-((i - 50) ** 2 + (j - 50) ** 2) / (2 * s0 * s0));
    for (let k = 0; k < 200; k++) h.step('insulated', 0);
    const exact = (s0 * s0) / (s0 * s0 + 2 * h.alpha * h.t);
    expect(Math.abs(h.T[50 * W + 50] / exact - 1)).toBeLessThan(0.01);
  });
  it('steady state between two reservoirs is linear within 0.5 %', () => {
    const W = 40, H = 8, h = new Heat(W, H, 1, 1, 50);
    for (let j = 0; j < H; j++) { h.hold[j * W] = 1; h.T[j * W] = 100; h.hold[j * W + W - 1] = 1; h.T[j * W + W - 1] = 0; }
    for (let k = 0; k < 40000; k++) h.step('insulated', 0);
    let worst = 0;
    for (let i = 0; i < W; i++) worst = Math.max(worst, Math.abs(h.T[4 * W + i] - (100 * (W - 1 - i)) / (W - 1)));
    expect(worst / 100).toBeLessThan(0.005);
  });
});

describe('Radioactive decay', () => {
  it('mean of 200 Monte Carlo runs agrees with Bateman within 3 standard errors', () => {
    const N = 1000, lA = Math.LN2 / 10, lB = Math.LN2 / 3, dt = 3 / 60, steps = 400;
    const sumsA = new Array(steps).fill(0), sumsB = new Array(steps).fill(0), sqA = new Array(steps).fill(0), sqB = new Array(steps).fill(0);
    for (let r = 0; r < 200; r++) {
      const mc = new DecayMC(N, 100 + r);
      for (let k = 0; k < steps; k++) { const { nA, nB } = mc.step(dt, lA, lB, true); sumsA[k] += nA; sumsB[k] += nB; sqA[k] += nA * nA; sqB[k] += nB * nB; }
    }
    let worst = 0;
    for (let k = 9; k < steps; k += 10) {
      const t = (k + 1) * dt, ex = bateman(N, lA, lB, t, true);
      for (const [s, q, e] of [[sumsA[k], sqA[k], ex.A], [sumsB[k], sqB[k], ex.B]] as const) {
        const m = s / 200, se = Math.sqrt(Math.max(q / 200 - m * m, 1e-9) / 199);
        worst = Math.max(worst, Math.abs(m - e) / se);
      }
    }
    expect(worst).toBeLessThan(3.5); // 80 comparisons: the largest of them may brush 3σ by chance
  });
  it('fitted half-life from 10 000 nuclei is within 3 % of the input', () => {
    const half = 8, l = Math.LN2 / half, dt = half / 60, mc = new DecayMC(10000, 9);
    const t: number[] = [], a: number[] = [];
    for (let k = 0; k < 360; k++) { const { nA } = mc.step(dt, l, 0, false); t.push(mc.t); a.push(nA); }
    expect(Math.abs(fitHalfLife(t, a) / half - 1)).toBeLessThan(0.03);
  });
});

describe('Lorenz system', () => {
  it('largest Lyapunov exponent at the classic parameters lies in 0.85–0.97', () => {
    const p = { sigma: 10, rho: 28, beta: 8 / 3 }, f = lorenzF(p);
    let y = [1, 1, 1]; for (let k = 0; k < 5000; k++) y = rk4(f, y, 0.002);
    const b = new Benettin(p, y);
    for (let k = 0; k < 100000; k++) b.step(0.002, f);
    expect(b.value).toBeGreaterThan(0.85); expect(b.value).toBeLessThan(0.97);
  });
  it('at ρ = 14 trajectories converge to C± within 10⁻⁶', () => {
    const p = { sigma: 10, rho: 14, beta: 8 / 3 }, f = lorenzF(p), C = fixedPoints(p);
    for (const y0 of [[1, 1, 1], [-3, 2, 20]]) {
      let y = y0; for (let k = 0; k < 150000; k++) y = rk4(f, y, 0.002);
      const d = Math.min(...C.map((c) => Math.hypot(y[0] - c[0], y[1] - c[1], y[2] - c[2])));
      expect(d).toBeLessThan(1e-6);
    }
  });
});

describe('Kuramoto oscillators', () => {
  const gamma = 0.5;
  const run = (N: number, K: number, seed: number, T: number) => {
    const rng = new RNG(seed), w = lorentzFreqs(N, gamma, rng), th = Float64Array.from({ length: N }, () => rng.next() * 2 * Math.PI);
    const rs: number[] = [];
    for (let k = 0; k * 0.02 < T; k++) { kuramotoStep(th, w, K, 0.02); if (k * 0.02 > T / 2) rs.push(order(th).r); }
    return mean(rs);
  };
  it('with K = 0 r stays at the incoherent level ~1/√N', () => {
    const N = 400, r = run(N, 0, 3, 20);
    expect(r).toBeLessThan(3 / Math.sqrt(N));
  });
  it('r(K) for N = 2000 matches √(1 − 2γ/K) within 0.05 for K ≥ 1.5 K_c', () => {
    for (const K of [1.5, 2, 3]) { const th = Math.sqrt(1 - (2 * gamma) / K); expect(Math.abs(run(2000, K, 21, 60) - th)).toBeLessThan(0.05); }
  }, 120000);
});

describe('Normal modes', () => {
  it('uniform chain eigenfrequencies match 2√(k/m) sin(nπ/2(N+1)) to 10⁻¹⁰', () => {
    const N = 12, k = 3, m = 0.7, e = jacobiEigen(chainMatrix(N, k, k, m));
    e.vals.forEach((v, i) => expect(Math.abs(Math.sqrt(v) - 2 * Math.sqrt(k / m) * Math.sin(((i + 1) * Math.PI) / (2 * (N + 1))))).toBeLessThan(1e-10));
  });
  it('total energy is constant along the exact motion', () => {
    const N = 8, k = 2, A = chainMatrix(N, k, k, 1), x0 = Array.from({ length: N }, (_, i) => Math.sin(i) * 0.3), v0 = new Array(N).fill(0).map((_, i) => 0.1 * i);
    const md = new Modes(A, x0, v0);
    const E = (t: number) => { const x = md.x(t), v = md.v(t); let e = 0; for (let i = 0; i < N; i++) e += 0.5 * v[i] ** 2; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) e += 0.5 * x[i] * A[i][j] * x[j]; return e; };
    const E0 = E(0);
    for (const t of [0.7, 13.1, 250.4]) expect(Math.abs(E(t) / E0 - 1)).toBeLessThan(1e-10);
    expect(Math.abs(md.modeEnergy().reduce((a, b) => a + b) / E0 - 1)).toBeLessThan(1e-10);
  });
  it('two coupled oscillators exchange energy with beat period 2π/(ω₂ − ω₁)', () => {
    // walls k0 = 4, coupling k = 0.5 between the two masses
    const A = [[4.5, -0.5], [-0.5, 4.5]], md = new Modes(A, [1, 0], [0, 0]);
    const Tb = (2 * Math.PI) / (md.w[1] - md.w[0]);
    const e1 = (t: number) => { const x = md.x(t), v = md.v(t); return 0.5 * v[0] ** 2 + 0.5 * 4.5 * x[0] ** 2; };
    // x₁ = cos(Σt/2)cos(Δt/2): mass 1 is at rest at t = Tb/2 apart from a term of order Δ/Σ, and full again at Tb
    expect(e1(Tb / 2) / e1(0)).toBeLessThan(0.01);
    expect(e1(Tb) / e1(0)).toBeGreaterThan(0.99);
    expect(Math.abs(md.x(3.3)[0] - 0.5 * (Math.cos(2 * 3.3) + Math.cos(Math.sqrt(5) * 3.3)))).toBeLessThan(1e-12);
  });
});

describe('Computed tomography', () => {
  it('analytic projections agree with numerical line integrals within 0.5 %', () => {
    for (const [t, th] of [[0, 0], [0.2, 0.7], [-0.35, 1.9], [0.5, 2.6]]) {
      const c = Math.cos(th), s = Math.sin(th), h = 2e-5;
      let sum = 0; for (let u = -1.2; u < 1.2; u += h) sum += phantomAt(t * c - u * s, t * s + u * c) * h;
      expect(Math.abs(sum - radon(t, th)) / Math.max(radon(t, th), 0.1)).toBeLessThan(0.005);
    }
  });
  it('noise-free filtered back projection has interior RMS error below 0.05 of the range', () => {
    const NI = 128, ND = 256, T = 1.05, tau = (2 * T) / (ND - 1), angles = 360, img = new Float64Array(NI * NI), h = rampKernel(ND, tau, true);
    for (let a = 0; a < angles; a++) {
      const th = (Math.PI * a) / angles, p = new Float64Array(ND);
      for (let d = 0; d < ND; d++) p[d] = radon(-T + d * tau, th);
      backProject(img, NI, filterProjection(p, h, tau), -T, tau, th, Math.PI / angles);
    }
    let se = 0, n = 0;
    for (let j = 0; j < NI; j++) for (let i = 0; i < NI; i++) {
      const x = (2 * (i + 0.5)) / NI - 1, y = 1 - (2 * (j + 0.5)) / NI;
      if (x * x / 0.6 ** 2 + y * y / 0.8 ** 2 > 1) continue; // interior of the skull
      se += (img[j * NI + i] - phantomAt(x, y)) ** 2; n++;
    }
    expect(Math.sqrt(se / n) / 1.0).toBeLessThan(0.05);
  });
});

describe('Gray–Scott reaction–diffusion (CPU reference)', () => {
  it('the uniform state u = 1, v = 0 is a fixed point', () => {
    const N = 32, u = new Float32Array(N * N).fill(1), v = new Float32Array(N * N);
    for (let k = 0; k < 200; k++) grayScottStepCPU(u, v, N, 0.037, 0.06, 0.21, 0.105, 1);
    expect(Math.max(...Array.from(u, (x) => Math.abs(x - 1)), ...Array.from(v, Math.abs))).toBe(0);
  });
});

describe('Maxwell (Yee FDTD, CPU reference)', () => {
  const planeWave = (eps: number, cellsPerLambda: number) => {
    // periodic in x, line source across the width: a plane wave travelling along y.
    // Lock-in amplitude at every cell between y1 and y2, unwrapped phase, slope = k.
    const W = 4, H = 2400, g = new YeeTMz(W, H, 0.5, true);
    g.eps.fill(eps);
    const n = Math.sqrt(eps), v = 1 / n, lam0 = cellsPerLambda * n, omega = (2 * Math.PI) / lam0;
    const y1 = 300, y2 = 800, re = new Float64Array(H), im = new Float64Array(H);
    const n0 = Math.round((2 * 760) / v) + 400, n1 = n0 + 2400;
    for (let s = 0; s < n1; s++) {
      g.stepH(); g.stepE();
      const t = g.n * g.S, env = Math.min(1, t / 60);
      for (let i = 0; i < W; i++) g.Ez[40 * W + i] += 0.05 * env * Math.sin(omega * t);
      if (g.n >= n0) for (let y = y1; y <= y2; y++) { const e = g.Ez[y * W + 1]; re[y] += e * Math.cos(omega * t); im[y] -= e * Math.sin(omega * t); }
    }
    let prev = Math.atan2(im[y1], re[y1]), unwrapped = prev, sx = 0, sy = 0, sxx = 0, sxy = 0, m = 0;
    for (let y = y1; y <= y2; y++) {
      const ph = Math.atan2(im[y], re[y]);
      let d = ph - prev; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); unwrapped += d; prev = ph;
      sx += y; sy += unwrapped; sxx += y * y; sxy += y * unwrapped; m++;
    }
    const k = Math.abs((m * sxy - sx * sy) / (m * sxx - sx * sx));
    return omega / k;
  };
  it('plane-wave speed in vacuum and glass matches c and c/n within 1 % at 20 cells per wavelength', () => {
    expect(Math.abs(planeWave(1, 20) - 1)).toBeLessThan(0.01);
    expect(Math.abs(planeWave(2.25, 20) / (1 / 1.5) - 1)).toBeLessThan(0.01);
  });
  it('field energy is conserved to 0.1 % in a closed conducting box', () => {
    const W = 80, H = 60, g = new YeeTMz(W, H, 0.5);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      if (i === 0 || j === 0 || i === W - 1 || j === H - 1) g.pec[j * W + i] = 1;
      else g.Ez[j * W + i] = Math.exp(-((i - 30) ** 2 + (j - 25) ** 2) / 18);
      if (i > 45) g.eps[j * W + i] = 2.25;
    }
    // energy at integer time levels: ½Σε Ez² + ½Σ H^{n−½}·H^{n+½} is the scheme's conserved form
    const cons = () => { const hx = Float64Array.from(g.Hx), hy = Float64Array.from(g.Hy); g.stepH(); let e = 0; for (let k = 0; k < g.Ez.length; k++) e += g.eps[k] * g.Ez[k] ** 2 + hx[k] * g.Hx[k] + hy[k] * g.Hy[k]; g.stepE(); return 0.5 * e; };
    const E0 = cons();
    let worst = 0;
    for (let s = 0; s < 3000; s++) { const e = cons(); worst = Math.max(worst, Math.abs(e / E0 - 1)); }
    expect(worst).toBeLessThan(1e-3);
    expect(g.energy()).toBeGreaterThan(0);
  });
});
