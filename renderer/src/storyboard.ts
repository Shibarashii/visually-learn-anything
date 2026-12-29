// The only definition of the storyboard format (ADR 0001, ADR 0003).
// `lesson` is format-independent (reusable by readings/courses later); `video` is the Remotion-specific part.
import { z } from "zod";
import { LANGS } from "./code.ts";

const id = z.string().min(1);
const text = z.string().min(1);

// `audio` and `durationInSeconds` are filled in by scripts/tts.ts; storyboards are written without them.
// `scale` grows or shrinks a part around its pivot, or its box's centre (a rising dough, a growing bubble); 1 is as drawn.
// `opacity` fades a part partway and holds (T27b): a memory fading, a signal dimming. Fully gone is `hide`.
const Move = z.record(id, z.object({
  x: z.number().optional(), y: z.number().optional(), rotate: z.number().optional(), scale: z.number().positive().max(10).optional(),
  opacity: z.number().min(0.1).max(1).optional(),
}));
// The running line of a code trace (T26c): `{ "code-panel": 2 }` puts the code band and a pointer on line 2 (from 1)
// of that part's code panel; it holds until changed, and `null` clears it. Not a highlight (SPEC, Guo 2013).
// `[4, 7]` bands lines 4 to 7 instead, for a block the narration names, with the pointer on its first line.
const line = z.number().int().positive();
const Run = z.record(id, z.union([line, z.tuple([line, line]).refine(([a, b]) => a <= b, "a line range runs from its first line to its last")]).nullable());
// What a beat lights up: one id, or 2-3 illustration parts that act as one ("the server runs docker pull": the server and
// its command), lit together (T57, ADR 0019).
export const MAX_LIT = 3;
const Highlight = z.union([id, z.array(id).min(2).max(MAX_LIT)]);
export const litIds = (highlight: z.infer<typeof Highlight> | undefined): string[] => (highlight === undefined ? [] : [highlight].flat());
export const Beat = z.object({
  narration: text,
  // One focus at a time (signaling): a diagram node id, a compare panel id, a code line number, or a part or parts acting as one.
  highlight: Highlight.optional(),
  sources: z.array(id).optional(),
  audio: text.optional(),
  durationInSeconds: z.number().positive().optional(),
  // Silence held after the narration: think time for prompts and before a quiz answer (generative activity).
  pauseSeconds: z.number().positive().optional(),
  // Illustration scenes only: offsets parts from where they're drawn; each holds until moved again.
  move: Move.optional(),
  // Illustration scenes only: parts that appear on this beat, hidden before it (signaling, temporal contiguity).
  show: z.array(id).optional(),
  // Illustration scenes only: parts that fade out on this beat and stay hidden until shown again (a message
  // that's been delivered), so used things don't pile up (OmniManim's "remnant content").
  hide: z.array(id).optional(),
  // Illustration parts only: more changes spread evenly across the narration, one after another, for a mechanism
  // that runs many times (a window striding across a grid). The beat's own move, show and hide land first.
  // A step's `highlight` lights from that step and holds for later steps (T27a), so it lands when its thing happens.
  steps: z.array(z.object({ move: Move.optional(), show: z.array(id).optional(), hide: z.array(id).optional(), run: Run.optional(), highlight: Highlight.optional() })).min(1).optional(),
  // Illustration parts only: the running line of a code panel; it holds until changed (T26c).
  run: Run.optional(),
  // Illustration scenes with a `timeline` only: the mark the timeline's marker moves to on this beat; it holds (ADR 0009).
  time: text.optional(),
});

// Merrill (2002): problem-centred hook → activation → demonstration → application → integration,
// with pre-training ("key-terms", Mayer) before the demonstration for non-experts.
export const Role = z.enum(["hook", "activation", "key-terms", "demonstration", "application", "integration"]);

const scene = { id, role: Role, beats: z.array(Beat).min(1) };
// Colour coding: a palette hue (theme.ts) that the same thing keeps across scenes. Never blue, the highlight.
export const Hue = z.enum(["orange", "green", "violet", "teal", "rose"]);
// `icon` names a Phosphor icon (icons.ts) drawn above the label (representational graphic; the validator checks the name).
const labelled = z.object({ id, label: text, icon: id.optional(), color: Hue.optional() });

// Drawings are data, never SVG markup: this schema is the allow-list, and the renderer builds each element
// from these fields alone. Names follow SVG's own attributes. Colours are theme names, so contrast holds,
// and the accent is left for the highlight (signaling).
export const Paint = z.enum(["none", "surface", "fill", "line", "text"]);
const n = z.number();
const paint = { fill: Paint.optional(), stroke: Paint.optional(), strokeWidth: z.number().positive().max(40).optional() };
const points = z.string().regex(/^[\d\s,.eE+-]+$/, "use only numbers, commas and spaces");
export const Shape = z.discriminatedUnion("shape", [
  z.object({ shape: z.literal("rect"), x: n, y: n, width: z.number().positive(), height: z.number().positive(), rx: z.number().nonnegative().optional(), ...paint }),
  z.object({ shape: z.literal("circle"), cx: n, cy: n, r: z.number().positive(), ...paint }),
  z.object({ shape: z.literal("ellipse"), cx: n, cy: n, rx: z.number().positive(), ry: z.number().positive(), ...paint }),
  z.object({ shape: z.literal("line"), x1: n, y1: n, x2: n, y2: n, ...paint }),
  z.object({ shape: z.literal("polyline"), points, ...paint }),
  z.object({ shape: z.literal("polygon"), points, ...paint }),
  // A Phosphor icon (icons.ts) in a size × size square at (x, y), so a server looks like a server (the validator checks the name).
  z.object({ shape: z.literal("icon"), name: id, x: n, y: n, size: z.number().positive(), stroke: Paint.optional(), strokeWidth: z.number().positive().max(40).optional() }),
  // A kit thing (renderer/src/kit.ts, ADR 0005) drawn `size` wide with its top-left at (x, y), so common things are
  // drawn once and reviewed instead of redrawn every run (the validator checks the name).
  z.object({ shape: z.literal("thing"), name: id, x: n, y: n, size: z.number().positive() }),
  // A fetched drawing of one object (ADR 0008), saved with its credit by scripts/art.ts in the video folder's art/,
  // drawn `size` wide with its top-left at (x, y), its height in proportion. Restyled into the part's paints, or with its
  // own colours when `detailed`. Loaded as an image, so no fetched markup enters the page; the validator checks its
  // files and licence. `box` (the drawing's width and height) is filled in from its credit file by the renderer and
  // validator (withArtBoxes); storyboards are written without it.
  z.object({
    shape: z.literal("art"), name: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "use a kebab-case name"), x: n, y: n, size: z.number().positive(),
    detailed: z.boolean().optional(), box: z.tuple([z.number().positive(), z.number().positive()]).optional(),
  }),
  // A grid of values laid out by the renderer: pixels, weights, a feature map, an array. `null` leaves a cell empty;
  // `shade` darkens cells by value so the numbers also read as a picture
  // (`[min, max]` fixes the scale, so a one-cell part matches the grid it joins). Values are shown verbatim, like code.
  z.object({
    shape: z.literal("grid"), x: n, y: n, cell: z.number().positive(),
    values: z.array(z.array(z.union([z.number(), z.string().max(6), z.null()])).min(1).max(16)).min(1).max(16),
    shade: z.union([z.boolean(), z.tuple([n, n])]).optional(), stroke: Paint.optional(), strokeWidth: z.number().positive().max(40).optional(),
  }).refine((g) => g.values.every((row) => row.length === g.values[0].length), "every row needs the same number of values"),
  // Verbatim text in a drawing (code, a command, codons, a formula): a small code panel in the `code` primitive's look,
  // sized from its text with its top-left at (x, y). `size` is the font size. Shown verbatim like code, so its words
  // aren't counted against the on-screen limit (the validator checks it fits and stays readable).
  // `numbers` puts line numbers in a gutter, for code the narration points into by line ("line four").
  // `file` or `lang` draws it as an editor, with a name tab and that language's colours. `in` makes it an entry in that
  // terminal part instead, which places and sizes it (claude/specs/video-code-frames.md). `marks` names pieces of an
  // entry, `{ "publish": "-p 8080:80" }`, so a beat's `highlight` can light one inside the whole command.
  z.object({
    shape: z.literal("text"), x: n.optional(), y: n.optional(), text, size: z.number().positive().optional(), numbers: z.boolean().optional(), plain: z.boolean().optional(),
    in: id.optional(), marks: z.record(id, text).optional(), file: text.optional(), lang: z.enum(LANGS).optional(), stroke: Paint.optional(), strokeWidth: z.number().positive().max(40).optional(),
  }).refine((s) => s.in !== undefined || (s.x !== undefined && s.y !== undefined), "needs x and y (only an entry `in` a terminal has none)")
    .refine((s) => s.in === undefined || Object.keys(s).every((k) => ["shape", "in", "text", "marks"].includes(k)), "an entry `in` a terminal has only `text` and `marks`; the terminal places and sizes it")
    .refine((s) => s.marks === undefined || s.in !== undefined, "only an entry `in` a terminal has `marks`")
    .refine((s) => [s.file, s.lang, s.plain].filter(Boolean).length < 2, "use only one of `file`, `lang` and `plain`"),
  // A terminal, a fixed size from the start: entries (`text` shapes with `in`) stack in it in the order beats show them,
  // and the oldest rows slide out at the top when it's full.
  z.object({ shape: z.literal("terminal"), x: n, y: n, width: z.number().positive(), rows: z.number().int().min(4).max(16), size: z.number().positive().optional() }),
  z.object({ shape: z.literal("path"), d: z.string().regex(/^\s*[Mm][\sMmLlHhVvCcSsQqTtAaZz\d,.eE+-]*$/, "use only SVG path commands and numbers"), ...paint }),
]);
const xy = z.tuple([n, n]);
// Renderer-owned layout (ADR 0007): parts named in order are placed in a row, column or ring, centred in the `in`
// part's box or around `at`, `gap` apart. Each part is drawn in its own coordinates and moved there, label and all.
// `arrows` joins each item to the next (a chain or sequence).
export const Arrangement = z.object({
  parts: z.array(id).min(1), as: z.enum(["row", "column", "ring"]).optional(), in: id.optional(), at: z.tuple([z.number(), z.number()]).optional(),
  gap: z.number().nonnegative().optional(), arrows: z.boolean().optional(),
});
// Free arrows between any two parts, [from, to], drawn like an arrangement's arrows: for arrows that point back
// (a commit to its parent) or branch (two items from one), which a chain can't express. Both ends need a solid shape.
const arrows = { arrows: z.array(z.tuple([id, id])).optional() };
// A part with no shapes is a free-standing label (T21e): it shows, moves and highlights like any part.
export const Part = z.object({ id, color: Hue.optional(), label: text.optional(), labelAt: xy.optional(), pivot: xy.optional(), shapes: z.array(Shape).default([]) })
  .refine((p) => p.shapes.length > 0 || p.label !== undefined, "a part needs shapes, a label, or both");

// Never leave the picture (SPEC "One example, told well"): a hook, prompt, recap or quiz can keep a drawing on
// screen. `from` brings back an earlier illustration scene's parts as they ended; `parts` adds new ones (an answer
// drawn onto the picture). Beats' show, move and highlight work on both. The scene's text moves to a top band.
const Drawing = z.object({ from: id.optional(), parts: z.array(Part).optional(), arrange: z.array(Arrangement).optional(), ...arrows })
  .refine((d) => d.from !== undefined || (d.parts?.length ?? 0) > 0, "a drawing needs `from` or `parts`");
const drawing = { drawing: Drawing.optional() };

export const Scene = z.discriminatedUnion("primitive", [
  z.object({ ...scene, primitive: z.literal("title"), title: text, ...drawing }),
  z.object({ ...scene, primitive: z.literal("term-card"), term: text, gloss: text, icon: id.optional() }),
  z.object({ ...scene, primitive: z.literal("flow-diagram"), nodes: z.array(labelled).min(2), edges: z.array(z.tuple([id, id])) }),
  z.object({ ...scene, primitive: z.literal("compare"), panels: z.tuple([labelled, labelled]) }),
  z.object({ ...scene, primitive: z.literal("code"), code: text }),
  // The answer is shown on the last beat, after the question beat's pause (feedback; Wisniewski et al. 2020).
  z.object({ ...scene, primitive: z.literal("prompt"), question: text, answer: text, ...drawing }),
  z.object({ ...scene, primitive: z.literal("quiz"), items: z.array(z.object({ question: text, answer: text })).min(1), ...drawing }),
  z.object({ ...scene, primitive: z.literal("recap"), points: z.array(text).min(1).max(4), ...drawing }),
  // `timeline`: marks drawn as a strip along the bottom of the canvas, which beats' `time` moves a marker along (ADR 0009).
  // `schematic`: a graph or quantity sketched by hand, not plotted from a source's data; the renderer says so (T27c).
  z.object({
    ...scene, primitive: z.literal("illustration"), parts: z.array(Part).min(1), arrange: z.array(Arrangement).optional(), ...arrows,
    timeline: z.array(text).min(2).max(6).optional(), schematic: z.boolean().optional(),
  }),
  z.object({ ...scene, primitive: z.literal("cycle"), nodes: z.array(labelled).min(3).max(6) }),
  z.object({ ...scene, primitive: z.literal("stack"), layers: z.array(labelled).min(2).max(6) }),
  // Numbers are facts: every beat of a chart scene cites a source (validator).
  z.object({
    ...scene, primitive: z.literal("chart"), kind: z.enum(["bar", "line"]), unit: text.optional(),
    points: z.array(z.object({ id, label: text, value: z.number().nonnegative() })).min(2).max(8),
  }),
]);

// Who the lesson is for (SPEC step 1). Readings import it too (claude/specs/reading.md).
export const Learner = z.object({
  prior: z.enum(["none", "some", "expert"]),
  goal: z.enum(["gist", "use"]),
});

export const Storyboard = z.object({
  lesson: z.object({
    topic: text,
    learner: Learner,
    objectives: z.array(text).min(1),
    sources: z.array(z.object({ id, title: text, url: z.url() })),
  }),
  video: z.object({
    // A course's welcome (curriculum rule 18): orients rather than teaches, so it has no key terms, prompt or quiz.
    format: z.literal("welcome").optional(),
    scenes: z.array(Scene).min(1),
  }),
});

export type Beat = z.infer<typeof Beat>;
export type Shape = z.infer<typeof Shape>;
// The terminal a part is an entry in, if it is one.
export const terminalOf = (part: { shapes: Shape[] }) => { const [s] = part.shapes; return s?.shape === "text" ? s.in : undefined; };
// The pieces of a terminal entry a highlight can name.
export const marksOf = (part: { shapes: Shape[] }): Record<string, string> => { const [s] = part.shapes; return (s?.shape === "text" && s.marks) || {}; };
export type Part = z.infer<typeof Part>;
export type Arrangement = z.infer<typeof Arrangement>;
export type Paint = z.infer<typeof Paint>;
export type Hue = z.infer<typeof Hue>;
export type Scene = z.infer<typeof Scene>;
export type Storyboard = z.infer<typeof Storyboard>;

// Every art shape in a storyboard, in its illustration and drawing parts.
export const artShapes = (board: Storyboard) => board.video.scenes.flatMap((scene) =>
  (scene.primitive === "illustration" ? scene.parts : "drawing" in scene ? (scene.drawing?.parts ?? []) : [])
    .flatMap((p) => p.shapes.flatMap((s) => (s.shape === "art" ? [s] : []))));
// A copy of the storyboard with each art shape's `box` read from its credit file (missing ones stay square).
export const withArtBoxes = async (board: Storyboard, boxOf: (name: string) => Promise<[number, number] | undefined>): Promise<Storyboard> => {
  const copy: Storyboard = structuredClone(board);
  for (const s of artShapes(copy)) s.box = (await boxOf(s.name).catch(() => undefined)) ?? s.box;
  return copy;
};
// An art shape's height: `size` wide, in the drawing's proportions.
export const artHeight = (s: { size: number; box?: [number, number] }) => (s.box ? (s.size * s.box[1]) / s.box[0] : s.size);

// Before narration exists, estimate at 150 words per minute (spec: the validator budgets with this too).
export const WORDS_PER_SECOND = 2.5;
export const beatSeconds = (beat: Beat) =>
  beat.durationInSeconds ?? beat.narration.trim().split(/\s+/).length / WORDS_PER_SECOND;

// Video timing, shared by the renderer and the caption writer so both place beats on the same frames.
// Rounded up per beat so a narration clip is never cut short (temporal contiguity).
export const FPS = 30;
// A narration's sentences, each with when it starts (seconds into the beat): they share the beat's audio by length.
// Captions, sentence-timed steps and the validator's timing check all read this, so they agree.
// ponytail: proportional, not word-level. Against 80 real clips it ran about half a second early (T67), so a picture leads its words.
const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });
export const sentencesOf = (beat: Beat) => {
  const texts = [...segmenter.segment(beat.narration)].map((s) => s.segment.trim()).filter(Boolean);
  const total = texts.reduce((n, t) => n + t.length, 0);
  let chars = 0;
  return texts.map((text) => {
    const start = (beatSeconds(beat) * chars) / total;
    chars += text.length;
    return { text, start };
  });
};
export const beatFrames = (beat: Beat) => Math.ceil((beatSeconds(beat) + (beat.pauseSeconds ?? 0)) * FPS);
export const sceneFrames = (scene: Scene) => scene.beats.reduce((frames, beat) => frames + beatFrames(beat), 0);
// Every video opens and closes on a 3 s brand card the renderer adds (ADR 0012), so the lesson starts at INTRO_FRAMES.
export const INTRO_FRAMES = 90;
export const OUTRO_FRAMES = 90;
export const lessonFrames = (storyboard: Storyboard) =>
  storyboard.video.scenes.reduce((frames, scene) => frames + sceneFrames(scene), 0);
export const totalFrames = (storyboard: Storyboard) => INTRO_FRAMES + lessonFrames(storyboard) + OUTRO_FRAMES;

// Which beat is on screen at a frame within its scene, and the frame it started on.
export const beatAt = (beats: Beat[], frame: number) => {
  let startFrame = 0;
  for (const [index, beat] of beats.entries()) {
    const end = startFrame + beatFrames(beat);
    if (frame < end || index === beats.length - 1) return { index, startFrame };
    startFrame = end;
  }
  throw new Error("A scene needs at least one beat");
};
