// Checks a reading.json against claude/specs/reading.md: the schema, then the rules code can see. Rules 1 and 7
// (adds to the video, no seductive details) are judged in review.
// Usage: node scripts/validate-reading.ts <reading.json>   → exit 0 if valid, 1 with one line per problem
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { frameErrors } from "../renderer/src/code.ts";
import { Reading, drawnStoryboard, inlineRuns, isDrawn, readingMinutes, readingWords, sectionWords, type Block } from "../renderer/src/reading.ts";
import { Storyboard } from "../renderer/src/storyboard.ts";
import { readJson } from "./page.ts";
import { validate } from "./validate.ts";

export const WORDS = { min: 600, max: 1800 }; // defaults, no source sets them (reading.md rule 11)
export const SECTION_MAX_WORDS = 350;
const MIN_CHECKS = 2; // rule 3
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// Scene ids of a storyboard, or a reason it can't be read. Paths are relative to the reading's folder.
const scenesIn = (dir: string, path: string): Set<string> | string => {
  const file = resolve(dir, path);
  if (!existsSync(file)) return `storyboard "${path}" doesn't exist`;
  const parsed = Storyboard.safeParse(JSON.parse(readFileSync(file, "utf8")));
  return parsed.success ? new Set(parsed.data.video.scenes.map((s) => s.id)) : `storyboard "${path}" isn't a valid storyboard`;
};

export const check = (input: unknown, dir: string): string[] => {
  const parsed = Reading.safeParse(input);
  if (!parsed.success) return parsed.error.issues.map((i) => `[schema] ${i.path.join(".") || "(root)"}: ${i.message}`);
  const reading = parsed.data;
  const errors: string[] = [];
  const objectiveIds = new Set(reading.objectives.map((o) => o.id));
  const sourceIds = new Set(reading.sources.map((s) => s.id));

  const seen = new Set<string>();
  for (const id of [...reading.objectives.map((o) => o.id), ...reading.sources.map((s) => s.id)]) {
    if (!KEBAB.test(id)) errors.push(`[id] "${id}" isn't kebab-case`);
    if (seen.has(id)) errors.push(`[id] "${id}" is used twice`);
    seen.add(id);
  }
  for (const s of reading.sources) if (!s.url.startsWith("https://")) errors.push(`[source] "${s.id}": url must be a public https:// address`);
  const cites = (at: string, list: string[] | undefined) => {
    for (const s of list ?? []) if (!sourceIds.has(s)) errors.push(`[source] ${at}: unknown source "${s}"`);
  };
  const inline = (at: string, s: string) => {
    for (const p of new Set(inlineRuns(s).problems)) errors.push(`[markup] ${at}: ${p}; only \`code\` and **bold** are allowed`);
  };

  // Rule 5: key terms for novices, none for experts.
  if (reading.learner.prior === "none" && !reading.terms) errors.push(`[terms] a reading for a novice (prior "none") needs key terms`);
  if (reading.learner.prior === "expert" && reading.terms) errors.push(`[terms] a reading for an expert has no key terms (expertise reversal)`);
  reading.terms?.forEach((t, i) => { inline(`term ${i + 1}`, t.definition); cites(`term "${t.term}"`, t.sources); });

  const blocks: { at: string; block: Block }[] = [];
  reading.sections.forEach((section, i) => {
    const at = `section ${i + 1} ("${section.heading}")`;
    inline(at, section.heading);
    for (const o of section.objectives) if (!objectiveIds.has(o)) errors.push(`[alignment] ${at}: unknown objective "${o}"`);
    const n = sectionWords(section);
    if (n > SECTION_MAX_WORDS) errors.push(`[length] ${at}: ${n} words; a section has at most ${SECTION_MAX_WORDS}`);
    section.blocks.forEach((block, k) => blocks.push({ at: `${at} block ${k + 1}`, block }));
  });
  for (const o of reading.objectives) {
    if (!reading.sections.some((s) => s.objectives.includes(o.id))) errors.push(`[alignment] objective "${o.id}" has no section`);
  }

  const storyboards = new Map<string, Set<string> | string>();
  const drawnAt: string[] = [];
  for (const { at, block } of blocks) {
    if ("text" in block) { inline(at, block.text); cites(at, block.sources); }
    else if ("code" in block) errors.push(...frameErrors(at, block));
    else if ("check" in block) { inline(at, block.check); inline(at, block.answer); cites(at, block.sources); }
    else if ("example" in block) {
      for (const s of [block.example, block.explain, block.answer, ...block.steps.map((x) => x.text)]) inline(at, s);
      cites(at, block.sources);
      block.steps.forEach((s, k) => cites(`${at} step ${k + 1}`, s.sources));
    } else if ("figure" in block) {
      inline(at, block.caption);
      if (isDrawn(block.figure)) { drawnAt.push(at); continue; }
      const { storyboard, scene } = block.figure;
      if (!storyboards.has(storyboard)) storyboards.set(storyboard, scenesIn(dir, storyboard));
      const scenes = storyboards.get(storyboard)!;
      if (typeof scenes === "string") errors.push(`[figure] ${at}: ${scenes}`);
      else if (!scenes.has(scene)) errors.push(`[figure] ${at}: no scene "${scene}" in "${storyboard}"`);
    }
  }
  // A drawn figure gets the storyboard validator's scene rules (parts, arrangements, icons, art); its whole-video
  // rules (scene count, length, prompts) and `reveal`, which paces parts to narration, don't apply to a picture.
  // Scene "figure-N" is the Nth drawn figure.
  if (drawnAt.length) {
    for (const e of validate(drawnStoryboard(reading), dir)) {
      const m = e.match(/^\[([^\]]+)\] (.*)scene "figure-(\d+)"(.*)$/);
      if (m && m[1] !== "reveal") errors.push(`[figure] ${drawnAt[Number(m[3]) - 1]}: ${m[2]}${m[4].replace(/^:? ?/, "")} (${m[1]})`);
    }
  }
  const kinds = blocks.map((b) => b.block);
  if (!kinds.some((b) => "example" in b)) errors.push(`[example] a reading needs one worked example (rule 2)`);
  if (kinds.filter((b) => "check" in b).length < MIN_CHECKS) errors.push(`[check] a reading needs at least ${MIN_CHECKS} check-yourself questions (rule 3)`);
  if (!kinds.some((b) => "figure" in b)) errors.push(`[figure] a reading needs at least one figure (rule 6)`);
  reading.summary.forEach((s, i) => inline(`summary ${i + 1}`, s));
  if (reading.fits) inline("fits", reading.fits.text);

  const total = readingWords(reading);
  if (total < WORDS.min || total > WORDS.max) errors.push(`[length] ${total} words; a reading has ${WORDS.min}–${WORDS.max}`);
  return errors;
};

if (import.meta.main) {
  const path = process.argv[2];
  const input = readJson(path, "Usage: node scripts/validate-reading.ts <path/to/reading.json>");
  const errors = check(input, dirname(path!));
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exit(1);
  }
  const reading = input as Reading;
  console.log(`OK: ${reading.sections.length} sections, ${readingWords(reading)} words, about ${readingMinutes(reading)} min.`);
}
