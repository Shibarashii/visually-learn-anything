# VisuallyLearnAnything

A Claude Code plugin that turns "how does X work?" into a short narrated explainer video (MP4 with closed captions and a sources list). The structure follows evidence-based instructional design, and the facts come from cited sources. Open source.

**Status:** MVP done (Checkpoint D). Phase 6, "one example, told well", is done: the render review loop (T15a–f, ADR 0006) and T16–T18 landed. Work through [claude/todo.md](claude/todo.md) in order; read only the current task's entry, since done entries are long.

## Where files go

| Folder | What lives there | What doesn't |
|---|---|---|
| `claude/` | Everything Claude generates for planning: `SPEC.md`, `specs/` (sub-specs, any spec other than `SPEC.md`), `plan.md`, `todo.md`, `adr/NNNN-title.md`, research notes | Product docs |
| `docs/` | Docs **about the project itself**, for users and contributors: setup, usage, how the shipped code works. `docs/brand/` holds the logo files and the social preview, exported from Figma | Specs, plans, task lists, ADRs, session notes |
| `.claude/` | Claude Code config only (settings, commands, agents, skills) | Generated markdown |
| root | `README.md`, `CLAUDE.md`, `CONTRIBUTING.md`, `LICENSE`, `.env.example`, and the code folders from the spec | Stray notes |

- The plan lives at `claude/plan.md` and the task list at `claude/todo.md`. These replace the agent-skills `tasks/` default.
- When a decision changes, update `claude/SPEC.md` or `claude/plan.md` first, then the code.
- Read only the spec section the current task needs, not the whole spec.

## Stack and commands

Pinned versions are in [claude/SPEC.md](claude/SPEC.md#tech-stack): Remotion 4.0.547 and zod 4.6.7 (both pinned), React and TypeScript, Node ≥ 22.18, ElevenLabs through plain `fetch` (or free local Kokoro via `kokoro-js`, ADR 0015), and the built-in `node:test`. There is one root `package.json` and nothing under `renderer/`. Architecture decisions are in [claude/adr/](claude/adr/).

```bash
npm ci                                         # one-time, from repo root
node --test                                    # all tests
node scripts/validate.ts <storyboard.json>    # always before TTS
node scripts/tts.ts <storyboard.json> [--engine=local]  # ElevenLabs costs money; local (Kokoro) is free
node scripts/captions.ts <storyboard.json>    # after tts; writes video.srt
node scripts/sources.ts <dir>/storyboard.json  # writes <dir>/sources.md
node scripts/stills.ts <storyboard.json> <out-dir> [scene-id]  # review frames: start, mid, end of every beat
node scripts/lint.ts <storyboard.json> <out-dir>   # geometry lint over those frames
npx remotion render Lesson <dir>/video.mp4 --props=<dir>/storyboard.json --public-dir=<dir>
node scripts/smoke.ts <dir>                    # checks a finished render
node scripts/kit.ts                            # after editing renderer/src/kit.ts; rewrites references/kit.md
node scripts/validate-quiz.ts <quiz.json>      # quiz checks (claude/specs/quiz.md)
node scripts/quiz.ts <quiz.json> [out.html]    # writes a self-marking, offline quiz.html
node scripts/validate-reading.ts <reading.json> # reading checks (claude/specs/reading.md)
node scripts/validate-practice.ts <practice.json> # practice checks (claude/specs/practice.md)
node scripts/practice.ts <practice.json> [out.html]  # writes an offline practice.html (and a coding practice's exercise/README.md, and the zip of a practice's files)
node scripts/check-exercise.ts <practice.json>  # proves a coding practice: runs its starter and solution (claude/specs/coding-practice.md)
node scripts/validate-course.ts <course.json>  # course outline checks (claude/specs/curriculum.md)
node scripts/module.ts init|index <course.json> <module-id|final>  # start a module's (or the final quiz's) files; write its index.html, the course page and the Commands page
node scripts/module.ts index <course.json> all  # rebuild every page of a course (after a change to the page code)
node scripts/module.ts check <course.json> <module-id>   # every validator on one module's files, then look-back
node scripts/module.ts questions <course.json> <module-id|final>  # every question asked up to and including that module, with answers
node scripts/faults.ts add <course.json> <module-id|final> <finder>   # log faults from stdin, one a line: item | at | type | check | text (claude/specs/curriculum.md)
node scripts/faults.ts summary <course.json> <module-id|final>  # a module's faults in a few lines, against earlier modules
node scripts/placement.ts <course.json>         # mark prequiz.json from learner.json; set module placements
node scripts/outline.ts <course.json>           # writes outline.md for approval (minutes, videos, narration cost)
node scripts/shots.ts <course.json>              # takes the Setup page's screenshots, boxes drawn (network)
node scripts/reading.ts <reading.json> [out.html]  # writes an offline reading.html; renders its figures
node scripts/icons.ts <word>...                # find Phosphor icon names
node scripts/art.ts <word>...                  # find an object's drawing; prints a preview sheet (network)
node scripts/art.ts save <candidate> <dir> <name>  # save it, cleaned and credited, to <dir>/art/
npx remotion studio          # preview primitives
npx tsc --noEmit                               # type check (node only strips types)
claude --plugin-dir .                          # load plugin locally
```

## Conventions

- Files and storyboard ids use kebab-case.
- `renderer/src/storyboard.ts` (zod) is the only definition of the storyboard format. Never copy it elsewhere. Keep the `lesson` block free of anything video-specific (ADR 0001).
- Scripts and tests are `.ts` run by plain `node` (ADR 0003). Import with explicit `.ts` extensions, use `import type` for type-only imports, and use no `enum`, `namespace` or parameter properties.
- Inside SKILL.md, refer to plugin files as `${CLAUDE_PLUGIN_ROOT}/...`. That variable is filled in when the skill text loads; it isn't set in Bash.
- Narration is plain text. On-screen text comes only from `label`, `title` or `term` fields (or verbatim code and `text` shapes) and is never copied from narration.
- A code block in a reading or practice says where it lives: `file`, `lang` or `terminal`, or none for plain text (claude/specs/code-frames.md). In a video, commands go in a `terminal` part and files in a `text` shape with `file` (claude/specs/video-code-frames.md).
- Pin exact dependency versions.

## Instructional-design rules (product requirements, not suggestions)

The full rule table, with citations, is in [claude/SPEC.md](claude/SPEC.md#design-foundations-the-source-driven-part). The ones easiest to break:

- Every factual beat cites a source.
- Videos are 6:00 at most.
- At most 12 words on screen per beat.
- No background music, decorative B-roll or talking heads.
- Captions ship as an `.srt` file and are never burned into the video.
- Any new rule needs a citation added to the spec first.

## Open-source hygiene

- **Never commit secrets.** API keys come from environment variables (`ELEVENLABS_API_KEY`), and `.env` is gitignored.
- **No personal data in committed files.** That means no names, emails, or absolute home paths such as `/home/<user>/...`. Use repo-relative paths.
- **Never commit generated output** (`vla-out/`, renders, audio). Examples commit only their `storyboard.json` (and `quiz.json`, `reading.json` or `practice.json` when they have one), plus their `art/` folder when they use fetched art (cleaned, licensed and credited files; ADR 0008), and a coding practice's `exercise/` and `solution/` (not its generated `README.md`).
- **Sources** in examples must be public URLs.
- **Dependencies:** ask before adding one, and it must have an OSI-approved licence. Remotion is the known exception: it's source-available under its own licence, which must be stated in the README.

## Git

- Commit only when asked. Do work on a branch, not directly on `main`.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/): `<type>(<optional scope>): <imperative summary>`, at most 72 characters, with the task id in parentheses at the end when there is one. Example: `feat(renderer): emit video.srt (T3)`.
  - Types: `feat` (new capability), `fix` (bug fix), `refactor` (no behaviour change), `test`, `docs` (including `claude/` planning files), `build` (dependencies, `package.json`, tsconfig), `ci`, `perf`, `chore` (anything else).
  - Scopes are optional and name the area: `renderer`, `scripts`, `skill`, `deps`, `spec`.
  - Breaking changes (for example to the storyboard schema) take a `!` after the type or scope and a `BREAKING CHANGE:` footer.
- A pull request's title is also its merge commit's title. Write it for the whole branch, in the same format: say what changed overall and list every task id. Never copy the last commit's title or keep Git's default. Example: `feat: sync pictures to the voice, add a Setup page (T67, T68)`.
- One task per commit where possible. Keep unrelated changes, such as a rule change and a feature, in separate commits.

## Ask first

- Changing the storyboard schema.
- Adding a primitive or dependency.
- Any render approach other than Remotion.
- Anything that uploads or publishes a video.
- Adding or changing CI.
