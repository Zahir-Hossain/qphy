# Changelog

All notable changes to QPhy. Dates are the commit dates. The project is private and unreleased, so
there are no version tags yet; `0.2.0` in `package.json` is the working version.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) loosely.

## Unreleased

### Changed
- **The product is renamed from `phy` to QPhy** (`053977d`, 4 Dec 2026). `phy` is the established
  open-source manual-curation GUI for electrophysiology spike sorting, published on PyPI, and
  scientific software colliding with scientific software is the collision this studio least wants.
  72 substitutions across 51 files. Roughly fifty alternatives were tested on npm, PyPI and GitHub
  first; several of the best were occupied *by physics libraries*. Known cost, accepted: a leading
  `Q` reads as quantum, and quantum is about a quarter of what QPhy covers.
  - The two `localStorage` keys, `phy.saved.v1` and `phy.mode.v1`, are deliberately unchanged.
    Renaming them would silently discard saved setups.
  - CSV exports are now named `qphy-*.csv`.
  - The README acknowledges the other `phy` and links to it.

### Added
- **eslint** (`046d559`, 4 Dec 2026), using PlotProof's configuration as the template so the two
  repositories lint alike, plus an architectural rule: `src/engines` and `src/gl` may not import
  React or the interface layer. The boundary already held; the rule stops it quietly failing.
  - The first run reported 337 problems. Each rule was judged rather than bulk-fixed: the React
    Compiler rules (`refs`, 229 sites; `purity`; `immutability`) are turned off as a mismatch,
    since every hit is the same canvas-simulation pattern and QPhy does not use the compiler.
    `exhaustive-deps` (52) and `no-explicit-any` (30) remain as visible warnings.
  - Eleven errors fixed.

### Fixed
- **All 7 npm advisories cleared** (`c4c1fc1`, 4 Dec 2026): 2 critical, 1 high, 4 moderate, all
  reachable only through `vite` and `vitest`, none shipping in the built site. `vite` 5.4.21 → 8.4.1,
  `vitest` 2.1.9 → 5.1.2, `@vitejs/plugin-react` 4.7.0 → 6.3.1. `npm audit` now reports 0.
  - The CVSS 9.8 advisory (GHSA-5xrq-8626-4rwp) never applied here: no script passes `--ui`, so the
    Vitest UI server is never started.
- **A latent flaky test made explicit.** The two-coherent-sources ripple-tank test steps a 220×220
  grid 1600 times and takes about 5.5 s, already over vitest's 5 s default. Measured at 5.46–5.71 s
  on the old stack and 5.37–5.73 s on the new, so the upgrade did not slow it — but in full-suite
  mode the old stack passed 3 of 3 runs and the new failed 3 of 3. A 30 s budget is now declared;
  the assertion is unchanged.
- **The Maxwell–Boltzmann chi-squared test now asserts its own scope.** It computed `dof`, the
  number of bins passing the `e > 5` cut, then discarded it while comparing against a threshold
  hard-coded for "~15 degrees of freedom". A run where few bins qualified would have been tested far
  more leniently with nobody the wiser. Measured `dof = 16`; it now asserts `dof >= 14`.
- **The contrast audit and GPU checks must prove they measured something** (`95ead9f`, 29 Nov 2026).
  The audit had printed 12 of 12 PASS while four of those checks were measuring the home page,
  because an unknown study id falls through to home rather than erroring. Checks now assert the
  page they landed on, count the nodes they measured against a floor, and report BROKEN separately
  from a contrast failure.

### Verified
- All **32 DOIs** in the model cards resolve and point at the paper cited (4 Dec 2026), checked
  against CrossRef metadata by author, year and title. They had previously been recorded as
  "written from knowledge, spot-checked only".
- CI green on `053977d`: lint 0 errors, typecheck clean, 99/99 unit tests, production build clean,
  6/6 GPU solver checks (largest residual 6.325e-3 against a 0.01 limit), 12/12 contrast checks with
  0 nodes below AA.

### Known and not yet addressed
- No deployed public demonstration.
- No competitor analysis against PhET, myPhysicsLab and the other collections.
- Frame rate has never been measured on real hardware; all figures come from software rendering.
- 84 lint warnings stand as declared debt.
- 6 screenshots for 30 studies.
- The GitHub repository is still named `phy`.

## Earlier

Sessions 1–4 (November 2026) built the thirty studies, the atlas, the control rail, the model cards,
the watch/lab modes, CSV export and shareable setups, and reworked eleven study visuals after a
measurement showed most "thin" drawings shared one root cause: lengths written as fixed pixel counts.
That work predates this changelog and is recorded in `phy/handoff.md` in the project notes.
