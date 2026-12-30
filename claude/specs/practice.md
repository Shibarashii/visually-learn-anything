# Practice: the learner does the task (micro spec, T43)

**Status:** **APPROVED** · 2026-12-21 by the user, including the `practice` kind in `course.json`. Built in T43. Macro spec: [curriculum.md](curriculum.md) ("Other item kinds", rule 11). Decision behind it: [ADR 0017](../adr/0017-plan-each-level-on-its-own.md) (user decision 2026-12-21: practice is its own item kind, not a reading). Adding the kind changes the `course.json` format, which needs the user's yes (CLAUDE.md → Ask first).

## Overview

A practice item is where the learner stops watching and does the task: "follow a DNS lookup yourself with `dig`", "work out the subnet for this address", "write the tool call for this function". It is Merrill's **application** phase, which until now a course only reached through quiz questions about single steps.

It's written as `practice.json` and turned into one offline `practice.html`, with the reading's page shell (look, CSP, no JavaScript but the shared theme toggle and progress script, pages.md). The learner works in their own tools (a terminal, an editor, paper) with the page beside them. Code doesn't mark the work: the learner checks it against what they should see, then compares with the worked solution. The lesson's check, which follows, is what gets marked.

| Part | What it does | Why |
|---|---|---|
| Header | Title, "after this you can…" (the objectives), time | Alignment (curriculum rule 4) |
| Where this fits | One sentence placing it after the videos that showed how | Merrill: demonstration, then application |
| The task | The whole task, as a real problem, and what you'll have at the end | Merrill's problem-centred and application principles; 4C/ID whole tasks |
| Before you start | What you need and how to get ready: tools, files, commands | 4C/ID procedural information, just in time |
| Steps | What to do in each step (not how). The first steps may be worked out; the rest are the learner's, each with hints and its solution hidden | Backward fading (Renkl & Atkinson; Atkinson et al.); completion problems (van Merriënboer) |
| What you should see | The expected result, concretely: output, a value, a drawing | Feedback (Wisniewski et al., SPEC) |
| Check your result | A short checklist of things the learner can see in their own result, each with what to look at if it fails | Self-assessment (Panadero et al.) |
| Worked solution | The whole task done, step by step, with a self-explanation prompt | Worked examples (Barbieri et al., SPEC); self-explanation (Bisra et al., reading.md) |
| Sources | Where the commands and facts come from | Citations (curriculum rule 12) |

**In scope:** the parts above, verbatim code and commands, a validator, a page that prints well, the `practice` kind in `course.json`, and the lesson planner's rule for choosing it.
**Extended 2026-12-23:** a practice whose task is to write code can carry a project folder with tests, which do mark the work. Its rules are in [coding-practice.md](coding-practice.md), and they win over rules 5 and 7 here.
**Out of scope:** marking the learner's work by code (except in a coding practice), running code in the page, hosted labs or sandboxes, uploads, peer review, saving progress, and figures (a later addition, reusing the reading's figure block, if a practice turns out to need one).

## Design foundations

The curriculum spec's sources apply (4C/ID, Kalyuga et al., Barbieri et al.), as do SPEC's Merrill (2002) and Wisniewski et al. (2020) and the reading spec's Bisra et al. (2018). These are new. The legend is the same as before: ◻ = citation confirmed but the full text not read. All were checked on 2026-12-21.

| Source | What we take from it |
|---|---|
| ◻ Merrill, M. D. (2002). First principles of instruction. *ETR&D, 50*(3), 43–59. doi:10.1007/BF02505024. Already in SPEC; application principle read via summaries (EduTech Wiki; Merrill's Pebble-in-the-Pond summary, <https://itgs.ict.usc.edu/papers/MerrillPebblePI.pdf>) | Learning is promoted when learners **apply** new knowledge: practice consistent with the objective, solving whole problems rather than answering questions about one step, with coaching that is gradually withdrawn and a varied sequence of problems. So a practice item is a whole task at the objective's level, it comes after the items that demonstrate it, and its support shrinks across a course |
| ◻ Renkl, A., & Atkinson, R. K. (2003). Structuring the transition from example study to problem solving in cognitive skill acquisition: A cognitive load perspective. *Educational Psychologist, 38*(1), 15–22. Abstract and citing work read | Proposes **fading**: start from a fully worked example and remove worked steps one at a time until the learner solves the whole problem. In **backward** fading the last step is left to the learner first, then the last two, and so on. So a practice item may work out its first steps and leave the last ones to the learner, never the other way round |
| ◻ Atkinson, R. K., Renkl, A., & Merrill, M. M. (2003). Transitioning from studying examples to solving problems: Effects of self-explanation prompts and fading worked-out steps. *Journal of Educational Psychology, 95*(4), 774–783. doi:10.1037/0022-0663.95.4.774. Abstract opening and citing work read | Successively fading worked-out steps as learners move from examples to their own problem solving reliably improved performance, and self-explanation prompts added to it; the effect on far transfer was not reliable. So fading is a rule for near practice, and the worked solution ends with a self-explanation prompt. We claim no effect size |
| ◻ van Merriënboer, J. J. G. (1990). Strategies for programming instruction in high school: Program completion vs. program generation. *Journal of Educational Computing Research, 6*(3), 265–287. Abstract read | Students who modified and extended given programs (**completion**) used programming templates better than students who wrote programs from scratch, though they interpreted programs no better. So a novice's practice may start from given, partly finished work (a file to extend, a half-done calculation), not a blank page |
| ◻ Panadero, E., Jonsson, A., & Botella, J. (2017). Effects of self-assessment on self-regulated learning and self-efficacy: Four meta-analyses. *Educational Research Review, 22*, 74–98. doi:10.1016/j.edurev.2017.08.004. Abstract read | 19 studies, 2,305 students: self-assessment interventions improved self-regulated learning (effect sizes 0.23–0.65 across three meta-analyses) and self-efficacy (0.73). So the learner checks their own result against explicit criteria before seeing the solution, since nothing marks it for them |
| ◻ Aleven, V., & Koedinger, K. R. (2000). Limitations of student control: Do students know when they need help? *ITS 2000*, LNCS 1839, 292–303. doi:10.1007/3-540-45108-0_33. Abstract opening and citing work read; Aleven, Roll, McLaren & Koedinger (2016), *IJAIED 26*, 205–223, doi:10.1007/s40593-015-0089-1, abstract read | Learners given control of on-demand help often misjudge when they need it: they skip help they need, or click straight through hints to the one that gives the answer. Teaching better help use changed help seeking but not learning. So hints run from a nudge to the answer, each behind the previous one, and the page asks the learner to try first; we don't claim the order alone fixes help abuse |
| ◻ Sinha, T., & Kapur, M. (2021). When problem solving followed by instruction works: Evidence for productive failure. *Review of Educational Research, 91*(5), 761–798. doi:10.3102/00346543211019105. Abstract and summaries read | 53 studies: problem solving *before* instruction beat instruction first for conceptual knowledge (g = 0.36), but not clearly for procedural skills. We don't move practice before the videos (the course teaches first), but we take the narrower point: attempting a step before seeing its solution is worth the struggle, so solutions stay hidden until opened |

## Rules

Each rule cites the row it comes from. Defaults without a source are marked **default**.

1. **A whole, real task at the objective's level** (Merrill; 4C/ID). The task produces something the learner can see (an output, a value, a file, a drawing), and doing it uses the objective's verb at its level (Anderson & Krathwohl, SPEC). A practice item that only asks questions about one step is a quiz, and fails review. *Judged in review.*
2. **Application comes after demonstration** (Merrill). A practice item names only objectives that a video or reading earlier in the module already teaches. The course validator checks this. The plan names the item that shows the task (`shownIn`), and the page links to it: the item just before a practice is often about something else.
   - **No command before it's shown** (T73; 4C/ID procedural information, just in time). A command of the course's main tool that a step needs was shown in an earlier item. Any other command it needs (`curl`, `grep`) was too, or the step or the setup gives it, with what it does. A hint or solution doesn't count: the learner opens those after trying. *Judged in review.*
3. **Steps say what, not how; the how is hidden** (Sinha & Kapur; Aleven & Koedinger). Each step the learner does states its goal ("Ask a root server for the `.com` servers"). Its hints and solution sit behind "Show hint" and "Show solution", and the page says up front to try each step before opening them.
4. **Hints go from nudge to answer** (Aleven & Koedinger). **Default:** 1–3 hints per step. The first points at the idea, the last is nearly the answer. Each opens only from inside the one before it.
5. **Fade backwards** (Renkl & Atkinson; Atkinson et al.; van Merriënboer). A step may be `worked`: shown done, with its solution in view, as in a completion problem. Worked steps come first and are never after a step the learner does. At least one step is the learner's. **Default** for how much to work out:
   - a `none` learner's first practice on an objective works out about half its steps;
   - a later practice on the same objective, or a `some` learner's, works out at most one;
   - an `expert` learner's works out none (expertise reversal, Kalyuga et al.).
   The validator checks the order, the one-learner's-step minimum and the expert case; the module planner judges the rest.
6. **Say what success looks like** (Wisniewski et al.). `expected` describes the result concretely, with real values ("an `A` record for `example.com`, with the `aa` flag" or "about 3.2 kΩ"). Where the learner's result may honestly differ (a different IP address, a timestamp), it says so and what stays the same.
7. **The learner checks their own result** (Panadero et al.). **Default:** 2–5 checks, each something the learner can see in their own result, and each with `ifNot`, the likely cause, and optionally `step`, the step to look at again (linked on the page). Checks are native checkboxes with no storage; they aren't marked.
8. **A worked solution, then explain it** (Barbieri et al.; Bisra et al.; Atkinson et al.). After the checks, the whole task done step by step, hidden until opened, ending with a self-explanation prompt and its model answer.
9. **Setup is just in time and safe** (4C/ID). In a course, how to install a tool is on the Setup page (curriculum rule 21), which the practice links to; `setup` here checks the tool and prepares this task. `setup` lists what to install or open and how, with the command verbatim. Every setup step cites the tool's official docs. Practice uses free tools the learner's `purpose` already implies, or nothing but paper; no paid accounts, no sign-ups and no downloads from outside official sources. A task that can't meet this isn't a practice item (rule 11 below).
10. **Cite facts** (curriculum rule 12). Setup steps cite always; step text, hints, solutions and `expected` cite when they state a fact (a command's behaviour, a standard's value). A retry after an error is run for real, failure included (SPEC, T74).
11. **Size** (**default**, no source sets one): 3–8 steps; 10–45 minutes, given as the author's estimate in `minutes` (a lesson is about 30 minutes, curriculum rule 16). The validator fails outside these limits.

## Choosing a practice item (lesson planner)

This replaces the `practice` reading trigger in `skills/visually-learn-course/references/planners.md` (and curriculum rule 11's "Practice steps" bullet). The lesson planner adds a practice item when **all** of these hold:

- **The objective asks the learner to do something:** its verb is at *apply* or above (use, calculate, write, configure, build, debug; Anderson & Krathwohl), not *remember* or *understand* (Merrill: practice consistent with the objective). "Explain how DNS finds a server" gets a check question, not a practice. When a module's objectives only explain, the module planner adds one for the task ("Build a small controller that…"), so the page promises what the learner really does. The videos that show the task name it too, and the module quiz asks about it. The course validator fails a practice whose objectives all start with a *remember* or *understand* verb.
- **The learner's goal is `use` or `in-depth`.** A `gist` learner gets none.
- **The task can be done for real** under rule 9: with tools the learner's `purpose` already implies, or on paper.
- **Its demonstration comes first** in the module (rule 2): the practice follows the video (or worked-example reading) that shows the same task done.

A task done in code may be a **coding practice**, with a project and tests, only when one of its own triggers fires: [coding-practice.md](coding-practice.md), "When to choose a coding practice".

Placement: after the items that demonstrate it and before the lesson's check. **Default:** at most one practice per lesson, plus the module's milestone in its last lesson (curriculum rule 23, [course-shape.md](course-shape.md)): the only practice that uses the course's growing app, starting from a ready `start/` folder. Practice items on the same objective in later lessons vary the task (Merrill: a varied sequence of problems) and fade further (rule 5).

The planner returns it like any other item, with a `why` that goes to the learner at approval:

```json
{ "id": "dig-a-lookup", "kind": "practice", "title": "Follow a DNS lookup yourself with dig", "objectives": ["m1-b"], "shownIn": "dns", "why": "Using dig is the m1-b skill the learner's purpose needs; the DNS video showed it." }
```

## Format (by example)

Prose is data, as in the reading: inline text allows only `` `code` `` and `**bold**`, no links and no HTML.

```json
{
  "title": "Follow a DNS lookup yourself with dig",
  "learner": { "prior": "some", "goal": "use" },
  "minutes": 20,
  "objectives": [
    { "id": "m1-b", "text": "Explain how DNS finds a server's address" }
  ],
  "fits": { "text": "You saw this lookup in the DNS video; now you run it.", "href": "../02-dns/video.mp4" },
  "sources": [
    { "id": "dig-man", "title": "dig(1), BIND 9 documentation", "url": "https://bind9.readthedocs.io/en/latest/manpages.html#dig-dns-lookup-utility" },
    { "id": "rfc1034", "title": "RFC 1034, Domain names: concepts and facilities", "url": "https://www.rfc-editor.org/rfc/rfc1034" }
  ],
  "task": "Find the address of `example.com` by asking each server in the chain yourself, starting from a root server, the way a resolver does.",
  "setup": [
    { "text": "Check that `dig` is installed. It ships with macOS and most Linux distributions.", "code": "dig -v", "sources": ["dig-man"] }
  ],
  "steps": [
    {
      "id": "ask-root",
      "objectives": ["m1-b"],
      "text": "Ask a root server where to find `.com`.",
      "worked": true,
      "solution": { "text": "Ask `a.root-servers.net` without recursion. It answers with the `.com` servers, not the address.", "code": "dig +norecurse @a.root-servers.net example.com", "sources": ["dig-man", "rfc1034"] }
    },
    {
      "id": "ask-tld",
      "objectives": ["m1-b"],
      "text": "Ask one of the `.com` servers where to find `example.com`.",
      "hints": [
        { "text": "Look in the root's AUTHORITY section for a server name." },
        { "text": "Use one of those names after `@`, the same way as before." }
      ],
      "solution": { "code": "dig +norecurse @a.gtld-servers.net example.com", "sources": ["dig-man"] }
    },
    {
      "id": "ask-authoritative",
      "objectives": ["m1-b"],
      "text": "Ask the domain's own server for the address.",
      "hints": [
        { "text": "The `.com` server named the domain's name servers." },
        { "text": "Ask one of them; this time the ANSWER section has an `A` record." }
      ],
      "solution": { "text": "Pick a name server from the `.com` server's AUTHORITY section and put it after `@`.", "code": "dig +norecurse @<name-server> example.com", "sources": ["dig-man"] }
    }
  ],
  "expected": { "text": "The last answer has an ANSWER section with an `A` record for `example.com`. The address may differ from the solution's; what matters is that it came from the domain's own server, with the `aa` flag set.", "sources": ["rfc1034"] },
  "checks": [
    { "text": "Each answer before the last had no ANSWER section, only servers to ask next.", "ifNot": "You left recursion on: add `+norecurse`.", "step": "ask-root" },
    { "text": "The last answer's flags include `aa`.", "ifNot": "You asked a resolver, not the domain's server.", "step": "ask-authoritative" }
  ],
  "explain": "Why does the root server answer with other servers instead of the address?",
  "answer": "It only knows who is responsible for each top-level domain; it delegates down the tree, as a resolver follows."
}
```

- `learner` imports the storyboard's `lesson.learner` schema, as the reading does, and drives rule 5's expert case.
- A step is either `worked: true` with a `solution` and no `hints`, or the learner's, with 1–3 `hints` and a `solution`. `solution` holds `text`, `code` or both.
- `fits.href` is a path inside the course folder, filled in by a module run from the outline's `shownIn`. Without `shownIn`, `init` writes no `fits` rather than guess.
- The worked solution (rule 8) is the steps' `solution`s in order, so it's never written twice; `explain` and `answer` close it.

**Validator** (`scripts/validate-practice.ts`) fails on:
- schema errors;
- step ids that aren't kebab-case or are duplicated;
- an unknown objective or source; an objective no step names;
- a source URL that isn't `https://`;
- inline markup other than code and bold, including unclosed markers;
- fewer than 3 or more than 8 steps; `minutes` outside 10–45;
- a learner's step with no hints, more than 3, or no solution; a worked step with hints;
- a worked step after a learner's step, or no learner's step at all;
- any worked step for an expert learner (`prior: "expert"`);
- fewer than 2 or more than 5 checks, or a check with no `ifNot`;
- no `expected`, `explain` or `answer`;
- a setup step with no `sources`;
- a check whose `step` names no step.

## The page

Written by `scripts/practice.ts <practice.json> [out.html]` (default: `practice.html` beside the input).

- **Shared shell:** the reading's tokens, brand header, embedded font, escaping and hashed-inline CSP, from `scripts/page.ts`. No `img-src` (no figures yet). In a course, `module.ts index` rebuilds the page from `practice.json` inside the course frame (curriculum "Pages"): the bar and the sidebar.
- **No JavaScript** of its own (the shell's theme and progress scripts aside). Hints and solutions are `<details>`/`<summary>`. Hint 2 sits inside hint 1's `<details>`, and the solution inside the last hint's, so they open in order with no script (rule 4). A worked step shows its solution in view, labelled "Worked for you".
- **Order on the page:** header ("About N minutes") → where this fits → the task → before you start → a one-line "Try each step before opening its hints" → steps, numbered → what you should see → check your result (a `<fieldset>` of native checkboxes with labels; each `ifNot` sits under its check in a `<details>` "Not quite?") → worked solution in one `<details>` → sources.
- **Code** is `<pre><code>`, scrollable, never wrapped mid-token, so commands copy exactly. `setup` and solutions may say where their code lives, as in a reading ([code-frames.md](code-frames.md)).
- **Get the files (T91):** a practice that comes with a folder (`start/`, or a coding practice's `exercise/`) offers it as a download, as online courses do: a page can't open a folder on the learner's computer, and one served over `http` can't know where its folder is. `<item>.zip` sits beside the page and holds one folder, named after the item. The box says to unzip it, then to open a terminal there and type `ls` (a coding practice: to open it in an editor), and that downloading again starts over. `practice.ts` and `module.ts index` make the zip. The exception: `index` keeps a coding practice's existing zip, because by then the learner may have worked in `exercise/` itself.
- **Print:** as the reading: black on white, every `<details>` open, source URLs printed. A printed practice is a worksheet with its answers at the back.
- **Look:** a step the learner does has a green left bar and "Your turn"; a worked step has the worked-example blue bar. Otherwise as reading.md → "Look".

## Changes elsewhere (built in T43)

- **`renderer/src/course.ts`:** `Item` gains `{ ...common, kind: "practice" }`, with no `role`: a practice is never the epitome. Approved with this spec.
- **`scripts/validate-course.ts`:** a practice doesn't count as teaching an objective (rule 2): the "lesson teaches something" and "objective is taught" checks still need a video or reading; a practice naming an objective not taught earlier in the module fails, and so does one whose `shownIn` isn't a video or reading before it, or whose objectives only explain (T64).
- **`scripts/module.ts`:** `practice.json` / `practice.html` / "Practice"; `init` starts the file from the outline, `check` runs the practice validator, the item time comes from `minutes`.
- **`scripts/outline.ts`:** a practice counts as 20 minutes (**default**) until built.
- **Skill:** a step to write `practice.json` (with the planner's `why`), and the teaching critic's module review adds: is the task whole and at the objective's level (rule 1); do hints run nudge to answer; does the solution give the expected result, source-checked (curriculum rule 15). The learner tryout includes doing the practice.
- **curriculum.md:** "Other item kinds" and rule 11 point here; rule 11 loses its "Practice steps" trigger. **planners.md:** the lesson planner's `practice` trigger becomes the practice kind above. **quiz.md** Open Question 3 is answered: practice isn't the quiz format, because its work isn't something code can mark.

## Testing strategy

- **Validator (`node --test`):** one failing fixture per check above, plus a valid fixture; a test that a committed example validates (the internet course's DNS practice above, once its commands are run and checked).
- **Course validator:** a practice naming an untaught objective fails; a lesson whose only teaching item is a practice fails.
- **Page:** no `<script>` but the shared theme toggle's; no outside requests; `<` escaped; only `<strong>`/`<code>` from inline marks; hint 2 nested inside hint 1; every checkbox has a label.
- **By hand (acceptance):** open the example from `file://`, offline. Do the task in a terminal with the page beside it, keyboard only; check the print preview and light and dark themes.

## Open questions

1. **Marked answers inside a practice.** Some tasks end in a single value ("the subnet is `10.0.4.0/22`"). The quiz's `number` and `exact` checks could mark that one value. Left out (the lesson's check marks), unless the first course's tryouts show learners want it.
2. **Figures.** A drawing or diagram task ("draw the handshake") would want a figure in `expected`. Reuse the reading's figure block when one comes up.
3. **Size defaults.** 3–8 steps, 10–45 minutes and the fading amounts in rule 5 are starting points, to adjust after the first module that has a practice.
4. **Subjects with no hands-on task.** A psychology course may have few `apply` objectives that can be done for real; the planner's conditions then give no practice, which is intended. Paper tasks (classify these cases, design this study) count.
