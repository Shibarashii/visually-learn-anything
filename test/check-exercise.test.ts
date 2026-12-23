import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { Practice } from "../renderer/src/practice.ts";
import { prove } from "../scripts/check-exercise.ts";

// A one-step exercise in Node, which every contributor has. `prove` reads only the project and the steps.
const good = {
  "exercise/add.mjs": "export const add = (a, b) => 0;\n",
  "exercise/demo.mjs": 'import { add } from "./add.mjs";\nconsole.log(add(1, 2));\n',
  "exercise/step-1.check.mjs": 'import assert from "node:assert/strict";\nimport { test } from "node:test";\nimport { add } from "./add.mjs";\ntest("adds", () => assert.equal(add(1, 2), 3, "Step 1: add(1, 2) should be 3"));\n',
  "solution/add.mjs": "export const add = (a, b) => a + b;\n",
};
const practice = {
  project: { run: { text: "?", code: "node demo.mjs", answer: "0" }, test: "node --test step-1.check.mjs" },
  steps: [{ id: "add", objectives: ["o"], text: "Add", hints: [], stage: "change", test: "node --test step-1.check.mjs", solution: { code: "a + b" } }],
} as unknown as Practice;

const proving = async (files: Partial<typeof good> = {}, p = practice, timeout?: number) => {
  const dir = mkdtempSync(join(tmpdir(), "vla-prove-"));
  try {
    for (const folder of ["exercise", "solution"]) mkdirSync(join(dir, folder));
    const all = { ...good, ...files };
    for (const [name, text] of Object.entries(all)) writeFileSync(join(dir, name), text);
    const errors = await prove(p, dir, { timeout });
    // The learner's folder is never written to.
    for (const [name, text] of Object.entries(all)) assert.equal(readFileSync(join(dir, name), "utf8"), text);
    assert.equal(readdirSync(join(dir, "exercise")).length, 3);
    return errors.join("\n");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

test("a sound exercise is proven", async () => {
  assert.equal(await proving(), "");
});

test("a starter that crashes fails", async () => {
  assert.match(await proving({ "exercise/demo.mjs": "nope();\n" }), /\[starter\] "node demo\.mjs" fails before/);
});

test("a test that passes on the starter fails", async () => {
  assert.match(await proving({ "exercise/add.mjs": good["solution/add.mjs"] }), /\[starter\] step "add": its test passes before/);
});

test("a failure that doesn't name its step fails, a broken import included", async () => {
  const check = good["exercise/step-1.check.mjs"];
  assert.match(await proving({ "exercise/step-1.check.mjs": check.replace("Step 1: ", "") }), /without saying "Step 1: …"/);
  assert.match(await proving({ "exercise/step-1.check.mjs": check.replace("./add.mjs", "./nope.mjs") }), /without saying "Step 1: …"/);
});

test("a solution that fails its test fails", async () => {
  assert.match(await proving({ "solution/add.mjs": "export const add = (a, b) => a - b;\n" }), /\[solution\] step "add": .* fails on the finished solution/);
});

test("a command that never ends is stopped", async () => {
  assert.match(await proving({ "exercise/demo.mjs": "setInterval(() => {}, 1000);\n" }, practice, 1500), /stopped after 1\.5 seconds/);
});

test("a missing language is named", async () => {
  const p = { ...practice, project: { ...practice.project!, run: { ...practice.project!.run, code: "no-such-language demo" } } };
  assert.match(await proving({}, p), /"no-such-language" isn't installed/);
});

const python = spawnSync("python3", ["--version"]).status === 0;
test("the committed rate limiter is proven", { skip: python ? false : "python3 isn't installed" }, async () => {
  const p = JSON.parse(readFileSync("examples/rate-limiter/practice.json", "utf8"));
  assert.deepEqual(await prove(p, "examples/rate-limiter"), []);
});
