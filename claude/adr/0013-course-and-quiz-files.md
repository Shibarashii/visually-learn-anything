# ADR 0013: Courses and quizzes get their own files; quizzes are marked in a static page

- **Status:** Accepted (2026-12-03). The user approved the formats in [specs/curriculum.md](../specs/curriculum.md).
- **Date:** 2026-12-03

## Context

The user wants courses: modules of videos, readings and quizzes, sequenced from the big picture to the parts (sub-spec [specs/curriculum.md](../specs/curriculum.md)). Quizzes must be marked automatically when the learner submits them.

Today the only format is the storyboard: one video, with a `lesson` block (topic, learner, objectives, sources) and a `video` block. ADR 0001 kept `lesson` free of video-specific fields so a later format could reuse it.

## Options

1. **Grow the storyboard** into a course: a top-level list of modules, each holding full storyboards. Rejected:
   - One file would hold every video's scenes, so editing one video means rewriting the course file.
   - Every storyboard tool (`validate`, `tts`, `stills`, `lint`, render) would need to learn the new shape.
   - It changes the storyboard schema, which every example depends on.
2. **A course file that points to items** (chosen). `course.json` holds the outline: outcomes, modules, objectives, and items by kind (`video`, `reading`, `quiz`). Each video item is an ordinary storyboard in its own folder, run through the unchanged pipeline. Its `lesson` block is filled from the course item.
3. **Quizzes inside the storyboard** as a new scene type. Rejected: a quiz the learner answers isn't video. The video's own `quiz` scene stays as it is (a recall prompt with a shown answer).

For marking quizzes:

1. **A static HTML page** generated from `quiz.json` that marks in the browser (chosen). No server, no account, no dependency; it works offline and opens from the output folder.
2. **Marking in chat** by Claude. Kept for the pre-quiz, where Claude needs the answers to tailor the course. Rejected for module quizzes: it costs a session each time and can't run without Claude.
3. **A local web server** or an LMS. Rejected for now: more moving parts, and sending results anywhere is ask-first.

## Decision

- `course.json` and `quiz.json` each get one zod schema in one new file next to `renderer/src/storyboard.ts`. The course schema imports the lesson schema; it never copies it.
- The storyboard schema doesn't change.
- `quiz.html` is self-contained. Its marking function is plain TypeScript, also imported by a test, so the page and the tests can't disagree.
- Only answers code can mark: single choice, multiple choice, a number with a tolerance, and an exact short answer with accepted forms.

## Consequences

- The video pipeline is untouched. A course run is the skill calling it once per video item.
- The answer key is visible in the page source. Fine for self-study; not for graded exams.
- Scores stay in the browser. Claude only learns them if the learner pastes them back (sub-spec, Open Question 1).
- ponytail: no specialization file. Add one (a list of courses) when one course works end to end.
