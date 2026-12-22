import { PROGRESS_SCRIPT, THEME_SCRIPT } from "../scripts/page.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { drawnStoryboard, inlineRuns, readingMinutes, readingWords, type Reading } from "../renderer/src/reading.ts";
import { Storyboard } from "../renderer/src/storyboard.ts";
import { figureKey, readingHtml } from "../scripts/reading.ts";
import { check } from "../scripts/validate-reading.ts";

// The committed RAG reading is the valid fixture; each test breaks exactly one rule. Figures point at the
// storyboard beside it, so the checks run with that folder as the reading's folder.
const DIR = "examples/rag";
const example = (): any => JSON.parse(readFileSync(`${DIR}/reading.json`, "utf8"));
const broken = (change: (r: any) => void) => {
  const r = example();
  change(r);
  return check(r, DIR);
};
const fails = (errors: string[], tag: string, text: string) =>
  assert.ok(errors.some((e) => e.startsWith(`[${tag}]`) && e.includes(text)), `expected [${tag}] …${text}… in:\n${errors.join("\n")}`);
const blocksOf = (r: any) => r.sections.flatMap((s: any) => s.blocks);
const dropBlocks = (r: any, kind: string) => r.sections.forEach((s: any) => (s.blocks = s.blocks.filter((b: any) => !(kind in b))));

test("the committed RAG reading is valid", () => {
  assert.deepEqual(check(example(), DIR), []);
});

test("validator: ids, sources and alignment", () => {
  fails(broken((r) => { r.objectives[0].id = "Explain_Grounding"; }), "id", "isn't kebab-case");
  fails(broken((r) => { r.sources[1].id = "lewis-2020"; }), "id", "used twice");
  fails(broken((r) => { r.sources[0].url = "http://arxiv.org/abs/2005.11401"; }), "source", "https://");
  fails(broken((r) => { r.sections[0].blocks[0].sources = ["nope"]; }), "source", 'unknown source "nope"');
  fails(broken((r) => { r.sections[0].objectives = ["nope"]; }), "alignment", 'unknown objective "nope"');
  fails(broken((r) => { r.sections.forEach((s: any) => (s.objectives = ["explain-grounding"])); }), "alignment", 'objective "describe-embedding" has no section');
});

test("validator: inline markup is only code and bold", () => {
  fails(broken((r) => { r.sections[0].blocks[0].text += " An `unclosed mark."; }), "markup", "unclosed");
  fails(broken((r) => { r.sections[0].blocks[0].text += " See [this](https://example.com)."; }), "markup", "Markdown link");
  fails(broken((r) => { r.sections[0].blocks[0].text += " <em>no</em>"; }), "markup", "HTML tag");
  assert.deepEqual(inlineRuns("a `b` **c** d").runs.map((x) => x.kind), ["plain", "code", "plain", "bold", "plain"]);
});

test("validator: a worked example, two checks and a figure", () => {
  fails(broken((r) => dropBlocks(r, "example")), "example", "worked example");
  fails(broken((r) => { let kept = false; r.sections.forEach((s: any) => (s.blocks = s.blocks.filter((b: any) => !("check" in b) || (!kept && (kept = true))))); }), "check", "at least 2");
  fails(broken((r) => dropBlocks(r, "figure")), "figure", "at least one figure");
});

test("validator: figures need alt text and a real storyboard scene", () => {
  fails(broken((r) => { blocksOf(r).find((b: any) => "figure" in b).alt = ""; }), "schema", "alt");
  fails(broken((r) => { blocksOf(r).find((b: any) => "figure" in b).figure.scene = "nope"; }), "figure", 'no scene "nope"');
  fails(broken((r) => { blocksOf(r).find((b: any) => "figure" in b).figure.storyboard = "missing.json"; }), "figure", "doesn't exist");
});

// The RAG reading has one drawn figure (reading.md, Open Question 5); these break it.
const drawn = (r: any) => blocksOf(r).find((b: any) => "figure" in b && "parts" in b.figure);

test("validator: a drawn figure gets the storyboard's drawing rules, reported at its block", () => {
  fails(broken((r) => { drawn(r).figure.arrange = [{ parts: ["nope"], as: "row" }]; }), "figure", "block 3");
  fails(broken((r) => { drawn(r).figure.parts[1].shapes.push({ shape: "icon", name: "not-an-icon", x: 0, y: 0, size: 40 }); }), "figure", "not-an-icon");
  fails(broken((r) => { drawn(r).figure.storyboard = "storyboard.json"; }), "schema", "figure");
  // Three labelled parts at once would break the video's reveal pacing; a still has no narration to pace.
  assert.ok(drawn(example()).figure.parts.filter((p: any) => p.label).length >= 3);
});

test("drawn figures become one unlit single-beat illustration scene each", () => {
  const board = Storyboard.parse(drawnStoryboard(example()));
  assert.deepEqual(board.video.scenes.map((s) => [s.id, s.primitive, s.beats.length, s.beats[0].highlight]), [["figure-1", "illustration", 1, undefined]]);
});

test("figure keys tell a lit scene from an unlit one, and drawings apart by contents", () => {
  const scene = { storyboard: "storyboard.json", scene: "answer" };
  assert.notEqual(figureKey(scene), figureKey({ ...scene, highlight: true }));
  const d = drawn(example()).figure;
  assert.equal(figureKey(d), figureKey(structuredClone(d)));
  assert.notEqual(figureKey(d), figureKey({ ...d, parts: d.parts.slice(1) }));
});

test("validator: key terms for novices only", () => {
  fails(broken((r) => { delete r.terms; }), "terms", "novice");
  fails(broken((r) => { r.learner.prior = "expert"; }), "terms", "expert");
  assert.ok(!broken((r) => { r.learner.prior = "some"; }).some((e) => e.startsWith("[terms]")), "terms are optional for some prior knowledge");
});

test("validator: length limits", () => {
  fails(broken((r) => { r.sections[0].blocks.push({ text: "word ".repeat(300).trim() }); }), "length", "at most 350");
  fails(broken((r) => { r.sections = r.sections.slice(2); r.sections[0].objectives = ["explain-grounding", "describe-embedding"]; }), "length", "a reading has 600–1800");
  const long = broken((r) => { for (let i = 0; i < 4; i++) r.sections.push({ heading: "More", objectives: ["explain-grounding"], blocks: [{ text: "word ".repeat(300).trim() }] }); });
  fails(long, "length", "a reading has 600–1800");
  assert.ok(!long.some((e) => e.includes("at most 350")), "each added section is within its own limit");
});

test("a block is exactly one kind", () => {
  fails(broken((r) => { r.sections[0].blocks[0].code = "x = 1"; }), "schema", "sections");
});

const html = (r: Reading = example()) => {
  const figures = new Map(blocksOf(r).filter((b: any) => "figure" in b).map((b: any) => [figureKey(b.figure), "data:image/png;base64,AAAA"]));
  return readingHtml(r, figures as Map<string, string>);
};

test("the page has no script and loads nothing from outside", () => {
  const page = html();
  assert.doesNotMatch(page.replace(`<script>${THEME_SCRIPT}</script>`, "").replace(`<script>${PROGRESS_SCRIPT}</script>`, ""), /<script/i, "no script but the theme and progress scripts");
  assert.match(page, /content="default-src 'none'; style-src 'sha256-[^']+'; font-src data:; script-src 'sha256-[^']+' 'sha256-[^']+'; img-src data:;/);
  for (const [, url] of page.matchAll(/\ssrc="([^"]*)"/g)) assert.ok(url.startsWith("data:image/png;base64,"), url);
  for (const [, url] of page.matchAll(/\shref="([^"]*)"/g)) assert.ok(url.startsWith("#") || url.startsWith("https://") || url === "video.mp4", url);
  for (const [, alt] of page.matchAll(/<img[^>]*\salt="([^"]*)"/g)) assert.ok(alt.length > 0);
});

test("text is escaped, and only code and bold become markup", () => {
  const r = example();
  r.sections[0].blocks[0].text = "a <b>tag</b> & `x < y` and **bold** \"quoted\"";
  const page = html(r);
  assert.match(page, /<p>a &lt;b&gt;tag&lt;\/b&gt; &amp; <code>x &lt; y<\/code> and <strong>bold<\/strong> &quot;quoted&quot;/);
});

test("reading time is words ÷ 238, rounded up", () => {
  const r = example();
  assert.equal(readingMinutes(r), Math.ceil(readingWords(r) / 238));
  assert.match(html(r), new RegExp(`About ${readingMinutes(r)} minutes to read`));
});

test("sources are numbered by first citation, and every cited number links to the list", () => {
  const page = html();
  const order = [...page.matchAll(/<li id="source-(\d+)"><a href="([^"]+)"/g)].map((m) => [Number(m[1]), m[2]]);
  assert.deepEqual(order.map(([n]) => n), [1, 2, 3]);
  assert.equal(order[0][1], "https://arxiv.org/abs/2005.11401", "the first term cites Lewis et al. first");
  for (const [, n] of page.matchAll(/href="#source-(\d+)"/g)) assert.ok(Number(n) <= 3);
});
