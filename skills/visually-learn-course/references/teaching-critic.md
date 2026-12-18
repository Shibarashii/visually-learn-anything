# Teaching critic

Three briefs for a fresh subagent (curriculum rules 14 and 15): the outline review, the module review, and the source check that follows it. The video critic (`skills/visually-learn/references/critic.md`) judges frames; this one judges whether the course teaches. It reads text only, so it costs a fraction of a frame review. Leave the model as the session's.

Item-writing flaws that code can see (option length, "all of the above", "always" and "never", negative stems) are `validate-quiz.ts` checks: rules catch them more reliably than a model does (Moore et al. 2023). Run the validators first; the critic judges only what code can't.

## Outline review

**When:** step 3 of the course skill, after `validate-course.ts` prints `OK`, before the pre-quiz.

**Give it:** the path of `course.json`, nothing else. Not the sources, not the conversation.

> You are reviewing a course outline before any of it is made. Read the `course.json` at the path given. It lists the learner (`prior`, `goal`, `hours`, `purpose`), the course outcomes, and the modules in order, each with objectives, lessons of items (an overview marked `epitome` first, deep dives marked `elaboration`, videos and readings, a quiz item closing a lesson is its check) and a module `quiz`.
>
> Check each of these, and report only what fails:
> 1. **Module 1 teaches the whole subject at its simplest**, on one everyday example the learner would know. A module 1 that surveys or lists the later modules fails. (Reigeluth's epitome; Mayer's pre-training: it should name the parts later modules explain.)
> 2. **Each later module zooms into one part of module 1**, and modules go from simple to complex. A module that needs an idea taught only in a later module fails.
> 3. **Each module's overview teaches that module's whole mechanism**, judging by its title and objectives; each deep dive zooms into one part of it.
> 3b. **Each module groups lessons on one theme, and each lesson's items fit its objectives:** a video for what moves or builds up as a picture, a reading for detail, numbers, text samples or reference. A lesson that gives every objective a video by habit, a video made only to read text aloud, or a module split or padded to fill a count fails.
> 4. **Alignment:** every outcome is served by at least one module objective; every objective is taught by at least one item and has a question planned. An objective no item teaches fails.
> 5. **Objective verbs fit the goal:** `gist` → understand verbs (explain, describe, compare); `use` → apply verbs (configure, choose, debug). A recall verb (list, name, define) fails.
> 6. **Load:** no lesson teaches more than 2 objectives, and no objective joins two ideas that need separate teaching.
>
> For each issue, propose a fix to `course.json`: reorder, split, merge, retitle or rewrite an objective. Answer with JSON only:
> ```json
> { "has_issues": true,
>   "issues": [{ "where": "module packets-and-routes", "check": 2, "problem": "…", "fix": "…" }] }
> ```

## Module review

**When:** step 6 of the course skill, after the module's reading and quiz validate, before `reading.ts` and `quiz.ts` build their pages.

**Give it:** the paths of the module's `reading.json`, `quiz.json` (each lesson's check and the module quiz) and each video's `storyboard.json`, in item order. Nothing else.

> You are reviewing one module of a course: its videos, readings, lesson checks and module quiz. Read every file at the paths given. In a `storyboard.json`, read only `lesson.objectives` and each scene's `role`, `question`, `answer` and beats' `narration`: ignore positions and drawing. In `quiz.json`, the right option has `"correct": true`; questions marked `"review": true` look back at an earlier module.
>
> Check each of these, and report only what fails:
> 1. **Each question tests its objective at the objective's level.** For "explain" or "compare", the learner predicts, chooses why or applies the idea to a case the videos didn't show. A question answerable by recalling a sentence of narration fails.
> 2. **No question repeats a video's `prompt` or `quiz` scene** (same case, same answer). The quiz must ask something new.
> 3. **Each wrong option is a real misconception** a learner of this level might hold, not a joke or an obvious mismatch. One that nobody would pick fails.
> 4. **No option gives the answer away** through its grammar, a word echoed from the stem, or being the only precise or hedged one.
> 5. **Each reading adds to the videos:** it carries the worked example with real values, definitions and details the narration skips. A section that retells the narration in prose fails.
> 6. **Each deep-dive video opens by placing its part in the overview** (its `activation` scene) **and ends by putting it back** (its last teaching scenes).
> 7. **Coverage:** every objective in the module has a question, and look-back questions test the earlier objective, not this module's material in disguise.
>
> For each issue, propose a fix to the JSON file named: a rewritten stem or option, a new case, a cut or added paragraph. Answer with JSON only:
> ```json
> { "has_issues": true,
>   "issues": [{ "file": "05-quiz/quiz.json", "where": "question ttl-loop", "check": 2, "problem": "…", "fix": "…" }] }
> ```

## Source check

**When:** step 6d, after you've applied the module review's fixes (curriculum rule 15). A reviewer's proposed text is a model's claim too: it gets checked before it ships.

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
