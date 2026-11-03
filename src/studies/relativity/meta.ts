import type { StudyMeta } from '../types';

const ev = (name: string, x: number, t: number) => ({ name, x, t });

export const relativity: StudyMeta = {
  id: 'relativity',
  title: 'Spacetime and simultaneity',
  question: 'Can two events be simultaneous for you and not for me?',
  blurb: 'A Minkowski diagram you can boost: events, light cones, simultaneity and the twin paradox.',
  branches: ['special-relativity', 'electromagnetism', 'particle-physics'],
  threads: ['spacetime'],
  theme: 'paper',
  compute: 'Analytic',
  params: [
    { id: 'beta', kind: 'number', label: 'Velocity of the moving frame β = v/c', min: -0.95, max: 0.95, step: 0.005, default: 0.5, group: 'Frame' },
    { id: 'events', kind: 'data', default: [ev('A', -2, 1), ev('B', 2, 1), ev('C', 0.5, 3.2)] },
    { id: 'twins', kind: 'bool', label: 'Twin paradox journey', default: false, group: 'Scenario' },
    { id: 'tripBeta', kind: 'number', label: 'Travelling twin speed', unit: 'c', min: 0.1, max: 0.98, step: 0.01, default: 0.8, group: 'Scenario' },
    { id: 'grid', kind: 'bool', label: 'Grid of the moving frame', default: true, group: 'Display' },
  ],
  presets: [
    { id: 'simul', label: 'Relative simultaneity', values: {} },
    { id: 'order', label: 'Order can flip', values: { events: [ev('A', -1.5, 1), ev('B', 2, 1.6), ev('C', 0, 3)], beta: 0.6 } },
    { id: 'causal', label: 'Causal order is safe', values: { events: [ev('A', -1, 0.5), ev('B', 0.5, 2.6), ev('C', 2.5, 2.4)], beta: -0.8 } },
    { id: 'twins', label: 'Twin paradox', values: { twins: true, beta: 0.8, events: [] } },
  ],
  investigations: [
    {
      q: 'Is “at the same time” the same for everyone?',
      try: 'A and B start simultaneous in the lab. Slide β from 0 to 0.5.',
      observe: 'In the moving frame, B happens before A: Δt′ = −γβΔx/c.',
      meaning: 'Lines of constant t′ tilt with velocity. Simultaneity depends on the observer; the spacetime interval does not.',
      preset: 'simul',
    },
    {
      q: 'Can effects come before causes?',
      try: 'Open Causal order is safe and sweep β through its whole range.',
      observe: 'A and B, separated by a timelike interval, never swap order. A and C, spacelike separated, can.',
      meaning: 'If $\\Delta s^2=c^2\\Delta t^2-\\Delta x^2>0$ the order is the same in every frame, so cause and effect stay in order. Spacelike events cannot influence each other.',
      preset: 'causal',
    },
    {
      q: 'Why is the travelling twin younger?',
      try: 'Open Twin paradox.',
      observe: 'Ticks along each worldline mark one year of that twin’s own time. The bent worldline has fewer ticks.',
      meaning: 'Proper time $\\tau=\\int\\sqrt{1-v^2/c^2}\\,dt$ is shorter along any path that is not straight in spacetime. The asymmetry is the turnaround: only the traveller changes frame.',
      preset: 'twins',
    },
  ],
  model: {
    summary: 'Flat spacetime in one space dimension. Units: time in years, distance in light-years, so light travels at 45°. The lab frame is drawn square; the moving frame’s axes are the Lorentz-transformed images of its x′ = 0 and t′ = 0 lines.',
    equations: [
      { tex: "ct'=\\gamma(ct-\\beta x),\\qquad x'=\\gamma(x-\\beta ct),\\qquad \\gamma=\\frac1{\\sqrt{1-\\beta^2}}", label: 'Lorentz transformation' },
      { tex: 's^2=c^2\\Delta t^2-\\Delta x^2', label: 'Invariant interval (positive: timelike, zero: lightlike, negative: spacelike)' },
      { tex: '\\tau=\\int\\sqrt{1-\\beta(t)^2}\\,dt', label: 'Proper time along a worldline' },
    ],
    assumptions: ['Inertial frames in flat spacetime; no gravity.', 'Instantaneous turnaround for the travelling twin (acceleration does not change the result for the coasting legs).'],
    method: ['Exact formulas. Every coordinate shown in the readouts is computed, not read from the drawing.'],
    validation: ['The interval between any two events is identical in both frames to 10⁻¹² (unit test and live readout).', 'Composition of two boosts equals one boost with relativistic velocity addition (unit test).'],
    limits: ['One spatial dimension: no aberration or Thomas rotation.'],
    references: [
      { text: 'E. F. Taylor, J. A. Wheeler. Spacetime Physics, 2nd ed., W. H. Freeman (1992).' },
      { text: 'A. Einstein (1905). Zur Elektrodynamik bewegter Körper. Ann. Phys. 322, 891–921.', url: 'https://doi.org/10.1002/andp.19053221004' },
    ],
  },
  load: () => import('./View'),
};
