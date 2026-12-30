// Mechanical rubric checks for a storyboard (SPEC: "Mayer's 13 principles → how we apply them").
// Run before narration: TTS costs money. Judgement calls (coherence, personalization, accuracy) are
// left to Claude's self-review in SKILL.md.
// Usage: node scripts/validate.ts <storyboard.json>   → exit 0 if valid, 1 with one line per problem
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { LICENCES, artFiles } from "./art.ts";
import { hasIcon } from "../renderer/src/icons.ts";
import { kit, labelRect } from "../renderer/src/kit.ts";
import { ICON_GAP, MIN_GRID_FONT, RUN_POINTER, SAFE_AREA, TEXT_SIZE, TIMELINE, arrangeParts, gridFontSize, labelRoom, layoutCycle, layoutFlow, layoutStack, terminalBlock, textBlock, textWidth, tileBox, holds } from "../renderer/src/layout.ts";
import { FPS, Storyboard, artShapes, beatFrames, litIds, sceneFrames, sentencesOf, marksOf, terminalOf, totalFrames, type Arrangement, type Part, type Scene, type Shape } from "../renderer/src/storyboard.ts";
import { SETTLE_FRAMES, runAt, dimBeats, drawingOf, entryLength, entryOrder, entryRows, expandSteps, historyLines, labelPlan, namedIn, partCentre, shownAfter } from "../renderer/src/motion.ts";

const MAX_TITLE_WORDS = 9; // + the 3-word wordmark = the 12-words-on-screen cap
const MAX_VIDEO_SECONDS = 6 * 60; // Guo, Kim & Rubin 2014: engagement drops sharply after ~6 minutes
const MAX_SCENE_SECONDS = 60; // segmenting
const SCENES = { min: 4, max: 8 }; // segmenting
const MAX_LABELS = 8; // a note, not an error, since a full picture is sometimes the point; default, no source sets it (T56)
const MAX_ON_SCREEN_WORDS = 12; // redundancy + modality: short labels, never sentences of narration
const MAX_EDITOR_LINES = 16; // default, no source sets it: about what fits beside a drawing at 30px
const MAX_LIT_ROWS = 5; // a note: more lit terminal rows than this is more than one focus
const MAX_WELCOME_SECONDS = 3 * 60; // default: a welcome orients, then gets out of the way
const PROMPTS = { min: 1, max: 2 }; // generative activity: pause and predict
const QUIZ_ITEMS = { min: 2, max: 3 }; // generative activity: recall questions

// Multimedia principle (d = 1.35): the scene that shows how it works must be a graphic, not just words.
// Not `compare`: two text panels are words, not a picture (SPEC: multimedia principle, T11).
const GRAPHIC_PRIMITIVES = ["flow-diagram", "code", "illustration", "cycle", "stack", "chart"];

// Every icon a scene asks for, with where it was asked for.
const partIcons = (at: string, parts: Part[]) =>
  parts.flatMap((p) => p.shapes.flatMap((s) => (s.shape === "icon" ? [{ icon: s.name, where: `${at} part "${p.id}"` }] : [])));
const iconsIn = (scene: Scene): { icon: string; where: string }[] => {
  const at = `scene "${scene.id}"`;
  switch (scene.primitive) {
    case "flow-diagram":
    case "cycle": return scene.nodes.flatMap((n) => (n.icon ? [{ icon: n.icon, where: `${at} node "${n.id}"` }] : []));
    case "stack": return scene.layers.flatMap((l) => (l.icon ? [{ icon: l.icon, where: `${at} layer "${l.id}"` }] : []));
    case "compare": return scene.panels.flatMap((p) => (p.icon ? [{ icon: p.icon, where: `${at} panel "${p.id}"` }] : []));
    case "term-card": return scene.icon ? [{ icon: scene.icon, where: at }] : [];
    case "illustration": return partIcons(at, scene.parts);
    default: return "drawing" in scene ? partIcons(at, scene.drawing?.parts ?? []) : [];
  }
};

// A label's pill (Illustration.tsx: 34px semibold, 16px side padding): about 21px per character, 56px tall.
const LABEL = { charWidth: 21, padding: 32, height: 56 };
// Whether the point is inside a closed shape, and whether a box centred there fits inside it.
const inside = (shape: Shape, x: number, y: number): boolean => {
  switch (shape.shape) {
    case "rect": return x >= shape.x && x <= shape.x + shape.width && y >= shape.y && y <= shape.y + shape.height;
    case "circle": return (x - shape.cx) ** 2 + (y - shape.cy) ** 2 <= shape.r ** 2;
    case "ellipse": return ((x - shape.cx) / shape.rx) ** 2 + ((y - shape.cy) / shape.ry) ** 2 <= 1;
    case "grid": return x >= shape.x && x <= shape.x + shape.cell * shape.values[0].length && y >= shape.y && y <= shape.y + shape.cell * shape.values.length;
    case "text": { const b = textBlock(shape); return x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height; }
    case "thing": { // only its label box holds a label (a laptop's screen)
      const box = labelRect(shape);
      return box !== undefined && inside({ shape: "rect", ...box }, x, y);
    }
    default: return false;
  }
};
const boxFits = (shape: Shape, [x, y]: [number, number], label: string) => {
  const [w, h] = [label.length * LABEL.charWidth + LABEL.padding, LABEL.height];
  return [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([dx, dy]) => inside(shape, x + (dx * w) / 2, y + (dy * h) / 2));
};

// Renderer-owned layout (ADR 0007): every arranged part exists, sits in one group and has a box to place, and each
// group fits its container (or the canvas).
const thingBox = (name: string) => kit.get(name)?.box;
const checkArrange = (sceneId: string, parts: Part[], arrange: Arrangement[] | undefined, fail: (rule: string, message: string) => void) => {
  const where = `scene "${sceneId}"`;
  const groups = arrange ?? [];
  const scene = { parts };
  const ids = new Set(parts.map((p) => p.id));
  const placed = new Set<string>();
  for (const [g, group] of groups.entries()) {
    const at = `${where} arrangement ${g + 1}`;
    if (group.in === undefined && group.at === undefined) fail("arrange", `${at} needs \`in\` (a container part) or \`at\` (its centre)`);
    if (group.in !== undefined && !ids.has(group.in)) fail("arrange", `${at}: \`in\` names "${group.in}", which is not a part`);
    if (group.in !== undefined && group.parts.includes(group.in)) fail("arrange", `${at}: "${group.in}" can't be inside itself`);
    for (const id of group.parts) {
      if (!ids.has(id)) { fail("arrange", `${at} names "${id}", which is not a part`); continue; }
      if (placed.has(id)) fail("arrange", `${at}: "${id}" is in two arrangements; a part can be in one only`);
      placed.add(id);
      if (!tileBox(scene.parts.find((p) => p.id === id)!.shapes, thingBox)) fail("arrange", `${at}: "${id}" has no solid shape to place (only lines)`);
    }
  }
  const offsets = arrangeParts(parts, groups, thingBox);
  const boxOf = (id: string) => {
    const box = tileBox(scene.parts.find((p) => p.id === id)?.shapes ?? [], thingBox);
    const o = offsets[id] ?? { x: 0, y: 0 };
    return box && { ...box, x: box.x + o.x, y: box.y + o.y };
  };
  for (const [g, group] of groups.entries()) {
    const boxes = group.parts.filter((id) => ids.has(id)).map(boxOf).filter((b) => b !== undefined);
    if (!boxes.length) continue;
    const [x0, y0] = [Math.min(...boxes.map((b) => b.x)), Math.min(...boxes.map((b) => b.y))];
    const [x1, y1] = [Math.max(...boxes.map((b) => b.x + b.width)), Math.max(...boxes.map((b) => b.y + b.height))];
    const size = `${Math.round(x1 - x0)}×${Math.round(y1 - y0)}px`;
    const box = group.in !== undefined && ids.has(group.in) ? boxOf(group.in) : undefined;
    if (box && (x0 < box.x || y0 < box.y || x1 > box.x + box.width || y1 > box.y + box.height)) {
      fail("arrange", `${where} arrangement ${g + 1}: its parts (${size}) don't fit inside "${group.in}" (${Math.round(box.width)}×${Math.round(box.height)}px); shrink them, lower \`gap\`, or enlarge the container`);
    }
    if (x0 < 0 || y0 < 0 || x1 > SAFE_AREA.width || y1 > SAFE_AREA.height) {
      fail("arrange", `${where} arrangement ${g + 1}: its parts (${size}) run off the ${SAFE_AREA.width}×${SAFE_AREA.height} canvas; move \`at\`, lower \`gap\` or shrink the parts`);
    }
  }
};

// Drawn parts: labels need a place on the canvas, and moves must name a drawn part (rotating needs a pivot).
// ADR 0011: a labelled part appears no earlier than the beat whose narration names it, and a beat (or each of its
// steps) brings in at most MAX_NEW of them. Parts labelled in an earlier scene are already introduced.
const MAX_NEW = 2;
const checkReveal = (scenes: Scene[], scene: Scene, fail: (rule: string, message: string) => void) => {
  const own = scene.primitive === "illustration" ? scene.parts : "drawing" in scene ? (scene.drawing?.parts ?? []) : [];
  if (!own.length) return;
  const earlier = new Set(scenes.slice(0, scenes.indexOf(scene)).flatMap((s) =>
    (s.primitive === "illustration" ? s.parts : "drawing" in s ? (s.drawing?.parts ?? []) : []).filter((p) => p.label).map((p) => p.id)));
  const fresh = own.filter((p) => p.label && !earlier.has(p.id));
  // Each expanded piece (a beat's opening, then each step) with the beat it belongs to.
  const pieces = scene.beats.flatMap((beat, i) => expandSteps([beat]).map((_, k) => ({ i, k })));
  const shown = shownAfter(expandSteps(scene.beats));
  const seen = new Set<string>();
  for (const [idx, { i, k }] of pieces.entries()) {
    const said = scene.beats.slice(0, i + 1).map((b) => b.narration).join(" ");
    const arrived = fresh.filter((p) => !seen.has(p.id) && shown(p.id, idx));
    arrived.forEach((p) => seen.add(p.id));
    const at = `scene "${scene.id}" beat ${i + 1}${k ? ` step ${k}` : ""}`;
    if (arrived.length > MAX_NEW) {
      fail("reveal", `${at} brings in ${arrived.length} new labelled things at once (${arrived.map((p) => p.id).join(", ")}); show at most ${MAX_NEW}, the rest on later beats or steps`);
    }
    for (const p of arrived) {
      if (!namedIn(p, said)) fail("reveal", `"${p.label}" (${p.id}) appears in ${at} before the narration names it; show it on the beat that says it, or name it here`);
    }
  }
};

// T67: a part that lights or appears in one sentence but is first named in a later one is off beat: the picture is on
// containerd while the voice is still on dockerd. Reveal only asks that the beat names it somewhere.
// ponytail: a word match on sentences, so a shared word ("the docker command" for dockerd) hides a miss, and a part named
// late in one long sentence isn't caught; the critic judges both.
// An empty screen is worse than an early picture, so what the scene names first may open it.
const MAX_LEAD = 1.5; // seconds: default, no source sets it; the short opener "First, the key term." passes
// Before narration the leads are estimates and the real voice is often slower, so the limit is lower. Over 148 narrated
// videos, 1.5 missed 11 of the 84 early pictures; 1.15 misses none and flags 29 that would have passed (T70).
const MAX_ESTIMATED_LEAD = 1.15;
const checkTiming = (scenes: Scene[], scene: Scene, fail: (rule: string, message: string) => void) => {
  const { parts, hidden } = drawingOf(scenes, scene);
  const shown = shownAfter(expandSteps(scene.beats), hidden);
  let [lit, idx]: [string[], number] = [[], 0];
  for (const [i, beat] of scene.beats.entries()) {
    const said = sentencesOf(beat);
    const limit = beat.durationInSeconds === undefined ? MAX_ESTIMATED_LEAD : MAX_LEAD;
    let start = 0;
    for (const [k, piece] of expandSteps([beat]).entries()) {
      const now = litIds(piece.highlight);
      const sentence = (part: Part) => said.findIndex((s) => namedIn(part, s.text));
      const there = parts.filter((p) => p.label && shown(p.id, idx) && !(piece.show?.includes(p.id) && !shown(p.id, idx - 1)));
      const opening = there.length ? -1 : Math.min(...parts.filter((p) => p.label && piece.show?.includes(p.id)).map(sentence).filter((n) => n >= 0));
      for (const id of new Set([...(piece.show ?? []), ...now.filter((l) => !lit.includes(l))])) {
        const part = parts.find((p) => p.id === id);
        const at = part?.label ? sentence(part) : -1;
        if (at === opening) continue;
        const lead = at < 0 ? 0 : said[at].start - start;
        if (lead > limit) {
          const where = `scene "${scene.id}" beat ${i + 1}${k ? ` step ${k}` : ""}`;
          fail("timing", `${where}: "${id}" ${piece.show?.includes(id) ? "appears" : "lights"} ${lead.toFixed(1)} s before the narration gets to it, in sentence ${at + 1}; start the beat on what sentence 1 is about, and bring "${id}" in on a step (one step per later sentence, \`{}\` where nothing changes), or split the beat`);
        }
      }
      lit = now;
      idx++;
      start += beatFrames(piece) / FPS;
    }
  }
};

// T92: a command or option the narration tells the learner to type, but no text on screen shows during that beat
// (claude/specs/video-code-frames.md). Only after a verb of typing: naming a command in passing is no instruction.
// ponytail: matches words, not commands, so one spread over two entries passes, and "run curl in" reads "in" as a
// subcommand if the video also types `curl web`. A note, so a wrong one costs a glance.
const typedUnseen = (scene: Scene, { parts, hidden }: { parts: Part[]; hidden: string[] }, tools: Set<string>) => {
  const shown = shownAfter(expandSteps(scene.beats), hidden);
  let idx = 0;
  return scene.beats.flatMap((beat, i) => {
    const pieces = expandSteps([beat]).map(() => idx++);
    const words = parts.filter((p) => pieces.some((n) => shown(p.id, n))).flatMap(partText).join(" ").toLowerCase().split(/\s+/);
    const missing = [...beat.narration.matchAll(/(n't |\bnot |\bnever )?\b(?:run|type|use|add) ([^.,:;?!]*)/gi)].flatMap(([, negated, clause]) => negated ? [] : [
      ...[...clause.matchAll(/\bdash (dash )?([a-z]+)\b/gi)].map(([, long, w]) => (long ? "--" : "-") + w.toLowerCase())
        .filter((o) => (o.startsWith("--") || o.length === 2) && !words.some((w) => (o.startsWith("--") ? w.startsWith(o) : /^-[a-z]/.test(w) && w.includes(o[1])))),
      ...[...clause.matchAll(/(?<!\S)(?=((\S+) (?:compose )?([a-z]+)))/g)].filter(([, , tool, sub]) => tools.has(tool) && !(words.includes(tool) && words.includes(sub))).map(([, command]) => command),
    ]);
    return missing.length ? [`[typed] scene "${scene.id}" beat ${i + 1}: the narration says to type ${missing.map((m) => `"${m}"`).join(" and ")}, which isn't on screen; show it on this beat, or reword the line`] : [];
  });
};
const partText = (part: Part) => [part.label ?? "", ...part.shapes.flatMap((s) => (s.shape === "text" ? [s.text] : []))];

const checkIllustration = (scenes: Scene[], scene: Scene, fail: (rule: string, message: string) => void, dir?: string) => {
  const where = `scene "${scene.id}"`;
  const drawing = "drawing" in scene ? scene.drawing : undefined;
  if (drawing?.from !== undefined) {
    const from = scenes.findIndex((s) => s.id === drawing.from);
    if (from < 0 || from >= scenes.indexOf(scene) || scenes[from].primitive !== "illustration") {
      fail("illustration", `${where}: drawing.from "${drawing.from}" must name an earlier illustration scene`);
    }
  }
  const { parts, base, hidden, timeline } = drawingOf(scenes, scene);
  // Timeline (ADR 0009): marks are short, beats name a mark, and the strip's band at the bottom stays clear.
  for (const mark of scene.primitive === "illustration" ? (scene.timeline ?? []) : []) {
    if (mark.trim().split(/\s+/).length > 3) fail("timeline", `${where}: timeline mark "${mark}" is over 3 words`);
  }
  for (const [i, beat] of scene.beats.entries()) {
    if (beat.time === undefined) continue;
    if (!timeline) fail("timeline", `${where} beat ${i + 1} sets time "${beat.time}", but its drawing has no timeline`);
    else if (!timeline.includes(beat.time)) fail("timeline", `${where} beat ${i + 1}: time "${beat.time}" is not a mark; use one of ${timeline.map((m) => `"${m}"`).join(", ")}`);
  }
  if (scene.primitive === "illustration") checkArrange(scene.id, scene.parts, scene.arrange, fail);
  else if (drawing?.parts) checkArrange(scene.id, drawing.parts, drawing.arrange, fail);
  // Free arrows: both ends are parts of this drawing (reused ones count) with a solid shape to point at.
  for (const [from, to] of (scene.primitive === "illustration" ? scene.arrows : drawing?.arrows) ?? []) {
    if (from === to) fail("arrows", `${where}: an arrow from "${from}" to itself`);
    for (const id of [from, to]) {
      const part = parts.find((p) => p.id === id);
      if (!part) fail("arrows", `${where}: an arrow names "${id}", which is not a part of its drawing`);
      else if (!tileBox(part.shapes, thingBox)) fail("arrows", `${where}: an arrow ends at "${id}", which has no solid shape (only lines)`);
    }
  }
  // Reused parts were checked in their own scene; only this scene's parts get the label and grid checks.
  const own = new Set(scene.primitive === "illustration" ? scene.parts : (drawing?.parts ?? []));
  const seen = new Set<string>();
  for (const part of parts) {
    const at = `${where} part "${part.id}"`;
    if (seen.has(part.id)) fail("illustration", `${where}: part "${part.id}" is drawn twice; part ids must be unique`);
    seen.add(part.id);
    if (!own.has(part)) continue;
    if (scene.primitive === "illustration" && scene.timeline) {
      const [box, o, bandTop] = [tileBox(part.shapes, thingBox), base[part.id] ?? { x: 0, y: 0 }, SAFE_AREA.height - TIMELINE.band];
      if (box && box.y + box.height + o.y > bandTop) fail("timeline", `${at} reaches y ${Math.round(box.y + box.height + o.y)}, into the timeline's band (below ${bandTop}); draw it higher`);
    }
    for (const shape of part.shapes) {
      if (shape.shape === "art" && dir !== undefined) checkArt(dir, shape.name, shape.detailed, at, fail);
      if (shape.shape === "thing" && !kit.has(shape.name)) {
        fail("kit", `"${shape.name}" in ${at} is not a kit thing; the kit has ${[...kit.keys()].join(", ")}`);
      }
      if (shape.shape === "terminal") {
        const b = terminalBlock(shape);
        if (part.shapes.length > 1) fail("terminal", `${at}: a terminal is a part of its own; move the other shapes to another part`);
        if (b.x < 0 || b.y < 0 || b.x + b.width > SAFE_AREA.width || b.y + b.height > SAFE_AREA.height) {
          fail("terminal", `${at}: the terminal (${Math.round(b.width)}×${Math.round(b.height)}px at [${b.x}, ${b.y}]) runs off the ${SAFE_AREA.width}×${SAFE_AREA.height} canvas; move it, or lower \`rows\`, \`width\` or \`size\``);
        }
        if (b.size < MIN_GRID_FONT) fail("terminal", `${at}: text size ${b.size}px is under ${MIN_GRID_FONT}px, too small to read`);
      }
      if (shape.shape === "text" && shape.in !== undefined) {
        const host = parts.find((p) => p.id === shape.in)?.shapes[0];
        if (host?.shape !== "terminal") { fail("terminal", `${at} is in "${shape.in}", which is not a terminal part of this drawing`); continue; }
        if (part.shapes.length > 1 || part.label) fail("terminal", `${at}: a terminal entry is one \`text\` shape and no label`);
        const { columns, rows } = terminalBlock(host);
        for (const [id, mark] of Object.entries(marksOf(part))) {
          const count = shape.text.split(mark).length - 1;
          if (count !== 1 || mark.includes("\n")) fail("terminal", `${at}: mark "${id}" ("${mark}") must be in the text exactly once, on one line`);
          if (parts.some((p) => p.id === id || (p !== part && id in marksOf(p)))) fail("terminal", `${at}: mark "${id}" has the id of another part or mark`);
        }
        for (const [n, line] of shape.text.split("\n").entries()) {
          if ([...line].length > columns) fail("terminal", `${at}: line ${n + 1} has ${[...line].length} characters and "${shape.in}" fits ${columns}; break the line, shorten it with "...", or widen the terminal`);
        }
        if (entryLength(part) > rows) fail("terminal", `${at}: ${entryLength(part)} lines don't fit the ${rows} rows of "${shape.in}"; cut it with "...", or split it into entries`);
        continue;
      }
      if (shape.shape === "text") {
        const b = textBlock(shape);
        if (b.title !== undefined && b.lines.length > MAX_EDITOR_LINES) fail("code", `${at}: ${b.lines.length} lines in an editor; show ${MAX_EDITOR_LINES} at most, the ones the narration is about`);
        if (b.x < 0 || b.y < 0 || b.x + b.width > SAFE_AREA.width || b.y + b.height > SAFE_AREA.height) {
          fail("illustration", `${at}: its text block (about ${Math.round(b.width)}×${Math.round(b.height)}px at [${b.x}, ${b.y}]) runs off the ${SAFE_AREA.width}×${SAFE_AREA.height} canvas; move it, shorten the lines or lower size (default ${TEXT_SIZE})`);
        }
        if (b.size < MIN_GRID_FONT) fail("illustration", `${at}: text size ${b.size}px is under ${MIN_GRID_FONT}px, too small to read`);
      }
      if (shape.shape !== "grid") continue;
      const longest = shape.values.flat().map((v) => (v === null ? "" : String(v))).reduce((a, b) => (b.length > a.length ? b : a), "");
      if (longest && gridFontSize(shape.cell, longest) < MIN_GRID_FONT) {
        fail("illustration", `${at}: grid cells of ${shape.cell}px are too small for "${longest}" (text would be under ${MIN_GRID_FONT}px); make cells bigger or values shorter`);
      }
    }
    // labelAt is a hint (ADR 0010); the renderer places a label beside its part. Only a label on its own needs one.
    if (part.label && !part.labelAt && part.shapes.length === 0) fail("illustration", `${at} is only a label, so it needs labelAt to place it`);
    if (part.labelAt) {
      const [x, y] = part.labelAt;
      const [lx, ly] = [x + (base[part.id]?.x ?? 0), y + (base[part.id]?.y ?? 0)]; // an arranged part's label moves with it
      if (lx < 0 || ly < 0 || lx > SAFE_AREA.width || ly > SAFE_AREA.height) {
        fail("illustration", `${at}: labelAt [${x}, ${y}] is off the ${SAFE_AREA.width}×${SAFE_AREA.height} canvas`);
      }
      // A label sitting in its own part's shape must fit, or its backing covers the outline.
      const holder = part.shapes.find((shape) => inside(shape, x, y));
      if (part.label && holder && !boxFits(holder, part.labelAt, part.label)) {
        fail("illustration", `${at}: label "${part.label}" doesn't fit inside its shape (about ${part.label.length * LABEL.charWidth + LABEL.padding}×${LABEL.height}px); make the shape bigger, shorten the label, or place it outside`);
      }
    }
  }
  for (const [i, beat] of scene.beats.entries()) {
    const steps = beat.steps ?? [];
    // Each step settles before the next starts, or the motion blurs into a jump.
    if (steps.length && expandSteps([beat]).some((piece) => beatFrames(piece) < SETTLE_FRAMES)) {
      fail("illustration", `${where} beat ${i + 1} has ${steps.length} steps, at least one under ${SETTLE_FRAMES / FPS} s; give it longer narration or split it across beats`);
    }
    // The beat's own shows and moves, then each step's, must name drawn parts.
    for (const [j, change] of [beat, ...steps].entries()) {
      const at = `${where} beat ${i + 1}` + (j ? ` step ${j}` : "");
      for (const [verb, ids] of [["shows", change.show], ["hides", change.hide]] as const) {
        for (const id of ids ?? []) {
          if (parts.length === 0) fail("illustration", `${at} ${verb} "${id}", but only illustration scenes have parts to show or hide (or give this scene a drawing)`);
          else if (!parts.some((p) => p.id === id)) fail("illustration", `${at} ${verb} "${id}", which is not a drawn part`);
        }
      }
      for (const id of change.show ?? []) {
        if (change.hide?.includes(id)) fail("illustration", `${at} both shows and hides "${id}"`);
      }
      // A running line (T26c) is a line of one code panel, with room left of the panel for its pointer.
      for (const [id, line] of Object.entries(change.run ?? {})) {
        const shape = parts.find((p) => p.id === id)?.shapes;
        if (!shape) fail("illustration", `${at} runs a line of "${id}", which is not a drawn part`);
        else if (shape.length !== 1 || shape[0].shape !== "text") fail("illustration", `${at} runs a line of "${id}", which isn't one code panel (a single text shape)`);
        else if (shape[0].in !== undefined) fail("terminal", `${at} runs a line of "${id}", a terminal entry; highlight it instead, and give a line you point at its own entry`);
        else if (line !== null && (typeof line === "number" ? line : line[1]) > textBlock(shape[0]).lines.length) fail("illustration", `${at} runs line ${typeof line === "number" ? line : line[1]} of "${id}", which has ${textBlock(shape[0]).lines.length} lines`);
        else if ((shape[0].x ?? 0) < RUN_POINTER * (shape[0].size ?? TEXT_SIZE)) fail("illustration", `${at} runs a line of "${id}", but its pointer needs x ≥ ${RUN_POINTER * (shape[0].size ?? TEXT_SIZE)} to fit left of the panel`);
      }
      if (!change.move) continue;
      if (parts.length === 0) {
        fail("illustration", `${at} has a move, but only illustration scenes have parts to move (or give this scene a drawing)`);
        continue;
      }
      for (const [id, move] of Object.entries(change.move)) {
        const part = parts.find((p) => p.id === id);
        if (!part) fail("illustration", `${at} moves "${id}", which is not a drawn part`);
        else if (terminalOf(part)) fail("terminal", `${at} moves "${id}", a terminal entry; the terminal places it`);
        else if (move.rotate !== undefined && !part.pivot) fail("illustration", `${at} rotates part "${id}", which needs a pivot to turn around`);
        else if (move.scale !== undefined && !partCentre(part)) fail("illustration", `${at} scales part "${id}", which is only lines; give it a pivot to grow from`);
      }
    }
  }
  const expanded = expandSteps(scene.beats);
  // An entry is on screen only inside its terminal, and a lit one must still have every row in view.
  const shown = shownAfter(expanded, hidden);
  const reported = new Set<string>();
  for (const i of expanded.keys()) {
    const lights = (part: Part) => litIds(expanded[i].highlight).some((id) => id === part.id || id in marksOf(part));
    for (const part of parts) {
      const host = parts.find((p) => p.id === terminalOf(part));
      const panel = host?.shapes[0];
      if (!host || panel?.shape !== "terminal" || !shown(part.id, i) || reported.has(part.id)) continue;
      if (!shown(host.id, i)) {
        // Entries may stay behind when their terminal leaves, but can't arrive or light up without it.
        if (expanded[i].show?.includes(part.id) || lights(part)) { reported.add(part.id); fail("terminal", `${where} shows or lights "${part.id}" while its terminal "${host.id}" is hidden`); }
      } else if (lights(part) && entryRows(parts, entryOrder(parts, expanded, host.id, i, hidden), panel.rows)[part.id] < 0) {
        reported.add(part.id);
        fail("terminal", `${where} lights "${part.id}" after it has slid out of the top of "${host.id}"; hide older entries first, add \`rows\`, or show it again`);
      }
    }
  }
  // At most one running line at a time (SPEC: one highlight per beat, plus the running line).
  for (const i of expanded.keys()) {
    const running = Object.entries(runAt(expanded, i)).filter(([, line]) => line !== null).map(([id]) => id);
    if (running.length > 1) { fail("illustration", `${where} runs lines in ${running.join(" and ")} at once; clear one with null`); break; }
  }
};

// Box labels never break inside a word (T16): the layout shrinks the font until the widest word fits, but below
// the smallest size the browser would split it ("Embeddin / g"). Shorten the word or use fewer nodes.
const checkBoxLabels = (scene: Scene, fail: (rule: string, message: string) => void) => {
  const fit = (items: { id: string; label: string }[], kind: string, layout: { boxes: Record<string, { width: number }>; fontSize: number }, aside = 0) => {
    for (const item of items) {
      for (const word of item.label.split(/\s+/)) {
        if (textWidth(word, layout.fontSize) > labelRoom(layout.boxes[item.id].width) - aside) {
          fail("layout", `scene "${scene.id}": "${word}" in ${kind} "${item.id}" is too wide for its box even at the smallest font; shorten it or use fewer ${kind}s`);
        }
      }
    }
  };
  if (scene.primitive === "flow-diagram") fit(scene.nodes, "node", layoutFlow(scene.nodes, scene.edges));
  if (scene.primitive === "cycle") fit(scene.nodes, "node", layoutCycle(scene.nodes));
  if (scene.primitive === "stack") {
    const layout = layoutStack(scene.layers);
    fit(scene.layers, "layer", layout, layout.iconSize ? layout.iconSize + ICON_GAP : 0);
  }
};

// Factual content lives in these scenes, so their beats must cite (decided 2026-11-29; see SPEC).
const mustCite = (scene: Scene) =>
  scene.role === "key-terms" || scene.role === "demonstration" || scene.primitive === "recap" || scene.primitive === "chart";

const wordCount = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

// Labels on a scene's own drawing parts (reused parts were counted in their own scene).
const drawnLabels = (scene: Scene) => ("drawing" in scene ? (scene.drawing?.parts ?? []).flatMap((p) => (p.label ? [p.label] : [])) : []);

// Every on-screen text element, each checked on its own (a diagram may show many short labels).
const onScreenText = (scene: Scene): string[] => {
  switch (scene.primitive) {
    case "title": return [scene.title, ...drawnLabels(scene)];
    case "term-card": return [scene.term, scene.gloss];
    case "flow-diagram": return scene.nodes.map((n) => n.label);
    case "compare": return scene.panels.map((p) => p.label);
    case "code": return []; // code is shown verbatim, not prose
    case "prompt": return [scene.question, scene.answer, ...drawnLabels(scene)];
    case "quiz": return [...scene.items.flatMap((item) => [item.question, item.answer]), ...drawnLabels(scene)];
    case "recap": return [...scene.points, ...drawnLabels(scene)];
    case "illustration": return [...scene.parts.flatMap((p) => (p.label ? [p.label] : [])), ...(scene.timeline ?? [])];
    case "cycle": return scene.nodes.map((n) => n.label);
    case "stack": return scene.layers.map((l) => l.label);
    case "chart": return scene.points.map((p) => p.label);
  }
};

const highlightTargets = (scenes: Scene[], scene: Scene): string[] => {
  switch (scene.primitive) {
    case "flow-diagram":
    case "cycle": return scene.nodes.map((n) => n.id);
    case "stack": return scene.layers.map((l) => l.id);
    case "chart": return scene.points.map((p) => p.id);
    case "compare": return scene.panels.map((p) => p.id);
    case "code": return scene.code.split("\n").map((_, i) => String(i + 1));
    default: return drawingOf(scenes, scene).parts.flatMap((p) => [p.id, ...Object.keys(marksOf(p))]);
  }
};

const minutes = (seconds: number) => {
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

// Fetched art (ADR 0008): its files are in the video folder and its credit names an allowed licence.
const checkArt = (dir: string, name: string, detailed: boolean | undefined, at: string, fail: (rule: string, message: string) => void) => {
  const missing = artFiles(name, detailed).filter((f) => !existsSync(join(dir, f)));
  if (missing.length) return fail("art", `"${name}" in ${at} is missing ${missing.join(", ")}; save it with scripts/art.ts`);
  try {
    const credit = JSON.parse(readFileSync(join(dir, `art/${name}.json`), "utf8"));
    if (!LICENCES.includes(credit.licence)) fail("art", `"${name}" in ${at} is licensed ${credit.licence}; use art under ${LICENCES.join(", ")}`);
    if (!credit.title || !credit.author || !credit.url) fail("art", `"${name}" in ${at}: its credit needs a title, author and url`);
  } catch {
    fail("art", `"${name}" in ${at}: art/${name}.json isn't a readable credit`);
  }
};

// `dir` is the storyboard's folder; without it, art files aren't checked.
export const validate = (input: unknown, dir?: string): string[] => check(input, dir).errors;
// Notes don't fail the storyboard: a label the renderer found no clear place for (ADR 0010) still renders at its hint.
export const check = (input: unknown, dir?: string): { errors: string[]; notes: string[] } => {
  const parsed = Storyboard.safeParse(input);
  if (!parsed.success) {
    return { errors: parsed.error.issues.map((issue) => `[schema] ${issue.path.join(".") || "(root)"}: ${issue.message}`), notes: [] };
  }
  // Fetched art takes its proportions from its credit file, as in the renderer (Root.tsx), so boxes and layout match.
  if (dir !== undefined) {
    for (const s of artShapes(parsed.data)) {
      try { s.box = JSON.parse(readFileSync(join(dir, "art", `${s.name}.json`), "utf8")).box ?? s.box; } catch { /* checkArt reports it */ }
    }
  }
  const { lesson, video } = parsed.data;
  const errors: string[] = [];
  const fail = (rule: string, message: string) => errors.push(`[${rule}] ${message}`);
  const scenes = video.scenes;

  const seen = new Set<string>();
  for (const scene of scenes) {
    if (seen.has(scene.id)) fail("scene-ids", `scene id "${scene.id}" is used more than once`);
    seen.add(scene.id);
  }

  if (scenes.length < SCENES.min || scenes.length > SCENES.max) {
    fail("scene-count", `${scenes.length} scenes; a lesson needs ${SCENES.min}–${SCENES.max}`);
  }

  const total = totalFrames(parsed.data) / FPS; // frames, so pauses and rounding count exactly as rendered
  if (total > MAX_VIDEO_SECONDS) fail("length", `video is ${minutes(total)}, over the 6:00 limit`);
  // The intro shows the topic as its title beside the 3-word wordmark: 9 words keeps the card within 12 (ADR 0012).
  const topicWords = lesson.topic.trim().split(/\s+/).length;
  if (topicWords > MAX_TITLE_WORDS) fail("title", `topic is ${topicWords} words; the intro shows it as the title, so keep it to ${MAX_TITLE_WORDS}`);

  const sourceIds = new Set(lesson.sources.map((s) => s.id));
  for (const scene of scenes) {
    const where = `scene "${scene.id}"`;

    const seconds = sceneFrames(scene) / FPS;
    if (scene.role === "demonstration" && !GRAPHIC_PRIMITIVES.includes(scene.primitive)) {
      fail("multimedia", `${where} is a demonstration shown as "${scene.primitive}"; use ${GRAPHIC_PRIMITIVES.join(", ")} so the words come with a graphic`);
    }
    for (const { icon, where: iconAt } of iconsIn(scene)) {
      if (!hasIcon(icon)) fail("icons", `"${icon}" in ${iconAt} is not a Phosphor icon name (find one with scripts/icons.ts, or see phosphoricons.com)`);
    }
    checkIllustration(scenes, scene, fail, dir);
    checkReveal(scenes, scene, fail);
    checkTiming(scenes, scene, fail);
    checkBoxLabels(scene, fail);
    if (scene.primitive === "quiz" && scene.beats.length !== 2 * scene.items.length) {
      fail("quiz", `${where} has ${scene.beats.length} beats for ${scene.items.length} items; give each item an ask beat and an answer beat`);
    }
    if (seconds > MAX_SCENE_SECONDS) fail("scene-length", `${where} is ${Math.round(seconds)} s, over ${MAX_SCENE_SECONDS} s`);

    for (const text of onScreenText(scene)) {
      if (wordCount(text) > MAX_ON_SCREEN_WORDS) {
        fail("on-screen-words", `${where}: "${text}" is ${wordCount(text)} words; keep on-screen text to ${MAX_ON_SCREEN_WORDS}`);
      }
    }

    const targets = highlightTargets(scenes, scene);
    const drawn = scene.primitive === "illustration" || ("drawing" in scene && !!scene.drawing);
    // Whether a part is on screen once beat i's own changes (not its steps) have landed.
    const { hidden, parts: drawnParts } = drawingOf(scenes, scene);
    const holderOf = (id: string) => drawnParts.find((p) => id in marksOf(p))?.id ?? id; // a mark shows with its entry
    // Judged on the whole scene, so a part first shown later counts as hidden until then. `step` 0 is the beat's own changes.
    const shownIn = shownAfter(expandSteps(scene.beats), hidden);
    const shownAt = (i: number, step = 0) => (id: string) => shownIn(id, expandSteps(scene.beats.slice(0, i)).length + step);
    if (scene.primitive === "flow-diagram") {
      for (const end of scene.edges.flat()) {
        if (!targets.includes(end)) fail("references", `${where}: edge points at "${end}", which is not a node`);
      }
    }

    for (const [i, beat] of scene.beats.entries()) {
      const at = `${where} beat ${i + 1}`;
      if (mustCite(scene) && !beat.sources?.length) fail("citations", `${at} states facts but cites no source`);
      for (const id of beat.sources ?? []) {
        if (!sourceIds.has(id)) fail("sources", `"${id}" cited in ${at} is not in lesson.sources`);
      }
      // A step's highlight (T27a) names parts shown once that step has landed. Only parts can be lit together (T57).
      for (const [j, { highlight }] of [beat, ...(beat.steps ?? [])].entries()) {
        const when = j ? `${at} step ${j}` : at;
        const lit = litIds(highlight);
        if (lit.length > 1 && !drawn) fail("references", `${when} highlights ${lit.length} things; only a drawing's parts can be lit together`);
        if (new Set(lit).size < lit.length) fail("references", `${when} names the same part twice in its highlight`);
        for (const id of lit) {
          if (!targets.includes(id)) fail("references", `highlight "${id}" in ${when} is not shown in that scene`);
          else if (!shownAt(i, j)(holderOf(id))) fail("references", `highlight "${id}" in ${when} is hidden by then`);
        }
      }
    }
  }

  // A course's welcome (curriculum rule 18) teaches nothing yet, so it asks nothing: the rest are a lesson's rules.
  const welcome = video.format === "welcome";
  if (welcome && total > MAX_WELCOME_SECONDS) fail("length", `a welcome is ${minutes(total)}; keep it to ${minutes(MAX_WELCOME_SECONDS)}`);
  if (welcome) for (const s of scenes) {
    if (s.primitive === "prompt" || s.primitive === "quiz" || s.role === "key-terms") fail("welcome", `scene "${s.id}" is a ${s.role === "key-terms" ? "key-terms scene" : s.primitive}; a welcome has none, so leave it to the first lesson`);
  }

  // Pre-training helps novices but not experts (Mayer 2023 boundary condition).
  const hasKeyTerms = scenes.some((s) => s.role === "key-terms");
  if (lesson.learner.prior === "expert" && hasKeyTerms) fail("key-terms", "expert lessons skip the key-terms scene");
  if (!welcome && lesson.learner.prior !== "expert" && !hasKeyTerms) fail("key-terms", `a "${lesson.learner.prior}" learner needs a key-terms scene before the mechanism`);

  for (const s of scenes) {
    if (s.primitive === "prompt" && s.beats.length < 2) fail("prompts", `scene "${s.id}" needs a question beat and an answer beat, so its answer is shown after the pause`);
  }
  const prompts = scenes.filter((s) => s.primitive === "prompt").length;
  if (!welcome && (prompts < PROMPTS.min || prompts > PROMPTS.max)) fail("prompts", `${prompts} pause-and-predict prompts; use ${PROMPTS.min}–${PROMPTS.max}`);

  const quizItems = scenes.reduce((n, s) => n + (s.primitive === "quiz" ? s.items.length : 0), 0);
  if (!welcome && (quizItems < QUIZ_ITEMS.min || quizItems > QUIZ_ITEMS.max)) fail("quiz", `${quizItems} recall questions; use ${QUIZ_ITEMS.min}–${QUIZ_ITEMS.max}`);

  const notes: string[] = [];
  if (!errors.length) {
    // Tools the video's terminals run with a subcommand: `docker` from "$ docker ps".
    const tools = new Set(scenes.flatMap((s) => drawingOf(scenes, s).parts).flatMap(partText).flatMap((t) => [...t.matchAll(/^\$ (\S+) [a-z]+(?!\S)/gm)].map((m) => m[1])));
    for (const scene of scenes) {
      if (scene.primitive !== "illustration" && !("drawing" in scene && scene.drawing)) continue;
      const d = drawingOf(scenes, scene);
      const beats = expandSteps(scene.beats);
      const shown = shownAfter(beats, d.hidden);
      if (scene.primitive === "illustration") notes.push(...typedUnseen(scene, d, tools));
      const most = Math.max(...beats.map((_, i) => d.parts.filter((p) => p.label && shown(p.id, i)).length));
      if (most > MAX_LABELS) notes.push(`[label] scene "${scene.id}" has ${most} labels on screen at once; aim for ${MAX_LABELS} at most: hide what's finished, or split the scene`);
      // T58: a part that arrives faded while the narration names it is often half of what's being described (ADR 0019).
      // Never its container: lighting the box around a lit part adds nothing.
      const dims = dimBeats(d.parts, beats, d.hidden);
      const pieces = scene.beats.flatMap((beat, i) => expandSteps([beat]).map((_, k) => `beat ${i + 1}${k ? ` step ${k}` : ""}`));
      const tile = (id: string) => { const p = d.parts.find((q) => q.id === id); return p && tileBox(p.shapes, thingBox); };
      for (const [i, beat] of beats.entries()) {
        const lit = litIds(beat.highlight);
        const around = (id: string) => { const b = tile(id); return !!b && lit.some((l) => { const t = tile(l); return !!t && holds(b, t); }); };
        const faded = !dims[i] ? [] : (beat.show ?? []).filter((id) => !lit.includes(id) && !around(id) && d.parts.some((p) => p.id === id && namedIn(p, beat.narration)));
        if (faded.length) notes.push(`[highlight] scene "${scene.id}" ${pieces[i]}: ${faded.map((id) => `"${id}"`).join(" and ")} faded on arrival, with only ${lit.map((id) => `"${id}"`).join(" and ")} lit; if they act as one, light them together (up to 3); leave background and contrast faded`);
      }
      // T67: an arrow reads as "goes to" or "becomes" (Heiser & Tversky 2006), so one from a new part back to an older one
      // may say the reverse of what happened (three containers pointing at the image that made them). Often it's right.
      const first = (id: string) => beats.findIndex((_, i) => shown(id, i));
      const own = scene.primitive === "illustration" ? d.arrows : ("drawing" in scene ? (scene.drawing?.arrows ?? []) : []);
      const back = own.filter(([from, to]) => first(to) >= 0 && first(from) > first(to)).map(([from, to]) => `"${from}" → "${to}"`);
      if (back.length) notes.push(`[arrows] scene "${scene.id}": ${back.join(", ")} point${back.length > 1 ? "" : "s"} from a newer part back to an older one; read each aloud as "A goes to B" or "A becomes B", and flip it if B is what made or feeds A`);
      const drawnHere = scene.primitive === "illustration" ? scene.parts : ("drawing" in scene ? (scene.drawing?.parts ?? []) : []);
      for (const p of drawnHere) {
        const [s] = p.shapes;
        if (s?.shape === "text" && s.in === undefined && s.text.startsWith("$ ")) notes.push(`[code] scene "${scene.id}": "${p.id}" is a command in a box of its own; put it \`in\` a terminal part, with its output`);
      }
      // A split only the panel forced hides that it's one command. Entries shown a line at a time count as one, too.
      const splits = new Set<string>();
      for (const p of d.parts) {
        const [s] = p.shapes;
        if (s?.shape !== "terminal" || !drawnHere.some((q) => terminalOf(q) === p.id)) continue;
        const { size } = terminalBlock(s);
        for (const i of beats.keys()) {
          const order = entryOrder(d.parts, beats, p.id, i, d.hidden);
          const lines = historyLines(d.parts, order);
          const all = order.flatMap((id) => lines[id].map((l) => ({ ...l, id })));
          for (const [k, first] of all.entries()) {
            if (first.kind !== "command" || !first.text.endsWith("\\")) continue;
            const rest = all.slice(k + 1);
            const end = rest.findIndex((l) => l.kind !== "more");
            const whole = [first, ...(end < 0 ? rest : rest.slice(0, end))];
            if (whole.at(-1)!.text.endsWith("\\")) continue; // still being typed
            const joined = `$ ${whole.map((l) => l.text.replace(/\\$/, "").trim()).join(" ")}`;
            // At its size, or a smaller one that's still readable.
            const fits = Array.from({ length: Math.max(0, size - MIN_GRID_FONT + 1) }, (_, n) => size - n).find((n) => terminalBlock({ ...s, size: n }).columns >= [...joined].length);
            if (fits !== undefined && drawnHere.some((q) => q.id === first.id) && !splits.has(first.id)) {
              splits.add(first.id);
              notes.push(`[code] scene "${scene.id}": "${first.id}" splits a command that fits on one line${fits < size ? ` at \`size\` ${fits}` : ""}: ${joined}; write it on one (\`marks\` can light its parts)`);
            }
          }
        }
      }
      const longLit = drawnHere.filter((p) => terminalOf(p) && entryLength(p) > MAX_LIT_ROWS && beats.some((b) => litIds(b.highlight).includes(p.id)));
      for (const p of longLit) notes.push(`[highlight] scene "${scene.id}": "${p.id}" lights ${entryLength(p)} terminal rows at once; give the ones the narration points at their own entry (${MAX_LIT_ROWS} rows at most)`);
      const reported = new Set<string>();
      const { unplaced, loose } = labelPlan(d.parts, beats, d.base, d.hidden, d.arrows, Boolean(d.timeline));
      for (const [found, problem] of [[unplaced, "has no clear place beside its part"], [loose, "fits only where another part is nearer than its own"]] as const) {
        for (const { beat, id } of found) {
          if (reported.has(id)) continue;
          reported.add(id);
          notes.push(`[label] scene "${scene.id}" beat ${beat + 1}: label "${id}" ${problem}; make room (move or shrink a neighbour, or shorten the label)`);
        }
      }
    }
  }
  return { errors, notes };
};

if (import.meta.main) {
  const path = process.argv[2];
  if (!path) {
    console.error("Usage: node scripts/validate.ts <path/to/storyboard.json>");
    process.exit(1);
  }
  let input: unknown;
  try {
    input = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    console.error(`Can't read ${path}: ${(error as Error).message}`);
    process.exit(1);
  }
  const { errors, notes } = check(input, dirname(path));
  if (notes.length) console.error(notes.join("\n"));
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exit(1);
  }
  const board = input as Storyboard;
  const seconds = totalFrames(board) / FPS;
  console.log(`OK: ${board.video.scenes.length} scenes, about ${minutes(seconds)}.`);
}
