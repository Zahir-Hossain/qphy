# QPhy: validation results

Unit tests (Vitest, Node v22.23.4), run 2026-11-03 13:58 UTC: **99 passed, 0 failed, 0 skipped**, of 99.

### classical.test.ts

| Result | Test | Time |
|---|---|---|
| pass | wave equation (ripple tank) › conserves the discrete energy of a free pulse in a closed tank to 1e-10 | 566 ms |
| pass | wave equation (ripple tank) › absorbs a pulse in the sponge: less than 1 % of the energy returns | 1371 ms |
| pass | wave equation (ripple tank) › drives the probe at the source frequency | 773 ms |
| pass | wave equation (ripple tank) › two coherent sources: far-field nodal direction is quieter than the antinodal one | 7455 ms |
| pass | Fraunhofer diffraction › single-slit zeros at a sinθ = mλ | 0 ms |
| pass | Fraunhofer diffraction › grating maxima at d sinθ = mλ with height N² × envelope | 0 ms |
| pass | Fraunhofer diffraction › central intensity is N² and integrated power grows as N | 10 ms |
| pass | electrostatics › field equals minus the gradient of the potential | 1 ms |
| pass | electrostatics › superposes charge by charge | 0 ms |
| pass | electrostatics › field vanishes midway between equal charges; potential vanishes on a dipole bisector | 0 ms |
| pass | electrostatics › test charge energy drift is tiny in a dipole field | 10 ms |
| pass | gravity › circular orbit has period 1 yr and constant radius | 5 ms |
| pass | gravity › eccentric orbit: energy error bounded below 3e-7 over 100 orbits (4th order); angular momentum conserved | 28 ms |
| pass | gravity › figure-eight returns near its start after one period (6.3259 in G = m = 1 units) | 10 ms |
| pass | pendulums › single pendulum: measured period matches the elliptic-integral formula up to 170° | 79 ms |
| pass | pendulums › double pendulum: energy drift below 1e-6 of mgL over 20 s of chaotic motion | 57 ms |
| pass | pendulums › small-amplitude double pendulum oscillates at the two normal-mode frequencies | 48 ms |
| pass | driven oscillator › lock-in amplitude and phase match the steady state within 0.5 % | 47 ms |
| pass | driven oscillator › free ringing decays at the rate ζω₀ | 5 ms |
| pass | driven oscillator › steady state: mean drive power equals mean dissipated power | 8 ms |
| pass | charged particles (Boris) › pure magnetic field: kinetic energy constant to 1e-12 | 11 ms |
| pass | charged particles (Boris) › Larmor radius and gyro-period match within 0.1 % | 1 ms |
| pass | charged particles (Boris) › E×B drift equals E/B within 0.5 % | 5 ms |
| pass | charged particles (Boris) › magnetic bottle: magnetic moment varies by less than 2 % | 35 ms |

### integrity.test.ts

| Result | Test | Time |
|---|---|---|
| pass | atlas › study ids, branch ids and thread ids are unique | 1 ms |
| pass | atlas › every study names existing branches and threads, and every thread stop is a study | 6 ms |
| pass | atlas › branch families and links resolve, and scales are ordered | 4 ms |
| pass | atlas › all equations in branches, threads and model cards typeset without KaTeX errors | 194 ms |
| pass | atlas › inline $…$ maths in model cards and investigations typesets | 39 ms |
| pass | parameters › defaults lie inside their own ranges and choices | 8 ms |
| pass | parameters › every preset sets only real parameters, to legal values that survive sanitising unchanged | 16 ms |
| pass | parameters › investigations point at presets that exist | 3 ms |
| pass | parameters › shared URLs round-trip exactly, and hostile input is clamped | 7 ms |

### newstudies.test.ts

| Result | Test | Time |
|---|---|---|
| pass | thin films (characteristic matrices) › a single film matches the closed-form Airy result for s and p at several angles | 3 ms |
| pass | thin films (characteristic matrices) › R + T = 1 for absorption-free stacks | 1 ms |
| pass | thin films (characteristic matrices) › zero thickness gives the bare Fresnel reflectance; a vanishing free film reflects nothing | 0 ms |
| pass | thin films (characteristic matrices) › a quarter-wave coating has R = ((n₀nₛ − n₁²)/(n₀nₛ + n₁²))² at its design wavelength | 0 ms |
| pass | thin films (characteristic matrices) › a Bragg mirror (HL)ᴺ reaches R = ((1 − Y)/(1 + Y))², Y = nₛ(n_H/n_L)²ᴺ, at λ₀ | 0 ms |
| pass | thin films (characteristic matrices) › a perfect reflector under D65 is sRGB white, and its luminance is 1 | 0 ms |
| pass | circular membrane › Bessel functions match reference values (mpmath, 30 digits) to 10⁻¹³ | 0 ms |
| pass | circular membrane › zeros of J_m match reference values (mpmath) to 10⁻¹² | 6 ms |
| pass | circular membrane › mode shapes are orthogonal with the stated norms on the quadrature grid | 29 ms |
| pass | circular membrane › a strike at the centre excites only axisymmetric modes; the modes rebuild the mallet profile | 49 ms |
| pass | laser rate equations › settles to the exact steady state above and below threshold | 47 ms |
| pass | laser rate equations › relaxation oscillations match the linearised frequency within 1 % | 20 ms |
| pass | laser rate equations › a Q-switched pulse matches the Wagner–Lengyel peak and extraction within 2 % | 6 ms |

### quantum.test.ts

| Result | Test | Time |
|---|---|---|
| pass | 1D Schrödinger (Crank–Nicolson) › conserves the norm to 1e-10 per step with hard walls | 117 ms |
| pass | 1D Schrödinger (Crank–Nicolson) › measured barrier transmission matches the momentum-averaged exact value for the grid barrier within 0.005 | 311 ms |
| pass | 1D Schrödinger (Crank–Nicolson) › transfer matrix reproduces the closed-form rectangular barrier | 1 ms |
| pass | 1D Schrödinger (Crank–Nicolson) › a free Gaussian spreads as σ(t) = σ₀√(1 + (ħt/2mσ₀²)²) within 0.5 % | 49 ms |
| pass | 1D Schrödinger (Crank–Nicolson) › energy expectation is constant within 0.2 % during scattering | 140 ms |
| pass | 2D Schrödinger (Visscher, CPU reference) › conserves Visscher’s discrete probability R² + I₋I₊ to 1e-6 before any absorption | 260 ms |
| pass | hydrogen › radial functions are normalised and ⟨r⟩ matches the closed form | 36 ms |
| pass | hydrogen › real spherical harmonics are normalised on the sphere | 71 ms |
| pass | hydrogen › Balmer α is 656.47 nm in vacuum | 0 ms |
| pass | Kronig–Penney bands › band edges satisfy \|f(E)\| = 1 | 5 ms |
| pass | Kronig–Penney bands › vanishing barrier gives the free-electron parabola folded into the zone | 3 ms |
| pass | Kronig–Penney bands › wide barriers shrink the lowest band onto the finite-well ground state | 3 ms |
| pass | qubits › gates are unitary | 1 ms |
| pass | qubits › Bell state: concurrence 1, zero-length Bloch vectors, outcomes 00 and 11 only | 0 ms |
| pass | qubits › H·H = I and phase kickback gives \|11⟩ | 0 ms |
| pass | qubits › \|+⟩ has Bloch vector +x | 0 ms |
| pass | Schwarzschild light rays › bending agrees with the post-Newtonian series 4M/b + 15πM²/4b² + 128M³/3b³ + 3465πM⁴/64b⁴ within 0.3 % for b = 20 to 100 M | 7 ms |
| pass | Schwarzschild light rays › rays just inside the critical impact parameter are captured, just outside escape | 3 ms |
| pass | Schwarzschild light rays › redshift reduces to √(1 − 3M/r) for light emitted perpendicular to the motion | 0 ms |
| pass | relativity › interval is invariant | 0 ms |
| pass | relativity › two boosts compose by relativistic velocity addition | 0 ms |
| pass | cosmology › matter-only universe has age 2/(3H₀) | 2 ms |
| pass | cosmology › particle horizon is exactly 2c/H₀ in a matter-only universe, and about 14.1 Gpc (46 billion light-years) for Planck 2018 | 3 ms |
| pass | cosmology › redshifted blackbody light has exactly the spectral shape of a blackbody at T/(1+z) | 0 ms |
| pass | cosmology › Planck 2018 parameters give 13.79 Gyr within 0.05 | 2 ms |
| pass | cosmology › low-redshift distance approaches cz/H₀ | 1 ms |
| pass | blackbody › ∫πB dλ equals σT⁴ within 0.1 % and the peak sits at b/T within 0.1 % | 33 ms |

### statistical.test.ts

| Result | Test | Time |
|---|---|---|
| pass | Random numbers › xoshiro128** output is uniform and serially uncorrelated (10⁶ draws) | 21 ms |
| pass | Ising model › ⟨\|m\|⟩ at T = 1.5 on 64² matches Onsager–Yang within 0.01 | 459 ms |
| pass | Ising model › Onsager’s exact energy reduces to the high-temperature series at T = 5 | 1 ms |
| pass | Ising model › energy per spin at T = 5 agrees with Onsager’s exact result within 0.01 | 360 ms |
| pass | Ising model › Metropolis and Wolff agree on ⟨\|m\|⟩ at T = 2.0 within statistical error | 1283 ms |
| pass | Lennard-Jones molecular dynamics › isolated system: total energy drift below 0.1 % over 10⁴ steps | 718 ms |
| pass | Lennard-Jones molecular dynamics › total momentum stays zero to rounding error | 100 ms |
| pass | Lennard-Jones molecular dynamics › speeds of a dilute hot gas follow 2D Maxwell–Boltzmann (chi-square) | 4091 ms |
| pass | Lennard-Jones molecular dynamics › dilute gas pressure approaches the ideal value ρk_BT | 78 ms |
| pass | Heat equation › insulated edges conserve ΣT to 10⁻¹⁰ | 107 ms |
| pass | Heat equation › a Gaussian spot decays as the exact 2D solution within 1 % | 46 ms |
| pass | Heat equation › steady state between two reservoirs is linear within 0.5 % | 225 ms |
| pass | Radioactive decay › mean of 200 Monte Carlo runs agrees with Bateman within 3 standard errors | 484 ms |
| pass | Radioactive decay › fitted half-life from 10 000 nuclei is within 3 % of the input | 15 ms |
| pass | Lorenz system › largest Lyapunov exponent at the classic parameters lies in 0.85–0.97 | 124 ms |
| pass | Lorenz system › at ρ = 14 trajectories converge to C± within 10⁻⁶ | 120 ms |
| pass | Kuramoto oscillators › with K = 0 r stays at the incoherent level ~1/√N | 214 ms |
| pass | Kuramoto oscillators › r(K) for N = 2000 matches √(1 − 2γ/K) within 0.05 for K ≥ 1.5 K_c | 9683 ms |
| pass | Normal modes › uniform chain eigenfrequencies match 2√(k/m) sin(nπ/2(N+1)) to 10⁻¹⁰ | 2 ms |
| pass | Normal modes › total energy is constant along the exact motion | 1 ms |
| pass | Normal modes › two coupled oscillators exchange energy with beat period 2π/(ω₂ − ω₁) | 0 ms |
| pass | Computed tomography › analytic projections agree with numerical line integrals within 0.5 % | 60 ms |
| pass | Computed tomography › noise-free filtered back projection has interior RMS error below 0.05 of the range | 153 ms |
| pass | Gray–Scott reaction–diffusion (CPU reference) › the uniform state u = 1, v = 0 is a fixed point | 19 ms |
| pass | Maxwell (Yee FDTD, CPU reference) › plane-wave speed in vacuum and glass matches c and c/n within 1 % at 20 cells per wavelength | 1121 ms |
| pass | Maxwell (Yee FDTD, CPU reference) › field energy is conserved to 0.1 % in a closed conducting box | 208 ms |

## Browser checks (headless Chromium, SwiftShader WebGL 2)

Run 2026-11-03 14:00 UTC. Each GPU solver against an independent 64-bit CPU implementation of the same scheme, and the fluid projection diagnostics.

| Result | Check | Measured | Limit | Note |
|---|---|---|---|---|
| pass | ripple tank: GPU vs CPU after 800 steps | 5.27e-5 | 0.0001 | max |Δu| / max |u|; max |u| = 1.786e+1 |
| pass | quantum slits: GPU vs CPU after 600 steps | 2.90e-6 | 0.0001 | max |Δψ| / max |ψ| |
| pass | Gray–Scott: GPU vs CPU after 100 steps | 4.77e-7 | 0.00001 | max absolute difference in u and v |
| pass | fluid: uniform inflow stays uniform (200 steps) | 0.00e+0 | 0.00001 | max |u − U|, |v| |
| pass | fluid: RMS |∇·u|Δx/U behind a cylinder | 1.56e-3 | 0.005 | sampled every 50 steps from step 100 to 400 |
| pass | fluid: max |∇·u|Δx/U away from the obstacle surface | 6.33e-3 | 0.01 | excluding cells within two of the obstacle |

## Not yet checked

- Real GPUs: the browser checks ran on a software WebGL implementation. Hardware drivers can differ in float rounding; the tolerances leave room for that but it has not been measured.
- Visual layout is checked by screenshots at 1440 × 900, 1024 × 700 and 390 × 844, not by automated tests.
- Literature references were written from the authors’ knowledge and spot-checked; DOIs have not all been resolved automatically.
