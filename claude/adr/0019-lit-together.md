# ADR 0019: Parts that act as one light together

- **Status:** Accepted (2026-12-23, user's request; changes the storyboard schema)
- **Date:** 2026-12-23

## Context

`highlight` was a single id. When the narration said "the production server runs docker pull", only the server lit, and the command, which arrived on the same beat, was faded. In the containers course's first module, 90 of 291 highlights left something that had just appeared faded. Some of those are right (background, contrast); in many, the faded part was half of what the narration described.

## Decision

- `highlight` is one id, or a list of 2 to 3 ids, on a beat or a step. `litIds` in `storyboard.ts` reads both forms.
- Lists are for a drawing's parts only. In a flow diagram or cycle the highlight also says where the token travels, so it stays single.
- Each lit part gets its own halo and pill, at the same moment. Everything else fades by the same rule as before (T40).
- Lint doesn't report halos that touch when both parts are lit.
- The skill says when to pair parts, and when not to.

## Alternatives

- **Group the parts into one.** The server and its command would share one label and one halo box covering the gap between them, and couldn't be lit apart later.
- **Never fade what a beat shows.** Automatic, but it also brings forward the contrast and background that should stay back.

## Consequences

- Existing storyboards work unchanged.
- Whether two parts act as one is a judgement, so the validator can't decide it. It notes the likely misses (T58): a part that arrives faded while the narration names it. On module 1 that was 34 notes before the pairing, the user's example among them, and 9 after, all background or sequence.
- A filled box used to hide the halo of a lit part inside it. The renderer now draws that halo again on top of the box's fill, cut off at its edge (T58).
