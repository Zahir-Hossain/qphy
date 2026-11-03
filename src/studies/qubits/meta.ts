import type { StudyMeta } from '../types';

const op = (g: string, q: 'A' | 'B', th?: number) => (th === undefined ? { g, q } : { g, q, th });

export const qubits: StudyMeta = {
  id: 'qubits',
  title: 'Qubits and entanglement',
  question: 'What can two qubits do that two coins cannot?',
  blurb: 'Build a two-qubit circuit gate by gate. Watch Bloch vectors, probabilities, and entanglement shrink each qubit’s own state.',
  branches: ['quantum-information', 'quantum-mechanics', 'quantum-optics'],
  threads: ['superposition'],
  theme: 'night',
  compute: 'CPU',
  params: [
    { id: 'ops', kind: 'data', default: [op('H', 'A'), op('CNOT', 'A')] },
    { id: 'shots', kind: 'int', label: 'Measurement shots', min: 10, max: 5000, default: 1000, group: 'Measurement' },
    { id: 'theta', kind: 'number', label: 'Angle for rotation gates', unit: 'rad', min: -3.1416, max: 3.1416, step: 0.01, default: 1.0472, digits: 3, group: 'Gates' },
  ],
  presets: [
    { id: 'bell', label: 'Bell state', values: {} },
    { id: 'super', label: 'Superposition', values: { ops: [op('H', 'A')] } },
    { id: 'phase', label: 'Phase kickback', values: { ops: [op('H', 'A'), op('X', 'B'), op('H', 'B'), op('CNOT', 'A'), op('H', 'A'), op('H', 'B')] } },
    { id: 'interf', label: 'Interference', values: { ops: [op('H', 'A'), op('H', 'A')] } },
    { id: 'partial', label: 'Partial entanglement', values: { ops: [op('RY', 'A', 1.0472), op('CNOT', 'A')] } },
  ],
  investigations: [
    {
      q: 'Can a qubit be two values at once?',
      try: 'Open Superposition and run the shots.',
      observe: 'Each shot gives 0 or 1 for A, roughly half each. The Bloch vector points along +x.',
      meaning: 'The state is $(|0\\rangle+|1\\rangle)/\\sqrt2$: not a hidden 0 or 1, but a definite state whose measurement outcomes in the z basis are random with probabilities $|\\alpha|^2$, $|\\beta|^2$.',
      preset: 'super',
    },
    {
      q: 'Can two Hadamards cancel?',
      try: 'Open Interference.',
      observe: 'After H then H, A gives 0 every time.',
      meaning: 'Amplitudes for reaching 1 through the two paths have opposite signs and cancel. Coins cannot do this: their probabilities only add.',
      preset: 'interf',
    },
    {
      q: 'Where did the qubit’s state go?',
      try: 'Open Bell state and step through it.',
      observe: 'After CNOT both Bloch vectors shrink to zero length, though the pair is in a definite state; outcomes 00 and 11 only, perfectly correlated.',
      meaning: 'In an entangled state neither qubit has a state of its own. The information is in the correlations. Concurrence measures how much entanglement there is, from 0 to 1.',
      preset: 'bell',
    },
  ],
  model: {
    summary: 'Two ideal qubits, A and B, evolved by unitary gates and measured in the computational (z) basis. The state vector is exact; measurement outcomes are sampled from the Born probabilities with a random number generator.',
    equations: [
      { tex: '|\\psi\\rangle=\\sum_{a,b\\in\\{0,1\\}}c_{ab}|ab\\rangle,\\qquad P(ab)=|c_{ab}|^2', label: 'Two-qubit state and Born rule' },
      { tex: 'H=\\tfrac1{\\sqrt2}\\begin{pmatrix}1&1\\\\1&-1\\end{pmatrix},\\quad R_y(\\theta)=\\begin{pmatrix}\\cos\\frac\\theta2&-\\sin\\frac\\theta2\\\\\\sin\\frac\\theta2&\\cos\\frac\\theta2\\end{pmatrix},\\quad \\text{CNOT}|a\\,b\\rangle=|a,\\,a\\oplus b\\rangle', label: 'Some of the gates' },
      { tex: '\\rho_A=\\operatorname{Tr}_B|\\psi\\rangle\\langle\\psi|=\\tfrac12(I+\\mathbf r_A\\cdot\\boldsymbol\\sigma),\\qquad C=2|c_{00}c_{11}-c_{01}c_{10}|', label: 'Reduced Bloch vector and concurrence' },
    ],
    assumptions: ['Perfect gates and measurements, no decoherence or noise.', 'Global phase is unobservable and not shown.'],
    method: ['Exact complex 4-component state vector, gates applied as matrices.', 'Shots: independent samples from the outcome probabilities.'],
    validation: ['Gates are unitary: norm preserved to 10⁻¹⁵ (unit test).', 'Bell state gives concurrence 1 and zero-length Bloch vectors (unit test).', 'H·H = I and the phase-kickback circuit gives |11⟩ with certainty (unit tests).'],
    limits: ['Two qubits only; no noise models, no mixed-state preparation.'],
    references: [
      { text: 'M. A. Nielsen, I. L. Chuang. Quantum Computation and Quantum Information, 10th anniv. ed., Cambridge University Press (2010).' },
      { text: 'W. K. Wootters (1998). Entanglement of formation of an arbitrary state of two qubits. Phys. Rev. Lett. 80, 2245.', url: 'https://doi.org/10.1103/PhysRevLett.80.2245' },
    ],
  },
  load: () => import('./View'),
};
