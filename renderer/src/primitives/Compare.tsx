import { AbsoluteFill, interpolate, interpolateColors, useCurrentFrame } from "remotion";
import { useHighlight } from "../highlight.ts";
import type { Scene } from "../storyboard.ts";
import { theme } from "../theme.ts";

type CompareScene = Extract<Scene, { primitive: "compare" }>;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// Two labelled panels side by side; a beat's `highlight` names the panel being discussed.
export const Compare: React.FC<{ scene: CompareScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { focus, readable } = useHighlight(scene.beats);
  return (
    <AbsoluteFill
      style={{ flexDirection: "row", padding: "100px 160px", gap: 64, opacity: interpolate(frame, [0, 10], [0, 1], clamp) }}
    >
      {scene.panels.map((panel) => (
        <div
          key={panel.id}
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 56,
            borderRadius: 28,
            border: `6px solid ${interpolateColors(focus(panel.id), [0, 1], [theme.line, theme.accent])}`,
            backgroundColor: theme.surface,
            color: interpolateColors(readable(panel.id), [0, 1], [theme.textDim, theme.text]),
            fontFamily: theme.font,
            fontSize: 72,
            fontWeight: 700,
            lineHeight: 1.15,
            textAlign: "center",
          }}
        >
          {panel.label}
        </div>
      ))}
    </AbsoluteFill>
  );
};
