import type { StudyMeta } from '../types';

export const modes: StudyMeta = {
  id: 'normal-modes',
  title: 'Coupled oscillators and normal modes',
  question: 'How does energy wander between connected oscillators?',
  blurb: 'Two coupled pendulums trading energy, and a chain of beads whose modes trace the phonon dispersion of a crystal.',
  branches: ['classical-mechanics', 'solid-state', 'acoustics', 'mathematical-physics'],
  threads: ['oscillator', 'dispersion', 'superposition'],
  theme: 'night',
  compute: 'Analytic',
  params: [
    { id: 'N', kind: 'int', label: 'Beads N', min: 2, max: 40, default: 2, group: 'Chain' },
    { id: 'k', kind: 'number', label: 'Coupling stiffness k', unit: 'N/m', min: 0.05, max: 20, log: true, default: 0.6, group: 'Chain', hint: 'Between neighbouring beads.' },
    { id: 'kEnd', kind: 'number', label: 'Anchor stiffness', unit: 'N/m', min: 0.05, max: 20, log: true, default: 10, group: 'Chain', hint: 'Each bead’s pull toward rest (like a pendulum’s gravity) for N = 2; end springs for longer chains.' },
    { id: 'start', kind: 'choice', label: 'Start', options: [{ value: 'pluck', label: 'Pluck the first bead' }, { value: 'mode', label: 'One normal mode' }, { value: 'middle', label: 'Pluck the middle' }], default: 'pluck', group: 'Start' },
    { id: 'mode', kind: 'int', label: 'Mode number', min: 1, max: 40, default: 1, group: 'Start' },
  ],
  presets: [
    { id: 'beats', label: 'Two coupled pendulums', values: {} },
    { id: 'chain', label: 'Plucked string of beads', values: { N: 24, k: 10, kEnd: 10, start: 'pluck' } },
    { id: 'mode3', label: 'Third mode', values: { N: 24, k: 10, kEnd: 10, start: 'mode', mode: 3 } },
    { id: 'zone', label: 'Highest mode', values: { N: 24, k: 10, kEnd: 10, start: 'mode', mode: 24 } },
  ],
  investigations: [
    {
      q: 'Where does the energy go?',
      try: 'Run Two coupled pendulums.',
      observe: 'The first bead’s swing dies away while the second grows, then the energy comes back.',
      meaning: 'Plucking one bead excites both normal modes equally. Their slightly different frequencies beat, moving energy back and forth with period $2\\pi/|\\omega_2-\\omega_1|$.',
      preset: 'beats',
    },
    {
      q: 'Why do modes keep their shape?',
      try: 'Open Third mode.',
      observe: 'Every bead moves at the same frequency and the pattern stays still; mode energies do not change.',
      meaning: 'Normal modes are the eigenvectors of the coupling matrix: independent oscillators hidden inside a coupled system.',
      preset: 'mode3',
    },
    {
      q: 'Is there a highest frequency?',
      try: 'Compare Third mode with Highest mode on the dispersion plot.',
      observe: 'Frequencies follow $\\omega=2\\sqrt{k/m}\\sin(q a/2)$ and level off at $2\\sqrt{k/m}$, where neighbours move opposite.',
      meaning: 'A discrete chain cannot carry waves shorter than two spacings. Crystal phonons have the same cut-off at the edge of the Brillouin zone.',
      preset: 'zone',
    },
  ],
  model: {
    summary: 'Equal masses (1 kg) on a line, joined by springs, with small displacements. Drawn as beads moving across a taut string, which obeys the same equations. The motion is computed exactly as a sum of normal modes.',
    equations: [
      { tex: 'm\\ddot x_i=-k(x_i-x_{i-1})-k(x_i-x_{i+1})', label: 'Equation of motion for interior beads (ends attach to anchors)' },
      { tex: '\\mathbf x(t)=\\sum_n\\mathbf u_n\\left(a_n\\cos\\omega_nt+b_n\\sin\\omega_nt\\right),\\quad K\\mathbf u_n=m\\omega_n^2\\mathbf u_n', label: 'Normal-mode solution' },
      { tex: '\\omega_n=2\\sqrt{k/m}\\,\\sin\\frac{n\\pi}{2(N+1)}', label: 'Uniform chain with fixed ends (dispersion relation)' },
    ],
    assumptions: ['Linear springs, small oscillations, no damping.', 'All beads have the same mass.'],
    method: ['Exact diagonalisation of the stiffness matrix by Jacobi rotations; positions at any time follow without numerical integration error.'],
    validation: ['Eigenfrequencies of the uniform chain match the analytic formula to 10⁻¹⁰ (unit test).', 'Total energy along the motion is constant to 10⁻¹⁰, as it must be for an exact modal solution (unit test).', 'Beat period for two coupled oscillators matches $2\\pi/(\\omega_2-\\omega_1)$ (unit test).'],
    limits: ['No anharmonicity, so modes never share energy; real crystals have phonon–phonon scattering.'],
    references: [
      { text: 'A. P. French. Vibrations and Waves, Norton (1971), ch. 5.' },
      { text: 'C. Kittel. Introduction to Solid State Physics, 8th ed., Wiley (2005), ch. 4: phonons.' },
    ],
  },
  load: () => import('./View'),
};
