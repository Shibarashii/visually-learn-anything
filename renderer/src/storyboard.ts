// The only definition of the storyboard format (ADR 0001, ADR 0003).
// Grows per task; T1 covers just enough to render a title scene.
import { z } from "zod";

// `audio` and `durationInSeconds` are filled in by scripts/tts.ts; storyboards are written without them.
export const Beat = z.object({
  narration: z.string().min(1),
  audio: z.string().min(1).optional(),
  durationInSeconds: z.number().positive().optional(),
});

export const Scene = z.object({
  id: z.string().min(1),
  primitive: z.literal("title"),
  title: z.string().min(1),
  beats: z.array(Beat).min(1),
});

export const Storyboard = z.object({
  lesson: z.object({
    topic: z.string().min(1),
  }),
  video: z.object({
    scenes: z.array(Scene).min(1),
  }),
});

export type Beat = z.infer<typeof Beat>;

// Before narration exists, estimate at 150 words per minute (spec: the validator budgets with this too).
export const WORDS_PER_SECOND = 2.5;
export const beatSeconds = (beat: Beat) =>
  beat.durationInSeconds ?? beat.narration.trim().split(/\s+/).length / WORDS_PER_SECOND;
export type Scene = z.infer<typeof Scene>;
export type Storyboard = z.infer<typeof Storyboard>;
