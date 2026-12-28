# Spec: course pages — one frame (T47) and progress (T48)

Micro spec for the HTML pages of a course. Parent: [curriculum.md](curriculum.md) → "Pages". Intent confirmed with the user 2026-12-22 (interview): "every page of a course feels like one site, and I can see what I've finished, like Coursera".

## Capability map

| Module id | Responsibility | Depends on |
|---|---|---|
| `page-frame` (T47) | One shell for every page: bar, optional sidebar, `<main>`; style isolation; item pages rebuilt inside their course; `index all` | T46 (the bar) |
| `progress` (T48) | What counts as done, "Mark as complete", module and course bars, check marks, kept in `localStorage` | `page-frame` |
| `flags` (T72) | "Something's off here": the learner marks a fault, and copies the flags into the chat | `progress` (its keys) |

Build order: `page-frame` → `progress`. Each is its own branch, review and merge.

## Objective

**Who:** a learner working through a course built by the course skill, opening its pages from `vla-out/<course>/` (served locally or from `file://`).

**Why:** quiz, reading and practice pages have no sidebar, because they're built before their course and only get the bar spliced in afterwards. Page CSS leaks into shared parts: the quiz's bare `button` rule turns the round theme toggle into a pill. A built course keeps stale pages after a code change. And the learner can't see what they've finished.

### `page-frame` (T47)

- Every page comes from one shell, `page()` in `scripts/page.ts`: the bar (T46), an optional sidebar, then `<main>`. A page builder passes only its content, its own CSS and a `frame` (trail and sidebar).
- **Sidebar, on every page inside a module** (module, video, reading, practice, lesson check, module quiz): `<nav class="side" aria-label="Module">` with the module's title (a link to the module page), then each lesson as a heading with its items (kind icon and title), then "Module quiz". The link to this page has `aria-current="page"`, shown by more than colour (weight and background). Only the current module, never the course's module list.
- **No sidebar** on the course page (module cards only), the final quiz, and any page built outside a course (one explainer video, a standalone quiz): those have the bar alone.
- A "Skip to content" link comes first on pages with a sidebar, hidden until focused.
- **Sidebar lessons collapse (T49):** each lesson, and the module quiz, is a `<details open>` whose `summary` is the lesson's title, with a caret before it. Without JavaScript they start open and still collapse.
- **The sidebar looks the same on every page (T50):** a lesson's items are indented under its title, so the two levels read as a hierarchy. The scrollbar's space is always reserved, so opening a lesson never changes the sidebar's width. The chrome also resets `::before`/`::after`, so a page kind's own `summary` marker can't appear in it.
- **The sidebar keeps its place (T49):** moving between pages of one module keeps the sidebar's scroll position and the lessons the learner collapsed, kept per browser tab in `sessionStorage` and keyed by the module. The current item's lesson always opens, and if the current item is out of view it's scrolled into view. A small script right after the sidebar does this before the first paint, allowed by hash like the others; pages without a sidebar don't get it.
- **The glossary (T54)** is a link between the sidebar's progress and its first lesson, on every page of a module that has one ([curriculum.md](curriculum.md) rule 19). `glossary.html` sits beside the module page and has no progress key.
- **The Setup page (T68)** is `setup.html` beside `course.json`, written with the course page ([curriculum.md](curriculum.md) rule 21): the bar alone, a section per tool (`#tool-<id>`), and in it a `<details>` per system in the rule's order, all closed. Each picture links to its full-size file. Its pictures are inlined from `setup/`; when one hasn't been taken yet, `index` says so and leaves the page as it was. The course page's "Start here" links to it, and so does "Before you start" on each practice that names `tools`; a module page links to the tools its practices use.
- Narrow screens (≤ 56rem) put the sidebar below the main column; print hides it. The sidebar stays before `<main>` in the source, so on narrow screens keyboard order (sidebar, then content) differs from what's drawn; the skip link is the way past it. Accepted: moving the sidebar after `<main>` would put it last on wide screens too.
- **Style isolation:** CSS is in three tiers. The chrome (bar, sidebar, frame grid, skip link) is unlayered, so any layered rule loses to it, and it sets every box property it relies on (box-sizing, size, margin, padding, border, radius, background, font, filter). The shell's element defaults (body, `main`, headings, links, focus ring) are in `@layer base`, and each page kind's CSS is in `@layer page`, declared as `@layer base, page;`. The quiz's button rules are scoped to `main button`. Cascade layers are Baseline widely available, so there's no fallback.
- **Rebuilds:** `quizHtml`, `readingHtml` and `practiceHtml` take an optional frame. `module.ts index <course.json> <module-id>` rebuilds each quiz, reading and practice page of the module from its JSON inside the frame (replacing the `withHeader` splice, which is deleted), plus the video pages and the module page. `final` does the same for the final quiz. Readings use the PNGs cached in `figures/` and never re-render: a missing figure is an error that names `reading.ts`.
- **`module.ts index <course.json> all`** rebuilds every page of every built module (all items present), the final quiz if built, and the course page. It skips an unbuilt module with a line naming it. Each module is checked first (quizzes, readings and practices in full, videos their schema) and written only once all its pages are built, so a module that fails is reported and left as it was while the others are still rebuilt; the command then exits 1. A missing or broken final `quiz.json` is reported the same way. `all` and `final` are reserved: `validate-course.ts` rejects a module with either id.

### `progress` (T48)

- **Done**, per item kind:
  - video: playback reaches 90% of its length (skipping ahead counts) or the end;
  - reading and practice: the learner presses "Mark as complete" at the end of the page (pressing it again undoes it, `aria-pressed`);
  - quiz (lesson check, module quiz, final): submitted with a score at or above `MASTERY` (0.8, `quiz-mark.ts`). A lower score never un-marks an earlier pass.
- **Bars** count items, not minutes:
  - **module bar:** at the top of the sidebar, "N of M items done", over the module's items (videos, readings, practices, checks, module quiz);
  - **course bar:** on the course page only, in its header, over every item of every built module plus the final quiz if built. Each module card also shows its own "N of M" count.
  - Each bar is a `<progress>` element with a visible text label.
- **Check marks:** a done item gets a check icon and the hidden text "Completed" in the sidebar and in the module page's rows.
- **Storage:** `localStorage`, one key per done item: `vla-done:<course title>:<module id>/<item id>` (`vla-done:<course title>:final` for the final quiz), value `1`. Kept per browser. No syncing, export or reset.
- **Without JavaScript**, or with storage blocked: the bars, check marks and "Mark as complete" buttons stay `hidden`, and the pages work as before.
- One shared script in `page.ts` (`PROGRESS_SCRIPT`), allowed by hash under the CSP like the theme script. It reads the item keys from `data-done` attributes the frame writes, so page builders pass no logic. The quiz page and the video page each tell it "this item is done" through one small call, `document.vlaDone()`: the frame names the page's own item on `<main data-item>`, so the call takes no key. Readings and practices gain this script, a change to reading.md and practice.md ("no JavaScript but the toggle").

### `flags` (T72)

A learner who notices a fault can say so in two presses, without leaving the page. Why: [curriculum.md](curriculum.md) → "Learning from faults".

- **The button:** "Something's off here", fixed at the bottom right of every item page (video, reading, practice, check, module quiz, final quiz), so that pressing it never scrolls away from the fault. On narrow screens it shows only its icon, with the same name for screen readers. Pages that are no item don't have it.
- **Where:** pressing it notes the place at that moment. On a video page that's the current time, and the video pauses; it plays on when the dialog closes. On other pages it's the last heading or question whose top is in the upper half of the window, or above it.
- **The dialog** is a native modal `<dialog>`: the place, a text area for an optional note (at most 300 characters, focused first; Shift+Enter starts a new line), **Save flag** (or Enter), and an ✕ named "Close" in the top right corner (or Escape). Saving closes it, and the button shows the number of flags in this module.
- **The list**, in the same dialog: every flag in this module, by item in the sidebar's order, each with a red **Delete** and a bin icon, then **Copy flags**. So the learner can copy without taking a quiz.
- **The copied text** is one line a flag, the item named by its module and item id. A line break in a note becomes a space, so a note can't pass for another line:

  ```
  Something's off (2):
  - building-images/overview "The overview" at 1:23: the arrow points the wrong way
  - building-images/quiz "Quiz: building images" at "3. What happens when…"
  ```
- **Copy results** on any quiz page adds the same text after the results, when there are flags. The final quiz belongs to no module, so it has only its own.
- **Storage:** `localStorage`, one key per item, `vla-flags:<course title>:<module id>/<item id>`: the item's progress key with another prefix. The value is a JSON list of `{ "at", "note" }`; anything else in it is ignored. With storage blocked or without JavaScript, the button stays hidden.
- **The note is untrusted text:** it goes into the page with `textContent` only, never as HTML.
- `scripts/flags.ts` (the text, tested) and `scripts/flags-page.ts` (the page's behaviour), inlined like the quiz's scripts and allowed by hash under the same CSP.
- **Known limit:** a browser that keeps a separate store for each local file (Open question 1) shows and copies only the flags made on that page.

## Tech stack

Node ≥ 22.18 running `.ts` directly (ADR 0003): plain TypeScript template functions, no JSX, no React, no new dependencies. Phosphor icons through `@iconify-json/ph` (already a dependency). Pages are single offline HTML files: font as `data:`, inline style and scripts allowed by SHA-256 hash in a CSP `<meta>`.

## Commands

```bash
node --test                                              # all tests
npx tsc --noEmit                                         # type check
node scripts/module.ts index <course.json> <module-id>   # one module's pages, then the course page
node scripts/module.ts index <course.json> final         # the final quiz page, then the course page
node scripts/module.ts index <course.json> all           # every page of the course (T47)
node scripts/quiz.ts <quiz.json>                         # a standalone quiz page (bar only)
node scripts/reading.ts <reading.json>                   # a standalone reading page; renders figures into figures/
node scripts/practice.ts <practice.json>                 # a standalone practice page
```

To try it in a browser: the `vla-out` server in `.claude/launch.json` (port 8765, no-cache).

## Project structure

```
scripts/page.ts        → the shell: colours, font, CSP, bar, frame, sidebar, chrome CSS, theme and progress scripts
scripts/module.ts      → course, module and video pages; the course's sidebar data; `index` incl. `all`
scripts/quiz.ts        → quizHtml(quiz, frame?)          (+ quiz-page.ts reports a pass, T48)
scripts/reading.ts     → readingHtml(reading, figures, frame?); renderFigures(..., { cachedOnly })
scripts/practice.ts    → practiceHtml(practice, frame?)
test/pages.test.ts     → the shared-frame and style-isolation tests (new)
test/*.test.ts         → existing page tests, updated
claude/specs/pages.md  → this spec
```

## Code style

Page builders pass content and data; the shell owns the markup of shared parts:

```ts
// scripts/page.ts
export type SideLink = { label: string; href: string; icon?: string; current?: boolean; done?: string };
export type Frame = { trail?: Crumb[]; side?: { label: string; groups: { title: string; links: SideLink[] }[] } };

// scripts/quiz.ts
export const quizHtml = (quiz: Quiz, frame?: Frame) => page({ title, css: CSS, script, frame, body: `<h1>…` });
```

Conventions: CLAUDE.md (kebab-case ids, `.ts` imports, `import type`, no `enum`). Markup is escaped with `escapeHtml` at the point it's built. Page CSS never styles a bare element that the chrome also uses (`button`, `nav`, `ol`, `h2`) without a scope.

## Testing strategy

`node:test`, in `test/`. No browser in tests: they check the generated HTML and CSS text.

- **Shared frame (T47):** build one page of each kind with a frame: module, video, quiz, reading and practice in the same module. Check that their `<header class="site">` and `<nav class="side">` markup is identical except for `aria-current`. The course page and the final quiz have the bar and no sidebar; a page built without a frame has neither a sidebar nor a skip link.
- **Isolation (T47):** the toggle's rules (`.theme`) sit outside every `@layer` block, and every page kind's CSS sits inside `@layer page`. No rule in the quiz CSS has a selector that matches `button.theme` outside `main` (no bare `button`).
- **Rebuild (T47):** `readingHtml` with a frame. `renderFigures(..., { cachedOnly: true })` throws on a missing figure and returns cached ones.
- **Progress (T48):** every sidebar link and module row carries a `data-done` key in the `vla-done:<course>:<module>/<item>` form. The bars are `<progress>` elements, `hidden` without the script. The CSP holds the progress script's hash. Reading and practice pages have the "Mark as complete" button. The quiz page reports a pass only at or above `MASTERY` (a pure function, tested).
- **Flags (T72):** the text for every kind of place, notes with line breaks, broken stored values; the button and dialog on item pages only; the script's hash in the CSP. The dialog itself is tried in a real browser.
- Existing page tests are updated (the `withHeader` test goes).
- **By hand:** rebuild `vla-out/ai-engineering-depth/` with `index all`. In the browser pane, at desktop and phone widths, in light and dark, check a course, module, video, quiz, reading and practice page: the same bar and sidebar, and the toggle a 44px circle. For T48, also mark items done and watch the bars and check marks update across pages.

## Boundaries

- **Always:** spec before code; work on the task's branch; `node --test` and `npx tsc --noEmit` before calling a task done; keep pages offline single files under the hash CSP; follow the modern-web-guidance guides retrieved for this work (CSS cascade, navbar `aria-current`, accessibility focus and skip links, CSS layout).
- **Ask first:** any dependency (a JSX transform or React included); counting progress by minutes; unlocking items in order; anything that sends progress off the machine.
- **Never:** commit `vla-out/` or anything with personal data; use `'unsafe-inline'` in the CSP; let a page's CSS restyle the bar, sidebar or toggle; re-render reading figures during `index`; commit without the user asking.

## Success criteria

- [x] T47: on a rebuilt `ai-engineering-depth`, every page inside a module has the same bar and module sidebar; the course page and final quiz have the bar alone.
- [x] T47: the theme toggle measures 44×44px with a 50% radius on every page kind (checked in the browser).
- [x] T47: `node scripts/module.ts index <course.json> all` rebuilds the whole course and renders no figure.
- [x] T48: after finishing a video, marking a reading complete and passing a check, the module bar reads "3 of N" on every page of that module, the course page's bar and card count agree, and the three items show check marks. A reload keeps them.
- [x] T48: with JavaScript off, no bar, check or button shows, and nothing else changes.
- [x] Both: `node --test` and `npx tsc --noEmit` pass.

## Assumptions (correct any of these before T47 starts)

1. The final quiz has no sidebar: it belongs to no module, and the course page lists the modules.
2. The sidebar's top line is the module's title, linking to the module page and marked current there; there's no separate "Overview" entry.
3. Progress is keyed by course title, so two courses with the same title would share progress, and renaming a course resets it.

## Open questions

1. Does `localStorage` hold across pages opened from `file://` in every browser? Chrome shares one store for all `file://` pages. Other browsers need checking by hand in T48; if one keeps a store per file, progress there works only when the course is served (as in the preview server).
   Still open after T48-5: the browser pane opens local files under an opaque origin, one page at a time, so it can't test this. Try a built course opened from disk in Chrome, Firefox and Safari: mark an item done on one page, open another, and check the module bar counts it.
