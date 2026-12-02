# A visual vocabulary that works in any domain

Idea one-pager, 2026-12-02. Status: planned as Phase 8 (T20a–e).

## Problem statement

How might we make the drawings in every video look as deliberate as the Material Calm sketches, in biology, history or cooking as much as in programming, without hand-building a kit for each domain?

Two test drives show where drawings fall short today:
- **Compilers (2026-12-01).** The source code was drawn as a `grid`, so it read as a matrix, not a code block. The `code` primitive draws a proper block, but it fills a whole scene, so a drawing can't use it.
- **Refrigerator.** Most review fixes were placement: overlaps, crowded labels, a drawing too small for the canvas.

In both cases the cause was the same: Claude writes every pixel coordinate of a drawing by hand, without seeing it, and the shape vocabulary has no way to say "this is a block of text" or "these things belong in this container".

## Recommended direction: pieces for kinds of structure, not for domains

Research on diagram structure finds that graphics are built from a small set of structures: linking (chains, cycles, trees, networks), grouping (containers), placing on axes or in space, and objects (von Engelhardt 2002, *The Language of Graphics*). The structures are the same in every field. So the renderer should gain one piece per missing structure, and every domain benefits from each one.

| Structure | Have | Missing |
|---|---|---|
| Chain or process | `flow-diagram` (a whole scene) | `sequence` laid out by the renderer, usable inside drawings |
| Cycle | `cycle` | – |
| Layers | `stack` | – |
| Tree (taxonomy, family tree, file system, parse tree) | – | `tree` |
| Grouping (a cell holds a nucleus, a country holds regions) | – | a container that lays out its contents |
| Text-like objects (code, terminal, equation, recipe step, clause) | `code` (a whole scene) | a text-block shape inside drawings |
| Time | `chart` | a timeline |
| Objects | Phosphor icons, kit | Material Symbols, only if the test bank shows missing objects |

**Every new piece lays itself out.** Recent work on generated teaching videos converges on the same split: the model plans what goes in the picture, and layout templates decide where. ALGOGEN (arXiv 2605.12159) uses safe layout templates because direct scripts jitter and overlap. EcoVid (arXiv 2611.40472) targets layout collisions with a fixed runtime template. DiagrammerGPT (arXiv 2310.12128) plans the layout first and then draws labels so they stay readable. This is what Figma's auto-layout gives the sketches and what freehand drawings lack.

**A cross-domain test bank keeps it from overfitting.** About 10 fixed topics across biology, physics, history, economics, cooking, law and computer science. Each is run only through storyboard, stills and lint, with no narration, so it costs no ElevenLabs credit. Every drawing failure is recorded, and that list decides what gets built next. Rerunning the bank after each new piece shows whether it helped one domain and hurt another. EduIllustrate (arXiv 2604.05005) can supply some STEM topics. It also reports that AI judges agree poorly with people on layout, which supports measured geometry plus a person's eye.

**Icons: one matching set, not all of Iconify.** Iconify lists 289 sets and about 590k icons (checked 2026-12-02), in clashing styles and under mixed licences: 153 MIT, 57 CC-BY (attribution per video), some CC-BY-SA, GPL and one non-commercial. Tabler (6,898 icons, MIT) uses Lucide's 24-unit outline grid with stroke 2, so the current icon code draws it unchanged. Healthicons (2,126, MIT) covers medicine and biology. Each comes as its own `@iconify-json/<set>` package, a new dependency.

## Key assumptions to validate

- [ ] **Placement causes most drawing failures, not missing objects.** Test: run the test bank, then sort its failures into placement, missing structure, missing object and meaning.
- [ ] **Each structure piece is general.** Test: every new piece must be used by at least two bank topics from different domains before it ships.
- [ ] **A text-block shape covers code, terminals and short formulas without a maths renderer.** Test: storyboard one code topic and one chemistry topic with it. If formulas need real typesetting (fractions, subscripts), that is a separate decision (a KaTeX dependency).
- [ ] **Tabler sits beside Lucide without looking mixed.** Test: one still showing 10 Lucide and 10 Tabler icons side by side, reviewed by eye.

## MVP scope

**In:**
1. The test bank: topic list, a script that runs storyboard → validate → stills → lint per topic, and a failure log. Baseline first.
2. A text-block shape in drawings, reusing `Code.tsx`'s look (schema change, needs approval).
3. Renderer-placed layout inside drawings: `sequence` and a container.

**Later, if the bank asks for them:** `tree`, timeline, the Tabler icon set.

## Not doing (and why)

- **Domain kits or packs.** They multiply what needs maintaining and overfit to the domains someone thought of first. A domain tag on each kit thing lets the skill load part of the catalogue once it gets large (about 50+ things).
- **All of Iconify.** Mixed styles break "one style", and mixed licences need a check per set. One set at a time, each picked to match Lucide.
- **Colour emoji or illustration sets** (Fluent Emoji, OpenMoji). Their own palettes sit outside the theme and its contrast tests. OpenMoji is also share-alike.
- **Downloaded diagrams.** Ruled out in ADR 0005: flat, with text baked in and no parts to highlight.
- **A model judging layout.** EduIllustrate and ADR 0006 both found it unreliable. Geometry lint stays the judge of placement.

## Open questions

- ~~Should the text block take syntax colouring from `syntax.ts` only for code, or a `kind` (code, terminal, plain)?~~ Settled in T20b: one look, no `kind`.
- How many bank topics give a stable failure count: 10, or more?
- Does a container replace hand-placed `labelAt` for its children, or only their positions?

## Done alongside (2026-12-02)

Parts no longer turn grey while something else is highlighted: every part keeps its colour, and the halo and pill alone mark the focus (SPEC → Brand identity → Highlight). Later the same day, sketch F replaced this: other parts fade to 40%, the halo is one rounded tile behind the object, and icons are Phosphor duotone. Lucide was dropped, and Tabler (below) was never installed. Material Symbols was measured as the alternative and deferred to T20e (claude/todo.md).
