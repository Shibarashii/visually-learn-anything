// Pure renderer helpers: diagram layout, which beat is on screen, and colour contrast.
import assert from "node:assert/strict";
import { test } from "node:test";
import { labelInside, markSpots, arrowSpan, drawingBox, fitDrawing, LABEL_CLEAR, labelScale, labelSize, LINE_HEIGHT, NODE_PADDING_Y, ICON_GAP, SAFE_AREA, arrangeParts, placeLabels, shapeSegments, codeFontSize, crosses, cycleArc, flowRoute, formatValue, layoutChart, layoutCycle, layoutFlow, layoutGrid, layoutStack, shadeColors, labelRoom, pointAlong, textBlock, tileBox, textWidth, tokenEdge, wrapLines, type Box } from "../renderer/src/layout.ts";
import { entryOrder, entryRows, historyLines, SETTLE_FRAMES, addPoses, dimBeats, continues, drawingOf, labelPlan, markAt, runAt, expandSteps, partCentre, partTransform, partOpacity, pauseLeft, placed, posesAt, recapReveal, settle } from "../renderer/src/motion.ts";
import { panelTokens, tokenize } from "../renderer/src/syntax.ts";
import { beatAt, beatFrames, sentencesOf, type Beat } from "../renderer/src/storyboard.ts";
import { theme } from "../renderer/src/theme.ts";
import { shotsFor } from "../scripts/stills.ts";

const inside = (box: Box) =>
  box.x >= SAFE_AREA.x &&
  box.y >= SAFE_AREA.y &&
  box.x + box.width <= SAFE_AREA.x + SAFE_AREA.width &&
  box.y + box.height <= SAFE_AREA.y + SAFE_AREA.height;

test("a 7-node chain runs left to right and fits the safe area", () => {
  const ids = ["a", "b", "c", "d", "e", "f", "g"];
  const { boxes } = layoutFlow(
    ids.map((id) => ({ id, label: id })),
    ids.slice(1).map((id, i) => [ids[i], id] as [string, string]),
  );
  const xs = ids.map((id) => boxes[id].x);
  assert.deepEqual(xs, [...xs].sort((a, b) => a - b), "each node is right of the one before");
  assert.equal(new Set(xs).size, 7, "no two chain nodes share a column");
  for (const id of ids) assert.ok(inside(boxes[id]), `${id} is inside the safe area`);
});

test("branches share a column and stack without overlapping", () => {
  const { boxes } = layoutFlow(
    [{ id: "a", label: "A" }, { id: "b", label: "B" }, { id: "c", label: "C" }],
    [["a", "b"], ["a", "c"]],
  );
  assert.equal(boxes.b.x, boxes.c.x);
  assert.ok(boxes.b.y + boxes.b.height <= boxes.c.y || boxes.c.y + boxes.c.height <= boxes.b.y);
});

test("a cycle still lays out inside the safe area", () => {
  const { boxes } = layoutFlow([{ id: "a", label: "A" }, { id: "b", label: "B" }], [["a", "b"], ["b", "a"]]);
  assert.ok(inside(boxes.a) && inside(boxes.b));
});

test("labels never shrink below a legible size, even at 7 columns", () => {
  const ids = ["a", "b", "c", "d", "e", "f", "g"];
  const { fontSize } = layoutFlow(ids.map((id) => ({ id, label: id })), ids.slice(1).map((id, i) => [ids[i], id] as [string, string]));
  assert.ok(fontSize >= 36, `font size ${fontSize}px`);
});

test("the longest word in any label fits inside its box, even at 7 columns", () => {
  const labels = ["Tokenize the input", "Embed tokens", "Retrieve passages", "Rerank results", "Build the prompt", "Generate answer", "Cite sources"];
  const nodes = labels.map((label, i) => ({ id: `n${i}`, label }));
  const { boxes, fontSize } = layoutFlow(nodes, nodes.slice(1).map((n, i) => [nodes[i].id, n.id] as [string, string]));
  const widest = Math.max(...labels.flatMap((l) => l.split(" ")).map((w) => textWidth(w, fontSize)));
  assert.ok(widest <= labelRoom(boxes.n0.width), `${widest}px word in a ${boxes.n0.width}px box`);
  assert.ok(fontSize >= 28, `font size ${fontSize}px`);
});

test("text widths come from the real font: heavy words measure wider than an average estimate", () => {
  // Measured in the render at 40px, weight 600 (T16): "Embedding" is 219px, "documents" 215px, "ill" 31px.
  assert.ok(Math.abs(textWidth("Embedding", 40) - 219) <= 3, `${textWidth("Embedding", 40)}`);
  assert.ok(Math.abs(textWidth("documents", 40) - 215) <= 3, `${textWidth("documents", 40)}`);
  assert.ok(textWidth("ill", 40) < 40);
});

test("RAG's box labels fit without breaking a word (they broke after the font change, T16)", () => {
  for (const labels of [["Your documents", "Embedding model", "Vector database"], ["Your question", "Vector search", "Question plus passages", "Language model"]]) {
    const nodes = labels.map((label, i) => ({ id: `n${i}`, label, icon: "database" }));
    const { boxes, fontSize } = layoutFlow(nodes, nodes.slice(1).map((n, i) => [nodes[i].id, n.id] as [string, string]));
    for (const node of nodes) {
      for (const word of node.label.split(" ")) {
        assert.ok(textWidth(word, fontSize) <= labelRoom(boxes[node.id].width), `"${word}" at ${fontSize}px in a ${boxes[node.id].width}px box`);
      }
    }
  }
});

test("icons and wrapped labels fit their boxes for chains of 2 to 7 nodes", () => {
  const labels = ["Your question", "Embedding model", "Vector index", "Retrieved passages", "Prompt builder", "Language model", "Cited answer"];
  for (let n = 2; n <= 7; n++) {
    const nodes = labels.slice(0, n).map((label, i) => ({ id: `n${i}`, label, icon: "database" }));
    const { boxes, fontSize, iconSize } = layoutFlow(nodes, nodes.slice(1).map((node, i) => [nodes[i].id, node.id] as [string, string]));
    assert.ok(iconSize >= 32, `${n} nodes: icon ${iconSize}px`);
    for (const node of nodes) {
      const box = boxes[node.id];
      const lines = wrapLines(node.label, fontSize, labelRoom(box.width));
      const content = 2 * NODE_PADDING_Y + iconSize + ICON_GAP + lines * fontSize * LINE_HEIGHT;
      assert.ok(content <= box.height, `${n} nodes: "${node.label}" needs ${content}px in a ${box.height}px box`);
    }
  }
});

test("icons still fit when branches stack three nodes in one column", () => {
  const nodes = ["a", "b", "c", "d", "e"].map((id) => ({ id, label: "Retrieved passages", icon: "file-text" }));
  const edges: [string, string][] = [["a", "b"], ["a", "c"], ["a", "d"], ["b", "e"], ["c", "e"], ["d", "e"]];
  const { boxes, fontSize, iconSize } = layoutFlow(nodes, edges);
  const lines = wrapLines("Retrieved passages", fontSize, labelRoom(boxes.b.width));
  assert.ok(iconSize >= 32, `icon ${iconSize}px`);
  assert.ok(2 * NODE_PADDING_Y + iconSize + ICON_GAP + lines * fontSize * LINE_HEIGHT <= boxes.b.height);
});

test("without icons, no space is reserved for them", () => {
  assert.equal(layoutFlow([{ id: "a", label: "A" }, { id: "b", label: "B" }], [["a", "b"]]).iconSize, 0);
});

test("wrapLines breaks between words the way a browser would", () => {
  // At 10px and 0.6em per character, "Retrieved" is 54px wide and "passages" 48px.
  assert.equal(wrapLines("Retrieved passages", 10, 200), 1);
  assert.equal(wrapLines("Retrieved passages", 10, 80), 2);
});

test("the token travels only along an arrow joining the previous and current highlights", () => {
  const edges: [string, string][] = [["a", "b"], ["b", "c"]];
  assert.deepEqual(tokenEdge("a", "b", edges), ["a", "b"]);
  assert.equal(tokenEdge("a", "c", edges), null, "no arrow joins a and c");
  assert.equal(tokenEdge(undefined, "a", edges), null, "nothing was highlighted before");
  assert.equal(tokenEdge("b", "b", edges), null, "the highlight didn't move");
});

test("short diagrams spread out so the token has a visible distance to travel", () => {
  for (const n of [2, 3, 4]) {
    const nodes = Array.from({ length: n }, (_, i) => ({ id: `n${i}`, label: "Retriever" }));
    const { boxes } = layoutFlow(nodes, nodes.slice(1).map((node, i) => [nodes[i].id, node.id] as [string, string]));
    const [{ x: x1 }, { x: x2 }] = flowRoute(boxes, "n0", "n1");
    assert.ok(x2 - x1 >= 100, `${n} nodes: the arrow is only ${x2 - x1}px long`);
  }
});

test("the token starts where the arrow leaves its source and ends at the arrowhead", () => {
  const boxes: Record<string, Box> = { a: { x: 0, y: 0, width: 100, height: 50 }, b: { x: 300, y: 0, width: 100, height: 50 } };
  const route = flowRoute(boxes, "a", "b");
  assert.deepEqual(pointAlong(route, 0), { x: 100, y: 25 });
  assert.deepEqual(pointAlong(route, 1), { x: 300, y: 25 });
  assert.deepEqual(pointAlong(route, 0.5), { x: 200, y: 25 });
});

test("an arrow runs from the source's edge to the target's edge, not centre to centre", () => {
  const boxes: Record<string, Box> = { a: { x: 0, y: 0, width: 100, height: 50 }, b: { x: 300, y: 0, width: 100, height: 50 } };
  assert.deepEqual(flowRoute(boxes, "a", "b"), [{ x: 100, y: 25 }, { x: 300, y: 25 }]);
});

test("an arrow that skips a column goes around the box in between, not through it", () => {
  // bill-to-law's desk scene: "override" sits in the column between "wait" and "law", on their row.
  const ids = ["desk", "sign", "wait", "veto", "override", "law"];
  const edges: [string, string][] = [["desk", "sign"], ["desk", "wait"], ["desk", "veto"], ["veto", "override"], ["sign", "law"], ["wait", "law"], ["override", "law"]];
  const { boxes } = layoutFlow(ids.map((id) => ({ id, label: id })), edges);
  for (const [from, to] of edges) {
    const route = flowRoute(boxes, from, to);
    for (const id of ids.filter((id) => id !== from && id !== to)) {
      route.slice(1).forEach((q, i) => assert.ok(!crosses(route[i], q, boxes[id]), `${from} → ${to} runs through ${id}`));
    }
  }
  assert.ok(flowRoute(boxes, "wait", "law").length > 2, "wait → law bends");
});

test("beatAt switches beats exactly on the boundary frame", () => {
  const beats = [
    { narration: "one", durationInSeconds: 1 }, // frames 0-29
    { narration: "two", durationInSeconds: 0.5 }, // frames 30-44
  ];
  assert.deepEqual(beatAt(beats, 0), { index: 0, startFrame: 0 });
  assert.deepEqual(beatAt(beats, 29), { index: 0, startFrame: 0 });
  assert.deepEqual(beatAt(beats, 30), { index: 1, startFrame: 30 });
  assert.deepEqual(beatAt(beats, 500), { index: 1, startFrame: 30 }, "past the end stays on the last beat");
});

// WCAG 2.2 relative luminance and contrast ratio (SC 1.4.3 asks for 4.5:1 for normal text).
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test("a beat's pause adds silent frames after its narration", () => {
  // 5 words at 2.5 words/s = 2 s, plus a 3 s hold = 150 frames.
  assert.equal(beatFrames({ narration: "one two three four five", pauseSeconds: 3 }), 150);
});

test("tokenize tints keywords, strings and comments and keeps every character", () => {
  const line = 'const name = "x // not a comment"; // greet';
  const tokens = tokenize(line);
  assert.equal(tokens.map((t) => t.text).join(""), line);
  assert.deepEqual(tokens.filter((t) => t.kind !== "plain"), [
    { text: "const", kind: "keyword" },
    { text: '"x // not a comment"', kind: "string" },
    { text: "// greet", kind: "comment" },
  ]);
});

test("tokenize handles Python-style comments and numbers", () => {
  assert.deepEqual(tokenize("return 42  # done").filter((t) => t.kind !== "plain"), [
    { text: "return", kind: "keyword" },
    { text: "42", kind: "number" },
    { text: "# done", kind: "comment" },
  ]);
});

test("a 12-line, 60-column snippet fits the safe area at a readable size", () => {
  const code = Array.from({ length: 12 }, () => "x".repeat(60)).join("\n");
  const fontSize = codeFontSize(code);
  assert.ok(fontSize >= 28, `font size ${fontSize}px`);
  assert.ok(60 * 0.6 * fontSize <= SAFE_AREA.width - 2 * 48, "too wide");
  assert.ok(12 * 1.5 * fontSize <= SAFE_AREA.height - 2 * 48, "too tall");
});

test("syntax colours keep 4.5:1 contrast on the code panel and on the highlighted line", () => {
  for (const fg of [theme.text, ...Object.values(theme.syntax)]) {
    for (const bg of [theme.surface, theme.codeHighlight]) {
      assert.ok(contrast(fg, bg) >= 4.5, `${fg} on ${bg} is ${contrast(fg, bg).toFixed(2)}:1`);
    }
  }
});

test("arrows and borders keep 3:1 contrast against what they sit on (WCAG 1.4.11)", () => {
  for (const bg of [theme.background, theme.surface]) {
    assert.ok(contrast(theme.line, bg) >= 3, `${theme.line} on ${bg} is ${contrast(theme.line, bg).toFixed(2)}:1`);
  }
});

test("the theme is dark text on a light background", () => {
  assert.ok(contrast(theme.text, "#ffffff") > contrast(theme.text, "#000000"), "text should be the dark colour");
  assert.ok(contrast(theme.background, "#000000") > contrast(theme.background, "#ffffff"), "background should be light");
});

test("settle eases from 0 to 1 without overshooting, finishing within SETTLE_FRAMES", () => {
  const values = Array.from({ length: SETTLE_FRAMES + 20 }, (_, frame) => settle(frame));
  assert.equal(values[0], 0);
  assert.ok(values.every((v, i) => v <= 1 && (i === 0 || v >= values[i - 1])), "rises monotonically and never passes 1");
  assert.ok(values[SETTLE_FRAMES] >= 0.99, `at ${SETTLE_FRAMES} frames it's only ${values[SETTLE_FRAMES]}`);
  assert.ok(values[2] > 0.2, "a spring starts fast, unlike a linear fade");
});

test("every text colour, including dimmed labels and accent answers, has at least 4.5:1 contrast on every surface", () => {
  for (const fg of [theme.text, theme.textDim, theme.accent]) { // accent: quiz answers
    for (const bg of [theme.background, theme.surface]) {
      assert.ok(contrast(fg, bg) >= 4.5, `${fg} on ${bg} is ${contrast(fg, bg).toFixed(2)}:1`);
    }
  }
});

test("a part keeps its pose until a later beat moves it again, field by field", () => {
  const beats: Beat[] = [
    { narration: "a", move: { piston: { y: -200 } } },
    { narration: "b", move: { valve: { rotate: -50 } } },
    { narration: "c", move: { piston: { x: 10 } } },
  ];
  assert.deepEqual(posesAt(beats, -1), {});
  assert.deepEqual(posesAt(beats, 0), { piston: { x: 0, y: -200, rotate: 0 } });
  assert.deepEqual(posesAt(beats, 1), { piston: { x: 0, y: -200, rotate: 0 }, valve: { x: 0, y: 0, rotate: -50 } });
  assert.deepEqual(posesAt(beats, 2).piston, { x: 10, y: -200, rotate: 0 });
});

test("a part's transform turns it around its pivot, then moves it", () => {
  assert.equal(partTransform({ x: 5, y: -200, rotate: -50 }, [560, 735]), "translate(5 -200) rotate(-50 560 735)");
  assert.equal(partTransform({ x: 0, y: 0, rotate: 0 }, undefined), "translate(0 0)");
});

test("drawing strokes keep 3:1 contrast against everything they can sit on (WCAG 1.4.11)", () => {
  for (const fg of [theme.line, theme.text, theme.accent]) {
    for (const bg of [theme.background, theme.surface, theme.fill]) {
      assert.ok(contrast(fg, bg) >= 3, `${fg} on ${bg} is ${contrast(fg, bg).toFixed(2)}:1`);
    }
  }
});

test("review frames sample each beat (and each step) mid-change, half way and settled", () => {
  const beat = (words: number) => ({ narration: Array(words).fill("w").join(" ") }); // 2.5 words/s → 12 frames per word
  const board = {
    lesson: { topic: "t", learner: { prior: "none", goal: "gist" }, objectives: ["o"], sources: [] },
    video: { scenes: [
      { id: "a", role: "hook", primitive: "title", title: "A", beats: [beat(5)] }, // frames 90–149, after the 90-frame brand intro
      { id: "b", role: "hook", primitive: "title", title: "B", beats: [beat(5), { ...beat(10), steps: [{ show: ["x"] }] }] }, // 150–209, then 210–269 and 270–329
    ] },
  } as any;
  const at = (start: number, frames: number) => [start + 7, start + frames / 2, start + frames - 1];
  const shots = (name: string, start: number, frames: number) =>
    ["start", "mid", "end"].map((when, i) => ({ name: `${name}-${when}`, frame: at(start, frames)[i] }));
  const bookends = [{ name: "intro", frame: 60 }, { name: "outro", frame: 90 + 240 + 90 - 1 }]; // the intro fully in, the outro's last frame
  assert.deepEqual(shotsFor(board), [...bookends, ...shots("a-1", 90, 60), ...shots("b-1", 150, 60), ...shots("b-2", 210, 60), ...shots("b-2-step1", 270, 60)]);
  assert.deepEqual(shotsFor(board, "b").map((s) => s.name)[0], "b-1-start");
  assert.deepEqual(shotsFor(board, "missing"), []);
});

const overlaps = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const within = (p: { x: number; y: number }, box: Box) => p.x > box.x && p.x < box.x + box.width && p.y > box.y && p.y < box.y + box.height;
const words = ["Evaporation", "Condensation", "Precipitation", "Collection", "Infiltration", "Transpiration"];

test("a cycle of 3 to 6 nodes fits the safe area, clockwise from the top, without overlaps", () => {
  for (let count = 3; count <= 6; count++) {
    const nodes = words.slice(0, count).map((label, i) => ({ id: `n${i}`, label, icon: "drop" }));
    const { boxes, fontSize } = layoutCycle(nodes);
    const list = nodes.map((n) => boxes[n.id]);
    for (const box of list) assert.ok(inside(box), `${count} nodes: a box leaves the safe area`);
    for (const [i, a] of list.entries()) for (const b of list.slice(i + 1)) assert.ok(!overlaps(a, b), `${count} nodes: boxes overlap`);
    assert.ok(list[0].y < list[1].y && list[1].x > list[0].x, `${count} nodes: the second node is clockwise of the first`);
    assert.ok(fontSize >= 28);
  }
});

test("each cycle arc leaves one node and stops short of the next, never inside either box", () => {
  for (let count = 3; count <= 6; count++) {
    const nodes = words.slice(0, count).map((label, i) => ({ id: `n${i}`, label }));
    const layout = layoutCycle(nodes);
    for (const [i, node] of nodes.entries()) {
      const next = nodes[(i + 1) % count];
      const arc = cycleArc(layout, i);
      assert.ok(arc.length >= 2, "an arc has points");
      for (const p of arc) {
        assert.ok(!within(p, layout.boxes[node.id]) && !within(p, layout.boxes[next.id]), `${count} nodes: arc ${i} runs inside a box`);
      }
      assert.ok(Math.hypot(arc.at(-1)!.x - arc[0].x, arc.at(-1)!.y - arc[0].y) > 60, `${count} nodes: arc ${i} is too short to see`);
    }
  }
});

test("pointAlong walks a polyline by distance", () => {
  const line = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 30 }];
  assert.deepEqual(pointAlong(line, 0), { x: 0, y: 0 });
  assert.deepEqual(pointAlong(line, 0.5), { x: 10, y: 10 });
  assert.deepEqual(pointAlong(line, 1), { x: 10, y: 30 });
});

test("a stack of 2 to 6 layers fits the safe area top to bottom, and its labels fit their layers", () => {
  const long = "Application layer: HTTP, DNS and the rest of what apps speak";
  for (let count = 2; count <= 6; count++) {
    const layers = Array.from({ length: count }, (_, i) => ({ id: `l${i}`, label: i === 0 ? long : `Layer ${i}`, icon: "stack" }));
    const { boxes, fontSize, iconSize } = layoutStack(layers);
    const list = layers.map((l) => boxes[l.id]);
    for (const box of list) assert.ok(inside(box), `${count} layers: a layer leaves the safe area`);
    for (const [i, box] of list.slice(1).entries()) assert.ok(box.y >= list[i].y + list[i].height, `${count} layers: layers overlap`);
    const lines = wrapLines(long, fontSize, labelRoom(list[0].width) - iconSize - ICON_GAP);
    assert.ok(2 * NODE_PADDING_Y + lines * fontSize * LINE_HEIGHT <= list[0].height, `${count} layers: the long label overflows`);
    assert.ok(fontSize >= 28);
  }
});

test("bars start at zero, scale to the largest value, and stay in the safe area", () => {
  const points = [{ id: "a", label: "A", value: 0 }, { id: "b", label: "B", value: 50 }, { id: "c", label: "C", value: 100 }];
  const { bars, baseline, top } = layoutChart(points);
  for (const bar of bars) {
    assert.equal(bar.y + bar.height, baseline, "every bar stands on the zero baseline");
    assert.ok(inside(bar));
  }
  assert.equal(bars[0].height, 0);
  assert.equal(bars[2].y, top);
  assert.equal(bars[1].height, bars[2].height / 2, "heights are proportional to values");
});

test("chart values carry their unit, tight for symbols and spaced for words", () => {
  assert.equal(formatValue(42, "%"), "42%");
  assert.equal(formatValue(8.2, "billion"), "8.2 billion");
  assert.equal(formatValue(0.37, undefined), "0.37");
});

test("the pause bar drains over the pause, and a beat without a pause shows it empty instead of crashing", () => {
  const paused = { narration: "one two three four five", pauseSeconds: 2 }; // 60 frames of speech, then 60 of pause
  assert.equal(pauseLeft(paused, 100, 100), 1);
  assert.equal(pauseLeft(paused, 100, 190), 0.5);
  assert.equal(pauseLeft(paused, 100, 220), 0);
  assert.equal(pauseLeft({ narration: "no pause here" }, 100, 110), 0);
});

test("every palette hue keeps text contrast on the page and stroke contrast on its own tint", () => {
  for (const [name, { ink, tint }] of Object.entries(theme.palette)) {
    for (const bg of [theme.background, theme.surface]) {
      assert.ok(contrast(ink, bg) >= 4.5, `${name} ${ink} on ${bg} is ${contrast(ink, bg).toFixed(2)}:1`);
    }
    for (const fg of [theme.line, theme.accent]) {
      assert.ok(contrast(fg, tint) >= 3, `${fg} on ${name}'s tint ${tint} is ${contrast(fg, tint).toFixed(2)}:1`);
    }
  }
});

test("a part named in a show stays hidden until its beat, fades in on it, then stays", () => {
  const beats = [{ narration: "a" }, { narration: "b", show: ["msg"] }, { narration: "c" }];
  assert.equal(partOpacity(beats, 0, 30)("msg"), 0);
  assert.equal(partOpacity(beats, 0, 30)("other"), 1, "parts never named in a show are always visible");
  assert.ok(partOpacity(beats, 1, 1)("msg") < 0.5, "it starts fading in on the boundary frame");
  assert.equal(partOpacity(beats, 1, 60)("msg"), 1);
  assert.equal(partOpacity(beats, 2, 1)("msg"), 1, "once shown, it stays");
});

test("a part named in a hide fades out on its beat and stays hidden until shown again", () => {
  const beats = [{ narration: "a", show: ["msg"] }, { narration: "b", hide: ["msg", "server"] }, { narration: "c" }, { narration: "d", show: ["msg"] }];
  assert.equal(partOpacity(beats, 0, 60)("msg"), 1);
  assert.ok(partOpacity(beats, 1, 1)("msg") > 0.5, "it starts fading out on the boundary frame");
  assert.equal(partOpacity(beats, 1, 60)("msg"), 0);
  assert.equal(partOpacity(beats, 2, 1)("msg"), 0, "once hidden, it stays hidden");
  assert.equal(partOpacity(beats, 0, 1)("server"), 1, "a part first named in a hide is visible until then");
  assert.equal(partOpacity(beats, 3, 60)("msg"), 1, "a later show brings it back");
  assert.equal(partOpacity([{ narration: "a" }], 0, 60, ["old"])("old"), 0, "a part a reused drawing ended with hidden stays hidden");
});

test("grid cells sit on a regular lattice, and shading runs from the smallest value to the largest", () => {
  const cells = layoutGrid({ x: 10, y: 20, cell: 50, values: [[0, 5], [10, null]], shade: true });
  assert.deepEqual(cells.map((c) => [c.x, c.y]), [[10, 20], [60, 20], [10, 70], [60, 70]]);
  assert.deepEqual(cells.map((c) => c.shade), [0, 0.5, 1, undefined]);
  assert.equal(cells[3].text, "");
});

test("grid values shrink to fit their cell", () => {
  const [short] = layoutGrid({ x: 0, y: 0, cell: 100, values: [[1]] });
  const [long] = layoutGrid({ x: 0, y: 0, cell: 100, values: [[-1234]] });
  assert.ok(long.fontSize < short.fontSize);
  assert.ok(long.fontSize * 0.6 * 5 <= 100 * 0.9, "five characters fit inside the cell");
});

test("text on a shaded grid cell stays readable at every shade, in every colour", () => {
  for (const ink of [theme.text, ...Object.values(theme.palette).map((c) => c.ink)]) {
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const { fill, text } = shadeColors(ink, t);
      assert.ok(contrast(fill, text) >= 4.5, `${ink} at ${t.toFixed(2)}: ${contrast(fill, text).toFixed(2)}`);
    }
  }
});

test("a grid can shade against a fixed range, so a one-cell part matches the full grid it joins", () => {
  const [cell] = layoutGrid({ x: 0, y: 0, cell: 50, values: [[27]], shade: [0, 27] });
  assert.equal(cell.shade, 1);
});

test("grid: negative numbers use a real minus sign, and empty cells stay empty", () => {
  const [neg, empty] = layoutGrid({ x: 0, y: 0, cell: 50, values: [[-1, null]] });
  assert.equal(neg.text, "−1");
  assert.equal(empty.empty, true);
});

test("drawingOf brings back an earlier drawing as it ended, plus the scene's own parts", () => {
  const rect = { shape: "rect", x: 0, y: 0, width: 10, height: 10 } as const;
  const drawn = { id: "d", role: "demonstration", primitive: "illustration", parts: [{ id: "a", shapes: [rect] }, { id: "b", shapes: [rect] }],
    beats: [{ narration: "x", move: { a: { x: 100 } } }, { narration: "y", move: { a: { y: 50 }, b: { x: 5 } } }] } as const;
  const prompt = { id: "p", role: "application", primitive: "prompt", question: "q", answer: "a",
    drawing: { from: "d", parts: [{ id: "c", shapes: [rect] }] }, beats: [{ narration: "z" }] } as const;
  const { parts, base } = drawingOf([drawn, prompt] as any, prompt as any);
  assert.deepEqual(parts.map((p) => p.id), ["a", "b", "c"]);
  assert.deepEqual(base, { a: { x: 100, y: 50, rotate: 0 }, b: { x: 5, y: 0, rotate: 0 } });
  assert.deepEqual(drawingOf([drawn] as any, drawn as any).base, {}, "an illustration without `arrange` starts from its own drawn positions");
});

test("expandSteps spreads a beat's steps evenly across its narration and keeps the total length", () => {
  const beat: Beat = { narration: "x", durationInSeconds: 3, pauseSeconds: 1, highlight: "w", move: { w: { x: 0 } },
    steps: [{ move: { w: { x: 90 } }, show: ["m1"] }, { move: { w: { x: 180 } } }] };
  const virtual = expandSteps([{ narration: "before", durationInSeconds: 1 }, beat]);
  assert.equal(virtual.length, 4, "the beat's own start, then one per step");
  assert.deepEqual(virtual.map(beatFrames), [30, 30, 30, 30 + 30]);
  assert.deepEqual(virtual.map((b) => b.highlight), [undefined, "w", "w", "w"]);
  assert.deepEqual(virtual[2].show, ["m1"]);
  assert.deepEqual(posesAt(virtual, 3).w, { x: 180, y: 0, rotate: 0 });
  assert.equal(virtual.reduce((f, b) => f + beatFrames(b), 0), 30 + beatFrames(beat));
});

test("drawingOf brings back a drawing as its last step left it", () => {
  const rect = { shape: "rect", x: 0, y: 0, width: 10, height: 10 } as const;
  const drawn = { id: "d", role: "demonstration", primitive: "illustration", parts: [{ id: "a", shapes: [rect] }],
    beats: [{ narration: "x", steps: [{ move: { a: { x: 90 } } }, { move: { a: { x: 180 } } }] }] } as const;
  const recap = { id: "r", role: "integration", primitive: "recap", points: ["p"], drawing: { from: "d" }, beats: [{ narration: "z" }] } as const;
  assert.deepEqual(drawingOf([drawn, recap] as any, recap as any).base, { a: { x: 180, y: 0, rotate: 0 } });
});

test("recap points appear with the beats that say them, not all on the first", () => {
  const beats = [1, 2, 3, 4].map((n) => ({ narration: `beat ${n}`, durationInSeconds: 2 })); // 60 frames each
  const one = recapReveal(4, beats);
  assert.equal(one(1, 30), 0, "point 2 waits for beat 2");
  assert.equal(one(1, 60 + 60), 1, "and is in once beat 2 has settled");
  assert.equal(one(3, 179), 0);
  assert.equal(one(0, 239), 1, "points stay once shown");
  const two = recapReveal(4, beats.slice(0, 2)); // more points than beats: spread evenly, staggered within a beat
  assert.deepEqual([0, 1, 2, 3].map((i) => two(i, 59)), [1, 1, 0, 0]);
  assert.ok(two(1, 3) < two(0, 3), "points sharing a beat still appear one after another");
  assert.deepEqual([0, 1, 2, 3].map((i) => two(i, 119)), [1, 1, 1, 1]);
});

test("drawingOf brings back which parts the drawing ended with hidden", () => {
  const rect = { shape: "rect", x: 0, y: 0, width: 10, height: 10 } as const;
  const drawn = { id: "d", role: "demonstration", primitive: "illustration", parts: ["a", "b", "c"].map((id) => ({ id, shapes: [rect] })),
    beats: [{ narration: "x", show: ["a", "b"] }, { narration: "y", steps: [{ hide: ["a"] }] }] } as const;
  const recap = { id: "r", role: "integration", primitive: "recap", points: ["p"], drawing: { from: "d" }, beats: [{ narration: "z" }] } as const;
  assert.deepEqual(drawingOf([drawn, recap] as any, recap as any).hidden, ["a"]);
});

test("the highlighted label's pill keeps 4.5:1, and the halo keeps the part's strokes at 3:1", () => {
  assert.ok(contrast(theme.surface, theme.accent) >= 4.5, `pill text is ${contrast(theme.surface, theme.accent).toFixed(2)}:1`);
  for (const fg of [theme.text, theme.line, ...Object.values(theme.palette).map((c) => c.ink)]) {
    assert.ok(contrast(fg, theme.halo) >= 3, `${fg} on the halo is ${contrast(fg, theme.halo).toFixed(2)}:1`);
  }
});

test("no palette hue sits near the highlight blue, so blue only ever means the highlight", () => {
  const hue = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)];
    const d = max - min;
    const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (h * 60 + 360) % 360;
  };
  for (const [name, { ink }] of Object.entries(theme.palette)) {
    const gap = Math.abs(hue(ink) - hue(theme.accent));
    assert.ok(Math.min(gap, 360 - gap) >= 35, `${name} is ${Math.min(gap, 360 - gap).toFixed(0)}° from the accent`);
  }
});

test("a label keeps 4.5:1 with no backing, on any box's tint and on the halo (T86)", () => {
  for (const fg of [theme.text, theme.textDim, ...Object.values(theme.palette).map((c) => c.ink)]) {
    for (const bg of [theme.halo, theme.fill, theme.surface, ...Object.values(theme.palette).map((c) => c.tint)]) {
      assert.ok(contrast(fg, bg) >= 4.5, `${fg} on ${bg} is ${contrast(fg, bg).toFixed(2)}:1`);
    }
  }
});

test("a label is inside its own part only when a box or round shape of it holds the whole label (T86)", () => {
  const size = { width: 100, height: 50 };
  const rect = { shape: "rect", x: 0, y: 0, width: 200, height: 100 } as any;
  assert.ok(labelInside([rect], [100, 50], size));
  assert.ok(!labelInside([rect], [170, 50], size), "it sticks out");
  assert.ok(!labelInside([rect], [100, 140], size), "it's below the box");
  assert.ok(labelInside([{ shape: "circle", cx: 100, cy: 50, r: 60 } as any], [100, 50], size));
  assert.ok(!labelInside([{ shape: "circle", cx: 100, cy: 50, r: 52 } as any], [100, 50], size), "its corners stick out");
  assert.ok(!labelInside([{ shape: "icon", name: "file", x: 0, y: 0, size: 300 } as any], [100, 50], size), "an icon isn't a box");
  assert.ok(!labelInside([], [100, 50], size), "a free label has no box");
});

test("the pill stands out from a coloured box's tint", () => {
  for (const [name, { tint }] of Object.entries(theme.palette)) {
    assert.ok(contrast(theme.accent, tint) >= 3, `the pill on ${name}'s tint is ${contrast(theme.accent, tint).toFixed(2)}:1`);
  }
});

test("the highlight tile covers a part's whole outline, and line-only parts get no tile", () => {
  const kitBox = (name: string): [number, number] | undefined => (name === "laptop" ? [320, 205] : undefined);
  assert.equal(tileBox([{ shape: "line", x1: 0, y1: 0, x2: 100, y2: 100 }, { shape: "polyline", points: "0,0 50,50" }], kitBox), undefined);
  assert.deepEqual(tileBox([{ shape: "rect", x: 100, y: 100, width: 200, height: 50 }, { shape: "icon", name: "sun", x: 250, y: 20, size: 100 }], kitBox),
    { x: 100, y: 20, width: 250, height: 130 });
  assert.deepEqual(tileBox([{ shape: "thing", name: "laptop", x: 10, y: 10, size: 160 }], kitBox), { x: 10, y: 10, width: 160, height: 102.5 });
  assert.deepEqual(tileBox([{ shape: "path", d: "M 0 0 L 40 80 Z", fill: "fill" }], kitBox), { x: 0, y: 0, width: 40, height: 80 });
  assert.deepEqual(tileBox([{ shape: "rect", x: 0, y: 0, width: 50, height: 20 }, { shape: "line", x1: 25, y1: 20, x2: 300, y2: 300 }], kitBox),
    { x: 0, y: 0, width: 50, height: 20 });
});

test("icons: Phosphor duotone, its outline weight picked so the line stays near 6px", async () => {
  const { iconArt } = await import("../renderer/src/icons.ts");
  const small = iconArt("virus", 96), big = iconArt("virus", 200);
  assert.ok(small && small.tint.length > 0 && !small.tint.includes("opacity"));
  // 16/256 × 96 = 6px (regular); 8/256 × 200 = 6.25px (thin).
  assert.ok(big && small.outline !== big.outline);
  assert.equal(iconArt("shopping-basket", 120), undefined); // a Lucide name: Phosphor calls it "basket"
  assert.equal(iconArt("no-such-icon", 120), undefined);
});

test("text block: sized from its longest line and line count, and the highlight tile covers it", () => {
  // 36px JetBrains Mono: 0.6em per character, 1.5 line height, padding 0.6em on every side.
  const block = textBlock({ x: 100, y: 50, text: "git commit\ngit push" });
  assert.deepEqual(block.lines, ["git commit", "git push"]);
  assert.equal(block.width, 10 * 0.6 * 36 + 2 * 0.6 * 36);
  assert.equal(block.height, 2 * 1.5 * 36 + 2 * 0.6 * 36);
  assert.deepEqual(tileBox([{ shape: "text", x: 100, y: 50, text: "AUG", size: 48 }], () => undefined),
    { x: 100, y: 50, width: 3 * 0.6 * 48 + 2 * 0.6 * 48, height: 1.5 * 48 + 2 * 0.6 * 48 });
  // `numbers` adds a gutter: the last line's digits plus two columns, so ten lines take a 4-column gutter.
  const numbered = textBlock({ x: 100, y: 50, text: Array(10).fill("x = 1").join("\n"), numbers: true });
  assert.equal(numbered.gutter, 4 * 0.6 * 36);
  assert.equal(numbered.width, (5 + 4) * 0.6 * 36 + 2 * 0.6 * 36);
});

test("arrange: a row centres each part's box on its slot, in order, `gap` apart", () => {
  const parts = [
    { id: "a", shapes: [{ shape: "rect", x: 900, y: 700, width: 100, height: 50 }] },
    { id: "b", shapes: [{ shape: "rect", x: 0, y: 0, width: 200, height: 50 }] },
  ] as const;
  // Total width 100 + 40 + 200 = 340, centred on x = 500 (330 to 670): a's centre at 380, b's at 570.
  assert.deepEqual(arrangeParts(parts as any, [{ parts: ["a", "b"], at: [500, 300] }], () => undefined),
    { a: { x: 380 - 950, y: 300 - 725 }, b: { x: 570 - 100, y: 300 - 25 } });
});

test("arrange: `in` centres the group in a container part's box; a ring keeps its items equally far from the centre", () => {
  const square = (id: string) => ({ id, shapes: [{ shape: "rect", x: 0, y: 0, width: 60, height: 60 }] });
  const cell = { id: "cell", shapes: [{ shape: "ellipse", cx: 800, cy: 400, rx: 500, ry: 300 }] };
  const column = arrangeParts([cell, square("n")] as any, [{ parts: ["n"], in: "cell" }], () => undefined);
  assert.deepEqual(column.n, { x: 770, y: 370 }, "a single item sits at the container's centre");
  const ring = arrangeParts(["a", "b", "c", "d"].map(square) as any, [{ parts: ["a", "b", "c", "d"], as: "ring", at: [500, 500] }], () => undefined);
  const radii = Object.values(ring).map((o) => Math.round(Math.hypot(o.x + 30 - 500, o.y + 30 - 500)));
  assert.ok(radii.every((r) => r === radii[0] && r > 0), `equal radii: ${radii}`);
  assert.ok(Math.abs(ring.a.x + 30 - 500) < 1e-9 && ring.a.y + 30 < 500, "the first item sits at the top");
});

test("drawingOf: an illustration's arranged parts start at their slots, with their arrows, and a reused drawing keeps them", () => {
  const rect = { shape: "rect", x: 0, y: 0, width: 10, height: 10 } as const;
  const drawn = { id: "d", role: "demonstration", primitive: "illustration", parts: [{ id: "a", shapes: [rect] }, { id: "b", shapes: [rect] }],
    arrange: [{ parts: ["a", "b"], at: [100, 100], gap: 20, arrows: true }],
    beats: [{ narration: "x", move: { a: { y: 50 } } }] } as const;
  const own = drawingOf([drawn] as any, drawn as any);
  assert.deepEqual(own.base, { a: { x: 80, y: 95, rotate: 0 }, b: { x: 110, y: 95, rotate: 0 } });
  assert.deepEqual(own.arrows, [["a", "b"]]);
  const prompt = { id: "p", role: "application", primitive: "prompt", question: "q", answer: "a", drawing: { from: "d" }, beats: [{ narration: "z" }] } as const;
  const reused = drawingOf([drawn, prompt] as any, prompt as any);
  assert.deepEqual(reused.base.a, { x: 80, y: 145, rotate: 0 });
  assert.deepEqual(reused.arrows, [["a", "b"]]);
});

test("drawingOf: a scene's own drawing can arrange its parts, with arrows", () => {
  const rect = { shape: "rect", x: 0, y: 0, width: 10, height: 10 } as const;
  const hook = { id: "h", role: "hook", primitive: "title", title: "t", beats: [{ narration: "z" }],
    drawing: { parts: [{ id: "a", shapes: [rect] }, { id: "b", shapes: [rect] }], arrange: [{ parts: ["a", "b"], at: [100, 100], gap: 20, arrows: true }] } } as const;
  const { base, arrows } = drawingOf([hook] as any, hook as any);
  assert.deepEqual(base, { a: { x: 80, y: 95, rotate: 0 }, b: { x: 110, y: 95, rotate: 0 } });
  assert.deepEqual(arrows, [["a", "b"]]);
});

test("drawingOf: free arrows (T21d) join an arrangement's, and a reused drawing keeps both", () => {
  const rect = { shape: "rect", x: 0, y: 0, width: 10, height: 10 } as const;
  const drawn = { id: "d", role: "demonstration", primitive: "illustration", parts: ["a", "b", "c"].map((id) => ({ id, shapes: [rect] })),
    arrange: [{ parts: ["a", "b"], at: [100, 100], arrows: true }], arrows: [["c", "a"]], beats: [{ narration: "x" }] } as const;
  assert.deepEqual(drawingOf([drawn] as any, drawn as any).arrows, [["a", "b"], ["c", "a"]]);
  const recap = { id: "r", role: "recap", primitive: "recap", points: ["p"], drawing: { from: "d", parts: [{ id: "e", shapes: [rect] }], arrows: [["e", "c"]] }, beats: [{ narration: "z" }] } as const;
  assert.deepEqual(drawingOf([drawn, recap] as any, recap as any).arrows, [["a", "b"], ["c", "a"], ["e", "c"]]);
});

test("growth (T21b): a scale holds like any move, grows from the pivot or box centre, and carries labels and reuse", () => {
  const beats = [{ narration: "a", move: { dough: { scale: 1.5 } } }, { narration: "b", move: { dough: { x: 10 } } }] as any;
  assert.deepEqual(posesAt(beats, 1).dough, { x: 10, y: 0, rotate: 0, scale: 1.5 });
  const dough = { id: "dough", shapes: [{ shape: "rect", x: 100, y: 100, width: 200, height: 100 }] } as any;
  assert.deepEqual(partCentre(dough), [200, 150]);
  assert.deepEqual(partCentre({ ...dough, pivot: [0, 0] }), [0, 0]);
  assert.equal(partTransform({ x: 0, y: 0, rotate: 0, scale: 2 }, undefined, [200, 150]), "translate(0 0) translate(200 150) scale(2) translate(-200 -150)");
  assert.equal(partTransform({ x: 0, y: 0, rotate: 0, scale: 1 }, undefined, [200, 150]), "translate(0 0)", "no scale, no extra transform");
  // A label 100px below the centre ends up 200px below it at scale 2, then moves with the part.
  assert.deepEqual(placed({ x: 10, y: 0, rotate: 0, scale: 2 }, [200, 150], [200, 250]), [210, 350]);
  assert.deepEqual(addPoses({ x: 1, y: 2, rotate: 0, scale: 2 }, { x: 1, y: 0, rotate: 0, scale: 1.5 }), { x: 2, y: 2, rotate: 0, scale: 3 });
  assert.deepEqual(addPoses({ x: 1, y: 2, rotate: 0 }, { x: 1, y: 0, rotate: 0 }), { x: 2, y: 2, rotate: 0 }, "unscaled poses stay unscaled");
});

test("timeline (T21c): the marker holds the latest beat's mark, and a reused drawing keeps where it ended", () => {
  const marks = ["1440", "1470", "1500"];
  const beats = [{ narration: "a" }, { narration: "b", time: "1470" }, { narration: "c" }, { narration: "d", time: "1500" }] as any;
  assert.deepEqual([0, 1, 2, 3].map((i) => markAt(beats, i, marks)), [0, 1, 1, 2]);
  assert.equal(markAt(beats, -1, marks, 1), 1, "before any beat, the start mark");
  const drawn = { id: "spread", primitive: "illustration", role: "demonstration", timeline: marks, beats, parts: [{ id: "a", shapes: [{ shape: "circle", cx: 0, cy: 0, r: 1 }] }] };
  const recap = { id: "recap", primitive: "recap", role: "integration", points: ["x"], drawing: { from: "spread" }, beats: [{ narration: "e" }] };
  const reused = drawingOf([drawn, recap] as any, recap as any);
  assert.deepEqual([reused.timeline, reused.mark], [marks, 2]);
});

test("placeLabels (ADR 0010): a clear hint is kept, a blocked one moves to the nearest clear slot, and nothing clear is reported", () => {
  const area = { x: 0, y: 0, width: 1600, height: 880 };
  const box = { x: 500, y: 400, width: 100, height: 100 };
  const part = { id: "a", text: "Pump", box, boxes: [box], segments: [] };
  assert.deepEqual(placeLabels([{ ...part, hint: [550, 300] }], area).at.a, [550, 300], "clear hint kept exactly");
  // A hint whose pill would touch its own part's edge (64 px high, centred 34 px above the top) moves off it.
  const touching = placeLabels([{ ...part, hint: [550, 368] }], area).at.a;
  assert.ok(touching[1] + labelSize("Pump").height / 2 <= 400 - LABEL_CLEAR, `pill clears the part's top edge: ${touching}`);
  // Hint on a neighbour's edge: the nearest clear slot to the hint wins (above the part, where the author aimed).
  const wall = { id: "w", boxes: [{ x: 560, y: 280, width: 300, height: 40 }], segments: [] };
  const moved = placeLabels([{ ...part, hint: [550, 300] }, wall], area);
  assert.deepEqual(moved.unplaced, []);
  assert.ok(moved.at.a[1] < 400 && moved.at.a[0] < 560, `moved above-left, near the hint: ${moved.at.a}`);
  // A label wholly inside a container is fine; across a line is not.
  // A label may sit inside a part that also holds its own part (a token in a box), never inside an unrelated one.
  const elsewhere = { id: "e", boxes: [{ x: 620, y: 380, width: 300, height: 200 }], segments: [] };
  const besides = placeLabels([{ ...part, hint: undefined }, elsewhere], area).at.a;
  assert.ok(!(besides[0] > 620 && besides[0] < 920 && besides[1] > 380 && besides[1] < 580), `not inside the unrelated part: ${besides}`);
  const cell = { id: "c", boxes: [{ x: 0, y: 0, width: 1600, height: 880 }], segments: [] };
  const line = { id: "l", boxes: [], segments: [[{ x: 400, y: 300 }, { x: 700, y: 300 }]] as any };
  const r = placeLabels([{ ...part, hint: [550, 300] }, cell, line], area);
  assert.notEqual(r.at.a[1], 300, "moved off the line");
  // A thin part poking out of the body it runs through (a vent in a cone): beside it, inside the body, not in an unrelated part.
  const cone = { id: "cone", boxes: [{ x: 300, y: 200, width: 1000, height: 400 }], segments: [] };
  const plume = { id: "plume", boxes: [{ x: 600, y: 40, width: 400, height: 180 }], segments: [] };
  const chamber = { id: "chamber", boxes: [{ x: 500, y: 620, width: 600, height: 240 }], segments: [] };
  const ventBox = { x: 770, y: 214, width: 60, height: 480 };
  const vent = placeLabels([{ id: "v", text: "Vent", box: ventBox, boxes: [ventBox], segments: [] }, cone, plume, chamber], area);
  assert.deepEqual(vent.unplaced, []);
  assert.ok(vent.at.v[1] > 220 && vent.at.v[1] < 600, `beside the vent, inside the cone: ${vent.at.v}`);
  // Boxed in on all sides: keeps its hint and is reported.
  const tiny = { x: 0, y: 0, width: 200, height: 70 };
  const stuck = placeLabels([{ id: "a", text: "A very long label", hint: [100, 35], box: { x: 90, y: 30, width: 10, height: 10 }, boxes: [], segments: [] }], tiny);
  assert.deepEqual(stuck, { at: { a: [100, 35] }, unplaced: ["a"], loose: [] });
  // Two labels never overlap: the second moves.
  const two = placeLabels([{ ...part, hint: [550, 300] }, { id: "b", text: "Pump", hint: [560, 300], box, boxes: [], segments: [] }], area);
  assert.notDeepEqual(two.at.b, [560, 300]);
});

test("placeLabels (ADR 0014): a label takes a slot nearer its own part than any other, and shrinks with its part", () => {
  const area = { x: 0, y: 0, width: 1600, height: 880 };
  // A small envelope with a bigger box right under it: below would sit nearer the box, so the label goes elsewhere.
  const env = { x: 700, y: 400, width: 60, height: 40 };
  const bytes = { x: 600, y: 516, width: 300, height: 80 };
  const r = placeLabels([{ id: "s", text: "Signature", box: env, boxes: [env], segments: [] }, { id: "b", box: bytes, boxes: [bytes], segments: [] }], area);
  assert.ok(r.at.s[1] <= 420, `not below, by the bytes box: ${r.at.s}`);
  assert.equal(labelScale(0.7), 0.7);
  assert.equal(labelScale(2), 1, "a label never grows past its size");
  assert.equal(labelScale(0.3), 0.7, "nor shrinks past 70%");
  assert.ok(labelSize("Key", 0.7).width < labelSize("Key").width);
});

test("labelPlan: labels sit in drawn coordinates, follow moves, and keep last beat's slot while it stays clear", () => {
  const rect = (x: number) => ({ shape: "rect", x, y: 400, width: 100, height: 100 });
  const parts = [{ id: "a", label: "A", labelAt: [50, 560], shapes: [rect(0)] }, { id: "b", label: "B", labelAt: [450, 560], shapes: [rect(400)] }] as any;
  const beats = [{ narration: "x" }, { narration: "y", move: { a: { x: 200 } } }] as any;
  const { at, unplaced } = labelPlan(parts, beats);
  assert.deepEqual(unplaced, []);
  const below = [50, 500 + 12 + labelSize("A").height / 2];
  assert.deepEqual(at[0].a, below, "beside its part, on the scene's side");
  assert.deepEqual(at[1].a, below, "drawn coordinates: the label rides with the move");
  // b's label moves into a's path: b gets nudged once a arrives, a keeps its slot.
  const crowd = [{ narration: "x" }, { narration: "y", move: { a: { x: 400 } } }] as any;
  const next = labelPlan(parts, crowd);
  assert.deepEqual(next.at[1].a, below);
  assert.notDeepEqual(next.at[1].b, [450, below[1]], "b's label gives way to a's, which now sits on it");
  assert.deepEqual(next.unplaced, []);
});

test("labelPlan: a scene's labels share one side, and don't change sides as parts arrive (T56)", () => {
  const box = (x: number, y = 400) => ({ shape: "rect", x, y, width: 150, height: 100 });
  const part = (id: string, x: number, labelAt?: [number, number]) => ({ id, label: id, labelAt, shapes: [box(x)] });
  const side = (at: [number, number]) => (at[1] > 500 ? "below" : at[1] < 400 ? "above" : "beside");
  const parts = [part("one", 100), part("two", 500, [575, 360]), part("three", 900)] as any;
  const still = labelPlan(parts, [{ narration: "x" }] as any).at[0];
  assert.deepEqual(Object.values(still).map(side), ["below", "below", "below"], "a hint outside its part doesn't pull one label to another side");
  // A box arrives under "one" on the second beat: every label is above from the start.
  const crowded = [...parts, { id: "pod", shapes: [box(100, 520)] }] as any;
  const { at } = labelPlan(crowded, [{ narration: "x", show: ["one"] }, { narration: "y", show: ["pod"] }] as any);
  for (const beat of at) assert.deepEqual(["one", "two", "three"].map((id) => side(beat[id])), ["above", "above", "above"]);
  // A free-standing label inside a box belongs to that box, so it isn't reported as having no place.
  const caption = [{ id: "host", shapes: [{ shape: "rect", x: 0, y: 0, width: 800, height: 600 }] }, { id: "port", label: "port", labelAt: [400, 300], shapes: [] }] as any;
  assert.deepEqual(labelPlan(caption, [{ narration: "x" }] as any).unplaced, []);
  // A label hinted inside its part stays there.
  assert.deepEqual(labelPlan([part("in", 100, [175, 450])] as any, [{ narration: "x" }] as any).at[0].in, [175, 450]);
});

test("labelPlan: a label too wide for the gap its line crosses goes on two lines beside that line, not below the boxes (T75)", () => {
  const box = (id: string, x: number) => ({ id, label: id, labelAt: [x + 160, 365], shapes: [{ shape: "rect", x, y: 280, width: 320, height: 170 }] });
  const line = (x2: number) => ({ id: "net", label: "app network", labelAt: [610, 500], shapes: [{ shape: "line", x1: 500, y1: 365, x2, y2: 365 }] });
  const tight = labelPlan([box("web", 180), box("db", 720), line(720)] as any, [{ narration: "x" }] as any);
  assert.equal(tight.text.net, "app\nnetwork");
  assert.deepEqual([tight.loose, tight.unplaced], [[], []]);
  const [x, y] = tight.at[0].net;
  const { width, height } = labelSize("app\nnetwork");
  assert.ok(Math.abs(y - 365) - height / 2 < Math.min(x - width / 2 - 500, 720 - x - width / 2), "nearer the line than either box");
  const glowing = labelPlan([box("web", 180), box("db", 720), line(720)] as any, [{ narration: "x" }, { narration: "y", highlight: "db" }] as any);
  assert.deepEqual([glowing.text.net, glowing.unplaced, glowing.loose], ["app\nnetwork", [], []], "still beside the line with a glow in the gap");
  assert.deepEqual(glowing.at[0].net, glowing.at[1].net, "and it doesn't jump when the glow comes on");
  const roomy = labelPlan([box("web", 180), box("db", 900), line(900)] as any, [{ narration: "x" }] as any);
  assert.deepEqual(roomy.text, {}, "room for one line: left on one line");
  const oneWord = labelPlan([box("web", 180), box("db", 720), { ...line(720), label: "supernetworking" }] as any, [{ narration: "x" }] as any);
  assert.deepEqual(oneWord.loose, [{ beat: 0, id: "net" }], "a single word can't wrap, so it's reported");
});

test("labelPlan: an arrow blocks labels only where it's drawn, edge to edge (T35)", () => {
  // Two wide boxes side by side; a label hinted inside each, on the centre line the arrow used to be measured along.
  const box = (x: number) => ({ shape: "rect", x, y: 300, width: 500, height: 200 });
  const parts = [{ id: "a", label: "Prompt", labelAt: [250, 400], shapes: [box(0)] }, { id: "b", label: "Reply", labelAt: [950, 400], shapes: [box(700)] }] as any;
  const { at } = labelPlan(parts, [{ narration: "x" }] as any, {}, [], [["a", "b"]]);
  assert.deepEqual(at[0].a, [250, 400], "the drawn arrow starts at a's edge, so a's label stays in its box");
  assert.deepEqual(at[0].b, [950, 400]);
  assert.equal(arrowSpan({ x: 0, y: 0, width: 100, height: 100 }, { x: 110, y: 0, width: 100, height: 100 }), undefined, "too close to draw");
  const span = arrowSpan({ x: 0, y: 300, width: 500, height: 200 }, { x: 700, y: 300, width: 500, height: 200 })!;
  assert.deepEqual([span.x1, span.x2, span.y1], [512, 688, 400]);
});

test("labelPlan: a highlight walking along a row doesn't bump a still label off its slot and back (T37)", () => {
  const box = (x: number) => ({ shape: "rect", x, y: 400, width: 150, height: 100 });
  const parts = [
    { id: "a", shapes: [box(0)] }, { id: "b", shapes: [box(300)] }, { id: "c", shapes: [box(600)] },
    { id: "ids", label: "Token IDs", labelAt: [375, 545], shapes: [] },
  ] as any;
  const beats = ["a", "b", "c", "a"].map((highlight) => ({ narration: "x", highlight })) as any;
  const { at } = labelPlan(parts, beats);
  const slots = new Set(at.map((beat) => JSON.stringify(beat.ids)));
  assert.equal(slots.size, 1, `one slot for the whole run: ${[...slots]}`);
});

test("placeLabels: a label never lands on an icon, art or kit thing unless the author's hint puts it there", () => {
  const area = { x: 0, y: 0, width: 1600, height: 880 };
  const rays = { id: "rays", text: "Sunlight", box: { x: 240, y: 380, width: 140, height: 120 }, boxes: [], segments: [] };
  const sun = { id: "sun", boxes: [], pictures: [{ x: 0, y: 300, width: 230, height: 280 }], segments: [] };
  const { at } = placeLabels([{ ...rays, hint: undefined }, sun], area);
  assert.ok(at.rays[0] - textWidth("Sunlight", 40) / 2 - 16 >= 226, `kept off the sun: ${at.rays}`);
  // An author's hint wholly inside a picture (a label on a laptop screen) is kept; one across its edge is moved.
  assert.deepEqual(placeLabels([{ ...rays, hint: [115, 440] }, sun], area).at.rays, [115, 440]);
  assert.notDeepEqual(placeLabels([{ ...rays, hint: [215, 440] }, sun], area).at.rays, [215, 440]);
});

test("shapeSegments: a quadratic path is sampled along its curve, not through its control point", () => {
  const segs = shapeSegments({ shape: "path", d: "M 0,0 Q 100,100 200,0" } as any);
  assert.equal(segs.length, 8);
  const mid = segs[3][1]; // t = 0.5: (100, 50), half way to the control point
  assert.deepEqual([mid.x, mid.y], [100, 50]);
});

test("runAt: a running line holds until changed, steps included, and null clears it (T26c)", () => {
  const beats = expandSteps([
    { narration: "a", durationInSeconds: 3, run: { code: 1 } },
    { narration: "b", durationInSeconds: 3 },
    { narration: "c", durationInSeconds: 3, steps: [{ run: { code: 4 } }] },
    { narration: "d", durationInSeconds: 3, run: { code: null } },
  ]);
  assert.deepEqual([-1, 0, 1, 2, 3, 4].map((i) => runAt(beats, i).code?.[0] ?? null), [null, 1, 1, 1, 4, null]);
  assert.deepEqual(runAt([{ narration: "e", run: { code: [4, 7] } }], 0).code, [4, 7]);
});

test("expandSteps: a step's highlight lights from that step and holds for later steps (T27a)", () => {
  const beat: Beat = { narration: "x", durationInSeconds: 3, highlight: "card", steps: [{ move: { card: { x: 100 } } }, { highlight: "box" }, { move: { card: { y: 10 } } }] };
  assert.deepEqual(expandSteps([beat]).map((b) => b.highlight), ["card", "card", "box", "box"]);
});

test("opacity on a move holds like any move, and reused drawings keep it (T27b)", () => {
  const beats: Beat[] = [{ narration: "a", move: { word: { opacity: 0.5 } } }, { narration: "b", move: { word: { x: 10 } } }];
  assert.deepEqual(posesAt(beats, 1).word, { x: 10, y: 0, rotate: 0, opacity: 0.5 });
  assert.equal(addPoses({ x: 0, y: 0, rotate: 0, opacity: 0.5 }, { x: 0, y: 0, rotate: 0, opacity: 0.5 }).opacity, 0.25);
  assert.equal(addPoses({ x: 0, y: 0, rotate: 0 }, { x: 0, y: 0, rotate: 0 }).opacity, undefined, "no opacity until a move sets one");
  const rect = { shape: "rect", x: 0, y: 0, width: 10, height: 10 } as const;
  const drawn = { id: "d", role: "demonstration", primitive: "illustration", parts: [{ id: "word", shapes: [rect] }], beats } as const;
  const recap = { id: "r", role: "integration", primitive: "recap", points: ["p"], drawing: { from: "d" }, beats: [{ narration: "z" }] } as const;
  assert.equal(drawingOf([drawn, recap] as any, recap as any).base.word.opacity, 0.5);
});

test("schematic: an illustration's sketch flag carries into scenes that reuse its drawing (T27c)", () => {
  const rect = { shape: "rect", x: 0, y: 0, width: 10, height: 10 } as const;
  const drawn = { id: "d", role: "demonstration", primitive: "illustration", schematic: true, parts: [{ id: "a", shapes: [rect] }], beats: [{ narration: "x" }] } as const;
  const recap = { id: "r", role: "integration", primitive: "recap", points: ["p"], drawing: { from: "d" }, beats: [{ narration: "z" }] } as const;
  assert.equal(drawingOf([drawn] as any, drawn as any).schematic, true);
  assert.equal(drawingOf([drawn, recap] as any, recap as any).schematic, true);
});

test("a reused drawing fits its own box under the text band, not the whole canvas (T29)", () => {
  const room = { x: 160, y: 350, width: 1600, height: 625 };
  const icon = (x: number, y: number) => [{ shape: "icon" as const, name: "lightning", x, y, size: 200 }];
  const parts = [{ id: "a", shapes: icon(0, 0) }, { id: "b", shapes: icon(400, 0) }, { id: "gone", shapes: icon(1400, 800) }];
  // The hidden part and a faded one stay out; a move shifts its part.
  const box = drawingBox(parts, { b: { x: 100, y: 0 } }, ["gone"], () => undefined)!;
  assert.equal(box.x, 0);
  assert.equal(box.width, 700);
  assert.equal(box.y, 0);
  // Placed labels count where they landed, a free-standing one included.
  const withLabel = drawingBox(parts, { b: { x: 100, y: 0 } }, ["gone"], () => undefined, [{ x: 50, y: 820, width: 300, height: 60 }])!;
  assert.equal(withLabel.y + withLabel.height, 880);
  assert.equal(drawingBox(parts, { a: { x: 0, y: 0, opacity: 0 }, b: { x: 0, y: 0, opacity: 0 } }, ["gone"], () => undefined), undefined);
  // A small drawing keeps its own size (never enlarged), centred in the room.
  const small = fitDrawing({ x: 0, y: 0, width: 700, height: 300 }, room);
  assert.equal(small.scale, 1);
  assert.equal(small.dx + 160 + 350, 160 + 1600 / 2);
  // A drawing that fills the canvas shrinks exactly as much as the room needs, and its box lands inside the room.
  const whole = fitDrawing({ x: 0, y: 0, width: 1600, height: 880 }, room);
  assert.equal(whole.scale, 625 / 880);
  const top = whole.dy + 100 * whole.scale;
  assert.ok(top >= room.y - 1e-9 && top + 880 * whole.scale <= room.y + room.height + 1e-9);
});

test("a reused drawing carries over from the scene before only when that scene showed it (T31)", () => {
  const beats = [{ narration: "x", seconds: 1 }];
  const pic = (id: string) => ({ id, role: "explanation", primitive: "illustration", beats, parts: [{ id: `${id}-p`, label: "P", shapes: [] }] });
  const ask = (id: string, from: string) => ({ id, role: "application", primitive: "prompt", question: "Q?", beats, drawing: { from } });
  const scenes = [pic("a"), ask("p1", "a"), pic("b"), ask("p2", "a"), ask("p3", "a"), ask("p4", "b")] as any[];
  const after = (id: string) => continues(scenes, scenes.find((s) => s.id === id))?.id;
  assert.equal(after("p1"), "a", "straight after its illustration");
  assert.equal(after("p2"), undefined, "another picture came between");
  assert.equal(after("p3"), "p2", "the scene before reused the same drawing");
  assert.equal(after("p4"), undefined, "the scene before reused a different one");
  assert.equal(after("a"), undefined, "an illustration always enters");
});

test("dimBeats (T40): a highlight fades the rest only on a busy screen, and a caption never does", () => {
  const box = (id: string, x: number) => ({ id, label: id, shapes: [{ shape: "rect", x, y: 100, width: 100, height: 80 + x / 10 }] });
  const caption = { id: "cap", label: "The response", labelAt: [500, 400], shapes: [] };
  const five = [box("a", 0), box("b", 200), box("c", 400), box("d", 600), box("e", 800)];
  const beats = [{ narration: "a", highlight: "a" }, { narration: "the response", highlight: "cap" }, { narration: "x" }] as any;
  assert.deepEqual(dimBeats([...five, caption] as any, beats), [true, false, false], "5 labelled parts: busy; a caption or no highlight dims nothing");
  assert.deepEqual(dimBeats([...five.slice(0, 4), caption] as any, beats), [false, false, false], "4 labelled parts: the halo is enough");
  assert.deepEqual(dimBeats([...five, caption] as any, [{ narration: "a", highlight: ["cap", "a"] }] as any), [true], "a caption lit with a drawn part (T57) still dims the rest");
  // A part not yet shown doesn't count toward busy.
  assert.deepEqual(dimBeats([...five, caption] as any, [{ narration: "a", highlight: "a" }, { narration: "e", show: ["e"], highlight: "e" }] as any), [false, true]);
});

test("expandSteps: with one step per later sentence, each step lands as its sentence starts (T67)", () => {
  // 10 characters, then 30: the second sentence starts a quarter of the way in, not halfway.
  const beat: Beat = { narration: "Ten chars. This one has thirty characters", durationInSeconds: 4, steps: [{ show: ["b"] }] };
  const [first, second] = expandSteps([beat]).map(beatFrames);
  assert.equal(first, Math.floor(sentencesOf(beat)[1].start * 30));
  assert.ok(first < 32 && first + second === beatFrames(beat));
  const three = { ...beat, steps: [{}, { show: ["b"] }] };
  assert.deepEqual(expandSteps([three]).map(beatFrames), [40, 40, 40], "otherwise the steps split the beat evenly");
});

// Terminal and editor frames (claude/specs/video-code-frames.md, T76).
const entry = (id: string, text: string) => ({ id, shapes: [{ shape: "text", in: "term", text }] });
const terminal = { id: "term", shapes: [{ shape: "terminal", x: 20, y: 60, width: 820, rows: 4 }] };
const history = [terminal, entry("run", "$ docker run x"), entry("out", "one\ntwo"), entry("ps", "$ docker ps")] as any;

test("terminal: entries stack in the order they're shown, slide out at the top when full, and close up when hidden", () => {
  const beats = [{ narration: "a", show: ["ps"] }, { narration: "b", show: ["run"] }, { narration: "c", show: ["out"] }, { narration: "d", hide: ["run"] }, { narration: "e", show: ["run"] }] as any;
  assert.deepEqual(entryOrder(history, beats, "term", -1), []);
  assert.deepEqual(entryOrder(history, beats, "term", 2), ["ps", "run", "out"], "order shown, not the parts' order");
  assert.deepEqual(entryRows(history, ["ps", "run", "out"], 4), { ps: 0, run: 1, out: 2 });
  assert.deepEqual(entryRows(history, ["ps", "run", "out"], 3), { ps: -1, run: 0, out: 1 }, "the last row always shows");
  assert.deepEqual(entryOrder(history, beats, "term", 3), ["ps", "out"]);
  assert.deepEqual(entryOrder(history, beats, "term", 4), ["ps", "out", "run"], "shown again, it's typed again");
});

test("terminal: a later scene that reuses the drawing gets the history in the order it ended", () => {
  const first = { id: "a", role: "demonstration", primitive: "illustration", parts: history, beats: [{ narration: "a", show: ["ps"] }, { narration: "b", show: ["run", "out"] }] };
  const next = { id: "b", role: "application", primitive: "prompt", question: "q", answer: "a", beats: [{ narration: "c" }], drawing: { from: "a", parts: [entry("more", "$ ls")] } };
  const d = drawingOf([first, next] as any, next as any);
  assert.deepEqual(entryOrder(d.parts, next.beats as any, "term", 0, d.hidden), ["ps", "run", "out", "more"]);
  assert.equal(tileBox(entry("x", "$ ls").shapes as any, () => undefined), undefined, "an entry has no box of its own: the terminal does");
});

test("terminal: a command split over entries stays a command, and a mark is found by line and column (T78, T79)", () => {
  const split = [terminal, entry("run", "$ docker run \\"), entry("flag", "  -d \\"), entry("image", "  nginx"), entry("out", "c122")] as any;
  const kinds = Object.values(historyLines(split, ["run", "flag", "image", "out"])).flat().map((l) => l.kind);
  assert.deepEqual(kinds, ["command", "more", "more", "output"]);
  assert.deepEqual(markSpots("$ docker run \\\n  -p 8080:80 nginx", { publish: "-p 8080:80" }), [{ id: "publish", row: 1, column: 2, length: 10 }]);
  const crowd = "abcde".split("").map((id) => ({ id, label: id, shapes: [{ shape: "rect", x: 0, y: 0, width: 9, height: 9 }] }));
  const marked = { id: "run", shapes: [{ shape: "text", in: "term", text: "$ ls -a", marks: { all: "-a" } }] };
  assert.deepEqual(dimBeats([...crowd, terminal, marked] as any, [{ narration: "x", highlight: "all" }] as any), [true], "a lit mark fades the rest, as its entry would");
});

test("text shape: an editor frame adds a tab bar above the code; without one, nothing moves", () => {
  const s = { x: 10, y: 20, text: "services:\n  web:", size: 30 };
  const [plain, editor] = [textBlock(s), textBlock({ ...s, file: "compose.yaml" })];
  assert.deepEqual([plain.top, plain.bar], [20 + plain.pad, 0]);
  assert.equal(editor.height - plain.height, editor.bar);
  assert.equal(editor.top, 20 + editor.bar + editor.pad);
  assert.ok(editor.width >= editor.tab, "a short file is as wide as its tab");
  assert.equal(textBlock({ ...s, lang: "yaml" }).title, "YAML");
});

test("a drawing's text box is coloured only when its language is known (T80)", () => {
  for (const line of ["Hello from Docker!", "/var/lib"]) assert.deepEqual(panelTokens(line), [[{ text: line, kind: "plain" }]]);
  assert.deepEqual(panelTokens("a = 1\nfrom x import y", "python")[1][0], { text: "from", kind: "keyword" });
});
