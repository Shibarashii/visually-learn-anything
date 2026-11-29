// The only definition of the storyboard format (ADR 0001, ADR 0003).
// `lesson` is format-independent (reusable by readings/courses later); `video` is the Remotion-specific part.
import { z } from "zod";

const id = z.string().min(1);
const text = z.string().min(1);

// `audio` and `durationInSeconds` are filled in by scripts/tts.ts; storyboards are written without them.
export const Beat = z.object({
  narration: text,
  // One thing lit up at a time (signaling): a diagram node id, a compare panel id, or a code line number.
  highlight: id.optional(),
  sources: z.array(id).optional(),
  audio: text.optional(),
  durationInSeconds: z.number().positive().optional(),
  // Silence held after the narration: think time for prompts and before a quiz answer (generative activity).
  pauseSeconds: z.number().positive().optional(),
});

// Merrill (2002): problem-centred hook → activation → demonstration → application → integration,
// with pre-training ("key-terms", Mayer) before the demonstration for non-experts.
export const Role = z.enum(["hook", "activation", "key-terms", "demonstration", "application", "integration"]);

const scene = { id, role: Role, beats: z.array(Beat).min(1) };
// `icon` names a Lucide icon drawn above the label (representational graphic; the validator checks the name).
const labelled = z.object({ id, label: text, icon: id.optional() });

export const Scene = z.discriminatedUnion("primitive", [
  z.object({ ...scene, primitive: z.literal("title"), title: text }),
  z.object({ ...scene, primitive: z.literal("term-card"), term: text, gloss: text, icon: id.optional() }),
  z.object({ ...scene, primitive: z.literal("flow-diagram"), nodes: z.array(labelled).min(2), edges: z.array(z.tuple([id, id])) }),
  z.object({ ...scene, primitive: z.literal("compare"), panels: z.tuple([labelled, labelled]) }),
  z.object({ ...scene, primitive: z.literal("code"), code: text }),
  z.object({ ...scene, primitive: z.literal("prompt"), question: text }),
  z.object({ ...scene, primitive: z.literal("quiz"), items: z.array(z.object({ question: text, answer: text })).min(1) }),
  z.object({ ...scene, primitive: z.literal("recap"), points: z.array(text).min(1).max(4) }),
]);

export const Storyboard = z.object({
  lesson: z.object({
    topic: text,
    learner: z.object({
      prior: z.enum(["none", "some", "expert"]),
      goal: z.enum(["gist", "use"]),
    }),
    objectives: z.array(text).min(1),
    sources: z.array(z.object({ id, title: text, url: z.url() })),
  }),
  video: z.object({
    scenes: z.array(Scene).min(1),
  }),
});

export type Beat = z.infer<typeof Beat>;
export type Scene = z.infer<typeof Scene>;
export type Storyboard = z.infer<typeof Storyboard>;

// Before narration exists, estimate at 150 words per minute (spec: the validator budgets with this too).
export const WORDS_PER_SECOND = 2.5;
export const beatSeconds = (beat: Beat) =>
  beat.durationInSeconds ?? beat.narration.trim().split(/\s+/).length / WORDS_PER_SECOND;

// Video timing, shared by the renderer and the caption writer so both place beats on the same frames.
// Rounded up per beat so a narration clip is never cut short (temporal contiguity).
export const FPS = 30;
export const beatFrames = (beat: Beat) => Math.ceil((beatSeconds(beat) + (beat.pauseSeconds ?? 0)) * FPS);
export const sceneFrames = (scene: Scene) => scene.beats.reduce((frames, beat) => frames + beatFrames(beat), 0);
export const totalFrames = (storyboard: Storyboard) =>
  storyboard.video.scenes.reduce((frames, scene) => frames + sceneFrames(scene), 0);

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
