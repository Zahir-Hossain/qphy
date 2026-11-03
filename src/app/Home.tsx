import { useEffect, useRef } from 'react';
import { BRANCHES, FAMILIES } from '../atlas/branches';
import { THREADS } from '../atlas/threads';
import { STUDIES, STUDY_BY_ID, studiesInBranch } from '../studies/registry';
import { Universe } from './Universe';
import { Journey } from './Journey';
import { Search } from './Search';
import { Tex, Wordmark } from '../ui/bits';

export function SiteHeader({ over = false }: { over?: boolean }) {
  return (
    <header className={`site-head ${over ? 'over' : ''}`}>
      <Wordmark />
      <Search />
      <nav aria-label="Site">
        <a href="#/" onClick={(e) => { if (location.hash === '' || location.hash === '#/') { e.preventDefault(); document.getElementById('atlas')?.scrollIntoView({ behavior: 'smooth' }); } }}>Atlas</a>
        <a href="#/about">How phy works</a>
      </nav>
    </header>
  );
}

export function SiteFoot() {
  return (
    <footer className="site-foot">
      <p>phy is open source under the MIT licence. It was built with AI assistance and is checked by automated tests; every study states its model, its checks and its limits.</p>
      <p><a href="#/about">How phy works</a></p>
    </footer>
  );
}

const scrollTo = (id: string) => (e: React.MouseEvent) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };

export function Home() {
  // the home page lives in deep space: night theme while it is open
  useEffect(() => { document.documentElement.dataset.theme = 'night'; return () => { document.documentElement.dataset.theme = 'paper'; }; }, []);
  const clock = useRef<HTMLSpanElement>(null);
  const onTime = (t: number) => { if (clock.current) clock.current.textContent = `${t.toFixed(1)} billion years after the Big Bang${Math.abs(t - 13.79) < 0.35 ? ' (about now)' : t > 14.2 ? ' (the future)' : ''}`; };
  return (
    <div className="page home cosmos">
      <SiteHeader over />
      <section className="cosmos-hero" aria-labelledby="cosmos-h">
        <Universe onTime={onTime} />
        <div className="cosmos-copy">
          <h1 id="cosmos-h">Fall through<br />the universe.</h1>
          <p>From the edge of everything to the smallest thing ever measured. Every scale has its own physics, and every experiment along the way runs live, on the real laws of nature, right here in your browser.</p>
          <div className="cosmos-cta">
            <a className="cta" href="#journey" onClick={scrollTo('journey')}>Begin the fall</a>
            <a className="cta-quiet" href="#atlas" onClick={scrollTo('atlas')}>See the whole map</a>
          </div>
        </div>
        <p className="cosmos-live"><span ref={clock} /><br />Live: galaxies carried apart as space expands, from the Friedmann equation with Planck 2018 values. Each one appears when its light reaches us, coloured by its redshift.</p>
      </section>
      <Journey />
      <Collection />
      <Threads />
      <SiteFoot />
    </div>
  );
}

// ---------- the collection ----------
function Collection() {
  return (
    <section className="collection" id="atlas" aria-labelledby="atlas-h">
      <div className="sec-head">
        <h2 id="atlas-h">The whole map</h2>
        <p>{BRANCHES.length} branches of physics in nine families, {STUDIES.length} live experiments among them, and room for every one still to come. Each branch page holds its core ideas, its governing equations and its open questions.</p>
      </div>
      <div className="families">
        {FAMILIES.map((f) => (
          <div key={f.id} className="family">
            <h3>{f.name}</h3>
            <p className="fam-blurb">{f.blurb}</p>
            <ul>
              {BRANCHES.filter((b) => b.family === f.id).map((b) => {
                const st = studiesInBranch(b.id);
                return (
                  <li key={b.id}>
                    <a className="br" href={`#/b/${b.id}`}>{b.name}</a>
                    {st.length ? (
                      <ul className="br-studies">
                        {st.map((s) => <li key={s.id}><a href={`#/s/${s.id}`}>{s.title}</a></li>)}
                      </ul>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function Threads() {
  return (
    <section className="threads" aria-labelledby="threads-h">
      <div className="sec-head">
        <h2 id="threads-h">Threads through the map</h2>
        <p>The same idea turns up in very different places. Follow one across branches.</p>
      </div>
      <div className="thread-grid">
        {THREADS.map((t) => {
          const stops = t.stops.filter((s) => STUDY_BY_ID[s.study]);
          return (
            <a key={t.id} className="thread" href={`#/t/${t.id}`}>
              <h3>{t.name}</h3>
              {t.tex ? <div className="thread-eq"><Tex tex={t.tex} /></div> : null}
              <p>{t.idea}</p>
              <span className="thread-n">{stops.length ? `${stops.length} live ${stops.length === 1 ? 'study' : 'studies'}` : 'studies to come'}</span>
            </a>
          );
        })}
      </div>
    </section>
  );
}
