import { useRef } from 'react';
import { BRANCHES, FAMILIES } from '../atlas/branches';
import type { Branch, Family } from '../atlas/branches';
import { THREADS } from '../atlas/threads';
import { STUDIES, STUDY_BY_ID, studiesInBranch } from '../studies/registry';
import { Universe } from './Universe';
import { Journey } from './Journey';
import { Search } from './Search';
import { Tex, Wordmark } from '../ui/bits';
import { sup } from '../lib/format';

export function SiteHeader({ over = false }: { over?: boolean }) {
  return (
    <header className={`site-head ${over ? 'over' : ''}`}>
      <Wordmark />
      <Search />
      <nav aria-label="Site">
        <a href="#/" onClick={(e) => { if (location.hash === '' || location.hash === '#/') { e.preventDefault(); document.getElementById('atlas')?.scrollIntoView({ behavior: 'smooth' }); } }}>Atlas</a>
        <a href="#/about">How QPhy works</a>
      </nav>
    </header>
  );
}

export function SiteFoot() {
  return (
    <footer className="site-foot">
      <p>QPhy is open source under the MIT licence. It was built with AI assistance and is checked by automated tests; every study states its model, its checks and its limits.</p>
      <p><a href="#/about">How QPhy works</a></p>
    </footer>
  );
}

const scrollTo = (id: string) => (e: React.MouseEvent) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };

export function Home() {
  // The home page lives in deep space. App owns the theme for every route;
  // setting it here too lost a race with App's effect and shipped the atlas
  // in light theme colours on a black background.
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
// The atlas is the complete index: every branch, with the live experiments
// marked. The journey above is the curated path through the same material, so
// this surface earns its place by being exhaustive rather than by repeating
// the posters.
//
// Two rules keep it honest. A study is listed once, under the branch its own
// metadata names first; the other branches it reaches report a count instead,
// so thirty experiments no longer read as sixty repeated links. And every
// branch carries the span of lengths it studies, drawn as a rail against the
// same range the journey falls through, so the shape of the whole map is
// visible at a glance rather than buried in nine separate lists.

const SCALE_LO = -35; // Planck length, log10 metres
const SCALE_HI = 26; // the observable universe

/** Where a branch sits on the scale rail, as percentages of the full range. */
function railSpan(scale: [number, number] | null) {
  if (!scale) return null;
  const span = SCALE_HI - SCALE_LO;
  const lo = Math.max(SCALE_LO, Math.min(scale[0], scale[1]));
  const hi = Math.min(SCALE_HI, Math.max(scale[0], scale[1]));
  const left = ((lo - SCALE_LO) / span) * 100;
  // a single-decade branch would otherwise vanish: give every rail a floor
  const width = Math.max(1.4, ((hi - lo) / span) * 100);
  return { left: Math.min(left, 100 - width), width };
}

const scaleText = (scale: [number, number] | null) =>
  scale ? `10${sup(scale[0])} to 10${sup(scale[1])} m` : 'every scale';

function BranchRow({ b }: { b: Branch }) {
  const reaching = studiesInBranch(b.id);
  // "first is primary" in StudyMeta.branches, so each study is owned by exactly one branch
  const owned = reaching.filter((s) => s.branches[0] === b.id);
  const extra = reaching.length - owned.length;
  const span = railSpan(b.scale);
  return (
    <li className={`brow${reaching.length ? ' live' : ''}`}>
      <div className="brow-head">
        <a className="br" href={`#/b/${b.id}`}>{b.name}</a>
        <span className="br-scale" title={`Lengths studied: about ${scaleText(b.scale)}`}>{scaleText(b.scale)}</span>
      </div>
      <div className="rail" aria-hidden="true">
        {span ? <i style={{ left: `${span.left}%`, width: `${span.width}%` }} /> : <i className="all" />}
      </div>
      {owned.length ? (
        <ul className="br-studies">
          {owned.map((s) => <li key={s.id}><a href={`#/s/${s.id}`}>{s.title}</a></li>)}
        </ul>
      ) : null}
      {extra > 0 ? (
        <p className="br-extra">
          <a href={`#/b/${b.id}`}>
            {extra}{owned.length ? ' more' : ''} {extra === 1 ? 'experiment reaches' : 'experiments reach'} here
          </a>
        </p>
      ) : null}
    </li>
  );
}

function FamilyBlock({ f }: { f: Family }) {
  const branches = BRANCHES.filter((b) => b.family === f.id)
    // largest things first, the same direction the journey falls
    .sort((a, b) => (b.scale ? b.scale[1] : -99) - (a.scale ? a.scale[1] : -99));
  const liveIds = new Set<string>();
  for (const b of branches) for (const s of studiesInBranch(b.id)) liveIds.add(s.id);
  return (
    <div className="family">
      <h3>{f.name}</h3>
      <p className="fam-blurb">{f.blurb}</p>
      <p className="fam-count">
        {branches.length} branches
        {liveIds.size ? <> · <b>{liveIds.size} live</b></> : <> · none live yet</>}
      </p>
      <ul className="branch-rows">
        {branches.map((b) => <BranchRow key={b.id} b={b} />)}
      </ul>
    </div>
  );
}

function Collection() {
  return (
    <section className="collection" id="atlas" aria-labelledby="atlas-h">
      <div className="sec-head">
        <h2 id="atlas-h">The whole map</h2>
        <p>{BRANCHES.length} branches of physics in nine families, {STUDIES.length} live experiments among them, and room for every one still to come. Each branch page holds its core ideas, its governing equations and its open questions.</p>
      </div>
      <p className="atlas-key">
        <span className="rail key" aria-hidden="true"><i style={{ left: '28%', width: '26%' }} /></span>
        Each rail marks the lengths that branch studies, from the Planck length at 10{sup(-35)} m on the left to the observable universe at 10{sup(26)} m on the right. The upright tick is one metre.
      </p>
      <div className="families">
        {FAMILIES.map((f) => <FamilyBlock key={f.id} f={f} />)}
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
