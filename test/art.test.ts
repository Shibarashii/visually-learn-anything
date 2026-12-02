import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { clean, layer, paintOf, pathPoints, transformOf, writeArt, type Credit } from "../scripts/art.ts";
import { sourcesMarkdown } from "../scripts/sources.ts";
import { validate } from "../scripts/validate.ts";
import { Storyboard } from "../renderer/src/storyboard.ts";

const hostile = `<?xml version="1.0"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="24" height="12" onload="alert(1)">
  <style>.a { fill: #ffd27f; stroke: url(http://evil.example/x) }</style>
  <script>alert(1)</script>
  <foreignObject><div>hi</div></foreignObject>
  <image href="http://evil.example/a.png"/>
  <a href="http://evil.example"><path d="M0 0L1 1"/></a>
  <use xlink:href="http://evil.example/s.svg#x"/>
  <use href="#dot"/>
  <path id="dot" class="a" d="M1 1L2 2" onclick="x()" style="opacity: .5; stroke: url(https://evil.example/g)"/>
</svg>`;

test("art: clean keeps the drawing and drops anything that runs, links out or needs <style>", () => {
  const out = clean(hostile);
  for (const bad of ["script", "foreignObject", "<image", "<a", "evil", "onload", "onclick", "<style", "class="]) assert.ok(!out.includes(bad), `${bad} survived: ${out}`);
  assert.match(out, /viewBox="[^"]+"/);
  assert.ok(!/ width=|height=/.test(out), "the root's size is left to the renderer");
  assert.match(out, /<use href="#dot"/);
  assert.match(out, /<path id="dot" d="M1 1L2 2" fill="#ffd27f" opacity=".5"/);
});

test("art: a drawing with text in it is refused, not stripped", () => {
  assert.throws(() => clean(`<svg viewBox="0 0 10 10"><text>IgG</text><path d="M0 0"/></svg>`), /text/);
  assert.throws(() => clean(`<svg><path d="M0 0"/></svg>`), /viewBox/);
  assert.throws(() => clean(`<svg viewBox="0 0 10 10"><image href="data:image/png;base64,AAAA"/></svg>`), /no vector shapes/);
});

test("art: colours sort into surface, tint and line by lightness, and each layer keeps only its own", () => {
  assert.equal(paintOf("#fff"), "surface");
  assert.equal(paintOf("rgb(255, 210, 127)"), "fill");
  assert.equal(paintOf("black"), "line");
  assert.equal(paintOf("none"), undefined);
  const svg = clean(`<svg viewBox="0 0 10 10"><path d="M0 0" fill="#ffd27f" stroke="#222"/><path d="M1 1"/><path d="M2 2" fill="currentColor"/></svg>`);
  const fill = layer(svg, "fill");
  assert.match(fill, /<path d="M0 0" fill="#ffffff" stroke="#000000"/);
  const line = layer(svg, "line");
  assert.match(line, /<svg[^>]*fill="#ffffff"/, "the default black fill is line");
  assert.match(line, /<path d="M2 2" fill="#ffffff"/, "currentColor is line");
});

const board = (detailed?: boolean) => {
  const b = JSON.parse(JSON.stringify(Storyboard.parse({
    lesson: { topic: "Antibodies", learner: { prior: "none", goal: "gist" }, objectives: ["x"], sources: [] },
    video: { scenes: [{ id: "s", role: "demonstration", primitive: "illustration", beats: [{ narration: "An antibody." }],
      parts: [{ id: "ab", shapes: [{ shape: "art", name: "antibody", x: 0, y: 0, size: 200, ...(detailed ? { detailed } : {}) }] }] }] },
  })));
  return b as Storyboard;
};
const credit: Credit = { title: "antibody (Pinhead)", author: "Quincy Morgan", licence: "CC0-1.0", url: "https://icon-sets.iconify.design/pinhead/antibody/" };

test("art: the validator checks an art shape's files and licence, and sources.md credits it", () => {
  const dir = mkdtempSync(join(tmpdir(), "vla-art-"));
  try {
    const artErrors = () => validate(board(), dir).filter((e) => e.startsWith("[art]"));
    assert.match(artErrors().join(), /missing art\/antibody.json/);
    writeArt(`<svg viewBox="0 0 10 10"><path d="M0 0"/></svg>`, credit, join(dir, "art"), "antibody");
    assert.deepEqual(artErrors(), []);
    assert.deepEqual(validate(board(true), dir).filter((e) => e.startsWith("[art]")), []);
    writeArt(`<svg viewBox="0 0 10 10"><path d="M0 0"/></svg>`, { ...credit, licence: "CC-BY-SA-4.0" }, join(dir, "art"), "antibody");
    assert.match(artErrors().join(), /licensed CC-BY-SA-4.0/);
    writeArt(`<svg viewBox="0 0 10 10"><path d="M0 0"/></svg>`, credit, join(dir, "art"), "antibody");
    assert.match(sourcesMarkdown(board(), dir), /## Art\n\n- \[antibody \(Pinhead\)\]\(https:\/\/icon-sets.iconify.design\/pinhead\/antibody\/\) by Quincy Morgan, CC0-1.0/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("art: names are kebab-case, so they can't reach outside art/", () => {
  for (const name of ["../x", "a/b", "A"]) {
    assert.ok(!Storyboard.safeParse({ ...board(), video: { scenes: [{ ...board().video.scenes[0], parts: [{ id: "p", shapes: [{ shape: "art", name, x: 0, y: 0, size: 1 }] }] }] } }).success, name);
  }
});

test("art: a saved drawing is trimmed to what it draws, through transforms, uses and arcs", () => {
  const box = (svg: string) => /viewBox="([^"]*)"/.exec(clean(svg))![1].split(" ").map(Number);
  // A 10×10 square in a 100×100 canvas, moved by a group: trimmed to it plus a 2% margin.
  assert.deepEqual(box(`<svg viewBox="0 0 100 100"><g transform="translate(40 50)"><rect width="10" height="10"/></g></svg>`), [39.8, 49.8, 10.4, 10.4]);
  // A symbol used twice, scaled, and an invisible hit area that doesn't count.
  const used = box(`<svg viewBox="0 0 100 100"><defs><symbol id="s"><circle cx="5" cy="5" r="5"/></symbol></defs>
    <use href="#s" x="10" y="10"/><use href="#s" transform="scale(2)" x="20" y="20"/><rect width="100" height="100" fill="none"/></svg>`);
  assert.deepEqual(used.map(Math.round), [9, 9, 52, 52]); // 10..60 plus the margin
  // Kept inside the original viewBox, which clipped it.
  assert.deepEqual(box(`<svg viewBox="0 0 10 10"><rect x="-5" y="-5" width="30" height="30"/></svg>`), [0, 0, 10, 10]);
  // A semicircle arc's box reaches its top (the whole ellipse, a little wide by design).
  const arc = pathPoints("M0 10 A10 10 0 0 1 20 10");
  assert.equal(Math.min(...arc.map((p) => p[1])), 0);
  assert.deepEqual(pathPoints("m1 1 2 2h3v-1z"), [[1, 1], [3, 3], [6, 3], [6, 2]]);
  assert.deepEqual(transformOf("rotate(90 5 5)").map((v) => Math.round(v)), [0, 1, -1, 0, 10, 0]);
});

test("art: restyled strokes are rescaled so the thickest is 6px at any size", () => {
  const svg = clean(`<svg viewBox="0 0 10 10"><g stroke="#000" stroke-width="2"><path d="M0 0L9 9"/><path d="M0 9L9 0" stroke-width="1"/></g><rect width="5" height="5"/></svg>`);
  const line = layer(svg, "line");
  assert.match(line, /<path d="M0 0L9 9" stroke-width="6" vector-effect="non-scaling-stroke"/);
  assert.match(line, /<path d="M0 9L9 0" stroke-width="3" vector-effect="non-scaling-stroke"/);
  assert.ok(!/<rect[^>]*vector-effect/.test(line), "unstroked shapes are left alone");
  assert.ok(!/vector-effect/.test(svg), "detailed art keeps its own strokes");
});
