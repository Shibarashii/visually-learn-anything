import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { enter } from "../motion.ts";
import { FPS, beatAt, beatFrames, type Beat, type Scene } from "../storyboard.ts";
import { theme } from "../theme.ts";

type PromptScene = Extract<Scene, { primitive: "prompt" }>;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// The visible pause cue, drawn rather than written (on-screen text comes only from storyboard fields):
// a pause symbol over a bar that drains during the beat's silent `pauseSeconds`.
export const PauseCue: React.FC<{ beat: Beat; startFrame: number }> = ({ beat, startFrame }) => {
  const frame = useCurrentFrame();
  const end = startFrame + beatFrames(beat);
  // Linear on purpose: the bar shows time remaining, so it must drain at a constant rate.
  const left = interpolate(frame, [end - (beat.pauseSeconds ?? 0) * FPS, end], [1, 0], clamp);
  const bar = { width: 22, height: 80, borderRadius: 6, backgroundColor: theme.accent };
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 28 }}>
      <div style={{ display: "flex", gap: 22 }}>
        <div style={bar} />
        <div style={bar} />
      </div>
      <div style={{ width: 360, height: 10, borderRadius: 5, backgroundColor: theme.surface }}>
        <div style={{ width: `${left * 100}%`, height: "100%", borderRadius: 5, backgroundColor: theme.accent }} />
      </div>
    </div>
  );
};

// Pause and predict (generative activity): the question stays up while the learner thinks.
export const Prompt: React.FC<{ scene: PromptScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { index, startFrame } = beatAt(scene.beats, frame);
  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
        padding: "100px 160px",
        gap: 72,
        ...enter(frame),
      }}
    >
      <PauseCue beat={scene.beats[index]} startFrame={startFrame} />
      <div style={{ color: theme.text, fontFamily: theme.font, fontSize: 88, fontWeight: 700, lineHeight: 1.15, textAlign: "center" }}>
        {scene.question}
      </div>
    </AbsoluteFill>
  );
};
