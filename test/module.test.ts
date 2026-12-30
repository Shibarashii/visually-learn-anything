import { PROGRESS_SCRIPT, SIDE_SCRIPT, THEME_SCRIPT } from "../scripts/page.ts";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { Course } from "../renderer/src/course.ts";
import type { PlannedModule } from "../renderer/src/course.ts";
import { Quiz } from "../renderer/src/quiz.ts";
import { outlineMd } from "../scripts/outline.ts";
import { Practice } from "../renderer/src/practice.ts";
import { practiceHtml } from "../scripts/practice.ts";
import { readShots, shotKey } from "../scripts/shots.ts";
import { askedQuestions, checkCheck, checkFinal, checkLookBack, checkModule, commandsHtml, courseHtml, doneKey, earlyTerms, finalFolder, finalFrame, finalKey, finalStart, glossaryHtml, indexAll, indexHtml, indexModule, isBuilt, moduleFolder, moduleItems, setupHtml, starts, trail, videoHtml } from "../scripts/module.ts";
import { page, siteHeader } from "../scripts/page.ts";
import { readFileSync } from "node:fs";
import { Storyboard } from "../renderer/src/storyboard.ts";

// Planned modules throughout (curriculum rule 17); an unplanned one is tested on its own.
const course = () => Course.parse({
  title: "How the internet works",
  learner: { prior: "none", goal: "gist" },
  outcomes: [{ id: "o1", text: "Explain how a request travels" }],
  sources: [{ id: "rfc-1034", title: "RFC 1034", url: "https://www.rfc-editor.org/rfc/rfc1034" }],
  modules: [{
    id: "one-request", title: "One request, end to end",
    objectives: [{ id: "steps", text: "Describe the steps of loading a page", outcome: "o1" }, { id: "dns", text: "Explain how DNS finds a server", outcome: "o1" }],
    lessons: [
      { id: "trip", title: "The whole trip", items: [
        { id: "overview", kind: "video", role: "epitome", title: "One web request", objectives: ["steps"] },
        { id: "check", kind: "quiz", title: "Check: the trip", objectives: ["steps"] },
      ] },
      { id: "finding", title: "Finding the server", items: [
        { id: "dns", kind: "video", title: "How DNS finds a server", objectives: ["dns"] },
        { id: "dns-reading", kind: "reading", title: "A DNS lookup <step by step>", objectives: ["dns"] },
      ] },
    ],
    quiz: { id: "quiz", title: "Check yourself", objectives: ["steps", "dns"] },
  }],
}) as Course & { modules: PlannedModule[] };

test("init starts each item's file from the outline, in numbered lesson folders", () => {
  const c = course();
  const [overview, check, dns, reading, quiz] = starts(c, c.modules[0]) as any[];
  assert.equal(overview.path, "01-one-request/01-trip/01-overview/storyboard.json");
  assert.deepEqual(overview.file.lesson, { topic: "One web request", learner: { prior: "none", goal: "gist" }, objectives: ["Describe the steps of loading a page"], sources: c.sources });
  assert.equal(dns.file.lesson.objectives[0], "Explain how DNS finds a server");
  assert.equal(reading.path, "01-one-request/02-finding/02-dns-reading/reading.json");
  assert.equal(reading.file.fits.href, "../../01-trip/01-overview/video.html", "a reading points back to the overview, across lessons");
  assert.equal(check.path, "01-one-request/01-trip/02-check/quiz.json");
  assert.deepEqual(check.file.objectives.map((o: any) => [o.id, o.revisit.map((r: any) => r.href)]), [["steps", ["../01-overview/video.html"]]]);
  assert.equal(quiz.path, "01-one-request/03-quiz/quiz.json", "the module quiz is numbered after the lessons");
  assert.deepEqual(quiz.file.objectives.map((o: any) => o.revisit.map((r: any) => r.href)), [["../01-trip/01-overview/video.html"], ["../02-finding/01-dns/video.html", "../02-finding/02-dns-reading/reading.html"]]);
});

test("a lesson's check links back only to items before it; the module quiz links to them all", () => {
  const c = course();
  for (const item of c.modules[0].lessons[1].items) item.objectives = ["steps", "dns"];
  const [, check, , , quiz] = starts(c, c.modules[0]) as any[];
  const steps = (start: any) => start.file.objectives.find((o: any) => o.id === "steps").revisit.map((r: any) => r.href);
  assert.deepEqual(steps(check), ["../01-overview/video.html"]);
  assert.deepEqual(steps(quiz), ["../01-trip/01-overview/video.html", "../02-finding/01-dns/video.html", "../02-finding/02-dns-reading/reading.html"]);
});

test("a review module's items are written for an expert", () => {
  const c = course();
  c.modules[0].placement = "review";
  c.modules[0].lessons.shift();
  const [dns, reading] = starts(c, c.modules[0]) as any[];
  assert.equal(dns.file.lesson.learner.prior, "expert");
  assert.equal(reading.file.learner.prior, "expert");
  assert.equal(reading.file.fits, undefined, "no overview to point back to");
});

const lengths = [{ minutes: 2.5, text: "2.5 min" }, { text: "4 questions" }, { minutes: 3, text: "3 min" }, { minutes: 4, text: "4 min" }, { text: "6 questions" }];

test("the module page: lessons as cards of item rows, then the module quiz, with links, kinds and lengths, escaped", () => {
  const c = course();
  const html = indexHtml(c, c.modules[0], lengths);
  const links = [...html.slice(html.indexOf("<main")).matchAll(/<a href="([^"]+)"[^>]*>/g)].map((m) => m[1]).filter((h) => /^\d/.test(h));
  assert.deepEqual(links, ["01-trip/01-overview/video.html", "01-trip/02-check/quiz.html", "02-finding/01-dns/video.html", "02-finding/02-dns-reading/reading.html", "03-quiz/quiz.html"]);
  assert.match(html, /<h2>Lesson 2: Finding the server<\/h2>/);
  assert.match(html, /A DNS lookup &lt;step by step&gt;/);
  assert.match(html, /Video, the overview · 2.5 min/);
  assert.match(html, /Quiz · 4 questions/);
  assert.match(html, /6 min of videos.*4 min of reading.*2 quizzes/s);
  assert.match(html, /<p class="side-top"><a href="index.html" aria-current="page">/, "the sidebar marks the module page");
  assert.doesNotMatch(html.replace(`<script>${THEME_SCRIPT}</script>`, "").replace(`<script>${PROGRESS_SCRIPT}</script>`, "").replace(`<script>${SIDE_SCRIPT}</script>`, ""), /<script/, "no script but the theme, progress and sidebar scripts");
  assert.match(html, /<button id="theme"[^>]* aria-pressed="false" hidden>/, "the toggle shows only once its script runs");
  assert.match(html, /script-src 'sha256-[^']+'/, "the CSP allows the toggle's script by hash");
  assert.match(html, /:root\[data-theme=dark\]\{/);
});

test("a video page: the player with inline captions, previous and next, transcript and sources", () => {
  const c = course();
  const sb = Storyboard.parse(JSON.parse(readFileSync("examples/hello/storyboard.json", "utf8")));
  const html = videoHtml(c, c.modules[0], lengths, 2, sb);
  assert.match(html, /<video controls preload="metadata" src="video.mp4"[^>]*><track kind="captions"[^>]* src="data:text\/vtt;base64,/);
  const vtt = Buffer.from(html.match(/data:text\/vtt;base64,([^"]+)"/)![1], "base64").toString();
  assert.match(vtt, /^WEBVTT\n\n00:00:\d\d\.\d{3} --> /);
  assert.match(html, /media-src 'self' data:/, "the CSP lets the page play its own video");
  assert.match(html, /href="..\/..\/01-trip\/02-check\/quiz.html">Previous: /);
  assert.match(html, /href="..\/..\/02-finding\/02-dns-reading\/reading.html">Next: /);
  assert.match(html, /<summary>Transcript<\/summary>/);
  assert.match(html, new RegExp(sb.lesson.sources[0].url.replace(/[.?/]/g, "\\$&")));
  assert.match(html, /aria-current="page"[^>]*><svg[^]*?A DNS lookup &lt;step by step&gt;/);
});

// A course of three modules, each a copy of the one above with its own ids.
const threeModules = () => {
  const c = course();
  const m = c.modules[0];
  c.modules = ["one", "two", "three"].map((id) => ({
    ...structuredClone(m), id,
    objectives: m.objectives.map((o) => ({ ...o, id: `${id}-${o.id}` })),
    lessons: m.lessons.map((l) => ({ ...l, items: l.items.map((i) => ({ ...i, objectives: i.objectives.map((o) => `${id}-${o}`) })) })),
    quiz: { ...m.quiz, objectives: m.quiz.objectives.map((o) => `${id}-${o}`) },
  }));
  return c;
};
test("every page has the same bar: lockup, breadcrumb trail ending at this page, theme toggle", () => {
  const c = threeModules();
  const two = c.modules[1];
  const crumbs = (html: string) => [...html.match(/<nav class="crumbs"[^]*?<\/nav>/)![0].matchAll(/<a href="([^"]+)"( aria-current="page")?>([^<]+)</g)].map((m) => [m[1], m[3], !!m[2]]);
  assert.deepEqual(crumbs(courseHtml(c, [undefined, undefined, undefined], false)), [["index.html", "How the internet works", true]]);
  assert.deepEqual(crumbs(indexHtml(c, two, lengths)), [["../index.html", "How the internet works", false], ["index.html", "Module 2: One request, end to end", true]]);
  const sb = Storyboard.parse(JSON.parse(readFileSync("examples/hello/storyboard.json", "utf8")));
  assert.deepEqual(crumbs(videoHtml(c, two, lengths, 2, sb)).map(([h]) => h), ["../../../index.html", "../../index.html", "video.html"]);
  // A quiz page rebuilt by module.ts index gets the trail through its frame.
  const t = trail(c, two, 1, { href: "quiz.html", title: "Check <yourself>" });
  const html = page({ title: "Check", css: "", body: "", frame: { trail: t } });
  assert.deepEqual(crumbs(html).at(-1), ["quiz.html", "Check &lt;yourself&gt;", true]);
  assert.match(html, /<a class="logo" href="..\/..\/index.html">/, "the lockup leads to the course page");
  assert.match(html, /<button id="theme"/);
  assert.doesNotMatch(siteHeader(), /crumbs/, "a page outside a course has no trail");
});

const q = (id: string, objective: string, review = false) => ({ id, objective, ...(review ? { review } : {}), type: "exact" as const, prompt: "?", accept: ["x"], why: "x" });
const quizOf = (questions: ReturnType<typeof q>[]) => Quiz.parse({ title: "Check", objectives: [{ id: "any", text: "Any" }], sources: [], questions });

test("from module 2 on, the quiz starts with every earlier objective, linked into its module", () => {
  const c = threeModules();
  const quiz = starts(c, c.modules[1]).at(-1)!.file as any;
  assert.deepEqual(quiz.objectives.map((o: any) => o.id), ["two-steps", "two-dns", "one-steps", "one-dns"]);
  assert.deepEqual(quiz.objectives[3].revisit.map((r: any) => r.href), ["../../01-one/02-finding/01-dns/video.html", "../../01-one/02-finding/02-dns-reading/reading.html"]);
  assert.equal((starts(c, c.modules[0]).at(-1)!.file as any).objectives.length, 2, "module 1 has nothing to look back at");
  assert.deepEqual((starts(c, c.modules[1])[1].file as any).objectives.map((o: any) => o.id), ["two-steps"], "a lesson's check doesn't look back");
});

test("a quiz looks back 20–40% of the time, at earlier modules only", () => {
  const c = threeModules();
  const [one, two] = c.modules;
  const own = ["a", "b", "c"].map((x) => q(`q-${x}`, "two-steps"));
  assert.deepEqual(checkLookBack(c, two, quizOf([...own, q("r", "one-dns", true)])), []);
  assert.match(checkLookBack(c, two, quizOf(own)).join("\n"), /0% review questions/);
  assert.match(checkLookBack(c, two, quizOf([...own, q("r", "three-dns", true)])).join("\n"), /isn't an earlier module's objective/);
  assert.match(checkLookBack(c, two, quizOf([...own, q("r", "one-dns")])).join("\n"), /mark it `"review": true`/);
  assert.deepEqual(checkLookBack(c, one, quizOf(own.map((x) => ({ ...x, objective: "one-steps" })))), [], "module 1 has no look-back share");
});

test("a lesson's check: 3–5 questions on this module, no look-back", () => {
  const c = threeModules();
  const two = c.modules[1];
  const own = ["a", "b", "c"].map((x) => q(`q-${x}`, "two-steps"));
  assert.deepEqual(checkCheck(two, quizOf(own)), []);
  assert.match(checkCheck(two, quizOf(own.slice(0, 2))).join("\n"), /2 questions/);
  assert.match(checkCheck(two, quizOf([...own, ...own, ...own].map((x, i) => ({ ...x, id: `q${i}` })))).join("\n"), /9 questions/);
  assert.match(checkCheck(two, quizOf([...own, q("r", "one-dns", true)])).join("\n"), /leave look-back questions to the module quiz/);
});

test("the final quiz covers every module, 10–15 questions", () => {
  const c = threeModules();
  const all = ["one", "two", "three"].flatMap((m) => [1, 2, 3, 4].map((k) => q(`${m}-${k}`, `${m}-steps`)));
  assert.deepEqual(checkFinal(c, quizOf(all)), []);
  assert.match(checkFinal(c, quizOf(all.slice(0, 8))).join("\n"), /8 questions/);
  assert.match(checkFinal(c, quizOf(all.filter((x) => !x.id.startsWith("three")).concat(all.slice(0, 4)))).join("\n"), /no question on module "three"/);
  assert.equal(finalStart(c).path, "04-final/quiz.json");
  assert.deepEqual(finalStart(c).file.objectives[1].revisit.map((r) => r.href), ["../01-one/02-finding/01-dns/video.html", "../01-one/02-finding/02-dns-reading/reading.html"]);
});

test("the course page links built modules and marks the rest", () => {
  const c = threeModules();
  c.modules[1].placement = "review";
  const html = courseHtml(c, [{ minutes: 95, counts: ["2 quizzes"] }, undefined, undefined], false);
  assert.deepEqual([...html.replace(/<header[^]*?<\/header>/, "").matchAll(/<a href="([^"]+)"/g)].map((m) => m[1]), ["01-one/index.html"]);
  assert.match(html, /1.6 h · 2 quizzes/);
  assert.match(html, /Module 2 · Review<\/p>\n<h3>One request, end to end<\/h3>\n<p class="meta">Not built yet/);
  assert.match(html, /Final check<\/h3>\n<p class="meta">Quiz on every module · after the last module/);
});

test("the course page: a course bar over every built item and the final quiz, and a count on each built module's card", () => {
  const c = threeModules();
  const one = c.modules[0] as PlannedModule;
  const ones = moduleItems(one).map((p) => doneKey(c, one, p.item));
  const counts = (html: string) => [...html.matchAll(/<p class="count" hidden data-count="([^"]+)"><progress aria-label="([^"]+)">/g)].map((m) => [m[2], JSON.parse(m[1].replaceAll("&quot;", '"'))]);
  const html = courseHtml(c, [{ minutes: 95, counts: ["2 quizzes"] }, undefined, undefined], true);
  assert.deepEqual(counts(html), [["Course progress", [...ones, finalKey(c)]], ["Module 1 progress", ones]], "unbuilt modules have no count");
  assert.match(html, /<\/p>\n<p class="count" hidden[^]*<h2>What you'll learn/, "the course bar sits in the header, before the outcomes");
  assert.deepEqual(counts(courseHtml(c, [{ minutes: 95, counts: [] }, undefined, undefined], false))[0][1], ones, "no final quiz until it's built");
  assert.equal(finalFrame(c, { title: "Final" }).item, finalKey(c));
  assert.match(html, new RegExp(`<h3><a href="${finalFolder(c)}/quiz.html" data-done="${finalKey(c)}">Final check<span class="tick" hidden>[^]*?Completed</span></span></a></h3>`), "the final card shows a check once passed");
  assert.doesNotMatch(courseHtml(c, [{ minutes: 95, counts: [] }, undefined, undefined], false), /data-done="[^"]*:final"/);
});

test("outline.md shows each module's lessons, items, placement, time and narration cost", () => {
  const c = threeModules();
  c.modules[1].placement = "review";
  const md = outlineMd(c);
  assert.match(md, /## Module 2: One request, end to end \(review: your pre-quiz showed you know it, about 23 min\)/);
  assert.match(md, /### Lesson 1: The whole trip\n\n\| # \| Kind/);
  assert.match(md, /\| 1 \| Video \(overview\) \| One web request \| Describe the steps of loading a page \|/);
  assert.match(md, /\| 2 \| Check \| Check: the trip \|/);
  assert.match(md, /### Module quiz: Check yourself\n\nObjectives: Describe the steps of loading a page; Explain how DNS finds a server\./);
  assert.match(md, /- 6 videos\. Narrated, they send about 12,000 characters/);
  assert.match(md, /## Then: the final quiz/);
});

test("check runs each item's own validator, prefixed with its folder, and reports items not started", () => {
  const c = course();
  const root = mkdtempSync(join(tmpdir(), "vla-module-"));
  try {
    // Every start except the reading: fresh starts fail their validators (no scenes, no questions).
    for (const { path, file } of starts(c, c.modules[0]).filter((s) => !s.path.includes("reading"))) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), JSON.stringify(file));
    }
    const { errors } = checkModule(root, c, c.modules[0]);
    assert.ok(errors.some((e) => e.startsWith("01-trip/01-overview/storyboard.json: ")), errors.join("\n"));
    assert.ok(errors.some((e) => e === "02-finding/02-dns-reading/reading.json: not started (module.ts init)"));
    assert.ok(errors.some((e) => e.startsWith("01-trip/02-check/quiz.json: [")), "the check's own validator ran");
    assert.ok(errors.some((e) => e.startsWith("03-quiz/quiz.json: [")), "the quiz's own validator ran");
    assert.equal(moduleItems(c.modules[0]).length, 5);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("before a rebuild, videos need only their schema: a newer content rule can't block a built course", () => {
  const c = course();
  const root = mkdtempSync(join(tmpdir(), "vla-module-"));
  try {
    // A storyboard that parses but breaks a content rule (a beat cites a source the lesson doesn't list).
    const sb = JSON.parse(readFileSync("examples/hello/storyboard.json", "utf8"));
    sb.video.scenes[0].beats[0].sources = ["not-listed"];
    for (const { path } of starts(c, c.modules[0]).filter((s) => s.path.endsWith("storyboard.json"))) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), JSON.stringify(sb));
    }
    const video = (errors: string[]) => errors.filter((e) => e.includes("storyboard.json"));
    assert.ok(video(checkModule(root, c, c.modules[0]).errors).length, "module.ts check runs the full storyboard check");
    assert.deepEqual(video(checkModule(root, c, c.modules[0], { pagesOnly: true }).errors), [], "index checks only the schema");
    writeFileSync(join(root, "01-one-request/01-trip/01-overview/storyboard.json"), "{}");
    assert.ok(video(checkModule(root, c, c.modules[0], { pagesOnly: true }).errors).some((e) => e.startsWith("01-trip/01-overview/storyboard.json: ")), "a storyboard that doesn't parse still fails");
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("index refuses a module that isn't built or whose sources fail their checks, and writes nothing", () => {
  const c = course();
  const m = c.modules[0];
  const root = mkdtempSync(join(tmpdir(), "vla-module-"));
  try {
    assert.ok(!isBuilt(root, c, m));
    assert.match(indexModule(root, c, m).join("\n"), /^Not built yet:\n.*video\.mp4/);
    // Every item "built" (an old page beside each), but its source is a fresh start that fails its checks.
    const built = { video: "video.mp4", reading: "reading.html", practice: "practice.html", quiz: "quiz.html" };
    for (const { path, file } of starts(c, m)) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), JSON.stringify(file));
    }
    const pages = moduleItems(m).map((p) => join(root, "01-one-request", p.dir, built[p.item.kind]));
    for (const f of pages) writeFileSync(f, "old");
    assert.ok(isBuilt(root, c, m));
    const errors = indexModule(root, c, m);
    assert.ok(errors.some((e) => e.startsWith("03-quiz/quiz.json: ")), errors.join("\n"));
    for (const f of pages) assert.equal(readFileSync(f, "utf8"), "old", `${f} left as it was`);
    assert.ok(!existsSync(join(root, "01-one-request/index.html")), "no module page either");
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("index all: skips unbuilt modules, reports a failing one and the final quiz, leaves them as they were, writes the course page", () => {
  const c = threeModules() as Course & { modules: PlannedModule[] };
  const [, two] = c.modules;
  const root = mkdtempSync(join(tmpdir(), "vla-module-"));
  try {
    // Module two "built" from fresh starts that fail their checks; modules one and three not built at all.
    const built = { video: "video.mp4", reading: "reading.html", practice: "practice.html", quiz: "quiz.html" };
    for (const { path, file } of starts(c, two)) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), JSON.stringify(file));
    }
    const pages = moduleItems(two).map((p) => join(root, moduleFolder(c, two), p.dir, built[p.item.kind]));
    for (const f of pages) writeFileSync(f, "old");
    // The final quiz's page exists but its quiz.json doesn't.
    mkdirSync(join(root, finalFolder(c)));
    writeFileSync(join(root, finalFolder(c), "quiz.html"), "old");
    const errors = indexAll(root, c);
    assert.ok(errors.some((e) => e.startsWith(`${moduleFolder(c, two)}: 03-quiz/quiz.json: `)), errors.join("\n"));
    assert.ok(errors.some((e) => e.startsWith(`${finalFolder(c)}: `) && e.includes("quiz.json")), "the final quiz's missing source is an error, not a crash");
    assert.ok(!errors.some((e) => e.startsWith(moduleFolder(c, c.modules[0]))), "an unbuilt module is skipped, not an error");
    for (const f of [...pages, join(root, finalFolder(c), "quiz.html")]) assert.equal(readFileSync(f, "utf8"), "old");
    assert.match(readFileSync(join(root, "index.html"), "utf8"), /<h1>How the internet works<\/h1>/, "the course page is written anyway");
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("an in-depth course gives its items the use goal (ADR 0017)", () => {
  const c = course();
  c.learner.goal = "in-depth";
  assert.equal((starts(c, c.modules[0])[0].file as any).lesson.learner.goal, "use");
});

test("the outline shows an unplanned module's objectives, rough hours and the core path", () => {
  const c = threeModules() as Course;
  c.learner.hours = 2;
  for (const m of c.modules.slice(1)) { delete m.lessons; delete m.quiz; m.hours = 1.5; }
  c.modules[0].core = true;
  const md = outlineMd(c);
  assert.match(md, /## Module 2: .*core path|## Module 2: .*about 1\.5 h\)/);
  assert.match(md, /Lessons are planned when this module's turn comes/);
  assert.match(md, /- Core path: modules 1, about [\d.]+ hours/);
  assert.match(md, /not planned yet/);
});

test("a practice item starts its file pointing back at the video that shows the task", () => {
  const c = course();
  c.modules[0].lessons[1].items.push({ id: "dig-it", kind: "practice", title: "Follow a lookup with dig", objectives: ["dns"], shownIn: "dns" });
  const practice = (starts(c, c.modules[0]) as any[]).find((s) => s.item.id === "dig-it");
  assert.equal(practice.path, "01-one-request/02-finding/03-dig-it/practice.json");
  assert.equal(practice.file.fits.href, "../01-dns/video.html", "the item the plan names, not the one just before");
  delete (c.modules[0].lessons[1].items.at(-1) as any).shownIn;
  assert.equal((starts(c, c.modules[0]) as any[]).find((s) => s.item.id === "dig-it").file.fits, undefined, "no guess");
  assert.deepEqual(practice.file.objectives, [{ id: "dns", text: "Explain how DNS finds a server" }]);
  assert.match(outlineMd(c), /\| Practice \| Follow a lookup with dig \|/);
});

test("the final quiz's frame: the course and the quiz in the trail, no sidebar, and its own progress key", () => {
  const c = threeModules();
  const f = finalFrame(c, { title: "Final check" });
  assert.deepEqual(f.trail, [{ href: "../index.html", label: c.title }, { href: "quiz.html", label: "Final check" }]);
  assert.equal(f.side, undefined);
  assert.equal(f.item, `vla-done:${c.title}:final`);
});

test("introductions (rule 18): the course page starts with them and groups modules by the map; a course without one is unchanged", () => {
  const c = threeModules();
  const plain = courseHtml(c, [{ minutes: 95, counts: [] }, undefined, undefined], false);
  assert.match(plain, /There are 3 modules in this course/);
  assert.doesNotMatch(plain, /Start here/);
  const ids = c.modules.map((m) => m.id);
  c.intro = { why: "Pages come <from> elsewhere.", needs: ["A browser"], parts: [{ title: "First part", text: "Once.", modules: [ids[0]] }, { title: "Second part", text: "Deeper.", modules: ids.slice(1) }], sources: [c.sources[0].id] };
  for (const [i, m] of c.modules.entries()) m.intro = { summary: `Summary ${i + 1}.`, why: `Problem ${i + 1}.`, needs: i ? "Module 1." : undefined };
  const html = courseHtml(c, [{ minutes: 95, counts: [] }, undefined, undefined], false);
  const order = ["Start here", "Pages come &lt;from&gt; elsewhere.", c.sources[0].url, "A browser", "What you'll learn", "First part", "Summary 1.", "Second part", "Summary 2.", "Summary 3.", "Final check"].map((s) => html.indexOf(s));
  assert.ok(order.every((at, i) => at > (order[i - 1] ?? -1)), `in this order: ${order}`);
  const one = c.modules[1] as PlannedModule;
  const page = indexHtml(c, one, moduleItems(one).map(() => ({ text: "1 min" })));
  assert.match(page, /<p>Problem 2\.<\/p>\n<p><strong>You'll need:<\/strong> Module 1\.<\/p>\n<h2>What you'll learn/);
  const md = outlineMd(c);
  for (const s of ["**First part** (module 1)", "**Second part** (modules 2, 3)", "Problem 3.", "You'll need: Module 1."]) assert.ok(md.includes(s), s);
});

test("the course page plays the welcome video with captions and a transcript, only when there is one (T53)", () => {
  const c = threeModules();
  const sb = Storyboard.parse(JSON.parse(readFileSync("examples/hello/storyboard.json", "utf8")));
  c.intro = { why: "Pages come from elsewhere.", needs: ["A browser"], parts: [{ title: "All", text: "Once.", modules: c.modules.map((m) => m.id) }], sources: [c.sources[0].id] };
  const built = [undefined, undefined, undefined];
  assert.doesNotMatch(courseHtml(c, built, false), /<video|media-src/);
  const html = courseHtml(c, built, false, sb);
  assert.match(html, /<h2>Start here<\/h2>\n<video [^>]*src="00-welcome\/video\.mp4"[^>]*><track kind="captions"[^>]*><\/video>\n<details><summary>Transcript/);
  assert.match(html, /media-src 'self' data:/);
});

test("the glossary: terms under the lesson that teaches them, first in the sidebar, and only when there is one (rule 19)", () => {
  const c = course();
  assert.doesNotMatch(indexHtml(c, c.modules[0], lengths), /glossary\.html/);
  c.modules[0].glossary = [
    { term: "DNS <lookup>", text: "Turns a name into an address.", item: "dns", sources: ["rfc-1034"] },
    { term: "Request", text: "What a browser sends.", item: "overview", sources: ["rfc-1034"] },
  ];
  const html = glossaryHtml(c, c.modules[0]);
  const main = html.slice(html.indexOf("<main"));
  assert.ok(main.indexOf("Request") < main.indexOf("DNS &lt;lookup&gt;"), "in lesson order, whatever the file's order");
  assert.match(main, /<dd><a href="02-finding\/01-dns\/video\.html">Video: How DNS finds a server<\/a><\/dd>/);
  assert.match(html, /<p class="side-glossary"><a href="glossary\.html" aria-current="page">/);
  assert.equal(html.match(/<nav class="side"[\s\S]*?<\/nav>/)![0].match(/aria-current/g)!.length, 1, "only the glossary is current");
  const sb = Storyboard.parse(JSON.parse(readFileSync("examples/hello/storyboard.json", "utf8")));
  const video = videoHtml(c, c.modules[0], lengths, 2, sb);
  assert.ok(video.indexOf('href="../../glossary.html"') < video.indexOf("<details open>"), "above the lessons, on every page");
  assert.match(indexHtml(c, c.modules[0], lengths), /in the <a href="glossary\.html">glossary<\/a>/);
});

test("a reading or quiz that uses a glossary word taught later gets a note, unless it explains the word (rule 20)", () => {
  const m = course().modules[0];
  m.glossary = [
    { term: "Request", text: "What a browser sends.", item: "overview", sources: ["rfc-1034"] },
    { term: "Resolver (DNS)", text: "Looks names up.", item: "dns", sources: ["rfc-1034"] },
  ];
  const quiz = (prompt: string) => ({ questions: [{ id: "resolver", prompt, options: [{ text: "Yes", why: "Because.", sources: ["resolver"] }] }] });
  assert.match(earlyTerms(m, "check", quiz("Which resolvers answer a request?")).join(), /^\[early-term\] uses "Resolver \(DNS\)", taught later in "dns"/);
  assert.deepEqual(earlyTerms(m, "check", quiz("What does a request carry?")), [], "taught earlier, and ids and sources aren't text");
  assert.deepEqual(earlyTerms(m, "quiz", quiz("Which resolver answers?")), [], "taught by then");
  assert.deepEqual(earlyTerms(m, "check", { terms: [{ term: "Resolver" }], sections: [{ blocks: [{ text: "The resolver answers." }] }] }), [], "explained in the reading's own terms");
});

test("the Setup page: a guide per system, in order, all closed, linked from the course, module and practice pages (rule 21)", () => {
  const c = course();
  assert.doesNotMatch(courseHtml(c, [undefined], false) + indexHtml(c, c.modules[0], lengths), /setup\.html/);
  c.learner.system = "Linux <any>";
  const guide = (os: "windows" | "mac" | "linux", name: string) => ({ os, name, download: { label: `Get dig for ${name}`, source: "rfc-1034" }, install: [{ text: "Install it.", code: "$ sudo pkg <dig>", terminal: true as const, sources: ["rfc-1034"] }], check: { code: "dig -v", see: "A version." }, trouble: [{ if: "Not found", fix: [{ text: "Install it again.", sources: ["rfc-1034"] }] }] });
  const picture = { url: "https://example.com/get", click: "Get <dig>", credit: "CC0" };
  c.setup = [{ id: "dig", name: "dig", why: "Looks up `names`.", from: "one-request", guides: [guide("windows", "Windows"), guide("mac", "Mac"), guide("linux", "Linux <any>")] }];
  c.setup[0].guides[0].install.push({ text: "Click Get <dig>.", sources: ["rfc-1034"], picture } as any);
  const html = setupHtml(c, new Map([[shotKey("windows", picture), { date: "2026-12-24", file: "setup/a.png", src: "data:image/png;base64,AA==" }]]));
  assert.deepEqual([...html.matchAll(/<details class="guide"( open)?><summary>([^<]*)/g)].map((m) => [m[2], !!m[1]]), [["Windows", false], ["Mac", false], ["Linux &lt;any&gt;", false]]);
  assert.match(html, /<p class="get"><a href="https:\/\/www\.rfc-editor[^>]*>Get dig for Windows<\/a> <span class="meta">www\.rfc-editor\.org/);
  assert.match(html, /<section id="tool-dig"[\s\S]*Module 1: One request, end to end[\s\S]*pkg &lt;dig&gt;[\s\S]*You should see:<\/strong> A version\.[\s\S]*<summary>Not found<\/summary>/);
  assert.match(html, /<a href="setup\/a\.png"><img src="data:image\/png;base64,AA==" alt="[^"]*Get &lt;dig&gt;[^"]*"><\/a><figcaption>[^\n]*example\.com<\/a>, 2026-12-24\. CC0/);
  assert.match(html, /img-src data:/);
  assert.match(html, /<li id="source-1"><a href="https:\/\/www\.rfc-editor/);
  assert.match(courseHtml(c, [undefined], false), /<a href="setup\.html#tool-dig">dig<\/a>/);
  c.modules[0].lessons[1].items.push({ id: "try", kind: "practice", title: "Try dig", objectives: ["dns"], tools: ["dig"] });
  assert.match(indexHtml(c, c.modules[0], [...lengths, { minutes: 10, text: "10 min" }]), /<a href="\.\.\/setup\.html#tool-dig">dig<\/a>/);
  const p = Practice.parse(JSON.parse(readFileSync("examples/dns/practice.json", "utf8")));
  assert.match(practiceHtml(p, undefined, [{ label: "dig", href: "../../../setup.html#tool-dig" }]), /<h2>Before you start<\/h2><p>This practice uses <a href="\.\.\/\.\.\/\.\.\/setup\.html#tool-dig">dig<\/a>/);
});

test("a Setup page's screenshots: found by what they show, the newest wins, a changed button is missing again (rule 21)", () => {
  const c = course();
  const root = mkdtempSync(join(tmpdir(), "vla-shots-"));
  try {
    const picture = { url: "https://example.com/get", click: "Get dig", credit: "CC0" };
    c.setup = [{ id: "dig", name: "dig", why: "w", from: "one-request", guides: [{ os: "mac", name: "Mac", download: { label: "Get", source: "rfc-1034" }, install: [{ text: "Click Get dig.", sources: ["rfc-1034"], picture }], check: { code: "dig", see: "x" } }] }];
    assert.deepEqual(readShots(root, c).missing, [picture]);
    mkdirSync(join(root, "setup"));
    for (const date of ["2026-01-02", "2026-12-24"]) writeFileSync(join(root, "setup", `${shotKey("mac", picture)}-${date}.png`), date);
    const { shots, missing } = readShots(root, c);
    assert.deepEqual([missing.length, shots.get(shotKey("mac", picture))!.date], [0, "2026-12-24"]);
    picture.click = "Get dig now";
    assert.equal(readShots(root, c).missing.length, 1);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("questions: everything asked in this and earlier modules, in order, with its answer (T70)", () => {
  const c = course();
  c.modules[0].lessons[1].items.push({ id: "do-it", kind: "practice", title: "Look up a name", objectives: ["dns"], shownIn: "dns" });
  const later = structuredClone(c.modules[0]);
  Object.assign(later, { id: "later", lessons: [], quiz: { ...later.quiz, id: "later-quiz" } });
  c.modules.push(later);
  const root = mkdtempSync(join(tmpdir(), "vla-questions-"));
  const write = (rel: string, data: unknown) => { mkdirSync(dirname(join(root, rel)), { recursive: true }); writeFileSync(join(root, rel), JSON.stringify(data)); };
  try {
    write("01-one-request/01-trip/01-overview/storyboard.json", { video: { scenes: [
      { primitive: "illustration" }, { primitive: "prompt", question: "What comes\nfirst?", answer: "The name" }, { primitive: "quiz", items: [{ question: "Then?", answer: "The page" }] },
    ] } });
    write("01-one-request/01-trip/02-check/quiz.json", { questions: [
      { type: "single", prompt: "Which one?", options: [{ text: "This", correct: true }, { text: "That" }] },
      { type: "number", prompt: "How long?", answer: 0, unit: "s" }, { type: "exact", prompt: "Which record?", accept: ["A", "a"] },
    ] });
    write("01-one-request/02-finding/02-dns-reading/reading.json", { sections: [{ blocks: [{ text: "Skipped" }, { example: "e", explain: "Why step 2?", answer: "Because" }, { check: "Why cache?", answer: "Speed" }] }] });
    write("01-one-request/02-finding/03-do-it/practice.json", { explain: "Why ask twice?", answer: "The cache" });
    write("02-later/01-later-quiz/quiz.json", { questions: [] }); // started, not written
    write("03-final/quiz.json", { questions: [{ type: "exact", prompt: "Last?", accept: ["Yes"] }] });
    const first = [
      "01-one-request/01-trip/01-overview (video): What comes first? -> The name",
      "01-one-request/01-trip/01-overview (video): Then? -> The page",
      "01-one-request/01-trip/02-check (quiz): Which one? -> This",
      "01-one-request/01-trip/02-check (quiz): How long? -> 0 s",
      "01-one-request/01-trip/02-check (quiz): Which record? -> A / a",
      "01-one-request/02-finding/02-dns-reading (reading): Why step 2? -> Because",
      "01-one-request/02-finding/02-dns-reading (reading): Why cache? -> Speed",
      "01-one-request/02-finding/03-do-it (practice): Why ask twice? -> The cache",
    ];
    assert.deepEqual(askedQuestions(root, c, c.modules[1]), first, "a later module lists the earlier ones");
    write("02-later/01-later-quiz/quiz.json", { questions: [{ type: "exact", prompt: "Later?", accept: ["Yes"] }] });
    assert.deepEqual(askedQuestions(root, c, c.modules[0]), first, "an earlier module leaves out later ones");
    assert.deepEqual(askedQuestions(root, c), [...first, "02-later/01-later-quiz (quiz): Later? -> Yes", "03-final (quiz): Last? -> Yes"], "the final quiz: everything");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the Commands page: built modules' commands under their task, linked to where they're taught, from every page (rule 26)", () => {
  const c = course();
  assert.doesNotMatch(indexHtml(c, c.modules[0], lengths) + courseHtml(c, [undefined, undefined, undefined], false), /commands\.html/);
  const cmd = { text: "Asks for a name's address.", example: "$ dig example.com\n93.184.215.14", item: "dns", sources: ["rfc-1034"] };
  c.modules[0].commands = [
    { ...cmd, group: "Find an address", command: "dig <name>", everyday: true },
    { ...cmd, group: "Load a page", command: "curl", item: "overview" },
    { ...cmd, group: "Find an address", command: "host" },
  ];
  const html = commandsHtml(c, () => true);
  const main = html.slice(html.indexOf("<main"));
  assert.equal(main.match(/<h2>Find an address<\/h2>/g)!.length, 1, "one heading per task");
  assert.ok(main.indexOf("host</code>") < main.indexOf("Load a page"), "commands sit under their task");
  assert.match(main, /<code>dig &lt;name&gt;<\/code> <span class="everyday">Everyday/);
  assert.match(main, new RegExp(`href="${moduleFolder(c, c.modules[0])}/02-finding/01-dns/video\\.html">Video: How DNS finds a server`));
  assert.doesNotMatch(commandsHtml(c, () => false), /class="command"/, "a module that isn't built adds nothing");
  const sb = Storyboard.parse(JSON.parse(readFileSync("examples/hello/storyboard.json", "utf8")));
  assert.match(videoHtml(c, c.modules[0], lengths, 2, sb), /href="\.\.\/\.\.\/commands\.html"/);
  assert.match(indexHtml(c, c.modules[0], lengths), /<p class="side-glossary"><a href="commands\.html"/);
  assert.match(courseHtml(c, [undefined, undefined, undefined], false), /<a href="commands\.html">Commands page/);
});

test("every page a module's sidebar links to keeps that sidebar, the Commands page included (T87)", () => {
  const c = course();
  const m = c.modules[0];
  const source = { sources: ["rfc-1034"], item: "dns" };
  m.glossary = [{ term: "DNS", text: "Turns a name into an address.", ...source }];
  m.commands = [{ group: "Find an address", command: "dig", text: "Asks for a name's address.", example: "$ dig example.com", ...source }];
  const nav = (html: string) => html.match(/<nav class="side"[\s\S]*?<\/nav>/)?.[0] ?? "";
  const plain = (html: string) => nav(html).replaceAll(' aria-current="page"', "");
  const [index, glossary, commands] = [indexHtml(c, m, lengths), glossaryHtml(c, m), commandsHtml(c, () => true, m)];
  assert.ok(nav(index));
  assert.equal(plain(glossary), plain(index));
  assert.equal(plain(commands), plain(index));
  assert.match(nav(commands), /<a href="commands\.html" aria-current="page">/);
  assert.equal(nav(commands).match(/aria-current/g)!.length, 1);
  assert.match(commands, new RegExp(`href="\\.\\./${moduleFolder(c, m)}/02-finding/01-dns/video\\.html"`), "links lead out of the module's folder");
  assert.equal(nav(commandsHtml(c, () => true)), "", "the course page's copy has none, like the course page");
});
