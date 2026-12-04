import { STUDIES } from '../studies/registry';
import { BRANCH_BY_ID } from '../atlas/branches';
import { SiteFoot, SiteHeader } from './Home';

export function About() {
  return (
    <div className="page about">
      <SiteHeader />
      <article className="branch-body">
        <p className="kicker"><a href="#/">Atlas</a> <span aria-hidden>/</span> About</p>
        <h1>How QPhy works</h1>
        <p className="lede">Every study is a stated model, solved by a stated method, with instruments that read the live state. If a number appears on screen, its meaning, units and origin are written down.</p>
        <div className="branch-grid">
          <section>
            <h2>Three promises</h2>
            <ul className="ideas">
              <li><b>The model is visible.</b> Open “The model behind this study” for the equations, assumptions, numerical method, tests and limits.</li>
              <li><b>Display is not physics.</b> Display gain, colour maps and projections change how a field looks, never its values. They are labelled as such.</li>
              <li><b>Checks run automatically.</b> Each engine is tested against exact results, conservation laws or an independent implementation before release.</li>
            </ul>
          </section>
          <section>
            <h2>Colour has a meaning</h2>
            <ul className="ideas legend-list">
              <li><i style={{ background: 'var(--sodium)' }} />Sodium amber: positive values, instruments and the main measured series.</li>
              <li><i style={{ background: 'var(--cobalt)' }} />Cobalt: negative values and the second series.</li>
              <li><i style={{ background: 'var(--verdigris)' }} />Verdigris: navigation and selection.</li>
              <li>Signed fields always use a diverging scale whose zero is neutral. Labels and line styles carry the same information for readers who cannot rely on colour.</li>
            </ul>
          </section>
        </div>
        <section>
          <h2>Controls</h2>
          <table className="keys"><tbody>
            <tr><th>Space</th><td>Play or pause</td></tr>
            <tr><th>.</th><td>Step forward one frame of solver steps</td></tr>
            <tr><th>R</th><td>Reset the run (keeps the setup)</td></tr>
            <tr><th>Ctrl Z, Shift Ctrl Z</th><td>Undo and redo setup changes</td></tr>
            <tr><th>F</th><td>Focus on the stage</td></tr>
            <tr><th>M</th><td>Open the model</td></tr>
          </tbody></table>
          <p className="note">Playback speed changes how many solver steps run per frame. It never changes the time step, so the physics is the same at every speed.</p>
        </section>
        <section>
          <h2>Live studies</h2>
          <table className="study-table"><thead><tr><th>Study</th><th>Branch</th><th>Computed</th><th>Checks</th></tr></thead><tbody>
            {STUDIES.map((s) => (
              <tr key={s.id}><td><a href={`#/s/${s.id}`}>{s.title}</a></td><td>{BRANCH_BY_ID[s.branches[0]]?.name}</td><td>{s.compute === 'GPU' ? 'on the GPU' : s.compute === 'CPU' ? 'on the CPU' : 'closed form'}</td><td>{s.model.validation.length}</td></tr>
            ))}
          </tbody></table>
        </section>
        <section>
          <h2>Honest about authorship</h2>
          <p className="note">QPhy was designed and directed by its founder and built with AI assistance. Code, physics and tests are open for review. Where a model is a simplification, the study says so; where a result is a prediction rather than a measurement, the interface labels it.</p>
        </section>
      </article>
      <SiteFoot />
    </div>
  );
}
