import type { GPU } from './gpu';
import { GLSL_HEAD, GLSL_BILERP, type Swap } from './gpu';
import { MAPS, ramp } from '../lib/color';
import { SRC_RADIUS, type WaveGrid, type WaveSource } from '../engines/wave2d';

const STEP = GLSL_HEAD + `
uniform sampler2D S;
uniform sampler2D M;
uniform vec4 src[8];
uniform float nsrc, t, omega, dt2, neumann, planeX, planeA, ema, r2;
float nb(ivec2 q, ivec2 sz, float uc){
  if (q.x < 0 || q.y < 0 || q.x >= sz.x || q.y >= sz.y) return neumann > 0.5 ? uc : 0.0;
  if (texelFetch(M, q, 0).r > 0.5) return neumann > 0.5 ? uc : 0.0;
  return texelFetch(S, q, 0).r;
}
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  ivec2 sz = textureSize(S, 0);
  vec4 s = texelFetch(S, p, 0);
  vec4 m = texelFetch(M, p, 0);
  if (m.r > 0.5) { o = vec4(0.0); return; }
  float uc = s.r;
  float lap = nb(p + ivec2(1,0), sz, uc) + nb(p - ivec2(1,0), sz, uc) + nb(p + ivec2(0,1), sz, uc) + nb(p - ivec2(0,1), sz, uc) - 4.0 * uc;
  vec2 c = vec2(p) + 0.5;
  float f = 0.0;
  for (int i = 0; i < 8; i++) {
    if (float(i) >= nsrc) break;
    vec2 d = c - src[i].xy;
    f += src[i].z * exp(-dot(d, d) / r2) * sin(omega * t + src[i].w);
  }
  if (planeA != 0.0) { float d = c.x - planeX; f += planeA * exp(-(d * d) / r2) * sin(omega * t); }
  float k = m.b;
  float v = (2.0 * uc - (1.0 - k) * s.g + m.g * lap + dt2 * f) / (1.0 + k);
  o = vec4(v, uc, s.b + (v * v - s.b) * ema, 0.0);
}`;

const SHOW = GLSL_HEAD + GLSL_BILERP + `
uniform sampler2D S;
uniform sampler2D M;
uniform sampler2D L;
uniform float mode, gain, Igain, refC2;
uniform vec4 rect; // x, y, w, h of the domain in drawing-buffer pixels
uniform vec3 bg;
void main(){
  vec2 frag = gl_FragCoord.xy;
  vec2 uv = (frag - rect.xy) / rect.zw;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) { o = vec4(bg, 1.0); return; }
  vec4 s = bilerp(S, uv);
  vec4 m = bilerp(M, uv);
  vec3 col;
  if (mode < 0.5) {
    float x = clamp(0.5 + 0.5 * s.r * gain, 0.0, 1.0);
    col = texture(L, vec2(x, 0.5)).rgb;
  } else if (mode < 1.5) {
    // projected image of a lit ripple tank: brightness ~ 1 - f * curvature (thin lens limit)
    vec2 sz = vec2(textureSize(S, 0));
    vec2 e = 1.0 / sz;
    float lap = bilerp(S, uv + vec2(e.x,0)).r + bilerp(S, uv - vec2(e.x,0)).r + bilerp(S, uv + vec2(0,e.y)).r + bilerp(S, uv - vec2(0,e.y)).r - 4.0 * s.r;
    float b = clamp(0.36 - 2.2 * lap * gain, 0.0, 1.0);
    col = texture(L, vec2(b, 0.5)).rgb;
  } else {
    float x = clamp(sqrt(max(s.b, 0.0)) * Igain, 0.0, 1.0);
    col = texture(L, vec2(x, 0.5)).rgb;
  }
  // slower medium: faint mineral tint so refraction regions stay visible
  float slow = clamp(1.0 - m.g / refC2, 0.0, 1.0);
  col = mix(col, col * 0.85 + vec3(0.06, 0.09, 0.08), slow * 0.6);
  // walls
  col = mix(col, vec3(0.58, 0.63, 0.6), smoothstep(0.35, 0.65, m.r));
  o = vec4(col, 1.0);
}`;

export class GPUWave {
  gpu: GPU;
  g: WaveGrid;
  state: Swap;
  medium: WebGLTexture;
  luts: Record<string, WebGLTexture>;
  t = 0;
  maxC2 = 0.25;
  private srcBuf = new Float32Array(32);
  private px = new Float32Array(4);

  constructor(gpu: GPU, g: WaveGrid) {
    this.gpu = gpu;
    this.g = g;
    this.state = gpu.swap(g.W, g.H);
    this.medium = gpu.texture(g.W, g.H);
    this.luts = { signed: gpu.lut(MAPS.signedNight), mono: gpu.lut(MAPS.incandescent), proj: gpu.lut(projRamp) };
    this.setMedium(g);
  }

  setMedium(g: WaveGrid) {
    this.g = g;
    this.maxC2 = 0;
    for (let k = 0; k < g.C2.length; k++) if (g.C2[k] > this.maxC2) this.maxC2 = g.C2[k];
    const n = g.W * g.H, d = new Float32Array(n * 4);
    for (let k = 0; k < n; k++) { d[4 * k] = g.wall[k]; d[4 * k + 1] = g.C2[k]; d[4 * k + 2] = g.K[k]; }
    this.gpu.upload(this.medium, g.W, g.H, d);
  }

  reset() {
    const z = new Float32Array(this.g.W * this.g.H * 4);
    this.gpu.upload(this.state.read.tex, this.g.W, this.g.H, z);
    this.gpu.upload(this.state.write.tex, this.g.W, this.g.H, z);
    this.t = 0;
  }

  step(n: number, src: WaveSource[], omega: number, neumann: boolean, plane: { x: number; amp: number } | null, ema: number) {
    const k = Math.min(8, src.length);
    this.srcBuf.fill(0);
    for (let i = 0; i < k; i++) { this.srcBuf[4 * i] = src[i].x; this.srcBuf[4 * i + 1] = src[i].y; this.srcBuf[4 * i + 2] = src[i].amp; this.srcBuf[4 * i + 3] = src[i].phase; }
    for (let s = 0; s < n; s++) {
      this.gpu.pass(STEP, this.state.write, {
        S: { tex: this.state.read.tex }, M: { tex: this.medium }, src: { v4: this.srcBuf }, nsrc: k, t: this.t, omega,
        dt2: this.g.dt * this.g.dt, neumann: neumann ? 1 : 0, planeX: plane?.x ?? 0, planeA: plane?.amp ?? 0, ema, r2: 2 * SRC_RADIUS * SRC_RADIUS,
      });
      this.state.swap();
      this.t += this.g.dt;
    }
  }

  draw(mode: 'height' | 'projection' | 'intensity', gain: number, Igain: number, rect: [number, number, number, number], bg: [number, number, number]) {
    const lut = mode === 'height' ? this.luts.signed : mode === 'projection' ? this.luts.proj : this.luts.mono;
    this.gpu.pass(SHOW, null, {
      S: { tex: this.state.read.tex }, M: { tex: this.medium }, L: { tex: lut },
      mode: mode === 'height' ? 0 : mode === 'projection' ? 1 : 2, gain, Igain, rect, bg, refC2: this.maxC2,
    });
  }

  probe(i: number, j: number): [number, number] {
    const ii = Math.max(0, Math.min(this.g.W - 1, Math.floor(i))), jj = Math.max(0, Math.min(this.g.H - 1, Math.floor(j)));
    this.gpu.read(this.state.read, ii, jj, 1, 1, this.px);
    return [this.px[0], this.px[2]];
  }

  row(j: number) {
    const jj = Math.max(0, Math.min(this.g.H - 1, Math.floor(j)));
    return this.gpu.read(this.state.read, 0, jj, this.g.W, 1);
  }

  readAll() { return this.gpu.read(this.state.read, 0, 0, this.g.W, this.g.H); }
}

// Projection ramp: shadowed trough to bright focused crest, warm lamp light on a dark tank.
const projRamp = ramp(['#0b1014', '#1c2a33', '#4a5d63', '#a7a58f', '#efd9a2', '#fff6dc']);
