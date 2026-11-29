# ADR 0002: One root package.json, installed automatically by Claude Code

- **Status:** Accepted
- **Date:** 2026-11-29

## Context

The renderer needs Remotion, which takes about 300 MB of `node_modules` plus a headless Chrome. The question is where those live once the plugin is installed from a marketplace. Facts from the [plugins reference](https://code.claude.com/docs/en/plugins-reference) and the [plugin loading docs](https://code.claude.com/docs/en/plugins/loading), read 2026-11-29:

- **Installed plugins live in versioned folders.** The path is `~/.claude/plugins/cache/<marketplace>/<plugin>/<version>/`, and `${CLAUDE_PLUGIN_ROOT}` points there. Old versions are removed about 14 days after an update.
- **Claude Code runs `npm install` itself** when the plugin root has `package.json` plus a lockfile (`package-lock.json`). This happens on install, on update, and at session start if the plugin isn't cached yet. The limits are: exact versions only, `--ignore-scripts`, a 60 s timeout, and it can't be turned off.
- **There is a persistent data folder.** `${CLAUDE_PLUGIN_DATA}` (`~/.claude/plugins/data/<id>/`) survives updates and is deleted on uninstall.
- **Paths in skill files are filled in as text.** `${CLAUDE_PLUGIN_ROOT}` written in a SKILL.md body is replaced with the real path when the skill loads. It is *not* set as an environment variable in commands Claude runs through Bash.
- **Local development loads in place.** `--plugin-dir` loads the plugin directly from your checkout with no copy and no automatic install.

Measured locally, 2026-11-29: a cold `npm install --ignore-scripts` of `remotion`, `@remotion/cli`, `@remotion/renderer` and `@remotion/captions` (all 4.0.547), plus react 19 and zod, took **37 s** and used **299 MB**. esbuild worked without its install script. Remotion downloads Chrome on first render into `node_modules/.remotion`.

## Decision

- **One `package.json` and `package-lock.json` at the repo root, with exact versions.** There is no separate `renderer/package.json`. Claude Code's automatic install then handles setup for marketplace users with no code from us.
- **What rendering needs goes in `dependencies`; tooling goes in `devDependencies`.** Rendering needs `remotion`, `@remotion/cli`, `react`, `react-dom` and `zod`. Tooling is `typescript` and the `@types/*` packages. If the automatic install skips `devDependencies`, users lose nothing they need.
- **`"allowScripts": {"esbuild": false}`**, copied from Remotion's own 4.0.547 template. npm 12 blocks install scripts unless they're listed, and esbuild works without its script, so denying it explicitly just silences the warning.
- **`SKILL.md` starts with a short preflight:**
  - `test -d ${CLAUDE_PLUGIN_ROOT}/node_modules/remotion || npm ci --prefix ${CLAUDE_PLUGIN_ROOT}` covers an automatic install that timed out, and local `--plugin-dir` use.
  - Then `npx remotion browser ensure` (confirmed in T1) downloads Chrome before the first render.
- **Render commands run from the plugin root.** `remotion.config.ts` sets the entry point (`renderer/index.ts`), and the CLI only reads that file from the folder it runs in. The skill therefore runs `cd ${CLAUDE_PLUGIN_ROOT} && npx remotion render Lesson <abs out> --props=<abs json> --public-dir=<abs dir>`.
- **Output goes to the user's working directory**, in `./vla-out/<slug>/`, never inside the plugin folder. The render reads that folder as its public folder (`--public-dir`; the flag was accepted in T1).

## Consequences

- No setup code to write or maintain. Each plugin version reinstalls its own dependencies and re-downloads Chrome. That costs about a minute once per version, which is acceptable.
- **Measured in T1:** Chrome (`chrome-headless-shell`) adds **243 MB** in `node_modules/.remotion`. The first render of the 3.5 s hello video, Chrome download included, took 16 s.
- 37 s is close enough to the 60 s limit that a slow network will hit it. The preflight line catches that case.
- **Upgrade path:** if installs per version become painful, install into `${CLAUDE_PLUGIN_DATA}` instead, keyed by a hash of the lockfile. That way it survives updates.
- Remotion's licence is not OSI-approved. Users install it through this plugin, so the README must say so (see `CLAUDE.md`).
