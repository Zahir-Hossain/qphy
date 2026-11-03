import type { StudyMeta } from '../types';

export const cosmology: StudyMeta = {
  id: 'cosmology',
  title: 'The expanding universe',
  question: 'How old is the universe, and what is it made of?',
  blurb: 'The Friedmann equation with matter, radiation, curvature and dark energy. Age, distances and an expanding grid of galaxies.',
  branches: ['cosmology', 'general-relativity', 'astrophysics'],
  threads: ['spacetime'],
  theme: 'night',
  compute: 'CPU',
  params: [
    { id: 'H0', kind: 'number', label: 'Hubble constant H₀', unit: 'km/s/Mpc', min: 50, max: 90, step: 0.1, default: 67.4, group: 'Universe' },
    { id: 'Om', kind: 'number', label: 'Matter Ω_m', min: 0, max: 2, step: 0.005, default: 0.315, group: 'Universe' },
    { id: 'OL', kind: 'number', label: 'Dark energy Ω_Λ', min: -0.5, max: 1.5, step: 0.005, default: 0.685, group: 'Universe' },
    { id: 'Or', kind: 'number', label: 'Radiation Ω_r', min: 0, max: 0.001, step: 0.000001, default: 0.0000917, digits: 6, group: 'Universe', hint: 'Photons plus massless neutrinos today.' },
    { id: 'zEmit', kind: 'number', label: 'Light emitted at redshift', min: 0.1, max: 10, log: true, default: 3, group: 'Light ray' },
  ],
  presets: [
    { id: 'planck', label: 'Planck 2018 ΛCDM', values: {} },
    { id: 'eds', label: 'Matter only', values: { Om: 1, OL: 0 } },
    { id: 'open', label: 'Open, no Λ', values: { Om: 0.3, OL: 0 } },
    { id: 'closed', label: 'Recollapsing', values: { Om: 2, OL: 0 } },
    { id: 'shoes', label: 'Local H₀ = 73', values: { H0: 73 } },
  ],
  investigations: [
    {
      q: 'How old is the universe?',
      try: 'Keep Planck 2018 ΛCDM and read the age, then switch to Local H₀ = 73.',
      observe: 'About 13.8 billion years for Planck’s parameters; the higher local H₀ gives about 12.7 billion.',
      meaning: 'Age scales roughly as $1/H_0$ times a factor set by the mix of contents. The disagreement between early-universe and local measurements of H₀ is an open problem (the Hubble tension).',
      preset: 'shoes',
    },
    {
      q: 'Is the expansion speeding up?',
      try: 'Compare Planck 2018 with Matter only in the scale factor plot.',
      observe: 'Matter only bends downward forever (decelerating); with Λ the curve turns upward a few billion years ago.',
      meaning: 'The deceleration parameter today is $q_0=\\Omega_r+\\Omega_m/2-\\Omega_\\Lambda$; negative means acceleration. Supernova observations in 1998 revealed it.',
      preset: 'eds',
    },
    {
      q: 'Can light from a galaxy first move away from us?',
      try: 'Watch the photon emitted at z = 3 in the expanding grid.',
      observe: 'Its physical distance from us grows at first, before it starts to close in.',
      meaning: 'Light moves at c through space, but early on the space between it and us grows faster than that. The comoving distance always shrinks; the physical one need not.',
    },
  ],
  model: {
    summary: 'A homogeneous, isotropic universe described by the scale factor a(t), normalised to 1 today. Its expansion follows the Friedmann equation from general relativity, with densities given as fractions Ω of the critical density today.',
    equations: [
      { tex: 'H(a)^2=H_0^2\\left(\\Omega_ra^{-4}+\\Omega_ma^{-3}+\\Omega_ka^{-2}+\\Omega_\\Lambda\\right),\\quad \\Omega_k=1-\\Omega_r-\\Omega_m-\\Omega_\\Lambda', label: 'Friedmann equation' },
      { tex: 't(a)=\\int_0^a\\frac{da\'}{a\'H(a\')},\\qquad \\chi(z)=\\int_0^z\\frac{c\\,dz\'}{H(z\')},\\qquad 1+z=\\frac1a', label: 'Age, comoving distance, redshift' },
      { tex: 'D_L=(1+z)\\,S_k(\\chi)', label: 'Luminosity distance (S_k includes spatial curvature)' },
    ],
    assumptions: ['Perfect homogeneity and isotropy on large scales.', 'Dark energy is a cosmological constant.', 'Neutrinos treated as massless radiation.'],
    method: ['Simpson integration of the age and distance integrals (thousands of points, substitution $a=u^2$ near the Big Bang).', 'The animation advances cosmic time and places galaxies at physical distance $a(t)\\,\\chi$; the photon’s comoving distance obeys $d\\chi/dt=-c/a$.', 'A galaxy is drawn only once its light has had time to reach us, $\\chi<\\eta(t)=\\int_0^t c\\,dt/a$. Its colour comes from the redshift of that light, $1+z=a(t)/a(t_e)$ with $\\eta(t_e)=\\eta(t)-\\chi$.', 'Galaxy light is approximated by a 6000 K blackbody; a redshifted blackbody is exactly a blackbody at $T/(1+z)$, converted to colour through the CIE 1931 observer.'],
    validation: ['Matter-only universe: age equals $\\tfrac23H_0^{-1}$ within 10⁻⁴ (unit test).', 'Planck 2018 parameters give 13.79 Gyr, matching the published 13.787 ± 0.020 Gyr within 0.05 Gyr (unit test).', 'Low-redshift distances approach the Hubble law $cz/H_0$ (unit test).', 'The particle horizon is exactly $2c/H_0$ for a matter-only universe and about 14.1 Gpc (46 billion light-years) for Planck 2018 (unit test).', 'A redshifted blackbody spectrum has exactly the shape of a blackbody at $T/(1+z)$ (unit test).'],
    limits: ['No structure formation, inflation, or the physics of the hot early universe.', 'Galaxy positions are random markers in a flat slice; real galaxies cluster into filaments and voids.', 'Brightness is dimmed as $(1+z)^{-2}$ for display; true surface brightness falls as $(1+z)^{-4}$ and distant galaxies would be far fainter.', 'Real galaxy spectra are not blackbodies; the colours show the direction of the shift, not a measured colour.'],
    references: [
      { text: 'Planck Collaboration (2020). Planck 2018 results. VI. Cosmological parameters. A&A 641, A6.', url: 'https://doi.org/10.1051/0004-6361/201833910' },
      { text: 'D. W. Hogg (1999). Distance measures in cosmology. arXiv:astro-ph/9905116.', url: 'https://arxiv.org/abs/astro-ph/9905116' },
      { text: 'A. G. Riess et al. (2022). A comprehensive measurement of the local value of the Hubble constant. ApJL 934, L7.', url: 'https://doi.org/10.3847/2041-8213/ac5c5b' },
    ],
  },
  load: () => import('./View'),
};
