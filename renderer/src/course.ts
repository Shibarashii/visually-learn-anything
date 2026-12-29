// The only definition of the course outline format (ADR 0013, claude/specs/curriculum.md). Each item's own file
// (storyboard, reading, quiz) is made from it later; ordering and alignment rules live in scripts/validate-course.ts.
import { z } from "zod";
import { frameFields } from "./code.ts";
import { Learner } from "./storyboard.ts";

const id = z.string().min(1);
const text = z.string().min(1);

// The ideas a video or reading introduces, listed by the lesson planner: about three at most (claude/specs/course-shape.md).
const news = z.array(text).min(1).optional();
const common = { id, title: text, objectives: z.array(id).min(1) };
export const Item = z.discriminatedUnion("kind", [
  // `epitome`: the overview that teaches the whole at its simplest (Reigeluth & Stein 1983); the rest elaborate.
  z.object({ ...common, kind: z.literal("video"), role: z.enum(["epitome", "elaboration"]).default("elaboration"), new: news }),
  z.object({ ...common, kind: z.literal("reading"), role: z.enum(["epitome", "elaboration"]).default("elaboration"), new: news }),
  z.object({ ...common, kind: z.literal("quiz") }),
  // The learner does the task, after the items that show it (claude/specs/practice.md). Strict: it has no `role`,
  // since a practice is never the epitome. `shownIn`: the video or reading before it that shows the task.
  // `tools`: what it uses from the course's `setup`, so its page can link there.
  // `milestone`: the module's project, which takes the course's app one step further (rule 23).
  z.object({ ...common, kind: z.literal("practice"), shownIn: id.optional(), tools: z.array(id).min(1).optional(), milestone: z.literal(true).optional() }).strict(),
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

// One line of the course's cheat sheet (rule 26): a command a video or reading of this module teaches. `group` is the
// task it's for ("See what's running"), shared across modules; `everyday` marks the ones used all the time.
export const Command = z.object({
  group: text, command: text, text, example: text, everyday: z.literal(true).optional(), item: id, sources: z.array(id).min(1),
}).strict();

// The course's shape, chosen from how its topics depend on each other (rule 22), and what carries the learner through it
// (rule 23): an app that grows by a milestone each module, or one example followed throughout.
export const Shape = z.object({ kind: z.enum(["chain", "fields", "mixed"]), why: text, instead: text }).strict();
export const Thread = z.object({ kind: z.enum(["app", "example"]), name: text, text }).strict();
// What works at a module's end, and the problem the next module solves (rules 23 and 24).
export const Milestone = z.object({ works: text, problem: text.optional() }).strict();

// A step on the Setup page (curriculum rule 21). `picture`: a web page, taken whole by scripts/shots.ts with a box drawn
// around what to click. `click`: that link or button's exact text ("Download Python 3…" matches one that goes on, with a
// version). `image`: instead, a picture on that page, such as an installer's screen: its file name, and the box as
// [left, top, width, height] in the picture's own pixels, set by hand. `credit`: whose page it is, and its licence.
export const SetupStep = z.object({
  text, code: text.optional(), ...frameFields, sources: z.array(id).min(1),
  picture: z.object({
    url: z.url(), click: text, credit: text,
    image: z.object({ file: text, box: z.tuple([z.number(), z.number(), z.number(), z.number()]) }).strict().optional(),
  }).strict().optional(),
}).strict();
// How to set up a tool on one system. `download`: the official page to get it from, a source.
export const Guide = z.object({
  os: z.enum(["windows", "mac", "linux"]),
  name: text, // "Windows", "Ubuntu"
  download: z.object({ label: text, source: id }).strict(),
  install: z.array(SetupStep).min(1),
  check: z.object({ code: text, see: text }).strict(), // commands that prove it works, and what they show
  trouble: z.array(z.object({ if: text, fix: z.array(SetupStep).min(1) }).strict()).optional(),
}).strict();
export const Tool = z.object({
  id, name: text,
  why: text, // what it's for
  from: id, // the module that first needs it
  guides: z.array(Guide).min(3),
  other: z.object({ text, source: id }).strict().optional(), // for any system without a guide
}).strict();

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
  // The commands it teaches, for the course's Commands page (rule 26); needs `lessons`, as the glossary does.
  commands: z.array(Command).min(1).optional(),
  milestone: Milestone.optional(),
});

export const Course = z.object({
  title: text,
  // The intake's answers. `hours` and `purpose` become required at the course level (T28g).
  // `in-depth` exists only at the course level: its items get `use` (`itemGoal`), plus mistakes and variations (rule 16).
  learner: Learner.extend({ goal: z.enum(["gist", "use", "in-depth"]), hours: z.number().positive().optional(), purpose: text.optional(), system: text.optional() }),
  outcomes: z.array(z.object({ id, text })).min(1),
  // Absent in courses made before claude/specs/course-shape.md.
  shape: Shape.optional(),
  thread: Thread.optional(),
  intro: CourseIntro.optional(),
  setup: z.array(Tool).min(1).optional(),
  sources: z.array(z.object({ id, title: text, url: z.url() })),
  modules: z.array(Module).min(1),
});

export type Item = z.infer<typeof Item>;
export type Tool = z.infer<typeof Tool>;
export type Guide = z.infer<typeof Guide>;
export type SetupStep = z.infer<typeof SetupStep>;
export const setupSteps = (g: Guide) => [...g.install, ...(g.trouble ?? []).flatMap((t) => t.fix)];
// Videos and readings teach an objective; a practice applies one already taught, and a quiz checks it.
export const teaches = (i: Item): i is Extract<Item, { kind: "video" | "reading" }> => i.kind === "video" || i.kind === "reading";
export type PlannedModule = Module & { lessons: Lesson[]; quiz: NonNullable<Module["quiz"]> };
export const isPlanned = (m: Module): m is PlannedModule => m.lessons !== undefined && m.quiz !== undefined;
// The goal an item's own file gets: the storyboard's `Learner` has only `gist` and `use`.
export const itemGoal = (goal: Course["learner"]["goal"]) => (goal === "in-depth" ? "use" : goal);
export type Lesson = z.infer<typeof Lesson>;
export type Module = z.infer<typeof Module>;
export type Course = z.infer<typeof Course>;
