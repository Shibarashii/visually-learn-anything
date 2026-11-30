import { interpolate, spring, useCurrentFrame } from "remotion";
import { FPS, beatAt, beatFrames, beatSeconds, type Beat, type Part, type Scene } from "./storyboard.ts";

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

// Illustration parts: where each moved part sits during a beat. A move sets only the fields it names
// and holds until a later beat moves that part again; `{ "y": 0 }` sends it home.
export type Pose = { x: number; y: number; rotate: number };
export const HOME: Pose = { x: 0, y: 0, rotate: 0 };
export const posesAt = (beats: Beat[], index: number) => {
  const poses: Record<string, Pose> = {};
  for (const beat of beats.slice(0, Math.max(0, index + 1))) {
    for (const [part, move] of Object.entries(beat.move ?? {})) poses[part] = { ...HOME, ...poses[part], ...move };
  }
  return poses;
};

// Parts named in any beat's `show` are hidden until that beat, then fade in with the settle spring and stay.
// Parts never named in a `show` are always visible.
export const partOpacity = (beats: Beat[], index: number, since: number) => {
  const first = new Map<string, number>();
  beats.forEach((beat, i) => beat.show?.forEach((id) => first.has(id) || first.set(id, i)));
  return (id: string) => {
    const at = first.get(id);
    return at === undefined || at < index ? 1 : at === index ? settle(since) : 0;
  };
};

export const partTransform = (pose: Pose, pivot: [number, number] | undefined) =>
  `translate(${pose.x} ${pose.y})` + (pivot && pose.rotate ? ` rotate(${pose.rotate} ${pivot[0]} ${pivot[1]})` : "");

// How much of a beat's silent pause is left (1 → 0), for the pause cue's bar. Linear on purpose: the bar
// shows time remaining, so it drains at a constant rate. A beat with no pause shows it empty.
export const pauseLeft = (beat: Beat, startFrame: number, frame: number) => {
  const end = startFrame + beatFrames(beat);
  const pause = (beat.pauseSeconds ?? 0) * FPS;
  return pause > 0 ? interpolate(frame, [end - pause, end], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
};

// A beat's `steps` as beats of their own, for moving and showing parts: the beat's start, then one per step, splitting
// its narration evenly (the pause goes to the last). Frame counts add up to the beat's own, so audio stays in sync.
// Durations sit half a frame under a whole frame, so beatFrames' rounding up gives back exactly that frame count.
export const expandSteps = (beats: Beat[]): Beat[] =>
  beats.flatMap(({ steps, ...beat }) => {
    if (!steps) return [beat];
    const total = beatFrames(beat);
    const each = Math.floor(Math.min(total, Math.ceil(beatSeconds(beat) * FPS)) / (steps.length + 1));
    const frames = [...steps.map(() => each), total - each * steps.length];
    const seconds = (f: number) => ({ durationInSeconds: (f - 0.5) / FPS, pauseSeconds: undefined });
    return [
      { ...beat, ...seconds(frames[0]) },
      ...steps.map((step, i) => ({ narration: beat.narration, highlight: beat.highlight, ...step, ...seconds(frames[i + 1]) })),
    ];
  });

// The parts a scene draws, and where each starts. An illustration starts from its own drawn positions. A scene
// with a `drawing` brings back its `from` scene's parts as that scene ended (build the picture up and keep it),
// then adds its own parts. Its beats move parts on from there.
export const drawingOf = (scenes: Scene[], scene: Scene): { parts: Part[]; base: Record<string, Pose> } => {
  if (scene.primitive === "illustration") return { parts: scene.parts, base: {} };
  const drawing = "drawing" in scene ? scene.drawing : undefined;
  const from = scenes.find((s) => s.id === drawing?.from);
  const reused = from?.primitive === "illustration" ? from : undefined;
  return {
    parts: [...(reused?.parts ?? []), ...(drawing?.parts ?? [])],
    base: reused ? posesAt(expandSteps(reused.beats), expandSteps(reused.beats).length - 1) : {},
  };
};
