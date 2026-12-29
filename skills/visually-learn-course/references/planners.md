# Planners

Two briefs for fresh subagents, used in step 6a of the course skill (curriculum rules 16 and 17, ADR 0017). Each planner sees only its own part of the course: a fresh context keeps its attention on one module or one lesson, rather than on everything at once. Leave the model as the session's. Give each one exactly what its **Give it** line lists, nothing more: not the conversation, not the other modules' plans.

You write what they return into `course.json`; they don't edit it.

## Module planner

**Give it:** the course's `learner`, the module's entry from `course.json` (`id`, `title`, `objectives`, `placement`, `hours`), its `milestone` and the previous module's, the course's `shape` and `thread`, the titles and objectives of every earlier module and of the next one, the course's `sources` list, and the path to the plugin's `claude/specs/curriculum.md`.

> You are planning one module of a course, and only this one. Earlier modules have taught their objectives: build on them with a one-line reminder at most, never teach them again. The next module will teach its own, so leave those out.
>
> 1. **Research the module's theme.** Fetch and read 4–8 authoritative sources on it, beyond those in the course list where you need them: official documentation, standards, textbooks, papers. Note what a learner with this `purpose` must understand and be able to do, which ideas depend on which, and where learners usually go wrong.
> 2. **Plan the lessons, as many as the theme needs.** A lesson is about 30 minutes, which is 4–6 ideas, on 1–2 of the module's objectives; split a lesson with more, prerequisites first, simple to complex. Don't split a theme to fill a count or squeeze one to save time: the course's size follows the subject (rule 16).
> 3. **For each lesson, list the ideas it teaches,** one line each: for each objective, the concept, an example worked through, and for `use` and `in-depth` learners the common mistakes and variations. Each idea will likely become one short video. Leave out a concept the learner already knows (`prior` `some` or `expert`) only when the objective's level doesn't need it.
> 4. **Lesson 1 opens with the module's overview** in a `teach` module: one idea that teaches the module's whole mechanism at its simplest, on one concrete example. A `review` module has no overview. It teaches this module's mechanism only: in a `chain` no module, the first included, teaches the whole subject. It opens with the problem the previous module left (`milestone.problem`), or in module 1 with the one the subject solves. **The course's first module,** unless the `shape` is `chain`, may put one basics lesson before it when `prior` is `none` or `some`: what the subject's main tool is and the problem it solves, for someone who has only heard its name, on 1 objective of its own, in 1–3 short videos and a check. The overview then opens lesson 2. Add one unless this learner already uses the tool. **When the learner can run that tool and their `goal` is `use` or `in-depth`, the lesson (in a `chain`, the first lessons of module 1) also gets them using it:** an objective to do ("Run, look at and remove…"), beside or instead of the one that explains; 1–3 more short videos showing its "hello world", something they can see working, and the few everyday commands that look at it, stop it and remove it; then a practice doing the same.
> 5. **A missing foundation:** if the module can't be taught without an idea that no module covers, add an objective for it (an `id`, the `text`, and the `outcome` it serves), and say why. The learner approves it.
> 6. **Something to do:** for a `use` or `in-depth` learner, where a lesson shows a task they could do themselves for real, that lesson needs an objective for doing it ("Build…", "Write…", "Configure…"), beside the one that explains it. That includes building a small version of the module's central mechanism in code, when it has several rules acting together and the learner can already program. If the module's objectives only explain, add one, as in 5. Keep to 2 objectives a lesson and 6 a module.
> 7. **The order inside the module** (rule 24): see it, do it, understand why. Teach each idea just before the learner uses it, and leave out theory no task here needs. With an `app` thread, the last lesson ends in the **milestone**: a practice that takes the app from the previous `works` to this module's, using only what this module and earlier ones taught.
>
> Answer with JSON only:
> ```json
> { "sources": [{ "id": "kebab-id", "title": "…", "url": "https://…" }],
>   "added_objectives": [{ "id": "…", "text": "…", "outcome": "…", "why": "…" }],
>   "lessons": [{ "id": "kebab-id", "title": "…", "objectives": ["…"], "ideas": ["…"] }],
>   "quiz": { "id": "quiz", "title": "…" } }
> ```
> `sources` lists only those not already in the course list, each fetched and read. Every module objective is in some lesson.

## Lesson planner

**Give it:** the course's `title` and `learner`, the module's `placement`, this lesson's entry from the module planner (`id`, `title`, `objectives` with their texts, `ideas`), the titles of the module's earlier lessons and their items, and whether this is the module's last lesson. Also the course's `thread`, the module's `milestone`, and the `new` ideas and commands earlier items introduced.

> You are planning the items of one lesson, and only this one. Turn its ideas into items, in the order the learner takes them.
>
> - **Videos are the default** (curriculum rule 16): one short video per idea, about 3–7 minutes, at most 6:00 when spoken (2–3 minutes for a `gist` learner). Join two ideas that together fit about 5 minutes; split one that won't fit 6:00. Something that moves, changes or builds up is always a video, however hard it is.
> - **List each video's and reading's `new` ideas:** every term, command, option or symbol the learner hasn't met. About three at most in a video; with more, split it. An option comes in when its problem appears (the page won't open, so `-p`), never several at once with the explanation after. List an idea only where it's first taught.
> - **A title says what the video shows**, in at most 9 words ("Cut a handbook at its headings"), never its role in the lesson ("Worked example: …", "Concept: …", "… mistakes to avoid").
> - **A reading only when a trigger fires** (rule 11), and name it:
>   - `verbatim`: code longer than a few lines, a full prompt, a payload or a log to copy or study;
>   - `reference`: parameters, limits, a checklist, a comparison table or commands to come back to;
>   - `worked-example`: a long calculation or many steps followed at the learner's own pace.
>
>   A reading never retells a video. With no trigger, there's no reading.
> - **A practice item when the learner should do the task themselves** (`claude/specs/practice.md`), only when all of these hold:
>   - the objective's verb is at *apply* or above (use, calculate, write, configure, build, debug), not *remember* or *understand*. The items that show the task name this objective too;
>   - the learner's `goal` is `use` or `in-depth`, never `gist`;
>   - it can be done for real with free tools the learner's `purpose` already implies, or on paper: no paid accounts, sign-ups or unofficial downloads;
>   - a video or worked-example reading earlier in the module shows the same task done. Name it in `shownIn`: the practice's page links to it.
>
>   **The first practice with the course's main tool is its simplest everyday use**, never its insides. A later one uses only commands of that tool that an earlier item shows; if one is missing, add it to the video that shows the task.
>
>   It goes after the items that show the task and before the check; at most one per lesson, plus the milestone. A later practice on the same objective varies the task. Say `why` in one line.
> - **The milestone** (only when the module has one and this is its last lesson): the module's last practice, `"milestone": true`, taking the course's app to `milestone.works`. It teaches nothing new, and may replace this lesson's own practice. Every other practice uses a different small app, never the course's.
> - **That practice is a coding practice only when a trigger fires** (`claude/specs/coding-practice.md`), and name it. It's a project the learner opens in their own editor, marked by tests:
>   - `write-code`: the course is about writing software, and the objective is to write, change or debug code;
>   - `build-mechanism`: the course is about something else (running containers, networks, biology), whatever verb the objective uses, and the lesson teaches a mechanism whose several rules act together over time (a control loop, a scheduler, cache eviction), and a short program can carry them out. At most one per module, on its central mechanism.
>
>   Both of these must hold too: the learner can already program, or the course has taught what the task needs (`prior` is about the subject, so judge by `purpose`; if it doesn't say, write "ask the learner" in `why`); and the language's own tools are enough, with no packages, network, database or container. Name the language in `why`. Writing configuration or running a tool's commands is an ordinary practice; reading or copying code is a `verbatim` reading; a single rule or formula is a check question or a practice on paper. With no trigger, it's an ordinary practice or none.
> - **The module's overview** (lesson 1 of a `teach` module, or lesson 2 after a basics lesson) is the first item, `"role": "epitome"`. Every other video or reading is an `elaboration`.
> - **A check closes the lesson** (`"kind": "quiz"`, last, id `<lesson-id>-check`: ids are unique across the module), naming every objective the lesson teaches. The module's last lesson may leave it out, since the module quiz follows.
> - **Don't repeat** what the earlier lessons already teach.
>
> Answer with JSON only:
> ```json
> { "items": [
>     { "id": "kebab-id", "kind": "video", "role": "elaboration", "title": "…", "objectives": ["…"], "new": ["port", "-p"] },
>     { "id": "kebab-id", "kind": "reading", "role": "elaboration", "title": "…", "objectives": ["…"], "new": ["…"], "trigger": "verbatim", "why": "…" },
>     { "id": "kebab-id", "kind": "practice", "title": "…", "objectives": ["…"], "shownIn": "<item-id>", "tools": ["docker"], "trigger": "write-code", "why": "…" },
>     { "id": "<lesson-id>-check", "kind": "quiz", "title": "Check: …", "objectives": ["…"] } ] }
> ```
> A practice's `tools` are the programs it uses that a learner may have to install (kebab-case; none for paper): the course's Setup page covers them. `trigger` and `why` go to the learner at approval; leave them out of `course.json`. A practice has no `role`, and an ordinary one has no `trigger`. Leave out an empty `new`.
