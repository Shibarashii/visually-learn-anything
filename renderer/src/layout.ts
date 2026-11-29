// Left-to-right diagram layout for 3–7 node explainers. Pure so it can be unit tested.
export type Box = { x: number; y: number; width: number; height: number };

// Remotion's video-layout guidance (80px sides, 100px top/bottom at 1080 wide), widened for 1920×1080.
export const SAFE_AREA = { x: 160, y: 100, width: 1600, height: 880 };
const GAP_X = { min: 40, max: 160 }; // arrows grow into spare width so the moving token visibly travels
const GAP_Y = 48;
const MAX_BOX = { width: 320, height: 180 };
const FONT = { min: 28, max: 52 };
export const LABEL_PADDING = 12;
export const NODE_PADDING_Y = 16;
export const LINE_HEIGHT = 1.15;
export const ICON_GAP = 8;
const MIN_ICON = 24;
const EM_PER_CHAR = 0.6; // bold sans-serif measures about 0.55em per character

export const layoutFlow = (nodes: { id: string; label: string; icon?: string }[], edges: [string, string][]) => {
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

  // Largest size at which the longest word still fits on one line. Headless Chrome has no hyphenation.
  // ponytail: one size for every label.
  const longestWord = Math.max(...nodes.flatMap((n) => n.label.split(/\s+/)).map((w) => w.length));
  const fit = (width - 2 * LABEL_PADDING) / (longestWord * EM_PER_CHAR);
  const fontSize = Math.floor(Math.max(FONT.min, Math.min(FONT.max, fit)));

  // Boxes grow to fit an icon above the wrapped label, up to the row's share of the safe area.
  // If even that is too short, the icon shrinks; below MIN_ICON it's dropped rather than squeezed.
  const lines = Math.max(...nodes.map((n) => wrapLines(n.label, fontSize, width - 2 * LABEL_PADDING)));
  const labelHeight = lines * fontSize * LINE_HEIGHT;
  const wantedIcon = nodes.some((n) => n.icon) ? Math.round(fontSize * 1.4) : 0;
  const needed = 2 * NODE_PADDING_Y + labelHeight + (wantedIcon ? wantedIcon + ICON_GAP : 0);
  const height = Math.min(rowHeight, Math.max(MAX_BOX.height, needed));
  const room = Math.floor(height - 2 * NODE_PADDING_Y - labelHeight - ICON_GAP);
  const iconSize = Math.min(wantedIcon, room) >= MIN_ICON ? Math.min(wantedIcon, room) : 0;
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

// Where the line between two box centres crosses each box's border, so arrows touch the boxes.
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

export const arrowBetween = (from: Box, to: Box) => {
  const dx = to.x + to.width / 2 - (from.x + from.width / 2);
  const dy = to.y + to.height / 2 - (from.y + from.height / 2);
  const start = exitPoint(from, dx, dy);
  const end = exitPoint(to, -dx, -dy);
  return { x1: start.x, y1: start.y, x2: end.x, y2: end.y };
};

// Code panels: the largest monospace size at which every line fits without wrapping, so line numbers
// in `highlight` always point at one visual row.
export const CODE_PADDING = 48;
export const CODE_LINE_HEIGHT = 1.5;
const MONO_EM_PER_CHAR = 0.6;
export const codeFontSize = (code: string) => {
  const lines = code.split("\n");
  const columns = Math.max(...lines.map((l) => l.length), 1);
  const byWidth = (SAFE_AREA.width - 2 * CODE_PADDING) / (columns * MONO_EM_PER_CHAR);
  const byHeight = (SAFE_AREA.height - 2 * CODE_PADDING) / (lines.length * CODE_LINE_HEIGHT);
  return Math.floor(Math.min(48, byWidth, byHeight));
};

// How many lines a label wraps to, breaking between words like the browser does (estimated widths).
export const wrapLines = (label: string, fontSize: number, width: number) => {
  const em = EM_PER_CHAR * fontSize;
  let lines = 1;
  let used = 0;
  for (const word of label.split(/\s+/).filter(Boolean)) {
    const w = word.length * em;
    if (used === 0) used = w;
    else if (used + em + w <= width) used += em + w;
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

export const tokenPosition = (from: Box, to: Box, t: number) => {
  const { x1, y1, x2, y2 } = arrowBetween(from, to);
  return { x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t };
};
