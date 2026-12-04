import type { StudyMeta } from '../types';

export const qslits: StudyMeta = {
  id: 'quantum-slits',
  title: 'Electrons through two slits',
  question: 'How can one electron go through both slits?',
  blurb: 'A two-dimensional electron wavefunction meets a double slit; detections build the pattern one dot at a time.',
  branches: ['quantum-mechanics', 'quantum-information', 'optics'],
  threads: ['superposition'],
  theme: 'night',
  compute: 'GPU',
  params: [
    { id: 'slits', kind: 'choice', label: 'Openings', options: [{ value: 'double', label: 'Two slits' }, { value: 'upper', label: 'Upper slit only' }, { value: 'lower', label: 'Lower slit only' }, { value: 'none', label: 'No barrier' }], default: 'double', group: 'Barrier' },
    { id: 'a', kind: 'number', label: 'Slit width a', unit: 'nm', min: 0.3, max: 2, step: 0.05, default: 0.6, group: 'Barrier' },
    { id: 'd', kind: 'number', label: 'Slit separation d', unit: 'nm', min: 1, max: 6, step: 0.05, default: 2.6, group: 'Barrier' },
    { id: 'E0', kind: 'number', label: 'Electron energy E₀', unit: 'eV', min: 0.8, max: 6, step: 0.05, default: 3, group: 'Electron', hint: 'λ = h/p = 1.23 nm / √(E in eV).' },
    { id: 'sy', kind: 'number', label: 'Packet height σᵧ', unit: 'nm', min: 1, max: 4, step: 0.05, default: 2.6, group: 'Electron' },
    { id: 'view', kind: 'choice', label: 'Show', options: [{ value: 'phase', label: 'Phase and density' }, { value: 'density', label: 'Density only' }], default: 'phase', group: 'Display' },
    { id: 'gain', kind: 'number', label: 'Display exposure', unit: '×', min: 2, max: 200, log: true, default: 30, group: 'Display' },
    { id: 'rate', kind: 'number', label: 'Detections per run', min: 100, max: 5000, step: 50, default: 1500, group: 'Detector', hint: 'Dots are random samples from the computed arrival probability.' },
  ],
  presets: [
    { id: 'two', label: 'Two slits', values: {} },
    { id: 'one', label: 'One slit closed', values: { slits: 'upper' } },
    { id: 'fast', label: 'Faster electrons', values: { E0: 5.5 } },
    { id: 'wide', label: 'Wide separation', values: { d: 4.2, a: 0.5 } },
  ],
  investigations: [
    {
      q: 'Does closing one slit just remove half the electrons?',
      try: 'Run Two slits, then One slit closed, and compare the accumulated detection patterns.',
      observe: 'With both slits there are places on the screen that receive almost no electrons; with one slit those places fill in.',
      meaning: 'Probabilities do not add; amplitudes do. $P_{12}=|\\psi_1+\\psi_2|^2\\ne|\\psi_1|^2+|\\psi_2|^2$. Opening a second path can reduce the chance of arriving somewhere.',
      preset: 'one',
    },
    {
      q: 'Is the pattern made of waves or particles?',
      try: 'Watch the detector strip while a run proceeds.',
      observe: 'Each detection is a single point. Only the distribution of many points shows fringes.',
      meaning: 'This is the experiment Tonomura and colleagues performed with single electrons in 1989. The wavefunction sets the probabilities; each detection is one particle.',
    },
    {
      q: 'How does energy change the fringes?',
      try: 'Open Faster electrons.',
      observe: 'Fringes on the screen come closer together.',
      meaning: 'Higher energy means larger momentum and a shorter de Broglie wavelength $\\lambda=h/p$, so the path difference reaches one wavelength at a smaller angle.',
      preset: 'fast',
    },
  ],
  model: {
    summary: 'One electron in a plane, described by its complex wavefunction ψ(x, y, t), passing a thin barrier with hard walls. Colour shows the phase of ψ, brightness its probability density. The detection strip shows random outcomes drawn from the probability that arrives at the screen line: these are samples of the Born rule, not separately simulated particles.',
    equations: [
      { tex: 'i\\hbar\\partial_t\\psi=-\\frac{\\hbar^2}{2m_e}\\nabla^2\\psi+V\\psi,\\qquad \\psi=0\\ \\text{inside walls}', label: 'Schrödinger equation with hard walls' },
      { tex: 'R^{n+1}=R^n+\\tfrac{\\Delta t}{\\hbar}HI^{n+\\frac12},\\qquad I^{n+\\frac32}=I^{n+\\frac12}-\\tfrac{\\Delta t}{\\hbar}HR^{n+1}', label: 'Visscher’s staggered scheme for ψ = R + iI' },
      { tex: '\\Delta t\\le\\frac{2\\hbar}{E_\\text{max}},\\quad E_\\text{max}=\\frac{8\\hbar^2}{2m_e\\Delta x^2}', label: 'Stability bound; QPhy uses 75 % of it' },
      { tex: 'P(y)\\propto\\int|\\psi(x_s,y,t)|^2\\,dt', label: 'Arrival probability at the screen line x = xₛ, accumulated over the run' },
    ],
    symbols: [['\\Delta x', '0.05 nm (512 × 384 grid, 25.6 × 19.2 nm)'], ['\\lambda', 'de Broglie wavelength, 0.5 to 1.4 nm']],
    assumptions: [
      'Non-relativistic, spinless electron; no interactions and no decoherence.',
      'Walls are infinitely high and perfectly sharp at the grid scale.',
      'Absorbing layers at the edges remove ψ smoothly; probability that reaches them is gone.',
      'The screen is about 14 nm behind the slits: in the intermediate zone, not the far field, so the λL/d spacing is approximate.',
    ],
    method: [
      'Explicit staggered finite differences on the GPU in 32-bit floating point, two passes per time step.',
      'Arrival probability: the probability density on the screen column is read back every frame and summed.',
      'Detections: new dots are drawn by inverse-transform sampling from that frame’s increment in the arrival distribution.',
      'In Watch mode the run repeats with an identical electron wave each time the last one has left the grid, and the detections accumulate, as in single-electron experiments. The lab stops after one run so that its measurements refer to a single packet.',
    ],
    validation: [
      'The GPU result agrees with an independent 64-bit CPU implementation of the same scheme to 10⁻⁴ of the peak amplitude after 600 steps through two slits (browser test).',
      'Visscher’s discrete probability $R^2+I_{-}I_{+}$ is conserved to 10⁻⁶ before absorption begins (unit test, CPU reference).',
    ],
    limits: [
      'In Watch mode the display exposure follows the wave’s current peak so that it stays visible as it spreads; brightness is then not comparable between moments.',
      'The “probability still on the grid” readout uses $R^2+I^2$ at staggered times, which differs from Visscher’s conserved quantity by a fraction of a percent.',
      'A real double-slit experiment has slits many wavelengths long and screens millions of wavelengths away; this is a miniature, two-dimensional version.',
      '32-bit floats limit accuracy after very long runs; runs here end when the packet is absorbed.',
    ],
    references: [
      { text: 'P. B. Visscher (1991). A fast explicit algorithm for the time-dependent Schrödinger equation. Computers in Physics 5, 596–598.', url: 'https://doi.org/10.1063/1.168415' },
      { text: 'A. Tonomura, J. Endo, T. Matsuda, T. Kawasaki, H. Ezawa (1989). Demonstration of single-electron buildup of an interference pattern. Am. J. Phys. 57, 117–120.', url: 'https://doi.org/10.1119/1.16104' },
      { text: 'R. P. Feynman et al. The Feynman Lectures on Physics, Vol. III, ch. 1: Quantum behavior.', url: 'https://www.feynmanlectures.caltech.edu/III_01.html' },
    ],
  },
  load: () => import('./View'),
};
