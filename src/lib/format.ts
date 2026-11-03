const SUP: Record<string, string> = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
export const sup = (s: string | number) => String(s).split('').map((c) => SUP[c] ?? c).join('');

/** Significant-figure formatting with a proper minus sign and ×10ⁿ for extreme magnitudes. */
export function fmt(v: number, sig = 3): string {
  if (v === undefined || v === null || Number.isNaN(v)) return 'n/a';
  if (!Number.isFinite(v)) return v > 0 ? '∞' : '−∞';
  if (v === 0) return '0';
  const a = Math.abs(v);
  let s: string;
  if (a >= 1e5 || a < 1e-3) {
    const e = Math.floor(Math.log10(a));
    let m = v / Math.pow(10, e);
    let ms = m.toFixed(Math.max(0, sig - 1));
    if (Math.abs(parseFloat(ms)) >= 10) { m /= 10; ms = m.toFixed(Math.max(0, sig - 1)); return `${ms.replace('-', '−')}×10${sup(e + 1)}`; }
    s = `${ms}×10${sup(e)}`;
  } else {
    const d = Math.max(0, sig - 1 - Math.floor(Math.log10(a)));
    s = v.toFixed(Math.min(d, 8));
  }
  return s.replace('-', '−');
}

/** Fixed decimals with typographic minus. */
export const fix = (v: number, d = 2) => (Number.isFinite(v) ? v.toFixed(d).replace('-', '−') : 'n/a');

export const pct = (v: number, d = 1) => `${fix(v * 100, d)} %`;

/** Value with unit, separated by a thin space. */
export const withUnit = (v: number, unit?: string, sig = 3) => (unit ? `${fmt(v, sig)} ${unit}` : fmt(v, sig));
