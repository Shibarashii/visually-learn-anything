// Checks a course.json outline against claude/specs/curriculum.md ("Module" → "The outline"): ids, sources,
// item order and alignment. Simple-to-complex order within a module is judged in review.
// Usage: node scripts/validate-course.ts <course.json>   → exit 0 if valid, 1 with one line per problem
import { Course, isPlanned, setupSteps, teaches } from "../renderer/src/course.ts";
import type { Item } from "../renderer/src/course.ts";
import { frameErrors } from "../renderer/src/code.ts";
import { readJson } from "./page.ts";

// Rule 16 as revised 2026-12-21 (ADR 0017): the subject sets how many modules and lessons, so only floors remain.
const LESSONS_MIN = 2; // a module groups lessons; a review module may have 1
const LESSON_OBJECTIVES = { min: 1, max: 2 }; // rule 16 (Coursera: a lesson has 1–2 objectives)
const OBJECTIVES = { min: 2, max: 6 }; // per module, rules 5 and 16
const OUTCOMES = { min: 3, max: 5 }; // rule 5, a course
const MAX_VIDEO_TITLE_WORDS = 9; // the intro card's cap (ADR 0012)
const INTRO_WORDS = { summary: 25, why: 80 }; // rule 18, defaults: read in seconds
const COMMAND_WORDS = 20; // rule 26, default
const MAX_NEW = 3; // new ideas in a video (SPEC, "About three new ideas"): a note, since the number is a judgement
const TERM_WORDS = 30; // rule 19, default: one or two plain sentences
// Verbs at Anderson & Krathwohl's remember and understand levels: a practice needs an objective above them (practice.md).
const EXPLAINS = /^(explain|describe|define|list|name|identify|recall|recogni[sz]e|state|summari[sz]e|understand|know)\b/i;
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const RESERVED = ["all", "final"];
export const check = (input: unknown): string[] => {
  const parsed = Course.safeParse(input);
  if (!parsed.success) return parsed.error.issues.map((i) => `[schema] ${i.path.join(".") || "(root)"}: ${i.message}`);
  const course = parsed.data;
  const errors: string[] = [];

  // Ids: course-wide for outcomes, sources, modules and objectives; per module for items.
  const unique = (ids: string[], where: string) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (!KEBAB.test(id)) errors.push(`[id] ${where}"${id}" isn't kebab-case`);
      if (seen.has(id)) errors.push(`[id] ${where}"${id}" is used twice`);
      seen.add(id);
    }
  };
  unique([...course.outcomes.map((o) => o.id), ...course.sources.map((s) => s.id), ...course.modules.map((m) => m.id),
    ...course.modules.flatMap((m) => m.objectives.map((o) => o.id))], "");
  // `module.ts index <course.json> all|final` use these words, so no module can be named either.
  for (const m of course.modules) if (RESERVED.includes(m.id)) errors.push(`[id] module "${m.id}" is reserved (module.ts index … ${m.id}); pick another id`);
  for (const s of course.sources) if (!s.url.startsWith("https://")) errors.push(`[source] "${s.id}": url must be a public https:// address`);

  const outcomes = new Set(course.outcomes.map((o) => o.id));
  const served = new Set<string>();
  for (const m of course.modules) {
    const at = `module "${m.id}"`;
    if (m.objectives.length < OBJECTIVES.min || m.objectives.length > OBJECTIVES.max) errors.push(`[size] ${at}: ${m.objectives.length} objectives; a module has ${OBJECTIVES.min}–${OBJECTIVES.max}`);
    for (const o of m.objectives) {
      if (outcomes.has(o.outcome)) served.add(o.outcome);
      else errors.push(`[alignment] ${at} objective "${o.id}": unknown outcome "${o.outcome}"`);
    }
    // Not planned yet (rule 17): the course plan gives its rough hours; lessons and quiz come in the module's own run.
    if (!isPlanned(m)) {
      if (m.lessons || m.quiz) errors.push(`[plan] ${at}: a planned module has both \`lessons\` and \`quiz\` (rule 17)`);
      else if (m.glossary) errors.push(`[glossary] ${at}: not planned yet, so its terms have no items to name (rule 19)`);
      else if (m.commands) errors.push(`[commands] ${at}: not planned yet, so its commands have no items to name (rule 26)`);
      else if (m.hours === undefined) errors.push(`[plan] ${at}: not planned yet, so it needs the course plan's rough \`hours\` (rule 16)`);
      continue;
    }
    const items = m.lessons.flatMap((l) => l.items);
    unique(m.lessons.map((l) => l.id), `${at} lesson `);
    unique([...items.map((i) => i.id), m.quiz.id], `${at} item `);
    // A review module has dropped its overview (rule 6), so its first lesson may have gone too.
    const min = m.placement === "review" ? 1 : LESSONS_MIN;
    if (m.lessons.length < min) errors.push(`[size] ${at}: ${m.lessons.length} lessons; a ${m.placement} module has at least ${min} (rule 16)`);

    // Order: the epitome opens a teach module, a review module has none (rules 1, 6). A course's first module may put
    // one basics lesson before it, for a learner who isn't an expert: the epitome then opens lesson 2 (rule 1). Not in a
    // `chain`, whose first module is only its first link (rule 22).
    const epitomes = items.filter((i) => teaches(i) && i.role === "epitome");
    const epitomeAt = (i?: Item) => !!i && teaches(i) && i.role === "epitome";
    const basics = m === course.modules[0] && course.shape?.kind !== "chain" && course.learner.prior !== "expert" && epitomeAt(m.lessons[1]?.items[0]);
    const first = items[0];
    if (m.placement === "teach") {
      if (!epitomeAt(first) && !basics) errors.push(`[order] ${at}: a module starts with its epitome, the overview of the whole (rule 1); "${first.id}" isn't one`);
      if (epitomes.length > 1) errors.push(`[order] ${at}: ${epitomes.length} epitome items; a module has one`);
    } else if (epitomes.length) errors.push(`[order] ${at}: a review module has no epitome (rule 6); drop "${epitomes[0].id}"`);

    // Lessons (rules 8 and 16): at least one video or reading, on 1–2 objectives, closed by a check that names what the
    // lesson taught and nothing the module hasn't taught yet. The last lesson may leave its check to the module quiz.
    const own = new Set(m.objectives.map((o) => o.id));
    const taughtSoFar = new Set<string>();
    m.lessons.forEach((l, k) => {
      const lat = `${at} lesson "${l.id}"`;
      const teaching = l.items.filter(teaches);
      const quizzes = l.items.filter((i) => i.kind === "quiz");
      if (!teaching.length) errors.push(`[size] ${lat}: no video or reading; a lesson teaches something (rule 16)`);
      const taught = new Set(teaching.flatMap((i) => i.objectives));
      if (taught.size > LESSON_OBJECTIVES.max) errors.push(`[size] ${lat}: teaches ${taught.size} objectives; a lesson has ${LESSON_OBJECTIVES.min}–${LESSON_OBJECTIVES.max} (rule 16)`);
      // A practice applies what a video or reading before it in the module taught (practice.md rule 2).
      for (const i of l.items) {
        if (teaches(i)) for (const o of i.objectives) taughtSoFar.add(o);
        if (i.kind === "practice") for (const o of i.objectives) {
          if (own.has(o) && !taughtSoFar.has(o)) errors.push(`[order] ${lat} practice "${i.id}": objective "${o}" isn't taught by a video or reading before it (practice.md rule 2)`);
        }
        if (i.kind === "practice") {
          if (i.shownIn && !items.slice(0, items.indexOf(i)).some((x) => teaches(x) && x.id === i.shownIn)) errors.push(`[order] ${lat} practice "${i.id}": \`shownIn\` "${i.shownIn}" isn't a video or reading before it (practice.md rule 2)`);
          const texts = m.objectives.filter((o) => i.objectives.includes(o.id)).map((o) => o.text);
          if (texts.length && texts.every((t) => EXPLAINS.test(t))) errors.push(`[level] ${lat} practice "${i.id}": its objectives only explain ("${texts[0]}"); give it one the learner does, such as "Build…" (practice.md, "Choosing a practice item")`);
        }
      }
      const last = k === m.lessons.length - 1;
      if (quizzes.length > 1) errors.push(`[order] ${lat}: ${quizzes.length} checks; a lesson ends with one (rule 8)`);
      else if (!quizzes.length && !last) errors.push(`[order] ${lat}: a lesson ends with a check (rule 8); only the last may leave it to the module quiz`);
      if (quizzes.length && l.items.at(-1)!.kind !== "quiz") errors.push(`[order] ${lat}: the check comes last (rule 8)`);
      for (const check of quizzes) {
        for (const o of taught) if (own.has(o) && !check.objectives.includes(o)) errors.push(`[alignment] ${lat}: objective "${o}" isn't on its check "${check.id}"`);
        for (const o of check.objectives) if (own.has(o) && !taughtSoFar.has(o)) errors.push(`[alignment] ${lat} check "${check.id}": objective "${o}" isn't taught yet`);
      }
    });

    // Alignment (rule 4): items teach the module's own objectives, every objective is taught and on the module quiz.
    for (const item of [...items, m.quiz]) {
      for (const o of item.objectives) if (!own.has(o)) errors.push(`[alignment] ${at} item "${item.id}": objective "${o}" isn't this module's`);
      if ("kind" in item && item.kind === "video" && item.title.trim().split(/\s+/).length > MAX_VIDEO_TITLE_WORDS) {
        errors.push(`[title] ${at} item "${item.id}": a video title has at most ${MAX_VIDEO_TITLE_WORDS} words (ADR 0012)`);
      }
    }
    for (const o of own) {
      if (!taughtSoFar.has(o)) errors.push(`[alignment] ${at}: objective "${o}" isn't taught by any video or reading`);
      if (!m.quiz.objectives.includes(o)) errors.push(`[alignment] ${at}: objective "${o}" isn't checked by the quiz`);
    }
  }
  // Glossaries (rule 19): short, no term twice, each taught by a video or reading of its module, each cited.
  for (const m of course.modules) if (m.glossary && isPlanned(m)) {
    const items = new Set(m.lessons.flatMap((l) => l.items).filter(teaches).map((i) => i.id));
    const seen = new Set<string>();
    for (const t of m.glossary) {
      const at = `[glossary] module "${m.id}" term "${t.term}"`;
      const words = t.text.trim().split(/\s+/).length;
      if (words > TERM_WORDS) errors.push(`${at}: ${words} words; use at most ${TERM_WORDS} (rule 19)`);
      if (seen.has(t.term.toLowerCase())) errors.push(`${at} is listed twice`);
      seen.add(t.term.toLowerCase());
      if (!items.has(t.item)) errors.push(`${at}: "${t.item}" isn't a video or reading of this module`);
      for (const s of t.sources) if (!course.sources.some((c) => c.id === s)) errors.push(`${at}: unknown source "${s}"`);
    }
  }
  // The Commands page (rule 26): short, each command once in the course, taught by a video or reading of its module.
  const commands = new Set<string>();
  for (const m of course.modules) if (m.commands && isPlanned(m)) {
    const items = new Set(m.lessons.flatMap((l) => l.items).filter(teaches).map((i) => i.id));
    for (const c of m.commands) {
      const at = `[commands] module "${m.id}" "${c.command}"`;
      const words = c.text.trim().split(/\s+/).length;
      if (words > COMMAND_WORDS) errors.push(`${at}: ${words} words; use at most ${COMMAND_WORDS} (rule 26)`);
      if (commands.has(c.command)) errors.push(`${at} is listed twice; keep it where it's first taught`);
      commands.add(c.command);
      if (!items.has(c.item)) errors.push(`${at}: "${c.item}" isn't a video or reading of this module`);
      for (const s of c.sources) if (!course.sources.some((x) => x.id === s)) errors.push(`${at}: unknown source "${s}"`);
    }
  }
  // The thread (rules 23 and 24): a growing app takes a step in every module, and each step leaves the next one's problem.
  if (course.shape && !course.thread) errors.push("[thread] a course with a `shape` has a `thread`: the app or example that runs through it (rule 23)");
  if (course.shape && course.thread?.kind === "app") course.modules.forEach((m, k) => {
    const at = `[milestone] module "${m.id}"`;
    const last = k === course.modules.length - 1;
    if (!m.milestone) errors.push(`${at}: no \`milestone\`; say what works at its end${last ? "" : " and the problem left"} (rule 23)`);
    else if (!last && !m.milestone.problem) errors.push(`${at}: no \`problem\`; say what the next module solves (rule 24)`);
    else if (last && m.milestone.problem) errors.push(`${at}: the last module leaves no \`problem\` (rule 24)`);
    if (!isPlanned(m)) return;
    const practices = m.lessons.flatMap((l) => l.items).filter((i) => i.kind === "practice");
    const n = practices.filter((i) => i.milestone).length;
    if (n !== 1) errors.push(`${at}: ${n} milestone practices; a module has one (rule 23)`);
    else if (!practices.at(-1)!.milestone) errors.push(`${at}: its milestone is the module's last practice (rule 23)`);
  });
  // The Setup page (rule 21): every step cited, and no practice using a tool the page doesn't have yet.
  const order = course.modules.map((m) => m.id);
  unique((course.setup ?? []).map((t) => t.id), "tool ");
  for (const t of course.setup ?? []) {
    const at = `[setup] tool "${t.id}"`;
    if (!order.includes(t.from)) errors.push(`${at}: \`from\` names no module: "${t.from}"`);
    for (const os of ["windows", "mac", "linux"]) if (!t.guides.some((g) => g.os === os)) errors.push(`${at}: no guide for ${os}; every tool has Windows, Mac and Linux (rule 21)`);
    const systems = t.guides.map((g) => ["windows", "mac", "linux"].indexOf(g.os));
    if (systems.some((s, i) => s < (systems[i - 1] ?? 0))) errors.push(`${at}: guides go from the most used system to the least: Windows, Mac, then Linux (rule 21)`);
    const names = t.guides.map((g) => g.name);
    if (new Set(names).size < names.length) errors.push(`${at}: two guides have the same name`);
    if (course.learner.system && !names.includes(course.learner.system)) errors.push(`${at}: no guide named "${course.learner.system}", the learner's \`system\` (rule 21)`);
    const cited = [...t.guides.flatMap((g) => [g.download.source, ...setupSteps(g).flatMap((s) => s.sources)]), ...(t.other ? [t.other.source] : [])];
    for (const s of new Set(cited)) if (!course.sources.some((c) => c.id === s)) errors.push(`${at}: unknown source "${s}"`);
    for (const g of t.guides) for (const s of setupSteps(g)) {
      const where = `tool "${t.id}" on ${g.name}, "${s.text.slice(0, 40)}"`;
      errors.push(...frameErrors(where, s));
      if (!s.picture) continue;
      if (!s.picture.url.startsWith("https://")) errors.push(`[setup] ${where}: a picture shows a public https:// page`);
      if (!s.text.includes(s.picture.click.replace(/…$/, ""))) errors.push(`[setup] ${where}: name what to click in the text too, "${s.picture.click}", for anyone who can't see the picture`);
    }
  }
  for (const m of course.modules) for (const i of (m.lessons ?? []).flatMap((l) => l.items)) if (i.kind === "practice") for (const id of i.tools ?? []) {
    const tool = course.setup?.find((t) => t.id === id);
    if (!tool) errors.push(`[setup] practice "${i.id}" uses "${id}", which isn't in the course's \`setup\` (rule 21)`);
    else if (order.indexOf(tool.from) > order.indexOf(m.id)) errors.push(`[setup] practice "${i.id}" uses "${id}" in module "${m.id}", before the module its \`from\` names`);
  }
  for (const o of course.outcomes) if (!served.has(o.id)) errors.push(`[alignment] outcome "${o.id}" has no module objective`);

  // Introductions (rule 18): short, all or none, and the map holds every module once, in order.
  const long = (s: string, max: number, where: string) => {
    const n = s.trim().split(/\s+/).length;
    if (n > max) errors.push(`[intro] ${where}: ${n} words; use at most ${max} (rule 18)`);
  };
  for (const m of course.modules) if (m.intro) {
    long(m.intro.summary, INTRO_WORDS.summary, `module "${m.id}" summary`);
    long(m.intro.why, INTRO_WORDS.why, `module "${m.id}" why`);
  }
  if (course.intro) {
    long(course.intro.why, INTRO_WORDS.why, "course why");
    for (const m of course.modules) if (!m.intro) errors.push(`[intro] module "${m.id}" has no \`intro\`; a course with one introduces every module (rule 18)`);
    if (course.intro.parts.flatMap((p) => p.modules).join() !== course.modules.map((m) => m.id).join()) errors.push("[intro] the course map's `parts` must list every module once, in the course's order (rule 18)");
    for (const s of course.intro.sources) if (!course.sources.some((c) => c.id === s)) errors.push(`[intro] unknown source "${s}"`);
  }

  // A course (more than one module; one module is a module run, T28f): outcomes, the intake, the overview module first,
  // and a core path when the plan needs more time than the learner has. No cap on modules (rule 16).
  if (course.modules.length > 1) {
    const k = course.outcomes.length;
    if (k < OUTCOMES.min || k > OUTCOMES.max) errors.push(`[size] ${k} outcomes; a course has ${OUTCOMES.min}–${OUTCOMES.max} (rule 5)`);
    for (const field of ["hours", "purpose"] as const) {
      if (course.learner[field] === undefined) errors.push(`[learner] a course needs the intake's \`${field}\` (rule 6)`);
    }
    if (course.modules[0].placement !== "teach") errors.push(`[order] module "${course.modules[0].id}" opens the course, so it stays \`teach\` (rule 1)`);
    const hours = course.modules.map((m) => m.hours);
    const total = hours.reduce<number>((a, h) => a + (h ?? 0), 0);
    const core = course.modules.filter((m) => m.core);
    if (hours.every((h) => h !== undefined) && course.learner.hours !== undefined && total > course.learner.hours) {
      const coreHours = core.reduce((a, m) => a + m.hours!, 0);
      if (!core.length) errors.push(`[core] the plan needs about ${total} hours and the learner has ${course.learner.hours}: mark a core path with \`core: true\` (rule 16)`);
      else if (coreHours > course.learner.hours) errors.push(`[core] the core path needs about ${coreHours} hours; it fits the learner's ${course.learner.hours} (rule 16)`);
      else if (!course.modules[0].core) errors.push(`[core] module "${course.modules[0].id}" opens the course, so it's on the core path (rule 1)`);
    }
  }
  return errors;
};

// Judgements a person should look at, not errors: a video that introduces too much, and an idea introduced twice.
export const courseNotes = (course: Course): string[] => {
  const notes: string[] = [];
  const first = new Map<string, string>();
  for (const m of course.modules) for (const i of (m.lessons ?? []).flatMap((l) => l.items)) {
    if (!teaches(i) || !i.new) continue;
    const at = `[new] module "${m.id}" item "${i.id}"`;
    if (i.kind === "video" && i.new.length > MAX_NEW) notes.push(`${at}: ${i.new.length} new ideas (${i.new.join(", ")}); about ${MAX_NEW} at most, so split it or leave some for later`);
    for (const idea of i.new) {
      const key = idea.trim().toLowerCase();
      if (first.has(key)) notes.push(`${at}: "${idea}" is already new in "${first.get(key)}"`);
      else first.set(key, i.id);
    }
  }
  return notes;
};

if (import.meta.main) {
  const path = process.argv[2];
  const input = readJson(path, "Usage: node scripts/validate-course.ts <path/to/course.json>");
  const errors = check(input);
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exit(1);
  }
  const course = input as Course;
  const videos = course.modules.flatMap((m) => (m.lessons ?? []).flatMap((l) => l.items)).filter((i) => i.kind === "video").length;
  const unplanned = course.modules.filter((m) => !isPlanned(m)).length;
  console.log(`OK: ${course.modules.length} module${course.modules.length > 1 ? "s" : ""}, ${videos} video${videos === 1 ? "" : "s"}${unplanned ? `, ${unplanned} not planned yet` : ""}.`);
  for (const n of courseNotes(course)) console.log(n);
  if (course.modules.length > 1 && !course.intro) console.log("Note: no `intro` yet; a new course introduces itself and every module (rule 18).");
}
