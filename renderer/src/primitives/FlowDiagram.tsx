import { AbsoluteFill, interpolateColors, useCurrentFrame } from "remotion";
import { BOX_BORDER, ICON_GAP, LABEL_PADDING, LINE_HEIGHT, PILL_PADDING, arrowHead, flowRoute, layoutFlow, pointAlong, tokenEdge, type Box } from "../layout.ts";
import { SETTLE_FRAMES, enter, settle, useHighlight } from "../motion.ts";
import type { Hue, Scene } from "../storyboard.ts";
import { theme } from "../theme.ts";
import { Icon } from "./Icon.tsx";

type FlowScene = Extract<Scene, { primitive: "flow-diagram" }>;

export const TOKEN_RADIUS = 14;

// The Material Calm highlight for a labelled box, shared by nodes, layers and panels (SPEC: Brand identity), so
// one cue means one thing in every primitive. The highlighted box keeps its colour, a soft halo grows around it
// and its label becomes an accent pill. Other boxes keep their colours: the halo and pill alone mark the focus.
export const boxLook = (color: Hue | undefined, focus: number) => {
  const hue = color ? theme.palette[color] : undefined;
  const label = theme.text;
  return {
    border: hue?.ink ?? theme.line,
    fill: hue?.tint ?? theme.surface,
    halo: `0 0 0 ${Math.round(HALO * focus)}px ${theme.halo}`,
    icon: hue?.ink ?? label,
    // A pill on each line of the label (put it on an inline span), so a wrapped label reads as highlighted lines.
    pill: {
      color: interpolateColors(focus, [0, 1], [label, theme.surface]),
      backgroundColor: interpolateColors(focus, [0, 1], [`${theme.accent}00`, theme.accent]),
      borderRadius: 999,
      padding: `0 ${PILL_PADDING}px`,
      boxDecorationBreak: "clone" as const,
      WebkitBoxDecorationBreak: "clone" as const,
    },
  };
};
const HALO = 20;

// A labelled node, shared by flow diagrams and cycles.
export const NodeBox: React.FC<{ id: string; box: Box; label: string; icon?: string; color?: Hue; iconSize: number; fontSize: number; focus: number }> = (
  { id, box, label, icon, color, iconSize, fontSize, focus },
) => {
  const look = boxLook(color, focus);
  return (
    <div
      data-geo="part"
      data-geo-id={id}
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
        border: `${BOX_BORDER}px solid ${look.border}`,
        backgroundColor: look.fill,
        boxShadow: look.halo,
        fontFamily: theme.font,
        fontSize,
        fontWeight: 600,
        lineHeight: LINE_HEIGHT,
        textAlign: "center",
        overflowWrap: "anywhere", // last resort if a word is longer than the box at the minimum size
      }}
    >
      {icon && iconSize ? <Icon name={icon} size={iconSize} color={look.icon} /> : null}
      <div><span data-geo="label" data-geo-id={id} style={look.pill}>{label}</span></div>
    </div>
  );
};

// Labels sit on their nodes (spatial contiguity). Each beat lights up the node it names, plus the
// arrows leading into it, while the rest keeps its colours (signaling). No legend.
// When the highlight moves along an arrow, a token travels it as the narration describes the step
// (transformational graphic, temporal contiguity), then fades once it has arrived.
export const FlowDiagram: React.FC<{ scene: FlowScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { boxes, fontSize, iconSize } = layoutFlow(scene.nodes, scene.edges);
  const { focus, previous, current, since } = useHighlight(scene.beats);
  const edge = tokenEdge(previous, current, scene.edges);
  const token = edge && boxes[edge[0]] && boxes[edge[1]] ? pointAlong(flowRoute(boxes, edge[0], edge[1]), settle(since)) : null;

  return (
    <AbsoluteFill style={enter(frame)}>
      {scene.nodes.map((node) => (
        <NodeBox key={node.id} id={node.id} box={boxes[node.id]} label={node.label} icon={node.icon} color={node.color} iconSize={iconSize} fontSize={fontSize} focus={focus(node.id)} />
      ))}
      {/* Arrows above the nodes, so a highlighted node's halo never hides an arrowhead. */}
      <svg width="100%" height="100%" style={{ position: "absolute" }}>
        {scene.edges.map(([from, to]) => {
          if (!boxes[from] || !boxes[to]) return null;
          const route = flowRoute(boxes, from, to);
          const color = interpolateColors(focus(to), [0, 1], [theme.line, theme.accent]);
          const [p, q] = route.slice(-2);
          const angle = Math.atan2(q.y - p.y, q.x - p.x);
          // Back the line off under the arrowhead. Each segment is its own line so lint can measure it (geometry.tsx).
          const points = [...route.slice(0, -1), { x: q.x - 10 * Math.cos(angle), y: q.y - 10 * Math.sin(angle) }];
          return (
            <g key={`${from}-${to}`}>
              {points.slice(1).map((b, i) => {
                const a = points[i];
                return (
                  <line key={i} data-geo="arrow" data-geo-id={`${from}>${to}`} data-geo-rising={(b.y - a.y) * (b.x - a.x) < 0 ? "1" : undefined}
                    x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color} strokeWidth={5} strokeLinecap="round" />
                );
              })}
              <polygon points={arrowHead(q.x, q.y, angle)} fill={color} />
            </g>
          );
        })}
        {token ? <circle cx={token.x} cy={token.y} r={TOKEN_RADIUS} fill={theme.accent} opacity={1 - settle(since - SETTLE_FRAMES)} /> : null}
      </svg>
    </AbsoluteFill>
  );
};
