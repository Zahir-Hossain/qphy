import type { StudyMeta } from '../types';

export const resonance: StudyMeta = {
  id: 'resonance',
  title: 'Driven oscillator and resonance',
  question: 'Why does a small push at the right rhythm build a huge swing?',
  blurb: 'A mass on a spring, driven and damped. Measure the resonance curve with a lock-in, as a lab would.',
  branches: ['classical-mechanics', 'acoustics', 'circuits'],
  threads: ['oscillator', 'conservation'],
  theme: 'paper',
  compute: 'CPU',
  params: [
    { id: 'm', kind: 'number', label: 'Mass m', unit: 'kg', min: 0.1, max: 5, step: 0.01, default: 1, group: 'Oscillator' },
    { id: 'k', kind: 'number', label: 'Spring constant k', unit: 'N/m', min: 1, max: 200, step: 0.5, default: 40, group: 'Oscillator' },
    { id: 'zeta', kind: 'number', label: 'Damping ratio ζ', min: 0.002, max: 1.5, log: true, default: 0.05, group: 'Oscillator', hint: 'ζ = c / 2√(km). Below 1 the free motion rings; at 1 it is critically damped.' },
    { id: 'F0', kind: 'number', label: 'Drive amplitude F₀', unit: 'N', min: 0, max: 5, step: 0.05, default: 0.5, group: 'Drive' },
    { id: 'f', kind: 'number', label: 'Drive frequency f', unit: 'Hz', min: 0.05, max: 3, step: 0.005, default: 0.9, group: 'Drive' },
    { id: 'x0', kind: 'number', label: 'Initial displacement', unit: 'm', min: -0.3, max: 0.3, step: 0.005, default: 0, group: 'Start' },
    { id: 'scale', kind: 'choice', label: 'Stage scale', options: [{ value: 'fixed', label: 'Fixed ±0.3 m' }, { value: 'auto', label: 'Fit the motion' }], default: 'fixed', group: 'Display' },
  ],
  presets: [
    { id: 'near', label: 'Near resonance', values: {} },
    { id: 'on', label: 'On resonance', values: { f: 1.0066 } },
    { id: 'below', label: 'Slow drive', values: { f: 0.3 } },
    { id: 'above', label: 'Fast drive', values: { f: 2.2, F0: 2 } },
    { id: 'free', label: 'Free ringing', values: { F0: 0, x0: 0.25, zeta: 0.03 } },
    { id: 'critical', label: 'Critical damping', values: { F0: 0, x0: 0.25, zeta: 1 } },
  ],
  investigations: [
    {
      q: 'How does the response depend on the drive frequency?',
      try: 'Press Measure resonance curve and let the sweep run.',
      observe: 'Measured amplitudes and phases land on the analytic curves. The peak sits close to $f_0=\\frac1{2\\pi}\\sqrt{k/m}$.',
      meaning: 'Driven slowly, the mass follows the force in phase. Driven fast, it moves opposite to the force with small amplitude. At resonance it lags by 90°, so the force is always in step with velocity and pumps energy in.',
    },
    {
      q: 'What sets the height of the peak?',
      try: 'Change ζ from 0.2 to 0.01 and sweep again.',
      observe: 'Peak amplitude grows like $1/2\\zeta$ and the peak narrows.',
      meaning: 'The quality factor $Q\\approx1/2\\zeta$ is both the amplification at resonance and the number of radians of ringing before energy falls by $e$.',
    },
    {
      q: 'Why is there a beat at the start?',
      try: 'Open Near resonance and watch the first seconds of x(t).',
      observe: 'The amplitude swells and sags before settling.',
      meaning: 'The solution is free ringing at the natural frequency plus the forced response at the drive frequency. They beat until damping removes the free part.',
      preset: 'near',
    },
  ],
  model: {
    summary: 'A point mass on an ideal linear spring with viscous damping, driven by a sinusoidal force. The same equation describes an RLC circuit, a tuning fork, a building in an earthquake, and atoms responding to light.',
    equations: [
      { tex: 'm\\ddot x+c\\dot x+kx=F_0\\cos\\omega t', label: 'Equation of motion' },
      { tex: 'A(\\omega)=\\frac{F_0}{\\sqrt{(k-m\\omega^2)^2+(c\\omega)^2}},\\qquad \\tan\\delta=\\frac{c\\omega}{k-m\\omega^2}', label: 'Steady-state amplitude and phase lag' },
      { tex: '\\omega_0=\\sqrt{k/m},\\quad \\zeta=\\frac{c}{2\\sqrt{km}},\\quad Q\\approx\\frac1{2\\zeta},\\quad \\omega_\\text{peak}=\\omega_0\\sqrt{1-2\\zeta^2}', label: 'Natural frequency, damping ratio, quality factor, amplitude peak' },
    ],
    assumptions: ['Linear spring (Hooke’s law) and linear viscous damping at all amplitudes.', 'No friction other than the damping term; the support is rigid.'],
    method: ['Fourth-order Runge–Kutta with 400 steps per natural period.', 'Lock-in measurement: after transients decay (8 time constants, at least 10 periods), x(t) is projected onto cos ωt and sin ωt over whole periods, exactly as a lock-in amplifier does.'],
    validation: ['Lock-in amplitude and phase agree with the analytic steady state within 0.5 % across the sweep (unit test).', 'Free ringing decays at rate ζω₀ (unit test).', 'Energy balance: average drive power equals average dissipated power in steady state within 0.5 % (unit test).'],
    limits: ['Real springs stiffen or soften at large amplitude; real damping is rarely exactly viscous.'],
    references: [
      { text: 'A. P. French. Vibrations and Waves, Norton (1971), ch. 4.' },
      { text: 'R. P. Feynman et al. The Feynman Lectures on Physics, Vol. I, ch. 23: Resonance.', url: 'https://www.feynmanlectures.caltech.edu/I_23.html' },
    ],
  },
  load: () => import('./View'),
};
