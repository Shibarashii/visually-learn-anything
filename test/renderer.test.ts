// Pure renderer helpers: diagram layout, which beat is on screen, and colour contrast.
import assert from "node:assert/strict";
import { test } from "node:test";
import { LABEL_PADDING, SAFE_AREA, arrowBetween, codeFontSize, layoutFlow, type Box } from "../renderer/src/layout.ts";
import { SETTLE_FRAMES, settle } from "../renderer/src/motion.ts";
import { tokenize } from "../renderer/src/syntax.ts";
import { beatAt, beatFrames } from "../renderer/src/storyboard.ts";
import { theme } from "../renderer/src/theme.ts";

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
  const labels = ["Tokenize the input", "Embed tokens", "Retrieve passages", "Rerank candidates", "Build the prompt", "Generate answer", "Cite sources"];
  const nodes = labels.map((label, i) => ({ id: `n${i}`, label }));
  const { boxes, fontSize } = layoutFlow(nodes, nodes.slice(1).map((n, i) => [nodes[i].id, n.id] as [string, string]));
  // Bold sans-serif runs about 0.55em per character; 0.6em leaves a margin.
  const widest = Math.max(...labels.flatMap((l) => l.split(" ")).map((w) => w.length)) * 0.6 * fontSize;
  assert.ok(widest <= boxes.n0.width - 2 * LABEL_PADDING, `${widest}px word in a ${boxes.n0.width}px box`);
  assert.ok(fontSize >= 28, `font size ${fontSize}px`);
});

test("an arrow runs from the source's edge to the target's edge, not centre to centre", () => {
  const from: Box = { x: 0, y: 0, width: 100, height: 50 };
  const to: Box = { x: 300, y: 0, width: 100, height: 50 };
  assert.deepEqual(arrowBetween(from, to), { x1: 100, y1: 25, x2: 300, y2: 25 });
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
