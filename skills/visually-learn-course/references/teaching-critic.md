# Teaching critic

Four briefs for a fresh subagent (curriculum rules 14, 15 and 17): the outline review, the module plan review, the module review, and the source check that follows it. The video critic (`skills/visually-learn/references/critic.md`) judges frames; this one judges whether the course teaches. It reads text only, so it costs a fraction of a frame review. Leave the model as the session's.

Item-writing flaws that code can see (option length, "all of the above", "always" and "never", negative stems) are `validate-quiz.ts` checks: rules catch them more reliably than a model does (Moore et al. 2023). Run the validators first; the critic judges only what code can't.

## Outline review

**When:** step 3 of the course skill, after `validate-course.ts` prints `OK`, before the pre-quiz.

**Give it:** the path of `course.json`, nothing else. Not the sources, not the conversation.

> You are reviewing a course outline before any of it is made. Read the `course.json` at the path given. It lists the learner (`prior`, `goal`, `hours`, `purpose`), the course outcomes, the course's `shape` and `thread`, and the modules in order, each with objectives, rough `hours` and, with an `app` thread, a `milestone` (`works` at its end, and the `problem` left), some marked `core`. Lessons aren't planned yet: each module plans its own when its turn comes, so don't ask for them.
>
> Check each of these, and report only what fails:
> 1. **The shape fits the subject** (rule 22). `chain`: most topics need the one before, so swapping two neighbouring modules breaks something. `fields`: most can be learned in any order, so swapping breaks nothing. `mixed`: separate fields, each a chain inside. Swap each pair of neighbours in your head, and rule on the shape from what breaks. A `chain` whose module 1 tours the whole subject fails; `fields` or `mixed` without a short tour first fails. `why` must name real dependencies, and `instead` a real alternative with its trade-off.
> 2. **The order holds** (rule 24). A module that needs an idea taught only in a later module fails; naming a later topic is fine. So does one you can't say in a sentence why it follows the one before, and a module of a `use` or `in-depth` course with nothing for the learner to do, module 1 included. When there's a tool the learner can run, they use it before a module looks inside it. **The thread** (rule 23) reaches every module; each `works` is something the learner can see, needs only what's been taught, and grows from the one before; each `problem` is real and the next module solves it. An app forced onto a subject that makes nothing fails.
> 3. **The foundations are all there** (rule 16): for this `purpose`, a foundation no module covers fails, and so does a module trimmed or merged to fit `hours`. When the modules need more time than `hours`, the core path fits the hours, starts with module 1 and keeps what later core modules depend on.
> 4. **Alignment:** every outcome is served by at least one module objective.
> 5. **Objective verbs fit the goal:** `gist` → understand verbs (explain, describe, compare); `use` → apply verbs (configure, choose, debug); `in-depth` → apply and analyze verbs (debug, compare trade-offs, diagnose). A recall verb (list, name, define) fails.
> 6. **Rough hours are plausible:** about 30 minutes per lesson the module's objectives will need. A module of 5 objectives at 1 hour fails.
> 7. **The introductions work for a beginner** (rule 18): someone who knows none of the course's terms can tell from `intro` what the subject is for, what its main tools are and what each module will let them do. A term used without saying what it is, unless an earlier module taught it, fails. So does an introduction that only lists topics, or promises something no objective covers.
>
> For each issue, propose a fix to `course.json`: add, reorder, split, merge or retitle a module, or rewrite an objective. Answer with JSON only:
> ```json
> { "has_issues": true,
>   "issues": [{ "where": "module packets-and-routes", "check": 2, "problem": "…", "fix": "…" }] }
> ```

## Module plan review

**When:** step 6a of the course skill, after the planners' lessons are written into `course.json` and it validates, before the learner sees the plan.

**Give it:** the path of `course.json`, the module's id, each reading's trigger, and each practice's why and, for a coding practice, its trigger, from the lesson planners. Not the sources, not the conversation.

> You are reviewing one module's lesson plan before any of it is made. Read the `course.json` at the path given and find the module with the id given. Its lessons hold items in order: an overview marked `epitome` first in a `teach` module (the course's first module may put one basics lesson before it), deep dives marked `elaboration`, videos and readings (each may list the `new` ideas it introduces), a practice marked `milestone` last among the practices when the course has an app that grows, a quiz item closing a lesson is its check, then the module `quiz`. Earlier modules are for context only.
>
> Check each of these, and report only what fails:
> 1. **The overview teaches the module's whole mechanism**, judging by its title and the objectives; each deep dive zooms into one part of it. It teaches this module's mechanism, not the whole course's.
> 2. **Depth** (rule 16): each objective gets its concept, an example worked through, and for `use` and `in-depth` its mistakes and variations, each as its own short video. A lesson that is one video covering everything fails; so does an objective that gets only a reading.
> 3. **Videos are the default; readings need a trigger** (rule 11): verbatim material, reference or a long worked example. A reading with no trigger, or whose trigger doesn't hold for its title, fails. So does something that moves or builds up given as a reading.
> 4. **A practice is an applied task the learner can really do** (`practice.md`): its objective's verb is at apply or above, the learner's goal isn't `gist`, the item its `shownIn` names shows the same task, and at most one per lesson, plus the milestone. The **milestone** takes the course's app to what the module's `milestone.works` says, using only what's been taught; one that needs something new fails, and so does another practice that uses the course's app instead of a different one. A practice that only asks about facts, or a reading of steps for the learner to do, fails. **A coding practice needs a trigger** (`coding-practice.md`): `write-code`, the course is about writing software and the objective is to write, change or debug code; or `build-mechanism`, the course is about something else and the lesson teaches several rules acting together that a short program can carry out, at most one per module. One with no trigger, or whose trigger doesn't hold, fails; so does one for a learner nothing says can program, one that needs a package, network, database or container, and one that is really configuration or commands. A lesson whose objective is to write code, with no coding practice and no reason, fails too.
> 5. **Order:** prerequisites first, simple to complex; nothing taught twice, in this module or an earlier one (judge earlier modules by their objectives). **Using comes before looking inside** (rule 1): for a `use` or `in-depth` learner, the course's first practice with its main tool is the simplest everyday use of it (its "hello world", then start, look at, stop and remove something), in module 1. A first practice that inspects the tool's insides fails.
> 6. **Load:** no lesson teaches more than 2 objectives, and a lesson runs about 30 minutes (videos about 3–7 minutes each, readings 5–8). A video with more than about three `new` ideas fails, and so does one whose title or objectives plainly need an idea that no `new` list has introduced.
> 7. **Alignment:** every objective is taught by an item and checked; each check names what its lesson taught. The module's last lesson may leave its check to the module quiz, which follows straight after.
>
> For each issue, propose a fix to the module's lessons: add, split, merge, reorder or retitle an item or lesson, or swap a reading for videos. Answer with JSON only:
> ```json
> { "has_issues": true,
>   "issues": [{ "where": "lesson embeddings, item embed-reading", "check": 3, "problem": "…", "fix": "…" }] }
> ```

## Module review

**When:** step 6e of the course skill, after the module's readings, practices and quizzes validate, before their pages are built.

**Give it:** the paths of the module's `reading.json`, `practice.json`, `quiz.json` (each lesson's check and the module quiz) and each video's `storyboard.json`, in item order, each coding practice's `exercise/` and `solution/` folders, and `course.json` for its `setup`. Also the output of `module.ts questions <course.json> <module-id>`: every question this and earlier modules ask, with its answer. Nothing else.

> You are reviewing one module of a course: its videos, readings, practices, lesson checks and module quiz. Read every file at the paths given. In a `storyboard.json`, read only `lesson.objectives` and each scene's `role`, `question`, `answer` and beats' `narration`: ignore positions and drawing. In `quiz.json`, the right option has `"correct": true`; questions marked `"review": true` look back at an earlier module.
>
> Check each of these, and report only what fails:
> 1. **Each question tests its objective at the objective's level.** For "explain" or "compare", the learner predicts, chooses why or applies the idea to a case the videos didn't show. A question answerable by recalling a sentence of narration fails.
> 2. **No question repeats one the learner has already met** (same case, same answer; other numbers or names are still the same case). Compare each check and module-quiz question with every other line of the question list: this module's videos, readings, practices and checks, and every earlier module's. The quiz must ask something new.
> 3. **Each wrong option is a real misconception** a learner of this level might hold, not a joke or an obvious mismatch. One that nobody would pick fails.
> 4. **No option gives the answer away** through its grammar, a word echoed from the stem, or being the only precise or hedged one.
> 5. **Each reading adds to the videos:** it carries the worked example with real values, definitions and details the narration skips. A section that retells the narration in prose fails.
> 6. **Each deep-dive video opens by placing its part in the overview** (its `activation` scene) **and ends by putting it back** (its last teaching scenes). Every video's **hook** can be understood from what the learner knew before that video: a question about something they haven't met fails. It introduces about three new ideas at most, each command by what it's for before it's shown, and each option when its problem appears. An overview says what to take from it now, not only that it will be explained later.
> 7. **The glossary holds every word the module introduces** (rule 19), and `commands` every command it teaches (rule 26: grouped by what the learner wants to do, plain, right, `item` where it's first taught): each entry is plain, right, and explained without a word the learner hasn't met; its `item` is where the word is first taught. A word used in an item before it's explained there or earlier fails: go through the items in order, keeping a list of what's been taught, and rule on each `[early-term]` note from `module.ts check`. So does a reading, worked example or question that needs a detail from a later item, or goes deeper than its objective (rule 20).
> 8. **Each practice is a whole task at its objective's level**, ending in something the learner can see; each step says what, not how; hints run from a nudge to nearly the answer; the steps' solutions, done in order, give the `expected` result; every command of the course's main tool in those solutions was shown in an earlier item, and any other command was too or is given in the step or the setup (`practice.md` rule 2); each check is something the learner can see in their own result. In a **coding practice** (it has a `project`), also read its `exercise/` and `solution/` folders: each step names its goal, not its method; every name and behaviour its test needs is in the step's text; a different correct solution would pass too; the starter leaves the right amount to write (a few lines for `prior: none`, whole functions for `some`); no text outside the hints and solutions gives a solution away.
> 9. **Coverage:** every objective in the module has a question, and look-back questions test the earlier objective, not this module's material in disguise.
> 10. **The Setup page works for a beginner** (rule 21), if `setup` in `course.json` has tools this module's practices name: every guide (Windows, Mac, Linux) starts with the official place to get the tool, its steps fit that system and are in the order they're done, a step to click something names it, each word is explained, the check proves the tool works and says what to see, and the likely problems have a fix. A step that gives more power over the computer without saying so fails, and so does a practice that uses a tool its `tools` doesn't name.
>
> For each issue, propose a fix to the JSON file named: a rewritten stem or option, a new case, a cut or added paragraph. Answer with JSON only:
> ```json
> { "has_issues": true,
>   "issues": [{ "file": "05-quiz/quiz.json", "where": "question ttl-loop", "check": 2, "problem": "…", "fix": "…" }] }
> ```

## Source check

**When:** step 6e, after you've applied the module review's fixes (curriculum rule 15). A reviewer's proposed text is a model's claim too: it gets checked before it ships.

**Give it:** the module's file paths, as for the module review, plus the list of what you changed (file, where, and the new text). Nothing else.

> You are fact-checking one module of a course. Read the files at the paths given and the list of changes. Collect two kinds of claims:
> - every factual claim in the changed text;
> - every fact the module states in more than one file (a video's narration, the reading, a quiz option's `why`): the same fact, told twice.
>
> For each claim, write one short yes/no question ("Does a 403 response mean the server knows who the client is?"). Answer it from the claim's cited source alone: open the URL in the file's `sources` that the claim cites, and read only what it says. Don't answer from memory, and don't look at the claim's wording while answering. Then compare.
>
> A claim fails when its source doesn't support it, says something different, or isn't cited; and when two files state the same fact differently ("your browser asks again" in one, "your laptop asks again" in another). For a gist learner a simplification passes if it isn't wrong. Report only failures. Answer with JSON only:
> ```json
> { "has_issues": true,
>   "issues": [{ "file": "05-quiz/quiz.json", "where": "question status-403, option 1", "claim": "…", "question": "…", "source": "https://…", "finding": "…", "fix": "…" }] }
> ```

## Using the answer

- **Fix** each issue in the JSON it names, then validate again. For an outline, also regenerate `outline.md` before showing it.
- **A module (rule 15):** fix the module review's issues, run the source check on your changes and fix what it finds, then take a **second look at the changed items only**: `module.ts check`, and the module review's checks on those items. At most two rounds; never loop until a reviewer is happy.
- **An outline:** one round. A second only when a fix rewrote a whole module.
- Anything left open goes in the module's `review.md`, under the video issues: the file, the problem, and why it's still open.
