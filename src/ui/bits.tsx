import { useEffect, useRef, useState, type ReactNode } from 'react';
import katex from 'katex';
import { MAPS, type MapName } from '../lib/color';
import { fmt } from '../lib/format';

export function Tex({ tex, display = false }: { tex: string; display?: boolean }) {
  const html = katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: 'ignore', output: 'htmlAndMathml' });
  return <span className={display ? 'tex tex-d' : 'tex'} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Inline text with $...$ math segments. */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/(\$[^$]+\$)/g);
  return <>{parts.map((s, i) => (s.startsWith('$') && s.endsWith('$') && s.length > 2 ? <Tex key={i} tex={s.slice(1, -1)} /> : <span key={i}>{s}</span>))}</>;
}

export function ColorBar(props: { map: MapName; min: number; max: number; label: ReactNode; unit?: string; signed?: boolean; note?: ReactNode; ticks?: number[]; scale?: (v: number) => number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const g = c.getContext('2d')!;
    const lut = MAPS[props.map];
    const img = g.createImageData(256, 1);
    img.data.set(lut);
    g.putImageData(img, 0, 0);
  }, [props.map]);
  const ticks = props.ticks ?? (props.signed ? [props.min, 0, props.max] : [props.min, props.max]);
  return (
    <div className="cbar">
      <div className="cbar-label">{props.label}{props.unit ? <span className="unit">{props.unit}</span> : null}</div>
      <canvas ref={ref} width={256} height={1} aria-hidden />
      <div className="cbar-ticks">
        {ticks.map((t, i) => (
          <span key={i} style={{ left: `${(props.scale ? props.scale(t) : (t - props.min) / (props.max - props.min)) * 100}%` }}>{t > 0 && props.signed ? '+' : ''}{fmt(t, 2)}</span>
        ))}
      </div>
      {props.note ? <div className="cbar-note">{props.note}</div> : null}
    </div>
  );
}

/** Measures its box; children get the CSS pixel size and device pixel ratio. */
export function useBox<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [box, setBox] = useState({ w: 0, h: 0, dpr: 1 });
  useEffect(() => {
    const el = ref.current!;
    const update = () => setBox({ w: el.clientWidth, h: el.clientHeight, dpr: Math.min(2, window.devicePixelRatio || 1) });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, box] as const;
}

export function sizeCanvas(c: HTMLCanvasElement | null, w: number, h: number, dpr: number) {
  if (!c) return null;
  const W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr));
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const g = c.getContext('2d');
  if (g) g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return g;
}

/** Status and caveat notes shown on the stage. */
export function StageNote({ children, tone }: { children: ReactNode; tone?: 'warn' | 'info' }) {
  return <div className={`stage-note ${tone ?? ''}`} role="status">{children}</div>;
}

export function Mark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="mark">
      <circle cx="12" cy="16" r="7.5" fill="none" stroke="var(--sodium)" strokeWidth="1.7" />
      <circle cx="20" cy="16" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <a href="#/" className="wordmark" aria-label="QPhy, home">
      <Mark />
      <span>QPhy</span>
    </a>
  );
}
