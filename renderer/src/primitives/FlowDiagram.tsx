import { AbsoluteFill, interpolateColors, useCurrentFrame } from "remotion";
import { ICON_GAP, LABEL_PADDING, LINE_HEIGHT, arrowBetween, layoutFlow, tokenEdge, tokenPosition } from "../layout.ts";
import { SETTLE_FRAMES, enter, settle, useHighlight } from "../motion.ts";
import type { Scene } from "../storyboard.ts";
import { theme } from "../theme.ts";
import { Icon } from "./Icon.tsx";

type FlowScene = Extract<Scene, { primitive: "flow-diagram" }>;

const BORDER = 4;
const TOKEN_RADIUS = 14;

// Labels sit on their nodes (spatial contiguity). Each beat lights up the node it names, plus the
// arrows leading into it, while the rest dims but stays readable (signaling). No legend.
// When the highlight moves along an arrow, a token travels it as the narration describes the step
// (transformational graphic, temporal contiguity), then fades once it has arrived.
export const FlowDiagram: React.FC<{ scene: FlowScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { boxes, fontSize, iconSize } = layoutFlow(scene.nodes, scene.edges);
  const { focus, readable, previous, current, since } = useHighlight(scene.beats);
  const edge = tokenEdge(previous, current, scene.edges);
  const token = edge && boxes[edge[0]] && boxes[edge[1]] ? tokenPosition(boxes[edge[0]], boxes[edge[1]], settle(since)) : null;

  return (
    <AbsoluteFill style={enter(frame)}>
      <svg width="100%" height="100%" style={{ position: "absolute" }}>
        {scene.edges.map(([from, to]) => {
          if (!boxes[from] || !boxes[to]) return null;
          const { x1, y1, x2, y2 } = arrowBetween(boxes[from], boxes[to]);
          const color = interpolateColors(focus(to), [0, 1], [theme.line, theme.accent]);
          const angle = Math.atan2(y2 - y1, x2 - x1);
          const head = (offset: number) => `${x2 - 22 * Math.cos(angle + offset)},${y2 - 22 * Math.sin(angle + offset)}`;
          return (
            <g key={`${from}-${to}`}>
              <line x1={x1} y1={y1} x2={x2 - 10 * Math.cos(angle)} y2={y2 - 10 * Math.sin(angle)} stroke={color} strokeWidth={5} />
              <polygon points={`${x2},${y2} ${head(0.45)} ${head(-0.45)}`} fill={color} />
            </g>
          );
        })}
        {token ? <circle cx={token.x} cy={token.y} r={TOKEN_RADIUS} fill={theme.accent} opacity={1 - settle(since - SETTLE_FRAMES)} /> : null}
      </svg>
      {scene.nodes.map((node) => {
        const box = boxes[node.id];
        const labelColor = interpolateColors(readable(node.id), [0, 1], [theme.textDim, theme.text]);
        return (
          <div
            key={node.id}
            style={{
              position: "absolute",
              left: box.x,
              top: box.y,
              width: box.width,
              height: box.height,
              boxSizing: "border-box",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: ICON_GAP,
              padding: `0 ${LABEL_PADDING}px`,
              borderRadius: 20,
              border: `${BORDER}px solid ${interpolateColors(focus(node.id), [0, 1], [theme.line, theme.accent])}`,
              backgroundColor: theme.surface,
              color: labelColor,
              fontFamily: theme.font,
              fontSize,
              fontWeight: 600,
              lineHeight: LINE_HEIGHT,
              textAlign: "center",
              overflowWrap: "anywhere", // last resort if a word is longer than the box at the minimum size
            }}
          >
            {node.icon && iconSize ? (
              <Icon name={node.icon} size={iconSize} color={interpolateColors(focus(node.id), [0, 1], [labelColor, theme.accent])} />
            ) : null}
            <div>{node.label}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
