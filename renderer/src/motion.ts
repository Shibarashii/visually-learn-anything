import { interpolate, spring, useCurrentFrame } from "remotion";
import { endsMidCommand, entryLines, type TerminalLine } from "./code.ts";
import { kit } from "./kit.ts";
import { LABEL_SIDES, SAFE_AREA, TIMELINE, arrangeParts, arrowSpan, labelScale, labelSize, placeLabels, shapeSegments, tileBox, twoLines, type Box, type LabelItem, type LabelSide } from "./layout.ts";
import { FPS, beatAt, beatFrames, beatSeconds, litIds, marksOf, sentencesOf, terminalOf, type Arrangement, type Beat, type Part, type Scene } from "./storyboard.ts";

// All motion eases with one critically damped spring: fast start, soft landing, no overshoot.
// Bounce would draw attention to the motion itself (coherence). SPEC: Tech Stack → Look.
export const SETTLE_FRAMES = 15;
export const settle = (frame: number) =>
  spring({ frame, fps: FPS, config: { damping: 200 }, durationInFrames: SETTLE_FRAMES });

// Entrance: fade in while rising 24px into place. `delay` staggers elements (negative frames stay at 0).
export const enter = (frame: number, delay = 0) => {
  const t = settle(frame - delay);
  return { opacity: t, transform: `translateY(${(1 - t) * 24}px)` };
};

// Signaling: each beat lights up what its `highlight` names (one thing, or parts acting as one). Returns, per id,
// focus (1 = lit) and readable (0 = faded because something else is lit), crossfading from the previous beat's state.
// `dims(i)` says whether beat i's highlight fades the rest (T40): only on a busy screen, never for a caption.
export const useHighlight = (beats: Beat[], dims: (index: number) => boolean = () => true) => {
  const frame = useCurrentFrame();
  const { index, startFrame } = beatAt(beats, frame);
  const now = litIds(beats[index].highlight);
  const before = index > 0 ? litIds(beats[index - 1].highlight) : now;
  // +1 so the boundary frame itself already moves toward the new highlight.
  const since = frame - startFrame + 1;
  const t = settle(since);
  const blend = (from: number, to: number) => from + (to - from) * t;
  return {
    previous: before[0], // for a diagram's token, where a highlight is always one id
    current: now[0],
    since, // frames into this beat, counting the boundary frame as 1
    focus: (id: string) => blend(before.includes(id) ? 1 : 0, now.includes(id) ? 1 : 0),
    readable: (id: string) =>
      blend(!before.length || before.includes(id) || (index > 0 && !dims(index - 1)) ? 1 : 0, !now.length || now.includes(id) || !dims(index) ? 1 : 0),
  };
};

// Illustration parts: where each moved part sits during a beat. A move sets only the fields it names
// and holds until a later beat moves that part again; `{ "y": 0 }` sends it home.
// `scale` is left out until a move sets it (1, as drawn).
// `opacity` (T27b) is left out until a move sets it (1, fully there).
export type Pose = { x: number; y: number; rotate: number; scale?: number; opacity?: number };
export const HOME: Pose = { x: 0, y: 0, rotate: 0 };
export const posesAt = (beats: Beat[], index: number) => {
  const poses: Record<string, Pose> = {};
  for (const beat of beats.slice(0, Math.max(0, index + 1))) {
    for (const [part, move] of Object.entries(beat.move ?? {})) poses[part] = { ...HOME, ...poses[part], ...move };
  }
  return poses;
};

// Which timeline mark the marker sits on after beat `index` (ADR 0009): the latest `time` holds; before any, `start`.
export const markAt = (beats: Beat[], index: number, marks: string[], start = 0) => {
  let mark = start;
  for (const beat of beats.slice(0, Math.max(0, index + 1))) if (beat.time !== undefined && marks.includes(beat.time)) mark = marks.indexOf(beat.time);
  return mark;
};

// Which lines of each code panel are running after beat `index` (T26c), as [first, last]: the latest `run` for that
// part holds. A single line is [n, n].
export const runAt = (beats: Beat[], index: number) => {
  const run: Record<string, [number, number] | null> = {};
  for (const beat of beats.slice(0, Math.max(0, index + 1))) {
    for (const [id, line] of Object.entries(beat.run ?? {})) run[id] = typeof line === "number" ? [line, line] : line;
  }
  return run;
};

// Whether a part is on screen after beat `index` (-1: before the first beat). The latest `show` or `hide` holds.
// Before either, a part whose first mention is a `show`, or that a reused drawing ended with hidden, is hidden;
// any other part is visible.
export const shownAfter = (beats: Beat[], hidden: Iterable<string> = []) => {
  const start = new Set(hidden);
  const named = new Set<string>();
  for (const beat of beats) {
    for (const id of beat.show ?? []) {
      if (!named.has(id)) start.add(id);
      named.add(id);
    }
    for (const id of beat.hide ?? []) named.add(id);
  }
  return (id: string, index: number) => {
    let shown = !start.has(id);
    for (const beat of beats.slice(0, index + 1)) {
      if (beat.show?.includes(id)) shown = true;
      if (beat.hide?.includes(id)) shown = false;
    }
    return shown;
  };
};

// A terminal's entries after beat `index`, in the order they were shown (claude/specs/video-code-frames.md); entries there
// from the start, or shown together, go in the parts' order. One hidden and shown again goes to the end.
export const entryOrder = (parts: Part[], beats: Beat[], terminal: string, index = beats.length - 1, hidden: Iterable<string> = []) => {
  const ids = parts.filter((p) => terminalOf(p) === terminal).map((p) => p.id);
  const shown = shownAfter(beats, hidden);
  let order = ids.filter((id) => shown(id, -1));
  for (let i = 0; i <= index; i++) {
    order = order.filter((id) => shown(id, i));
    order.push(...ids.filter((id) => shown(id, i) && !order.includes(id)));
  }
  return order;
};
// Each one's first row in the panel. The last row always shows, so a full terminal puts the oldest above row 0.
export const entryRows = (parts: Part[], order: string[], rows: number): Record<string, number> => {
  const at: Record<string, number> = {};
  let next = 0;
  for (const id of order) { at[id] = next; next += entryLength(parts.find((p) => p.id === id)); }
  const scroll = Math.max(0, next - rows);
  return Object.fromEntries(order.map((id) => [id, at[id] - scroll]));
};
// Each one's lines, knowing whether the entry before it left a command unfinished.
export const historyLines = (parts: Part[], order: string[]): Record<string, TerminalLine[]> => {
  const lines: Record<string, TerminalLine[]> = {};
  let continued = false;
  for (const id of order) {
    const s = parts.find((p) => p.id === id)?.shapes[0];
    lines[id] = entryLines(s?.shape === "text" ? s.text : "", continued);
    continued = endsMidCommand(lines[id]);
  }
  return lines;
};
export const entryLength = (part: Part | undefined) => (part?.shapes[0]?.shape === "text" ? part.shapes[0].text.split("\n").length : 0);

// A part fades in on the beat that shows it and out on the beat that hides it, with the settle spring.
export const partOpacity = (beats: Beat[], index: number, since: number, hidden: Iterable<string> = []) => {
  const shown = shownAfter(beats, hidden);
  return (id: string) => {
    const [was, now] = [shown(id, index - 1), shown(id, index)];
    return was === now ? Number(now) : now ? settle(since) : 1 - settle(since);
  };
};

// `centre` is what a scale grows from: the part's pivot, or its box's centre (partCentre).
export const partTransform = (pose: Pose, pivot: [number, number] | undefined, centre?: [number, number]) =>
  `translate(${pose.x} ${pose.y})` + (pivot && pose.rotate ? ` rotate(${pose.rotate} ${pivot[0]} ${pivot[1]})` : "") +
  (centre && (pose.scale ?? 1) !== 1 ? ` translate(${centre[0]} ${centre[1]}) scale(${pose.scale}) translate(${-centre[0]} ${-centre[1]})` : "");
export const partCentre = (part: Part): [number, number] | undefined => {
  if (part.pivot) return part.pivot;
  const b = tileBox(part.shapes, (name) => kit.get(name)?.box);
  return b && [b.x + b.width / 2, b.y + b.height / 2];
};
// Where a point drawn in a part ends up under its pose's move and scale (a label, an arrow's end).
export const placed = (pose: Pose, centre: [number, number] | undefined, [x, y]: [number, number]): [number, number] => {
  const [s, [cx, cy]] = [pose.scale ?? 1, centre ?? [x, y]];
  return [cx + s * (x - cx) + pose.x, cy + s * (y - cy) + pose.y];
};
// Two poses one after the other (a reused drawing's start, then its moves).
export const addPoses = (a: Pose = HOME, b: Pose = HOME): Pose => {
  const pose: Pose = { x: a.x + b.x, y: a.y + b.y, rotate: a.rotate + b.rotate };
  if (a.scale !== undefined || b.scale !== undefined) pose.scale = (a.scale ?? 1) * (b.scale ?? 1);
  if (a.opacity !== undefined || b.opacity !== undefined) pose.opacity = (a.opacity ?? 1) * (b.opacity ?? 1);
  return pose;
};

// How much of a beat's silent pause is left (1 → 0), for the pause cue's bar. Linear on purpose: the bar
// shows time remaining, so it drains at a constant rate. A beat with no pause shows it empty.
export const pauseLeft = (beat: Beat, startFrame: number, frame: number) => {
  const end = startFrame + beatFrames(beat);
  const pause = (beat.pauseSeconds ?? 0) * FPS;
  return pause > 0 ? interpolate(frame, [end - pause, end], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
};

// A beat's `steps` as beats of their own, for moving and showing parts: the beat's start, then one per step (the pause goes
// to the last). With one step per later sentence, each step lands as its sentence starts (T67; `{}` for a sentence that
// changes nothing); otherwise they split the narration evenly. Frame counts add up to the beat's own, so audio stays in sync.
// Durations sit half a frame under a whole frame, so beatFrames' rounding up gives back exactly that frame count.
export const expandSteps = (beats: Beat[]): Beat[] =>
  beats.flatMap(({ steps, ...beat }) => {
    if (!steps) return [beat];
    const total = beatFrames(beat);
    const said = sentencesOf(beat);
    const each = Math.floor(Math.min(total, Math.ceil(beatSeconds(beat) * FPS)) / (steps.length + 1));
    const starts = said.length === steps.length + 1 ? said.map((s) => Math.floor(s.start * FPS)) : [0, ...steps.map((_, i) => each * (i + 1))];
    const frames = starts.map((start, i) => (starts[i + 1] ?? total) - start);
    const seconds = (f: number) => ({ durationInSeconds: (f - 0.5) / FPS, pauseSeconds: undefined });
    // A step's highlight holds for the steps after it (T27a).
    let highlight = beat.highlight;
    return [
      { ...beat, ...seconds(frames[0]) },
      ...steps.map((step, i) => ({ narration: beat.narration, ...step, highlight: (highlight = step.highlight ?? highlight), ...seconds(frames[i + 1]) })),
    ];
  });

// The parts a scene draws, and where each starts. An illustration starts from its own drawn positions. A scene
// with a `drawing` brings back its `from` scene's parts as that scene ended (build the picture up and keep it),
// then adds its own parts. Its beats move parts on from there; parts hidden by the end stay hidden.
// An illustration's `arrange` (ADR 0007) sets where its arranged parts start, and which pairs an arrow joins.
// A scene's `drawing` may arrange its own parts the same way.
type Arranged = { parts: Part[]; arrange?: Arrangement[] };
const arranged = (scene: Arranged | undefined): Record<string, Pose> => {
  const offsets = arrangeParts(scene?.parts ?? [], scene?.arrange ?? [], (name) => kit.get(name)?.box);
  return Object.fromEntries(Object.entries(offsets).map(([id, o]) => [id, { ...o, rotate: 0 }]));
};
const arrowsOf = (scene: { arrange?: Arrangement[]; arrows?: [string, string][] } | undefined): [string, string][] => [
  ...(scene?.arrange ?? []).filter((g) => g.arrows).flatMap((g) => g.parts.slice(1).map((to, i): [string, string] => [g.parts[i], to])),
  ...(scene?.arrows ?? []),
];
type Drawn = { parts: Part[]; base: Record<string, Pose>; hidden: string[]; arrows: [string, string][]; timeline?: string[]; mark?: number; schematic?: boolean };
export const drawingOf = (scenes: Scene[], scene: Scene): Drawn => {
  if (scene.primitive === "illustration") return { parts: scene.parts, base: arranged(scene), hidden: [], arrows: arrowsOf(scene), timeline: scene.timeline, mark: 0, schematic: scene.schematic };
  const drawing = "drawing" in scene ? scene.drawing : undefined;
  const from = scenes.find((s) => s.id === drawing?.from);
  const reused = from?.primitive === "illustration" ? from : undefined;
  const ended = reused ? expandSteps(reused.beats) : [];
  const shown = shownAfter(ended);
  const own = drawing?.parts ? arranged({ parts: drawing.parts, arrange: drawing.arrange }) : {};
  const start = { ...(reused ? arranged(reused) : {}), ...own };
  const end = reused ? posesAt(ended, ended.length - 1) : {};
  // A reused terminal keeps its history in the order it ended with; entries draw inside it, so their own order is free.
  const back = reused?.parts ?? [];
  const history = back.filter((p) => p.shapes[0]?.shape === "terminal").flatMap((p) => entryOrder(back, ended, p.id));
  const reusedParts = [...back.filter((p) => !history.includes(p.id)), ...history.map((id) => back.find((p) => p.id === id)!)];
  return {
    parts: [...reusedParts, ...(drawing?.parts ?? [])],
    base: Object.fromEntries([...new Set([...Object.keys(start), ...Object.keys(end)])].map((id) => [id, addPoses(start[id], end[id])])),
    hidden: (reused?.parts ?? []).map((p) => p.id).filter((id) => !shown(id, ended.length - 1)),
    arrows: [...arrowsOf(reused), ...arrowsOf(drawing)],
    // A reused timeline shows as the scene ended.
    timeline: reused?.timeline,
    mark: reused?.timeline ? markAt(ended, ended.length - 1, reused.timeline) : undefined,
    // A reused sketch is still a sketch (T27c).
    schematic: reused?.schematic,
  };
};

// The scene before, when it already showed this scene's drawing: the illustration it reuses, or another scene reusing it
// (T31). The drawing then carries over on screen instead of fading in again.
export const continues = (scenes: Scene[], scene: Scene) => {
  const from = "drawing" in scene ? scene.drawing?.from : undefined;
  const before = scenes[scenes.findIndex((s) => s.id === scene.id) - 1];
  if (!from || !before) return undefined;
  return before.id === from || ("drawing" in before && before.drawing?.from === from) ? before : undefined;
};

// Recap points appear with the beats that say them (temporal contiguity): spread evenly over the beats, so point i
// lands on beat ⌊i × beats / points⌋, and points that share a beat come in one after another.
const RECAP_STAGGER = 12; // frames between points on the same beat
export const recapReveal = (points: number, beats: Beat[]) => {
  const beatOf = (i: number) => Math.floor((i * beats.length) / points);
  const starts = beats.map((_, b) => beats.slice(0, b).reduce((f, beat) => f + beatFrames(beat), 0));
  return (i: number, frame: number) => {
    const b = beatOf(i);
    const before = [...Array(i).keys()].filter((k) => beatOf(k) === b).length;
    return settle(frame - starts[b] - before * RECAP_STAGGER);
  };
};


// Where each label sits at the end of each beat (ADR 0010), in its part's drawn coordinates, so during a beat it rides
// with the part and lands on its slot as the part settles. Placed from the beat's end poses, among the parts shown then.
// ponytail: rotation is ignored when measuring a part (boxes are moved and scaled, not turned).
const HALO_REACH = 36; // Illustration.tsx's HALO
const PICTURE = new Set(["icon", "art", "thing"]);
// Which side of its part's box a label's centre is on (T56).
const sideOf = (b: Box, [x, y]: [number, number]): LabelSide | "inside" | "left" => {
  const [across, down] = [x >= b.x && x <= b.x + b.width, y >= b.y && y <= b.y + b.height];
  return across && down ? "inside" : !down ? (y > b.y ? "below" : "above") : x > b.x ? "right" : "left"; // a corner counts as below or above
};
export const labelPlan = (
  parts: Part[], beats: Beat[], base: Record<string, Pose> = {}, hidden: string[] = [], arrows: [string, string][] = [], timeline = false,
) => {
  const thing = (name: string) => kit.get(name)?.box;
  const shown = shownAfter(beats, hidden);
  const area: Box = { x: 0, y: 0, width: SAFE_AREA.width, height: SAFE_AREA.height - (timeline ? TIMELINE.band : 0) };
  const centres = Object.fromEntries(parts.map((p) => [p.id, partCentre(p)]));
  // Every beat's parts as label items, before any is placed (T37 needs every beat's halos up front).
  const beatsAt = beats.map((beat, i) => {
    const poses = posesAt(beats, i);
    const poseOf = (id: string) => addPoses(base[id], poses[id]);
    const pt = (id: string, [x, y]: [number, number]) => { const [px, py] = placed(poseOf(id), centres[id], [x, y]); return { x: px, y: py }; };
    const moveBox = (id: string, b: Box): Box => {
      const [a, c] = [pt(id, [b.x, b.y]), pt(id, [b.x + b.width, b.y + b.height])];
      return { x: a.x, y: a.y, width: c.x - a.x, height: c.y - a.y };
    };
    const xy = (q: { x: number; y: number }): [number, number] => [q.x, q.y];
    const items: LabelItem[] = parts.filter((p) => shown(p.id, i)).map((p) => {
      const tile = tileBox(p.shapes, thing);
      const segments = p.shapes.flatMap(shapeSegments).map(([a, b]): [{ x: number; y: number }, { x: number; y: number }] => [pt(p.id, [a.x, a.y]), pt(p.id, [b.x, b.y])]);
      const ends = segments.flat();
      const box = tile ? moveBox(p.id, tile) : ends.length
        ? { x: Math.min(...ends.map((e) => e.x)), y: Math.min(...ends.map((e) => e.y)), width: Math.max(...ends.map((e) => e.x)) - Math.min(...ends.map((e) => e.x)), height: Math.max(...ends.map((e) => e.y)) - Math.min(...ends.map((e) => e.y)) }
        : undefined;
      const halo = litIds(beat.highlight).includes(p.id) && box && tile ? { x: box.x - HALO_REACH, y: box.y - HALO_REACH, width: box.width + 2 * HALO_REACH, height: box.height + 2 * HALO_REACH } : undefined;
      return {
        id: p.id, text: p.label, box, segments, halo, scale: labelScale(poseOf(p.id).scale),
        boxes: p.shapes.filter((s) => !PICTURE.has(s.shape)).flatMap((s) => { const b = tileBox([s], thing); return b ? [moveBox(p.id, b)] : []; }), // open shapes have no box
        pictures: p.shapes.filter((s) => PICTURE.has(s.shape)).flatMap((s) => { const b = tileBox([s], thing); return b ? [moveBox(p.id, b)] : []; }),
        hint: p.labelAt && xy(pt(p.id, p.labelAt)),
      };
    });
    // Arrangement and free arrows are lines too, as drawn: clipped at both ends' edges (T35).
    const byId = Object.fromEntries(items.map((it) => [it.id, it]));
    for (const [from, to] of arrows) {
      const [a, b] = [byId[from]?.box, byId[to]?.box];
      const span = a && b && arrowSpan(a, b);
      if (span) items.push({ id: `${from}>${to}`, boxes: [], segments: [[{ x: span.x1, y: span.y1 }, { x: span.x2, y: span.y2 }]] });
    }
    return { items, poseOf, pt, xy, still: (id: string) => JSON.stringify([poseOf(id), shown(id, i)]) };
  });
  // T37: while a label's own part holds still, the label keeps clear of every halo shown in that stretch, so a highlight
  // walking along a row doesn't bump it off its slot and back each beat. T56: and of the parts and lines that come and go
  // in that stretch, so a label doesn't start on one side and end on another.
  const nearby = (id: string, i: number) => {
    const key = beatsAt[i].still(id);
    let [s, e] = [i, i];
    while (s > 0 && beatsAt[s - 1].still(id) === key) s--;
    while (e < beats.length - 1 && beatsAt[e + 1].still(id) === key) e++;
    const others = beatsAt.slice(s, e + 1).flatMap((b, k) => (s + k === i ? [] : b.items.filter((o) => o.id !== id)));
    return { avoid: others.flatMap((o) => [...(o.halo ? [o.halo] : []), ...o.boxes, ...(o.pictures ?? [])]), avoidLines: others.flatMap((o) => o.segments) };
  };
  const around = beatsAt.map(({ items }, i) => Object.fromEntries(items.filter((it) => it.text).map((it) => [it.id, nearby(it.id, i)])));
  // T56: one side for the whole scene. Lay it out once per side and keep the one that leaves the fewest labels
  // unplaced or on another side (below wins a tie).
  const layOut = (side: LabelSide, text: Record<string, string> = {}) => {
    const at: Record<string, [number, number]>[] = [];
    const unplaced: { beat: number; id: string }[] = [];
    const loose: { beat: number; id: string }[] = [];
    const boxes: Box[] = []; // every label as placed at each beat's end, in canvas coordinates (for WithDrawing's fit)
    let strays = 0;
    beatsAt.forEach(({ items: drawnItems, poseOf, pt, xy }, i) => {
      const items = drawnItems.map((it) => (text[it.id] ? { ...it, text: text[it.id] } : it));
      for (const it of items) {
        const prev = at[i - 1]?.[it.id];
        it.previous = prev && xy(pt(it.id, prev));
        if (it.text) Object.assign(it, around[i][it.id]);
      }
      const placedNow = placeLabels(items, area, side);
      for (const it of items) {
        const c = placedNow.at[it.id];
        if (c && it.text) { const { width, height } = labelSize(it.text, it.scale); boxes.push({ x: c[0] - width / 2, y: c[1] - height / 2, width, height }); }
        if (c && it.box && sideOf(it.box, c) !== "inside" && sideOf(it.box, c) !== side) strays++;
      }
      // Back into drawn coordinates (undo the pose), so the label follows the part's move and scale.
      const drawn: Record<string, [number, number]> = { ...at[i - 1] };
      for (const [id, [x, y]] of Object.entries(placedNow.at)) {
        const pose = poseOf(id);
        const s = pose.scale ?? 1;
        const c = centres[id];
        drawn[id] = c ? [c[0] + (x - pose.x - c[0]) / s, c[1] + (y - pose.y - c[1]) / s] : [x - pose.x, y - pose.y];
      }
      // A hidden part keeps its hint until it's shown and placed.
      for (const p of parts) if (!drawn[p.id] && p.labelAt) drawn[p.id] = p.labelAt;
      at.push(drawn);
      unplaced.push(...placedNow.unplaced.map((id) => ({ beat: i, id })));
      loose.push(...placedNow.loose.map((id) => ({ beat: i, id })));
    });
    return { at, unplaced, loose, boxes, text, side, cost: 10 * unplaced.length + strays };
  };
  let best = LABEL_SIDES.map((side) => layOut(side)).reduce((a, b) => (b.cost < a.cost ? b : a));
  // A label too wide for the room beside its part (a name on a short line between two boxes) ended up nearer another
  // part. Put it on two lines, for the whole scene so it never rewraps, if that brings it home and costs no other label.
  for (const id of new Set(best.loose.map((l) => l.id))) {
    const wrapped = twoLines(parts.find((p) => p.id === id)!.label!);
    if (!wrapped) continue;
    const next = layOut(best.side, { ...best.text, [id]: wrapped });
    if (!next.loose.some((l) => l.id === id) && next.loose.length < best.loose.length && next.unplaced.length <= best.unplaced.length) best = next;
  }
  const { at, unplaced, loose, boxes, text } = best;
  return { at, unplaced, loose, boxes, text };
};

// ADR 0011. Whether a narration names a part: one of the significant words of its label or id appears in it, with
// accents folded, case ignored and a plural "s" dropped. ponytail: a word match, not meaning; a synonym misses.
const STOP = new Set(["the", "and", "for", "with", "your", "you", "its", "our", "their", "this", "that", "from", "into", "one", "two", "new", "old"]);
const tokens = (text: string) =>
  (text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().match(/[a-z0-9]+/g) ?? []).map((w) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w));
export const namedIn = (part: Pick<Part, "id" | "label">, narration: string) => {
  const said = new Set(tokens(narration));
  return [...tokens(part.label ?? ""), ...tokens(part.id)].some((w) => w.length >= 3 && !STOP.has(w) && said.has(w));
};

// T40: whether each beat's highlight fades the rest of an illustration: only when it lights a part with a shape (a caption,
// a free label, lights just its pill) and more than CROWD solid labelled parts are on screen; on a sparse screen the
// halo alone finds the focus.
export const CROWD = 4;
export const dimBeats = (parts: Part[], beats: Beat[], hidden: Iterable<string> = []): boolean[] => {
  const shown = shownAfter(beats, hidden);
  const thing = (name: string) => kit.get(name)?.box;
  const solid = parts.filter((p) => p.label && tileBox(p.shapes, thing));
  return beats.map((beat, i) => {
    const lit = parts.some((p) => p.shapes.length > 0 && [p.id, ...Object.keys(marksOf(p))].some((id) => litIds(beat.highlight).includes(id)));
    return lit && solid.filter((p) => shown(p.id, i)).length > CROWD;
  });
};
