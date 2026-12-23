// The only definition of the reading format (ADR 0013, claude/specs/reading.md). Prose is data, like drawings
// (ADR 0004), so the validator can see every part. Cross-reference and length rules live in scripts/validate-reading.ts.
import { z } from "zod";
import { frameFields } from "./code.ts";
import { Arrangement, Learner, Part, type Storyboard } from "./storyboard.ts";

const id = z.string().min(1);
const text = z.string().min(1);
const sources = z.array(id).optional();

// A block is exactly one of these: strict objects, so a block can't be two kinds at once.
export const Block = z.union([
  z.object({ text, sources }).strict(),
  // A figure is either the end state of a scene from one of the module's storyboards (path relative to the
  // reading.json), unlit unless `highlight` keeps the last beat's highlight for text that refers to it, or a drawing
  // of its own: an illustration's parts, drawn with nothing highlighted (reading.md, Open Questions 4 and 5).
  z.object({
    figure: z.union([
      z.object({ storyboard: text, scene: id, highlight: z.boolean().optional() }).strict(),
      z.object({ parts: z.array(Part).min(1), arrange: z.array(Arrangement).optional(), arrows: z.array(z.tuple([id, id])).optional() }).strict(),
    ]),
    caption: text, alt: text,
  }).strict(),
  // A worked example, one step per block, ending with a self-explanation prompt and its model answer (Bisra et al. 2018).
  z.object({ example: text, steps: z.array(z.object({ text, sources }).strict()).min(1), explain: text, answer: text, sources }).strict(),
  // Verbatim code, with the frame that says where it lives (claude/specs/code-frames.md).
  z.object({ code: text, ...frameFields }).strict(),
  // A "check yourself" question with a hidden answer (Hamaker 1986); practice, not marked.
  z.object({ check: text, answer: text, sources }).strict(),
]);

export const Reading = z.object({
  title: text,
  learner: Learner,
  objectives: z.array(z.object({ id, text })).min(1),
  // Where this reading sits in the module overview (curriculum rule 2); a module run fills it in.
  fits: z.object({ text, href: text }).optional(),
  sources: z.array(z.object({ id, title: text, url: z.url() })),
  terms: z.array(z.object({ term: text, definition: text, sources })).min(1).optional(),
  sections: z.array(z.object({ heading: text, objectives: z.array(id).min(1), blocks: z.array(Block).min(1) })).min(1),
  summary: z.array(text).min(1),
});

export type Block = z.infer<typeof Block>;
export type Figure = Extract<Block, { figure: unknown }>["figure"];
export type Reading = z.infer<typeof Reading>;

export const figuresOf = (r: Reading): Figure[] => r.sections.flatMap((s) => s.blocks.flatMap((b) => ("figure" in b ? [b.figure] : [])));
export const isDrawn = (f: Figure): f is Extract<Figure, { parts: unknown }> => "parts" in f;

// The reading's own drawings as a throwaway storyboard, one single-beat illustration scene each, with no highlight,
// so the renderer and the storyboard validator handle them as they would a video's (reading.md, Open Question 5).
// Scene `figure-N` is the Nth drawn figure in reading order.
export const drawnStoryboard = (r: Reading): Storyboard => ({
  lesson: { topic: r.title, learner: r.learner, objectives: r.objectives.map((o) => o.text), sources: r.sources },
  video: {
    scenes: figuresOf(r).filter(isDrawn).map((f, i) => ({
      id: `figure-${i + 1}`, role: "hook" as const, primitive: "illustration" as const, beats: [{ narration: "A figure." }], ...f,
    })),
  },
} as Storyboard);

// Words a reader reads: everything but code, the source list and the title.
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
export const blockWords = (b: Block): number =>
  "text" in b ? words(b.text)
  : "figure" in b ? words(b.caption)
  : "example" in b ? words(b.example) + b.steps.reduce((n, s) => n + words(s.text), 0) + words(b.explain) + words(b.answer)
  : "check" in b ? words(b.check) + words(b.answer)
  : 0;
export const sectionWords = (s: Reading["sections"][number]) => words(s.heading) + s.blocks.reduce((n, b) => n + blockWords(b), 0);
export const readingWords = (r: Reading) =>
  (r.terms ?? []).reduce((n, t) => n + words(t.term) + words(t.definition), 0)
  + (r.fits ? words(r.fits.text) : 0)
  + r.sections.reduce((n, s) => n + sectionWords(s), 0)
  + r.summary.reduce((n, s) => n + words(s), 0);

// Adults read English non-fiction silently at about 238 words a minute (Brysbaert 2019).
export const WORDS_PER_MINUTE = 238;
export const readingMinutes = (r: Reading) => Math.max(1, Math.ceil(readingWords(r) / WORDS_PER_MINUTE));

// Inline text allows only `code` and **bold** (reading.md, "Format"). Plain runs that still hold a backtick or
// double asterisk (unclosed, or nested), a Markdown link or an HTML tag are reported, not guessed at.
export type Run = { kind: "plain" | "code" | "bold"; value: string };
export const inlineRuns = (s: string): { runs: Run[]; problems: string[] } => {
  const runs: Run[] = [];
  const problems: string[] = [];
  let last = 0;
  for (const m of s.matchAll(/`([^`]+)`|\*\*([^*`]+)\*\*/g)) {
    if (m.index > last) runs.push({ kind: "plain", value: s.slice(last, m.index) });
    runs.push(m[1] !== undefined ? { kind: "code", value: m[1] } : { kind: "bold", value: m[2] });
    last = m.index + m[0].length;
  }
  if (last < s.length) runs.push({ kind: "plain", value: s.slice(last) });
  for (const r of runs.filter((r) => r.kind === "plain")) {
    if (r.value.includes("`") || r.value.includes("**")) problems.push("an unclosed or nested ` or **");
    if (/\]\(/.test(r.value)) problems.push("a Markdown link (cite a source id instead)");
    if (/<\/?[a-z]/i.test(r.value)) problems.push("an HTML tag");
  }
  return { runs, problems };
};
