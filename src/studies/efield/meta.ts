import type { StudyMeta } from '../types';

const d = (q: number, x: number, y: number) => ({ x, y, q });

export const efield: StudyMeta = {
  id: 'electric-field',
  title: 'Electric fields and potential',
  question: 'Can the field vanish where the potential does not?',
  blurb: 'Place charges and map the field, the potential and the motion of a test charge.',
  branches: ['electromagnetism', 'mathematical-physics'],
  threads: ['fields', 'superposition'],
  theme: 'paper',
  compute: 'CPU',
  params: [
    { id: 'charges', kind: 'data', default: [d(2, 0.15, 0.125), d(-2, 0.25, 0.125)] },
    { id: 'probe', kind: 'data', default: { x: 0.2, y: 0.17 } },
    { id: 'shade', kind: 'bool', label: 'Potential shading', default: true, group: 'Show' },
    { id: 'contours', kind: 'bool', label: 'Equipotentials', default: true, group: 'Show' },
    { id: 'dV', kind: 'number', label: 'Equipotential step ΔV', unit: 'V', min: 10, max: 3000, log: true, default: 150, group: 'Show' },
    { id: 'lines', kind: 'bool', label: 'Field lines', default: true, group: 'Show' },
    { id: 'density', kind: 'number', label: 'Lines per nC', min: 2, max: 16, step: 1, default: 7, group: 'Show' },
    { id: 'arrows', kind: 'bool', label: 'Field direction grid', default: false, group: 'Show' },
    { id: 'eps', kind: 'number', label: 'Softening length ε', unit: 'mm', min: 0.5, max: 10, step: 0.5, default: 2, group: 'Model', hint: 'Charges are smeared over about ε to remove the infinity at r = 0.' },
    { id: 'qt', kind: 'number', label: 'Test charge', unit: 'nC', min: -2, max: 2, step: 0.05, default: 0.2, group: 'Test charge' },
    { id: 'mt', kind: 'number', label: 'Test mass', unit: 'mg', min: 0.1, max: 50, log: true, default: 2, group: 'Test charge' },
  ],
  presets: [
    { id: 'dipole', label: 'Dipole', values: {} },
    { id: 'like', label: 'Like charges', values: { charges: [d(2, 0.15, 0.125), d(2, 0.25, 0.125)], probe: { x: 0.2, y: 0.125 } } },
    { id: 'quad', label: 'Quadrupole', values: { charges: [d(2, 0.16, 0.085), d(-2, 0.24, 0.085), d(2, 0.24, 0.165), d(-2, 0.16, 0.165)], probe: { x: 0.2, y: 0.125 } } },
    { id: 'plates', label: 'Parallel rows', values: { charges: [...Array.from({ length: 9 }, (_, k) => d(1, 0.15, 0.045 + k * 0.02)), ...Array.from({ length: 9 }, (_, k) => d(-1, 0.25, 0.045 + k * 0.02))], dV: 400, density: 4, probe: { x: 0.2, y: 0.125 } } },
    { id: 'unequal', label: 'Unequal pair', values: { charges: [d(3, 0.16, 0.125), d(-1, 0.24, 0.125)], probe: { x: 0.31, y: 0.125 } } },
  ],
  investigations: [
    {
      q: 'Can the field be zero where the potential is not?',
      try: 'Open Like charges. The probe sits halfway between them.',
      observe: 'The field reads almost zero; the potential reads several hundred volts.',
      meaning: 'The field is the slope of the potential, $\\mathbf E=-\\nabla\\phi$. Midway between equal charges the potential has a saddle: high, but flat along the line, so the slope vanishes.',
      preset: 'like',
    },
    {
      q: 'Can the potential be zero where the field is not?',
      try: 'Open Dipole and drag the probe onto the midpoint between the charges.',
      observe: 'The potential reads close to 0 V while the field is strong and points from + to −.',
      meaning: 'Equal and opposite contributions to φ cancel on the perpendicular bisector, but their slopes add. Zero potential is only a choice of reference; zero field is a physical statement.',
      preset: 'dipole',
    },
    {
      q: 'Where does a released charge go?',
      try: 'Choose Unequal pair, set the test charge positive and press Release.',
      observe: 'Watch the energy plot: kinetic plus potential energy stays constant while the charge accelerates.',
      meaning: 'A static electric field is conservative, so $\\tfrac12mv^2+q\\phi$ is conserved along the motion. The charge does not follow a field line once it has velocity.',
      preset: 'unequal',
    },
    {
      q: 'Why does the field between charged rows look uniform?',
      try: 'Open Parallel rows and move the probe across the gap.',
      observe: 'Between the rows |E| changes little and equipotentials are nearly evenly spaced; outside it falls away.',
      meaning: 'This is the discrete version of a parallel-plate capacitor. Finite rows leak field at their ends (fringing).',
      preset: 'plates',
    },
  ],
  model: {
    summary: 'Electrostatics of point charges in vacuum. The charges live in three-dimensional space and QPhy shows the plane that contains them, so this is Coulomb’s inverse-square law, not the logarithmic potential of infinite line charges. Charges are softened over a length ε so that values stay finite at the charge itself.',
    equations: [
      { tex: '\\phi(\\mathbf r)=\\sum_i\\frac{k\\,q_i}{\\sqrt{|\\mathbf r-\\mathbf r_i|^2+\\varepsilon^2}}', label: 'Softened Coulomb potential, k = 1/4πε₀' },
      { tex: '\\mathbf E=-\\nabla\\phi=\\sum_i\\frac{k\\,q_i\\,(\\mathbf r-\\mathbf r_i)}{(|\\mathbf r-\\mathbf r_i|^2+\\varepsilon^2)^{3/2}}', label: 'Field derived from the same potential, so E = −∇φ holds exactly' },
      { tex: 'm\\ddot{\\mathbf r}=q\\,\\mathbf E(\\mathbf r),\\qquad \\tfrac12mv^2+q\\phi=\\text{const}', label: 'Test charge motion and its conserved energy' },
    ],
    symbols: [['q_i', 'source charges (nC)'], ['\\varepsilon', 'softening length, default 2 mm'], ['k', '8.988 × 10⁹ N m² C⁻²']],
    assumptions: [
      'Static charges in vacuum; no magnetic effects, no radiation.',
      'The test charge is too small to disturb the source charges, and it does not radiate.',
      'Softening: farther than a few ε from a charge, values agree with the exact Coulomb law to better than 0.1 % at 10ε.',
    ],
    method: [
      'Potential and field evaluated directly by superposition at every grid point (200 × 125) and at the probe.',
      'Field lines: fourth-order Runge–Kutta on the unit field direction. Lines start at positive charges, in proportion to |q|; lines that end on no positive charge are traced back from negative charges.',
      'Test charge: velocity Verlet, time step 0.2 ms, which conserves energy to high accuracy away from the softened cores.',
      'Potential shading uses a $\\tanh$ display curve so that weak and strong regions remain visible. It is a display mapping; readouts are exact values.',
    ],
    validation: [
      'Field equals the negative numerical gradient of the potential to 10⁻⁶ relative accuracy (unit test, and the live readout below the probe).',
      'Superposition: the field of a set of charges equals the sum of the fields of each charge (unit test).',
      'Symmetry: midway between equal charges the field vanishes; on the bisector of a dipole the potential vanishes (unit tests).',
      'Test charge energy drift stays below 10⁻⁴ of the kinetic energy scale in a dipole field over 2 s (unit test).',
    ],
    limits: [
      'In a two-dimensional slice of a three-dimensional field, the spacing of field lines is not proportional to field strength. Use the probe for magnitudes.',
      'Inside a few ε of a charge the softened law is not Coulomb’s law.',
      'Field lines are drawn only within the visible region.',
    ],
    references: [
      { text: 'D. J. Griffiths. Introduction to Electrodynamics, 4th ed., Cambridge University Press (2017), ch. 2.' },
      { text: 'R. P. Feynman et al. The Feynman Lectures on Physics, Vol. II, ch. 4: Electrostatics.', url: 'https://www.feynmanlectures.caltech.edu/II_04.html' },
      { text: 'BIPM. The International System of Units (SI Brochure), 9th ed. (2019), for ε₀ and k.', url: 'https://www.bipm.org/en/publications/si-brochure' },
    ],
  },
  load: () => import('./View'),
};
