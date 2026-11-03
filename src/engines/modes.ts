// Small oscillations of N beads on a taut string (or masses joined by springs) between
// fixed ends. M ẍ = −K x with K tridiagonal; solved exactly by diagonalising K/m
// (cyclic Jacobi rotations), so the motion is a sum of normal modes.

/** Symmetric eigen-decomposition by cyclic Jacobi. Returns eigenvalues and column eigenvectors. */
export function jacobiEigen(A0: number[][]) {
  const n = A0.length;
  const A = A0.map((r) => [...r]);
  const V: number[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += A[i][j] ** 2;
    if (off < 1e-24) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(A[p][q]) < 1e-300) continue;
      const th = (A[q][q] - A[p][p]) / (2 * A[p][q]);
      const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1));
      const c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const akp = A[k][p], akq = A[k][q]; A[k][p] = c * akp - s * akq; A[k][q] = s * akp + c * akq; }
      for (let k = 0; k < n; k++) { const apk = A[p][k], aqk = A[q][k]; A[p][k] = c * apk - s * aqk; A[q][k] = s * apk + c * aqk; }
      for (let k = 0; k < n; k++) { const vkp = V[k][p], vkq = V[k][q]; V[k][p] = c * vkp - s * vkq; V[k][q] = s * vkp + c * vkq; }
    }
  }
  const vals = A.map((r, i) => r[i]);
  const order = vals.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  return { vals: order.map((i) => vals[i]), vecs: order.map((i) => V.map((r) => r[i])) };
}

/** Stiffness matrix per unit mass: end springs kEnd, neighbour springs k between all, optional middle coupling kc for N = 2. */
export function chainMatrix(N: number, k: number, kEnd: number, m: number) {
  const A = Array.from({ length: N }, () => new Array(N).fill(0));
  for (let i = 0; i < N; i++) {
    A[i][i] = ((i === 0 ? kEnd : k) + (i === N - 1 ? kEnd : k)) / m;
    if (i > 0) A[i][i - 1] = -k / m;
    if (i < N - 1) A[i][i + 1] = -k / m;
  }
  return A;
}

export class Modes {
  w: number[]; vecs: number[][]; a: number[]; b: number[];
  constructor(A: number[][], x0: number[], v0: number[]) {
    const e = jacobiEigen(A);
    this.w = e.vals.map((v) => Math.sqrt(Math.max(0, v)));
    this.vecs = e.vecs;
    this.a = this.vecs.map((u) => u.reduce((s, ui, i) => s + ui * x0[i], 0));
    this.b = this.vecs.map((u, k) => u.reduce((s, ui, i) => s + ui * v0[i], 0) / (this.w[k] || 1));
  }
  /** Exact positions at time t. */
  x(t: number) {
    const N = this.vecs.length, out = new Array(N).fill(0);
    for (let k = 0; k < N; k++) { const c = this.a[k] * Math.cos(this.w[k] * t) + this.b[k] * Math.sin(this.w[k] * t); for (let i = 0; i < N; i++) out[i] += c * this.vecs[k][i]; }
    return out;
  }
  /** Exact velocities at time t. */
  v(t: number) {
    const N = this.vecs.length, out = new Array(N).fill(0);
    for (let k = 0; k < N; k++) { const c = this.w[k] * (-this.a[k] * Math.sin(this.w[k] * t) + this.b[k] * Math.cos(this.w[k] * t)); for (let i = 0; i < N; i++) out[i] += c * this.vecs[k][i]; }
    return out;
  }
  /** Energy in each mode (per unit mass): ½ω²(a² + b²). */
  modeEnergy() { return this.w.map((w, k) => 0.5 * w * w * (this.a[k] ** 2 + this.b[k] ** 2)); }
}
