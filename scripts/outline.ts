// Writes outline.md, the course outline the learner approves (claude/specs/curriculum.md, "Course" → "Approval").
// Usage: node scripts/outline.ts <course.json>   → <dir>/outline.md
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { isPlanned, teaches } from "../renderer/src/course.ts";
import type { Course, Item } from "../renderer/src/course.ts";
import { moduleItems } from "./module.ts";
import { readJson } from "./page.ts";
import { check } from "./validate-course.ts";

// Estimates before anything is written. Videos: the lesson template's targets (2–3 min gist, 4–6 min use).
// Readings: the HTTPS module's reading took about 6 min; a quiz about a minute a question: 8 for a module quiz, 4 for a
// lesson's check.
// Narration: about 800 characters a minute (the HTTPS overview: 2,239 characters in 2:58).
const VIDEO_MINUTES = { gist: 2.5, use: 5, "in-depth": 5.5 } as const; // in-depth: up to the 6:00 cap (rule 16)
const READING_MINUTES = 6;
const PRACTICE_MINUTES = 20; // default until built (practice.md, "Changes elsewhere")
const QUIZ_MINUTES = 8;
const CHECK_MINUTES = 4;
const CHARS_PER_MINUTE = 800;

export const itemMinutes = (course: Course, item: Item, check = false) =>
  item.kind === "video" ? VIDEO_MINUTES[course.learner.goal] : item.kind === "reading" ? READING_MINUTES : item.kind === "practice" ? PRACTICE_MINUTES : check ? CHECK_MINUTES : QUIZ_MINUTES;

const KIND = { video: "Video", reading: "Reading", practice: "Practice", quiz: "Quiz" } as const;
const SHAPE = {
  chain: "One step after another.",
  fields: "A tour first, then each field.",
  mixed: "A short tour, then one field at a time, each step by step.",
} as const;
const cell = (s: string) => s.replace(/\|/g, "\\|");

export const outlineMd = (course: Course): string => {
  // A module not planned yet (rule 17) counts at the course plan's rough hours, and shows no videos until it's planned.
  const videos = course.modules.flatMap((m) => (isPlanned(m) ? moduleItems(m) : [])).filter(({ item }) => item.kind === "video");
  const minutes = course.modules.map((m) => isPlanned(m)
    ? moduleItems(m).reduce((n, { item, lesson }) => n + itemMinutes(course, item, !!lesson), 0)
    : (m.hours ?? 0) * 60);
  const total = minutes.reduce((a, b) => a + b, 0);
  const unplanned = course.modules.filter((m) => !isPlanned(m)).length;
  const core = course.modules.filter((m) => m.core);
  const coreHours = Math.round(core.reduce((a, m) => a + minutes[course.modules.indexOf(m)], 0) / 6) / 10;
  const chars = Math.round(videos.length * VIDEO_MINUTES[course.learner.goal] * CHARS_PER_MINUTE / 100) * 100;
  const objective = new Map(course.modules.flatMap((m) => m.objectives.map((o) => [o.id, o.text] as const)));
  const { prior, goal, hours, purpose } = course.learner;
  const row = (j: number, kind: string, it: Item) => `| ${j + 1} | ${kind} | ${cell(it.title)} | ${it.objectives.map((o) => cell(objective.get(o) ?? o)).join("; ")} |`;
  return [
    `# ${course.title}`,
    "",
    `For: ${prior === "none" ? "no" : prior} prior knowledge, ${goal === "gist" ? "the gist" : goal === "use" ? "using it" : "knowing it in depth"}${hours ? `, ${hours} hours` : ""}${purpose ? `, for ${purpose}` : ""}.`,
    "",
    ...(course.intro ? [
      course.intro.why, "",
      "**Before you start, you need:**", "", ...course.intro.needs.map((n) => `- ${n}`), "",
      "**The course map:**", "", ...course.intro.parts.map((p) => `- **${p.title}** (${p.modules.length === 1 ? "module" : "modules"} ${p.modules.map((id) => course.modules.findIndex((m) => m.id === id) + 1).join(", ")}): ${p.text}`), "",
    ] : []),
    ...(course.shape ? [
      "## How this course is ordered", "",
      `**${SHAPE[course.shape.kind]}** ${course.shape.why}`, "",
      `**The best alternative:** ${course.shape.instead}`, "",
      ...(course.thread ? [`**${course.thread.kind === "app" ? "The app you'll build up" : "The example you'll follow"}: ${course.thread.name}.** ${course.thread.text}`, ""] : []),
      ...(course.modules.some((m) => m.milestone) ? [
        "| Module | What works at the end | The problem left |", "|---|---|---|",
        ...course.modules.map((m, i) => `| ${i + 1}. ${cell(m.title)} | ${cell(m.milestone?.works ?? "")} | ${cell(m.milestone?.problem ?? "")} |`), "",
      ] : []),
    ] : []),
    "## After this course, you can",
    "",
    ...course.outcomes.map((o) => `- ${o.text}`),
    "",
    ...course.modules.flatMap((m, i) => [
      `## Module ${i + 1}: ${m.title} (${m.placement === "review" ? "review: your pre-quiz showed you know it" : "teach"}${m.core ? ", core path" : ""}, about ${isPlanned(m) ? `${Math.round(minutes[i])} min` : `${m.hours} h`})`,
      "",
      ...(m.intro ? [m.intro.why, "", ...(m.intro.needs ? [`You'll need: ${m.intro.needs}`, ""] : [])] : []),
      ...(isPlanned(m) ? [] : [
        "Lessons are planned when this module's turn comes, and you approve them then.",
        "",
        ...m.objectives.map((o) => `- ${o.text}`),
        "",
      ]),
      ...(m.lessons ?? []).flatMap((l, k) => [
        `### Lesson ${k + 1}: ${l.title}`,
        "",
        "| # | Kind | Title | Objectives |",
        "|---|---|---|---|",
        ...l.items.map((it, j) => row(j, it.kind === "quiz" ? "Check" : `${KIND[it.kind]}${teaches(it) && it.role === "epitome" ? " (overview)" : it.kind === "practice" && it.milestone ? " (milestone)" : ""}`, it)),
        "",
      ]),
      ...(m.quiz ? [
        `### Module quiz: ${m.quiz.title}`,
        "",
        `Objectives: ${m.quiz.objectives.map((o) => objective.get(o) ?? o).join("; ")}.`,
        "",
      ] : []),
    ]),
    ...(course.modules.length > 1 ? ["## Then: the final quiz", "", "10–15 questions on every module, after the last one.", ""] : []),
    "## Cost and time",
    "",
    `- About ${Math.round(total / 6) / 10} hours in all${hours ? ` (you said ${hours})` : ""}${unplanned ? `, rough until every module is planned` : ""}.`,
    ...(core.length ? [`- Core path: modules ${core.map((m) => course.modules.indexOf(m) + 1).join(", ")}, about ${coreHours} hours. The rest go deeper when you have the time.`] : []),
    `- ${videos.length} video${videos.length === 1 ? "" : "s"}${unplanned ? ` so far; ${unplanned} module${unplanned === 1 ? "" : "s"} not planned yet` : ""}. Narrated, they send about ${chars.toLocaleString("en")} characters to ElevenLabs. Or choose a silent preview: muted videos with captions, at no cost, narratable later.`,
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
