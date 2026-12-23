# ADR 0014: A label is nearest its own part, and shrinks with it

- **Status:** Accepted (2026-12-03; the user chose A, B and C below). Since T51 (2026-12-23) parts shrink only when a storyboard's `scale` says so, not on crowded beats (ADR 0011, amendment)
- **Date:** 2026-12-03

## Context

The HTTPS test run's prompt, recap and quiz scenes reuse the `prove-identity` drawing: 10 labels on one canvas. The user found the labels overwhelming, and some unclear about which drawing they named ("Server's signature" far below its envelope, "Locked password" between the router and the server, "Trusted authority" far from its badge).

Measured from the review frames' geometry, there were three causes:

1. **Labels kept their full size when their part shrank.** `crowdBeats` (ADR 0011) shrinks out-of-focus parts to 70%, but kept their labels at full size. In `predict-1-end`, small icons' labels covered 3–5 times the area of the icon itself.
2. **Placement never checked which part a label was nearest.** `placeLabels` (ADR 0010) took the first slot that overlapped nothing. Corner slots and second-ring slots can sit nearer a neighbour than the label's own part. The "nearer another part than its own" count was 13 across the scene's frames before the change. In `prove-identity-6-end`, "Certificate" touched the laptop, 74 px from its own document.
3. **Ten labels were on screen at once.** Nothing addresses this directly. Causes 1 and 2 are what make the count unreadable.

## Options

- **A. Labels shrink with their part.** Scale the label with its part's scale, clamped to between 70% and 100%, and place it at that size. **Chosen.**
- **B. The nearest-part rule.** A label slot counts only if the label is nearer its own part than any other part. A container that holds the label or its part doesn't count. If no clear slot qualifies, the label falls back to any clear slot. **Chosen.**
- **C. Lint flag `label-ambiguous`.** Flag a measured label that sits nearer another part than its own, so the critic sees what B could not fix. **Chosen.**
- **D. Hide the labels of out-of-focus parts.** Not chosen. It conflicts with "labels stay" (WCAG 1.4.1: colour is never the only cue), and A to C had to be tried first.
- **Leader lines.** Not chosen. Cartographic guidance keeps them for labels that can't sit beside their feature, and says to use them sparingly (Imhof 1975, via Penn State GEOG 486). Placement already finds a slot beside the part, and a leader line would be a new visual element.

An extra margin was also tried: own-part gap at most half of the gap to any other part. It made placement worse overall (5 flags instead of 4), because the greedy order pushed later labels into fallback slots. It was dropped.

## Decision

- `labelScale(partScale)` in `layout.ts` clamps a part's scale to [0.7, 1]. `labelPlan` places each label at that size, and `Illustration.tsx` draws it at that size with a CSS `scale`.
- `placeLabels` tries the candidate slots with the nearest-part rule first, in both passes. It then falls back to the old rule.
- `scripts/lint.ts` adds the `label-ambiguous` rule.

## Results (HTTPS `01-overview`, CNN example)

| | Before | After |
|---|---|---|
| HTTPS `label-ambiguous` flags (predict, prove-identity, recap and quiz frames) | 13 | 4 |
| Label-to-icon area in `predict-1-end` (key, badge, envelopes) | 3.3–4.6× | 1.6–2.3× |
| CNN example `label-ambiguous` flags | 5 | 1 (it was there before the change) |
| RAG example | unchanged, pixel for pixel (it has no illustrations) | |

## Consequences

- Every illustration's label positions can change wherever a label was ambiguous. The CNN example's "Image" moved from under its grid (beside the filter window) to above it.
- In a reused drawing, a shrunk part's label is 40 px × 0.71 × 0.7 ≈ 20 px at 1080p. It is still readable, but it is meant as context, not as the point.
- Ten labels can still be on screen together. If it is still too busy, option D needs a spec change first.

## Sources

- Imhof, E. (1975). Positioning names on maps. *The American Cartographer, 2*(2), 128–144. Read via Penn State GEOG 486, "Label Placement" (courses.ems.psu.edu/geog486/node/557), 2026-12-03.
- Spatial contiguity: Mayer (2021), as listed in the SPEC.
