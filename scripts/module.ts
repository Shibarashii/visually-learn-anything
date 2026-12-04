// A module run's bookkeeping (claude/specs/curriculum.md, "Module" and "Course").
//   node scripts/module.ts init <course.json> <module-id>    → item folders, each with its file started from the outline
//   node scripts/module.ts index <course.json> <module-id>   → the module's index.html once every item is built, and the course page
//   node scripts/module.ts check <course.json> <module-id>   → every validator on the module's files, in item order
//   node scripts/module.ts init|index <course.json> final    → the course's cumulative final quiz, NN-final/quiz.json
// Paths are relative to the folder holding course.json: <NN-module-id>/<NN-item-id>/.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Course, Item, Module } from "../renderer/src/course.ts";
import { Quiz } from "../renderer/src/quiz.ts";
import { Reading, readingMinutes } from "../renderer/src/reading.ts";
import { FPS, Storyboard, totalFrames } from "../renderer/src/storyboard.ts";
import { escapeHtml as esc, page, readJson } from "./page.ts";
import { check } from "./validate-course.ts";
import { check as checkQuiz } from "./validate-quiz.ts";
import { check as checkReading } from "./validate-reading.ts";
import { check as checkStoryboard } from "./validate.ts";

const nn = (i: number) => String(i + 1).padStart(2, "0");
export const moduleFolder = (course: Course, m: Module) => `${nn(course.modules.indexOf(m))}-${m.id}`;
export const itemFolder = (m: Module, item: Item) => `${nn(m.items.indexOf(item))}-${item.id}`;
export const finalFolder = (course: Course) => `${nn(course.modules.length)}-final`;
const FILE = { video: "storyboard.json", reading: "reading.json", quiz: "quiz.json" } as const;
const PAGE = { video: "video.mp4", reading: "reading.html", quiz: "quiz.html" } as const;
const KIND = { video: "Video", reading: "Reading", quiz: "Quiz" } as const;
const REVIEW_SHARE = { min: 0.2, max: 0.4 }; // default: about one question in four looks back (rule 9)
const FINAL_QUESTIONS = { min: 10, max: 15 }; // default (curriculum "The final quiz")

// Every objective of the given modules, with links to the items that teach it, from a folder two levels down.
const objectivesWithLinks = (course: Course, modules: Module[]) => modules.flatMap((m) => m.objectives.map(({ id, text }) => ({
  id, text,
  revisit: m.items.filter((i) => i.kind !== "quiz" && i.objectives.includes(id))
    .map((i) => ({ label: `${KIND[i.kind]}: ${i.title}`, href: `../../${moduleFolder(course, m)}/${itemFolder(m, i)}/${PAGE[i.kind]}` })),
})));

// Each item's file, started from the outline. Videos, readings and quizzes get every course source, and a quiz
// from module 2 on gets every earlier objective too: the writer drops the ones it doesn't use.
export const starts = (course: Course, m: Module) => {
  const objectives = (ids: string[]) => m.objectives.filter((o) => ids.includes(o.id));
  // A review module's learner is treated as expert: no overview, no key terms (curriculum rule 6).
  const learner = { prior: m.placement === "review" ? "expert" as const : course.learner.prior, goal: course.learner.goal };
  const epitome = m.items.find((i) => i.kind !== "quiz" && i.role === "epitome");
  const link = (item: Item) => `../${itemFolder(m, item)}/${PAGE[item.kind]}`;
  const earlier = course.modules.slice(0, course.modules.indexOf(m));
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
        objectives: [
          ...own.map(({ id, text }) => ({
            id, text,
            revisit: m.items.filter((i) => i.kind !== "quiz" && i.objectives.includes(id)).map((i) => ({ label: `${KIND[i.kind]}: ${i.title}`, href: link(i) })),
          })),
          ...objectivesWithLinks(course, earlier), // for review questions (rule 9)
        ],
        sources: course.sources, questions: [],
      };
    return { item, path: join(moduleFolder(course, m), itemFolder(m, item), FILE[item.kind]), file };
  });
};

// The final quiz's start: every module objective, each linked to where it's taught.
export const finalStart = (course: Course) => ({
  path: join(finalFolder(course), "quiz.json"),
  file: { title: `Final check: ${course.title}`, objectives: objectivesWithLinks(course, course.modules), sources: course.sources, questions: [] },
});

// A built module quiz looks back the right amount (rule 9): its own questions name its own objectives, review
// questions name an earlier module's, and from module 2 on 20–40% are review questions.
export const checkLookBack = (course: Course, m: Module, quiz: Quiz): string[] => {
  const errors: string[] = [];
  const at = `module "${m.id}" quiz`;
  const own = new Set(m.objectives.map((o) => o.id));
  const earlier = new Set(course.modules.slice(0, course.modules.indexOf(m)).flatMap((x) => x.objectives.map((o) => o.id)));
  for (const q of quiz.questions) {
    if (q.review && !earlier.has(q.objective)) errors.push(`[look-back] ${at}: review question "${q.id}" names "${q.objective}", which isn't an earlier module's objective`);
    if (!q.review && !own.has(q.objective)) errors.push(`[look-back] ${at}: question "${q.id}" names "${q.objective}"; mark it \`"review": true\` if it looks back, or use this module's objectives`);
  }
  if (earlier.size) {
    const share = quiz.questions.filter((q) => q.review).length / quiz.questions.length;
    if (share < REVIEW_SHARE.min || share > REVIEW_SHARE.max) {
      errors.push(`[look-back] ${at}: ${Math.round(share * 100)}% review questions; from module 2 on, ${REVIEW_SHARE.min * 100}–${REVIEW_SHARE.max * 100}% look back at earlier modules (rule 9)`);
    }
  }
  return errors;
};

export const checkFinal = (course: Course, quiz: Quiz): string[] => {
  const errors: string[] = [];
  const n = quiz.questions.length;
  if (n < FINAL_QUESTIONS.min || n > FINAL_QUESTIONS.max) errors.push(`[final] ${n} questions; the final quiz has ${FINAL_QUESTIONS.min}–${FINAL_QUESTIONS.max}`);
  for (const m of course.modules) {
    const own = new Set(m.objectives.map((o) => o.id));
    if (!quiz.questions.some((q) => own.has(q.objective))) errors.push(`[final] no question on module "${m.id}"; the final quiz covers every module`);
  }
  return errors;
};

// How long each item takes, from its built files: video length (narrated or estimated), reading time, questions.
const length = (dir: string, kind: Item["kind"]): string => {
  const data = JSON.parse(readFileSync(join(dir, FILE[kind]), "utf8"));
  if (kind === "video") return `${Math.round(totalFrames(Storyboard.parse(data)) / FPS / 60 * 10) / 10} min video`;
  if (kind === "reading") return `${readingMinutes(Reading.parse(data))} min reading`;
  return `${Quiz.parse(data).questions.length} questions`;
};

export const indexHtml = (course: Course, m: Module, lengths: string[]) => page({
  title: `${m.title} · ${course.title}`,
  css: `.meta{color:var(--textDim)} ol.items{padding-left:1.4rem} ol.items li{margin:.6rem 0} .kind{color:var(--textDim);font-size:.9rem}`,
  body: `<main>
<p class="meta">${course.modules.length > 1 ? `<a href="../index.html">${esc(course.title)}</a>` : esc(course.title)} · Module ${course.modules.indexOf(m) + 1} of ${course.modules.length}${m.placement === "review" ? " · Review" : ""}</p>
<h1>${esc(m.title)}</h1>
<p><strong>After this module, you can:</strong></p>
<ul>${m.objectives.map((o) => `<li>${esc(o.text)}</li>`).join("")}</ul>
<h2>In order</h2>
<ol class="items">${m.items.map((item, i) => `<li><a href="${esc(`${itemFolder(m, item)}/${PAGE[item.kind]}`)}">${esc(item.title)}</a> <span class="kind">${KIND[item.kind]}${item.kind !== "quiz" && item.role === "epitome" ? ", the overview" : ""} · ${esc(lengths[i])}</span></li>`).join("\n")}</ol>
<p class="meta">${m.placement === "review" ? "Your pre-quiz showed you know this already, so there's no overview: each part, then the quiz." : "Take them in this order: the overview first, then each part, then the quiz."}</p>
</main>`,
});

// The course page: modules in order, each linked once built, then the final quiz.
export const courseHtml = (course: Course, built: boolean[], finalBuilt: boolean) => page({
  title: course.title,
  css: `.meta{color:var(--textDim)} ol.items{padding-left:1.4rem} ol.items li{margin:.6rem 0} .kind{color:var(--textDim);font-size:.9rem}`,
  body: `<main>
<h1>${esc(course.title)}</h1>
<p><strong>After this course, you can:</strong></p>
<ul>${course.outcomes.map((o) => `<li>${esc(o.text)}</li>`).join("")}</ul>
<h2>Modules</h2>
<ol class="items">${course.modules.map((m, i) => `<li>${built[i] ? `<a href="${esc(`${moduleFolder(course, m)}/index.html`)}">${esc(m.title)}</a>` : esc(m.title)} <span class="kind">${m.placement === "review" ? "Review" : "Teach"}${built[i] ? "" : " · not built yet"}</span></li>`).join("\n")}
<li>${finalBuilt ? `<a href="${esc(`${finalFolder(course)}/quiz.html`)}">Final check</a>` : "Final check"} <span class="kind">Quiz on every module${finalBuilt ? "" : " · after the last module"}</span></li></ol>
</main>`,
});

const writeCoursePage = (root: string, course: Course) => {
  if (course.modules.length < 2) return;
  const built = course.modules.map((m) => existsSync(join(root, moduleFolder(course, m), "index.html")));
  writeFileSync(join(root, "index.html"), courseHtml(course, built, existsSync(join(root, finalFolder(course), "quiz.html"))));
  console.log(`Wrote ${join(root, "index.html")}`);
};

// One module's code checks in one pass (the teaching review then judges what code can't): each item's own validator,
// prefixed with its folder, then the quiz's look-back rules. Notes are the storyboard validator's warnings.
export const checkModule = (root: string, course: Course, m: Module) => {
  const errors: string[] = [];
  const notes: string[] = [];
  const dir = join(root, moduleFolder(course, m));
  for (const item of m.items) {
    const at = `${itemFolder(m, item)}/${FILE[item.kind]}`;
    const file = join(dir, at);
    if (!existsSync(file)) { errors.push(`${at}: not started (module.ts init)`); continue; }
    let data: unknown;
    try { data = JSON.parse(readFileSync(file, "utf8")); } catch (e) { errors.push(`${at}: ${(e as Error).message}`); continue; }
    const found = item.kind === "video" ? checkStoryboard(data, dirname(file))
      : { errors: item.kind === "reading" ? checkReading(data, dirname(file)) : checkQuiz(data), notes: [] };
    errors.push(...found.errors.map((e) => `${at}: ${e}`));
    notes.push(...found.notes.map((n) => `${at}: ${n}`));
    if (item.kind === "quiz" && !found.errors.length) errors.push(...checkLookBack(course, m, Quiz.parse(data)).map((e) => `${at}: ${e}`));
  }
  return { errors, notes };
};

const fail = (errors: string[]) => {
  if (!errors.length) return;
  console.error(errors.join("\n"));
  process.exit(1);
};

if (import.meta.main) {
  const [command, path, moduleId] = process.argv.slice(2);
  const usage = "Usage: node scripts/module.ts init|index|check <path/to/course.json> <module-id|final>";
  const input = readJson(["init", "index", "check"].includes(command) ? path : undefined, usage);
  fail(check(input));
  const course = input as Course;
  const root = dirname(path!);
  const write = (rel: string, file: unknown) => {
    const target = join(root, rel);
    if (existsSync(target)) return console.log(`kept    ${rel}`); // never overwrite work in progress
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, `${JSON.stringify(file, null, 2)}\n`);
    console.log(`started ${rel}`);
  };

  if (moduleId === "final") {
    const { path: rel, file } = finalStart(course);
    if (command === "init") write(rel, file);
    else {
      if (!existsSync(join(root, finalFolder(course), "quiz.html"))) fail([`Not built yet:\n${join(root, finalFolder(course), "quiz.html")}`]);
      fail(checkFinal(course, Quiz.parse(JSON.parse(readFileSync(join(root, rel), "utf8")))));
      writeCoursePage(root, course);
    }
  } else {
    const m = course.modules.find((x) => x.id === moduleId);
    if (!m) fail([`No module "${moduleId}" in ${path}. ${usage}`]);
    if (command === "check") {
      const { errors, notes } = checkModule(root, course, m!);
      if (notes.length) console.error(notes.join("\n"));
      fail(errors);
      console.log(`OK: module "${m!.id}", ${m!.items.length} items. Next: the teaching review (teaching-critic.md).`);
    } else if (command === "init") for (const { path: rel, file } of starts(course, m!)) write(rel, file);
    else {
      const dir = join(root, moduleFolder(course, m!));
      const missing = m!.items.map((item) => join(dir, itemFolder(m!, item), PAGE[item.kind])).filter((f) => !existsSync(f));
      if (missing.length) fail([`Not built yet:\n${missing.join("\n")}`]);
      const quiz = m!.items.find((i) => i.kind === "quiz")!;
      fail(checkLookBack(course, m!, Quiz.parse(JSON.parse(readFileSync(join(dir, itemFolder(m!, quiz), "quiz.json"), "utf8")))));
      writeFileSync(join(dir, "index.html"), indexHtml(course, m!, m!.items.map((item) => length(join(dir, itemFolder(m!, item)), item.kind))));
      console.log(`Wrote ${join(dir, "index.html")}`);
      writeCoursePage(root, course);
    }
  }
}
