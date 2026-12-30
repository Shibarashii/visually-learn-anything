import { Fragment, useEffect, useId, useMemo, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, interpolateColors, staticFile, useCurrentFrame } from "remotion";
import { labelSize, labelInside, FRAME, LABEL_FONT, LABEL_LINE, SAFE_AREA, labelScale, runMarks, TIMELINE, arrowHead, arrowSpan, timelineMarks, layoutGrid, shadeColors, markSpots, terminalBlock, textBlock, tileBox, holds, type Box } from "../layout.ts";
import { HOME, runAt, dimBeats, drawingOf, enter, entryOrder, entryRows, expandSteps, historyLines, labelPlan, markAt, partCentre, partOpacity, partTransform, placed, posesAt, settle, useHighlight, type Pose } from "../motion.ts";
import { Icon } from "./Icon.tsx";
import { kit } from "../kit.ts";
import { langOf, type TerminalLine } from "../code.ts";
import { panelTokens, type Token } from "../syntax.ts";
import { artHeight, beatAt, marksOf, terminalOf, type Beat, type Hue, type Paint, type Part, type Scene, type Shape } from "../storyboard.ts";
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

// Fetched art (ADR 0008), from the video folder's art/ (the render's public dir), `size` wide in its own proportions (Root fills in `box`). It loads as an image, so its file
// never runs or links out. Simple mode draws each layer (scripts/art.ts) as a mask filled with the part's paint, so it
// recolours like any shape; detailed mode draws the drawing as it is. Each frame waits until its files have loaded.
const loading = new Map<string, Promise<unknown>>();
const preload = (url: string) => {
  if (!loading.has(url)) { const img = new Image(); img.src = url; loading.set(url, img.decode().catch(() => undefined)); }
  return loading.get(url)!;
};
const Art: React.FC<{ shape: Extract<Shape, { shape: "art" }>; paint: (p: Paint) => string }> = ({ shape, paint }) => {
  const id = useId().replace(/[^\w-]/g, "");
  const url = (suffix: string) => staticFile(`art/${shape.name}${suffix}.svg`);
  const layers = (["surface", "fill", "line"] as const).map((l) => ({ l, href: url(`.${l}`) }));
  const hrefs = shape.detailed ? [url("")] : layers.map((l) => l.href);
  const [handle] = useState(() => delayRender(`art ${shape.name}`));
  useEffect(() => { Promise.all(hrefs.map(preload)).then(() => continueRender(handle)); }, [handle, hrefs.join()]);
  const box = { x: shape.x, y: shape.y, width: shape.size, height: artHeight(shape) };
  if (shape.detailed) return <image href={hrefs[0]} {...box} />;
  return (
    <g>
      {layers.map(({ l, href }) => (
        <g key={l}>
          <mask id={`${id}-${l}`} maskUnits="userSpaceOnUse" {...box}><image href={href} {...box} /></mask>
          <rect {...box} fill={paint(l)} mask={`url(#${id}-${l})`} />
        </g>
      ))}
    </g>
  );
};

// One element per shape, built only from the schema's fields (never markup from the storyboard).
// An icon's SVG comes from pinned icon packages (icons.ts), never from the storyboard.
// `ink` turns a stroke paint into a colour, lit up when the part is highlighted.
// `grow` widens every stroke by that many pixels: the halo is the part redrawn in one soft colour, thick and under every part.
// `lit` (0–1) is how highlighted the part is; only a code panel uses it, for the code primitive's line band.
// One line of a code panel, syntax-tinted in the theme's text colours (4.5:1 on the surface and on the code band)
// when we know its language. Without one it isn't tinted: a guess coloured "from" in "Hello from Docker!" (T80).
// With a gutter, its number first, dim and right-aligned (textDim passes 4.5:1 on the surface and the band).
const codeTokens = (s: Extract<Shape, { shape: "text" }>): Token[][] => panelTokens(s.text, langOf(s));
const CodeLine: React.FC<{ b: ReturnType<typeof textBlock>; i: number; tokens: Token[] }> = ({ b, i, tokens }) => (
  <>
    {b.digits > 0 && (
      <tspan x={b.x + b.pad} y={b.top + (i + 0.5) * b.lineHeight} dominantBaseline="central" fill={theme.textDim}>
        {String(i + 1).padStart(b.digits)}
      </tspan>
    )}
    <tspan x={b.x + b.pad + b.gutter} y={b.top + (i + 0.5) * b.lineHeight} dominantBaseline="central">
      {tokens.map((t, j) => <tspan key={j} fill={t.kind === "plain" ? theme.text : theme.syntax[t.kind]}>{t.text}</tspan>)}
    </tspan>
  </>
);

// A code trace's running line (T26c): the code band across that line and a pointer left of the panel, drawn above the
// parts at full strength, so it stays readable while the panel is faded behind the highlight. It slides between lines.
const Running: React.FC<{ shape: Shape; line: number; last: number; opacity: number }> = ({ shape, line, last, opacity }) => {
  if (shape.shape !== "text") return null;
  const b = textBlock(shape);
  const { band, pointer } = runMarks(b, line, last);
  const tokens = codeTokens(shape);
  // Every line the band touches, even partly while it slides, is redrawn above it.
  const [first, end] = [Math.max(0, Math.floor(line - 1)), Math.min(b.lines.length - 1, Math.ceil(last - 1))];
  const lit = Array.from({ length: end - first + 1 }, (_, k) => first + k);
  return (
    <g opacity={opacity}>
      <rect {...band} fill={theme.codeHighlight} />
      <text style={{ fontFamily: theme.mono, fontSize: b.size, fontVariantLigatures: "none", whiteSpace: "pre" }}>
        {lit.map((i) => <CodeLine key={i} b={b} i={i} tokens={tokens[i]} />)}
      </text>
      <polygon points={pointer} fill={theme.text} />
    </g>
  );
};

// A sketched graph says so (T27c): in the bottom margin opposite the watermark, at full size even under a reused drawing.
export const SCHEMATIC_NOTE = "Illustration, not real data";
export const SchematicNote: React.FC = () => (
  <div style={{ position: "absolute", left: SAFE_AREA.x, top: 1030, transform: "translateY(-50%)", color: theme.textDim, fontFamily: theme.font, fontSize: 26, fontWeight: 500 }}>
    {SCHEMATIC_NOTE}
  </div>
);

// The bar across the top of an editor or terminal: an icon and a name, in a tab for an editor.
const FrameBar: React.FC<{ x: number; y: number; width: number; title: string; tab?: number }> = ({ x, y, width, title, tab = 0 }) => (
  <>
    <rect x={x + tab} y={y} width={width - tab} height={FRAME.bar} fill={theme.fill} />
    {tab > 0 && tab < width && <line x1={x + tab} x2={x + tab} y1={y} y2={y + FRAME.bar} stroke={theme.line} strokeWidth={2} />}
    <line x1={x + tab} x2={x + width} y1={y + FRAME.bar} y2={y + FRAME.bar} stroke={theme.line} strokeWidth={2} />
    <Icon name={tab ? "file-code" : "terminal-window"} x={x + FRAME.padX} y={y + (FRAME.bar - FRAME.icon) / 2} size={FRAME.icon} color={theme.textDim} line={10} />
    <text x={x + FRAME.padX + FRAME.icon + FRAME.iconGap} y={y + FRAME.bar / 2} dominantBaseline="central" fill={theme.text}
      style={{ fontFamily: tab ? theme.mono : theme.font, fontSize: FRAME.titleSize, fontWeight: tab ? 400 : 600, fontVariantLigatures: "none", whiteSpace: "pre" }}>{title}</text>
  </>
);

// A terminal and its history (claude/specs/video-code-frames.md). Commands are bold after a dim `$`; output is quieter,
// at full text colour while lit. The lit entry gets the code band and a bar at its left edge.
// A lit mark is a piece of a line: the same band, underlined.
type Entry = { id: string; lines: TerminalLine[]; row: number; opacity: number; lit: number; marks: { row: number; column: number; length: number; lit: number }[] };
const TerminalPanel: React.FC<{ shape: Extract<Shape, { shape: "terminal" }>; stroke: string; lit: number; entries: Entry[] }> = ({ shape, stroke, lit, entries }) => {
  const clip = useId().replace(/[^\w-]/g, "");
  const b = terminalBlock(shape);
  const outline = { x: b.x, y: b.y, width: b.width, height: b.height, rx: 16 };
  return (
    <g>
      <clipPath id={`${clip}-panel`}><rect {...outline} /></clipPath>
      <clipPath id={`${clip}-rows`}><rect x={b.x} y={b.top} width={b.width} height={b.rows * b.lineHeight} /></clipPath>
      <g clipPath={`url(#${clip}-panel)`}>
        <rect {...outline} fill={theme.surface} />
        <FrameBar x={b.x} y={b.y} width={b.width} title="Terminal" />
        <g clipPath={`url(#${clip}-rows)`}>
          {entries.map((e) => {
            const [y, height] = [b.top + e.row * b.lineHeight, e.lines.length * b.lineHeight];
            return (
              <g key={e.id} opacity={e.opacity}>
                <rect x={b.x} y={y} width={b.width} height={height} fill={theme.codeHighlight} opacity={e.lit} />
                <rect x={b.x} y={y} width={8} height={height} fill={theme.accent} opacity={e.lit} />
                {e.marks.filter((m) => m.lit > 0).map((m, i) => {
                  const at = { x: b.x + FRAME.padX + (m.column - 0.25) * b.charWidth, width: (m.length + 0.5) * b.charWidth };
                  const top = y + m.row * b.lineHeight;
                  return (
                    <g key={i} opacity={m.lit}>
                      <rect {...at} y={top} height={b.lineHeight} fill={theme.codeHighlight} />
                      <rect {...at} y={top + b.lineHeight - 5} height={5} fill={theme.accent} />
                    </g>
                  );
                })}
                <text style={{ fontFamily: theme.mono, fontSize: b.size, fontVariantLigatures: "none", whiteSpace: "pre" }}>
                  {e.lines.map((l, i) => {
                    const typed = l.kind === "command" || l.kind === "more";
                    return (
                      <tspan key={i} x={b.x + FRAME.padX} y={y + (i + 0.5) * b.lineHeight} dominantBaseline="central">
                        {l.kind === "command" && <tspan fill={theme.textDim}>{"$ "}</tspan>}
                        <tspan fontWeight={typed ? 700 : 400} fill={typed ? theme.text : interpolateColors(e.lit, [0, 1], [theme.textDim, theme.text])}>{l.text}</tspan>
                      </tspan>
                    );
                  })}
                </text>
              </g>
            );
          })}
        </g>
      </g>
      <rect {...outline} fill="none" stroke={interpolateColors(lit, [0, 1], [stroke, theme.accent])} strokeWidth={3} />
    </g>
  );
};

const isCode = (part: Part) => part.shapes.length > 0 && part.shapes.every((s) => s.shape === "text" || s.shape === "terminal");

const ShapeEl: React.FC<{ shape: Shape; ink: (p: Paint) => string; paint: (p: Paint) => string; grow?: number; lit?: number }> = ({ shape, ink, paint, grow = 0, lit = 0 }) => {
  const clip = useId().replace(/[^\w-]/g, "");
  if (shape.shape === "terminal") return null; // drawn by TerminalPanel, with its entries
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
  if (shape.shape === "art") return grow ? null : <Art shape={shape} paint={(p) => (p === "line" ? ink(p) : paint(p))} />;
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
    const tokens = codeTokens(shape);
    const rest = b.title !== undefined && !shape.stroke ? ink("line") : stroke; // an editor's edge matches a terminal's
    const outline = lit ? interpolateColors(lit, [0, 1], [rest, theme.accent]) : rest;
    return (
      <g>
        <rect x={b.x} y={b.y} width={b.width} height={b.height} rx={16} fill={grow ? stroke : interpolateColors(lit, [0, 1], [theme.surface, theme.codeHighlight])}
          stroke={outline} strokeWidth={(shape.strokeWidth ?? 3) + grow} />
        {b.title !== undefined && (
          <>
            <clipPath id={clip}><rect x={b.x} y={b.y} width={b.width} height={b.height} rx={16} /></clipPath>
            <g clipPath={`url(#${clip})`}><FrameBar x={b.x} y={b.y} width={b.width} title={b.title} tab={b.tab} /></g>
            <rect x={b.x} y={b.y} width={b.width} height={b.height} rx={16} fill="none" stroke={outline} strokeWidth={shape.strokeWidth ?? 3} />
          </>
        )}
        <text x={b.x + b.pad} style={{ fontFamily: theme.mono, fontSize: b.size, fontVariantLigatures: "none", whiteSpace: "pre" }} fill={theme.text}>
          {tokens.map((line, i) => <CodeLine key={i} b={b} i={i} tokens={line} />)}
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
  const stroke = shape.shape === "thing" ? 6 : shape.shape === "terminal" ? 3 : shape.shape === "icon" || shape.shape === "art" ? 0 : (shape.strokeWidth ?? (shape.shape === "grid" || shape.shape === "text" ? 3 : 4));
  // A code panel (`text`) is its own kind, so lint can hold it to a stricter rule than other parts (T26b).
  const kind = grow !== undefined ? "halo" : open ? "stroke" : shape.shape === "text" || shape.shape === "terminal" ? "text" : "part";
  return { "data-geo": kind, "data-geo-id": id, "data-geo-pad": (stroke + (grow ?? 0)) / 2 };
};

// A simple line drawing (Butcher 2006) on the 1600×880 safe area. The highlighted part keeps its colour, a soft
// rounded tile grows behind its whole outline, and a label outside its own box becomes an accent pill (signaling). Every other part keeps
// its colour but fades to 40% and its label dims, so colour coding holds while the focus stays clear (SPEC: Brand
// identity, sketch F). Labels sit on their parts and travel with them (spatial contiguity).
// A beat's `move` slides or turns parts from the boundary frame, as the narration describes it
// (representational animation, Höffler & Leutner 2007).
// `base` is where reused parts start and `hidden` which of them start hidden: an earlier scene's drawing as it
// ended (drawingOf in motion.ts).
// `still`: the drawing is already on screen from the scene before (T31), so it doesn't fade in again.
export const Canvas: React.FC<{ parts: Part[]; beats: Beat[]; base?: Record<string, Pose>; hidden?: string[]; arrows?: [string, string][]; timeline?: string[]; mark?: number; still?: boolean }> = (
  { parts, beats: written, base = {}, hidden = [], arrows = [], timeline, mark = 0, still = false },
) => {
  const beats = useMemo(() => expandSteps(written), [written]);
  const frame = useCurrentFrame();
  const clip = useId().replace(/[^\w-]/g, "");
  const dims = useMemo(() => dimBeats(parts, beats, hidden), [parts, beats, hidden]);
  const { focus, readable, since } = useHighlight(beats, (i) => dims[i]);
  const { index } = beatAt(beats, frame);
  const [before, after] = [posesAt(beats, index - 1), posesAt(beats, index)];
  const [ranBefore, ranAfter] = [runAt(beats, index - 1), runAt(beats, index)];
  // Where a panel's running lines are now: sliding (and stretching) from the last ones, fading in from none or out to none.
  const runOf = (id: string): { line: number; last: number; opacity: number } | undefined => {
    const [a, b] = [ranBefore[id] ?? null, ranAfter[id] ?? null];
    if (a === null && b === null) return undefined;
    if (a === null) return { line: b![0], last: b![1], opacity: t };
    if (b === null) return { line: a[0], last: a[1], opacity: 1 - t };
    return { line: a[0] + (b[0] - a[0]) * t, last: a[1] + (b[1] - a[1]) * t, opacity: 1 };
  };
  const t = settle(since);
  const poseOf = (id: string): Pose => {
    const [a, b, o] = [before[id] ?? HOME, after[id] ?? HOME, base[id] ?? HOME];
    const [sa, sb, oa, ob] = [a.scale ?? 1, b.scale ?? 1, a.opacity ?? 1, b.opacity ?? 1];
    return {
      x: o.x + a.x + (b.x - a.x) * t, y: o.y + a.y + (b.y - a.y) * t, rotate: o.rotate + a.rotate + (b.rotate - a.rotate) * t,
      scale: (o.scale ?? 1) * (sa + (sb - sa) * t), opacity: (o.opacity ?? 1) * (oa + (ob - oa) * t),
    };
  };
  // Shown or hidden, times how far a move has faded it (T27b): shapes, halo, label and running line all follow.
  const shownOpacity = partOpacity(beats, index, since, hidden);
  const opacity = (id: string) => shownOpacity(id) * (poseOf(id).opacity ?? 1);
  // Where each part grows from when scaled (its pivot, or its box's centre).
  const centres = Object.fromEntries(parts.map((p) => [p.id, partCentre(p)]));
  // A terminal's entries where they are now: sliding up as the history grows, fading in or out as they're shown or hidden.
  const entriesOf = (part: Part): Entry[] => {
    const [shape] = part.shapes;
    if (shape?.shape !== "terminal") return [];
    const [before, after] = [index - 1, index].map((i) => entryOrder(parts, beats, part.id, i, hidden));
    const [was, now] = [before, after].map((order) => entryRows(parts, order, shape.rows));
    const lines = { ...historyLines(parts, before), ...historyLines(parts, after) };
    return parts.flatMap((p) => {
      const [a, b, s] = [was[p.id] ?? now[p.id], now[p.id] ?? was[p.id], p.shapes[0]];
      return a === undefined || s?.shape !== "text" ? [] : [{ id: p.id, lines: lines[p.id], row: a + (b - a) * t, opacity: shownOpacity(p.id), lit: focus(p.id), marks: markSpots(s.text, marksOf(p)).map((m) => ({ ...m, lit: focus(m.id) })) }];
    });
  };
  // A terminal stays at full strength while any of its entries is lit, so the history stays readable.
  const readableOf = (part: Part) => Math.max(readable(part.id), ...parts.filter((p) => terminalOf(p) === part.id).flatMap((p) => [p.id, ...Object.keys(marksOf(p))]).map(readable));
  const transformOf = (part: Part) => partTransform(poseOf(part.id), part.pivot, centres[part.id]);
  // Where a part's box is now, moved and scaled.
  const boxNow = (id: string): Box | undefined => {
    const box = tileBox(parts.find((p) => p.id === id)?.shapes ?? [], thingBox);
    if (!box) return undefined;
    const pose = poseOf(id);
    const s = pose.scale ?? 1;
    const [cx, cy] = placed(pose, centres[id], [box.x + box.width / 2, box.y + box.height / 2]);
    return { x: cx - (box.width / 2) * s, y: cy - (box.height / 2) * s, width: box.width * s, height: box.height * s };
  };
  const haloOf = (part: Part, measured = true) => {
    const lit = focus(part.id);
    // A code panel lights up like the code primitive's line (a blue band and outline), not with a halo:
    // the halo marks a thing in the picture, the band marks text being read (SPEC: Brand, Highlight).
    if (lit <= 0 || isCode(part)) return null;
    const halo = (p: Paint) => (p === "none" ? p : theme.halo);
    // One filled path (a plume, a cell) glows along its outline: a box around a curve looks crude (SPEC, T23c).
    const [only] = part.shapes;
    const outline = part.shapes.length === 1 && only.shape === "path" && (only.fill ?? "none") !== "none";
    const tile = outline ? undefined : tileBox(part.shapes, thingBox);
    const pad = HALO * lit;
    return (
      <g key={`halo-${part.id}`} transform={transformOf(part)} opacity={opacity(part.id) * lit}>
        {tile ? (
          <rect {...(measured && { "data-geo": "halo", "data-geo-id": part.id })} x={tile.x - pad} y={tile.y - pad} width={tile.width + 2 * pad} height={tile.height + 2 * pad}
            rx={TILE_RADIUS} fill={theme.halo} />
        ) : part.shapes.map((shape, i) => (
          <g key={i} {...(measured && geo(shape, part.id, outline ? 2 * pad : pad))}><ShapeEl shape={shape} ink={halo} paint={halo} grow={outline ? 2 * pad : pad} /></g>
        ))}
      </g>
    );
  };
  // A filled box hides the halos of the parts drawn inside it, so it gets them again on top of its fill, cut off at its
  // edge (T58). ponytail: rect containers only; add other shapes if a storyboard puts parts inside one.
  const glowInside = (box: Part, z: number) => {
    const rects = box.shapes.flatMap((s) => (s.shape === "rect" && (s.fill ?? "none") !== "none" ? [s] : []));
    const around = rects.length ? boxNow(box.id) : undefined;
    const inside = !around ? [] : parts.slice(z + 1).filter((p) => { const b = focus(p.id) > 0 && boxNow(p.id); return b && holds(around, b); });
    if (!inside.length) return null;
    return (
      <g opacity={opacity(box.id)}>
        <clipPath id={`${clip}-${z}`}>
          {rects.map((r, i) => <rect key={i} x={r.x + 3} y={r.y + 3} width={r.width - 6} height={r.height - 6} rx={r.rx} transform={transformOf(box)} />)}
        </clipPath>
        <g clipPath={`url(#${clip}-${z})`}>{inside.map((p) => haloOf(p, false))}</g>
      </g>
    );
  };

  // Labels placed by the renderer (ADR 0010): each beat's slot, in the part's coordinates, so it rides with the part.
  // A label that changes slot fades out at the old one and in at the new one; sliding would drag it across parts.
  const plan = useMemo(() => labelPlan(parts, beats, base, hidden, arrows, Boolean(timeline)), [parts, written, base, hidden, arrows, timeline]);
  const labelAt = (id: string): { at?: [number, number]; fade: number } => {
    const [a, b] = [plan.at[index - 1]?.[id], plan.at[index]?.[id]];
    if (!a || !b || (a[0] === b[0] && a[1] === b[1])) return { at: b ?? a, fade: 1 };
    return t < 0.5 ? { at: a, fade: 1 - 2 * t } : { at: b, fade: 2 * t - 1 };
  };

  return (
    <AbsoluteFill style={still ? undefined : enter(frame)}>
      <svg
        style={{ position: "absolute", left: SAFE_AREA.x, top: SAFE_AREA.y, overflow: "visible" }}
        width={SAFE_AREA.width}
        height={SAFE_AREA.height}
        viewBox={`0 0 ${SAFE_AREA.width} ${SAFE_AREA.height}`}
      >
        {/* Halos first, in their own layer under every part, so a highlighted part's halo never covers a neighbour. */}
        {parts.map((part) => haloOf(part))}
        {/* An arrangement's arrows (ADR 0007): straight from box edge to box edge, shown while both ends are, under the parts. */}
        {arrows.map(([from, to]) => {
          const ends = [from, to].map(boxNow);
          const [a, b] = ends;
          const span = a && b && arrowSpan(a, b);
          if (!span) return null;
          const { x1, y1, x2, y2, angle } = span;
          // Shown while both ends are, and faded only when both ends are (an arrow into the highlighted part stays readable).
          const shown = Math.min(opacity(from), opacity(to)) * (theme.fade + (1 - theme.fade) * Math.max(readable(from), readable(to)));
          return (
            <g key={`${from}>${to}`} opacity={shown}>
              <line data-geo="arrow" data-geo-id={`${from}>${to}`} x1={x1} y1={y1} x2={x2 - 10 * Math.cos(angle)} y2={y2 - 10 * Math.sin(angle)}
                stroke={theme.line} strokeWidth={5} strokeLinecap="round" />
              <polygon points={arrowHead(x2, y2, angle)} fill={theme.line} />
            </g>
          );
        })}
        {/* The timeline strip (ADR 0009): marks evenly along the bottom band, a marker sliding to each beat's `time`. */}
        {timeline && (() => {
          const marks = timelineMarks(timeline);
          const [from, to] = [markAt(beats, index - 1, timeline, mark), markAt(beats, index, timeline, mark)];
          const x = marks[from].x + (marks[to].x - marks[from].x) * t;
          return (
            <g>
              <line data-geo="stroke" data-geo-id="timeline" data-geo-pad={2} x1={TIMELINE.left} y1={TIMELINE.lineY} x2={TIMELINE.right} y2={TIMELINE.lineY}
                stroke={theme.line} strokeWidth={4} strokeLinecap="round" />
              {marks.map((m, i) => (
                <g key={i}>
                  <line x1={m.x} y1={TIMELINE.lineY - 12} x2={m.x} y2={TIMELINE.lineY + 12} stroke={theme.line} strokeWidth={4} strokeLinecap="round" />
                  <text data-geo="label" data-geo-id={`timeline-${i}`} x={m.x} y={TIMELINE.labelY} textAnchor="middle" dominantBaseline="central"
                    fill={i === to ? theme.text : theme.textDim} style={{ fontFamily: theme.font, fontSize: TIMELINE.fontSize, fontWeight: i === to ? 700 : 500 }}>
                    {m.label}
                  </text>
                </g>
              ))}
              <circle cx={x} cy={TIMELINE.lineY} r={16} fill={theme.text} />
            </g>
          );
        })()}
        {parts.map((part, z) => {
          if (terminalOf(part)) return null;
          const paint = paintFor(part.color);
          return (
            <Fragment key={part.id}>
            <g transform={transformOf(part)} opacity={opacity(part.id) * (theme.fade + (1 - theme.fade) * readableOf(part))}>
              {part.shapes.map((shape, i) => <g key={i} {...geo(shape, part.id)}>{shape.shape === "terminal" ? <TerminalPanel shape={shape} stroke={paint("line")} lit={focus(part.id)} entries={entriesOf(part)} /> : <ShapeEl shape={shape} ink={paint} paint={paint} lit={isCode(part) ? focus(part.id) : 0} />}</g>)}
            </g>
            {glowInside(part, z)}
            </Fragment>
          );
        })}
        {parts.map((part) => {
          const run = runOf(part.id);
          return run && (
            <g key={`run-${part.id}`} transform={transformOf(part)} opacity={opacity(part.id)}>
              <Running shape={part.shapes[0]} {...run} />
            </g>
          );
        })}
      </svg>
      {parts.map((part) => {
        const { at, fade } = labelAt(part.id);
        if (!part.label || !at) return null;
        const pose = poseOf(part.id);
        const lit = focus(part.id);
        const resting = interpolateColors(readable(part.id), [0, 1], [theme.textDim, part.color ? theme.palette[part.color].ink : theme.text]);
        const size = labelSize(plan.text[part.id] ?? part.label, labelScale(pose.scale));
        const [x, y] = placed(pose, centres[part.id], at);
        const inside = labelInside(part.shapes, at, { width: size.width / (pose.scale ?? 1), height: size.height / (pose.scale ?? 1) });
        // How coloured the ground under the label is: another part's filled box, or the halo of one it sits in.
        const ground = Math.max(0, ...parts.map((p) => {
          const box = p.id === part.id || !p.shapes.some((s) => s.shape === "rect") ? undefined : boxNow(p.id);
          if (!box || !holds(box, { x: x - size.width / 2, y: y - size.height / 2, ...size })) return 0;
          return opacity(p.id) * (p.shapes.some((s) => s.shape === "rect" && (s.fill ?? "none") !== "none") ? 1 : focus(p.id));
        }));
        const color = inside ? resting : interpolateColors(lit, [0, 1], [resting, theme.surface]);
        return (
          <div
            key={part.id}
            data-geo="label"
            data-geo-id={part.id}
            style={{
              position: "absolute",
              left: SAFE_AREA.x + x,
              top: SAFE_AREA.y + y,
              transform: `translate(-50%, -50%) scale(${labelScale(pose.scale)})`, // shrinks with its part (ADR 0014)
              opacity: opacity(part.id) * fade,
              padding: "6px 16px",
              borderRadius: 999,
              // Inside its own box a label needs no backing, and the box's halo is highlight enough (T86). Elsewhere, at rest,
              // the backing matches the background, so the label reads as plain text but still masks a line under it; on a
              // coloured ground it would show, so it clears.
              backgroundColor: inside ? undefined : interpolateColors(lit, [0, 1], [interpolateColors(ground, [0, 1], [theme.background, `${theme.background}00`]), theme.accent]), // text contrast is tested on both ends
              color,
              fontFamily: theme.font,
              fontSize: LABEL_FONT,
              fontWeight: 600,
              whiteSpace: "pre", // breaks only where labelPlan put one
              textAlign: "center",
              ...(plan.text[part.id] && { lineHeight: `${LABEL_LINE}px` }),
            }}
          >
            {plan.text[part.id] ?? part.label}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

export const Illustration: React.FC<{ scene: IllustrationScene }> = ({ scene }) => {
  const { base, arrows, timeline, mark, schematic } = drawingOf([scene], scene);
  return (
    <AbsoluteFill>
      <Canvas parts={scene.parts} beats={scene.beats} base={base} arrows={arrows} timeline={timeline} mark={mark} />
      {schematic && <SchematicNote />}
    </AbsoluteFill>
  );
};
