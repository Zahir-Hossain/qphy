import type { StudyMeta } from '../types';

const TAU = 2 * Math.PI;
const b = (m: number, x: number, y: number, vx: number, vy: number) => ({ m, x, y, vx, vy });

// Chenciner & Montgomery (2000) figure-eight, G = m = 1 units, rescaled to AU, yr, M☉.
const f8 = (() => {
  const x1 = [-0.97000436, 0.24308753], v3 = [-0.93240737, -0.86473146];
  return [b(1, x1[0], x1[1], (-v3[0] / 2) * TAU, (-v3[1] / 2) * TAU), b(1, -x1[0], -x1[1], (-v3[0] / 2) * TAU, (-v3[1] / 2) * TAU), b(1, 0, 0, v3[0] * TAU, v3[1] * TAU)];
})();

// Sun, Jupiter and a Trojan asteroid at the leading Lagrange point L4.
const trojan = (() => {
  const mJ = 9.546e-4, a = 5.2;
  const w = Math.sqrt((TAU * TAU * (1 + mJ)) / (a * a * a));
  const xs = -a * mJ / (1 + mJ), xj = a / (1 + mJ);
  const l4 = [xs + a * Math.cos(Math.PI / 3), a * Math.sin(Math.PI / 3)];
  return [b(1, xs, 0, 0, w * xs), b(mJ, xj, 0, 0, w * xj), b(1e-10, l4[0], l4[1], -w * l4[1], w * l4[0])];
})();

export const orbits: StudyMeta = {
  id: 'orbits',
  title: 'Orbits and gravity',
  question: 'Why do some orbits close and others escape or wander?',
  blurb: 'Newtonian gravity for two to five bodies, with energy checks and an exact Kepler comparison.',
  branches: ['classical-mechanics', 'astrophysics', 'planetary-science', 'nonlinear-dynamics'],
  threads: ['conservation', 'fields', 'chaos'],
  theme: 'night',
  compute: 'CPU',
  params: [
    { id: 'bodies', kind: 'data', default: [b(1, 0, 0, 0, 0), b(3e-6, 1, 0, 0, TAU * 0.75)] },
    { id: 'dt', kind: 'number', label: 'Time step Δt', unit: 'yr', min: 1e-4, max: 0.02, log: true, default: 1e-3, group: 'Integrator' },
    { id: 'order', kind: 'choice', label: 'Method', options: [{ value: '4', label: 'Yoshida, 4th order' }, { value: '2', label: 'Leapfrog, 2nd order' }], default: '4', group: 'Integrator' },
    { id: 'soft', kind: 'number', label: 'Softening ε', unit: 'AU', min: 0, max: 0.1, step: 0.001, default: 0, group: 'Integrator', hint: 'Zero is pure Newtonian gravity. A small ε tames close encounters but changes the physics inside ε.' },
    { id: 'shadow', kind: 'bool', label: 'Run a shadow copy with one body nudged', default: false, group: 'Compare' },
    { id: 'nudge', kind: 'number', label: 'Nudge to body 1', unit: 'AU', min: 1e-9, max: 1e-2, log: true, default: 1e-5, group: 'Compare' },
    { id: 'span', kind: 'number', label: 'View half-width', unit: 'AU', min: 0.5, max: 40, log: true, default: 2.2, group: 'View' },
    { id: 'trail', kind: 'number', label: 'Trail length', unit: 'yr', min: 0.2, max: 60, log: true, default: 4, group: 'View' },
    { id: 'kepler', kind: 'bool', label: 'Exact Kepler orbit (two bodies)', default: true, group: 'View' },
  ],
  presets: [
    { id: 'eccentric', label: 'Eccentric orbit', values: {} },
    { id: 'circular', label: 'Circular orbit', values: { bodies: [b(1, 0, 0, 0, 0), b(3e-6, 1, 0, 0, TAU)] } },
    { id: 'escape', label: 'Escape', values: { bodies: [b(1, 0, 0, 0, 0), b(3e-6, 1, 0, 0, TAU * 1.5)], span: 6, trail: 10 } },
    { id: 'binary', label: 'Binary star', values: { bodies: [b(1, -0.5, 0, 0, -TAU * 0.5), b(0.6, 0.5, 0, 0, TAU * 0.7)], span: 1.6 } },
    { id: 'figure8', label: 'Figure eight', values: { bodies: f8, span: 1.5, trail: 1.1, dt: 5e-4 } },
    { id: 'trojan', label: 'Trojan asteroid', values: { bodies: trojan, span: 7, trail: 30, dt: 4e-3 } },
    { id: 'chaos', label: 'Three-body chaos', values: { bodies: [b(1, -1, 0, 0, -2.2), b(1, 1, 0, 0, 2.2), b(0.4, 0, 1.6, 2.6, 0)], span: 3.5, trail: 3, shadow: true, nudge: 1e-6, dt: 3e-4, soft: 0.002 } },
  ],
  investigations: [
    {
      q: 'Does the numerical orbit agree with Kepler?',
      try: 'Keep the eccentric orbit and the exact Kepler curve on. Let it run for several years.',
      observe: 'Compare the measured period with $T=2\\pi\\sqrt{a^3/GM}$ in the readouts, and watch the trail stay on the dashed ellipse.',
      meaning: 'Two-body Newtonian motion has an exact solution: a conic section with fixed orientation. Agreement checks both the physics and the integrator.',
      preset: 'eccentric',
    },
    {
      q: 'How fast is fast enough to escape?',
      try: 'Start from Circular orbit and drag the planet’s velocity arrow longer.',
      observe: 'Watch the total energy readout cross zero near $v=\\sqrt2\\,v_\\text{circ}$.',
      meaning: 'Bound orbits have negative energy. At $E=0$ the orbit becomes a parabola and the body never returns: $v_\\text{esc}=\\sqrt{2GM/r}$.',
      preset: 'circular',
    },
    {
      q: 'Why does the integrator matter?',
      try: 'On the eccentric orbit, raise Δt to 0.01 yr and compare the two methods.',
      observe: 'The energy error plot oscillates but does not grow for either symplectic method; the fourth-order method is far smaller.',
      meaning: 'Symplectic integrators conserve a slightly perturbed energy exactly, so errors stay bounded over long times instead of drifting.',
      caveat: 'With a very large step the orbit precesses: a numerical artefact, not general relativity.',
    },
    {
      q: 'Can you predict three bodies?',
      try: 'Open Three-body chaos with the shadow copy, nudged by a millionth of an AU.',
      observe: 'The separation plot grows roughly exponentially until the two runs look unrelated.',
      meaning: 'The three-body problem is chaotic for most initial conditions. Tiny differences, including rounding error, eventually dominate.',
      preset: 'chaos',
    },
    {
      q: 'Why do asteroids gather 60° ahead of Jupiter?',
      try: 'Open Trojan asteroid and run for a few hundred years at high speed.',
      observe: 'The asteroid oscillates around the point that forms an equilateral triangle with the Sun and Jupiter, without drifting away.',
      meaning: 'The Lagrange points L4 and L5 are stable when the large mass ratio exceeds about 25 (Sun to Jupiter is about 1000).',
      preset: 'trojan',
    },
  ],
  model: {
    summary: 'Newtonian point masses attracting with the inverse-square law, moving in a plane. Units are astronomical: distance in AU, time in years, mass in solar masses, so Earth’s orbit has radius 1 and period 1.',
    equations: [
      { tex: '\\ddot{\\mathbf r}_i=\\sum_{j\\ne i}\\frac{G m_j(\\mathbf r_j-\\mathbf r_i)}{(|\\mathbf r_j-\\mathbf r_i|^2+\\varepsilon^2)^{3/2}},\\quad G=4\\pi^2\\ \\text{AU}^3\\,M_\\odot^{-1}\\,\\text{yr}^{-2}', label: 'Equations of motion (ε = 0 by default)' },
      { tex: 'E=\\sum_i\\tfrac12m_iv_i^2-\\sum_{i<j}\\frac{Gm_im_j}{r_{ij}},\\qquad L=\\sum_i m_i(x_iv_{y,i}-y_iv_{x,i})', label: 'Conserved energy and angular momentum' },
      { tex: 'T=2\\pi\\sqrt{\\frac{a^3}{G(m_1+m_2)}},\\quad e=|\\mathbf e|,\\ \\mathbf e=\\frac{\\mathbf v\\times\\mathbf h}{\\mu}-\\hat{\\mathbf r}', label: 'Exact two-body period and eccentricity' },
    ],
    assumptions: [
      'Point masses, Newtonian gravity: no general relativity, no tides, no radiation.',
      'Motion is confined to one plane; this is exact when initial velocities lie in the plane of the positions.',
      'The run starts in the centre-of-mass frame: total momentum is removed from the initial velocities.',
    ],
    method: [
      'Fourth-order symplectic integrator of Yoshida (1990): three leapfrog substeps with weights 1/(2−2^{1/3}) and −2^{1/3}/(2−2^{1/3}). Second-order leapfrog is available for comparison.',
      'Fixed time step. When two bodies approach closer than the step can resolve (local orbital time under 30 Δt), the run stops and says so rather than producing a spurious slingshot.',
      'Measured period: time between successive returns of the relative position angle to its initial value.',
    ],
    validation: [
      'Circular orbit: period equals 1 yr within 10⁻⁶ and radius stays constant (unit test).',
      'Eccentric orbit (e ≈ 0.44, Δt = 10⁻³ yr): energy error stays bounded below 3 × 10⁻⁷ over 100 orbits with the fourth-order method (unit test).',
      'Angular momentum is conserved to rounding error by both methods (unit test).',
      'Figure-eight orbit returns close to its initial state after one period, 6.3259 in G = m = 1 units (unit test).',
    ],
    limits: [
      'No collisions or mergers. Very close encounters are stopped unless softening is set.',
      'Long-term chaotic trajectories are not predictions: they are one possible history among neighbours that diverge exponentially.',
      'Body sizes on screen are for visibility only.',
    ],
    references: [
      { text: 'H. Yoshida (1990). Construction of higher order symplectic integrators. Phys. Lett. A 150, 262–268.', url: 'https://doi.org/10.1016/0375-9601(90)90092-3' },
      { text: 'A. Chenciner, R. Montgomery (2000). A remarkable periodic solution of the three-body problem in the case of equal masses. Ann. Math. 152, 881–901.', url: 'https://doi.org/10.2307/2661357' },
      { text: 'C. D. Murray, S. F. Dermott. Solar System Dynamics, Cambridge University Press (1999), ch. 2–3.' },
      { text: 'E. Hairer, C. Lubich, G. Wanner. Geometric Numerical Integration, 2nd ed., Springer (2006).' },
    ],
  },
  load: () => import('./View'),
};
