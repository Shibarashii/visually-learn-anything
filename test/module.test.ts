import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { Course } from "../renderer/src/course.ts";
import type { PlannedModule } from "../renderer/src/course.ts";
import { Quiz } from "../renderer/src/quiz.ts";
import { outlineMd } from "../scripts/outline.ts";
import { checkCheck, checkFinal, checkLookBack, checkModule, courseHtml, finalStart, indexHtml, moduleItems, starts } from "../scripts/module.ts";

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
  assert.equal(reading.file.fits.href, "../../01-trip/01-overview/video.mp4", "a reading points back to the overview, across lessons");
  assert.equal(check.path, "01-one-request/01-trip/02-check/quiz.json");
  assert.deepEqual(check.file.objectives.map((o: any) => [o.id, o.revisit.map((r: any) => r.href)]), [["steps", ["../01-overview/video.mp4"]]]);
  assert.equal(quiz.path, "01-one-request/03-quiz/quiz.json", "the module quiz is numbered after the lessons");
  assert.deepEqual(quiz.file.objectives.map((o: any) => o.revisit.map((r: any) => r.href)), [["../01-trip/01-overview/video.mp4"], ["../02-finding/01-dns/video.mp4", "../02-finding/02-dns-reading/reading.html"]]);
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

test("the index lists each lesson's items in order, then the module quiz, with links and lengths, escaped", () => {
  const c = course();
  const html = indexHtml(c, c.modules[0], ["2.5 min video", "4 questions", "3 min video", "4 min reading", "6 questions"]);
  const links = [...html.matchAll(/<a href="([^"]+)">/g)].map((m) => m[1]);
  assert.deepEqual(links, ["01-trip/01-overview/video.mp4", "01-trip/02-check/quiz.html", "02-finding/01-dns/video.mp4", "02-finding/02-dns-reading/reading.html", "03-quiz/quiz.html"]);
  assert.match(html, /<h2>Lesson 2: Finding the server<\/h2>/);
  assert.match(html, /A DNS lookup &lt;step by step&gt;/);
  assert.match(html, /Video, the overview · 2.5 min video/);
  assert.match(html, /Check · 4 questions/);
  assert.match(html, /Check yourself<\/a> <span class="kind">6 questions/);
  assert.doesNotMatch(html, /<script/);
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
const q = (id: string, objective: string, review = false) => ({ id, objective, ...(review ? { review } : {}), type: "exact" as const, prompt: "?", accept: ["x"], why: "x" });
const quizOf = (questions: ReturnType<typeof q>[]) => Quiz.parse({ title: "Check", objectives: [{ id: "any", text: "Any" }], sources: [], questions });

test("from module 2 on, the quiz starts with every earlier objective, linked into its module", () => {
  const c = threeModules();
  const quiz = starts(c, c.modules[1]).at(-1)!.file as any;
  assert.deepEqual(quiz.objectives.map((o: any) => o.id), ["two-steps", "two-dns", "one-steps", "one-dns"]);
  assert.deepEqual(quiz.objectives[3].revisit.map((r: any) => r.href), ["../../01-one/02-finding/01-dns/video.mp4", "../../01-one/02-finding/02-dns-reading/reading.html"]);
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
  assert.deepEqual(finalStart(c).file.objectives[1].revisit.map((r) => r.href), ["../01-one/02-finding/01-dns/video.mp4", "../01-one/02-finding/02-dns-reading/reading.html"]);
});

test("the course page links built modules and marks the rest", () => {
  const c = threeModules();
  c.modules[1].placement = "review";
  const html = courseHtml(c, [true, false, false], false);
  assert.deepEqual([...html.matchAll(/<a href="([^"]+)"/g)].map((m) => m[1]), ["01-one/index.html"]);
  assert.match(html, /Review · not built yet/);
  assert.match(html, /Final check <span class="kind">Quiz on every module · after the last module/);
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
  c.modules[0].lessons[1].items.push({ id: "dig-it", kind: "practice", title: "Follow a lookup with dig", objectives: ["dns"] });
  const practice = (starts(c, c.modules[0]) as any[]).find((s) => s.item.id === "dig-it");
  assert.equal(practice.path, "01-one-request/02-finding/03-dig-it/practice.json");
  assert.equal(practice.file.fits.href, "../02-dns-reading/reading.html", "the last item before it that teaches its objective");
  assert.deepEqual(practice.file.objectives, [{ id: "dns", text: "Explain how DNS finds a server" }]);
  assert.match(outlineMd(c), /\| Practice \| Follow a lookup with dig \|/);
});
