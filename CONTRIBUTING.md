# Contributing to QPhy

Thank you for considering a contribution. QPhy's claim is that every visual comes from a
computation that was actually performed, so the bar here is evidence rather than features:
**a change that touches a number needs something that shows the number is right.**

## Setup

```
npm install
npx playwright install chromium     # once, for the browser and GPU checks
npm run dev
```

Before opening a pull request:

```
npm run lint          # eslint; 0 errors required, warnings are declared debt
npm run typecheck     # tsc --noEmit
npm test              # 99 unit tests across the engines
npm run build         # production build
npm run test:browser  # GPU solvers against their CPU twins
npm run test:contrast # WCAG AA audit, both themes, desktop and phone
```

The last two need a build first and are the two CI runs as a separate `gpu` job.

## Where things go

- **`src/engines/`** — the physics. Pure TypeScript, no React, no DOM. A solver here should be
  callable from a test with no browser.
- **`src/gl/`** — WebGL 2 solvers. **Every GPU scheme must have a CPU twin** and a test comparing
  them; `npm run test:browser` runs six such comparisons and reports the residual against a stated
  limit.
- **`src/studies/<id>/`** — one study: `meta.ts` for the metadata and model card, `View.tsx` for the
  drawing. Register it in `src/studies/registry.ts`.
- **`src/ui/`**, **`src/app/`**, **`src/atlas/`** — the interface.

**The boundary is enforced by the linter.** `src/engines` and `src/gl` may not import React or
anything from the interface layer. That rule is in `eslint.config.js` and it is not advisory.

## Adding a study

A study is not finished when it draws. It is finished when it can say what it computed.

1. `meta.ts` carries `id`, `title`, a real `question`, `branches`, `threads`, `theme`, `compute`,
   the `params` with units and sensible ranges, `presets`, `investigations`, and the model card.
2. **The model card is the point.** It must state the equations, the assumptions, the numerical
   method, how the implementation was validated, the limits, and references. If a quantity is a
   display choice rather than a computed value — a brightness exponent, a trail length — say so in
   the card. Do not let a decorative choice pass as physics.
3. **References with DOIs are checked.** All 32 DOIs currently in the tree resolve and point at the
   paper cited. Keep it that way.
4. Use **`stageUnit(box)`** from `src/ui/stage.tsx` for every length, line width, font size and halo
   radius. Hard-coded pixel counts are the single most common defect this codebase has had: they
   make a drawing that looks right at one canvas size and thin at every other.
5. Posters for the home page are **real renders of the running simulation**, captured by
   `scripts/posters.mjs`. Nothing is hand-drawn. A changed visual silently invalidates its poster,
   so recapture it.

## Rules the project holds itself to

- **Every visual comes from the computed physics.** Where a value is chosen for legibility rather
  than derived, the model card says so.
- **State limits, not just results.** Each study says where its model stops being valid.
- **Distinguish a simulation from an illustration.** A quantitative solver, a simplified teaching
  model and a conceptual picture are three different things and should never be presented alike.
- **A test must prove it measured something.** This repository has been bitten several times by
  checks that passed while looking at the wrong thing — an audit that visited six routes and never
  asked what rendered, a mode test that wrote the wrong storage key. New checks assert their own
  scope: how many nodes they measured, which page they landed on, how many checks ran.
- **Never claim a check passed unless it ran.** Pull request descriptions state what was actually
  executed and what was not.
- **Accessibility is measured, not assumed.** The contrast audit resolves colours by painting to a
  canvas and reading the pixel, because parsing colour strings gives false results on modern colour
  functions.
- The word "fake" is not used anywhere in the product.

## Pull requests

Say what you changed, why, what you ran, and what you did not run. A finding you could not fix is
worth more written down than left out. If a number in the description came from a measurement, say
which machine produced it — a result from one Playwright version is not a result from another, and
this project has lost a day to exactly that.

## Licence

MIT, copyright A. S. M. Jahir Hossain. By contributing you agree your contribution is licensed the
same way. QPhy is built with AI assistance and says so; contributions made with AI assistance are
welcome on the same terms, provided you have verified they run and do not reproduce licensed
material.
