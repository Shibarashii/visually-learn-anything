// A module run's bookkeeping (claude/specs/curriculum.md, "Module" → "How each item gets its context").
//   node scripts/module.ts init <course.json> <module-id>    → item folders, each with its file started from the outline
//   node scripts/module.ts index <course.json> <module-id>   → the module's index.html, once every item is built
// Paths are relative to the folder holding course.json: <NN-module-id>/<NN-item-id>/.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Course, Item, Module } from "../renderer/src/course.ts";
import { Quiz } from "../renderer/src/quiz.ts";
import { Reading, readingMinutes } from "../renderer/src/reading.ts";
import { FPS, Storyboard, totalFrames } from "../renderer/src/storyboard.ts";
import { escapeHtml as esc, page, readJson } from "./page.ts";
import { check } from "./validate-course.ts";

const nn = (i: number) => String(i + 1).padStart(2, "0");
export const moduleFolder = (course: Course, m: Module) => `${nn(course.modules.indexOf(m))}-${m.id}`;
export const itemFolder = (m: Module, item: Item) => `${nn(m.items.indexOf(item))}-${item.id}`;
const FILE = { video: "storyboard.json", reading: "reading.json", quiz: "quiz.json" } as const;
const PAGE = { video: "video.mp4", reading: "reading.html", quiz: "quiz.html" } as const;
const KIND = { video: "Video", reading: "Reading", quiz: "Quiz" } as const;

// Each item's file, started from the outline. Videos and readings get every course source: the writer drops the
// ones it doesn't cite. The rest (scenes, sections, questions) is the writer's to fill.
export const starts = (course: Course, m: Module) => {
  const objectives = (ids: string[]) => m.objectives.filter((o) => ids.includes(o.id));
  // A review module's learner is treated as expert: no overview, no key terms (curriculum rule 6).
  const learner = { prior: m.placement === "review" ? "expert" as const : course.learner.prior, goal: course.learner.goal };
  const epitome = m.items.find((i) => i.kind !== "quiz" && i.role === "epitome");
  const link = (item: Item) => `../${itemFolder(m, item)}/${PAGE[item.kind]}`;
  return m.items.map((item) => {
    const own = objectives(item.objectives);
    const file =
      item.kind === "video" ? { lesson: { topic: item.title, learner, objectives: own.map((o) => o.text), sources: course.sources }, video: { scenes: [] } }
      : item.kind === "reading" ? {
        title: item.title, learner, objectives: own.map(({ id, text }) => ({ id, text })),
        ...(epitome && epitome !== item ? { fits: { text: `This goes deeper into part of "${epitome.title}".`, href: link(epitome) } } : {}),
        sources: course.sources, sections: [], summary: [],
      }
      : {
        title: item.title,
        objectives: own.map(({ id, text }) => ({
          id, text,
          revisit: m.items.filter((i) => i.kind !== "quiz" && i.objectives.includes(id)).map((i) => ({ label: `${KIND[i.kind]}: ${i.title}`, href: link(i) })),
        })),
        sources: course.sources, questions: [],
      };
    return { item, path: join(moduleFolder(course, m), itemFolder(m, item), FILE[item.kind]), file };
  });
};

// How long each item takes, from its built files: video length (narrated or estimated), reading time, questions.
const length = (dir: string, kind: Item["kind"]): string => {
  const file = join(dir, FILE[kind]);
  const data = JSON.parse(readFileSync(file, "utf8"));
  if (kind === "video") return `${Math.round(totalFrames(Storyboard.parse(data)) / FPS / 60 * 10) / 10} min video`;
  if (kind === "reading") return `${readingMinutes(Reading.parse(data))} min reading`;
  return `${Quiz.parse(data).questions.length} questions`;
};

export const indexHtml = (course: Course, m: Module, lengths: string[]) => page({
  title: `${m.title} · ${course.title}`,
  css: `.meta{color:var(--textDim)} ol.items{padding-left:1.4rem} ol.items li{margin:.6rem 0} .kind{color:var(--textDim);font-size:.9rem}`,
  body: `<main>
<p class="meta">${esc(course.title)} · Module ${course.modules.indexOf(m) + 1} of ${course.modules.length}</p>
<h1>${esc(m.title)}</h1>
<p><strong>After this module, you can:</strong></p>
<ul>${m.objectives.map((o) => `<li>${esc(o.text)}</li>`).join("")}</ul>
<h2>In order</h2>
<ol class="items">${m.items.map((item, i) => `<li><a href="${esc(`${itemFolder(m, item)}/${PAGE[item.kind]}`)}">${esc(item.title)}</a> <span class="kind">${KIND[item.kind]}${item.kind !== "quiz" && item.role === "epitome" ? ", the overview" : ""} · ${esc(lengths[i])}</span></li>`).join("\n")}</ol>
<p class="meta">Take them in this order: the overview first, then each part, then the quiz.</p>
</main>`,
});

if (import.meta.main) {
  const [command, path, moduleId] = process.argv.slice(2);
  const usage = "Usage: node scripts/module.ts init|index <path/to/course.json> <module-id>";
  const input = readJson(command === "init" || command === "index" ? path : undefined, usage);
  const errors = check(input);
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exit(1);
  }
  const course = input as Course;
  const m = course.modules.find((x) => x.id === moduleId);
  if (!m) {
    console.error(`No module "${moduleId}" in ${path}. ${usage}`);
    process.exit(1);
  }
  const root = dirname(path!);
  if (command === "init") {
    for (const { path: rel, file } of starts(course, m)) {
      const target = join(root, rel);
      if (existsSync(target)) { console.log(`kept    ${rel}`); continue; } // never overwrite work in progress
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, `${JSON.stringify(file, null, 2)}\n`);
      console.log(`started ${rel}`);
    }
  } else {
    const dir = join(root, moduleFolder(course, m));
    const missing = m.items.map((item) => join(dir, itemFolder(m, item), PAGE[item.kind])).filter((f) => !existsSync(f));
    if (missing.length) {
      console.error(`Not built yet:\n${missing.join("\n")}`);
      process.exit(1);
    }
    writeFileSync(join(dir, "index.html"), indexHtml(course, m, m.items.map((item) => length(join(dir, itemFolder(m, item)), item.kind))));
    console.log(`Wrote ${join(dir, "index.html")}`);
  }
}
