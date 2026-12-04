# QPhy

An interactive physics laboratory that runs in the browser: 30 studies across 47 branches of physics, each driven by a real solver, measured with instruments you can export, and documented with the equations, method, checks and limits behind it.

**[Open the live site →](https://zahir-hossain.github.io/qphy/)**  ·  no install, no sign-up, nothing to download

QPhy is Product 4 of the Scientific Open-Source Studio. Version 0.2.0.

The name is written **QPhy**. It was renamed from `phy` on 4 December 2026 because that name belongs to an established open-source tool: [`phy`](https://github.com/cortex-lab/phy), the manual-curation GUI for electrophysiology spike sorting, which is published on PyPI and unrelated to this project.

![The QPhy home page: a live, computed universe](docs/screenshots/home.png)

## What is in it

**A map of physics.** 60 branches in 9 families (motion and mechanics; fields and light; heat and chance; the quantum world; matter; nuclei and particles; space, time and cosmos; Earth, life and medicine; ways of doing physics), placed on a scale from 10⁻³⁵ m to 10²⁷ m. Each branch page gives its core ideas, governing equations, open questions, and the studies that touch it. Twelve threads (superposition, the harmonic oscillator, chaos, conservation, entropy, dispersion and more) connect studies across branches.

**30 studies.** Each one is a working experiment, not an animation:

| Study | Solver | Runs on |
|---|---|---|
| Ripple tank | Leapfrog finite differences, absorbing sponge | GPU |
| Interference and diffraction | Fraunhofer closed form | Exact |
| Thin films and structural colour | Characteristic matrices, CIE colour | Exact |
| Light as an electromagnetic wave | Yee FDTD, TMz | GPU |
| Electrons through two slits | Visscher staggered Schrödinger | GPU |
| Quantum wavepacket | Crank–Nicolson, transfer matrices | CPU |
| The hydrogen atom | Closed-form orbitals | Exact |
| Qubits and entanglement | Two-qubit state vector | CPU |
| Laser dynamics | Rate equations, adaptive Dormand–Prince | CPU |
| Energy bands in a crystal | Kronig–Penney | Exact |
| Blackbody radiation | Planck’s law, CIE colour | Exact |
| Electric fields and potential | Superposition, Verlet test charge | CPU |
| Charged particles in fields | Boris pusher | CPU |
| Orbits and gravity | Yoshida 4th order symplectic | CPU |
| Driven oscillator and resonance | RK4 with lock-in detection | CPU |
| Coupled oscillators and normal modes | Jacobi eigendecomposition | Exact |
| The vibrating drum | Bessel modes, Gauss–Legendre projection, synthesised sound | Exact |
| Pendulums and chaos | RK4 | CPU |
| The Lorenz attractor | RK4, Benettin Lyapunov exponent | CPU |
| Ising magnet | Metropolis and Wolff | CPU |
| Molecules: gas, liquid, crystal | Lennard-Jones velocity Verlet, cell lists | CPU |
| Heat flow in a plate | FTCS | CPU |
| Flow past obstacles | Stam stable fluids | GPU |
| Turing patterns | Gray–Scott reaction–diffusion | GPU |
| Fireflies falling into step | Kuramoto model, RK4 | CPU |
| Radioactive decay | Monte Carlo against Bateman | CPU |
| How a CT scanner sees inside | Radon transform, filtered back projection | CPU |
| Spacetime and simultaneity | Lorentz transformations | Exact |
| Black hole and its light | Per-pixel Schwarzschild geodesics | GPU |
| The expanding universe | Friedmann equations | CPU |

**Two ways in.** Every study opens in **Watch** mode: the experiment fills the screen, with one plain sentence about what you are seeing, one thing to try, and a row of scenes to jump between. No physics is needed to start. **Open the lab** (or press L) for the controls, instruments, measurements and the model card; the choice is remembered. The home page is a fall through the universe: a live galaxy field computed from the Friedmann equation, then nine chapters from 10²⁶ m down to the Planck length, each holding the experiments and branches that live at that scale. Each chapter's colour is computed from a real spectrum (the Sun's blackbody, Rayleigh-scattered daylight, the sodium and hydrogen lines, Cherenkov light).

Every study has presets, guided investigations (question, what to try, what to observe, what it means), live readouts that compare measurement with theory, a CSV export with metadata, shareable links that encode the full setup, undo and redo, and saved setups. The model card for each study is one click away: equations, symbols, assumptions, method, how it is checked, limits, references. The full set is in [docs/MODELS.md](docs/MODELS.md).

### Screenshots

Every frame below is a real render of the running simulation, captured in headless Chromium with
software WebGL. Nothing is mocked up or retouched, and each was checked to be a genuine frame
rather than a blank canvas before being committed.

![Turing patterns: how a leopard gets its spots](docs/screenshots/turing-patterns.png)

*Gray–Scott reaction–diffusion. The pattern is not drawn; it grows from two chemicals reacting and
spreading at different speeds.*

| | | |
|---|---|---|
| [Thin films](docs/screenshots/thin-film.png) | [Drum mode (3, 2)](docs/screenshots/drum-mode-3-2.png) | [Q-switched laser](docs/screenshots/laser-q-switch.png) |
| [Ripple tank](docs/screenshots/ripple-tank.png) | [Black hole](docs/screenshots/black-hole.png) | [Orbits](docs/screenshots/orbits.png) |
| [Hydrogen orbitals](docs/screenshots/hydrogen-3d.png) | [Maxwell's equations](docs/screenshots/maxwell-waves.png) | [The Lorenz attractor](docs/screenshots/lorenz-attractor.png) |
| [Ising magnet at criticality](docs/screenshots/ising-critical.png) | [Spacetime and simultaneity](docs/screenshots/relativity-lightcone.png) | [Electric fields](docs/screenshots/electric-field.png) |
| [Electrons through two slits](docs/screenshots/quantum-slits.png) | [The expanding universe](docs/screenshots/cosmology.png) | [The home page](docs/screenshots/home.png) |

16 of the 30 studies are pictured. The rest are in the running application.

## How it compares

QPhy is not the first interactive physics laboratory in a browser and does not claim to be.
[PhET](https://phet.colorado.edu/) has twenty years, a university and a Nobel laureate behind it,
and is better than QPhy at reach, pedagogy and breadth. [myPhysicsLab](https://www.myphysicslab.com/)
is Apache 2.0, shows how its mathematics is derived, and is the closest thing to a direct
counterpart. [oPhysics](https://ophysics.com) is a generous teacher-made collection built in
GeoGebra.

What QPhy does that those do not, at this scope: **it treats the model as part of the product.**
Every study carries a card stating its equations, assumptions, numerical method, how the
implementation was checked, its limits and its references. Every GPU solver has a CPU twin with a
published residual. Display choices are labelled as display choices. Readings carry real units and
export with metadata.

The full comparison, including what the other projects do better and what could not be verified, is
in [docs/COMPETITORS.md](docs/COMPETITORS.md).

## Run it

Requires Node 18 or later.

```sh
npm install
npm run dev          # http://localhost:5173
npm run build        # static site in dist/, relative paths, served from any folder
npm run preview      # serve the built site
```

GPU studies need WebGL 2 with floating-point render targets (any recent desktop browser, most phones). Where that is missing, the study says so instead of failing silently.

## Tests

```sh
npm test             # 99 unit tests: physics, numerics, app integrity
npm run typecheck
npm run test:browser # GPU solvers against CPU references in headless Chromium
```

`test:browser` needs Playwright and Chromium (`npm i -D playwright && npx playwright install chromium`, or set `PW` to a global Playwright install).

Latest results, with every test listed: [docs/VALIDATION.md](docs/VALIDATION.md). In short:

- 99 of 99 unit tests pass. They check conservation laws to the precision each scheme guarantees (leapfrog wave energy to 10⁻¹⁰, Visscher probability to 10⁻⁶, Yee field energy to 0.1 %), comparisons with exact results (Onsager’s magnetisation and energy, Bateman decay chains, Wagner–Lengyel giant pulses, Airy thin-film reflectance, post-Newtonian light bending to fourth order, Kronig–Penney limits, Planck 2018 age of the universe), statistical tests (Maxwell–Boltzmann chi-square, Monte Carlo against theory within standard errors), and the app’s own contracts (every link in the atlas resolves, every preset is a legal setting, every equation typesets, shared links round-trip).
- 6 of 6 browser checks pass: the ripple tank, quantum slits and Gray–Scott GPU solvers agree with independent 64-bit CPU implementations to 10⁻⁴ or better, and the fluid solver keeps uniform flow uniform and its divergence at the stated level.

The tests found and fixed real defects during development, among them a biased random number generator that skewed every Monte Carlo study, an error in the light bending calculation, a fluid diagnostic that reported the wrong divergence, and a preset silently clamped to a slider limit. Claims in the model cards were rewritten to match what the tests measure.

## Architecture

```
src/
  engines/     pure physics in TypeScript, no DOM: every CPU solver and the CPU references for the GPU solvers
  gl/          WebGL 2 solvers (float textures, ping-pong passes) and the GPU wrapper
  studies/     one folder per study: meta.ts (parameters, presets, investigations, model card) and View.tsx;
               watch.ts holds the plain-language Watch text and opening scene for every study
  atlas/       the 60 branches, 9 families and 12 threads
  ui/          study layout, controls, plots, run loop, URL state, saved setups
  app/         home (Universe.tsx: the live galaxy field; Journey.tsx: the nine scales), branch and thread pages, search, about
  lib/         colour science (OKLab ramps, CIE 1931, blackbody, spectra.ts for colours of real light), formatting, CSV export
tests/         unit tests (Vitest) and the browser check page
scripts/       screenshots, home page frames (posters.mjs, posters.py), browser test runner, docs generator
public/posters frames from the running simulations, used on the home page
docs/          MODELS.md and VALIDATION.md (generated)
```

Design rules that the code follows:

- **Physics is separate from presentation.** Engines take numbers and return numbers. Views only draw and wire controls. Every engine can be tested in Node.
- **Parameters are a schema.** Each study declares its parameters with units, ranges and defaults. The same schema drives the controls, the URL, saved setups, undo, and input sanitising.
- **A fixed solver time step.** Playback speed changes how many steps run per frame, never the step size, so a faster replay is the same calculation.
- **GPU solvers have CPU twins.** Every scheme that runs on the GPU also exists as a plain CPU implementation, and the browser checks compare them.
- **Pictures come from the physics.** Trails are computed paths, colours are computed spectra or field values, glows are drawn only where light or energy is. Display-only choices (exposure, exaggerated heights) are stated in the model card.
- **Claims are tested claims.** A model card line that says “unit test” or “browser test” refers to a test in this repository that checks that number.

Adding a study: create `src/studies/<id>/meta.ts` and `View.tsx`, register it in `src/studies/registry.ts`, put the solver in `src/engines/`, and add tests for every line in its “How it is checked” list. The integrity tests will fail until its branches, threads and presets are consistent.

## What has not been checked

- The browser checks ran on SwiftShader (software WebGL). Hardware GPUs have not been measured.
- Layout was reviewed from screenshots at 1440 × 900, 1024 × 700 and 390 × 844, not with assistive technology or automated accessibility tools.
- Headless screenshots use software rendering. Canvas trails with transparency draw slowly in Chromium's emulated GPU mode; this does not reflect real hardware, but frame rates on low-end phones have not been measured.
- Literature references were written from knowledge and spot-checked, not all resolved automatically.
- 13 of the 60 branches have no study yet; their pages say so.

## Authorship

Built by A. S. M. Jahir Hossain with substantial AI assistance (Claude, by Anthropic), which wrote most of the code, tests and model cards under his direction. Results were checked by running them, not by trusting the generated text; the record is in [docs/VALIDATION.md](docs/VALIDATION.md).

## Licences

QPhy is released under the MIT licence (see [LICENSE](LICENSE)). It bundles Syne, Newsreader and IBM Plex Sans (SIL Open Font License 1.1) through Fontsource, and uses KaTeX and React (MIT).
