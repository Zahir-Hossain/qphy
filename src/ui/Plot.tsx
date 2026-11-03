import { useEffect, useRef, useState } from 'react';
import { fmt } from '../lib/format';

export interface Series {
  name: string;
  color: string;
  y: ArrayLike<number>;
  x?: ArrayLike<number>;
  dash?: number[];
  width?: number;
  kind?: 'line' | 'points' | 'steps' | 'bars';
  /** draw under other series and skip in tooltip */
  muted?: boolean;
}
export interface Mark { x: number; label?: string; color?: string; dash?: number[] }
export interface PlotData { series: Series[]; vlines?: Mark[]; hlines?: { y: number; label?: string; color?: string; dash?: number[] }[] }

export interface PlotProps {
  data?: PlotData;
  get?: () => PlotData; // live mode: redrawn each frame without React
  xLabel: string;
  yLabel: string;
  x?: [number, number];
  y?: [number, number] | 'auto' | 'sym';
  logX?: boolean;
  logY?: boolean;
  height?: number;
  title?: string;
  legend?: boolean;
  ariaLabel?: string;
  xFmt?: (v: number) => string;
  /** smallest half-range for 'sym' scaling, so silence does not zoom into noise */
  minSpan?: number;
}

export function niceTicks(a: number, b: number, n = 5): number[] {
  if (!(b > a)) return [a];
  const span = b - a;
  const step0 = span / n;
  const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const r = step0 / mag;
  const step = (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * mag;
  const out: number[] = [];
  for (let v = Math.ceil(a / step) * step; v <= b + step * 1e-6; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  return out;
}

function cssVar(el: Element, name: string, fallback: string) {
  return getComputedStyle(el).getPropertyValue(name).trim() || fallback;
}

export function Plot(props: PlotProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const [hover, setHover] = useState<number | null>(null); // css px x
  const [tip, setTip] = useState<{ x: number; lines: [string, string, string][] } | null>(null);
  const [size, setSize] = useState({ w: 300, h: props.height ?? 140 });
  const propsRef = useRef(props);
  propsRef.current = props;
  const hoverRef = useRef<number | null>(null);
  hoverRef.current = hover;
  const geom = useRef<any>(null);

  useEffect(() => {
    const el = wrap.current!;
    const ro = new ResizeObserver(() => setSize({ w: Math.max(120, el.clientWidth), h: props.height ?? 140 }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [props.height]);

  const draw = () => {
    const c = cv.current;
    if (!c) return;
    const P = propsRef.current;
    const data = P.get ? P.get() : P.data;
    if (!data) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = size.w, H = size.h;
    if (c.width !== Math.round(W * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const ink = cssVar(c, '--ink-2', '#555');
    const ink3 = cssVar(c, '--ink-3', '#888');
    const rule = cssVar(c, '--rule', '#ddd');
    const font = cssVar(c, '--ui', 'sans-serif');
    const resolve = (cl: string) => (cl.startsWith('var(') ? cssVar(c, cl.slice(4, -1), '#888') : cl);
    let L = 46; const R = 12, T = 8, B = 24;

    // domains
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const s of data.series) {
      const n = s.y.length;
      for (let i = 0; i < n; i++) {
        const xv = s.x ? s.x[i] : i;
        const yv = s.y[i];
        if (!Number.isFinite(xv) || !Number.isFinite(yv)) continue;
        if (P.logY && yv <= 0) continue;
        if (xv < x0) x0 = xv; if (xv > x1) x1 = xv;
        if (yv < y0) y0 = yv; if (yv > y1) y1 = yv;
      }
    }
    if (P.x) { x0 = P.x[0]; x1 = P.x[1]; }
    if (!Number.isFinite(x0)) { x0 = 0; x1 = 1; }
    if (x1 === x0) x1 = x0 + 1;
    const ymode = P.y ?? 'auto';
    if (Array.isArray(ymode)) { y0 = ymode[0]; y1 = ymode[1]; }
    else {
      if (!Number.isFinite(y0)) { y0 = 0; y1 = 1; }
      if (ymode === 'sym') { const m = Math.max(Math.abs(y0), Math.abs(y1), P.minSpan ?? 1e-12); y0 = -m * 1.08; y1 = m * 1.08; }
      else if (P.logY) { y0 = y0 / 1.5; y1 = y1 * 1.5; }
      else { const pad = (y1 - y0) * 0.08 || Math.abs(y1) * 0.1 || 1; y0 -= pad; y1 += pad; }
    }
    g.font = `11px ${font}`;
    {
      const ytPre = P.logY ? logTicks(y0, y1) : niceTicks(y0, y1, Math.max(2, Math.round((H - 32) / 34)));
      let mw = 0;
      for (const v of ytPre) mw = Math.max(mw, g.measureText(fmt(v, 2)).width);
      L = Math.max(40, Math.ceil(mw) + 12);
    }
    const pw = W - L - R, ph = H - T - B;
    const lx = (v: number) => (P.logX ? Math.log10(Math.max(v, 1e-300)) : v);
    const ly = (v: number) => (P.logY ? Math.log10(Math.max(v, 1e-300)) : v);
    const X0 = lx(x0), X1 = lx(x1), Y0 = ly(y0), Y1 = ly(y1);
    const sx = (v: number) => L + ((lx(v) - X0) / (X1 - X0)) * pw;
    const sy = (v: number) => T + ph - ((ly(v) - Y0) / (Y1 - Y0)) * ph;
    geom.current = { L, pw, X0, X1, logX: P.logX, data };

    // grid and ticks
    g.font = `11px ${font}`;
    g.lineWidth = 1;
    const yt = P.logY ? logTicks(y0, y1) : niceTicks(y0, y1, Math.max(2, Math.round(ph / 34)));
    const xt = P.logX ? logTicks(x0, x1) : niceTicks(x0, x1, Math.max(2, Math.round(pw / 80)));
    g.strokeStyle = rule;
    g.fillStyle = ink3;
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    for (const v of yt) {
      const y = Math.round(sy(v)) + 0.5;
      g.beginPath(); g.moveTo(L, y); g.lineTo(L + pw, y); g.stroke();
      g.fillText(fmt(v, 2), L - 6, y);
    }
    g.textAlign = 'center';
    g.textBaseline = 'top';
    const xlw = g.measureText(P.xLabel).width;
    for (const v of xt) {
      const x = Math.round(sx(v)) + 0.5;
      g.beginPath(); g.moveTo(x, T + ph); g.lineTo(x, T + ph + 4); g.stroke();
      const lab = P.xFmt ? P.xFmt(v) : fmt(v, 3);
      if (x + g.measureText(lab).width / 2 < L + pw - xlw - 12) g.fillText(lab, x, T + ph + 7);
    }
    if (!P.logY && y0 < 0 && y1 > 0) {
      g.strokeStyle = ink3; g.globalAlpha = 0.6;
      const y = Math.round(sy(0)) + 0.5; g.beginPath(); g.moveTo(L, y); g.lineTo(L + pw, y); g.stroke();
      g.globalAlpha = 1;
    }
    g.strokeStyle = ink3;
    g.beginPath(); g.moveTo(L + 0.5, T); g.lineTo(L + 0.5, T + ph); g.lineTo(L + pw, T + ph + 0.5); g.stroke();

    g.save();
    g.beginPath(); g.rect(L, T - 2, pw, ph + 4); g.clip();
    for (const m of data.hlines ?? []) {
      g.strokeStyle = resolve(m.color ?? ink3); g.setLineDash(m.dash ?? [3, 3]);
      const y = sy(m.y); g.beginPath(); g.moveTo(L, y); g.lineTo(L + pw, y); g.stroke();
    }
    for (const m of data.vlines ?? []) {
      g.strokeStyle = resolve(m.color ?? ink3); g.setLineDash(m.dash ?? [3, 3]);
      const x = sx(m.x); g.beginPath(); g.moveTo(x, T); g.lineTo(x, T + ph); g.stroke();
    }
    g.setLineDash([]);
    const ordered = [...data.series].sort((a, b) => Number(!!b.muted) - Number(!!a.muted));
    for (const s of ordered) {
      const n = s.y.length;
      const sc = resolve(s.color); g.strokeStyle = sc; g.fillStyle = sc;
      g.lineWidth = s.width ?? 2; g.lineJoin = 'round'; g.lineCap = 'round';
      g.setLineDash(s.dash ?? []);
      if (s.kind === 'points') {
        for (let i = 0; i < n; i++) {
          const xv = s.x ? s.x[i] : i, yv = s.y[i];
          if (!Number.isFinite(yv)) continue;
          g.beginPath(); g.arc(sx(xv), sy(yv), 2.6, 0, Math.PI * 2); g.fill();
        }
        continue;
      }
      if (s.kind === 'bars') {
        const bw = Math.max(1, pw / Math.max(1, n) - 2);
        for (let i = 0; i < n; i++) {
          const xv = s.x ? s.x[i] : i, yv = s.y[i];
          if (!Number.isFinite(yv)) continue;
          const yb = sy(Math.max(y0, P.logY ? y0 : 0)), yt2 = sy(yv);
          g.fillRect(sx(xv) - bw / 2, Math.min(yb, yt2), bw, Math.abs(yb - yt2));
        }
        continue;
      }
      g.beginPath();
      let pen = false;
      const stride = n > pw * 3 ? Math.floor(n / (pw * 2)) : 1;
      let prevY = 0;
      for (let i = 0; i < n; i += stride) {
        const xv = s.x ? s.x[i] : i, yv = s.y[i];
        if (!Number.isFinite(yv) || !Number.isFinite(xv) || (P.logY && yv <= 0)) { pen = false; continue; }
        const px = sx(xv), py = sy(yv);
        if (!pen) { g.moveTo(px, py); pen = true; }
        else if (s.kind === 'steps') { g.lineTo(px, prevY); g.lineTo(px, py); }
        else g.lineTo(px, py);
        prevY = py;
      }
      g.stroke();
    }
    g.setLineDash([]);
    // hover crosshair
    const hx = hoverRef.current;
    if (hx !== null && hx >= L && hx <= L + pw) {
      g.strokeStyle = ink; g.globalAlpha = 0.5; g.lineWidth = 1;
      g.beginPath(); g.moveTo(hx + 0.5, T); g.lineTo(hx + 0.5, T + ph); g.stroke(); g.globalAlpha = 1;
    }
    g.restore();
    // axis labels
    g.fillStyle = ink3; g.textAlign = 'left'; g.textBaseline = 'top';
    g.font = `11px ${font}`;
    g.fillText(P.yLabel, L + 6, T + 1);
    g.textAlign = 'right'; g.textBaseline = 'top';
    g.fillText(P.xLabel, L + pw, T + ph + 7);
  };

  useEffect(() => { draw(); });
  useEffect(() => {
    if (!props.get) return;
    let raf = 0, k = 0;
    const loop = () => { if (++k % 2 === 0) draw(); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [props.get, size]);

  const onMove = (e: React.PointerEvent) => {
    const r = cv.current!.getBoundingClientRect();
    const px = e.clientX - r.left;
    setHover(px);
    const G = geom.current;
    if (!G) return;
    const t = (px - G.L) / G.pw;
    if (t < 0 || t > 1) { setTip(null); return; }
    const xv = G.logX ? Math.pow(10, G.X0 + t * (G.X1 - G.X0)) : G.X0 + t * (G.X1 - G.X0);
    const lines: [string, string, string][] = [];
    for (const s of (G.data as PlotData).series) {
      if (s.muted || s.y.length === 0) continue;
      let best = 0, bd = Infinity;
      const n = s.y.length;
      if (!s.x) best = Math.max(0, Math.min(n - 1, Math.round(xv)));
      else for (let i = 0; i < n; i++) { const d = Math.abs(s.x[i] - xv); if (d < bd) { bd = d; best = i; } }
      lines.push([s.color, s.name, fmt(s.y[best], 4)]);
    }
    setTip({ x: px, lines: [[ 'transparent', propsRef.current.xLabel, fmt(xv, 4)], ...lines] });
  };

  const d = props.data;
  const showLegend = (props.legend ?? true) && d && d.series.filter((s) => !s.muted).length > 1;
  return (
    <figure className="plot" ref={wrap}>
      {props.title || showLegend ? (
        <figcaption>
          {props.title ? <span className="plot-title">{props.title}</span> : null}
          {showLegend ? (
            <span className="legend">
              {d!.series.filter((s) => !s.muted).map((s) => (
                <span key={s.name} className="lg"><i style={{ background: s.color, ...(s.dash ? { backgroundImage: 'none', borderTop: `2px dashed ${s.color}`, background: 'none' } : {}) }} />{s.name}</span>
              ))}
            </span>
          ) : null}
        </figcaption>
      ) : null}
      <canvas
        ref={cv} style={{ width: size.w, height: size.h }} role="img" aria-label={props.ariaLabel ?? `${props.yLabel} against ${props.xLabel}`}
        onPointerMove={onMove} onPointerLeave={() => { setHover(null); setTip(null); }}
      />
      {tip ? (
        <div className="tip" style={{ left: Math.min(tip.x + 12, size.w - 150), top: 6 }}>
          {tip.lines.map(([c, n, v], i) => (
            <div key={i}><i style={{ background: c }} />{n}<b>{v}</b></div>
          ))}
        </div>
      ) : null}
    </figure>
  );
}

function logTicks(a: number, b: number) {
  const out: number[] = [];
  const e0 = Math.floor(Math.log10(Math.max(a, 1e-300))), e1 = Math.ceil(Math.log10(Math.max(b, 1e-300)));
  const every = Math.max(1, Math.ceil((e1 - e0) / 6));
  for (let e = e0; e <= e1; e += every) { const v = Math.pow(10, e); if (v >= a && v <= b) out.push(v); }
  return out;
}
