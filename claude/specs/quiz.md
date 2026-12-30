# Quiz: a self-marking page for retrieval practice (micro spec, T28a)

**Status:** **APPROVED** · 2026-12-03. Built in T28b. Macro spec: [curriculum.md](curriculum.md) (rules 4, 8–10, 12). Decision: [ADR 0013](../adr/0013-course-and-quiz-files.md).

## Overview

A quiz is one item in a module. It comes last and checks the module's objectives. It's a single HTML page made from a `quiz.json` file. The learner answers every question and presses **Submit**. The page then marks each answer, explains every option with its sources, and shows a score for each objective. If an objective scores low, the page links back to the items that teach it. The page needs no server or network, and nothing leaves the browser.

The same `quiz.json` format is used in three places:

| Where | Who marks it | Feedback |
|---|---|---|
| **Module quiz** (this spec's main case) | The page, in the browser | Every option explained after Submit |
| **Pre-quiz** before a course (curriculum rule 6–7) | Claude, in chat | Score only. The course teaches the answers (pretesting) |
| **Course final quiz** (later, T28g) | The page | As for a module quiz |

**In scope:** four question types code can mark, per-option feedback, a score per objective with links back, retry, a copy-results button, accessibility, and an offline page.
**Out of scope:** free-text answers, partial credit, negative marking, timers, question banks with random variants, images in questions, and saving progress.

## Design foundations

The curriculum spec's sources apply, as do SPEC's Yang et al. (2021) on quizzing and Wisniewski et al. (2020) on feedback. These are new. The legend is the same as before: ◻ = citation confirmed but the full text not read. All were checked on 2026-12-03.

| Source | What we take from it |
|---|---|
| ◻ Haladyna, T. M., Downing, S. M., & Rodriguez, M. C. (2002). A review of multiple-choice item-writing guidelines for classroom assessment. *Applied Measurement in Education, 15*(3), 309–333. doi:10.1207/S15324818AME1503_5. Read via abstract and summaries | A taxonomy of 31 item-writing guidelines, checked against 27 textbooks and 27 studies since 1990. It covers content, format, style, the stem and the options. So the skill writes questions by these rules, and the validator checks the ones code can see |
| ◻ Rodriguez, M. C. (2005). Three options are optimal for multiple-choice items: A meta-analysis of 80 years of research. *Educational Measurement: Issues and Practice, 24*(2), 3–13. doi:10.1111/j.1745-3992.2005.00006.x. Read via summaries | Going from four or five options down to three changed difficulty, discrimination and reliability very little, provided the weakest distractors were removed (not random ones). So a single-choice question has **three options by default**: two plausible distractors beat three weak ones |
| ◻ Van der Kleij, F. M., Feskens, R. C. W., & Eggen, T. J. H. M. (2015). Effects of feedback in a computer-based learning environment on students' learning outcomes: A meta-analysis. *Review of Educational Research, 85*(4), 475–511. doi:10.3102/0034654314564881. Read via abstract and summaries | 40 studies, 70 effect sizes: feedback that explains, *elaborated feedback*, helped more than only saying right or wrong, or only giving the correct answer. Immediate feedback suited lower-order outcomes and delayed feedback suited higher-order ones. So every option carries a `why`, and marking happens on Submit for the whole quiz, between the two timings |
| ◻ Kulik, C.-L. C., Kulik, J. A., & Bangert-Drowns, R. L. (1990). Effectiveness of mastery learning programs: A meta-analysis. *Review of Educational Research, 60*(2), 265–299. doi:10.3102/00346543060002265. Abstract read | 108 controlled evaluations: mastery programs (test, then correct whatever falls short of a set level before moving on) raised exam performance. So the page sends the learner back to an objective's items when its score falls below a mastery level |

## Rules

1. **Each question checks one objective**, at that objective's level (curriculum rule 4; Anderson & Krathwohl). For an "explain" objective, the question asks the learner to predict or choose *why*. It doesn't ask them to recall a definition or the video's wording.
2. **Write items by the guidelines** (Haladyna et al.). The skill follows these:
   - The stem asks one clear question, and could be answered without seeing the options.
   - Distractors come from real misconceptions about the topic, not jokes or obviously wrong answers.
   - Options are alike in length and grammar, so the right one doesn't stand out.
   - Stems avoid negatives ("Which is NOT…"). Options never use "all of the above" or "none of the above".
   - Options avoid specific determiners (always, never, completely, absolutely): they mark an option as wrong.
   - The validator checks the last three, the option counts, and two length cues: a right option at least **1.25× (default)** longer than every wrong one, and a quiz whose right option is the longest in more than **half (default)** of its choice questions (chance is a third with three options). The model critic judges the rest (curriculum rule 14; Moore et al.).
3. **Three options by default** for single choice (Rodriguez). Use four or five only when there are that many plausible distractors. Multiple choice has 3–6 options.
4. **Every option explains itself** (Van der Kleij et al.; Wisniewski et al.).
   - Each option's `why` says why it's right or wrong.
   - `number` and `exact` questions have one `why` explaining the answer.
   - Every `why` that states a fact cites a source (curriculum rule 12).
5. **Mark on Submit, all at once** (Van der Kleij et al., timing). Answers aren't revealed one at a time while the learner is answering.
6. **Send the learner back below mastery** (Kulik et al.). When an objective scores below **80% (default)**, the summary names it and links to the items that teach it. Retry is always offered.
7. **Retry reshuffles** question order and option order, so a second attempt is recall, not position memory. The page also suggests coming back later for a spaced retry (Cepeda et al., curriculum).
8. **Size:** 5–10 questions per module quiz (curriculum default). The validator's hard limits are 3–15.

## Question types and marking

Marking is one plain TypeScript function, `mark(quiz, answers)`, used by the page and by the tests.

| Type | Learner gives | Correct when |
|---|---|---|
| `single` | one option (radio buttons) | it is the one `correct` option |
| `multiple` | any options (checkboxes) | exactly the `correct` set, all-or-nothing (no partial credit) |
| `number` | a number (text field, `inputmode="decimal"`) | within `tolerance` of `answer`. Spaces and thousands commas are ignored; `.` is the decimal point (English only, as SPEC) |
| `exact` | a short answer, at most 5 words | equal to one of `accept` after normalising: Unicode NFKC, trim, lower-case, collapse spaces |

An unanswered question counts as wrong. Submit names the unanswered questions but still lets the learner submit.

## Format (by example)

This replaces the curriculum spec's `quiz.json` sketch: a quiz is now **self-contained**. It carries its own objectives and sources, so a page works on its own, and a module run copies them in from `course.json`.

```json
{
  "title": "One request, end to end",
  "objectives": [
    {
      "id": "m1-a",
      "text": "Describe the steps of loading a web page",
      "revisit": [{ "label": "Video: DNS", "href": "../02-dns/video.mp4" }]
    }
  ],
  "sources": [
    { "id": "s1", "title": "RFC 1034, Domain names: concepts and facilities", "url": "https://www.rfc-editor.org/rfc/rfc1034" }
  ],
  "questions": [
    {
      "id": "dns-asks-for",
      "objective": "m1-a",
      "type": "single",
      "prompt": "Your browser has a domain name. What does it ask a DNS resolver for?",
      "options": [
        { "text": "The IP address for that name", "correct": true, "why": "DNS maps names to addresses, so the browser knows where to connect.", "sources": ["s1"] },
        { "text": "The page's HTML", "why": "The page comes from the web server, after DNS has supplied its address.", "sources": ["s1"] },
        { "text": "A certificate for the site", "why": "Certificates come from the server during the TLS handshake, not from DNS.", "sources": ["s1"] }
      ]
    },
    {
      "id": "ttl-seconds",
      "objective": "m1-a",
      "review": true,
      "type": "number",
      "prompt": "A record has a TTL of 300. For how many minutes may a resolver cache it?",
      "answer": 5,
      "tolerance": 0,
      "unit": "minutes",
      "why": "TTL is in seconds, so 300 seconds is 5 minutes.",
      "sources": ["s1"]
    },
    {
      "id": "name-to-address",
      "objective": "m1-a",
      "type": "exact",
      "prompt": "Which system turns a domain name into an IP address?",
      "accept": ["dns", "domain name system"],
      "why": "The Domain Name System resolves names to addresses.",
      "sources": ["s1"]
    }
  ]
}
```

- `correct` defaults to false. `review: true` marks a question from an earlier module (curriculum rule 9) and defaults to false.
- `revisit` is optional. A module run fills it in, and a hand-written quiz may leave it out.
- All text is plain text, with no HTML or Markdown, except `` `code` `` for commands and code, shown in code style as in a reading (T90). The page inserts everything as text, never as markup.

**Validator** (`scripts/validate-quiz.ts`, zod refinements) fails on:
- ids that aren't kebab-case or aren't unique;
- an unknown objective or source;
- an objective with no question;
- a source URL that isn't `https://`;
- `single` without 2–5 options and exactly one correct;
- `multiple` without 3–6 options, at least one correct and at least one wrong;
- an option with no `why`;
- an "all of the above" or "none of the above" option;
- an option with "always", "never", "completely" or "absolutely";
- a stem with "NOT" or "EXCEPT" in capitals, or "which … is not";
- a right option at least 1.25× longer than every wrong option;
- a quiz (4 or more choice questions) whose right option is the longest in more than half of them;
- `number` with a non-finite `answer` or a negative `tolerance`;
- `exact` with an empty `accept` or a form over 5 words;
- fewer than 3 or more than 15 questions.

## The page

Written by `scripts/quiz.ts <quiz.json> [out.html]` (default: `quiz.html` beside the input).

- **One self-contained file.** Styles and script are inline, including `mark()` with its types stripped by Node's built-in `node:module` `stripTypeScriptTypes`, so no bundler or new dependency is needed.
- **No network.** There are no external fonts, scripts or images. The brand font is embedded in the file (reading.md → "Look"), and a Content-Security-Policy meta tag (`default-src 'none'`, plus inline style and script) blocks any request. Only the source links leave the page, and only when clicked.
- **Look:** colours come from `renderer/src/theme.ts` (the Material Calm tokens), in light and dark following `prefers-color-scheme`, unless the learner picks one with the header's toggle (curriculum "Pages"). In a course, `module.ts index` rebuilds the page from `quiz.json` inside the course frame (pages.md): the bar and the module sidebar, or the bar alone for the final quiz. The quiz's button styles apply to its own buttons in `<main>` only, never to the shared toggle. Text meets WCAG AA contrast, on the answer tints too. The type, brand header and column follow reading.md → "Look". Each option is a full-width bordered card at least 44px tall (WCAG 2.2 SC 2.5.8 asks for 24px at least, and 44px is the AAA target in SC 2.5.5), and the whole card can be clicked. A chosen option gets a blue border and tint. After marking, the right answer is green and a wrong pick is rose, each with a thicker left bar, and the verdict is an outlined pill. The results panel shows ✓ or ✗ before each objective (hidden from screen readers, since the text already says "below 80%"). Copy results is an outlined button beside the filled Retry.
- **Before Submit:** all questions on one page, numbered, each a `<fieldset>` with its prompt as the `<legend>`.
- **After Submit:**
  - Inputs lock.
  - Each question shows **Correct** or **Incorrect** in words and an icon, not colour alone (WCAG 1.4.1).
  - Each option shows its `why` and source links, with the correct option marked.
  - A summary at the top shows the total, a score for each objective, and the objectives below mastery with their `revisit` links. Focus moves to the summary, which is announced with `aria-live="polite"`.
- **Retry** clears the answers and reshuffles.
- **Copy results** copies a plain-text summary for pasting into chat. This answers the curriculum spec's Open Question 1 for now:

  ```
  Quiz: One request, end to end — 7/10
  m1-a Describe the steps of loading a web page: 3/4
  m1-b …: 1/3 (below 80%)
  Missed: ttl-seconds, …
  ```
  In a course, the module's flags follow when there are any ([pages.md](pages.md), `flags`, T72).
- **Keyboard:** everything works with Tab, Space, Enter and the arrow keys, in native control order.
- **Storage:** none. Reloading the page starts fresh.

## Pre-quiz in chat

The skill reads the same `quiz.json`, asks one question at a time in chat, and marks it with the same `mark()` logic. It doesn't show `why` (rule 5 and the pretesting effect: the course teaches the answers). It saves the per-objective scores to `learner.json`. Details are settled in T28g.

## Testing strategy

- **Marking (`node --test`):** one test per type: right, wrong and unanswered; numeric tolerance edges; thousands commas; `exact` normalisation (case, spaces, NFKC); multiple choice with all-or-nothing marking.
- **Validator:** one failing fixture for each check listed above.
- **Page:**
  - A test that the generated HTML has no `<script src>`, `<link href>`, `<img>` or `url(` (other than the embedded font) reaching outside the file, and that it contains the CSP meta tag.
  - A test that quiz text containing `<script>` comes out escaped.
- **By hand (T28b acceptance):** open a hand-written quiz for an existing example from `file://`, offline. Answer it with the keyboard alone, submit, retry and copy the results. Check the light and dark themes.

## Open questions

1. **Mastery level.** 80% is a common convention, not a finding from Kulik et al. Adjust after the first module review.
2. **Images in questions.** A question could show a still from the module's video ("which part is the resolver?"). That would need a still per question and alt text. Later.
3. ~~**Practice items**~~ **Resolved 2026-12-21** ([practice.md](practice.md)): practice is its own format, not this one, because the learner's work isn't something code can mark. A single marked value inside a practice is that spec's Open Question 1.
