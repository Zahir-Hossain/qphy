// The app's own contracts: every cross-reference in the atlas resolves, every preset is a
// legal setting, and shared URLs round-trip exactly.
import { describe, it, expect } from 'vitest';
import { STUDIES, STUDY_BY_ID } from '../src/studies/registry';
import { BRANCHES, BRANCH_BY_ID, FAMILY_BY_ID } from '../src/atlas/branches';
import { THREADS, THREAD_BY_ID } from '../src/atlas/threads';
import { defaults, sanitize, encodeValues, decodeValues } from '../src/ui/params';
import katex from 'katex';

describe('atlas', () => {
  it('study ids, branch ids and thread ids are unique', () => {
    for (const list of [STUDIES.map((s) => s.id), BRANCHES.map((b) => b.id), THREADS.map((t) => t.id)]) expect(new Set(list).size).toBe(list.length);
  });
  it('every study names existing branches and threads, and every thread stop is a study', () => {
    for (const s of STUDIES) {
      expect(s.branches.length, s.id).toBeGreaterThan(0);
      for (const b of s.branches) expect(BRANCH_BY_ID[b], `${s.id} → branch ${b}`).toBeDefined();
      for (const t of s.threads) expect(THREAD_BY_ID[t], `${s.id} → thread ${t}`).toBeDefined();
    }
    for (const t of THREADS) for (const st of t.stops) expect(STUDY_BY_ID[st.study], `${t.id} → ${st.study}`).toBeDefined();
  });
  it('branch families and links resolve, and scales are ordered', () => {
    for (const b of BRANCHES) {
      expect(FAMILY_BY_ID[b.family], b.id).toBeDefined();
      for (const l of b.links) expect(BRANCH_BY_ID[l], `${b.id} → ${l}`).toBeDefined();
      if (b.scale) expect(b.scale[0], b.id).toBeLessThan(b.scale[1]);
    }
  });
  it('all equations in branches, threads and model cards typeset without KaTeX errors', () => {
    const texs: [string, string][] = [];
    for (const b of BRANCHES) for (const e of b.equations) texs.push([b.id, e.tex]);
    for (const t of THREADS) if (t.tex) texs.push([t.id, t.tex]);
    for (const s of STUDIES) for (const e of s.model.equations) texs.push([s.id, e.tex]);
    for (const [where, tex] of texs) expect(() => katex.renderToString(tex, { throwOnError: true }), `${where}: ${tex}`).not.toThrow();
  });
  it('inline $…$ maths in model cards and investigations typesets', () => {
    const strings: [string, string][] = [];
    for (const s of STUDIES) {
      const m = s.model as unknown as Record<string, unknown>;
      for (const k of ['assumptions', 'method', 'validation', 'limits']) for (const x of (m[k] as string[]) ?? []) strings.push([s.id, x]);
      for (const q of s.investigations) for (const x of [q.q, q.try, q.observe, q.meaning, q.caveat ?? '']) strings.push([s.id, x]);
    }
    for (const [where, str] of strings) for (const m of str.matchAll(/\$([^$]+)\$/g)) expect(() => katex.renderToString(m[1], { throwOnError: true }), `${where}: ${m[1]}`).not.toThrow();
  });
});

describe('parameters', () => {
  it('defaults lie inside their own ranges and choices', () => {
    for (const s of STUDIES) for (const p of s.params) {
      if (p.kind === 'number' || p.kind === 'int') { expect(p.default, `${s.id}.${p.id}`).toBeGreaterThanOrEqual(p.min); expect(p.default, `${s.id}.${p.id}`).toBeLessThanOrEqual(p.max); }
      if (p.kind === 'choice') expect(p.options.map((o) => o.value), `${s.id}.${p.id}`).toContain(p.default);
    }
  });
  it('every preset sets only real parameters, to legal values that survive sanitising unchanged', () => {
    for (const s of STUDIES) for (const pr of s.presets ?? []) {
      const ids = new Set(s.params.map((p) => p.id));
      for (const k of Object.keys(pr.values)) expect(ids.has(k), `${s.id} preset ${pr.id}: unknown parameter ${k}`).toBe(true);
      const v = { ...defaults(s), ...pr.values };
      const clean = sanitize(s, v);
      for (const k of Object.keys(pr.values)) expect(clean[k], `${s.id} preset ${pr.id}.${k}`).toEqual(pr.values[k]);
    }
  });
  it('investigations point at presets that exist', () => {
    for (const s of STUDIES) for (const q of s.investigations) if (q.preset) expect((s.presets ?? []).map((p) => p.id), `${s.id}: ${q.q}`).toContain(q.preset);
  });
  it('shared URLs round-trip exactly, and hostile input is clamped', () => {
    for (const s of STUDIES) {
      const v = { ...defaults(s), ...(s.presets?.[s.presets.length - 1]?.values ?? {}) };
      const back = sanitize(s, decodeValues(encodeValues(s, v)));
      expect(JSON.stringify(back), s.id).toBe(JSON.stringify(sanitize(s, v))); // JSON: −0 and 0 are the same setting
      expect(encodeValues(s, defaults(s)), s.id).toBe('');
    }
    const s = STUDIES.find((x) => x.params.some((p) => p.kind === 'number'))!;
    const p = s.params.find((x) => x.kind === 'number') as { id: string; min: number; max: number };
    expect(sanitize(s, { [p.id]: 1e300 })[p.id]).toBe(p.max);
    expect(sanitize(s, { [p.id]: 'NaN' })[p.id]).toBe(defaults(s)[p.id]);
    expect(decodeValues('%%%not-base64')).toEqual({});
  });
});
