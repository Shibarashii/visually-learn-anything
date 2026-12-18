# ADR 0016: Modules are made of lessons

- **Status:** Accepted
- **Date:** 2026-12-05

## Context

The LLM course (`how-large-language-models-work`, 4 hours, 6 modules) came out with the same shape every time: an overview video, one deep-dive video per objective, one reading covering everything, then a quiz. That was 2–4 videos per module, 18 in all, every one 3:04–3:43 long. The validator only required the overview first, one quiz last and 3–6 items. The rest was a habit the skill's guidance taught ("usually 2" deep dives, "one reading").

Two things were wrong. Each module's items followed a template, not what each objective needed. And the modules were too small to group anything. At about 30 minutes and 1–3 objectives, what we called a module is what Coursera calls a **lesson**. Coursera's structure (as quoted by Technion's MOOC guide) puts 2–3 lessons of about 30 minutes in a module of 1–2 hours, each lesson closed by a quiz. Five Coursera courses (Google, Meta, DeepLearning.AI, Learning How to Learn) do the same thing: they mix readings in among the videos, vary video length, and put a practice quiz after each topic. Tests between short video segments improve learning (Szpunar et al. 2013), and long spoken explanations do worse than the same text written down (Leahy & Sweller 2011). Citations are in `claude/specs/curriculum.md`, rules 8 and 16.

Options considered:
- **Loosen the counts only** (a module could be as small as an overview and a quiz). The user rejected this: a module that small doesn't group anything.
- **Implicit lessons**: a longer flat item list, where each practice quiz closes a lesson. It needs no new nesting, but the lessons have no titles, and the outline the learner approves is harder to read.
- **Explicit lessons** (chosen).

## Decision

- `course.json`: a module has `lessons` (`id`, `title`, `items`) and a module `quiz` (`id`, `title`, `objectives`), in place of `items`. A quiz item inside a lesson is the lesson's **check**.
- Defaults (curriculum rule 16): 2–4 lessons and 2–6 objectives per module, about 1–1.5 hours. Each lesson has 1–5 videos and readings on 1–2 objectives, about 30 minutes. A course has 2–6 modules, about one per 1–1.5 hours of the learner's time.
- A lesson ends with its check: 3–5 questions on what the module has taught so far, with no look-back. The last lesson may leave its check out, since the module quiz follows. The module quiz keeps the look-back rules (rule 9).
- Folders: `NN-module/NN-lesson/NN-item/`, with the module quiz at `NN-module/NN-quiz/`, numbered after the lessons.
- The skill picks each objective's items: a video when the thing moves or builds up as a picture, a reading for detail, numbers, text samples and reference, nothing more when the overview covers it. A reading can come before, between or after videos.

## Consequences

- **Breaking:** old `course.json` files, with `items` on a module, no longer validate. The only course built that way, the LLM course, is finished and gitignored. A half-built course in the old format would need its modules regrouped into lessons by hand.
- The outline gets longer: about 10–12 items per module instead of 4–6. Fewer videos overall, since text-heavy objectives go to readings. The LLM course regrouped this way has 3 modules and 12 videos, down from 18.
- Coursera's sizes are practice, not experimental results, so they stay defaults to tune after the next human review.
