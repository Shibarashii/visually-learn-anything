import { AbsoluteFill, useCurrentFrame } from "remotion";
import { enter, pauseLeft } from "../motion.ts";
import { beatAt, type Beat, type Scene } from "../storyboard.ts";
import { theme } from "../theme.ts";

type PromptScene = Extract<Scene, { primitive: "prompt" }>;

// The visible pause cue, drawn rather than written (on-screen text comes only from storyboard fields):
// a pause symbol over a bar that drains during the beat's silent `pauseSeconds`.
export const PauseCue: React.FC<{ beat: Beat; startFrame: number }> = ({ beat, startFrame }) => {
  const frame = useCurrentFrame();
  const left = pauseLeft(beat, startFrame, frame);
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

// Pause and predict (generative activity): the question stays up while the learner thinks, then the
// last beat shows the answer as the narration gives it (feedback), as in the quiz.
export const Prompt: React.FC<{ scene: PromptScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { index, startFrame } = beatAt(scene.beats, frame);
  const revealed = scene.beats.length > 1 && index === scene.beats.length - 1;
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
      <div style={{ color: theme.text, fontFamily: theme.font, fontSize: 88, fontWeight: 700, lineHeight: 1.15, textAlign: "center" }}>
        {scene.question}
      </div>
      {/* Fixed height so the question doesn't jump when the pause cue gives way to the answer. */}
      <div style={{ height: 200, display: "flex", alignItems: "flex-start", justifyContent: "center" }}>
        {revealed ? (
          <div style={{ color: theme.accent, fontFamily: theme.font, fontSize: 76, fontWeight: 600, lineHeight: 1.2, textAlign: "center", ...enter(frame - startFrame + 1) }}>
            {scene.answer}
          </div>
        ) : (
          <PauseCue beat={scene.beats[index]} startFrame={startFrame} />
        )}
      </div>
    </AbsoluteFill>
  );
};
