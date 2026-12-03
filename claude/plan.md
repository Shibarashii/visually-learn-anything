# Implementation Plan: VisuallyLearnAnything MVP

Spec: [SPEC.md](SPEC.md) (approved 2026-11-29). Tasks are tracked in [todo.md](todo.md).

## Overview

Build the pipeline that turns a storyboard into a video first, by hand, with no Claude involved: storyboard JSON → narration → Remotion → MP4 + SRT. Once a hand-written storyboard renders well, wrap it in the Claude Code skill that writes storyboards. The risky parts are Remotion timing, the TTS API and how the visuals look, so those come first. Prompting is cheap to iterate on, so it comes last.

## Architecture Decisions

- **The skeleton comes before the visuals.** Task 1 renders a one-scene video through the real pipeline. Every later task adds to a system that already works end to end.
- **The storyboard has `lesson` and `video` blocks** ([ADR 0001](adr/0001-separate-lesson-from-video.md)). `lesson` is reusable by future formats; `video` is the Remotion-specific scenes.
- **One root `package.json`, installed automatically by Claude Code** ([ADR 0002](adr/0002-plugin-runtime-and-dependencies.md)). A preflight line in SKILL.md covers a timed-out install. Output goes to the user's `./vla-out/<slug>/`.
- **The zod schema in `renderer/src/storyboard.ts` is the only definition of the storyboard format** ([ADR 0003](adr/0003-typescript-scripts-without-a-build-step.md)). Scripts and tests are `.ts` files run by plain `node` that import it directly, so there's no build step and no copy.
- **One audio file per beat, and the audio sets the timing.** *(Changed in T2: `tts.ts` reads each WAV's exact length from its header and writes `durationInSeconds` into the storyboard, so the renderer never measures media and needs no extra package. Before narration exists, durations are estimated at 150 words per minute.)* Each beat lasts exactly as long as its narration clip, so visuals and words stay in step (temporal contiguity) without word-level alignment. `calculateMetadata` reads the clip durations and sets the total length (Remotion's documented pattern for "duration from audio"; check it against the remotion-best-practices skill in Task 2).
- **Output lives in its own folder.** Each run writes to `vla-out/<slug>/`, and the renderer reads that folder as its public directory (`--public-dir`; check the flag in Task 1). The renderer project stays clean.
- **ElevenLabs is called with plain `fetch`, no SDK.** `POST /v1/text-to-speech/{voice_id}` with the `xi-api-key` header, checked against the ElevenLabs API reference in T2. The voice comes from `ELEVENLABS_VOICE_ID`, defaulting to "George". Audio files are named by a hash of the request, so an unchanged beat is never sent twice.
- **Drawings are storyboard data, not SVG markup** ([ADR 0004](adr/0004-drawings-are-data-not-markup.md)). Claude writes shapes as JSON (rect, circle, path…) grouped into named parts, in theme colour names. The zod schema is the allow-list, and the renderer builds React elements from it. So a storyboard can't carry scripts, links or text that bypasses the label rules, and there's no SVG sanitizer to maintain.
- **Common things come from a kit, not fresh drawings** ([ADR 0005](adr/0005-a-kit-of-drawn-things.md)). A `thing` shape places a hand-drawn, reviewed drawing from `renderer/src/kit.ts` by name. Topic-specific mechanisms are still drawn freehand.
- **No new dependencies without asking**, beyond Remotion, its own packages and zod. Tests use the built-in `node:test`.

## Dependency Graph

```
T1 skeleton render (schema-min + title primitive + Lesson)
 ├── T2 narration (tts.ts + audio-driven timing)
 │    └── T3 video.srt
 ├── T4 validator + rule fixtures
 └── T5 flow-diagram ── T6 term-card/recap/prompt/quiz ── T7 compare/code
                                   └──────────┬──────────┘
                               T7b icons + moving token + multimedia rule
                                              │
                               T7c illustration ── T7d cycle/stack/chart
                                              │
                               T8 RAG golden example + smoke test
                                              │
                               T9 plugin + SKILL.md + references + sources.md
                                              │
                               T10 end-to-end runs (novice vs expert) + review
                                              │
                               T11a palette + icons in drawings
                                              │
                               T11b appearing parts + shown answers + no text-only demos
                                              │
                               T11c SKILL.md for the new visuals + TCP rerun
                                              │
                    T12a grid primitive ── T12b drawings in hook/prompt/recap/quiz
                                              │
                               T12c hand-built CNN storyboard, reviewed by you
                                              │
                               T12d pattern file + skill guidance + mute-test reviewer
                                              │
                               T13a thing shape ── T13b seed kit ── T13c skill + kit.md
                                              │
                               T15a–f render review loop (ADR 0006)
```

T4 and T5–T7 can run in parallel once T1 is done. They touch different files.

## Phases

1. **Pipeline (T1–T3):** a narrated video with captions from a hand-written storyboard. *Checkpoint A.*
2. **Quality gates and visuals (T4–T7b):** the rubric validator and all 8 primitives. *Checkpoint B.* After it, T7b adds pictures (icons and a moving token), following the multimedia principle. T7c adds drawn illustrations with moving parts, and T7d adds cycle, stack and chart diagrams.
3. **Golden example (T8):** the RAG video, reviewed by a person against the rubric. *Checkpoint C.* This is the real quality bar: if it fails, fix the primitives before going near prompting.
4. **Claude in the loop (T9–T10):** the `/visually-learn` skill, end to end.
5. **Visuals that show (T11a–c):** added 2026-11-30, after the end-to-end runs came out grey, boxy and text-heavy. Colour coding, icons inside drawings, parts that appear when described, and shown answers (SPEC → "Visuals that show"). *Checkpoint D* maps to the spec's success criteria.
6. **One example, told well (T12a–e):** added 2026-11-30, after the CNN run came out correct but abstract. Prove great teaching on one topic first (CNNs), then turn what worked into skill guidance and test that it transfers to a different topic (SPEC → "One example, told well"). T13a–c add a kit of reusable drawn things (added 2026-12-01; SPEC → "A house library of things"). T15a–f add a render review loop that catches layout, text and visual bugs before narration (added 2026-12-01; SPEC → "Render review", ADR 0006). The T12e DNS transfer run was dropped on 2026-12-01.
7. **Token-efficient review (T19a–d):** added 2026-12-01, after the refrigerator run spent ~530k subagent tokens reviewing frames. Fewer, half-resolution frames for the critic and the mute test, Sonnet for both, scored by an A/B run against the round-1 refrigerator review (claude/ideas/token-efficient-review.md).
8. **A visual vocabulary for any domain (T20a–e):** added 2026-12-02, after the compilers run drew code as a grid. A cross-domain test bank of 10 topics sets a baseline, then a text-block shape and renderer-owned layout inside drawings, rerun against the bank (claude/ideas/visual-vocabulary.md). *Checkpoint F.*
9. **Courses, bottom-up (T28a–h):** added 2026-12-03 ([specs/curriculum.md](specs/curriculum.md), ADR 0013). Specs go macro to micro: the curriculum spec covers every level, then each item kind gets its own micro spec before it is built. Building goes bottom-up: quiz (T28a–b), reading (T28c–d), module (T28e–f, *Checkpoint G*), course (T28g–h, *Checkpoint H*). Specializations wait until one course works.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Remotion render is slow or needs a headless Chrome download on first run | Med | T1 surfaces this immediately. Document the first-run cost in the README. |
| ElevenLabs cost or rate limits during iteration | Med | `validate.ts` runs before TTS. The TTS script caches by a hash of each beat's narration text, so beats that haven't changed are never re-synthesised. |
| Generated diagrams look amateur, so the "great design" promise fails | High | A fixed set of primitives, tuned by hand on the golden example (Checkpoint C) before Claude ever writes a storyboard. |
| Claude's freehand illustrations are crude or wrong | High | Simple line drawings only (Butcher 2006). `stills.ts` lets Claude look at every drawing and redraw it before narration. If drawings stay poor at Checkpoint C, fall back to cycle/stack/flow for that topic. |
| Claude writes storyboards that pass the validator but teach badly | High | Judged rubric items in SKILL.md, the human review at Checkpoint C, and the cold-viewer recall test in T10. |
| Factual errors despite sources | High | Every factual beat cites a source. SKILL.md requires checking each claim against its fetched source before writing the beat. |
| T12 overfits: the skill copies the CNN storyboard or draws grids for everything | High | The pattern file says when *not* to use it. The T12e transfer run was dropped; the headless DNS run (no CNN scenes, no grids) is the evidence so far. |
| Hand-tuning the CNN video costs a lot of ElevenLabs credit | Med | Iterate on stills only. Narrate once, when you approve the stills. |
| The kit is too narrow, so runs still draw most things freehand | Med | Seed it from what past runs and the DNS run actually drew. Promote good freehand drawings into it after review. |
| Kit things look clip-art generic and pull attention (coherence) | Med | One plain line style in theme paints, reviewed by you on a contact sheet before the skill uses them. |
| Proportional caption timing drifts | Low | Accept it for the MVP (spec open question 3). Upgrade to ElevenLabs word timestamps if it's noticeable. |

## Open Questions (carried from the spec)

- Check the Remotion licence before any commercial use.
- ~~Licence~~ Resolved: MIT (2026-11-29).
