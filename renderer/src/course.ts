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
]);

// A lesson: about 30 minutes on 1–2 objectives, its items in order, closed by a quiz item, its check
// (curriculum rules 8 and 16, ADR 0016). Sizes and order live in scripts/validate-course.ts.
export const Lesson = z.object({ id, title: text, items: z.array(Item).min(1) });

export const Module = z.object({
  id,
  title: text,
  objectives: z.array(z.object({ id, text, outcome: id })).min(1),
  // `review`: the pre-quiz showed the learner already knows it; no overview, expert-profile videos (curriculum rule 6).
  placement: z.enum(["teach", "review"]).default("teach"),
  lessons: z.array(Lesson).min(1),
  // The module quiz, after the last lesson.
  quiz: z.object(common),
});

export const Course = z.object({
  title: text,
  // The intake's answers. `hours` and `purpose` become required at the course level (T28g).
  learner: Learner.extend({ hours: z.number().positive().optional(), purpose: text.optional() }),
  outcomes: z.array(z.object({ id, text })).min(1),
  sources: z.array(z.object({ id, title: text, url: z.url() })),
  modules: z.array(Module).min(1),
});

export type Item = z.infer<typeof Item>;
export type Lesson = z.infer<typeof Lesson>;
export type Module = z.infer<typeof Module>;
export type Course = z.infer<typeof Course>;
