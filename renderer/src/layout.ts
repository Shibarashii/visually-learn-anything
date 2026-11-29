// Left-to-right diagram layout for 3–7 node explainers. Pure so it can be unit tested.
export type Box = { x: number; y: number; width: number; height: number };

// Remotion's video-layout guidance (80px sides, 100px top/bottom at 1080 wide), widened for 1920×1080.
export const SAFE_AREA = { x: 160, y: 100, width: 1600, height: 880 };
const GAP_X = 40; // room for an arrow between columns
const GAP_Y = 48;
const MAX_BOX = { width: 380, height: 180 };
const FONT = { min: 28, max: 52 };
export const LABEL_PADDING = 12;
const EM_PER_CHAR = 0.6; // bold sans-serif measures about 0.55em per character

export const layoutFlow = (nodes: { id: string; label: string }[], edges: [string, string][]) => {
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

  const width = Math.min(MAX_BOX.width, (SAFE_AREA.width - (columns.length - 1) * GAP_X) / columns.length);
  const height = Math.min(MAX_BOX.height, (SAFE_AREA.height - (rows - 1) * GAP_Y) / rows);
  const left = SAFE_AREA.x + (SAFE_AREA.width - (columns.length * width + (columns.length - 1) * GAP_X)) / 2;

  const boxes: Record<string, Box> = {};
  for (const [c, members] of columns.entries()) {
    const top = SAFE_AREA.y + (SAFE_AREA.height - (members.length * height + (members.length - 1) * GAP_Y)) / 2;
    for (const [r, node] of members.entries()) {
      boxes[node.id] = { x: left + c * (width + GAP_X), y: top + r * (height + GAP_Y), width, height };
    }
  }
  // Largest size at which the longest word still fits on one line. Headless Chrome has no hyphenation.
  // ponytail: one size for every label and no height check; tall branch stacks with 3-line labels can overflow.
  const longestWord = Math.max(...nodes.flatMap((n) => n.label.split(/\s+/)).map((w) => w.length));
  const fit = (width - 2 * LABEL_PADDING) / (longestWord * EM_PER_CHAR);
  const fontSize = Math.floor(Math.max(FONT.min, Math.min(FONT.max, fit)));
  return { boxes, fontSize };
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
