// The only definition of the practice format (claude/specs/practice.md): the learner does a whole task, with hints,
// a check of their own result and a worked solution. Prose is data, as in the reading; order and size rules live in
// scripts/validate-practice.ts.
import { z } from "zod";
import { frameFields } from "./code.ts";
import { Learner } from "./storyboard.ts";

const id = z.string().min(1);
const text = z.string().min(1);
const sources = z.array(id).optional();

// A solution or setup step: words, a verbatim command or code (in its frame, claude/specs/code-frames.md), or both.
const Work = z.object({ text: text.optional(), code: text.optional(), ...frameFields, sources }).strict()
  .refine((w) => w.text !== undefined || w.code !== undefined, "needs `text`, `code` or both");

// A step is shown worked out (backward fading, rule 5) or left to the learner, with hints from nudge to answer (rule 4).
export const Step = z.union([
  z.object({ id, objectives: z.array(id).min(1), text, worked: z.literal(true), solution: Work }).strict(),
  z.object({
    id, objectives: z.array(id).min(1), text, hints: z.array(z.object({ text, sources }).strict()), solution: Work,
    // Only in a coding practice, where every step has both: its stage, and the command that tests it.
    stage: z.enum(["change", "complete", "build"]).optional(),
    test: text.optional(),
  }).strict(),
]);

export const Practice = z.object({
  title: text,
  learner: Learner,
  minutes: z.number().int().positive(), // the author's estimate (rule 11)
  objectives: z.array(z.object({ id, text })).min(1),
  // The demonstration this follows (rule 2); a module run fills it in.
  fits: z.object({ text, href: text }).optional(),
  sources: z.array(z.object({ id, title: text, url: z.url() })),
  task: text,
  setup: z.array(Work).optional(),
  // A coding practice (claude/specs/coding-practice.md): the learner works in `exercise/` beside this file, and
  // `solution/` holds the finished files. Commands run from inside `exercise/`.
  project: z.object({
    run: z.object({ text, code: text, answer: text }).strict(), // predict what the program does, then run it
    test: text, // runs every step's test
  }).strict().optional(),
  steps: z.array(Step).min(1),
  expected: z.object({ text, sources }).strict(),
  // Each check says what to look at again if it fails, and may point at the step to redo (rule 7).
  checks: z.array(z.object({ text, ifNot: text, step: id.optional() }).strict()),
  // The worked solution's self-explanation prompt and its model answer (rule 8).
  explain: text,
  answer: text,
});

export type Step = z.infer<typeof Step>;
export type Practice = z.infer<typeof Practice>;
export const isWorked = (s: Step): s is Extract<Step, { worked: true }> => "worked" in s;
