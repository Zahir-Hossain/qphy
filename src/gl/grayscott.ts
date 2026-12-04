import type { GPU } from './gpu';
import { GLSL_HEAD, GLSL_BILERP, type Swap } from './gpu';
import { MAPS } from '../lib/color';

// Gray–Scott reaction–diffusion (Pearson 1993): periodic square of side 2.5, 256² cells,
// Du = 2e-5, Dv = 1e-5, Δt = 1, five-point Laplacian, forward Euler (r = DΔt/Δx² ≈ 0.21).
const STEP = GLSL_HEAD + `
uniform sampler2D S;
uniform float F, K, ru, rv, dt;
vec2 at(ivec2 q, ivec2 n){ return texelFetch(S, (q + n) % n, 0).rg; }
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); ivec2 n = textureSize(S, 0);
  vec2 c = at(p, n);
  vec2 lap = at(p + ivec2(1,0), n) + at(p + ivec2(-1,0), n) + at(p + ivec2(0,1), n) + at(p + ivec2(0,-1), n) - 4.0 * c;
  float u = c.x, v = c.y, uvv = u * v * v;
  float un = u + dt * (ru * lap.x - uvv + F * (1.0 - u));
  float vn = v + dt * (rv * lap.y + uvv - (F + K) * v);
  o = vec4(clamp(un, 0.0, 1.0), clamp(vn, 0.0, 1.0), 0.0, 0.0);
}`;
const PAINT = GLSL_HEAD + `
uniform sampler2D S;
uniform vec2 at; uniform float rad;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); ivec2 n = textureSize(S, 0);
  vec2 c = texelFetch(S, p, 0).rg;
  vec2 d = abs(vec2(p) + 0.5 - at); d = min(d, vec2(n) - d);
  if (length(d) < rad) c = vec2(0.25, 0.5);
  o = vec4(c, 0.0, 0.0);
}`;
const SHOW = GLSL_HEAD + GLSL_BILERP + `
uniform sampler2D S; uniform sampler2D L; uniform vec4 rect; uniform vec3 bg;
void main(){
  vec2 uv = (gl_FragCoord.xy - rect.xy) / rect.zw;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) { o = vec4(bg, 1.0); return; }
  float v = bilerp(S, uv).g;
  o = vec4(texture(L, vec2(clamp(v * 2.2, 0.0, 1.0), 0.5)).rgb, 1.0);
}`;

export const GS = { N: 256, L: 2.5, Du: 2e-5, Dv: 1e-5, dt: 1 };

export class GrayScott {
  gpu: GPU; s: Swap; lut: WebGLTexture; t = 0;
  constructor(gpu: GPU) { this.gpu = gpu; this.s = gpu.swap(GS.N, GS.N); this.lut = gpu.lut(MAPS.mineral); }
  seed(rand: () => number) {
    const N = GS.N, d = new Float32Array(N * N * 4);
    for (let k = 0; k < N * N; k++) { d[4 * k] = 1; d[4 * k + 1] = 0; }
    // a few perturbed squares, as in Pearson's experiments, plus 1 % noise
    for (let q = 0; q < 9; q++) {
      const cx = Math.floor(rand() * N), cy = Math.floor(rand() * N), r = 6 + Math.floor(rand() * 6);
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const k = (((cy + j) % N + N) % N) * N + (((cx + i) % N) + N) % N; d[4 * k] = 0.5; d[4 * k + 1] = 0.25; }
    }
    for (let k = 0; k < N * N; k++) { d[4 * k] += (rand() - 0.5) * 0.02; d[4 * k + 1] += (rand() - 0.5) * 0.02; }
    this.gpu.upload(this.s.read.tex, N, N, d);
    this.t = 0;
  }
  step(n: number, F: number, K: number) {
    const dx = GS.L / GS.N;
    for (let k = 0; k < n; k++) {
      this.gpu.pass(STEP, this.s.write, { S: { tex: this.s.read.tex }, F, K, ru: GS.Du / (dx * dx), rv: GS.Dv / (dx * dx), dt: GS.dt });
      this.s.swap();
      this.t += GS.dt;
    }
  }
  paint(i: number, j: number, rad: number) {
    this.gpu.pass(PAINT, this.s.write, { S: { tex: this.s.read.tex }, at: [i, j], rad });
    this.s.swap();
  }
  draw(rect: [number, number, number, number], bg: [number, number, number]) {
    this.gpu.pass(SHOW, null, { S: { tex: this.s.read.tex }, L: { tex: this.lut }, rect, bg });
  }
  readAll() { return this.gpu.read(this.s.read, 0, 0, GS.N, GS.N); }
}
