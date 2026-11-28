import type { StudyMeta } from '../types';

export const kuramoto: StudyMeta = {
  id: 'kuramoto',
  title: 'Fireflies falling into step',
  question: 'How do thousands of fireflies start flashing together with no leader?',
  blurb: 'The Kuramoto model of coupled oscillators: a synchronisation transition with an exact critical coupling.',
  branches: ['complex-systems', 'biophysics', 'nonlinear-dynamics', 'statistical-mechanics'],
  threads: ['emergence', 'phase-transitions'],
  theme: 'night',
  compute: 'CPU',
  params: [
    { id: 'N', kind: 'int', label: 'Fireflies N', min: 20, max: 1500, default: 600, group: 'Population' },
    { id: 'gamma', kind: 'number', label: 'Spread of natural frequencies γ', unit: 'rad/s', min: 0.05, max: 2, step: 0.01, default: 0.5, group: 'Population', hint: 'Half-width of a Lorentzian around ω₀ = 2π × 0.5 Hz.' },
    { id: 'K', kind: 'number', label: 'Coupling K', unit: 'rad/s', min: 0, max: 4, step: 0.01, default: 1.5, group: 'Coupling' },
    { id: 'seed', kind: 'int', label: 'Random seed', min: 1, max: 999, default: 9, group: 'Population' },
  ],
  presets: [
    { id: 'sync', label: 'Synchronising', values: {} },
    { id: 'below', label: 'Below critical', values: { K: 0.7 } },
    { id: 'strong', label: 'Strong coupling', values: { K: 3.5 } },
    { id: 'few', label: 'Few fireflies', values: { N: 40, K: 1.5 } },
  ],
  investigations: [
    {
      q: 'Is there a threshold for synchrony?',
      try: 'Press Measure r(K) and compare with the dashed theory.',
      observe: 'Below $K_c=2\\gamma$ the order parameter stays small; above it, it rises like $\\sqrt{1-K_c/K}$.',
      meaning: 'This is a phase transition in time: a macroscopic number of oscillators lock to a common rhythm once coupling beats the spread of their natural frequencies.',
    },
    {
      q: 'Who synchronises first?',
      try: 'Run Synchronising and watch the phase circle.',
      observe: 'Oscillators with natural frequencies near the centre lock into a cluster; the fastest and slowest keep drifting.',
      meaning: 'An oscillator locks when $|\\omega_i-\\Omega|\\le Kr$. As r grows, the locked window widens, recruiting more: a self-reinforcing feedback.',
      preset: 'sync',
    },
    {
      q: 'Does the size of the swarm matter?',
      try: 'Compare Few fireflies with the default.',
      observe: 'With 40 oscillators r fluctuates strongly and the transition is blurred.',
      meaning: 'The sharp threshold is an infinite-N result; finite populations have fluctuations of order $1/\\sqrt N$.',
      preset: 'few',
    },
  ],
  model: {
    summary: 'N phase oscillators, each with its own natural frequency drawn from a Lorentzian distribution, all coupled equally to all others. Each firefly flashes when its phase passes zero. Southeast Asian firefly swarms synchronise like this.',
    equations: [
      { tex: '\\dot\\theta_i=\\omega_i+\\frac KN\\sum_{j=1}^N\\sin(\\theta_j-\\theta_i)=\\omega_i+Kr\\sin(\\psi-\\theta_i)', label: 'Kuramoto model in mean-field form' },
      { tex: 're^{i\\psi}=\\frac1N\\sum_je^{i\\theta_j}', label: 'Order parameter: r = 0 incoherent, r = 1 perfect sync' },
      { tex: 'K_c=\\frac{2}{\\pi g(0)}=2\\gamma,\\qquad r_\\infty=\\sqrt{1-K_c/K}', label: 'Exact result for a Lorentzian of half-width γ, N → ∞' },
    ],
    assumptions: ['All-to-all coupling; real fireflies see only nearby neighbours.', 'Phase-only oscillators: amplitudes do not matter.'],
    method: ['Fourth-order Runge–Kutta, Δt = 0.02 s.', 'Natural frequencies are Lorentzian quantiles, randomly assigned, which reduces sampling noise in the frequency distribution.', 'Sweep: K stepped from 0 to 4; r averaged over the last half of each 60 s run.'],
    validation: ['With K = 0, r stays near its incoherent value ~1/√N (unit test).', 'Measured r(K) for N = 2000 matches $\\sqrt{1-2\\gamma/K}$ within 0.05 for K ≥ 1.5 K_c (unit test).'],
    limits: ['Finite N blurs the transition.', 'Flash brightness is a display of cos θ, not a model of firefly light chemistry. A firefly is drawn bright in proportion to cos⁸θ for θ in the half-cycle where cos θ > 0, and the size of its halo grows with that brightness. The exponent and the halo are display choices made so a flash is visible; the phase θ behind them is integrated, not staged.'],
    references: [
      { text: 'Y. Kuramoto (1975). Self-entrainment of a population of coupled non-linear oscillators. Lecture Notes in Physics 39, 420–422.', url: 'https://doi.org/10.1007/BFb0013365' },
      { text: 'S. H. Strogatz (2000). From Kuramoto to Crawford: exploring the onset of synchronization in populations of coupled oscillators. Physica D 143, 1–20.', url: 'https://doi.org/10.1016/S0167-2789(00)00094-4' },
      { text: 'J. Buck (1988). Synchronous rhythmic flashing of fireflies. II. Q. Rev. Biol. 63, 265–289.', url: 'https://doi.org/10.1086/415929' },
    ],
  },
  load: () => import('./View'),
};
