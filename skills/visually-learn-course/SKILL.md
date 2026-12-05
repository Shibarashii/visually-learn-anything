---
name: visually-learn-course
description: Turn a subject ("how the internet works") into a course of modules - each a few lessons of videos and readings chosen per objective, a short check after each lesson and a self-marking module quiz - tailored to the learner by an intake and a pre-quiz, outlined from cited sources, approved by the learner, built big picture first, one module per run. Use when the user wants to learn a whole subject rather than one mechanism, asks for a course, module or curriculum, asks for the next module, or runs /visually-learn-course.
argument-hint: <subject, e.g. how the internet works>
---

# Visually learn: a course

Build a course on `$ARGUMENTS`: the big picture first, then its parts, with a check after every lesson and a quiz after every module. The rules and their sources are in `${CLAUDE_PLUGIN_ROOT}/claude/specs/curriculum.md`. The output goes in `./vla-out/<course-slug>/` in the user's working directory:

```
course.json           the approved outline          outline.md     the same, for reading
prequiz.json          the pre-quiz                  learner.json   its answers and the placement
index.html            the course page: modules in order
01-<module-id>/
  index.html          the module's start page
  01-<lesson-id>/
    01-<item-id>/     one folder per item: a video, a reading or the lesson's check
  NN-<quiz-id>/       the module quiz, after the lessons
NN-final/quiz.json    the final quiz, after the last module
```

You write JSON files only. The plugin's scripts check them and turn them into pages and videos. Facts come only from sources you fetched in this session. All paths below are relative to the user's working directory unless they start with `${CLAUDE_PLUGIN_ROOT}`.

**Already started?** If `vla-out/<course-slug>/course.json` exists and the user asks for the next module, skip to step 6 with the first module whose `index.html` doesn't exist yet. If every module is built, go to step 8.

## 0. Preflight

Run step 0 of `${CLAUDE_PLUGIN_ROOT}/skills/visually-learn/SKILL.md` (install, headless Chrome, narration key). With no key, carry on: narrated videos then use the free local voice.

## 1. Intake

Ask four questions in one AskUserQuestion call (rule 6):

| Question | Field in `course.json`'s `learner` | Options |
|---|---|---|
| How much do you know about it already? | `prior` | `none`, `some`, `expert` |
| Do you want the gist, or to use it? | `goal` | `gist`, `use` |
| How much time do you have, in total? | `hours` | e.g. 1, 2, 4, 8 hours |
| What will you use it for? | `purpose` | 2–3 guesses from the subject, plus Other |

## 2. Research the whole subject

Follow the video skill's step 2, for the whole course: 4–8 authoritative sources per module's worth of material, every one fetched and read. Note which sentences support which claim. Every item cites only from this list.

## 3. Outline, backwards

Write `vla-out/<course-slug>/course.json`. The format is `${CLAUDE_PLUGIN_ROOT}/renderer/src/course.ts`. Draft it in this order (backward design, rule 4):

1. **How many modules:** about one per 1–1.5 hours of the learner's `hours`, 2–6 (rule 16). Under 1.5 hours, make one module, not a course.
2. **Outcomes:** 3–5 for a course (1–2 for a single module), each a revised-Bloom verb plus knowledge; `apply` verbs when `goal` is `use`.
3. **Modules, simple to complex.** Module 1 is the course's overview: it teaches the whole subject at its simplest, anchored on an everyday example that fits the learner's `purpose` (rules 1 and 3). Each later module zooms into one theme. A module groups 2–4 lessons that belong together; don't split a theme to fill a count or pad one to fit it.
4. **Each module's objectives** (2–6, each serving an outcome), then what its quiz will ask, in a sentence each.
5. **Each module's lessons**, about 30 minutes each, on 1–2 objectives, in the order the learner takes them (rule 16). Lesson 1 opens with **the overview** (`"role": "epitome"`, usually a video). It teaches the module's *whole* mechanism at its simplest, on one concrete example, end to end. It isn't a list of what's coming.
6. **Each lesson's items: what each objective needs, no more** (rule 16). There's no set number of videos or readings. For each objective, ask:
   - **Does it move, change or build up as a picture?** (a token picked step by step, a packet routed, a distribution sharpening). A **video**, as short as the part allows (6:00 at most).
   - **Is it detail, numbers, a worked calculation, text samples (prompts, code, messages) or something to look up?** A **reading**. Narration can't hold long detail (Leahy & Sweller), and the screen allows 12 words. A reading can come before a video (the background it needs), between videos, or after them.
   - **Does the overview already teach it well enough?** Then nothing more: the check and the quiz cover it.
   - Deep dives are `elaboration`s, each zooming into one part, simple to complex. Video titles have at most 9 words.
7. **A check closes each lesson** (`"kind": "quiz"`, last in the lesson): 3–5 questions on what the module has taught so far (rule 8). The last lesson may leave it out, since the module quiz follows.
8. **The module quiz** (`quiz`), after the last lesson, on every module objective.

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/validate-course.ts" vla-out/<course-slug>/course.json
```

Fix every error until it prints `OK`. Then run the **outline review**: brief a fresh subagent as `${CLAUDE_PLUGIN_ROOT}/skills/visually-learn-course/references/teaching-critic.md` says (curriculum rule 14), fix what it finds in `course.json`, and validate again.

## 4. Pre-quiz and placement

Skip this for a single module. Otherwise offer it to every learner, beginners included. Say up front that wrong answers are expected and make the course work better (rule 7). If they decline, every module stays `teach`.

1. Write `vla-out/<course-slug>/prequiz.json` in the quiz format (`${CLAUDE_PLUGIN_ROOT}/renderer/src/quiz.ts`):
   - **two `single` questions for each module after the first**, 4–8 in all, each naming one of that module's objectives;
   - three answer options as in step 7's rules, plus a last option, "I don't know yet", which is never correct;
   - ask the learner to predict or apply, not to recall a word.
2. Ask them in chat, four questions per AskUserQuestion call. Never show which answer is right until placement is done.
3. Write the answers to `vla-out/<course-slug>/learner.json` as `{ "answers": { "<question-id>": <option index from 0> } }`, then:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/placement.ts" vla-out/<course-slug>/course.json
```

It marks the answers, sets each module's placement and drops the overview item (and a lesson left with nothing else to teach) of a module the learner already knows (`review`: both its questions right; module 1 always stays `teach`). Tell the learner their score per module and which ones became review, with each question's `why`.

## 5. Approval

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/outline.ts" vla-out/<course-slug>/course.json
```

Show `outline.md` in chat: modules with placement and minutes, lessons and their items, objectives, the number of videos and narration characters, and the sources. In one AskUserQuestion call, ask the learner to:
- approve it or ask for changes, including moving a module between `teach` and `review` (a module moved back to `teach` needs its overview item again);
- choose **narrated** (costs one ElevenLabs run per video) or **silent preview** (muted videos with captions, free, narratable later). With no ElevenLabs key, say narrated videos use the free local voice.

Change, validate and regenerate `outline.md` until they approve. **Generate nothing before approval.**

## 6. Build one module

Build the first module that isn't built yet, and only that one (one module per run).

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/module.ts" init vla-out/<course-slug>/course.json <module-id>
```

This writes each item's file, in `NN-<lesson>/NN-<item>/` folders, with what the outline decides: a storyboard's `lesson`, a reading's header and its `fits` link to the overview, and a quiz's objectives with `revisit` links (a check: its own objectives; the module quiz from module 2 on: earlier modules' objectives too). It never overwrites a file that exists. **Don't edit those parts.** Fill in the rest. Each file starts with every course source and a quiz with every objective it might ask about: remove the ones the item doesn't use.

### 6a. The videos, overview first

For each video item, in order, follow the video skill's steps 3–5 (`${CLAUDE_PLUGIN_ROOT}/skills/visually-learn/SKILL.md`), with the item's folder in place of `vla-out/<slug>`. Its `lesson` is already written: keep it.

- **The overview** sets the module's picture: the drawing and the everyday example every later item refers back to.
- **A deep dive zooms in, then out.** Its `activation` scene places its part in the overview ("this is the resolver box from the overview"), drawn as it looked there. Its last scenes put the part back in the whole. One beat of reminder, then the new detail.
- **Use the same colours for the same things** in every video of the course.
- **A prompt, recap or quiz scene reuses a drawing as it ended** (`drawing.from`), and can't show parts. Keep on screen at the end of that scene what those later scenes point at.
- Write each video's open review issues to its `review.md`.

Then, **narrated:** the video skill's steps 6–7. **Silent preview:** render muted and caption from the estimated timings:

```bash
OUT="$PWD/<item-folder>"
(cd "${CLAUDE_PLUGIN_ROOT}" && npx remotion render Lesson "$OUT/video.mp4" --props="$OUT/storyboard.json" --public-dir="$OUT" --muted)
node "${CLAUDE_PLUGIN_ROOT}/scripts/captions.ts" <item-folder>/storyboard.json
```

### 6b. The reading

Fill `reading.json`. The format is `${CLAUDE_PLUGIN_ROOT}/renderer/src/reading.ts`; a finished one is `${CLAUDE_PLUGIN_ROOT}/examples/rag/reading.json`. It shows the format only: don't reuse its content.

- **Add, don't repeat.** It's not the narration written down. It carries the worked example in full with real values, the definitions, and the details and edge cases a video skips.
- **Every heading states its point** ("Search finds the nearest meaning, not the same words").
- **One worked example:** one step per entry, real values, concrete first. It ends with `explain`, a prompt to explain one step to yourself, and `answer`, a model answer to it.
- **Check-yourself questions** after every one or two sections, at least two. Each asks why, predict or compare, not what a word means.
- **Figures:** a `figure` is the end of a scene from one of the module's videos (`"storyboard": "../01-overview/storyboard.json"` in the same lesson, `"../../01-<lesson>/01-overview/storyboard.json"` from another), or a drawing of its own for something the video doesn't show (`"parts"`, `"arrange"`, `"arrows"`, exactly as in an illustration scene). Figures render with nothing highlighted; add `"highlight": true` to a scene figure only when the text refers to the part the video lit last. Put it right after the paragraph that refers to it, with a caption and alt text that says what it shows.
- **Key terms** only for `none` or `some` learners. **No anecdotes, history or trivia** an objective doesn't need.
- **Cite each factual paragraph, step, term and answer.** Inline text allows only `` `code` `` and `**bold**`.
- 600–1,800 words, sections of at most 350.

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/validate-reading.ts" <item-folder>/reading.json
```

Build its page in 6d, after the teaching review.

### 6c. The checks and the quiz

Fill each lesson's check and the module quiz's `quiz.json`. The format is `${CLAUDE_PLUGIN_ROOT}/renderer/src/quiz.ts`; a finished one is `${CLAUDE_PLUGIN_ROOT}/examples/rag/quiz.json`. It shows the format only.

- **A check has 3–5 questions** on objectives the module has taught so far, and never looks back at earlier modules. It's practice on the way: the same rules below, smaller.
- **The module quiz has 5–10 questions.** Each checks one objective, at that objective's level. Ask the learner to predict, choose why or apply the idea to a new case, never to recall the video's wording.
- **From module 2 on, about one in four looks back** (20–40%): questions on an earlier module's objective, marked `"review": true` (rule 9).
- **Interleave look-alikes** (rule 10): when two ideas are easy to confuse, alternate their questions instead of grouping them.
- **Single choice:** three options by default. Use four or five only when there are that many plausible wrong answers.
- **Wrong options are real misconceptions,** alike in length and grammar to the right one. No "all of the above" or "none of the above", and no negative stems ("Which is NOT…").
- **Every option has a `why`** saying why it's right or wrong, with sources.
- Use `number` and `exact` only when the answer is a number, or a word or two that can't be phrased another way.

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/validate-quiz.ts" <item-folder>/quiz.json
```

The validator also rejects cues that give answers away: a right option much longer than the wrong ones, a quiz whose right option is usually the longest, "always" or "never" in an option, and negative stems. Even out the lengths or reword; don't pad.

### 6d. Teaching review, then the pages

First run every code check on the module at once (each item's validator, then each check's size and the quiz's look-back rules), and fix until it prints `OK`:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/module.ts" check vla-out/<course-slug>/course.json <module-id>
```

Then the review loop (curriculum rule 15), each pass a fresh subagent briefed as `${CLAUDE_PLUGIN_ROOT}/skills/visually-learn-course/references/teaching-critic.md` says:

1. **Module review**, with this module's readings, checks, quiz and video storyboards. Fix what it finds. Check the facts in any text it proposes before you use it.
2. **Source check**, with the same files and the list of what you changed. Fix what it finds.
3. **Second look**, at the changed items only: `module.ts check`, then the module review's checks on those items. At most two rounds in all. Put anything still open in the videos' `review.md`, with why.

The learner's own pass in step 7 is the last stage of this loop: the module isn't done until they've taken it. Then build the pages (each reading after its videos are final: scene figures are taken from them):

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/reading.ts" <item-folder>/reading.json
node "${CLAUDE_PLUGIN_ROOT}/scripts/quiz.ts" <item-folder>/quiz.json
```

### 6e. The module page

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/module.ts" index vla-out/<course-slug>/course.json <module-id>
```

It fails while any item isn't built, or while the quiz doesn't look back the right amount, and names what's wrong. It also rewrites the course page.

## 7. Report, then wait

Give the learner:
- the module's `index.html` (and the course's) and the order to take it in;
- each video's length, and whether it's narrated or a silent preview;
- each lesson's reading time and the number of check and quiz questions;
- the sources, and anything left out because the sources didn't support it;
- every open issue from each video's `review.md`. Never hide one.

Ask them to work through each lesson with its check, take the module quiz and paste the result (the page's **Copy results** button) into the chat, plus anything that confused them. This is the learner tryout (curriculum rule 15): fix what it shows before calling the module done. **Stop here.** Build the next module only when they ask for it; use a quiz result below 80% on an objective to point them back to its `revisit` items first.

## 8. The final quiz

After the last module, when the learner asks for it:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/module.ts" init vla-out/<course-slug>/course.json final
```

Fill `NN-final/quiz.json` by step 6c's rules: 10–15 questions, at least one on every module, look-alikes interleaved, no `review` marks. Remove the objectives you don't ask about. Give it step 6d's module review, with the final quiz and every module's storyboards. Then:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/validate-quiz.ts" vla-out/<course-slug>/NN-final/quiz.json
node "${CLAUDE_PLUGIN_ROOT}/scripts/quiz.ts" vla-out/<course-slug>/NN-final/quiz.json
node "${CLAUDE_PLUGIN_ROOT}/scripts/module.ts" index vla-out/<course-slug>/course.json final
```
