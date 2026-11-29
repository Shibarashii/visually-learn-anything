import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { beatAt, type Scene } from "../storyboard.ts";
import { theme } from "../theme.ts";
import { PauseCue } from "./Prompt.tsx";

type QuizScene = Extract<Scene, { primitive: "quiz" }>;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// Recall practice. Beats pair with items (the validator checks 2 per item): the ask beat narrates the
// question and holds for its pauseSeconds; the answer appears as the answer beat starts speaking it.
export const Quiz: React.FC<{ scene: QuizScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { index, startFrame } = beatAt(scene.beats, frame);
  const item = scene.items[Math.min(Math.floor(index / 2), scene.items.length - 1)];
  const revealed = index % 2 === 1;
  // Fades the question in on its ask beat, and the answer in on its answer beat (+1: moving on the boundary frame).
  const shown = interpolate(frame - startFrame + 1, [0, 10], [0, 1], clamp);

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "100px 160px", gap: 64, fontFamily: theme.font, textAlign: "center" }}>
      <div style={{ color: theme.text, fontSize: 88, fontWeight: 700, lineHeight: 1.15, opacity: revealed ? 1 : shown }}>{item.question}</div>
      {/* Fixed height so the question doesn't jump when the pause cue gives way to the answer. */}
      <div style={{ height: 200, display: "flex", alignItems: "flex-start", justifyContent: "center" }}>
        {revealed ? (
          <div style={{ color: theme.accent, fontSize: 76, fontWeight: 600, lineHeight: 1.2, opacity: shown }}>{item.answer}</div>
        ) : (
          <PauseCue beat={scene.beats[index]} startFrame={startFrame} />
        )}
      </div>
    </AbsoluteFill>
  );
};
