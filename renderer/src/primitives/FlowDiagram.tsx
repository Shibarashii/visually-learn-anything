import { AbsoluteFill, interpolateColors, useCurrentFrame } from "remotion";
import { ICON_GAP, LABEL_PADDING, LINE_HEIGHT, arrowBetween, arrowHead, layoutFlow, tokenEdge, tokenPosition, type Box } from "../layout.ts";
import { SETTLE_FRAMES, enter, settle, useHighlight } from "../motion.ts";
import type { Hue, Scene } from "../storyboard.ts";
import { theme } from "../theme.ts";
import { Icon } from "./Icon.tsx";

type FlowScene = Extract<Scene, { primitive: "flow-diagram" }>;

const BORDER = 4;
export const TOKEN_RADIUS = 14;

// A labelled node: border lights up with focus, label dims while another node is highlighted.
// Shared by flow diagrams and cycles.
// A `color` draws the border and icon in that hue (colour coding) and keeps it when highlighted; then only the
// label lights up in the accent, so colour always means the same thing.
export const NodeBox: React.FC<{ box: Box; label: string; icon?: string; color?: Hue; iconSize: number; fontSize: number; focus: number; readable: number }> = (
  { box, label, icon, color, iconSize, fontSize, focus, readable },
) => {
  const ink = color ? theme.palette[color].ink : undefined;
  const resting = interpolateColors(readable, [0, 1], [theme.textDim, theme.text]);
  const labelColor = ink ? interpolateColors(focus, [0, 1], [resting, theme.accent]) : resting;
  return (
    <div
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
        border: `${BORDER}px solid ${ink ?? interpolateColors(focus, [0, 1], [theme.line, theme.accent])}`,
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
      {icon && iconSize ? <Icon name={icon} size={iconSize} color={ink ?? interpolateColors(focus, [0, 1], [labelColor, theme.accent])} /> : null}
      <div>{label}</div>
    </div>
  );
};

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
          return (
            <g key={`${from}-${to}`}>
              <line x1={x1} y1={y1} x2={x2 - 10 * Math.cos(angle)} y2={y2 - 10 * Math.sin(angle)} stroke={color} strokeWidth={5} />
              <polygon points={arrowHead(x2, y2, angle)} fill={color} />
            </g>
          );
        })}
        {token ? <circle cx={token.x} cy={token.y} r={TOKEN_RADIUS} fill={theme.accent} opacity={1 - settle(since - SETTLE_FRAMES)} /> : null}
      </svg>
      {scene.nodes.map((node) => (
        <NodeBox key={node.id} box={boxes[node.id]} label={node.label} icon={node.icon} color={node.color} iconSize={iconSize} fontSize={fontSize} focus={focus(node.id)} readable={readable(node.id)} />
      ))}
    </AbsoluteFill>
  );
};
