import { AbsoluteFill, interpolateColors, useCurrentFrame } from "remotion";
import { SAFE_AREA } from "../layout.ts";
import { HOME, enter, partTransform, posesAt, settle, useHighlight, type Pose } from "../motion.ts";
import { beatAt, type Paint, type Scene, type Shape } from "../storyboard.ts";
import { theme } from "../theme.ts";

type IllustrationScene = Extract<Scene, { primitive: "illustration" }>;

const PAINT: Record<Paint, string> = { none: "none", surface: theme.surface, fill: theme.fill, line: theme.line, text: theme.text };

// One element per shape, built only from the schema's fields (never markup from the storyboard).
const ShapeEl: React.FC<{ shape: Shape; stroke: string }> = ({ shape, stroke }) => {
  const style = { fill: PAINT[shape.fill ?? "none"], stroke, strokeWidth: shape.strokeWidth ?? 4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (shape.shape) {
    case "rect": return <rect x={shape.x} y={shape.y} width={shape.width} height={shape.height} rx={shape.rx} {...style} />;
    case "circle": return <circle cx={shape.cx} cy={shape.cy} r={shape.r} {...style} />;
    case "ellipse": return <ellipse cx={shape.cx} cy={shape.cy} rx={shape.rx} ry={shape.ry} {...style} />;
    case "line": return <line x1={shape.x1} y1={shape.y1} x2={shape.x2} y2={shape.y2} {...style} />;
    case "polyline": return <polyline points={shape.points} {...style} />;
    case "polygon": return <polygon points={shape.points} {...style} />;
    case "path": return <path d={shape.d} {...style} />;
  }
};

// A simple line drawing (Butcher 2006) on the 1600×880 safe area. The highlighted part's strokes and label
// turn accent (signaling); labels sit on their parts and travel with them (spatial contiguity).
// A beat's `move` slides or turns parts from the boundary frame, as the narration describes it
// (representational animation, Höffler & Leutner 2007).
export const Illustration: React.FC<{ scene: IllustrationScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { focus, readable, since } = useHighlight(scene.beats);
  const { index } = beatAt(scene.beats, frame);
  const [before, after] = [posesAt(scene.beats, index - 1), posesAt(scene.beats, index)];
  const t = settle(since);
  const poseOf = (id: string): Pose => {
    const [a, b] = [before[id] ?? HOME, after[id] ?? HOME];
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, rotate: a.rotate + (b.rotate - a.rotate) * t };
  };

  return (
    <AbsoluteFill style={enter(frame)}>
      <svg
        style={{ position: "absolute", left: SAFE_AREA.x, top: SAFE_AREA.y, overflow: "visible" }}
        width={SAFE_AREA.width}
        height={SAFE_AREA.height}
        viewBox={`0 0 ${SAFE_AREA.width} ${SAFE_AREA.height}`}
      >
        {scene.parts.map((part) => (
          <g key={part.id} transform={partTransform(poseOf(part.id), part.pivot)}>
            {part.shapes.map((shape, i) => {
              const base = PAINT[shape.stroke ?? "text"];
              const stroke = base === "none" ? base : interpolateColors(focus(part.id), [0, 1], [base, theme.accent]);
              return <ShapeEl key={i} shape={shape} stroke={stroke} />;
            })}
          </g>
        ))}
      </svg>
      {scene.parts.map((part) => {
        if (!part.label || !part.labelAt) return null;
        const pose = poseOf(part.id);
        const color = interpolateColors(focus(part.id), [0, 1], [interpolateColors(readable(part.id), [0, 1], [theme.textDim, theme.text]), theme.accent]);
        return (
          <div
            key={part.id}
            style={{
              position: "absolute",
              left: SAFE_AREA.x + part.labelAt[0] + pose.x,
              top: SAFE_AREA.y + part.labelAt[1] + pose.y,
              transform: "translate(-50%, -50%)",
              padding: "6px 16px",
              borderRadius: 12,
              backgroundColor: theme.surface, // labels may sit over a drawing; text contrast is tested on surface
              color,
              fontFamily: theme.font,
              fontSize: 40,
              fontWeight: 600,
              whiteSpace: "nowrap",
            }}
          >
            {part.label}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
