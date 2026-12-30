import { AbsoluteFill, useCurrentFrame } from "remotion";
import { BOX_BORDER, ICON_GAP, LABEL_PADDING, LINE_HEIGHT, layoutStack } from "../layout.ts";
import { enter, useHighlight, CROWD } from "../motion.ts";
import type { Scene } from "../storyboard.ts";
import { theme } from "../theme.ts";
import { boxLook } from "./FlowDiagram.tsx";
import { Icon } from "./Icon.tsx";

type StackScene = Extract<Scene, { primitive: "stack" }>;

// Layers (organizational graphic), top to bottom, highlighted like any box (boxLook).
// ponytail: no token between layers; add one if a lesson walks data down the stack.
export const Stack: React.FC<{ scene: StackScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { boxes, fontSize, iconSize } = layoutStack(scene.layers);
  const { focus, readable } = useHighlight(scene.beats, () => scene.layers.length > CROWD);
  return (
    <AbsoluteFill>
      {scene.layers.map((layer, i) => {
        const box = boxes[layer.id];
        const look = boxLook(layer.color, focus(layer.id), readable(layer.id));
        return (
          <div
            key={layer.id}
            data-geo="part"
            data-geo-id={layer.id}
            style={{
              ...enter(frame, i * 4),
              position: "absolute",
              left: box.x,
              top: box.y,
              width: box.width,
              height: box.height,
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: ICON_GAP,
              padding: `0 ${LABEL_PADDING}px`,
              borderRadius: 20,
              border: `${BOX_BORDER}px solid ${look.border}`,
              backgroundColor: look.fill,
              boxShadow: look.halo,
              fontFamily: theme.font,
              fontSize,
              fontWeight: 600,
              lineHeight: LINE_HEIGHT,
              textAlign: "center",
            }}
          >
            {layer.icon && iconSize ? <Icon name={layer.icon} size={iconSize} color={look.icon} /> : null}
            <div><span data-geo="label" data-geo-id={layer.id} style={look.label}>{layer.label}</span></div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
