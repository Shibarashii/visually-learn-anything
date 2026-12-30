# Code frames in videos: a terminal and an editor (micro spec)

**Status:** **APPROVED** · 2026-12-29 by the user, with the storyboard schema change. Built in T76–T77. Orientation, one-line commands and `marks` added the same day, also approved (T78–T79). Extends [code-frames.md](code-frames.md), whose rules 1–6 apply here too.

## Objective

A learner flagged the containers course: commands and code in a video should look like the terminal and editor they know. Today a command, its output and a file are all the same small rounded box (a `text` shape), each floating on its own.

Two looks, matching the pages: a **terminal** that keeps its history as beats go on, and an **editor** with a file-name tab. Familiarity is the reason, a user decision; we don't claim it improves learning (see code-frames.md, "Design foundations").

## Format

No new primitive. One new shape, `terminal`, and three optional fields on the existing `text` shape: `in`, `file` and `lang`.

```json
{ "id": "terminal", "shapes": [{ "shape": "terminal", "x": 20, "y": 60, "width": 820, "rows": 16, "size": 30 }] }
{ "id": "command", "shapes": [{ "shape": "text", "in": "terminal", "text": "$ docker run hello-world" }] }
{ "id": "message", "shapes": [{ "shape": "text", "in": "terminal", "text": "Hello from Docker!\n..." }] }
{ "id": "compose", "shapes": [{ "shape": "text", "x": 20, "y": 120, "file": "compose.yaml", "numbers": true, "text": "services:\n  web:" }] }
```

- **`terminal`**: the panel, a fixed size from the start so the drawing beside it never moves.
- **`in`**: this text is an entry in that terminal. It needs no `x`, `y` or `size`. Each entry stays a part with its own id, so `show`, `hide`, `highlight`, `steps` and a later scene's `drawing.from` work on it as they do now.
- **`marks`** on an entry names pieces of it, `{ "publish": "-p 8080:80" }`. A beat highlights one by its name, and the piece gets the band and a blue underline inside the whole command. Each must be in the entry exactly once, and its name can't be another part's.
- **`file`** or **`lang`**: the editor frame, coloured by language, with the same names and languages as on pages (`renderer/src/code.ts`). At most one of them, and not with `in` or `plain`. To point at a line, use `run`, as in any code panel. `numbers` counts from 1, so use it only when the panel shows the file from its first line.

An entry's `$ ` lines are commands and its other lines are output. A command ending in `\` goes on to the next line, even when that line is the next entry's.

## Behaviour

1. **History.** Entries stack in the order they're shown. A new one lands under the last. Two shown together go in the order of the parts list.
2. **Full.** When the next entry doesn't fit, the oldest rows slide out at the top, as in a real terminal. An entry taller than the panel is an error.
3. **`hide`** removes an entry and closes the gap. Hiding all of them is `clear`.
4. **Highlight.** An entry must be fully in view when it's lit; the validator fails one that has slid out. It gets the code band across the panel and a blue bar at its left edge, not a halo. Lighting one row means giving it its own entry (the `Exited (0)` row).
5. **Fading.** The terminal stays at full strength while any entry in it is lit, so the history stays readable. Otherwise it fades like any part.
6. **Colour.** Commands are bold in the text colour, `$` and output in `textDim` (4.5:1). A lit entry's output turns full text colour. Output is never syntax-tinted: today "from" in "Hello from Docker" is purple.
7. **No typing animation.** An entry appears whole, as the narration says it.

## Sharing the frame

The canvas is 1600×880. The writer picks the orientation by the longest command, the most rows on screen at once and the picture's shape:

| Terminal | Size at 30px | Best for |
|---|---|---|
| **Across the bottom** (the first choice) | 1560 wide, 5 rows: 84 characters a line | Commands with options, short output, a wide picture above it (520 high) |
| **On the left** | 820 wide, 16 rows: 43 characters a line | Long output or a long history, a tall picture (about 700 wide) |

It stays in one place through a video unless a scene really needs the other. An editor for a short file needs about 580.

## One command, one line

Splitting a command to fit a narrow panel, or to explain it, hides that it's one command. It goes on one line if it fits, in a wider panel or smaller text if need be. Only a command too long for that is split, as people type it: `\` at each line's end, one option per line. The validator notes a split command that would fit its panel on one line, at 24px or more. `marks` light its options one at a time.

## Output matches the real terminal

A learner flagged `docker ps` shown as `IMAGE   STATUS   ...`, when it prints seven columns: they compare the video with their own terminal. So the first time a command's output is shown, its real lines are shown if they fit, and the narration says which part matters. Output that's too long, or shown again, is cut, with `...` everywhere something is missing, and the narration says it's shortened the first time. This rests on one learner's flag and judgement, not on a study; there's no validator check.

## What you're told to type is on screen

Added 2026-12-30 (T92), from the containers course's fault log. When the narration tells the learner to type a command or option ("you run docker compose down", "then add dash A"), that beat shows it. The validator adds a `[typed]` **note** when it doesn't, in illustration scenes only, since a question or quiz may name a command without showing it.

- It looks only after "run", "type", "use" or "add" in the same clause, and not after "don't", "not" or "never". Naming a command in passing ("the same steps as with docker build") isn't an instruction.
- "dash A" is `-a` (or part of `-la`), "dash dash build" is `--build`. A command is a tool the video's terminals run with a subcommand (`docker`), plus the word after it, or two after `docker compose`.
- Any text or label shown at some point in the beat counts, so a command that arrives on a later step passes.

Tried on module 4's 16 videos as they were before review: 4 notes, all real, covering 3 logged faults, 2 of them among the 36 of type `mismatch`. On finished videos: none in module 4 and 1 in 112 others. Noting every command, option or file the narration names was tried first and dropped: on the finished videos its false alarms far outnumbered what it found. The other `mismatch` faults are about drawings, files or meaning, so they stay with the critic.

## Limits

| Limit | Here |
|---|---|
| 12 words on screen | Terminal and editor text isn't counted, as verbatim code isn't today |
| Rows | A terminal has 4–16 rows, an editor at most 16 lines |
| Text size | 24px at least, 30 by default |
| Line length | Every line must fit its panel. No wrapping: an error names the line and how many characters fit |
| Highlight | A **note** when a lit entry in a terminal is over 5 rows: it's more than one focus |
| Timing | Unchanged: entries are parts, so the show, highlight and settle checks apply |

Lint measures the terminal as one code panel, so nothing may straddle it, and measures entries only for the highlight.

## Existing videos

They render as before: with no `terminal` shape and no `in`, `file` or `lang`, nothing changes. A test compares an old storyboard's drawing before and after. A video gets the new look only when someone edits its storyboard and renders again. Its narration doesn't change, so its saved audio is reused at no cost.

## Tasks

1. **T76: The frames.** Schema, layout, drawing, validator, lint, tests, and the hello-world scene rendered from a copy.
2. **T77: The video skill.** `SKILL.md` says when to use each frame, with a `[code]` note in `validate.ts` for a `text` shape starting with `$ ` that is outside a terminal.

`scripts/kit.ts` lists kit things only, so `references/kit.md` doesn't change.

## Left out

- A whole IDE window with a file list, as on pages.
- The full-screen `code` primitive keeps its look. Adding `file` to it is a small follow-up if this look works.
- Typing, a blinking cursor and scrollbars: decoration.
