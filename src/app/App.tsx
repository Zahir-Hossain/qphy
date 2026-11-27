import { useEffect, useState } from 'react';
import { STUDY_BY_ID } from '../studies/registry';
import { StudyPage } from '../ui/StudyPage';
import { decodeValues } from '../ui/params';
import { Home } from './Home';
import { BranchPage, ThreadPage } from './Pages';
import { About } from './About';

function parse() {
  const h = location.hash.replace(/^#/, '') || '/';
  const [path, query] = h.split('?');
  const parts = path.split('/').filter(Boolean);
  const q = new URLSearchParams(query ?? '');
  return { parts, q };
}

export function App() {
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const on = () => {
      const next = parse();
      setRoute((cur) => {
        // the study page rewrites its own query while you work; do not remount for that
        if (cur.parts.join('/') === next.parts.join('/') && next.parts[0] === 's') return cur;
        return next;
      });
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  // Which page a route actually renders. The theme follows this, not the raw
  // hash, so an unknown route that falls through to the home page is themed as
  // the home page rather than as a reading page.
  const page = pageFor(route.parts);

  useEffect(() => {
    // One owner for the theme. Study pages choose their own, so leave them be.
    // Setting it here rather than inside Home matters: React runs child effects
    // before parent effects, so a theme set inside Home was immediately
    // overwritten by this one, and the whole atlas rendered its light theme
    // colours on the near black home background (branch names at 1.14:1).
    if (page !== 'study') {
      document.documentElement.dataset.theme = page === 'home' ? 'night' : 'paper';
      window.scrollTo(0, 0);
    }
  }, [route, page]);

  const [kind, id] = route.parts;
  if (kind === 's' && id && STUDY_BY_ID[id]) {
    return <StudyPage key={id} meta={STUDY_BY_ID[id]} initial={decodeValues(route.q.get('v'))} />;
  }
  if (kind === 'b' && id) return <BranchPage id={id} />;
  if (kind === 't' && id) return <ThreadPage id={id} />;
  if (kind === 'about') return <About />;
  return <Home />;
}

type Page = 'home' | 'study' | 'reading';

function pageFor(parts: string[]): Page {
  const [kind, id] = parts;
  if (kind === 's' && id && STUDY_BY_ID[id]) return 'study';
  if ((kind === 'b' || kind === 't') && id) return 'reading';
  if (kind === 'about') return 'reading';
  return 'home';
}
