// The shared page frame (claude/specs/pages.md, T47): one bar and one module sidebar on every page inside a module,
// and page CSS layered below the shared chrome so it can't restyle it.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { posix } from "node:path";
import { test } from "node:test";
import { Course } from "../renderer/src/course.ts";
import type { PlannedModule } from "../renderer/src/course.ts";
import { Storyboard } from "../renderer/src/storyboard.ts";
import { Practice } from "../renderer/src/practice.ts";
import { Quiz } from "../renderer/src/quiz.ts";
import { figuresOf, type Reading } from "../renderer/src/reading.ts";
import { courseHtml, indexHtml, moduleFrame, moduleItems, videoHtml } from "../scripts/module.ts";
import { page } from "../scripts/page.ts";
import { practiceHtml } from "../scripts/practice.ts";
import { quizHtml } from "../scripts/quiz.ts";
import { figureKey, readingHtml, renderFigures } from "../scripts/reading.ts";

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
const lengths = [{ minutes: 2.5, text: "2.5 min" }, { text: "4 questions" }, { minutes: 3, text: "3 min" }, { minutes: 4, text: "4 min" }, { text: "6 questions" }];
const sb = () => Storyboard.parse(JSON.parse(readFileSync("examples/hello/storyboard.json", "utf8")));

// A page's sidebar with its links resolved against the page's folder (relative to the module folder), and
// `aria-current` taken out: what must be the same on every page of a module.
const side = (html: string, pageDir: string) => {
  const nav = html.match(/<nav class="side"[^]*?<\/nav>/)?.[0];
  assert.ok(nav, "the page has a sidebar");
  return nav.replace(/ aria-current="page"/g, "").replace(/href="([^"]+)"/g, (_, h) => `href="${posix.normalize(posix.join(pageDir, h))}"`);
};
const current = (html: string) => html.match(/<nav class="side"[^]*?<\/nav>/)![0].match(/href="([^"]+)" aria-current="page"/)?.[1];

// The style element's text, split into what's inside each `@layer name{…}` block and what's outside any.
const layers = (html: string) => {
  const css = html.match(/<style>([^]*?)<\/style>/)![1];
  const inside: Record<string, string> = {};
  let outside = "";
  let i = 0;
  for (const m of css.matchAll(/@layer ([\w-]+)\{/g)) {
    outside += css.slice(i, m.index);
    let depth = 1, j = m.index! + m[0].length;
    for (; depth; j++) depth += css[j] === "{" ? 1 : css[j] === "}" ? -1 : 0;
    inside[m[1]] = (inside[m[1]] ?? "") + css.slice(m.index! + m[0].length, j - 1);
    i = j;
  }
  return { inside, outside: outside + css.slice(i), order: css.match(/@layer [\w-]+(, ?[\w-]+)+;/)?.[0] };
};

test("the module page and a video page share one sidebar: the module, its lessons and items", () => {
  const c = course();
  const m = c.modules[0];
  const module = indexHtml(c, m, lengths);
  const video = videoHtml(c, m, lengths, 2, sb());
  assert.equal(side(video, "02-finding/01-dns"), side(module, "."));
  assert.match(module, /<nav class="side" aria-label="Module">/);
  assert.equal(current(module), "index.html", "the module page marks the module's own link");
  assert.equal(current(video), "video.html", "a video page marks itself");
  assert.match(side(module, "."), /Lesson 2: Finding the server[^]*A DNS lookup &lt;step by step&gt;[^]*Module quiz/);
  assert.doesNotMatch(module, /<h2>Modules<\/h2>/, "only the current module, not the course's module list");
});

test("pages with a sidebar get a skip link to <main>; pages without one get neither", () => {
  const c = course();
  const module = indexHtml(c, c.modules[0], lengths);
  assert.match(module, /<a class="skip" href="#content">Skip to content<\/a>/);
  assert.match(module, /<main id="content" tabindex="-1">/, "focusable, so the skip link moves focus there");
  assert.equal((module.match(/<main/g) ?? []).length, 1, "the shell draws the one <main>");
  const coursePage = courseHtml(c, [undefined], false);
  assert.doesNotMatch(coursePage, /class="side"|class="skip"/, "the course page has the bar alone");
  const alone = page({ title: "A quiz", css: "", body: "<h1>A quiz</h1>" });
  assert.doesNotMatch(alone, /class="side"|class="skip"/);
  assert.match(alone, /<main id="content">\n<h1>A quiz<\/h1>/, "not focusable when there's no skip link to it");
});

test("every page kind has exactly one <main>, the shell's", () => {
  const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));
  const reading = json("examples/rag/reading.json") as Reading;
  const figures = new Map(figuresOf(reading).map((f) => [figureKey(f), "data:image/png;base64,AAAA"]));
  const c = course();
  const pages = {
    quiz: quizHtml(Quiz.parse(json("examples/rag/quiz.json"))),
    reading: readingHtml(reading, figures),
    practice: practiceHtml(Practice.parse(json("examples/dns/practice.json"))),
    module: indexHtml(c, c.modules[0], lengths),
    video: videoHtml(c, c.modules[0], lengths, 2, sb()),
    course: courseHtml(c, [undefined], false),
  };
  for (const [kind, html] of Object.entries(pages)) assert.equal((html.match(/<main\b/g) ?? []).length, 1, kind);
});

test("page CSS sits in @layer page, below the unlayered chrome, which owns the toggle's box", () => {
  const html = page({ title: "t", css: "button{padding:.6rem 1.5rem;border-radius:999px;margin:.25rem}", body: "" });
  const { inside, outside, order } = layers(html);
  assert.equal(order, "@layer base, page;", "base first, so page CSS beats the shell's defaults");
  assert.match(inside.page, /button\{padding:\.6rem 1\.5rem/);
  assert.doesNotMatch(outside, /button\{padding:\.6rem/);
  for (const name of Object.keys(inside)) assert.doesNotMatch(inside[name], /\.theme|\.side|\.bar/, `no chrome in @layer ${name}`);
  const theme = outside.match(/\.theme\{([^}]*)\}/)?.[1];
  assert.ok(theme, "the toggle's rule is unlayered");
  for (const prop of ["box-sizing", "width:44px", "height:44px", "margin", "padding", "border:", "border-radius:50%", "background", "font", "min-height", "filter"]) assert.ok(theme.includes(prop), `.theme sets ${prop}`);
});

test("a lesson check inside a module has the module's bar and sidebar, itself marked", () => {
  const c = course();
  const m = c.modules[0];
  const check = moduleItems(m)[1];
  const quiz = quizHtml(Quiz.parse(JSON.parse(readFileSync("examples/rag/quiz.json", "utf8"))), moduleFrame(c, m, check.dir, check));
  assert.equal(side(quiz, check.dir), side(indexHtml(c, m, lengths), "."));
  assert.equal(current(quiz), "quiz.html");
  assert.match(quiz, /<nav class="crumbs"[^]*Check: the trip<\/a>/, "the trail ends at the check");
});

test("the quiz's button rules reach only its own buttons in <main>, never the theme toggle", () => {
  const { inside } = layers(quizHtml(Quiz.parse(JSON.parse(readFileSync("examples/rag/quiz.json", "utf8")))));
  const selectors = [...inside.page.replace(/@media[^{]*\{/g, "").matchAll(/([^{}]+)\{/g)].flatMap((m) => m[1].split(",").map((x) => x.trim()));
  const buttons = selectors.filter((x) => /(^|[\s>+~])button\b/.test(x));
  assert.ok(buttons.length, "the quiz styles its buttons");
  for (const x of buttons) assert.match(x, /^main button\b/, `"${x}" is scoped to <main>`);
});

test("a practice inside a module has the module's bar and sidebar, itself marked", () => {
  const c = course();
  const m = c.modules[0];
  m.lessons[1].items.push({ id: "dns-practice", kind: "practice", title: "Look up a name yourself", objectives: ["dns"] } as any);
  const at = moduleItems(m).find((p) => p.item.kind === "practice")!;
  const practice = practiceHtml(Practice.parse(JSON.parse(readFileSync("examples/dns/practice.json", "utf8"))), moduleFrame(c, m, at.dir, at));
  assert.equal(side(practice, at.dir), side(indexHtml(c, m, [...lengths.slice(0, 4), { minutes: 20, text: "20 min" }, lengths[4]]), "."));
  assert.equal(current(practice), "practice.html");
  assert.match(practice, /<nav class="crumbs"[^]*Look up a name yourself<\/a>/);
});

test("a reading inside a module has the module's bar and sidebar, itself marked", () => {
  const c = course();
  const m = c.modules[0];
  const at = moduleItems(m).find((p) => p.item.kind === "reading")!;
  const reading = JSON.parse(readFileSync("examples/rag/reading.json", "utf8")) as Reading;
  const figures = new Map(figuresOf(reading).map((f) => [figureKey(f), "data:image/png;base64,AAAA"]));
  const html = readingHtml(reading, figures, moduleFrame(c, m, at.dir, at));
  assert.equal(side(html, at.dir), side(indexHtml(c, m, lengths), "."));
  assert.equal(current(html), "reading.html");
});

test("rebuilding a reading uses only its cached figures: a missing one is an error, never a render", () => {
  const reading = JSON.parse(readFileSync("examples/rag/reading.json", "utf8")) as Reading;
  const cache = mkdtempSync(`${tmpdir()}/vla-figures-test-`);
  try {
    const fresh = `${cache}/figures`;
    assert.throws(() => renderFigures(reading, "examples/rag", fresh, { cachedOnly: true }));
    assert.ok(!existsSync(fresh), "a failed rebuild leaves no empty figures folder");
    let missing: string[] = [];
    assert.throws(() => renderFigures(reading, "examples/rag", cache, { cachedOnly: true }), (e: Error) => {
      assert.match(e.message, /reading\.ts/, "names the script that renders them");
      missing = [...e.message.matchAll(/^\s+(\S+\.png)$/gm)].map((m) => m[1]);
      return true;
    });
    const keys = new Set(figuresOf(reading).map(figureKey));
    assert.equal(missing.length, keys.size, "lists every missing figure");
    for (const f of missing) writeFileSync(f, "png");
    const figures = renderFigures(reading, "examples/rag", cache, { cachedOnly: true });
    assert.equal(figures.size, keys.size);
    for (const uri of figures.values()) assert.equal(uri, `data:image/png;base64,${Buffer.from("png").toString("base64")}`);
  } finally {
    rmSync(cache, { recursive: true, force: true });
  }
});
