// Heat equation ∂T/∂t = α∇²T on a rectangular plate, explicit FTCS finite differences.
// Stable when r = αΔt/Δx² ≤ 1/4 in two dimensions; QPhy uses r = 0.24.
// Insulated edges: zero normal gradient (mirror ghost cells), which conserves ΣT exactly.
// Fixed edges: Dirichlet at T_edge. Cells flagged as held keep their temperature (heaters, coolers).

export class Heat {
  W: number; H: number; dx: number; alpha: number; dt: number; r: number;
  T: Float64Array; hold: Uint8Array; t = 0;
  private nT: Float64Array;
  constructor(W: number, H: number, dx: number, alpha: number, T0: number) {
    this.W = W; this.H = H; this.dx = dx; this.alpha = alpha;
    this.r = 0.24; this.dt = (this.r * dx * dx) / alpha;
    this.T = new Float64Array(W * H).fill(T0); this.nT = new Float64Array(W * H); this.hold = new Uint8Array(W * H);
  }
  step(edge: 'insulated' | 'fixed', Tedge: number) {
    const { W, H, T, nT, hold, r } = this;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i;
      if (hold[k]) { nT[k] = T[k]; continue; }
      const c = T[k];
      const g = (ii: number, jj: number) => (ii < 0 || jj < 0 || ii >= W || jj >= H ? (edge === 'insulated' ? c : Tedge) : T[jj * W + ii]);
      nT[k] = c + r * (g(i + 1, j) + g(i - 1, j) + g(i, j + 1) + g(i, j - 1) - 4 * c);
    }
    this.T.set(nT);
    this.t += this.dt;
  }
  total() { let s = 0; for (const v of this.T) s += v; return s; }
}
