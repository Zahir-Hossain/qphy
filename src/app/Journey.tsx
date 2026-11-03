import { useMemo } from 'react';
import { STUDY_BY_ID, studiesInBranch } from '../studies/registry';
import { BRANCH_BY_ID } from '../atlas/branches';
import { WATCH } from '../studies/watch';
import { blackbodyColor, lineColor, skyColor, spectrumColor, spectrumGradient } from '../lib/spectra';

const BASE = import.meta.env.BASE_URL;

interface Chapter { id: string; exp: string; title: string; line: string; fact: string; color: () => string; colorNote: string; studies: string[]; branches: string[] }

// From the largest scale to the smallest. Each chapter's colour is the colour of real light (see colorNote).
export const CHAPTERS: Chapter[] = [
  { id: 'cosmos', exp: '26', title: 'The universe', line: 'Space itself is stretching. Light bends around black holes, and the oldest light in the sky is still arriving.', fact: 'The observable universe is about 8.8 × 10²⁶ m across.', color: () => blackbodyColor(3000), colorNote: 'starlight that has travelled while space doubled in size', studies: ['black-hole', 'cosmology'], branches: ['cosmology', 'general-relativity', 'gravitational-waves', 'astroparticle-physics'] },
  { id: 'stars', exp: '11', title: 'Stars and planets', line: 'Gravity draws every orbit. Hot gas glows with the colour of its temperature, and particles from the Sun spiral down onto the poles.', fact: 'Earth orbits the Sun at 1.5 × 10¹¹ m.', color: () => blackbodyColor(5772), colorNote: 'the Sun’s own light, a 5772 K blackbody', studies: ['orbits', 'blackbody', 'charged-particle'], branches: ['astrophysics', 'planetary-science', 'space-physics', 'plasma-physics'] },
  { id: 'weather', exp: '4', title: 'Weather, water and life', line: 'Air and water swirl into storms and vortices; living things make spots and stripes and fall into rhythm with no conductor.', fact: 'A thunderstorm is about 10⁴ m tall.', color: skyColor, colorNote: 'daylight scattered by air, which is why the sky is blue', studies: ['fluid', 'lorenz', 'turing', 'kuramoto'], branches: ['fluid-dynamics', 'atmospheric-physics', 'oceanography', 'geophysics', 'nonlinear-dynamics', 'complex-systems', 'biophysics'] },
  { id: 'hand', exp: '0', title: 'Things you can hold', line: 'Pendulums, drums, ripples and heat: the physics within reach of your hands, and the chaos hidden inside it.', fact: 'You are about 1.7 m tall.', color: () => lineColor(589.3), colorNote: 'the yellow sodium line of a street lamp', studies: ['ripple-tank', 'double-pendulum', 'drum', 'resonance', 'normal-modes', 'heat', 'ct-scan'], branches: ['classical-mechanics', 'analytical-mechanics', 'continuum-mechanics', 'acoustics', 'granular-physics', 'thermodynamics', 'circuits', 'medical-physics'] },
  { id: 'light', exp: '−6', title: 'Light', line: 'Waves of electric and magnetic field, fast enough to set the speed limit of the universe, and small enough to colour a soap bubble.', fact: 'Visible light has wavelengths from 4 × 10⁻⁷ to 7 × 10⁻⁷ m.', color: () => lineColor(470), colorNote: 'blue light at 470 nm; the band above holds every visible wavelength', studies: ['thin-film', 'diffraction', 'maxwell', 'laser', 'electric-field', 'relativity'], branches: ['electromagnetism', 'optics', 'photonics', 'laser-physics', 'quantum-optics', 'special-relativity'] },
  { id: 'matter', exp: '−9', title: 'Matter in bulk', line: 'Trillions of molecules jostling, tiny magnets agreeing, electrons finding the few energies a crystal allows.', fact: 'A small protein is about 5 × 10⁻⁹ m across.', color: () => blackbodyColor(1900), colorNote: 'matter glowing at 1900 K, like a candle flame', studies: ['gas', 'ising', 'bands'], branches: ['statistical-mechanics', 'condensed-matter', 'solid-state', 'semiconductor-physics', 'materials-physics', 'nanophysics', 'mesoscopic-physics', 'crystallography', 'soft-matter', 'surface-physics', 'magnetism', 'superconductivity', 'low-temperature', 'topological-matter', 'chemical-physics'] },
  { id: 'atoms', exp: '−10', title: 'Atoms and the quantum world', line: 'Here particles are waves. An electron passes through two slits at once, tunnels through walls, and only certain energies exist.', fact: 'A hydrogen atom is about 10⁻¹⁰ m across.', color: () => lineColor(656.3), colorNote: 'the red Balmer line of glowing hydrogen', studies: ['quantum-slits', 'hydrogen', 'wavepacket', 'qubits'], branches: ['quantum-mechanics', 'atomic-physics', 'molecular-physics', 'cold-atoms', 'quantum-information'] },
  { id: 'nuclei', exp: '−15', title: 'Nuclei and particles', line: 'Each nucleus decays at a random moment, yet a crowd of them keeps perfect time. Deeper still, every particle is a ripple in a field.', fact: 'A proton is about 1.7 × 10⁻¹⁵ m across.', color: () => spectrumColor((l) => (400 / l) ** 3), colorNote: 'Cherenkov light, the blue glow around a reactor core', studies: ['decay'], branches: ['nuclear-physics', 'particle-physics', 'quantum-field-theory', 'accelerator-physics'] },
  { id: 'edge', exp: '−35', title: 'The edge of what we know', line: 'At the Planck length our theories of space and time are expected to break. Nobody knows what is down here yet.', fact: 'The Planck length is 1.6 × 10⁻³⁵ m.', color: () => 'rgb(236,239,244)', colorNote: 'white: all colours at once, and none of them', studies: [], branches: ['quantum-gravity'] },
];

/** The journey: fall from the observable universe to the Planck length, one scale at a time. */
export function Journey() {
  const cols = useMemo(() => CHAPTERS.map((c) => c.color()), []);
  const spectrum = useMemo(() => spectrumGradient(400, 700), []);
  const frontier = useMemo(() => ['quantum-gravity', 'cosmology', 'particle-physics', 'superconductivity', 'fluid-dynamics'].map((id) => BRANCH_BY_ID[id]).filter((b) => b?.frontier), []);
  return (
    <div className="journey" id="journey">
      {CHAPTERS.map((ch, ci) => {
        const studies = ch.studies.filter((id) => STUDY_BY_ID[id]);
        return (
          <section key={ch.id} className={`chapter n${Math.min(studies.length, 4)} ${studies.length >= 4 && (studies.length - 1) % 3 === 0 ? 'wide-lead' : ''}`} id={`at-${ch.id}`} style={{ ['--acc' as string]: cols[ci] }} aria-labelledby={`h-${ch.id}`}>
            <div className="ch-rail">
              <div className="ch-sticky">
                <p className="ch-exp" aria-label={`10 to the power ${ch.exp.replace('−', 'minus ')} metres`}>10<sup>{ch.exp}</sup><span> m</span></p>
                <p className="ch-fact">{ch.fact}</p>
              </div>
            </div>
            <div className="ch-body">
              <h2 id={`h-${ch.id}`}>{ch.title}</h2>
              <p className="ch-line">{ch.line}</p>
              {ch.id === 'light' ? <div className="ch-spectrum" style={{ background: spectrum }} aria-hidden /> : null}
              {studies.length ? (
                <ul className="portals">
                  {studies.map((id, i) => {
                    const s = STUDY_BY_ID[id], w = WATCH[id];
                    return (
                      <li key={id} className={i === 0 ? 'lead' : undefined}>
                        <a href={`#/s/${id}`}>
                          <span className="p-img"><img src={`${BASE}posters/${id}.webp`} alt="" loading="lazy" width={960} height={600} /></span>
                          <span className="p-hook">{w?.hook}</span>
                          <span className="p-q">{s.question}</span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <ul className="open-questions">
                  {frontier.map((b) => <li key={b.id}><a href={`#/b/${b.id}`}><span>{b.name}</span>{b.frontier}</a></li>)}
                </ul>
              )}
              <div className="ch-branches" aria-label="Branches of physics at this scale">
                {ch.branches.map((id) => BRANCH_BY_ID[id]).filter(Boolean).map((b) => {
                  const live = studiesInBranch(b.id).length;
                  return <a key={b.id} href={`#/b/${b.id}`} className={live ? 'live' : undefined}>{b.name}</a>;
                })}
              </div>
              <p className="ch-color">Colour of this chapter: {ch.colorNote}, computed from its spectrum.</p>
            </div>
          </section>
        );
      })}
    </div>
  );
}
