# Code frames: code that looks like where it lives (micro spec)

**Status:** **APPROVED** · 2026-12-23 by the user, including the new fields. Built in T62–T63. Extends [reading.md](reading.md), [practice.md](practice.md) and [coding-practice.md](coding-practice.md); page shell: [pages.md](pages.md). It adds optional fields to `reading.json` and `practice.json`, approved with this spec. Videos and `storyboard.json` don't change.

## Objective

**Who:** a learner reading code in a course's readings and practices, who then works in their own editor and terminal.

**What:** code blocks on pages get one of three looks:

| Look | For | What it shows |
|---|---|---|
| **Editor** | Code or data: a file, a request body | A tab with the file's name (or the language's), coloured code, and line numbers when they're known |
| **Terminal** | Commands, with their output if useful | A "Terminal" bar, a `$` before each command, output in a quieter colour |
| **Plain** | A prompt in plain English, a formula, a text diagram | Today's box, unchanged |

**Why:** today every block is the same grey box. The user wants learners to recognise what they'll see in an IDE, and code that is easier to read (2026-12-23). The two frames also answer a beginner's question that the grey box doesn't: do I put this in a file, or type it and run it?

**In scope:** readings and practices, the format fields, colouring, light and dark, print, the validators and the skill's instructions.

**Out of scope for the first version:**
- videos. They come next, with the same look: see [video-code-frames.md](video-code-frames.md) (T76);
- quizzes, which have no code blocks;
- a whole IDE window with a file list (see Open questions);
- a copy button, folding, or anything else that needs JavaScript;
- a highlighter library.

## Design foundations

✅ = full text read; ◻ = abstract or search summary only. Checked 2026-12-23.

| Source | What we take from it |
|---|---|
| ◻ Hannebauer, C., Hesenius, M., & Gruhn, V. (2018). Does syntax highlighting help programming novices? *Empirical Software Engineering, 23*, 2795–2828. doi:10.1007/s10664-017-9579-0. Summary read | A controlled experiment with 390 undergraduates in a first Java course found no evidence that colouring helps novices understand code. The authors say their choice of tasks may limit this. **So we don't claim that colour improves learning** |
| ◻ Sarkar, A. (2015). The impact of syntax colouring on program comprehension. *PPIG 2015*. <https://www.ppig.org/papers/2015-ppig-26th-sarkar1/>. Abstract read | 10 people, with eye tracking: colouring made tasks faster, less so with more experience. A very small study, but it points towards easier reading |
| Signaling, and leaving out decoration (SPEC, "Design foundations") | Every part of a frame must tell the learner something. No fake menus or window buttons |
| WCAG 2.2, SC 1.4.1 and 1.4.3 (SPEC) | Colour is never the only cue, and text keeps 4.5:1 |

The case for colour is therefore familiarity, matching the videos (which already colour code), and probably quicker scanning. It is a user decision, not a research finding.

## Rules

1. **The frame says where the text lives.** Editor for a file or data, terminal for something typed and run, plain for everything else.
2. **Only parts that mean something.** No window buttons, menus, status bars or activity icons. Nothing looks clickable that isn't.
3. **No product's look.** Neutral shapes in our own colours, not a copy of VS Code or PyCharm, and no product or language logos.
4. **Never colour plain English.** Colour needs a known language. An unknown one gets the frame with no colours, because wrong colours are worse than none.
5. **Copying gives only the code.** The `$` and the line numbers can't be selected.
6. **Line numbers are real or absent.** They show only when the author gives the first line's number in that file.
7. **Nothing changes by itself.** A block with no new field looks exactly as it does today, so existing readings stay correct until someone labels them.

## Format

The same optional fields go on a reading's `code` block and on a practice's `setup` steps and `solution`s. They are defined once, in `renderer/src/code.ts`, and used by both formats.

```json
{ "code": "def forget_old(self, now):\n    self.times = []", "file": "limiter.py", "line": 9 }
{ "code": "{ \"model\": \"claude-opus-5-6\", \"max_tokens\": 1024 }", "lang": "json" }
{ "code": "$ python3 -m unittest test_step_2\nRan 2 tests in 0.000s\n\nOK", "terminal": true }
{ "code": "You answer questions for an online store. Keep replies short." }
```

- **`file`**: the file's name or path. Editor frame. The language comes from its ending (`.py`) or its name (`Dockerfile`).
- **`line`**: the number of the first line shown. Only with `file`.
- **`lang`**: for code or data that isn't in a file. Editor frame, with the language's name on the tab.
- **`terminal`**: `true` for a terminal frame.
- A block has at most one of `file`, `lang` and `terminal`.

**Terminal text.** If any line starts with `$ `, those lines are commands and the rest is output. If none does, every line is a command, except blank lines and comments (`#`). A command ending in `\` continues on the next line, which gets no `$`. The page draws the `$` itself, so it's never copied.

**Coding practices** need less labelling. `project.run`, `project.test` and each step's `test` are always commands, so they get the terminal frame automatically. A solution's code comes from a file, so there `file` is **required**, and the validator looks for the code in that file instead of in any file in `solution/`. No `line` on a solution: the learner's own file will have different numbers.

**Languages in the first version:** Python, JavaScript and TypeScript, JSON, YAML, Dockerfile, Go and Rust. These cover the existing readings and the languages a coding practice can use.

## Colouring

`tokenize` in `renderer/src/syntax.ts` already colours code in videos. It gains an optional language: `tokenize(line, lang?)`. Without one it behaves exactly as today, so videos don't change. *(Since T80 a video's box with no language isn't coloured at all; only the `code` primitive still guesses.)*

With a language it also knows:
- **names** in JSON and YAML (`"model":`, `replicas:`), a new token kind, `key`;
- Dockerfile instructions (`FROM`, `RUN`, `COPY`);
- which comment marks the language uses, so `//` in a YAML address and `#` in JavaScript aren't treated as comments.

With a language it reads the whole block, so a comment or string running over several lines is coloured on all of them. It isn't a full parser: a template literal inside another, a quote inside a JavaScript regex, and text in a YAML `|` block can still be coloured wrongly. Accepted: these are rare in snippets, and a real highlighter would be a new dependency.

Colours on the page (`scripts/page.ts`), light and dark. Every pair is at least 4.5:1 on the frame's background:

| Kind | Light | Dark |
|---|---|---|
| Keyword | `#8430ce` | `#d7aefb` |
| String | `#137333` | `#81c995` |
| Number | `#a75400` | `#fcad70` |
| Name (`key`) | `#00796b` | `#78d9ec` |
| Comment, output, line number, `$` | `textDim` | `textDim` |

The light ones are the videos' colours. None is blue, which stays for links.

## The page

One function in `scripts/page.ts`, `codeBlock(code, frame)`, draws all three looks. Its CSS lives there too, replacing the `pre` rules that reading and practice each have now.

```html
<figure class="code">
  <figcaption>limiter.py</figcaption>
  <pre><code><span class="ln" data-n="9"></span><span class="tk-keyword">def</span> forget_old(self, now):</code></pre>
</figure>
```

- **`figcaption`** holds the file name, the language or "Terminal", with a small file or terminal icon that screen readers skip. The caption is real text, so the frame's meaning never depends on its look.
- **Line numbers and `$`** are drawn with CSS from `data-n` or a class, so they aren't selected or copied. The alternative text for them is empty.
- **Long lines** scroll inside the frame, as now; the caption stays put. No sideways scrolling of the page at phone width.
- **Print:** black text, thin borders, captions kept.
- **No JavaScript,** and everything is escaped before the colour spans are added.

## Validation

Both validators call one shared check, which fails on:
- more than one of `file`, `lang` and `terminal`;
- `line` without `file`, or a `line` that isn't a whole number from 1;
- a `lang` that isn't on the list (a `file` with an unknown ending is fine: a frame, no colours);
- `terminal` text with no command in it;
- in a coding practice, a solution with code but no `file`, or whose code isn't in `solution/<file>`.

`module.ts check` also **notes**, without failing, each code block with no field, so the author decides whether it's really plain text.

## Commands

No new ones. The existing `validate-reading.ts`, `validate-practice.ts`, `reading.ts`, `practice.ts` and `module.ts` pick this up. `node --test` and `npx tsc --noEmit` check it.

## Project structure

```text
renderer/src/code.ts          new: the shared fields and the language list
renderer/src/reading.ts       code block gains them
renderer/src/practice.ts      setup and solution gain them
renderer/src/syntax.ts        tokenize(line, lang?)
scripts/page.ts               codeBlock(), its CSS and the dark colours
scripts/reading.ts            uses codeBlock
scripts/practice.ts           uses codeBlock; commands become terminals
scripts/validate-*.ts         reading and practice: the shared check
scripts/module.ts             the note
test/code.test.ts             new; plus cases in the reading and practice tests
examples/                     dns and rate-limiter labelled
skills/visually-learn-course/SKILL.md, CLAUDE.md   when to use each look
```

No new dependency.

## Code style

As the rest of `scripts/`: small pure functions returning strings, tested without a browser.

```ts
const spans = (line: string, lang?: Lang) => tokenize(line, lang)
  .map((t) => (t.kind === "plain" ? esc(t.text) : `<span class="tk-${t.kind}">${esc(t.text)}</span>`))
  .join("");
```

## Testing strategy

- **Colouring:** each language has a line whose tokens are checked. Joining the tokens always gives back the original line. Without a language, the output for the existing test lines is unchanged.
- **Frames:** the visible text of a framed block, with tags removed, is exactly the code without `$ ` marks. `<script>` inside code stays text. A block with no field gives the same HTML as today.
- **Terminal:** with `$` lines, without them, comments, and a `\` continuation.
- **Validators:** one failing case per check above.
- **Contrast:** every colour in both themes, in the existing contrast test.
- **By hand:** a reading and the rate limiter practice in the browser, at desktop and phone width, light and dark, and in print preview. Copy a command and a snippet, and paste them.

## Boundaries

- **Always:** escape code before adding markup; keep unlabelled blocks as they are; keep 4.5:1.
- **Ask first:** changing `storyboard.json` for the videos; a highlighter dependency; any new script on the page.
- **Never:** guess a language from the code; show a line number that isn't real; copy a product's logo or theme; edit a finished course without being asked.

## Success criteria

1. In the rate limiter practice, every command is in a terminal and every solution is in an editor tab with its file name.
2. A Python, JSON, YAML and Dockerfile block each show correct colours in light and dark.
3. A plain-English prompt containing "for", "in" and "from" has no coloured words.
4. Copying from a frame gives text that can be pasted and run, with no `$` or line numbers.
5. Existing readings and practices validate, and their unlabelled code blocks look the same.
6. `node --test` and `npx tsc --noEmit` pass.

## Build order

1. **T62: Frames and colouring.** Shared fields, `tokenize` with a language, `codeBlock`, validators, readings and practices, the two examples.
2. **T63: The skill.** When to use each look, and the note in `module.ts check`.

Videos follow as their own spec change once the page look is approved.

## Open questions

1. **A whole IDE window.** It could help once, in a coding practice's "Before you start", to show the files the learner will see. Recommended: leave it out now, and add it if learners get lost in the folder.
2. **Existing courses.** Their readings stay as they are until labelled. Recommended: label one real course after T63, as the test of whether this reads better.
