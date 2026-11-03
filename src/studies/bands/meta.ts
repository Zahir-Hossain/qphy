import type { StudyMeta } from '../types';

export const bands: StudyMeta = {
  id: 'bands',
  title: 'Energy bands in a crystal',
  question: 'Why are some solids metals and others insulators?',
  blurb: 'An electron in a periodic potential: allowed bands, forbidden gaps and effective mass, from the exact Kronig–Penney solution.',
  branches: ['solid-state', 'semiconductor-physics', 'condensed-matter', 'nanophysics'],
  threads: ['dispersion', 'oscillator'],
  theme: 'paper',
  compute: 'Analytic',
  still: true,
  params: [
    { id: 'V0', kind: 'number', label: 'Barrier height V₀', unit: 'eV', min: 0, max: 10, step: 0.05, default: 3, group: 'Lattice' },
    { id: 'w', kind: 'number', label: 'Well width w', unit: 'nm', min: 0.1, max: 2, step: 0.01, default: 0.4, group: 'Lattice' },
    { id: 'b', kind: 'number', label: 'Barrier width b', unit: 'nm', min: 0.02, max: 1.5, step: 0.01, default: 0.1, group: 'Lattice' },
    { id: 'Emax', kind: 'number', label: 'Energy range shown', unit: 'eV', min: 2, max: 40, step: 0.5, default: 16, group: 'Display' },
    { id: 'free', kind: 'bool', label: 'Free-electron parabola for comparison', default: true, group: 'Display' },
  ],
  presets: [
    { id: 'default', label: 'Crystal', values: {} },
    { id: 'nfe', label: 'Nearly free electrons', values: { V0: 0.6, w: 0.4, b: 0.1 } },
    { id: 'tight', label: 'Tight binding', values: { V0: 8, w: 0.4, b: 0.35 } },
    { id: 'isolated', label: 'Nearly isolated wells', values: { V0: 8, w: 0.6, b: 1.2, Emax: 8 } },
  ],
  investigations: [
    {
      q: 'Where do band gaps come from?',
      try: 'Open Nearly free electrons and compare the bands with the dashed parabola.',
      observe: 'Bands follow the free-electron curve except near k = 0 and k = ±π/a, where gaps open.',
      meaning: 'At $k=n\\pi/a$ the electron’s wave reflects off every barrier in step (Bragg reflection). Standing waves form, one concentrated in the wells and one on the barriers, with different energies.',
      preset: 'nfe',
    },
    {
      q: 'What happens as atoms move apart?',
      try: 'Go from Tight binding to Nearly isolated wells.',
      observe: 'Bands shrink into thin lines at the energies of a single well.',
      meaning: 'Bandwidth is set by tunnelling between neighbours. With no tunnelling, each well keeps its own discrete levels; with tunnelling, N wells split each level into N closely spaced states, a band.',
      preset: 'isolated',
    },
    {
      q: 'Why can electrons in a crystal seem lighter or heavier?',
      try: 'Change the barrier height and read the effective mass at the bottom of the first band.',
      observe: 'Narrow, flat bands give large effective mass; wide bands give small.',
      meaning: 'Near a band edge $E\\approx E_0+\\hbar^2k^2/2m^*$. The crystal potential is absorbed into $m^*$, which is why electrons in GaAs behave as if they had 0.067 mₑ.',
    },
  ],
  model: {
    summary: 'A single electron in an infinite one-dimensional crystal made of square wells and barriers. Bloch’s theorem reduces the problem to one period, and matching the wavefunction across a well and a barrier gives an exact equation for the allowed energies at each crystal momentum k.',
    equations: [
      { tex: '\\psi_k(x+a)=e^{ika}\\psi_k(x)', label: 'Bloch’s theorem, period a = w + b' },
      { tex: '\\cos ka=\\cos\\alpha w\\cosh\\beta b+\\frac{\\beta^2-\\alpha^2}{2\\alpha\\beta}\\sin\\alpha w\\sinh\\beta b', label: 'Kronig–Penney condition, with α = √(2mE)/ħ and β = √(2m(V₀−E))/ħ (analytically continued above V₀)' },
      { tex: '\\frac{m^*}{m_e}=\\frac{\\hbar^2/m_e}{d^2E/dk^2}', label: 'Effective mass from band curvature' },
    ],
    assumptions: ['One dimension, one electron, no electron–electron interaction.', 'Perfect, infinite periodicity: no defects and no surfaces.', 'Free-electron mass inside the wells.'],
    method: ['Scan f(E) in fine steps, find band edges where |f| = 1 by bisection, then compute k(E) = arccos f(E) / a within each band.', 'Density of states: histogram of energies sampled uniformly in k.'],
    validation: ['As V₀ → 0, bands reproduce the free-electron parabola folded into the first Brillouin zone (unit test).', 'With wide barriers, the lowest band collapses to the finite-square-well ground state (unit test, transcendental equation).', 'Band edges sit exactly where |f(E)| = 1 (unit test).'],
    limits: ['A model, not the band structure of a real material, which needs three dimensions and realistic potentials.', 'Gaps here do not say whether the material is an insulator: that also depends on how many electrons fill the bands.'],
    references: [
      { text: 'R. de L. Kronig, W. G. Penney (1931). Quantum mechanics of electrons in crystal lattices. Proc. R. Soc. Lond. A 130, 499–513.', url: 'https://doi.org/10.1098/rspa.1931.0019' },
      { text: 'N. W. Ashcroft, N. D. Mermin. Solid State Physics, Saunders (1976), ch. 8–9.' },
      { text: 'C. Kittel. Introduction to Solid State Physics, 8th ed., Wiley (2005), ch. 7.' },
    ],
  },
  load: () => import('./View'),
};
