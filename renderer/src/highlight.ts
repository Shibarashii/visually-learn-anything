import { interpolate, useCurrentFrame } from "remotion";
import { beatAt, type Beat } from "./storyboard.ts";

const CROSSFADE = 6; // frames for the highlight to move, starting exactly on the beat boundary
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// Signaling: each beat lights up the one thing its `highlight` names. Returns, per id,
// focus (1 = lit) and readable (0 = dimmed because something else is lit), crossfading from the
// previous beat's state.
export const useHighlight = (beats: Beat[]) => {
  const frame = useCurrentFrame();
  const { index, startFrame } = beatAt(beats, frame);
  const current = beats[index].highlight;
  const previous = index > 0 ? beats[index - 1].highlight : current;
  // +1 so the boundary frame itself already moves toward the new highlight.
  const t = interpolate(frame - startFrame + 1, [0, CROSSFADE], [0, 1], clamp);
  const blend = (before: number, after: number) => before + (after - before) * t;
  return {
    focus: (id: string) => blend(previous === id ? 1 : 0, current === id ? 1 : 0),
    readable: (id: string) =>
      blend(previous === undefined || previous === id ? 1 : 0, current === undefined || current === id ? 1 : 0),
  };
};
