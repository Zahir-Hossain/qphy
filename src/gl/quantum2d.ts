import type { GPU } from './gpu';
import { GLSL_HEAD, GLSL_BILERP, type Swap } from './gpu';
import { MAPS } from '../lib/color';
import { ALPHA, HBAR, type Q2Grid } from '../engines/quantum2d';

// state texture: r = R (real part), g = I (imaginary part)
// medium texture: r = V (eV), g = wall (1), b = damping factor per step
const COMMON = GLSL_HEAD + `
uniform sampler2D S;
uniform sampler2D M;
uniform float c, alpha, idx2;
float comp(ivec2 q, ivec2 sz, int ch){
  if (q.x < 0 || q.y < 0 || q.x >= sz.x || q.y >= sz.y) return 0.0;
  if (texelFetch(M, q, 0).g > 0.5) return 0.0;
  vec4 s = texelFetch(S, q, 0);
  return ch == 0 ? s.r : s.g;
}
float H(ivec2 p, ivec2 sz, int ch, float f, float V){
  float lap = (comp(p + ivec2(1,0), sz, ch) + comp(p - ivec2(1,0), sz, ch) + comp(p + ivec2(0,1), sz, ch) + comp(p - ivec2(0,1), sz, ch) - 4.0 * f) * idx2;
  return -alpha * lap + V * f;
}
`;
const STEP_R = COMMON + `
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); ivec2 sz = textureSize(S, 0);
  vec4 s = texelFetch(S, p, 0); vec4 m = texelFetch(M, p, 0);
  if (m.g > 0.5) { o = vec4(0.0); return; }
  float R = (s.r + c * H(p, sz, 1, s.g, m.r)) * m.b;
  o = vec4(R, s.g, 0.0, 0.0);
}`;
const STEP_I = COMMON + `
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); ivec2 sz = textureSize(S, 0);
  vec4 s = texelFetch(S, p, 0); vec4 m = texelFetch(M, p, 0);
  if (m.g > 0.5) { o = vec4(0.0); return; }
  float I = (s.g - c * H(p, sz, 0, s.r, m.r)) * m.b;
  o = vec4(s.r, I, 0.0, 0.0);
}`;
const SHOW = GLSL_HEAD + GLSL_BILERP + `
uniform sampler2D S;
uniform sampler2D M;
uniform sampler2D L;
uniform float gain, mode;
uniform vec4 rect;
uniform vec3 bg;
void main(){
  vec2 uv = (gl_FragCoord.xy - rect.xy) / rect.zw;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) { o = vec4(bg, 1.0); return; }
  vec4 s = bilerp(S, uv);
  vec4 m = bilerp(M, uv);
  float d = s.r * s.r + s.g * s.g;
  float b = 1.0 - exp(-d * gain);
  vec3 col;
  if (mode < 0.5) {
    float ph = atan(s.g, s.r) / 6.28318530718 + 0.5;
    col = mix(bg, texture(L, vec2(ph, 0.5)).rgb, b);
  } else {
    col = texture(L, vec2(b, 0.5)).rgb;
  }
  float pot = clamp(m.r / 4.0, 0.0, 1.0);
  col = mix(col, vec3(0.32, 0.38, 0.36), pot * 0.35);
  col = mix(col, vec3(0.6, 0.65, 0.62), smoothstep(0.3, 0.7, m.g));
  o = vec4(col, 1.0);
}`;

export class GPUQuantum2D {
  gpu: GPU; g: Q2Grid; state: Swap; medium: WebGLTexture; lutPhase: WebGLTexture; lutDens: WebGLTexture; t = 0;
  constructor(gpu: GPU, g: Q2Grid) {
    this.gpu = gpu; this.g = g;
    this.state = gpu.swap(g.W, g.H);
    this.medium = gpu.texture(g.W, g.H);
    // phase wheel rotated so that the colour at phase 0 sits mid-ramp (atan output is shifted by +0.5)
    const pw = MAPS.phase, n = pw.length / 4, rot = new Uint8Array(pw.length);
    for (let i = 0; i < n; i++) { const j = (i + n / 2) % n; rot.set(pw.subarray(4 * j, 4 * j + 4), 4 * i); }
    this.lutPhase = gpu.lut(rot);
    this.lutDens = gpu.lut(MAPS.incandescent);
    this.setMedium(g);
  }
  setMedium(g: Q2Grid) {
    this.g = g;
    const n = g.W * g.H, d = new Float32Array(4 * n);
    for (let k = 0; k < n; k++) { d[4 * k] = g.V[k]; d[4 * k + 1] = g.wall[k]; d[4 * k + 2] = g.damp[k]; }
    this.gpu.upload(this.medium, g.W, g.H, d);
  }
  load(R: Float64Array, I: Float64Array) {
    const n = this.g.W * this.g.H, d = new Float32Array(4 * n);
    for (let k = 0; k < n; k++) { d[4 * k] = R[k]; d[4 * k + 1] = I[k]; }
    this.gpu.upload(this.state.read.tex, this.g.W, this.g.H, d);
    this.t = 0;
  }
  step(n: number) {
    const u = { M: { tex: this.medium }, c: this.g.dt / HBAR, alpha: ALPHA, idx2: 1 / (this.g.dx * this.g.dx) };
    for (let k = 0; k < n; k++) {
      this.gpu.pass(STEP_R, this.state.write, { S: { tex: this.state.read.tex }, ...u }); this.state.swap();
      this.gpu.pass(STEP_I, this.state.write, { S: { tex: this.state.read.tex }, ...u }); this.state.swap();
      this.t += this.g.dt;
    }
  }
  draw(mode: 'phase' | 'density', gain: number, rect: [number, number, number, number], bg: [number, number, number]) {
    this.gpu.pass(SHOW, null, { S: { tex: this.state.read.tex }, M: { tex: this.medium }, L: { tex: mode === 'phase' ? this.lutPhase : this.lutDens }, gain, mode: mode === 'phase' ? 0 : 1, rect, bg });
  }
  column(i: number) { return this.gpu.read(this.state.read, i, 0, 1, this.g.H); }
  readAll() { return this.gpu.read(this.state.read, 0, 0, this.g.W, this.g.H); }
}
