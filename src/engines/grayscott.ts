// CPU reference for the Gray–Scott update used on the GPU (src/gl/grayscott.ts):
// periodic N×N grid, five-point Laplacian, forward Euler, values clamped to [0, 1].
// Float32 arithmetic, so it can be compared with the GPU result to single precision.
export function grayScottStepCPU(u: Float32Array, v: Float32Array, N: number, F: number, K: number, ru: number, rv: number, dt: number) {
  const un = new Float32Array(N * N), vn = new Float32Array(N * N);
  const f = Math.fround;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i;
    const e = j * N + ((i + 1) % N), w = j * N + ((i - 1 + N) % N), n = ((j + 1) % N) * N + i, s = ((j - 1 + N) % N) * N + i;
    const lu = f(f(f(f(u[e] + u[w]) + u[n]) + u[s]) - f(4 * u[k])), lv = f(f(f(f(v[e] + v[w]) + v[n]) + v[s]) - f(4 * v[k]));
    const uvv = f(f(u[k] * v[k]) * v[k]);
    un[k] = Math.min(1, Math.max(0, f(u[k] + f(dt * f(f(f(ru * lu) - uvv) + f(F * f(1 - u[k])))))));
    vn[k] = Math.min(1, Math.max(0, f(v[k] + f(dt * f(f(f(rv * lv) + uvv) - f(f(F + K) * v[k]))))));
  }
  u.set(un); v.set(vn);
}
