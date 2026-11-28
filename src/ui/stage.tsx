import type { ReactNode } from 'react';

export interface Rect { x: number; y: number; w: number; h: number }

/**
 * How much to scale a stage drawing by.
 *
 * Canvas drawings written with fixed pixel sizes look right on the canvas they
 * were written against and wrong everywhere else: measured across the thirty
 * studies, the worst of them put about 1 % of a 1068 by 948 stage to ink,
 * because a 2 px line and a 5 px dot do not grow with the frame. Multiply
 * lengths, line widths, font sizes and halo radii by this.
 *
 * It is 1 at the size most of the drawings were authored against and stops at
 * 2.2, past which a diagram stops reading as an instrument and starts reading
 * as a cartoon.
 */
export const stageUnit = (box: { w: number; h: number }) =>
  Math.max(1, Math.min(2.2, Math.min(box.w / 640, box.h / 560)));


/** Largest rectangle of the given aspect (w/h) centred in the box, with padding. */
export function fitRect(W: number, H: number, aspect: number, pad = 16, top = pad, bottom = pad): Rect {
  const aw = Math.max(1, W - 2 * pad), ah = Math.max(1, H - bottom - top);
  let w = aw, h = aw / aspect;
  if (h > ah) { h = ah; w = ah * aspect; }
  return { x: (W - w) / 2, y: top + (ah - h) / 2, w, h };
}

export function Tools<T extends string>(props: { value: T; onChange: (t: T) => void; tools: { id: T; label: string; key?: string; icon?: ReactNode }[] }) {
  return (
    <div className="tools" role="radiogroup" aria-label="Stage tool">
      {props.tools.map((t) => (
        <button
          key={t.id} role="radio" aria-checked={props.value === t.id} className={props.value === t.id ? 'on' : ''}
          onClick={() => props.onChange(t.id)} title={t.key ? `${t.label} (${t.key})` : t.label}
        >
          {t.icon}{t.label}
        </button>
      ))}
    </div>
  );
}

/** Scale bar in world units drawn on a 2D canvas. */
export function drawScaleBar(g: CanvasRenderingContext2D, x: number, y: number, pxPerUnit: number, unitLen: number, label: string, color: string, font: string) {
  const L = unitLen * pxPerUnit;
  g.save();
  g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(x, y); g.lineTo(x + L, y); g.moveTo(x, y - 4); g.lineTo(x, y + 4); g.moveTo(x + L, y - 4); g.lineTo(x + L, y + 4); g.stroke();
  g.font = `11px ${font}`; g.textAlign = 'center'; g.textBaseline = 'bottom';
  g.fillText(label, x + L / 2, y - 5);
  g.restore();
}

const lum = (c: string) => { const m = c.match(/^#([0-9a-f]{6})$/i); if (!m) return 0; const n = parseInt(m[1], 16); return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; };

/**
 * A computed path drawn so that its history reads at a glance: old points fade, recent points are bright,
 * and on dark stages a wide faint pass under the line makes it glow like the light it often is.
 * pts: screen coordinates [x0, y0, x1, y1, ...], oldest first. width(i) may vary along the path (for example with speed).
 */
export function glowTrail(g: CanvasRenderingContext2D, pts: ArrayLike<number>, color: string, opts: { width?: number | ((i: number) => number); glow?: boolean; alpha?: number; segments?: number; minAlpha?: number } = {}) {
  const n = pts.length / 2;
  if (n < 2) return;
  const seg = Math.min(opts.segments ?? 48, n - 1), a0 = opts.alpha ?? 1, amin = opts.minAlpha ?? 0.03;
  const wf = typeof opts.width === 'function' ? opts.width : () => (opts.width as number | undefined) ?? 1.6;
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = color;
  const pass = (wMul: number, aMul: number, nseg = seg) => {
    for (let a = 0; a < nseg; a++) {
      const i0 = Math.floor((a * (n - 1)) / nseg), i1 = Math.floor(((a + 1) * (n - 1)) / nseg);
      if (i1 <= i0) continue;
      const f = (a + 1) / nseg;
      g.globalAlpha = a0 * aMul * (amin + (1 - amin) * f * f);
      g.lineWidth = wf(i1) * wMul;
      g.beginPath(); g.moveTo(pts[2 * i0], pts[2 * i0 + 1]);
      for (let k = i0 + 1; k <= i1; k++) g.lineTo(pts[2 * k], pts[2 * k + 1]);
      g.stroke();
    }
  };
  // the glow is broad and smooth, so a few long strokes are enough for it
  if (opts.glow) { const gs = Math.max(2, Math.min(8, seg)); g.globalCompositeOperation = 'lighter'; pass(4.5, 0.09, gs); pass(2.2, 0.16, gs); g.globalCompositeOperation = 'source-over'; }
  pass(1, 1);
  g.restore();
}

/** Blend two #rrggbb colours: t = 0 gives a, t = 1 gives b. */
export function mix(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (sh: number) => Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

/** A soft round light (a star, a glowing body): core plus halo, additive on dark stages. */
export function glowDot(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, dark: boolean, halo = 4) {
  g.save();
  if (dark) {
    g.globalCompositeOperation = 'lighter';
    const grd = g.createRadialGradient(x, y, 0, x, y, r * halo);
    grd.addColorStop(0, color); grd.addColorStop(0.25, color); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.35; g.fillStyle = grd; g.beginPath(); g.arc(x, y, r * halo, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'source-over';
  }
  g.globalAlpha = 1; g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.restore();
}

export const themeColors = (el: Element) => {
  const cs = getComputedStyle(el);
  const v = (n: string, f: string) => cs.getPropertyValue(n).trim() || f;
  return {
    ink: v('--ink', '#e6e8e3'), ink2: v('--ink-2', '#b8bdb7'), ink3: v('--ink-3', '#8a918c'), rule: v('--rule', '#2b3740'),
    sodium: v('--sodium', '#d79b2e'), cobalt: v('--cobalt', '#7f9de6'), verdigris: v('--verdigris', '#4f9b8f'), ground: v('--ground', '#0f161b'), warn: v('--warn', '#c26a2a'),
    ui: v('--ui', 'sans-serif'),
    /** Dark stage: light adds up (additive blending looks right); on paper it would wash out. */
    dark: !(window as any).__phyNoGlow && lum(v('--ground', '#0f161b')) < 0.25,
    /** Watch mode: the plain-language card replaces the instructions drawn on the stage. */
    quiet: !!el.closest('.study.watch'),
  };
};

export interface Dom { x0: number; x1: number; y0: number; y1: number }
/** World (y up) to screen (y down) mapping for a domain drawn in rect. */
export function worldMap(rect: Rect, dom: Dom) {
  const kx = rect.w / (dom.x1 - dom.x0), ky = rect.h / (dom.y1 - dom.y0);
  return {
    rect, kx, ky,
    toS: (x: number, y: number): [number, number] => [rect.x + (x - dom.x0) * kx, rect.y + rect.h - (y - dom.y0) * ky],
    toW: (X: number, Y: number): [number, number] => [dom.x0 + (X - rect.x) / kx, dom.y0 + (rect.y + rect.h - Y) / ky],
  };
}
export type WorldMap = ReturnType<typeof worldMap>;

export function localPoint(e: React.PointerEvent | React.MouseEvent) {
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.top] as const;
}

export function arrow(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, head = 6) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - head * Math.cos(a - 0.4), y1 - head * Math.sin(a - 0.4)); g.lineTo(x1 - head * Math.cos(a + 0.4), y1 - head * Math.sin(a + 0.4)); g.closePath(); g.fill();
}
