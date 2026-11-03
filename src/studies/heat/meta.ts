import type { StudyMeta } from '../types';

export const MATERIALS: Record<string, { name: string; alpha: number }> = {
  copper: { name: 'Copper', alpha: 1.11e-4 },
  aluminium: { name: 'Aluminium', alpha: 9.7e-5 },
  steel: { name: 'Stainless steel', alpha: 4.2e-6 },
  glass: { name: 'Glass', alpha: 3.4e-7 },
  water: { name: 'Still water', alpha: 1.43e-7 },
};

export const heat: StudyMeta = {
  id: 'heat',
  title: 'Heat flow in a plate',
  question: 'How does heat find its way from hot to cold?',
  blurb: 'Paint heaters and cold spots on a metal or glass plate and watch the heat equation smooth them out.',
  branches: ['thermodynamics', 'materials-physics', 'applied-physics'],
  threads: ['diffusion', 'conservation', 'entropy'],
  theme: 'paper',
  compute: 'CPU',
  params: [
    { id: 'material', kind: 'choice', label: 'Material', options: Object.entries(MATERIALS).map(([value, m]) => ({ value, label: m.name })), default: 'aluminium', group: 'Plate' },
    { id: 'edge', kind: 'choice', label: 'Edges', options: [{ value: 'insulated', label: 'Insulated' }, { value: 'fixed', label: 'Held at a temperature' }], default: 'insulated', group: 'Plate' },
    { id: 'Tedge', kind: 'number', label: 'Edge temperature', unit: '°C', min: -20, max: 100, step: 1, default: 20, group: 'Plate' },
    { id: 'T0', kind: 'number', label: 'Starting temperature', unit: '°C', min: -20, max: 100, step: 1, default: 20, group: 'Plate' },
    { id: 'Tpaint', kind: 'number', label: 'Brush temperature', unit: '°C', min: -20, max: 200, step: 1, default: 150, group: 'Brush' },
    { id: 'hold', kind: 'bool', label: 'Brush holds its temperature (heater or cooler)', default: true, group: 'Brush' },
    { id: 'marks', kind: 'data', default: [{ x: 0.06, y: 0.0625, r: 0.012, T: 150, hold: true }, { x: 0.15, y: 0.08, r: 0.01, T: -10, hold: true }] },
    { id: 'probe', kind: 'data', default: { x: 0.1, y: 0.0625 } },
  ],
  presets: [
    { id: 'pair', label: 'Heater and cooler', values: {} },
    { id: 'spot', label: 'Hot spot spreads', values: { marks: [{ x: 0.1, y: 0.0625, r: 0.008, T: 150, hold: false }], probe: { x: 0.1, y: 0.0625 } } },
    { id: 'bar', label: 'Rod between reservoirs', values: { edge: 'insulated', marks: [{ x: 0.006, y: 0.0625, r: 0.07, T: 100, hold: true, band: 'left' }, { x: 0.194, y: 0.0625, r: 0.07, T: 0, hold: true, band: 'right' }], T0: 20, probe: { x: 0.1, y: 0.0625 } } },
    { id: 'quench', label: 'Hot plate, cold edges', values: { edge: 'fixed', Tedge: 0, T0: 100, marks: [] } },
    { id: 'glass', label: 'Same, in glass', values: { material: 'glass' } },
  ],
  investigations: [
    {
      q: 'Why does a hot spot cool as it spreads?',
      try: 'Open Hot spot spreads and watch the probe.',
      observe: 'The peak falls roughly like 1/t after the first moments, while the total heat readout does not change.',
      meaning: 'In 2D, a spot of heat spreads as a Gaussian of width $\\sqrt{4\\alpha t}$. Its height must then fall like $1/t$ to keep the total fixed: diffusion redistributes, it does not destroy.',
      preset: 'spot',
    },
    {
      q: 'What does steady state look like?',
      try: 'Open Rod between reservoirs and run at high speed.',
      observe: 'Temperature along the middle settles to a straight line between the two ends.',
      meaning: 'In steady state $\\nabla^2T=0$: in one dimension that means constant slope. Heat flows at a constant rate down the gradient (Fourier’s law).',
      preset: 'bar',
    },
    {
      q: 'Why does metal feel colder than glass?',
      try: 'Compare Heater and cooler in aluminium with the glass preset, watching simulated time.',
      observe: 'The same pattern develops, but glass takes roughly 300 times longer.',
      meaning: 'Only $\\alpha=k/\\rho c$ sets the speed of diffusion. Equal patterns occur at equal $\\alpha t/L^2$.',
      preset: 'glass',
    },
  ],
  model: {
    summary: 'Heat conduction in a thin, uniform plate 20 × 12.5 cm with no heat loss through its faces. Temperatures are in °C; material sets the thermal diffusivity α. Painted regions either set an initial temperature, or are held fixed like a heater or a cold block.',
    equations: [
      { tex: '\\frac{\\partial T}{\\partial t}=\\alpha\\nabla^2T,\\qquad \\alpha=\\frac{k}{\\rho c_p}', label: 'Heat equation (Fourier conduction)' },
      { tex: 'T^{n+1}_{ij}=T^n_{ij}+r\\left(T^n_{i+1,j}+T^n_{i-1,j}+T^n_{i,j+1}+T^n_{i,j-1}-4T^n_{ij}\\right),\\quad r=\\frac{\\alpha\\Delta t}{\\Delta x^2}=0.24', label: 'Explicit scheme, stable for r ≤ 1/4' },
      { tex: 'T(r,t)=T_0+\\frac{Q}{4\\pi\\alpha t}e^{-r^2/4\\alpha t}', label: 'Spreading of a point of heat (infinite plate)' },
    ],
    assumptions: ['Constant material properties; no radiation or convection from the faces.', 'Insulated edges: zero heat flux. Fixed edges: held at one temperature.', 'Held regions act as ideal reservoirs that supply or absorb any heat needed.'],
    method: ['Forward-time centred-space finite differences on 160 × 100 cells (Δx = 1.25 mm). The time step follows from the material: about 3 ms for copper, 1.1 s for glass.', 'Total heat readout: the sum of T over the plate. With insulated edges and nothing held it must stay constant.'],
    validation: ['With insulated edges and no held regions, the sum of temperatures is constant to 10⁻¹⁰ (unit test).', 'A Gaussian spot’s peak decays as the exact 2D solution within 1 % once wider than a few cells (unit test).', 'Steady state between two reservoirs is linear within 0.5 % (unit test).'],
    limits: ['Explicit stepping is slow for long times; the time step cannot exceed the stability limit.', 'Thin-plate model: no temperature variation through the thickness.'],
    references: [
      { text: 'J. Crank. The Mathematics of Diffusion, 2nd ed., Oxford University Press (1975).' },
      { text: 'F. P. Incropera et al. Fundamentals of Heat and Mass Transfer, 7th ed., Wiley (2011), Table A.1 for diffusivities.' },
    ],
  },
  load: () => import('./View'),
};
