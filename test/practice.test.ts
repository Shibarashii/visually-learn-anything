import { PROGRESS_SCRIPT, THEME_SCRIPT } from "../scripts/page.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Practice } from "../renderer/src/practice.ts";
import { practiceHtml } from "../scripts/practice.ts";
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
  assert.match(html(p), /<pre><code>echo '&lt;script&gt;'<\/code><\/pre>/);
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
