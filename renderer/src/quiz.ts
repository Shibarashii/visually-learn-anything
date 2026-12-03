// The only definition of the quiz format (ADR 0013, claude/specs/quiz.md). A quiz carries its own objectives and
// sources, so its page works alone. Cross-reference rules (unknown ids, option counts) live in scripts/validate-quiz.ts.
import { z } from "zod";

const id = z.string().min(1);
const text = z.string().min(1);
const sources = z.array(id).optional();

const Option = z.object({ text, correct: z.boolean().optional(), why: text, sources });
const common = { id, objective: id, review: z.boolean().optional(), prompt: text };

export const Question = z.discriminatedUnion("type", [
  z.object({ ...common, type: z.literal("single"), options: z.array(Option) }),
  z.object({ ...common, type: z.literal("multiple"), options: z.array(Option) }),
  z.object({ ...common, type: z.literal("number"), answer: z.number(), tolerance: z.number(), unit: text.optional(), why: text, sources }),
  z.object({ ...common, type: z.literal("exact"), accept: z.array(text), why: text, sources }),
]);

export const Quiz = z.object({
  title: text,
  objectives: z.array(z.object({
    id, text,
    // Where to go back to when this objective scores below mastery (quiz.md rule 6); a module run fills it in.
    revisit: z.array(z.object({ label: text, href: text })).optional(),
  })).min(1),
  sources: z.array(z.object({ id, title: text, url: z.url() })),
  questions: z.array(Question),
});

export type Quiz = z.infer<typeof Quiz>;
export type Question = z.infer<typeof Question>;
