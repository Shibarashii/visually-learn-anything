import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import type { Scene } from "../storyboard.ts";
import { theme } from "../theme.ts";

type RecapScene = Extract<Scene, { primitive: "recap" }>;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const STAGGER = 12; // frames between points appearing

// Integration: up to 4 short points, appearing one after another down the left of the safe area.
export const Recap: React.FC<{ scene: RecapScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ justifyContent: "center", padding: "100px 260px", gap: 56, fontFamily: theme.font }}>
      {scene.points.map((point, i) => {
        const t = interpolate(frame - i * STAGGER, [0, 12], [0, 1], clamp);
        return (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 40, opacity: t, transform: `translateX(${(1 - t) * -40}px)` }}>
            <div style={{ flex: "none", width: 28, height: 28, borderRadius: 14, backgroundColor: theme.accent }} />
            <div style={{ color: theme.text, fontSize: 80, fontWeight: 600, lineHeight: 1.15 }}>{point}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
