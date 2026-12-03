// Checks a quiz.json against claude/specs/quiz.md: the schema, then the item-writing and alignment rules code can see.
// Usage: node scripts/validate-quiz.ts <quiz.json>   → exit 0 if valid, 1 with one line per problem
import { readFileSync } from "node:fs";
import { Quiz } from "../renderer/src/quiz.ts";

const QUESTIONS = { min: 3, max: 15 }; // hard limits; the skill aims for 5–10 (quiz.md rule 8)
const SINGLE_OPTIONS = { min: 2, max: 5 }; // three by default (Rodriguez 2005)
const MULTIPLE_OPTIONS = { min: 3, max: 6 };
const MAX_EXACT_WORDS = 5;
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const CATCH_ALL = /\b(all|none) of the above\b/i; // Haladyna, Downing & Rodriguez 2002
const DETERMINER = /\b(always|never|completely|absolutely)\b/i; // specific determiners mark an option as wrong (same)
const NEGATIVE_STEM = [/\b(NOT|EXCEPT)\b/, /\bwhich\b[^?]*\b(is|are|does|do)\s+not\b/i];
const LENGTH_CUE = 1.25; // default: a right option this much longer than every wrong one stands out
const LONGEST_SHARE = 0.5; // default: right option longest in more than half of a quiz's choice questions (chance: a third)
const LONGEST_MIN_QUESTIONS = 4;

export const check = (input: unknown): string[] => {
  const parsed = Quiz.safeParse(input);
  if (!parsed.success) return parsed.error.issues.map((i) => `[schema] ${i.path.join(".") || "(root)"}: ${i.message}`);
  const quiz = parsed.data;
  const errors: string[] = [];
  const objectiveIds = new Set(quiz.objectives.map((o) => o.id));
  const sourceIds = new Set(quiz.sources.map((s) => s.id));

  const ids = [...quiz.objectives.map((o) => o.id), ...quiz.sources.map((s) => s.id), ...quiz.questions.map((q) => q.id)];
  const seen = new Set<string>();
  for (const id of ids) {
    if (!KEBAB.test(id)) errors.push(`[id] "${id}" isn't kebab-case`);
    if (seen.has(id)) errors.push(`[id] "${id}" is used twice`);
    seen.add(id);
  }
  for (const s of quiz.sources) if (!s.url.startsWith("https://")) errors.push(`[source] "${s.id}": url must be a public https:// address`);
  if (quiz.questions.length < QUESTIONS.min || quiz.questions.length > QUESTIONS.max) {
    errors.push(`[size] ${quiz.questions.length} questions; a quiz has ${QUESTIONS.min}–${QUESTIONS.max} (aim for 5–10)`);
  }
  for (const o of quiz.objectives) {
    if (!quiz.questions.some((q) => q.objective === o.id)) errors.push(`[alignment] objective "${o.id}" has no question`);
  }
  const cites = (at: string, list: string[] | undefined) => {
    for (const s of list ?? []) if (!sourceIds.has(s)) errors.push(`[source] ${at}: unknown source "${s}"`);
  };

  let choice = 0;
  let rightLongest = 0;
  for (const q of quiz.questions) {
    const at = `question "${q.id}"`;
    if (!objectiveIds.has(q.objective)) errors.push(`[alignment] ${at}: unknown objective "${q.objective}"`);
    if (NEGATIVE_STEM.some((r) => r.test(q.prompt))) errors.push(`[item-writing] ${at}: negative stem; ask what is, not what isn't`);
    if (q.type === "single" || q.type === "multiple") {
      const right = q.options.filter((o) => o.correct).map((o) => o.text.length);
      const wrong = q.options.filter((o) => !o.correct).map((o) => o.text.length);
      if (right.length && wrong.length) {
        choice++;
        if (Math.max(...right) > Math.max(...wrong)) rightLongest++;
        if (Math.min(...right) >= LENGTH_CUE * Math.max(...wrong)) errors.push(`[item-writing] ${at}: the right option is ${LENGTH_CUE}× or more longer than every wrong option; make them alike in length`);
      }
    }
    switch (q.type) {
      case "single":
      case "multiple": {
        const range = q.type === "single" ? SINGLE_OPTIONS : MULTIPLE_OPTIONS;
        const right = q.options.filter((o) => o.correct).length;
        if (q.options.length < range.min || q.options.length > range.max) errors.push(`[options] ${at}: ${q.options.length} options; ${q.type} takes ${range.min}–${range.max}`);
        if (q.type === "single" && right !== 1) errors.push(`[options] ${at}: single choice needs exactly one correct option, has ${right}`);
        if (q.type === "multiple" && (right === 0 || right === q.options.length)) errors.push(`[options] ${at}: multiple choice needs at least one correct and one wrong option`);
        q.options.forEach((o, i) => {
          if (CATCH_ALL.test(o.text)) errors.push(`[item-writing] ${at} option ${i + 1}: no "all of the above" or "none of the above"`);
          const word = DETERMINER.exec(o.text)?.[1];
          if (word) errors.push(`[item-writing] ${at} option ${i + 1}: "${word}" marks an option as wrong; say what happens instead`);
          cites(`${at} option ${i + 1}`, o.sources);
        });
        break;
      }
      case "number":
        if (!Number.isFinite(q.answer)) errors.push(`[number] ${at}: answer must be a finite number`);
        if (!(q.tolerance >= 0)) errors.push(`[number] ${at}: tolerance can't be negative`);
        cites(at, q.sources);
        break;
      case "exact":
        if (q.accept.length === 0) errors.push(`[exact] ${at}: needs at least one accepted answer`);
        for (const form of q.accept) {
          if (form.trim().split(/\s+/).length > MAX_EXACT_WORDS) errors.push(`[exact] ${at}: "${form}" is over ${MAX_EXACT_WORDS} words`);
        }
        cites(at, q.sources);
        break;
    }
  }
  if (choice >= LONGEST_MIN_QUESTIONS && rightLongest > LONGEST_SHARE * choice) {
    errors.push(`[item-writing] the right option is the longest in ${rightLongest} of ${choice} choice questions; a learner who picks the longest wins. Even out lengths`);
  }
  return errors;
};

if (import.meta.main) {
  const path = process.argv[2];
  if (!path) {
    console.error("Usage: node scripts/validate-quiz.ts <path/to/quiz.json>");
    process.exit(1);
  }
  let input: unknown;
  try {
    input = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    console.error(`Can't read ${path}: ${(error as Error).message}`);
    process.exit(1);
  }
  const errors = check(input);
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exit(1);
  }
  console.log(`OK: ${(input as Quiz).questions.length} questions.`);
}
