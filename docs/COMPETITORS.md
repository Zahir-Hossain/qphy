# What else exists, and why QPhy exists anyway

4 December 2026. Written because the brief requires it before release and because QPhy had been
built without it, which is the wrong order. Everything below is from the projects' own pages,
read on 4 December. Where a page could not be retrieved it is marked **unconfirmed** rather than
filled in from memory.

**The short version: QPhy cannot win on breadth and should not try. Its defensible claim is that
it treats the model as part of the product, and on the evidence below exactly one other project
does any of that, in one subject area, with dimensionless units.**

## The field

### PhET Interactive Simulations — the giant

University of Colorado Boulder, founded 2002 by Nobel laureate Carl Wieman. Written in HTML5, with
legacy Java and Flash simulations. Covers Physics, Maths & Statistics, Chemistry, Earth & Space and
Biology. The About page states "All simulations are open source".

- **Licence:** simulations published before 29 March 2026 are **CC BY 4.0**, freely usable
  commercially or non-commercially with a specified attribution line, with the PhET logo required
  to stay visible and unaltered. The brand may not be used promotionally without a separate licence.
- **Unconfirmed:** the licence for simulations published *after* 29 March 2026. PhET's own HTML5
  licensing page is titled "Historical Software Agreement" and marked "outdated and no longer
  maintained"; the current licensing page and the source-code page both returned empty when
  fetched. **The source licence of the HTML5 simulation code is therefore not established here.**
  It matters if we ever want to reuse anything of theirs and should be settled before that happens.

**What PhET does better than us, and it is not close:** reach, pedagogical research behind every
interaction, classroom testing, translation into dozens of languages, institutional credibility,
and simply the number of simulations. Twenty-plus years and a university behind it.

**The gap.** PhET's own description of itself is about design principles and classroom testing. It
says nothing about exposing the equations, the numerical method, the assumptions or the limits.
A PhET simulation is a very well-made black box: you manipulate it and build intuition, but you
cannot read what it is solving or where the model stops being valid. For a school that is the right
design. For a physics undergraduate asking "but what is it actually integrating?", it is a wall.

### myPhysicsLab — the closest thing to a direct competitor

Erik Neumann, a software engineer in Seattle, since 2001, "a personal project to learn scientific
computing". Around 50 simulations. **Apache 2.0**, source on GitHub, offline builds downloadable.

**This is the project QPhy most resembles, and it undercuts our differentiation claim more than any
other.** Its home page says "Most of the simulation web pages show how the math is derived". It
names the Runge-Kutta method, explains collision handling, and describes the models as differential
equations solved numerically. That is genuine model transparency, by a competent person, under a
permissive licence.

**Where QPhy still differs, honestly:**

- **Scope.** myPhysicsLab is mechanics: springs, pendulums, rigid bodies, roller coasters, a
  brachistochrone, a vibrating string, molecules. QPhy spans nine families including optics,
  electromagnetism, quantum, statistical mechanics, relativity and cosmology.
- **Units.** myPhysicsLab states its units are "dimensionless" and only need to be internally
  consistent. QPhy's instruments carry real units and its CSV exports carry metadata, which is the
  difference between a teaching toy and something you can check against a textbook figure.
- **Validation as a visible artefact.** QPhy's GPU solvers each have a CPU twin and a published
  residual against a stated limit. Nothing on myPhysicsLab's page claims an equivalent.
- **Design.** A judgement, not a measurement: myPhysicsLab is utilitarian.

**Would contributing there be more valuable than building QPhy?** It is the one alternative in this
document that deserves a serious answer rather than a reflex. Apache 2.0, active, aligned in spirit.
The reason not to is scope: adding optics, quantum and cosmology to a mechanics-and-numerics project
would be rebuilding it rather than contributing to it, and the model-card-and-validation posture is
a different philosophy from "show how the math is derived" in prose. But this is a judgement call
and should be recorded as one.

### oPhysics — the teacher's collection

Tom Walsh, a retired high-school physics teacher. Roughly 130 topic pages across Kinematics, Forces,
Conservation, Waves, Light, E&M, Rotation, Fluids and Modern physics, plus tutorials, quizzes and
drawing tools. Built entirely in **GeoGebra**.

- **Licence:** "feel free to use any of the content on this site for non-profit educational
  purposes." **No source code is offered, and that is not an open-source licence** — commercial use
  is not granted and the work cannot be forked.
- **Transparency:** the site says nothing about equations, assumptions or methods.

Broad, generous, genuinely useful to teachers, and not a project anyone can build on.

### Falstad — the applets everyone links to

Paul Falstad. Widely linked by university physics departments and referenced on PhysicsForums and
institutional resource lists as Java applets for visualising maths and physics.

**Largely unconfirmed.** `falstad.com/mathphysics.html` could not be fetched, so the count, the
current technology, the licence and whether source is offered are all unestablished. Recorded as a
known gap rather than guessed at. Falstad's circuit simulator is widely known; whether the physics
applets are maintained, and under what terms, needs checking before any public claim is made.

## So why does QPhy exist

**Not because interactive physics in a browser is unserved.** It is very well served, by a project
with a Nobel laureate, a university and two decades on us. Any claim to novelty there would be
false and the brief forbids it.

The defensible claim is narrower:

> **QPhy is an interactive physics laboratory where the model is part of the product.**

Concretely, and these are things in the tree rather than aspirations:

1. **A model card per study** — equations, symbols, assumptions, numerical method, how the
   implementation was checked, limits, and references. All 32 DOIs verified to resolve to the paper
   cited.
2. **Every GPU solver has a CPU twin**, with the residual published against a stated limit. Six run
   in CI; the largest is 6.325e-3 against a limit of 0.01.
3. **Display choices are disclosed as display choices.** Where a brightness exponent or a trail
   length is chosen for legibility rather than derived, the card says so.
4. **Real units, CSV export with metadata, shareable setups** — the output is checkable against a
   textbook rather than only watchable.
5. **One product spanning novice to research level**, rather than choosing a school audience or a
   developer audience.

Of the four projects above, **only myPhysicsLab does any of (1)–(3), and only within mechanics with
dimensionless units.**

## What this means for how QPhy is presented

- **Never claim to be the first or the only.** PhET exists; say so, and link to it.
- **Do not compete on count.** 30 studies against hundreds is a losing frame. The frame is depth
  per study.
- **Lead with the model card**, because it is the thing nobody else at this scope has.
- Be careful with "laboratory". It should mean instruments and measurements you can export, which
  QPhy has, not merely "interactive".

## Not established

- **PhET's current simulation licence and source-code licence.** Both pages returned empty. This is
  the most important open item here and must be settled before reusing anything of theirs.
- **Falstad**, almost entirely — the site could not be fetched.
- **No hands-on use.** This is a documentary comparison from the projects' own pages. Nobody has sat
  down and used PhET, myPhysicsLab and oPhysics side by side with QPhy and written down what felt
  better and worse. That is the honest next step and it needs a person, not a fetch.
- Simulation counts are the projects' own figures or a count of links on their index pages, not
  independent audits.
