import type { StudyMeta } from '../types';

export const ising: StudyMeta = {
  id: 'ising',
  title: 'Ising magnet',
  question: 'How do millions of tiny magnets decide to agree?',
  blurb: 'Monte Carlo spins on a lattice: domains, critical fluctuations and Onsager’s exact solution.',
  branches: ['statistical-mechanics', 'magnetism', 'condensed-matter', 'computational-physics'],
  threads: ['phase-transitions', 'entropy', 'emergence'],
  theme: 'paper',
  compute: 'CPU',
  params: [
    { id: 'T', kind: 'number', label: 'Temperature T', unit: 'J/k_B', min: 0.5, max: 5, step: 0.005, default: 2.269, group: 'Conditions' },
    { id: 'h', kind: 'number', label: 'External field h', unit: 'J', min: -1, max: 1, step: 0.01, default: 0, group: 'Conditions' },
    { id: 'L', kind: 'choice', label: 'Lattice size', options: [{ value: '64', label: '64²' }, { value: '128', label: '128²' }, { value: '256', label: '256²' }], default: '256', group: 'Lattice' },
    { id: 'algo', kind: 'choice', label: 'Update rule', options: [{ value: 'metropolis', label: 'Metropolis' }, { value: 'wolff', label: 'Wolff clusters' }], default: 'wolff', group: 'Lattice', hint: 'Wolff needs h = 0. It decorrelates far faster near the critical point.' },
    { id: 'start', kind: 'choice', label: 'Start from', options: [{ value: 'random', label: 'Random (hot)' }, { value: 'up', label: 'All up (cold)' }], default: 'random', group: 'Lattice' },
    { id: 'sweep', kind: 'bool', label: 'Cool slowly from T = 4 and record |m|(T)', default: false, group: 'Experiment' },
  ],
  presets: [
    { id: 'critical', label: 'At the critical point', values: {} },
    { id: 'cold', label: 'Quench below Tc', values: { T: 1.6, algo: 'metropolis' } },
    { id: 'hot', label: 'Above Tc', values: { T: 3.2, algo: 'metropolis' } },
    { id: 'field', label: 'In a field', values: { T: 2.0, h: 0.08, algo: 'metropolis' } },
    { id: 'curve', label: 'Measure the transition', values: { sweep: true, L: '64', algo: 'wolff' } },
  ],
  investigations: [
    {
      q: 'What does a phase transition look like up close?',
      try: 'Run At the critical point on the 256² lattice.',
      observe: 'Domains of every size, from single spins to the whole lattice, constantly forming and dissolving.',
      meaning: 'At $T_c$ the correlation length diverges: there is no typical domain size. The pattern is statistically self-similar.',
      preset: 'critical',
    },
    {
      q: 'Why does cooling not instantly make one big magnet?',
      try: 'Open Quench below Tc from a random start.',
      observe: 'Domains of up and down grow slowly; walls between them straighten and shrink.',
      meaning: 'Both orientations are equally good, so separate regions choose independently (spontaneous symmetry breaking). Domain walls cost energy and shrink only gradually: coarsening.',
      preset: 'cold',
    },
    {
      q: 'Does the simulation match the exact solution?',
      try: 'Open Measure the transition and let the slow cooling run.',
      observe: 'Recorded |m| against T, with Onsager’s exact curve dashed.',
      meaning: 'Onsager solved the 2D Ising model exactly in 1944: $m=(1-\\sinh^{-4}(2J/k_BT))^{1/8}$ below $T_c=2.269\\,J/k_B$. A finite lattice rounds the sharp corner.',
      caveat: 'Near Tc a finite lattice keeps a nonzero |m| above Tc; this finite-size effect shrinks as L grows.',
      preset: 'curve',
    },
  ],
  model: {
    summary: 'Each lattice site holds a spin s = ±1 that prefers to align with its four neighbours. The Monte Carlo dynamics samples configurations with Boltzmann probabilities at temperature T. Time is measured in sweeps (one attempted update per spin), not seconds.',
    equations: [
      { tex: 'H=-J\\sum_{\\langle ij\\rangle}s_is_j-h\\sum_i s_i', label: 'Energy, nearest neighbours, periodic boundaries' },
      { tex: 'P_\\text{accept}=\\min\\left(1,e^{-\\Delta E/k_BT}\\right)', label: 'Metropolis rule' },
      { tex: 'p_\\text{add}=1-e^{-2J/k_BT}', label: 'Wolff cluster bond probability' },
      { tex: 'k_BT_c=\\frac{2J}{\\ln(1+\\sqrt2)}\\approx2.269J,\\qquad m=\\left(1-\\sinh^{-4}\\frac{2J}{k_BT}\\right)^{1/8}', label: 'Onsager’s exact critical temperature and Yang’s spontaneous magnetisation' },
    ],
    assumptions: ['Classical Ising spins, isotropic coupling J > 0 (ferromagnet), square lattice.', 'Periodic boundary conditions: the lattice is a torus.', 'Monte Carlo time is not physical time; it shows equilibrium statistics, not real relaxation rates.'],
    method: [
      'Metropolis: random-site single-spin flips with precomputed acceptance factors.',
      'Wolff: grow a cluster of aligned spins with bond probability $1-e^{-2/T}$ and flip it. Rejection-free and efficient at $T_c$.',
      'Averages are running means over the current temperature after a burn-in of 50 sweeps.',
    ],
    validation: [
      'At T = 1.5, ⟨|m|⟩ matches Onsager–Yang within 0.01 on a 64² lattice (unit test).',
      'At T = 5, energy per spin agrees with Onsager’s exact result within 0.01 (unit test), and that exact result is itself checked against the high-temperature series.',
      'Metropolis and Wolff give the same ⟨|m|⟩ at T = 2.0 within statistical error (unit test).',
    ],
    limits: ['Finite lattices cannot show a true singularity; the transition is rounded over a range that shrinks like 1/L.', 'Metropolis dynamics slows dramatically near Tc (critical slowing down).'],
    references: [
      { text: 'L. Onsager (1944). Crystal statistics. I. A two-dimensional model with an order-disorder transition. Phys. Rev. 65, 117–149.', url: 'https://doi.org/10.1103/PhysRev.65.117' },
      { text: 'C. N. Yang (1952). The spontaneous magnetization of a two-dimensional Ising model. Phys. Rev. 85, 808–816.', url: 'https://doi.org/10.1103/PhysRev.85.808' },
      { text: 'U. Wolff (1989). Collective Monte Carlo updating for spin systems. Phys. Rev. Lett. 62, 361–364.', url: 'https://doi.org/10.1103/PhysRevLett.62.361' },
      { text: 'M. E. J. Newman, G. T. Barkema. Monte Carlo Methods in Statistical Physics, Oxford University Press (1999).' },
    ],
  },
  load: () => import('./View'),
};
