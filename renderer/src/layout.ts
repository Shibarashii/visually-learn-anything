// Left-to-right diagram layout for 3–7 node explainers. Pure so it can be unit tested.
import { theme } from "./theme.ts";
import { LANG_NAME, type Lang } from "./code.ts";
import { artHeight, type Arrangement, type Shape } from "./storyboard.ts";
export type Box = { x: number; y: number; width: number; height: number };

// Remotion's video-layout guidance (80px sides, 100px top/bottom at 1080 wide), widened for 1920×1080.
export const SAFE_AREA = { x: 160, y: 100, width: 1600, height: 880 };

// A drawing's timeline strip (ADR 0009): it owns the bottom `band` px of the canvas; marks sit evenly on a line, their
// labels below it.
// 36px labels stay over the 24px minimum when a reused drawing is shown at 71%.
export const TIMELINE = { band: 120, lineY: 800, labelY: 850, left: 160, right: 1440, fontSize: 36 };
export const timelineMarks = (marks: string[]) =>
  marks.map((label, i) => ({ label, x: TIMELINE.left + (i * (TIMELINE.right - TIMELINE.left)) / Math.max(1, marks.length - 1) }));
const GAP_X = { min: 40, max: 160 }; // arrows grow into spare width so the moving token visibly travels
const GAP_Y = 48;
const MAX_BOX = { width: 320, height: 180 };
const FONT = { min: 28, max: 52 };
export const LABEL_PADDING = 12;
export const NODE_PADDING_Y = 16;
export const LINE_HEIGHT = 1.15;
export const ICON_GAP = 8;
const MIN_ICON = 24;
// Advance widths of Google Sans Flex at weight 600 (every label's weight), in em, measured in the render (T16): a
// flat 0.6em per character undercounted heavy words ("Embedding", "documents"), which then broke mid-word.
// ponytail: printable ASCII only; any other character counts as 0.6em.
const GLYPH_EM: Record<string, number> = { "0": 0.655, "1": 0.405, "2": 0.555, "3": 0.559, "4": 0.613, "5": 0.58, "6": 0.583, "7": 0.515, "8": 0.578, "9": 0.583, "!": 0.351, "\"": 0.394, "#": 0.665, "$": 0.614, "%": 0.853, "&": 0.678, "'": 0.231, "(": 0.354, ")": 0.354, "*": 0.467, "+": 0.583, ",": 0.266, "-": 0.385, ".": 0.259, "/": 0.314, ":": 0.266, ";": 0.266, "<": 0.583, "=": 0.583, ">": 0.583, "?": 0.531, "@": 0.89, "A": 0.693, "B": 0.634, "C": 0.7, "D": 0.718, "E": 0.58, "F": 0.551, "G": 0.791, "H": 0.731, "I": 0.286, "J": 0.555, "K": 0.67, "L": 0.541, "M": 0.921, "N": 0.733, "O": 0.818, "P": 0.614, "Q": 0.818, "R": 0.634, "S": 0.579, "T": 0.569, "U": 0.678, "V": 0.669, "W": 0.978, "X": 0.678, "Y": 0.633, "Z": 0.59, "[": 0.403, "\\": 0.371, "]": 0.403, "^": 0.497, "_": 0.554, "`": 0.444, "a": 0.576, "b": 0.633, "c": 0.563, "d": 0.631, "e": 0.58, "f": 0.365, "g": 0.629, "h": 0.603, "i": 0.265, "j": 0.281, "k": 0.563, "l": 0.255, "m": 0.926, "n": 0.603, "o": 0.613, "p": 0.633, "q": 0.631, "r": 0.416, "s": 0.5, "t": 0.368, "u": 0.603, "v": 0.551, "w": 0.804, "x": 0.528, "y": 0.546, "z": 0.5, "{": 0.391, "|": 0.288, "}": 0.391, "~": 0.583, " ": 0.221 };
export const textWidth = (text: string, fontSize: number) => [...text].reduce((em, c) => em + (GLYPH_EM[c] ?? 0.6), 0) * fontSize;

// Room for a label's text across a node or layer box: the box is border-box, then side padding, then the label's
// highlight pill (FlowDiagram's `pill`), each on both sides, less a little slack for kerning and rounding that
// per-glyph widths miss ("Condensation" at 259.5px of 260 still broke).
export const BOX_BORDER = 4;
export const PILL_PADDING = 14;
const SLACK = 8;
export const labelRoom = (boxWidth: number) => boxWidth - 2 * (BOX_BORDER + LABEL_PADDING + PILL_PADDING) - SLACK;

type Labelled = { id: string; label: string; icon?: string };

// Node boxes of a given width: the largest font at which the longest word fits on one line (headless
// Chrome has no hyphenation), then a height that fits an icon above the wrapped label, up to maxHeight.
// If even that is too short the icon shrinks; below MIN_ICON it's dropped rather than squeezed.
// ponytail: one size for every label.
const fitLabels = (nodes: Labelled[], width: number, maxHeight: number) => {
  const widestWord = Math.max(...nodes.flatMap((n) => n.label.split(/\s+/)).map((w) => textWidth(w, 1)));
  const fit = labelRoom(width) / widestWord;
  const fontSize = Math.floor(Math.max(FONT.min, Math.min(FONT.max, fit)));
  const lines = Math.max(...nodes.map((n) => wrapLines(n.label, fontSize, labelRoom(width))));
  const labelHeight = lines * fontSize * LINE_HEIGHT;
  const wantedIcon = nodes.some((n) => n.icon) ? Math.round(fontSize * 1.4) : 0;
  const needed = 2 * NODE_PADDING_Y + labelHeight + (wantedIcon ? wantedIcon + ICON_GAP : 0);
  const height = Math.min(maxHeight, Math.max(MAX_BOX.height, needed));
  const room = Math.floor(height - 2 * NODE_PADDING_Y - labelHeight - ICON_GAP);
  const iconSize = Math.min(wantedIcon, room) >= MIN_ICON ? Math.min(wantedIcon, room) : 0;
  return { fontSize, height, iconSize };
};

export const layoutFlow = (nodes: Labelled[], edges: [string, string][]) => {
  // Longest-path layering: each node sits one column right of its furthest predecessor.
  // ponytail: n relaxation passes, so a cycle just stops climbing at the last column. Fine at 3–7 nodes.
  const column: Record<string, number> = Object.fromEntries(nodes.map((n) => [n.id, 0]));
  for (let pass = 0; pass < nodes.length; pass++) {
    for (const [from, to] of edges) {
      if (from in column && to in column) {
        column[to] = Math.min(nodes.length - 1, Math.max(column[to], column[from] + 1));
      }
    }
  }
  const used = [...new Set(Object.values(column))].sort((a, b) => a - b);
  const columns = used.map((c) => nodes.filter((n) => column[n.id] === c));
  const rows = Math.max(...columns.map((c) => c.length));

  const width = Math.min(MAX_BOX.width, (SAFE_AREA.width - (columns.length - 1) * GAP_X.min) / columns.length);
  const gap = columns.length > 1
    ? Math.max(GAP_X.min, Math.min(GAP_X.max, (SAFE_AREA.width - columns.length * width) / (columns.length - 1)))
    : 0;
  const rowHeight = (SAFE_AREA.height - (rows - 1) * GAP_Y) / rows;
  const { fontSize, height, iconSize } = fitLabels(nodes, width, rowHeight);
  const left = SAFE_AREA.x + (SAFE_AREA.width - (columns.length * width + (columns.length - 1) * gap)) / 2;

  const boxes: Record<string, Box> = {};
  for (const [c, members] of columns.entries()) {
    const top = SAFE_AREA.y + (SAFE_AREA.height - (members.length * height + (members.length - 1) * GAP_Y)) / 2;
    for (const [r, node] of members.entries()) {
      boxes[node.id] = { x: left + c * (width + gap), y: top + r * (height + GAP_Y), width, height };
    }
  }
  return { boxes, fontSize, iconSize };
};

// Where a line from a box's centre heading (dx, dy) crosses its border, so arrows touch the boxes.
const exitPoint = (box: Box, dx: number, dy: number) => {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const hw = box.width / 2;
  const hh = box.height / 2;
  if (Math.abs(dx) * hh >= Math.abs(dy) * hw) {
    return { x: cx + Math.sign(dx) * hw, y: cy + (dy * hw) / Math.abs(dx) };
  }
  return { x: cx + (dx * hh) / Math.abs(dy), y: cy + Math.sign(dy) * hh };
};

type Point = { x: number; y: number };

// Whether the segment p→q passes through the box shrunk by `inset` (negative grows it); touching doesn't count.
export const crosses = (p: Point, q: Point, box: Box, inset = 0) => {
  let [t0, t1] = [0, 1];
  for (const [start, d, lo, hi] of [[p.x, q.x - p.x, box.x, box.x + box.width], [p.y, q.y - p.y, box.y, box.y + box.height]]) {
    if (d === 0) {
      if (start <= lo + inset || start >= hi - inset) return false;
      continue;
    }
    const [a, b] = [(lo + inset - start) / d, (hi - inset - start) / d].sort((m, n) => m - n);
    [t0, t1] = [Math.max(t0, a), Math.min(t1, b)];
    if (t0 >= t1) return false;
  }
  return true;
};

// A flow arrow as a polyline from the source's edge to the target's edge. Straight, unless the line would run
// through another box (an edge skipping a column); then it bends over or under each such box, through the row gap.
// ponytail: one detour per blocking box, not rechecked against that box's neighbours; fine at 3–7 nodes.
const ROUTE_MARGIN = 12;
export const flowRoute = (boxes: Record<string, Box>, from: string, to: string): Point[] => {
  const centre = (b: Box) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
  const [a, b] = [centre(boxes[from]), centre(boxes[to])];
  const blocking = Object.entries(boxes)
    .filter(([id, box]) => id !== from && id !== to && crosses(a, b, box, -ROUTE_MARGIN))
    .map(([, box]) => box)
    .sort((m, n) => (m.x - n.x) * Math.sign(b.x - a.x || 1));
  const via = blocking.flatMap((box) => {
    const c = centre(box);
    const lineY = b.x === a.x ? c.y : a.y + ((b.y - a.y) * (c.x - a.x)) / (b.x - a.x);
    const y = lineY <= c.y ? box.y - GAP_Y / 2 : box.y + box.height + GAP_Y / 2;
    const xs = [box.x, box.x + box.width];
    return (b.x >= a.x ? xs : xs.reverse()).map((x) => ({ x, y }));
  });
  const [first, last] = [via[0] ?? b, via.at(-1) ?? a];
  return [exitPoint(boxes[from], first.x - a.x, first.y - a.y), ...via, exitPoint(boxes[to], last.x - b.x, last.y - b.y)];
};

// Code panels: the largest monospace size at which every line fits without wrapping, so line numbers
// in `highlight` always point at one visual row.
export const CODE_PADDING = 48;
export const CODE_LINE_HEIGHT = 1.5;
const MONO_EM_PER_CHAR = 0.6;
export const codeFontSize = (code: string) => {
  const lines = code.split("\n");
  // Plus the line-number gutter: the last number's digits and two spaces.
  const columns = Math.max(...lines.map((l) => l.length), 1) + String(lines.length).length + 2;
  const byWidth = (SAFE_AREA.width - 2 * CODE_PADDING) / (columns * MONO_EM_PER_CHAR);
  const byHeight = (SAFE_AREA.height - 2 * CODE_PADDING) / (lines.length * CODE_LINE_HEIGHT);
  return Math.floor(Math.min(48, byWidth, byHeight));
};

// A text block in a drawing (storyboard `text` shape): monospace lines on a padded panel, sized from the text.
export const TEXT_SIZE = 36;
// With `numbers`, a gutter as wide as the last line's number plus two columns holds right-aligned line numbers.
// With a `file` or `lang` it's an editor: a bar on top holds the name's tab.
export const FRAME = { bar: 54, icon: 34, iconGap: 12, padX: 22, padY: 16, titleSize: 26 };
const tabWidth = (title: string) => 2 * FRAME.padX + FRAME.icon + FRAME.iconGap + [...title].length * MONO_EM_PER_CHAR * FRAME.titleSize;
export const textBlock = (s: { x?: number; y?: number; text: string; size?: number; numbers?: boolean; file?: string; lang?: Lang }) => {
  const [x, y] = [s.x ?? 0, s.y ?? 0]; // only a terminal's entry has none, and it's never drawn as a block
  const title = s.file ?? (s.lang && LANG_NAME[s.lang]);
  const [bar, tab] = title === undefined ? [0, 0] : [FRAME.bar, tabWidth(title)];
  const size = s.size ?? TEXT_SIZE;
  const lines = s.text.split("\n");
  const [pad, lineHeight] = [0.6 * size, CODE_LINE_HEIGHT * size];
  const columns = Math.max(...lines.map((l) => [...l].length));
  const digits = s.numbers ? String(lines.length).length : 0;
  const gutter = s.numbers ? (digits + 2) * MONO_EM_PER_CHAR * size : 0;
  return {
    x, y, width: Math.max(columns * MONO_EM_PER_CHAR * size + gutter + 2 * pad, tab), height: bar + lines.length * lineHeight + 2 * pad,
    lines, size, pad, lineHeight, gutter, digits, title, bar, tab, top: y + bar + pad,
  };
};

// A terminal's panel: a title bar, then `rows` rows. `columns` is how many characters fit on one.
export const TERMINAL_SIZE = 30;
export const terminalBlock = (s: { x: number; y: number; width: number; rows: number; size?: number }) => {
  const size = s.size ?? TERMINAL_SIZE;
  const lineHeight = CODE_LINE_HEIGHT * size;
  return {
    charWidth: MONO_EM_PER_CHAR * size, x: s.x, y: s.y, width: s.width, height: FRAME.bar + 2 * FRAME.padY + s.rows * lineHeight, size, lineHeight, rows: s.rows,
    top: s.y + FRAME.bar + FRAME.padY, columns: Math.floor((s.width - 2 * FRAME.padX) / (MONO_EM_PER_CHAR * size) + 1e-6),
  };
};

// Where each of an entry's marks sits: its line and column. The validator checks each is there exactly once.
export const markSpots = (text: string, marks: Record<string, string>) =>
  Object.entries(marks).map(([id, mark]) => {
    const before = text.slice(0, text.indexOf(mark)).split("\n");
    return { id, row: before.length - 1, column: [...before.at(-1)!].length, length: [...mark].length };
  });

// A code trace's running line (T26c): a band across line `line` (from 1; fractional while it slides) and a pointer
// left of the panel, in units of the panel's text size: 0.9 wide, 0.4 clear of the panel (RUN_POINTER in all).
export const RUN_POINTER = 1.3;
// A range [line, last] bands every line in it, with the pointer on its first.
export const runMarks = (b: ReturnType<typeof textBlock>, line: number, last = line) => {
  const [y, s] = [b.top + (line - 0.5) * b.lineHeight, b.size];
  return {
    band: { x: b.x + 2, y: y - b.lineHeight / 2, width: b.width - 4, height: (last - line + 1) * b.lineHeight },
    pointer: `${b.x - RUN_POINTER * s},${y - 0.45 * s} ${b.x - 0.4 * s},${y} ${b.x - RUN_POINTER * s},${y + 0.45 * s}`,
  };
};

// How many lines a label wraps to, breaking between words like the browser does (measured glyph widths).
export const wrapLines = (label: string, fontSize: number, width: number) => {
  const space = textWidth(" ", fontSize);
  let lines = 1;
  let used = 0;
  for (const word of label.split(/\s+/).filter(Boolean)) {
    const w = textWidth(word, fontSize);
    if (used === 0) used = w;
    else if (used + space + w <= width) used += space + w;
    else {
      lines++;
      used = w;
    }
  }
  return lines;
};

// Transformational graphic: when the highlight moves along an arrow, a token travels it.
// Only forward along an existing arrow; a jump or a backward move shows no token.
export const tokenEdge = (previous: string | undefined, current: string | undefined, edges: [string, string][]) =>
  (previous !== undefined && previous !== current && edges.find(([from, to]) => from === previous && to === current)) || null;

// An arrowhead's three corners for a line ending at (x, y) heading at `angle` radians.
export const arrowHead = (x: number, y: number, angle: number) => {
  const corner = (offset: number) => `${x - 22 * Math.cos(angle + offset)},${y - 22 * Math.sin(angle + offset)}`;
  return `${x},${y} ${corner(0.45)} ${corner(-0.45)}`;
};

// An arrangement arrow as drawn (ADR 0007): the centre line between two boxes, from where it leaves the first to where it
// enters the second, with a 12px gap at each end. Undefined when the boxes touch or overlap along that line.
export const arrowSpan = (a: Box, b: Box) => {
  const [ax, ay, bx, by] = [a.x + a.width / 2, a.y + a.height / 2, b.x + b.width / 2, b.y + b.height / 2];
  const [dx, dy] = [bx - ax, by - ay];
  const length = Math.hypot(dx, dy);
  const exit = (e: Box) => Math.min(dx ? e.width / 2 / Math.abs(dx) : Infinity, dy ? e.height / 2 / Math.abs(dy) : Infinity) + 12 / length;
  const [t0, t1] = [exit(a), 1 - exit(b)];
  if (!(length > 0) || t1 <= t0) return undefined;
  return { x1: ax + dx * t0, y1: ay + dy * t0, x2: ax + dx * t1, y2: ay + dy * t1, angle: Math.atan2(dy, dx) };
};

// Cycle: 3–6 nodes on an ellipse, clockwise from the top, each joined to the next by an arc.
const CYCLE = { cx: SAFE_AREA.x + SAFE_AREA.width / 2, cy: SAFE_AREA.y + SAFE_AREA.height / 2, rx: 560, ry: 300 };
const ARC_CLEARANCE = 16; // arcs stop this far from a box, leaving room for the arrowhead

export const layoutCycle = (nodes: Labelled[]) => {
  const { width } = MAX_BOX;
  const { fontSize, height, iconSize } = fitLabels(nodes, width, MAX_BOX.height);
  const angles = nodes.map((_, i) => -Math.PI / 2 + (i * 2 * Math.PI) / nodes.length);
  const boxes: Record<string, Box> = {};
  for (const [i, node] of nodes.entries()) {
    const x = CYCLE.cx + CYCLE.rx * Math.cos(angles[i]);
    const y = CYCLE.cy + CYCLE.ry * Math.sin(angles[i]);
    boxes[node.id] = { x: x - width / 2, y: y - height / 2, width, height };
  }
  return { boxes, fontSize, iconSize, angles, ids: nodes.map((n) => n.id) };
};

// The arc from node i to the next, as points along the ellipse that stay clear of both boxes.
export const cycleArc = (layout: ReturnType<typeof layoutCycle>, i: number) => {
  const { boxes, angles, ids } = layout;
  const [from, to] = [boxes[ids[i]], boxes[ids[(i + 1) % ids.length]]];
  const clear = (p: { x: number; y: number }, box: Box) =>
    p.x < box.x - ARC_CLEARANCE || p.x > box.x + box.width + ARC_CLEARANCE ||
    p.y < box.y - ARC_CLEARANCE || p.y > box.y + box.height + ARC_CLEARANCE;
  const span = (2 * Math.PI) / ids.length;
  const points = [];
  for (let step = 0; step <= 180; step++) {
    const angle = angles[i] + (span * step) / 180;
    const p = { x: CYCLE.cx + CYCLE.rx * Math.cos(angle), y: CYCLE.cy + CYCLE.ry * Math.sin(angle) };
    if (clear(p, from) && clear(p, to)) points.push(p);
  }
  return points;
};

// The point a fraction t of the way along a polyline, by distance.
export const pointAlong = (points: { x: number; y: number }[], t: number) => {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
  let remaining = t * lengths.reduce((a, b) => a + b, 0);
  for (const [i, length] of lengths.entries()) {
    if (remaining <= length && length > 0) {
      const f = remaining / length;
      return { x: points[i].x + (points[i + 1].x - points[i].x) * f, y: points[i].y + (points[i + 1].y - points[i].y) * f };
    }
    remaining -= length;
  }
  return points.at(-1)!;
};

// Stack: 2–6 full-width layers top to bottom, icon to the left of the label. The largest font (down to
// the legible minimum) at which every label fits its layer.
const STACK = { width: 1200, gap: 24, maxHeight: 160 };
export const layoutStack = (layers: Labelled[]) => {
  const height = Math.floor(Math.min(STACK.maxHeight, (SAFE_AREA.height - (layers.length - 1) * STACK.gap) / layers.length));
  let fontSize = FONT.max;
  let iconSize = 0;
  for (; fontSize > FONT.min; fontSize--) {
    iconSize = layers.some((l) => l.icon) ? Math.round(fontSize * 1.4) : 0;
    const room = labelRoom(STACK.width) - (iconSize ? iconSize + ICON_GAP : 0);
    const lines = Math.max(...layers.map((l) => wrapLines(l.label, fontSize, room)));
    const wordsFit = layers.every((l) => l.label.split(/\s+/).every((w) => textWidth(w, fontSize) <= room));
    if (wordsFit && 2 * NODE_PADDING_Y + lines * fontSize * LINE_HEIGHT <= height && iconSize <= height - 2 * NODE_PADDING_Y) break;
  }
  iconSize = layers.some((l) => l.icon) ? Math.min(Math.round(fontSize * 1.4), Math.floor(height - 2 * NODE_PADDING_Y)) : 0;
  const top = SAFE_AREA.y + (SAFE_AREA.height - (layers.length * height + (layers.length - 1) * STACK.gap)) / 2;
  const x = SAFE_AREA.x + (SAFE_AREA.width - STACK.width) / 2;
  const boxes: Record<string, Box> = {};
  for (const [i, layer] of layers.entries()) boxes[layer.id] = { x, y: top + i * (height + STACK.gap), width: STACK.width, height };
  return { boxes, fontSize, iconSize };
};

// Chart: bars (or line points) in equal slots, rising from a zero baseline; room above for values and
// below for labels. ponytail: values must be ≥ 0 (the schema says so); add a signed axis when needed.
const CHART = { valueRoom: 70, labelRoom: 90, maxBar: 160 };
export const layoutChart = (points: { label: string; value: number }[]) => {
  const top = SAFE_AREA.y + CHART.valueRoom;
  const baseline = SAFE_AREA.y + SAFE_AREA.height - CHART.labelRoom;
  const slot = SAFE_AREA.width / points.length;
  const barWidth = Math.min(CHART.maxBar, slot * 0.6);
  const max = Math.max(...points.map((p) => p.value)) || 1;
  const bars: Box[] = points.map((p, i) => {
    const height = (p.value / max) * (baseline - top);
    return { x: SAFE_AREA.x + slot * i + (slot - barWidth) / 2, y: baseline - height, width: barWidth, height };
  });
  const widestWord = Math.max(...points.flatMap((p) => p.label.split(/\s+/)).map((w) => textWidth(w, 1)));
  const labelFont = Math.floor(Math.max(FONT.min, Math.min(40, (slot - 2 * LABEL_PADDING) / widestWord)));
  return { bars, baseline, top, slot, labelFont };
};

// "42%" but "8.2 billion": symbols attach, words get a space.
export const formatValue = (value: number, unit: string | undefined) =>
  unit === undefined ? `${value}` : /^\p{L}/u.test(unit) ? `${value} ${unit}` : `${value}${unit}`;

// A grid of values (pixels, weights, a feature map, an array): one cell per value, laid out by the renderer
// so values never have to be placed by hand. Values shrink to fit their cell (Illustration.tsx draws them).
export type GridValues = (number | string | null)[][];
export const MIN_GRID_FONT = 24;
export const gridFontSize = (cell: number, text: string) => Math.min(cell * 0.42, (cell * 0.9) / (0.6 * Math.max(1, text.length)));
export const layoutGrid = (grid: { x: number; y: number; cell: number; values: GridValues; shade?: boolean | [number, number] }) => {
  const numbers = grid.values.flat().filter((v): v is number => typeof v === "number");
  // A fixed range keeps shades consistent across parts that show pieces of one grid.
  const [min, max] = Array.isArray(grid.shade) ? grid.shade : [Math.min(...numbers), Math.max(...numbers)];
  return grid.values.flatMap((row, r) =>
    row.map((value, c) => {
      // A hyphen renders as "- 1" in tabular figures; the minus sign doesn't.
      const text = value === null ? "" : typeof value === "number" ? String(value).replace("-", "−") : value;
      return {
        x: grid.x + c * grid.cell, y: grid.y + r * grid.cell, size: grid.cell, text, fontSize: gridFontSize(grid.cell, text), empty: value === null,
        // Darker = larger, so the numbers also read as a picture (concrete first; SPEC "One example, told well").
        shade: grid.shade && typeof value === "number" ? (max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0) : undefined,
      };
    }),
  );
};

// WCAG relative luminance; used to pick light or dark text on a shaded cell.
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = (hex: string) => {
  const [r, g, b] = channels(hex).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);
// A cell's fill runs from the surface to the ink; its text is whichever of black or white reads better.
// Only pure black and white clear 4.5:1 on every mid-tone (slate-900 drops to 4.46 on mid grey).
export const shadeColors = (ink: string, t: number) => {
  const [a, b] = [channels(theme.surface), channels(ink)];
  const fill = `#${a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
  return { fill, text: ratio(fill, "#000000") >= ratio(fill, "#ffffff") ? "#000000" : "#ffffff" };
};

// The box a part's solid shapes cover, for the sketch-F highlight tile behind a whole part. Undefined when the part is only
// lines (arrows, rays, connectors): a tile around a diagonal line would cover its neighbours, so those keep a glow.
// ponytail: a path counts only if it uses absolute M/L/C/Q/S/T/Z, read as point pairs (control points included, so
// a curve's box may run a little wide); anything else is left out of the box.
const OPEN = (s: Shape) => s.shape === "line" || s.shape === "polyline" || (s.shape === "path" && (s.fill ?? "none") === "none");
export const tileBox = (shapes: Shape[], thingBox: (name: string) => [number, number] | undefined): Box | undefined => {
  // Lines in a part (a tag's connector) stay out of the tile, or it would stretch over what they point at.
  const solid = shapes.filter((s) => !OPEN(s));
  const xs: number[] = [];
  const ys: number[] = [];
  const add = (x: number, y: number) => { xs.push(x); ys.push(y); };
  const pairs = (nums: number[]) => { for (let i = 0; i + 1 < nums.length; i += 2) add(nums[i], nums[i + 1]); };
  const numbers = (text: string) => (text.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? []).map(Number);
  for (const s of solid) {
    switch (s.shape) {
      case "rect": add(s.x, s.y); add(s.x + s.width, s.y + s.height); break;
      case "circle": add(s.cx - s.r, s.cy - s.r); add(s.cx + s.r, s.cy + s.r); break;
      case "ellipse": add(s.cx - s.rx, s.cy - s.ry); add(s.cx + s.rx, s.cy + s.ry); break;
      case "polygon": pairs(numbers(s.points)); break;
      case "path": if (!/[a-df-zHVA]/.test(s.d)) pairs(numbers(s.d)); break;
      case "icon": add(s.x, s.y); add(s.x + s.size, s.y + s.size); break;
      case "art": add(s.x, s.y); add(s.x + s.size, s.y + artHeight(s)); break;
      case "thing": {
        const box = thingBox(s.name);
        if (box) { add(s.x, s.y); add(s.x + s.size, s.y + (s.size * box[1]) / box[0]); }
        break;
      }
      case "grid": for (const c of layoutGrid(s)) { add(c.x, c.y); add(c.x + c.size, c.y + c.size); } break;
      case "terminal": { const b = terminalBlock(s); add(b.x, b.y); add(b.x + b.width, b.y + b.height); break; }
      case "text": if (s.in === undefined) { const b = textBlock(s); add(b.x, b.y); add(b.x + b.width, b.y + b.height); break; }
    }
  }
  if (!xs.length) return undefined;
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
};

// Renderer-owned layout in drawings (ADR 0007): the offset that moves each arranged part's box onto its slot.
// Arrangements apply in order, so a group can sit inside a container that an earlier arrangement placed.
// A part with no solid shapes has no box and is left where it is (the validator rejects it).
export const ARRANGE_GAP = 40;
export const arrangeParts = (
  parts: { id: string; shapes: Shape[] }[], arrange: Arrangement[], thingBox: (name: string) => [number, number] | undefined,
): Record<string, { x: number; y: number }> => {
  const offsets: Record<string, { x: number; y: number }> = {};
  const boxOf = (id: string): Box | undefined => {
    const part = parts.find((p) => p.id === id);
    const box = part && tileBox(part.shapes, thingBox);
    const o = offsets[id] ?? { x: 0, y: 0 };
    return box && { ...box, x: box.x + o.x, y: box.y + o.y };
  };
  for (const group of arrange) {
    const container = group.in === undefined ? undefined : boxOf(group.in);
    const [cx, cy] = container ? [container.x + container.width / 2, container.y + container.height / 2] : (group.at ?? [NaN, NaN]);
    if (Number.isNaN(cx)) continue;
    const items = group.parts.map((id) => ({ id, box: boxOf(id) })).filter((i): i is { id: string; box: Box } => i.box !== undefined);
    const gap = group.gap ?? ARRANGE_GAP;
    const along = group.as === "column" ? "height" : "width";
    const total = items.reduce((sum, i) => sum + i.box[along], 0) + gap * (items.length - 1);
    let cursor = -total / 2;
    // A ring's radius is the one whose circumference holds every item (its larger side) plus a gap after each.
    const radius = items.reduce((sum, i) => sum + Math.max(i.box.width, i.box.height) + gap, 0) / (2 * Math.PI);
    items.forEach(({ id, box }, k) => {
      let [x, y] = [cx, cy];
      if (group.as === "ring") {
        const angle = -Math.PI / 2 + (2 * Math.PI * k) / items.length;
        [x, y] = [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
      } else {
        const centre = cursor + box[along] / 2;
        cursor += box[along] + gap;
        if (along === "width") x += centre; else y += centre;
      }
      const o = offsets[id] ?? { x: 0, y: 0 };
      offsets[id] = { x: o.x + x - (box.x + box.width / 2), y: o.y + y - (box.y + box.height / 2) };
    });
  }
  return offsets;
};

// Renderer-placed labels (ADR 0010). A label's box with the pill's padding (Illustration.tsx draws it so).
// 34px (T56; was 40): names stay quieter than what they name, and over 24px when a reused drawing is shown at 71%.
export const LABEL_FONT = 34;
// A label shrinks with its part, down to 70% (ADR 0014), so it doesn't outweigh it. Never grows.
export const labelScale = (partScale = 1) => Math.min(1, Math.max(0.7, partScale));
export const LABEL_LINE = Math.round(LABEL_FONT * 1.3);
export const labelSize = (text: string, scale = 1) => {
  const lines = text.split("\n");
  return { width: (Math.max(...lines.map((l) => textWidth(l, LABEL_FONT))) + 32) * scale, height: (lines.length * LABEL_LINE + 12) * scale };
};
// Whether a label centred at `at` lies wholly inside a box or round shape of its own part: a name written on the thing.
export const labelInside = (shapes: Shape[], [x, y]: [number, number], { width, height }: { width: number; height: number }) => {
  const [w, h] = [width / 2, height / 2];
  const round = (cx: number, cy: number, rx: number, ry: number) => ((Math.abs(x - cx) + w) / rx) ** 2 + ((Math.abs(y - cy) + h) / ry) ** 2 <= 1;
  return shapes.some((s) => s.shape === "rect" ? holds(s, { x: x - w, y: y - h, width, height })
    : s.shape === "circle" ? round(s.cx, s.cy, s.r, s.r) : s.shape === "ellipse" && round(s.cx, s.cy, s.rx, s.ry));
};
// A label on two lines, broken at the space that leaves them most even; undefined for a single word.
export const twoLines = (text: string) => {
  const words = text.split(/\s+/);
  const widest = (s: string) => Math.max(...s.split("\n").map((l) => textWidth(l, 1)));
  return words.slice(1).map((_, i) => `${words.slice(0, i + 1).join(" ")}\n${words.slice(i + 1).join(" ")}`)
    .sort((a, b) => widest(a) - widest(b))[0];
};
const LABEL_GAP = 12;
// px of air a label keeps from every part's edge, its own included: the pill's fill would otherwise cover a border.
export const LABEL_CLEAR = 6;
const EDGE_TOUCH = 4; // px: edges this close only touch, as in lint
export type Segment = [Point, Point];
// One labelled (or obstructing) thing at a beat's end, already posed: its shapes' boxes, its lines, its whole box,
// and its halo if it's the highlighted part. `previous` is where its label sat last beat, `hint` the author's labelAt.
// `pictures` are icons, art and kit things: a label never lands on one, unless the author's hint puts it wholly inside (a screen).
export type LabelItem = { id: string; text?: string; hint?: [number, number]; previous?: [number, number]; box?: Box; boxes: Box[]; pictures?: Box[]; segments: Segment[]; halo?: Box; avoid?: Box[]; avoidLines?: Segment[]; scale?: number };
// The sides a scene's labels can share (T56), as slotsAround orders them.
export const LABEL_SIDES = ["below", "above", "right"] as const;
export type LabelSide = (typeof LABEL_SIDES)[number];
const overlaps = (a: Box, b: Box) =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > EDGE_TOUCH && Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > EDGE_TOUCH;
// Gap between two boxes (0 when they touch or overlap).
export const boxGap = (a: Box, b: Box) =>
  Math.hypot(Math.max(0, a.x - (b.x + b.width), b.x - (a.x + a.width)), Math.max(0, a.y - (b.y + b.height), b.y - (a.y + a.height)));
// Gap between a box and a drawn line: a diagonal's bounding box is mostly empty, so it would seem nearer than it is.
// ponytail: sampled every 1/32 of a segment; exact distance if a long line ever misjudges.
export const lineGap = (b: Box, segments: Segment[]) =>
  Math.min(...segments.flatMap(([p, q]) => Array.from({ length: 33 }, (_, i) => boxGap(b, { x: p.x + ((q.x - p.x) * i) / 32, y: p.y + ((q.y - p.y) * i) / 32, width: 0, height: 0 }))));
export const holds = (outer: Box, inner: Box) =>
  inner.x >= outer.x - EDGE_TOUCH && inner.y >= outer.y - EDGE_TOUCH &&
  inner.x + inner.width <= outer.x + outer.width + EDGE_TOUCH && inner.y + inner.height <= outer.y + outer.height + EDGE_TOUCH;
// Candidate centres around a box: below, above, right, left, then the corners; `ring` 1 sits one label-height further out.
const slotsAround = (b: Box, w: number, h: number, ring: number): [number, number][] => {
  const g = LABEL_GAP + ring * h;
  const [cx, cy] = [b.x + b.width / 2, b.y + b.height / 2];
  const [below, above, right, left] = [b.y + b.height + g + h / 2, b.y - g - h / 2, b.x + b.width + g + w / 2, b.x - g - w / 2];
  return [[cx, below], [cx, above], [right, cy], [left, cy], [right, below], [left, below], [right, above], [left, above]];
};
// Greedy candidate-position placement (Christensen, Marks & Shieber 1995), in the items' order: the hint if clear, then
// last beat's slot, then 16 slots around the part (nearest the hint first). Clear means inside `area`, off every
// placed label, and not across any shape's edge, line or halo (lying wholly inside its own part, or a part that holds its
// part, is fine: a token in a box). If no slot clears, a second pass also allows the part that holds its own
// part's centre (a vent poking out of the cone it runs through): the label sits beside its part, in the body they share.
// Nothing clear either way: the label keeps its previous slot or hint and is reported, never hidden.
// Each pass first wants a slot nearer its own part than any other (ADR 0014: a label names the part it sits closest to;
// Imhof 1975), then settles for any clear one, reported in `loose`: labelPlan tries it on two lines, and lint's
// `label-ambiguous` flags what's left.
// ponytail: greedy, not simulated annealing; drawings hold 3–15 labels. Upgrade if many come back unplaced.
// `side` (T56): the side this scene's labels share. It comes before any spot outside the part; a hint inside the part still wins.
export const placeLabels = (items: LabelItem[], area: Box, side?: LabelSide) => {
  const at: Record<string, [number, number]> = {};
  const unplaced: string[] = [];
  const loose: string[] = [];
  const taken: Box[] = [];
  for (const item of items) {
    if (!item.text) continue;
    const { width, height } = labelSize(item.text, item.scale);
    const boxAt = ([x, y]: [number, number]): Box => ({ x: x - width / 2, y: y - height / 2, width, height });
    const centre = item.box && { x: item.box.x + item.box.width / 2, y: item.box.y + item.box.height / 2, width: 0, height: 0 };
    // A free-standing label has no part, so it belongs to whatever its hint sits in (T56).
    const shares = (b: Box, loose = false) => !item.box ? !!item.hint && holds(b, { x: item.hint[0], y: item.hint[1], width: 0, height: 0 }) : (holds(b, item.box) || (loose && !!centre && holds(b, centre)));
    let steady = true; // T37: keep clear of the halos `avoid` lists too, unless no slot can
    const clear = (l: Box, hinted: boolean, loose = false) => holds(area, l) && !taken.some((t) => overlaps(t, l)) && items.every((o) =>
      // Inside another part only when its own part is inside that one too (a token in a box); otherwise it names the wrong part.
      o.boxes.every((b) => boxGap(l, b) >= LABEL_CLEAR || (holds(b, l) && (o.id === item.id || shares(b, loose)))) &&
      (o.pictures ?? []).every((b) => boxGap(l, b) >= LABEL_CLEAR || (hinted && holds(b, l))) &&
      o.segments.every(([p, q]) => !crosses(p, q, l, -EDGE_TOUCH)) &&
      (!o.halo || o.id === item.id || !overlaps(l, o.halo) || holds(o.halo, l))) &&
      (!steady || ((item.avoid ?? []).every((h) => !overlaps(l, h) || holds(h, l)) && (item.avoidLines ?? []).every(([p, q]) => !crosses(p, q, l, -EDGE_TOUCH))));
    const around = item.box ?? (item.hint && { x: item.hint[0], y: item.hint[1], width: 0, height: 0 });
    const near = (ring: number) => {
      const slots = around ? slotsAround(around, width, height, ring) : [];
      const hint = item.hint;
      return hint ? slots.sort((a, b) => Math.hypot(a[0] - hint[0], a[1] - hint[1]) - Math.hypot(b[0] - hint[0], b[1] - hint[1])) : slots;
    };
    // The hint first, so a label pushed aside returns home once its spot clears; then last beat's slot, so it doesn't wander.
    const inOwn = item.hint && item.box && holds(item.box, { x: item.hint[0], y: item.hint[1], width: 0, height: 0 });
    const shared = side && item.box && !inOwn ? slotsAround(item.box, width, height, 0)[LABEL_SIDES.indexOf(side)] : undefined;
    // A wrapped label sits in a narrow gap, where a neighbour's glow may reach in: it may also shift a little sideways.
    const nudged = item.text.includes("\n") ? near(0).flatMap(([x, y]): [number, number][] => [[x - LABEL_GAP, y], [x + LABEL_GAP, y]]) : [];
    const candidates = [shared, item.hint, item.previous, ...near(0), ...nudged, ...near(1)].filter((c): c is [number, number] => c !== undefined);
    const own = item.box;
    const onlyLines = !item.boxes.length && !item.pictures?.length && item.segments.length > 0;
    const attached = (l: Box, gap = own ? boxGap(l, own) : 0) => !own || items.every((o) => o.id === item.id || !o.box || holds(o.box, own) || holds(o.box, l) || gap < boxGap(l, o.box));
    const find = () => candidates.find((c) => clear(boxAt(c), c === item.hint) && attached(boxAt(c))) ??
      candidates.find((c) => clear(boxAt(c), c === item.hint, true) && attached(boxAt(c))) ??
      candidates.find((c) => clear(boxAt(c), c === item.hint)) ?? candidates.find((c) => clear(boxAt(c), c === item.hint, true));
    const pick = find() ?? ((steady = false), find());
    const chosen = pick ?? item.previous ?? item.hint ?? candidates[0];
    if (!pick) unplaced.push(item.id);
    else if (!attached(boxAt(pick), onlyLines ? lineGap(boxAt(pick), item.segments) : undefined)) loose.push(item.id);
    if (!chosen) continue;
    at[item.id] = chosen;
    taken.push(boxAt(chosen));
  }
  return { at, unplaced, loose };
};
// An open shape's lines as point-to-point segments. A path's absolute M/L/Q/C curves are sampled along the curve
// (8 points each), so a label beside a bend isn't judged by the control points; other commands read as point pairs.
const NUM = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;
const pathPoints = (d: string): Point[] => {
  const pts: Point[] = [];
  for (const [, cmd, args] of d.matchAll(/([MLQCSTZ])([^MLQCSTZ]*)/g)) {
    const n = (args.match(NUM) ?? []).map(Number);
    const from = pts.at(-1) ?? { x: 0, y: 0 };
    const at = (i: number) => ({ x: n[i], y: n[i + 1] });
    if (cmd === "Q" && n.length >= 4) {
      const [c, e] = [at(0), at(2)];
      for (let k = 1; k <= 8; k++) { const t = k / 8, u = 1 - t; pts.push({ x: u * u * from.x + 2 * u * t * c.x + t * t * e.x, y: u * u * from.y + 2 * u * t * c.y + t * t * e.y }); }
    } else if (cmd === "C" && n.length >= 6) {
      const [c1, c2, e] = [at(0), at(2), at(4)];
      for (let k = 1; k <= 8; k++) {
        const t = k / 8, u = 1 - t;
        pts.push({ x: u ** 3 * from.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t ** 3 * e.x, y: u ** 3 * from.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t ** 3 * e.y });
      }
    } else for (let i = 0; i + 1 < n.length; i += 2) pts.push(at(i));
  }
  return pts;
};
export const shapeSegments = (s: Shape): Segment[] => {
  const pairs = (text: string) => { const n = (text.match(NUM) ?? []).map(Number); return Array.from({ length: Math.floor(n.length / 2) }, (_, i) => ({ x: n[2 * i], y: n[2 * i + 1] })); };
  const pts: Point[] = s.shape === "line" ? [{ x: s.x1, y: s.y1 }, { x: s.x2, y: s.y2 }]
    : s.shape === "polyline" ? pairs(s.points)
    : s.shape === "path" && (s.fill ?? "none") === "none" && !/[a-df-zHVA]/.test(s.d) ? pathPoints(s.d)
    : [];
  return pts.slice(1).map((q, i): Segment => [pts[i], q]);
};

// A reused drawing under a text band (prompt, recap, quiz): the box its visible parts and their labels cover, in canvas
// coordinates, and the scale and offset that fit that box into the room below the band. Fitting the drawing rather
// than the whole canvas keeps a small drawing large and readable (T29). `labels` are the label boxes as placed
// (labelPlan's `boxes`), so a label the renderer moves, or a free-standing one, is inside too.
// ponytail: parts are measured at their start pose, and rotation is ignored.
type Placed = { x: number; y: number; scale?: number; opacity?: number };
export const drawingBox = (
  parts: { id: string; shapes: Shape[] }[],
  poses: Record<string, Placed | undefined>, hidden: string[], thingBox: (name: string) => [number, number] | undefined,
  labels: Box[] = [],
): Box | undefined => {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const b of labels) { xs.push(b.x, b.x + b.width); ys.push(b.y, b.y + b.height); }
  for (const part of parts) {
    const pose = poses[part.id];
    if (hidden.includes(part.id) || pose?.opacity === 0) continue;
    const pts: [number, number][] = [];
    const solid = tileBox(part.shapes, thingBox);
    if (solid) pts.push([solid.x, solid.y], [solid.x + solid.width, solid.y + solid.height]);
    for (const s of part.shapes) {
      if (s.shape === "line") pts.push([s.x1, s.y1], [s.x2, s.y2]);
      if (s.shape === "polyline") { const n = s.points.split(/[\s,]+/).filter(Boolean).map(Number); for (let i = 0; i + 1 < n.length; i += 2) pts.push([n[i], n[i + 1]]); }
    }
    if (!pts.length) continue;
    const [x0, y0] = [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1]))];
    const [x1, y1] = [Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
    const [cx, cy, k] = [(x0 + x1) / 2, (y0 + y1) / 2, pose?.scale ?? 1];
    const at = (x: number, y: number) => { xs.push(cx + (x - cx) * k + (pose?.x ?? 0)); ys.push(cy + (y - cy) * k + (pose?.y ?? 0)); };
    at(x0, y0); at(x1, y1);
  }
  if (!xs.length) return undefined;
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
};

// The scale and screen offset that fit `content` (canvas coordinates) centred in `room` (screen coordinates), never
// larger than the drawing's own size.
export const fitDrawing = (content: Box, room: Box, max = 1) => {
  const scale = Math.min(room.width / content.width, room.height / content.height, max);
  const screen = { x: SAFE_AREA.x + content.x, y: SAFE_AREA.y + content.y };
  return { scale, dx: room.x + (room.width - content.width * scale) / 2 - screen.x * scale, dy: room.y + (room.height - content.height * scale) / 2 - screen.y * scale };
};
