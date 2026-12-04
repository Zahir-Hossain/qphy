import type { StudyMeta } from '../types';

export const decay: StudyMeta = {
  id: 'decay',
  title: 'Radioactive decay',
  question: 'If each nucleus decays at random, why is the half-life so precise?',
  blurb: 'Watch individual nuclei decay at random, then see the exponential law and decay chains emerge, with real half-lives.',
  branches: ['nuclear-physics', 'medical-physics', 'statistical-mechanics'],
  threads: ['entropy', 'diffusion'],
  theme: 'night',
  compute: 'CPU',
  params: [
    { id: 'chain', kind: 'choice', label: 'Nuclide', options: [{ value: 'i131', label: 'Iodine-131' }, { value: 'mo99', label: 'Mo-99 → Tc-99m' }, { value: 'c14', label: 'Carbon-14' }, { value: 'custom', label: 'Custom chain' }], default: 'mo99', group: 'Source' },
    { id: 'hA', kind: 'number', label: 'Parent half-life', unit: 'units', min: 0.1, max: 100, log: true, default: 10, group: 'Custom chain' },
    { id: 'hB', kind: 'number', label: 'Daughter half-life', unit: 'units', min: 0.1, max: 100, log: true, default: 2, group: 'Custom chain' },
    { id: 'N', kind: 'choice', label: 'Number of nuclei', options: [{ value: '400', label: '400' }, { value: '2500', label: '2 500' }, { value: '10000', label: '10 000' }], default: '2500', group: 'Sample' },
    { id: 'seed', kind: 'int', label: 'Random seed', min: 1, max: 999, default: 3, group: 'Sample' },
  ],
  presets: [
    { id: 'mo', label: 'Medical generator', values: {} },
    { id: 'iodine', label: 'Iodine-131', values: { chain: 'i131' } },
    { id: 'small', label: 'Few nuclei', values: { chain: 'i131', N: '400' } },
    { id: 'secular', label: 'Secular equilibrium', values: { chain: 'custom', hA: 80, hB: 1 } },
  ],
  investigations: [
    {
      q: 'Can you predict which nucleus decays next?',
      try: 'Run Few nuclei and watch the grid.',
      observe: 'Decays are scattered with no pattern, yet the count follows the dashed exponential, with visible fluctuations.',
      meaning: 'Each nucleus has the same constant probability per unit time, $\\lambda$. The count fluctuates by about $\\sqrt N$, so small samples are noisy and large samples look exact.',
      preset: 'small',
    },
    {
      q: 'How does a hospital get technetium every day?',
      try: 'Open Medical generator.',
      observe: 'Tc-99m builds up, peaks after about a day, then decays alongside its parent.',
      meaning: 'Mo-99 (66 h) feeds Tc-99m (6 h). After a few daughter half-lives their activities stay in a fixed ratio: transient equilibrium. The daughter can be drawn off and regrows.',
      preset: 'mo',
    },
    {
      q: 'What happens when the parent lives much longer?',
      try: 'Open Secular equilibrium.',
      observe: 'The daughter’s activity rises to equal the parent’s and then tracks it.',
      meaning: 'With $\\lambda_A\\ll\\lambda_B$, $\\lambda_BN_B\\to\\lambda_AN_A$. This is why uranium ores contain radium in a fixed proportion.',
      preset: 'secular',
    },
  ],
  model: {
    summary: 'Each nucleus decays independently with constant probability per unit time. QPhy runs the individual random events (Monte Carlo) and compares them with the exact solution of the decay equations (Bateman).',
    equations: [
      { tex: '\\frac{dN_A}{dt}=-\\lambda_AN_A,\\qquad \\frac{dN_B}{dt}=\\lambda_AN_A-\\lambda_BN_B,\\qquad \\lambda=\\frac{\\ln2}{t_{1/2}}', label: 'Decay equations for a parent and a radioactive daughter' },
      { tex: 'N_B(t)=N_{A0}\\frac{\\lambda_A}{\\lambda_B-\\lambda_A}\\left(e^{-\\lambda_At}-e^{-\\lambda_Bt}\\right)', label: 'Bateman solution with no daughter at t = 0' },
      { tex: 'P(\\text{decay in }\\Delta t)=1-e^{-\\lambda\\Delta t}', label: 'Per-nucleus probability used by the Monte Carlo' },
    ],
    symbols: [['t_{1/2}', 'I-131: 8.0252 d; Mo-99: 65.976 h; Tc-99m: 6.0072 h; C-14: 5700 y']],
    assumptions: ['Decay constants are fixed by the nucleus and unaffected by environment (true to high precision for these decays).', 'Mo-99 decays to Tc-99m with branching 0.876 in reality; QPhy routes every decay to Tc-99m for clarity and says so here.', 'Grandchildren (Tc-99, Xe-131, N-14) are treated as stable on these timescales.'],
    method: ['Exact per-step decay probability $1-e^{-\\lambda\\Delta t}$ with a seeded random number generator, so runs are reproducible.', 'Half-life fit: least-squares line through ln N_A against time.'],
    validation: ['Mean of 200 Monte Carlo runs agrees with the Bateman solution within 3 standard errors (unit test).', 'Fitted half-life from 10 000 nuclei is within 3 % of the input (unit test).'],
    limits: ['Small samples deviate from the exponential: that is physics, not error.'],
    references: [
      { text: 'H. Bateman (1910). The solution of a system of differential equations occurring in the theory of radioactive transformations. Proc. Camb. Phil. Soc. 15, 423–427.' },
      { text: 'IAEA LiveChart of Nuclides (half-lives and branching).', url: 'https://www-nds.iaea.org/relnsd/vcharthtml/VChartHTML.html' },
      { text: 'Laboratoire National Henri Becquerel, recommended data (DDEP).', url: 'http://www.lnhb.fr/home/nuclear-physics-table/' },
    ],
  },
  load: () => import('./View'),
};
