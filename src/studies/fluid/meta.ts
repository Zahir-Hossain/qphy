import type { StudyMeta } from '../types';

export const fluid: StudyMeta = {
  id: 'fluid',
  title: 'Flow past obstacles',
  question: 'Why does wind behind a pole start to swing from side to side?',
  blurb: 'Incompressible flow in a channel: vortex streets, wakes and dye you can stir. Stable fluids on the GPU.',
  branches: ['fluid-dynamics', 'atmospheric-physics', 'oceanography', 'nonlinear-dynamics'],
  threads: ['emergence'],
  theme: 'night',
  compute: 'GPU',
  params: [
    { id: 'obstacle', kind: 'choice', label: 'Obstacle', options: [{ value: 'cylinder', label: 'Cylinder' }, { value: 'plate', label: 'Tilted plate' }, { value: 'pair', label: 'Two cylinders' }, { value: 'none', label: 'None' }], default: 'cylinder', group: 'Channel' },
    { id: 'D', kind: 'number', label: 'Obstacle size D', unit: 'H', min: 0.05, max: 0.3, step: 0.005, default: 0.12, group: 'Channel', hint: 'In units of the channel height H.' },
    { id: 'U', kind: 'number', label: 'Inflow speed U', unit: 'H/s', min: 0, max: 1.5, step: 0.01, default: 1, group: 'Flow' },
    { id: 'nu', kind: 'number', label: 'Viscosity ν', unit: 'H²/s', min: 0, max: 0.003, step: 0.00001, default: 0.0004, digits: 5, group: 'Flow', hint: 'Zero leaves only the numerical diffusion of the method.' },
    { id: 'view', kind: 'choice', label: 'Show', options: [{ value: 'dye', label: 'Dye' }, { value: 'vorticity', label: 'Vorticity' }, { value: 'speed', label: 'Speed' }], default: 'dye', group: 'Display' },
    { id: 'streaks', kind: 'bool', label: 'Inject dye streaks at the inlet', default: true, group: 'Display' },
  ],
  presets: [
    { id: 'street', label: 'Vortex street', values: {} },
    { id: 'slow', label: 'Slow, steady wake', values: { U: 0.25, nu: 0.002 } },
    { id: 'plate', label: 'Tilted plate', values: { obstacle: 'plate', D: 0.2 } },
    { id: 'pair', label: 'Two cylinders', values: { obstacle: 'pair', D: 0.09 } },
    { id: 'stir', label: 'Still water to stir', values: { obstacle: 'none', U: 0, streaks: false, nu: 0.0001 } },
  ],
  investigations: [
    {
      q: 'Why does the wake start to oscillate?',
      try: 'Compare Slow, steady wake with Vortex street.',
      observe: 'At low Reynolds number the wake is a steady pair of eddies; at higher Re, eddies detach alternately from each side.',
      meaning: 'Above $Re=UD/\\nu\\approx47$ the symmetric wake is unstable. The alternating vortices form a von Kármán street, the cause of singing wires and swaying chimneys.',
      preset: 'slow',
    },
    {
      q: 'How often do vortices leave the cylinder?',
      try: 'Run Vortex street for a while and read the shedding frequency.',
      observe: 'The Strouhal number $St=fD/U$ from the probe.',
      meaning: 'For a cylinder over a wide range of Re, experiments give $St\\approx0.2$. This model is two-dimensional and coarse, so expect the right magnitude rather than three-figure agreement.',
      caveat: 'The channel walls confine the flow (blockage D/H), which raises the shedding frequency.',
      preset: 'street',
    },
  ],
  model: {
    summary: 'Two-dimensional incompressible, constant-density flow in a channel of height H and length 2H. A uniform stream enters on the left and leaves on the right; top and bottom walls are free-slip; obstacles are solid. Drag on the stage to push the fluid and add dye.',
    equations: [
      { tex: '\\frac{\\partial\\mathbf u}{\\partial t}+(\\mathbf u\\cdot\\nabla)\\mathbf u=-\\nabla p+\\nu\\nabla^2\\mathbf u+\\mathbf f,\\qquad \\nabla\\cdot\\mathbf u=0', label: 'Incompressible Navier–Stokes (density absorbed into p)' },
      { tex: '\\nabla^2p=\\nabla\\cdot\\mathbf u^*,\\qquad \\mathbf u=\\mathbf u^*-\\nabla p', label: 'Pressure projection enforcing incompressibility' },
      { tex: '\\frac{\\partial c}{\\partial t}+\\mathbf u\\cdot\\nabla c=0', label: 'Dye is a passive tracer carried by the flow' },
      { tex: 'Re=\\frac{UD}{\\nu},\\qquad St=\\frac{fD}{U}', label: 'Reynolds and Strouhal numbers' },
    ],
    assumptions: ['Two dimensions: real wakes above Re ≈ 190 become three-dimensional.', 'Constant density; no temperature or free surface.', 'Dye does not affect the flow, and is not the fluid’s mass.'],
    method: [
      'Stam’s stable-fluids scheme on a 256 × 128 collocated grid: second-order semi-Lagrangian advection, implicit viscosity by 20 Jacobi sweeps, pressure by 40 Jacobi sweeps.',
      'Δt = 0.5 Δx / max(U, 0.5).',
      'Semi-Lagrangian advection adds numerical diffusion, so the effective viscosity is larger than ν, and the stated Re is an upper bound.',
      'Dye advection is not conservative: total dye can drift by a few percent, which is reported.',
    ],
    validation: [
      'Divergence after projection, |∇·u|Δx/U, is reported live. Behind a cylinder its RMS stays near 10⁻³ and its maximum away from the obstacle surface below 1 % (browser test).',
      'With no obstacle, uniform inflow stays uniform to rounding error (browser test).',
    ],
    limits: ['Coarse grid: thin boundary layers are not resolved, so drag and separation points are not quantitative.', 'Collocated grid: the projection is least consistent in the layer of cells touching an obstacle, where the local divergence reaches about 5 % of U/Δx; collocated grids also allow small checkerboard pressure errors.', 'Stirring forces are not physical apparatus, just a way to play.'],
    references: [
      { text: 'J. Stam (1999). Stable fluids. Proc. SIGGRAPH ’99, 121–128.', url: 'https://doi.org/10.1145/311535.311548' },
      { text: 'C. H. K. Williamson (1996). Vortex dynamics in the cylinder wake. Annu. Rev. Fluid Mech. 28, 477–539.', url: 'https://doi.org/10.1146/annurev.fl.28.010196.002401' },
      { text: 'D. J. Tritton. Physical Fluid Dynamics, 2nd ed., Oxford University Press (1988).' },
    ],
  },
  load: () => import('./View'),
};
