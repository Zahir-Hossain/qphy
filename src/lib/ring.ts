/** Fixed-capacity time series for instruments: time plus any number of channels. */
export class Trace {
  readonly cap: number;
  readonly ch: number;
  private t: Float64Array;
  private v: Float64Array[];
  private n = 0;
  private head = 0;
  constructor(cap: number, channels = 1) {
    this.cap = cap;
    this.ch = channels;
    this.t = new Float64Array(cap);
    this.v = Array.from({ length: channels }, () => new Float64Array(cap));
  }
  push(t: number, ...vals: number[]) {
    this.t[this.head] = t;
    for (let c = 0; c < this.ch; c++) this.v[c][this.head] = vals[c] ?? NaN;
    this.head = (this.head + 1) % this.cap;
    if (this.n < this.cap) this.n++;
  }
  clear() { this.n = 0; this.head = 0; }
  get length() { return this.n; }
  /** Chronological copies. */
  times(): Float64Array { return this.ordered(this.t); }
  values(c = 0): Float64Array { return this.ordered(this.v[c]); }
  last(c = 0) { return this.n ? this.v[c][(this.head - 1 + this.cap) % this.cap] : NaN; }
  lastTime() { return this.n ? this.t[(this.head - 1 + this.cap) % this.cap] : NaN; }
  private ordered(a: Float64Array) {
    const out = new Float64Array(this.n);
    const start = this.n < this.cap ? 0 : this.head;
    for (let i = 0; i < this.n; i++) out[i] = a[(start + i) % this.cap];
    return out;
  }
  rows(): number[][] {
    const t = this.times();
    const vs = Array.from({ length: this.ch }, (_, c) => this.values(c));
    return Array.from(t, (tt, i) => [tt, ...vs.map((v) => v[i])]);
  }
}

/** Frequency from upward zero crossings with linear interpolation. */
export function zeroCrossFreq(t: ArrayLike<number>, y: ArrayLike<number>): number {
  const cross: number[] = [];
  let mean = 0;
  for (let i = 0; i < y.length; i++) mean += y[i];
  mean /= Math.max(1, y.length);
  for (let i = 1; i < y.length; i++) {
    const a = y[i - 1] - mean, b = y[i] - mean;
    if (a < 0 && b >= 0) cross.push(t[i - 1] + ((t[i] - t[i - 1]) * -a) / (b - a));
  }
  if (cross.length < 3) return NaN;
  return (cross.length - 1) / (cross[cross.length - 1] - cross[0]);
}
