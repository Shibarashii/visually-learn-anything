// Proves a coding practice works before the learner gets it (claude/specs/coding-practice.md rule 8). On temporary
// copies: the starter runs and each step's test fails with its "Step N: " message; with solution/ copied over it,
// everything passes. The folder's top level is checked too (rule 12). It runs the exercise's code, so use it only on
// one you wrote, and before the learner starts.
// Usage: node scripts/check-exercise.ts <practice.json>   → exit 0 if proven, 1 with one line per problem
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { isWorked, Practice } from "../renderer/src/practice.ts";
import { readJson } from "./page.ts";
import { check } from "./validate-practice.ts";

const TIMEOUT_MS = 60_000;
const BUILD_OUTPUT = new Set(["__pycache__", "node_modules", "target"]);

// Files a language needs at the top of its project.
const MANIFEST = /^(package(-lock)?\.json|tsconfig\.json|Cargo\.(toml|lock))$/;

// Rule 12: the top of exercise/ holds what the learner edits or runs. `solution/` holds the files they edit.
const layout = (p: Practice, dir: string): string[] => {
  const names = (folder: string) => readdirSync(join(dir, folder), { withFileTypes: true }).filter((f) => f.isFile()).map((f) => f.name);
  const top = names("exercise");
  if (top.includes("go.mod")) return []; // a Go package is one folder, tests and helpers included
  const theirs = new Set(["README.md", ...names("solution"), ...p.project!.run.code.split(" ").map((a) => a.replace(/^\.\//, ""))]);
  const errors = top.filter((f) => !theirs.has(f) && !MANIFEST.test(f) && !f.startsWith("."))
    .map((f) => `[layout] exercise/${f}: the learner doesn't edit or run it, so it goes in tests/ or given/ (rule 12)`);
  const tests = join(dir, "exercise", "tests");
  if (existsSync(tests) && readdirSync(tests).some((f) => f.endsWith(".py")) && !existsSync(join(tests, "__init__.py"))) {
    errors.push("[layout] exercise/tests/ needs an empty __init__.py, or `python3 -m unittest` finds no tests");
  }
  return errors;
};

type Result = { ok: boolean; output: string };

// Runs a plain command (the validator checks it is one) without a shell.
const run = (command: string, cwd: string, timeout: number) => new Promise<Result>((resolve) => {
  const [program, ...args] = command.split(" ");
  // Inherited from a parent `node --test`, NODE_TEST_CONTEXT makes a nested one report success for a failing test.
  const { NODE_TEST_CONTEXT: _, ...env } = process.env;
  // Its own process group, so a timeout also stops what it started (a test runner's child in an endless loop).
  const group = process.platform !== "win32";
  const child = spawn(program, args, { cwd, env, detached: group, stdio: ["ignore", "pipe", "pipe"] });
  let output = "";
  let late = false;
  child.stdout.on("data", (d) => { output += d; });
  child.stderr.on("data", (d) => { output += d; });
  const timer = setTimeout(() => {
    late = true;
    if (group) process.kill(-child.pid!, "SIGKILL");
    else child.kill("SIGKILL");
  }, timeout);
  child.on("error", (e: NodeJS.ErrnoException) => {
    clearTimeout(timer);
    resolve({ ok: false, output: e.code === "ENOENT" ? `"${program}" isn't installed` : e.message });
  });
  child.on("close", (code) => {
    clearTimeout(timer);
    resolve({ ok: code === 0 && !late, output: late ? `${output}\nstopped after ${timeout / 1000} seconds` : output });
  });
});

const tail = (output: string) => output.trim().split("\n").slice(-12).map((l) => `    ${l}`).join("\n");

// `dir` holds practice.json, exercise/ and solution/. Returns the problems, empty when the exercise is proven.
export const prove = async (p: Practice, dir: string, { timeout = TIMEOUT_MS, log = (_: string) => {} } = {}): Promise<string[]> => {
  if (!p.project) return ["[project] this practice has no `project`, so there is nothing to run"];
  const errors = layout(p, dir);
  const temp = mkdtempSync(join(tmpdir(), "vla-exercise-"));
  const copy = (from: string, to: string) => cpSync(join(dir, from), join(temp, to), { recursive: true, filter: (f) => !BUILD_OUTPUT.has(basename(f)) });
  const on = (folder: string, command: string) => {
    log(`${folder}: ${command}`);
    return run(command, join(temp, folder), timeout);
  };
  try {
    copy("exercise", "starter");
    copy("exercise", "solved");
    copy("solution", "solved");

    const first = await on("starter", p.project.run.code);
    if (!first.ok) errors.push(`[starter] "${p.project.run.code}" fails before the learner changes anything (rule 2):\n${tail(first.output)}`);
    for (const [i, s] of p.steps.entries()) {
      if (isWorked(s) || !s.test) continue; // the validator reports these
      const r = await on("starter", s.test);
      if (r.ok) errors.push(`[starter] step "${s.id}": its test passes before the learner does anything`);
      else if (!r.output.includes(`Step ${i + 1}: `)) errors.push(`[starter] step "${s.id}": its test fails without saying "Step ${i + 1}: …" (rule 6):\n${tail(r.output)}`);
    }

    const tests = p.steps.flatMap((s) => (!isWorked(s) && s.test ? [{ at: `step "${s.id}"`, command: s.test }] : []));
    for (const { at, command } of [{ at: "run", command: p.project.run.code }, ...tests, { at: "all tests", command: p.project.test }]) {
      const r = await on("solved", command);
      if (!r.ok) errors.push(`[solution] ${at}: "${command}" fails on the finished solution:\n${tail(r.output)}`);
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
  return errors;
};

if (import.meta.main) {
  const path = process.argv[2];
  const input = readJson(path, "Usage: node scripts/check-exercise.ts <path/to/practice.json>");
  const dir = dirname(path!);
  const invalid = check(input, dir);
  const errors = invalid.length ? invalid : await prove(Practice.parse(input), dir, { log: console.log });
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exit(1);
  }
  console.log("OK: the starter runs, every step's test fails with its message, and the solution passes them all.");
}
