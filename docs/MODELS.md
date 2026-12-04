# QPhy: models, methods and limits

Generated from the model cards in the source (`src/studies/*/meta.ts`). 30 studies.

Every study states its model, how it is solved, how it is checked, and where it stops being right. Inline maths uses LaTeX.

## Contents

- [Ripple tank](#ripple-tank) (Acoustics and waves; GPU)
- [Interference and diffraction](#diffraction) (Optics; Analytic)
- [Thin films and structural colour](#thin-film) (Optics; Analytic)
- [Light as an electromagnetic wave](#maxwell) (Electromagnetism; GPU)
- [Electrons through two slits](#quantum-slits) (Quantum mechanics; GPU)
- [Quantum wavepacket](#wavepacket) (Quantum mechanics; CPU)
- [The hydrogen atom](#hydrogen) (Atomic physics; Analytic)
- [Qubits and entanglement](#qubits) (Quantum information and computing; CPU)
- [Laser dynamics: threshold, spiking and Q-switching](#laser) (Laser physics; CPU)
- [Energy bands in a crystal](#bands) (Solid-state physics; Analytic)
- [Blackbody radiation and the colour of stars](#blackbody) (Thermodynamics; Analytic)
- [Electric fields and potential](#electric-field) (Electromagnetism; CPU)
- [Charged particles in fields](#charged-particle) (Plasma physics; CPU)
- [Orbits and gravity](#orbits) (Classical mechanics; CPU)
- [Driven oscillator and resonance](#resonance) (Classical mechanics; CPU)
- [Coupled oscillators and normal modes](#normal-modes) (Classical mechanics; Analytic)
- [The vibrating drum](#drum) (Acoustics and waves; Analytic)
- [Pendulums and chaos](#double-pendulum) (Nonlinear dynamics and chaos; CPU)
- [The Lorenz attractor](#lorenz) (Nonlinear dynamics and chaos; CPU)
- [Ising magnet](#ising) (Statistical mechanics; CPU)
- [Molecules: gas, liquid, crystal](#gas) (Statistical mechanics; CPU)
- [Heat flow in a plate](#heat) (Thermodynamics; CPU)
- [Flow past obstacles](#fluid) (Fluid dynamics; GPU)
- [Turing patterns](#turing) (Biophysics; GPU)
- [Fireflies falling into step](#kuramoto) (Complex systems; CPU)
- [Radioactive decay](#decay) (Nuclear physics; CPU)
- [How a CT scanner sees inside](#ct-scan) (Medical physics; CPU)
- [Spacetime and simultaneity](#relativity) (Special relativity; Analytic)
- [Black hole and its light](#black-hole) (General relativity; GPU)
- [The expanding universe](#cosmology) (Cosmology; CPU)

<a id="ripple-tank"></a>
## Ripple tank

*What happens where two waves meet?*

Branches: Acoustics and waves, Optics, Computational physics. Computation: GPU.

A linear, non-dispersive scalar wave equation on a $0.32\times0.20$ m tank. It is the textbook idealisation of shallow ripples, sound in two dimensions, or one polarisation of light in a plane. Displacement is in arbitrary units because the equation is linear: doubling the sources doubles every value and leaves the pattern unchanged.

### Equations

- Damped wave equation; σ is non-zero only in the absorbing sponge: $\frac{\partial^2 u}{\partial t^2}+\sigma(\mathbf x)\frac{\partial u}{\partial t}=c(\mathbf x)^2\nabla^2u+s(\mathbf x,t)$
- Centred leapfrog update with the five-point Laplacian Δₕ: $u^{n+1}_{ij}=\frac{2u^n_{ij}-(1-\kappa)u^{n-1}_{ij}+C^2_{ij}\,\Delta_h u^n_{ij}+\Delta t^2 s^n_{ij}}{1+\kappa},\quad \kappa=\tfrac12\sigma\Delta t$
- Each source is a smooth Gaussian forcing, r_s = 1.5 cells: $s(\mathbf x,t)=A\,e^{-|\mathbf x-\mathbf x_k|^2/2r_s^2}\sin(\omega t+\varphi_k)$
- Stability (Courant–Friedrichs–Lewy) condition, satisfied with margin: $C=\frac{c\,\Delta t}{\Delta x}=0.5\le\frac1{\sqrt2}$

### Symbols

- u: surface displacement (a.u.)
- c_0: wave speed in open water, 0.25 m/s
- n=c_0/c: speed ratio inside a lens or slow region
- \Delta x: 0.625 mm (512 × 320 cells)
- \Delta t: 1.25 ms
- \lambda=c/f: wavelength, 8.3 to 63 mm across the frequency range

### Assumptions

- Wave speed does not depend on frequency. Real water ripples are dispersive (capillary and gravity effects); this model is the idealised wave equation.
- Small amplitudes: the equation is linear, so waves pass through each other without interacting.
- Walls are perfectly rigid. Free walls impose $\partial u/\partial n=0$, fixed walls impose $u=0$.
- All sources share one frequency and are perfectly coherent.

### Method

- Explicit second-order finite differences in space and time, run on the GPU in 32-bit floating point.
- A quadratic damping sponge 30 cells wide absorbs outgoing waves at the tank edges when edges are set to absorbing.
- The time-averaged intensity view is an exponential moving average of $u^2$ with a time constant of three wave periods.
- The projected light view models a lit tank: screen brightness falls with surface curvature, $I\approx I_0(1-f\,\nabla^2u)$, the thin-lens limit. It is a rendering of the same field, not extra physics.
- Playback: four solver steps per frame at ×1, which is about 0.3 of real time at 60 frames per second.

### How it is checked

- The GPU update agrees with an independent 64-bit CPU implementation of the same scheme to 10⁻⁴ of the peak height after 800 steps with two sources, slits and the absorber (browser test).
- The discrete energy that the leapfrog scheme conserves stays constant to 10⁻¹⁰ for a free pulse in a closed tank over 3000 steps (unit test).
- A pulse launched toward the absorbing edges leaves less than 1 % of its energy in the tank (unit test).
- Measured frequency at the probe matches the source frequency (unit test and live readout).
- Two sources: the time-averaged intensity in the predicted nodal direction $d\sin\theta=\tfrac12\lambda$ is under a quarter of that in the first antinodal direction (unit test).

### Limits

- Wavelengths shorter than about 10 cells (above roughly 40 Hz) would show grid dispersion; the frequency range stops at 30 Hz to keep at least 13 cells per wavelength.
- The square grid makes waves travel very slightly faster along diagonals than along axes at short wavelengths (numerical anisotropy).
- The sponge is not a perfect absorber at grazing incidence.
- This is not a model of real water: no surface tension, no depth dependence, no nonlinear steepening or breaking.

### References

- R. Courant, K. Friedrichs, H. Lewy (1928). Über die partiellen Differenzengleichungen der mathematischen Physik. Math. Ann. 100, 32–74. <https://doi.org/10.1007/BF01448839>
- M. Israeli, S. A. Orszag (1981). Approximation of radiation boundary conditions. J. Comput. Phys. 41, 115–135. <https://doi.org/10.1016/0021-9991(81)90082-6>
- R. P. Feynman, R. B. Leighton, M. Sands. The Feynman Lectures on Physics, Vol. I, ch. 29: Interference. <https://www.feynmanlectures.caltech.edu/I_29.html>
- E. Hecht. Optics, 5th ed., Pearson (2017), ch. 9–10: interference and diffraction.

<a id="diffraction"></a>
## Interference and diffraction

*Why does light through narrow slits make stripes?*

Branches: Optics, Photonics, Quantum mechanics. Computation: Analytic.

Fraunhofer (far-field) diffraction of a coherent plane wave by N identical, long, parallel slits. The screen intensity is the squared magnitude of the sum of the waves from every point of every slit, evaluated where the screen is far enough away that rays to one screen point are effectively parallel.

### Equations

- Intensity relative to the centre of one slit of the same width: $\frac{I(\theta)}{I_1(0)}=\left(\frac{\sin\beta}{\beta}\right)^2\left(\frac{\sin N\alpha}{\sin\alpha}\right)^2$
- Phase across one slit, phase between neighbouring slits, position on a flat screen: $\beta=\frac{\pi a\sin\theta}{\lambda},\qquad \alpha=\frac{\pi d\sin\theta}{\lambda},\qquad x=L\tan\theta$
- Single slit zeros and grating orders: $a\sin\theta=m\lambda\ (m\ne0)\ \text{minima},\qquad d\sin\theta=m\lambda\ \text{principal maxima}$
- Validity: Fresnel number of the whole aperture D = (N−1)d + a: $F=\frac{D^2}{\lambda L}\ll1$

### Assumptions

- Scalar light, normal incidence, fully coherent illumination across all slits (an ideal plane wave).
- Slits are long compared with their width, so the pattern varies only across the slits.
- Far field: the Fresnel number of the aperture is small. When it is not, QPhy shows a warning instead of drawing a near-field pattern it does not compute.
- White light is modelled as an equal-energy spectrum from 380 to 780 nm; each wavelength is incoherent with the others, so intensities add.

### Method

- Closed-form intensity evaluated per screen pixel; no numerical solver.
- Screen colours: the computed spectral intensity is converted to CIE XYZ with the 1931 colour matching functions (Wyman, Sloan and Shirley analytic fit) and then to sRGB. Brightness passes through an exposure curve $1-e^{-kI}$ that you control. Exposure changes the picture, never the plotted intensity.
- Wavelengths outside the sRGB gamut are desaturated toward white to be displayable; hue is preserved.

### How it is checked

- Single-slit zeros fall at $a\sin\theta=m\lambda$ and grating maxima at $d\sin\theta=m\lambda$ to machine precision (unit tests).
- Central intensity equals $N^2$ times the single-slit value (unit test).
- Integrated intensity over angle grows as $N$ (energy conservation through N openings) within 1 % (unit test).

### Limits

- No near-field (Fresnel) diffraction, no obliquity factor, no polarisation effects.
- Large angles: the formula is used with $\sin\theta$ exactly, but a real screen far off axis also receives less light per unit area; that falloff is not included.
- The visible screen colour depends on your display and its calibration.

### References

- E. Hecht. Optics, 5th ed., Pearson (2017), §10.2: Fraunhofer diffraction.
- M. Born, E. Wolf. Principles of Optics, 7th ed., Cambridge University Press (1999), ch. 8.
- C. Wyman, P.-P. Sloan, P. Shirley (2013). Simple analytic approximations to the CIE XYZ color matching functions. JCGT 2(2), 1–11. <https://jcgt.org/published/0002/02/01/>
- R. P. Feynman et al. The Feynman Lectures on Physics, Vol. I, ch. 30: Diffraction. <https://www.feynmanlectures.caltech.edu/I_30.html>

<a id="thin-film"></a>
## Thin films and structural colour

*Why is a soap bubble coloured when soap and water are not?*

Branches: Optics, Photonics, Soft matter, Biophysics, Surface and interface physics. Computation: Analytic.

Plane waves of unpolarised white light fall on a stack of flat, uniform, non-absorbing layers. The reflectance at each wavelength is exact for that geometry (all multiple reflections included). The reflected spectrum, weighted by a standard illuminant and the CIE 1931 observer, gives the colour an eye would see.

### Equations

- Characteristic matrix of one layer: $M_j=\begin{pmatrix}\cos\delta_j & i\sin\delta_j/\eta_j\\ i\eta_j\sin\delta_j & \cos\delta_j\end{pmatrix},\qquad \delta_j=\frac{2\pi n_jd_j\cos\theta_j}{\lambda}$
- Reflectance of the stack: $\begin{pmatrix}B\\C\end{pmatrix}=M_1M_2\cdots M_q\begin{pmatrix}1\\\eta_s\end{pmatrix},\qquad R=\left|\frac{\eta_0B-C}{\eta_0B+C}\right|^2$
- Tilted admittances and Snell’s law: $\eta_s=n\cos\theta,\qquad \eta_p=n/\cos\theta,\qquad n_0\sin\theta_0=n_j\sin\theta_j$
- Colour of the reflected light: $X=\int S(\lambda)R(\lambda)\bar x(\lambda)\,d\lambda\ \ (\text{and }Y,Z)$

### Symbols

- n_j, d_j: index and thickness of layer j
- θ_j: angle of the ray inside layer j
- S(λ): illuminant spectral power
- x̄, ȳ, z̄: CIE 1931 colour matching functions

### Assumptions

- Flat, parallel, uniform layers; no absorption or scattering; indices constant across the visible (no dispersion).
- Unpolarised light: the mean of s and p reflectance.
- The film is lit and viewed at the same angle, in air.
- The thickness profile of the soap film is a prescribed linear wedge; drainage is not simulated.

### Method

- Characteristic matrices at 41 wavelengths, 380 to 780 nm in 10 nm steps, for s and p separately.
- Colour: tristimulus sums with the analytic CIE 1931 fit of Wyman, Sloan and Shirley (2013), calibrated so that a perfect white under D65 maps to the D65 white point, then linear sRGB.
- Colours are scaled by the exposure control and clipped to the display gamut.

### How it is checked

- Matrix result equals the closed-form Airy formula for single films, s and p, at several angles, to 10⁻¹² (unit test).
- R + T = 1 to 10⁻¹² for a 11-layer stack (unit test).
- A quarter-wave coating reaches $((n_0n_s-n_1^2)/(n_0n_s+n_1^2))^2$ and a Bragg mirror $((1-Y)/(1+Y))^2$ at the design wavelength (unit tests).
- A perfect reflector under D65 is displayed as sRGB white within 0.2 % (unit test).

### Limits

- Real films have dispersion and, for oils, some absorption; colours of thick films (over about 1.5 µm) depend on the wavelength sampling.
- Displayed colour depends on the screen; saturated colours outside sRGB are clipped.
- Real soap films are viewed with a dark background behind them, as here; the bright background case is not modelled.

### References

- M. Born and E. Wolf. Principles of Optics, 7th ed., §1.6 and §7.6. Cambridge University Press (1999).
- H. A. Macleod. Thin-Film Optical Filters, 4th ed., ch. 2. CRC Press (2010).
- CIE 15:2004 Colorimetry, 3rd ed. (standard illuminants D65 and A).
- C. Wyman, P.-P. Sloan, P. Shirley (2013). Simple analytic approximations to the CIE XYZ color matching functions. JCGT 2(2), 1–11. <https://jcgt.org/published/0002/02/01/>
- S. Kinoshita, S. Yoshioka (2005). Structural colors in nature: the role of regularity and irregularity in the structure. ChemPhysChem 6, 1442–1459.

<a id="maxwell"></a>
## Light as an electromagnetic wave

*Why does light bend into glass, and sometimes refuse to leave it?*

Branches: Electromagnetism, Photonics, Optics, Computational physics. Computation: GPU.

Maxwell’s curl equations for light polarised perpendicular to the screen (TMz: Ez, Hx, Hy) in a plane 20.5 × 12.8 µm, with lossless dielectrics and perfect conductors. Sources are soft, smoothly switched-on oscillating currents.

### Equations

- Maxwell’s equations, TMz polarisation (σ is non-zero only in the absorbing border): $\frac{\partial H_x}{\partial t}=-\frac1{\mu_0}\frac{\partial E_z}{\partial y},\quad \frac{\partial H_y}{\partial t}=\frac1{\mu_0}\frac{\partial E_z}{\partial x},\quad \frac{\partial E_z}{\partial t}=\frac1{\varepsilon}\left(\frac{\partial H_y}{\partial x}-\frac{\partial H_x}{\partial y}\right)-\frac{\sigma}{\varepsilon}E_z$
- Courant number of the Yee scheme in 2D: $S=\frac{c\,\Delta t}{\Delta x}=0.5\le\frac1{\sqrt2}$
- Snell’s law and the critical angle (predictions shown as dashed lines): $n_1\sin\theta_1=n_2\sin\theta_2,\qquad \theta_c=\arcsin\frac{n_2}{n_1}$

### Symbols

- \Delta x: 40 nm
- \Delta t: 0.0667 fs
- \lambda_0: vacuum wavelength, 12.5 to 40 cells

### Assumptions

- Two-dimensional problem: everything is uniform perpendicular to the screen.
- Linear, isotropic, lossless, non-dispersive dielectric (one fixed n for all wavelengths).
- Perfect electric conductors where drawn (Ez = 0).

### Method

- Yee’s staggered grid, second order in space and time, on the GPU.
- Graded conductivity border, 32 cells, with matched magnetic loss so its impedance equals vacuum: reflections are small but not zero.
- Beam sources: a line of soft sources with a Gaussian envelope and a linear phase gradient that steers the beam.

### How it is checked

- Plane-wave speed in vacuum and in glass matches c and c/n within 1 % at 20 cells per wavelength (unit test on the CPU scheme).
- The scheme’s conserved field energy stays within 0.1 % over 3000 steps in a closed perfectly conducting box holding vacuum and glass (unit test).

### Limits

- Numerical dispersion: at 12 cells per wavelength phase speed is off by about 1 %; the shortest wavelength is limited for this reason.
- No absorption, nonlinearity or material dispersion.
- Display gain changes colours only.

### References

- K. S. Yee (1966). Numerical solution of initial boundary value problems involving Maxwell’s equations in isotropic media. IEEE Trans. Antennas Propag. 14, 302–307. <https://doi.org/10.1109/TAP.1966.1138693>
- A. Taflove, S. C. Hagness. Computational Electrodynamics: The Finite-Difference Time-Domain Method, 3rd ed., Artech House (2005).
- E. Hecht. Optics, 5th ed., Pearson (2017), ch. 4: total internal reflection and evanescent waves.

<a id="quantum-slits"></a>
## Electrons through two slits

*How can one electron go through both slits?*

Branches: Quantum mechanics, Quantum information and computing, Optics. Computation: GPU.

One electron in a plane, described by its complex wavefunction ψ(x, y, t), passing a thin barrier with hard walls. Colour shows the phase of ψ, brightness its probability density. The detection strip shows random outcomes drawn from the probability that arrives at the screen line: these are samples of the Born rule, not separately simulated particles.

### Equations

- Schrödinger equation with hard walls: $i\hbar\partial_t\psi=-\frac{\hbar^2}{2m_e}\nabla^2\psi+V\psi,\qquad \psi=0\ \text{inside walls}$
- Visscher’s staggered scheme for ψ = R + iI: $R^{n+1}=R^n+\tfrac{\Delta t}{\hbar}HI^{n+\frac12},\qquad I^{n+\frac32}=I^{n+\frac12}-\tfrac{\Delta t}{\hbar}HR^{n+1}$
- Stability bound; QPhy uses 75 % of it: $\Delta t\le\frac{2\hbar}{E_\text{max}},\quad E_\text{max}=\frac{8\hbar^2}{2m_e\Delta x^2}$
- Arrival probability at the screen line x = xₛ, accumulated over the run: $P(y)\propto\int|\psi(x_s,y,t)|^2\,dt$

### Symbols

- \Delta x: 0.05 nm (512 × 384 grid, 25.6 × 19.2 nm)
- \lambda: de Broglie wavelength, 0.5 to 1.4 nm

### Assumptions

- Non-relativistic, spinless electron; no interactions and no decoherence.
- Walls are infinitely high and perfectly sharp at the grid scale.
- Absorbing layers at the edges remove ψ smoothly; probability that reaches them is gone.
- The screen is about 14 nm behind the slits: in the intermediate zone, not the far field, so the λL/d spacing is approximate.

### Method

- Explicit staggered finite differences on the GPU in 32-bit floating point, two passes per time step.
- Arrival probability: the probability density on the screen column is read back every frame and summed.
- Detections: new dots are drawn by inverse-transform sampling from that frame’s increment in the arrival distribution.
- In Watch mode the run repeats with an identical electron wave each time the last one has left the grid, and the detections accumulate, as in single-electron experiments. The lab stops after one run so that its measurements refer to a single packet.

### How it is checked

- The GPU result agrees with an independent 64-bit CPU implementation of the same scheme to 10⁻⁴ of the peak amplitude after 600 steps through two slits (browser test).
- Visscher’s discrete probability $R^2+I_{-}I_{+}$ is conserved to 10⁻⁶ before absorption begins (unit test, CPU reference).

### Limits

- In Watch mode the display exposure follows the wave’s current peak so that it stays visible as it spreads; brightness is then not comparable between moments.
- The “probability still on the grid” readout uses $R^2+I^2$ at staggered times, which differs from Visscher’s conserved quantity by a fraction of a percent.
- A real double-slit experiment has slits many wavelengths long and screens millions of wavelengths away; this is a miniature, two-dimensional version.
- 32-bit floats limit accuracy after very long runs; runs here end when the packet is absorbed.

### References

- P. B. Visscher (1991). A fast explicit algorithm for the time-dependent Schrödinger equation. Computers in Physics 5, 596–598. <https://doi.org/10.1063/1.168415>
- A. Tonomura, J. Endo, T. Matsuda, T. Kawasaki, H. Ezawa (1989). Demonstration of single-electron buildup of an interference pattern. Am. J. Phys. 57, 117–120. <https://doi.org/10.1119/1.16104>
- R. P. Feynman et al. The Feynman Lectures on Physics, Vol. III, ch. 1: Quantum behavior. <https://www.feynmanlectures.caltech.edu/III_01.html>

<a id="wavepacket"></a>
## Quantum wavepacket

*How does an electron get through a wall it cannot climb?*

Branches: Quantum mechanics, Nanophysics, Semiconductor physics. Computation: CPU.

A single electron in one dimension obeying the time-dependent Schrödinger equation, in real units: nanometres, femtoseconds and electronvolts. The probability density $|\psi|^2$ is what a large number of identically prepared measurements would record; it is not a cloud of charge.

### Equations

- W is a deliberate absorbing layer at the edges (zero inside the region you see): $i\hbar\frac{\partial\psi}{\partial t}=-\frac{\hbar^2}{2m_e}\frac{\partial^2\psi}{\partial x^2}+V(x)\psi-iW(x)\psi$
- Crank–Nicolson step: unitary when W = 0: $\left(1+\frac{i\Delta t}{2\hbar}H\right)\psi^{n+1}=\left(1-\frac{i\Delta t}{2\hbar}H\right)\psi^n$
- Exact plane-wave transmission of a rectangular barrier (E < V₀): $T(E)=\left[1+\frac{V_0^2\sinh^2(\kappa a)}{4E(V_0-E)}\right]^{-1},\ \kappa=\frac{\sqrt{2m(V_0-E)}}{\hbar}$
- Prediction for the packet: average over its momentum distribution, using a transfer matrix for the potential as represented on the grid: $T_\text{packet}=\int|\phi(k)|^2\,T(E_k)\,dk$

### Symbols

- \hbar: 0.6582 eV fs
- \hbar^2/2m_e: 0.0381 eV nm²
- \Delta x: 0.029 nm (2048 points on 60 nm)
- \Delta t: 0.02 fs

### Assumptions

- Non-relativistic, spinless electron with the free-electron mass.
- Sharp-edged potentials as drawn; real devices have smooth profiles.
- No interaction with other particles or the environment: the evolution is fully coherent.

### Method

- Finite differences on 2048 points with the tridiagonal Crank–Nicolson scheme, solved by the Thomas algorithm each step.
- Absorbing edges: a quadratic complex potential 6 nm wide. Probability removed there is summed separately for each side, so transmission and reflection include what has already left.
- Numerical error is reported as 1 − (probability on the grid + probability absorbed).

### How it is checked

- Norm is conserved to 10⁻¹⁰ per step with hard walls (unit test).
- Measured transmission through a single barrier matches the momentum-averaged exact formula, for the barrier as represented on the grid, within 0.005 (unit test).
- A free Gaussian spreads as $\sigma(t)=\sigma_0\sqrt{1+(\hbar t/2m\sigma_0^2)^2}$ within 0.5 % (unit test).
- Energy expectation is constant within 0.2 % during scattering (unit test).

### Limits

- Wavenumbers above about 30 nm⁻¹ (energies above 30 eV) are poorly resolved; the controls stay well below that.
- Transmission is final only after the packet has left the barrier region; the readout says when.
- One dimension: no spreading sideways, no angle of incidence.

### References

- D. J. Griffiths, D. F. Schroeter. Introduction to Quantum Mechanics, 3rd ed., Cambridge University Press (2018), §2.5–2.6.
- A. Goldberg, H. M. Schey, J. L. Schwartz (1967). Computer-generated motion pictures of one-dimensional quantum-mechanical transmission and reflection phenomena. Am. J. Phys. 35, 177–186. <https://doi.org/10.1119/1.1973991>
- CODATA 2018 recommended values (NIST): ħ and mₑ. <https://physics.nist.gov/cuu/Constants/>

<a id="hydrogen"></a>
## The hydrogen atom

*What shape is an electron in an atom, and why does hydrogen glow red?*

Branches: Atomic physics, Quantum mechanics, Molecular physics, Astrophysics. Computation: Analytic.

The exact bound-state solutions of the Schrödinger equation for one electron and a point proton. The image is a slice through the nucleus of the probability density $|\psi|^2$, coloured by the sign of the real wavefunction.

### Equations

- Separation of variables: $\psi_{nlm}(r,\theta,\varphi)=R_{nl}(r)\,Y_{lm}(\theta,\varphi)$
- Radial part, generalised Laguerre polynomial: $R_{nl}(r)\propto e^{-r/na_0}\left(\frac{2r}{na_0}\right)^lL^{2l+1}_{n-l-1}\!\left(\frac{2r}{na_0}\right)$
- Energy levels and emitted wavelength (vacuum), R_H = 1.0968 × 10⁷ m⁻¹: $E_n=-\frac{13.6\ \text{eV}}{n^2},\qquad \frac1\lambda=R_H\left(\frac1{n_1^2}-\frac1{n_2^2}\right)$
- Mean radius: $\langle r\rangle=\frac{a_0}{2}\left[3n^2-l(l+1)\right]$

### Assumptions

- Non-relativistic; no spin, fine structure, hyperfine structure or Lamb shift (corrections of order 10⁻⁵ to the energies).
- Wavefunctions use the infinite-mass Bohr radius; wavelengths use the reduced-mass Rydberg constant.

### Method

- Closed-form evaluation of Laguerre and Legendre polynomials by recurrence on a 300 × 300 slice.
- The slice plane contains the z axis and is turned to the azimuth where the real orbital is largest.

### How it is checked

- Radial functions are normalised: $\int R^2r^2dr=1$ within 10⁻⁶ (unit test).
- Numerical ⟨r⟩ matches the closed form (unit test).
- Balmer α is 656.47 nm in vacuum (unit test against the NIST value 656.46 nm for the fine-structure-averaged line).

### Limits

- A slice through a 3D distribution; the full shape is rotationally swept for m = 0.
- The image is probability density, not a picture of a moving particle.

### References

- D. J. Griffiths, D. F. Schroeter. Introduction to Quantum Mechanics, 3rd ed., Cambridge University Press (2018), §4.2.
- NIST Atomic Spectra Database: hydrogen lines. <https://physics.nist.gov/PhysRefData/ASD/lines_form.html>
- NIST Digital Library of Mathematical Functions, §18 (Laguerre) and §14 (Legendre). <https://dlmf.nist.gov/18>

<a id="qubits"></a>
## Qubits and entanglement

*What can two qubits do that two coins cannot?*

Branches: Quantum information and computing, Quantum mechanics, Quantum optics. Computation: CPU.

Two ideal qubits, A and B, evolved by unitary gates and measured in the computational (z) basis. The state vector is exact; measurement outcomes are sampled from the Born probabilities with a random number generator.

### Equations

- Two-qubit state and Born rule: $|\psi\rangle=\sum_{a,b\in\{0,1\}}c_{ab}|ab\rangle,\qquad P(ab)=|c_{ab}|^2$
- Some of the gates: $H=\tfrac1{\sqrt2}\begin{pmatrix}1&1\\1&-1\end{pmatrix},\quad R_y(\theta)=\begin{pmatrix}\cos\frac\theta2&-\sin\frac\theta2\\\sin\frac\theta2&\cos\frac\theta2\end{pmatrix},\quad \text{CNOT}|a\,b\rangle=|a,\,a\oplus b\rangle$
- Reduced Bloch vector and concurrence: $\rho_A=\operatorname{Tr}_B|\psi\rangle\langle\psi|=\tfrac12(I+\mathbf r_A\cdot\boldsymbol\sigma),\qquad C=2|c_{00}c_{11}-c_{01}c_{10}|$

### Assumptions

- Perfect gates and measurements, no decoherence or noise.
- Global phase is unobservable and not shown.

### Method

- Exact complex 4-component state vector, gates applied as matrices.
- Shots: independent samples from the outcome probabilities.

### How it is checked

- Gates are unitary: norm preserved to 10⁻¹⁵ (unit test).
- Bell state gives concurrence 1 and zero-length Bloch vectors (unit test).
- H·H = I and the phase-kickback circuit gives |11⟩ with certainty (unit tests).

### Limits

- Two qubits only; no noise models, no mixed-state preparation.

### References

- M. A. Nielsen, I. L. Chuang. Quantum Computation and Quantum Information, 10th anniv. ed., Cambridge University Press (2010).
- W. K. Wootters (1998). Entanglement of formation of an arbitrary state of two qubits. Phys. Rev. Lett. 80, 2245. <https://doi.org/10.1103/PhysRevLett.80.2245>

<a id="laser"></a>
## Laser dynamics: threshold, spiking and Q-switching

*How does a laser turn on, and how does it make a pulse a million times brighter than its steady beam?*

Branches: Laser physics, Quantum optics, Photonics, Nonlinear dynamics and chaos. Computation: CPU.

One cavity mode of a four-level laser. The lower laser level empties instantly, so the gain depends only on the inversion N. Photons in the mode are created by stimulated emission and a small fraction β of spontaneous emission, and leave through the mirrors with lifetime τ_c. The equations are written in units where the threshold inversion is 1 and time is measured in τ.

### Equations

- Rate equations, s = t/τ, κ = τ/τ_c: $\frac{dn}{ds}=r-n-n\Phi,\qquad \frac{d\Phi}{ds}=\kappa\,(n-g)\,\Phi+\kappa\beta n$
- Normalised inversion, photon number and pump: $n=\frac{N}{N_\text{th}},\qquad \Phi=B\tau q,\qquad r=\frac{R_p\tau}{N_\text{th}},\qquad N_\text{th}=\frac{1}{V_aB\tau_c}$
- Relaxation oscillation (linearised about the steady state): $\omega_R^2=\frac{\kappa(r-1)}{\tau^2}-\frac{r^2}{4\tau^2}$
- Giant pulse from initial inversion n_i (Wagner and Lengyel 1963): $\Phi_\text{max}=\kappa\,(n_i-1-\ln n_i),\qquad n_i-n_f=\ln\frac{n_i}{n_f}$

### Symbols

- g: cavity loss relative to its open value; the Q-switch sets g ≫ 1 while blocked
- B: stimulated emission coefficient
- V_a: mode volume
- R_p: pump rate per unit volume

### Assumptions

- A single cavity mode, homogeneous gain, an ideal four-level system with an empty lower level.
- The Q-switch opens instantly.
- For the diode preset these are the simplest semiconductor rate equations: gain linear in carrier density, no gain compression, no transparency offset.

### Method

- Adaptive Dormand–Prince 5(4) integration in the variables (n, ln Φ), since Φ spans more than twenty decades; relative tolerance 10⁻⁹.
- While the cavity is blocked the photon equation is stiff; there Φ follows the inversion adiabatically, Φ = βn/(g − n), and n relaxes as r − (r − n₀)e^{−s}, exact to order β/g.

### How it is checked

- Settles to the exact steady state (including spontaneous emission) to 10⁻⁶, below and above threshold (unit test).
- Measured relaxation-oscillation frequency after a small kick agrees with the linearised formula within 1 % (unit test).
- Q-switched peak photon number and extraction efficiency agree with Wagner and Lengyel within 2 % (unit test).

### Limits

- No spatial hole burning, no multimode behaviour, no thermal lensing.
- Photon number is shown in units of the saturation number 1/(Bτ), not in watts; converting needs the mode volume and mirror transmission.
- Real Nd:YAG lasers show weaker spiking than this model because of their pump and mode structure.

### References

- A. E. Siegman. Lasers, ch. 24–26. University Science Books (1986).
- H. Statz and G. deMars (1960). Transients and oscillation pulses in masers. In Quantum Electronics, ed. C. H. Townes, 530–537. Columbia University Press.
- W. G. Wagner and B. A. Lengyel (1963). Evolution of the giant pulse in a laser. J. Appl. Phys. 34, 2040–2046.
- O. Svelto. Principles of Lasers, 5th ed., ch. 7 and 8. Springer (2010).

<a id="bands"></a>
## Energy bands in a crystal

*Why are some solids metals and others insulators?*

Branches: Solid-state physics, Semiconductor physics, Condensed matter, Nanophysics. Computation: Analytic.

A single electron in an infinite one-dimensional crystal made of square wells and barriers. Bloch’s theorem reduces the problem to one period, and matching the wavefunction across a well and a barrier gives an exact equation for the allowed energies at each crystal momentum k.

### Equations

- Bloch’s theorem, period a = w + b: $\psi_k(x+a)=e^{ika}\psi_k(x)$
- Kronig–Penney condition, with α = √(2mE)/ħ and β = √(2m(V₀−E))/ħ (analytically continued above V₀): $\cos ka=\cos\alpha w\cosh\beta b+\frac{\beta^2-\alpha^2}{2\alpha\beta}\sin\alpha w\sinh\beta b$
- Effective mass from band curvature: $\frac{m^*}{m_e}=\frac{\hbar^2/m_e}{d^2E/dk^2}$

### Assumptions

- One dimension, one electron, no electron–electron interaction.
- Perfect, infinite periodicity: no defects and no surfaces.
- Free-electron mass inside the wells.

### Method

- Scan f(E) in fine steps, find band edges where |f| = 1 by bisection, then compute k(E) = arccos f(E) / a within each band.
- Density of states: histogram of energies sampled uniformly in k.

### How it is checked

- As V₀ → 0, bands reproduce the free-electron parabola folded into the first Brillouin zone (unit test).
- With wide barriers, the lowest band collapses to the finite-square-well ground state (unit test, transcendental equation).
- Band edges sit exactly where |f(E)| = 1 (unit test).

### Limits

- A model, not the band structure of a real material, which needs three dimensions and realistic potentials.
- Gaps here do not say whether the material is an insulator: that also depends on how many electrons fill the bands.

### References

- R. de L. Kronig, W. G. Penney (1931). Quantum mechanics of electrons in crystal lattices. Proc. R. Soc. Lond. A 130, 499–513. <https://doi.org/10.1098/rspa.1931.0019>
- N. W. Ashcroft, N. D. Mermin. Solid State Physics, Saunders (1976), ch. 8–9.
- C. Kittel. Introduction to Solid State Physics, 8th ed., Wiley (2005), ch. 7.

<a id="blackbody"></a>
## Blackbody radiation and the colour of stars

*Why do hot things glow, and why are hot stars blue?*

Branches: Thermodynamics, Astrophysics, Quantum mechanics, Statistical mechanics. Computation: Analytic.

Thermal radiation from an ideal blackbody: Planck’s law for spectral radiance per unit wavelength, with the classical Rayleigh–Jeans law for comparison. Colours are computed from the spectrum through the CIE 1931 observer and normalised to equal brightness, so they show chromaticity, not how bright the object is.

### Equations

- Planck’s law: $B_\lambda(T)=\frac{2hc^2}{\lambda^5}\frac{1}{e^{hc/\lambda k_BT}-1}$
- Rayleigh–Jeans (classical) law: $B_\lambda^\text{RJ}=\frac{2ck_BT}{\lambda^4}$
- Wien displacement and Stefan–Boltzmann laws: $\lambda_\text{max}T=b=2.897771955\times10^{-3}\ \text{m K},\qquad j=\sigma T^4$

### Assumptions

- Perfect blackbody (emissivity 1). Real stars deviate because of absorption lines and their atmospheres.
- Star temperatures quoted are effective temperatures.

### Method

- Closed-form evaluation; total power checked by numerical integration over 10 nm to 1 mm.
- Colour: XYZ tristimulus from the spectrum, converted to sRGB and normalised to the brightest channel.

### How it is checked

- Numerical integral of πB_λ equals σT⁴ within 0.1 % (unit test).
- Numerical peak agrees with Wien’s b/T within 0.1 % (unit test).

### Limits

- Displayed colours depend on your screen; very hot and very cool ends exceed the sRGB gamut and are approximated.

### References

- M. Planck (1901). Ueber das Gesetz der Energieverteilung im Normalspectrum. Ann. Phys. 309, 553–563. <https://doi.org/10.1002/andp.19013090310>
- CODATA 2018 values for h, c, k_B, σ and b (NIST). <https://physics.nist.gov/cuu/Constants/>
- IAU 2015 Resolution B3: nominal solar effective temperature 5772 K. <https://www.iau.org/static/resolutions/IAU2015_English.pdf>

<a id="electric-field"></a>
## Electric fields and potential

*Can the field vanish where the potential does not?*

Branches: Electromagnetism, Mathematical physics. Computation: CPU.

Electrostatics of point charges in vacuum. The charges live in three-dimensional space and QPhy shows the plane that contains them, so this is Coulomb’s inverse-square law, not the logarithmic potential of infinite line charges. Charges are softened over a length ε so that values stay finite at the charge itself.

### Equations

- Softened Coulomb potential, k = 1/4πε₀: $\phi(\mathbf r)=\sum_i\frac{k\,q_i}{\sqrt{|\mathbf r-\mathbf r_i|^2+\varepsilon^2}}$
- Field derived from the same potential, so E = −∇φ holds exactly: $\mathbf E=-\nabla\phi=\sum_i\frac{k\,q_i\,(\mathbf r-\mathbf r_i)}{(|\mathbf r-\mathbf r_i|^2+\varepsilon^2)^{3/2}}$
- Test charge motion and its conserved energy: $m\ddot{\mathbf r}=q\,\mathbf E(\mathbf r),\qquad \tfrac12mv^2+q\phi=\text{const}$

### Symbols

- q_i: source charges (nC)
- \varepsilon: softening length, default 2 mm
- k: 8.988 × 10⁹ N m² C⁻²

### Assumptions

- Static charges in vacuum; no magnetic effects, no radiation.
- The test charge is too small to disturb the source charges, and it does not radiate.
- Softening: farther than a few ε from a charge, values agree with the exact Coulomb law to better than 0.1 % at 10ε.

### Method

- Potential and field evaluated directly by superposition at every grid point (200 × 125) and at the probe.
- Field lines: fourth-order Runge–Kutta on the unit field direction. Lines start at positive charges, in proportion to |q|; lines that end on no positive charge are traced back from negative charges.
- Test charge: velocity Verlet, time step 0.2 ms, which conserves energy to high accuracy away from the softened cores.
- Potential shading uses a $\tanh$ display curve so that weak and strong regions remain visible. It is a display mapping; readouts are exact values.

### How it is checked

- Field equals the negative numerical gradient of the potential to 10⁻⁶ relative accuracy (unit test, and the live readout below the probe).
- Superposition: the field of a set of charges equals the sum of the fields of each charge (unit test).
- Symmetry: midway between equal charges the field vanishes; on the bisector of a dipole the potential vanishes (unit tests).
- Test charge energy drift stays below 10⁻⁴ of the kinetic energy scale in a dipole field over 2 s (unit test).

### Limits

- In a two-dimensional slice of a three-dimensional field, the spacing of field lines is not proportional to field strength. Use the probe for magnitudes.
- Inside a few ε of a charge the softened law is not Coulomb’s law.
- Field lines are drawn only within the visible region.

### References

- D. J. Griffiths. Introduction to Electrodynamics, 4th ed., Cambridge University Press (2017), ch. 2.
- R. P. Feynman et al. The Feynman Lectures on Physics, Vol. II, ch. 4: Electrostatics. <https://www.feynmanlectures.caltech.edu/II_04.html>
- BIPM. The International System of Units (SI Brochure), 9th ed. (2019), for ε₀ and k. <https://www.bipm.org/en/publications/si-brochure>

<a id="charged-particle"></a>
## Charged particles in fields

*How do magnetic fields trap and steer charged particles?*

Branches: Plasma physics, Electromagnetism, Space and solar physics, Accelerator physics. Computation: CPU.

A single non-relativistic charged particle moving in prescribed static electric and magnetic fields. Motion is fully three-dimensional; drag the stage to turn the view.

### Equations

- Lorentz force: $m\frac{d\mathbf v}{dt}=q(\mathbf E+\mathbf v\times\mathbf B)$
- Larmor radius and gyro-period: $r_L=\frac{mv_\perp}{|q|B},\qquad T_c=\frac{2\pi m}{|q|B}$
- Guiding-centre drifts: $\mathbf v_E=\frac{\mathbf E\times\mathbf B}{B^2},\qquad \mathbf v_{\nabla B}=\frac{mv_\perp^2}{2qB^3}\,\mathbf B\times\nabla B$
- Magnetic bottle with ∇·B = 0 (paraxial): $B_z=B_0\left(1+\frac{z^2}{L^2}\right),\quad B_r=-\frac r2\frac{\partial B_z}{\partial z}$

### Assumptions

- Speeds well below c; no radiation reaction.
- Fields are fixed and unaffected by the particle.
- Bottle field is the paraxial expansion, valid near the axis.

### Method

- Boris leapfrog with 200 steps per gyro-period at B₀.
- Measured gyroradius: half the extent of the orbit across B over the last gyro-period; measured drift: guiding-centre displacement over whole periods.

### How it is checked

- Pure B: kinetic energy constant to 10⁻¹² relative over 10⁴ steps (unit test).
- Larmor radius and period agree with $mv_\perp/qB$ and $2\pi m/qB$ within 0.1 % (unit test).
- E×B drift speed equals E/B within 0.5 % (unit test).
- Magnetic bottle: magnetic moment varies by less than 2 % over a bounce (unit test).

### Limits

- No collisions, no collective plasma effects: this is single-particle motion.
- Electron speeds are scaled down so that orbits remain visible on the same stage.

### References

- J. P. Boris (1970). Relativistic plasma simulation: optimization of a hybrid code. Proc. 4th Conf. Numerical Simulation of Plasmas, 3–67.
- H. Qin et al. (2013). Why is Boris algorithm so good? Phys. Plasmas 20, 084503. <https://doi.org/10.1063/1.4818428>
- F. F. Chen. Introduction to Plasma Physics and Controlled Fusion, 3rd ed., Springer (2016), ch. 2.

<a id="orbits"></a>
## Orbits and gravity

*Why do some orbits close and others escape or wander?*

Branches: Classical mechanics, Astrophysics, Planetary physics, Nonlinear dynamics and chaos. Computation: CPU.

Newtonian point masses attracting with the inverse-square law, moving in a plane. Units are astronomical: distance in AU, time in years, mass in solar masses, so Earth’s orbit has radius 1 and period 1.

### Equations

- Equations of motion (ε = 0 by default): $\ddot{\mathbf r}_i=\sum_{j\ne i}\frac{G m_j(\mathbf r_j-\mathbf r_i)}{(|\mathbf r_j-\mathbf r_i|^2+\varepsilon^2)^{3/2}},\quad G=4\pi^2\ \text{AU}^3\,M_\odot^{-1}\,\text{yr}^{-2}$
- Conserved energy and angular momentum: $E=\sum_i\tfrac12m_iv_i^2-\sum_{i<j}\frac{Gm_im_j}{r_{ij}},\qquad L=\sum_i m_i(x_iv_{y,i}-y_iv_{x,i})$
- Exact two-body period and eccentricity: $T=2\pi\sqrt{\frac{a^3}{G(m_1+m_2)}},\quad e=|\mathbf e|,\ \mathbf e=\frac{\mathbf v\times\mathbf h}{\mu}-\hat{\mathbf r}$

### Assumptions

- Point masses, Newtonian gravity: no general relativity, no tides, no radiation.
- Motion is confined to one plane; this is exact when initial velocities lie in the plane of the positions.
- The run starts in the centre-of-mass frame: total momentum is removed from the initial velocities.

### Method

- Fourth-order symplectic integrator of Yoshida (1990): three leapfrog substeps with weights 1/(2−2^{1/3}) and −2^{1/3}/(2−2^{1/3}). Second-order leapfrog is available for comparison.
- Fixed time step. When two bodies approach closer than the step can resolve (local orbital time under 30 Δt), the run stops and says so rather than producing a spurious slingshot.
- Measured period: time between successive returns of the relative position angle to its initial value.

### How it is checked

- Circular orbit: period equals 1 yr within 10⁻⁶ and radius stays constant (unit test).
- Eccentric orbit (e ≈ 0.44, Δt = 10⁻³ yr): energy error stays bounded below 3 × 10⁻⁷ over 100 orbits with the fourth-order method (unit test).
- Angular momentum is conserved to rounding error by both methods (unit test).
- Figure-eight orbit returns close to its initial state after one period, 6.3259 in G = m = 1 units (unit test).

### Limits

- No collisions or mergers. Very close encounters are stopped unless softening is set.
- Long-term chaotic trajectories are not predictions: they are one possible history among neighbours that diverge exponentially.
- Body sizes on screen are for visibility only.

### References

- H. Yoshida (1990). Construction of higher order symplectic integrators. Phys. Lett. A 150, 262–268. <https://doi.org/10.1016/0375-9601(90)90092-3>
- A. Chenciner, R. Montgomery (2000). A remarkable periodic solution of the three-body problem in the case of equal masses. Ann. Math. 152, 881–901. <https://doi.org/10.2307/2661357>
- C. D. Murray, S. F. Dermott. Solar System Dynamics, Cambridge University Press (1999), ch. 2–3.
- E. Hairer, C. Lubich, G. Wanner. Geometric Numerical Integration, 2nd ed., Springer (2006).

<a id="resonance"></a>
## Driven oscillator and resonance

*Why does a small push at the right rhythm build a huge swing?*

Branches: Classical mechanics, Acoustics and waves, Circuits and electronics. Computation: CPU.

A point mass on an ideal linear spring with viscous damping, driven by a sinusoidal force. The same equation describes an RLC circuit, a tuning fork, a building in an earthquake, and atoms responding to light.

### Equations

- Equation of motion: $m\ddot x+c\dot x+kx=F_0\cos\omega t$
- Steady-state amplitude and phase lag: $A(\omega)=\frac{F_0}{\sqrt{(k-m\omega^2)^2+(c\omega)^2}},\qquad \tan\delta=\frac{c\omega}{k-m\omega^2}$
- Natural frequency, damping ratio, quality factor, amplitude peak: $\omega_0=\sqrt{k/m},\quad \zeta=\frac{c}{2\sqrt{km}},\quad Q\approx\frac1{2\zeta},\quad \omega_\text{peak}=\omega_0\sqrt{1-2\zeta^2}$

### Assumptions

- Linear spring (Hooke’s law) and linear viscous damping at all amplitudes.
- No friction other than the damping term; the support is rigid.

### Method

- Fourth-order Runge–Kutta with 400 steps per natural period.
- Lock-in measurement: after transients decay (8 time constants, at least 10 periods), x(t) is projected onto cos ωt and sin ωt over whole periods, exactly as a lock-in amplifier does.

### How it is checked

- Lock-in amplitude and phase agree with the analytic steady state within 0.5 % across the sweep (unit test).
- Free ringing decays at rate ζω₀ (unit test).
- Energy balance: average drive power equals average dissipated power in steady state within 0.5 % (unit test).

### Limits

- Real springs stiffen or soften at large amplitude; real damping is rarely exactly viscous.

### References

- A. P. French. Vibrations and Waves, Norton (1971), ch. 4.
- R. P. Feynman et al. The Feynman Lectures on Physics, Vol. I, ch. 23: Resonance. <https://www.feynmanlectures.caltech.edu/I_23.html>

<a id="normal-modes"></a>
## Coupled oscillators and normal modes

*How does energy wander between connected oscillators?*

Branches: Classical mechanics, Solid-state physics, Acoustics and waves, Mathematical physics. Computation: Analytic.

Equal masses (1 kg) on a line, joined by springs, with small displacements. Drawn as beads moving across a taut string, which obeys the same equations. The motion is computed exactly as a sum of normal modes.

### Equations

- Equation of motion for interior beads (ends attach to anchors): $m\ddot x_i=-k(x_i-x_{i-1})-k(x_i-x_{i+1})$
- Normal-mode solution: $\mathbf x(t)=\sum_n\mathbf u_n\left(a_n\cos\omega_nt+b_n\sin\omega_nt\right),\quad K\mathbf u_n=m\omega_n^2\mathbf u_n$
- Uniform chain with fixed ends (dispersion relation): $\omega_n=2\sqrt{k/m}\,\sin\frac{n\pi}{2(N+1)}$

### Assumptions

- Linear springs, small oscillations, no damping.
- All beads have the same mass.

### Method

- Exact diagonalisation of the stiffness matrix by Jacobi rotations; positions at any time follow without numerical integration error.

### How it is checked

- Eigenfrequencies of the uniform chain match the analytic formula to 10⁻¹⁰ (unit test).
- Total energy along the motion is constant to 10⁻¹⁰, as it must be for an exact modal solution (unit test).
- Beat period for two coupled oscillators matches $2\pi/(\omega_2-\omega_1)$ (unit test).

### Limits

- No anharmonicity, so modes never share energy; real crystals have phonon–phonon scattering.

### References

- A. P. French. Vibrations and Waves, Norton (1971), ch. 5.
- C. Kittel. Introduction to Solid State Physics, 8th ed., Wiley (2005), ch. 4: phonons.

<a id="drum"></a>
## The vibrating drum

*Why does a drum not sound like a note, when a guitar string does?*

Branches: Acoustics and waves, Continuum and solid mechanics, Mathematical physics, Classical mechanics. Computation: Analytic.

A uniform membrane of radius a, stretched with tension T and areal density σ, clamped at the rim, with small transverse displacement u. The motion is an exact sum of normal modes. A mallet gives an initial velocity profile; its projection onto the modes sets each mode’s amplitude.

### Equations

- Wave equation with a clamped rim: $\frac{\partial^2u}{\partial t^2}=c^2\nabla^2u,\qquad c=\sqrt{T/\sigma},\qquad u(a,\theta,t)=0$
- Normal modes; j_mn is the n-th zero of J_m: $\phi_{mn}(r,\theta)=J_m\!\left(j_{mn}\tfrac{r}{a}\right)\{\cos m\theta,\ \sin m\theta\},\qquad \omega_{mn}=\frac{c\,j_{mn}}{a}$
- Response to an initial velocity v₀: $u=\sum_k b_k\,\phi_k\,e^{-\gamma_kt}\sin\omega_kt,\qquad b_k=\frac{\langle v_0,\phi_k\rangle}{\omega_k\langle\phi_k,\phi_k\rangle}$
- Mode normalisation: $\int_0^a J_m(j_{mn}r/a)^2\,r\,dr=\tfrac{a^2}{2}J_{m+1}(j_{mn})^2$

### Assumptions

- Small amplitude, uniform tension, no bending stiffness.
- No air loading or radiation: the membrane is in vacuum.
- Damping is phenomenological: γ_k = (ω_k/ω₀₁)/τ; real drums have mode-dependent radiation damping.

### Method

- Bessel functions by the trapezoidal rule on Bessel’s integral (exponentially convergent); zeros by bracketing and bisection.
- 97 modes, m ≤ 8 and n ≤ 6 (sine and cosine for m ≥ 1).
- Projections by Gauss–Legendre quadrature in r (48 nodes) and the trapezoidal rule in θ (72 nodes).
- Sound: the displacement at a pickup point, synthesised at 44.1 kHz from the same mode sum.

### How it is checked

- J_m(x) agrees with mpmath at 30 digits to 10⁻¹³, and the zeros j_mn to 10⁻¹² (unit tests).
- Mode shapes are orthogonal on the quadrature grid to 10⁻¹⁰, with norms matching the closed form (unit test).
- A central strike excites no m ≥ 1 mode (to 10⁻¹²); the 97 modes rebuild an off-centre mallet profile with under 1 % of its energy left over (unit test).

### Limits

- Modes above m = 8 or n = 6 are left out, so very narrow mallets are smoothed.
- Real drumheads are not ideal membranes; their frequencies shift with air loading and head stiffness.
- Displacement is exaggerated for display; the scale is set by the largest amplitude.

### References

- Lord Rayleigh. The Theory of Sound, Vol. 1, §200–§207. Macmillan (1894).
- N. H. Fletcher and T. D. Rossing. The Physics of Musical Instruments, 2nd ed., ch. 3 and 18. Springer (1998).
- NIST Digital Library of Mathematical Functions, §10.9 (Bessel’s integral) and §10.21 (zeros). <https://dlmf.nist.gov/10>

<a id="double-pendulum"></a>
## Pendulums and chaos

*How can a simple law make the future unpredictable?*

Branches: Nonlinear dynamics and chaos, Classical mechanics, Analytical mechanics. Computation: CPU.

Point masses on massless, rigid rods swinging in a vertical plane under uniform gravity. The double pendulum is a two-degree-of-freedom Hamiltonian system with no general closed-form solution, and is chaotic for large energies.

### Equations

- Single pendulum (γ = 0 for no friction): $\ddot\theta=-\frac gL\sin\theta-\gamma\dot\theta$
- Lagrangian of the double pendulum; the equations of motion follow from Euler–Lagrange: $L=\tfrac12(m_1+m_2)L_1^2\dot\theta_1^2+\tfrac12m_2L_2^2\dot\theta_2^2+m_2L_1L_2\dot\theta_1\dot\theta_2\cos(\theta_1-\theta_2)+(m_1+m_2)gL_1\cos\theta_1+m_2gL_2\cos\theta_2$
- Exact period of the single pendulum, K the complete elliptic integral: $T=4\sqrt{L/g}\;K\!\left(\sin\tfrac{\theta_0}{2}\right)$
- Finite-time Lyapunov estimate from the shadow run: $\lambda\approx\frac{\Delta\ln|\delta(t)|}{\Delta t}$

### Assumptions

- Rigid, massless rods; frictionless pivots unless γ > 0 (single pendulum only).
- No air drag on the double pendulum; energy is exactly conserved by the physics.
- Angles measured from straight down, positive anticlockwise.

### Method

- Classical fourth-order Runge–Kutta with a fixed step of 0.5 ms. Not symplectic: energy drift is measured and shown so you can judge it.
- The shadow run uses the same equations and step with θ₁ changed by the offset; separation is the Euclidean distance in (θ₁, θ₂, ω₁, ω₂) with time in seconds.
- Lyapunov estimate: least-squares slope of ln δ against t while δ is between 10⁻⁶ and 10⁻¹ of its saturation scale. It is a finite-time estimate for this trajectory.

### How it is checked

- Single pendulum: measured period agrees with the elliptic-integral formula to better than 10⁻⁴ for amplitudes up to 170° (unit test).
- Double pendulum: energy drift below 10⁻⁶ of the total energy scale over 20 s of chaotic motion (unit test).
- Small-amplitude double pendulum frequencies match the two normal modes of the linearised system (unit test).

### Limits

- Beyond the predictability time, the drawn trajectory is one representative of a cloud of possibilities. Floating-point rounding alone eventually changes it.
- Real pendulums have rod mass, pivot friction and air drag.

### References

- S. H. Strogatz. Nonlinear Dynamics and Chaos, 2nd ed., Westview (2015).
- T. Shinbrot, C. Grebogi, J. Wisdom, J. A. Yorke (1992). Chaos in a double pendulum. Am. J. Phys. 60, 491–499. <https://doi.org/10.1119/1.16860>
- NIST Digital Library of Mathematical Functions, §19.2 and §19.8: complete elliptic integrals and the AGM. <https://dlmf.nist.gov/19.8>

<a id="lorenz"></a>
## The Lorenz attractor

*Why can’t weather be forecast a month ahead?*

Branches: Nonlinear dynamics and chaos, Atmospheric physics, Fluid dynamics, Complex systems. Computation: CPU.

Lorenz’s 1963 three-variable truncation of Rayleigh–Bénard convection: x measures the convective roll speed, y and z temperature differences. Variables and time are dimensionless.

### Equations

- Lorenz system: $\dot x=\sigma(y-x),\qquad \dot y=x(\rho-z)-y,\qquad \dot z=xy-\beta z$
- Convecting fixed points and the Hopf threshold: $C_\pm=\left(\pm\sqrt{\beta(\rho-1)},\pm\sqrt{\beta(\rho-1)},\rho-1\right),\qquad \rho_H=\frac{\sigma(\sigma+\beta+3)}{\sigma-\beta-1}$

### Assumptions

- A severe truncation of fluid convection; real convection has infinitely many modes.
- Dimensionless variables.

### Method

- Fourth-order Runge–Kutta, Δt = 0.002.
- Lyapunov estimate: slope of ln(separation) over the stretch where the separation is between 10⁻⁸ and 10⁻¹ of the attractor size.

### How it is checked

- For σ = 10, ρ = 28, β = 8/3 the Benettin estimate used by the readout lies within 0.85–0.97 after 200 time units (literature value 0.906) (unit test).
- At ρ = 14 trajectories converge to C± within 10⁻⁶ (unit test).

### Limits

- A model of predictability, not a weather model.

### References

- E. N. Lorenz (1963). Deterministic nonperiodic flow. J. Atmos. Sci. 20, 130–141. <https://doi.org/10.1175/1520-0469(1963)020%3C0130:DNF%3E2.0.CO;2>
- C. Sparrow. The Lorenz Equations: Bifurcations, Chaos, and Strange Attractors, Springer (1982).
- S. H. Strogatz. Nonlinear Dynamics and Chaos, 2nd ed., Westview (2015), ch. 9.

<a id="ising"></a>
## Ising magnet

*How do millions of tiny magnets decide to agree?*

Branches: Statistical mechanics, Magnetism and spin, Condensed matter, Computational physics. Computation: CPU.

Each lattice site holds a spin s = ±1 that prefers to align with its four neighbours. The Monte Carlo dynamics samples configurations with Boltzmann probabilities at temperature T. Time is measured in sweeps (one attempted update per spin), not seconds.

### Equations

- Energy, nearest neighbours, periodic boundaries: $H=-J\sum_{\langle ij\rangle}s_is_j-h\sum_i s_i$
- Metropolis rule: $P_\text{accept}=\min\left(1,e^{-\Delta E/k_BT}\right)$
- Wolff cluster bond probability: $p_\text{add}=1-e^{-2J/k_BT}$
- Onsager’s exact critical temperature and Yang’s spontaneous magnetisation: $k_BT_c=\frac{2J}{\ln(1+\sqrt2)}\approx2.269J,\qquad m=\left(1-\sinh^{-4}\frac{2J}{k_BT}\right)^{1/8}$

### Assumptions

- Classical Ising spins, isotropic coupling J > 0 (ferromagnet), square lattice.
- Periodic boundary conditions: the lattice is a torus.
- Monte Carlo time is not physical time; it shows equilibrium statistics, not real relaxation rates.

### Method

- Metropolis: random-site single-spin flips with precomputed acceptance factors.
- Wolff: grow a cluster of aligned spins with bond probability $1-e^{-2/T}$ and flip it. Rejection-free and efficient at $T_c$.
- Averages are running means over the current temperature after a burn-in of 50 sweeps.

### How it is checked

- At T = 1.5, ⟨|m|⟩ matches Onsager–Yang within 0.01 on a 64² lattice (unit test).
- At T = 5, energy per spin agrees with Onsager’s exact result within 0.01 (unit test), and that exact result is itself checked against the high-temperature series.
- Metropolis and Wolff give the same ⟨|m|⟩ at T = 2.0 within statistical error (unit test).

### Limits

- Finite lattices cannot show a true singularity; the transition is rounded over a range that shrinks like 1/L.
- Metropolis dynamics slows dramatically near Tc (critical slowing down).

### References

- L. Onsager (1944). Crystal statistics. I. A two-dimensional model with an order-disorder transition. Phys. Rev. 65, 117–149. <https://doi.org/10.1103/PhysRev.65.117>
- C. N. Yang (1952). The spontaneous magnetization of a two-dimensional Ising model. Phys. Rev. 85, 808–816. <https://doi.org/10.1103/PhysRev.85.808>
- U. Wolff (1989). Collective Monte Carlo updating for spin systems. Phys. Rev. Lett. 62, 361–364. <https://doi.org/10.1103/PhysRevLett.62.361>
- M. E. J. Newman, G. T. Barkema. Monte Carlo Methods in Statistical Physics, Oxford University Press (1999).

<a id="gas"></a>
## Molecules: gas, liquid, crystal

*What is temperature, at the level of molecules?*

Branches: Statistical mechanics, Thermodynamics, Condensed matter, Soft matter, Chemical physics. Computation: CPU.

Classical point molecules interacting pairwise through the Lennard-Jones potential, in a periodic two-dimensional box. Everything is in reduced units: lengths in σ, energies in ε, masses in m, time in τ = σ√(m/ε). For argon, σ ≈ 0.34 nm, ε/k_B ≈ 120 K and τ ≈ 2.2 ps.

### Equations

- Truncated, shifted Lennard-Jones pair potential: $U(r)=4\varepsilon\left[\left(\frac\sigma r\right)^{12}-\left(\frac\sigma r\right)^6\right]-U(r_c),\quad r<r_c=2.5\sigma$
- Kinetic temperature in 2D (two degrees of freedom per molecule, momentum removed): $k_BT=\frac{1}{N-1}\sum_i\tfrac12m v_i^2$
- Virial pressure: $P=\frac{1}{A}\Big(Nk_BT+\tfrac12\sum_{i<j}\mathbf r_{ij}\cdot\mathbf F_{ij}\Big)$
- Diffusion constant from the mean-square displacement: $\langle|\mathbf r(t)-\mathbf r(0)|^2\rangle\simeq4Dt$

### Assumptions

- Classical mechanics (no quantum effects; fine for argon above about 30 K).
- Pairwise additive forces; no three-body terms.
- Two dimensions: the thermodynamics of 2D matter differs in detail from 3D (for example melting).

### Method

- Velocity Verlet with Δt = 0.004 τ; linked cells of side ≥ r_c.
- Thermostat on: Berendsen weak coupling with relaxation time 0.5 τ. It sets the temperature but does not generate an exact canonical ensemble.
- Mean-square displacement uses unwrapped coordinates since the last reset or change.

### How it is checked

- Isolated system: total energy stays within 0.1 % of the kinetic energy over 10⁴ steps (unit test).
- Measured speed distribution of a dilute hot gas agrees with 2D Maxwell–Boltzmann within statistical error (unit test, chi-square).
- Total momentum stays zero to rounding error (unit test).
- Dilute gas pressure approaches the ideal-gas value ρk_BT (unit test).

### Limits

- A few hundred molecules: phase boundaries are blurred by finite size, and boundaries between phases fluctuate strongly.
- The thermostat rescales all velocities together, which slightly distorts dynamics such as diffusion.

### References

- M. P. Allen, D. J. Tildesley. Computer Simulation of Liquids, 2nd ed., Oxford University Press (2017).
- D. Frenkel, B. Smit. Understanding Molecular Simulation, 2nd ed., Academic Press (2002).
- H. J. C. Berendsen et al. (1984). Molecular dynamics with coupling to an external bath. J. Chem. Phys. 81, 3684–3690. <https://doi.org/10.1063/1.448118>
- L. Verlet (1967). Computer “experiments” on classical fluids. Phys. Rev. 159, 98–103. <https://doi.org/10.1103/PhysRev.159.98>

<a id="heat"></a>
## Heat flow in a plate

*How does heat find its way from hot to cold?*

Branches: Thermodynamics, Materials physics, Applied physics. Computation: CPU.

Heat conduction in a thin, uniform plate 20 × 12.5 cm with no heat loss through its faces. Temperatures are in °C; material sets the thermal diffusivity α. Painted regions either set an initial temperature, or are held fixed like a heater or a cold block.

### Equations

- Heat equation (Fourier conduction): $\frac{\partial T}{\partial t}=\alpha\nabla^2T,\qquad \alpha=\frac{k}{\rho c_p}$
- Explicit scheme, stable for r ≤ 1/4: $T^{n+1}_{ij}=T^n_{ij}+r\left(T^n_{i+1,j}+T^n_{i-1,j}+T^n_{i,j+1}+T^n_{i,j-1}-4T^n_{ij}\right),\quad r=\frac{\alpha\Delta t}{\Delta x^2}=0.24$
- Spreading of a point of heat (infinite plate): $T(r,t)=T_0+\frac{Q}{4\pi\alpha t}e^{-r^2/4\alpha t}$

### Assumptions

- Constant material properties; no radiation or convection from the faces.
- Insulated edges: zero heat flux. Fixed edges: held at one temperature.
- Held regions act as ideal reservoirs that supply or absorb any heat needed.

### Method

- Forward-time centred-space finite differences on 160 × 100 cells (Δx = 1.25 mm). The time step follows from the material: about 3 ms for copper, 1.1 s for glass.
- Total heat readout: the sum of T over the plate. With insulated edges and nothing held it must stay constant.

### How it is checked

- With insulated edges and no held regions, the sum of temperatures is constant to 10⁻¹⁰ (unit test).
- A Gaussian spot’s peak decays as the exact 2D solution within 1 % once wider than a few cells (unit test).
- Steady state between two reservoirs is linear within 0.5 % (unit test).

### Limits

- Explicit stepping is slow for long times; the time step cannot exceed the stability limit.
- Thin-plate model: no temperature variation through the thickness.

### References

- J. Crank. The Mathematics of Diffusion, 2nd ed., Oxford University Press (1975).
- F. P. Incropera et al. Fundamentals of Heat and Mass Transfer, 7th ed., Wiley (2011), Table A.1 for diffusivities.

<a id="fluid"></a>
## Flow past obstacles

*Why does wind behind a pole start to swing from side to side?*

Branches: Fluid dynamics, Atmospheric physics, Physical oceanography, Nonlinear dynamics and chaos. Computation: GPU.

Two-dimensional incompressible, constant-density flow in a channel of height H and length 2H. A uniform stream enters on the left and leaves on the right; top and bottom walls are free-slip; obstacles are solid. Drag on the stage to push the fluid and add dye.

### Equations

- Incompressible Navier–Stokes (density absorbed into p): $\frac{\partial\mathbf u}{\partial t}+(\mathbf u\cdot\nabla)\mathbf u=-\nabla p+\nu\nabla^2\mathbf u+\mathbf f,\qquad \nabla\cdot\mathbf u=0$
- Pressure projection enforcing incompressibility: $\nabla^2p=\nabla\cdot\mathbf u^*,\qquad \mathbf u=\mathbf u^*-\nabla p$
- Dye is a passive tracer carried by the flow: $\frac{\partial c}{\partial t}+\mathbf u\cdot\nabla c=0$
- Reynolds and Strouhal numbers: $Re=\frac{UD}{\nu},\qquad St=\frac{fD}{U}$

### Assumptions

- Two dimensions: real wakes above Re ≈ 190 become three-dimensional.
- Constant density; no temperature or free surface.
- Dye does not affect the flow, and is not the fluid’s mass.

### Method

- Stam’s stable-fluids scheme on a 256 × 128 collocated grid: second-order semi-Lagrangian advection, implicit viscosity by 20 Jacobi sweeps, pressure by 40 Jacobi sweeps.
- Δt = 0.5 Δx / max(U, 0.5).
- Semi-Lagrangian advection adds numerical diffusion, so the effective viscosity is larger than ν, and the stated Re is an upper bound.
- Dye advection is not conservative: total dye can drift by a few percent, which is reported.

### How it is checked

- Divergence after projection, |∇·u|Δx/U, is reported live. Behind a cylinder its RMS stays near 10⁻³ and its maximum away from the obstacle surface below 1 % (browser test).
- With no obstacle, uniform inflow stays uniform to rounding error (browser test).

### Limits

- Coarse grid: thin boundary layers are not resolved, so drag and separation points are not quantitative.
- Collocated grid: the projection is least consistent in the layer of cells touching an obstacle, where the local divergence reaches about 5 % of U/Δx; collocated grids also allow small checkerboard pressure errors.
- Stirring forces are not physical apparatus, just a way to play.

### References

- J. Stam (1999). Stable fluids. Proc. SIGGRAPH ’99, 121–128. <https://doi.org/10.1145/311535.311548>
- C. H. K. Williamson (1996). Vortex dynamics in the cylinder wake. Annu. Rev. Fluid Mech. 28, 477–539. <https://doi.org/10.1146/annurev.fl.28.010196.002401>
- D. J. Tritton. Physical Fluid Dynamics, 2nd ed., Oxford University Press (1988).

<a id="turing"></a>
## Turing patterns

*How do spots and stripes paint themselves?*

Branches: Biophysics, Complex systems, Chemical physics, Nonlinear dynamics and chaos. Computation: GPU.

The Gray–Scott model: chemical U is fed in and converted to V by the autocatalytic reaction U + 2V → 3V; V decays. Both diffuse, U twice as fast as V. Concentrations and time are dimensionless, following Pearson’s numerical experiments.

### Equations

- Feed chemical: $\frac{\partial u}{\partial t}=D_u\nabla^2u-uv^2+F(1-u)$
- Activator: $\frac{\partial v}{\partial t}=D_v\nabla^2v+uv^2-(F+k)v$
- Pearson’s dimensionless setup: $D_u=2\times10^{-5},\ D_v=10^{-5},\ \Delta x=\frac{2.5}{256},\ \Delta t=1$

### Assumptions

- Well-mixed chemistry at each point; no fluid flow.
- Periodic boundaries: the square tiles the plane.
- Concentrations are dimensionless.

### Method

- Forward Euler with the five-point Laplacian on the GPU; $D\Delta t/\Delta x^2\approx0.21$, within the stability limit 0.25.
- Concentrations are clamped to [0, 1] each step as a guard; in normal operation this bound is never reached.

### How it is checked

- The GPU update matches a CPU implementation of the same update to 10⁻⁵ after 100 steps (browser test).
- The uniform state u = 1, v = 0 is a fixed point (unit test).

### Limits

- This is a model of pattern formation, not of a particular organism.
- Colour shows v only.

### References

- A. M. Turing (1952). The chemical basis of morphogenesis. Phil. Trans. R. Soc. Lond. B 237, 37–72. <https://doi.org/10.1098/rstb.1952.0012>
- J. E. Pearson (1993). Complex patterns in a simple system. Science 261, 189–192. <https://doi.org/10.1126/science.261.5118.189>
- P. Gray, S. K. Scott (1984). Autocatalytic reactions in the isothermal, continuous stirred tank reactor. Chem. Eng. Sci. 39, 1087–1097. <https://doi.org/10.1016/0009-2509(84)87017-7>

<a id="kuramoto"></a>
## Fireflies falling into step

*How do thousands of fireflies start flashing together with no leader?*

Branches: Complex systems, Biophysics, Nonlinear dynamics and chaos, Statistical mechanics. Computation: CPU.

N phase oscillators, each with its own natural frequency drawn from a Lorentzian distribution, all coupled equally to all others. Each firefly flashes when its phase passes zero. Southeast Asian firefly swarms synchronise like this.

### Equations

- Kuramoto model in mean-field form: $\dot\theta_i=\omega_i+\frac KN\sum_{j=1}^N\sin(\theta_j-\theta_i)=\omega_i+Kr\sin(\psi-\theta_i)$
- Order parameter: r = 0 incoherent, r = 1 perfect sync: $re^{i\psi}=\frac1N\sum_je^{i\theta_j}$
- Exact result for a Lorentzian of half-width γ, N → ∞: $K_c=\frac{2}{\pi g(0)}=2\gamma,\qquad r_\infty=\sqrt{1-K_c/K}$

### Assumptions

- All-to-all coupling; real fireflies see only nearby neighbours.
- Phase-only oscillators: amplitudes do not matter.

### Method

- Fourth-order Runge–Kutta, Δt = 0.02 s.
- Natural frequencies are Lorentzian quantiles, randomly assigned, which reduces sampling noise in the frequency distribution.
- Sweep: K stepped from 0 to 4; r averaged over the last half of each 60 s run.

### How it is checked

- With K = 0, r stays near its incoherent value ~1/√N (unit test).
- Measured r(K) for N = 2000 matches $\sqrt{1-2\gamma/K}$ within 0.05 for K ≥ 1.5 K_c (unit test).

### Limits

- Finite N blurs the transition.
- Flash brightness is a display of cos θ, not a model of firefly light chemistry.

### References

- Y. Kuramoto (1975). Self-entrainment of a population of coupled non-linear oscillators. Lecture Notes in Physics 39, 420–422. <https://doi.org/10.1007/BFb0013365>
- S. H. Strogatz (2000). From Kuramoto to Crawford: exploring the onset of synchronization in populations of coupled oscillators. Physica D 143, 1–20. <https://doi.org/10.1016/S0167-2789(00)00094-4>
- J. Buck (1988). Synchronous rhythmic flashing of fireflies. II. Q. Rev. Biol. 63, 265–289. <https://doi.org/10.1086/415929>

<a id="decay"></a>
## Radioactive decay

*If each nucleus decays at random, why is the half-life so precise?*

Branches: Nuclear physics, Medical physics, Statistical mechanics. Computation: CPU.

Each nucleus decays independently with constant probability per unit time. QPhy runs the individual random events (Monte Carlo) and compares them with the exact solution of the decay equations (Bateman).

### Equations

- Decay equations for a parent and a radioactive daughter: $\frac{dN_A}{dt}=-\lambda_AN_A,\qquad \frac{dN_B}{dt}=\lambda_AN_A-\lambda_BN_B,\qquad \lambda=\frac{\ln2}{t_{1/2}}$
- Bateman solution with no daughter at t = 0: $N_B(t)=N_{A0}\frac{\lambda_A}{\lambda_B-\lambda_A}\left(e^{-\lambda_At}-e^{-\lambda_Bt}\right)$
- Per-nucleus probability used by the Monte Carlo: $P(\text{decay in }\Delta t)=1-e^{-\lambda\Delta t}$

### Symbols

- t_{1/2}: I-131: 8.0252 d; Mo-99: 65.976 h; Tc-99m: 6.0072 h; C-14: 5700 y

### Assumptions

- Decay constants are fixed by the nucleus and unaffected by environment (true to high precision for these decays).
- Mo-99 decays to Tc-99m with branching 0.876 in reality; QPhy routes every decay to Tc-99m for clarity and says so here.
- Grandchildren (Tc-99, Xe-131, N-14) are treated as stable on these timescales.

### Method

- Exact per-step decay probability $1-e^{-\lambda\Delta t}$ with a seeded random number generator, so runs are reproducible.
- Half-life fit: least-squares line through ln N_A against time.

### How it is checked

- Mean of 200 Monte Carlo runs agrees with the Bateman solution within 3 standard errors (unit test).
- Fitted half-life from 10 000 nuclei is within 3 % of the input (unit test).

### Limits

- Small samples deviate from the exponential: that is physics, not error.

### References

- H. Bateman (1910). The solution of a system of differential equations occurring in the theory of radioactive transformations. Proc. Camb. Phil. Soc. 15, 423–427.
- IAEA LiveChart of Nuclides (half-lives and branching). <https://www-nds.iaea.org/relnsd/vcharthtml/VChartHTML.html>
- Laboratoire National Henri Becquerel, recommended data (DDEP). <http://www.lnhb.fr/home/nuclear-physics-table/>

<a id="ct-scan"></a>
## How a CT scanner sees inside

*How can shadows from many angles become a picture of a slice?*

Branches: Medical physics, Applied physics, Mathematical physics, Experimental physics. Computation: CPU.

Parallel-beam X-ray CT of the modified Shepp–Logan head phantom. Each projection is the exact line integral of attenuation through the phantom; reconstruction is filtered back projection, the classic algorithm behind CT.

### Equations

- Radon transform: one projection: $p_\theta(t)=\int f(x,y)\,\delta(x\cos\theta+y\sin\theta-t)\,dx\,dy$
- Beer–Lambert law; with noise I is a Poisson count: $I=I_0\,e^{-\mu p_\theta(t)}\ \Rightarrow\ p=-\tfrac1\mu\ln\frac{I}{I_0}$
- Filtered back projection: $f(x,y)=\int_0^\pi(p_\theta*h)(x\cos\theta+y\sin\theta)\,d\theta,\quad \hat h(\omega)=|\omega|$

### Assumptions

- Monochromatic, parallel beams; no scatter, no beam hardening, ideal detectors.
- The phantom is a standard test object of ellipses, not a real head.

### Method

- Analytic line integrals through ellipses on 256 detector bins.
- Spatial-domain convolution with the discrete Ram-Lak or Shepp–Logan kernel, then linear-interpolated back projection on a 200 × 200 grid.
- The scanner adds angles progressively while running; reconstruction updates with each.

### How it is checked

- Analytic projections agree with numerical line integrals through the pixel phantom within 0.5 % (unit test).
- Noise-free full-scan reconstruction has RMS error below 0.05 of the phantom range in the interior (unit test).

### Limits

- Values near sharp edges show ringing (Gibbs) because the filter is band-limited.
- Clinical CT uses fan or cone beams and iterative reconstruction; the principle is the same.

### References

- L. A. Shepp, B. F. Logan (1974). The Fourier reconstruction of a head section. IEEE Trans. Nucl. Sci. 21, 21–43. <https://doi.org/10.1109/TNS.1974.6499235>
- A. C. Kak, M. Slaney. Principles of Computerized Tomographic Imaging, IEEE Press (1988); SIAM reprint (2001), ch. 3.
- P. Toft (1996). The Radon Transform: Theory and Implementation. PhD thesis, Technical University of Denmark.

<a id="relativity"></a>
## Spacetime and simultaneity

*Can two events be simultaneous for you and not for me?*

Branches: Special relativity, Electromagnetism, Particle physics. Computation: Analytic.

Flat spacetime in one space dimension. Units: time in years, distance in light-years, so light travels at 45°. The lab frame is drawn square; the moving frame’s axes are the Lorentz-transformed images of its x′ = 0 and t′ = 0 lines.

### Equations

- Lorentz transformation: $ct'=\gamma(ct-\beta x),\qquad x'=\gamma(x-\beta ct),\qquad \gamma=\frac1{\sqrt{1-\beta^2}}$
- Invariant interval (positive: timelike, zero: lightlike, negative: spacelike): $s^2=c^2\Delta t^2-\Delta x^2$
- Proper time along a worldline: $\tau=\int\sqrt{1-\beta(t)^2}\,dt$

### Assumptions

- Inertial frames in flat spacetime; no gravity.
- Instantaneous turnaround for the travelling twin (acceleration does not change the result for the coasting legs).

### Method

- Exact formulas. Every coordinate shown in the readouts is computed, not read from the drawing.

### How it is checked

- The interval between any two events is identical in both frames to 10⁻¹² (unit test and live readout).
- Composition of two boosts equals one boost with relativistic velocity addition (unit test).

### Limits

- One spatial dimension: no aberration or Thomas rotation.

### References

- E. F. Taylor, J. A. Wheeler. Spacetime Physics, 2nd ed., W. H. Freeman (1992).
- A. Einstein (1905). Zur Elektrodynamik bewegter Körper. Ann. Phys. 322, 891–921. <https://doi.org/10.1002/andp.19053221004>

<a id="black-hole"></a>
## Black hole and its light

*What would you actually see near a black hole?*

Branches: General relativity, Astrophysics, Gravitational-wave astronomy. Computation: GPU.

Light rays (null geodesics) in the exterior Schwarzschild spacetime of a non-rotating black hole of mass M, in units where G = c = 1, traced backward from the camera for every pixel. A thin, opaque disk in the equatorial plane emits as a blackbody with a standard thin-disk temperature profile; its gas moves on circular geodesics.

### Equations

- Schwarzschild metric: $ds^2=-\left(1-\frac{2M}{r}\right)dt^2+\left(1-\frac{2M}{r}\right)^{-1}dr^2+r^2d\Omega^2$
- Photon orbit equation in its plane, b = impact parameter: $\frac{d^2u}{d\varphi^2}+u=3Mu^2,\quad u=\frac1r,\qquad \left(\frac{du}{d\varphi}\right)^2=\frac1{b^2}-u^2(1-2Mu)$
- Frequency shift of light from orbiting gas (L_z: photon angular momentum about the disk axis per unit energy): $g=\frac{\nu_\text{obs}}{\nu_\text{em}}=\frac{\sqrt{1-3M/r}}{1-\Omega L_z},\quad \Omega=\sqrt{M/r^3}$
- Disk temperature profile and observed blackbody: $T(r)\propto r^{-3/4}\left(1-\sqrt{r_\text{in}/r}\right)^{1/4},\qquad I_\text{obs}\propto g^4T^4,\quad T_\text{obs}=gT$

### Symbols

- M: mass; all lengths in units of GM/c²
- r_s=2M: event horizon
- 3M: photon sphere
- 6M: innermost stable circular orbit
- 3\sqrt3M: critical impact parameter: shadow radius

### Assumptions

- Non-rotating, uncharged black hole (Schwarzschild). A spinning (Kerr) hole would make the shadow asymmetric.
- Geometrically thin, optically thick disk; no disk thickness, no corona, no jets, no absorption along the ray.
- Newtonian-form thin-disk temperature profile (zero torque at the inner edge); the relativistic Page–Thorne corrections are not included.
- The camera is a static observer at radius r.

### Method

- Fragment shader: each pixel defines a direction; the photon’s orbital plane contains the camera position and that direction. The orbit equation is integrated with fourth-order Runge–Kutta in φ with a step that shrinks near the hole.
- Disk hits are found by a sign change of the height above the equatorial plane, with linear interpolation of the crossing radius.
- Colour: blackbody chromaticity (CIE 1931) at the observed temperature; brightness passes through an exposure curve. The disk temperature is a free parameter chosen for visible colour.

### How it is checked

- Bending agrees with the post-Newtonian series to fourth order in M/b within 0.3 % for b = 20 to 100 M (unit test).
- Rays with b slightly below $3\sqrt3M$ are captured and slightly above escape (unit test).
- Redshift factor reduces to $\sqrt{1-3M/r}$ for photons emitted perpendicular to the gas motion (unit test).

### Limits

- Not a picture of a specific observed black hole. Real images (for example from the Event Horizon Telescope) are at radio wavelengths and blurred by finite resolution.
- Rays that orbit many times near the photon sphere are cut off after a fixed number of steps and shown black.
- The star field is procedural decoration placed on the celestial sphere; only its distortion is physics.

### References

- J.-P. Luminet (1979). Image of a spherical black hole with thin accretion disk. Astron. Astrophys. 75, 228–235. <https://ui.adsabs.harvard.edu/abs/1979A%26A....75..228L/abstract>
- O. James, E. von Tunzelmann, P. Franklin, K. S. Thorne (2015). Gravitational lensing by spinning black holes in astrophysics, and in the movie Interstellar. Class. Quantum Grav. 32, 065001. <https://doi.org/10.1088/0264-9381/32/6/065001>
- N. I. Shakura, R. A. Sunyaev (1973). Black holes in binary systems. Observational appearance. Astron. Astrophys. 24, 337–355. <https://ui.adsabs.harvard.edu/abs/1973A%26A....24..337S/abstract>
- S. M. Carroll. Spacetime and Geometry, Addison-Wesley (2004), ch. 5.

<a id="cosmology"></a>
## The expanding universe

*How old is the universe, and what is it made of?*

Branches: Cosmology, General relativity, Astrophysics. Computation: CPU.

A homogeneous, isotropic universe described by the scale factor a(t), normalised to 1 today. Its expansion follows the Friedmann equation from general relativity, with densities given as fractions Ω of the critical density today.

### Equations

- Friedmann equation: $H(a)^2=H_0^2\left(\Omega_ra^{-4}+\Omega_ma^{-3}+\Omega_ka^{-2}+\Omega_\Lambda\right),\quad \Omega_k=1-\Omega_r-\Omega_m-\Omega_\Lambda$
- Age, comoving distance, redshift: $t(a)=\int_0^a\frac{da'}{a'H(a')},\qquad \chi(z)=\int_0^z\frac{c\,dz'}{H(z')},\qquad 1+z=\frac1a$
- Luminosity distance (S_k includes spatial curvature): $D_L=(1+z)\,S_k(\chi)$

### Assumptions

- Perfect homogeneity and isotropy on large scales.
- Dark energy is a cosmological constant.
- Neutrinos treated as massless radiation.

### Method

- Simpson integration of the age and distance integrals (thousands of points, substitution $a=u^2$ near the Big Bang).
- The animation advances cosmic time and places galaxies at physical distance $a(t)\,\chi$; the photon’s comoving distance obeys $d\chi/dt=-c/a$.
- A galaxy is drawn only once its light has had time to reach us, $\chi<\eta(t)=\int_0^t c\,dt/a$. Its colour comes from the redshift of that light, $1+z=a(t)/a(t_e)$ with $\eta(t_e)=\eta(t)-\chi$.
- Galaxy light is approximated by a 6000 K blackbody; a redshifted blackbody is exactly a blackbody at $T/(1+z)$, converted to colour through the CIE 1931 observer.

### How it is checked

- Matter-only universe: age equals $\tfrac23H_0^{-1}$ within 10⁻⁴ (unit test).
- Planck 2018 parameters give 13.79 Gyr, matching the published 13.787 ± 0.020 Gyr within 0.05 Gyr (unit test).
- Low-redshift distances approach the Hubble law $cz/H_0$ (unit test).
- The particle horizon is exactly $2c/H_0$ for a matter-only universe and about 14.1 Gpc (46 billion light-years) for Planck 2018 (unit test).
- A redshifted blackbody spectrum has exactly the shape of a blackbody at $T/(1+z)$ (unit test).

### Limits

- No structure formation, inflation, or the physics of the hot early universe.
- Galaxy positions are random markers in a flat slice; real galaxies cluster into filaments and voids.
- Brightness is dimmed as $(1+z)^{-2}$ for display; true surface brightness falls as $(1+z)^{-4}$ and distant galaxies would be far fainter.
- Real galaxy spectra are not blackbodies; the colours show the direction of the shift, not a measured colour.

### References

- Planck Collaboration (2020). Planck 2018 results. VI. Cosmological parameters. A&A 641, A6. <https://doi.org/10.1051/0004-6361/201833910>
- D. W. Hogg (1999). Distance measures in cosmology. arXiv:astro-ph/9905116. <https://arxiv.org/abs/astro-ph/9905116>
- A. G. Riess et al. (2022). A comprehensive measurement of the local value of the Hubble constant. ApJL 934, L7. <https://doi.org/10.3847/2041-8213/ac5c5b>
