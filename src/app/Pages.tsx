import { BRANCH_BY_ID, FAMILY_BY_ID } from '../atlas/branches';
import { THREADS, THREAD_BY_ID } from '../atlas/threads';
import { STUDY_BY_ID, studiesInBranch } from '../studies/registry';
import { Tex, Rich } from '../ui/bits';
import { SiteFoot, SiteHeader } from './Home';
import { sup } from '../lib/format';

export function BranchPage({ id }: { id: string }) {
  const b = BRANCH_BY_ID[id];
  if (!b) return <NotFound what="branch" />;
  const studies = studiesInBranch(id);
  const threads = THREADS.filter((t) => t.stops.some((s) => studies.some((st) => st.id === s.study)));
  return (
    <div className="page branch">
      <SiteHeader />
      <article className="branch-body">
        <p className="kicker"><a href="#/">Atlas</a> <span aria-hidden>/</span> {FAMILY_BY_ID[b.family].name}</p>
        <h1>{b.name}</h1>
        <p className="lede">{b.summary}</p>
        {b.scale ? <p className="scale-note">Lengths studied: about 10{sup(b.scale[0])} to 10{sup(b.scale[1])} m</p> : <p className="scale-note">A way of doing physics that applies at every scale.</p>}
        <div className="branch-grid">
          <section>
            <h2>Core ideas</h2>
            <ul className="ideas">{b.ideas.map((x) => <li key={x}>{x}</li>)}</ul>
            {b.frontier ? (<><h2>Open questions</h2><p className="frontier">{b.frontier}</p></>) : null}
          </section>
          <section>
            <h2>Governing equations</h2>
            {b.equations.map((e, i) => (
              <div key={i} className="eq"><Tex tex={e.tex} display /><p>{e.label}</p></div>
            ))}
          </section>
        </div>
        <section className="branch-studies">
          <h2>Studies</h2>
          {studies.length ? (
            <ul className="study-list">
              {studies.map((s) => (
                <li key={s.id}>
                  <a href={`#/s/${s.id}`}>
                    <b>{s.title}</b>
                    <span>{s.question}</span>
                    <small>{s.blurb}</small>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty-branch">No live study in this branch yet. Its ideas connect to the branches below, several of which have studies you can run now.</p>
          )}
        </section>
        {threads.length ? (
          <section>
            <h2>Threads passing through</h2>
            <p className="tag-row">{threads.map((t) => <a key={t.id} href={`#/t/${t.id}`}>{t.name}</a>)}</p>
          </section>
        ) : null}
        <section>
          <h2>Connected branches</h2>
          <p className="tag-row">
            {b.links.map((l) => BRANCH_BY_ID[l]).filter(Boolean).map((l) => (
              <a key={l.id} href={`#/b/${l.id}`}>{l.name}{studiesInBranch(l.id).length ? <sup aria-label="has live studies">{studiesInBranch(l.id).length}</sup> : null}</a>
            ))}
          </p>
        </section>
      </article>
      <SiteFoot />
    </div>
  );
}

export function ThreadPage({ id }: { id: string }) {
  const t = THREAD_BY_ID[id];
  if (!t) return <NotFound what="thread" />;
  return (
    <div className="page thread-page">
      <SiteHeader />
      <article className="branch-body">
        <p className="kicker"><a href="#/">Atlas</a> <span aria-hidden>/</span> Thread</p>
        <h1>{t.name}</h1>
        <p className="lede">{t.idea}</p>
        {t.tex ? <div className="eq"><Tex tex={t.tex} display /></div> : null}
        <ol className="stops">
          {t.stops.map((s) => {
            const st = STUDY_BY_ID[s.study];
            return (
              <li key={s.study} className={st ? '' : 'later'}>
                {st ? <a href={`#/s/${st.id}`}><b>{st.title}</b></a> : <b>{titleCase(s.study)}</b>}
                <span><Rich text={s.note} /></span>
                {st ? <small>{BRANCH_BY_ID[st.branches[0]]?.name}</small> : <small>study to come</small>}
              </li>
            );
          })}
        </ol>
      </article>
      <SiteFoot />
    </div>
  );
}

const titleCase = (s: string) => s.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());

function NotFound({ what }: { what: string }) {
  return (
    <div className="page">
      <SiteHeader />
      <article className="branch-body"><h1>No such {what}</h1><p className="lede">The link may be from an older version of QPhy. <a href="#/">Return to the atlas</a>.</p></article>
    </div>
  );
}
