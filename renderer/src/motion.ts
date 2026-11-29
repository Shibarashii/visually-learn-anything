import { spring, useCurrentFrame } from "remotion";
import { FPS, beatAt, type Beat } from "./storyboard.ts";

// All motion eases with one critically damped spring: fast start, soft landing, no overshoot.
// Bounce would draw attention to the motion itself (coherence). SPEC: Tech Stack → Look.
export const SETTLE_FRAMES = 15;
export const settle = (frame: number) =>
  spring({ frame, fps: FPS, config: { damping: 200 }, durationInFrames: SETTLE_FRAMES });

// Entrance: fade in while rising 24px into place. `delay` staggers elements (negative frames stay at 0).
export const enter = (frame: number, delay = 0) => {
  const t = settle(frame - delay);
  return { opacity: t, transform: `translateY(${(1 - t) * 24}px)` };
};

// Signaling: each beat lights up the one thing its `highlight` names. Returns, per id,
// focus (1 = lit) and readable (0 = dimmed because something else is lit), crossfading from the
// previous beat's state.
export const useHighlight = (beats: Beat[]) => {
  const frame = useCurrentFrame();
  const { index, startFrame } = beatAt(beats, frame);
  const current = beats[index].highlight;
  const previous = index > 0 ? beats[index - 1].highlight : current;
  // +1 so the boundary frame itself already moves toward the new highlight.
  const since = frame - startFrame + 1;
  const t = settle(since);
  const blend = (before: number, after: number) => before + (after - before) * t;
  return {
    previous,
    current,
    since, // frames into this beat, counting the boundary frame as 1
    focus: (id: string) => blend(previous === id ? 1 : 0, current === id ? 1 : 0),
    readable: (id: string) =>
      blend(previous === undefined || previous === id ? 1 : 0, current === undefined || current === id ? 1 : 0),
  };
};
