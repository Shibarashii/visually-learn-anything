// The shared page frame (claude/specs/pages.md, T47): one bar and one module sidebar on every page inside a module,
// and page CSS layered below the shared chrome so it can't restyle it. Then progress (T48): done keys, bars, checks.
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
import { createHash } from "node:crypto";
import { page, PROGRESS_SCRIPT, SIDE_SCRIPT } from "../scripts/page.ts";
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

// T48: progress.
const KEY = "vla-done:How the internet works:one-request/";
const attrs = (html: string, name: string) => [...html.matchAll(new RegExp(`${name}="([^"]*)"`, "g"))].map((m) => m[1].replaceAll("&quot;", '"'));

test("every sidebar link and module row carries its item's done key, with a hidden check for when it's done", () => {
  const c = course();
  const module = indexHtml(c, c.modules[0], lengths);
  const nav = module.match(/<nav class="side"[^]*?<\/nav>/)![0];
  const ids = ["overview", "check", "dns", "dns-reading", "quiz"];
  assert.deepEqual(attrs(nav, "data-done"), ids.map((id) => KEY + id), "the module's own link has no key; each item's does");
  const main = module.match(/<main[^]*<\/main>/)![0];
  assert.deepEqual(attrs(main, "data-done"), ids.map((id) => KEY + id), "the module page's rows too");
  for (const a of nav.match(/<a [^>]*data-done[^]*?<\/a>/g)!) assert.match(a, /<span class="tick" hidden>[^]*Completed<\/span><\/span><\/a>$/);
});

test("the module bar: a hidden <progress> at the top of the sidebar, over the module's items", () => {
  const c = course();
  const nav = indexHtml(c, c.modules[0], lengths).match(/<nav class="side"[^]*?<\/nav>/)![0];
  assert.match(nav, /<p class="side-top">[^]*?<\/p>\n<p class="count" hidden data-count="[^"]+"><progress aria-label="Module progress"><\/progress><span><\/span><\/p>/);
  assert.deepEqual(JSON.parse(attrs(nav, "data-count")[0]), attrs(nav, "data-done"), "it counts exactly the sidebar's items");
});

test("the progress script runs under the CSP, and an item page names its own key on <main>", () => {
  const c = course();
  const m = c.modules[0];
  const video = videoHtml(c, m, lengths, 2, sb());
  const csp = video.match(/Content-Security-Policy" content="([^"]+)"/)![1];
  assert.ok(video.includes(`<script>${PROGRESS_SCRIPT}</script>`));
  assert.ok(csp.includes(`'sha256-${createHash("sha256").update(PROGRESS_SCRIPT).digest("base64")}'`));
  assert.match(video, new RegExp(`<main id="content" tabindex="-1" data-item="${KEY}dns">`));
  assert.doesNotMatch(indexHtml(c, m, lengths), /data-item=/, "the module page is no item");
});

test("a video counts as done at 90% played or at its end, once", () => {
  const c = course();
  const html = videoHtml(c, c.modules[0], lengths, 2, sb());
  const script = html.match(/<script type="module">([^]*?)<\/script>/)![1];
  const run = () => {
    const video = Object.assign(new EventTarget(), { currentTime: 0, duration: 100, ended: false });
    const calls: unknown[] = [];
    const document = { querySelector: (s: string) => (s === "video" ? video : null), vlaDone: (...a: unknown[]) => calls.push(a) };
    new Function("document", script)(document);
    const at = (t: number) => { video.currentTime = t; video.dispatchEvent(new Event("timeupdate")); };
    return { video, calls, at };
  };
  const a = run();
  a.at(89.9);
  assert.equal(a.calls.length, 0, "not at 89.9%");
  a.at(90);
  a.at(95);
  assert.equal(a.calls.length, 1, "done at 90%, and only once");
  const b = run();
  b.video.ended = true;
  b.video.dispatchEvent(new Event("ended"));
  assert.equal(b.calls.length, 1, "or at the end");
});

test("readings and practices end with a hidden \"Mark as complete\" button; other pages don't have one", () => {
  const c = course();
  const m = c.modules[0];
  m.lessons[1].items.push({ id: "dns-practice", kind: "practice", title: "Look up a name yourself", objectives: ["dns"] } as any);
  const at = (kind: string) => moduleItems(m).find((p) => p.item.kind === kind)!;
  const reading = JSON.parse(readFileSync("examples/rag/reading.json", "utf8")) as Reading;
  const figures = new Map(figuresOf(reading).map((f) => [figureKey(f), "data:image/png;base64,AAAA"]));
  const button = /<p class="mark"><button id="mark" type="button" hidden aria-pressed="false">[^]*Mark as complete<\/span><\/button><\/p>\n<\/main>/;
  assert.match(readingHtml(reading, figures, moduleFrame(c, m, at("reading").dir, at("reading"))), button);
  assert.match(practiceHtml(Practice.parse(JSON.parse(readFileSync("examples/dns/practice.json", "utf8"))), moduleFrame(c, m, at("practice").dir, at("practice"))), button);
  for (const html of [videoHtml(c, m, lengths, 0, sb()), quizHtml(Quiz.parse(JSON.parse(readFileSync("examples/rag/quiz.json", "utf8"))), moduleFrame(c, m, at("quiz").dir, at("quiz"))), indexHtml(c, m, [...lengths.slice(0, 4), { minutes: 20, text: "20 min" }, lengths[4]])])
    assert.doesNotMatch(html, /id="mark"/);
});

test("the progress script: Mark as complete shows its state, and pressing it marks and unmarks the page's item", () => {
  const store = new Map<string, string>();
  const button: any = { hidden: true, attrs: {} as Record<string, string>, setAttribute(k: string, v: string) { this.attrs[k] = v; }, getAttribute(k: string) { return this.attrs[k]; } };
  const listeners: Record<string, () => void> = {};
  const document: any = { querySelectorAll: () => [], querySelector: (s: string) => (s === "main" ? { dataset: { item: "vla-done:c:m/r" } } : null), getElementById: (id: string) => (id === "mark" ? button : null) };
  const localStorage = { length: 0, getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) };
  new Function("document", "localStorage", "addEventListener", PROGRESS_SCRIPT)(document, localStorage, (e: string, f: () => void) => (listeners[e] = f));
  listeners.DOMContentLoaded();
  assert.equal(button.hidden, false, "shown once the script runs");
  assert.equal(button.attrs["aria-pressed"], "false");
  button.onclick();
  assert.equal(store.get("vla-done:c:m/r"), "1");
  assert.equal(button.attrs["aria-pressed"], "true");
  button.onclick();
  assert.equal(store.has("vla-done:c:m/r"), false, "pressing again undoes it");
  assert.equal(button.attrs["aria-pressed"], "false");
});

test("print leaves out the progress chrome: the Mark as complete button, like the sidebar", () => {
  const c = course();
  const print = layers(indexHtml(c, c.modules[0], lengths)).outside.match(/@media print\{([^{]*)\{display:none\}/)![1].split(",");
  for (const s of [".side", ".theme", ".mark"]) assert.ok(print.includes(s), `${s} isn't printed`);
});

test("the progress script shows each done item's check and fills each bar", () => {
  const store = new Map([["k1", "1"]]);
  const el = (dataset: Record<string, string>, parts: Record<string, any>) => ({ dataset, hidden: true, querySelector: (s: string) => parts[s], lastChild: parts.text });
  const ticks = { k1: { hidden: true }, k2: { hidden: false } };
  const items = Object.entries(ticks).map(([k, t]) => el({ done: k }, { ".tick": t }));
  const progress = { max: 0, value: 0 }, text = { textContent: "" };
  const bar = el({ count: JSON.stringify(["k1", "k2"]) }, { progress, text });
  const listeners: Record<string, () => void> = {};
  const document: any = { querySelectorAll: (s: string) => (s === "[data-done]" ? items : s === "[data-count]" ? [bar] : []), querySelector: () => ({ dataset: {} }), getElementById: () => null };
  const localStorage = { length: 1, getItem: (k: string) => store.get(k) ?? null };
  new Function("document", "localStorage", "addEventListener", PROGRESS_SCRIPT)(document, localStorage, (e: string, f: () => void) => (listeners[e] = f));
  listeners.DOMContentLoaded();
  assert.deepEqual([ticks.k1.hidden, ticks.k2.hidden], [false, true], "only the done item's check shows");
  assert.deepEqual([bar.hidden, progress.value, progress.max, text.textContent], [false, 1, 2, "1 of 2 items done"]);
});

// T50: the sidebar looks the same on every page kind.
test("the sidebar drops page kinds' own markers and cards, indents its items and reserves the scrollbar's space", () => {
  const c = course();
  const CHROME = layers(indexHtml(c, c.modules[0], lengths)).outside;
  assert.match(CHROME, /:is\(\.site,\.side\) ::before,:is\(\.site,\.side\) ::after\{content:none\}/, "a page's summary::before stays out");
  assert.match(CHROME, /\.side details\{[^}]*border-radius:0;background:none\}/, "a page's details card stays out");
  assert.match(CHROME, /\.side ol\{[^}]*padding:0 0 0 calc\(/, "items sit under their lesson's title");
  assert.match(CHROME, /\.side\{[^}]*scrollbar-gutter:stable/, "opening a lesson doesn't change the width");
});

// T49: collapsible lessons, and a sidebar that keeps its place between pages.
test("sidebar lessons are open <details> with the title as summary; the sidebar script follows the sidebar", () => {
  const c = course();
  const m = c.modules[0];
  const video = videoHtml(c, m, lengths, 2, sb());
  const nav = video.match(/<nav class="side"[^]*?<\/nav>/)![0];
  assert.doesNotMatch(nav, /<h2>/, "no headings inside summary (screen readers drop them)");
  assert.deepEqual([...nav.matchAll(/<details open><summary>(?:<svg[^]*?<\/svg>)?<span>([^<]+)<\/span><\/summary>\n<ol>/g)].map((x) => x[1]), ["Lesson 1: The whole trip", "Lesson 2: Finding the server", "Module quiz"]);
  assert.ok(video.includes(`</nav>\n<script>${SIDE_SCRIPT}</script>`), "runs right after the sidebar, before the first paint");
  assert.ok(video.includes(`'sha256-${createHash("sha256").update(SIDE_SCRIPT).digest("base64")}'`), "allowed by the CSP");
  const bare = page({ title: "t", css: "", body: "<p>x</p>" });
  assert.ok(!bare.includes(SIDE_SCRIPT) && !bare.includes(createHash("sha256").update(SIDE_SCRIPT).digest("base64")), "no sidebar, no script");
});

test("the sidebar script restores scroll and collapsed lessons, opens the current lesson, brings the current item into view, and saves on leaving", () => {
  const run = (saved: unknown, linkTop: number) => {
    const store = new Map<string, string>(saved ? [["vla-side:http://x/m/index.html", JSON.stringify(saved)]] : []);
    const details = [0, 1, 2].map(() => ({ open: true }));
    const link = { closest: () => details[2], getBoundingClientRect: () => ({ top: linkTop, bottom: linkTop + 30 }) };
    const nav: any = { scrollTop: 0, querySelector: (s: string) => (s === ".side-top a" ? { href: "http://x/m/index.html" } : s === "[aria-current=page]" ? link : null), querySelectorAll: () => details, getBoundingClientRect: () => ({ top: 0, bottom: 500, height: 500 }) };
    const listeners: Record<string, () => void> = {};
    const sessionStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) };
    new Function("document", "sessionStorage", "addEventListener", SIDE_SCRIPT)({ currentScript: { previousElementSibling: nav } }, sessionStorage, (e: string, f: () => void) => (listeners[e] = f));
    return { nav, details, store, listeners };
  };
  const a = run({ top: 300, closed: [0, 2] }, 100);
  assert.deepEqual(a.details.map((d) => d.open), [false, true, true], "the learner's closed lessons stay closed, but the current item's lesson opens");
  assert.equal(a.nav.scrollTop, 300, "the scroll position comes back");
  a.details[1].open = false;
  a.nav.scrollTop = 120;
  a.listeners.pagehide();
  assert.deepEqual(JSON.parse(a.store.get("vla-side:http://x/m/index.html")!), { top: 120, closed: [0, 1] }, "saved on leaving the page, with the lessons still closed");
  const b = run({ top: 300, closed: [] }, 640);
  assert.ok(b.nav.scrollTop > 300 && b.nav.scrollTop < 300 + 640, "an out-of-view current item is scrolled into view");
  assert.equal(run(null, 100).nav.scrollTop, 0, "nothing saved: the sidebar starts at the top");
});
