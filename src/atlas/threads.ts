// Threads: ideas that recur across branches. Each links studies where the same physics
// appears in a different setting, so a visitor can follow one idea across the map.

export interface Thread {
  id: string;
  name: string;
  idea: string;
  tex?: string;
  stops: { study: string; note: string }[];
}

export const THREADS: Thread[] = [
  {
    id: 'superposition', name: 'Superposition',
    idea: 'In a linear system, solutions add. Two waves pass through each other and the field at every point is their sum, which is why interference exists at all.',
    tex: '\\mathcal L[a u_1+b u_2]=a\\,\\mathcal L[u_1]+b\\,\\mathcal L[u_2]',
    stops: [
      { study: 'ripple-tank', note: 'water waves from two sources add point by point' },
      { study: 'diffraction', note: 'light from many slits adds as amplitudes, not intensities' },
      { study: 'thin-film', note: 'two reflections interfere and choose a colour' },
      { study: 'maxwell', note: 'electromagnetic waves superpose in free space' },
      { study: 'drum', note: 'any vibration of a drum is a sum of its modes' },
      { study: 'quantum-slits', note: 'one particle’s amplitude goes through both slits' },
      { study: 'qubits', note: 'a qubit is a superposition of 0 and 1' },
      { study: 'electric-field', note: 'fields of separate charges add as vectors' },
    ],
  },
  {
    id: 'oscillator', name: 'The harmonic oscillator',
    idea: 'Near any stable equilibrium the restoring force is proportional to displacement. The same equation describes springs, circuits, molecules, phonons and light in a cavity.',
    tex: '\\ddot x+2\\gamma\\dot x+\\omega_0^2x=f(t)',
    stops: [
      { study: 'resonance', note: 'a driven damped mass on a spring' },
      { study: 'normal-modes', note: 'coupled oscillators share energy through modes' },
      { study: 'bands', note: 'coupled atoms turn levels into bands' },
      { study: 'laser', note: 'relaxation oscillations of a laser are a damped oscillator' },
      { study: 'drum', note: 'each drum mode is an oscillator of its own' },
    ],
  },
  {
    id: 'chaos', name: 'Sensitivity and chaos',
    idea: 'Deterministic laws can still make long-range prediction impossible: tiny differences grow exponentially until they are as large as the system.',
    tex: '|\\delta(t)|\\sim|\\delta_0|\\,e^{\\lambda t}',
    stops: [
      { study: 'double-pendulum', note: 'two pendulums that start a millionth of a radian apart' },
      { study: 'lorenz', note: 'the butterfly attractor of a convection model' },
      { study: 'orbits', note: 'three bodies, one tiny nudge' },
    ],
  },
  {
    id: 'conservation', name: 'Conservation laws',
    idea: 'Every continuous symmetry implies a conserved quantity (Noether). Checking that energy or momentum stays constant is also the best test of a numerical method.',
    tex: '\\frac{dE}{dt}=0\\ \\text{(time symmetry)},\\quad \\frac{d\\mathbf L}{dt}=0\\ \\text{(rotation symmetry)}',
    stops: [
      { study: 'orbits', note: 'energy and angular momentum of a gravitating system' },
      { study: 'charged-particle', note: 'a magnetic field does no work' },
      { study: 'double-pendulum', note: 'energy drift exposes numerical error' },
      { study: 'gas', note: 'collisions conserve energy and momentum' },
      { study: 'heat', note: 'insulated walls conserve heat' },
      { study: 'wavepacket', note: 'unitarity conserves probability' },
    ],
  },
  {
    id: 'entropy', name: 'Entropy and equilibrium',
    idea: 'Isolated systems drift toward macrostates with the most microstates. Temperature, pressure and order all emerge from counting.',
    tex: 'S=k_B\\ln\\Omega',
    stops: [
      { study: 'gas', note: 'speeds relax to the Maxwell–Boltzmann distribution' },
      { study: 'ising', note: 'order versus entropy decides the magnet' },
      { study: 'heat', note: 'temperature differences smooth out' },
      { study: 'decay', note: 'random events, exact statistics' },
    ],
  },
  {
    id: 'fields', name: 'Fields and potentials',
    idea: 'A force field is the negative gradient of a potential. The field tells you the push; the potential tells you the energy.',
    tex: '\\mathbf E=-\\nabla\\phi',
    stops: [
      { study: 'electric-field', note: 'charges, field lines and equipotentials' },
      { study: 'orbits', note: 'gravity as a potential well' },
      { study: 'wavepacket', note: 'a potential barrier for a quantum particle' },
      { study: 'black-hole', note: 'when the potential becomes geometry' },
    ],
  },
  {
    id: 'phase-transitions', name: 'Order and phase transitions',
    idea: 'Below a critical point, many particles pick a common state and a symmetry breaks. Near the critical point, fluctuations appear at every scale.',
    tex: 'm\\propto(T_c-T)^{\\beta}',
    stops: [
      { study: 'ising', note: 'spontaneous magnetisation below Tc' },
      { study: 'gas', note: 'a Lennard-Jones fluid freezes into a crystal' },
      { study: 'kuramoto', note: 'oscillators lock above a critical coupling' },
    ],
  },
  {
    id: 'light-spectrum', name: 'Light and spectra',
    idea: 'Colour is a measurement of wavelength by the eye. Spectra fingerprint atoms, temperatures and the expansion of the universe.',
    tex: 'E=h\\nu=\\frac{hc}{\\lambda}',
    stops: [
      { study: 'blackbody', note: 'the colour of a hot object follows Planck' },
      { study: 'hydrogen', note: 'discrete lines from discrete levels' },
      { study: 'diffraction', note: 'a grating sorts white light by wavelength' },
      { study: 'thin-film', note: 'a soap film subtracts colours by interference' },
      { study: 'black-hole', note: 'Doppler and gravitational shifts recolour a disk' },
    ],
  },
  {
    id: 'diffusion', name: 'Diffusion and randomness',
    idea: 'Random microscopic motion produces smooth, predictable spreading. The same equation governs heat, molecules and chemical patterns.',
    tex: '\\partial_t u=D\\nabla^2u',
    stops: [
      { study: 'heat', note: 'heat flows down temperature gradients' },
      { study: 'turing', note: 'diffusion plus reaction makes stripes and spots' },
      { study: 'gas', note: 'molecules random walk between collisions' },
      { study: 'decay', note: 'chance at the level of one nucleus' },
    ],
  },
  {
    id: 'emergence', name: 'Emergence and self-organisation',
    idea: 'Simple local rules can produce global order nobody designed: stripes, synchrony, magnetisation.',
    stops: [
      { study: 'turing', note: 'two chemicals paint a leopard' },
      { study: 'kuramoto', note: 'fireflies fall into step' },
      { study: 'ising', note: 'neighbours agree into domains' },
      { study: 'fluid', note: 'vortices organise a flow' },
    ],
  },
  {
    id: 'spacetime', name: 'Space and time',
    idea: 'Time and distance depend on the observer, but the spacetime interval does not. Mass bends that geometry.',
    tex: 'ds^2=-c^2dt^2+dx^2+dy^2+dz^2',
    stops: [
      { study: 'relativity', note: 'simultaneity is relative' },
      { study: 'black-hole', note: 'light orbits a black hole at 1.5 r_s' },
      { study: 'cosmology', note: 'space itself expands' },
    ],
  },
  {
    id: 'dispersion', name: 'Dispersion',
    idea: 'When wave speed depends on wavelength, packets spread and media sort frequencies. The dispersion relation ω(k) holds the physics.',
    tex: 'v_g=\\frac{d\\omega}{dk}',
    stops: [
      { study: 'wavepacket', note: 'a free quantum packet spreads with time' },
      { study: 'normal-modes', note: 'a chain of masses has ω = 2√(K/m)|sin(ka/2)|' },
      { study: 'bands', note: 'electrons in a crystal: allowed and forbidden energies' },
      { study: 'maxwell', note: 'a numerical grid is slightly dispersive too' },
    ],
  },
];

export const THREAD_BY_ID: Record<string, Thread> = Object.fromEntries(THREADS.map((t) => [t.id, t]));
