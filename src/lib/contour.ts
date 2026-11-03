/**
 * Marching squares on a regular grid. Returns line segments [x1, y1, x2, y2] in grid
 * coordinates (cell corners at integer positions) for the iso-level.
 */
export function contour(f: Float32Array | Float64Array, W: number, H: number, level: number): number[] {
  const out: number[] = [];
  const lerp = (a: number, b: number) => (level - a) / (b - a || 1e-30);
  for (let j = 0; j < H - 1; j++)
    for (let i = 0; i < W - 1; i++) {
      const a = f[j * W + i], b = f[j * W + i + 1], c = f[(j + 1) * W + i + 1], d = f[(j + 1) * W + i];
      if (!Number.isFinite(a + b + c + d)) continue;
      const idx = (a > level ? 1 : 0) | (b > level ? 2 : 0) | (c > level ? 4 : 0) | (d > level ? 8 : 0);
      if (idx === 0 || idx === 15) continue;
      const top = [i + lerp(a, b), j], right = [i + 1, j + lerp(b, c)], bottom = [i + lerp(d, c), j + 1], left = [i, j + lerp(a, d)];
      const seg = (p: number[], q: number[]) => out.push(p[0], p[1], q[0], q[1]);
      switch (idx) {
        case 1: case 14: seg(left, top); break;
        case 2: case 13: seg(top, right); break;
        case 3: case 12: seg(left, right); break;
        case 4: case 11: seg(right, bottom); break;
        case 6: case 9: seg(top, bottom); break;
        case 7: case 8: seg(left, bottom); break;
        case 5: { const m = (a + b + c + d) / 4; if (m > level) { seg(left, bottom); seg(top, right); } else { seg(left, top); seg(right, bottom); } break; }
        case 10: { const m = (a + b + c + d) / 4; if (m > level) { seg(left, top); seg(right, bottom); } else { seg(left, bottom); seg(top, right); } break; }
      }
    }
  return out;
}

/** Paint a scalar grid into an ImageData through a 256-entry LUT, with value → [0,1] mapping. */
export function paintGrid(img: ImageData, f: Float32Array | Float64Array, lut: Uint8Array, map: (v: number) => number) {
  const n = f.length;
  for (let k = 0; k < n; k++) {
    const t = Math.max(0, Math.min(1, map(f[k])));
    const i = Math.round(t * 255) * 4;
    img.data[4 * k] = lut[i]; img.data[4 * k + 1] = lut[i + 1]; img.data[4 * k + 2] = lut[i + 2]; img.data[4 * k + 3] = 255;
  }
}
