import assert from "node:assert/strict";
import { test } from "node:test";
import { lintFrames, lopsided, remnants } from "../scripts/lint.ts";

// Geometry as renderer/src/geometry.tsx writes it: boxes in video pixels (the safe area is x 160–1760, y 100–980).
const box = (kind: string, id: string, x: number, y: number, width: number, height: number, opacity = 1) => ({ kind, id, x, y, width, height, opacity });
const frame = (name: string, ...boxes: (ReturnType<typeof box> & { broken?: boolean })[]) => ({ name, boxes });
const rules = (flags: { rule: string }[]) => flags.map((f) => f.rule);

test("two labels that overlap are flagged, with both ids", () => {
  const flags = lintFrames([frame("s-1-end", box("label", "a", 400, 400, 200, 60), box("label", "b", 500, 420, 200, 60))]);
  assert.deepEqual(rules(flags), ["label-overlap"]);
  assert.deepEqual(flags[0].ids, ["a", "b"]);
  assert.equal(flags[0].at, "s-1-end");
});

test("labels that only touch are not flagged", () => {
  assert.deepEqual(lintFrames([frame("s-1-end", box("label", "a", 400, 400, 200, 60), box("label", "b", 598, 400, 200, 60))]), []);
});

test("a label straddling another part's edge is flagged", () => {
  const flags = lintFrames([frame("s-1-end", box("part", "phone", 400, 300, 300, 500), box("label", "hint", 600, 350, 200, 60))]);
  assert.deepEqual(rules(flags), ["label-on-part"]);
  assert.deepEqual(flags[0].ids, ["hint", "phone"]);
});

test("a label touching a part's edge, its own included, is flagged (its pill would cover the border)", () => {
  const flags = lintFrames([frame("s-1-end", box("text", "rule", 400, 350, 250, 80), box("label", "rule", 400, 290, 300, 62))]);
  assert.deepEqual(rules(flags), ["label-on-part"]);
  assert.deepEqual(lintFrames([frame("s-1-end", box("text", "rule", 400, 350, 250, 80), box("label", "rule", 400, 280, 300, 62))]), []);
});

test("a label inside another part (a container), or on its own part, is not flagged", () => {
  const flags = lintFrames([frame("s-1-end",
    box("part", "phone", 400, 300, 300, 500), box("label", "hint", 450, 350, 200, 60),
    box("part", "server", 1000, 300, 300, 400), box("label", "server", 1050, 400, 200, 60))]);
  assert.deepEqual(flags, []);
});

test("a halo that reaches into a neighbouring part or label is flagged", () => {
  const flags = lintFrames([frame("s-2-end",
    box("part", "a", 400, 400, 200, 100), box("halo", "a", 380, 380, 240, 140),
    box("part", "b", 580, 400, 100, 100), box("label", "c", 270, 510, 120, 60))]);
  assert.deepEqual(rules(flags), ["halo-crowds", "halo-crowds"]);
  assert.deepEqual(flags.map((f) => f.ids), [["a", "b"], ["a", "c"]]);
});

test("a halo that only brushes a neighbouring part is not flagged; one that touches a label is (T58)", () => {
  const near = (kind: string) => lintFrames([frame("s-2-end",
    box("part", "a", 400, 400, 200, 100), box("halo", "a", 380, 380, 240, 140), box(kind, "b", 610, 400, 200, 100))]);
  assert.deepEqual(near("part"), []);
  assert.deepEqual(rules(near("label")), ["halo-crowds"]);
});

test("halos of parts lit together may touch (T57)", () => {
  assert.deepEqual(lintFrames([frame("s-2-end",
    box("halo", "server", 280, 280, 240, 240), box("part", "server", 300, 300, 200, 200),
    box("halo", "command", 280, 490, 240, 100), box("part", "command", 300, 510, 200, 60))]), []);
});

test("a halo inside its container, or a fading one, is not flagged", () => {
  const flags = lintFrames([frame("s-2-end",
    box("part", "box", 300, 300, 800, 400), box("halo", "token", 380, 380, 240, 140), box("part", "token", 400, 400, 200, 100),
    box("halo", "old", 900, 400, 240, 140, 0.2))]);
  assert.deepEqual(flags, []);
});

test("a part or label outside the safe area is flagged; a halo may reach past it", () => {
  const flags = lintFrames([frame("s-1-end",
    box("part", "far", 1700, 400, 200, 100), box("label", "low", 600, 960, 200, 60), box("halo", "edge", 140, 400, 100, 100))]);
  assert.deepEqual(rules(flags), ["off-canvas", "off-canvas"]);
  assert.deepEqual(flags.map((f) => f.ids), [["far"], ["low"]]);
});

test("a label centred on its own part but wider than it is flagged", () => {
  const flags = lintFrames([frame("t-1-end", box("part", "node", 400, 400, 200, 100), box("label", "node", 350, 420, 300, 60))]);
  assert.deepEqual(rules(flags), ["text-overflow"]);
});

test("the same problem is reported once per scene, at its first frame, with a count", () => {
  const clash = [box("label", "a", 400, 400, 200, 60), box("label", "b", 500, 420, 200, 60)];
  const flags = lintFrames([frame("s-1-start", ...clash), frame("s-1-end", ...clash), frame("s-2-step1-end", ...clash), frame("layer-2-1-end", ...clash)]);
  assert.deepEqual(flags.map((f) => f.at), ["s-1-start", "layer-2-1-end"]);
  assert.match(flags[0].message, /and 2 more frames/);
});

test("a part moved and then left unmentioned for the rest of its scene is a remnant", () => {
  const beat = (extra = {}) => ({ narration: "words here", ...extra });
  const board = {
    lesson: { topic: "t", learner: { prior: "none", goal: "gist" }, objectives: ["o"], sources: [] },
    video: { scenes: [{
      id: "lookup", role: "demonstration", primitive: "illustration",
      parts: [{ id: "query", shapes: [] }, { id: "reply", shapes: [] }, { id: "root", shapes: [] }],
      beats: [
        beat({ move: { query: { x: 100 } }, highlight: "query" }),
        beat({ highlight: "root" }),
        beat({ move: { reply: { x: -100 } }, highlight: "reply" }),
        beat({ highlight: "root" }),
      ],
    }] },
  } as any;
  const flags = remnants(board);
  assert.deepEqual(rules(flags), ["remnant"]);
  assert.deepEqual(flags[0].ids, ["query"]);
  assert.equal(flags[0].at, "lookup-1");
});

test("a label crossing a connector line is flagged; a glow touching one is not", () => {
  const flags = lintFrames([frame("t-1-end",
    box("stroke", "edge", 500, 300, 20, 300), box("label", "a", 450, 400, 200, 60),
    box("halo", "b", 480, 560, 200, 100), box("part", "b", 500, 580, 160, 60))]);
  assert.deepEqual(rules(flags), ["label-on-part"]);
  assert.deepEqual(flags[0].ids, ["a", "edge"]);
});

test("a measured line is judged by its segments: a label between a polyline's arms passes, one on an arm is flagged", () => {
  // A "^" shape: its box spans 400–800 wide, but the space under the peak is empty.
  const arms = { ...box("stroke", "lava", 400, 200, 400, 200), points: [[400, 400], [600, 200], [800, 400]] as [number, number][] };
  assert.deepEqual(lintFrames([frame("v-1-end", arms, box("label", "vent", 560, 330, 80, 50))]), []);
  const flags = lintFrames([frame("v-1-end", arms, box("label", "vent", 460, 300, 120, 50))]);
  assert.deepEqual(flags.map((f) => f.ids), [["vent", "lava"]]);
});

test("a label with a word split across two lines is flagged", () => {
  const flags = lintFrames([frame("f-1-end",
    { ...box("label", "embed", 400, 400, 200, 120), broken: true }, { ...box("label", "ok", 800, 400, 200, 120), broken: false })]);
  assert.deepEqual(rules(flags), ["word-break"]);
  assert.deepEqual(flags[0].ids, ["embed"]);
});

test("a part laid on a container may glow past the container's edge", () => {
  const flags = lintFrames([frame("c-1-end",
    box("part", "column", 1280, 350, 100, 300), box("part", "best", 1287, 457, 86, 86), box("halo", "best", 1269, 439, 122, 122))]);
  assert.deepEqual(flags, []);
});

test("a part moved and then hidden is not a remnant", () => {
  const beat = (extra = {}) => ({ narration: "words here", ...extra });
  const board = {
    lesson: { topic: "t", learner: { prior: "none", goal: "gist" }, objectives: ["o"], sources: [] },
    video: { scenes: [{
      id: "lookup", role: "demonstration", primitive: "illustration", parts: [{ id: "query", shapes: [] }, { id: "root", shapes: [] }],
      beats: [beat({ move: { query: { x: 100 } } }), beat({ highlight: "root", steps: [{ hide: ["query"] }] }), beat({ highlight: "root" }), beat({ highlight: "root" })],
    }] },
  } as any;
  assert.deepEqual(remnants(board), []);
});

test("a part hidden on a step of the beat that last moved it is not a remnant", () => {
  const beat = (extra = {}) => ({ narration: "words here", ...extra });
  const board = {
    lesson: { topic: "t", learner: { prior: "none", goal: "gist" }, objectives: ["o"], sources: [] },
    video: { scenes: [{
      id: "lookup", role: "demonstration", primitive: "illustration", parts: [{ id: "r1", shapes: [] }, { id: "root", shapes: [] }],
      beats: [beat({ move: { r1: { x: 100 } }, steps: [{ hide: ["r1"] }] }), beat({ highlight: "root" }), beat({ highlight: "root" })],
    }] },
  } as any;
  assert.deepEqual(remnants(board), []);
});

test("an arrow crossing a box it doesn't join is flagged; one touching its own ends is not", () => {
  // Measured arrow segments are boxes; `rising` says which diagonal is the line (geometry.tsx).
  const arrow = (id: string, x: number, y: number, width: number, height: number, rising = false) => ({ ...box("arrow", id, x, y, width, height), rising });
  const flags = lintFrames([frame("desk-3-end",
    box("part", "wait", 400, 500, 200, 100), box("part", "override", 800, 500, 200, 100), box("part", "law", 1200, 500, 200, 100),
    arrow("wait>law", 600, 550, 600, 0),
    // Its bounding box covers "override", but the line runs up the other diagonal, clear of it.
    box("part", "sign", 400, 100, 200, 100), arrow("sign>law", 600, 150, 600, 400), box("part", "corner", 600, 450, 100, 100))]);
  assert.deepEqual(rules(flags), ["arrow-through-part"]);
  assert.deepEqual(flags[0].ids, ["wait>law", "override"]);
  const clear = lintFrames([frame("desk-3-end", box("part", "a", 200, 500, 200, 100), box("part", "b", 1000, 100, 200, 100),
    box("part", "c", 500, 100, 200, 100), arrow("a>b", 400, 150, 600, 400, true))]);
  assert.deepEqual(clear, []);
});

test("an arrow leaving the box that holds one of its ends is not flagged (T58)", () => {
  const boxes = [box("part", "registry", 200, 200, 400, 400), box("part", "repo", 250, 350, 300, 100), box("part", "server", 900, 350, 200, 100),
    { ...box("arrow", "repo>server", 550, 400, 350, 0), rising: false }];
  assert.deepEqual(lintFrames([frame("s-1-end", ...boxes)]), []);
  assert.deepEqual(rules(lintFrames([frame("s-1-end", ...boxes, box("part", "wall", 700, 350, 100, 100))])), ["arrow-through-part"]);
});

test("text-overlap: two code panels that overlap are flagged", () => {
  const flags = lintFrames([frame("s-1-end", box("text", "n", 500, 400, 200, 80), box("text", "back", 500, 470, 400, 80))]);
  assert.deepEqual(rules(flags), ["text-overlap"]);
  assert.deepEqual(flags[0].ids, ["n", "back"]);
});

test("text-overlap: a code panel across another part's edge is flagged, but one inside it is not", () => {
  const across = lintFrames([frame("s-1-end", box("text", "code", 200, 150, 600, 250), box("part", "frame", 700, 300, 600, 120))]);
  assert.deepEqual(rules(across), ["text-overlap"]);
  assert.deepEqual(across[0].ids, ["code", "frame"]);
  const inside = lintFrames([frame("s-1-end", box("part", "frame", 700, 300, 600, 120), box("text", "line", 740, 310, 500, 90))]);
  assert.deepEqual(inside, []);
});

test("a code panel counts as a part for the other rules", () => {
  const flags = lintFrames([frame("s-1-end", box("text", "code", 400, 300, 300, 200), box("label", "hint", 600, 350, 200, 60))]);
  assert.deepEqual(rules(flags), ["label-on-part"]);
});

test("a part faded to 40% behind a highlight is still checked; one still fading in is not", () => {
  const dimmed = lintFrames([frame("s-1-end", box("text", "n", 500, 400, 200, 80, 0.4), box("text", "back", 500, 470, 400, 80))]);
  assert.deepEqual(rules(dimmed), ["text-overlap"]);
  assert.deepEqual(lintFrames([frame("s-1-start", box("text", "n", 500, 400, 200, 80, 0.2), box("text", "back", 500, 470, 400, 80))]), []);
});

test("a label nearer another part than its own is flagged (ADR 0014); one beside its own part, or in a container, is not", () => {
  // "Signature" sits 60px below its envelope but 10px from the bytes box beside it.
  const flags = lintFrames([frame("s-1-end", box("part", "signature", 400, 400, 60, 40), box("part", "bytes", 400, 510, 200, 50), box("label", "signature", 400, 500, 160, 0))]);
  assert.deepEqual(rules(flags), ["label-ambiguous"]);
  // A part that is only a line counts too (T75): "app network" 100px below its line and 20px below the boxes it joins.
  const line = { ...box("stroke", "net", 500, 360, 220, 10), points: [[500, 365], [720, 365]] as [number, number][] };
  const joined = (y: number, w: number) => lintFrames([frame("s-1-end", box("part", "web", 180, 280, 320, 170), box("part", "db", 720, 280, 320, 170), line, box("label", "net", 610 - w / 2, y, w, 56))]);
  assert.deepEqual([...new Set(rules(joined(470, 236)))], ["label-ambiguous"]);
  assert.deepEqual(rules(joined(377, 160)), []);
  assert.deepEqual(flags[0].ids, ["signature", "bytes"]);
  const ok = lintFrames([frame("s-1-end",
    box("part", "panel", 300, 300, 800, 500), box("part", "key", 400, 400, 60, 40), box("label", "key", 380, 450, 100, 40))]);
  assert.deepEqual(ok, []);
});

test("lopsided: a scene that sits far to one side with a wide empty band is flagged, once, at its last beat", () => {
  // The vocabulary scene: bars and labels from x 627 to 1700 in a safe area of 160–1760.
  const right = [box("label", "odds-label", 1250, 250, 450, 60), box("part", "bar-yes", 1316, 346, 234, 32), box("label", "vocab-label", 627, 450, 560, 60), box("label", "bar-nope", 1160, 612, 134, 60)];
  const flags = lopsided([frame("vocabulary-1-end", box("part", "bar-yes", 1316, 346, 234, 32)), frame("vocabulary-2-mid", ...right), frame("vocabulary-2-end", ...right)]);
  assert.deepEqual(rules(flags), ["lopsided"]);
  assert.equal(flags[0].at, "vocabulary-2-end");
  assert.match(flags[0].message, /right of centre.*on the left/);
  // A part shown earlier and hidden by the end still counts: the scene used that space (a sentence that sheds words).
  assert.deepEqual(lopsided([frame("s-1-end", box("part", "a", 250, 400, 1300, 100)), frame("s-2-end", box("part", "a", 250, 400, 1300, 100, 0), box("part", "b", 250, 400, 600, 100))]), []);
  // Centred, or a lone part early in a scene that later fills out, is fine; so is a halo reaching past the drawing.
  assert.deepEqual(lopsided([frame("s-1-end", box("part", "a", 1300, 400, 200, 100)), frame("s-2-end", box("part", "a", 1300, 400, 200, 100), box("part", "b", 400, 400, 200, 100))]), []);
  assert.deepEqual(lopsided([frame("s-1-end", box("part", "a", 700, 400, 500, 100), box("halo", "a", 100, 380, 1200, 140))]), []);
  // Beat 10 is later than beat 2, though it sorts first.
  assert.equal(lopsided([frame("s-10-end", box("part", "a", 1500, 400, 200, 100)), frame("s-2-end", box("part", "a", 800, 400, 200, 100))])[0]?.at, "s-10-end");
});
