import type { StudyMeta } from '../types';

export const lorenz: StudyMeta = {
  id: 'lorenz',
  title: 'The Lorenz attractor',
  question: 'Why can’t weather be forecast a month ahead?',
  blurb: 'Lorenz’s convection model: a strange attractor, two forecasts that start almost together, and the limit of prediction.',
  branches: ['nonlinear-dynamics', 'atmospheric-physics', 'fluid-dynamics', 'complex-systems'],
  threads: ['chaos'],
  theme: 'night',
  compute: 'CPU',
  params: [
    { id: 'sigma', kind: 'number', label: 'σ (Prandtl number)', min: 1, max: 20, step: 0.1, default: 10, group: 'Model' },
    { id: 'rho', kind: 'number', label: 'ρ (heating, Rayleigh ratio)', min: 0.5, max: 200, step: 0.1, default: 28, group: 'Model' },
    { id: 'beta', kind: 'number', label: 'β (geometry)', min: 0.5, max: 5, step: 0.01, default: 2.667, group: 'Model' },
    { id: 'delta', kind: 'number', label: 'Second forecast offset in x', min: 1e-10, max: 0.1, log: true, default: 1e-6, group: 'Compare' },
    { id: 'trail', kind: 'number', label: 'Trail length', unit: 'time units', min: 1, max: 60, log: true, default: 20, group: 'Display' },
  ],
  presets: [
    { id: 'classic', label: 'Classic chaos', values: {} },
    { id: 'steady', label: 'Steady convection', values: { rho: 14 } },
    { id: 'rest', label: 'No convection', values: { rho: 0.8 } },
    { id: 'transient', label: 'Transient chaos', values: { rho: 23.5 } },
    { id: 'periodic', label: 'Periodic window', values: { rho: 99.65, sigma: 10 } },
  ],
  investigations: [
    {
      q: 'How long do two nearly identical forecasts agree?',
      try: 'Run Classic chaos with an offset of 10⁻⁶.',
      observe: 'The separation grows like a straight line on the log plot, then saturates at the attractor size. Read the Lyapunov estimate.',
      meaning: 'With λ ≈ 0.9 per time unit, each factor of 10 better in the starting measurement buys only about 2.5 time units. Better observations help, but only logarithmically.',
      preset: 'classic',
    },
    {
      q: 'Is chaos just randomness?',
      try: 'Watch the attractor fill in over time.',
      observe: 'The trajectory never repeats yet stays on a thin, butterfly-shaped set.',
      meaning: 'The motion is fully deterministic. The attractor has a fractal dimension of about 2.06: more than a surface, much less than a volume.',
    },
    {
      q: 'Does weaker heating calm it down?',
      try: 'Compare Steady convection and No convection.',
      observe: 'At ρ = 14 the motion spirals into one of two fixed points; below ρ = 1 it decays to rest.',
      meaning: 'The fixed points $C_\\pm$ lose stability at $\\rho_H=\\sigma(\\sigma+\\beta+3)/(\\sigma-\\beta-1)\\approx24.74$. A chaotic attractor exists from $\\rho\\approx24.06$, coexisting with the stable fixed points up to $\\rho_H$; transient chaos begins near $\\rho\\approx13.93$ (Sparrow 1982).',
      preset: 'steady',
    },
  ],
  model: {
    summary: 'Lorenz’s 1963 three-variable truncation of Rayleigh–Bénard convection: x measures the convective roll speed, y and z temperature differences. Variables and time are dimensionless.',
    equations: [
      { tex: '\\dot x=\\sigma(y-x),\\qquad \\dot y=x(\\rho-z)-y,\\qquad \\dot z=xy-\\beta z', label: 'Lorenz system' },
      { tex: 'C_\\pm=\\left(\\pm\\sqrt{\\beta(\\rho-1)},\\pm\\sqrt{\\beta(\\rho-1)},\\rho-1\\right),\\qquad \\rho_H=\\frac{\\sigma(\\sigma+\\beta+3)}{\\sigma-\\beta-1}', label: 'Convecting fixed points and the Hopf threshold' },
    ],
    assumptions: ['A severe truncation of fluid convection; real convection has infinitely many modes.', 'Dimensionless variables.'],
    method: ['Fourth-order Runge–Kutta, Δt = 0.002.', 'Lyapunov estimate: slope of ln(separation) over the stretch where the separation is between 10⁻⁸ and 10⁻¹ of the attractor size.'],
    validation: ['For σ = 10, ρ = 28, β = 8/3 the Benettin estimate used by the readout lies within 0.85–0.97 after 200 time units (literature value 0.906) (unit test).', 'At ρ = 14 trajectories converge to C± within 10⁻⁶ (unit test).'],
    limits: ['A model of predictability, not a weather model.'],
    references: [
      { text: 'E. N. Lorenz (1963). Deterministic nonperiodic flow. J. Atmos. Sci. 20, 130–141.', url: 'https://doi.org/10.1175/1520-0469(1963)020%3C0130:DNF%3E2.0.CO;2' },
      { text: 'C. Sparrow. The Lorenz Equations: Bifurcations, Chaos, and Strange Attractors, Springer (1982).' },
      { text: 'S. H. Strogatz. Nonlinear Dynamics and Chaos, 2nd ed., Westview (2015), ch. 9.' },
    ],
  },
  load: () => import('./View'),
};
