import { useCallback, useEffect, useRef, useState } from 'react';
import type { ParamSpec, StudyMeta, Values } from '../studies/types';

export function defaults(meta: StudyMeta): Values {
  const v: Values = {};
  for (const s of meta.params) v[s.id] = structuredClone(s.default);
  return v;
}

/** Bring untrusted values (URL, saved setups, the bench) inside each parameter's contract. */
export function sanitize(meta: StudyMeta, input: Values): Values {
  const out = defaults(meta);
  for (const s of meta.params) {
    if (!(s.id in input)) continue;
    const v = input[s.id];
    out[s.id] = coerce(s, v) ?? out[s.id];
  }
  return out;
}

function coerce(s: ParamSpec, v: any): any {
  switch (s.kind) {
    case 'number': {
      const x = Number(v);
      return Number.isFinite(x) ? Math.min(s.max, Math.max(s.min, x)) : undefined;
    }
    case 'int': {
      const x = Math.round(Number(v));
      return Number.isFinite(x) ? Math.min(s.max, Math.max(s.min, x)) : undefined;
    }
    case 'choice':
      return s.options.some((o) => o.value === v) ? v : undefined;
    case 'bool':
      return typeof v === 'boolean' ? v : undefined;
    case 'data':
      return v !== null && typeof v === 'object' ? v : undefined;
  }
}

const b64e = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

export function encodeValues(meta: StudyMeta, v: Values): string {
  const d = defaults(meta);
  const diff: Values = {};
  for (const k of Object.keys(v)) if (JSON.stringify(v[k]) !== JSON.stringify(d[k])) diff[k] = v[k];
  return Object.keys(diff).length ? b64e(JSON.stringify(diff)) : '';
}
export function decodeValues(s: string | null): Values {
  if (!s) return {};
  try { return JSON.parse(b64d(s)); } catch { return {}; }
}

export function studyHref(id: string, enc?: string) {
  return `#/s/${id}${enc ? `?v=${enc}` : ''}`;
}

export function useStudyParams(meta: StudyMeta, initial: Values) {
  const [p, setP] = useState<Values>(() => sanitize(meta, initial));
  const undo = useRef<Values[]>([]);
  const redo = useRef<Values[]>([]);
  const lastSet = useRef({ t: 0, keys: '' });
  const [, force] = useState(0);

  const set = useCallback((patch: Values) => {
    setP((cur) => {
      const keys = Object.keys(patch).sort().join(',');
      const now = performance.now();
      // coalesce a drag or slider sweep into one undo entry
      if (!(keys === lastSet.current.keys && now - lastSet.current.t < 600)) {
        undo.current.push(cur);
        if (undo.current.length > 80) undo.current.shift();
        redo.current = [];
      }
      lastSet.current = { t: now, keys };
      const next = sanitize(meta, { ...cur, ...patch });
      return next;
    });
    force((x) => x + 1);
  }, [meta]);

  const replace = useCallback((v: Values) => {
    setP((cur) => { undo.current.push(cur); redo.current = []; return sanitize(meta, v); });
    lastSet.current = { t: 0, keys: '' };
    force((x) => x + 1);
  }, [meta]);

  const doUndo = useCallback(() => {
    const prev = undo.current.pop();
    if (!prev) return;
    setP((cur) => { redo.current.push(cur); return prev; });
    lastSet.current = { t: 0, keys: '' };
    force((x) => x + 1);
  }, []);
  const doRedo = useCallback(() => {
    const nxt = redo.current.pop();
    if (!nxt) return;
    setP((cur) => { undo.current.push(cur); return nxt; });
    lastSet.current = { t: 0, keys: '' };
    force((x) => x + 1);
  }, []);

  // keep the address bar in step so any configuration can be shared or bookmarked
  useEffect(() => {
    const id = setTimeout(() => {
      const href = studyHref(meta.id, encodeValues(meta, p));
      if (location.hash !== href) history.replaceState(null, '', href);
    }, 250);
    return () => clearTimeout(id);
  }, [p, meta]);

  return { p, set, replace, undo: doUndo, redo: doRedo, canUndo: undo.current.length > 0, canRedo: redo.current.length > 0 };
}

// ---------- saved setups (local to this browser) ----------
export interface Saved { key: string; study: string; name: string; values: Values; savedAt: string }
const KEY = 'phy.saved.v1';
export function listSaved(study?: string): Saved[] {
  try {
    const all: Saved[] = JSON.parse(localStorage.getItem(KEY) || '[]');
    return study ? all.filter((s) => s.study === study) : all;
  } catch { return []; }
}
export function addSaved(s: Omit<Saved, 'key' | 'savedAt'>) {
  const all = listSaved();
  all.unshift({ ...s, key: Math.random().toString(36).slice(2), savedAt: new Date().toISOString() });
  try { localStorage.setItem(KEY, JSON.stringify(all.slice(0, 200))); return true; } catch { return false; }
}
export function removeSaved(key: string) {
  try { localStorage.setItem(KEY, JSON.stringify(listSaved().filter((s) => s.key !== key))); } catch { /* storage unavailable */ }
}
