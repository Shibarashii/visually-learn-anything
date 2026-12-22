// A module run's bookkeeping (claude/specs/curriculum.md, "Module" and "Course").
//   node scripts/module.ts init <course.json> <module-id>    → item folders, each with its file started from the outline
//   node scripts/module.ts index <course.json> <module-id>   → once every item is built, rebuilds all its pages in the
//                                                             course frame (specs/pages.md), then the course page
//   node scripts/module.ts index <course.json> all           → every page of the course: each built module, the final quiz, the course page
//   node scripts/module.ts check <course.json> <module-id>   → every validator on the module's files, in item order
//   node scripts/module.ts init|index <course.json> final    → the course's cumulative final quiz: start NN-final/quiz.json; its page
// Paths are relative to the folder holding course.json: <NN-module>/<NN-lesson>/<NN-item>/, and the module quiz at
// <NN-module>/<NN-quiz>/, numbered after the lessons (ADR 0016).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import { isPlanned, itemGoal, teaches } from "../renderer/src/course.ts";
import { Practice } from "../renderer/src/practice.ts";
import type { Course, Item, Lesson, Module, PlannedModule } from "../renderer/src/course.ts";
import { Quiz } from "../renderer/src/quiz.ts";
import { Reading, readingMinutes } from "../renderer/src/reading.ts";
import { FPS, Storyboard, totalFrames } from "../renderer/src/storyboard.ts";
import { captionCues } from "./captions.ts";
import { practiceHtml } from "./practice.ts";
import { quizHtml } from "./quiz.ts";
import { readingHtml, renderFigures } from "./reading.ts";
import { countBar, doneAttr, escapeHtml as esc, icon, page, readJson, TICK, type Frame } from "./page.ts";
import type { Crumb } from "./page.ts";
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

// Every objective of the given modules, with links to the items that teach it, relative to `from` (a folder under the course's).
const objectivesWithLinks = (course: Course, modules: Module[], from: string, only?: string[]) => modules.flatMap((m) =>
  m.objectives.filter((o) => !only || only.includes(o.id)).map(({ id, text }) => ({
    id, text,
    revisit: (isPlanned(m) ? moduleItems(m) : []).filter(({ item }) => item.kind !== "quiz" && item.objectives.includes(id)).map(({ item, dir }) => ({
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
  return placed.map(({ item, lesson, dir }, k) => {
    const own = objectives(item.objectives);
    const at = `${moduleFolder(course, m)}/${dir}`;
    // A practice follows the last video or reading before it that teaches its first objective (practice.md rule 2).
    const shown = placed.slice(0, k).filter((p) => teaches(p.item) && p.item.objectives.includes(item.objectives[0])).at(-1);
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
  if (kind === "practice") { const minutes = Practice.parse(data).minutes; return { minutes, text: `${minutes} min` }; }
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
      groups: [...m.lessons.map((l, k) => ({ title: `Lesson ${k + 1}: ${l.title}`, links: placed.filter((p) => p.lesson === l).map(link) })), { title: "Module quiz", links: [link(placed.at(-1)!)] }],
    },
  };
};

// The module page: the lessons as cards of item rows, beside the module sidebar.
export const indexHtml = (course: Course, m: PlannedModule, lengths: Length[]) => {
  const placed = moduleItems(m);
  const at = course.modules.indexOf(m);
  const detail = (p: Placed) => `${kindLabel(p.item)}${teaches(p.item) && p.item.role === "epitome" ? ", the overview" : ""} · ${lengths[placed.indexOf(p)].text}`;
  const rows = (ps: Placed[]) => `<ol class="rows">${ps.map((p) => row(`${p.dir}/${PAGE[p.item.kind]}`, p.item.kind, p.item.title, detail(p), doneKey(course, m, p.item))).join("\n")}</ol>`;
  const quiz = placed.at(-1)!;
  return page({
    title: `${m.title} · ${course.title}`,
    css: LAYOUT_CSS,
    frame: moduleFrame(course, m, "."),
    body: `<p class="kicker">Module ${at + 1} of ${course.modules.length}${m.placement === "review" ? " · Review" : ""}</p>
<h1>${esc(m.title)}</h1>
<p class="stats">${timeByKind(placed, lengths).map(esc).join('<span aria-hidden="true">·</span>')}</p>
<h2>What you'll learn</h2>
${goals(m.objectives.map((o) => o.text))}
<p class="meta">${m.placement === "review" ? "Your pre-quiz showed you know this already, so there's no overview: each lesson, then the quiz." : "Take them in this order: the overview first, then each lesson with its check, then the module quiz."}</p>
${m.lessons.map((l, k) => `<section class="card"><h2>Lesson ${k + 1}: ${esc(l.title)}</h2>
${rows(placed.filter((p) => p.lesson === l))}</section>`).join("\n")}
<section class="card"><h2>Module quiz</h2>
${rows([quiz])}</section>`,
  });
};

// The course page: a header with the outcomes, then a card per module, then the final check.
export type ModuleInfo = { minutes: number; counts: string[] } | undefined;
export const courseHtml = (course: Course, built: ModuleInfo[], finalBuilt: boolean) => {
  const known = built.filter(Boolean) as { minutes: number }[];
  const hours = built.every(Boolean) ? known.reduce((n, b) => n + b.minutes, 0) / 60 : course.modules.reduce((n, m, i) => n + (built[i] ? built[i]!.minutes / 60 : m.hours ?? 0), 0);
  const videos = course.modules.reduce((n, m) => n + (isPlanned(m) ? moduleItems(m).filter((p) => p.item.kind === "video").length : 0), 0);
  // Progress (specs/pages.md): the course bar counts every built module's items and the final quiz once built.
  const keys = course.modules.map((m, i) => (built[i] && isPlanned(m) ? moduleItems(m).map((p) => doneKey(course, m, p.item)) : []));
  const all = [...keys.flat(), ...(finalBuilt ? [finalKey(course)] : [])];
  return page({
    title: course.title,
    frame: { trail: [{ href: "index.html", label: course.title }] },
    css: `${LAYOUT_CSS}main{max-width:52rem}
.mod{padding:1rem 1.2rem} .mod .tick .ic{width:20px;height:20px;margin-left:.4rem;vertical-align:-.2em;color:var(--right)} .mod h3{margin:.1rem 0 .3rem;padding:0;border:0;font-size:1.2rem} .mod p{margin:0 0 .3rem;padding:0}`,
    body: `<p class="kicker">Course</p>
<h1>${esc(course.title)}</h1>
<p class="stats"><span>${course.modules.length} modules</span>${hours ? `<span>About ${Math.round(hours * 2) / 2} hours</span>` : ""}${videos ? `<span>${videos} videos</span>` : ""}</p>
${all.length ? `${countBar(all, "Course progress")}\n` : ""}<h2>What you'll learn</h2>
${goals(course.outcomes.map((o) => o.text))}
<h2>There are ${course.modules.length} modules in this course</h2>
${course.modules.map((m, i) => `<section class="card mod">
<p class="kicker">Module ${i + 1}${m.placement === "review" ? " · Review" : ""}</p>
<h3>${built[i] ? `<a href="${esc(`${moduleFolder(course, m)}/index.html`)}">${esc(m.title)}</a>` : esc(m.title)}</h3>
<p class="meta">${built[i] ? [minutesText(built[i]!.minutes), ...built[i]!.counts].map(esc).join(" · ") : `Not built yet${m.hours ? ` · about ${m.hours} h` : ""}`}</p>
${keys[i].length ? `${countBar(keys[i], `Module ${i + 1} progress`)}\n` : ""}</section>`).join("\n")}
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
export const videoHtml = (course: Course, m: PlannedModule, lengths: Length[], at: number, sb: Storyboard) => {
  const placed = moduleItems(m);
  const here = placed[at];
  const up = posix.relative(here.dir, "."); // to the module folder
  const href = (p: Placed) => `${up}/${p.dir}/${PAGE[p.item.kind]}`;
  const k = m.lessons.indexOf(here.lesson!);
  const nav = (p: Placed | undefined, word: string) => (p ? `<a class="step" href="${esc(href(p))}">${word}: ${esc(p.item.title)}</a>` : "<span></span>");
  const captions = Buffer.from(vtt(sb)).toString("base64");
  return page({
    title: `${here.item.title} · ${m.title}`,
    media: true,
    frame: moduleFrame(course, m, here.dir, here),
    script: WATCHED_SCRIPT,
    css: `${LAYOUT_CSS}
video{width:100%;aspect-ratio:16/9;background:#000;border-radius:12px;display:block;margin:0 0 1rem}
.steps{display:flex;justify-content:space-between;gap:1rem;margin:0 0 2rem;font-size:.95rem}
.steps .step{max-width:48%}
details{border:1px solid var(--rule);border-radius:12px;padding:.8rem 1.2rem;margin:0 0 1.2rem;background:var(--surface)}
summary{cursor:pointer;font-weight:600}
.sources li{margin:.3rem 0}`,
    body: `<h1>${esc(here.item.title)}</h1>
<p class="stats"><span>Lesson ${k + 1}</span><span>Video · ${esc(lengths[at].text)}</span>${teaches(here.item) && here.item.role === "epitome" ? "<span>The overview</span>" : ""}</p>
<video controls preload="metadata" src="video.mp4"><track kind="captions" srclang="en" label="English" default src="data:text/vtt;base64,${captions}"></video>
<p class="steps">${nav(placed[at - 1], "Previous")}${nav(placed[at + 1], "Next")}</p>
<details><summary>Transcript</summary>
${sb.video.scenes.map((s) => `<p>${esc(s.beats.map((b) => b.narration).join(" "))}</p>`).join("\n")}
</details>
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

const writeCoursePage = (root: string, course: Course) => {
  if (course.modules.length < 2) return;
  const built = course.modules.map((m) => moduleInfo(root, course, m));
  writeFileSync(join(root, "index.html"), courseHtml(course, built, existsSync(join(root, finalFolder(course), "quiz.html"))));
  console.log(`Wrote ${join(root, "index.html")}`);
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
      : { errors: item.kind === "reading" ? checkReading(data, dirname(file)) : item.kind === "practice" ? checkPractice(data) : checkQuiz(data), notes: [] };
    errors.push(...found.errors.map((e) => `${at}: ${e}`));
    notes.push(...found.notes.map((n) => `${at}: ${n}`));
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
      case "practice": return practiceHtml(Practice.parse(json(p)), moduleFrame(course, m, p.dir, p));
      case "reading": return readingHtml(Reading.parse(json(p)), figures.get(p)!, moduleFrame(course, m, p.dir, p));
    }
  };
  const pages: [string, string][] = placed.map((p, i) => [join(dir, p.dir, PAGE[p.item.kind]), pageFor(p, i)]);
  pages.push([join(dir, "index.html"), indexHtml(course, m, lengths)]);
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
  writeCoursePage(root, course);
  return errors;
};

const fail = (errors: string[]) => {
  if (!errors.length) return;
  console.error(errors.join("\n"));
  process.exit(1);
};

if (import.meta.main) {
  const [command, path, moduleId] = process.argv.slice(2);
  const usage = "Usage: node scripts/module.ts init|index|check <path/to/course.json> <module-id|final>, or index <path/to/course.json> all";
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

  if (command === "index" && moduleId === "all") fail(indexAll(root, course));
  else if (moduleId === "final") {
    if (command === "init") {
      const { path: rel, file } = finalStart(course);
      write(rel, file);
    } else {
      fail(indexFinal(root, course));
      writeCoursePage(root, course);
    }
  } else {
    const found = course.modules.find((x) => x.id === moduleId);
    if (!found) fail([`No module "${moduleId}" in ${path}. ${usage}`]);
    // Lessons come from the module's own planning run (rule 17), approved by the learner (rule 13).
    if (!isPlanned(found!)) fail([`Module "${moduleId}" isn't planned yet: plan its lessons and quiz in course.json first (curriculum rule 17)`]);
    const m = found as PlannedModule;
    if (command === "check") {
      const { errors, notes } = checkModule(root, course, m);
      if (notes.length) console.error(notes.join("\n"));
      fail(errors);
      console.log(`OK: module "${m.id}", ${m.lessons.length} lessons, ${moduleItems(m).length} items. Next: the teaching review (teaching-critic.md).`);
    } else if (command === "init") for (const { path: rel, file } of starts(course, m)) write(rel, file);
    else {
      fail(indexModule(root, course, m));
      writeCoursePage(root, course);
    }
  }
}
