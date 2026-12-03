import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { check } from "../scripts/validate-course.ts";

// One valid module, as in curriculum.md's example; each test breaks exactly one rule.
const validCourse = (): any => ({
  title: "How the internet works",
  learner: { prior: "some", goal: "use", hours: 4, purpose: "debug web apps" },
  outcomes: [{ id: "o1", text: "Explain how a request travels from a browser to a server and back" }],
  sources: [{ id: "rfc-1034", title: "RFC 1034", url: "https://www.rfc-editor.org/rfc/rfc1034" }],
  modules: [{
    id: "m1",
    title: "One request, end to end",
    objectives: [{ id: "m1-a", text: "Describe the steps of loading a web page", outcome: "o1" }],
    placement: "teach",
    items: [
      { id: "overview", kind: "video", role: "epitome", title: "One web request, end to end", objectives: ["m1-a"] },
      { id: "dns", kind: "video", title: "How DNS finds a server", objectives: ["m1-a"] },
      { id: "dns-reading", kind: "reading", title: "Following a DNS lookup", objectives: ["m1-a"] },
      { id: "quiz", kind: "quiz", title: "Check: one request", objectives: ["m1-a"] },
    ],
  }],
});
const broken = (change: (c: any) => void) => {
  const c = validCourse();
  change(c);
  return check(c);
};
const fails = (errors: string[], tag: string, text: string) =>
  assert.ok(errors.some((e) => e.startsWith(`[${tag}]`) && e.includes(text)), `expected [${tag}] …${text}… in:\n${errors.join("\n")}`);
const m1 = (c: any) => c.modules[0];

test("the fixture and the spec's example are valid", () => {
  assert.deepEqual(check(validCourse()), []);
  const spec = readFileSync("claude/specs/curriculum.md", "utf8");
  const example = spec.match(/`course.json`\. Each item's own file[\s\S]*?```json\n([\s\S]*?)```/)![1];
  assert.deepEqual(check(JSON.parse(example)), []);
});

test("ids and sources", () => {
  fails(broken((c) => { m1(c).id = "Module_1"; }), "id", "isn't kebab-case");
  fails(broken((c) => { m1(c).objectives[0].id = "o1"; m1(c).items.forEach((i: any) => (i.objectives = ["o1"])); }), "id", '"o1" is used twice');
  fails(broken((c) => { m1(c).items[2].id = "dns"; }), "id", 'item "dns" is used twice');
  fails(broken((c) => { c.sources[0].url = "http://www.rfc-editor.org/rfc/rfc1034"; }), "source", "https://");
});

test("order: epitome first, one quiz last", () => {
  fails(broken((c) => { m1(c).items.reverse(); }), "order", "starts with its epitome");
  fails(broken((c) => { m1(c).items[0].role = "elaboration"; }), "order", "starts with its epitome");
  fails(broken((c) => { m1(c).items[1].role = "epitome"; }), "order", "2 epitome items");
  fails(broken((c) => { m1(c).items.pop(); }), "order", "0 quiz items");
  fails(broken((c) => { const q = m1(c).items.pop(); m1(c).items.splice(2, 0, q); }), "order", "the quiz comes last");
});

test("a review module has no epitome", () => {
  fails(broken((c) => { m1(c).placement = "review"; }), "order", "a review module has no epitome");
  assert.deepEqual(broken((c) => { m1(c).placement = "review"; m1(c).items.shift(); }), []);
});

test("size defaults", () => {
  fails(broken((c) => { m1(c).items.splice(1, 2); }), "size", "2 items");
  assert.deepEqual(broken((c) => { m1(c).placement = "review"; m1(c).items.splice(0, 2); }), [], "a review module may have 2 items");
  fails(broken((c) => { m1(c).items.splice(2, 0, ...Array.from({ length: 3 }, (_, i) => ({ id: `extra-${i}`, kind: "video", title: "More", objectives: ["m1-a"] }))); }), "size", "7 items");
  fails(broken((c) => { m1(c).objectives.push(...["b", "c", "d"].map((x) => ({ id: `m1-${x}`, text: "More", outcome: "o1" }))); m1(c).items.forEach((i: any) => (i.objectives = ["m1-a", "m1-b", "m1-c", "m1-d"])); }), "size", "4 objectives");
});

test("alignment: objectives taught, quizzed, own module's, linked to outcomes", () => {
  fails(broken((c) => { m1(c).objectives.push({ id: "m1-b", text: "Untaught", outcome: "o1" }); m1(c).items.at(-1).objectives.push("m1-b"); }), "alignment", 'objective "m1-b" isn\'t taught');
  fails(broken((c) => { m1(c).objectives.push({ id: "m1-b", text: "Unquizzed", outcome: "o1" }); m1(c).items[1].objectives.push("m1-b"); }), "alignment", 'objective "m1-b" isn\'t checked by the quiz');
  fails(broken((c) => { m1(c).items[1].objectives = ["m2-a"]; }), "alignment", 'objective "m2-a" isn\'t this module\'s');
  fails(broken((c) => { m1(c).objectives[0].outcome = "o9"; }), "alignment", 'unknown outcome "o9"');
  fails(broken((c) => { c.outcomes.push({ id: "o2", text: "Nothing serves this" }); }), "alignment", 'outcome "o2" has no module objective');
});

test("a video title fits the intro card", () => {
  fails(broken((c) => { m1(c).items[1].title = "How the domain name system finds the server you asked for"; }), "title", "at most 9 words");
  assert.deepEqual(broken((c) => { m1(c).items[2].title = "How the domain name system finds the server you asked for"; }), [], "readings have no such cap");
});

// A course: the module above, repeated with its own ids, three times.
const validMultiCourse = (): any => {
  const c = validCourse();
  const m = c.modules[0];
  c.outcomes = ["o1", "o2", "o3"].map((id) => ({ id, text: `Outcome ${id}` }));
  c.modules = ["m1", "m2", "m3"].map((mid, i) => ({
    ...structuredClone(m), id: mid,
    objectives: [{ id: `${mid}-a`, text: "Describe something", outcome: `o${i + 1}` }],
    items: m.items.map((it: any) => ({ ...it, objectives: [`${mid}-a`] })),
  }));
  return c;
};
const brokenCourse = (change: (c: any) => void) => { const c = validMultiCourse(); change(c); return check(c); };

test("a course: 3–6 modules, 3–5 outcomes, the intake, overview module first", () => {
  assert.deepEqual(check(validMultiCourse()), []);
  fails(brokenCourse((c) => { c.modules.pop(); c.outcomes.pop(); c.outcomes.push({ id: "o4", text: "x" }); c.modules[1].objectives[0].outcome = "o4"; }), "size", "2 modules");
  fails(brokenCourse((c) => { c.outcomes.push({ id: "o4", text: "x" }, { id: "o5", text: "x" }, { id: "o6", text: "x" }); c.modules[0].objectives.push(...["o4", "o5", "o6"].map((o) => ({ id: `m1-${o}`, text: "x", outcome: o }))); c.modules[0].items.forEach((i: any) => i.objectives.push("m1-o4", "m1-o5", "m1-o6")); }), "size", "6 outcomes");
  fails(brokenCourse((c) => { delete c.learner.hours; }), "learner", "`hours`");
  fails(brokenCourse((c) => { delete c.learner.purpose; }), "learner", "`purpose`");
  fails(brokenCourse((c) => { c.modules[0].placement = "review"; c.modules[0].items.shift(); }), "order", "stays `teach`");
  assert.deepEqual(brokenCourse((c) => { c.modules[1].placement = "review"; c.modules[1].items.shift(); }), [], "a later module may be review");
});
