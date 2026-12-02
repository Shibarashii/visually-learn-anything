# Test bank (T20a)

Ten fixed topics, one per field, that check whether the drawing vocabulary works beyond programming (Phase 8, [ideas/visual-vocabulary.md](ideas/visual-vocabulary.md)). Each runs only up to lint: research, storyboard, validate, stills at half scale, lint. There is no critic, mute test or narration, so a run costs no ElevenLabs credit.

**Bank rules, which differ from a real run:**
- Learner "some", goal "gist", six scenes: hook, key terms, demonstration, prompt, recap and quiz. There is no activation scene, because it isn't where drawings fail.
- One source family per topic (Wikipedia, or the primary docs for git), fetched and quoted. Bank videos are never published.
- Generators and output live in `vla-out/bank/<slug>/` (gitignored). `lib.py` holds shared shape helpers, which are Python conveniences, not new vocabulary.

**Rerun** (from the repo root; the generators must exist locally):

```bash
sh vla-out/bank/run.sh protein rainbow printing-press inflation bread bill-to-law volcano git-branches soap vaccines
```

## Failure categories

- **Placement:** the right things, in the wrong place: overlaps, crowding, too small, off-canvas. Lint catches most of these.
- **Missing structure:** the picture needs a structure the vocabulary lacks, so it was faked: text drawn as a grid, a container faked with a rect, a tree or timeline placed by hand.
- **Missing object:** no kit thing or Lucide icon for a concrete object, so it was drawn freehand or left out.
- **Meaning:** the picture says something the lesson doesn't, or misses what it does.

## Topics

| Slug | Field | Question | Structures it stresses |
|---|---|---|---|
| `protein` | Biology | How does a cell make a protein? | container (cell, nucleus), sequence, text (codons) |
| `rainbow` | Physics | How does a rainbow form? | paths in space, angles |
| `printing-press` | History | How did the printing press spread? | timeline, map |
| `inflation` | Economics | What is inflation? | quantity, before and after |
| `bread` | Cooking | Why does bread rise? | container, process, small particles |
| `bill-to-law` | Civics | How does a bill become a US law? | sequence with branches |
| `volcano` | Earth science | Why does a volcano erupt? | cross-section, pressure |
| `git-branches` | Computer science | How do git branches work? | graph or tree of commits, pointers |
| `soap` | Chemistry | How does soap remove grease? | molecules, grouping (micelle) |
| `vaccines` | Medicine | How does a vaccine train your immune system? | sequence over time, objects (cells) |

## Baseline (2026-12-02)

| Slug | Lint flags | Workarounds while authoring | Placement | Missing structure | Missing object | Meaning |
|---|---|---|---|---|---|---|
| `protein` | 19 | codons as a one-row `grid`; ribosome as two ellipses; amino-acid chain as hand-placed circles; no tRNA drawn | 2: codon strand hidden between the ribosome halves; hook drawing small | 2: text on a strand (codons); a chain of beads | 2: ribosome, tRNA | 1: the copy never visibly passes through the ribosome, so "reads one codon at a time" isn't shown |
| `rainbow` | 9 | rays and the 42° angle as hand-placed polylines and an arc path; the split inside the drop drawn as two grey lines | 2: "Red" and "42°" labels overlap; "You" label below the safe area | 2: rays with direction (arrowheads); an angle marker between two lines | 0 | 2: the 42° arc isn't measured from the sunlight's direction; the colours inside the drop are grey, so dispersion isn't visible |
| `printing-press` | 4 | towns as rings of dots on a blank canvas; timeline as hand-placed line, ticks and triangle; screw press drawn freehand as boxes | 1: the glow around the first towns crowds the "Mainz" label | 2: a timeline; a map (places in real positions) | 2: map of Europe; screw press (reads as a generic frame) | 1: dots aren't real places, and 18 dots stand for 270 cities |
| `inflation` | 0 | goods hand-placed above a basket icon; a free-standing "This year" label needed a dummy rect (visible as a thin bar); price change as two swapped labels | 1: three unconnected groups scattered across the canvas, bottom third empty | 3: a container that holds its items; a free text label; a before/after comparison | 0 | 1: "Buys less" shows two items but not which one is now missing |
| `bread` | 16 | close-up as a hand-drawn circle with leader lines; rising as a second ellipse swapped in (moves can't scale); yeast as ellipses, sugar as squares; gluten as two zigzags | 2: "Yeast" label crosses the gluten line and a bubble; a leader line misses the close-up circle | 2: a magnified inset (callout); growth (scaling a part) | 1: yeast cell | 2: bubbles never grow or sit inside the gluten web; the risen dough shows no bubbles |
| `bill-to-law` | 0 | the branching path is a `flow-diagram` (renderer-placed); prompt, recap and quiz reuse the key-terms drawing because a flow diagram can't be brought back with `drawing.from` | 1: the auto layout runs the "ten days → law" arrow straight through the override box, and lint doesn't check flow arrows | 1: a laid-out sequence or branch inside drawings (or reusable flow diagrams) | 1: House and Senate share one icon | 1: the veto cross is drawn over the president, as if crossing them out |
| `volcano` | 29 | cross-section as hand-drawn polygons; bubbles only move, can't grow; ash plume as a weather `cloud` icon | 3: the plume sits on the crater and covers the gas; lava lines land inside the cone, not on its slopes; the ground ends in a hard box edge | 2: a cross-section (ground layers that run off the edge); growth (scaling) | 1: an ash plume or eruption | 1: lava drawn inside the mountain reads as cracks or legs |
| `git-branches` | 1 | commit graph (nodes, parent arrows, pointer tags) hand-placed; commands as labels on empty rects | 0 | 2: a graph of nodes with arrows inside drawings; a terminal or code block | 0 | 1: the command reads like a button in a sans-serif pill, not something typed |
| `soap` | 14 | soap molecules as circle-plus-line; the micelle ring placed by trig in the generator; the grease smear and ball are two swapped parts | 2: the rinse-water lines and label run straight through the micelle; the final frame leaves the left two-thirds empty | 2: many copies arranged around a shape (radial); a part changing shape | 1: a molecule (head and tail) | 1: the molecules never travel into the grease; they jump from floating to a finished ring |
| `vaccines` | 5 | antibodies as Y-shaped polylines, cells as circles; "weeks later" is just the real virus appearing on the same canvas | 2: small, scattered drawing with half the canvas empty; antibodies land on top of the virus and its label | 2: time passing (a second episode); one part attaching to another | 2: antibody; immune cell | 1: antibodies fly back to the B cell between episodes, and the memory cell appears from nowhere |
| **Total** | **97** | | **16** | **20** | **10** | **12** |

Baseline method: the first draft that passed the validator, plus one look at two half-scale frames per topic (a settled demonstration frame, and a second frame where something looked off). Nothing was fixed after that, so the table shows what the vocabulary gives a careful first draft.

## What the baseline says

**Missing structure is the biggest category (20 of 58 failures), then placement (16).** Missing objects are only 10, and every one is a science-specific thing (ribosome, tRNA, yeast cell, antibody, molecule, ash plume, screw press, map of Europe). A general icon set like Tabler is unlikely to have most of them, so icons stay last.

**Structures the most topics needed:**

| Structure | Topics | Where |
|---|---|---|
| Text inside a drawing (code, commands, codons, a free label) | 3 | protein, inflation, git-branches |
| A part that grows or changes shape | 3 | bread, volcano, soap |
| An arranged group (a container, a chain, a ring) | 3 | protein, inflation, soap |
| Nodes and arrows inside a drawing (graph, branching sequence) | 2 | bill-to-law, git-branches |
| Time (a timeline, or "later") | 2 | printing-press, vaccines |
| One each | 1 | close-up inset (bread), cross-section (volcano), map (printing-press), angle marker and directed rays (rainbow), before/after (inflation), attaching parts (vaccines) |

**Lint misses a class of failures.** `inflation` and `bill-to-law` lint clean, yet one has scattered, unconnected groups and the other has an arrow running through a box. Lint only checks illustrations, not flow-diagram arrows. The flow layout's arrow through the "override" box is a renderer bug: an edge that skips a column is drawn straight through whatever sits in between.

**Implications for T20b–d:**
- T20b (text block) is confirmed: 3 topics, in three different fields.
- T20c should cover an arranged group (container, chain, ring) and nodes-with-arrows inside drawings together. Between them they touch 5 topics, and both are "the renderer places the children".
- Growth (a `scale` on `move`) ties for first and is cheap. It isn't in Phase 8 yet: propose it as its own task.
- Fix the flow-diagram edge routing (and lint flow arrows) separately: it's a bug, not vocabulary.

## Rerun after T20b–d (T20e, 2026-12-02)

Same ten topics, same method (first draft that validates, two half-scale demonstration frames each), after Direction F (fade, tile halo, Phosphor icons), the flow-arrow routing fix, T20b (`text` shape) and T20d (`arrange`). The generators changed only where a new piece replaced a workaround: protein codons and git commands became `text` shapes, the compilers code too (outside the bank); bread's close-up stacks its particles with `arrange`, and the bread, vaccines and inflation hooks draw their before/after arrow as an arrangement's arrow.

| Slug | Lint flags (baseline → before T20d → now) | Placement | Missing structure | Missing object | Meaning | What changed |
|---|---|---|---|---|---|---|
| `protein` | 19 → 8 → 8 | 2 → 1 | 2 → 1 | 2 | 1 → 0 | codons are a `text` shape on the strand, which now visibly runs through the ribosome |
| `rainbow` | 9 → 8 → 8 | 2 | 2 | 0 | 2 | nothing new applies |
| `printing-press` | 4 → 2 → 2 | 1 | 2 | 2 | 1 | the tile halo crowds less |
| `inflation` | 0 → 0 → 0 | 1 | 3 | 0 | 1 | hook arrow from `arrange`; the basket's goods could use `arrange` but the bank keeps first drafts |
| `bread` | 16 → 15 → **0** | 2 → 1 | 2 | 1 | 2 → 1 | yeast, sugar and CO2 stacked inside the close-up by `arrange`, gas now sits inside the gluten web; one leader line still misses the circle |
| `bill-to-law` | 0 → 0 → 0 | 1 → 0 | 1 | 1 | 1 | arrows route around boxes (flow fix) |
| `volcano` | 29 → 9 → 9 | 3 | 2 | 1 | 1 | the tile halo crowds less |
| `git-branches` | 1 → 0 → 0 | 0 | 2 → 1 | 0 | 1 → 0 | commands are `text` shapes, so they read as typed |
| `soap` | 14 → 7 → 7 | 2 | 2 | 1 | 1 | the tile halo crowds less |
| `vaccines` | 5 → 4 → 4 | 2 | 2 | 2 | 1 | hook arrow from `arrange` |
| **Total** | **97 → 53 → 38** | **16 → 13** | **20 → 18** | **10** | **12 → 9** | |

**What the rerun says:**
- **Lint flags fell 61%, but most of that is Direction F.** The tile halo (one rounded tile instead of a glow on every line) removed most `halo-crowds` flags in volcano, soap and protein (97 → 53 before T20d). `arrange` then took bread from 15 to 0.
- **Failures fell from 58 to 50, in four fields:** biology, cooking, civics and computer science. Nothing got worse anywhere. Checkpoint F asked for placement and missing structure to be clearly down in most fields; they fell from 36 to 31, in 4 of 10 fields, so it is not met yet.
- **`arrange` only helps where a drawing is a group.** Bread's close-up was one. Rainbow, volcano and soap fail on geometry (rays and angles, a cross-section, a part changing shape), which no layout fixes.
- **Missing objects (10) didn't move.** Phosphor has none of them, and Material Symbols has two (`volcano`, `immunology`), so a switch isn't justified. The kit is the fix.

## Next pieces, ranked by how many topics need them

| Rank | Piece | Topics | Proposed task |
|---|---|---|---|
| 1 | Science objects in the kit: ribosome, antibody, immune cell, soap molecule, yeast cell | 4 (protein, vaccines, soap, bread) | T21a |
| 2 | Growth: a `scale` on `move`, so a part can grow or shrink | 3 (bread, volcano, soap) | T21b |
| 3 | Time: a timeline, or a second episode ("weeks later") | 2 (printing-press, vaccines) | T21c |
| 4 | Arrows inside drawings that point back or branch (`arrows: "back"`, or a flow diagram reused with `drawing.from`) | 2 (git-branches, bill-to-law) | T21d |
| 5 | A free-standing label (a part with only a label) | 1 (inflation) | T21e |
| – | `tree` | 0 | not proposed: no topic needed one |
| – | Switching to Material Symbols | 2 of 10 missing objects | not proposed (todo T20e has the measurements) |

## T21a rerun: fetched art (2026-12-02)

Method: searched `scripts/art.ts` for every missing object, looked at each sheet, and swapped art into the T20e drafts where an accurate drawing existed. Nothing else was changed, so new placement problems are left in, like the baseline's.

| Missing object | Search words | Result |
|---|---|---|
| ribosome (`protein`) | ribosome | Bioicons ribosome, simple mode: **swapped in** |
| tRNA (`protein`) | trna | Bioicons cloverleaf exists (on a white backing); the draft never draws tRNA, so not counted |
| yeast cell (`bread`) | yeast | Bioicons budding yeast, simple mode: **swapped in** |
| antibody (`vaccines`) | antibody | game-icons antibody, simple mode: **swapped in** |
| immune cell (`vaccines`) | lymphocyte, b cell | Servier B lymphocyte, **detailed** (restyled it's a blank circle): **swapped in** for the B cell and the memory cell |
| soap molecule (`soap`) | phospholipid, lipid, fatty acid, surfactant, micelle, detergent, soap | none: every lipid drawing has two tails (a soap molecule has one), and the rest are bottles or skeletal formulas |
| screw press, map of Europe (`printing-press`) | printing press, press, europe | none: "printing press" finds printers, "europe" finds globes and a honey bee |
| ash plume (`volcano`) | volcano, eruption | only whole-volcano icons; the draft's cloud icon is as good |
| House and Senate (`bill-to-law`) | — | not an art gap: two chambers need two distinct drawings of one kind of building |

| Slug | Lint flags (T20e → now) | Placement | Missing object | Note |
|---|---|---|---|---|
| `protein` | 8 → 11 | 1 → 2 | 2 → 1 | the ribosome reads as a ribosome-like blob but now covers the mRNA strand that ran between the two ellipses, and the bigger drawing catches the "mRNA" label |
| `bread` | 0 → 0 | 1 | 1 → 0 | yeast now look like budding yeast |
| `vaccines` | 5 → 7 | 2 | 2 → 0 | antibodies are clearly antibodies and the B cell clearly a cell; three 100px antibodies cover more than the 44px Ys did, so the group now crowds the virus and its label |

**What it says:**
- **Missing objects 10 → 5.** Art fixed every object it had an accurate drawing of. The five left are absent from both libraries (soap molecule, screw press, map of Europe), not needed by the draft (tRNA), or not an art problem (House and Senate).
- **Placement got slightly worse (+1, protein).** A drawn object has its own fixed shape, so a mechanism that ran *through* hand-drawn parts (mRNA between the ribosome's halves) no longer does. Lint +5, from drawings placed bigger than what they replaced (a first-draft swap, not re-laid out).
- **Three costs showed up, each a candidate follow-up:**
  1. **Thin lines at small sizes.** Simple art keeps its source's stroke widths, so 110px yeast draw about a 2px line against our 6px. *Fixed the same day: restyled strokes are rescaled so the thickest is 6px.*
  2. **Square boxes.** A wide or tall drawing sits in a square, so its highlight tile and lint box run past it. *Fixed the same day: files are trimmed to their drawing and keep their proportions. Rerun: lint unchanged (protein 11, bread 0, vaccines 7), because these three drawings are near-square; bread's yeast tile now hugs the yeast.*
  3. **Detailed art drops colour coding.** The B cell is pink and blue, not the green it shared with its antibodies; only its label carries the hue.
- **Checkpoint F** counts placement and missing structure, which art doesn't target: 31 → 32. Still not met.

## T21b rerun: growth (2026-12-02)

Method as before: swap `scale` into the drafts where they faked growth, change nothing else.

| Slug | Lint flags (before → now) | What changed |
|---|---|---|
| `bread` | 0 → 4 | the dough swells in place (scale 1.5) and the CO2 bubbles grow, instead of a second "risen" ellipse swapped in. The 4 flags are one problem: the dough's label, drawn near the bottom, moves out with the dough and off the canvas |
| `volcano` | 9 → 2 | the gas bubbles grow as they rise (1.6, then 2.2). They're one part, so they also spread apart, and one ends up outside the cone; the 7 old flags went because the grown group sits clear of the plume |
| `soap` | — | not changed: its need is a shape change (a flat smear becoming a ball), which scale doesn't cover |

**What it says:**
- **Missing structure (growth) fixed in 2 of 3 topics**: bread and volcano now show the change the narration describes. Soap's case is a different need (a part changing shape).
- **Two authoring rules came out of it**, now in the skill: a part grows as a whole, so things that grow in place need a part each; and a label moves out with its part, so leave room for the grown size.
- ponytail: strokes scale with the part (the risen dough's outline is 9px, not 6). Fine at the sizes used here; keep strokes constant (`non-scaling-stroke`) if bigger scales look heavy.

## T21c rerun: time (2026-12-02)

Method as before: swap the `timeline` into the drafts that faked time.

| Slug | Lint flags (before → now) | What changed |
|---|---|---|
| `printing-press` | 2 → 1 | the hand-drawn line, ticks, date parts and moved triangle are one `timeline: ["1440", "1470", "1500"]`, with `time` on the beats that reach 1470 and 1500; the `remnant` flag on the triangle went with it |
| `vaccines` | 7 → 7 | the second episode is `timeline: ["Vaccine", "Weeks later"]`, and the real virus arrives as the marker moves to "Weeks later". The B cell and memory cell moved up out of the strip's band (the validator caught both) |

**What it says:** missing structure (time) fixed in both topics. The strip also shows in the reused drawings (recap, quiz) where the scene ended, so the recap keeps the dates. Its labels were raised from 32 to 36px, so they stay over 24px when a reused drawing is shown at 71%.

## T21d rerun: free arrows (2026-12-02)

`git-branches`: the parent arrows were a hand-drawn lines part (`parents`, `p4`); they are now `arrows` between commits, so they stay on the circles' edges and show with the commit they leave. Lint 0 → 0; missing structure 1 → 0 (the commit graph's nodes are still hand-placed, which reads fine for one row). `bill-to-law` is unchanged: its need is a flow diagram brought back with `drawing.from`, which wasn't built.

## T21e rerun: free-standing labels (2026-12-02)

`inflation`: "This year" and "Next year" are label-only parts, so the thin dummy bar under them is gone. Lint 0 → 0; missing structure 3 → 2 (a container that holds its items and a before/after comparison remain, and `arrange` could take the first).

## Checkpoint F check (2026-12-02, after T21a–e)

All ten topics rerun to lint with every T21 swap in place. Counts are per topic, from the reruns above, plus a fresh look at volcano's stills (its growth rerun changed which placement problems it has, not how many).

| Slug | Field | Lint (baseline → T20e → now) | Placement (baseline → now) | Missing structure (baseline → now) | P + MS |
|---|---|---|---|---|---|
| `protein` | Biology | 19 → 8 → 11 | 2 → 2 | 2 → 1 | 4 → 3 |
| `rainbow` | Physics | 9 → 8 → 8 | 2 → 2 | 2 → 2 | 4 → 4 |
| `printing-press` | History | 4 → 2 → 1 | 1 → 1 | 2 → 1 | 3 → 2 |
| `inflation` | Economics | 0 → 0 → 0 | 1 → 1 | 3 → 2 | 4 → 3 |
| `bread` | Cooking | 16 → 0 → 4 | 2 → 2 | 2 → 1 | 4 → 3 |
| `bill-to-law` | Civics | 0 → 0 → 0 | 1 → 0 | 1 → 1 | 2 → 1 |
| `volcano` | Earth science | 29 → 9 → 2 | 3 → 3 | 2 → 1 | 5 → 4 |
| `git-branches` | Computer science | 1 → 0 → 0 | 0 → 0 | 2 → 0 | 2 → 0 |
| `soap` | Chemistry | 14 → 7 → 7 | 2 → 2 | 2 → 2 | 4 → 4 |
| `vaccines` | Medicine | 5 → 4 → 7 | 2 → 2 | 2 → 1 | 4 → 3 |
| **Total** | | **97 → 38 → 40** | **16 → 15** | **20 → 12** | **36 → 27** |

**Verdict: met for missing structure, not for placement.**
- Placement and missing structure together fell 36 → 27 (25%), down in 8 of 10 fields; only physics (rainbow) and chemistry (soap) didn't move. Both fail on geometry (rays and an angle; a part changing shape), which no piece built so far covers.
- All of that drop is missing structure (20 → 12). Placement is flat (16 → 15): new pieces fixed some placement problems and caused others. Fetched art covers protein's mRNA strand; grown parts carry labels off the canvas (bread) or out of the cone (volcano). Lint agrees: 38 → 40.
- The bank keeps first drafts with swaps only. Protein's bead chain and inflation's basket could use `arrange` but weren't redrawn, so a re-authored bank would score somewhat better.
- What placement now needs most: labels that stay clear of art and grown parts (5 topics have a label over or off a part). That is a lint-to-fix or label-placement piece, not new structure.

## T22 rerun: labels placed by the renderer (2026-12-02)

Method: the same storyboards, not re-authored, linted with the code before T22b (labels at `labelAt`) and after it, both under the final lint. Lint changed in T22b: it judges lines, polylines and curves by their points, not their box, so a label beside a line's bend or between its arms isn't flagged. "Label flags" counts `label-on-part`, `label-overlap`, `halo-crowds` and a label `off-canvas`. "Notes" are labels the validator reported as having no clear place.

**Bank** (tuned on: the ADR was written from its failures)

| Slug | Label flags (before → after) | All flags | Notes |
|---|---|---|---|
| `protein` | 10 → 0 | 11 → 1 | 0 |
| `rainbow` | 12 → 0 | 12 → 0 | 0 |
| `printing-press` | 1 → 1 | 1 → 1 | 1 |
| `inflation` | 0 → 0 | 0 → 0 | 0 |
| `bread` | 4 → 0 | 4 → 0 | 0 |
| `bill-to-law` | 0 → 0 | 0 → 0 | 0 |
| `volcano` | 5 → 0 | 5 → 0 | 0 |
| `git-branches` | 3 → 0 | 3 → 0 | 0 |
| `soap` | 7 → 0 | 7 → 0 | 0 |
| `vaccines` | 7 → 3 | 7 → 3 | 2 |
| **Total** | **49 → 4 (−92%)** | **50 → 5** | **3** |

**Held-out set** (never looked at while designing; the refrigerator was dropped because both its storyboards use icon names Phosphor no longer has)

| Storyboard | Label flags (before → after) | All flags | Notes |
|---|---|---|---|
| `examples/cnn` | 3 → 1 | 4 → 2 | 2 |
| dns lookup | 4 → 1 | 8 → 5 | 0 |
| how LLMs work | 13 → 4 | 13 → 4 | 4 |
| compilers | 3 → 0 | 4 → 1 | 0 |
| **Total** | **23 → 6 (−74%)** | **29 → 12** | **6** |

**Fresh first drafts** (T22c; written after the build, once, with the skill as it stands, no `labelAt` anywhere; gens in `vla-out/bank/{guitar,moon,curveball}`)

| Topic | Field | Label flags | Notes | After acting on the notes |
|---|---|---|---|---|
| How a guitar string makes sound (`guitar`) | Music | 11 | 9 | 0 (hand moved lower, "Sound waves" → "Waves") |
| Why the Moon has phases (`moon`) | Astronomy | 0 | 1 | — |
| How a curveball curves (`curveball`) | Sport | 0 | 0 | — |

**The fresh drafts found three bugs, each general, all fixed:**
- A label could land on an icon, art or kit drawing, because a picture's box counted as a container (moon's "Sunlight" on the sun, curveball's "Ball" on the pitcher). Pictures now block labels, unless the author's hint puts a label wholly inside one (a laptop screen).
- Placement read a curve through its control points (curveball's "Without spin" crossed the real curve). Curves are now sampled along their length, in placement and in lint.
- A label could sit inside any part that held it, so it read as naming that part (guitar's "String" inside the soundboard). It may now sit inside another part only if its own part is inside that part too (a token in a box). This made guitar's first draft worse on lint (5 → 11), but every one of those flags is reported by the validator, not left silent; one revision acting on the notes cleared them.

**What it says:**
- **It generalises.** Label flags fell by more than half on the bank and the held-out set (92% and 74%), and no storyboard in either got more. On fresh drafts, labels are clean, or reported so the author can make room.
- **Stills:** after the fixes, no label reads as naming the wrong part. One slid across its part while switching sides (bread's dough); labels now fade out and in when they change slot.
- **Left:** vaccines' "Real virus" sits on the antibodies, which are drawn on top of the virus (part placement, not labels). An outline-only shape (moon's orbit ring) is treated as a solid box by placement and lint alike, so a label near the ring is pushed further out than it needs to be; a follow-up if it recurs.

## Checkpoint F rescore (2026-12-02, after T22)

The same counting as the Checkpoint F check, on the current bank (T22 placed labels; storyboards unchanged), from a fresh look at the stills. Missing structure is unchanged by T22.

| Slug | Field | Placement (baseline → F check → now) | Missing structure (baseline → now) | P + MS (baseline → now) | What changed |
|---|---|---|---|---|---|
| `protein` | Biology | 2 → 2 → 1 | 2 → 1 | 4 → 2 | "mRNA" no longer caught by the ribosome art; the art still covers the strand |
| `rainbow` | Physics | 2 → 2 → 0 | 2 → 2 | 4 → 2 | "Red" and "42°" no longer overlap; "You" back on the canvas |
| `printing-press` | History | 1 → 1 → 1 | 2 → 1 | 3 → 2 | the halo now crowds "20 million copies" instead of "Mainz" |
| `inflation` | Economics | 1 → 1 → 1 | 3 → 2 | 4 → 3 | scattered groups (not labels) |
| `bread` | Cooking | 2 → 2 → 1 | 2 → 1 | 4 → 2 | the grown dough's label stays on the canvas; a leader line still misses the circle |
| `bill-to-law` | Civics | 1 → 0 → 0 | 1 → 1 | 2 → 1 | — |
| `volcano` | Earth science | 3 → 3 → 3 | 2 → 1 | 5 → 4 | labels now clear the chamber and gas; bubbles still drift outside the cone, lava sits inside it, the ground ends in a box |
| `git-branches` | Computer science | 0 → 0 → 0 | 2 → 0 | 2 → 0 | — |
| `soap` | Chemistry | 2 → 2 → 2 | 2 → 2 | 4 → 4 | rinse lines still cross the micelle; left of the canvas empty |
| `vaccines` | Medicine | 2 → 2 → 2 | 2 → 1 | 4 → 3 | antibodies drawn on the virus; drawing scattered |
| **Total** | | **16 → 15 → 11** | **20 → 12** | **36 → 23** | |

**Verdict: Checkpoint F is met.** Placement and missing structure together are down 36% (36 → 23), in 9 of 10 fields; only chemistry (soap) didn't move. Placement alone is now down too (16 → 11), in 4 fields (biology, physics, cooking, civics).

**What's left is placement of parts, not labels:** art covering another part (protein, vaccines), groups scattered over a mostly empty canvas (inflation, soap, vaccines), and a cross-section's geometry (volcano's lava, bubbles and ground). Rainbow and soap still miss geometry pieces (an angle between rays; a part changing shape).

