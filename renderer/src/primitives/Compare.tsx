import { AbsoluteFill, interpolateColors, useCurrentFrame } from "remotion";
import { enter, useHighlight } from "../motion.ts";
import type { Scene } from "../storyboard.ts";
import { theme } from "../theme.ts";
import { Icon } from "./Icon.tsx";

type CompareScene = Extract<Scene, { primitive: "compare" }>;

// Two labelled panels side by side; a beat's `highlight` names the panel being discussed.
export const Compare: React.FC<{ scene: CompareScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { focus, readable } = useHighlight(scene.beats);
  return (
    <AbsoluteFill
      style={{ flexDirection: "row", padding: "100px 160px", gap: 64, ...enter(frame) }}
    >
      {scene.panels.map((panel) => {
        const ink = panel.color ? theme.palette[panel.color].ink : undefined;
        // A coloured panel keeps its colour when highlighted; only its label lights up (colour coding).
        const resting = interpolateColors(readable(panel.id), [0, 1], [theme.textDim, theme.text]);
        const labelColor = ink ? interpolateColors(focus(panel.id), [0, 1], [resting, theme.accent]) : resting;
        return (
        <div
          key={panel.id}
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            gap: 40,
            alignItems: "center",
            justifyContent: "center",
            padding: 56,
            borderRadius: 28,
            border: `6px solid ${interpolateColors(focus(panel.id), [0, 1], [ink ?? theme.line, ink ?? theme.accent])}`,
            backgroundColor: theme.surface,
            color: labelColor,
            fontFamily: theme.font,
            fontSize: 72,
            fontWeight: 700,
            lineHeight: 1.15,
            textAlign: "center",
          }}
        >
          {panel.icon ? <Icon name={panel.icon} size={144} color={interpolateColors(focus(panel.id), [0, 1], [ink ?? labelColor, ink ?? theme.accent])} /> : null}
          <div>{panel.label}</div>
        </div>
        );
      })}
    </AbsoluteFill>
  );
};
