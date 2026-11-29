// The only definition of the storyboard format (ADR 0001, ADR 0003).
// Grows per task; T1 covers just enough to render a title scene.
import { z } from "zod";

export const Beat = z.object({
  narration: z.string().min(1),
  // ponytail: hand-set placeholder; T2 replaces it with the narration clip's real length.
  durationInSeconds: z.number().positive(),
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
export type Scene = z.infer<typeof Scene>;
export type Storyboard = z.infer<typeof Storyboard>;
