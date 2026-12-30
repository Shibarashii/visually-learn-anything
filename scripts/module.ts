// A module run's bookkeeping (claude/specs/curriculum.md, "Module" and "Course").
//   node scripts/module.ts init <course.json> <module-id>    → item folders, each with its file started from the outline
//   node scripts/module.ts index <course.json> <module-id>   → once every item is built, rebuilds all its pages in the
//                                                             course frame (specs/pages.md), then the course page
//   node scripts/module.ts index <course.json> all           → every page of the course: each built module, the final quiz, the course page
//   node scripts/module.ts check <course.json> <module-id>   → every validator on the module's files, in item order
//   node scripts/module.ts questions <course.json> <module-id|final> → every question asked so far, up to and including that module
//   node scripts/module.ts init|index <course.json> final    → the course's cumulative final quiz: start NN-final/quiz.json; its page
// Paths are relative to the folder holding course.json: <NN-module>/<NN-lesson>/<NN-item>/, and the module quiz at
// <NN-module>/<NN-quiz>/, numbered after the lessons (ADR 0016).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import { isFramed, type CodeFrame } from "../renderer/src/code.ts";
import { isPlanned, itemGoal, setupSteps, teaches } from "../renderer/src/course.ts";
import { Practice } from "../renderer/src/practice.ts";
import type { Course, Guide, Item, Lesson, Module, PlannedModule, SetupStep, Tool } from "../renderer/src/course.ts";
import { Quiz } from "../renderer/src/quiz.ts";
import { inlineRuns, Reading, readingMinutes } from "../renderer/src/reading.ts";
import { FPS, Storyboard, totalFrames } from "../renderer/src/storyboard.ts";
import { captionCues } from "./captions.ts";
import { practiceHtml, readme } from "./practice.ts";
import { packFiles } from "./zip.ts";
import { quizHtml } from "./quiz.ts";
import { readingHtml, renderFigures } from "./reading.ts";
import { CODE_CSS, codeBlock, countBar, doneAttr, escapeHtml as esc, icon, page, readJson, TICK, type Frame } from "./page.ts";
import type { Crumb } from "./page.ts";
import { readShots, shotKey, type Shots } from "./shots.ts";
import { check } from "./validate-course.ts";
import { check as checkPractice } from "./validate-practice.ts";
import { check as checkQuiz } from "./validate-quiz.ts";
import { check as checkReading } from "./validate-reading.ts";
import { check as checkStoryboard } from "./validate.ts";

const nn = (i: number) => String(i + 1).padStart(2, "0");
export const moduleFolder = (course: Course, m: Module) => `${nn(course.modules.indexOf(m))}-${m.id}`;
// Every item of a module in the order the learner takes them, each with its folder inside the module's folder:
// the lessons' items (a quiz among them is that lesson's check), then the module quiz.
export type Placed = { item: Item; lesson?: Lesson; dir: string };
export const moduleItems = (m: PlannedModule): Placed[] => [
  ...m.lessons.flatMap((lesson, k) => lesson.items.map((item, i) => ({ item, lesson, dir: `${nn(k)}-${lesson.id}/${nn(i)}-${item.id}` }))),
  { item: { ...m.quiz, kind: "quiz" as const }, dir: `${nn(m.lessons.length)}-${m.quiz.id}` },
];
export const finalFolder = (course: Course) => `${nn(course.modules.length)}-final`;
const FILE = { video: "storyboard.json", reading: "reading.json", practice: "practice.json", quiz: "quiz.json" } as const;
const PAGE = { video: "video.html", reading: "reading.html", practice: "practice.html", quiz: "quiz.html" } as const;
// What must exist before the module page is written: each item's built output (a video's page is written with it).
const BUILT = { ...PAGE, video: "video.mp4" } as const;
const KIND = { video: "Video", reading: "Reading", practice: "Practice", quiz: "Quiz" } as const;
const REVIEW_SHARE = { min: 0.2, max: 0.4 }; // default: about one question in four looks back (rule 9)
const FINAL_QUESTIONS = { min: 10, max: 15 }; // default (curriculum "The final quiz")
const CHECK_QUESTIONS = { min: 3, max: 5 }; // a lesson's check, default (rule 8)

// Every objective of the given modules, with links to the items that teach it, relative to `from` (the quiz's folder, under
// the course's). Only items before the quiz: folders are numbered in the order they're taken, so those sort before it.
const objectivesWithLinks = (course: Course, modules: Module[], from: string, only?: string[]) => modules.flatMap((m) =>
  m.objectives.filter((o) => !only || only.includes(o.id)).map(({ id, text }) => ({
    id, text,
    revisit: (isPlanned(m) ? moduleItems(m) : []).filter(({ item, dir }) => item.kind !== "quiz" && item.objectives.includes(id) && `${moduleFolder(course, m)}/${dir}` < from).map(({ item, dir }) => ({
      label: `${KIND[item.kind]}: ${item.title}`, href: `${posix.relative(from, `${moduleFolder(course, m)}/${dir}`)}/${PAGE[item.kind]}`,
    })),
  })));

// Each item's file, started from the outline. Videos, readings and quizzes get every course source. A lesson's check
// gets its own objectives; the module quiz gets the module's, and from module 2 on every earlier objective too:
// the writer drops the ones it doesn't use.
export const starts = (course: Course, m: PlannedModule) => {
  const objectives = (ids: string[]) => m.objectives.filter((o) => ids.includes(o.id));
  // A review module's learner is treated as expert: no overview, no key terms (curriculum rule 6).
  const learner = { prior: m.placement === "review" ? "expert" as const : course.learner.prior, goal: itemGoal(course.learner.goal) };
  const placed = moduleItems(m);
  const epitome = placed.find(({ item }) => teaches(item) && item.role === "epitome");
  const earlier = course.modules.slice(0, course.modules.indexOf(m));
  return placed.map(({ item, lesson, dir }) => {
    const own = objectives(item.objectives);
    const at = `${moduleFolder(course, m)}/${dir}`;
    // The plan names the item that shows a practice's task; without it, no link rather than a guess (practice.md rule 2).
    const shown = item.kind === "practice" ? placed.find((p) => p.item.id === item.shownIn) : undefined;
    const file =
      item.kind === "video" ? { lesson: { topic: item.title, learner, objectives: own.map((o) => o.text), sources: course.sources }, video: { scenes: [] } }
      : item.kind === "reading" ? {
        title: item.title, learner, objectives: own.map(({ id, text }) => ({ id, text })),
        ...(epitome && epitome.item !== item ? { fits: { text: `This goes deeper into part of "${epitome.item.title}".`, href: `${posix.relative(dir, epitome.dir)}/${PAGE[epitome.item.kind]}` } } : {}),
        sources: course.sources, sections: [], summary: [],
      }
      : item.kind === "practice" ? {
        title: item.title, learner, minutes: 20, objectives: own.map(({ id, text }) => ({ id, text })),
        ...(shown ? { fits: { text: `You saw this done in "${shown.item.title}"; now you do it.`, href: `${posix.relative(dir, shown.dir)}/${PAGE[shown.item.kind]}` } } : {}),
        sources: course.sources, task: "", steps: [], expected: { text: "" }, checks: [], explain: "", answer: "",
      }
      : {
        title: item.title,
        objectives: [
          ...objectivesWithLinks(course, [m], at, item.objectives),
          ...(lesson ? [] : objectivesWithLinks(course, earlier, at)), // the module quiz's review questions (rule 9)
        ],
        sources: course.sources, questions: [],
      };
    return { item, path: join(at, FILE[item.kind]), file };
  });
};

// The final quiz's start: every module objective, each linked to where it's taught.
export const finalStart = (course: Course) => ({
  path: join(finalFolder(course), "quiz.json"),
  file: { title: `Final check: ${course.title}`, objectives: objectivesWithLinks(course, course.modules, finalFolder(course)), sources: course.sources, questions: [] },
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

// A built lesson check (rule 8): 3–5 questions on this module's objectives, none looking back at earlier modules.
export const checkCheck = (m: Module, quiz: Quiz): string[] => {
  const errors: string[] = [];
  const n = quiz.questions.length;
  if (n < CHECK_QUESTIONS.min || n > CHECK_QUESTIONS.max) errors.push(`[check] ${n} questions; a lesson's check has ${CHECK_QUESTIONS.min}–${CHECK_QUESTIONS.max} (rule 8)`);
  const own = new Set(m.objectives.map((o) => o.id));
  for (const q of quiz.questions) {
    if (q.review || !own.has(q.objective)) errors.push(`[check] question "${q.id}": a check asks only about this module; leave look-back questions to the module quiz`);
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
export type Length = { minutes?: number; text: string };
const length = (dir: string, kind: Item["kind"]): Length => {
  const data = JSON.parse(readFileSync(join(dir, FILE[kind]), "utf8"));
  if (kind === "video") { const minutes = Math.round(totalFrames(Storyboard.parse(data)) / FPS / 60 * 10) / 10; return { minutes, text: `${minutes} min` }; }
  if (kind === "reading") { const minutes = readingMinutes(Reading.parse(data)); return { minutes, text: `${minutes} min` }; }
  if (kind === "practice") { const { minutes, project } = Practice.parse(data); return { minutes, text: `${minutes} min${project ? " · code exercise" : ""}` }; }
  const n = Quiz.parse(data).questions.length;
  return { text: `${n} question${n === 1 ? "" : "s"}` };
};

// The MOOC layout (specs/pages.md): lessons as cards of item rows; the sidebar and frame come from page.ts.
const ICON = { video: "play-circle", reading: "book-open-text", practice: "code", quiz: "list-checks" } as const;
const kindLabel = (item: Item) => (item.kind === "quiz" ? "Quiz" : KIND[item.kind]);
const LAYOUT_CSS = `
main{max-width:48rem}
.kicker{font-size:.85rem;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:var(--accent);margin:0 0 .3rem}
.meta{color:var(--textDim)}
.stats{display:flex;flex-wrap:wrap;gap:.4rem 1.4rem;color:var(--textDim);font-size:.95rem;margin:.6rem 0 1.6rem}
.card{border:1px solid var(--rule);border-radius:14px;background:var(--surface);margin:0 0 1.2rem;overflow:hidden}
.card>h2,.card>h3{font-size:1.1rem;margin:0;padding:1rem 1.2rem;border-bottom:1px solid var(--rule)}
.card>p{padding:0 1.2rem}
.rows{list-style:none;margin:0;padding:0}
.rows li{border-top:1px solid var(--rule)} .rows li:first-child{border-top:0}
.rows a,.rows span.off{display:grid;grid-template-columns:1.6rem minmax(0,1fr) auto;gap:.8rem;align-items:start;padding:.85rem 1.2rem;color:var(--text);text-decoration:none}
.rows a:hover{background:var(--background)}
.rows .ic{width:22px;height:22px;color:var(--accent);margin-top:.15rem} .rows .tick .ic{color:var(--right)}
.rows .t{display:block;font-weight:500} .rows .k{display:block;font-size:.88rem;color:var(--textDim)}
.goals{list-style:none;padding:0;margin:0 0 1.6rem;display:grid;gap:.5rem}
.goals li{display:grid;grid-template-columns:1.4rem 1fr;gap:.6rem}
.goals .ic{width:20px;height:20px;color:var(--right);margin-top:.2rem}
`;
const goals = (texts: string[]) => `<ul class="goals">${texts.map((t) => `<li>${icon("check-circle")}<span>${esc(t)}</span></li>`).join("")}</ul>`;
const row = (href: string | undefined, kind: Item["kind"], title: string, detail: string, done?: string) => {
  const inner = `${icon(ICON[kind])}<span><span class="t">${esc(title)}</span><span class="k">${esc(detail)}</span></span>`;
  return `<li>${href ? `<a href="${esc(href)}"${doneAttr(done)}>${inner}${done ? TICK : ""}</a>` : `<span class="off">${inner}</span>`}</li>`;
};
const minutesText = (minutes: number) => (minutes >= 60 ? `${Math.round(minutes / 6) / 10} h` : `${Math.round(minutes)} min`);
// "48 min of videos · 9 min of reading · 75 min of practice · 6 quizzes", from a module's items.
const timeByKind = (placed: Placed[], lengths: Length[]) => {
  const sum = (kind: Item["kind"]) => placed.reduce((n, p, i) => n + (p.item.kind === kind ? lengths[i].minutes ?? 0 : 0), 0);
  const quizzes = placed.filter((p) => p.item.kind === "quiz").length;
  return [["video", "of videos"], ["reading", "of reading"], ["practice", "of practice"]]
    .filter(([k]) => sum(k as Item["kind"]) > 0).map(([k, w]) => `${minutesText(sum(k as Item["kind"]))} ${w}`)
    .concat(quizzes ? [`${quizzes} quiz${quizzes === 1 ? "" : "zes"}`] : []);
};
const moduleMinutes = (lengths: Length[]) => lengths.reduce((n, l) => n + (l.minutes ?? 0), 0);

// The bar's trail (course › module › item), with links relative to a folder `depth` levels under the module's.
// A one-module course has no course page, so its trail starts at the module.
export const trail = (course: Course, m: Module, depth: number, item?: { href: string; title: string }): Crumb[] => {
  const up = (n: number) => "../".repeat(n);
  return [
    ...(course.modules.length > 1 ? [{ href: `${up(depth + 1)}index.html`, label: course.title }] : []),
    { href: `${up(depth)}index.html`, label: `Module ${course.modules.indexOf(m) + 1}: ${m.title}` },
    ...(item ? [{ href: item.href, label: item.title }] : []),
  ];
};
const depthOf = (dir: string) => dir.split("/").length;

// An item's progress key in localStorage (specs/pages.md, "progress"): kept per course title, module and item.
export const doneKey = (course: Course, m: Module, item: { id: string }) => `vla-done:${course.title}:${m.id}/${item.id}`;
export const finalKey = (course: Course) => `vla-done:${course.title}:final`;

// The frame of every page inside a module (specs/pages.md): the trail, and the sidebar of this module only: its
// title (the module page), each lesson's items, then the module quiz. `from` is the page's folder relative to the
// module's ("." for the module page); `here` is the page's item, if it's one.
const GLOSSARY = "glossary.html";
// The course's cheat sheet (rule 26), beside course.json.
const COMMANDS = "commands.html";
const hasCommands = (course: Course) => course.modules.some((m) => m.commands && isPlanned(m));
export const moduleFrame = (course: Course, m: PlannedModule, from: string, here?: Placed): Frame => {
  const placed = moduleItems(m);
  const link = (p: Placed) => ({ label: p.item.title, href: posix.relative(from, `${p.dir}/${PAGE[p.item.kind]}`), icon: ICON[p.item.kind], current: p.dir === here?.dir, done: doneKey(course, m, p.item) });
  return {
    item: here && doneKey(course, m, here.item),
    mark: here?.item.kind === "reading" || here?.item.kind === "practice",
    trail: trail(course, m, from === "." ? 0 : depthOf(from), here ? { href: PAGE[here.item.kind], title: here.item.title } : undefined),
    side: {
      label: "Module",
      top: { label: `Module ${course.modules.indexOf(m) + 1}: ${m.title}`, href: posix.relative(from, "index.html"), current: !here },
      glossary: m.glossary && { label: "Glossary", href: posix.relative(from, GLOSSARY), icon: "book-bookmark" },
      commands: hasCommands(course) ? { label: "Commands", href: posix.relative(from, COMMANDS), icon: "terminal-window" } : undefined,
      groups: [...m.lessons.map((l, k) => ({ title: `Lesson ${k + 1}: ${l.title}`, links: placed.filter((p) => p.lesson === l).map(link) })), { title: "Module quiz", links: [link(placed.at(-1)!)] }],
    },
  };
};

// The Setup page (curriculum rule 21), beside course.json, and links to its tools from a folder of the course.
const SETUP = "setup.html";
const toolLinks = (course: Course, ids: string[], from: string) => (course.setup ?? []).filter((t) => ids.includes(t.id))
  .map((t) => ({ label: t.name, href: `${posix.relative(from, SETUP)}#tool-${t.id}` }));
const toolsOf = (p: Placed) => (p.item.kind === "practice" ? p.item.tools ?? [] : []);
const linkList = (links: { label: string; href: string }[]) => links.map((l) => `<a href="${esc(l.href)}">${esc(l.label)}</a>`).join(", ");

export const setupHtml = (course: Course, shots: Shots) => {
  const tools = course.setup!;
  const cited = [...new Set(tools.flatMap((t) => t.guides.flatMap((g) => [g.download.source, ...setupSteps(g).flatMap((s) => s.sources)]).concat(t.other ? [t.other.source] : [])))];
  const source = (id: string) => course.sources.find((s) => s.id === id)!;
  const inline = (s: string) => inlineRuns(s).runs.map((r) => (r.kind === "code" ? `<code>${esc(r.value)}</code>` : r.kind === "bold" ? `<strong>${esc(r.value)}</strong>` : esc(r.value))).join("");
  const step = (g: Guide) => (s: SetupStep) => {
    const cites = `<sup>${s.sources.map((id) => { const n = cited.indexOf(id) + 1; return `<a href="#source-${n}" aria-label="Source ${n}">[${n}]</a>`; }).join("")}</sup>`;
    const p = s.picture;
    const shot = p && shots.get(shotKey(g.os, p))!;
    return `<p>${inline(s.text)}${cites}</p>${s.code ? codeBlock(s.code, s) : ""}${p && shot ? `<figure class="shot"><a href="${esc(shot.file)}"><img src="${shot.src}" alt="${esc(`${p.image ? "The installer" : "The web page"}, with a red box around "${p.click}". Open it full size.`)}"></a><figcaption>Click what's in the red box. Picture from <a href="${esc(p.url)}" rel="noreferrer">${esc(new URL(p.url).hostname)}</a>, ${esc(shot.date)}. ${esc(p.credit)}</figcaption></figure>` : ""}`;
  };
  const guide = (g: Guide) => {
    const from = source(g.download.source);
    return `<details class="guide"><summary>${esc(g.name)}</summary>
<p class="get"><a href="${esc(from.url)}" rel="noreferrer">${esc(g.download.label)}</a> <span class="meta">${esc(new URL(from.url).hostname)}</span></p>
<h4>Install it</h4>
<ol class="install">${g.install.map((s) => `<li>${step(g)(s)}</li>`).join("\n")}</ol>
<h4>Check that it works</h4>
${codeBlock(g.check.code, { terminal: true })}
<p><strong>You should see:</strong> ${inline(g.check.see)}</p>
${g.trouble ? `<h4>If something goes wrong</h4>\n${g.trouble.map((t) => `<details><summary>${inline(t.if)}</summary>${t.fix.map(step(g)).join("")}</details>`).join("\n")}` : ""}</details>`;
  };
  const section = (t: Tool) => {
    const at = course.modules.findIndex((m) => m.id === t.from);
    return `<section id="tool-${esc(t.id)}" aria-labelledby="h-${esc(t.id)}"><h2 id="h-${esc(t.id)}">${esc(t.name)}</h2>
<p>${inline(t.why)}</p>
<p class="meta">You need it from Module ${at + 1}: ${esc(course.modules[at].title)}</p>
<h3>Choose your system</h3>
${t.guides.map(guide).join("\n")}
${t.other ? `<p>${inline(t.other.text)} <a href="${esc(source(t.other.source).url)}" rel="noreferrer">${esc(source(t.other.source).title)}</a></p>` : ""}</section>`;
  };
  const one = course.modules.length === 1; // no course page, so the trail goes through its module
  return page({
    title: `Setup · ${course.title}`,
    dataImages: shots.size > 0,
    frame: { trail: [one ? { href: `${moduleFolder(course, course.modules[0])}/index.html`, label: course.modules[0].title } : { href: "index.html", label: course.title }, { href: SETUP, label: "Setup" }] },
    css: `${LAYOUT_CSS}${CODE_CSS}${TRANSCRIPT_CSS}
section{border-top:1px solid var(--rule);margin-top:2.5rem} h3{margin:1.8rem 0 .6rem} h4{font-size:1.05rem;margin:1.6rem 0 .6rem} pre,figure.code{margin:.6rem 0 1rem}
.guide>summary{font-size:1.1rem} .guide details{background:var(--background)}
.get{margin:1rem 0} .get a{display:inline-block;padding:.6rem 1rem;margin-right:.5rem;border:2px solid var(--accent);border-radius:10px;font-weight:600;text-decoration:none} .get a:hover{text-decoration:underline}
.shot{margin:.6rem 0 1.2rem} .shot img{display:block;width:100%;height:auto;border:1px solid var(--rule);border-radius:10px} .shot figcaption{font-size:.88rem;color:var(--textDim);margin-top:.4rem}
.install{padding-left:1.4rem} .install li{margin:.8rem 0} .install p{margin:0 0 .4rem} details p{margin:.8rem 0 .4rem}
sup{line-height:0} sup a{text-decoration:none;font-weight:600;font-size:.85em} .sources li{margin:.3rem 0;overflow-wrap:anywhere}`,
    body: `<h1>Set up your tools</h1>
<p>Install each tool when you reach the module that needs it, not all at once. Later modules may add more tools here.</p>
<ul>${tools.map((t) => `<li><a href="#tool-${esc(t.id)}">${esc(t.name)}</a>, from Module ${course.modules.findIndex((m) => m.id === t.from) + 1}</li>`).join("")}</ul>
${tools.map(section).join("\n")}
<h2>Sources</h2>
<ol class="sources">${cited.map((id, i) => `<li id="source-${i + 1}"><a href="${esc(source(id).url)}" rel="noreferrer">${esc(source(id).title)}</a></li>`).join("")}</ol>`,
  });
};

// The module page: the lessons as cards of item rows, beside the module sidebar.
export const indexHtml = (course: Course, m: PlannedModule, lengths: Length[]) => {
  const placed = moduleItems(m);
  const at = course.modules.indexOf(m);
  const detail = (p: Placed) => `${kindLabel(p.item)}${teaches(p.item) && p.item.role === "epitome" ? ", the overview" : ""} · ${lengths[placed.indexOf(p)].text}`;
  const rows = (ps: Placed[]) => `<ol class="rows">${ps.map((p) => row(`${p.dir}/${PAGE[p.item.kind]}`, p.item.kind, p.item.title, detail(p), doneKey(course, m, p.item))).join("\n")}</ol>`;
  const quiz = placed.at(-1)!;
  const tools = toolLinks(course, placed.flatMap(toolsOf), moduleFolder(course, m));
  return page({
    title: `${m.title} · ${course.title}`,
    css: LAYOUT_CSS,
    frame: moduleFrame(course, m, "."),
    body: `<p class="kicker">Module ${at + 1} of ${course.modules.length}${m.placement === "review" ? " · Review" : ""}</p>
<h1>${esc(m.title)}</h1>
<p class="stats">${timeByKind(placed, lengths).map(esc).join('<span aria-hidden="true">·</span>')}</p>
${m.intro ? `<p>${esc(m.intro.why)}</p>\n${m.intro.needs ? `<p><strong>You'll need:</strong> ${esc(m.intro.needs)}</p>\n` : ""}` : ""}${m.glossary ? `<p>Met a word you don't know? Look it up in the <a href="${GLOSSARY}">glossary</a>.${hasCommands(course) ? ` For a command, see the <a href="${COMMANDS}">Commands page</a>.` : ""}</p>\n` : ""}${tools.length ? `<p><strong>Tools for the practices:</strong> ${linkList(tools)}. Each link shows how to set it up.</p>\n` : ""}<h2>What you'll learn</h2>
${goals(m.objectives.map((o) => o.text))}
<p class="meta">${m.placement === "review" ? "Your pre-quiz showed you know this already, so there's no overview: each lesson, then the quiz." : `Take them in this order: ${teaches(placed[0].item) && placed[0].item.role === "epitome" ? "the overview first" : "the basics first, then the overview"}, then each lesson with its check, then the module quiz.`}</p>
${m.lessons.map((l, k) => `<section class="card"><h2>Lesson ${k + 1}: ${esc(l.title)}</h2>
${rows(placed.filter((p) => p.lesson === l))}</section>`).join("\n")}
<section class="card"><h2>Module quiz</h2>
${rows([quiz])}</section>`,
  });
};

// The module's glossary (rule 19): its words in the order the lessons teach them, each linking to where it's taught.
export const glossaryHtml = (course: Course, m: PlannedModule) => {
  const placed = moduleItems(m);
  const frame = moduleFrame(course, m, ".");
  const side = frame.side!;
  const terms = m.glossary!;
  const where = (id: string) => placed.find((p) => p.item.id === id)!;
  const cited = course.sources.filter((s) => terms.some((t) => t.sources.includes(s.id)));
  return page({
    title: `Glossary · ${m.title}`,
    css: `${LAYOUT_CSS}
.terms{margin:0 0 2rem} .terms dt{font-weight:600;margin:1.2rem 0 .2rem} .terms dd{margin:0} .terms dd+dd{font-size:.9rem;margin-top:.2rem}`,
    frame: { ...frame, trail: [...frame.trail!, { href: GLOSSARY, label: "Glossary" }], side: { ...side, top: { ...side.top, current: false }, glossary: { ...side.glossary!, current: true } } },
    body: `<h1>Glossary</h1>
<p>The words this module teaches, in plain words. You don't need to learn them first: come back when you meet one you've forgotten.</p>
${m.lessons.map((l, k) => {
    const own = terms.filter((t) => where(t.item).lesson === l);
    return own.length ? `<h2>Lesson ${k + 1}: ${esc(l.title)}</h2>
<dl class="terms">${own.map((t) => { const p = where(t.item); return `<dt>${esc(t.term)}</dt><dd>${esc(t.text)}</dd><dd><a href="${esc(`${p.dir}/${PAGE[p.item.kind]}`)}">${KIND[p.item.kind]}: ${esc(p.item.title)}</a></dd>`; }).join("\n")}</dl>` : "";
  }).filter(Boolean).join("\n")}
<h2>Sources</h2>
<ul>${cited.map((s) => `<li><a href="${esc(s.url)}" rel="noreferrer">${esc(s.title)}</a></li>`).join("")}</ul>`,
  });
};

// The Commands page (rule 26): every built module's commands under the task they're for, each linking to where it's taught.
// A task's modules may be far apart, so groups keep the order they first appear in.
// `here`: the module whose copy this is, so that opening it from a module keeps that module's sidebar (T87). Without
// one it's the course page's copy, which has no sidebar, as the course page has none.
export const commandsHtml = (course: Course, built: (m: Module) => boolean, here?: PlannedModule) => {
  const all = course.modules.filter(isPlanned).filter((m) => m.commands && built(m)).flatMap((m) => m.commands!.map((c) => ({ ...c, m, at: moduleItems(m).find((p) => p.item.id === c.item)! })));
  const cited = course.sources.filter((s) => all.some((c) => c.sources.includes(s.id)));
  const crumb = { href: COMMANDS, label: "Commands" };
  const inModule = here && moduleFrame(course, here, ".");
  const side = inModule?.side;
  const entry = (c: (typeof all)[number]) => `<section class="command"><h3><code>${esc(c.command)}</code>${c.everyday ? ' <span class="everyday">Everyday</span>' : ""}</h3>
<p>${esc(c.text)}</p>
${codeBlock(c.example, { terminal: true })}
<p class="meta"><a href="${esc(`${here ? "../" : ""}${moduleFolder(course, c.m)}/${c.at.dir}/${PAGE[c.at.item.kind]}`)}">${KIND[c.at.item.kind]}: ${esc(c.at.item.title)}</a> · Module ${course.modules.indexOf(c.m) + 1}</p></section>`;
  return page({
    title: `Commands · ${course.title}`,
    frame: inModule && side
      ? { ...inModule, trail: [...inModule.trail!, crumb], side: { ...side, top: { ...side.top, current: false }, commands: { ...side.commands!, current: true } } }
      : { trail: [{ href: "index.html", label: course.title }, crumb] },
    css: `${LAYOUT_CSS}${CODE_CSS}
.command{border-top:1px solid var(--rule);padding:.2rem 0 .6rem} .command h3{margin:.9rem 0 .3rem;font-size:1.05rem;overflow-wrap:anywhere} .command p{margin:.2rem 0 .5rem}
.everyday{display:inline-block;margin-left:.4rem;padding:.05rem .5rem;border:1px solid var(--accent);border-radius:99px;color:var(--accent);font-size:.8rem;font-weight:600;vertical-align:.1em}`,
    body: `<h1>Commands</h1>
<p>The commands you've met so far, by what you want to do. You don't need to learn them by heart: come back when you need one. The page grows as modules are added.</p>
${all.length ? [...new Set(all.map((c) => c.group))].map((g) => `<h2>${esc(g)}</h2>\n${all.filter((c) => c.group === g).map(entry).join("\n")}`).join("\n") : "<p>No module with commands is built yet.</p>"}
${cited.length ? `<h2>Sources</h2>\n<ul>${cited.map((s) => `<li><a href="${esc(s.url)}" rel="noreferrer">${esc(s.title)}</a></li>`).join("")}</ul>` : ""}`,
  });
};

// The course page: a header with the outcomes, then a card per module, then the final check.
export type ModuleInfo = { minutes: number; counts: string[] } | undefined;
export const courseHtml = (course: Course, built: ModuleInfo[], finalBuilt: boolean, welcome?: Storyboard) => {
  const known = built.filter(Boolean) as { minutes: number }[];
  const hours = built.every(Boolean) ? known.reduce((n, b) => n + b.minutes, 0) / 60 : course.modules.reduce((n, m, i) => n + (built[i] ? built[i]!.minutes / 60 : m.hours ?? 0), 0);
  const videos = course.modules.reduce((n, m) => n + (isPlanned(m) ? moduleItems(m).filter((p) => p.item.kind === "video").length : 0), 0);
  // Progress (specs/pages.md): the course bar counts every built module's items and the final quiz once built.
  const keys = course.modules.map((m, i) => (built[i] && isPlanned(m) ? moduleItems(m).map((p) => doneKey(course, m, p.item)) : []));
  const all = [...keys.flat(), ...(finalBuilt ? [finalKey(course)] : [])];
  const card = (m: Module) => {
    const i = course.modules.indexOf(m);
    return `<section class="card mod">
<p class="kicker">Module ${i + 1}${m.placement === "review" ? " · Review" : ""}</p>
<h3>${built[i] ? `<a href="${esc(`${moduleFolder(course, m)}/index.html`)}">${esc(m.title)}</a>` : esc(m.title)}</h3>
${m.intro ? `<p>${esc(m.intro.summary)}</p>\n` : ""}<p class="meta">${built[i] ? [minutesText(built[i]!.minutes), ...built[i]!.counts].map(esc).join(" · ") : `Not built yet${m.hours ? ` · about ${m.hours} h` : ""}`}</p>
${keys[i].length ? `${countBar(keys[i], `Module ${i + 1} progress`)}\n` : ""}</section>`;
  };
  // The written introduction (rule 18) and, instead of one flat list, the modules under the course map's parts.
  const { intro } = course;
  const used = new Set(welcome?.video.scenes.flatMap((s) => s.beats.flatMap((b) => b.sources ?? [])));
  const cited = [...new Map([...(intro?.sources.map((id) => course.sources.find((s) => s.id === id)!) ?? []), ...(welcome?.lesson.sources.filter((s) => used.has(s.id)) ?? [])].map((s) => [s.url, s])).values()];
  const setup = course.setup ? `<h3>Set up your tools</h3>
<p>The practices use tools on your own computer: ${linkList(toolLinks(course, course.setup.map((t) => t.id), "."))}. The <a href="${SETUP}">Setup page</a> shows how to install and check each one. Install it when you reach the module that needs it.</p>
` : "";
  const start = intro ? `<h2>Start here</h2>
${welcome ? `${player(welcome, `${WELCOME}/video.mp4`)}\n${transcript(welcome)}\n` : ""}<p>${esc(intro.why)}</p>
<p class="meta">Sources: ${cited.map((s) => `<a href="${esc(s.url)}">${esc(s.title)}</a>`).join(", ")}</p>
<h3>Before you start, you need</h3>
<ul>${intro.needs.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>
${setup}<h3>How the course works</h3>
<p>Take the modules in order. Each lesson is a few short videos, sometimes with a reading to study at your own pace, and ends with a quick check. Each module ends with a quiz that points you back to anything worth another look.</p>
` : setup;
  const list = intro
    ? intro.parts.map((p) => `<h2>${esc(p.title)}</h2>\n<p>${esc(p.text)}</p>\n${p.modules.map((id) => card(course.modules.find((m) => m.id === id)!)).join("\n")}`).join("\n")
    : `<h2>There are ${course.modules.length} modules in this course</h2>\n${course.modules.map(card).join("\n")}`;
  return page({
    title: course.title,
    frame: { trail: [{ href: "index.html", label: course.title }] },
    media: !!welcome,
    css: `${LAYOUT_CSS}main{max-width:52rem}
${welcome ? `${VIDEO_CSS}\n${TRANSCRIPT_CSS}\n` : ""}.mod{padding:1rem 1.2rem} .mod .tick .ic{width:20px;height:20px;margin-left:.4rem;vertical-align:-.2em;color:var(--right)} .mod h3{margin:.1rem 0 .3rem;padding:0;border:0;font-size:1.2rem} .mod p{margin:0 0 .3rem;padding:0}`,
    body: `<p class="kicker">Course</p>
<h1>${esc(course.title)}</h1>
<p class="stats"><span>${course.modules.length} modules</span>${hours ? `<span>About ${Math.round(hours * 2) / 2} hours</span>` : ""}${videos ? `<span>${videos} videos</span>` : ""}</p>
${all.length ? `${countBar(all, "Course progress")}\n` : ""}${start}<h2>What you'll learn</h2>
${goals(course.outcomes.map((o) => o.text))}
${hasCommands(course) ? `<p>Forgotten a command? Look it up on the <a href="${COMMANDS}">Commands page</a>.</p>\n` : ""}${list}
<section class="card mod">
<p class="kicker">Final</p>
<h3>${finalBuilt ? `<a href="${esc(`${finalFolder(course)}/quiz.html`)}"${doneAttr(finalKey(course))}>Final check${TICK}</a>` : "Final check"}</h3>
<p class="meta">Quiz on every module${finalBuilt ? "" : " · after the last module"}</p>
</section>`,
  });
};

// A video's page: the module's items in the sidebar; the player with inline captions, previous and next, the
// transcript and the sources. Paths are relative to the video's folder.
const vtt = (sb: Storyboard) => {
  const t = (x: number) => new Date(Math.round(x * 1000)).toISOString().slice(11, 23);
  return `WEBVTT\n\n${captionCues(sb).map((c) => `${t(c.startSeconds)} --> ${t(c.endSeconds)}\n${c.text}`).join("\n\n")}\n`;
};
// A video is done once playback reaches 90% of its length, skipping ahead included, or its end (specs/pages.md).
const WATCHED_SCRIPT = `const v=document.querySelector("video");
const f=()=>{if(v.ended||v.currentTime>=.9*v.duration){document.vlaDone?.();v.removeEventListener("timeupdate",f);v.removeEventListener("ended",f)}};
v.addEventListener("timeupdate",f);v.addEventListener("ended",f);`;
const VIDEO_CSS = "video{width:100%;aspect-ratio:16/9;background:#000;border-radius:12px;display:block;margin:0 0 1rem}";
const TRANSCRIPT_CSS = "details{border:1px solid var(--rule);border-radius:12px;padding:.8rem 1.2rem;margin:0 0 1.2rem;background:var(--surface)}\nsummary{cursor:pointer;font-weight:600}";
const player = (sb: Storyboard, src: string) => `<video controls preload="metadata" src="${esc(src)}" aria-label="${esc(sb.lesson.topic)}"><track kind="captions" srclang="en" label="English" default src="data:text/vtt;base64,${Buffer.from(vtt(sb)).toString("base64")}"></video>`;
const transcript = (sb: Storyboard) => `<details><summary>Transcript</summary>
${sb.video.scenes.map((s) => `<p>${esc(s.beats.map((b) => b.narration).join(" "))}</p>`).join("\n")}
</details>`;
// The course's welcome video (curriculum rule 18), played on the course page itself.
const WELCOME = "00-welcome";
export const videoHtml = (course: Course, m: PlannedModule, lengths: Length[], at: number, sb: Storyboard) => {
  const placed = moduleItems(m);
  const here = placed[at];
  const up = posix.relative(here.dir, "."); // to the module folder
  const href = (p: Placed) => `${up}/${p.dir}/${PAGE[p.item.kind]}`;
  const k = m.lessons.indexOf(here.lesson!);
  const nav = (p: Placed | undefined, word: string) => (p ? `<a class="step" href="${esc(href(p))}">${word}: ${esc(p.item.title)}</a>` : "<span></span>");
  return page({
    title: `${here.item.title} · ${m.title}`,
    media: true,
    frame: moduleFrame(course, m, here.dir, here),
    script: WATCHED_SCRIPT,
    css: `${LAYOUT_CSS}
${VIDEO_CSS}
.steps{display:flex;justify-content:space-between;gap:1rem;margin:0 0 2rem;font-size:.95rem}
.steps .step{max-width:48%}
${TRANSCRIPT_CSS}
.sources li{margin:.3rem 0}`,
    body: `<h1>${esc(here.item.title)}</h1>
<p class="stats"><span>Lesson ${k + 1}</span><span>Video · ${esc(lengths[at].text)}</span>${teaches(here.item) && here.item.role === "epitome" ? "<span>The overview</span>" : ""}</p>
${player(sb, "video.mp4")}
<p class="steps">${nav(placed[at - 1], "Previous")}${nav(placed[at + 1], "Next")}</p>
${transcript(sb)}
<h2>Sources</h2>
<ul class="sources">${sb.lesson.sources.map((x) => `<li><a href="${esc(x.url)}" rel="noreferrer">${esc(x.title)}</a></li>`).join("")}</ul>`,
  });
};

// A module counts as built once its index.html exists: `index` writes it only when every item is built, and `init`
// never does. The course page's links and its progress bar both rely on that.
const moduleInfo = (root: string, course: Course, m: Module): ModuleInfo => {
  const dir = join(root, moduleFolder(course, m));
  if (!isPlanned(m) || !existsSync(join(dir, "index.html"))) return undefined;
  const placed = moduleItems(m);
  const lengths = placed.map((p) => length(join(dir, p.dir), p.item.kind));
  return { minutes: moduleMinutes(lengths), counts: timeByKind(placed, lengths).filter((t) => t.endsWith("quizzes") || t.endsWith("quiz")) };
};

// The course page, the Setup page and the Commands page. A Setup page missing a screenshot isn't written; the rest still is.
const writeCoursePage = (root: string, course: Course): string[] => {
  const errors: string[] = [];
  if (course.setup) {
    const { shots, missing } = readShots(root, course);
    if (missing.length) errors.push(`${SETUP}: no screenshot yet of ${missing.map((p) => `"${p.click}"`).join(", ")}; run node scripts/shots.ts <course.json>`);
    else {
      writeFileSync(join(root, SETUP), setupHtml(course, shots));
      console.log(`Wrote ${join(root, SETUP)}`);
    }
  }
  if (hasCommands(course)) {
    // One for the course page and one in each built module, all with the same list.
    const isIndexed = (m: Module) => existsSync(join(root, moduleFolder(course, m), "index.html"));
    const modules = course.modules.filter(isPlanned).filter(isIndexed);
    if (course.modules.length > 1) writeFileSync(join(root, COMMANDS), commandsHtml(course, isIndexed));
    for (const m of modules) writeFileSync(join(root, moduleFolder(course, m), COMMANDS), commandsHtml(course, isIndexed, m));
    console.log(`Wrote ${COMMANDS} for ${modules.length} modules in ${root}`);
  }
  if (course.modules.length < 2) return errors;
  const built = course.modules.map((m) => moduleInfo(root, course, m));
  const welcome = existsSync(join(root, WELCOME, "video.mp4")) ? Storyboard.parse(JSON.parse(readFileSync(join(root, WELCOME, "storyboard.json"), "utf8"))) : undefined;
  writeFileSync(join(root, "index.html"), courseHtml(course, built, existsSync(join(root, finalFolder(course), "quiz.html")), welcome));
  console.log(`Wrote ${join(root, "index.html")}`);
  return errors;
};

// Glossary words a reading or quiz uses before the item that teaches them (rule 20). Notes, not errors: a word may be
// explained where it's used, or mean something else there ("Node"), which only a reader can tell. A reading's own
// `terms` count as explained.
export const earlyTerms = (m: PlannedModule, id: string, file: { terms?: { term: string }[]; sections?: unknown; summary?: unknown; questions?: unknown }): string[] => {
  const order = moduleItems(m).map((p) => p.item.id);
  const plain = (s: string) => s.replace(/\s*\(.*\)/, "").toLowerCase();
  const own = new Set((file.terms ?? []).map((t) => plain(t.term)));
  const known = new Set((m.glossary ?? []).filter((t) => order.indexOf(t.item) <= order.indexOf(id)).map((t) => plain(t.term)));
  const strings = (x: unknown, key = ""): string[] => (typeof x === "string" ? (["sources", "objectives", "objective", "id", "type", "storyboard", "scene", "code", "file", "lang"].includes(key) ? [] : [x])
    : Array.isArray(x) ? x.flatMap((y) => strings(y, key)) : x && typeof x === "object" ? Object.entries(x).flatMap(([k, y]) => strings(y, k)) : []);
  const text = strings([file.sections, file.summary, file.questions]).join("\n").toLowerCase();
  return (m.glossary ?? []).filter((t) => order.indexOf(t.item) > order.indexOf(id) && !own.has(plain(t.term)) && !known.has(plain(t.term))
    && new RegExp(`(?<![\\w-])${plain(t.term).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}s?(?![\\w-])`).test(text))
    .map((t) => `[early-term] uses "${t.term}", taught later in "${t.item}"; explain it here, move it or cut it (rule 20)`);
};

// Code blocks that don't say where they live (specs/code-frames.md). Notes: plain is right for a prompt in plain
// English, a formula or a text diagram, which only a reader can tell.
export const plainCode = (data: unknown): string[] => {
  if (Array.isArray(data)) return data.flatMap(plainCode);
  if (!data || typeof data !== "object") return [];
  const block = data as CodeFrame & { code?: unknown };
  // `project.run` has an `answer` and is always a terminal.
  if (typeof block.code === "string") return isFramed(block) || "answer" in block ? [] : [`[plain-code] "${block.code.split("\n")[0].slice(0, 50)}" has no \`file\`, \`lang\` or \`terminal\`; right only for plain text, not for code or commands`];
  return Object.values(data).flatMap(plainCode);
};

// One module's code checks in one pass (the teaching review then judges what code can't): each item's own validator,
// prefixed with its folder, then the quiz's look-back rules. Notes are the storyboard validator's warnings.
// With `pagesOnly` (module.ts index, before it rebuilds the pages): a video needs only its schema, since its page uses
// the storyboard's scenes and sources and the video is already rendered; a newer storyboard rule must not block a rebuild.
export const checkModule = (root: string, course: Course, m: PlannedModule, { pagesOnly = false } = {}) => {
  const errors: string[] = [];
  const notes: string[] = [];
  const dir = join(root, moduleFolder(course, m));
  for (const { item, lesson, dir: sub } of moduleItems(m)) {
    const at = `${sub}/${FILE[item.kind]}`;
    const file = join(dir, at);
    if (!existsSync(file)) { errors.push(`${at}: not started (module.ts init)`); continue; }
    let data: unknown;
    try { data = JSON.parse(readFileSync(file, "utf8")); } catch (e) { errors.push(`${at}: ${(e as Error).message}`); continue; }
    const schemaOnly = (r: ReturnType<typeof Storyboard.safeParse>) => ({ errors: r.success ? [] : r.error.issues.map((i) => `[schema] ${i.path.join(".")}: ${i.message}`), notes: [] });
    const found = item.kind === "video" ? (pagesOnly ? schemaOnly(Storyboard.safeParse(data)) : checkStoryboard(data, dirname(file)))
      : { errors: item.kind === "reading" ? checkReading(data, dirname(file)) : item.kind === "practice" ? checkPractice(data, dirname(file)) : checkQuiz(data), notes: [] };
    errors.push(...found.errors.map((e) => `${at}: ${e}`));
    notes.push(...found.notes.map((n) => `${at}: ${n}`));
    if (item.kind === "reading" || item.kind === "quiz") notes.push(...earlyTerms(m, item.id, data as object).map((n) => `${at}: ${n}`));
    if (item.kind === "reading" || item.kind === "practice") notes.push(...plainCode(data).map((n) => `${at}: ${n}`));
    if (item.kind === "quiz" && !found.errors.length) {
      const quiz = Quiz.parse(data);
      errors.push(...(lesson ? checkCheck(m, quiz) : checkLookBack(course, m, quiz)).map((e) => `${at}: ${e}`));
    }
  }
  return { errors, notes };
};

// Every item of a planned module has its built output (a video's MP4; a reading's, practice's or quiz's page).
export const isBuilt = (root: string, course: Course, m: Module) => isPlanned(m)
  && moduleItems(m).every(({ item, dir }) => existsSync(join(root, moduleFolder(course, m), dir, BUILT[item.kind])));

// Rebuilds every page of one built module from its sources, inside the module's frame (specs/pages.md): each item's
// page, then the module page. It checks first (quizzes, readings and practices in full, videos their schema), then
// builds every page in memory and writes them only once all are built, so a failure leaves the module as it was.
// Readings reuse the figures cached beside them and never render. Returns the errors, empty on success.
export const indexModule = (root: string, course: Course, m: PlannedModule): string[] => {
  const dir = join(root, moduleFolder(course, m));
  const placed = moduleItems(m);
  const missing = placed.map(({ item, dir: sub }) => join(dir, sub, BUILT[item.kind])).filter((f) => !existsSync(f));
  if (missing.length) return [`Not built yet:\n${missing.join("\n")}`];
  // Notes (warnings) are for module.ts check, not here.
  const { errors } = checkModule(root, course, m, { pagesOnly: true });
  if (errors.length) return errors;
  const json = (p: Placed) => JSON.parse(readFileSync(join(dir, p.dir, FILE[p.item.kind]), "utf8"));
  const figures = new Map<Placed, Map<string, string>>();
  for (const p of placed.filter((p) => p.item.kind === "reading")) {
    try {
      figures.set(p, renderFigures(Reading.parse(json(p)), join(dir, p.dir), join(dir, p.dir, "figures"), { cachedOnly: true }));
    } catch (e) {
      return [(e as Error).message];
    }
  }
  const lengths = placed.map(({ item, dir: sub }) => length(join(dir, sub), item.kind));
  const pageFor = (p: Placed, i: number) => {
    switch (p.item.kind) {
      case "video": return videoHtml(course, m, lengths, i, Storyboard.parse(json(p)));
      case "quiz": return quizHtml(Quiz.parse(json(p)), moduleFrame(course, m, p.dir, p));
      case "practice": {
        const practice = Practice.parse(json(p));
        const files = packFiles(join(dir, p.dir), { readme: practice.project && readme(practice), keep: true });
        return practiceHtml(practice, moduleFrame(course, m, p.dir, p), toolLinks(course, toolsOf(p), `${moduleFolder(course, m)}/${p.dir}`), files);
      }
      case "reading": return readingHtml(Reading.parse(json(p)), figures.get(p)!, moduleFrame(course, m, p.dir, p));
    }
  };
  const pages: [string, string][] = placed.map((p, i) => [join(dir, p.dir, PAGE[p.item.kind]), pageFor(p, i)]);
  pages.push([join(dir, "index.html"), indexHtml(course, m, lengths)]);
  if (m.glossary) pages.push([join(dir, GLOSSARY), glossaryHtml(course, m)]);
  for (const [file, html] of pages) writeFileSync(file, html);
  console.log(`Wrote ${pages.length} pages in ${dir}`);
  return [];
};

// The final quiz's frame: the bar alone (it belongs to no module), and its own progress key.
export const finalFrame = (course: Course, quiz: { title: string }): Frame => ({
  trail: [{ href: "../index.html", label: course.title }, { href: "quiz.html", label: quiz.title }],
  item: finalKey(course),
});

// Rebuilds the final quiz's page from its quiz.json, with the bar alone (it belongs to no module).
export const indexFinal = (root: string, course: Course): string[] => {
  const file = join(root, finalFolder(course), "quiz.html");
  if (!existsSync(file)) return [`Not built yet:\n${file}`];
  const rel = finalStart(course).path;
  let data: unknown;
  try { data = JSON.parse(readFileSync(join(root, rel), "utf8")); } catch (e) { return [`${rel}: ${(e as Error).message}`]; }
  const errors = checkQuiz(data);
  if (errors.length) return errors;
  const quiz = Quiz.parse(data);
  const final = checkFinal(course, quiz);
  if (final.length) return final;
  writeFileSync(file, quizHtml(quiz, finalFrame(course, quiz)));
  console.log(`Wrote ${file}`);
  return [];
};

// Every page of the course (`index <course.json> all`): each built module (one that isn't is named and skipped), the
// final quiz if built, then the course page. A module that fails is reported and left as it was; the others are still
// rebuilt. Returns the errors, each prefixed with its folder.
export const indexAll = (root: string, course: Course): string[] => {
  const errors: string[] = [];
  for (const m of course.modules) {
    if (!isBuilt(root, course, m)) { console.log(`skipped ${moduleFolder(course, m)}: not built yet`); continue; }
    errors.push(...indexModule(root, course, m as PlannedModule).map((e) => `${moduleFolder(course, m)}: ${e}`));
  }
  if (existsSync(join(root, finalFolder(course), "quiz.html"))) errors.push(...indexFinal(root, course).map((e) => `${finalFolder(course)}: ${e}`));
  else console.log(`skipped ${finalFolder(course)}: not built yet`);
  errors.push(...writeCoursePage(root, course));
  return errors;
};

// Every question the learner has met up to and including a module (all of them for the final quiz), so a new one can be
// compared with the rest (rule 14, T70): each video's prompts and quiz items, each reading's worked-example and
// check-yourself questions, each practice's `explain`, each check and module quiz. One line each, `where: question -> answer`.
// Files not started, or still empty, have nothing to list. Files are read as they are, valid or not: this runs mid-writing.
export const askedQuestions = (root: string, course: Course, upTo?: Module): string[] => {
  const asked = (kind: Item["kind"], data: any): [string, string][] => {
    switch (kind) {
      case "video": return (data.video?.scenes ?? []).flatMap((s: any) => s.items ?? [s]).map((q: any) => [q.question, q.answer]);
      case "reading": return (data.sections ?? []).flatMap((s: any) => s.blocks ?? []).map((b: any) => [b.check ?? b.explain, b.answer]);
      case "practice": return [[data.explain, data.answer]];
      case "quiz": return (data.questions ?? []).map((q: any) => [q.prompt,
        q.options ? q.options.filter((o: any) => o.correct).map((o: any) => o.text).join(" + ") : q.accept ? q.accept.join(" / ") : [q.answer, q.unit].filter((x) => x !== undefined).join(" ")]);
    }
  };
  const list = (rel: string, kind: Item["kind"]) => {
    const file = join(root, rel, FILE[kind]);
    if (!existsSync(file)) return [];
    let data: unknown;
    try { data = JSON.parse(readFileSync(file, "utf8")); } catch (e) { throw new Error(`Can't read ${file}: ${(e as Error).message}`); }
    return asked(kind, data).filter(([q]) => q).map(([q, a]) => `${rel} (${KIND[kind].toLowerCase()}): ${q} -> ${a ?? ""}`.replace(/\s+/g, " "));
  };
  const modules = upTo ? course.modules.slice(0, course.modules.indexOf(upTo) + 1) : course.modules;
  return [
    ...modules.filter(isPlanned).flatMap((m) => moduleItems(m).flatMap(({ item, dir }) => list(`${moduleFolder(course, m)}/${dir}`, item.kind))),
    ...(upTo ? [] : list(finalFolder(course), "quiz")),
  ];
};

const fail = (errors: string[]) => {
  if (!errors.length) return;
  console.error(errors.join("\n"));
  process.exit(1);
};

if (import.meta.main) {
  const [command, path, moduleId] = process.argv.slice(2);
  const usage = "Usage: node scripts/module.ts init|index|check|questions <path/to/course.json> <module-id|final>, or index <path/to/course.json> all";
  const input = readJson(["init", "index", "check", "questions"].includes(command) ? path : undefined, usage);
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

  if (command === "index" && moduleId === "all") fail(indexAll(root, course));
  else if (moduleId === "final") {
    if (command === "questions") console.log(askedQuestions(root, course).join("\n"));
    else if (command === "init") {
      const { path: rel, file } = finalStart(course);
      write(rel, file);
    } else {
      fail(indexFinal(root, course));
      fail(writeCoursePage(root, course));
    }
  } else {
    const found = course.modules.find((x) => x.id === moduleId);
    if (!found) fail([`No module "${moduleId}" in ${path}. ${usage}`]);
    // Lessons come from the module's own planning run (rule 17), approved by the learner (rule 13).
    if (!isPlanned(found!)) fail([`Module "${moduleId}" isn't planned yet: plan its lessons and quiz in course.json first (curriculum rule 17)`]);
    const m = found as PlannedModule;
    if (command === "questions") console.log(askedQuestions(root, course, m).join("\n"));
    else if (command === "check") {
      const { errors, notes } = checkModule(root, course, m);
      if (notes.length) console.error(notes.join("\n"));
      fail(errors);
      console.log(`OK: module "${m.id}", ${m.lessons.length} lessons, ${moduleItems(m).length} items. Next: the teaching review (teaching-critic.md).`);
    } else if (command === "init") for (const { path: rel, file } of starts(course, m)) write(rel, file);
    else {
      fail(indexModule(root, course, m));
      fail(writeCoursePage(root, course));
    }
  }
}
