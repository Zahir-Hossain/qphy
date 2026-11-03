// Browser checks: each GPU solver against its CPU reference (same scheme, 32-bit vs 64-bit),
// plus fluid projection diagnostics. Run with `npm run test:browser`.
import { GPU } from '../../src/gl/gpu';
import { GPUWave } from '../../src/gl/wave';
import { GPUQuantum2D } from '../../src/gl/quantum2d';
import { GrayScott, GS } from '../../src/gl/grayscott';
import { Fluid } from '../../src/gl/fluid';
import { makeGrid, applySponge, makeState, stepWave, wallSegment } from '../../src/engines/wave2d';
import { stepCPU, packet2D, type Q2Grid, visscherMaxDt } from '../../src/engines/quantum2d';
import { grayScottStepCPU } from '../../src/engines/grayscott';
import { RNG } from '../../src/engines/ising';

interface Result { name: string; value: number; limit: number; pass: boolean; note: string }
const results: Result[] = [];
const check = (name: string, value: number, limit: number, note: string) => results.push({ name, value, limit, pass: value < limit, note });

const gpu = GPU.create(document.getElementById('c') as HTMLCanvasElement);
if (typeof gpu === 'string') { (window as any).__results = { error: gpu }; throw new Error(gpu); }

// 1. Ripple tank: two sources, a wall with two slits, absorbing sponge; 800 steps.
{
  const W = 200, H = 140, g = makeGrid(W, H, 1e-3, 0.25);
  applySponge(g, true);
  wallSegment(g, 100, 0, 100, 55); wallSegment(g, 100, 65, 100, 75); wallSegment(g, 100, 85, 100, 140);
  const src = [{ x: 50, y: 60, amp: 4e5, phase: 0 }, { x: 50, y: 80, amp: 4e5, phase: 1 }];
  const omega = (2 * Math.PI * 0.25) / (12 * 1e-3);
  const cpu = makeState(g), gw = new GPUWave(gpu, g);
  gw.reset();
  for (let s = 0; s < 800; s++) stepWave(g, cpu, src, omega, false, null, 0.01);
  gw.step(800, src, omega, false, null, 0.01);
  const d = gw.readAll();
  let mx = 0, er = 0;
  for (let k = 0; k < W * H; k++) { mx = Math.max(mx, Math.abs(cpu.u[k])); er = Math.max(er, Math.abs(d[4 * k] - cpu.u[k])); }
  check('ripple tank: GPU vs CPU after 800 steps', er / mx, 1e-4, `max |Δu| / max |u|; max |u| = ${mx.toExponential(3)}`);
}

// 2. Quantum slits: Visscher scheme with walls and edge absorption; 600 steps.
{
  const W = 192, H = 128, dx = 0.02, n = W * H;
  const g: Q2Grid = { W, H, dx, dt: 0, V: new Float32Array(n), wall: new Uint8Array(n), damp: new Float32Array(n).fill(1) };
  g.dt = 0.9 * visscherMaxDt(dx, 0);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i;
    if (i >= 96 && i < 100 && !((j >= 52 && j < 58) || (j >= 70 && j < 76))) g.wall[k] = 1;
    const e = Math.min(i, j, W - 1 - i, H - 1 - j);
    if (e < 16) g.damp[k] = 1 - 0.02 * ((16 - e) / 16) ** 2;
  }
  const { R, I } = packet2D(g, 1.0, 1.28, 0.2, 0.3, 30, 0);
  const q = new GPUQuantum2D(gpu, g);
  q.load(R, I);
  q.step(600);
  for (let s = 0; s < 600; s++) stepCPU(g, R, I);
  const d = q.readAll();
  let mx = 0, er = 0;
  for (let k = 0; k < n; k++) { mx = Math.max(mx, Math.hypot(R[k], I[k])); er = Math.max(er, Math.hypot(d[4 * k] - R[k], d[4 * k + 1] - I[k])); }
  check('quantum slits: GPU vs CPU after 600 steps', er / mx, 1e-4, `max |Δψ| / max |ψ|`);
}

// 3. Gray–Scott: 100 steps from the GPU's own seeded state.
{
  const gs = new GrayScott(gpu), r = new RNG(3);
  gs.seed(() => r.next());
  const N = GS.N, s0 = gs.readAll(), u = new Float32Array(N * N), v = new Float32Array(N * N);
  for (let k = 0; k < N * N; k++) { u[k] = s0[4 * k]; v[k] = s0[4 * k + 1]; }
  const F = 0.037, K = 0.06, dxg = GS.L / N;
  gs.step(100, F, K);
  for (let s = 0; s < 100; s++) grayScottStepCPU(u, v, N, F, K, GS.Du / (dxg * dxg), GS.Dv / (dxg * dxg), GS.dt);
  const d = gs.readAll();
  let er = 0;
  for (let k = 0; k < N * N; k++) er = Math.max(er, Math.abs(d[4 * k] - u[k]), Math.abs(d[4 * k + 1] - v[k]));
  check('Gray–Scott: GPU vs CPU after 100 steps', er, 1e-5, 'max absolute difference in u and v');
}

// 4. Fluid: uniform inflow with no obstacle stays uniform; with a cylinder the projected field is nearly divergence free.
{
  const W = 256, H = 128, U = 1, dt = (0.5 * (1 / H)) / U;
  const f = new Fluid(gpu, W, H);
  f.setMask(new Float32Array(W * H));
  f.reset(U);
  for (let s = 0; s < 200; s++) f.step(dt, U, true, 0, null, null, false);
  const v = f.velocity();
  let er = 0;
  for (let k = 0; k < W * H; k++) er = Math.max(er, Math.abs(v[4 * k] - U), Math.abs(v[4 * k + 1]));
  check('fluid: uniform inflow stays uniform (200 steps)', er, 1e-5, 'max |u − U|, |v|');

  const m = new Float32Array(W * H), R = 0.1 * H;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if ((i + 0.5 - 0.4 * H) ** 2 + (j + 0.5 - 0.5 * H) ** 2 < R * R) m[j * W + i] = 1;
  f.setMask(m); f.reset(U);
  const near = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const ii = i + di, jj = j + dj; if (ii >= 0 && jj >= 0 && ii < W && jj < H && m[jj * W + ii]) near[j * W + i] = 1; }
  let worstRms = 0, worstFar = 0;
  for (let s = 0; s < 400; s++) {
    f.step(dt, U, true, 0, null, null, false);
    if (s >= 100 && s % 50 === 0) {
      const dv = f.divergence(U, true); let ss = 0, far = 0;
      for (let k = 0; k < W * H; k++) { const a = Math.abs(dv[4 * k]) / H / U; ss += a * a; if (!near[k]) far = Math.max(far, a); }
      worstRms = Math.max(worstRms, Math.sqrt(ss / (W * H))); worstFar = Math.max(worstFar, far);
    }
  }
  check('fluid: RMS |∇·u|Δx/U behind a cylinder', worstRms, 0.005, 'sampled every 50 steps from step 100 to 400');
  check('fluid: max |∇·u|Δx/U away from the obstacle surface', worstFar, 0.01, 'excluding cells within two of the obstacle');
}

(window as any).__results = { results };
document.getElementById('out')!.textContent = results.map((r) => `${r.pass ? 'PASS' : 'FAIL'}  ${r.name}: ${r.value.toExponential(3)} (limit ${r.limit})  ${r.note}`).join('\n');
