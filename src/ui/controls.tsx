import { useId, useState, type ReactNode } from 'react';
import type { ParamSpec } from '../studies/types';
import { fmt } from '../lib/format';

function toSlider(spec: { min: number; max: number; log?: boolean }, v: number) {
  if (spec.log) return (Math.log(v / spec.min) / Math.log(spec.max / spec.min)) * 1000;
  return ((v - spec.min) / (spec.max - spec.min)) * 1000;
}
function fromSlider(spec: { min: number; max: number; log?: boolean; step?: number }, s: number) {
  let v = spec.log ? spec.min * Math.pow(spec.max / spec.min, s / 1000) : spec.min + (s / 1000) * (spec.max - spec.min);
  if (spec.step && !spec.log) v = Math.round(v / spec.step) * spec.step;
  return +v.toPrecision(6);
}

export function NumberControl(props: {
  label: ReactNode; value: number; onChange: (v: number) => void; min: number; max: number; step?: number;
  unit?: string; log?: boolean; digits?: number; hint?: string; integer?: boolean;
}) {
  const id = useId();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const spec = { min: props.min, max: props.max, log: props.log, step: props.integer ? 1 : props.step };
  const commit = () => {
    const v = parseFloat(text.replace('−', '-').replace(',', '.'));
    if (Number.isFinite(v)) props.onChange(Math.min(props.max, Math.max(props.min, props.integer ? Math.round(v) : v)));
    setEditing(false);
  };
  const shown = props.integer ? String(Math.round(props.value)) : props.digits !== undefined ? props.value.toFixed(props.digits).replace('-', '−') : fmt(props.value, 3);
  return (
    <div className="ctl">
      <div className="ctl-row">
        <label htmlFor={id} className="ctl-label">{props.label}</label>
        {editing ? (
          <input
            className="ctl-edit" autoFocus value={text} inputMode="decimal" aria-label="Type a value"
            onChange={(e) => setText(e.target.value)} onBlur={commit}
            onKeyDown={(e) => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') setEditing(false); }}
          />
        ) : (
          <button className="ctl-value" title="Type an exact value" onClick={() => { setText(String(props.value)); setEditing(true); }}>
            {shown}{props.unit ? <span className="unit">{props.unit}</span> : null}
          </button>
        )}
      </div>
      {/* --fill drives the filled part of the track, so the control reads as a
          gauge showing where the value sits in its range, not just a handle. */}
      <input
        id={id} type="range" min={0} max={1000} step={props.integer ? 1000 / Math.max(1, props.max - props.min) : 1}
        style={{ ['--fill' as string]: `${toSlider(spec, props.value) / 10}%` }}
        value={toSlider(spec, props.value)}
        onChange={(e) => { let v = fromSlider(spec, +e.target.value); if (props.integer) v = Math.round(v); props.onChange(v); }}
        aria-valuetext={`${shown} ${props.unit ?? ''}`}
      />
      {props.hint ? <p className="ctl-hint">{props.hint}</p> : null}
    </div>
  );
}

export function Choice(props: { label?: ReactNode; value: string; options: { value: string; label: ReactNode }[]; onChange: (v: string) => void; hint?: string }) {
  const name = useId();
  return (
    <div className="ctl">
      {props.label ? <div className="ctl-label">{props.label}</div> : null}
      <div className={`seg ${props.options.length > 4 ? 'seg-wrap' : ''}`} role="radiogroup">
        {props.options.map((o) => (
          <label key={o.value} className={`seg-opt ${o.value === props.value ? 'on' : ''}`}>
            <input type="radio" name={name} value={o.value} checked={o.value === props.value} onChange={() => props.onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
      {props.hint ? <p className="ctl-hint">{props.hint}</p> : null}
    </div>
  );
}

export function Toggle(props: { label: ReactNode; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <div className="ctl">
      <label className="toggle">
        <input type="checkbox" checked={props.value} onChange={(e) => props.onChange(e.target.checked)} />
        <span className="toggle-box" aria-hidden />
        <span className="toggle-label">{props.label}</span>
      </label>
      {props.hint ? <p className="ctl-hint">{props.hint}</p> : null}
    </div>
  );
}

export function ParamControl({ spec, value, onChange }: { spec: ParamSpec; value: any; onChange: (v: any) => void }) {
  switch (spec.kind) {
    case 'number':
      return <NumberControl label={spec.label} value={value} onChange={onChange} min={spec.min} max={spec.max} step={spec.step} unit={spec.unit} log={spec.log} digits={spec.digits} hint={spec.hint} />;
    case 'int':
      return <NumberControl label={spec.label} value={value} onChange={onChange} min={spec.min} max={spec.max} unit={spec.unit} integer hint={spec.hint} />;
    case 'choice':
      return <Choice label={spec.label} value={value} options={spec.options} onChange={onChange} hint={spec.hint} />;
    case 'bool':
      return <Toggle label={spec.label} value={value} onChange={onChange} hint={spec.hint} />;
    default:
      return null;
  }
}

export interface ReadoutItem { label: ReactNode; value: ReactNode; unit?: string; note?: ReactNode; tone?: 'pos' | 'neg' | 'warn' | 'ok' }

export function Readouts({ items, caption }: { items: ReadoutItem[]; caption?: ReactNode }) {
  return (
    <div className="readouts">
      <dl>
        {items.map((it, i) => (
          <div key={i} className={`ro ${it.tone ? 'ro-' + it.tone : ''}`}>
            <dt>{it.label}</dt>
            <dd>
              <span className="ro-v">{it.value}</span>
              {it.unit ? <span className="unit">{it.unit}</span> : null}
              {it.note ? <span className="ro-note">{it.note}</span> : null}
            </dd>
          </div>
        ))}
      </dl>
      {caption ? <p className="ro-caption">{caption}</p> : null}
    </div>
  );
}

export function Btn(props: { children: ReactNode; onClick?: () => void; title?: string; active?: boolean; disabled?: boolean; kind?: 'plain' | 'quiet' | 'solid'; ariaLabel?: string }) {
  return (
    <button
      className={`btn btn-${props.kind ?? 'plain'} ${props.active ? 'on' : ''}`} onClick={props.onClick} title={props.title}
      disabled={props.disabled} aria-label={props.ariaLabel} aria-pressed={props.active === undefined ? undefined : props.active}
    >
      {props.children}
    </button>
  );
}

export function Section({ title, children, aside }: { title: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="nb-sec">
      <header><h3>{title}</h3>{aside}</header>
      {children}
    </section>
  );
}
