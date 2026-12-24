# Contributing

Thanks for helping. Bug reports, example topics that came out badly, and pull requests are all welcome.

## Reporting a problem

Open an issue with:

- the command you ran (for example `/visually-learn-anything:visually-learn how does DNS work`) and your learner answers;
- what went wrong, with the error output if there was one;
- the `storyboard.json` from `./vla-out/<topic>/`, if the video rendered but looks or teaches badly. A still or two from it helps.

Never paste your ElevenLabs key or your `.env` file.

## Setting up

You need Node.js 22.18 or newer. ElevenLabs is optional: `--engine=local` narrates with the free Kokoro voice.

```bash
git clone https://github.com/Shibarashii/visually-learn-anything.git
cd visually-learn-anything && npm ci
node --test          # all tests
npx tsc --noEmit     # type check
```

The [README's Development section](README.md#development) shows how to render an example end to end, and `claude --plugin-dir .` loads your working copy as the plugin.

## Where things live

- `renderer/src/storyboard.ts` is the only definition of the storyboard format. Don't copy it elsewhere.
- `renderer/` draws the video (Remotion and React), `scripts/` checks, narrates and renders, `skills/` holds the plugin's instructions to Claude, and `test/` the tests.
- `claude/` holds the spec ([SPEC.md](claude/SPEC.md)), the plan, the task list and the architecture decisions ([adr/](claude/adr/)). When a decision changes, update the spec or an ADR first, then the code.
- [CLAUDE.md](CLAUDE.md) is the full rulebook. Read it if you work with Claude Code on this repo, since it loads automatically.

## Rules a change has to keep

- **Teaching rules come from research.** Every rule the validator enforces cites a source in the spec. To add or change one, add the citation to [SPEC.md](claude/SPEC.md) first.
- **Every factual beat cites a public source**, and on-screen text stays short (12 words at most per beat). Narration is never printed on screen; captions ship as an `.srt` file.
- **No secrets or personal data** in commits: no API keys, names, emails or absolute home paths.
- **Never commit generated output** (`vla-out/`, renders, audio). Examples commit only their `storyboard.json`, plus `quiz.json`, `reading.json`, `practice.json`, a credited `art/` folder or a coding practice's `exercise/` and `solution/` when they have one.
- **Scripts and tests are `.ts` run by plain `node`**: import with explicit `.ts` extensions, use `import type` for types, and no `enum`, `namespace` or parameter properties.
- **Pin exact dependency versions.**

Open an issue before you start on any of these, so we can agree on the approach first:

- changing the storyboard schema;
- adding a primitive or a dependency (it must have an OSI-approved licence);
- rendering with anything other than Remotion;
- adding or changing CI.

## Pull requests

- Work on a branch, one change per pull request.
- `node --test` and `npx tsc --noEmit` pass.
- If you changed how videos look, run `node scripts/stills.ts` and `node scripts/lint.ts` on an example and attach a before-and-after still.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/): `<type>(<optional scope>): <imperative summary>`, at most 72 characters, for example `fix(renderer): keep labels inside the safe area`. The pull request's title follows the same format and describes the whole branch, not its last commit.

By contributing, you agree that your work is released under the project's [MIT licence](LICENSE).
