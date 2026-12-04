import type { GPU } from './gpu';
import { GLSL_HEAD, GLSL_BILERP, type Swap, type Target } from './gpu';
import { MAPS } from '../lib/color';

// Incompressible 2D flow, Stam's stable-fluids method on a MAC-free collocated grid:
// semi-Lagrangian advection, optional implicit viscosity (Jacobi), pressure projection (Jacobi).
// Channel: inflow U on the left, zero-gradient outflow on the right, free-slip top and bottom.
// Velocity in cells per unit time is stored as physical velocity (domain height = 1).

const HEAD = GLSL_HEAD + `
uniform sampler2D V;   // r,g = velocity
uniform sampler2D M;   // r = solid
uniform float dt, dx, U, inflow;
ivec2 N(){ return textureSize(V, 0); }
bool solid(ivec2 q){ ivec2 n = N(); if (q.y < 0 || q.y >= n.y) return true; if (q.x < 0 || q.x >= n.x) return false; return texelFetch(M, q, 0).r > 0.5; }
vec2 vel(ivec2 q){
  ivec2 n = N();
  if (q.x < 0) return inflow > 0.5 ? vec2(U, 0.0) : vec2(0.0);
  if (q.x >= n.x) q.x = n.x - 1;
  if (q.y < 0 || q.y >= n.y) { q.y = clamp(q.y, 0, n.y - 1); vec2 v = texelFetch(V, q, 0).rg; return vec2(v.x, 0.0); }
  if (texelFetch(M, q, 0).r > 0.5) return vec2(0.0);
  return texelFetch(V, q, 0).rg;
}
vec2 velAt(vec2 x){ // bilinear in cell coordinates (cell centres at i + 0.5)
  vec2 f = x - 0.5; ivec2 i = ivec2(floor(f)); vec2 w = fract(f);
  return mix(mix(vel(i), vel(i + ivec2(1,0)), w.x), mix(vel(i + ivec2(0,1)), vel(i + ivec2(1,1)), w.x), w.y);
}
`;
const ADVECT_V = HEAD + `
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  if (solid(p)) { o = vec4(0.0); return; }
  vec2 x = vec2(p) + 0.5;
  vec2 v = vel(p);
  vec2 xm = x - 0.5 * dt * v / dx;           // midpoint (second-order backtrace)
  vec2 xb = x - dt * velAt(xm) / dx;
  o = vec4(velAt(xb), 0.0, 0.0);
}`;
const FORCE = HEAD + `
uniform vec2 at, f; uniform float rad;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec2 v = texelFetch(V, p, 0).rg;
  if (solid(p)) { o = vec4(0.0); return; }
  vec2 d = vec2(p) + 0.5 - at;
  v += f * exp(-dot(d, d) / (rad * rad));
  if (inflow > 0.5 && p.x < 2) v = vec2(U, 0.0);
  o = vec4(v, 0.0, 0.0);
}`;
const VISC = HEAD + `
uniform sampler2D B; uniform float alpha;  // solve (1 - ν dt ∇²) v = b
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  if (solid(p)) { o = vec4(0.0); return; }
  vec2 s = vel(p + ivec2(1,0)) + vel(p - ivec2(1,0)) + vel(p + ivec2(0,1)) + vel(p - ivec2(0,1));
  vec2 b = texelFetch(B, p, 0).rg;
  o = vec4((b + alpha * s) / (1.0 + 4.0 * alpha), 0.0, 0.0);
}`;
const DIV = HEAD + `
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  if (solid(p)) { o = vec4(0.0); return; }
  float d = (vel(p + ivec2(1,0)).x - vel(p - ivec2(1,0)).x + vel(p + ivec2(0,1)).y - vel(p - ivec2(0,1)).y) / (2.0 * dx);
  o = vec4(d, 0.0, 0.0, 0.0);
}`;
const PRESS = GLSL_HEAD + `
uniform sampler2D P; uniform sampler2D D; uniform sampler2D M; uniform float dx;
float pr(ivec2 q, float pc){
  ivec2 n = textureSize(P, 0);
  if (q.x >= n.x) return 0.0;                       // outflow: p = 0
  if (q.x < 0 || q.y < 0 || q.y >= n.y) return pc;  // walls and inflow: ∂p/∂n = 0
  if (texelFetch(M, q, 0).r > 0.5) return pc;       // obstacle: ∂p/∂n = 0
  return texelFetch(P, q, 0).r;
}
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  if (texelFetch(M, p, 0).r > 0.5) { o = vec4(0.0); return; }
  float pc = texelFetch(P, p, 0).r;
  float s = pr(p + ivec2(1,0), pc) + pr(p - ivec2(1,0), pc) + pr(p + ivec2(0,1), pc) + pr(p - ivec2(0,1), pc);
  o = vec4((s - dx * dx * texelFetch(D, p, 0).r) * 0.25, 0.0, 0.0, 0.0);
}`;
const PROJECT = HEAD + `
uniform sampler2D P;
float pr(ivec2 q, float pc){
  ivec2 n = textureSize(P, 0);
  if (q.x >= n.x) return 0.0;
  if (q.x < 0 || q.y < 0 || q.y >= n.y) return pc;
  if (texelFetch(M, q, 0).r > 0.5) return pc;
  return texelFetch(P, q, 0).r;
}
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  if (solid(p)) { o = vec4(0.0); return; }
  float pc = texelFetch(P, p, 0).r;
  vec2 g = vec2(pr(p + ivec2(1,0), pc) - pr(p - ivec2(1,0), pc), pr(p + ivec2(0,1), pc) - pr(p - ivec2(0,1), pc)) / (2.0 * dx);
  o = vec4(texelFetch(V, p, 0).rg - g, 0.0, 0.0);
}`;
const ADVECT_DYE = HEAD + `
uniform sampler2D Q; uniform vec2 at; uniform float rad, amount, inject, nstreaks;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  if (solid(p)) { o = vec4(0.0); return; }
  vec2 x = vec2(p) + 0.5;
  vec2 xb = x - dt * vel(p) / dx;
  vec2 f = xb - 0.5; ivec2 i = ivec2(floor(f)); vec2 w = fract(f);
  ivec2 n = textureSize(Q, 0);
  float a = texelFetch(Q, clamp(i, ivec2(0), n - 1), 0).r, b = texelFetch(Q, clamp(i + ivec2(1,0), ivec2(0), n - 1), 0).r;
  float c = texelFetch(Q, clamp(i + ivec2(0,1), ivec2(0), n - 1), 0).r, d = texelFetch(Q, clamp(i + ivec2(1,1), ivec2(0), n - 1), 0).r;
  float q = mix(mix(a, b, w.x), mix(c, d, w.x), w.y);
  vec2 dd = x - at; q += amount * exp(-dot(dd, dd) / (rad * rad));
  if (inject > 0.5 && p.x < 3) { float s = fract((float(p.y) + 0.5) / float(n.y) * nstreaks); q = s < 0.35 ? 1.0 : 0.0; }
  o = vec4(clamp(q, 0.0, 1.0), 0.0, 0.0, 0.0);
}`;
const SHOW = GLSL_HEAD + GLSL_BILERP + `
uniform sampler2D V; uniform sampler2D Q; uniform sampler2D M; uniform sampler2D L; uniform sampler2D L2;
uniform float mode, scale, dx; uniform vec4 rect; uniform vec3 bg;
void main(){
  vec2 uv = (gl_FragCoord.xy - rect.xy) / rect.zw;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) { o = vec4(bg, 1.0); return; }
  vec3 col;
  if (mode < 0.5) {
    float q = bilerp(Q, uv).r;
    col = mix(bg, texture(L, vec2(0.25 + 0.75 * q, 0.5)).rgb, smoothstep(0.0, 0.6, q));
  } else if (mode < 1.5) {
    vec2 n = vec2(textureSize(V, 0)); vec2 e = 1.0 / n;
    float w = (bilerp(V, uv + vec2(e.x, 0)).g - bilerp(V, uv - vec2(e.x, 0)).g - bilerp(V, uv + vec2(0, e.y)).r + bilerp(V, uv - vec2(0, e.y)).r) / (2.0 * dx);
    col = texture(L2, vec2(clamp(0.5 + 0.5 * w * scale, 0.0, 1.0), 0.5)).rgb;
  } else {
    float s = length(bilerp(V, uv).rg);
    col = texture(L, vec2(clamp(s * scale, 0.0, 1.0), 0.5)).rgb;
  }
  col = mix(col, vec3(0.62, 0.67, 0.64), smoothstep(0.3, 0.7, bilerp(M, uv).r));
  o = vec4(col, 1.0);
}`;

export class Fluid {
  gpu: GPU; W: number; H: number; dx: number;
  v: Swap; dye: Swap; p: Swap; div: Target; mask: WebGLTexture; tmp: Target;
  luts: { inc: WebGLTexture; sgn: WebGLTexture };
  t = 0;
  constructor(gpu: GPU, W: number, H: number) {
    this.gpu = gpu; this.W = W; this.H = H; this.dx = 1 / H;
    this.v = gpu.swap(W, H); this.dye = gpu.swap(W, H); this.p = gpu.swap(W, H);
    this.div = gpu.target(W, H); this.tmp = gpu.target(W, H); this.mask = gpu.texture(W, H);
    this.luts = { inc: gpu.lut(MAPS.incandescent), sgn: gpu.lut(MAPS.signedNight) };
  }
  setMask(m: Float32Array) { const d = new Float32Array(this.W * this.H * 4); for (let k = 0; k < m.length; k++) d[4 * k] = m[k]; this.gpu.upload(this.mask, this.W, this.H, d); }
  reset(U: number) {
    const n = this.W * this.H, d = new Float32Array(4 * n);
    for (let k = 0; k < n; k++) d[4 * k] = U;
    this.gpu.upload(this.v.read.tex, this.W, this.H, d);
    const z = new Float32Array(4 * n);
    this.gpu.upload(this.dye.read.tex, this.W, this.H, z); this.gpu.upload(this.p.read.tex, this.W, this.H, z);
    this.t = 0;
  }
  step(dt: number, U: number, inflow: boolean, nu: number, force: { at: [number, number]; f: [number, number]; rad: number } | null, dyeIn: { at: [number, number]; rad: number; amount: number } | null, streaks: boolean, jacobi = 40) {
    const g = this.gpu, M = { tex: this.mask };
    const base = { M, dt, dx: this.dx, U, inflow: inflow ? 1 : 0 };
    g.pass(ADVECT_V, this.v.write, { V: { tex: this.v.read.tex }, ...base }); this.v.swap();
    g.pass(FORCE, this.v.write, { V: { tex: this.v.read.tex }, ...base, at: force?.at ?? [-100, -100], f: force?.f ?? [0, 0], rad: force?.rad ?? 1 }); this.v.swap();
    if (nu > 0) {
      const alpha = (nu * dt) / (this.dx * this.dx);
      g.pass(GLSL_COPY, this.tmp, { S: { tex: this.v.read.tex } });
      for (let k = 0; k < 20; k++) { g.pass(VISC, this.v.write, { V: { tex: this.v.read.tex }, B: { tex: this.tmp.tex }, ...base, alpha }); this.v.swap(); }
    }
    g.pass(DIV, this.div, { V: { tex: this.v.read.tex }, ...base });
    for (let k = 0; k < jacobi; k++) { g.pass(PRESS, this.p.write, { P: { tex: this.p.read.tex }, D: { tex: this.div.tex }, M, dx: this.dx }); this.p.swap(); }
    g.pass(PROJECT, this.v.write, { V: { tex: this.v.read.tex }, P: { tex: this.p.read.tex }, ...base }); this.v.swap();
    g.pass(ADVECT_DYE, this.dye.write, { V: { tex: this.v.read.tex }, Q: { tex: this.dye.read.tex }, ...base, at: dyeIn?.at ?? [-100, -100], rad: dyeIn?.rad ?? 1, amount: dyeIn?.amount ?? 0, inject: streaks ? 1 : 0, nstreaks: 14 }); this.dye.swap();
    this.t += dt;
  }
  /** Divergence of the current (projected) velocity, read back for the diagnostic. */
  divergence(U: number, inflow: boolean) {
    this.gpu.pass(DIV, this.div, { V: { tex: this.v.read.tex }, M: { tex: this.mask }, dt: 0, dx: this.dx, U, inflow: inflow ? 1 : 0 });
    return this.gpu.read(this.div, 0, 0, this.W, this.H);
  }
  velocity() { return this.gpu.read(this.v.read, 0, 0, this.W, this.H); }
  draw(mode: 'dye' | 'vorticity' | 'speed', scale: number, rect: [number, number, number, number], bg: [number, number, number]) {
    this.gpu.pass(SHOW, null, { V: { tex: this.v.read.tex }, Q: { tex: this.dye.read.tex }, M: { tex: this.mask }, L: { tex: this.luts.inc }, L2: { tex: this.luts.sgn }, mode: mode === 'dye' ? 0 : mode === 'vorticity' ? 1 : 2, scale, dx: this.dx, rect, bg });
  }
}

const GLSL_COPY = GLSL_HEAD + `uniform sampler2D S; void main(){ o = texelFetch(S, ivec2(gl_FragCoord.xy), 0); }`;
