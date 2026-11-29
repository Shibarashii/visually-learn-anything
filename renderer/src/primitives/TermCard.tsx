import { AbsoluteFill, useCurrentFrame } from "remotion";
import { enter } from "../motion.ts";
import type { Scene } from "../storyboard.ts";
import { theme } from "../theme.ts";
import { Icon } from "./Icon.tsx";

type TermScene = Extract<Scene, { primitive: "term-card" }>;

// Pre-training: the term in large type with its one-line gloss underneath, so the name is learned
// before the mechanism uses it.
export const TermCard: React.FC<{ scene: TermScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{ justifyContent: "center", alignItems: "center", padding: "100px 160px", gap: 40, fontFamily: theme.font, textAlign: "center" }}
    >
      {scene.icon ? (
        <div style={enter(frame)}>
          <Icon name={scene.icon} size={160} color={theme.text} />
        </div>
      ) : null}
      <div style={{ ...enter(frame), color: theme.text, fontSize: 140, fontWeight: 700, lineHeight: 1.1 }}>
        {scene.term}
      </div>
      <div style={{ width: 160, height: 6, borderRadius: 3, backgroundColor: theme.accent, ...enter(frame, 6) }} />
      <div style={{ ...enter(frame, 12), color: theme.textDim, fontSize: 64, fontWeight: 500, lineHeight: 1.25, maxWidth: 1400 }}>
        {scene.gloss}
      </div>
    </AbsoluteFill>
  );
};
