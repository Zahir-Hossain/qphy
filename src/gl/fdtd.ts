import type { GPU } from './gpu';
import { GLSL_HEAD, GLSL_BILERP, type Swap } from './gpu';
import { MAPS } from '../lib/color';

// Maxwell's equations in two dimensions, TMz polarisation (Ez, Hx, Hy), Yee's staggered
// finite-difference time-domain scheme in normalised units (c = 1, Δx = 1, S = cΔt/Δx = 0.5).
// Medium texture: r = εr, g = σ·Δt/(2ε0) (electric loss), b = PEC flag, a = magnetic loss (matched).
// E texture: r = Ez, g = time-averaged Ez². H texture: r = Hx, g = Hy.

const H_STEP = GLSL_HEAD + `
uniform sampler2D E; uniform sampler2D H; uniform sampler2D M; uniform float S;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); ivec2 n = textureSize(E, 0);
  vec2 h = texelFetch(H, p, 0).rg;
  float ez = texelFetch(E, p, 0).r;
  float ezx = p.x + 1 < n.x ? texelFetch(E, p + ivec2(1,0), 0).r : 0.0;
  float ezy = p.y + 1 < n.y ? texelFetch(E, p + ivec2(0,1), 0).r : 0.0;
  float lm = texelFetch(M, p, 0).a;
  float da = (1.0 - lm) / (1.0 + lm), db = S / (1.0 + lm);
  h.x = da * h.x - db * (ezy - ez);
  h.y = da * h.y + db * (ezx - ez);
  o = vec4(h, 0.0, 0.0);
}`;
const E_STEP = GLSL_HEAD + `
uniform sampler2D E; uniform sampler2D H; uniform sampler2D M; uniform float S, t, omega, amp, ramp, ema;
uniform vec4 src[1]; // x, y, mode (0 point, 1 line), steer sin(theta)
uniform float beamW, lineY;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 m = texelFetch(M, p, 0);
  vec2 e = texelFetch(E, p, 0).rg;
  if (m.b > 0.5) { o = vec4(0.0, e.g, 0.0, 0.0); return; }
  vec2 h = texelFetch(H, p, 0).rg;
  vec2 hxm = p.y > 0 ? texelFetch(H, p - ivec2(0,1), 0).rg : vec2(0.0);
  vec2 hym = p.x > 0 ? texelFetch(H, p - ivec2(1,0), 0).rg : vec2(0.0);
  float curl = (h.y - hym.y) - (h.x - hxm.x);
  float ca = (1.0 - m.g) / (1.0 + m.g), cb = (S / m.r) / (1.0 + m.g);
  float ez = ca * e.r + cb * curl;
  float env = clamp(t / ramp, 0.0, 1.0); env = env * env * (3.0 - 2.0 * env);
  if (src[0].z < 0.5) {
    vec2 d = vec2(p) - src[0].xy;
    ez += amp * env * exp(-dot(d, d) / 2.0) * sin(omega * t);
  } else if (p.y == int(lineY)) {
    float s = float(p.x) - src[0].x;
    ez += amp * env * exp(-(s * s) / (beamW * beamW)) * sin(omega * t - omega * src[0].w * s);
  }
  o = vec4(ez, e.g + (ez * ez - e.g) * ema, 0.0, 0.0);
}`;
const SHOW = GLSL_HEAD + GLSL_BILERP + `
uniform sampler2D E; uniform sampler2D M; uniform sampler2D L; uniform sampler2D L2; uniform float mode, gain; uniform vec4 rect; uniform vec3 bg;
void main(){
  vec2 uv = (gl_FragCoord.xy - rect.xy) / rect.zw;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) { o = vec4(bg, 1.0); return; }
  vec2 e = bilerp(E, uv).rg;
  vec4 m = bilerp(M, uv);
  vec3 col = mode < 0.5 ? texture(L, vec2(clamp(0.5 + 0.5 * e.r * gain, 0.0, 1.0), 0.5)).rgb : texture(L2, vec2(clamp(sqrt(max(e.g, 0.0)) * gain, 0.0, 1.0), 0.5)).rgb;
  float diel = clamp((m.r - 1.0) / 3.0, 0.0, 1.0);
  col = mix(col, col * 0.8 + vec3(0.07, 0.11, 0.1), diel * 0.7);
  col = mix(col, vec3(0.7, 0.62, 0.45), smoothstep(0.3, 0.7, m.b));
  o = vec4(col, 1.0);
}`;

export const FD = { W: 512, H: 320, dx: 0.04, S: 0.5 }; // dx in µm

export class FDTD {
  gpu: GPU; E: Swap; H: Swap; M: WebGLTexture; lut: WebGLTexture; lut2: WebGLTexture; n = 0;
  constructor(gpu: GPU) {
    this.gpu = gpu;
    this.E = gpu.swap(FD.W, FD.H); this.H = gpu.swap(FD.W, FD.H); this.M = gpu.texture(FD.W, FD.H);
    this.lut = gpu.lut(MAPS.signedNight); this.lut2 = gpu.lut(MAPS.incandescent);
  }
  setMedium(eps: Float32Array, pec: Uint8Array, sponge = 32) {
    const { W, H } = FD;
    const d = new Float32Array(W * H * 4);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i;
      const dd = Math.min(i, j, W - 1 - i, H - 1 - j);
      const loss = dd < sponge ? 0.25 * ((sponge - dd) / sponge) ** 3 : 0;
      d[4 * k] = eps[k]; d[4 * k + 1] = loss; d[4 * k + 2] = pec[k]; d[4 * k + 3] = loss; // matched: σm/μ0 = σ/ε0 in vacuum
    }
    this.gpu.upload(this.M, W, H, d);
  }
  reset() { const z = new Float32Array(FD.W * FD.H * 4); for (const s of [this.E, this.H]) { this.gpu.upload(s.read.tex, FD.W, FD.H, z); this.gpu.upload(s.write.tex, FD.W, FD.H, z); } this.n = 0; }
  step(k: number, src: { x: number; y: number; line: boolean; steer: number; beamW: number }, omega: number, amp: number, ema: number) {
    const srcBuf = new Float32Array([src.x, src.y, src.line ? 1 : 0, src.steer]);
    for (let s = 0; s < k; s++) {
      this.gpu.pass(H_STEP, this.H.write, { E: { tex: this.E.read.tex }, H: { tex: this.H.read.tex }, M: { tex: this.M }, S: FD.S }); this.H.swap();
      this.gpu.pass(E_STEP, this.E.write, { E: { tex: this.E.read.tex }, H: { tex: this.H.read.tex }, M: { tex: this.M }, S: FD.S, t: this.n * FD.S, omega, amp, ramp: (3 * 2 * Math.PI) / omega, ema, src: { v4: srcBuf }, beamW: src.beamW, lineY: src.y }); this.E.swap();
      this.n++;
    }
  }
  draw(mode: 'field' | 'intensity', gain: number, rect: [number, number, number, number], bg: [number, number, number]) {
    this.gpu.pass(SHOW, null, { E: { tex: this.E.read.tex }, M: { tex: this.M }, L: { tex: this.lut }, L2: { tex: this.lut2 }, mode: mode === 'field' ? 0 : 1, gain, rect, bg });
  }
  probe(i: number, j: number) { return this.gpu.read(this.E.read, Math.floor(i), Math.floor(j), 1, 1)[0]; }
  row(j: number) { return this.gpu.read(this.E.read, 0, Math.floor(j), FD.W, 1); }
}
