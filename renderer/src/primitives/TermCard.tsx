import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import type { Scene } from "../storyboard.ts";
import { theme } from "../theme.ts";

type TermScene = Extract<Scene, { primitive: "term-card" }>;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// Pre-training: the term in large type with its one-line gloss underneath, so the name is learned
// before the mechanism uses it.
export const TermCard: React.FC<{ scene: TermScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{ justifyContent: "center", alignItems: "center", padding: "100px 160px", gap: 40, fontFamily: theme.font, textAlign: "center" }}
    >
      <div style={{ opacity: interpolate(frame, [0, 12], [0, 1], clamp), color: theme.text, fontSize: 140, fontWeight: 700, lineHeight: 1.1 }}>
        {scene.term}
      </div>
      <div style={{ width: 160, height: 6, borderRadius: 3, backgroundColor: theme.accent, opacity: interpolate(frame, [6, 18], [0, 1], clamp) }} />
      <div style={{ opacity: interpolate(frame, [12, 24], [0, 1], clamp), color: theme.textDim, fontSize: 64, fontWeight: 500, lineHeight: 1.25, maxWidth: 1400 }}>
        {scene.gloss}
      </div>
    </AbsoluteFill>
  );
};
