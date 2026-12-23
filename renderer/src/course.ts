// The only definition of the course outline format (ADR 0013, claude/specs/curriculum.md). Each item's own file
// (storyboard, reading, quiz) is made from it later; ordering and alignment rules live in scripts/validate-course.ts.
import { z } from "zod";
import { Learner } from "./storyboard.ts";

const id = z.string().min(1);
const text = z.string().min(1);

const common = { id, title: text, objectives: z.array(id).min(1) };
export const Item = z.discriminatedUnion("kind", [
  // `epitome`: the overview that teaches the whole at its simplest (Reigeluth & Stein 1983); the rest elaborate.
  z.object({ ...common, kind: z.literal("video"), role: z.enum(["epitome", "elaboration"]).default("elaboration") }),
  z.object({ ...common, kind: z.literal("reading"), role: z.enum(["epitome", "elaboration"]).default("elaboration") }),
  z.object({ ...common, kind: z.literal("quiz") }),
  // The learner does the task, after the items that show it (claude/specs/practice.md). Strict: it has no `role`,
  // since a practice is never the epitome. `shownIn`: the video or reading before it that shows the task.
  z.object({ ...common, kind: z.literal("practice"), shownIn: id.optional() }).strict(),
]);

// A lesson: about 30 minutes on 1–2 objectives, its items in order, closed by a quiz item, its check
// (curriculum rules 8 and 16, ADR 0016). Sizes and order live in scripts/validate-course.ts.
export const Lesson = z.object({ id, title: text, items: z.array(Item).min(1) });

// Written introductions (curriculum rule 18): plain words, before the learner knows any of the course's terms.
export const ModuleIntro = z.object({
  summary: text, // one sentence for the module's card on the course page
  why: text, // the problem this module solves and what the learner will be able to do, for the module page
  needs: text.optional(), // what to know first, and which module taught it
}).strict();
export const CourseIntro = z.object({
  why: text, // the problem the subject solves, what its main tools are, and the example the course follows
  needs: z.array(text).min(1), // what to know before starting
  parts: z.array(z.object({ title: text, text, modules: z.array(id).min(1) }).strict()).min(1), // the course map
  sources: z.array(id).min(1), // for what `why` says about the subject
}).strict();

// One word in a module's glossary (curriculum rule 19), in plain words, with the video or reading that teaches it.
export const Term = z.object({ term: text, text, item: id, sources: z.array(id).min(1) }).strict();

export const Module = z.object({
  id,
  title: text,
  intro: ModuleIntro.optional(),
  objectives: z.array(z.object({ id, text, outcome: id })).min(1),
  // `review`: the pre-quiz showed the learner already knows it; no overview, expert-profile videos (curriculum rule 6).
  placement: z.enum(["teach", "review"]).default("teach"),
  // The course plan's rough estimate, before the module is planned (curriculum rules 16–17, ADR 0017).
  hours: z.number().positive().optional(),
  // On the core path: the modules that fit the learner's `hours` when the subject needs more (rule 16).
  core: z.boolean().optional(),
  // Planned in the module's own run (rule 17): absent until then, then both present.
  lessons: z.array(Lesson).min(1).optional(),
  // The module quiz, after the last lesson.
  quiz: z.object(common).optional(),
  // The words this module introduces, for its glossary page (rule 19); needs `lessons`, since each term names an item.
  glossary: z.array(Term).min(1).optional(),
});

export const Course = z.object({
  title: text,
  // The intake's answers. `hours` and `purpose` become required at the course level (T28g).
  // `in-depth` exists only at the course level: its items get `use` (`itemGoal`), plus mistakes and variations (rule 16).
  learner: Learner.extend({ goal: z.enum(["gist", "use", "in-depth"]), hours: z.number().positive().optional(), purpose: text.optional() }),
  outcomes: z.array(z.object({ id, text })).min(1),
  intro: CourseIntro.optional(),
  sources: z.array(z.object({ id, title: text, url: z.url() })),
  modules: z.array(Module).min(1),
});

export type Item = z.infer<typeof Item>;
// Videos and readings teach an objective; a practice applies one already taught, and a quiz checks it.
export const teaches = (i: Item): i is Extract<Item, { kind: "video" | "reading" }> => i.kind === "video" || i.kind === "reading";
export type PlannedModule = Module & { lessons: Lesson[]; quiz: NonNullable<Module["quiz"]> };
export const isPlanned = (m: Module): m is PlannedModule => m.lessons !== undefined && m.quiz !== undefined;
// The goal an item's own file gets: the storyboard's `Learner` has only `gist` and `use`.
export const itemGoal = (goal: Course["learner"]["goal"]) => (goal === "in-depth" ? "use" : goal);
export type Lesson = z.infer<typeof Lesson>;
export type Module = z.infer<typeof Module>;
export type Course = z.infer<typeof Course>;
