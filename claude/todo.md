# VisuallyLearnAnything MVP: Tasks

Plan: [plan.md](plan.md) · Spec: [SPEC.md](SPEC.md)

**Every task is done only when** `node --test` passes, the render command works, and any spec or plan changes are written back.

---

## Phase 1: Pipeline

- [x] **T1: Render a one-scene video from a hand-written storyboard** (done 2026-11-29: 105 frames = 3.5 s at 30 fps, exactly the storyboard's 2 + 1.5 s. Rspack resolves `.ts` imports, `--public-dir` is accepted, and Chrome downloads with `npx remotion browser ensure`. Adds `remotion.config.ts` so the CLI needs no entry argument.)
  - Description: Scaffold the Remotion project. Add the root `package.json` + lockfile and `tsconfig.json` (ADRs 0002, 0003), and a minimal zod schema with `lesson` (topic) and `video` (scenes[], beats[] with narration and a fixed duration placeholder) blocks (ADR 0001), the `title` primitive, and `Lesson.tsx`. Render `examples/hello/storyboard.json` to MP4.
  - Acceptance:
    - `npx remotion render Lesson` with `--props` pointing at the example JSON produces a playable MP4.
    - The scene's length comes from the storyboard, not a hard-coded number.
    - Remotion is pinned at 4.0.547 and zod at 4.6.7.
    - Check: Remotion's bundler resolves `.ts`-extension imports (ADR 0003), `--public-dir` works, and the command that pre-downloads Chrome (ADR 0002).
  - Verify: run the render command, then `ffprobe` the output for its duration.
  - Files: `package.json`, `package-lock.json`, `tsconfig.json`, `remotion.config.ts`, `renderer/index.ts`, `renderer/src/Root.tsx`, `renderer/src/Lesson.tsx`, `renderer/src/storyboard.ts`, `renderer/src/primitives/Title.tsx`, `examples/hello/storyboard.json`
  - Size: M · Depends on: none

- [x] **T2: Generate the narration and let the audio set the timing** (done 2026-11-29)
  - Description: `scripts/tts.ts` calls the ElevenLabs API with `fetch`, writes `audio/<hash>.wav` (named by a hash of the request), and skips files that already exist. It writes each clip's exact length into the storyboard, and each beat plays its own clip.
  - Acceptance:
    - The narrated hello video has a duration within ±0.5 s of the summed audio.
    - A second `tts.ts` run makes 0 API calls.
    - A missing `ELEVENLABS_API_KEY` gives a clear error.
  - Verify: run `tts.ts` twice, then render and `ffprobe` the result. Unit tests live in `test/tts.test.ts` (no network).
  - Files: `scripts/tts.ts`, `renderer/src/storyboard.ts`, `renderer/src/Lesson.tsx`, `test/tts.test.ts`
  - Verified (2026-11-29):
    - [x] Unit tests: the cache key and WAV duration logic.
    - [x] Missing-key and missing-argument errors.
    - [x] Test-tone render: 2.3 + 1.7 s gives a 4.000 s video with each tone in its own beat, checked by measuring frequency over time.
    - [x] A cached run makes 0 API calls and still writes the durations.
    - [x] Real `eleven_v4` narration of the hello example: clips of 3.52 s and 1.84 s (ffprobe agrees with the header-derived lengths), mean loudness about −22 dB. The render is 5.400 s video (162 frames) against 5.36 s of narration, with no silent gap over 0.3 s between beats.
    - [x] A second real run made 0 API calls.
  - Size: M · Depends on: T1

- [x] **T3: Emit captions.srt alongside the video** (done 2026-11-29, output renamed to `video.srt` after Checkpoint A: `node scripts/captions.ts <storyboard.json>`. One cue per sentence, split with `Intl.Segmenter`. Each beat's cues start on the frame where the video shows it, and the frame math now lives in `storyboard.ts`, shared with the renderer. On the narrated hello example, cue 2 starts at 3.533 s (frame 106), the last cue ends at 5.373 s in a 5.400 s video, and ffmpeg parses the file. 7 tests.)
  - Description: Split each beat's narration into sentences and give each sentence a time window proportional to its character count within the beat's audio. Serialise to `captions.srt`. Captions are not burned into the video.
  - Acceptance:
    - The caption text matches the narration word for word.
    - Cues are in order and don't overlap.
    - The last cue ends within the video's duration.
  - Verify: `test/captions.test.ts` round-trips the file through an SRT parse.
  - Files: `scripts/captions.ts` (or inside `tts.ts`), `test/captions.test.ts`
  - Size: S · Depends on: T2

### Checkpoint A
- [x] The hello example renders with narration and valid captions (reviewed 2026-11-29: timing correct. Players only auto-load captions named like the video, so the file is now `video.srt`).

---

## Phase 2: Quality gates and visuals

- [x] **T4: Validator with one failing fixture per rubric rule** (done 2026-11-29: the schema now has the learner profile, objectives, sources, Merrill `role`, the 8 primitives as a discriminated union, beat `highlight` and `sources`. 23 tests build their cases in code rather than in `test/fixtures/`. Deliberately breaking 3 rules made their tests fail. The hello example is now a valid 7-scene novice lesson. Non-title primitives render a placeholder until T5/T6.)
  - Description: `scripts/validate.ts` validates against the shared zod schema, then applies the mechanical rules from SPEC.md's principle table:
    - Total length ≤ 6:00 and 4–8 scenes, each ≤ 60 s. Durations are estimated at 150 words per minute before TTS runs.
    - ≤ 12 on-screen words per beat.
    - Every factual beat has ≥ 1 source id, and every id it uses exists.
    - A key-terms scene is present for novice profiles and absent for experts.
    - There are 1–2 prompts and 2–3 quiz items.
    - One highlight per beat at most.
  - Acceptance:
    - Each rule has a fixture that fails with a message naming the rule and the scene or beat.
    - The hello example passes after it is extended to a valid structure.
  - Verify: `node --test test/validate.test.ts`
  - Files: `scripts/validate.ts`, `test/validate.test.ts`, `test/fixtures/*.json`
  - Size: M · Depends on: T1 · **Can run in parallel with T5–T7**

- [x] **T5: flow-diagram primitive** (done 2026-11-29: `renderer/src/layout.ts` does longest-path layering into columns inside the safe area. The font is sized so the longest word fits on one line, at 28–52px; headless Chrome has no hyphenation. A highlight names a node, and the arrows into it light up with it; edges can't be highlighted on their own. Sampling border pixels in stills showed the highlight starts moving on the exact boundary frame (96, 204) and settles over 6 frames. A 7-node chain with 10-letter words fits at 28px. A test checks contrast at ≥ 4.5:1 for text and dimmed text. `theme.ts` now holds the shared colours.)
  - Description: Nodes and arrows laid out automatically left to right. Labels sit on the nodes (spatial contiguity). The node or edge named in each beat's `highlight` lights up for that beat while the rest dim (signaling). No legends.
  - Acceptance:
    - Diagrams of 3–7 nodes stay legible at 1080p.
    - The highlight changes exactly at beat boundaries.
    - Text meets a 4.5:1 contrast ratio.
  - Verify: check frames in `npx remotion studio`, and render a 5-node fixture to stills (`npx remotion still`) for review.
  - Files: `renderer/src/primitives/FlowDiagram.tsx`, `renderer/src/storyboard.ts`, `examples/primitives/flow.json`
  - Size: M · Depends on: T1

- [x] **T6: term-card, recap, prompt and quiz primitives** (done 2026-11-29: the hold is a new optional beat field, `pauseSeconds`: silence after the narration, counted in frames, length limits and caption timing. A quiz scene has an ask beat and an answer beat per item, and the validator checks this. The answer appears on the answer beat's first frame (786 in the example) and is spoken too. The pause cue is drawn, not written: a pause symbol over a bar that drains during the hold. Stills of all four come from `examples/primitives/cards-and-quiz.json`. The hello example's prompt and quiz now use pauses and paired beats.)
  - Description: `term-card` shows a term and a one-line gloss (pre-training). `recap` shows ≤ 4 short labels. `prompt` shows a "pause and predict" question with a visible pause cue. `quiz` shows a question, holds it, then reveals the answer.
  - Acceptance:
    - All four render from the schema.
    - On-screen text obeys the ≤ 12-word rule.
    - The quiz reveal comes after a configurable hold time.
  - Verify: render stills for each from `examples/primitives/*.json`.
  - Files: `renderer/src/primitives/{TermCard,Recap,Prompt,Quiz}.tsx`, `renderer/src/storyboard.ts`
  - Size: M · Depends on: T1

- [x] **T7: compare and code primitives** (done 2026-11-29: the per-beat highlight crossfade is now one `useHighlight` hook shared with the flow diagram. Code is tinted by a small built-in tokenizer (`renderer/src/syntax.ts`: keywords, strings, numbers, comments; no new dependency), and the font size is set so every line fits without wrapping. The 12-line limit is enforced by sizing, not by a validator rule; the spec has no cited rule for it. The highlighted line gets a band and an accent bar, with no dimming, and every syntax colour keeps ≥ 4.5:1 on both the panel and the band. Sampling pixels showed the highlight hand over from line 2 to line 4 starting on frame 312, the exact boundary. Stills come from `examples/primitives/compare-and-code.json`. Every primitive now renders; no placeholders remain.)
  - Description: `compare` shows two labelled panels side by side with per-beat highlighting. `code` shows a snippet of ≤ 12 lines with a per-beat line highlight.
  - Acceptance:
    - Both render.
    - Code is monospaced and syntax-tinted, and the highlighted line changes at beat boundaries.
  - Verify: render stills from fixtures.
  - Files: `renderer/src/primitives/{Compare,Code}.tsx`, `renderer/src/storyboard.ts`
  - Size: S · Depends on: T1

### Checkpoint B
- [x] `node --test` passes, and all 8 primitives render.
- [x] You look over the stills for visual style before the golden example. (2026-11-29: every label was readable. You chose a light theme and spring motion; the reasons are in SPEC.md → Tech Stack → Look. Contrast tests now cover arrows and borders at ≥ 3:1. One `settle` spring, critically damped with no overshoot, drives every entrance and highlight change, and sampled frames confirm highlights still start on the exact boundary frame. Only the pause bar stays linear.)
- [x] Fonts are bundled, not the system fallback. (2026-11-29: Inter and JetBrains Mono from `@fontsource-variable/*` 5.3.0, OFL-1.1, loaded from `node_modules` with `delayRender`. We chose these over `@remotion/google-fonts`, which is 52 MB and fetches from Google at render time. Code ligatures are off, so `=>` shows as typed. The README must credit both fonts' OFL licence.)

### Pictures (added after Checkpoint B)
Checkpoint B showed that most scenes are text in boxes. The spec now leads with Mayer's multimedia principle (d = 1.35), so this task adds pictures before the golden example is written.

- [x] **T7b: Icons, a moving token, and the multimedia rule** (done 2026-11-29: `@iconify-json/lucide` 1.2.161 is pinned; `renderer/src/icons.ts` is the one lookup the renderer and validator share. Boxes now grow to fit an icon above the wrapped label; an icon below 24px is dropped rather than squeezed. Arrows grow up to 160px when there's spare width, so the token's travel is visible. In 6–7 column chains they stay at 40px, and the token's trip is short. Sampled frames show the token leaving the arrow's start on the boundary frame (600), at the arrowhead by 608, and gone by 625. In the hello example the closed-book/open-book analogy is now a compare scene with book icons, and the term card and flow diagram have icons. It validates at 0:59.)
  - Description:
    - **Icons (representational graphics).** An optional `icon` field names a Lucide icon. It can go on flow-diagram nodes, compare panels and term cards, and is drawn above the label. Icons come from `@iconify-json/lucide`: ISC licence, 0.7 MB, every Lucide icon as SVG data, version pinned. Use an icon only when the label names a concrete thing with a recognisable look (database, document, browser, person); skip abstractions. An icon is never decoration.
    - **A moving token (transformational graphic).** In a flow diagram, when a beat's highlight moves along an arrow from the previous beat's node, a dot travels that arrow. It starts on the beat-boundary frame, so the motion happens while the narration describes it. Uses existing storyboard data, with no schema change.
    - **The multimedia rule.** The validator fails a `demonstration` scene that isn't `flow-diagram`, `compare` or `code`.
  - Acceptance:
    - An unknown icon name fails validation, and the error names the scene and node.
    - Icons and labels fit their boxes for diagrams of 1 to 7 nodes, and icons keep ≥ 3:1 contrast.
    - The token starts on the boundary frame and arrives within its travel time. When the highlight jumps between nodes with no arrow joining them, there's no token.
    - The hello example still passes, with icons in its key-terms and demonstration scenes.
  - Verify: `node --test`; stills of a flow diagram, a compare scene and a term card with icons; token positions sampled over several frames.
  - Files: `renderer/src/storyboard.ts` (adds `icon`), `renderer/src/layout.ts`, `renderer/src/primitives/{FlowDiagram,Compare,TermCard}.tsx`, `scripts/validate.ts`, `package.json`
  - Size: M · Depends on: T5, T7, Checkpoint B
  - **Needs your yes first:** adding `icon` to the storyboard schema, and the `@iconify-json/lucide` dependency.
  - Deferred to Checkpoint C: a "points in a space" scene for ideas like embeddings (interpretive graphics). Build it only if the RAG video shows the need. *(Charts moved into T7d, 2026-11-29.)*

### Drawn visuals (added after T7b)
Boxes, arrows and icons show how parts connect, but not what a thing looks like or how it moves: a valve opening, a piston pushing air, a heart contracting. These two tasks add drawings and three more diagram shapes before the golden example, so the RAG video is judged with them available.

Evidence (both abstracts read; full texts not yet, so both go into the spec marked ◻):
- Butcher, K. R. (2006). Learning from text with diagrams. *Journal of Educational Psychology, 98*(1), 182–197. On the heart and circulatory system, simplified diagrams best supported factual learning and integrating information. Detailed diagrams helped less. **We draw simple line drawings, not detailed or realistic pictures.**
- Höffler, T. N., & Leutner, D. (2007). Instructional animation versus static pictures: A meta-analysis. *Learning and Instruction, 17*(6), 722–738. doi:10.1016/j.learninstruc.2007.09.013. 26 studies, 76 comparisons, d = 0.37 overall. The effect was larger when the animation is representational, showing the change itself (d = 0.40), rather than decorational. **When the narration describes a part moving, the drawing moves that part.**

**Spec changes (approved and made 2026-11-29):**
- Add the two sources above to the sources table.
- Extend the Clark & Lyons row: drawings are representational, and charts are relational.
- Multimedia rules: a `demonstration` scene may use any graphic primitive. Add a judged rule: when the concept is a physical thing, or a change in one, draw it (illustration) rather than box it.
- Tech Stack → Look: drawings are data in theme colours. No downloaded or AI-generated images (photos are deferred; see below).
- Storyboard conventions: the illustration format, `move`, and chart values as on-screen text.

- [x] **T7c: illustration primitive (drawn, labelled, moving parts)** (done 2026-11-29: ADR 0004 records why drawings are data. Unknown colour names and non-path characters fail at the schema, with the error naming the field path, e.g. `parts.3.shapes.1.d`; the other illustration errors name the scene and part. The stroke-width cap is 40, since the pump's hose needed 28. Sampled frames show the pump's piston at y=438 before the beat 3 boundary, moving on the boundary frame (324), and settled 200px lower by 339. Each still takes about 2 s, because each CLI call re-bundles. The pump's hose is drawn as a tube (a wide grey stroke under a narrow white one) so the air shows inside it.)
  - Description:
    - **Drawings are data, not SVG markup.** An `illustration` scene has `parts`. Each part has an `id`, an optional `label` with a `labelAt` point, an optional `pivot`, and a list of `shapes`.
      - A shape is one of `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon` or `path`, with its geometry as numbers (a `path` takes a `d` string checked by a regex).
      - `fill` and `stroke` take theme names (`none`, `surface`, `fill`, `line`, `text`), not hex values, so every drawing keeps the theme's contrast. `fill` is one new light tint in `theme.ts`.
      - Coordinates are the 1600×880 safe area at 1:1.
      - The zod schema is the allow-list: there's no `<script>`, link, `<style>` or `<text>` to strip, because the format can't express them. The renderer builds React elements from the data and never injects markup.
    - **Labels** are drawn by the renderer at `labelAt`, from the `label` field, so the 12-word and "on-screen text only from fields" rules hold unchanged. An unlabelled part is scenery, like a pump's casing.
    - **Highlight:** a beat's existing `highlight` names a part. That part's strokes and label crossfade to the accent and the other labels dim, exactly as in flow-diagram.
    - **Motion:** a new optional beat field `move` maps part ids to `{ x?, y?, rotate? }`, offsets from where the part is drawn. A move starts on the beat's boundary frame with `settle` and holds until a later beat changes it. `rotate` turns the part around its `pivot`, which is required when rotating.
    - **Review stills:** `scripts/stills.ts <storyboard.json> <out-dir>` renders one PNG per scene at its last beat, so Claude can look at its own drawing and redraw it before narration (step 5 of SKILL.md in T9).
    - The multimedia rule accepts `illustration`.
    - Example: `examples/primitives/illustration.json`, a bicycle tire pump (Mayer's own classic example). Parts are the handle and piston, the cylinder, the inlet valve, the outlet valve and the hose. Over 4 beats the handle rises and the inlet valve swings open, then the handle drops, the inlet closes and the outlet opens.
  - Acceptance:
    - Every shape type renders, and theme colour names map to theme colours.
    - An unknown colour name, a `move` naming a missing part, a `rotate` without a `pivot`, a `labelAt` outside the canvas, or a `path` with characters outside path syntax each fails validation. The error names the rule, scene and part.
    - A move starts on the boundary frame and settles within `SETTLE_FRAMES`, and a part keeps its pose on the following beat.
    - Every theme colour allowed in drawings keeps ≥ 3:1 against the background, and labels keep ≥ 4.5:1.
    - `stills.ts` writes one PNG per scene for the hello example and the pump.
  - Verify: `node --test`; stills of the pump at each beat; part positions sampled over several frames.
  - Files: `renderer/src/storyboard.ts` (adds `illustration` and the beat field `move`), `renderer/src/primitives/Illustration.tsx`, `renderer/src/theme.ts`, `renderer/src/Lesson.tsx`, `scripts/validate.ts`, `scripts/stills.ts`, `examples/primitives/illustration.json`, `test/*.test.ts`
  - Size: L · Depends on: T7b
  - **Needs your yes first:** the schema change (a new primitive and the `move` beat field) and the new primitive. No new dependency.
  - ponytail: one move per beat, so no repeating motion (a heart beating several times takes several beats). Add looping when a topic needs it.

- [x] **T7d: cycle, stack and chart primitives** (done 2026-11-29: the flow diagram's node box and arrowhead are now shared with the cycle, and the flow diagram still renders pixel-identical to before. The cycle is an ellipse, so 6 nodes fit 1080p. Its token starts on the boundary frame (516 in the example) on the wrap-around arc too. The stack fits the largest font, down to 28px, at which every label fits its layer. Line-chart values get a white backing, because the line can pass behind them. Stills for all four scenes come from `examples/primitives/shapes.json`.)
  - Description:
    - **`cycle`** (organizational): 3–6 labelled nodes on a circle, joined clockwise by curved arrows. For loops such as the cardiac cycle, a feedback loop or a retry loop. Highlighting works as in flow-diagram, and the moving token follows the arc when the highlight steps to the next node.
    - **`stack`** (organizational): 2–6 labelled layers from top to bottom, with optional icons. For layered systems such as network layers or an app's architecture. Highlights one layer per beat.
    - **`chart`** (relational): `kind` is `bar` or `line`, with a `unit` and 2–8 `points` (`id`, `label`, `value`). Bars start at zero. Values are shown next to their bar or point. Bars and the line grow in with `settle`. A beat's `highlight` names a point. Numbers are facts, so every beat of a chart scene must cite a source, whatever its role.
    - The multimedia rule accepts all three.
  - Acceptance:
    - Each renders from `examples/primitives/shapes.json`, with labels fitting at the minimum and maximum counts.
    - Contrast tests cover any new colours.
    - A chart beat with no source fails validation. So does a chart with fewer than 2 or more than 8 points.
    - The cycle's token starts on the boundary frame.
  - Verify: `node --test`; stills of each.
  - Files: `renderer/src/storyboard.ts`, `renderer/src/primitives/{Cycle,Stack,Chart}.tsx`, `renderer/src/layout.ts`, `renderer/src/Lesson.tsx`, `scripts/validate.ts`, `examples/primitives/shapes.json`, `test/*.test.ts`
  - Size: M · Depends on: T7b (independent of T7c; they touch different primitives but share `storyboard.ts` and `validate.ts`, so do them one after the other)
  - **Needs your yes first:** the schema change and three new primitives. No new dependency.

- [ ] **Later (after Checkpoint C, not planned in detail): photos**
  - For when what a thing really looks like is the lesson (a microscope image, a real machine), and a drawing would lose that.
  - An `image` primitive that fetches from Wikimedia Commons only, accepting only public-domain, CC0, CC BY and CC BY-SA files. The licence and author go into the sources list.
  - Highlights are circles drawn over the photo; parts can't move.
  - Never AI-generated images: they invent details and can't be cited.

---

## Phase 3: Golden example

- [x] **T8: RAG golden storyboard and render smoke test** (done 2026-11-29: a novice, gist lesson in 8 scenes, 2:37 as narrated. Sources: Lewis et al. 2020, AWS's RAG explainer and OpenAI's embeddings guide; every claim was checked against its fetched page. AWS mentions chunking only in passing, so the video doesn't teach it. Two demonstration scenes: building the library (documents → embedding model → vector database) and answering (question → vector search → question plus passages → language model). The answer diagram started with 5 boxes; the review stills showed 40px arrows and a 3-line label, so it was cut to 4. The stills also caught a crash: a prompt beat without `pauseSeconds` gave the pause bar an empty range; `pauseLeft` in `motion.ts` now shows the bar empty instead. The 22 beats are 2,052 characters of narration. The render takes about 67 s. `scripts/sources.ts` lists sources in the order they're first cited, with the scenes that cite them; `scripts/smoke.ts` checks every WAV against its stored duration, the MP4's length against the storyboard's frames (via `npx remotion ffprobe`), that the SRT parses and matches the narration word for word, and that sources.md lists every cited URL. Run it with `node scripts/smoke.ts vla-out/rag`.)
  - Description: Hand-write `examples/rag/storyboard.json` in the Merrill structure with real sources (Lewis et al. 2020 plus official docs). Then run validate → TTS → render → captions. Add a smoke-test script that checks the duration against the audio and that the SRT parses.
  - Acceptance:
    - `validate.ts` passes.
    - The video is ≤ 6:00.
    - `sources.md` lists every source cited.
  - Verify: run the smoke test, then score the video by hand against `rubric.md` (the 13 principles).
  - Files: `examples/rag/storyboard.json`, `scripts/smoke.ts`, `scripts/sources.ts`
  - Size: M · Depends on: T3, T4, T5, T6, T7b, T7c, T7d

### Checkpoint C (quality bar)
- [x] Every applicable principle passes on the RAG video. If not, fix the primitives or the structure **before** T9. (2026-11-29: you watched the video and approved its structure and timing. Using no drawings or charts was right for RAG, which has no physical parts and no numbers. Formal scoring against `rubric.md` comes with T9, which writes the rubric, and the cold-viewer recall test comes in T10. Still open: 3-box flow diagrams look small because boxes are capped at 320px; raise the cap if that bothers anyone. The "points in a space" scene for embeddings stays deferred, since the video worked without it.)

---

## Phase 4: Claude in the loop

- [x] **T9: Plugin packaging and the /visually-learn skill** (done 2026-11-29: `claude plugin validate .` passes. It warns that a directory listing needs a README, which T10 writes, and that there's no icon, which is optional. The skill loads as `/visually-learn-anything:visually-learn`, because plugin skills are namespaced. A Haiku session started from another folder loaded it with `${CLAUDE_PLUGIN_ROOT}` filled in. `stills.ts` and `smoke.ts` now run Remotion from the plugin root, because a marketplace user's working folder has no Remotion config; both were checked from another folder. Licence: the render passes `--license-key` only when the user has set `REMOTION_LICENSE_KEY`. It never passes `free-license`, which declares eligibility. Without a key, a CLI render sends no telemetry and never fails (remotion.dev/docs/telemetry, read 2026-11-29). The skill states the character count before narrating, and leaves the Bash permission prompt as the spending gate, so a run needs no other manual step (success criterion 1).)
  - Description:
    - Add `.claude-plugin/plugin.json`.
    - Write `skills/visually-learn/SKILL.md`, covering steps 1–7 from the spec: the learner check, research and fact-checking, the lesson plan, the storyboard, the validate-and-fix loop, narration and rendering.
    - Write `references/rubric.md` (the judged items plus the full 13-principle table with citations) and `references/lesson-template.md` (Merrill structure plus Bloom verbs).
  - Acceptance:
    - `claude --plugin-dir .` lists the skill.
    - The skill text points at the scripts via `${CLAUDE_PLUGIN_ROOT}`, starts with the dependency preflight (ADR 0002), and tells Claude to run the validator before TTS.
    - Render licensing is handled: Remotion 4.0.547 has a `--license-key` flag (`free-license` for those who qualify) and render telemetry. Read https://www.remotion.dev/docs/telemetry.md and decide how the skill passes a user's key without the plugin assuming anyone qualifies. Dev renders use `--is-production=false`.
  - Verify: load the plugin locally and confirm `/visually-learn` appears and starts the learner check.
  - Files: `.claude-plugin/plugin.json`, `skills/visually-learn/SKILL.md`, `skills/visually-learn/references/rubric.md`, `skills/visually-learn/references/lesson-template.md`
  - Size: M · Depends on: T8

- [x] **T10: End-to-end runs and review**
  - Description: Run `/visually-learn how does RAG work` twice, once as "none / gist" and once as "expert / use it". Tune SKILL.md until the spec's success criteria 1–6 hold. Run the cold-viewer recall test.
  - Acceptance:
    - Both runs produce `video.mp4`, `video.srt` and `sources.md`.
    - The expert run has no key-terms scene, is longer, and includes an Apply objective.
    - The cold viewer gets ≥ 2 of 3 recall questions right.
  - Verify: the spec's Success Criteria checklist.
  - Files: `skills/visually-learn/SKILL.md` (tuning), `README.md`
  - Size: M · Depends on: T9
  - Progress (2026-11-29): both RAG runs passed the smoke test. Novice/gist: 2:24 with a key-terms scene. Expert/use: 4:23, no key-terms scene, an Apply objective and a cited chart. The first novice run copied the golden example, so SKILL.md now says the examples show the format only. Also tuned: flow diagrams use 3–4 nodes, chart units stay short, and `Chart.tsx` bottom-anchors value labels so long units don't wrap onto the bars. A third run (pin tumbler lock, none/gist) drew a recognisable 13-part illustration that validated at 2:43, then stopped at TTS: the ElevenLabs account ran out of credit. That run exposed three fixes, now made: `smoke.ts` reports a missing `video.mp4` instead of crashing; the skill stops after a TTS failure instead of writing captions from estimated timings; and it re-renders stills after every storyboard change. Done 2026-11-30: the lock video was narrated (2:33) once credit was topped up, and the cold-viewer recall test passed.

- [x] **T11a: Colour palette and icons inside drawings** (added 2026-11-30 after the internet and TCP runs: everything was grey boxes, and the client and server were blank rectangles. SPEC → "Visuals that show". Done 2026-11-30: five hues (orange, green, violet, teal, rose), Tailwind 700 ink and 50 tint, all passing the contrast tests. In a coloured part, `line` and `text` paints become the ink and `fill` the tint. Nodes, layers and panels take the hue on their border and icon only, so label contrast is unchanged. Icon shapes rescale Lucide's outline to one width at any size, 6px by default, because thinner lines shrink Lucide's dots to specks. Lesson learned from the example: a label travels with its part, so a moving message should be an unlabelled part beside a labelled lane that stays put. T11c should teach the skill this. `examples/primitives/colour.json` shows a colour-coded handshake and a coloured stack.)
  - Description:
    - **Palette:** 4–5 named hues in `theme.ts`, each with a dark shade (strokes, text) and a light tint (fills). The accent stays reserved for the highlight.
    - **`color`** (optional) on an illustration part, a flow-diagram node, a cycle node, a stack layer and a compare panel. A highlighted thing still switches to the accent.
    - **Icon shapes:** `{ "shape": "icon", "name", "x", "y", "size" }` inside an illustration part, drawn from the Lucide data already installed, in the part's colour.
    - Redraw the client/server example in `examples/primitives/` with icons and colours.
  - Acceptance:
    - Contrast tests: every hue's dark shade keeps ≥ 4.5:1 for text and ≥ 3:1 for strokes on the background, the surface and its own tint.
    - An unknown hue or icon name fails validation.
    - Stills of the updated examples show coloured parts and recognisable icons.
  - Verify: `node --test`; `npx tsc --noEmit`; stills.
  - Files: `renderer/src/theme.ts`, `renderer/src/storyboard.ts`, `renderer/src/primitives/*.tsx`, `scripts/validate.ts`, `examples/primitives/*.json`, `test/*.test.ts`
  - Size: M · Depends on: T10 (runs)

- [x] **T11b: Parts that appear, shown answers, no text-only demonstrations** (done 2026-11-30: `partOpacity` in `motion.ts` hides a part until the first beat whose `show` names it, fades it in with the settle spring, and keeps it shown. `prompt.answer` is now required, so this is a breaking schema change. The validator also asks for a second beat, because the answer appears on the last beat, as in the quiz. On the prompt screen the pause cue now sits below the question, where the answer appears, matching the quiz layout. The hello, RAG and cards examples gained answers. `examples/primitives/colour.json` uses `show`, so each message appears on its own beat.)
  - Description:
    - **`show`** on a beat: the named parts appear on that beat, and are hidden before it. They fade in with the existing settle spring.
    - **`answer`** on a `prompt` scene, shown on its last beat as a short label.
    - The multimedia rule no longer accepts `compare` for a `demonstration` scene.
  - Acceptance:
    - A part in `show` is invisible in a still of an earlier beat and visible from its beat on (`posesAt`-style unit test, plus stills).
    - `show` naming an unknown part, or used outside an illustration, fails validation.
    - A prompt without `answer`, or with more than 12 words, fails. A demonstration using `compare` fails.
    - The RAG golden example and the primitive examples still validate, after updating them.
  - Verify: `node --test`; `npx tsc --noEmit`; stills.
  - Files: `renderer/src/storyboard.ts`, `renderer/src/motion.ts`, `renderer/src/primitives/{Illustration,Prompt}.tsx`, `scripts/validate.ts`, `examples/**/*.json`, `test/*.test.ts`
  - Size: M · Depends on: T11a

- [x] **T11c: Teach the skill the new visuals, then rerun TCP** (done 2026-11-30: the skill teaches icon shapes, `show`, shown answers, colour by side, drawn analogies and key terms, and opening each beat with its change. The TCP rerun met all five checks. Fixes from the review: a coloured thing keeps its colour when highlighted and only its label turns accent, and the validator fails labels too big for their shape. SKILL.md was trimmed to about 1,700 words by dropping what the code now enforces.)
  - Description: Update `SKILL.md`, `lesson-template.md` and `rubric.md`: recognisable things (icons, simple shapes, contents shown), colour coding kept consistent across scenes, `show` for anything the narration introduces later, prompt answers placed as short labels, and before/after shown in one drawing instead of two text panels.
  - Acceptance: a fresh "how does TCP's three-way handshake work" run (none/gist) has no blank boxes standing in for things, no text-only comparison, colour-coded messages, no message label before its beat, and a visible answer to the prompt. It passes validation and the smoke test.
  - Verify: the run's stills and video, reviewed by you.
  - Files: `skills/visually-learn/SKILL.md`, `skills/visually-learn/references/*.md`
  - Size: S · Depends on: T11b

### Checkpoint D (MVP done)
- [x] All SPEC.md success criteria are met. (2026-11-30)
- [x] The README covers setup, the API key, and first-run cost.

## Phase 6: One example, told well

Goal (agreed 2026-11-30): one CNN video that clearly feels like great teaching, with pictures and storytelling carrying the lesson. Then turn what worked into skill guidance and check that it transfers. Out of scope: domain-specific skills, a full pattern library, motion polish, presenter imagery. SPEC → "One example, told well".

- [x] **T12a: A `grid` primitive (or not)** (done 2026-11-30: you chose a `grid` shape inside illustrations. Cells, values and shading come from data; `shade: [min, max]` keeps one scale across parts; empty cells are see-through so a map fills in by overlaying parts; negative numbers use a real minus sign. Only pure black or white text clears 4.5:1 on every mid-tone, so shaded cells use those. `examples/primitives/grid.json` convolves a 5×5 edge image with a 3×3 filter into a 3×3 map. Known limit: grid lines vanish between dark cells; the values still separate them.)
  - Description: Decide how a grid of numbers is drawn. Option 1: a new `grid` part in illustrations (`rows`, `cols`, `cell`, `values`, `x`, `y`), so cells, values and a filter window come from data, not hand-placed coordinates. Option 2: no new code, the skill places `rect` and `text` shapes by hand. Bring a sketch of both to you first; adding a primitive needs your OK.
  - Acceptance: if built, a 5×5 image grid with values, a 3×3 filter that moves cell by cell, and a 3×3 map whose cells appear one by one, all in one illustration; schema, validator and tests updated.
  - Verify: `node --test`, `npx tsc --noEmit`, stills of a primitives example.
  - Files: `renderer/src/storyboard.ts`, `renderer/src/primitives/Illustration.tsx`, `scripts/validate.ts`, tests, `examples/primitives/`
  - Size: M · Depends on: nothing

- [x] **T12b: Hook, prompt, recap and quiz can show the drawing** (done 2026-11-30: an optional `drawing` with `from` (reuse an earlier illustration as it ended) and/or `parts`. Text moves to a top band, the drawing scales to 71% below it. `Illustration.tsx` now exports a reusable `Canvas`; `drawingOf` in `motion.ts` resolves reused parts and their end poses for both the renderer and the validator. `examples/primitives/grid.json` has a hook with its own image, and a prompt, recap and quiz that reuse the convolution; the prompt's answer shifts the image and the map. Notes for T12d: a scene's own parts draw over reused ones, so an overlay can hide a reused part (re-draw it); and highlighting a coloured part with no label shows nothing, since coloured parts keep their hue, so highlight labelled or uncoloured parts.)
  - Description: Let these scenes keep the running example on screen instead of a text screen. Likely shape: an optional `drawing` (illustration parts) on title, prompt, recap and quiz scenes, with the text placed beside or over it, or an illustration scene allowed in those roles. This is a schema change, so it needs your OK on the shape first.
  - Acceptance: a prompt can show its question over the drawing and its answer as a part on the drawing; a recap can replay the drawing with its points as labels; the validator's rules for prompts and quizzes still hold.
  - Verify: tests, tsc, stills.
  - Files: `renderer/src/storyboard.ts`, the four primitives, `scripts/validate.ts`, tests
  - Size: M · Depends on: nothing (parallel with T12a)

- [x] **T12c: Hand-built CNN storyboard, reviewed with you**
  - Description: Write `examples/cnn/storyboard.json` by hand (with Claude), following the new spec rules: one small image carried from hook to quiz, one filter position worked slowly on real numbers then the rest filling in, pooling shown as a map shrinking, the picture built up across scenes. Iterate on stills with you until it feels right, then narrate once.
  - Acceptance: you say it feels right. It passes the mute test (a fresh agent explains convolution and pooling from the stills alone), validation and the smoke test, and is ≤ 6:00.
  - Verify: stills, then the narrated video, reviewed by you.
  - Files: `examples/cnn/storyboard.json`
  - Size: L · Depends on: T12a, T12b
  - Done 2026-11-30: 8 scenes, 3:36 narrated, smoke test OK. You called it a great improvement, flaws accepted. The mute test explained the whole mechanism and its arithmetic from the stills. Known flaws, kept as lessons for T12d rather than fixed here:
    - The window jumps to the last position instead of striding one step at a time (needs the stepped move in T12d).
    - The first window's sum label stays up after the window moves, so it no longer matches the cells.
    - The −27 cells appear with no working shown.
    - The class scores are unexplained: the classifier step is never shown.
    - The magnifier analogy doesn't come across without narration.
    - The filter's rows aren't lined up with the pixels; the recap mentions "layers" when only one was shown.

- [x] **T12d: Turn what worked into the skill**
  - Description: Write the first pattern file, `skills/visually-learn/references/patterns/grid-arithmetic.md` (when to use it, when not to, the beat recipe, a short model scene drawn from T12c). Add the "one example, told well" guidance to SKILL.md and the rubric, with a short table pointing to pattern files. Add the mute-test step: a subagent sees only the stills and must explain the mechanism. Add a beat's `steps` (approved 2026-11-30; SPEC → Conventions) so a mechanism can run one step at a time within one beat, and fold the T12c flaws into the guidance.
  - Acceptance: SKILL.md stays under about 1,900 words; the pattern file is loaded only when needed.
  - Verify: a fresh headless CNN run, compared with the T12c video and with the first CNN run.
  - Files: `skills/visually-learn/SKILL.md`, `skills/visually-learn/references/`
  - Size: M · Depends on: T12c
  - Done 2026-11-30: beat `steps` (schema, renderer, validator, tests), `references/patterns/grid-arithmetic.md`, a "Tell it on one example" block and a mute-test step in SKILL.md (1,906 words), and five rubric items. The CNN example now strides cell by cell. A fresh Opus CNN run (3:43) carried one "T" from hook to quiz, strided with `steps`, worked the first negative and zero, kept the picture on every text scene, and ran and acted on its own mute test. Weak spots: a box-diagram "layers" scene, and over the gist length.

### A house library of things (added 2026-12-01, before T12e)

Goal: common things (laptop, server, router…) are drawn once, reviewed, and placed by name, so runs stop redrawing them crudely. SPEC → "A house library of things"; ADR 0005. Out of scope: downloaded diagrams, Lottie, colour emoji sets, new icon sets (SPEC open questions 6–7).

- [x] **T13a: The `thing` shape and an empty kit**
  - Description: Add `renderer/src/kit.ts` (entries `{ name, box, shapes, labelBox?, about }`) with one entry, `server`, to prove the path. Add the `thing` shape to the illustration schema, draw it in `Illustration.tsx` (kit shapes scaled into the box, strokes kept at their width), and validate names and labels inside `labelBox` like `icons.ts` and the rect label check. The `thing` shape is a schema change (approved 2026-12-01).
  - Acceptance: a storyboard with a `thing` validates and renders; an unknown name fails with the field path; a too-long label inside `labelBox` fails; a test checks every kit entry parses, uses theme paints only and keeps every shape inside its box; a part's `color`, `move`, `show` and `highlight` work on a thing.
  - Verify: `node --test`, `npx tsc --noEmit`, and stills of `examples/primitives/kit.json`.
  - Files: `renderer/src/kit.ts`, `renderer/src/storyboard.ts`, `renderer/src/primitives/Illustration.tsx`, `scripts/validate.ts`, `test/`, `examples/primitives/kit.json`
  - Size: S · Depends on: T12d
  - Done 2026-12-01: `renderer/src/kit.ts` with one `server` (a rack with a blank name plate as its `labelBox`). A thing is drawn by recursing into the same shape renderer, scaled, with each stroke divided by the scale so it lands at its kit width (6px default). Highlighting now goes through one `ink` function per part, so a thing's inner strokes light up like any shape's. The validator's `inside` treats a thing as its label box, so the existing label-fit check covers it; unknown names fail under a new `kit` rule that lists the kit's names. `test/kit.test.ts` parses every entry and checks every point stays in its box; kit paths are limited to absolute M, L, C, Q, Z so that check is exact. Stills of `examples/primitives/kit.json` show plain, teal and a small violet server (lines stay 6px), the highlight, `show`, a move, and the prompt reusing the drawing via `from`. 134 tests pass, 4 of them new.

- [x] **T13b: Draw the seed kit, reviewed with you**
  - Description: Draw about a dozen things the past runs and the DNS run need: laptop, phone, browser window, server, router, database, document, envelope, person, lock, key. One style: front-on, flat lines, theme paints, no text, room in `labelBox` for a short label. Put them all on a contact sheet in `examples/primitives/kit.json`, coloured and plain.
  - Acceptance: you approve each thing from the stills; each is recognisable at 160px wide.
  - Verify: stills of the contact sheet; the mute test on a laptop-to-server scene built only from kit things.
  - Files: `renderer/src/kit.ts`, `examples/primitives/kit.json`
  - Size: M · Depends on: T13a
  - Progress 2026-12-01: ten things drawn (laptop, phone, browser, router, database, document, envelope, person, lock, key) beside the server; all pass the box test. `examples/primitives/kit.json` has the contact sheet, plain and coloured, and a laptop → envelope → server scene. The mute test on that scene recognised every object at once and explained the request and reply. Its confusions were about how the scene was written, not the drawings: a beat with no highlight (fixed), and the request staying parked beside the server because a part can't be hidden after it's shown (a part could slide behind the server, but its label is drawn above every shape). You approved all eleven on 2026-12-01.

- [x] **T13c: Teach the skill the kit**
  - Description: Generate `skills/visually-learn/references/kit.md` from `kit.ts` (name, `about`, box and `labelBox`), so the catalogue can't drift, and check it in a test. In SKILL.md: use a kit thing when one fits, draw freehand only what the kit lacks, and never add to the kit during a run. Redo one past example scene (the TCP handshake or RAG library) with kit things.
  - Acceptance: SKILL.md stays under about 1,950 words; `kit.md` is loaded only when drawing; the redone scene's stills read better than the freehand version.
  - Verify: stills of the redone scene, side by side with the old ones.
  - Files: `skills/visually-learn/SKILL.md`, `skills/visually-learn/references/kit.md`, a small generator script or test
  - Size: S · Depends on: T13b
  - Done 2026-12-01: `scripts/kit.ts` writes `references/kit.md` (name, box, label box, the smallest `size` whose label box fits a label's height, and what it is); `test/kit.test.ts` fails if it drifts. SKILL.md now sends common things to the kit, Lucide icons for other concrete things, and freehand only for the topic's own mechanism; a message is an `envelope` labelled with its contents (1,949 words). The TCP handshake in `examples/primitives/colour.json` is redone with a laptop, a server and envelopes. Side by side with the old stills, the old Lucide server read as two empty boxes, and now every object is recognisable. A long label on an envelope arriving at the laptop ran over it, so the catalogue now says to place a small envelope with its label above it for longer contents.

### Brand identity (added 2026-12-01, before T12e)

Goal: every video looks like one calm, friendly family. SPEC → Look → "Brand identity: Material Calm". Figma sketches (design file `yupSKQsxeW6tYGTssYaSbC`, direction G) are reference only; the tokens in code are the source of truth.

- [x] **T14: Codify the Material Calm identity**
  - Description: Put the identity into code as rules, not per-storyboard values. `theme.ts`: background, text, dim, arrow, and palette roles `neutral`, `sideA`, `sideB`, `example`, `highlight` (fill, line, halo), replacing the current hues (keep old names as aliases if storyboards use them). `kit.ts`: 3px outlines, rounder corners, bodies fillable by role. Primitives: the halo plus pill highlight, and returning every other part to the neutral grey role (sketch G, chosen 2026-12-01). Adding Google Sans Flex (`@fontsource-variable/google-sans-flex`, OFL-1.1) is a new dependency: ask first, keep Inter if declined. Renaming palette colours may touch the storyboard schema: ask first.
  - Acceptance: contrast tests cover every role (text ≥ 4.5:1, lines ≥ 3:1) and fail on a token that breaks them; no role's hue sits near the highlight blue; the TCP handshake and the kit contact sheet render in the new look; one beat's stills show exactly one highlight; existing examples still validate.
  - Verify: `node --test`, `npx tsc --noEmit`, `node scripts/kit.ts`, stills of `examples/primitives/kit.json` and `colour.json` side by side with the Figma tile.
  - Files: `renderer/src/theme.ts`, `renderer/src/kit.ts`, `renderer/src/primitives/`, `test/renderer.test.ts`, `skills/visually-learn/references/kit.md` (regenerated), `package.json` (only if the font is approved)
  - Size: M · Depends on: T13c
  - Done 2026-12-01: `theme.ts` now holds Material grey and tonal values (hue names unchanged, so no schema change) plus a `halo` token. In illustrations the highlighted part keeps its colour, a halo (the part redrawn thick in `halo`, behind it) grows with the highlight, and its label becomes a white-on-accent pill; every other coloured part turns to the uncoloured look while something is highlighted. Kit bodies have rounder corners. Two new tests: pill text and strokes on the halo keep contrast, and no hue sits within 35° of the accent. The halo first used blue 100, which left grey lines at 2.8:1, so it's a lighter `#e1ebfd`. Stills of the TCP handshake show one pill, one halo and the rest in grey. Inter stays: Google Sans Flex is a new dependency awaiting approval. Later the same day: Google Sans Flex replaces Inter (approved; Inter removed), and flow and cycle nodes, stack layers and compare panels take the same halo, per-line pill and grey-out through one `boxLook` helper, with arrows drawn above the boxes.

### Render review (added 2026-12-01)

Goal: layout, text and visual bugs are caught and fixed before narration and before you see the video. SPEC → "Render review", ADR 0006. Decided with you 2026-12-01: the loop runs on its own for at most 2 rounds, sees sampled frames of the silent render, and edits only the storyboard. The headless DNS and LLM runs (`vla-out/how-does-a-dns-lookup-work/`, `vla-out/how-llms-work/` in the main checkout, gitignored) are the test material.

- [x] **T15a: Halos sit under every part**
  - Description: A highlighted part's halo is drawn inside its own group (`Illustration.tsx`, the `lit > 0` line), so it paints over every part drawn before it. Draw all halos in one layer beneath all parts; do the same in `boxLook` users if they share the bug.
  - Acceptance: a highlighted part's halo never covers another part's lines or label; one beat still shows one halo; existing stills otherwise unchanged.
  - Verify: stills of `examples/primitives/colour.json` and the DNS storyboard's crowded beat, before and after; `node --test`.
  - Files: `renderer/src/primitives/Illustration.tsx` (and box primitives if affected)
  - Size: S · Depends on: none
  - Done 2026-12-01: `Canvas` draws every halo in one layer before any part, with the part's pose and opacity. In the LLM run's attention beat the halo had covered the bottoms of the "its", "ability" and "to" boxes; now they're whole. The DNS lookup stills are pixel-identical (its highlighted parts had no earlier neighbours close by). Box primitives didn't share the bug: their 20px box-shadow halo fits in the gap between layers and nodes, and arrows are already drawn above.

- [x] **T15b: Sampled frames in one render**
  - Description: `stills.ts` renders each beat's first, middle and settled last frame with one `npx remotion render Lesson <dir> --frames=… --image-format=png` call, named `<scene>-<beat>-<start|mid|end>.png`. Keep the per-scene option for quick looks.
  - Acceptance: one bundle per call (not one per still); `shotsFor` tests cover the three frames per beat, steps included; a full lesson's frames render in well under the old per-still time.
  - Verify: `node --test`; time `stills.ts` on the RAG example before and after.
  - Files: `scripts/stills.ts`, `test/`
  - Size: S · Depends on: none
  - Done 2026-12-01: `shotsFor` samples every beat, and every step of a beat (via `expandSteps`), at `start` (7 frames in, while the change still moves), `mid` and `end`; one scene with the scene-id argument. One `npx remotion render --frames=… --image-format=png --muted` pass renders them into a temp folder, then each is copied to its name. RAG: 66 frames in 3 s, against 14 s for the old 8 per-scene stills (about 2 minutes for 66 at the old rate); end frames match the old stills. The narrated LLM run (132 frames, 4 s) first failed fetching its WAVs; `--muted` fixed it. SKILL.md step 5 now describes the frames, and the mute test gets the `-end` frames.

- [x] **T15c: The render reports its geometry**
  - Description: For each sampled frame, the composition measures what it drew (part boxes, label pills, halos, text vs. its box) in canvas coordinates and writes it with Remotion's `<Artifact>` (only when asked, so normal renders are unchanged). `stills.ts` moves the files from the plugin's `out/Lesson/` into the run folder. First check that `<Artifact>` works with `--frames` and measuring after layout (e.g. `delayRender` until fonts and layout settle); if it doesn't, stop and ask before switching to `@remotion/renderer` directly.
  - Acceptance: a geometry JSON per sampled frame whose boxes match the PNG (spot-check three parts by pixel); no storyboard schema change; final renders write no artifacts.
  - Verify: stills and geometry for the TCP handshake; compare a label box against the pixels.
  - Files: `renderer/src/primitives/Illustration.tsx` (and other primitives with labels), `renderer/src/Lesson.tsx`, `scripts/stills.ts`
  - Size: M · Depends on: T15b
  - Done 2026-12-01: `renderer/src/geometry.tsx` measures every element tagged `data-geo` (`part`, `halo`, `label`, with `data-geo-id` and `data-geo-pad` for ink past the box, since SVG boxes leave strokes out) once fonts are ready, holding the frame with `delayRender`, and writes `geometry/<frame>.json` through `<Artifact>`; on only when `REMOTION_GEOMETRY=1`, which `stills.ts` sets. `<Artifact>` works with `--frames`. Boxes are in video pixels (1920×1080) relative to the composition root, because the renderer offsets the page by about −1,000,000 px in y. Illustrations (and drawings in hook, prompt, recap and quiz) report parts, halos and labels; flow, cycle, stack and compare report boxes and labels. `stills.ts` writes `<name>.json` beside each PNG. Checked on the TCP handshake mid-move: the SYN envelope, its label and halo match the pixels within about 3 px; a render without the variable writes nothing and gives the same PNG byte for byte. RAG 66 frames in 3 s, LLM 132 in 4 s, as before. Known limits: a part's opacity ignores its scene's fade-in; box halos (box-shadow) aren't reported.

- [x] **T15d: `lint.ts` geometry rules**
  - Description: Pure functions over the geometry: label overlaps label or a foreign part; halo covers another visible part; outside the safe area; text wider than its box; remnant (a part moved to a spot and left, unmentioned, for the rest of the scene). Each flag names scene, beat, frame, part ids and boxes. Thresholds tuned on the DNS and LLM runs.
  - Acceptance: one failing fixture per rule (hand-written geometry); flags the DNS run's crowded labels and parked envelopes and the LLM run's phone suggestions outside the phone; passes the RAG and CNN examples or every flag there is a real bug.
  - Verify: `node --test`; `node scripts/lint.ts` on the DNS and LLM frames.
  - Files: `scripts/lint.ts`, `test/lint.test.ts`
  - Size: M · Depends on: T15c
  - Done 2026-12-01: `node scripts/lint.ts <storyboard.json> <frames-dir>` with 7 rules (SPEC → "Render review"), 14 tests, one per rule plus the exemptions. Two changes to T15c's geometry came out of it: boxes are now per shape (a part's box used to include its connector lines, so the DNS name tree flagged everything), with open lines and unfilled curves as `stroke`s; and the measurement waits until the composition's root has its size and the font has loaded (it measured a 0×0 root first, which broke every flexbox layout, e.g. compare panels came out 124px tall). Labels also record `broken` (a word split across lines), checked per word with a Range. Results: DNS 13 flags (the 4 parked messages as remnants, the touching message labels, replies piled by the resolver); LLM 18 (the crowded word chips, the overlaid hidden/truth token, which the critic should call intentional); CNN 2; hello 0; RAG 3, all real: box labels break mid-word ("Your document / s", "Embeddin / g model") since Google Sans Flex replaced Inter (T14) — see T16. Not caught, left to the critic: the phone suggestions floating outside the phone, empty boxes, faint arcs, small things on an empty canvas.

- [x] **T16: Box labels break mid-word** (found by T15d)
  - Description: Since Google Sans Flex replaced Inter (T14), flow-diagram labels wrap inside words: RAG's "Your documents" and "Embedding model" render as "Your document / s" and "Embeddin / g model" (`overflowWrap: "anywhere"` in `NodeBox`, with font sizes picked for narrower glyphs). Fix the font sizing in `layout.ts` so a word never needs to break, and check stack and cycle too.
  - Acceptance: `lint.ts` reports no `word-break` on RAG, CNN, hello and the primitives examples; the RAG stills look as before T14 apart from the font.
  - Verify: `node scripts/stills.ts` + `node scripts/lint.ts` on those examples; `node --test`.
  - Files: `renderer/src/layout.ts`, maybe `renderer/src/primitives/FlowDiagram.tsx`, `test/renderer.test.ts`
  - Size: S · Depends on: T15d
  - Done 2026-12-01: the cause was the flat 0.6em per character (heavy words like "Embedding" run wider) plus the pill padding and box border it left out. `layout.ts` now has the font's advance widths at weight 600, measured in the render (headless Chrome alone wouldn't run here, so through `stills.ts` geometry), `textWidth`, and `labelRoom` (border, padding, pill, 8px slack: "Condensation" at 259.5px of 260 still broke). Flow, cycle, stack and chart sizing use them; FlowDiagram and Stack read the border and pill padding from `layout.ts`. New validator rule `layout`: a word too wide even at the smallest font (7 columns with "candidates" can't fit). Lint: 0 `word-break` on RAG, CNN, hello and all primitives examples.

- [x] **T15e: The critic and the loop in the skill**
  - Description: `references/critic.md` briefs a fresh subagent: inputs (each beat's sampled frames, narration, highlight, on-screen text, lint flags), what to judge (FAIL / PASS / INTENTIONAL per flag; empty or faint marks, small drawings on an empty canvas, unreadable text, picture or highlight contradicting the narration or the beat before), and the JSON it returns (`has_issues`, `issues: [{ beat, part, problem, fix }]`). SKILL.md step 5 becomes: validate → frames → lint → critic → edit storyboard only → repeat, at most 2 rounds, then the mute test; open issues go in `review.md` and the report. Step 7 runs `lint.ts` on the final timings with `smoke.ts`. Update the rubric's "Stills" item to point at the loop.
  - Acceptance: SKILL.md stays near its current length (move detail into `critic.md`); the critic gets no renderer access and the skill says fixes touch only `storyboard.json`.
  - Verify: run the loop by hand on the LLM storyboard; the critic finds the empty number boxes, faint arcs and the "predict" after "learn" highlight.
  - Files: `skills/visually-learn/SKILL.md`, `skills/visually-learn/references/critic.md`, `skills/visually-learn/references/rubric.md`
  - Size: M · Depends on: T15d
  - Done 2026-12-01: `critic.md` holds the brief and the JSON format (Code2Video's, plus a `flags` list of rulings); SKILL.md step 5 runs validate → stills → lint → critic → storyboard edit, at most 2 rounds, open issues in `review.md`; step 7 lints the final timings; the report lists open issues. Hand run on the LLM frames: 3 FAIL, 4 INTENTIONAL, 11 PASS of 18 flags, plus 13 issues. Found the empty number boxes, the phone suggestions outside the phone and the "learn learn" picture after the pick; placed the attention arcs outside the model but didn't call them faint.

- [x] **T15f: Prove it on the two runs**
  - Description: Run the loop on copies of the DNS and LLM storyboards with no hand-tuning.
  - Acceptance: every bug listed above is either fixed in the storyboard within 2 rounds or listed in `review.md`; renderer-only findings become kit tasks here in todo.md; you look at the after-frames.
  - Verify: before and after frames side by side, reviewed by you.
  - Files: none (a run); fixes go back into T15c–e's files
  - Size: S · Depends on: T15a, T15e
  - Done 2026-12-01 on copies of both storyboards, two rounds each, fixes in `storyboard.json` only. **LLM:** the phone callout now holds the text and the suggestions, and "learn" lands inside it; tokens sit in one centred row, with distinct example numbers under every token; "learn" no longer lands on the "learn 4.5%" bar label; attention arcs are drawn in ink; the knobs turn a little, as narrated; the training data is violet, not green; the hook is centred; the quiz question gets a neutral highlight. **DNS:** the question appears when it's asked and reaches the concierge; the answer starts clear of his head; lookup-8 and recap-2 are split so each highlight lands on what the narration names. Flags went from 3 FAIL to 0 (LLM) and from 4 FAIL to 3 (DNS); the 3 left are the parked-envelope remnants, which need T17. Each run's `review.md` lists what's left. One brief fix: the critic read a `-start` frame as where a move began, so `critic.md` now says to look at the previous beat's `-end`. Renderer findings: T17, T18.

- [x] **T17: Hide a part that was shown** (found by T15f; schema change, ask first)
  - Description: a part, once shown, stays to the end of its scene and of every scene drawn `from` it, so used messages pile up (DNS: two replies and the query, through predict, recap and quiz, where the parked query gives an answer away) and stale words stay (LLM: "make" and "do" after the tap; the appended "learn" next to bars that still offer "learn"). Add a `hide` list beside `show` on beats and steps, fading out like `show` fades in.
  - Acceptance: the DNS lookup clears r1, r2 and the query once they're used; the lint's `remnant` rule stops flagging a part hidden before the scene ends.
  - Files: `renderer/src/storyboard.ts`, `renderer/src/motion.ts`, `renderer/src/primitives/Illustration.tsx`, `scripts/lint.ts`, SKILL.md
  - Size: M
  - Done 2026-12-01: `hide` on beats and steps; visibility follows the latest `show` or `hide`, fading with the settle spring, and a drawing reused with `from` keeps hidden parts hidden. The validator checks hide names, a show and hide of one part in one change, and highlights on hidden parts (it caught the DNS recap highlighting a hidden reply on the first try; the recap now shows the replies again). The remnant rule counts a hide, including one on a step of the moving beat. Proved on fresh copies of the original runs (the T15f copies were lost with the scratchpad): DNS remnants in the lookup 3 → 0, the parked query no longer answers quiz-3; LLM "make" and "do" leave on the tap, and the prompt's bars rank the word after "to".

- [x] **T18: Recap reveals its points beat by beat** (found by T15f)
  - Description: all recap points show from the first beat, before the narration reaches them (DNS and LLM both), which puts more than 12 words on screen at once. Reveal point k on beat k, holding the last one when there are more beats than points.
  - Files: `renderer/src/primitives/Recap.tsx`, a renderer test
  - Size: S
  - Done 2026-12-01: `recapReveal` in `motion.ts` spreads the points evenly over the beats (point i on beat ⌊i × beats / points⌋), staggered when they share a beat; points not yet shown keep their space, so the band never reflows. DNS recap: one point per beat; LLM recap (4 points, 2 beats): two per beat, as each beat narrates them.

- **T12e: Transfer test on DNS** — dropped 2026-12-01 at your call. The headless DNS run it started (`vla-out/how-does-a-dns-lookup-work/`, gitignored) stays as test material for T15d and T15f.

## Phase 7: Token-efficient review (added 2026-12-01)

Goal: halve a run's tokens without letting more bugs through. Idea and prior art: [ideas/token-efficient-review.md](ideas/token-efficient-review.md). Baseline (refrigerator run, 2026-12-01, subagent tokens): critic round 1 ~250k (99 frames), round 2 ~122k (102 frames), mute test ~160k (32 frames). A 1920×1080 frame costs ~1,560 visual tokens; 960×540 costs ~700 (Anthropic vision docs). No schema change and no new dependency.

- [x] **T19a: Freeze the A/B baseline**
  - Description: rebuild the refrigerator storyboard as it was before critic round 1, and write down what that round found, so a cheaper review can be scored against it.
  - Rebuild by undoing these round-1 fixes on `vla-out/how-does-a-refrigerator-keep-food-cold/storyboard.json`: the pipe is four open polylines with gaps at the compressor and valve and no arrowheads; no `cold` snowflake part; heat moves `journey-4` {250, 200} then a step to {650, 200}, and `journey-6` {970, −120} then a step to {1180, −200}; sweat drops float beside the head (labelled at [1120, 360]), and `body-heat` is shown only on sweat-2, as two flames at y 380; sweat-3 highlights `you` and there is no `fridge` part; the hook icons are at 240 and 200 px with no `soda-heat`; the journey soda is labelled "Warm soda"; parts-1 says "closed loop"; parts-3 says "a pump".
  - Ground truth (round 1): 5 FAIL flags (soda/heat label overlap on journey-4; heat on the compressor, as a label and as a glow, on journey-4-step1 and journey-5; pipe/heat label overlap on journey-6-start) and 7 issues (journey-4 heat on the soda label, journey-4-step1 heat on the gear, journey-6 heat cutting across the loop, parts-1 "closed loop" drawn open, sweat-2 heat appearing already above the head, sweat-1 drops off the skin, hook-1 drawing too small). The mute test missed: flow direction, the valve's cooling, the link from sweat to the fridge.
  - Files: `vla-out/how-does-a-refrigerator-keep-food-cold/baseline-round1.json` (gitignored; nothing committed but this entry)
  - Size: S
  - Done 2026-12-01: rebuilt by undoing every round-1 and round-2 fix in the generator (`baseline-round1.py`, next to the JSON). It validates at 2:51, as the first draft did. `lint.ts` on its 99 frames (`baseline-stills/`) gives the same 15 flags as round 1, line for line. Rendering with and without the uncommitted icon `overflow="visible"` change lints the same.

- [x] **T19b: Half-resolution review frames**
  - Description: `stills.ts` takes `--scale=<n>` and passes it to Remotion's own `--scale`, so the review frames come out at 960×540. Check whether the geometry `.json` is independent of scale: render one scene at 1 and at 0.5 and diff the files. If it isn't, divide by the scale in `stills.ts` so `lint.ts` stays unchanged.
  - Acceptance: `lint.ts` output on the refrigerator stills is identical at both scales.
  - Verify: `node --test`; the diff above.
  - Files: `scripts/stills.ts`, `test/stills.test.ts` if the argument parsing grows a branch
  - Size: S
  - Done 2026-12-01: `--scale=<n>` anywhere in the arguments goes straight to Remotion's `--scale` (no new test: one `find` and a pass-through). Frames come out at 960×540 (4.5 MB instead of 11 MB for the baseline's 99). The geometry `.json` is byte-identical at both scales (33 journey frames compared), so `lint.ts` needs no change: on the full baseline it prints the same 15 flags at 0.5 as at 1. Labels stay readable at half size, and round 1's "heat on the gear" bug is still plain to see.

- [x] **T19c: Teach the skill the cheaper review**
  - Description: update SPEC "Render review" and ADR 0006 first, then the skill:
    - The critic gets half-res frames: every `-end`, plus `-start` for beats that move, show or hide something, plus any frame `lint.ts` names. No `-mid` frames.
    - Round 2 sends only the beats whose storyboard entry changed, and their neighbours.
    - The mute test gets half-res `-end` frames.
    - Both subagents run with `model: "sonnet"`.
  - Acceptance: SKILL.md stays about the same length; the frame rules live in `critic.md`.
  - Files: `claude/SPEC.md`, `claude/adr/0006-render-review-loop.md`, `skills/visually-learn/SKILL.md`, `skills/visually-learn/references/critic.md`
  - Size: S · Depends on: T19b
  - Done 2026-12-01: SPEC "Render review" got a token-budget note, and ADR 0006 an amendment with the decision on Sonnet left pending on T19d. `critic.md` lists the frames to send (every `-end`, `-start` where something moves, shows or hides, and any frame lint names; never `-mid`; round 2 = changed beats ± 1) and calls the critic with `model: "sonnet"`. The brief no longer promises three frames per beat. In SKILL.md step 5, stills render at `--scale=0.5`, the critic gets the frames `critic.md` lists, and the critic and mute test run on Sonnet; it is 4 lines changed, no longer. Step 7's final-frames lint is unchanged, since no reviewer reads those frames.

- [x] **T19d: A/B on the baseline, then decide**
  - Description: run the T19c review on the T19a baseline. Record each subagent's tokens. Score it against the ground truth: how many of the 5 FAILs and 7 issues it caught, plus the 3 mute-test points.
  - Decision rule:
    - Keep Sonnet if it catches at least the 5 FAILs and 6 of the 7 issues.
    - If it misses the judgement calls (the heat cutting across the loop, "closed loop" drawn open), move the critic back to Opus and keep the cheaper frames.
    - Record the result and the decision in ADR 0006 and the idea one-pager.
  - Acceptance: total review tokens are at most half the baseline's ~530k.
  - Size: S · Depends on: T19a, T19c
  - Done 2026-12-01: the critic got 46 half-res frames instead of 99. **Opus** caught 5/5 FAILs with identical rulings and 6/7 issues (missed only "hook too small", a renderer finding) in 119k tokens, against 250k. **Sonnet** caught 3/5 and 4/7 in 118k: it ruled the two brief mid-move overlaps PASS and missed the heat cutting across the loop, the open "closed loop" and the heat already above the head. The Sonnet mute test on 33 half-res `-end` frames caught 3/3 (flow direction, valve cooling, sweat to fridge) in 99k, against 160k. Decision: the critic stays on the session's model and the mute test runs on Sonnet. Sonnet costs the same tokens on the same images, so it lowers price, not tokens. Critic round 1 plus the mute test went from 410k to 218k (47% fewer). Round 2, now limited to changed beats ± 1, wasn't measured, so the whole-run figure is an estimate of about half. Recorded in SPEC, ADR 0006 and the one-pager.

## Phase 8: A visual vocabulary for any domain (added 2026-12-02)

Goal: drawings that look deliberate in any field, not only programming, built from renderer pieces for kinds of structure (chains, groups, trees, text-like objects) that lay themselves out, instead of hand-placed coordinates or domain kits. Idea, prior art and "Not doing": [ideas/visual-vocabulary.md](ideas/visual-vocabulary.md). A cross-domain test bank decides what gets built and checks it didn't overfit.

- [x] **T20a: Cross-domain test bank and baseline**
  - Description: fix 10 topics, one per field, each picked to stress a different structure. Run each through the skill up to lint (research, storyboard, validate, stills at `--scale=0.5`, lint), with no critic, mute test or TTS. While authoring, log every place the vocabulary forced a workaround (code drawn as a grid, a container faked with a rect, a tree hand-placed). Sort every failure into placement, missing structure, missing object or meaning.
  - Topics (learner "Some", goal "Gist"): cell makes a protein (biology), rainbow forms (physics), printing press spread (history), inflation (economics), bread rises (cooking), a bill becomes law in the US (civics), volcano erupts (earth science), git branches (computer science), soap removes grease (chemistry), vaccines train immunity (medicine).
  - Acceptance: `claude/test-bank.md` lists the topics and a baseline table: per topic, lint flag count, workarounds, and failures by category. It names the structures the most topics needed.
  - Files: `claude/test-bank.md`; runs in `vla-out/bank/<slug>/` (gitignored)
  - Size: M (about 10 storyboards; no ElevenLabs cost)
  - Done 2026-12-02: all 10 topics validate and render (1:28–2:07 each). Baseline: 97 lint flags; 58 judged failures: 20 missing structure, 16 placement, 12 meaning, 10 missing object (all science-specific objects, so icons stay last). Top structures, 3 topics each: text inside drawings, growth or shape change, arranged groups; nodes-with-arrows and time, 2 each. Also found: lint doesn't check flow-diagram arrows, and the flow layout draws a column-skipping edge through the box between. Details in `claude/test-bank.md`.

- [x] **T20b: Text-block shape inside drawings** *(schema change: approved 2026-12-02)*
  - Description: a drawing shape that shows a few lines of verbatim text in the `code` primitive's look (surface panel, JetBrains Mono, syntax tint from `syntax.ts` for code), placed by its top-left and sized from its text, so it moves, shows and highlights with its part like any shape. Settle the open question first: plain text and code as one shape with a `kind`, or code only.
  - Acceptance: the validator fails text that doesn't fit the safe area; lint measures the block; the compilers storyboard redrawn with it shows a code block, not a grid; any bank topic that logged a text workaround is redrawn too.
  - Verify: `node --test`; stills of the compilers hook and compile scenes.
  - Files: `renderer/src/storyboard.ts`, `renderer/src/primitives/Illustration.tsx`, `renderer/src/layout.ts`, `scripts/validate.ts`, tests, `claude/SPEC.md` (schema note), `skills/visually-learn/SKILL.md` (one line on when to use it)
  - Size: M · Depends on: T20a (confirms the need)
  - Done 2026-12-02: one `text` shape in the code look, no `kind` (a free plain label is a different need: a part with only a label). Redrawn: compilers code, git-branches commands, protein codons. Protein lint flags went from 19 to 8, and the codon strand now shows between the ribosome halves. The inflation free label is still a workaround.

- [x] **T20c: Decide how drawings get renderer-owned layout (ADR 0007)**
  - Description: from the T20a failures, design the smallest way for a drawing to say what goes where while the renderer picks the coordinates: a `sequence` (things in a row with arrows) and a container (a group that holds and lays out its children). Compare a new shape inside drawings with a layout field on parts. Check ALGOGEN's and EcoVid's layout templates first, and what Remotion or an installed package already gives (no new dependency without asking).
  - Acceptance: ADR 0007 with the options and the choice; a SPEC schema note; the user approves before T20d.
  - Files: `claude/adr/0007-*.md`, `claude/SPEC.md`
  - Size: S · Depends on: T20a
  - Done 2026-12-02: `arrange` (row, column, ring; `in` a container or `at` a centre; optional arrows), approved by the user.

- [x] **T20d: Build renderer-owned layout**
  - Description: implement T20c's choice: layout in `layout.ts`, drawing in `Illustration.tsx`, checks in the validator, and the skill told to prefer it over hand placement.
  - Acceptance: at least two bank topics from different fields use it, and their lint flags drop.
  - Verify: `node --test`; stills and lint on those topics.
  - Size: M · Depends on: T20c
  - Done 2026-12-02: also allowed on a scene's `drawing`, since three hooks (bread, vaccines, inflation) hand-drew a before/after arrow. Bread's lint went from 15 flags to 0; the vaccines and inflation counts didn't move (their flags aren't layout). Acceptance met in part: three fields use it, one drops.

- [x] **T20e: Rerun the bank and choose what's next**
  - Description: rerun the T20a topics with T20b and T20d in place; compare against the baseline, per topic and per category. A piece that helped one field and hurt another is a finding.
  - Acceptance: the `claude/test-bank.md` table has a second column of results; the next pieces (`tree`, timeline, a switch to Material Symbols) are ranked by how many topics need them, each as a proposed task.
  - Icon decision (deferred here on 2026-12-02): count the bank's missing-object failures that neither Phosphor nor the kit can fix. If there are real gaps, propose switching to Material Symbols (about 3,900 icons against Phosphor's 1,500). Measured: the `@material-symbols/svg-100`…`svg-400` packages (Apache-2.0, 0.49.0, 13–20 MB each, with filled versions for the tint) have lines of 2.3%, 3.2%, 4.7% and 6.25% of the icon's size, so picking the weight by size keeps the line near 6px from about 60px to 330px (Phosphor: 50–240px). The cost is four dependencies and a step that copies a storyboard's icons into its folder, because the browser bundle can't read SVG files from disk.
  - Size: S · Depends on: T20b, T20d
  - Done 2026-12-02 (claude/test-bank.md → Rerun): lint 97 → 38, failures 58 → 50, better in four fields and worse in none. Material Symbols isn't proposed: it has 2 of the 10 missing objects, Phosphor 0. Next pieces below.

### Proposed after T20e (ranked by topics that need them; not planned yet)
- [x] **T21a: Fetched vector art for objects** (4 topics): ribosome, antibody, immune cell, soap molecule, yeast cell. See ADR 0008 (proposed): an `art` shape, `scripts/art.ts` to search Iconify and Bioicons and save a cleaned, credited file, simple mode (restyled into theme colours) or detailed mode (original colours) per object. Replaces drawing these into the kit by hand.
  - Approved 2026-12-02: the schema change, and the `fast-xml-parser` dependency (MIT).
  - Acceptance: the five objects render in the bank's science topics, picked from a preview sheet; the validator fails a missing credit or a disallowed licence; `sources.md` credits each drawing; a test shows a file with `script`, `foreignObject` or an external link comes out clean, and one with text is refused.
  - Size: M · Depends on: T20e
  - Done 2026-12-02: `art` shape, `scripts/art.ts` (search, sheet, save), validator and `sources.md` credits, skill guidance. Sheets for antibody, ribosome, lymphocyte, yeast and phospholipid all turn up usable candidates; the lymphocyte needs detailed mode. Bank rerun (claude/test-bank.md → T21a rerun): missing objects 10 → 5; protein's placement got slightly worse (the ribosome art covers the mRNA strand). Follow-ups found: thin lines on small simple art, square boxes larger than the drawing, and detailed art dropping colour coding.
- [x] **T21b: Growth** (3 topics): a `scale` on `move`, so a part can grow or shrink (bubbles, a rising dough, a plume). Schema change: approved 2026-12-02.
  - Done 2026-12-02: `scale` on moves and steps, around the pivot or box centre; labels and arrangement arrows follow it; the validator fails a lines-only part with no pivot. Bank rerun (claude/test-bank.md → T21b rerun): bread's rise and volcano's gas now grow; soap's need is a shape change, which scale doesn't cover.
- [x] **T21c: Time** (2 topics): a timeline, or a second episode ("weeks later"). Design first.
  - Done 2026-12-02 (ADR 0009, approved): `timeline` marks on illustration scenes, drawn as a strip along the bottom; a beat's `time` slides the marker; the validator keeps the band clear and checks marks.
- [x] **T21d: Arrows that point back or branch inside drawings** (2 topics): `arrows: "back"` on `arrange`, or reusing a flow diagram with `drawing.from`.
  - Done 2026-12-02 (user chose free arrows over both): `arrows: [[from, to], …]` on illustration scenes and drawings, drawn by the arrangement-arrow code, kept by `drawing.from`; validator fails unknown, self and lines-only ends. git-branches' hand-drawn parent arrows replaced (lint stays 0). bill-to-law's reusable flow diagram is not addressed.
- [x] **T21e: A free-standing label** (1 topic): a part with only a label and no shape.
  - Done 2026-12-02: `shapes` defaults to `[]`; a part needs shapes or a label (validator). The renderer parses props so the default applies. Inflation's year labels lost their dummy rects (the thin bar is gone; lint stays 0).

### Labels that place themselves (added 2026-12-02, after the Checkpoint F check)

Why this is general, not tuned to the bank: 39 of the bank's 40 lint flags involve a label (7 of 10 fields), and about 9 of its 15 placement failures are a label on or off something. Outside the bank it's the same: 14 of the refrigerator's 15 flags before review were labels, and both reviewed videos (refrigerator, compilers) still ship a label across a part. The cause is one thing: the author picks `labelAt` without seeing how big art, kit things and grown parts render, or where other labels land. The validator and renderer already know all of that (`drawingOf`, `tileBox`, label size estimates, poses per beat). Prior art: candidate-position label placement (Christensen, Marks & Shieber 1995, *ACM ToG* 14(3)), the method behind map labelling; the SPEC's spatial-contiguity rule (labels sit on the part they name) sets how far a label may go.

To guard against overfitting, the build is checked on a **held-out set** it was never tuned on: `examples/cnn`, and the dns, llms, refrigerator (its round-1 baseline) and compilers storyboards (about 130 labelled parts), plus 3 fresh first drafts in fields the bank lacks (music, astronomy, sport), authored after the build.

- [x] **T22a: Decide how labels get placed (ADR 0010)**
  - Description: design renderer-owned label placement. Starting point: `labelAt` becomes a hint. For each beat's end pose, the renderer tries the hint, then candidate slots around the part's box (below, above, right, left; inside only for a container with room), and takes the first that clears other parts, labels, halos and the safe area, within a set distance of its part (spatial contiguity). A label holds its slot through a beat and eases between beats only when its part moves. One placement function in `layout.ts`, used by the renderer, the validator and stills, so all three agree. Settle: what wins when nothing clears (flag it, don't hide it); whether `labelAt` stays required (a schema-semantics change: ask); a label that names a group (left as a free label, T21e).
  - Acceptance: ADR 0010 with the options and the choice, and a SPEC note citing the source above; the user approves before T22b.
  - Size: S · Depends on: Checkpoint F check
  - Done 2026-12-02: approved with `labelAt` optional.

- [x] **T22b: Build label placement**
  - Description: implement T22a. A label whose hint already clears stays exactly where it is, so reviewed examples don't shift without reason.
  - Acceptance: unit tests for the placement function (a hint that clears is kept; a collision moves to the nearest clear slot; nothing clear is reported, not hidden); `node --test`; the validator reports labels it couldn't place.
  - Size: M · Depends on: T22a
  - Done 2026-12-02: `placeLabels` (layout.ts) and `labelPlan` (motion.ts), used by the renderer and the validator, which prints a `[label]` note for a label with no clear place. A label that changes slot fades out and in, not slides. Lint now judges lines and polylines by their segments (geometry.tsx measures points), as placement does.

- [x] **T22c: Check it on the bank and the held-out set**
  - Description: rerun the bank and the held-out set to lint, with their storyboards unchanged (no re-authoring). Then author the 3 fresh topics once, with the skill as it stands, and lint them.
  - Acceptance, all of: label flags (`label-on-part`, `label-overlap`, label `off-canvas`, `halo-crowds` into a label) fall by at least half on the bank **and** on the held-out set; no storyboard in either gets more; placement failures in the bank fall in most fields; a look at the stills finds no label that reads as naming the wrong part. If the held-out set improves much less than the bank, that's overfitting: record it and stop before Checkpoint F.
  - Files: `claude/test-bank.md` (new section with both tables)
  - Size: M · Depends on: T22b
  - Done 2026-12-02 (claude/test-bank.md → T22 rerun): label flags 49 → 4 on the bank, 23 → 6 on the held-out set, none worse. The fresh drafts (music, astronomy, sport) found three general bugs, all fixed: labels on pictures, curves read through control points, and labels inside unrelated parts. After that, two drafts lint clean and the third's flags are all validator notes, cleared by one revision. Follow-up if it recurs: outline-only shapes count as solid boxes.

### Checkpoint F
- [x] Bank failures from placement and missing structure are clearly down from the baseline, in most fields, not just computer science. *(Not met at T20e: 36 → 31, in 4 of 10 fields. T21a–b target most of the rest.)* *(Checked 2026-12-02 after T21a–e: 36 → 27, down in 8 of 10 fields, but all of it missing structure (20 → 12); placement is flat (16 → 15). Met for structure, not for placement; claude/test-bank.md → Checkpoint F check.)* *(Met 2026-12-02 after T22: 36 → 23, down in 9 of 10 fields; placement 16 → 11. claude/test-bank.md → Checkpoint F rescore.)*

### Figma follow-ups (added 2026-12-02, from claude/figma-comparison.md)
- [x] **T23a: Tell authors to draw natural shapes as curves**
  - Done 2026-12-02: one SKILL.md bullet (curved `path`s for organic outlines). Looking at stills before rendering was already required (step 5).
- [x] **T23b: A thin part that pokes out of its body gets a label beside it**
  - Done 2026-12-02: when no slot clears, `placeLabels` tries again allowing the part that holds the label's own part's centre (the vent in the cone). Unplaced-label notes across local storyboards 18 → 13, none worse; vent and moon labels read right in stills.
- [x] **T23c: Highlight that follows a curved part's outline** (approved 2026-12-02)
  - Description: a highlighted organic `path` part (a plume, a cell) gets the rounded tile, which looks boxy. Option: for a part that is one filled path, the halo is that path grown by the halo reach instead of a tile. This departs from SPEC sketch F ("one rounded tile … not a glow on each of its lines"), so ask first.
  - Size: S
  - Done 2026-12-02: a part that is one filled `path` glows along its outline (the path redrawn wide in the halo colour, same 36px reach); every other part keeps the tile. SPEC highlight rule updated. Stills: chamber and plume halos follow their shapes; lint unchanged.

### Reveal and crowding (added 2026-12-02, after the Tailscale test video; ADR 0011)
- [x] **T24a: Named before shown, two at a time (validator)**
  - Acceptance: `reveal` errors for a labelled part that appears before the narration names it, and for a beat or step adding more than 2; parts from earlier scenes are exempt; tests for both; examples pass.
- [x] **T24b: Shrink what's left behind (renderer)**
  - Acceptance: `crowdBeats` adds a 0.7 scale to out-of-focus solid parts on beats with more than 4 labelled parts shown, and restores it; never lines, free labels or containers; author scale multiplies; tests; Tailscale stills show it.
- [x] **T24c: Skill guidance and a check on real storyboards**
  - Acceptance: SKILL.md says to show each thing on the beat that names it, at most 2 per beat; the Tailscale storyboard is revised to pass, its stills reviewed.
  - Done 2026-12-02 (T24a–c): `reveal` check (`namedIn`, `checkReveal`), `crowdBeats` (also keeps parts a shown line ends on at full size), and placement now tries a label's hint before last beat's slot, so a label pushed aside returns home. Examples fixed (cnn, grid, pump, kit sheet). Bank: 61 `reveal` errors across all 13 storyboards; a sample of 3 found 2 real and 1 synonym miss (CO2 for "carbon dioxide"). Tailscale storyboard revised to pass; its stills show the shrink, and the tunnel's end stays on the server.

### Brand bookends (added 2026-12-02; sub-spec claude/specs/brand-identity.md, ADR 0012)
Goal: every video opens and closes with the blue owl and carries a grey watermark, all drawn by the renderer from theme tokens. The designs are approved (Figma file `yupSKQsxeW6tYGTssYaSbC`, page *Ready for development*). No schema change, no new dependency.

- [x] **T25f: Record the decision**
  - Done 2026-12-02: sub-spec moved to `claude/specs/brand-identity.md` (CLAUDE.md now names `claude/specs/` for sub-specs), SPEC → Look "Brand: owl mark and bookends", SPEC Open Questions 9, ADR 0012 (accepted the same day).

- [x] **T25a: The owl and lockup in code**
  - Done 2026-12-02: `renderer/src/brand.tsx` has `Owl` (light only; the dark owl is only for the README, T25e) and the lockup. The blue, ink and grey contrasts were already covered by the theme's contrast tests.
  - Description: `renderer/src/brand.tsx` with `Owl` (light and dark paths from the sub-spec) and `Lockup`, coloured from `theme` tokens. Add `brandOnDark: "#8ab4f8"` to `theme.ts` only if the renderer draws on dark.
  - Acceptance: contrast test for "Visually" blue (5.1:1), ink and grey on the background; the lockup renders in `npx remotion studio` and matches the Figma *Local components* frame.
  - Verify: `node --test`, `npx tsc --noEmit`.
  - Files: `renderer/src/brand.tsx`, `test/renderer.test.ts`
  - Size: S · Depends on: ADR 0012 accepted

- [x] **T25b: Watermark on lesson scenes**
  - Done 2026-12-02: `Watermark` in `brand.tsx`, drawn by `Lesson` from `INTRO_FRAMES` for the scenes' length. It isn't tagged for geometry, and lint's off-canvas rule already flags anything a scene draws that low, so `lint.ts` didn't change.
  - Description: overlay "Visually Learn Anything" (Medium 24, `textDim`) right-aligned at x 1760, centred at y 1030, on every scene frame; static.
  - Acceptance: stills show it in the bottom margin, clear of the safe area and the timeline band; `lint.ts` doesn't flag it as off-canvas but flags anything drawn over it (test).
  - Verify: `node --test`; `node scripts/stills.ts examples/rag/storyboard.json <out>` and `node scripts/lint.ts` on the same.
  - Files: `renderer/src/Lesson.tsx`, `scripts/lint.ts`, `test/`
  - Size: S · Depends on: T25a

- [x] **T25c: Intro bookend**
  - Done 2026-12-02: `INTRO_FRAMES`/`OUTRO_FRAMES` and `lessonFrames` in `storyboard.ts`; `Intro` in `brand.tsx`; captions start at `INTRO_FRAMES`; `stills.ts` offsets and adds `intro`/`outro` shots; validator rule `title` (topic ≤ 9 words). Tests updated for the 3 s shift. Stills of `examples/rag` checked by eye, lint clean. Full narrated render of the RAG example (its existing audio, merged into the current storyboard) passes `smoke.ts`: 162.6 s, captions start at 3.0 s.
  - Description: `INTRO_FRAMES = 90` in `storyboard.ts`, counted by `totalFrames`; `Lesson` plays the intro (lockup, then `lesson.topic`, settle spring, cross-fade into scene 1) before the scenes. `captions.ts`, `stills.ts` and `lint.ts` offset their frames by `INTRO_FRAMES`. Validator: error when `lesson.topic` is over 9 words.
  - Acceptance: captions test passes with cues shifted 3.0 s; validator 6:00 check includes the intro; a topic of 10 words fails with a test; stills of the intro match the Figma keyframes.
  - Verify: `node --test`, `npx tsc --noEmit`, render one example and run `node scripts/smoke.ts <dir>`.
  - Files: `renderer/src/storyboard.ts`, `renderer/src/Lesson.tsx`, `renderer/src/brand.tsx`, `scripts/captions.ts`, `scripts/stills.ts`, `scripts/lint.ts`, `scripts/validate.ts`, `test/`
  - Size: M · Depends on: T25a, and the user confirming bookends aren't a "primitive" (SPEC Open Questions 9)

- [x] **T25d: Outro bookend**
  - Done 2026-12-02 with T25c: `Outro` in `brand.tsx`; `totalFrames` = intro + scenes + outro.
  - Description: `OUTRO_FRAMES = 90`, counted by `totalFrames`; the lockup and "Sources are listed with this video" after the last scene, ending on the still.
  - Acceptance: total length = scenes + 6 s; smoke passes; stills match the Figma keyframes.
  - Verify: as T25c.
  - Files: as T25c
  - Size: S · Depends on: T25c

- [x] **T25e: Brand files for the README**
  - Done 2026-12-02: `docs/brand/` has `owl.svg`, `owl-dark.svg`, `lockup.svg`, `lockup-dark.svg` (text outlined, so no font needed) and `social-preview.png` (1280×640), exported from Figma. The README header is the lockup in a `<picture>`, dark on GitHub dark. Left for the user: upload the social preview in the repo's GitHub settings.
  - Description: export `owl.svg`, `owl-dark.svg`, `lockup.svg`, `lockup-dark.svg` and `social-preview.png` from Figma; README header via `<picture>` with `prefers-color-scheme`.
  - Acceptance: the README shows the light lockup on light GitHub and the dark one on dark; no personal data in the files.
  - Files: `docs/brand/` (folder to confirm with the user), `README.md`
  - Size: S · Depends on: nothing. Uploading the social preview in GitHub settings is the user's step (it publishes).

### Code videos (added 2026-12-02, from the recursion test run)

- [x] **T26a: Code-trace pattern**
  - Done 2026-12-02: `skills/visually-learn/references/patterns/code-trace.md`, linked from SKILL.md's pattern table. It comes from user feedback on the recursion run: the stack showed which call was running but not which line, or how `fact(n - 1)` became `fact(2)` and then a value. The recipe has four parts: a pointer beside the code panel, each frame's line rewritten step by step, a returned value travelling down to its caller, and calls and returns as two scenes.

- [x] **T26b: Lint `text` shapes for overlaps**
  - Description: lint missed two `text` panels touching (a stack-frame key-terms scene) and a code panel over the stack (a prompt drawing) in the recursion run. Tag `text` shapes for geometry so the overlap rule sees them.
  - Acceptance: a test with two overlapping `text` shapes gets a flag; the committed examples stay clean.
  - Size: S
  - Done: code panels are their own geometry kind (`text`). A new `text-overlap` rule flags a panel that crosses another panel or straddles a part's edge; a panel inside a part, or a part inside a panel, is fine. Root cause of the miss: lint skipped boxes below 50% opacity, and every part not highlighted is faded to 40% (`theme.fade`). The cut-off is now `theme.fade × 0.75`, so faded parts are judged and only parts mid-fade are skipped.

- [x] **T26c: Running line in a code trace**
  - Done 2026-12-03: `run` on beats and steps (`storyboard.ts`), `runAt` (`motion.ts`), band and pointer drawn above the parts at full strength so the faded panel's running line stays readable (`Illustration.tsx`, `runMarks` in `layout.ts`); validator checks part, line range, pointer room and one at a time. The recursion video and the code-trace pattern use it in place of the pointer polygon. A reused drawing (prompt, recap, quiz) starts with no running line.
  - Description: a beat or step's `run: { part: line }` marks the line of a code panel that's executing: the code band on that line and a pointer in the panel's margin, held until changed (SPEC storyboard format; Guo 2013). Code lines lit by a highlight get the band, not a halo (done with T26b's follow-up).
  - Acceptance: validator tests for unknown part, non-text part, line out of range; stills of the recursion video show the running line banded while the frame's line is highlighted; lint clean.
  - Files: `renderer/src/storyboard.ts`, `renderer/src/motion.ts`, `renderer/src/primitives/Illustration.tsx`, `scripts/validate.ts`, `test/`, `skills/visually-learn/references/patterns/code-trace.md`
  - Size: M


### Behaviour gaps from the psychology run (added 2026-12-03; vla-out/psych-spaced-repetition/review.md)
Approved 2026-12-03: the three gaps judged general. Not taken: axis scale (the source has no numbers), a two-sided flashcard (too specific; swap with show/hide), plotting real curves in `chart` (bigger; later).

- [x] **T27a: A highlight can change on a step**
  - Acceptance: a step's `highlight` lights from that step and holds through later steps; the validator checks it names a part shown by then; test.
- [x] **T27b: Partial fade**
  - Acceptance: `opacity` on a move fades a part (shapes, halo, label) and holds; reused drawings keep it; the validator fails values outside 0.1–1 (schema); test.
- [x] **T27c: Mark a sketched graph**
  - Acceptance: `schematic: true` on an illustration draws the note in the bottom-left margin on it and on scenes reusing it; test.
- [x] **T27d: Skill guidance and the psychology storyboard**
  - Acceptance: SKILL.md mentions the three; the psychology storyboard uses them, validates, and its stills and lint are clean.
- Done 2026-12-03 (T27a–d): step `highlight` (carried forward in `expandSteps`), `opacity` on moves (multiplied into shapes, halo, label and running line; kept by reused drawings), `schematic` on illustrations (`SchematicNote`, full size under reused drawings too). Root-cause fix found on the way: the validator judged "hidden by then" on a truncated beat list, so a part first shown in a later step counted as visible; it now judges on the whole scene. That catches 4 real cases in older local runs (compilers, dns, llms, recursion: a part lit before its step shows it). The psychology storyboard (copy in `vla-out/psych-t27/`) uses all three: validate OK, 77 stills, lint 0 flags, the changed frames checked by eye.


## Phase 9: Courses, bottom-up (added 2026-12-03)
Spec: [specs/curriculum.md](specs/curriculum.md) (approved 2026-12-03) · [ADR 0013](adr/0013-course-and-quiz-files.md). Specs go macro to micro; tasks go bottom-up, smallest unit first.

### Quiz

- [x] **T28a: Quiz micro spec**
  - Done 2026-12-03: [specs/quiz.md](specs/quiz.md), approved. curriculum.md now points to it (self-contained `quiz.json`, Copy results answers its Open Question 1).
  - Description: `claude/specs/quiz.md`, opening with its overview: question types (`single`, `multiple`, `number`, `exact`), per-option feedback and sources, page behaviour (submit, score per objective, retry with shuffling), accessibility, and the known limit (answer key in the source). Cite any new rule first.
  - Acceptance: the user approves it; curriculum.md updated if anything changed.
  - Size: S · Depends on: nothing
- [x] **T28b: Quiz page**
  - Done 2026-12-03: schema `renderer/src/quiz.ts`; `scripts/quiz-mark.ts` (marking, shared with the tests), `scripts/validate-quiz.ts`, `scripts/quiz-page.ts` and `scripts/quiz.ts`, which inlines both with Node's `stripTypeScriptTypes` and allows them by hash in a `default-src 'none'` CSP. `examples/rag/quiz.json` (6 questions, all four types) validates. `test/quiz.test.ts`: marking per type, validator fixtures, no outside requests, escaping, and contrast in light and dark. Checked in the browser from `file://`: keyboard answering, the unanswered warning, marking with "Your choice" on picked options, focus moving to the score, Copy results (falls back to a text box when the clipboard is blocked) and Retry reshuffling. Not checked by eye: dark mode (the pane renders local files light only; the colours are contrast-tested). `stripTypeScriptTypes` prints an ExperimentalWarning on Node 24 when the page is written.
  - Description: `quiz.json` zod schema, a shared marking function, and `scripts/quiz.ts` writing a self-contained `quiz.html`.
  - Acceptance: one test per question type (including numeric tolerance and accepted short-answer forms); schema fixtures fail as specified; a hand-written quiz for an existing example opens offline, marks correctly and works by keyboard alone.
  - Size: M · Depends on: T28a

### Reading

- [x] **T28c: Reading micro spec**
  - Done 2026-12-03: [specs/reading.md](specs/reading.md), approved with JSON as the format. Proposes `reading.json` → a script-free offline `reading.html` sharing the quiz shell, figures from the module's storyboards.
  - Description: `claude/specs/reading.md`: what a reading holds (worked example, definitions, look-up details), format, length, citations, and how it differs from the video.
  - Acceptance: the user approves it.
  - Size: S · Depends on: nothing
- [x] **T28d: Reading**
  - Done 2026-12-03: schema `renderer/src/reading.ts` (exports word counts and the inline `code`/**bold** tokenizer; `Learner` now exported from `storyboard.ts`, no schema change); `scripts/validate-reading.ts`; `scripts/reading.ts`, which renders each figure's scene end at half size in one Remotion pass through `renderFrames` (moved out of `stills.ts`), caches it in `figures/` beside the page, and embeds it as a `data:` image. The quiz's shell moved to `scripts/page.ts`, shared by both pages. `examples/rag/reading.json` (889 words, about 4 min, worked cosine-similarity example, 3 checks, 2 figures; facts checked against the AWS and OpenAI pages). `test/reading.test.ts`, 12 tests. Checked in the browser from `file://`: no script, figures load, answers open, no sideways scroll. Generated example pages and figures are gitignored. Not checked: print preview and dark mode by eye. Open: figures keep the last beat's highlight (reading.md Open Question 4).
  - Description: whatever the reading spec settles (format, checks, skill guidance); one reading for an existing example.
  - Acceptance: set in T28c.
  - Size: M · Depends on: T28c

### Module

- [x] **T28e: Module outline**
  - Done 2026-12-03: curriculum.md's "Module" section now has the outline rules (item fields and titles, order, size, alignment, ids) and how each item gets its context and the module's `index.html` (for T28f). Schema `renderer/src/course.ts` (imports `Learner`; items are `video`/`reading` with an `epitome` or `elaboration` role, or `quiz`); `scripts/validate-course.ts`; `test/course.test.ts`, 7 tests, including that the spec's own example validates. Changed in the spec's example: items now have titles (a video title is at most 9 words, ADR 0012).
  - Description: expand curriculum.md's "Module" section; `course.json` zod schema (importing the lesson schema) and `validate-course.ts`.
  - Acceptance: failing fixtures for the module rules (objective with no question, unknown objective, first item not an epitome, non-public source).
  - Size: M · Depends on: T28b, T28d
- [x] **T28f: One module end to end**
  - Description: the skill generates one module from an approved outline: overview video, deep-dive videos, a reading and a quiz.
  - Acceptance: validate-course passes; a human works through it and scores ≥ 70% on the quiz. *Checkpoint G.*
  - Size: L · Depends on: T28e
  - Closed 2026-12-03 by the user without a recorded quiz score (the ≥ 70% criterion went unmeasured), after the full course run (T28h) passed human review. *Checkpoint G closed.*
  - Built 2026-12-03: skill `skills/visually-learn-course/SKILL.md` and `scripts/module.ts` (`init`, `index`). Test run "How HTTPS keeps a connection private" (learner some/gist, 9 sources), one module, 5 items: overview, certificates and key-exchange videos (each through the full review loop: critic per video, then one mute test across all three), a 1,204-word reading with 3 figures and a worked Diffie–Hellman example, and an 8-question quiz. The learner asked for no narration, so the videos are silent previews with no captions. Findings: a video's `drawing.from` scenes can't `show`, so messages the predict, recap or quiz scenes refer to must stay on screen at the end of the scene they reuse; and the overview's single picture carried well into the deep dives.

### Course

- [x] **T28g: Course level**
  - Description: expand curriculum.md's "Course" section; intake, pre-quiz, multi-module outline drafted backwards, approval; review and interleaved questions in quizzes.
  - Size: L · Depends on: T28f
  - Spec approved 2026-12-03 (curriculum.md → Course). Steps, in order:
    - [x] T28g-1: course checks in `validate-course.ts` (3–6 modules, 3–5 outcomes, `hours` and `purpose`, module 1 `teach`), failing fixtures.
    - [x] T28g-2: `scripts/placement.ts`: mark `prequiz.json` from `learner.json`, set each module's placement (two right per module, first stays `teach`), tests.
    - [x] T28g-3: look-back quizzes: `module.ts init` adds earlier objectives with revisit links; `module.ts index` checks review questions (20–40%) and writes the course `index.html`.
    - [x] T28g-4: final quiz (`NN-final/`, 10–15 questions, one per module at least) and `scripts/outline.ts` writing `outline.md` (minutes, videos, narration characters, placement).
    - [x] T28g-5: course skill: intake, pre-quiz, outline, approval with narrated or silent preview, one module per run, final quiz.
  - Done 2026-12-03: `validate-course.ts` course checks (a `review` module may have 2 items, since it drops its overview: found by the placement tests); `scripts/placement.ts`; `module.ts` look-back starts and checks, course `index.html`, `final`; `scripts/outline.ts` (its estimates matched the HTTPS module: 22 min estimated vs about 22.5, 6,000 vs 6,191 narration characters); the course skill. A real multi-module run is T28h.
- [x] **T28h: One course end to end**
  - Acceptance: curriculum.md's success criteria. *Checkpoint H.*
  - Size: L · Depends on: T28g
  - In progress 2026-12-03: "How the internet works" (prior none, gist, 1.5 h, everyday curiosity). The course skill ran from intake to approval: 3 modules, 4-question pre-quiz (all "I don't know yet", so every module stays teach), `outline.md` approved, silent preview. Module 1 is built: 3 muted, captioned videos (2:26, 2:11, 2:10), a reading (1,429 words, 5 figures, one drawn by the reading itself) and an 8-question quiz. Each video got a critic round, fixes, a round-2 check, and a mute test on the overview. Findings: `outline.md` read "none prior knowledge" (fixed); in prompt, recap and quiz scenes the shrunk drawing makes labels small and moves label hints. The learner scored over 80% on module 1. Module 2 is built: 3 videos (2:10, 2:21, 2:29), a reading (1,213 words, 5 figures) and an 8-question quiz, 2 of them looking back at module 1 (25%), so `module.ts index` passes its look-back check. The learner asked for module 3. Module 3 is built: 3 videos (2:02, 2:36, 2:34), a reading (1,260 words, 6 figures) and an 8-question quiz, 2 of them looking back at module 2 (25%). Finding: a packet's number works better as a text shape inside the part than as a label, since moving labels drifted onto neighbours. The learner asked to go on without pasting the module 2 and 3 results, so the final quiz is built: 12 questions, at least one on every objective, look-alikes interleaved (TCP/UDP, DNS/IP, switch/router). Every item of the course is built and `module.ts index final` passes. The human review (success criterion 6) passed on 2026-12-03, so T28h is done. *Checkpoint H reached.*
- [x] **T28i: Teaching review**
  - Description: curriculum rule 14. Item-writing flaws code can see become `validate-quiz.ts` checks; a text-only teaching critic reviews the outline before approval and each module's reading and quiz before their pages are built.
  - Acceptance: the new validator checks each fail a fixture; the critic brief runs on the internet course (T28h) and its findings are recorded; the course skill calls both passes.
  - Size: M · Depends on: T28h
  - Steps, in order:
    - [x] T28i-1: `validate-quiz.ts`: specific determiners, negative stems, a right option ≥ 1.25× longer than every wrong one, a quiz whose right option is longest in more than half its choice questions; tests.
    - [x] T28i-2: `skills/visually-learn-course/references/teaching-critic.md` (outline and module briefs) and the course skill's steps.
    - [x] T28i-3: run both briefs on the internet course; record what they find.
  - Done 2026-12-03. The new validator checks flagged 13 cues across the course's 4 quizzes (the right option longest in 7 of 12 final-quiz questions, "never" or "always" in 7 options); reworded. The outline review found 5 issues: module 3's overview doesn't teach TCP and UDP, so its third video zooms into nothing the overview showed; module 2's overview leaves out the IP address it produces; two objectives join two ideas each; "say which an app would choose" is an apply verb for a gist learner. The module 3 review found 12: six of eight quiz questions repeated a video's own case (fixed, new cases), two weak distractors (fixed), the reading's worked example retells the video, and both deep dives anchor on earlier modules instead of the overview. All three were then fixed: the overview gained a TCP/UDP scene (and `compare-tcp-udp` in `course.json`), both deep dives open on the overview's picture and close back in it, and the worked example uses real byte numbers and cumulative acknowledgments from RFC 9293 (videos now 2:29, 2:49, 2:40). The critic cost two text-only subagents, about 150k tokens together, against about 120k for one video's frame critic. Biggest lesson: a video's own predict and quiz scenes overlap the module quiz unless the quiz is written to avoid them.
- [x] **T29: A reused drawing fits its own box** (added 2026-12-04, from T28h's finding)
  - Description: prompt, recap and quiz scenes drew the reused drawing by scaling the whole 1600×880 canvas to 0.71, however little of it the drawing used, so labels came out small and links short.
  - Acceptance: the visible drawing's box (parts not hidden or faded, their moves and scale, lines and labels) fits the room under the text band, scaled at most to 1; a drawing with a timeline keeps the whole canvas; a test covers the box and the fit.
  - Done 2026-12-04: `drawingBox` and `fitDrawing` in `layout.ts`, used by `WithDrawing`. Module 3's nine reused-drawing scenes re-rendered: every drawing now draws at full size (none filled the canvas), lint clean.
- [x] **T30: A label keeps clear of every part's edge** (added 2026-12-04, from the routers video)
  - Description: placement and lint both treated a 4 px overlap as touching, and lint never checked a label against its own part, so "Router A's rule", at its author's hint, sat 2 px over its code panel and its pill hid the border.
  - Done 2026-12-04: `LABEL_CLEAR` (6 px) in `layout.ts`; placement wants that much air from every part box and picture, its own included; lint's `label-on-part` flags a label closer than that to any part, its own included (one centred on its own part stays `text-overflow`). Tests for both. Module 3 re-rendered: the rule labels clear their panels, and lint has no `label-on-part` flags.
- [x] **T31: A drawing on screen stays on screen** (added 2026-12-04)
  - Description: every scene faded and lifted its whole drawing in from nothing, so a predict, recap or quiz scene straight after the illustration it reuses (or after another scene reusing it) flashed the same picture out and back in. Also, critics noted three times that a `drawing.from` scene "can't show a new part"; it can (T12b, `drawing.parts`), but the skill never said so.
  - Done 2026-12-04: `continues` in `motion.ts`; `WithDrawing` skips the entrance and glides the drawing from the scene before's place to its own; a test. The video skill now says to draw what a question is about with the scene's own parts, and to put a reused-drawing scene straight after its illustration. SPEC's T12b line updated (it still said 71%).
- [x] **T32: One command checks a module** (added 2026-12-04)
  - Description: a module's code checks were four validators run by hand, plus look-back rules that only ran when building the page. Polishing a module needs them in one pass before the teaching review.
  - Done 2026-12-04: `module.ts check <course.json> <module-id>` runs each item's validator (prefixed with its folder), reports items not started, then the quiz's look-back rules; a test; course skill step 6d and CLAUDE.md. All three internet-course modules pass; module 2's IP-address video gets two notes (the laptop's label finds no clear place, likely T30's clearance). Considered and skipped: a code check for a quiz question that repeats a video's own question. Module 1 has three, all reworded ("one packet is lost" vs "one of its packets is damaged"), so word overlap would miss them; the teaching review's check 2 judges meaning.
- [x] **T33: A reused drawing fits what the scene actually shows** (added 2026-12-04, from module 1's polish)
  - Description: T29's fit guessed where labels go and skipped free-standing labels, so in module 1's network video "The internet: linked networks" fell off the bottom of the recap and quiz (a reused scene highlights differently, so labels land elsewhere than in the original). It also made room for parts the scene hides from its first beat, leaving the overview's predict drawing small and low. And lint judged a label's air in fixed pixels, so labels shrunk twice (crowd 70%, then the fit) were flagged for gaps in proportion to them.
  - Done 2026-12-04: `labelPlan` returns the label boxes it places on every beat; `WithDrawing` fits the parts the scene ever shows plus those boxes (`drawingBox` takes them, its guess removed); lint's clearance scales with the label's measured height. Module 1's reused scenes lint clean (one glow brushing the cloud mid-move).
- [x] **T34: A bounded module review loop, checked against sources** (added 2026-12-04)
  - Description: the module review was one pass, and its proposed fixes went in unchecked: module 1's review proposed a 403 case that was really a 401. Research (curriculum rule 15's citations) says a model correcting itself without outside feedback doesn't reliably improve, while checks against tools or sources do, answered as short independent questions, within a round limit; the reviewer mustn't be the writer; and formative evaluation ends with a learner tryout.
  - Done 2026-12-04: curriculum rule 15 and five citations (Huang et al. 2024, Gou et al. 2024, Dhuliawala et al. 2024, Panickssery et al. 2024, Tessmer 1993); a source-check brief in `teaching-critic.md`; course skill step 6d runs module review → source check → second look at changed items (at most two rounds), and step 7 makes the learner's pass the loop's last stage. Tried on module 1 (about 108k tokens): 5 failures, all fixed. Three citations I had set to a page that doesn't say it (403, 301 and a DNS claim), a reviewer-proposed sentence ("packets come home the same way") that contradicted the module's own "packets take different routes", and "browser" vs "laptop" for reordering packets still split across the overview, reading and quiz.

### Renderer issues from the LLM course (added 2026-12-05; the course's `review.md` files)
- [x] **T35: Labels avoid the arrow as drawn**
  - Description: label placement treats an arrow as the line between the two parts' centres, not the clipped arrow the renderer draws (`motion.ts`, the `from>to` segment). In the training module's "demonstrations" scene, box labels fell out of their boxes to dodge a line that wasn't on screen; the scene worked around it by placing labels above the arrow.
  - Acceptance: the obstacle is the drawn segment, clipped at both parts' edges; a test with a label inside a box that a centre-to-centre line crosses but the drawn arrow doesn't; the demonstrations scene keeps its labels in their boxes without the workaround.
  - Size: S
  - Done 2026-12-05: `arrowSpan` in `layout.ts` is the one clipping both the drawing and `labelPlan` use. A test fails on the old centre line. The demonstrations scene with its labels hinted at the box centres lints clean, labels inside their boxes.
- [x] **T36: Text chips aren't tinted as code**
  - Description: plain-text chips get syntax colouring, so words like "this", "in", "for", "with", "return", "if" and apostrophes show as code keywords (the attention module's translate and predict scenes). Course scenes avoided those words.
  - Acceptance: only code chips are tinted; a test that a text chip containing "for" and "this" renders in one colour.
  - Size: S
  - Done 2026-12-05 (schema change approved: `plain: true` on a `text` shape): same panel and font, no syntax tint. SPEC, schema, renderer, SKILL.md and a test. The attention video's "this" chip, marked plain, renders like the other words.
- [x] **T37: A label stays put while a highlight moves**
  - Description: a label shifts about 20 px when the highlight moves along the row it belongs to ("Token IDs" in the tokens module's to-ids and recap scenes; "The reply so far" as tokens appear in module 1's loop).
  - Acceptance: a label's place is chosen once per scene (or per layout change), not per highlight; lint or a test catches a label that moves between beats where its part doesn't.
  - Size: M
  - Done 2026-12-05: `labelPlan` builds every beat's items first; while a label's own part holds still, it avoids every halo shown in that stretch (`avoid` on `LabelItem`), falling back to the beat's own halos when no slot clears them all. Across the course's 18 videos, labels that moved twice or more in one scene went from 6 to 0; lint unchanged on the three videos rechecked. A test fails on the old code.
- [x] **T38: Reused drawings keep one text size**
  - Description: in recaps and quizzes, labels of parts the narration has moved past shrink (the crowd shrink, ADR 0011), so one list shows two text sizes, and reused drawings draw unhighlighted segments narrower ("Instructions + FAQ" in the tokens module's counting video; the in-the-overview and vocabulary scenes of module 1's next-token-odds video).
  - Acceptance: design first: either labels in one group share a size, or the shrink applies only when space actually runs out; the affected course scenes read at one size.
  - Size: M · Touches ADR 0011
  - Done 2026-12-05 (user chose: shrink groups together): `crowdBeats` groups lined-up siblings (same height sharing a top or left edge, or same width sharing a left or top edge, after `base`) and shrinks a group only when none is in focus. Hand-placed lists count too, since the course's bars and segments weren't `arrange`d. ADR 0011 and SPEC amended; a test. The counting recap now shows one size; its glow touches the neighbouring segment (`halo-crowds`, as in its history scene).
- [x] **T39: Lint flags a lopsided scene** (added 2026-12-05, from the user watching the LLM course)
  - Description: the next-token-odds video's vocabulary scene kept its bars where they had sat beside the model in the overview, so with the model gone the drawing hugged the right and the left half sat empty. Nothing measured how a scene uses the space.
  - Done 2026-12-05: `lopsided` in `scripts/lint.ts`, on each scene's last beat-end frame: the drawn bounding box's centre more than 10% of the safe width off-centre and one margin over 3× the other. A test. Judged over everything a scene shows across its beat-end frames, since judging only the last beat flagged the attention overview, whose sentence sheds words. It flagged 5 of the course's scenes; all were shifted to the centre and re-rendered. Rejected: having the renderer centre every illustration, which would undo deliberate gaps and positions kept between scenes.
- [x] **T40: Highlights dim the rest only when it helps** (added 2026-12-05, from the user watching the LLM course)
  - Description: every highlight faded all other parts to 40%. A highlighted caption ("The response") faded the very parts it names, on 122 of the course's 335 highlighted beats, and sparse screens dimmed for no gain.
  - Done 2026-12-05 (user's choices): `dimBeats` in `motion.ts`; `useHighlight` takes a per-beat `dims`. Illustrations fade the rest only when the highlight is a part with a shape and more than 4 solid labelled parts are on screen; flow, cycle, stack, compare and chart scenes only when they have more than 4 items. SPEC's highlight rule updated; a test.

### Module shape (added 2026-12-05)
- [x] **T41: Modules of lessons, items per objective**
  - Description: a module is 2–4 lessons of about 30 minutes, each with the videos and readings its 1–2 objectives need and a 3–5 question check, then the module quiz (curriculum rules 8 and 16, [ADR 0016](adr/0016-modules-of-lessons.md)). Replaces the habit of an overview, one deep-dive video per objective, one reading at the end and a quiz.
  - Acceptance: `course.json` has `lessons` and a module `quiz`; `validate-course.ts` checks lesson order, size and check alignment, with a failing fixture per rule; `module.ts` writes `NN-module/NN-lesson/NN-item/` starts (checks without look-back), checks a check's size, and lists lessons on the module page; `outline.ts` shows lessons; `placement.ts` drops the overview and any lesson left empty; the skill's outline step chooses items per objective; `node --test` and `npx tsc --noEmit` pass.
  - Size: M · Breaking schema change, approved by the user 2026-12-05
  - Done 2026-12-05: curriculum rules 8 and 16 with ten new sources (Coursera's structure and five course listings, Szpunar et al., Roediger & Karpicke, Chan et al., Leahy & Sweller, Noetel et al., elaboration theory); ADR 0016; `Lesson` and module `quiz` in `course.ts`; lesson checks in `validate-course.ts`; `moduleItems` in `module.ts` (lesson folders, `checkCheck`, lesson headings on the module page); lessons in `outline.md`; placement drops emptied lessons; skill step 3 picks items per objective. Not yet tried on a real course.

### Course depth (added 2026-12-21)
- [x] **T42: Plan each level on its own, sized by the subject**
  - Description: curriculum rules 11, 13, 16 and 17 as revised 2026-12-21 ([ADR 0017](adr/0017-plan-each-level-on-its-own.md)). The course level maps foundations and writes modules without lessons; a fresh agent per module researches and plans its lessons, a fresh agent per lesson plans its items, and the learner approves each module's plan. Videos are the default; readings only on rule 11's triggers. A third goal, `in-depth`.
  - Acceptance: `course.json` accepts a module without `lessons` and `goal: "in-depth"`; `validate-course.ts` drops the 2–6 module and 2–4 lesson caps and checks a module's lessons only once present, with failing fixtures; `module.ts init` refuses an unplanned module; `outline.ts` shows rough hours and the core path; the course skill runs the course, module-plan and lesson-plan steps as fresh subagents with briefs that hold only their part; a module plan names each reading's trigger.
  - Size: L · Schema change to `course.json` (not the storyboard), approved in principle by the user 2026-12-21; spec and ADR 0017 approved 2026-12-21
  - Steps, in order:
    - [x] T42-1: `course.ts` and `validate-course.ts`: optional `lessons`, `in-depth`, caps removed; fixtures and tests.
    - [x] T42-2: `module.ts init` and `outline.ts` for unplanned modules, rough hours and the core path.
    - [x] T42-3: course skill: foundations map, module-plan and lesson-plan briefs (`references/`), per-module approval, reading triggers.
    - [x] T42-4: try it: re-plan one AI Engineering module (RAG) at the new depth and compare with the old plan.
  - Done 2026-12-21: `course.ts` (optional `lessons` and `quiz`, module `hours` and `core`, goal `in-depth` with `itemGoal` mapping it to `use` for item files, `isPlanned`); `validate-course.ts` (caps on modules, lessons and videos removed; an unplanned module needs `hours`; `[core]` checks); `module.ts` refuses an unplanned module; `outline.ts` shows rough hours, the core path and unplanned modules; `placement.ts` copes with no lessons; 6 new tests (283 pass). Course skill: breadth research, a modules-only outline, step 6a (module planner, lesson planners, module plan review, learner approval), the in-depth goal; `references/planners.md`; teaching-critic's outline review rewritten and a module plan review added.
  - Trial on a scratch copy (the built course untouched): the RAG module went from 2 lessons, 3 videos and 2 readings (about 40 min) to 5 lessons, 22 videos and 4 readings (about 2.9 h), every reading with a trigger (3 verbatim code, 1 reference table). The trial found and fixed four brief problems: every check had the id `check` (now `<lesson-id>-check`); titles named their role ("Worked example: …"); the module planner saw only its neighbouring modules, so it re-taught module 1's "why retrieval" and module 2's caching (it now sees every earlier module's objectives); lessons of 6–7 ideas ran 40–50 minutes (a lesson is now 4–6 ideas). Not yet seen: a module built from such a plan, and whether 3–7 minute single-idea videos pass the video critic as well as the 3–4 minute ones did.
- [x] **T43: Hands-on practice item** (user's idea, 2026-12-21; its own session)
  - Description: practice as its own item kind (curriculum "Other item kinds"): a micro spec first, then its format, validator and page.
  - Size: M · Depends on: T42 · Spec [specs/practice.md](specs/practice.md) and the `course.json` change approved by the user 2026-12-21
  - Done 2026-12-21: `renderer/src/practice.ts` (format), `scripts/validate-practice.ts`, `scripts/practice.ts` (offline page, no JavaScript, hints nested so they open in order), `examples/dns/practice.json` (its `dig` commands run against the live servers). `course.ts` gains `kind: "practice"` (strict, no `role`); `validate-course.ts` fails a practice before a video or reading teaches its objective, and a practice doesn't count as teaching; `module.ts` (init with a `fits` link to the item that shows the task, check, lengths), `outline.ts` (20 min), `placement.ts`. Lesson planner: the `practice` reading trigger became the practice kind; course skill step 6c'; teaching critic checks 4 (plan) and 7 (module). 13 new tests (296 pass). Not yet seen: a planned course choosing a practice, and a learner doing one.
- [x] **T44: MOOC-style course, module and video pages** (user's request, 2026-12-22)
  - Description: rework the course and module `index.html` into the layout learners know from MOOCs (Coursera, edX), and add a `video.html` per video: player with inline captions, previous/next, transcript, sources. Spec: curriculum "Pages (T44)".
  - Acceptance: the pages work offline from a local file under the shell's CSP; items and `revisit` links point to `video.html`; captions show in the player; tests cover the three pages.
  - Size: M · Depends on: T43
  - Done 2026-12-22: `module.ts` writes the course page (header, outcomes, module cards), the module page (sidebar of modules, lessons as cards of item rows with Phosphor kind icons, time by kind) and a `video.html` per video (sidebar of the module's items, player with WebVTT captions inlined as a `data:` track, previous/next, transcript, sources). Item and `revisit` links now open `video.html`; `page.ts` gains a `media` flag (`media-src 'self' data:`). Tried on the AI Engineering RAG module: the video plays with captions when served over http (not yet tried from file:// in a desktop browser); the app's preview pane, which loads a page on its own, can't reach the MP4 beside it. 1 new test (297 pass).
- [x] **T45: Light/dark toggle on every page** (user's request, 2026-12-22)
  - Done 2026-12-22: `page.ts` puts a toggle (Phosphor `circle-half`, 44px, `aria-pressed`) in the brand header of every page. An inline script, allowed by hash, applies the learner's pick from `localStorage` before the body draws and wins over `prefers-color-scheme`; without JavaScript the button stays hidden. Reading and practice pages keep no script but this one. Spec: curriculum "Pages".
- [x] **T46: One navigation bar on every page** (user's request, 2026-12-22)
  - Done 2026-12-22: `page.ts` `siteHeader(trail)`: a full-width bar with the lockup, a breadcrumb trail (course › module › page) and the theme toggle, the same on course, module, video, quiz, reading and practice pages; `withHeader` swaps it into a built page, and `module.ts index` uses it for the quiz, reading, practice and final quiz pages. The in-page breadcrumbs on module and video pages are gone. Followed the web guidance's breadcrumbs guide; its navbar popover collapse wasn't needed for a trail of three links. 1 new test (298 pass).
- [x] **T47: One page frame** (user's request, 2026-12-22)
  - Description: one shell in `page.ts` draws the bar, a sidebar of the current module and `<main>` for every page; page CSS sits in `@layer page` below the unlayered chrome, so the quiz's buttons no longer turn the theme toggle into a pill; `module.ts index` rebuilds quiz, reading and practice pages from their JSON inside the frame (no `withHeader` splice), and `index <course.json> all` rebuilds a whole course. Spec: [specs/pages.md](specs/pages.md) (`page-frame`).
  - Acceptance: pages.md → "Success criteria" (T47 lines).
  - Size: M · Depends on: T46
  - Steps, in order (plan approved 2026-12-22):
    - [x] T47-1: frame in `page.ts` (bar, skip link, module sidebar, `<main>`, CSS layers); module and video pages on it.
    - [x] T47-2: quiz in the frame (`main button`); `index` rebuilds quizzes, the final one with the bar alone. `withHeader` stays for readings and practices until T47-4 deletes it.
    - [x] T47-3: practice in the frame; `index` rebuilds it.
    - [x] T47-4: reading in the frame; `renderFigures` `cachedOnly`; `index` rebuilds it; `withHeader` deleted.
    - [x] T47-5: `module.ts index <course.json> all` (`indexModule`, `indexFinal`; rebuilt the 6-module test course in 0.4 s).
    - [x] T47-6: try it on `ai-engineering-depth` in the browser (checkpoint A, user review).
  - Done 2026-12-22: `page()` draws the bar, a skip link and module sidebar (pages inside a module) and the one `<main>`; tokens unlayered, element defaults in `@layer base`, page CSS in `@layer page`, the chrome unlayered and setting its own box. `moduleFrame` builds the sidebar of the current module; quiz, reading and practice pages take a frame and `module.ts index` rebuilds them from their JSON (`withHeader` gone). `indexModule` checks first (videos only their schema), builds every page in memory, then writes; readings use cached figures only (`renderFigures` `cachedOnly`). `index <course.json> all` rebuilt the 6-module test course (79 module pages, final quiz, course page) in 0.44 s. Browser: all seven page kinds at desktop and 375px, light and dark: the toggle 44×44 round, one `<main>`, the sidebar below the content on phones, no sideways overflow, skip link focuses `<main>`, no console or CSP errors. Followed the web guidance's css (layers), navbar (`aria-current`), accessibility (skip link, focus-visible) and css-layout guides. `validate-course.ts` reserves the module ids `all` and `final`. 12 new tests (310 pass).
- [x] **T48: Progress, like Coursera** (user's request, 2026-12-22)
  - Description: a video is done at 90% played, a reading or practice on "Mark as complete", a quiz on a pass at 80%; a module bar at the top of the sidebar, a course bar on the course page only, check marks on done items; kept in `localStorage`, per browser. Spec: [specs/pages.md](specs/pages.md) (`progress`).
  - Acceptance: pages.md → "Success criteria" (T48 lines).
  - Size: M · Depends on: T47
  - Steps, in order:
    - [x] T48-1: `data-done` keys, progress script, module bar, video done at 90%.
    - [x] T48-2: "Mark as complete" on readings and practices.
    - [x] T48-3: quiz pass (`passed()` at `MASTERY`).
    - [x] T48-4: course bar and card counts.
    - [x] T48-5: try it (checkpoint B).
  - Done 2026-12-22: items carry `data-done` keys (`doneKey`, `finalKey`); `PROGRESS_SCRIPT` in `page.ts`, allowed by hash, shows checks, fills every `data-count` bar and wires "Mark as complete" (`aria-pressed`, readings and practices, left out of print); the page names its own item on `<main data-item>` and calls `document.vlaDone()`. A video is done once playback reaches 90% (skipping counts) or ends; a quiz on `passed()` (≥ `MASTERY`), never un-marked. The course page has a course bar (every built item plus the final quiz) and a count on each built card. Checkpoint on `ai-engineering-depth`: a video, a reading and a check done gave "3 of 36" on every RAG page, 3 checks in sidebar and rows, "3 of 74" and "3 of 36" on the course page, all kept after a reload; with scripts blocked (sandboxed frame) none of the 118 progress elements show and the content is unchanged; no console or CSP errors. Not verified: `file://` sharing across pages (the browser pane opens files under an opaque origin, one page at a time); try a course from disk in Chrome, Firefox and Safari. 13 new tests (321 pass).

- [x] **T49: Sidebar keeps its place; lessons collapse** (user's report, 2026-12-22)
  - Description: clicking a sidebar item after scrolling the sidebar opened the next page with the sidebar back at the top. Lessons in the sidebar should be collapsible. Spec: [specs/pages.md](specs/pages.md) (`page-frame`, the T49 lines).
  - Acceptance: lessons are `<details open>`; moving between pages of a module keeps the sidebar's scroll and collapsed lessons, the current item's lesson opens and the current item is in view; tests in `test/pages.test.ts`; checked in the browser.
  - Size: S · Depends on: T47
  - Done 2026-12-22: sidebar lessons and the module quiz are `<details open>` with a caret before the title (no heading inside `summary`). `SIDE_SCRIPT` in `page.ts`, right after the sidebar and allowed by hash, restores the sidebar's scroll and collapsed lessons from `sessionStorage` (per tab, keyed by the module page), opens the current item's lesson, scrolls an out-of-view current item into view and saves on `pagehide`. In the browser: collapsed lesson 2, scrolled the sidebar to 900px, clicked an item; the next page kept lesson 2 closed, the scroll at 866px (the click tool scrolls its target first) and the item in view. 2 new tests (323 pass).

- [x] **T50: The sidebar looks the same on every page** (user's report, 2026-12-23)
  - Description: readings showed a second triangle beside each lesson's caret, video pages drew lessons as white cards, opening a lesson could narrow the sidebar, and items sat level with their lesson's title. Spec: [specs/pages.md](specs/pages.md) (`page-frame`, the T50 line).
  - Acceptance: one caret and no card on every page kind; the sidebar's width doesn't change when lessons open or close; items are indented; tests in `test/pages.test.ts`; checked in the browser.
  - Size: S · Depends on: T49

- [x] **T51: Nothing resizes on its own** (user's report, 2026-12-23)
  - Description: on crowded beats the renderer shrank parts out of focus to 70% (ADR 0011), which looked random. Remove it and keep the fade (T40). Decision: ADR 0011, amendment.
  - Acceptance: `crowdBeats` is gone from the renderer and validator; module 1 of the containers course validates with no new label notes, or each new one is looked at; its videos are re-rendered.
  - Size: S · Depends on: none

- [x] **T52: Introduce the course and every module in writing** (user's request, 2026-12-23)
  - Description: the containers course started straight into its subject. The course page gets a "Start here" and a course map, and each module page an introduction. Rule: [specs/curriculum.md](specs/curriculum.md) rule 18. Written, not video (the user's choice).
  - Acceptance: optional `intro` on a course and its modules, validated; shown on the course and module pages and in `outline.md`; older courses build unchanged; the skill and the outline review ask for it; checked in the browser.
  - Size: M · Depends on: T47

- [x] **T53: A welcome video for a course** (user's request, 2026-12-23; schema change approved)
  - Description: one short video on the course page that follows the course's example through the course map. `video.format: "welcome"` drops the key-terms, prompt and quiz rules and forbids those scenes. Rule 18, SPEC.
  - Acceptance: validator tests; the course page plays it with captions and transcript when `00-welcome/video.mp4` exists and is unchanged when it doesn't; the containers course has one.
  - Size: S · Depends on: T52

- [x] **T54: A basics lesson and a glossary per module** (user's request, 2026-12-23)
  - Description: the containers course never said what Docker was. A course's first module may open with one basics lesson before its overview (rule 1), and each module gets a glossary page at the top of its sidebar (rule 19).
  - Acceptance: validator and page tests; module 1 of the containers course has "What Docker is, and the problem it solves" as Lesson 1 and a glossary; earlier progress is kept; checked in the browser.
  - Size: M · Depends on: T52

- [x] **T55: Readings use only what's been taught** (user's request, 2026-12-23)
  - Description: module 1's readings used terms and details that later items teach. Rule 20, an `[early-term]` note in `module.ts check`, and the review's glossary check. The containers course's four readings rewritten in plain words, with the videos' own code.
  - Acceptance: the note fires on the old readings; every note on the new ones is looked at; readings, module and links pass; checked in the browser.
  - Size: S · Depends on: T54

- [x] **T56: Labels on one side, and smaller** (user's request, 2026-12-23)
  - Description: a scene's outside labels share one side and hold it (ADR 0018); 34 px labels; a note above 8 on screen. The containers course's overview rendered first, for the user to judge.
  - Acceptance: label tests; before and after frames of the overview shown; once the user agrees, the other module 1 videos make room where sides still mix, and are rendered again.
  - Size: M · Depends on: T51

- [x] **T57: Light what acts as one together** (user's request, 2026-12-23; schema change approved)
  - Description: `highlight` takes 2–3 of a drawing's parts as well as one id (ADR 0019), so a server and the command it runs light together. Module 1 of the containers course is paired up beat by beat and rendered again.
  - Acceptance: old storyboards still validate; tests for the validator, dimming and halo lint; before and after frame of the user's example shown.
  - Size: M · Depends on: T56

- [x] **T58: Catch faded halves, quieten lint, glow inside boxes** (user's go-ahead, 2026-12-23)
  - Description: what module 1 of the containers course needed by hand, or hid in noise. The validator notes a part that arrives faded while it's named; lint drops arrows leaving their own container and glows that only brush a part; a filled box no longer hides the halo of a part inside it.
  - Acceptance: tests for each check; module 1's old storyboards trigger the note on the user's example; lint on module 1 goes from 106 flags to 19 without losing a kind; frames of the glow looked at.
  - Size: S · Depends on: T57

### Coding practice (added 2026-12-23; sub-spec claude/specs/coding-practice.md)

- [x] **T59: Coding practice format, checks and proof** (user's approval, 2026-12-23; `practice.json` change approved)
  - Description: optional `project`, `stage` and `test` in `practice.json`; the validator's project rules; `check-exercise.ts`, which runs the starter and the solution on temporary copies; `examples/rate-limiter/`.
  - Acceptance: a failing test per check; the example validates and is proven; existing practices still validate.
  - Size: M · Depends on: T43

- [x] **T60: The coding practice page and README**
  - Description: the page's stages, test commands and review prompt; a generated `exercise/README.md` with no answers.
  - Acceptance: page and README tests; a practice without a project gives the same page as before; checked in the browser.
  - Size: S · Depends on: T59

- [x] **T61: The course skill writes coding practices**
  - Description: step 6c', the lesson planner's rule, the teaching critic's checks, `CLAUDE.md` and `CONTRIBUTING.md`.
  - Acceptance: the instructions match the spec; one coding practice is made through the skill in a real course.
  - Size: S · Depends on: T60
  - Done 2026-12-23. Tried on module 1 of the containers course: a small controller in Python, proven, its pages built. The review prompt, pasted into a separate Claude Code, gave one hint for a failing test and useful comments on messy code that passed, and changed no files. The skill's separate review agents weren't run. The trial's two findings are T64.

- [x] **T64: A practice links to the right item and has something to do**
  - Description: `course.json`'s practice item gets an optional `shownIn`, the item that shows its task, so `init` no longer links to whichever item came just before. The module planner writes an objective for the task, and the course validator fails a practice whose objectives only explain.
  - Acceptance: a failing test per check; the containers course's practice has its own objective, taught by the videos that show it and asked about in the module quiz; the AI engineering course still validates.
  - Size: S · Depends on: T61

- [x] **T65: The course skill decides when to give a coding practice** (the user's request, 2026-12-23)
  - Description: named triggers, as a reading has: `write-code` and `build-mechanism`, with what each needs and what to give instead. In the spec with sources, both planner briefs, the plan review and the skill's approval step. No format or code change.
  - Acceptance: the lesson planner's brief, tried on lessons of different kinds, gives a coding practice where one fits and none where it doesn't.
  - Size: S · Depends on: T64
  - Done 2026-12-23. Tried with the planner's brief on seven made-up lessons: a coding practice for the control loop, a rate limiter and a race condition; an ordinary one for `compose.yaml` and a subnet formula; none for a gist learner or one not known to program. The first try called the control loop `write-code`, so the planner now also gets the course's title. The changed plan review wasn't tried.

- [x] **T66: Quizzes don't repeat the videos** (the user's request, 2026-12-23)
  - Description: step 6d starts by listing the questions the videos already ask, and says what counts as a repeat. The review already checked this (rule 14); now the writer sees it too. Found while building module 2 of the containers course, where 28 of the review's 49 notes were about quiz questions, most of them repeats.
  - Acceptance: the command lists every pause-and-predict and quiz question of a real module.
  - Size: S · Depends on: none
  - Done 2026-12-23. The command was run on modules 1 and 2 of the containers course. A quiz hasn't been written with the new step yet; module 3 is the first.

- [x] **T67: The picture keeps time with the voice, and arrows point the right way** (the user's request, 2026-12-24)
  - Description: two errors the user found. A picture ran ahead of the voice: `reveal` only asked that a beat names a part somewhere, a beat's changes all land at its start, steps split it evenly, and the critic saw frames without the words spoken over them. Three containers pointed at the image that made them: no rule said what an arrow means. Now steps can land on their sentences, the validator fails early arrivals (`timing`) and notes arrows that point back (`arrows`), and the skill, critic and rubric say both rules. No schema change.
  - Acceptance: tests for the step timing and both checks; the containers course and the examples pass.
  - Size: M · Depends on: T27a
  - Done 2026-12-24. The check found 153 early arrivals in 53 of the course's 58 videos, and 4 in the CNN example. All fixed. A part named late in one long sentence is left to the critic.

- [x] **T68: A Setup page for a course's tools** (the user's request, 2026-12-24; `course.json` change approved)
  - Description: practices checked that a tool was there but never showed how to install it. `course.json` gains `setup` (its tools), `learner.system` and a practice item's `tools`; `module.ts index` writes `setup.html`, linked from the course, module and practice pages (curriculum rule 21). The skill says when to add a tool and how to write it, and the module review checks it.
  - Extended the same day (user's approval): a guide each for Windows, Mac and Linux with a clear download link, and screenshots of web pages with a box drawn on what to click (`scripts/shots.ts`, no new dependency).
  - Acceptance: tests for the checks, the page and its links; a course without `setup` builds unchanged; the containers course has guides for Docker and Python, looked at in the browser; a button that's gone from its page is reported.
  - Size: M · Depends on: T52, T64

- [x] **T69: Open a coding practice's folder from its page** (the user's request, 2026-12-24)
  - Description: the page only said to open the `exercise` folder "next to this page", so learners had to find it themselves. It now has a box with an "Open in VS Code" button, the full path and a `cd` command ([specs/coding-practice.md](specs/coding-practice.md), "The page and README"); module pages label coding practices.
  - Acceptance: tests for the box, its script on Linux, Mac and Windows paths, and pages without a project; tried in the browser on the containers course.
  - Size: S · Depends on: T60
  - Done 2026-12-24. Tried from disk in headless Chrome and in the app's preview (the fallback). Not clicked through to VS Code, and not tried on Windows or Mac.

- [x] **T70: Three faults from building module 3** (the user's request, 2026-12-25)
  - Description: (1) `stills.ts` runs at the same time deleted each other's geometry; each run now writes to its own folder, and Remotion's bundle cache is off, because parallel runs also crashed on it. (2) Pictures that passed the `timing` check on estimates failed after narration; the limit is now 1.15 s before narration and still 1.5 s after. (3) Quiz questions repeated earlier cases; `module.ts questions` lists every question asked in this and earlier modules, for the author (step 6d) and the module review.
  - Acceptance: tests for all three; three real `stills.ts` runs at once each give complete frames and geometry.
  - Size: S · Depends on: T66, T67
  - Done 2026-12-25. Tried on 148 narrated videos: the old limit missed 11 of 84 early pictures, the new one none, with 29 flags that would have passed. The list was run on module 3 of the containers course (361 questions). The review hasn't been tried with the list yet.

- [x] **T71: Tidier exercise folders** (user's request, 2026-12-28; coding-practice.md rule 12)
  - Description: the top of `exercise/` holds only what the learner edits or runs, plus the README. Tests move to `tests/` and helper files to `given/`. The README and page name the files to edit.
  - Acceptance: `check-exercise.ts` fails on a test or helper at the top; the rate limiter example and the containers course's three exercises moved and proven.
  - Size: S · Depends on: T60, T69
  - Done 2026-12-28. The three course exercises were moved with no step done in any of them. The skill's new wording hasn't been tried on a new exercise yet.

- [x] **T72: A fault log, and a "Something's off here" button** (the user's request, 2026-12-28)
  - Description: a course's faults go in `faults.jsonl`, added in batches by `scripts/faults.ts` and summed up in a few lines, so a repeated fault becomes a proposal for a check ([specs/curriculum.md](specs/curriculum.md), "Learning from faults"). Every item page has a button that saves the place and an optional note; the learner copies the flags into the chat ([specs/pages.md](specs/pages.md), `flags`). The course skill logs, sums up, proposes, and handles pasted flags.
  - Acceptance: tests for adding, the summary and the flags' text; the button tried from disk in a real browser on a video page and a quiz page, copied text included.
  - Size: M · Depends on: T48
  - Done 2026-12-28. Tried on a copy of the containers course, opened from disk in headless Chrome: a video, a reading, a practice and two module quizzes, with the keyboard, in light, dark and phone width; the flags made on three pages all reached the quiz's copied text. Not tried in Firefox or Safari, nor with a screen reader. The skill's new steps haven't been run; the next module is the first.

- [x] **T73: Use the main tool before looking inside it** (the user's request, 2026-12-29)
  - Description: the containers course explained Docker but never had the learner run it: the first Docker exercise was finding a container's namespaces, with commands no item had shown. The basics lesson now ends with a first everyday use of the main tool ([specs/curriculum.md](specs/curriculum.md) rule 1), and a practice uses only commands already shown ([specs/practice.md](specs/practice.md) rule 2). The course skill, both planners and three reviews say so. No new validator check.
  - Acceptance: the changed first lesson passes `validate-course.ts` on a copy of the containers course.
  - Size: S · Depends on: T54
  - Done 2026-12-29. The extended lesson (three more videos and a practice, with the objective reworded) passes on a copy; the course itself is unchanged. No planner or review has run with the new wording yet.

- [x] **T74: Writing instructions for the most common faults** (the user's request, 2026-12-29)
  - Description: module 4 of the containers course had 6.2 reviewer notes a video, against 6.0 in module 3, mostly picture and voice disagreeing. The video skill's step 4 now has the writer go through each scene beat by beat, explain or cut unmet words in commands and output, and run a retry after an error for real; the course skill's 6c' and 6d say the same for practices, and list the questions already asked before each practice's `explain`, check and quiz. Rules in [SPEC.md](SPEC.md) ("One example, told well"), [specs/curriculum.md](specs/curriculum.md) rules 14 and 20, and [specs/practice.md](specs/practice.md) rule 10. No new validator check.
  - Acceptance: `module.ts questions` lists the videos' prompts and quizzes and the practices' `explain`; tests pass.
  - Size: S · Depends on: T70, T72
  - Done 2026-12-29. `module.ts questions` already listed them all, so it's unchanged. Nothing has been written with the new wording yet; the next module's notes per video will show whether it helps.

- [x] **T75: A line's label sits beside its line** (the user's flag, 2026-12-29: "the app network label is too far")
  - Description: "app network" with its padding is 236px wide and the gap between the boxes its line joins is 220px, so no spot beside the line was clear and placement settled for the hint, below the boxes. Such a label now goes on two lines, when that puts it beside its own part and leaves no other label worse off. The `[label]` note missed it because it only reported labels with no clear place at all; `label-ambiguous` missed it because it skipped parts that are only a line. Both now catch it.
  - Acceptance: tests for placement and lint; before and after frames of the course's "app network" drawings.
  - Size: S · Depends on: T56
  - Done 2026-12-29. Of 1,681 scenes on disk, 54 change, each by wrapping one label. "Network myapp_default" in the course's `wiring-mistakes` is too wide even on two lines; the validator now says so.

### Code frames (added 2026-12-23; sub-spec claude/specs/code-frames.md)

- [x] **T62: Editor and terminal frames on pages** (user's approval, 2026-12-23; `reading.json` and `practice.json` change approved)
  - Description: code blocks say whether they're a file, data, a terminal or plain text, and are drawn and coloured to match, in light and dark. No JavaScript, no new dependency.
  - Acceptance: tests for each language, frame and validator rule; unlabelled blocks and the videos' colouring are unchanged; the DNS and rate limiter examples labelled; checked in the browser.
  - Size: M · Depends on: T60

- [x] **T76: A terminal and an editor in videos** (the user's flag and approval, 2026-12-29; storyboard schema change approved; [specs/video-code-frames.md](specs/video-code-frames.md))
  - Description: a `terminal` shape keeps its history as beats go on; `text` shapes go `in` it, or take a `file` or `lang` for an editor frame. The validator checks fit, size, line length and that a lit entry is still in view.
  - Acceptance: tests for order, sliding, reuse and each validator rule; old videos render the same; one hello-world scene rendered as video, from a copy.
  - Size: M · Depends on: T62
  - Done 2026-12-29. 211 frames of two older videos are byte-identical before and after. No course video was changed.

- [x] **T77: The video skill uses them**
  - Description: when to use each frame, and a `[code]` note for a command (`$ `) in a box of its own.
  - Acceptance: the note's test.
  - Size: S · Depends on: T76
  - Done 2026-12-29. No storyboard has been written by the skill with the new wording yet. The note can't see a command written without its `$`, as in the course's older videos.

- [x] **T78: One command on one line, and a terminal across the bottom** (the user's flag and idea, 2026-12-29)
  - Description: a video split a short `docker run` over five lines, and drew all but the first grey, like output, since each was its own entry. A continued command now stays bold across entries. The validator notes a split command that fits its panel on one line. The skill puts the terminal across the bottom first, and on the left for long output or a tall picture.
  - Acceptance: tests; the flagged scene tried both ways from a copy.
  - Size: S · Depends on: T76
  - Done 2026-12-29. Of 47 other split commands in the course's videos, 35 fit on one line across the bottom. The skill hasn't picked an orientation in a real run yet.

- [x] **T79: Light part of a command** (storyboard schema change approved by the user, 2026-12-29)
  - Description: `marks` on a terminal entry name pieces of it, and `highlight` lights one inside the whole command, so a command needn't be split to be explained.
  - Acceptance: tests for placing, fading and each validator rule; the flagged scene's options lit one by one.
  - Size: S · Depends on: T76
  - Done 2026-12-29.

- [x] **T80: No code colours without a language** (from a learner's flag, 2026-12-29)
  - Description: a video's text box with no `lang` or `file` is plain, instead of guessing: "from" in "Hello from Docker!" was coloured as a keyword.
  - Acceptance: that line and `/var/lib` are plain; a box with `lang` and the `code` primitive are unchanged.
  - Size: S · Depends on: T62
  - Done 2026-12-29.

- [x] **T81: Pacing rules for a video** (specs/course-shape.md, 2026-12-29)
  - Description: about three new ideas a video, one option at a time, a hook that fits the video, and introducing a command, in SPEC, the video skill, its template, critic and rubric.
  - Acceptance: the template no longer asks for a question; the critic flags a hook the learner can't understand and a fourth new idea.
  - Size: S · Depends on: —
  - Done 2026-12-29. No video has been written with the new rules yet.

- [x] **T82: Shape, thread, milestones and new ideas in `course.json`** (format change approved by the user, 2026-12-29)
  - Description: the optional fields in specs/course-shape.md, with the validator's errors and notes.
  - Acceptance: a test for each; existing courses validate with the same output.
  - Size: M · Depends on: —
  - Done 2026-12-29. Six existing courses give the same output as before.

- [x] **T83: Order a course by its subject** (curriculum rules 22–25, 2026-12-29)
  - Description: rules 1–3, 14, 18 and 22–25, the course skill, the planners' and teaching critic's briefs, and the outline showing the shape and its alternative.
  - Acceptance: no brief asks a `chain` for a module 1 that teaches the whole subject.
  - Size: M · Depends on: T82
  - Done 2026-12-29.

- [x] **T84: The Commands page** (curriculum rule 26, 2026-12-29)
  - Description: `module.ts index` writes a cheat sheet for the course from each module's `commands`, linked from every page.
  - Acceptance: built from two modules of a test course, looked at on desktop and phone width.
  - Size: M · Depends on: T82
  - Done 2026-12-29.

- [x] **T85: Try the shape rules on three subjects** (outlines only)
  - Description: fresh agents outline Docker to Kubernetes, how the internet works and web development from the skill alone.
  - Acceptance: each picks a shape and gives its reason; the user judges the three before any course uses the rules.
  - Size: S · Depends on: T83
  - Run 2026-12-29, on a copy of the plugin without the spec's own answers. The user judged the three outlines good enough to use the rules (2026-12-29). All three came out as `chain`, so `fields` and `mixed` haven't been tried: try one before a course uses them.

- [x] **T86: Plain labels inside boxes** (from a learner's flag, look approved by the user, 2026-12-30)
  - Description: a label inside its own box loses its backing and its blue pill, since the box's halo is the highlight. Outside, the pill stays, and the resting backing clears on a coloured ground. The same in flow diagrams, stacks and comparisons.
  - Acceptance: labels outside boxes on a plain ground render as before; every label colour keeps 4.5:1 on every tint and on the halo.
  - Size: S · Depends on: T57
  - Done 2026-12-30. Existing videos change only when rendered again.

- [x] **T87: Keep the sidebar on the Commands page** (from the user, 2026-12-30)
  - Description: the page was one file for the course, outside every module, so opening it from a module lost the sidebar. Each built module now has its own copy.
  - Acceptance: a test that the module, glossary and Commands pages share one sidebar; looked at on desktop and phone width.
  - Size: S · Depends on: T84
  - Done 2026-12-30. Courses built before need `module.ts index <course.json> all` once.

- [x] **T88: Show a command's real output the first time** (from a learner's flag, approved by the user, 2026-12-30)
  - Description: a rule in the video skill and specs/video-code-frames.md: real lines first, `...` wherever something is cut, and the narration says so.
  - Acceptance: both files say it; the containers course's cut tables are listed for the main session.
  - Size: XS · Depends on: T76
  - Done 2026-12-30.

- [x] **T89: Say the letter A right with the local voice** (from a learner's flag, approved by the user, 2026-12-30)
  - Description: Kokoro read "dash A lists" as "dash uh lists". `tts.ts` respells that A for Kokoro only (ADR 0015).
  - Acceptance: a test; the containers course's affected lines come out with the letter's sound; captions unchanged.
  - Size: XS · Depends on: none
  - Done 2026-12-30.

- [x] **T91: Download a practice's files** (from a learner's flag, approved by the user, 2026-12-30)
  - Description: a practice said its folder was "next to this page", which a browser can't open. Its page now offers the folder as a zip.
  - Acceptance: a test that reads the zip back; a real one downloaded in the browser and unzipped, on a served page and from disk.
  - Size: S · Depends on: T69
  - Done 2026-12-30.

- [x] **T90: Commands in code style on quiz pages** (approved by the user, 2026-12-30)
  - Description: quiz pages showed the backticks around a command. Questions, options, explanations and objectives now show `code` as readings do.
  - Acceptance: a test; a real check looked at before and after Submit, on desktop and phone width.
  - Size: XS · Depends on: none
  - Done 2026-12-30. Quizzes built before need `module.ts index` once.

- [x] **T92: Note a command the voice says to type but the picture lacks** (from module 4's fault log, approved by the user, 2026-12-30)
  - Description: a `[typed]` note in `validate.ts` for "add dash A" or "you run docker compose down" with nothing on screen showing it (specs/video-code-frames.md).
  - Acceptance: tests; tried on the videos that exist, with what it finds and its false alarms counted; the user approves it.
  - Size: S · Depends on: T76
  - Done 2026-12-30. Caught 2 of module 4's 36 `mismatch` faults and one logged as `highlight`, with 1 false alarm on 128 finished videos. The rest stay with the critic.

- [x] **T63: The course skill labels code blocks**
  - Description: when to use each look, and a note in `module.ts check` for each unlabelled block.
  - Acceptance: the note's test; one real course labelled and looked at.
  - Size: S · Depends on: T62
  - Done 2026-12-23. Tried on module 1 of the containers course: five blocks labelled, no notes left, pages looked at in light, dark and phone width.
