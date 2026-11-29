import { AbsoluteFill, useCurrentFrame } from "remotion";
import { enter } from "../motion.ts";
import { beatAt, type Scene } from "../storyboard.ts";
import { theme } from "../theme.ts";
import { PauseCue } from "./Prompt.tsx";

type QuizScene = Extract<Scene, { primitive: "quiz" }>;

// Recall practice. Beats pair with items (the validator checks 2 per item): the ask beat narrates the
// question and holds for its pauseSeconds; the answer appears as the answer beat starts speaking it.
export const Quiz: React.FC<{ scene: QuizScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { index, startFrame } = beatAt(scene.beats, frame);
  const item = scene.items[Math.min(Math.floor(index / 2), scene.items.length - 1)];
  const revealed = index % 2 === 1;
  // The question enters on its ask beat, the answer on its answer beat (+1: moving on the boundary frame).
  const shown = enter(frame - startFrame + 1);

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "100px 160px", gap: 64, fontFamily: theme.font, textAlign: "center" }}>
      <div style={{ color: theme.text, fontSize: 88, fontWeight: 700, lineHeight: 1.15, ...(revealed ? {} : shown) }}>{item.question}</div>
      {/* Fixed height so the question doesn't jump when the pause cue gives way to the answer. */}
      <div style={{ height: 200, display: "flex", alignItems: "flex-start", justifyContent: "center" }}>
        {revealed ? (
          <div style={{ color: theme.accent, fontSize: 76, fontWeight: 600, lineHeight: 1.2, ...shown }}>{item.answer}</div>
        ) : (
          <PauseCue beat={scene.beats[index]} startFrame={startFrame} />
        )}
      </div>
    </AbsoluteFill>
  );
};
