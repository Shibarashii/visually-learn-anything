// Checks a practice.json against claude/specs/practice.md: the schema, then the rules code can see. Rule 1 (a whole,
// real task at the objective's level) and the hints' order from nudge to answer are judged in review.
// Usage: node scripts/validate-practice.ts <practice.json>   → exit 0 if valid, 1 with one line per problem
import { isWorked, Practice } from "../renderer/src/practice.ts";
import { inlineRuns } from "../renderer/src/reading.ts";
import { readJson } from "./page.ts";

// Defaults, no source sets them (practice.md rules 4, 7 and 11).
export const STEPS = { min: 3, max: 8 };
export const MINUTES = { min: 10, max: 45 };
export const HINTS = { min: 1, max: 3 };
export const CHECKS = { min: 2, max: 5 };
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const check = (input: unknown): string[] => {
  const parsed = Practice.safeParse(input);
  if (!parsed.success) return parsed.error.issues.map((i) => `[schema] ${i.path.join(".") || "(root)"}: ${i.message}`);
  const p = parsed.data;
  const errors: string[] = [];
  const objectiveIds = new Set(p.objectives.map((o) => o.id));
  const sourceIds = new Set(p.sources.map((s) => s.id));
  const stepIds = new Set(p.steps.map((s) => s.id));

  const seen = new Set<string>();
  for (const id of [...p.objectives.map((o) => o.id), ...p.sources.map((s) => s.id), ...p.steps.map((s) => s.id)]) {
    if (!KEBAB.test(id)) errors.push(`[id] "${id}" isn't kebab-case`);
    if (seen.has(id)) errors.push(`[id] "${id}" is used twice`);
    seen.add(id);
  }
  for (const s of p.sources) if (!s.url.startsWith("https://")) errors.push(`[source] "${s.id}": url must be a public https:// address`);
  const cites = (at: string, list: string[] | undefined) => {
    for (const s of list ?? []) if (!sourceIds.has(s)) errors.push(`[source] ${at}: unknown source "${s}"`);
  };
  const inline = (at: string, s: string | undefined) => {
    if (s === undefined) return;
    for (const problem of new Set(inlineRuns(s).problems)) errors.push(`[markup] ${at}: ${problem}; only \`code\` and **bold** are allowed`);
  };

  if (p.minutes < MINUTES.min || p.minutes > MINUTES.max) errors.push(`[size] ${p.minutes} minutes; a practice takes ${MINUTES.min}–${MINUTES.max} (rule 11)`);
  inline("task", p.task);
  if (p.fits) inline("fits", p.fits.text);

  // Rule 9: setup cites the tool's official docs.
  p.setup?.forEach((s, i) => {
    inline(`setup ${i + 1}`, s.text);
    if (!s.sources?.length) errors.push(`[source] setup ${i + 1}: a setup step cites the tool's docs (rule 9)`);
    cites(`setup ${i + 1}`, s.sources);
  });

  // Rules 3–5: steps, hints and backward fading.
  if (p.steps.length < STEPS.min || p.steps.length > STEPS.max) errors.push(`[size] ${p.steps.length} steps; a practice has ${STEPS.min}–${STEPS.max} (rule 11)`);
  let learnersSeen = false;
  for (const step of p.steps) {
    const at = `step "${step.id}"`;
    inline(at, step.text);
    inline(`${at} solution`, step.solution.text);
    cites(`${at} solution`, step.solution.sources);
    for (const o of step.objectives) if (!objectiveIds.has(o)) errors.push(`[alignment] ${at}: unknown objective "${o}"`);
    if (isWorked(step)) {
      if (learnersSeen) errors.push(`[fading] ${at}: a worked step comes before every step the learner does (backward fading, rule 5)`);
      if (p.learner.prior === "expert") errors.push(`[fading] ${at}: an expert learner gets no worked steps (expertise reversal, rule 5)`);
    } else {
      learnersSeen = true;
      const n = step.hints.length;
      if (n < HINTS.min || n > HINTS.max) errors.push(`[hints] ${at}: ${n} hints; a step has ${HINTS.min}–${HINTS.max} (rule 4)`);
      step.hints.forEach((h, k) => { inline(`${at} hint ${k + 1}`, h.text); cites(`${at} hint ${k + 1}`, h.sources); });
    }
  }
  if (!learnersSeen) errors.push(`[fading] every step is worked; at least one is the learner's (rule 5), or it's a worked example`);
  for (const o of p.objectives) {
    if (!p.steps.some((s) => s.objectives.includes(o.id))) errors.push(`[alignment] objective "${o.id}" has no step`);
  }

  // Rules 6–8: what success looks like, the learner's own checks, the worked solution's prompt.
  inline("expected", p.expected.text);
  cites("expected", p.expected.sources);
  const n = p.checks.length;
  if (n < CHECKS.min || n > CHECKS.max) errors.push(`[checks] ${n} checks; a practice has ${CHECKS.min}–${CHECKS.max} (rule 7)`);
  p.checks.forEach((c, i) => {
    inline(`check ${i + 1}`, c.text);
    inline(`check ${i + 1} ifNot`, c.ifNot);
    if (c.step !== undefined && !stepIds.has(c.step)) errors.push(`[checks] check ${i + 1}: no step "${c.step}"`);
  });
  inline("explain", p.explain);
  inline("answer", p.answer);
  return errors;
};

if (import.meta.main) {
  const path = process.argv[2];
  const input = readJson(path, "Usage: node scripts/validate-practice.ts <path/to/practice.json>");
  const errors = check(input);
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exit(1);
  }
  const p = input as Practice;
  console.log(`OK: ${p.steps.length} steps, about ${p.minutes} min.`);
}
