import { PROGRESS_SCRIPT, THEME_SCRIPT } from "../scripts/page.ts";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { Practice } from "../renderer/src/practice.ts";
import { folderOf, practiceHtml, readme, reviewPrompt } from "../scripts/practice.ts";
import { check } from "../scripts/validate-practice.ts";

// The committed DNS practice is the valid fixture; each test breaks exactly one rule (claude/specs/practice.md).
const example = (): any => JSON.parse(readFileSync("examples/dns/practice.json", "utf8"));
const broken = (change: (p: any) => void) => {
  const p = example();
  change(p);
  return check(p);
};
const fails = (errors: string[], tag: string, text: string) =>
  assert.ok(errors.some((e) => e.startsWith(`[${tag}]`) && e.includes(text)), `expected [${tag}] …${text}… in:\n${errors.join("\n")}`);
const learnerStep = (p: any) => p.steps.find((s: any) => !s.worked);

test("the committed DNS practice is valid", () => {
  assert.deepEqual(check(example()), []);
});

test("validator: ids, sources and alignment", () => {
  fails(broken((p) => { p.steps[1].id = "Ask_TLD"; }), "id", "isn't kebab-case");
  fails(broken((p) => { p.steps[1].id = "ask-root"; }), "id", "used twice");
  fails(broken((p) => { p.sources[0].url = "http://bind9.readthedocs.io/"; }), "source", "https://");
  fails(broken((p) => { p.steps[0].solution.sources = ["nope"]; }), "source", 'unknown source "nope"');
  fails(broken((p) => { p.expected.sources = ["nope"]; }), "source", 'unknown source "nope"');
  fails(broken((p) => { p.steps[1].objectives = ["nope"]; }), "alignment", 'unknown objective "nope"');
  fails(broken((p) => { p.objectives.push({ id: "other", text: "Something else" }); }), "alignment", 'objective "other" has no step');
});

test("validator: inline markup is only code and bold", () => {
  fails(broken((p) => { p.task += " An `unclosed mark."; }), "markup", "unclosed");
  fails(broken((p) => { learnerStep(p).hints[0].text += " <em>no</em>"; }), "markup", "HTML tag");
});

test("validator: size", () => {
  fails(broken((p) => { p.steps = p.steps.slice(0, 2); }), "size", "3–8");
  fails(broken((p) => { for (let i = 0; i < 6; i++) p.steps.push({ ...learnerStep(p), id: `extra-${i}` }); }), "size", "3–8");
  fails(broken((p) => { p.minutes = 5; }), "size", "10–45");
  fails(broken((p) => { p.minutes = 60; }), "size", "10–45");
});

test("validator: hints and solutions", () => {
  fails(broken((p) => { learnerStep(p).hints = []; }), "hints", "1–3");
  fails(broken((p) => { const s = learnerStep(p); s.hints = [...s.hints, ...s.hints]; }), "hints", "1–3");
  fails(broken((p) => { delete learnerStep(p).solution; }), "schema", "steps");
  fails(broken((p) => { learnerStep(p).solution = {}; }), "schema", "steps");
  fails(broken((p) => { p.steps[0].hints = [{ text: "A hint on a worked step." }]; }), "schema", "steps");
});

test("validator: backward fading", () => {
  fails(broken((p) => { p.steps.push({ ...p.steps[0], id: "worked-last" }); }), "fading", "comes before every step the learner does");
  fails(broken((p) => { p.steps.forEach((s: any) => { s.worked = true; delete s.hints; }); }), "fading", "at least one is the learner's");
  fails(broken((p) => { p.learner.prior = "expert"; }), "fading", "expert");
  assert.deepEqual(broken((p) => { p.learner.prior = "expert"; p.steps[0] = { ...p.steps[0], worked: undefined, hints: [{ text: "Start at the root." }] }; delete p.steps[0].worked; }), []);
});

test("validator: setup cites, checks have their parts", () => {
  fails(broken((p) => { delete p.setup[0].sources; }), "source", "setup 1");
  fails(broken((p) => { p.checks = p.checks.slice(0, 1); }), "checks", "2–5");
  fails(broken((p) => { p.checks = [...p.checks, ...p.checks]; }), "checks", "2–5");
  fails(broken((p) => { delete p.checks[0].ifNot; }), "schema", "checks");
  fails(broken((p) => { p.checks[0].step = "nope"; }), "checks", 'no step "nope"');
  for (const field of ["expected", "explain", "answer"]) fails(broken((p) => { delete p[field]; }), "schema", field);
});

const html = (p: any = example()) => practiceHtml(Practice.parse(p));

test("the page has no script and loads nothing from outside", () => {
  const page = html();
  assert.doesNotMatch(page.replace(`<script>${THEME_SCRIPT}</script>`, "").replace(`<script>${PROGRESS_SCRIPT}</script>`, ""), /<script/i, "no script but the theme and progress scripts");
  assert.doesNotMatch(page, /\ssrc=/);
  assert.match(page, /content="default-src 'none'; style-src 'sha256-[^']+'; font-src data:;/);
  for (const [, url] of page.matchAll(/\shref="([^"]*)"/g)) assert.ok(url.startsWith("#") || url.startsWith("https://"), url);
});

test("text is escaped, and only code and bold become markup", () => {
  const p = example();
  p.task = "a <b>tag</b> & `x < y` and **bold**";
  assert.match(html(p), /<p>a &lt;b&gt;tag&lt;\/b&gt; &amp; <code>x &lt; y<\/code> and <strong>bold<\/strong>/);
  p.steps[0].solution.code = "echo '<script>'";
  assert.match(html(p), /<span class="cmd">echo '&lt;script&gt;'<\/span>/);
});

test("hints open in order: hint 2, then the solution, sit inside hint 1", () => {
  const page = html();
  const step = page.slice(page.indexOf('id="step-ask-tld"'), page.indexOf('id="step-ask-authoritative"'));
  const at = (s: string) => step.indexOf(s);
  assert.ok(at("Hint 1") < at("Hint 2") && at("Hint 2") < at("Show the solution"));
  // Nothing closes between hint 1's summary and the solution's, so each opens only from inside the one before.
  assert.doesNotMatch(step.slice(at("Hint 1"), at("Show the solution")), /<\/details>/);
  assert.match(page, /Worked for you<\/p><h3 id="h-ask-root">1\./);
});

test("every checkbox has a label, and a check links to its step", () => {
  const page = html();
  const boxes = [...page.matchAll(/<input type="checkbox"/g)].length;
  assert.equal(boxes, example().checks.length);
  assert.equal([...page.matchAll(/<label><input type="checkbox"[^>]*> <span>[^<]/g)].length, boxes);
  assert.match(page, /<a href="#step-ask-root">Go to step 1<\/a>/);
});

// Coding practices (claude/specs/coding-practice.md): the committed rate limiter is the valid fixture.
const LIMITER = "examples/rate-limiter";
const coding = (): any => JSON.parse(readFileSync(`${LIMITER}/practice.json`, "utf8"));
const brokenCoding = (change: (p: any) => void) => {
  const p = coding();
  change(p);
  return check(p, LIMITER);
};

test("the committed coding practice is valid", () => {
  assert.deepEqual(check(coding(), LIMITER), []);
});

test("coding: stages, their order and how many", () => {
  fails(brokenCoding((p) => { delete p.steps[0].stage; }), "stage", "needs a `stage`");
  fails(brokenCoding((p) => { delete p.steps[0].test; }), "stage", "needs a `test`");
  fails(brokenCoding((p) => { p.steps.push(p.steps.shift()); }), "stage", '"change" comes after "build"');
  fails(brokenCoding((p) => { p.steps.splice(1, 1); }), "stage", '1 "complete" steps');
  fails(brokenCoding((p) => { p.steps.splice(3, 2); }), "stage", '0 "build" steps');
  fails(brokenCoding((p) => { p.learner.prior = "expert"; }), "stage", "an expert's coding practice has 0");
  assert.deepEqual(brokenCoding((p) => { p.learner.prior = "expert"; p.steps = p.steps.slice(2); p.steps[0].stage = "build"; }), []);
  fails(brokenCoding((p) => { const { id, objectives, text, solution } = p.steps[0]; p.steps[0] = { id, objectives, text, solution, worked: true }; }), "stage", "no worked steps");
  fails(broken((p) => { learnerStep(p).test = "dig -v"; }), "project", "only for a practice with a `project`");
});

test("coding: commands are plain", () => {
  for (const c of ["a && b", "a | b", "echo $HOME", "sh -c 'x'", "a > b", "a  b"]) fails(brokenCoding((p) => { p.project.test = c; }), "command", "isn't a plain command");
  assert.deepEqual(brokenCoding((p) => { p.project.test = "node --test step-1.check.js"; }), []);
});

test("coding: the solution's files match the page, and hold no tests", () => {
  fails(brokenCoding((p) => { p.steps[1].solution.code = "self.times = []"; }), "solution", 'step "forget-old"');
  fails(brokenCoding((p) => { p.steps[2].solution.code = p.steps[2].solution.code.replace("    return 0", "return 0"); }), "solution", "indented differently");
  fails(brokenCoding((p) => { delete p.steps[1].solution.file; }), "solution", "name the `file`");
  fails(brokenCoding((p) => { p.steps[1].solution.file = "../exercise/limiter.py"; }), "solution", "no file");
  fails(brokenCoding((p) => { p.setup[0].file = "a.py"; }), "code", "setup 1");
  fails(brokenCoding((p) => { p.steps[1].solution = { text: "Drop the old ones." }; }), "solution", "shows its code");
  const dir = mkdtempSync(join(tmpdir(), "vla-coding-"));
  try {
    fails(check(coding(), dir), "files", "no exercise/");
    cpSync(LIMITER, dir, { recursive: true });
    writeFileSync(join(dir, "solution", "test_step_1.py"), "");
    fails(check(coding(), dir), "files", "solution/test_step_1.py");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the coding page has its stages in order, and each step its test", () => {
  const page = html(coding());
  const order = ["The task", "Before you start", "Run it", "Change it", "Complete it", "Build it yourself", "Run all the tests", "What you should see", "Check your code", "Ask for a review", "Worked solution", "Sources"];
  assert.deepEqual([...page.matchAll(/<h2>([^<]*)<\/h2>/g)].map((m) => m[1]), order);
  coding().steps.forEach((s: any, i: number) => {
    const step = page.slice(page.indexOf(`id="step-${s.id}"`));
    assert.match(step, new RegExp(`^[^]*?<h3[^>]*>${i + 1}\\. [^]*?<span class="cmd">${s.test}</span></code></pre></figure><details><summary>Hint 1`));
  });
  assert.equal(page.match(/<script/g)!.length, 3, "the theme and progress scripts, and the folder box's");
});

test("the README has the steps, commands and review prompt, and gives nothing away", () => {
  const p = coding();
  const text = readme(Practice.parse(p));
  p.steps.forEach((s: any, i: number) => {
    assert.ok(text.includes(`### Step ${i + 1}\n\n${s.text}`), s.id);
    assert.ok(text.includes(s.test));
    assert.ok(!text.includes(s.solution.code), `${s.id}'s solution`);
    for (const h of s.hints) assert.ok(!text.includes(h.text), `${s.id}'s hint`);
  });
  assert.ok(!text.includes(p.project.run.answer) && !text.includes(p.answer));
  assert.ok(text.includes(reviewPrompt(Practice.parse(p))));
  assert.ok(text.includes("Write your code in `limiter.py`, and leave the other files as they are."));
  const two = coding();
  two.steps[1].solution.file = "users.py";
  assert.ok(readme(Practice.parse(two)).includes("Write your code in `limiter.py` and `users.py`,"));
  p.task = "a <b>tag</b> and a_b_c, but `x_y`";
  assert.ok(readme(Practice.parse(p)).includes("a \\<b\\>tag\\</b\\> and a\\_b\\_c, but `x_y`"));
});

test("sources are numbered in the order the page cites them", () => {
  for (const path of ["examples/dns/practice.json", "examples/rate-limiter/practice.json"]) {
    const out = practiceHtml(JSON.parse(readFileSync(path, "utf8")));
    const first = [...new Set([...out.matchAll(/aria-label="Source (\d+)"/g)].map((m) => Number(m[1])))];
    assert.deepEqual(first, first.map((_, i) => i + 1), path);
  }
});

test("a coding practice's page opens its exercise folder (T69)", () => {
  assert.deepEqual(folderOf("file:///home/ada/My%20course/01-a/practice.html#step-x"), {
    path: "/home/ada/My course/01-a/exercise", vscode: "vscode://file/home/ada/My%20course/01-a/exercise/", cd: "cd '/home/ada/My course/01-a/exercise'",
  });
  assert.deepEqual(folderOf("file:///C:/Users/Ada/course/practice.html"), {
    path: "C:\\Users\\Ada\\course\\exercise", vscode: "vscode://file/C:/Users/Ada/course/exercise/", cd: 'cd "C:\\Users\\Ada\\course\\exercise"',
  });
  assert.equal(folderOf("file:///a/it's/practice.html").cd, "cd '/a/it'\\''s/exercise'");
  const page = practiceHtml(coding());
  assert.match(page, /<h3 id="folder">Your exercise folder<\/h3>[\s\S]*<a href="exercise\/">[\s\S]*<div id="folder-here" hidden>/);
  const ids = [...page.matchAll(/\be\("([^"]+)"\)/g)].map((m) => m[1]);
  assert.equal(ids.length, 5);
  assert.match(page, /<p>Write your code in <code>limiter\.py<\/code>, and leave the other files as they are\.<\/p>/);
  assert.match(practiceHtml(coding(), undefined, [], "01-a/02-b"), /<p id="folder-away">In the course's folder, it's at <code>01-a\/02-b\/exercise<\/code>/);
  for (const id of ids) assert.ok(page.includes(`id="${id}"`), id);
  assert.doesNotMatch(html(), /Your exercise folder/);
});
