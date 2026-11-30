import { AbsoluteFill, useCurrentFrame } from "remotion";
import { settle } from "../motion.ts";
import type { Scene } from "../storyboard.ts";
import { theme } from "../theme.ts";
import { WithDrawing } from "./WithDrawing.tsx";

type RecapScene = Extract<Scene, { primitive: "recap" }>;
const STAGGER = 12; // frames between points appearing

// Integration: up to 4 short points, appearing one after another down the left of the safe area.
export const Recap: React.FC<{ scenes: Scene[]; scene: RecapScene }> = ({ scenes, scene }) => {
  const frame = useCurrentFrame();
  if (scene.drawing) {
    // Over a drawing, the points run as one row in the band, still appearing one after another.
    return (
      <WithDrawing scenes={scenes} scene={scene}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "16px 48px" }}>
          {scene.points.map((point, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 16, opacity: settle(frame - i * STAGGER) }}>
              <div style={{ flex: "none", width: 18, height: 18, borderRadius: 9, backgroundColor: theme.accent }} />
              <div style={{ color: theme.text, fontSize: 48, fontWeight: 600 }}>{point}</div>
            </div>
          ))}
        </div>
      </WithDrawing>
    );
  }
  return (
    <AbsoluteFill style={{ justifyContent: "center", padding: "100px 260px", gap: 56, fontFamily: theme.font }}>
      {scene.points.map((point, i) => {
        const t = settle(frame - i * STAGGER);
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
