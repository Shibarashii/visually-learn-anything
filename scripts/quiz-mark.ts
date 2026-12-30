// Marks a quiz (claude/specs/quiz.md, "Question types and marking"). Used by the quiz page and the tests, so the
// two can't disagree. It is inlined into the page with its types stripped: keep it free of runtime imports.
import type { Question, Quiz } from "../renderer/src/quiz.ts";

// Below this share of an objective's questions, the page sends the learner back to it (quiz.md rule 6; a default,
// not a finding: Open Question 1).
export const MASTERY = 0.8;

// One answer per question id: an option index (single), option indexes (multiple), or the typed text (number, exact).
export type Answer = number | number[] | string;
export type Marked = { id: string; correct: boolean; answered: boolean };
export type ObjectiveScore = { id: string; right: number; total: number; mastered: boolean };

// Short answers: Unicode NFKC, trimmed, lower-cased, inner spaces collapsed.
export const normalise = (s: string) => s.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");

// Spaces and thousands commas are ignored; "." is the decimal point (English only). NaN when it isn't a number.
export const parseNumber = (s: string) => {
  const t = s.replace(/[\s,]/g, "");
  return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(t) ? Number(t) : NaN;
};

const answered = (a: Answer | undefined) =>
  a !== undefined && (Array.isArray(a) ? a.length > 0 : typeof a === "string" ? a.trim() !== "" : true);

export const markQuestion = (q: Question, a: Answer | undefined): boolean => {
  if (!answered(a)) return false;
  switch (q.type) {
    case "single": return typeof a === "number" && q.options[a]?.correct === true;
    case "multiple": { // all or nothing: exactly the correct set
      if (!Array.isArray(a)) return false;
      const picked = new Set(a);
      return q.options.every((o, i) => (o.correct === true) === picked.has(i));
    }
    case "number": {
      const n = parseNumber(String(a));
      return Number.isFinite(n) && Math.abs(n - q.answer) <= q.tolerance + 1e-9;
    }
    case "exact": return typeof a === "string" && q.accept.some((form) => normalise(form) === normalise(a));
  }
};

export const mark = (quiz: Quiz, answers: Record<string, Answer | undefined>) => {
  const questions: Marked[] = quiz.questions.map((q) => ({ id: q.id, correct: markQuestion(q, answers[q.id]), answered: answered(answers[q.id]) }));
  const objectives: ObjectiveScore[] = quiz.objectives.map((o) => {
    const mine = questions.filter((m, i) => quiz.questions[i].objective === o.id);
    const right = mine.filter((m) => m.correct).length;
    return { id: o.id, right, total: mine.length, mastered: mine.length > 0 && right / mine.length >= MASTERY };
  });
  return { score: questions.filter((m) => m.correct).length, total: questions.length, questions, objectives };
};

// Passed: at least MASTERY of the questions right (pages.md, "progress": the quiz then counts as done).
export const passed = ({ score, total }: { score: number; total: number }) => total > 0 && score / total >= MASTERY;

// The text "Copy results" puts on the clipboard, for pasting into chat (quiz.md, "The page").
export const summary = (quiz: Quiz, result: ReturnType<typeof mark>) => [
  `Quiz: ${quiz.title} — ${result.score}/${result.total}`,
  ...result.objectives.map((s, i) => `${s.id} ${quiz.objectives[i].text}: ${s.right}/${s.total}${s.mastered ? "" : ` (below ${MASTERY * 100}%)`}`),
  `Missed: ${result.questions.filter((m) => !m.correct).map((m) => m.id).join(", ") || "none"}`,
].join("\n");

// Quiz text cut at its `code`: every second piece is code. A backtick with no partner stays as it is.
export const codePieces = (s: string) => s.split(/`([^`]+)`/);
