import type { StudyMeta } from '../types';

export const turing: StudyMeta = {
  id: 'turing',
  title: 'Turing patterns',
  question: 'How do spots and stripes paint themselves?',
  blurb: 'Two reacting, diffusing chemicals organise into spots, stripes and dividing cells. Gray–Scott model on the GPU.',
  branches: ['biophysics', 'complex-systems', 'chemical-physics', 'nonlinear-dynamics'],
  threads: ['diffusion', 'emergence'],
  theme: 'paper',
  compute: 'GPU',
  params: [
    { id: 'F', kind: 'number', label: 'Feed rate F', min: 0.005, max: 0.08, step: 0.0005, default: 0.0367, digits: 4, group: 'Reaction' },
    { id: 'k', kind: 'number', label: 'Removal rate k', min: 0.03, max: 0.075, step: 0.0005, default: 0.0649, digits: 4, group: 'Reaction' },
    { id: 'brush', kind: 'number', label: 'Brush radius', unit: 'cells', min: 2, max: 20, step: 1, default: 6, group: 'Brush' },
    { id: 'seed', kind: 'int', label: 'Random seed', min: 1, max: 999, default: 7, group: 'Start' },
  ],
  presets: [
    { id: 'mitosis', label: 'Dividing spots', values: {} },
    { id: 'coral', label: 'Coral', values: { F: 0.0545, k: 0.062 } },
    { id: 'maze', label: 'Labyrinth', values: { F: 0.029, k: 0.057 } },
    { id: 'spots', label: 'Steady spots', values: { F: 0.03, k: 0.062 } },
    { id: 'holes', label: 'Holes', values: { F: 0.039, k: 0.058 } },
    { id: 'waves', label: 'Travelling waves', values: { F: 0.014, k: 0.045 } },
  ],
  investigations: [
    {
      q: 'Where does the pattern come from?',
      try: 'Reset with a new random seed several times.',
      observe: 'The details change each time, but the kind of pattern and its typical spacing do not.',
      meaning: 'The spacing is set by the reaction rates and diffusion constants, not by the starting disturbance. That is Turing’s insight: chemistry plus unequal diffusion can create structure from near-uniform conditions.',
    },
    {
      q: 'How sensitive is the kind of pattern to the rates?',
      try: 'Click different places on the F–k map below the stage.',
      observe: 'Small moves can switch between spots, stripes, holes and dividing spots.',
      meaning: 'The (F, k) plane is divided into regions with qualitatively different behaviour, mapped by Pearson in 1993. Real biological patterning involves different chemistry but the same principle.',
    },
    {
      q: 'Can a spot reproduce?',
      try: 'Use Dividing spots and paint a single spot in an empty area.',
      observe: 'The spot elongates and splits, again and again, until spots fill the space.',
      meaning: 'Each spot consumes the feed chemical around it; growth on the side with more feed pulls it apart. Pearson called this self-replication.',
      preset: 'mitosis',
    },
  ],
  model: {
    summary: 'The Gray–Scott model: chemical U is fed in and converted to V by the autocatalytic reaction U + 2V → 3V; V decays. Both diffuse, U twice as fast as V. Concentrations and time are dimensionless, following Pearson’s numerical experiments.',
    equations: [
      { tex: '\\frac{\\partial u}{\\partial t}=D_u\\nabla^2u-uv^2+F(1-u)', label: 'Feed chemical' },
      { tex: '\\frac{\\partial v}{\\partial t}=D_v\\nabla^2v+uv^2-(F+k)v', label: 'Activator' },
      { tex: 'D_u=2\\times10^{-5},\\ D_v=10^{-5},\\ \\Delta x=\\frac{2.5}{256},\\ \\Delta t=1', label: 'Pearson’s dimensionless setup' },
    ],
    assumptions: ['Well-mixed chemistry at each point; no fluid flow.', 'Periodic boundaries: the square tiles the plane.', 'Concentrations are dimensionless.'],
    method: ['Forward Euler with the five-point Laplacian on the GPU; $D\\Delta t/\\Delta x^2\\approx0.21$, within the stability limit 0.25.', 'Concentrations are clamped to [0, 1] each step as a guard; in normal operation this bound is never reached.'],
    validation: ['The GPU update matches a CPU implementation of the same update to 10⁻⁵ after 100 steps (browser test).', 'The uniform state u = 1, v = 0 is a fixed point (unit test).'],
    limits: ['This is a model of pattern formation, not of a particular organism.', 'Colour shows v only.'],
    references: [
      { text: 'A. M. Turing (1952). The chemical basis of morphogenesis. Phil. Trans. R. Soc. Lond. B 237, 37–72.', url: 'https://doi.org/10.1098/rstb.1952.0012' },
      { text: 'J. E. Pearson (1993). Complex patterns in a simple system. Science 261, 189–192.', url: 'https://doi.org/10.1126/science.261.5118.189' },
      { text: 'P. Gray, S. K. Scott (1984). Autocatalytic reactions in the isothermal, continuous stirred tank reactor. Chem. Eng. Sci. 39, 1087–1097.', url: 'https://doi.org/10.1016/0009-2509(84)87017-7' },
    ],
  },
  load: () => import('./View'),
};
