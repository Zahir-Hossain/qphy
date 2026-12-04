import type { GPU } from './gpu';
import { GLSL_HEAD, GLSL_BILERP, type Target } from './gpu';
import { blackbodyLinear, linearToSrgb } from '../lib/color';

// Per-pixel null geodesics in Schwarzschild spacetime (G = c = M = 1) with a thin,
// optically thick accretion disk in the equatorial plane z = 0.
const FS = GLSL_HEAD + `
uniform vec3 camPos, camF, camR, camU;
uniform float tanHalf, aspect, rIn, rOut, Tin, exposure, doppler, gravz, bgMode, maxSteps;
uniform vec4 view; // x, y, w, h in drawing-buffer pixels
uniform sampler2D BB; // blackbody colour by temperature, 1000 K to 40000 K (log scale)
uniform vec3 ground;

float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
vec3 sky(vec3 d){
  if (bgMode > 0.5) {
    // celestial grid: lines of constant longitude and latitude every 15 degrees
    float lon = atan(d.y, d.x), lat = asin(clamp(d.z, -1.0, 1.0));
    float g = 0.2617994;
    float a = abs(fract(lon / g + 0.5) - 0.5) * g, b = abs(fract(lat / g + 0.5) - 0.5) * g;
    float w = 0.0045;
    float line = max(1.0 - smoothstep(0.0, w, a * cos(lat)), 1.0 - smoothstep(0.0, w, b));
    return mix(ground, vec3(0.42, 0.5, 0.55), line * 0.75);
  }
  vec3 c = vec3(0.0);
  for (int k = 0; k < 2; k++) {
    float sc = k == 0 ? 90.0 : 220.0;
    vec3 q = d * sc; vec3 cell = floor(q); vec3 f = fract(q) - 0.5;
    float h = hash(cell);
    if (h > 0.985) {
      float r = length(f);
      float s = smoothstep(0.18, 0.0, r) * (h - 0.985) * 66.0;
      c += s * mix(vec3(0.75, 0.82, 1.0), vec3(1.0, 0.85, 0.7), hash(cell + 3.1));
    }
  }
  return ground + c * 0.9;
}
vec3 bb(float T){ float t = clamp((log(T) - log(1000.0)) / (log(40000.0) - log(1000.0)), 0.0, 1.0); return texture(BB, vec2(t, 0.5)).rgb; }

void main(){
  vec2 frag = gl_FragCoord.xy;
  vec2 uv = (frag - view.xy) / view.zw * 2.0 - 1.0;
  if (abs(uv.x) > 1.0 || abs(uv.y) > 1.0) { o = vec4(ground, 1.0); return; }
  vec3 d = normalize(camF + uv.x * tanHalf * aspect * camR + uv.y * tanHalf * camU);
  float r0 = length(camPos);
  vec3 e1 = camPos / r0;
  vec3 perp = d - dot(d, e1) * e1;
  float pl = length(perp);
  vec3 e2 = pl > 1e-6 ? perp / pl : normalize(cross(e1, vec3(0.0, 0.0, 1.0)) + vec3(1e-4));
  float cosA = dot(d, e1), sinA = pl;
  float b = r0 * sinA / sqrt(1.0 - 2.0 / r0);
  float u = 1.0 / r0;
  float w = sqrt(max(0.0, 1.0 / (b * b) - u * u * (1.0 - 2.0 * u))); // inward: u grows
  if (cosA > 0.0) w = -w; // looking outward
  vec3 nrm = cross(e1, e2);
  float Lz = -b * nrm.z; // the real photon travels toward the camera, opposite to the traced ray
  float phi = 0.0;
  float zPrev = r0 * e1.z;
  float rPrev = r0;
  vec3 col = vec3(0.0);
  bool done = false;
  for (int i = 0; i < 2000; i++) {
    if (float(i) >= maxSteps) break;
    float h = clamp(0.06 * (0.25 + u * 6.0) / (1.0 + 30.0 * u * u), 0.004, 0.05);
    // RK4 for u'' = -u + 3u^2
    float k1u = w, k1w = -u + 3.0 * u * u;
    float u2 = u + 0.5 * h * k1u, w2 = w + 0.5 * h * k1w;
    float k2u = w2, k2w = -u2 + 3.0 * u2 * u2;
    float u3 = u + 0.5 * h * k2u, w3 = w + 0.5 * h * k2w;
    float k3u = w3, k3w = -u3 + 3.0 * u3 * u3;
    float u4 = u + h * k3u, w4 = w + h * k3w;
    float k4u = w4, k4w = -u4 + 3.0 * u4 * u4;
    u += h / 6.0 * (k1u + 2.0 * k2u + 2.0 * k3u + k4u);
    w += h / 6.0 * (k1w + 2.0 * k2w + 2.0 * k3w + k4w);
    phi += h;
    if (u >= 0.5) { col = vec3(0.0); done = true; break; }
    if (u <= 0.0) {
      vec3 dir = cos(phi) * e1 + sin(phi) * e2;
      col = sky(normalize(dir));
      done = true; break;
    }
    float r = 1.0 / u;
    float z = r * (cos(phi) * e1.z + sin(phi) * e2.z);
    if (z * zPrev < 0.0) {
      float t = zPrev / (zPrev - z);
      float rc = mix(rPrev, r, t);
      if (rc >= rIn && rc <= rOut) {
        float T = Tin * pow(rc / rIn, -0.75) * pow(max(1.0 - sqrt(rIn / rc), 1e-4), 0.25) / 0.488;
        float Om = sqrt(1.0 / (rc * rc * rc));
        // emitter clock rate: orbital motion and gravity together, or one of them alone for comparison
        float ut = 1.0;
        if (gravz > 0.5 && doppler > 0.5) ut = 1.0 / sqrt(1.0 - 3.0 / rc);
        else if (gravz > 0.5) ut = 1.0 / sqrt(1.0 - 2.0 / rc);
        else if (doppler > 0.5) ut = 1.0 / sqrt(1.0 - 1.0 / rc);
        float dop = doppler > 0.5 ? (1.0 - Om * Lz) : 1.0;
        float g = 1.0 / (ut * dop);
        float Tobs = T * g;
        float I = pow(g, 4.0) * pow(T / Tin, 4.0);
        col = bb(Tobs) * (1.0 - exp(-I * exposure));
        done = true; break;
      }
    }
    zPrev = z; rPrev = r;
  }
  if (!done) col = vec3(0.0);
  o = vec4(col, 1.0);
}`;

export interface BHView { r: number; incl: number; fov: number; rIn: number; rOut: number; Tin: number; exposure: number; doppler: boolean; gravz: boolean; grid: boolean }

const BLIT = GLSL_HEAD + GLSL_BILERP + `
uniform sampler2D T;
uniform vec4 view;
uniform vec3 ground;
void main(){
  vec2 uv = (gl_FragCoord.xy - view.xy) / view.zw;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) { o = vec4(ground, 1.0); return; }
  o = vec4(bilerp(T, uv).rgb, 1.0);
}`;

export class BlackHoleRenderer {
  gpu: GPU; bbTex: WebGLTexture;
  private tgt: Target | null = null;
  constructor(gpu: GPU) {
    this.gpu = gpu;
    const n = 256, d = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const T = Math.exp(Math.log(1000) + (i / (n - 1)) * (Math.log(40000) - Math.log(1000)));
      const c = blackbodyLinear(T);
      for (let k = 0; k < 3; k++) d[4 * i + k] = Math.round(Math.min(1, linearToSrgb(c[k])) * 255);
      d[4 * i + 3] = 255;
    }
    this.bbTex = gpu.lut(d);
  }
  camera(v: BHView) {
    const i = (v.incl * Math.PI) / 180;
    const pos: [number, number, number] = [0, -v.r * Math.sin(i), v.r * Math.cos(i)];
    const f = pos.map((x) => -x / v.r) as [number, number, number];
    // up: world z projected perpendicular to f (fallback y when looking straight down)
    let up: [number, number, number] = [0, 0, 1];
    let dot = up[0] * f[0] + up[1] * f[1] + up[2] * f[2];
    if (Math.abs(dot) > 0.999) { up = [0, 1, 0]; dot = f[1]; }
    let U = [up[0] - dot * f[0], up[1] - dot * f[1], up[2] - dot * f[2]];
    const ul = Math.hypot(U[0], U[1], U[2]); U = U.map((x) => x / ul);
    const R = [f[1] * U[2] - f[2] * U[1], f[2] * U[0] - f[0] * U[2], f[0] * U[1] - f[1] * U[0]];
    return { pos, f, U, R };
  }
  /** Render at a reduced internal resolution (scale ≤ 1), then upscale smoothly into view. */
  draw(v: BHView, view: [number, number, number, number], ground: [number, number, number], scale = 1, maxSteps = 1400) {
    const tw = Math.max(16, Math.round(view[2] * scale)), th = Math.max(16, Math.round(view[3] * scale));
    if (!this.tgt || this.tgt.w !== tw || this.tgt.h !== th) this.tgt = this.gpu.target(tw, th);
    this.render(v, [0, 0, tw, th], ground, maxSteps, this.tgt);
    this.gpu.pass(BLIT, null, { T: { tex: this.tgt.tex }, view, ground });
  }
  render(v: BHView, view: [number, number, number, number], ground: [number, number, number], maxSteps: number, out: Target | null) {
    const c = this.camera(v);
    this.gpu.pass(FS, out, {
      camPos: c.pos, camF: c.f, camR: c.R, camU: c.U, tanHalf: Math.tan(((v.fov / 2) * Math.PI) / 180), aspect: view[2] / view[3],
      rIn: v.rIn, rOut: v.rOut, Tin: v.Tin, exposure: v.exposure, doppler: v.doppler ? 1 : 0, gravz: v.gravz ? 1 : 0, bgMode: v.grid ? 1 : 0, maxSteps,
      view, BB: { tex: this.bbTex }, ground,
    });
  }
}
