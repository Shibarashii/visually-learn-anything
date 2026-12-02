# ADR 0012: Brand bookends and the watermark are drawn by the renderer, not written in storyboards

- **Status:** Accepted (2026-12-02). The user confirmed that a fixed bookend isn't a "primitive".
- **Date:** 2026-12-02

## Context

The user wants every video to carry the brand (sub-spec [specs/brand-identity.md](../specs/brand-identity.md)):

- a 3.0 s intro with the owl lockup and the video's title;
- a text watermark on every lesson scene;
- a 3.0 s outro with the lockup and a pointer to `sources.md`.

The designs were approved on 2026-12-02 and live in Figma under *Ready for development*.

Nothing in the pipeline draws anything outside the storyboard's scenes today. The video's length is `totalFrames(storyboard)` (`renderer/src/storyboard.ts`), and four places depend on it:

- Root's `calculateMetadata`;
- the validator's 6:00 check;
- `smoke.ts`;
- the captions test.

`captions.ts` and `stills.ts` count beat frames from 0 on their own.

## Options

1. **Bookends as storyboard scenes.** Add an `intro` and an `outro` primitive that Claude writes into every storyboard. Rejected:
   - It adds two primitives and a schema change for something that never varies.
   - Claude could leave them out, reorder them or style them differently, and every storyboard would repeat the same boilerplate.
   - It also mixes brand into the `video` block that ADR 0001 keeps about the lesson.
2. **A post-processing step** that adds the intro and outro to the rendered MP4 with ffmpeg. Rejected:
   - It's a second render path ("any render approach other than Remotion" is ask-first) and a new tool.
   - The captions would still need shifting.
3. **Renderer-owned bookends.** Chosen. `Lesson` renders a fixed intro sequence before the scenes and a fixed outro after them. It draws the watermark over every scene frame. All of it is built from theme tokens and one `brand.tsx` file. The storyboard only supplies the title, through `lesson.topic`, which it already has.

## Decision

- **Timing:**
  - `storyboard.ts` exports `INTRO_FRAMES = 90` and `OUTRO_FRAMES = 90`, and `totalFrames` includes both. So Root, the validator's 6:00 check and `smoke.ts` count them with no other change, and the cap leaves 5:54 for the lesson.
  - `Lesson` wraps its `Series` in an intro sequence and an outro sequence.
  - `captions.ts` starts its frame counter at `INTRO_FRAMES`.
  - `stills.ts` offsets its frame numbers by the same amount and adds one `intro` and one `outro` shot. `lint.ts` reads frames by name, so it needs no change.
- **Watermark:**
  - It's an overlay on scene frames only, at the position in the sub-spec, outside the safe area.
  - It isn't tagged for geometry, so lint ignores it. Anything a scene draws that far down is already flagged by lint's off-canvas rule, so no new lint rule is needed.
- **Title:**
  - The title is `lesson.topic`.
  - The validator errors when it's over 9 words, so the intro card stays within 12 words with the 3-word wordmark.
- **Colour:**
  - The full-size lockup appears only in the intro and outro.
  - Scenes carry a small lockup in the margin, faded to 60%, so brand blue doesn't compete with the highlight blue.
- **No schema change** and no new dependency. Storyboards don't change; existing examples render with bookends added.

## Consequences

- Every video gets 6 s longer. A storyboard already close to 6:00 may now fail the validator, which is intended.
- Brand changes happen in one renderer file and the theme, never in storyboards.
- There's no per-video opt-out. ponytail: add a `video.bookends: false` flag (a schema change, ask first) when someone needs a video without them, for example a clip embedded in another course.
- No title separate from the topic. ponytail: add `video.title` (also a schema change) if `lesson.topic` reads badly as a title in practice.
- The intro is silent and narration starts with scene 1. Whether it should start over the intro's hold is open (SPEC Open Questions 9).
