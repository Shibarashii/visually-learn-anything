import { AbsoluteFill, interpolate, interpolateColors, useCurrentFrame } from "remotion";
import { LABEL_PADDING, arrowBetween, layoutFlow } from "../layout.ts";
import { beatAt, type Scene } from "../storyboard.ts";
import { theme } from "../theme.ts";

type FlowScene = Extract<Scene, { primitive: "flow-diagram" }>;

const FADE_IN = 10; // frames for the diagram to appear at scene start
const CROSSFADE = 6; // frames for the highlight to move, starting exactly on the beat boundary
const BORDER = 4;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// Labels sit on their nodes (spatial contiguity). Each beat lights up the node it names, plus the
// arrows leading into it, while the rest dims but stays readable (signaling). No legend.
export const FlowDiagram: React.FC<{ scene: FlowScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { boxes, fontSize } = layoutFlow(scene.nodes, scene.edges);
  const { index, startFrame } = beatAt(scene.beats, frame);
  const current = scene.beats[index].highlight;
  const previous = index > 0 ? scene.beats[index - 1].highlight : current;
  // +1 so the boundary frame itself already moves toward the new highlight.
  const t = interpolate(frame - startFrame + 1, [0, CROSSFADE], [0, 1], clamp);
  const blend = (before: number, after: number) => before + (after - before) * t;

  // focus: 1 = this node is highlighted. readable: 0 = dimmed because another node is highlighted.
  const focus = (id: string) => blend(previous === id ? 1 : 0, current === id ? 1 : 0);
  const readable = (id: string) =>
    blend(previous === undefined || previous === id ? 1 : 0, current === undefined || current === id ? 1 : 0);

  return (
    <AbsoluteFill style={{ opacity: interpolate(frame, [0, FADE_IN], [0, 1], clamp) }}>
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
      </svg>
      {scene.nodes.map((node) => {
        const box = boxes[node.id];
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
              alignItems: "center",
              justifyContent: "center",
              padding: `0 ${LABEL_PADDING}px`,
              borderRadius: 20,
              border: `${BORDER}px solid ${interpolateColors(focus(node.id), [0, 1], [theme.line, theme.accent])}`,
              backgroundColor: theme.surface,
              color: interpolateColors(readable(node.id), [0, 1], [theme.textDim, theme.text]),
              fontFamily: theme.font,
              fontSize,
              fontWeight: 600,
              lineHeight: 1.15,
              textAlign: "center",
              overflowWrap: "anywhere", // last resort if a word is longer than the box at the minimum size
            }}
          >
            {node.label}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
