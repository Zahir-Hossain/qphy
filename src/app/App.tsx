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
  useEffect(() => {
    if (route.parts[0] !== 's') {
      document.documentElement.dataset.theme = 'paper';
      window.scrollTo(0, 0);
    }
  }, [route]);

  const [kind, id] = route.parts;
  if (kind === 's' && id && STUDY_BY_ID[id]) {
    return <StudyPage key={id} meta={STUDY_BY_ID[id]} initial={decodeValues(route.q.get('v'))} />;
  }
  if (kind === 'b' && id) return <BranchPage id={id} />;
  if (kind === 't' && id) return <ThreadPage id={id} />;
  if (kind === 'about') return <About />;
  return <Home />;
}
