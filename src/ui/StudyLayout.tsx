import { createContext, useContext, useState, type ReactNode } from 'react';
import type { StudyMeta, Values } from '../studies/types';
import { ParamControl, Section } from './controls';
import { Rich } from './bits';
import { listSaved, removeSaved, defaults } from './params';
import { I } from './icons';
import { WATCH } from '../studies/watch';

interface StudyCtxV {
  meta: StudyMeta;
  p: Values;
  set: (patch: Values) => void;
  replace: (v: Values) => void;
  focus: boolean;
  mode: 'watch' | 'lab';
  setMode: (m: 'watch' | 'lab') => void;
  openModel: () => void;
}
export const StudyCtx = createContext<StudyCtxV | null>(null);
export const useStudy = () => useContext(StudyCtx)!;

export function StudyLayout(props: {
  stage: ReactNode;
  instruments?: ReactNode;
  readouts?: ReactNode;
  setup?: ReactNode;
  after?: ReactNode;
  hide?: string[];
  legend?: ReactNode;
  stageLabel: string;
  stageClass?: string;
  legendLeft?: boolean;
}) {
  const { meta, p, set, replace, focus, openModel, mode, setMode } = useStudy();
  const hidden = new Set(props.hide ?? []);
  const shown = meta.params.filter((s) => s.kind !== 'data' && !hidden.has(s.id));
  const groups: [string, typeof shown][] = [];
  for (const s of shown) {
    const g = ('group' in s && s.group) || '';
    let e = groups.find((x) => x[0] === g);
    if (!e) groups.push((e = [g, []]));
    e[1].push(s);
  }
  // The stage keeps the same place in the tree in both modes, so canvases and GPU contexts survive a switch.
  const watch = mode === 'watch';
  return (
    <div className={`study ${focus ? 'focus' : ''} ${watch ? 'watch' : ''}`}>
      <div className="stage-col">
        <div className={`stage ${props.stageClass ?? ''}`} role="application" aria-label={props.stageLabel}>
          {props.stage}
          {props.legend && !watch ? <div className={`stage-legend ${props.legendLeft ? 'left' : ''}`}>{props.legend}</div> : null}
        </div>
        {props.instruments && !watch ? <div className="instruments">{props.instruments}</div> : null}
      </div>
      {watch ? <WatchCard onLab={() => setMode('lab')} /> : <aside className="notebook" aria-label="Study notebook">
        <p className="nb-question">{meta.question}</p>
        {meta.presets?.length ? (
          <div className="presets" role="group" aria-label="Presets">
            {meta.presets.map((pr) => (
              <button key={pr.id} className="chip" title={pr.note} onClick={() => replace({ ...defaults(meta), ...pr.values })}>{pr.label}</button>
            ))}
          </div>
        ) : null}
        {props.setup || shown.length ? (
          <Section title="Setup">
            {props.setup}
            {groups.map(([g, specs]) => (
              <div key={g} className="ctl-group">
                {g ? <h4>{g}</h4> : null}
                {specs.map((s) => <ParamControl key={s.id} spec={g && 'label' in s && s.label === g ? ({ ...s, label: '' } as typeof s) : s} value={p[s.id]} onChange={(v) => set({ [s.id]: v })} />)}
              </div>
            ))}
          </Section>
        ) : null}
        {props.readouts ? <Section title="Measurements">{props.readouts}</Section> : null}
        {props.after}
        <Investigations />
        <SavedSetups />
        <button className="nb-model" onClick={openModel}>
          <I.book /> <span>The model behind this study</span>
          <small>Equations, method, checks and limits</small>
        </button>
      </aside>}
    </div>
  );
}

/** Watch mode: the experiment fills the screen; a short plain-language card and the scenes sit over it. */
function WatchCard(props: { onLab: () => void }) {
  const { meta, replace } = useStudy();
  const w = WATCH[meta.id];
  const [open, setOpen] = useState(true);
  return (
    <section className={`watch-card ${open ? '' : 'closed'}`} aria-label="About this experiment">
      {open ? (
        <>
          <button className="watch-hide" onClick={() => setOpen(false)} aria-label="Hide this card">×</button>
          {w ? <p className="watch-hook">{w.hook}</p> : null}
          <h2>{meta.question}</h2>
          <p className="watch-see">{w ? w.see : meta.blurb}</p>
          {w ? <p className="watch-try">{w.try}</p> : null}
          {meta.presets?.length ? (
            <div className="watch-scenes" role="group" aria-label="Scenes">
              {meta.presets.map((pr) => <button key={pr.id} className="scene" onClick={() => replace({ ...defaults(meta), ...pr.values })}>{pr.label}</button>)}
            </div>
          ) : null}
          <p className="watch-more"><button className="linkish" onClick={props.onLab}>Open the lab</button> for controls, measurements and the model behind it.</p>
        </>
      ) : (
        <button className="watch-show" onClick={() => setOpen(true)}>{w ? w.hook : meta.question}</button>
      )}
    </section>
  );
}

function Investigations() {
  const { meta, replace } = useStudy();
  if (!meta.investigations.length) return null;
  return (
    <Section title="Investigate">
      <div className="inv">
        {meta.investigations.map((iv, i) => (
          <details key={i}>
            <summary><Rich text={iv.q} /></summary>
            <dl>
              <dt>Try</dt><dd><Rich text={iv.try} /></dd>
              <dt>Measure</dt><dd><Rich text={iv.observe} /></dd>
              <dt>What it means</dt><dd><Rich text={iv.meaning} /></dd>
              {iv.caveat ? (<><dt>Careful</dt><dd><Rich text={iv.caveat} /></dd></>) : null}
            </dl>
            {iv.preset ? (
              <button className="chip" onClick={() => { const pr = meta.presets?.find((x) => x.id === iv.preset); if (pr) replace({ ...defaults(meta), ...pr.values }); }}>Set this up</button>
            ) : null}
          </details>
        ))}
      </div>
    </Section>
  );
}

function SavedSetups() {
  const { meta, replace } = useStudy();
  const [, force] = useState(0);
  const saved = listSaved(meta.id);
  if (!saved.length) return null;
  return (
    <Section title="Saved setups">
      <ul className="saved">
        {saved.map((s) => (
          <li key={s.key}>
            <button className="linkish" onClick={() => replace(s.values)}>{s.name}</button>
            <time dateTime={s.savedAt}>{new Date(s.savedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time>
            <button className="icon-btn" aria-label={`Delete ${s.name}`} onClick={() => { removeSaved(s.key); force((x) => x + 1); }}><I.trash /></button>
          </li>
        ))}
      </ul>
    </Section>
  );
}
