# ADR 0018: A scene's labels share one side

- **Status:** Accepted (2026-12-23, user's request)
- **Date:** 2026-12-23

## Context

In the containers course's first module, 33 of 86 illustration scenes had outside labels on different sides of their parts, and in 16 a label changed place partway through. `placeLabels` (ADR 0010) chose a spot for each label alone, one beat at a time, so a halo or a part arriving later pushed single labels away. At 40 px, labels also outweighed small drawings.

## Decision

- `labelPlan` lays a scene out three times (below, above, right) and keeps the side with the fewest labels unplaced or elsewhere; below wins a tie. `labelAt` still wins inside the label's own part. Outside it, it only orders the fallback spots.
- While its part holds still, a label keeps clear of the parts and lines of the whole stretch, not only the halos (T37).
- `LABEL_FONT` is 34 px (was 40): 24 px when a reused drawing is shown at 71%.
- The validator notes more than 8 labels on screen at once.

Not chosen: dropping repeated names (three "Pod" boxes, one named). Tried on the overview; the unnamed box read as a mystery.

## Consequences

- Same storyboards, module 1: 18 scenes with mixed sides (was 33), 5 with a label that moves (was 16). The rest were tight drawings; making room in their storyboards left 2 and 0.
- A free-standing label inside a box counts as belonging to that box. Before, it was always reported as having no clear place.
- Every illustration's labels can move when a video is rendered again.
