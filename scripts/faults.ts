// A course's fault log (claude/specs/curriculum.md, "Learning from faults"): faults.jsonl beside course.json.
//   node scripts/faults.ts add <course.json> <module-id|final> <finder> < lines   → one fault a line: item | at | type | check | text
//   node scripts/faults.ts summary <course.json> <module-id|final>                → a few lines, compared with earlier modules
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { z } from "zod";
import { isPlanned } from "../renderer/src/course.ts";
import type { Course } from "../renderer/src/course.ts";
import { moduleFolder, moduleItems } from "./module.ts";
import { readJson } from "./page.ts";
import { check } from "./validate-course.ts";

export const TYPES = ["mismatch", "gives-away", "highlight", "timing", "layout", "repeat", "question", "fact", "wording", "format", "other"] as const;
export const FINDERS = ["validator", "frames", "critic", "mute-test", "teaching-review", "source-check", "learner"] as const;
const REVIEWERS: readonly string[] = ["critic", "mute-test"];

const Fault = z.strictObject({
  module: z.string().min(1),
  item: z.string().min(1),
  at: z.string().min(1),
  type: z.enum(TYPES),
  by: z.enum(FINDERS),
  check: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "must be a check's name in kebab-case, or none"),
  text: z.string().min(1).max(160),
  n: z.number().int().min(2).optional(), // one line for several of the same fault
});
export type Fault = z.infer<typeof Fault>;

const problems = (e: z.ZodError) => e.issues.map((i) => `${i.path.join(".") || "line"}: ${i.message}`).join("; ");

// The items a module's faults may name.
const itemsOf = (course: Course, module: string) => {
  const m = course.modules.find((x) => x.id === module);
  return module === "final" ? ["final"] : m && isPlanned(m) ? moduleItems(m).map((p) => p.item.id) : [];
};

// A batch, one fault a line: `item | at | type | check | text`. The text comes last, so it may hold a "|" itself.
export const parseBatch = (course: Course, module: string, by: string, batch: string): { faults: Fault[]; errors: string[] } => {
  const faults: Fault[] = [];
  const errors: string[] = [];
  const known = itemsOf(course, module);
  batch.split("\n").forEach((line, i) => {
    if (!line.trim()) return;
    const [item, at, kind = "", caught, ...rest] = line.split("|").map((s) => s.trim());
    if (!rest.length) return errors.push(`line ${i + 1}: needs "item | at | type | check | text"`);
    const [, type, n] = kind.match(/^(\S+)\s+x(\d+)$/) ?? [, kind, undefined];
    const r = Fault.safeParse({ module, item, at, type, by, check: caught, text: rest.join(" | "), ...(n && n !== "1" ? { n: Number(n) } : {}) });
    if (!r.success) errors.push(`line ${i + 1}: ${problems(r.error)}`);
    else if (item !== "-" && !known.includes(item)) errors.push(`line ${i + 1}: no item "${item}" in "${module}"; use one of ${known.join(", ")}, or -`);
    else faults.push(r.data);
  });
  return { faults, errors };
};

export const readLog = (file: string): Fault[] => (existsSync(file) ? readFileSync(file, "utf8") : "").split("\n").flatMap((line, i) => {
  if (!line.trim()) return [];
  let data: unknown;
  try { data = JSON.parse(line); } catch { throw new Error(`${file}:${i + 1}: not JSON`); }
  const r = Fault.safeParse(data);
  if (!r.success) throw new Error(`${file}:${i + 1}: ${problems(r.error)}`);
  return [r.data];
});

const count = (faults: Fault[]) => faults.reduce((sum, f) => sum + (f.n ?? 1), 0);
// Counts by a field, largest first, without the zeros.
const tally = (faults: Fault[], key: (f: Fault) => string) => {
  const by = new Map<string, number>();
  for (const f of faults) by.set(key(f), (by.get(key(f)) ?? 0) + (f.n ?? 1));
  return [...by].sort((a, b) => b[1] - a[1]);
};
const list = (rows: [string, number][]) => rows.map(([k, n]) => `${k} ${n}`).join(", ");

export const summary = (course: Course, faults: Fault[], module: string): string => {
  const of = (id: string) => faults.filter((f) => f.module === id);
  const videos = (id: string) => {
    const m = course.modules.find((x) => x.id === id);
    return m && isPlanned(m) ? moduleItems(m).filter((p) => p.item.kind === "video").map((p) => p.item.id) : [];
  };
  const mine = of(module);
  if (!mine.length) return `No faults logged for "${module}".`;
  const upTo = module === "final" ? course.modules : course.modules.slice(0, course.modules.findIndex((m) => m.id === module) + 1);
  const logged = upTo.map((m) => m.id).filter((id) => of(id).length && videos(id).length);
  const earlier = logged.filter((id) => id !== module);
  const before = earlier.flatMap(of);
  const nBefore = earlier.reduce((n, id) => n + videos(id).length, 0);
  const own = videos(module);
  const rate = (n: number, of: number) => (n / of).toFixed(1);
  // "critic 40 (2.0 a video, before 1.4)"; the final quiz has no videos, so only counts.
  const rows = (key: (f: Fault) => string) => tally(mine, key).map(([k, n]) => {
    const was = nBefore ? `, before ${rate(count(before.filter((f) => key(f) === k)), nBefore)}` : "";
    return `${k} ${n}${own.length ? ` (${rate(n, own.length)}${was})` : ""}`;
  }).join(", ");
  const inVideos = tally(mine.filter((f) => own.includes(f.item)), (f) => f.item).slice(0, 3);
  const uncovered = mine.filter((f) => f.check === "none");
  // What the validator finds already has a check, so it can't be the next one to propose.
  const open = mine.filter((f) => f.by !== "validator");
  const top = tally(open, (f) => f.type)[0];
  const m = course.modules.find((x) => x.id === module);
  return [
    `${m ? moduleFolder(course, m) : module}: ${count(mine)} faults${own.length ? `, ${own.length} videos` : ""}`,
    ...(logged.length ? [`Reviewer notes a video (critic, mute test): ${logged.map((id) => `${id} ${rate(count(of(id).filter((f) => REVIEWERS.includes(f.by))), videos(id).length)}`).join(", ")}`] : []),
    `By finder${own.length ? " (a video)" : ""}: ${rows((f) => f.by)}`,
    `By type${own.length ? " (a video)" : ""}: ${rows((f) => f.type)}`,
    ...(inVideos.length ? [`Most faults: ${list(inVideos)}`] : []),
    `No check covers: ${uncovered.length ? `${count(uncovered)} (${list(tally(uncovered, (f) => f.type))})` : "0"}`,
    ...(top ? [`Most common (validator's own finds left out): ${top[0]}, ${top[1]} of ${count(open)}; found by ${list(tally(open.filter((f) => f.type === top[0]), (f) => f.by))}`] : []),
  ].join("\n");
};

if (import.meta.main) {
  const [command, path, module, by] = process.argv.slice(2);
  const usage = `Usage: node scripts/faults.ts add <path/to/course.json> <module-id|final> <${FINDERS.join("|")}> < lines of "item | at | type | check | text", or summary <path/to/course.json> <module-id|final>\nTypes: ${TYPES.join(", ")}`;
  const fail = (message: string) => { console.error(message); process.exit(1); };
  const input = readJson((command === "add" && by) || (command === "summary" && module) ? path : undefined, usage);
  const invalid = check(input);
  if (invalid.length) fail(invalid.join("\n"));
  const course = input as Course;
  if (module !== "final" && !course.modules.some((m) => m.id === module)) fail(`No module "${module}" in ${path}`);
  const file = join(dirname(path), "faults.jsonl");
  if (command === "add") {
    const { faults, errors } = parseBatch(course, module, by, readFileSync(0, "utf8"));
    if (errors.length) fail(`Nothing added.\n${errors.join("\n")}`);
    if (!faults.length) fail(`Nothing to add.\n${usage}`);
    // An edit by hand may have dropped the last line's end; don't glue a fault onto it.
    const glued = existsSync(file) && !/(^|\n)$/.test(readFileSync(file, "utf8"));
    appendFileSync(file, `${glued ? "\n" : ""}${faults.map((f) => JSON.stringify(f)).join("\n")}\n`);
    console.log(`Added ${count(faults)} to ${file}`);
  } else {
    try { console.log(summary(course, readLog(file), module)); } catch (e) { fail((e as Error).message); }
  }
}
