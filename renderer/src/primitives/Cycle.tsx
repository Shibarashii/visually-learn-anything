import { AbsoluteFill, interpolateColors, useCurrentFrame } from "remotion";
import { arrowHead, cycleArc, layoutCycle, pointAlong, tokenEdge } from "../layout.ts";
import { SETTLE_FRAMES, enter, settle, useHighlight, CROWD } from "../motion.ts";
import type { Scene } from "../storyboard.ts";
import { theme } from "../theme.ts";
import { NodeBox, TOKEN_RADIUS } from "./FlowDiagram.tsx";

type CycleScene = Extract<Scene, { primitive: "cycle" }>;

// A loop (organizational graphic): nodes clockwise from the top, each arc lighting up with the node it
// leads into. Stepping the highlight to the next node sends a token along that arc, as in flow-diagram.
export const Cycle: React.FC<{ scene: CycleScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const layout = layoutCycle(scene.nodes);
  const { focus, readable, previous, current, since } = useHighlight(scene.beats, () => scene.nodes.length > CROWD);
  const ids = layout.ids;
  const arcs = ids.map((_, i) => cycleArc(layout, i));
  const edge = tokenEdge(previous, current, ids.map((id, i) => [id, ids[(i + 1) % ids.length]] as [string, string]));
  const token = edge ? pointAlong(arcs[ids.indexOf(edge[0])], settle(since)) : null;

  return (
    <AbsoluteFill style={enter(frame)}>
      {scene.nodes.map((node) => (
        <NodeBox key={node.id} id={node.id} box={layout.boxes[node.id]} label={node.label} icon={node.icon} color={node.color} iconSize={layout.iconSize} fontSize={layout.fontSize} focus={focus(node.id)} readable={readable(node.id)} />
      ))}
      {/* Arrows above the nodes, so a highlighted node's halo never hides an arrowhead. */}
      <svg width="100%" height="100%" style={{ position: "absolute" }}>
        {arcs.map((arc, i) => {
          if (arc.length < 2) return null;
          const color = interpolateColors(focus(ids[(i + 1) % ids.length]), [0, 1], [theme.line, theme.accent]);
          const [a, b] = [arc.at(-2)!, arc.at(-1)!];
          const angle = Math.atan2(b.y - a.y, b.x - a.x);
          const shaft = arc.slice(0, -1).concat({ x: b.x - 10 * Math.cos(angle), y: b.y - 10 * Math.sin(angle) });
          return (
            <g key={ids[i]}>
              <polyline points={shaft.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke={color} strokeWidth={5} />
              <polygon points={arrowHead(b.x, b.y, angle)} fill={color} />
            </g>
          );
        })}
        {token ? <circle cx={token.x} cy={token.y} r={TOKEN_RADIUS} fill={theme.accent} opacity={1 - settle(since - SETTLE_FRAMES)} /> : null}
      </svg>
    </AbsoluteFill>
  );
};
