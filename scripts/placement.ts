// Pre-quiz placement (claude/specs/curriculum.md, "Course" → "Pre-quiz and placement").
// Usage: node scripts/placement.ts <course.json>
//   reads prequiz.json (the quiz format) and learner.json ({ "answers": { "<question-id>": <option index> } }) beside it,
//   marks the answers, sets each module's placement in course.json and records it in learner.json.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Course } from "../renderer/src/course.ts";
import type { Quiz } from "../renderer/src/quiz.ts";
import { type Answer, mark } from "./quiz-mark.ts";
import { readJson } from "./page.ts";
import { check as checkCourse } from "./validate-course.ts";
import { check as checkQuiz } from "./validate-quiz.ts";

const PER_MODULE = 2; // one lucky guess among three options would pass a module a third of the time
const QUESTIONS = { min: 4, max: 8 }; // default
const DONT_KNOW = /^i don['’]t know/i;

// The pre-quiz's own rules, on top of the quiz format's: single choice, a course objective, an "I don't know yet" option.
export const checkPrequiz = (course: Course, prequiz: Quiz): string[] => {
  const errors = checkQuiz(prequiz).map((e) => `[prequiz] ${e}`);
  if (errors.length) return errors;
  const objectives = new Set(course.modules.flatMap((m) => m.objectives.map((o) => o.id)));
  const n = prequiz.questions.length;
  if (n < QUESTIONS.min || n > QUESTIONS.max) errors.push(`[prequiz] ${n} questions; a pre-quiz has ${QUESTIONS.min}–${QUESTIONS.max}`);
  for (const q of prequiz.questions) {
    const at = `[prequiz] question "${q.id}"`;
    if (q.type !== "single") { errors.push(`${at}: pre-quiz questions are single choice, asked in chat`); continue; }
    if (!objectives.has(q.objective)) errors.push(`${at}: "${q.objective}" isn't one of the course's module objectives`);
    const dontKnow = q.options.find((o) => DONT_KNOW.test(o.text));
    if (!dontKnow) errors.push(`${at}: needs an "I don't know yet" option`);
    else if (dontKnow.correct) errors.push(`${at}: "I don't know yet" can't be the right answer`);
  }
  return errors;
};

export type Placement = { module: string; right: number; total: number; placement: "teach" | "review" };

// A module is review only when it has at least PER_MODULE questions and every one is right (rule 6).
// The first module is the course's overview and always stays teach (rule 1).
export const place = (course: Course, prequiz: Quiz, answers: Record<string, Answer | undefined>): Placement[] => {
  const marked = mark(prequiz, answers).questions;
  return course.modules.map((m, i) => {
    const own = new Set(m.objectives.map((o) => o.id));
    const mine = marked.filter((_, k) => own.has(prequiz.questions[k].objective));
    const right = mine.filter((q) => q.correct).length;
    const known = i > 0 && mine.length >= PER_MODULE && right === mine.length;
    return { module: m.id, right, total: mine.length, placement: known ? "review" : "teach" };
  });
};

// A review module drops its overview item (rule 6), and any lesson left with nothing to teach, its check included.
// A module placed back in teach keeps what it has.
export const applyPlacement = (course: Course, placements: Placement[]): Course => ({
  ...course,
  modules: course.modules.map((m, i) => placements[i].placement === "review"
    ? {
      ...m, placement: "review",
      lessons: m.lessons?.map((l) => ({ ...l, items: l.items.filter((it) => it.kind === "quiz" || it.role !== "epitome") }))
        .filter((l) => l.items.some((it) => it.kind !== "quiz")),
    }
    : { ...m, placement: "teach" }),
});

if (import.meta.main) {
  const path = process.argv[2];
  const usage = "Usage: node scripts/placement.ts <path/to/course.json>   (reads prequiz.json and learner.json beside it)";
  const course = readJson(path, usage) as Course;
  const dir = dirname(path!);
  const prequiz = readJson(join(dir, "prequiz.json"), usage) as Quiz;
  const learnerPath = join(dir, "learner.json");
  const learner = readJson(learnerPath, usage) as { answers?: Record<string, Answer> };
  const errors = [...checkCourse(course), ...checkPrequiz(course, prequiz)];
  const unknown = Object.keys(learner.answers ?? {}).filter((id) => !prequiz.questions.some((q) => q.id === id));
  if (unknown.length) errors.push(`[learner] answers for unknown questions: ${unknown.join(", ")}`);
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exit(1);
  }
  const placements = place(course, prequiz, learner.answers ?? {});
  writeFileSync(path!, `${JSON.stringify(applyPlacement(course, placements), null, 2)}\n`);
  writeFileSync(learnerPath, `${JSON.stringify({ ...learner, placement: placements }, null, 2)}\n`);
  for (const p of placements) console.log(`${p.placement.padEnd(6)} ${p.module}  (${p.right}/${p.total} right)`);
}
