# Coding practice: build it in your own editor, marked by tests (micro spec)

**Status:** **APPROVED** · 2026-12-23 by the user, including the `practice.json` change. Built in T59–T61. Extends [practice.md](practice.md); macro spec: [curriculum.md](curriculum.md). It changes the `practice.json` format and reverses one of practice.md's exclusions ("marking the learner's work by code"), both approved with this spec. `course.json` doesn't change.

## Objective

**Who:** a learner in a course whose goal is to write, build or debug code.

**What:** a practice item that comes with a real project folder. The learner opens it in their own editor, runs a small program, changes it, fills in its gaps, then builds something on their own. Tests they run themselves say what works. Claude, or any other assistant, can review the code afterwards, but never grades it.

**Why:** today's practice page tells the learner to write code but can't tell them whether it works. The user wants the work done in the learner's own IDE, not in our page, "so they are more familiar" with it (2026-12-23).

**What the learner does**

1. Opens the `exercise` folder in their editor, with `practice.html` or the folder's `README.md` beside it.
2. **Run** (about 5 min): predicts what a small working program will do, then runs it and compares.
3. **Change** (about 5 min): makes one small change and runs its test.
4. **Complete** (10–20 min): fills in 2–4 gaps, each with a named goal and its own test.
5. **Build** (10–15 min): meets 1–3 requirements with no steps given, each with its own test.
6. **Review** (optional): checks their code against a few criteria tests can't judge, and can paste a ready-made prompt into an assistant for feedback.

Times are **defaults**. The whole item stays within practice.md's 10–45 minutes.

**In scope:** the `project` format, its validator, a command that proves an exercise works before the learner gets it, the page and README, the review prompt, the skill's instructions and one committed example.

**Out of scope for the first version:**
- an editor or code runner in the page, hosted sandboxes, or an IDE plugin;
- a grade from an LLM, or test results feeding the course's progress bars (the learner still presses "Mark as complete");
- third-party packages, network calls, databases and containers in the exercise. Those tasks stay ordinary practices, which the learner checks by eye;
- one project that grows across a whole course.

## Design foundations

practice.md's sources still apply (Merrill; Renkl & Atkinson; van Merriënboer; Panadero et al.; Aleven & Koedinger). These are new, checked 2026-12-23. ✅ = the page or full text was read; ◻ = abstract or a summary only.

**Research**

| Source | What we take from it |
|---|---|
| ◻ Sentance, S., Waite, J., & Kallia, M. (2019). Teaching computer programming with PRIMM: a sociocultural perspective. *Computer Science Education, 29*(2–3), 136–176. Read through the Raspberry Pi Foundation's summary, <https://www.raspberrypi.org/blog/primm-talk-in-programming-lessons-research-seminar/>, and Teach Computing's quick read, <https://static.teachcomputing.org/pedagogy/QR11-PRIMM.pdf> | Predict, Run, Investigate, Modify, Make: read working code before writing any. 13 teachers and 493 students, with a control group; the PRIMM group did better on the tests. The students were about 11–14 and taught in class, so it may not carry over fully to adults working alone. We take the order of the stages |
| ◻ Margulieux, L. E., Morrison, B. B., & Decker, A. (2020). Reducing withdrawal and failure rates in introductory programming with subgoal labeled worked examples. *International Journal of STEM Education, 7*, 19. doi:10.1186/s40594-020-00222-7. Abstract read | 265 students: naming the goal of each step improved quiz scores within a week. Average exam scores were not significantly better. So each gap has a named goal, and we claim no lasting effect |
| ◻ Messer, M., Brown, N. C. C., Kölling, M., & Shi, M. (2023). Automated grading and feedback tools for programming education: A systematic review. <https://arxiv.org/abs/2306.11722>. Abstract and parts read | 121 papers. Tools mostly use unit tests, and their feedback often stops at pass or fail; few look at readability or maintainability. So our tests must explain a failure, and readability goes to the learner's own checks and the review |
| ◻ Silva, P., & Costa, E. (2025). Assessing large language models for automated feedback generation in learning programming problem solving. *PMLR 273*, 116–124. Abstract read | Four 2024-era models on 45 student solutions: 63% of hints were accurate and complete, 37% contained mistakes. Newer models may do better, but we don't assume it. So an LLM never decides pass or fail |
| ◻ Heickal, H., & Lan, A. (2026). A classroom study of LLM-generated feedback intervention in introductory programming. <https://arxiv.org/abs/2606.08807>. Abstract read | 215 students, randomised: written hints were associated with higher completion and faster progress. AI-generated failing tests had mixed effects that depended on whether they were valid. So a review gives written hints, and every test we ship is proven first |
| ◻ van Borkulo, S. P., van Joolingen, W. R., Savelsbergh, E. R., & de Jong, T. (2012). What can be learned from computer modeling? Comparing expository and modeling approaches to teaching dynamic systems behavior. *Journal of Science Education and Technology, 21*(2), 267–275. doi:10.1007/s10956-011-9314-3. Abstract read (ERIC), 2026-12-23 | Learners who built a computer model of a system did better than learners who were taught it on complex tasks: declarative knowledge, and evaluating complex models and data. There was no difference in applying knowledge or creating models. So building a mechanism in code is worth it for one with several parts acting together, not for a single rule, and it adds to the videos rather than replacing them |
| ◻ Hutchins, N. M., Biswas, G., Zhang, N., Snyder, C., Lédeczi, Á., & Maróti, M. (2020). Domain-specific modeling languages in computer-based learning environments. *International Journal of Artificial Intelligence in Education, 30*(4), 537–580. doi:10.1007/s40593-020-00209-z. Abstract read (OpenAlex), 2026-12-23 | Novices can struggle when they learn a subject and programming at the same time. So code is a way into another subject only for a learner who can already program |

**What teaching platforms do.** These show common practice, not proof that it works.

| Source | What we take from it |
|---|---|
| ◻ Udemy, *Instructor guide to creating coding exercises*, <https://teach.udemy.com/instructor-guide-coding-exercises/>. Search summaries only; the site refuses automated reading | Write the solution and its tests first, then the starter file; one learning objective per exercise |
| ✅ Exercism, *Concept exercises* and *Practice exercises*, <https://exercism.org/docs/building/tracks/concept-exercises>, <https://exercism.org/docs/building/tracks/practice-exercises>. Partly truncated | Instructions, starter file, tests, hints and a model solution. Tasks say what to do, not how. An automatic check that the model solution passes the tests |
| ✅ freeCodeCamp, *How to work on workshops* and *labs*, <https://contribute.freecodecamp.org/how-to-work-on-workshops/>, <https://contribute.freecodecamp.org/how-to-work-on-labs/> | Guided steps first, then a lab with requirements and no steps. Every tested requirement is written in the instructions. Test behaviour, not how the code is written |
| ✅ CodeCrafters, *How challenges work* and *Planning your challenge*, <https://docs.codecrafters.io/challenges/how-challenges-work>, <https://docs.codecrafters.io/contributors/authoring-challenges/planning-your-challenge.md> | Work locally; each stage's tests fail until its code is written; the first stages are short |

No study of this exact mix of stages was found, and Coursera's own authoring rules weren't found.

## When to choose a coding practice (lesson planner)

It works like a reading's triggers (curriculum rule 11): none by default, and the planner names the trigger that fired. The learner sees it at approval, and the module plan review rejects one that doesn't hold.

First, everything in practice.md's "Choosing a practice item" holds. Then **one trigger** fires:

- **`write-code`: the code is the skill.** The course is about writing software, and the objective is to write, change or debug code (Merrill: practice consistent with the objective). "Write a rate limiter", "Fix a race condition".
- **`build-mechanism`: building it is how to understand it.** The course is about something else, whatever verb the objective uses, and the lesson teaches a mechanism whose several rules act together over time, and a short program can carry them out: a control loop, a scheduler, cache eviction, retries with backoff (van Borkulo et al.). **Default:** at most one per module, on its central mechanism.

And **both** of these hold:

- **The learner can already program,** or the course has taught what the task needs (Hutchins et al.). `prior` is about the subject, so look at `purpose` and the intake; if they don't say, ask at approval. When the course isn't about programming, its `intro.needs` says so.
- **The language's own tools are enough** (rule 11 below): no packages, network, database or container. The planner names the language, one the learner's `purpose` implies where it can.

What isn't a coding practice:

| The task | Give instead |
|---|---|
| Write configuration, or run a tool's commands (a Dockerfile, `compose.yaml`, `kubectl`, `dig`) | An ordinary practice, checked by eye |
| Read or copy code | A `verbatim` reading |
| One rule or one formula | A check question, or a practice on paper |
| Code that needs a package, a service or a paid account | An ordinary practice, if it can be done for real |
| Know, explain or compare something | A check question |

With no trigger, it's an ordinary practice if practice.md's conditions hold, and otherwise no practice.

## Rules

These add to practice.md's rules. Where they differ, these win for a practice with a `project`. Rules without a source are marked **default**.

1. **Read, then change, then complete, then build** (Sentance et al.; Renkl & Atkinson). Stages come in that order. "Run" is always there. A learner who isn't an expert gets exactly one `change` step, 2–4 `complete` steps and 1–3 `build` steps. An expert gets `run` and then only `build` steps, 3–5 of them, since a practice has at least 3 steps (expertise reversal, Kalyuga et al.).
2. **The starter runs.** Its program works before the learner touches it, and its gaps don't crash it. The code already written is the worked part, so a coding practice has no `worked` steps.
3. **The starter shrinks with skill** (van Merriënboer). A `none` learner's gaps are a few lines inside a given function. A `some` learner writes whole functions. *Judged in review.*
4. **Each step names its goal, not its method** (Margulieux et al.; Exercism). "Forget old requests", not "filter the list".
5. **Each step has its own test** (CodeCrafters), and one command runs them all. A step's test passes once that step and the ones before it are done; it never needs a later step. Changes stay: every test passes on the finished program.
6. **A failure says what to do next** (Messer et al.). The message starts with `Step N: `, using the page's step number, and says what should happen. Example: `Step 2: a request 60 seconds later should be allowed`.
7. **Test behaviour, and only what's asked** (freeCodeCamp). Every tested requirement is in the step's text, including the names of any function or class the learner must create. Any correct solution passes. Tests use no network, real clock or unseeded randomness.
8. **Prove it before the learner sees it** (Exercism; Heickal & Lan). `check-exercise.ts` must pass (below).
9. **The learner's code is theirs.** After hand-over, nothing in this project changes or deletes a file in `exercise/`, except the generated `README.md`.
10. **Tests decide; an LLM advises** (Silva & Costa). No page or prompt asks an assistant for a grade.
11. **Only the language's own tools** (**default**). The language ships with a test runner: Python `unittest`, Node `node:test`, Rust `cargo test`, Go `go test`. Setup cites its official docs (practice.md rule 9). If the author's machine doesn't have the language, the exercise can't be proven, so it isn't made.
12. **The top of `exercise/` holds only what the learner uses** (**default**, the user's decision, 2026-12-28): the files they edit, the program they run, `README.md`, and files the language needs there (`package.json`, `Cargo.toml`). Tests go in `tests/`, and code they only read or call goes in `given/`. The README and the page name the files to edit. Go is the exception: its tests and helper files stay beside the code, because a Go package is one folder.

## Folder layout

```text
03-build-a-rate-limiter/
  practice.json        the item: task, steps, hints, solutions
  practice.html        the page (generated)
  exercise/            what the learner opens in their editor
    README.md          task, steps and commands, no solutions (generated)
    limiter.py         starter code: the learner writes here
    demo.py            the program for "Run"
    given/             code the learner reads or calls but doesn't edit (only if there is any)
    tests/
      __init__.py      empty; without it `python3 -m unittest` finds no tests
      test_step_1.py   one test file per step
      …
  solution/            only the files that differ from the starter
    limiter.py
```

- Code lives in real files, so it can be run, highlighted and tested as it is.
- `solution/` sits beside `exercise/`, not inside it, so the learner doesn't open it by accident.
- Python code imports a helper as `from given.cluster import Cluster`, and a step's test is run as `python3 -m unittest tests.test_step_1`. Both work because commands run from inside `exercise/`.
- JavaScript and TypeScript tests are named `step-1.check.js`, not `.test.js`, and are run by name. Node's runner finds `.test.js` files anywhere below it, `vla-out/` included, so a learner's unfinished exercise would fail this repo's own `node --test` (confirmed 2026-12-23).

## Format

Two additions to `renderer/src/practice.ts`, both optional, so every existing practice stays valid.

```json
{
  "task": "Build a rate limiter: a small class that lets each user make a few requests a minute and refuses the rest.",
  "project": {
    "run": {
      "text": "Read `limiter.py` and `demo.py`. What will the last line say, for the request at 70 seconds?",
      "code": "python3 demo.py",
      "answer": "It says `refused`. A minute has passed, but this limiter never forgets old requests. You fix that in step 2."
    },
    "test": "python3 -m unittest"
  },
  "steps": [
    {
      "id": "lower-the-limit", "stage": "change", "objectives": ["m2-a"],
      "text": "Lower the default limit from 5 requests to 3.",
      "test": "python3 -m unittest tests.test_step_1",
      "hints": [{ "text": "The limit is set where the limiter is created." }],
      "solution": { "code": "def __init__(self, limit=3):", "file": "limiter.py" }
    },
    {
      "id": "forget-old", "stage": "complete", "objectives": ["m2-a"],
      "text": "Forget old requests: `forget_old(now)` drops every request made 60 seconds ago or more.",
      "test": "python3 -m unittest tests.test_step_2",
      "hints": [
        { "text": "Which of the saved times still matter at `now`?" },
        { "text": "Keep a time only while `now - t` is under 60." }
      ],
      "solution": { "code": "self.times = [t for t in self.times if now - t < 60]", "file": "limiter.py" }
    }
  ]
}
```

(Shortened: a real one has 4–8 steps.)

- `project.run`: the question to predict (`text`), the command (`code`) and the `answer`, hidden until opened.
- `project.test`: the command that runs every test.
- A step gains `stage` (`change`, `complete` or `build`) and `test` (its own command). With a `project`, every step needs both; without one, neither is allowed.
- `checks` keep their format but change purpose: 2–5 things tests can't judge ("Each function does one job"), used for the learner's own check and in the review prompt.
- `expected` says what the finished program shows.
- **Commands are plain:** a program and its arguments, run from inside `exercise/`. No pipes, `&&`, redirects, quotes or variables, so they work in any shell and can be run without one.

## Commands

```bash
node scripts/validate-practice.ts <practice.json>   # existing: the format and rules, now with the project's
node scripts/check-exercise.ts <practice.json>      # new: runs the exercise to prove it works
node scripts/practice.ts <practice.json>            # existing: writes practice.html, now also exercise/README.md
node --test                                         # all tests
npx tsc --noEmit                                    # type check
```

**`validate-practice.ts`** reads files but runs nothing. With a `project`, it also fails on:
- a step without a `stage` or `test`, stages out of order, or counts outside rule 1; a `worked` step;
- a missing `exercise/` or `solution/`;
- a test file in `solution/`, which would hide a broken test;
- a learner's step whose `solution.code` isn't in the `solution/` file it names (compared line by line; the snippet may start at any indentation, but the lines within it must be indented as in the file), so the page and the real solution can't drift apart;
- a command that isn't plain.

**`check-exercise.ts`** works on temporary copies, prints each command before running it, and stops any that takes over 60 seconds. It passes when:
1. on the starter, `run` succeeds;
2. on the starter, every step's test fails, and its output contains that step's `Step N: `. A crash or a missing import fails this check, because it doesn't print the message;
3. on the starter with `solution/` copied over it, `run`, every step's test and `project.test` succeed;
4. nothing at the top of `exercise/` breaks rule 12, and Python's `tests/` has its `__init__.py`. Files the learner edits are the ones in `solution/`. This is checked here and not in `validate-practice.ts`, which also runs when a page is rebuilt: by then the learner may have added files of their own, and older exercises keep their flat folder.

It is its own command, not part of `module.ts check` or `index`: once the learner has started, their code is no longer the starter, and rebuilding a page must not run their code. It must also remove `NODE_TEST_CONTEXT` from the environment it passes on. With it set, a nested `node --test` reports success for a failing test (confirmed 2026-12-23).

It can't prove that a step's test doesn't depend on a later step. The author checks that by applying the solutions one at a time.

**Safety:** it runs code, so the skill uses it only on an exercise written in the same run, never on a course downloaded from someone else.

## The page and README

`practice.html` keeps its shell. A `project`'s page has one small script of its own, for the folder box below; every other practice has none. For a `project`, the order is: where this fits → the task → before you start (ending with the **Your exercise folder** box) → **Run it** → **Change it** → **Complete it** → **Build it yourself** → run all the tests → what you should see → check your code → **Ask for a review** → worked solution → sources.

- **Your exercise folder (T69):** a box that opens the folder from the page, so the learner never has to hunt for it. Without the script, or when the page is served over `http`, it names the folder's place inside the course, links to its files, and says to open the page from the file manager to get the button. Opened from disk (`file://`), the script adds an "Open in VS Code" button (`vscode://file/<path>/`, VS Code's documented link for a folder), the folder's full path and a `cd` command. The path is worked out in the browser from the page's own address and never written into the file: that would put the author's home folder in it, and break when the course is moved.
- The module page says "code exercise" beside each coding practice's time (T69).
- Steps are numbered 1 to N across the stages, matching the tests' `Step N`. Each shows its test command under its text.
- "Build it yourself" gives one card per requirement. Hints stay available, closed. (A list of the requirements above the cards was tried and only repeated them.)
- The README and the folder box say which files to write in, taken from the steps' solutions, and to leave the others as they are (rule 12).
- `README.md` has the task, `run`, steps, commands and review prompt, for reading inside the editor. It has no hints, answers or solutions, and points to `practice.html` for them.

**The review prompt** is generated text that the learner copies. It works in Claude Code or any assistant that can read the folder:

> Review my solution in this folder. First run `python3 -m unittest` and tell me what it says. If a test fails, give me one hint about the first failing step. If they all pass, comment on these: *(the practice's checks)*. Point to the line you mean. Don't edit my files, give me a grade or show a full solution unless I ask.

## Project structure

```text
renderer/src/practice.ts       + project, stage, test (the only definition of the format)
scripts/validate-practice.ts   + the project's rules; check(input, dir?), as the reading's does
scripts/check-exercise.ts      new
scripts/practice.ts            + the project's sections and README.md
scripts/module.ts              passes the item's folder to the validator
test/practice.test.ts          + cases for the above
test/check-exercise.test.ts    new
examples/rate-limiter/         new: practice.json, exercise/, solution/
```

**Changes elsewhere:**
- **practice.md:** its "Out of scope" line and rules 5 and 7 point here for coding practices.
- **Course skill, step 6c':** when a practice is a coding one, write the solution and tests first, then remove code to make the starter; prove it; apply the solutions one step at a time. The hand-over gives the `exercise/` path.
- **planners.md:** a practice is a coding practice when its objective is to write, build or debug code and rule 11 can be met; the planner says so in `why`.
- **teaching-critic.md:** review rules 3, 4 and 7.
- **CLAUDE.md, CONTRIBUTING.md:** the new command, and that examples may commit `exercise/` and `solution/`.
- **`.gitignore`:** `__pycache__/` and the example's generated `README.md`.

No new dependency, and no CI change.

## Code style

As the rest of `scripts/`: plain `node` TypeScript, explicit `.ts` imports, small pure functions, and errors as `[tag] where: what's wrong (rule)`.

```ts
if (!output.includes(`Step ${n}: `)) {
  errors.push(`[starter] step "${step.id}": its test fails without saying "Step ${n}: …" (rule 6)`);
}
```

## Testing strategy

- **Validator:** one failing case per check above; every existing practice still passes.
- **`check-exercise.ts`:** small Node exercises written to a temporary folder. A good one passes. These fail: a crashing starter, a test that already passes on the starter, a failure without `Step N: `, a solution that fails a test, a command that runs too long, and a test or helper file at the top of the folder. The source folder is unchanged afterwards.
- **Page and README:** stages in order, step numbers match, no solution text in the README, everything escaped, no added `<script>`; a practice without a `project` gives the same page as before.
- **The example:** validates in `node --test`, and is proven with `check-exercise.ts` when Python is installed (skipped, and reported as skipped, when it isn't).
- **By hand:** do the example from start to finish in an editor, including one wrong answer and one review.

## Boundaries

- **Always:** write the solution and tests before the starter; prove an exercise before handing it over; cite setup steps; keep existing practices working.
- **Ask first:** any further change to `practice.json` or `course.json`; third-party packages in exercises; a new dependency; CI changes.
- **Never:** edit the learner's code; let an LLM decide pass or fail; run an exercise from an untrusted course; put a solution inside `exercise/`; require a paid account or sign-up.

## Success criteria

1. `examples/rate-limiter/` passes `validate-practice.ts` and `check-exercise.ts`.
2. A learner can finish it using only their editor, a terminal and the page or README.
3. A wrong answer in any step gives a message naming that step and what should happen.
4. Breaking the example's solution, starter or tests makes `check-exercise.ts` fail and name the step or command.
5. The committed DNS practice and the practices of existing courses still validate and build unchanged.
6. `node --test` and `npx tsc --noEmit` pass.

## Build order

One branch, three tasks, each ending with the tests passing. Ids start at T59, since T58 is on the unmerged `fix/checks-and-glow` branch.

1. **Format, validator and proof:** the schema, `validate-practice.ts`, `check-exercise.ts` and the example.
2. **Page and README:** `practice.ts`, including the review prompt.
3. **Skill:** instructions, planner and critic, then one coding practice made through the skill in a real course.

## Open questions

1. **Third-party packages.** Leaving them out keeps exercises quick to start and tests reliable, but rules out React or an AI library. Recommended: ship without them, then decide from the first real course.
2. **Starting over.** The learner's edits replace the starter, and there's no pristine copy. Recommended: have the page suggest copying the folder first; add a reset only if learners ask.
