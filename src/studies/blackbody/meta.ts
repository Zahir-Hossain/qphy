import type { StudyMeta } from '../types';

export const blackbody: StudyMeta = {
  id: 'blackbody',
  title: 'Blackbody radiation and the colour of stars',
  question: 'Why do hot things glow, and why are hot stars blue?',
  blurb: 'Planck’s law against its classical failure, Wien’s law and Stefan–Boltzmann, with true colours from 1000 to 40 000 K.',
  branches: ['thermodynamics', 'astrophysics', 'quantum-mechanics', 'statistical-mechanics'],
  threads: ['light-spectrum'],
  theme: 'night',
  compute: 'Analytic',
  still: true,
  params: [
    { id: 'T', kind: 'number', label: 'Temperature T', unit: 'K', min: 500, max: 40000, log: true, default: 5772, group: 'Body' },
    { id: 'T2', kind: 'number', label: 'Comparison temperature', unit: 'K', min: 500, max: 40000, log: true, default: 3000, group: 'Body' },
    { id: 'classical', kind: 'bool', label: 'Show the classical Rayleigh–Jeans law', default: true, group: 'Display' },
    { id: 'logy', kind: 'bool', label: 'Logarithmic radiance axis', default: false, group: 'Display' },
  ],
  presets: [
    { id: 'sun', label: 'The Sun', values: {} },
    { id: 'bulb', label: 'Incandescent bulb', values: { T: 2700, T2: 1900 } },
    { id: 'sirius', label: 'Sirius', values: { T: 9940, T2: 5772 } },
    { id: 'betel', label: 'Betelgeuse', values: { T: 3600, T2: 5772 } },
    { id: 'uv', label: 'Ultraviolet catastrophe', values: { T: 5000, classical: true, logy: true } },
  ],
  investigations: [
    {
      q: 'Why can’t classical physics explain glowing?',
      try: 'Open Ultraviolet catastrophe.',
      observe: 'Rayleigh–Jeans agrees with Planck at long wavelengths and diverges at short ones.',
      meaning: 'Classically every mode carries $k_BT$, and short-wavelength modes are unlimited, so total power would be infinite. Planck’s quantised energy $h\\nu$ starves high-frequency modes. This was the first quantum result (1900).',
      preset: 'uv',
    },
    {
      q: 'How does colour track temperature?',
      try: 'Sweep T from 1000 K to 40 000 K and read Wien’s peak.',
      observe: 'The peak moves as $\\lambda_\\text{max}=b/T$; the colour swatch goes red, orange, white, then blue-white.',
      meaning: 'Very hot bodies never look violet: the eye integrates the whole visible spectrum, which flattens into blue-white on the long tail.',
    },
    {
      q: 'How much more does a hotter star radiate?',
      try: 'Compare Sirius with the Sun.',
      observe: 'The power ratio equals $(T_1/T_2)^4$.',
      meaning: 'Stefan–Boltzmann: $j=\\sigma T^4$. Twice the temperature, sixteen times the power per square metre.',
      preset: 'sirius',
    },
  ],
  model: {
    summary: 'Thermal radiation from an ideal blackbody: Planck’s law for spectral radiance per unit wavelength, with the classical Rayleigh–Jeans law for comparison. Colours are computed from the spectrum through the CIE 1931 observer and normalised to equal brightness, so they show chromaticity, not how bright the object is.',
    equations: [
      { tex: 'B_\\lambda(T)=\\frac{2hc^2}{\\lambda^5}\\frac{1}{e^{hc/\\lambda k_BT}-1}', label: 'Planck’s law' },
      { tex: 'B_\\lambda^\\text{RJ}=\\frac{2ck_BT}{\\lambda^4}', label: 'Rayleigh–Jeans (classical) law' },
      { tex: '\\lambda_\\text{max}T=b=2.897771955\\times10^{-3}\\ \\text{m K},\\qquad j=\\sigma T^4', label: 'Wien displacement and Stefan–Boltzmann laws' },
    ],
    assumptions: ['Perfect blackbody (emissivity 1). Real stars deviate because of absorption lines and their atmospheres.', 'Star temperatures quoted are effective temperatures.'],
    method: ['Closed-form evaluation; total power checked by numerical integration over 10 nm to 1 mm.', 'Colour: XYZ tristimulus from the spectrum, converted to sRGB and normalised to the brightest channel.'],
    validation: ['Numerical integral of πB_λ equals σT⁴ within 0.1 % (unit test).', 'Numerical peak agrees with Wien’s b/T within 0.1 % (unit test).'],
    limits: ['Displayed colours depend on your screen; very hot and very cool ends exceed the sRGB gamut and are approximated.'],
    references: [
      { text: 'M. Planck (1901). Ueber das Gesetz der Energieverteilung im Normalspectrum. Ann. Phys. 309, 553–563.', url: 'https://doi.org/10.1002/andp.19013090310' },
      { text: 'CODATA 2018 values for h, c, k_B, σ and b (NIST).', url: 'https://physics.nist.gov/cuu/Constants/' },
      { text: 'IAU 2015 Resolution B3: nominal solar effective temperature 5772 K.', url: 'https://www.iau.org/static/resolutions/IAU2015_English.pdf' },
    ],
  },
  load: () => import('./View'),
};
