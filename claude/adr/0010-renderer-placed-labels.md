# ADR 0010: Labels placed by the renderer, with `labelAt` as a hint

- **Status:** Accepted (2026-12-02; `labelAt` optional)
- **Date:** 2026-12-02

## Context

After T21a–e, Checkpoint F was met for missing structure but not for placement (16 → 15 failures; claude/test-bank.md → Checkpoint F check). Most of what's left is labels:

- **Bank:** 39 of 40 lint flags involve a label (`label-on-part`, `label-overlap`, a label `off-canvas`, `halo-crowds` into a label), in 7 of 10 fields. About 9 of the 15 placement failures are a label on or off something.
- **Outside the bank:** 14 of the refrigerator's 15 flags before review were labels. Both reviewed videos (refrigerator, compilers) still ship a label across a part, ruled PASS as brief.
- **Why:** the author writes `labelAt` as an absolute point without seeing what renders around it: how big a fetched art or kit drawing comes out, where a grown or arranged part ends up, or where other labels land. T21a and T21b made this worse, because they made parts bigger or move further than the author pictured.

The renderer and validator already know everything needed to place a label: each part's box at each beat's end (`drawingOf`, `posesAt`, `tileBox`, `thingBox`), which parts are shown, label widths from the measured glyph table (`textWidth`), the safe area and the timeline band.

Prior art: point-feature label placement in cartography. Christensen, Marks & Shieber (1995, *ACM Transactions on Graphics* 14(3)) show that the general problem is NP-hard. They frame it as picking one of a fixed set of candidate positions per label, and compare greedy search, gradient descent and simulated annealing; annealing labels dense maps best. The SPEC's spatial-contiguity rule (labels sit on the part they name, never in a legend) limits how far a label may move.

## Options

1. **Keep hand placement; make the validator stricter.** The validator would predict label collisions before rendering and fail them. Rejected as the main fix: it moves the same guesswork into more retries, and the author still can't see art sizes. Its check is still needed, as the fallback (below).
2. **Leader lines** (label off to the side, joined by a line). Rejected: they add lines that cross parts. They also turn labels into a legend at a distance, which spatial contiguity rules out.
3. **Lay out the whole drawing** (force-directed or constraint layout of parts and labels). Rejected: it would move parts the author placed on purpose (a valve on a pipe, a cell in a tissue), and `arrange` already covers groups.
4. **Renderer-placed labels, with `labelAt` as a hint, by candidate positions.** Chosen.

## Decision

A label's position is picked by one function in `layout.ts`, `placeLabels`. The renderer, validator and stills all call it, so they agree on where each label sits.

**Candidates.** For each labelled part, in order:
1. The author's `labelAt` (moved with the part's pose, as now).
2. Eight slots just outside the part's box (12px gap): below, above, right, left, then the four corners. A label goes inside its own part only when the hint puts it there and it fits (the validator's existing fit check), as with a container or a laptop screen.
3. The same eight slots one label-height further out.

A part that is only a label (T21e) has no box. Its candidates are the hint and then slots around the hint's point.

**Clear.** A candidate is clear when its box (`textWidth` at 40px, plus the pill's padding) stays inside the safe area and above the timeline band. It also must not overlap another label already placed, and must not run across the edge of any shown part's shape boxes, padded by the highlight halo's reach. Lying wholly inside another part is allowed only when the label's own part is inside it too (a token in a container); otherwise the label reads as naming that part. Icons, art and kit drawings are pictures, not containers: a label never lands on one unless the author's hint puts it wholly inside (a laptop screen). *(Both rules added in T22c, from the fresh drafts.)* Lines (arrows, rays, connectors) count by segment crossing (`crosses`), so a label is never placed on a line. These are the same tests lint applies to the rendered frame, so a placed label passes lint by construction.

**Order and stability.**
- Labels are placed greedily, in the order parts are drawn. A label whose hint is clear keeps it, so a drawing that lints clean today renders exactly as before.
- Placement runs at each beat's end pose, with the parts shown at that point. A label keeps the previous beat's slot while it stays clear. Labels don't wander from beat to beat.
- During a beat the label rides with its part, at the slot's offset from the part. When the slot changes between beats, the label fades out at the old one and in at the new one over the settle spring. *(Built that way in T22b: an eased slide dragged a label across its own part when it switched sides.)*

**When nothing is clear.** The label stays at its hint and is drawn as now. The validator reports it ("label "x" has no clear place in scene y, beat n"), so the author makes room: a smaller part, a shorter label, or a gap. A crowded drawing is never fixed by hiding a label.

**`labelAt` becomes optional** (the schema already allows it; only the validator requires it today). With no hint, candidates start at "below". **This is the one change to how storyboards are written, so it needs your yes.** The other way: keep `labelAt` required and treat it only as a hint.

## Consequences

- No schema change: `labelAt` keeps its shape and meaning, and becomes a preference rather than a promise. Storyboards that lint clean render unchanged; ones with label flags get their labels moved.
- Validation and render agree because they share `placeLabels`. Lint stays as the check on the result, and catches what the function missed (a mid-move frame).
- The skill gets shorter: "place each label beside its part" replaces the rules about leaving room for grown parts and art sizes.
- Not covered: labels crossing parts mid-move (placement runs at beat ends; lint's mid frames still catch it), and parts covering parts (protein's art over the strand), which is placement of parts, not labels.
- ponytail: greedy over a fixed candidate list, not simulated annealing. Drawings hold 3–15 labels, far sparser than the maps where annealing wins (Christensen et al. 1995). Try annealing if T22c's held-out set leaves several labels with no clear place.
- ponytail: halos are treated as a fixed padding around each part, not measured per highlight. Measure them if `halo-crowds` flags survive T22b.
