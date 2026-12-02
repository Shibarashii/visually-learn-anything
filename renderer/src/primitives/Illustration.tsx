import { AbsoluteFill, interpolateColors, useCurrentFrame } from "remotion";
import { SAFE_AREA, layoutGrid, shadeColors, textBlock, tileBox } from "../layout.ts";
import { HOME, enter, expandSteps, partOpacity, partTransform, posesAt, settle, useHighlight, type Pose } from "../motion.ts";
import { Icon } from "./Icon.tsx";
import { kit } from "../kit.ts";
import { tokenize } from "../syntax.ts";
import { beatAt, type Beat, type Hue, type Paint, type Part, type Scene, type Shape } from "../storyboard.ts";
import { theme } from "../theme.ts";

// How far the halo reaches past a highlighted part's outline, in pixels: the tile's margin around a part, or the
// glow's growth on each side of a line-only part.
const HALO = 36;
const TILE_RADIUS = 32;
const thingBox = (name: string) => kit.get(name)?.box;

type IllustrationScene = Extract<Scene, { primitive: "illustration" }>;

// Theme colours by name. A coloured part draws its lines and text in its hue's ink and fills in its tint,
// so the whole part reads as one colour-coded thing (Ozcelik et al. 2009).
const paintFor = (hue: Hue | undefined) => (paint: Paint): string => {
  const c = hue ? theme.palette[hue] : undefined;
  return { none: "none", surface: theme.surface, fill: c?.tint ?? theme.fill, line: c?.ink ?? theme.line, text: c?.ink ?? theme.text }[paint];
};

// One element per shape, built only from the schema's fields (never markup from the storyboard).
// An icon's SVG comes from pinned icon packages (icons.ts), never from the storyboard.
// `ink` turns a stroke paint into a colour, lit up when the part is highlighted.
// `grow` widens every stroke by that many pixels: the halo is the part redrawn in one soft colour, thick and under every part.
const ShapeEl: React.FC<{ shape: Shape; ink: (p: Paint) => string; paint: (p: Paint) => string; grow?: number }> = ({ shape, ink, paint, grow = 0 }) => {
  if (shape.shape === "thing") {
    // A kit thing, scaled into place; strokes keep their kit width (6px by default, like icons) at any size.
    const thing = kit.get(shape.name);
    if (!thing) return null;
    const s = shape.size / thing.box[0];
    return (
      <g transform={`translate(${shape.x} ${shape.y}) scale(${s})`}>
        {thing.shapes.map((k, i) => <ShapeEl key={i} shape={{ ...k, strokeWidth: (k.strokeWidth ?? 6) / s }} ink={ink} paint={paint} grow={grow / s} />)}
      </g>
    );
  }
  const stroke = ink(shape.stroke ?? "text");
  if (shape.shape === "icon") {
    // Its tonal body takes the part's fill paint (the hue's tint, or grey 100), like a kit thing's body (sketch F).
    return <Icon name={shape.name} x={shape.x} y={shape.y} size={shape.size} color={stroke} tint={paint("fill")} line={shape.strokeWidth} />;
  }
  if (shape.shape === "grid") {
    // Cells and values come from layoutGrid; a shaded cell picks whichever text colour reads on it.
    const ink = paint("text");
    return (
      <g>
        {layoutGrid(shape).map((c, i) => {
          // Empty cells are see-through, so a part can lay new values over an earlier one.
          const { fill, text } = c.shade === undefined ? { fill: c.empty ? "none" : theme.surface, text: ink } : shadeColors(ink, c.shade);
          return (
            <g key={i}>
              <rect x={c.x} y={c.y} width={c.size} height={c.size} fill={grow ? stroke : fill} stroke={stroke} strokeWidth={(shape.strokeWidth ?? 3) + grow} />
              {c.text && (
                <text x={c.x + c.size / 2} y={c.y + c.size / 2} textAnchor="middle" dominantBaseline="central" fill={text}
                  style={{ fontFamily: theme.font, fontSize: c.fontSize, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                  {c.text}
                </text>
              )}
            </g>
          );
        })}
      </g>
    );
  }
  if (shape.shape === "text") {
    // The code primitive's look at drawing scale: a surface panel outlined in the part's line, monospace and syntax-tinted
    // in the theme's text colours (which pass 4.5:1 on the surface), so it reads as text, not as cells.
    const b = textBlock(shape);
    return (
      <g>
        <rect x={b.x} y={b.y} width={b.width} height={b.height} rx={16} fill={grow ? stroke : theme.surface} stroke={stroke} strokeWidth={(shape.strokeWidth ?? 3) + grow} />
        <text x={b.x + b.pad} style={{ fontFamily: theme.mono, fontSize: b.size, fontVariantLigatures: "none", whiteSpace: "pre" }} fill={theme.text}>
          {b.lines.map((line, i) => (
            <tspan key={i} x={b.x + b.pad} y={b.y + b.pad + (i + 0.5) * b.lineHeight} dominantBaseline="central">
              {tokenize(line).map((t, j) => <tspan key={j} fill={t.kind === "plain" ? theme.text : theme.syntax[t.kind]}>{t.text}</tspan>)}
            </tspan>
          ))}
        </text>
      </g>
    );
  }
  const style = { fill: paint(shape.fill ?? "none"), stroke, strokeWidth: (shape.strokeWidth ?? 4) + grow, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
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

// Review geometry tags (renderer/src/geometry.tsx), one per shape so a part's connector lines don't stretch its box.
// Open lines and unfilled paths (curves, whose box is far bigger than their ink) are `stroke`s: a label mustn't cross one, but a glow may touch the node it connects. The pad is how far
// ink reaches past the shape's box (half the stroke, plus the halo's growth); a line's halo isn't judged.
const geo = (shape: Shape, id: string, grow?: number) => {
  const open = shape.shape === "line" || shape.shape === "polyline" || (shape.shape === "path" && (shape.fill ?? "none") === "none");
  if (grow !== undefined && open) return {};
  const stroke = shape.shape === "thing" ? 6 : shape.shape === "icon" ? 0 : (shape.strokeWidth ?? (shape.shape === "grid" || shape.shape === "text" ? 3 : 4));
  return { "data-geo": grow !== undefined ? "halo" : open ? "stroke" : "part", "data-geo-id": id, "data-geo-pad": (stroke + (grow ?? 0)) / 2 };
};

// A simple line drawing (Butcher 2006) on the 1600×880 safe area. The highlighted part keeps its colour, a soft
// rounded tile grows behind its whole outline and its label becomes an accent pill (signaling). Every other part keeps
// its colour but fades to 40% and its label dims, so colour coding holds while the focus stays clear (SPEC: Brand
// identity, sketch F). Labels sit on their parts and travel with them (spatial contiguity).
// A beat's `move` slides or turns parts from the boundary frame, as the narration describes it
// (representational animation, Höffler & Leutner 2007).
// `base` is where reused parts start and `hidden` which of them start hidden: an earlier scene's drawing as it
// ended (drawingOf in motion.ts).
export const Canvas: React.FC<{ parts: Part[]; beats: Beat[]; base?: Record<string, Pose>; hidden?: string[] }> = ({ parts, beats: written, base = {}, hidden = [] }) => {
  const beats = expandSteps(written);
  const frame = useCurrentFrame();
  const { focus, readable, since } = useHighlight(beats);
  const { index } = beatAt(beats, frame);
  const [before, after] = [posesAt(beats, index - 1), posesAt(beats, index)];
  const t = settle(since);
  const opacity = partOpacity(beats, index, since, hidden);
  const poseOf = (id: string): Pose => {
    const [a, b, o] = [before[id] ?? HOME, after[id] ?? HOME, base[id] ?? HOME];
    return { x: o.x + a.x + (b.x - a.x) * t, y: o.y + a.y + (b.y - a.y) * t, rotate: o.rotate + a.rotate + (b.rotate - a.rotate) * t };
  };

  return (
    <AbsoluteFill style={enter(frame)}>
      <svg
        style={{ position: "absolute", left: SAFE_AREA.x, top: SAFE_AREA.y, overflow: "visible" }}
        width={SAFE_AREA.width}
        height={SAFE_AREA.height}
        viewBox={`0 0 ${SAFE_AREA.width} ${SAFE_AREA.height}`}
      >
        {/* Halos first, in their own layer under every part, so a highlighted part's halo never covers a neighbour. */}
        {parts.map((part) => {
          const lit = focus(part.id);
          if (lit <= 0) return null;
          const halo = (p: Paint) => (p === "none" ? p : theme.halo);
          const tile = tileBox(part.shapes, thingBox);
          const pad = HALO * lit;
          return (
            <g key={`halo-${part.id}`} transform={partTransform(poseOf(part.id), part.pivot)} opacity={opacity(part.id) * lit}>
              {tile ? (
                <rect data-geo="halo" data-geo-id={part.id} x={tile.x - pad} y={tile.y - pad} width={tile.width + 2 * pad} height={tile.height + 2 * pad}
                  rx={TILE_RADIUS} fill={theme.halo} />
              ) : part.shapes.map((shape, i) => (
                <g key={i} {...geo(shape, part.id, pad)}><ShapeEl shape={shape} ink={halo} paint={halo} grow={pad} /></g>
              ))}
            </g>
          );
        })}
        {parts.map((part) => {
          const paint = paintFor(part.color);
          return (
            <g key={part.id} transform={partTransform(poseOf(part.id), part.pivot)} opacity={opacity(part.id) * (theme.fade + (1 - theme.fade) * readable(part.id))}>
              {part.shapes.map((shape, i) => <g key={i} {...geo(shape, part.id)}><ShapeEl shape={shape} ink={paint} paint={paint} /></g>)}
            </g>
          );
        })}
      </svg>
      {parts.map((part) => {
        if (!part.label || !part.labelAt) return null;
        const pose = poseOf(part.id);
        const lit = focus(part.id);
        const color = interpolateColors(lit, [0, 1], [interpolateColors(readable(part.id), [0, 1], [theme.textDim, part.color ? theme.palette[part.color].ink : theme.text]), theme.surface]);
        return (
          <div
            key={part.id}
            data-geo="label"
            data-geo-id={part.id}
            style={{
              position: "absolute",
              left: SAFE_AREA.x + part.labelAt[0] + pose.x,
              top: SAFE_AREA.y + part.labelAt[1] + pose.y,
              transform: "translate(-50%, -50%)",
              opacity: opacity(part.id),
              padding: "6px 16px",
              borderRadius: 999,
              // At rest the backing matches the background, so the label reads as plain text but still masks a line under it.
              backgroundColor: interpolateColors(lit, [0, 1], [theme.background, theme.accent]), // text contrast is tested on both ends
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

export const Illustration: React.FC<{ scene: IllustrationScene }> = ({ scene }) => <Canvas parts={scene.parts} beats={scene.beats} />;
