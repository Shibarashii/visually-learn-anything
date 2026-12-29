// Geometry lint for review frames (ADR 0006, SPEC → "Render review"): flags layout bugs measured from what the
// render actually drew (renderer/src/geometry.tsx), so overlaps are found by arithmetic, not judged by a model.
// Each flag is a candidate: the critic rules it FAIL, PASS or INTENTIONAL. One rule, remnants, reads the storyboard.
// Usage: node scripts/lint.ts <storyboard.json> <frames-dir>   (the folder stills.ts wrote) → exit 1 with flags
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { LABEL_CLEAR, SAFE_AREA, boxGap as gap, crosses, labelSize, lineGap, type Segment } from "../renderer/src/layout.ts";
import { Storyboard, litIds } from "../renderer/src/storyboard.ts";
import { theme } from "../renderer/src/theme.ts";
import type { GeoBox } from "../renderer/src/geometry.tsx";

export type Flag = { rule: string; at: string; ids: string[]; message: string };
type Frame = { name: string; boxes: GeoBox[] };
type Rect = Pick<GeoBox, "x" | "y" | "width" | "height">;

const CROWDED = 0.25; // a glow covering less of a neighbouring part than this only brushes it (T58: module 1 of the containers course)
const TOUCH = 4; // px: edges this close only touch (antialiasing, rounding), they don't overlap
// A box fading in or out below this opacity isn't judged yet. Parts faded behind a highlight (theme.fade, 40%) are still
// plainly visible, so they're judged too (T26b: two overlapping code panels went unseen while one was faded).
const VISIBLE = theme.fade * 0.75;

const overlap = (a: Rect, b: Rect) =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > TOUCH &&
  Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > TOUCH;
const covered = (by: Rect, r: Rect) => // the share of `r` under `by`, for two that overlap
  ((Math.min(by.x + by.width, r.x + r.width) - Math.max(by.x, r.x)) * (Math.min(by.y + by.height, r.y + r.height) - Math.max(by.y, r.y))) / (r.width * r.height);
const contains = (outer: Rect, inner: Rect) =>
  inner.x >= outer.x - TOUCH && inner.y >= outer.y - TOUCH &&
  inner.x + inner.width <= outer.x + outer.width + TOUCH && inner.y + inner.height <= outer.y + outer.height + TOUCH;
const centreIn =(r: Rect, outer: Rect) => contains(outer, { x: r.x + r.width / 2, y: r.y + r.height / 2, width: 0, height: 0 });
const SAFE = { x: SAFE_AREA.x, y: SAFE_AREA.y, width: SAFE_AREA.width, height: SAFE_AREA.height };

const frameFlags = ({ name, boxes: all }: Frame): Flag[] => {
  const boxes = all.filter((b) => b.opacity >= VISIBLE);
  const of = (kind: string) => boxes.filter((b) => b.kind === kind);
  const flags: Flag[] = [];
  const flag = (rule: string, ids: string[], message: string) => flags.push({ rule, at: name, ids, message });
  // Code panels (`text`) are parts for every rule below, and also have one of their own.
  const [texts, strokes, labels, halos] = [of("text"), of("stroke"), of("label"), of("halo")];
  const parts = [...of("part"), ...texts];

  // Parts may overlap on purpose (a line inside its frame), but a code panel crossing another part hides code:
  // it may sit inside a part, or have a part laid inside it, never straddle one. Two panels never overlap (T26b).
  texts.forEach((t) => parts.forEach((o) => {
    if (o === t || o.id === t.id || (o.kind === "text" && parts.indexOf(o) < parts.indexOf(t)) || !overlap(t, o)) return;
    if (o.kind === "part" && (contains(o, t) || contains(t, o))) return;
    flag("text-overlap", [t.id, o.id], `code panel "${t.id}" overlaps ${o.kind === "text" ? "code panel" : "part"} "${o.id}"`);
  }));

  labels.forEach((a, i) => labels.slice(i + 1).forEach((b) => {
    if (overlap(a, b)) flag("label-overlap", [a.id, b.id], `labels "${a.id}" and "${b.id}" overlap`);
  }));
  // A label inside another part sits on a container (a token in a prompt box); one across its edge, or across a
  // connector line, crowds it. Boxes are per shape, so a part's own lines don't stretch its box.
  // A measured line or polyline is judged by its segments, not its box, as placement does (ADR 0010).
  const onLine = (label: Rect, s: GeoBox) =>
    s.points!.slice(1).some((q, i) => crosses({ x: s.points![i][0], y: s.points![i][1] }, { x: q[0], y: q[1] }, label, -TOUCH));
  // The air scales with the label: one shrunk with its part, or under a prompt's text band, needs less.
  const clearOf = (label: Rect) => LABEL_CLEAR * Math.min(1, label.height / labelSize("x").height);
  for (const label of labels) {
    for (const part of [...parts, ...strokes]) {
      if (part.points?.length && part.kind === "stroke") {
        if (part.id !== label.id && onLine(label, part)) flag("label-on-part", [label.id, part.id], `label "${label.id}" runs across the edge of part "${part.id}"`);
        continue;
      }
      // Any part, its own too: a pill touching a border hides it (the same air placement keeps, LABEL_CLEAR).
      if (gap(label, part) < clearOf(label) && !contains(part, label) && !(part.id === label.id && centreIn(label, part))) { // centred on its own: text-overflow
        flag("label-on-part", [label.id, part.id], `label "${label.id}" runs across or touches the edge of part "${part.id}"`);
      }
    }
  }
  // A label reads as naming the part it sits closest to (ADR 0014; Imhof 1975), so one nearer another part is ambiguous.
  // A part that holds the label or its own part (a container) doesn't count. A label's own part may be just a line.
  for (const label of labels) {
    const own = [...parts, ...strokes].filter((p) => p.id === label.id);
    if (!own.length) continue;
    const segments = (p: GeoBox): Segment[] => p.points!.slice(1).map((q, i) => [{ x: p.points![i][0], y: p.points![i][1] }, { x: q[0], y: q[1] }]);
    const ownGap = Math.min(...own.map((p) => (p.kind === "stroke" && (p.points?.length ?? 0) > 1 ? lineGap(label, segments(p)) : gap(label, p))));
    for (const other of parts) {
      if (other.id === label.id || contains(other, label) || own.some((p) => contains(other, p))) continue;
      if (gap(label, other) < ownGap) flag("label-ambiguous", [label.id, other.id], `label "${label.id}" sits nearer part "${other.id}" than its own`);
    }
  }
  // Halos are drawn under every part (T15a), but one reaching into a neighbour still merges the two. A part laid
  // on a container (one cell of a column) may glow past the container's edge. Reaching a label always counts, a part only
  // once a good share of it is covered: next to a glow, a brushed edge still reads as its own thing.
  for (const halo of halos) {
    for (const other of [...parts, ...labels]) {
      if (halos.some((h) => h.id === other.id)) continue; // lit together (T57): their halos may join
      const laidOn = parts.some((p) => p.id === halo.id && contains(other, p));
      if (other.id !== halo.id && overlap(halo, other) && !contains(other, halo) && !contains(halo, other) && !laidOn && (other.kind === "label" || covered(halo, other) >= CROWDED)) {
        flag("halo-crowds", [halo.id, other.id], `the highlight glow around "${halo.id}" reaches into ${other.kind} "${other.id}"`);
      }
    }
  }
  for (const b of [...parts, ...strokes, ...labels]) {
    if (!contains(SAFE, b)) flag("off-canvas", [b.id], `${b.kind} "${b.id}" is outside the safe area`);
  }
  // A label centred on its own part is meant to sit inside it.
  for (const label of labels) {
    const own = parts.find((p) => p.id === label.id && centreIn(label, p));
    if (own && !contains(own, label)) flag("text-overflow", [label.id], `label "${label.id}" is wider or taller than its part`);
  }
  // A flow arrow drawn through a box it doesn't join reads as passing through that step. A box that holds one of its
  // ends isn't passed through: the arrow has to cross its edge to get out (T58).
  for (const arrow of of("arrow")) {
    const ends = arrow.id.split(">");
    const [y1, y2] = arrow.rising ? [arrow.y + arrow.height, arrow.y] : [arrow.y, arrow.y + arrow.height];
    for (const part of parts) {
      if (!ends.includes(part.id) && !parts.some((p) => ends.includes(p.id) && contains(part, p)) && crosses({ x: arrow.x, y: y1 }, { x: arrow.x + arrow.width, y: y2 }, part, TOUCH)) {
        flag("arrow-through-part", [arrow.id, part.id], `arrow "${arrow.id}" runs through part "${part.id}"`);
      }
    }
  }
  for (const label of labels) {
    if (label.broken) flag("word-break", [label.id], `label "${label.id}" breaks a word across lines`);
  }
  return flags;
};

// Frame names are `<scene>-<beat>[-step<k>]-<start|mid|end>`. A problem that lasts is reported once per scene, at
// the first frame it shows in, with how many more frames show it.
const sceneOf = (name: string) => name.replace(/-\d+(-step\d+)?-(start|mid|end)$/, "");
export const lintFrames = (frames: Frame[]): Flag[] => {
  const first = new Map<string, Flag & { more: number }>();
  for (const f of frames.flatMap(frameFlags)) {
    const key = `${f.rule}|${f.ids.join("|")}|${sceneOf(f.at)}`;
    const seen = first.get(key);
    if (seen) seen.more++;
    else first.set(key, { ...f, more: 0 });
  }
  return [...first.values()].map(({ more, ...f }) => (more ? { ...f, message: `${f.message} (and ${more} more frames)` } : f));
};

// A scene whose drawing sits far to one side, with a wide empty band on the other, wastes the screen: the LLM course's
// vocabulary scene kept its bars where they had sat beside a model that was gone. Judged on everything the scene shows
// across its beat-end frames, so a gap kept for a later part, or left by a part hidden later, is fine. Left to right only.
// ponytail: the bounding box of what's drawn, not visual weight; a wide label can balance a lopsided drawing.
const LOPSIDED = { offset: 0.1, ratio: 3 }; // centre off by over 10% of the safe width, and one margin over 3× the other
export const lopsided = (frames: Frame[]): Flag[] => {
  const scenes = new Map<string, { beat: number; at: string; boxes: GeoBox[] }>();
  for (const frame of frames) {
    const m = frame.name.match(/^(.*)-(\d+)-end$/);
    if (!m) continue;
    const seen = scenes.get(m[1]) ?? { beat: 0, at: frame.name, boxes: [] };
    seen.boxes.push(...frame.boxes.filter((b) => b.opacity >= VISIBLE && b.kind !== "halo"));
    if (+m[2] > seen.beat) Object.assign(seen, { beat: +m[2], at: frame.name });
    scenes.set(m[1], seen);
  }
  return [...scenes.values()].flatMap(({ at, boxes }) => {
    if (!boxes.length) return [];
    const [left, right] = [Math.min(...boxes.map((b) => b.x)) - SAFE.x, SAFE.x + SAFE.width - Math.max(...boxes.map((b) => b.x + b.width))];
    const off = (left - right) / 2;
    if (Math.abs(off) < LOPSIDED.offset * SAFE.width || Math.max(left, right) < LOPSIDED.ratio * Math.max(Math.min(left, right), 1)) return [];
    const [side, empty] = off > 0 ? ["right", "left"] : ["left", "right"];
    return [{ rule: "lopsided", at, ids: [], message: `the drawing sits ${Math.round(Math.abs(off))}px ${side} of centre, leaving ${Math.round(Math.max(left, right))}px empty on the ${empty}; move it toward the centre or use the space` }];
  });
};

// Remnant content (OmniManim's term): a part moved somewhere, then left there, never named again (not even to
// `hide` it), for 2 or more beats to the end of its scene. A message that arrived and stays parked beside where it went.
const REMNANT_BEATS = 2;
export const remnants = (board: Storyboard): Flag[] =>
  board.video.scenes.flatMap((scene) => {
    const named = scene.beats.map((beat) =>
      new Set([beat, ...(beat.steps ?? [])].flatMap((c) => [...Object.keys(c.move ?? {}), ...(c.show ?? []), ...(c.hide ?? [])]).concat(litIds(beat.highlight))));
    const moved = scene.beats.map((beat) => new Set([beat, ...(beat.steps ?? [])].flatMap((c) => Object.keys(c.move ?? {}))));
    const hidden = scene.beats.map((beat) => new Set([beat, ...(beat.steps ?? [])].flatMap((c) => c.hide ?? [])));
    const lastMove = new Map<string, number>();
    moved.forEach((ids, i) => ids.forEach((id) => lastMove.set(id, i)));
    return [...lastMove].flatMap(([id, i]) => {
      const after = named.slice(i + 1);
      // Hidden on a step of the same beat counts too: it's gone before the next beat.
      return after.length >= REMNANT_BEATS && after.every((ids) => !ids.has(id)) && !hidden[i].has(id)
        ? [{ rule: "remnant", at: `${scene.id}-${i + 1}`, ids: [id], message: `"${id}" moves in beat ${i + 1}, then sits unmentioned to the end of scene "${scene.id}" (${after.length} beats)` }]
        : [];
    });
  });

if (import.meta.main) {
  const [path, dir] = process.argv.slice(2);
  if (!path || !dir) {
    console.error("Usage: node scripts/lint.ts <storyboard.json> <frames-dir>");
    process.exit(1);
  }
  const board = Storyboard.parse(JSON.parse(readFileSync(path, "utf8")));
  const frames: Frame[] = readdirSync(dir).filter((f) => f.endsWith(".json")).sort()
    .map((f) => ({ name: f.slice(0, -5), boxes: JSON.parse(readFileSync(join(dir, f), "utf8")).boxes }));
  if (!frames.length) {
    console.error(`No geometry in ${dir}; run scripts/stills.ts first.`);
    process.exit(1);
  }
  const flags = [...remnants(board), ...lintFrames(frames), ...lopsided(frames)];
  for (const f of flags) console.log(`[${f.rule}] ${f.at}: ${f.message}`);
  if (flags.length) process.exit(1);
  console.log(`OK: ${frames.length} frames, no layout flags.`);
}
