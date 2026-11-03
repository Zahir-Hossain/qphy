// A thin WebGL2 layer for grid solvers: float render targets, ping-pong state,
// full-screen passes, and pixel readback for instruments.

export interface Target { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number }
export interface Swap { read: Target; write: Target; swap(): void }
export type Uniform = number | number[] | Float32Array | { tex: WebGLTexture } | { int: number } | { v4: Float32Array } | { v2: Float32Array };

const VS = `#version 300 es
in vec2 p;
out vec2 v_uv;
void main(){ v_uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

export const GLSL_HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
in vec2 v_uv;
out vec4 o;
`;

export class GPU {
  gl: WebGL2RenderingContext;
  private progs = new Map<string, { p: WebGLProgram; loc: Map<string, WebGLUniformLocation | null> }>();
  private vao: WebGLVertexArrayObject;
  private owned: { tex: WebGLTexture[]; fbo: WebGLFramebuffer[] } = { tex: [], fbo: [] };
  lost = false;

  static create(canvas: HTMLCanvasElement): GPU | string {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) return 'This study needs WebGL 2, which this browser or device does not provide.';
    if (!gl.getExtension('EXT_color_buffer_float')) return 'This study needs floating-point render targets (EXT_color_buffer_float), which this device does not support.';
    return new GPU(gl);
  }

  private constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    const buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
  }

  program(fs: string) {
    let e = this.progs.get(fs);
    if (e) return e;
    const gl = this.gl;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src.split('\n').map((l, i) => `${i + 1}: ${l}`).join('\n'));
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'p');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link failed');
    e = { p, loc: new Map() };
    this.progs.set(fs, e);
    return e;
  }

  texture(w: number, h: number, data: Float32Array | null = null, linear = false) {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, data);
    const f = linear && gl.getExtension('OES_texture_float_linear') ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.owned.tex.push(t);
    return t;
  }

  upload(tex: WebGLTexture, w: number, h: number, data: Float32Array) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.FLOAT, data);
  }

  lut(rgba: Uint8Array) {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, rgba.length / 4, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.owned.tex.push(t);
    return t;
  }

  target(w: number, h: number, data: Float32Array | null = null): Target {
    const gl = this.gl;
    const tex = this.texture(w, h, data);
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('float framebuffer incomplete');
    this.owned.fbo.push(fbo);
    return { tex, fbo, w, h };
  }

  swap(w: number, h: number, data: Float32Array | null = null): Swap {
    const s = { read: this.target(w, h, data), write: this.target(w, h, data), swap() { const t = s.read; s.read = s.write; s.write = t; } };
    return s;
  }

  pass(fs: string, out: Target | null, uniforms: Record<string, Uniform>, view?: [number, number, number, number]) {
    const gl = this.gl;
    const { p, loc } = this.program(fs);
    gl.useProgram(p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.fbo : null);
    if (view) gl.viewport(view[0], view[1], view[2], view[3]);
    else if (out) gl.viewport(0, 0, out.w, out.h);
    else gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    let unit = 0;
    for (const [name, v] of Object.entries(uniforms)) {
      if (!loc.has(name)) loc.set(name, gl.getUniformLocation(p, name));
      const l = loc.get(name)!;
      if (l === null) continue;
      if (typeof v === 'number') gl.uniform1f(l, v);
      else if (v instanceof Float32Array) gl.uniform1fv(l, v);
      else if ('v4' in v) gl.uniform4fv(l, v.v4);
      else if ('v2' in v) gl.uniform2fv(l, v.v2);
      else if (Array.isArray(v)) {
        if (v.length === 2) gl.uniform2f(l, v[0], v[1]);
        else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2]);
        else if (v.length === 4) gl.uniform4f(l, v[0], v[1], v[2], v[3]);
        else gl.uniform1fv(l, v);
      } else if ('tex' in v) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, v.tex);
        gl.uniform1i(l, unit++);
      } else gl.uniform1i(l, v.int);
    }
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  read(t: Target, x: number, y: number, w: number, h: number, out?: Float32Array) {
    const gl = this.gl;
    const buf = out ?? new Float32Array(w * h * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    gl.readPixels(x, y, w, h, gl.RGBA, gl.FLOAT, buf);
    return buf;
  }

  dispose() {
    const gl = this.gl;
    for (const t of this.owned.tex) gl.deleteTexture(t);
    for (const f of this.owned.fbo) gl.deleteFramebuffer(f);
    for (const { p } of this.progs.values()) gl.deleteProgram(p);
    this.progs.clear();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

// Shared display helper: smooth bilinear sampling of a NEAREST float texture.
export const GLSL_BILERP = `
vec4 bilerp(sampler2D t, vec2 uv){
  vec2 sz = vec2(textureSize(t, 0));
  vec2 f = uv * sz - 0.5;
  ivec2 i = ivec2(floor(f));
  vec2 w = fract(f);
  ivec2 m = ivec2(sz) - 1;
  vec4 a = texelFetch(t, clamp(i, ivec2(0), m), 0);
  vec4 b = texelFetch(t, clamp(i + ivec2(1,0), ivec2(0), m), 0);
  vec4 c = texelFetch(t, clamp(i + ivec2(0,1), ivec2(0), m), 0);
  vec4 d = texelFetch(t, clamp(i + ivec2(1,1), ivec2(0), m), 0);
  return mix(mix(a, b, w.x), mix(c, d, w.x), w.y);
}`;
