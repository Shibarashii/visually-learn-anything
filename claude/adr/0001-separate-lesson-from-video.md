# ADR 0001: Keep the lesson layer separate from the video layer

- **Status:** Accepted
- **Date:** 2026-11-29

## Context

The MVP produces only video. Readings, and later short courses, are the next formats. The expensive, slow work happens before any format is chosen:
- learner analysis
- research and fact-checking
- learning objectives

Only the scenes are video-specific. If the storyboard mixes the two, adding readings means untangling the research layer from Remotion-specific fields.

## Decision

The storyboard has two top-level blocks:

```json
{
  "lesson": { "topic": "...", "learner": {...}, "objectives": [...], "sources": [...] },
  "video":  { "scenes": [...] }
}
```

- **`lesson`** holds nothing that only makes sense for video. It is everything a future readings or course generator would reuse unchanged.
- **`video`** holds the scenes, beats, primitives and highlights. Beats cite source ids defined in `lesson.sources`.
- **One file, not two.** Remotion receives the whole file as props, and the validator checks the cross-references (source ids, the learner profile against the key-terms scene) in one place.

## Consequences

- A readings generator later reads `lesson` and writes its own sibling block (e.g. `reading`) without changing the schema of `video`.
- The validator splits naturally: lesson rules (objectives use revised-Bloom verbs, sources have URLs) and video rules (timing, on-screen words, pause prompts, quiz items).
- **Not done now:** a separate `claims[]` layer, meaning fact-checked statements that each format reuses. Beats cite sources directly for the MVP. Add `lesson.claims` when a second format starts, so both formats share one fact-check. It's an additive change.
