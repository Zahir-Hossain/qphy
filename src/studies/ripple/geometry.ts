import { applySponge, makeGrid, wallSegment, type WaveGrid, type WaveSource } from '../../engines/wave2d';
import type { Values } from '../types';

export const DOMAIN = { Lx: 0.32, Ly: 0.2, W: 512, H: 320, c0: 0.25, courant: 0.5 };
export const DX = DOMAIN.Lx / DOMAIN.W; // 0.625 mm
export const DT = (DOMAIN.courant * DX) / DOMAIN.c0; // 1.25 ms

export interface Seg { x1: number; y1: number; x2: number; y2: number } // metres
export interface Src { x: number; y: number; ph: number } // metres, radians

/** Build the medium (walls, wave speed, sponge) from the study parameters. */
export function buildGrid(p: Values, W = DOMAIN.W, H = DOMAIN.H): WaveGrid {
  const dx = DOMAIN.Lx / W;
  const g = makeGrid(W, H, dx, DOMAIN.c0, DOMAIN.courant);
  const m = (v: number) => v / dx; // metres to cells
  const yc = (H * dx) / 2;
  // barrier with apertures
  if (p.barrier && p.barrier !== 'none') {
    const x = m(p.barrierX);
    const a = p.slitWidth / 1000, d = p.slitSep / 1000;
    const n = p.barrier === 'single' ? 1 : p.barrier === 'double' ? 2 : p.nSlits;
    const centres: number[] = [];
    for (let k = 0; k < n; k++) centres.push(yc + (k - (n - 1) / 2) * d);
    const open = centres.map((c) => [c - a / 2, c + a / 2]).sort((u, v) => u[0] - v[0]);
    let y0 = -0.01;
    for (const [lo, hi] of open) {
      if (lo > y0) wallSegment(g, x, m(y0), x, m(lo), 1.25);
      y0 = hi;
    }
    wallSegment(g, x, m(y0), x, m(H * dx + 0.01), 1.25);
  }
  for (const s of (p.walls as Seg[]) ?? []) wallSegment(g, m(s.x1), m(s.y1), m(s.x2), m(s.y2), 1.25);
  // medium
  const n = p.index ?? 1;
  if (p.medium !== 'uniform' && n !== 1) {
    const C2 = (DOMAIN.courant / n) ** 2;
    const R = 0.11, half = 0.022, cx = 0.21;
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const x = (i + 0.5) * dx, y = (j + 0.5) * dx;
        let inside = false;
        if (p.medium === 'slab') inside = x > 0.19;
        else if (p.medium === 'lens') {
          const c1 = cx + (R - half), c2 = cx - (R - half);
          inside = (x - c1) ** 2 + (y - yc) ** 2 < R * R && (x - c2) ** 2 + (y - yc) ** 2 < R * R;
        }
        if (inside) g.C2[j * W + i] = C2;
      }
  }
  applySponge(g, p.boundary === 'absorb');
  return g;
}

// Forcing scale chosen so a unit source gives a wave amplitude of about 1 (a.u.) at 2 cm.
// The source is a few cells wide, so its strength scales with cell area.
export const srcGain = (W: number) => 5.0e4 * (W / 256) ** 2;

export function cellSources(p: Values, W = DOMAIN.W): WaveSource[] {
  const dx = DOMAIN.Lx / W;
  if (p.mode === 'plane') return [];
  return (p.sources as Src[]).slice(0, 8).map((s) => ({ x: s.x / dx, y: s.y / dx, amp: p.amp * srcGain(W), phase: s.ph }));
}
export function planeSource(p: Values, W = DOMAIN.W) {
  const dx = DOMAIN.Lx / W;
  return p.mode === 'plane' ? { x: 0.035 / dx, amp: p.amp * srcGain(W) * 0.06 } : null;
}
