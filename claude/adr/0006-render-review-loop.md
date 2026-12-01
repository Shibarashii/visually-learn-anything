# ADR 0006: Review the rendered frames before narration

- **Status:** Accepted (2026-12-01)
- **Date:** 2026-12-01

## Context

The checks before narration are the validator (word limits, labels that fit their shapes, timing, sources), Claude's look at one settled still per beat against the rubric, and the mute test. Two headless runs showed what gets past them: overlapping and crowded labels, halos covering neighbours, envelopes left parked after they arrive, empty boxes, faint arcs, things floating outside their container, and a highlight that contradicted the beat before. The user wants a review that catches these before they see the video, built from what already exists (SPEC → Design foundations: Code2Video, OmniManim, TheoremExplainAgent, Remotion docs).

Options considered:

1. **A model critic alone, on stills or video** (Code2Video's critic, TheoremExplainAgent's judge). Rejected as the only check. Both papers report that vision models miss brief occlusions or agree only moderately with people on layout (Spearman 0.42). Overlap is the bug the user cares about most.
2. **Geometry estimated in Node from the storyboard** (extend `validate.ts` with kit boxes, poses from `motion.ts`, 25 px per label character). Rejected. It guesses text widths and halo reach, and it would duplicate what the renderer already computes, which is how the halo bug got past it.
3. **Screenshot regression** (Playwright `toHaveScreenshot`, BackstopJS). Rejected for runs: a new video has no baseline. It may suit kit regression later.
4. **Measured geometry from the render, flagged by a lint, confirmed and extended by a model critic, with bounded storyboard-only repair.** OmniManim's deployment gate, Code2Video's output format. Chosen.

## Decision

- `scripts/stills.ts` renders each beat's first, middle and settled last frame in one `npx remotion render --frames=…` pass.
- During that render the composition measures what it drew (part, label pill, halo and text boxes in canvas coordinates) and writes it out through Remotion's `<Artifact>`. Its only consumer is the review; it isn't part of the storyboard, so there's no schema change. The CLI writes artifacts under `out/Lesson/` in the plugin root; `stills.ts` moves them into the run folder.
- `scripts/lint.ts` holds pure geometry rules and prints flags with beat, frame, part ids and boxes.
- A fresh critic subagent, briefed by `references/critic.md`, rules each flag FAIL, PASS or INTENTIONAL and adds judged issues, returning `{ has_issues, issues: [{ beat, part, problem, fix }] }`.
- Claude fixes by editing `storyboard.json` only, for at most 2 rounds. Open issues ship in `review.md`. After narration, `lint.ts` runs again on the final timings.

## Consequences

- Overlap, overflow and remnants are measured, not judged, so they are as reliable as the tests on `lint.ts`.
- No new dependency: the CLI already supports `--frames` and `<Artifact>`. If driving the CLI gets awkward, `@remotion/renderer` (same version, already installed through the CLI) is the upgrade, as a pinned direct dependency, asked first.
- A review round costs one sampled render (seconds to a minute) and one subagent call. Two rounds bound it.
- Renderer and kit bugs that the loop finds can't be fixed in a run. They become kit tasks, so the renderer only changes through review.
- The planned `sequence` primitive removes hand placement for chains of steps. This loop stays useful afterwards for everything still placed by hand and for meaning bugs.
