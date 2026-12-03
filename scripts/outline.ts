// Writes outline.md, the course outline the learner approves (claude/specs/curriculum.md, "Course" → "Approval").
// Usage: node scripts/outline.ts <course.json>   → <dir>/outline.md
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Course, Item } from "../renderer/src/course.ts";
import { readJson } from "./page.ts";
import { check } from "./validate-course.ts";

// Estimates before anything is written. Videos: the lesson template's targets (2–3 min gist, 4–6 min use).
// Readings: the HTTPS module's reading took about 6 min; a quiz about a minute a question, 8 questions.
// Narration: about 800 characters a minute (the HTTPS overview: 2,239 characters in 2:58).
const VIDEO_MINUTES = { gist: 2.5, use: 5 } as const;
const READING_MINUTES = 6;
const QUIZ_MINUTES = 8;
const CHARS_PER_MINUTE = 800;

export const itemMinutes = (course: Course, item: Item) =>
  item.kind === "video" ? VIDEO_MINUTES[course.learner.goal] : item.kind === "reading" ? READING_MINUTES : QUIZ_MINUTES;

const KIND = { video: "Video", reading: "Reading", quiz: "Quiz" } as const;
const cell = (s: string) => s.replace(/\|/g, "\\|");

export const outlineMd = (course: Course): string => {
  const videos = course.modules.flatMap((m) => m.items).filter((i) => i.kind === "video");
  const minutes = course.modules.map((m) => m.items.reduce((n, i) => n + itemMinutes(course, i), 0));
  const total = minutes.reduce((a, b) => a + b, 0);
  const chars = Math.round(videos.length * VIDEO_MINUTES[course.learner.goal] * CHARS_PER_MINUTE / 100) * 100;
  const objective = new Map(course.modules.flatMap((m) => m.objectives.map((o) => [o.id, o.text] as const)));
  const { prior, goal, hours, purpose } = course.learner;
  return [
    `# ${course.title}`,
    "",
    `For: ${prior === "none" ? "no" : prior} prior knowledge, ${goal === "gist" ? "the gist" : "using it"}${hours ? `, ${hours} hours` : ""}${purpose ? `, for ${purpose}` : ""}.`,
    "",
    "## After this course, you can",
    "",
    ...course.outcomes.map((o) => `- ${o.text}`),
    "",
    ...course.modules.flatMap((m, i) => [
      `## Module ${i + 1}: ${m.title} (${m.placement === "review" ? "review: your pre-quiz showed you know it" : "teach"}, about ${Math.round(minutes[i])} min)`,
      "",
      "| # | Kind | Title | Objectives |",
      "|---|---|---|---|",
      ...m.items.map((it, k) => `| ${k + 1} | ${KIND[it.kind]}${it.kind !== "quiz" && it.role === "epitome" ? " (overview)" : ""} | ${cell(it.title)} | ${it.objectives.map((o) => cell(objective.get(o) ?? o)).join("; ")} |`),
      "",
    ]),
    ...(course.modules.length > 1 ? ["## Then: the final quiz", "", "10–15 questions on every module, after the last one.", ""] : []),
    "## Cost and time",
    "",
    `- About ${Math.round(total / 6) / 10} hours in all${hours ? ` (you said ${hours})` : ""}.`,
    `- ${videos.length} video${videos.length === 1 ? "" : "s"}. Narrated, they send about ${chars.toLocaleString("en")} characters to ElevenLabs. Or choose a silent preview: muted videos with captions, at no cost, narratable later.`,
    "",
    "## Sources",
    "",
    ...course.sources.map((s) => `- [${s.title}](${s.url})`),
    "",
  ].join("\n");
};

if (import.meta.main) {
  const path = process.argv[2];
  const input = readJson(path, "Usage: node scripts/outline.ts <path/to/course.json>");
  const errors = check(input);
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exit(1);
  }
  const out = join(dirname(path!), "outline.md");
  writeFileSync(out, outlineMd(input as Course));
  console.log(`Wrote ${out}`);
}
