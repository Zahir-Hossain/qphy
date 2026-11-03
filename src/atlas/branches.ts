// The atlas of physics. Each branch is a region of the map: where it lives on the scale
// of length, what it is about, the ideas it rests on, and a few governing equations.
// Scale is log10 of the characteristic length studied, in metres (null for lenses:
// ways of doing physics that apply everywhere).

export type FamilyId = 'motion' | 'fields' | 'heat' | 'quantum' | 'matter' | 'nuclei' | 'cosmos' | 'earthlife' | 'lens';

export interface Family { id: FamilyId; name: string; blurb: string }
export interface Branch {
  id: string;
  name: string;
  family: FamilyId;
  scale: [number, number] | null;
  summary: string;
  ideas: string[];
  equations: { tex: string; label: string }[];
  links: string[];
  frontier?: string; // open questions, stated as open
}

export const FAMILIES: Family[] = [
  { id: 'motion', name: 'Motion and mechanics', blurb: 'How things move, vibrate, flow and sometimes refuse to be predicted.' },
  { id: 'fields', name: 'Fields and light', blurb: 'Charges, currents, electromagnetic waves and everything light can do.' },
  { id: 'heat', name: 'Heat and chance', blurb: 'Energy in transit, and the statistics of very many particles.' },
  { id: 'quantum', name: 'The quantum world', blurb: 'Amplitudes, states and measurement, from single atoms to qubits.' },
  { id: 'matter', name: 'Matter', blurb: 'Solids, liquids and soft materials, where many particles act together.' },
  { id: 'nuclei', name: 'Nuclei and particles', blurb: 'The nucleus, the fundamental particles and the forces between them.' },
  { id: 'cosmos', name: 'Space, time and cosmos', blurb: 'Relativity, stars, black holes and the universe as a whole.' },
  { id: 'earthlife', name: 'Earth, life and medicine', blurb: 'Physics of the planet, of living systems and of the clinic.' },
  { id: 'lens', name: 'Ways of doing physics', blurb: 'Lenses that apply to every region: compute it, derive it, measure it, use it.' },
];

export const BRANCHES: Branch[] = [
  // ---------- motion ----------
  {
    id: 'classical-mechanics', name: 'Classical mechanics', family: 'motion', scale: [-6, 12],
    summary: 'Motion of bodies under forces, from a falling apple to planetary orbits, when speeds are small compared with light and actions are large compared with Planck’s constant.',
    ideas: ['Newton’s laws', 'Energy and momentum conservation', 'Rotation and torque', 'Oscillations', 'Gravitation'],
    equations: [{ tex: 'm\\,\\ddot{\\mathbf r}=\\mathbf F', label: 'Newton’s second law' }, { tex: '\\mathbf F=-\\frac{G m_1 m_2}{r^2}\\,\\hat{\\mathbf r}', label: 'Universal gravitation' }],
    links: ['analytical-mechanics', 'nonlinear-dynamics', 'special-relativity', 'continuum-mechanics'],
  },
  {
    id: 'analytical-mechanics', name: 'Analytical mechanics', family: 'motion', scale: [-6, 12],
    summary: 'Mechanics rewritten in terms of energy and action: Lagrangian and Hamiltonian formulations, symmetries and the conserved quantities they imply.',
    ideas: ['Principle of least action', 'Lagrangian and Hamiltonian', 'Noether’s theorem', 'Phase space', 'Canonical transformations'],
    equations: [{ tex: '\\frac{d}{dt}\\frac{\\partial L}{\\partial \\dot q}-\\frac{\\partial L}{\\partial q}=0', label: 'Euler–Lagrange equation' }, { tex: '\\dot q=\\frac{\\partial H}{\\partial p},\\quad \\dot p=-\\frac{\\partial H}{\\partial q}', label: 'Hamilton’s equations' }],
    links: ['classical-mechanics', 'quantum-mechanics', 'mathematical-physics', 'nonlinear-dynamics'],
  },
  {
    id: 'continuum-mechanics', name: 'Continuum and solid mechanics', family: 'motion', scale: [-5, 6],
    summary: 'Deformable bodies treated as continuous media: stress, strain, elasticity, plasticity and fracture.',
    ideas: ['Stress and strain tensors', 'Hooke’s law', 'Elastic waves', 'Plates and beams', 'Fracture'],
    equations: [{ tex: '\\sigma_{ij}=\\lambda\\,\\varepsilon_{kk}\\delta_{ij}+2\\mu\\,\\varepsilon_{ij}', label: 'Isotropic linear elasticity' }, { tex: '\\rho\\,\\ddot u_i=\\partial_j\\sigma_{ij}+f_i', label: 'Cauchy momentum equation' }],
    links: ['classical-mechanics', 'fluid-dynamics', 'acoustics', 'geophysics', 'materials-physics'],
  },
  {
    id: 'fluid-dynamics', name: 'Fluid dynamics', family: 'motion', scale: [-6, 8],
    summary: 'Flow of liquids and gases: viscosity, pressure, vortices, instabilities and turbulence.',
    ideas: ['Continuity and incompressibility', 'Navier–Stokes equations', 'Reynolds number', 'Vorticity', 'Turbulence'],
    equations: [{ tex: '\\rho\\left(\\partial_t\\mathbf u+\\mathbf u\\cdot\\nabla\\mathbf u\\right)=-\\nabla p+\\mu\\nabla^2\\mathbf u+\\mathbf f', label: 'Navier–Stokes' }, { tex: '\\nabla\\cdot\\mathbf u=0', label: 'Incompressibility' }],
    links: ['continuum-mechanics', 'atmospheric-physics', 'oceanography', 'plasma-physics', 'nonlinear-dynamics'],
    frontier: 'Existence and smoothness of solutions to the 3D Navier–Stokes equations is an open Millennium Prize problem.',
  },
  {
    id: 'acoustics', name: 'Acoustics and waves', family: 'motion', scale: [-5, 4],
    summary: 'Sound and mechanical waves: generation, propagation, interference, resonance and the vibration of strings, membranes and rooms.',
    ideas: ['Wave equation', 'Superposition and interference', 'Standing waves and modes', 'Impedance', 'Doppler effect'],
    equations: [{ tex: '\\partial_t^2 u=c^2\\nabla^2 u', label: 'Wave equation' }, { tex: 'c=\\sqrt{K/\\rho}', label: 'Speed of sound in a fluid' }],
    links: ['continuum-mechanics', 'fluid-dynamics', 'optics', 'medical-physics'],
  },
  {
    id: 'nonlinear-dynamics', name: 'Nonlinear dynamics and chaos', family: 'motion', scale: [-6, 12],
    summary: 'Systems whose response is not proportional to their input: bifurcations, limit cycles, strange attractors and sensitive dependence on initial conditions.',
    ideas: ['Phase portraits', 'Bifurcations', 'Lyapunov exponents', 'Strange attractors', 'Synchronisation'],
    equations: [{ tex: '\\delta(t)\\approx\\delta_0\\,e^{\\lambda t}', label: 'Exponential divergence, Lyapunov exponent λ' }, { tex: '\\dot x=\\sigma(y-x),\\ \\dot y=x(\\rho-z)-y,\\ \\dot z=xy-\\beta z', label: 'Lorenz system' }],
    links: ['classical-mechanics', 'complex-systems', 'fluid-dynamics', 'laser-physics'],
  },
  {
    id: 'complex-systems', name: 'Complex systems', family: 'motion', scale: [-6, 8],
    summary: 'Collective behaviour of many interacting parts: emergence, networks, self-organisation and pattern formation.',
    ideas: ['Emergence', 'Pattern formation', 'Networks', 'Self-organised criticality', 'Synchronisation'],
    equations: [{ tex: '\\dot\\theta_i=\\omega_i+\\frac{K}{N}\\sum_j\\sin(\\theta_j-\\theta_i)', label: 'Kuramoto model' }, { tex: '\\partial_t u=D_u\\nabla^2u+f(u,v)', label: 'Reaction–diffusion' }],
    links: ['nonlinear-dynamics', 'statistical-mechanics', 'biophysics', 'soft-matter'],
  },
  {
    id: 'granular-physics', name: 'Granular matter', family: 'motion', scale: [-5, 3],
    summary: 'Sand, grains and powders: collections of macroscopic particles that flow like liquids, jam like solids and segregate by size.',
    ideas: ['Jamming', 'Force chains', 'Angle of repose', 'Segregation', 'Dissipative collisions'],
    equations: [{ tex: '\\mu=\\tan\\theta_r', label: 'Friction coefficient and angle of repose' }],
    links: ['complex-systems', 'soft-matter', 'continuum-mechanics'],
  },

  // ---------- fields and light ----------
  {
    id: 'electromagnetism', name: 'Electromagnetism', family: 'fields', scale: [-10, 8],
    summary: 'Electric and magnetic fields, their sources, and the electromagnetic waves they carry, unified in Maxwell’s equations.',
    ideas: ['Electric field and potential', 'Magnetic field and induction', 'Lorentz force', 'Maxwell’s equations', 'Electromagnetic waves'],
    equations: [
      { tex: '\\nabla\\cdot\\mathbf E=\\rho/\\varepsilon_0,\\quad \\nabla\\cdot\\mathbf B=0', label: 'Gauss’s laws' },
      { tex: '\\nabla\\times\\mathbf E=-\\partial_t\\mathbf B,\\quad \\nabla\\times\\mathbf B=\\mu_0\\mathbf J+\\mu_0\\varepsilon_0\\partial_t\\mathbf E', label: 'Faraday and Ampère–Maxwell' },
      { tex: '\\mathbf F=q(\\mathbf E+\\mathbf v\\times\\mathbf B)', label: 'Lorentz force' },
    ],
    links: ['optics', 'circuits', 'plasma-physics', 'special-relativity', 'magnetism'],
  },
  {
    id: 'circuits', name: 'Circuits and electronics', family: 'fields', scale: [-8, 3],
    summary: 'Charge flow in networks of resistors, capacitors, inductors and active devices: filters, resonance, amplification and signals.',
    ideas: ['Kirchhoff’s laws', 'Impedance', 'RLC resonance', 'Transistors', 'Signal and noise'],
    equations: [{ tex: 'V=IR,\\quad Z_L=i\\omega L,\\quad Z_C=\\frac{1}{i\\omega C}', label: 'Ohm’s law and impedances' }, { tex: '\\omega_0=1/\\sqrt{LC}', label: 'LC resonance' }],
    links: ['electromagnetism', 'semiconductor-physics', 'applied-physics'],
  },
  {
    id: 'optics', name: 'Optics', family: 'fields', scale: [-7, 2],
    summary: 'Behaviour of light: reflection, refraction, imaging, interference, diffraction and polarisation, in ray and wave descriptions.',
    ideas: ['Fermat’s principle', 'Snell’s law', 'Interference', 'Diffraction', 'Polarisation', 'Coherence'],
    equations: [{ tex: 'n_1\\sin\\theta_1=n_2\\sin\\theta_2', label: 'Snell’s law' }, { tex: 'd\\sin\\theta=m\\lambda', label: 'Grating maxima' }],
    links: ['electromagnetism', 'photonics', 'laser-physics', 'quantum-optics', 'acoustics'],
  },
  {
    id: 'photonics', name: 'Photonics', family: 'fields', scale: [-7, 3],
    summary: 'Generating, guiding, modulating and detecting light: waveguides, fibres, thin films, photonic crystals and integrated optics.',
    ideas: ['Waveguides and fibres', 'Thin-film interference', 'Photonic band gaps', 'Modulators and detectors', 'Dispersion'],
    equations: [{ tex: '2n d\\cos\\theta_t=m\\lambda', label: 'Thin film interference condition (phase shifts aside)' }, { tex: 'NA=\\sqrt{n_\\text{core}^2-n_\\text{clad}^2}', label: 'Fibre numerical aperture' }],
    links: ['optics', 'laser-physics', 'semiconductor-physics', 'quantum-optics'],
  },
  {
    id: 'laser-physics', name: 'Laser physics', family: 'fields', scale: [-7, 1],
    summary: 'Light amplification by stimulated emission: population inversion, cavities, threshold, mode structure and nonlinear optics.',
    ideas: ['Stimulated emission', 'Population inversion', 'Threshold and gain', 'Cavity modes', 'Nonlinear optics'],
    equations: [{ tex: '\\dot N=P-\\frac{N}{\\tau}-g N S,\\quad \\dot S=g N S-\\frac{S}{\\tau_p}', label: 'Rate equations (carriers N, photons S)' }],
    links: ['optics', 'quantum-optics', 'atomic-physics', 'photonics', 'nonlinear-dynamics'],
  },
  {
    id: 'quantum-optics', name: 'Quantum optics', family: 'fields', scale: [-7, -2],
    summary: 'Light treated as quantised: photons, coherent and squeezed states, cavity quantum electrodynamics and light–matter entanglement.',
    ideas: ['Photon statistics', 'Coherent states', 'Rabi oscillations', 'Cavity QED', 'Entangled photons'],
    equations: [{ tex: 'H=\\hbar\\omega a^\\dagger a+\\tfrac12\\hbar\\omega_0\\sigma_z+\\hbar g(a\\sigma_++a^\\dagger\\sigma_-)', label: 'Jaynes–Cummings Hamiltonian' }],
    links: ['quantum-mechanics', 'laser-physics', 'atomic-physics', 'quantum-information'],
  },
  {
    id: 'plasma-physics', name: 'Plasma physics', family: 'fields', scale: [-6, 20],
    summary: 'Ionised gases where collective electromagnetic behaviour dominates: fusion devices, the solar wind, lightning and most visible matter in the universe.',
    ideas: ['Debye shielding', 'Plasma frequency', 'Gyration and drifts', 'Magnetohydrodynamics', 'Confinement'],
    equations: [{ tex: '\\omega_p=\\sqrt{\\frac{n e^2}{\\varepsilon_0 m_e}}', label: 'Plasma frequency' }, { tex: 'r_L=\\frac{m v_\\perp}{|q|B}', label: 'Larmor radius' }],
    links: ['electromagnetism', 'fluid-dynamics', 'space-physics', 'nuclear-physics', 'astrophysics'],
  },

  // ---------- heat and chance ----------
  {
    id: 'thermodynamics', name: 'Thermodynamics', family: 'heat', scale: [-6, 3],
    summary: 'Heat, work, temperature and entropy, and the laws that limit every engine, refrigerator and living cell.',
    ideas: ['Zeroth to third laws', 'Entropy', 'Heat engines and Carnot limit', 'Free energy', 'Heat transport'],
    equations: [{ tex: 'dU=\\delta Q-\\delta W', label: 'First law' }, { tex: 'dS\\ge \\delta Q/T', label: 'Second law' }, { tex: '\\partial_t T=\\alpha\\nabla^2 T', label: 'Heat equation' }],
    links: ['statistical-mechanics', 'chemical-physics', 'atmospheric-physics'],
  },
  {
    id: 'statistical-mechanics', name: 'Statistical mechanics', family: 'heat', scale: [-9, 0],
    summary: 'Temperature, pressure and entropy explained from the statistics of microscopic states; phase transitions and critical phenomena.',
    ideas: ['Boltzmann distribution', 'Partition function', 'Equipartition', 'Phase transitions', 'Critical exponents'],
    equations: [{ tex: 'S=k_B\\ln\\Omega', label: 'Boltzmann entropy' }, { tex: 'p_i=\\frac{e^{-E_i/k_BT}}{Z}', label: 'Boltzmann distribution' }],
    links: ['thermodynamics', 'condensed-matter', 'complex-systems', 'magnetism', 'quantum-mechanics'],
  },

  // ---------- quantum ----------
  {
    id: 'quantum-mechanics', name: 'Quantum mechanics', family: 'quantum', scale: [-15, -6],
    summary: 'The physics of amplitudes: states evolve by the Schrödinger equation, observables are operators, and measurement outcomes are probabilistic.',
    ideas: ['Wavefunction and Born rule', 'Superposition', 'Uncertainty', 'Tunnelling', 'Quantised energy levels'],
    equations: [{ tex: 'i\\hbar\\,\\partial_t\\psi=\\left(-\\frac{\\hbar^2}{2m}\\nabla^2+V\\right)\\psi', label: 'Schrödinger equation' }, { tex: '\\Delta x\\,\\Delta p\\ge \\hbar/2', label: 'Uncertainty relation' }],
    links: ['atomic-physics', 'quantum-information', 'quantum-field-theory', 'solid-state', 'analytical-mechanics'],
  },
  {
    id: 'atomic-physics', name: 'Atomic physics', family: 'quantum', scale: [-11, -9],
    summary: 'Structure of atoms: electron orbitals, energy levels, spectra, fine structure and how atoms absorb and emit light.',
    ideas: ['Hydrogen atom', 'Quantum numbers', 'Spectral series', 'Fine and hyperfine structure', 'Selection rules'],
    equations: [{ tex: 'E_n=-\\frac{13.6\\ \\text{eV}}{n^2}', label: 'Hydrogen energy levels' }, { tex: '\\frac1\\lambda=R_\\infty\\left(\\frac1{n_1^2}-\\frac1{n_2^2}\\right)', label: 'Rydberg formula' }],
    links: ['quantum-mechanics', 'molecular-physics', 'quantum-optics', 'cold-atoms', 'laser-physics'],
  },
  {
    id: 'molecular-physics', name: 'Molecular physics', family: 'quantum', scale: [-10.5, -8],
    summary: 'Molecules as quantum systems: bonding, vibrational and rotational levels, and the spectra that identify them across the universe.',
    ideas: ['Born–Oppenheimer approximation', 'Vibrational levels', 'Rotational spectra', 'Chemical bonding', 'Raman scattering'],
    equations: [{ tex: 'E_{v}=\\hbar\\omega\\left(v+\\tfrac12\\right)', label: 'Harmonic vibration' }, { tex: 'E_J=\\frac{\\hbar^2}{2I}J(J+1)', label: 'Rigid rotor' }],
    links: ['atomic-physics', 'chemical-physics', 'quantum-mechanics'],
  },
  {
    id: 'cold-atoms', name: 'Ultracold atoms', family: 'quantum', scale: [-8, -4],
    summary: 'Atoms cooled to nanokelvin by lasers and evaporation: Bose–Einstein condensates, optical lattices and quantum simulation.',
    ideas: ['Laser cooling', 'Bose–Einstein condensation', 'Optical lattices', 'Feshbach resonances', 'Quantum simulation'],
    equations: [{ tex: 'T_c\\approx\\frac{2\\pi\\hbar^2}{m k_B}\\left(\\frac{n}{\\zeta(3/2)}\\right)^{2/3}', label: 'Ideal-gas BEC temperature' }],
    links: ['atomic-physics', 'condensed-matter', 'quantum-information', 'low-temperature'],
  },
  {
    id: 'quantum-information', name: 'Quantum information and computing', family: 'quantum', scale: [-9, -2],
    summary: 'Quantum states as a resource: qubits, gates, entanglement, error correction, quantum communication and sensing.',
    ideas: ['Qubits and the Bloch sphere', 'Unitary gates', 'Entanglement', 'Measurement', 'Error correction'],
    equations: [{ tex: '|\\psi\\rangle=\\cos\\tfrac\\theta2|0\\rangle+e^{i\\varphi}\\sin\\tfrac\\theta2|1\\rangle', label: 'A single qubit' }, { tex: '|\\Phi^+\\rangle=\\tfrac1{\\sqrt2}(|00\\rangle+|11\\rangle)', label: 'A Bell state' }],
    links: ['quantum-mechanics', 'quantum-optics', 'superconductivity', 'cold-atoms'],
  },
  {
    id: 'quantum-field-theory', name: 'Quantum field theory', family: 'quantum', scale: [-19, -14],
    summary: 'The framework that combines quantum mechanics with special relativity: particles as excitations of fields, interactions as exchanges.',
    ideas: ['Fields and quanta', 'Feynman diagrams', 'Gauge symmetry', 'Renormalisation', 'Vacuum fluctuations'],
    equations: [{ tex: '\\mathcal L_\\text{QED}=\\bar\\psi(i\\gamma^\\mu D_\\mu-m)\\psi-\\tfrac14F_{\\mu\\nu}F^{\\mu\\nu}', label: 'Quantum electrodynamics' }],
    links: ['particle-physics', 'quantum-mechanics', 'special-relativity', 'condensed-matter', 'mathematical-physics'],
  },

  // ---------- matter ----------
  {
    id: 'condensed-matter', name: 'Condensed matter', family: 'matter', scale: [-10, 0],
    summary: 'The largest field of physics: how vast numbers of interacting particles organise into solids, liquids, magnets, superconductors and new phases.',
    ideas: ['Emergent order', 'Broken symmetry', 'Quasiparticles', 'Phases and transitions', 'Collective excitations'],
    equations: [{ tex: 'H=\\sum_i\\frac{p_i^2}{2m}+\\frac12\\sum_{i\\ne j}V(\\mathbf r_i-\\mathbf r_j)', label: 'The many body problem' }],
    links: ['solid-state', 'soft-matter', 'statistical-mechanics', 'superconductivity', 'magnetism', 'topological-matter'],
  },
  {
    id: 'solid-state', name: 'Solid-state physics', family: 'matter', scale: [-10, -2],
    summary: 'Crystals and their electrons and vibrations: band theory, phonons, conductivity and the origin of metals, insulators and semiconductors.',
    ideas: ['Crystal lattices', 'Bloch’s theorem', 'Band structure', 'Phonons', 'Fermi surface'],
    equations: [{ tex: '\\psi_{\\mathbf k}(\\mathbf r)=e^{i\\mathbf k\\cdot\\mathbf r}u_{\\mathbf k}(\\mathbf r)', label: 'Bloch’s theorem' }, { tex: '\\omega(k)=2\\sqrt{K/m}\\,|\\sin(ka/2)|', label: 'Phonons of a 1D chain' }],
    links: ['condensed-matter', 'semiconductor-physics', 'crystallography', 'materials-physics'],
  },
  {
    id: 'semiconductor-physics', name: 'Semiconductor physics', family: 'matter', scale: [-9, -2],
    summary: 'Materials with a modest band gap, whose conductivity can be controlled by doping, light and fields: the basis of transistors, LEDs and solar cells.',
    ideas: ['Band gap', 'Electrons and holes', 'Doping', 'p–n junction', 'Optical absorption'],
    equations: [{ tex: 'n_i=\\sqrt{N_cN_v}\\,e^{-E_g/2k_BT}', label: 'Intrinsic carrier density' }, { tex: 'I=I_0\\left(e^{qV/k_BT}-1\\right)', label: 'Ideal diode' }],
    links: ['solid-state', 'circuits', 'photonics', 'nanophysics'],
  },
  {
    id: 'materials-physics', name: 'Materials physics', family: 'matter', scale: [-9, 1],
    summary: 'How composition, structure and defects set a material’s mechanical, electronic, optical and thermal properties.',
    ideas: ['Structure–property relations', 'Defects and dislocations', 'Thin films', 'Phase diagrams', 'Composites'],
    equations: [{ tex: '\\sigma_y=\\sigma_0+k\\,d^{-1/2}', label: 'Hall–Petch relation' }],
    links: ['solid-state', 'continuum-mechanics', 'nanophysics', 'surface-physics'],
  },
  {
    id: 'nanophysics', name: 'Nanophysics', family: 'matter', scale: [-9, -7],
    summary: 'Physics at a few nanometres, where quantum confinement, surfaces and single molecules change how matter behaves.',
    ideas: ['Quantum confinement', 'Quantum dots', 'Plasmonics', 'Single-molecule devices', 'Scanning probes'],
    equations: [{ tex: 'E_n=\\frac{n^2\\pi^2\\hbar^2}{2mL^2}', label: 'Particle in a box' }],
    links: ['semiconductor-physics', 'mesoscopic-physics', 'surface-physics', 'photonics'],
  },
  {
    id: 'mesoscopic-physics', name: 'Mesoscopic physics', family: 'matter', scale: [-8, -5],
    summary: 'Systems between atoms and bulk, small enough for electron phase coherence to matter: quantised conductance, Coulomb blockade, interference in metals.',
    ideas: ['Phase coherence', 'Quantised conductance', 'Coulomb blockade', 'Aharonov–Bohm effect'],
    equations: [{ tex: 'G=\\frac{2e^2}{h}\\sum_n T_n', label: 'Landauer formula' }],
    links: ['nanophysics', 'condensed-matter', 'quantum-information'],
  },
  {
    id: 'crystallography', name: 'Crystallography and diffraction', family: 'matter', scale: [-10.5, -8.5],
    summary: 'Determining the arrangement of atoms from the diffraction of X-rays, electrons and neutrons.',
    ideas: ['Lattices and unit cells', 'Reciprocal lattice', 'Bragg’s law', 'Structure factor', 'Symmetry groups'],
    equations: [{ tex: '2d\\sin\\theta=n\\lambda', label: 'Bragg’s law' }],
    links: ['solid-state', 'optics', 'materials-physics', 'biophysics'],
  },
  {
    id: 'soft-matter', name: 'Soft matter', family: 'matter', scale: [-9, -3],
    summary: 'Polymers, colloids, gels, foams and liquid crystals: materials shaped by thermal energy, entropy and weak interactions.',
    ideas: ['Entropic elasticity', 'Brownian motion', 'Self-assembly', 'Liquid crystals', 'Viscoelasticity'],
    equations: [{ tex: 'D=\\frac{k_BT}{6\\pi\\eta a}', label: 'Stokes–Einstein relation' }, { tex: '\\langle R^2\\rangle=N b^2', label: 'Ideal polymer size' }],
    links: ['condensed-matter', 'biophysics', 'statistical-mechanics', 'granular-physics'],
  },
  {
    id: 'surface-physics', name: 'Surface and interface physics', family: 'matter', scale: [-10, -6],
    summary: 'What happens at boundaries between materials: adsorption, catalysis, surface states, wetting and friction.',
    ideas: ['Surface energy', 'Work function', 'Adsorption', 'Wetting', 'Surface reconstruction'],
    equations: [{ tex: '\\gamma_{sv}=\\gamma_{sl}+\\gamma_{lv}\\cos\\theta', label: 'Young’s equation' }],
    links: ['materials-physics', 'nanophysics', 'chemical-physics', 'semiconductor-physics'],
  },
  {
    id: 'magnetism', name: 'Magnetism and spin', family: 'matter', scale: [-10, 0],
    summary: 'Magnetic order from electron spin and exchange: ferromagnets, antiferromagnets, domains, spin waves and spintronics.',
    ideas: ['Exchange interaction', 'Curie temperature', 'Domains and hysteresis', 'Spin waves', 'Spintronics'],
    equations: [{ tex: 'H=-J\\sum_{\\langle ij\\rangle}s_is_j-h\\sum_i s_i', label: 'Ising model' }, { tex: 'k_BT_c=\\frac{2J}{\\ln(1+\\sqrt2)}', label: 'Onsager, square lattice' }],
    links: ['condensed-matter', 'statistical-mechanics', 'electromagnetism', 'quantum-information'],
  },
  {
    id: 'superconductivity', name: 'Superconductivity', family: 'matter', scale: [-9, 0],
    summary: 'Materials that carry current with zero resistance and expel magnetic fields below a critical temperature.',
    ideas: ['Zero resistance', 'Meissner effect', 'Cooper pairs', 'Energy gap', 'Josephson effect'],
    equations: [{ tex: '\\Delta(0)\\approx1.764\\,k_BT_c', label: 'BCS gap at zero temperature' }, { tex: 'I=I_c\\sin\\varphi', label: 'DC Josephson relation' }],
    links: ['condensed-matter', 'low-temperature', 'quantum-information', 'magnetism'],
    frontier: 'A complete theory of high-temperature cuprate superconductivity is still an open problem.',
  },
  {
    id: 'low-temperature', name: 'Low-temperature physics', family: 'matter', scale: [-9, 0],
    summary: 'Matter near absolute zero, where quantum effects become macroscopic: superfluid helium, quantum fluids and cryogenic techniques.',
    ideas: ['Superfluidity', 'Third law', 'Quantum fluids', 'Dilution refrigeration'],
    equations: [{ tex: 'T_\\lambda\\approx2.17\\ \\text{K}', label: 'Lambda point of helium-4' }],
    links: ['superconductivity', 'cold-atoms', 'condensed-matter', 'thermodynamics'],
  },
  {
    id: 'topological-matter', name: 'Topological matter', family: 'matter', scale: [-9, -4],
    summary: 'Phases classified by topology rather than symmetry: quantum Hall states, topological insulators and protected edge modes.',
    ideas: ['Berry phase', 'Chern number', 'Edge states', 'Quantum Hall effect', 'Topological insulators'],
    equations: [{ tex: '\\sigma_{xy}=\\nu\\,\\frac{e^2}{h}', label: 'Quantised Hall conductance' }],
    links: ['condensed-matter', 'mathematical-physics', 'quantum-information', 'solid-state'],
  },

  // ---------- nuclei and particles ----------
  {
    id: 'nuclear-physics', name: 'Nuclear physics', family: 'nuclei', scale: [-15.5, -14],
    summary: 'Structure and reactions of atomic nuclei: binding, radioactive decay, fission, fusion and the origin of the elements.',
    ideas: ['Binding energy', 'Radioactive decay', 'Half-life', 'Fission and fusion', 'Nucleosynthesis'],
    equations: [{ tex: 'N(t)=N_0\\,e^{-t/\\tau},\\quad t_{1/2}=\\tau\\ln2', label: 'Decay law' }, { tex: 'E=\\Delta m\\,c^2', label: 'Mass–energy' }],
    links: ['particle-physics', 'medical-physics', 'astrophysics', 'plasma-physics'],
  },
  {
    id: 'particle-physics', name: 'Particle physics', family: 'nuclei', scale: [-19, -15],
    summary: 'The fundamental constituents of matter and their interactions: quarks, leptons, gauge bosons and the Higgs field of the Standard Model.',
    ideas: ['Standard Model', 'Quarks and leptons', 'Gauge bosons', 'Higgs mechanism', 'Neutrino oscillation'],
    equations: [{ tex: 'E^2=(pc)^2+(mc^2)^2', label: 'Energy–momentum relation' }, { tex: 'SU(3)_C\\times SU(2)_L\\times U(1)_Y', label: 'Gauge group of the Standard Model' }],
    links: ['quantum-field-theory', 'nuclear-physics', 'accelerator-physics', 'cosmology', 'astroparticle-physics'],
    frontier: 'Dark matter, neutrino masses and the matter–antimatter asymmetry are not explained by the Standard Model.',
  },
  {
    id: 'accelerator-physics', name: 'Accelerator physics', family: 'nuclei', scale: [-6, 4],
    summary: 'How to accelerate, steer and focus beams of charged particles: synchrotrons, linacs, beam optics and radiation.',
    ideas: ['Beam optics', 'Synchrotron radiation', 'Betatron oscillation', 'Luminosity', 'RF acceleration'],
    equations: [{ tex: 'p=qB\\rho', label: 'Magnetic rigidity' }],
    links: ['particle-physics', 'electromagnetism', 'medical-physics', 'plasma-physics'],
  },
  {
    id: 'astroparticle-physics', name: 'Astroparticle physics', family: 'nuclei', scale: [-18, 26],
    summary: 'Particles from the cosmos: cosmic rays, astrophysical neutrinos, gamma rays and the search for dark matter.',
    ideas: ['Cosmic rays', 'Neutrino astronomy', 'Dark matter searches', 'Air showers'],
    equations: [{ tex: '\\frac{dN}{dE}\\propto E^{-\\gamma},\\ \\gamma\\approx2.7', label: 'Cosmic-ray spectrum (below the knee)' }],
    links: ['particle-physics', 'astrophysics', 'cosmology'],
  },

  // ---------- cosmos ----------
  {
    id: 'special-relativity', name: 'Special relativity', family: 'cosmos', scale: [-15, 10],
    summary: 'Space and time as one spacetime with an invariant speed of light: time dilation, length contraction and relativity of simultaneity.',
    ideas: ['Invariance of c', 'Lorentz transformation', 'Time dilation', 'Relativity of simultaneity', 'Mass–energy'],
    equations: [{ tex: "t'=\\gamma\\left(t-\\frac{vx}{c^2}\\right),\\ x'=\\gamma(x-vt)", label: 'Lorentz transformation' }, { tex: '\\gamma=\\frac1{\\sqrt{1-v^2/c^2}}', label: 'Lorentz factor' }],
    links: ['general-relativity', 'electromagnetism', 'particle-physics', 'classical-mechanics'],
  },
  {
    id: 'general-relativity', name: 'General relativity', family: 'cosmos', scale: [3, 26],
    summary: 'Gravity as the curvature of spacetime: orbits, light bending, black holes, gravitational waves and the expansion of the universe.',
    ideas: ['Equivalence principle', 'Curvature', 'Geodesics', 'Black holes', 'Gravitational waves'],
    equations: [{ tex: 'G_{\\mu\\nu}+\\Lambda g_{\\mu\\nu}=\\frac{8\\pi G}{c^4}T_{\\mu\\nu}', label: 'Einstein field equations' }, { tex: 'r_s=\\frac{2GM}{c^2}', label: 'Schwarzschild radius' }],
    links: ['special-relativity', 'astrophysics', 'cosmology', 'gravitational-waves', 'quantum-gravity'],
  },
  {
    id: 'gravitational-waves', name: 'Gravitational-wave astronomy', family: 'cosmos', scale: [5, 17],
    summary: 'Observing ripples in spacetime from merging black holes and neutron stars with laser interferometers.',
    ideas: ['Quadrupole radiation', 'Chirp signals', 'Interferometric detection', 'Strain'],
    equations: [{ tex: '\\mathcal M=\\frac{(m_1m_2)^{3/5}}{(m_1+m_2)^{1/5}}', label: 'Chirp mass' }],
    links: ['general-relativity', 'astrophysics', 'optics'],
  },
  {
    id: 'astrophysics', name: 'Astrophysics', family: 'cosmos', scale: [6, 21],
    summary: 'Stars, galaxies and compact objects explained by physics: stellar structure, radiation, orbits, accretion and explosions.',
    ideas: ['Stellar structure', 'Blackbody radiation', 'Orbits and Kepler’s laws', 'Accretion', 'Compact objects'],
    equations: [{ tex: 'L=4\\pi R^2\\sigma T^4', label: 'Stefan–Boltzmann luminosity' }, { tex: 'T^2=\\frac{4\\pi^2}{G(M+m)}a^3', label: 'Kepler’s third law' }],
    links: ['general-relativity', 'cosmology', 'nuclear-physics', 'plasma-physics', 'planetary-science'],
  },
  {
    id: 'cosmology', name: 'Cosmology', family: 'cosmos', scale: [22, 26.5],
    summary: 'The universe as a whole: its expansion, its age, the cosmic microwave background and the growth of structure.',
    ideas: ['Hubble expansion', 'Friedmann equations', 'Cosmic microwave background', 'Dark matter and dark energy', 'Inflation'],
    equations: [{ tex: 'H^2=H_0^2\\left(\\Omega_r a^{-4}+\\Omega_m a^{-3}+\\Omega_k a^{-2}+\\Omega_\\Lambda\\right)', label: 'Friedmann equation' }],
    links: ['general-relativity', 'astrophysics', 'particle-physics'],
    frontier: 'The nature of dark matter and dark energy, and the tension between local and early-universe measurements of H₀, are open.',
  },
  {
    id: 'planetary-science', name: 'Planetary physics', family: 'cosmos', scale: [3, 13],
    summary: 'Physics of planets, moons and small bodies: orbital dynamics, interiors, atmospheres and tides.',
    ideas: ['Orbital resonances', 'Tides', 'Planetary interiors', 'Atmospheric escape'],
    equations: [{ tex: 'r_H\\approx a\\left(\\frac{m}{3M}\\right)^{1/3}', label: 'Hill radius' }],
    links: ['astrophysics', 'geophysics', 'classical-mechanics', 'atmospheric-physics'],
  },
  {
    id: 'space-physics', name: 'Space and solar physics', family: 'cosmos', scale: [5, 13],
    summary: 'The Sun, the solar wind and planetary magnetospheres: space weather, aurorae and radiation belts.',
    ideas: ['Solar wind', 'Magnetospheres', 'Radiation belts', 'Magnetic reconnection', 'Space weather'],
    equations: [{ tex: 'P_B=\\frac{B^2}{2\\mu_0}', label: 'Magnetic pressure' }],
    links: ['plasma-physics', 'astrophysics', 'geophysics'],
  },
  {
    id: 'quantum-gravity', name: 'Quantum gravity', family: 'cosmos', scale: [-35, -33],
    summary: 'Attempts to reconcile general relativity with quantum theory near the Planck scale. No candidate theory is experimentally confirmed.',
    ideas: ['Planck scale', 'Black hole entropy', 'Hawking radiation', 'String theory and loop quantum gravity (candidates)'],
    equations: [{ tex: '\\ell_P=\\sqrt{\\frac{\\hbar G}{c^3}}\\approx1.6\\times10^{-35}\\ \\text{m}', label: 'Planck length' }, { tex: 'S_{BH}=\\frac{k_Bc^3A}{4G\\hbar}', label: 'Bekenstein–Hawking entropy' }],
    links: ['general-relativity', 'quantum-field-theory', 'mathematical-physics'],
    frontier: 'Open. Everything in this region is theory awaiting experimental test.',
  },

  // ---------- earth, life, medicine ----------
  {
    id: 'geophysics', name: 'Geophysics', family: 'earthlife', scale: [0, 7],
    summary: 'Physics of the solid Earth: seismic waves, the interior, gravity and magnetic fields, plate motion and earthquakes.',
    ideas: ['Seismic P and S waves', 'Earth structure', 'Geomagnetism', 'Plate tectonics', 'Gravity anomalies'],
    equations: [{ tex: 'v_P=\\sqrt{\\frac{K+\\tfrac43\\mu}{\\rho}},\\ v_S=\\sqrt{\\frac{\\mu}{\\rho}}', label: 'Seismic wave speeds' }],
    links: ['continuum-mechanics', 'acoustics', 'oceanography', 'planetary-science'],
  },
  {
    id: 'atmospheric-physics', name: 'Atmospheric physics', family: 'earthlife', scale: [-6, 7],
    summary: 'The physics of air: radiation balance, convection, clouds, winds and the dynamics that make weather and climate.',
    ideas: ['Radiative balance', 'Greenhouse effect', 'Convection', 'Coriolis force', 'Predictability'],
    equations: [{ tex: '\\sigma T_e^4=\\frac{(1-\\alpha)S_0}{4}', label: 'Planetary energy balance' }, { tex: 'p(z)=p_0e^{-z/H}', label: 'Isothermal barometric law' }],
    links: ['fluid-dynamics', 'thermodynamics', 'nonlinear-dynamics', 'oceanography'],
  },
  {
    id: 'oceanography', name: 'Physical oceanography', family: 'earthlife', scale: [-3, 7],
    summary: 'Motion of the oceans: waves, tides, currents, mixing and the ocean’s role in carrying heat around the planet.',
    ideas: ['Surface waves', 'Tides', 'Geostrophic currents', 'Thermohaline circulation'],
    equations: [{ tex: '\\omega^2=gk\\tanh(kh)', label: 'Surface gravity wave dispersion' }],
    links: ['fluid-dynamics', 'atmospheric-physics', 'geophysics'],
  },
  {
    id: 'biophysics', name: 'Biophysics', family: 'earthlife', scale: [-9, -1],
    summary: 'Living systems understood through physics: molecular motors, membranes, pattern formation, neural signals and collective behaviour.',
    ideas: ['Diffusion in cells', 'Molecular motors', 'Membranes', 'Pattern formation', 'Nerve impulses'],
    equations: [{ tex: '\\langle x^2\\rangle=2Dt', label: 'Diffusion in one dimension' }, { tex: 'C_m\\dot V=-\\sum_k g_k(V-E_k)+I', label: 'Membrane equation' }],
    links: ['soft-matter', 'complex-systems', 'medical-physics', 'statistical-mechanics'],
  },
  {
    id: 'medical-physics', name: 'Medical physics', family: 'earthlife', scale: [-4, 0.5],
    summary: 'Physics in medicine: imaging (X-ray, CT, MRI, ultrasound, PET), radiation therapy and dosimetry.',
    ideas: ['Attenuation', 'Tomographic reconstruction', 'Nuclear magnetic resonance', 'Ultrasound', 'Dose'],
    equations: [{ tex: 'I=I_0\\exp\\left(-\\int\\mu\\,ds\\right)', label: 'Beer–Lambert attenuation' }, { tex: '\\omega_L=\\gamma B_0', label: 'Larmor frequency (MRI)' }],
    links: ['nuclear-physics', 'acoustics', 'biophysics', 'accelerator-physics'],
  },
  {
    id: 'chemical-physics', name: 'Chemical physics', family: 'earthlife', scale: [-10.5, -7],
    summary: 'Physical principles of chemistry: reaction dynamics, potential energy surfaces, kinetics, spectroscopy and reaction–diffusion.',
    ideas: ['Potential energy surfaces', 'Reaction rates', 'Arrhenius law', 'Spectroscopy', 'Reaction–diffusion'],
    equations: [{ tex: 'k=A\\,e^{-E_a/k_BT}', label: 'Arrhenius law' }],
    links: ['molecular-physics', 'thermodynamics', 'complex-systems', 'surface-physics'],
  },

  // ---------- lenses ----------
  {
    id: 'computational-physics', name: 'Computational physics', family: 'lens', scale: null,
    summary: 'Solving physical models numerically: discretisation, integrators, stability, error and the honest reporting of all three.',
    ideas: ['Finite differences', 'Symplectic integrators', 'Monte Carlo', 'Spectral methods', 'Stability and convergence'],
    equations: [{ tex: 'c\\,\\frac{\\Delta t}{\\Delta x}\\le\\frac1{\\sqrt d}', label: 'CFL condition for the explicit wave equation in d dimensions' }],
    links: ['mathematical-physics', 'theoretical-physics', 'experimental-physics'],
  },
  {
    id: 'mathematical-physics', name: 'Mathematical physics', family: 'lens', scale: null,
    summary: 'The mathematical structures physics runs on: differential equations, symmetry groups, geometry, operators and special functions.',
    ideas: ['Differential equations', 'Group theory', 'Fourier analysis', 'Differential geometry', 'Hilbert spaces'],
    equations: [{ tex: '\\hat f(k)=\\int f(x)\\,e^{-ikx}dx', label: 'Fourier transform' }],
    links: ['theoretical-physics', 'computational-physics', 'analytical-mechanics'],
  },
  {
    id: 'theoretical-physics', name: 'Theoretical physics', family: 'lens', scale: null,
    summary: 'Building and testing models of nature with mathematics: from approximations that work to principles that unify.',
    ideas: ['Models and approximations', 'Limiting cases', 'Dimensional analysis', 'Symmetry', 'Effective theories'],
    equations: [{ tex: 'T\\propto\\sqrt{L/g}', label: 'Dimensional analysis of a pendulum' }],
    links: ['mathematical-physics', 'computational-physics', 'experimental-physics'],
  },
  {
    id: 'experimental-physics', name: 'Experimental physics', family: 'lens', scale: null,
    summary: 'Designing measurements that can show a model is wrong: instruments, calibration, noise, uncertainty and reproducibility.',
    ideas: ['Measurement and uncertainty', 'Calibration', 'Signal and noise', 'Controls', 'Reproducibility'],
    equations: [{ tex: '\\sigma_f^2=\\sum_i\\left(\\frac{\\partial f}{\\partial x_i}\\right)^2\\sigma_i^2', label: 'Propagation of uncorrelated uncertainty' }],
    links: ['metrology', 'theoretical-physics', 'applied-physics'],
  },
  {
    id: 'applied-physics', name: 'Applied physics', family: 'lens', scale: null,
    summary: 'Physics turned into devices and technology: sensors, energy systems, electronics, imaging and instrumentation.',
    ideas: ['Devices', 'Sensors', 'Energy conversion', 'Instrumentation'],
    equations: [{ tex: '\\eta\\le1-\\frac{T_c}{T_h}', label: 'Carnot efficiency limit' }],
    links: ['experimental-physics', 'circuits', 'semiconductor-physics', 'photonics'],
  },
  {
    id: 'metrology', name: 'Metrology', family: 'lens', scale: null,
    summary: 'The science of measurement itself: the SI units, fixed fundamental constants, standards, and how uncertainty is stated.',
    ideas: ['SI units', 'Defining constants', 'Traceability', 'Uncertainty budgets', 'Atomic clocks'],
    equations: [{ tex: '\\Delta\\nu_{\\text{Cs}}=9\\,192\\,631\\,770\\ \\text{Hz}', label: 'Definition of the second' }, { tex: 'h=6.626\\,070\\,15\\times10^{-34}\\ \\text{J s}', label: 'Exact by definition since 2019' }],
    links: ['experimental-physics', 'atomic-physics', 'quantum-optics'],
  },
];

export const BRANCH_BY_ID: Record<string, Branch> = Object.fromEntries(BRANCHES.map((b) => [b.id, b]));
export const FAMILY_BY_ID: Record<string, Family> = Object.fromEntries(FAMILIES.map((f) => [f.id, f]));
