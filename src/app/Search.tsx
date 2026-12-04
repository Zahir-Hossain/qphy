import { useMemo, useRef, useState } from 'react';
import { STUDIES } from '../studies/registry';
import { BRANCHES, BRANCH_BY_ID } from '../atlas/branches';
import { THREADS } from '../atlas/threads';
import { I } from '../ui/icons';

interface Hit { kind: 'Study' | 'Branch' | 'Thread'; title: string; sub: string; href: string; score: number }

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');

export function Search({ dark = false }: { dark?: boolean }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [k, setK] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  const index = useMemo(() => [
    ...STUDIES.map((s) => ({ kind: 'Study' as const, title: s.title, sub: `${BRANCH_BY_ID[s.branches[0]]?.name ?? ''}: ${s.question}`, href: `#/s/${s.id}`, text: norm([s.title, s.question, s.blurb, ...s.branches.map((b) => BRANCH_BY_ID[b]?.name ?? ''), s.model.summary].join(' ')) })),
    ...BRANCHES.map((b) => ({ kind: 'Branch' as const, title: b.name, sub: b.ideas.slice(0, 4).join(', '), href: `#/b/${b.id}`, text: norm([b.name, b.summary, ...b.ideas, ...b.equations.map((e) => e.label)].join(' ')) })),
    ...THREADS.map((t) => ({ kind: 'Thread' as const, title: t.name, sub: t.idea, href: `#/t/${t.id}`, text: norm([t.name, t.idea].join(' ')) })),
  ], []);

  const hits: Hit[] = useMemo(() => {
    const terms = norm(q).split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    const out: Hit[] = [];
    for (const it of index) {
      let score = 0;
      const t = norm(it.title);
      for (const w of terms) {
        if (t.startsWith(w)) score += 6;
        else if (t.includes(w)) score += 4;
        else if (it.text.includes(w)) score += 1;
        else { score = -1; break; }
      }
      if (score > 0) out.push({ ...it, score: score + (it.kind === 'Study' ? 1.5 : 0) });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 9);
  }, [q, index]);

  const go = (h: Hit) => { location.hash = h.href.slice(1); setOpen(false); setQ(''); ref.current?.blur(); };

  return (
    <div className={`search ${dark ? 'dark' : ''}`} role="search">
      <I.search />
      <input
        ref={ref} value={q} placeholder="Search studies, branches, ideas" aria-label="Search QPhy"
        onChange={(e) => { setQ(e.target.value); setOpen(true); setK(0); }}
        onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setK((x) => Math.min(hits.length - 1, x + 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setK((x) => Math.max(0, x - 1)); }
          else if (e.key === 'Enter' && hits[k]) go(hits[k]);
          else if (e.key === 'Escape') { setOpen(false); ref.current?.blur(); }
        }}
        role="combobox" aria-expanded={open && hits.length > 0} aria-controls="search-results"
      />
      {open && q && (
        <ul id="search-results" className="search-results" role="listbox">
          {hits.length ? hits.map((h, i) => (
            <li key={h.href} role="option" aria-selected={i === k} className={i === k ? 'on' : ''} onMouseDown={() => go(h)} onMouseEnter={() => setK(i)}>
              <span className="sr-kind">{h.kind}</span>
              <b>{h.title}</b>
              <small>{h.sub}</small>
            </li>
          )) : <li className="empty">No match for “{q}”. Try a phenomenon, like resonance, or a branch, like plasma.</li>}
        </ul>
      )}
    </div>
  );
}
