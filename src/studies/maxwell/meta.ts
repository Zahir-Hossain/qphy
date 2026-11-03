import type { StudyMeta } from '../types';

export const maxwell: StudyMeta = {
  id: 'maxwell',
  title: 'Light as an electromagnetic wave',
  question: 'Why does light bend into glass, and sometimes refuse to leave it?',
  blurb: 'Maxwell’s equations solved on a Yee grid: refraction, total internal reflection, waveguides and mirrors, in micrometres.',
  branches: ['electromagnetism', 'photonics', 'optics', 'computational-physics'],
  threads: ['superposition', 'dispersion', 'light-spectrum'],
  theme: 'night',
  compute: 'GPU',
  params: [
    { id: 'scene', kind: 'choice', label: 'Scene', options: [{ value: 'refraction', label: 'Into glass' }, { value: 'tir', label: 'Out of glass' }, { value: 'guide', label: 'Waveguide' }, { value: 'mirror', label: 'Dipole and mirror' }, { value: 'dipole', label: 'Dipole' }], default: 'refraction', group: 'Scene' },
    { id: 'lambda', kind: 'number', label: 'Vacuum wavelength λ₀', unit: 'µm', min: 0.5, max: 1.6, step: 0.01, default: 0.8, group: 'Light' },
    { id: 'angle', kind: 'number', label: 'Beam angle from the normal', unit: '°', min: 0, max: 70, step: 0.5, default: 35, group: 'Light' },
    { id: 'n', kind: 'number', label: 'Refractive index n', min: 1.1, max: 3.5, step: 0.01, default: 1.5, group: 'Material', hint: 'Lossless, non-dispersive dielectric: εr = n².' },
    { id: 'view', kind: 'choice', label: 'Show', options: [{ value: 'field', label: 'Field Ez' }, { value: 'intensity', label: 'Time-averaged intensity' }], default: 'field', group: 'Display' },
    { id: 'gain', kind: 'number', label: 'Display gain', unit: '×', min: 0.1, max: 10, log: true, default: 1.2, group: 'Display' },
  ],
  presets: [
    { id: 'refr', label: 'Refraction', values: {} },
    { id: 'tir', label: 'Total internal reflection', values: { scene: 'tir', angle: 52 } },
    { id: 'below', label: 'Just below critical', values: { scene: 'tir', angle: 38 } },
    { id: 'guide', label: 'Waveguide', values: { scene: 'guide', n: 2.0, lambda: 0.8 } },
    { id: 'mirror', label: 'Mirror interference', values: { scene: 'mirror', view: 'intensity', gain: 2 } },
  ],
  investigations: [
    {
      q: 'Why does light change direction at glass?',
      try: 'Run Refraction and compare the transmitted beam with the dashed Snell direction.',
      observe: 'Wavefronts crowd together in glass (shorter wavelength λ₀/n) and the beam bends toward the normal along the predicted line.',
      meaning: 'The wavefronts must match along the surface. Slower waves in glass then need a steeper direction: $n_1\\sin\\theta_1=n_2\\sin\\theta_2$.',
      preset: 'refr',
    },
    {
      q: 'What happens past the critical angle?',
      try: 'Compare Just below critical with Total internal reflection.',
      observe: 'Below the critical angle some light escapes; above it, none does, but a field still reaches a short way into the air.',
      meaning: 'Beyond $\\theta_c=\\arcsin(1/n)$ there is no real transmitted direction. The field outside is evanescent: it decays within about a wavelength and carries no energy away. Fibre optics depend on this.',
      preset: 'tir',
    },
    {
      q: 'How does a waveguide hold light?',
      try: 'Open Waveguide, then lower the index toward 1.2.',
      observe: 'At high contrast the light stays in the strip; at low contrast more leaks and the mode spreads into the cladding.',
      meaning: 'Guided modes are standing patterns across the strip that totally internally reflect at both faces. Weaker contrast means a larger critical angle, so fewer rays are trapped.',
      preset: 'guide',
    },
  ],
  model: {
    summary: 'Maxwell’s curl equations for light polarised perpendicular to the screen (TMz: Ez, Hx, Hy) in a plane 20.5 × 12.8 µm, with lossless dielectrics and perfect conductors. Sources are soft, smoothly switched-on oscillating currents.',
    equations: [
      { tex: '\\frac{\\partial H_x}{\\partial t}=-\\frac1{\\mu_0}\\frac{\\partial E_z}{\\partial y},\\quad \\frac{\\partial H_y}{\\partial t}=\\frac1{\\mu_0}\\frac{\\partial E_z}{\\partial x},\\quad \\frac{\\partial E_z}{\\partial t}=\\frac1{\\varepsilon}\\left(\\frac{\\partial H_y}{\\partial x}-\\frac{\\partial H_x}{\\partial y}\\right)-\\frac{\\sigma}{\\varepsilon}E_z', label: 'Maxwell’s equations, TMz polarisation (σ is non-zero only in the absorbing border)' },
      { tex: 'S=\\frac{c\\,\\Delta t}{\\Delta x}=0.5\\le\\frac1{\\sqrt2}', label: 'Courant number of the Yee scheme in 2D' },
      { tex: 'n_1\\sin\\theta_1=n_2\\sin\\theta_2,\\qquad \\theta_c=\\arcsin\\frac{n_2}{n_1}', label: 'Snell’s law and the critical angle (predictions shown as dashed lines)' },
    ],
    symbols: [['\\Delta x', '40 nm'], ['\\Delta t', '0.0667 fs'], ['\\lambda_0', 'vacuum wavelength, 12.5 to 40 cells']],
    assumptions: ['Two-dimensional problem: everything is uniform perpendicular to the screen.', 'Linear, isotropic, lossless, non-dispersive dielectric (one fixed n for all wavelengths).', 'Perfect electric conductors where drawn (Ez = 0).'],
    method: ['Yee’s staggered grid, second order in space and time, on the GPU.', 'Graded conductivity border, 32 cells, with matched magnetic loss so its impedance equals vacuum: reflections are small but not zero.', 'Beam sources: a line of soft sources with a Gaussian envelope and a linear phase gradient that steers the beam.'],
    validation: ['Plane-wave speed in vacuum and in glass matches c and c/n within 1 % at 20 cells per wavelength (unit test on the CPU scheme).', 'The scheme’s conserved field energy stays within 0.1 % over 3000 steps in a closed perfectly conducting box holding vacuum and glass (unit test).'],
    limits: ['Numerical dispersion: at 12 cells per wavelength phase speed is off by about 1 %; the shortest wavelength is limited for this reason.', 'No absorption, nonlinearity or material dispersion.', 'Display gain changes colours only.'],
    references: [
      { text: 'K. S. Yee (1966). Numerical solution of initial boundary value problems involving Maxwell’s equations in isotropic media. IEEE Trans. Antennas Propag. 14, 302–307.', url: 'https://doi.org/10.1109/TAP.1966.1138693' },
      { text: 'A. Taflove, S. C. Hagness. Computational Electrodynamics: The Finite-Difference Time-Domain Method, 3rd ed., Artech House (2005).' },
      { text: 'E. Hecht. Optics, 5th ed., Pearson (2017), ch. 4: total internal reflection and evanescent waves.' },
    ],
  },
  load: () => import('./View'),
};
