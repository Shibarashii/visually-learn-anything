---
name: visually-learn-course
description: Turn a subject ("how the internet works") into a module of a course - an overview video, deep-dive videos, a reading and a self-marking quiz - outlined from cited sources, approved by the learner, and built big picture first. Use when the user wants to learn a whole subject rather than one mechanism, asks for a course, module or curriculum, or runs /visually-learn-course.
argument-hint: <subject, e.g. how the internet works>
---

# Visually learn: a module

Build one module of a course on `$ARGUMENTS`: the big picture first, then its parts, then a quiz. The output goes in `./vla-out/<course-slug>/` in the user's working directory:

```
course.json                 the approved outline
01-<module-id>/
  index.html                the module's start page: items in order, with links
  01-<item-id>/             one folder per item: a video, a reading or a quiz
```

You write JSON files only. The plugin's scripts check them and turn them into pages and videos. Facts come only from sources you fetched in this session. All paths below are relative to the user's working directory unless they start with `${CLAUDE_PLUGIN_ROOT}`.

*This skill covers one module. Intake questions about time and purpose, a pre-quiz and courses of several modules come later.*

## 0. Preflight

Run step 0 of `${CLAUDE_PLUGIN_ROOT}/skills/visually-learn/SKILL.md` (install, headless Chrome, narration key).

## 1. Learner check

As in the video skill's step 1: ask the learner's **prior knowledge** (`none`, `some`, `expert`) and **goal** (`gist`, `use`) in one AskUserQuestion call. They set `learner` in `course.json` and every item's file.

## 2. Research the whole module

Follow the video skill's step 2, for the module as a whole: 4–8 authoritative sources, every one fetched and read. Note which sentences support which claim. Every item cites only from this list.

## 3. Outline, backwards

Write `vla-out/<course-slug>/course.json` with one module. The format is `${CLAUDE_PLUGIN_ROOT}/renderer/src/course.ts`. Draft it in this order (backward design):

1. **Outcome:** what the learner can do after the module. 1–2 outcomes, each a revised-Bloom verb plus knowledge.
2. **Objectives:** 1–3, each serving an outcome.
3. **What the quiz will ask** for each objective, in a sentence. You'll write the questions in step 7.
4. **Items**, in the order the learner takes them:
   - **The overview first** (`"role": "epitome"`, usually a video). It teaches the *whole* mechanism at its simplest, on one concrete everyday example, end to end. It isn't a list of what's coming.
   - **Deep dives** (`elaboration`), each zooming into one part of the overview, simple to complex. Usually 2 videos.
   - **One reading** that carries the worked example in full and the details a video can't hold.
   - **The quiz, last.**
   - 3–6 items. Video titles have at most 9 words.

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/validate-course.ts" vla-out/<course-slug>/course.json
```

Fix every error until it prints `OK`.

## 4. Approval

Show the outline in chat as a short table: each item in order, its kind, title and objective. Give the source list and the number of videos. Each video costs one narration run, so say roughly how many characters that will be (about 2,500 per 3-minute video). Ask the learner to approve or change it (AskUserQuestion). Change and validate again until they approve. **Generate nothing before approval.**

## 5. Start the items

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/module.ts" init vla-out/<course-slug>/course.json <module-id>
```

This writes each item's file with what the outline decides: a storyboard's `lesson`, a reading's header and its `fits` link to the overview, and a quiz's objectives with `revisit` links. It never overwrites a file that exists. **Don't edit those parts.** Fill in the rest. Each file starts with every course source: remove the ones that item doesn't cite.

## 6. The videos, overview first

For each video item, in order, follow the video skill's steps 3–7 (`${CLAUDE_PLUGIN_ROOT}/skills/visually-learn/SKILL.md`), with the item's folder in place of `vla-out/<slug>`. Its `lesson` is already written: keep it. The skill's steps 6 and 7 narrate (which costs money) and render; the approval in step 4 covers them.

- **The overview** sets the module's picture: the drawing and the everyday example every later item refers back to.
- **A deep dive zooms in, then out.**
  - Its `activation` scene places its part in the overview: "this is the resolver box from the overview". Draw that part as it looked there.
  - Its last scenes put the part back in the whole.
  - Don't re-teach the overview: one beat of reminder, then the new detail.
- Use the same colours for the same things in every video of the module.

## 7. The reading

Fill `reading.json`. The format is `${CLAUDE_PLUGIN_ROOT}/renderer/src/reading.ts`; a finished one is `${CLAUDE_PLUGIN_ROOT}/examples/rag/reading.json`. It shows the format only: don't reuse its content.

- **Add, don't repeat.** It's not the narration written down. It carries the worked example in full with real values, the definitions, and the details and edge cases a video skips.
- **Every heading states its point** ("Search finds the nearest meaning, not the same words").
- **One worked example:**
  - one step per entry, real values, concrete first;
  - it ends with `explain`, a prompt to explain one step to yourself;
  - `answer` is a model answer to that prompt.
- **Check-yourself questions** after every one or two sections, at least two. Each asks why, predict or compare, not what a word means.
- **Figures:**
  - a `figure` is the end of a scene from one of the module's videos (`"storyboard": "../01-overview/storyboard.json"`);
  - put it right after the paragraph that refers to it;
  - give it a caption, and alt text that says what it shows.
- **Key terms** only for `none` or `some` learners.
- **No anecdotes, history or trivia** an objective doesn't need.
- **Cite each factual paragraph, step, term and answer.** Inline text allows only `` `code` `` and `**bold**`.
- 600–1,800 words, sections of at most 350.

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/validate-reading.ts" <item-folder>/reading.json
node "${CLAUDE_PLUGIN_ROOT}/scripts/reading.ts" <item-folder>/reading.json
```

## 8. The quiz

Fill `quiz.json`. The format is `${CLAUDE_PLUGIN_ROOT}/renderer/src/quiz.ts`; a finished one is `${CLAUDE_PLUGIN_ROOT}/examples/rag/quiz.json`. It shows the format only.

- **5–10 questions.** Each checks one objective, at that objective's level. Ask the learner to predict, choose why or apply the idea to a new case, never to recall the video's wording.
- **Single choice:** three options by default. Use four or five only when there are that many plausible wrong answers.
- **Wrong options are real misconceptions,** alike in length and grammar to the right one. No "all of the above" or "none of the above", and no negative stems ("Which is NOT…").
- **Every option has a `why`** saying why it's right or wrong, with sources.
- Use `number` and `exact` only when the answer is a number, or a word or two that can't be phrased another way.

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/validate-quiz.ts" <item-folder>/quiz.json
node "${CLAUDE_PLUGIN_ROOT}/scripts/quiz.ts" <item-folder>/quiz.json
```

## 9. The module page

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/module.ts" index vla-out/<course-slug>/course.json <module-id>
```

It fails while any item isn't built, and names what's missing.

## 10. Report

Give the learner:
- the path to the module's `index.html` and the order to take it in;
- each video's length;
- the reading time and the number of quiz questions;
- the sources;
- anything left out because the sources didn't support it;
- every open issue from each video's `review.md`. Never hide one.

Ask them to take the quiz and paste the result (the page's **Copy results** button) into the chat.
