import { Suspense, lazy, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import type { StudyMeta, Values, ViewProps } from '../studies/types';
import { RunProvider, useRun } from './run';
import { useStudyParams, addSaved } from './params';
import { StudyCtx } from './StudyLayout';
import { BRANCH_BY_ID } from '../atlas/branches';
import { THREAD_BY_ID } from '../atlas/threads';
import { STUDY_BY_ID } from '../studies/registry';
import { Rich, Tex, Wordmark } from './bits';
import { I } from './icons';
import { saveText } from '../lib/host';
import { WATCH } from '../studies/watch';

export function StudyPage({ meta, initial }: { meta: StudyMeta; initial: Values }) {
  const View = useMemo(() => lazy(meta.load) as unknown as ComponentType<ViewProps>, [meta]);
  // A newcomer in Watch mode with no setup in the link sees the study's most telling scene first.
  const start = useMemo(() => {
    const sc = WATCH[meta.id]?.scene, pr = sc ? meta.presets?.find((x) => x.id === sc) : undefined;
    return readMode() === 'watch' && pr && Object.keys(initial).length === 0 ? { ...pr.values } : initial;
  }, [meta, initial]);
  return (
    <RunProvider key={meta.id}>
      <Shell meta={meta} initial={start} View={View} />
    </RunProvider>
  );
}

const SPEEDS = [0.25, 0.5, 1, 2, 4, 8];
export type Mode = 'watch' | 'lab';
const MODE_KEY = 'phy.mode.v1';
const readMode = (): Mode => { try { return localStorage.getItem(MODE_KEY) === 'lab' ? 'lab' : 'watch'; } catch { return 'watch'; } };

function Shell({ meta, initial, View }: { meta: StudyMeta; initial: Values; View: ComponentType<ViewProps> }) {
  const run = useRun();
  const params = useStudyParams(meta, initial);
  const [focus, setFocus] = useState(false);
  const [mode, setModeState] = useState<Mode>(readMode);
  const setMode = (m: Mode) => { setModeState(m); try { localStorage.setItem(MODE_KEY, m); } catch { /* storage unavailable */ } };
  const [model, setModel] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveName, setSaveName] = useState('');
  const toastT = useRef<number>(0);
  const say = (s: string) => { setToast(s); clearTimeout(toastT.current); toastT.current = window.setTimeout(() => setToast(null), 2600); };

  useEffect(() => {
    document.title = `${meta.title} · QPhy`;
    document.documentElement.dataset.theme = meta.theme;
    return () => { document.documentElement.dataset.theme = 'paper'; };
  }, [meta]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [contenteditable]')) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) params.redo(); else params.undo(); return; }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === ' ' && !t.closest('button, summary')) { e.preventDefault(); run.toggle(); }
      else if (e.key === '.') run.step();
      else if (e.key === 'r') run.reset();
      else if (e.key === 'f') setFocus((f) => !f);
      else if (e.key === 'l') setMode(mode === 'watch' ? 'lab' : 'watch');
      else if (e.key === 'm') setModel((m) => !m);
      else if (e.key === 'Escape') setModel(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [run, params, mode]);

  const primary = BRANCH_BY_ID[meta.branches[0]];
  const doExport = async () => {
    const d = run.exporter.current?.();
    if (!d) { say('Nothing recorded yet. Let the simulation run first.'); return; }
    const r = await saveText(d.filename, d.csv);
    say(r === 'saved' ? `Exported ${d.filename}` : 'Export cancelled');
  };
  const share = async () => {
    const url = location.href;
    try { await navigator.clipboard.writeText(url); say('Link to this exact setup copied'); }
    catch { say('Copy the address bar to share this exact setup'); }
  };
  const doSave = () => {
    const name = saveName.trim() || `${meta.title}, ${new Date().toLocaleTimeString()}`;
    addSaved({ study: meta.id, name, values: params.p });
    setSaving(false); setSaveName('');
    say('Saved in this browser. Find it under Saved setups.');
  };

  return (
    <StudyCtx.Provider value={{ meta, p: params.p, set: params.set, replace: params.replace, focus, mode, setMode, openModel: () => setModel(true) }}>
      <div className={`study-page ${mode}`}>
        <header className="topbar">
          <Wordmark />
          <nav className="crumbs" aria-label="Breadcrumb">
            <a href={`#/b/${primary.id}`}>{primary.name}</a>
            <span aria-hidden>/</span>
            <h1>{meta.title}</h1>
          </nav>
          {meta.still ? <div className="runbar still" title="Nothing evolves in time here: results are recomputed whenever a control changes."><span className="status-still">Computed on change</span></div> : <div className="runbar" role="toolbar" aria-label="Simulation controls">
            <Status />
            <button className="icon-btn" onClick={run.toggle} aria-label={run.playing ? 'Pause (space)' : 'Play (space)'} title={run.playing ? 'Pause (space)' : 'Play (space)'}>{run.playing ? <I.pause /> : <I.play />}</button>
            <button className="icon-btn" onClick={run.step} aria-label="Step forward (.)" title="Step forward (.)"><I.step /></button>
            <button className="icon-btn" onClick={run.reset} aria-label="Reset the run (r)" title="Reset the run (r)"><I.reset /></button>
            <label className="speed" title="Playback speed: solver steps per frame, not the time step">
              <span className="sr">Playback speed</span>
              <select value={run.speed} onChange={(e) => run.setSpeed(+e.target.value)}>
                {SPEEDS.map((s) => <option key={s} value={s}>×{s}</option>)}
              </select>
            </label>
          </div>}
          {mode === 'watch' ? (
            <div className="watch-actions">
              <button className="icon-btn" onClick={run.toggle} aria-label={run.playing ? 'Pause (space)' : 'Play (space)'} title={run.playing ? 'Pause (space)' : 'Play (space)'}>{run.playing ? <I.pause /> : <I.play />}</button>
              <button className="icon-btn" onClick={run.reset} aria-label="Start again (r)" title="Start again (r)"><I.reset /></button>
              <button className="btn btn-solid lab-btn" onClick={() => setMode('lab')} title="Controls, instruments and measurements (l)">Open the lab</button>
            </div>
          ) : null}
          <div className="actions" role="toolbar" aria-label="Setup actions">
            <button className="icon-btn" onClick={params.undo} disabled={!params.canUndo} aria-label="Undo (Ctrl+Z)" title="Undo (Ctrl+Z)"><I.undo /></button>
            <button className="icon-btn" onClick={params.redo} disabled={!params.canRedo} aria-label="Redo (Shift+Ctrl+Z)" title="Redo (Shift+Ctrl+Z)"><I.redo /></button>
            <span className="sep" aria-hidden />
            <div className="pop-wrap">
              <button className="icon-btn" onClick={() => setSaving((s) => !s)} aria-expanded={saving} aria-label="Save this setup" title="Save this setup"><I.save /></button>
              {saving ? (
                <form className="pop" onSubmit={(e) => { e.preventDefault(); doSave(); }}>
                  <label>Name<input autoFocus value={saveName} onChange={(e) => setSaveName(e.target.value)} placeholder={meta.title} /></label>
                  <button type="submit" className="btn btn-solid">Save setup</button>
                </form>
              ) : null}
            </div>
            <button className="icon-btn" onClick={share} aria-label="Copy a link to this setup" title="Copy a link to this setup"><I.link /></button>
            <button className="icon-btn" onClick={doExport} aria-label="Export measurements as CSV" title="Export measurements as CSV"><I.export /></button>
            <button className={`icon-btn ${focus ? 'on' : ''}`} onClick={() => setFocus((f) => !f)} aria-pressed={focus} aria-label="Focus on the stage (f)" title="Focus on the stage (f)"><I.focus /></button>
            <button className="btn btn-quiet model-btn" onClick={() => setModel(true)} title="The model (m)"><I.book /><span>Model</span></button>
            <button className="btn btn-quiet watch-btn" onClick={() => setMode('watch')} title="Hide the lab and watch (l)">Watch</button>
          </div>
        </header>
        <Suspense fallback={<div className="loading">Preparing the experiment</div>}>
          <View p={params.p} set={params.set} meta={meta} />
        </Suspense>
        {model ? <ModelPanel meta={meta} onClose={() => setModel(false)} /> : null}
        {toast ? <div className="toast" role="status">{toast}</div> : null}
      </div>
    </StudyCtx.Provider>
  );
}

function Status() {
  const run = useRun();
  const label = run.status === 'live' ? 'Live' : run.status === 'paused' ? 'Paused' : 'Stopped';
  return (
    <span className={`status s-${run.status}`} title={run.stopReason ?? undefined} aria-live="polite">
      <i aria-hidden />{label}{run.stopReason ? <em>{run.stopReason}</em> : null}
    </span>
  );
}

export function ModelPanel({ meta, onClose }: { meta: StudyMeta; onClose: () => void }) {
  const m = meta.model;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  return (
    <div className="model-scrim" onClick={onClose}>
      <div className="model" role="dialog" aria-modal="true" aria-label={`Model: ${meta.title}`} tabIndex={-1} ref={ref} onClick={(e) => e.stopPropagation()}>
        <header>
          <div>
            <p className="model-kicker">The model behind</p>
            <h2>{meta.title}</h2>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><I.close /></button>
        </header>
        <p className="model-summary"><Rich text={m.summary} /></p>
        <h3>Governing equations</h3>
        {m.equations.map((e, i) => (
          <div key={i} className="eq"><Tex tex={e.tex} display />{e.label ? <p>{e.label}</p> : null}</div>
        ))}
        {m.symbols?.length ? (
          <table className="symbols"><tbody>
            {m.symbols.map(([s, d], i) => <tr key={i}><th><Tex tex={s} /></th><td><Rich text={d} /></td></tr>)}
          </tbody></table>
        ) : null}
        <h3>Assumptions</h3>
        <ul>{m.assumptions.map((a, i) => <li key={i}><Rich text={a} /></li>)}</ul>
        <h3>Numerical method</h3>
        <ul>{m.method.map((a, i) => <li key={i}><Rich text={a} /></li>)}</ul>
        <h3>How it is checked</h3>
        <ul>{m.validation.map((a, i) => <li key={i}><Rich text={a} /></li>)}</ul>
        <h3>Limits: what not to conclude</h3>
        <ul>{m.limits.map((a, i) => <li key={i}><Rich text={a} /></li>)}</ul>
        <h3>References</h3>
        <ol className="refs">{m.references.map((r, i) => <li key={i}>{r.url ? <a href={r.url} target="_blank" rel="noreferrer">{r.text}</a> : r.text}</li>)}</ol>
        <h3>Where this study sits</h3>
        <p className="model-links">
          {meta.branches.map((b) => BRANCH_BY_ID[b]).filter(Boolean).map((b) => <a key={b.id} href={`#/b/${b.id}`}>{b.name}</a>)}
        </p>
        {meta.threads.length ? (
          <div className="model-threads">
            {meta.threads.map((t) => THREAD_BY_ID[t]).filter(Boolean).map((t) => (
              <div key={t.id}>
                <a href={`#/t/${t.id}`}><b>{t.name}</b></a>
                <span>{t.stops.filter((s) => s.study !== meta.id && STUDY_BY_ID[s.study]).slice(0, 4).map((s) => STUDY_BY_ID[s.study].title).join(', ')}</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
