import type { StudyMeta } from '../types';

export const ct: StudyMeta = {
  id: 'ct-scan',
  title: 'How a CT scanner sees inside',
  question: 'How can shadows from many angles become a picture of a slice?',
  blurb: 'X-ray projections of a head phantom, a sinogram building up as the scanner turns, and filtered back projection.',
  branches: ['medical-physics', 'applied-physics', 'mathematical-physics', 'experimental-physics'],
  threads: [],
  theme: 'night',
  compute: 'CPU',
  params: [
    { id: 'angles', kind: 'int', label: 'Projection angles over 180°', min: 6, max: 360, default: 180, group: 'Scanner' },
    { id: 'filter', kind: 'choice', label: 'Reconstruction filter', options: [{ value: 'none', label: 'None (plain back projection)' }, { value: 'ramp', label: 'Ramp' }, { value: 'shepp', label: 'Shepp–Logan' }], default: 'shepp', group: 'Reconstruction' },
    { id: 'photons', kind: 'choice', label: 'Photons per ray', options: [{ value: 'inf', label: 'Noise-free' }, { value: '1e5', label: '100 000' }, { value: '1e4', label: '10 000' }, { value: '1e3', label: '1 000' }], default: 'inf', group: 'Scanner' },
    { id: 'mu', kind: 'number', label: 'Attenuation scale μ', unit: 'per unit length', min: 0.5, max: 5, step: 0.1, default: 2, group: 'Scanner', hint: 'Converts phantom density to X-ray attenuation for the noise model.' },
  ],
  presets: [
    { id: 'full', label: 'Full scan', values: {} },
    { id: 'blur', label: 'Without the filter', values: { filter: 'none' } },
    { id: 'few', label: 'Too few angles', values: { angles: 20 } },
    { id: 'lowdose', label: 'Low dose', values: { photons: '1e3' } },
  ],
  investigations: [
    {
      q: 'Why does simple back projection blur?',
      try: 'Compare Full scan with Without the filter.',
      observe: 'Plain back projection gives a soft, haloed image; the filtered one is sharp.',
      meaning: 'Smearing each projection back across the image weights low spatial frequencies as $1/|\\omega|$. The ramp filter multiplies by $|\\omega|$ first, which exactly undoes that (the central slice theorem).',
      preset: 'blur',
    },
    {
      q: 'How many angles are enough?',
      try: 'Open Too few angles, then raise the count.',
      observe: 'Streaks radiate from edges with few angles; they fade as the count grows.',
      meaning: 'Each angle samples one line through the 2D Fourier transform of the slice. Gaps between lines alias into streaks.',
      preset: 'few',
    },
    {
      q: 'What does radiation dose buy?',
      try: 'Open Low dose and compare the error readout with Noise-free.',
      observe: 'Fewer photons per ray means grainier images and larger error.',
      meaning: 'Photon counts follow Poisson statistics: relative noise falls as $1/\\sqrt N$. Lower dose is safer but noisier, a trade-off at the heart of medical imaging.',
      preset: 'lowdose',
    },
  ],
  model: {
    summary: 'Parallel-beam X-ray CT of the modified Shepp–Logan head phantom. Each projection is the exact line integral of attenuation through the phantom; reconstruction is filtered back projection, the classic algorithm behind CT.',
    equations: [
      { tex: 'p_\\theta(t)=\\int f(x,y)\\,\\delta(x\\cos\\theta+y\\sin\\theta-t)\\,dx\\,dy', label: 'Radon transform: one projection' },
      { tex: 'I=I_0\\,e^{-\\mu p_\\theta(t)}\\ \\Rightarrow\\ p=-\\tfrac1\\mu\\ln\\frac{I}{I_0}', label: 'Beer–Lambert law; with noise I is a Poisson count' },
      { tex: 'f(x,y)=\\int_0^\\pi(p_\\theta*h)(x\\cos\\theta+y\\sin\\theta)\\,d\\theta,\\quad \\hat h(\\omega)=|\\omega|', label: 'Filtered back projection' },
    ],
    assumptions: ['Monochromatic, parallel beams; no scatter, no beam hardening, ideal detectors.', 'The phantom is a standard test object of ellipses, not a real head.'],
    method: ['Analytic line integrals through ellipses on 256 detector bins.', 'Spatial-domain convolution with the discrete Ram-Lak or Shepp–Logan kernel, then linear-interpolated back projection on a 200 × 200 grid.', 'The scanner adds angles progressively while running; reconstruction updates with each.'],
    validation: ['Analytic projections agree with numerical line integrals through the pixel phantom within 0.5 % (unit test).', 'Noise-free full-scan reconstruction has RMS error below 0.05 of the phantom range in the interior (unit test).'],
    limits: ['Values near sharp edges show ringing (Gibbs) because the filter is band-limited.', 'Clinical CT uses fan or cone beams and iterative reconstruction; the principle is the same.'],
    references: [
      { text: 'L. A. Shepp, B. F. Logan (1974). The Fourier reconstruction of a head section. IEEE Trans. Nucl. Sci. 21, 21–43.', url: 'https://doi.org/10.1109/TNS.1974.6499235' },
      { text: 'A. C. Kak, M. Slaney. Principles of Computerized Tomographic Imaging, IEEE Press (1988); SIAM reprint (2001), ch. 3.' },
      { text: 'P. Toft (1996). The Radon Transform: Theory and Implementation. PhD thesis, Technical University of Denmark.' },
    ],
  },
  load: () => import('./View'),
};
