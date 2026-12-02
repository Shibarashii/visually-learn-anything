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
