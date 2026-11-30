import { AbsoluteFill, interpolateColors, useCurrentFrame } from "remotion";
import { ICON_GAP, LABEL_PADDING, LINE_HEIGHT, layoutStack } from "../layout.ts";
import { enter, useHighlight } from "../motion.ts";
import type { Scene } from "../storyboard.ts";
import { theme } from "../theme.ts";
import { Icon } from "./Icon.tsx";

type StackScene = Extract<Scene, { primitive: "stack" }>;

// Layers (organizational graphic), top to bottom: the highlighted layer lights up while the rest dim.
// ponytail: no token between layers; add one if a lesson walks data down the stack.
export const Stack: React.FC<{ scene: StackScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { boxes, fontSize, iconSize } = layoutStack(scene.layers);
  const { focus, readable } = useHighlight(scene.beats);
  return (
    <AbsoluteFill>
      {scene.layers.map((layer, i) => {
        const box = boxes[layer.id];
        const ink = layer.color ? theme.palette[layer.color].ink : undefined;
        // A coloured layer keeps its colour when highlighted; only its label lights up (colour coding).
        const resting = interpolateColors(readable(layer.id), [0, 1], [theme.textDim, theme.text]);
        const labelColor = ink ? interpolateColors(focus(layer.id), [0, 1], [resting, theme.accent]) : resting;
        return (
          <div
            key={layer.id}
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
              border: `4px solid ${interpolateColors(focus(layer.id), [0, 1], [ink ?? theme.line, ink ?? theme.accent])}`,
              backgroundColor: theme.surface,
              color: labelColor,
              fontFamily: theme.font,
              fontSize,
              fontWeight: 600,
              lineHeight: LINE_HEIGHT,
              textAlign: "center",
            }}
          >
            {layer.icon && iconSize ? <Icon name={layer.icon} size={iconSize} color={interpolateColors(focus(layer.id), [0, 1], [ink ?? labelColor, ink ?? theme.accent])} /> : null}
            <div>{layer.label}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
