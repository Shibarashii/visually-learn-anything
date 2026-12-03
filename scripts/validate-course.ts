// Checks a course.json outline against claude/specs/curriculum.md ("Module" → "The outline"): ids, sources,
// item order and alignment. Simple-to-complex order within a module is judged in review.
// Usage: node scripts/validate-course.ts <course.json>   → exit 0 if valid, 1 with one line per problem
import { Course } from "../renderer/src/course.ts";
import { readJson } from "./page.ts";

const ITEMS = { min: 3, max: 6 }; // defaults (curriculum "Module")
const OBJECTIVES = { min: 1, max: 3 }; // rule 5
const MAX_VIDEO_TITLE_WORDS = 9; // the intro card's cap (ADR 0012)
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const check = (input: unknown): string[] => {
  const parsed = Course.safeParse(input);
  if (!parsed.success) return parsed.error.issues.map((i) => `[schema] ${i.path.join(".") || "(root)"}: ${i.message}`);
  const course = parsed.data;
  const errors: string[] = [];

  // Ids: course-wide for outcomes, sources, modules and objectives; per module for items.
  const unique = (ids: string[], where: string) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (!KEBAB.test(id)) errors.push(`[id] ${where}"${id}" isn't kebab-case`);
      if (seen.has(id)) errors.push(`[id] ${where}"${id}" is used twice`);
      seen.add(id);
    }
  };
  unique([...course.outcomes.map((o) => o.id), ...course.sources.map((s) => s.id), ...course.modules.map((m) => m.id),
    ...course.modules.flatMap((m) => m.objectives.map((o) => o.id))], "");
  for (const s of course.sources) if (!s.url.startsWith("https://")) errors.push(`[source] "${s.id}": url must be a public https:// address`);

  const outcomes = new Set(course.outcomes.map((o) => o.id));
  const served = new Set<string>();
  for (const m of course.modules) {
    const at = `module "${m.id}"`;
    unique(m.items.map((i) => i.id), `${at} item `);
    if (m.items.length < ITEMS.min || m.items.length > ITEMS.max) errors.push(`[size] ${at}: ${m.items.length} items; a module has ${ITEMS.min}–${ITEMS.max}`);
    if (m.objectives.length < OBJECTIVES.min || m.objectives.length > OBJECTIVES.max) errors.push(`[size] ${at}: ${m.objectives.length} objectives; a module has ${OBJECTIVES.min}–${OBJECTIVES.max}`);
    for (const o of m.objectives) {
      if (outcomes.has(o.outcome)) served.add(o.outcome);
      else errors.push(`[alignment] ${at} objective "${o.id}": unknown outcome "${o.outcome}"`);
    }

    // Order: epitome first in a teach module, none in a review module, one quiz, last (rules 1, 6, 8).
    const epitomes = m.items.filter((i) => i.kind !== "quiz" && i.role === "epitome");
    const first = m.items[0];
    if (m.placement === "teach") {
      if (first.kind === "quiz" || first.role !== "epitome") errors.push(`[order] ${at}: a module starts with its epitome, the overview of the whole (rule 1); "${first.id}" isn't one`);
      if (epitomes.length > 1) errors.push(`[order] ${at}: ${epitomes.length} epitome items; a module has one`);
    } else if (epitomes.length) errors.push(`[order] ${at}: a review module has no epitome (rule 6); drop "${epitomes[0].id}"`);
    const quizzes = m.items.filter((i) => i.kind === "quiz");
    if (quizzes.length !== 1) errors.push(`[order] ${at}: ${quizzes.length} quiz items; a module ends with exactly one (rule 8)`);
    else if (m.items.at(-1)!.kind !== "quiz") errors.push(`[order] ${at}: the quiz comes last (rule 8)`);

    // Alignment (rule 4): items teach the module's own objectives, every objective is taught and quizzed.
    const own = new Set(m.objectives.map((o) => o.id));
    for (const item of m.items) {
      for (const o of item.objectives) if (!own.has(o)) errors.push(`[alignment] ${at} item "${item.id}": objective "${o}" isn't this module's`);
      if (item.kind === "video" && item.title.trim().split(/\s+/).length > MAX_VIDEO_TITLE_WORDS) {
        errors.push(`[title] ${at} item "${item.id}": a video title has at most ${MAX_VIDEO_TITLE_WORDS} words (ADR 0012)`);
      }
    }
    const taught = new Set(m.items.filter((i) => i.kind !== "quiz").flatMap((i) => i.objectives));
    const quizzed = new Set(quizzes.flatMap((i) => i.objectives));
    for (const o of own) {
      if (!taught.has(o)) errors.push(`[alignment] ${at}: objective "${o}" isn't taught by any video or reading`);
      if (quizzes.length && !quizzed.has(o)) errors.push(`[alignment] ${at}: objective "${o}" isn't checked by the quiz`);
    }
  }
  for (const o of course.outcomes) if (!served.has(o.id)) errors.push(`[alignment] outcome "${o.id}" has no module objective`);
  return errors;
};

if (import.meta.main) {
  const path = process.argv[2];
  const input = readJson(path, "Usage: node scripts/validate-course.ts <path/to/course.json>");
  const errors = check(input);
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exit(1);
  }
  const course = input as Course;
  const videos = course.modules.flatMap((m) => m.items).filter((i) => i.kind === "video").length;
  console.log(`OK: ${course.modules.length} module${course.modules.length > 1 ? "s" : ""}, ${videos} video${videos === 1 ? "" : "s"}.`);
}
