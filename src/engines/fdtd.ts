// CPU reference of the Yee TMz scheme used on the GPU (src/gl/fdtd.ts), normalised units
// (c = 1, Δx = 1, Courant number S = cΔt/Δx). Same update coefficients and the same edge
// treatment (field beyond the grid taken as zero), with an optional periodic x direction
// used by the plane-wave tests.
export class YeeTMz {
  W: number; H: number; S: number; periodicX: boolean;
  Ez: Float64Array; Hx: Float64Array; Hy: Float64Array; eps: Float64Array; loss: Float64Array; pec: Uint8Array;
  n = 0;
  constructor(W: number, H: number, S = 0.5, periodicX = false) {
    this.W = W; this.H = H; this.S = S; this.periodicX = periodicX;
    const z = () => new Float64Array(W * H);
    this.Ez = z(); this.Hx = z(); this.Hy = z(); this.eps = z().fill(1); this.loss = z(); this.pec = new Uint8Array(W * H);
  }
  stepH() {
    const { W, H, S, Ez, Hx, Hy, loss } = this;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, ez = Ez[k];
      const ezx = i + 1 < W ? Ez[k + 1] : this.periodicX ? Ez[j * W] : 0;
      const ezy = j + 1 < H ? Ez[k + W] : 0;
      const lm = loss[k], da = (1 - lm) / (1 + lm), db = S / (1 + lm);
      Hx[k] = da * Hx[k] - db * (ezy - ez);
      Hy[k] = da * Hy[k] + db * (ezx - ez);
    }
  }
  stepE() {
    const { W, H, S, Ez, Hx, Hy, eps, loss, pec } = this;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i;
      if (pec[k]) { Ez[k] = 0; continue; }
      const hxm = j > 0 ? Hx[k - W] : 0;
      const hym = i > 0 ? Hy[k - 1] : this.periodicX ? Hy[j * W + W - 1] : 0;
      const curl = (Hy[k] - hym) - (Hx[k] - hxm);
      const g = loss[k], ca = (1 - g) / (1 + g), cb = S / eps[k] / (1 + g);
      Ez[k] = ca * Ez[k] + cb * curl;
    }
    this.n++;
  }
  /** Electric energy ½Σε Ez² plus magnetic energy ½Σ H·H (both at their own time levels). */
  energy() { let e = 0; for (let k = 0; k < this.Ez.length; k++) e += this.eps[k] * this.Ez[k] ** 2 + this.Hx[k] ** 2 + this.Hy[k] ** 2; return 0.5 * e; }
}
