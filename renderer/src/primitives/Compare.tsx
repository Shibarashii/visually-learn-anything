import { AbsoluteFill, useCurrentFrame } from "remotion";
import { enter, useHighlight, CROWD } from "../motion.ts";
import type { Scene } from "../storyboard.ts";
import { theme } from "../theme.ts";
import { boxLook } from "./FlowDiagram.tsx";
import { Icon } from "./Icon.tsx";

type CompareScene = Extract<Scene, { primitive: "compare" }>;

// Two labelled panels side by side; a beat's `highlight` names the panel being discussed.
export const Compare: React.FC<{ scene: CompareScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { focus, readable } = useHighlight(scene.beats, () => scene.panels.length > CROWD);
  return (
    <AbsoluteFill
      style={{ flexDirection: "row", padding: "100px 160px", gap: 64, ...enter(frame) }}
    >
      {scene.panels.map((panel) => {
        const look = boxLook(panel.color, focus(panel.id), readable(panel.id));
        return (
        <div
          key={panel.id}
          data-geo="part"
          data-geo-id={panel.id}
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            gap: 40,
            alignItems: "center",
            justifyContent: "center",
            padding: 56,
            borderRadius: 28,
            border: `6px solid ${look.border}`,
            backgroundColor: look.fill,
            boxShadow: look.halo,
            fontFamily: theme.font,
            fontSize: 72,
            fontWeight: 700,
            lineHeight: 1.15,
            textAlign: "center",
          }}
        >
          {panel.icon ? <Icon name={panel.icon} size={144} color={look.icon} /> : null}
          <div><span data-geo="label" data-geo-id={panel.id} style={look.label}>{panel.label}</span></div>
        </div>
        );
      })}
    </AbsoluteFill>
  );
};
