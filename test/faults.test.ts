// The fault log (claude/specs/curriculum.md, "Learning from faults").
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { Course } from "../renderer/src/course.ts";
import { parseBatch, readLog, summary, type Fault } from "../scripts/faults.ts";

const planned = (id: string) => ({
  id, title: `Module ${id}`, objectives: [{ id: `${id}-a`, text: "Explain a", outcome: "o1" }, { id: `${id}-b`, text: "Explain b", outcome: "o1" }],
  lessons: [
    { id: "one", title: "One", items: [{ id: "overview", kind: "video", role: "epitome", title: "Overview", objectives: [`${id}-a`] }, { id: "check", kind: "quiz", title: "Check", objectives: [`${id}-a`] }] },
    { id: "two", title: "Two", items: [{ id: "deep", kind: "video", title: "Deep", objectives: [`${id}-b`] }] },
  ],
  quiz: { id: "quiz", title: "Quiz", objectives: [`${id}-a`, `${id}-b`] },
});
const course = {
  title: "C", learner: { prior: "none", goal: "gist", hours: 2, purpose: "work" },
  outcomes: ["o1", "o2", "o3"].map((id) => ({ id, text: "Explain it" })),
  sources: [{ id: "s", title: "S", url: "https://example.com/" }],
  modules: [planned("first"), planned("second")],
} as unknown as Course;

test("a batch: one fault a line, a count, and a | in the text", () => {
  const { faults, errors } = parseBatch(course, "second", "critic", `
overview | intro/b2 | mismatch | none | "3.0.20" is said, not shown
- | - | format x3 | length | a | b
`);
  assert.deepEqual(errors, []);
  assert.deepEqual(faults, [
    { module: "second", item: "overview", at: "intro/b2", type: "mismatch", by: "critic", check: "none", text: '"3.0.20" is said, not shown' },
    { module: "second", item: "-", at: "-", type: "format", by: "critic", check: "length", text: "a | b", n: 3 },
  ]);
});

test("a batch names every wrong line: fields, item, type, check, length", () => {
  const { errors } = parseBatch(course, "second", "critic", ["overview | b1 | layout", "nope | - | layout | none | x", "overview | - | ugly | none | x", "overview | - | layout | No Check | x", `overview | - | layout | none | ${"x".repeat(161)}`].join("\n"));
  assert.equal(errors.length, 5);
  assert.match(errors[1], /line 2: no item "nope" in "second"; use one of overview, check, deep, quiz, or -/);
  assert.equal(parseBatch(course, "second", "nobody", "overview | - | layout | none | x").errors.length, 1);
  assert.deepEqual(parseBatch(course, "final", "learner", "final | q1 | question | none | x").errors, []);
});

const f = (module: string, item: string, type: Fault["type"], by: Fault["by"], check: string, n?: number): Fault => ({ module, item, at: "-", type, by, check, text: "x", ...(n ? { n } : {}) });

test("the summary: rates against earlier modules, what no check covers, and the most common type", () => {
  const log = [
    f("first", "overview", "layout", "critic", "lint", 3), f("first", "deep", "mismatch", "mute-test", "none"),
    f("second", "overview", "format", "validator", "length", 9),
    f("second", "overview", "mismatch", "critic", "none", 4), f("second", "deep", "mismatch", "mute-test", "critic"), f("second", "quiz", "repeat", "teaching-review", "none"),
  ];
  assert.equal(summary(course, log, "second"), `02-second: 15 faults, 2 videos
Reviewer notes a video (critic, mute test): first 2.0, second 2.5
By finder (a video): validator 9 (4.5, before 0.0), critic 4 (2.0, before 1.5), mute-test 1 (0.5, before 0.5), teaching-review 1 (0.5, before 0.0)
By type (a video): format 9 (4.5, before 0.0), mismatch 5 (2.5, before 0.5), repeat 1 (0.5, before 0.0)
Most faults: overview 13, deep 1
No check covers: 5 (mismatch 4, repeat 1)
Most common (validator's own finds left out): mismatch, 5 of 6; found by critic 4, mute-test 1`);
  assert.doesNotMatch(summary(course, log, "first"), /before|second/, "later modules don't count");
  assert.equal(summary(course, [], "first"), 'No faults logged for "first".');
  assert.match(summary(course, [f("final", "final", "question", "learner", "none")], "final"), /^final: 1 faults\nBy finder: learner 1\n/);
});

test("the commands: add appends or, on a mistake, writes nothing; a broken log is named by line", () => {
  const dir = mkdtempSync(join(tmpdir(), "vla-faults-"));
  try {
    const path = join(dir, "course.json");
    const log = join(dir, "faults.jsonl");
    writeFileSync(path, JSON.stringify({ ...course, outcomes: course.outcomes.slice(0, 1), modules: course.modules.slice(0, 1) }));
    const id = "first";
    const run = (input: string, ...args: string[]) => spawnSync("node", ["scripts/faults.ts", ...args], { input, encoding: "utf8" });
    assert.equal(run("- | - | fact | none | one\n", "add", path, id, "learner").status, 0);
    const bad = run("- | - | fact | none | two\n- | - | nonsense | none | three\n", "add", path, id, "learner");
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /Nothing added\.\nline 2: type/);
    assert.equal(run("- | - | fact | none | four\n", "add", path, id, "critic").status, 0);
    assert.deepEqual(readLog(log).map((x) => x.text), ["one", "four"]);
    assert.match(run("", "summary", path, id).stdout, /2 faults/);
    writeFileSync(log, `${readFileSync(log, "utf8")}{"module":1}\n`);
    assert.match(run("", "summary", path, id).stderr, /faults\.jsonl:3: /);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
