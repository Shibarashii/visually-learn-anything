// Writes a reading page from a reading.json (claude/specs/reading.md, "The page"): one offline file with no
// JavaScript. Hidden answers use <details>, and figures (scenes from the module's storyboards, or the reading's
// own drawings) are rendered once and embedded as data: images.
// Usage: node scripts/reading.ts <reading.json> [out.html]   → default: reading.html beside the input
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { drawnStoryboard, figuresOf, inlineRuns, isDrawn, readingMinutes, type Block, type Figure, type Reading } from "../renderer/src/reading.ts";
import { Storyboard } from "../renderer/src/storyboard.ts";
import { escapeHtml as esc, page, readJson, type Frame } from "./page.ts";
import { renderFrames, shotsFor } from "./stills.ts";
import { check } from "./validate-reading.ts";

const CSS = `
.meta,figcaption,.fits{color:var(--textDim)}
.meta{margin:0 0 1.25rem}
.goals{background:var(--surface);border:1px solid var(--rule);border-radius:12px;padding:1rem 1.25rem;margin:0 0 1.5rem}
.goals p{margin:0 0 .25rem}
.goals ul{margin:0;padding-left:1.25rem}
.goals li{margin:.2rem 0}
h2{margin:2.5rem 0 .75rem;padding-top:1.5rem;border-top:1px solid var(--rule)}
h3{font-size:1.1rem;line-height:1.35;font-weight:600;margin:0 0 .75rem}
dl{border-left:3px solid var(--rule);padding-left:1rem}
dt{font-weight:600}
dd{margin:0 0 .85rem}
figure{margin:1.75rem 0}
figure img{display:block;width:100%;height:auto;border:1px solid var(--rule);border-radius:12px}
@media (prefers-color-scheme:dark){figure img{filter:brightness(.88)}}
figcaption{font-size:.9rem;line-height:1.45;margin-top:.5rem}
code{font-family:ui-monospace,"JetBrains Mono",monospace;font-size:.86em}
:not(pre)>code{background:var(--code);padding:.1em .35em;border-radius:4px}
pre{background:var(--code);border:1px solid var(--rule);padding:.85rem 1rem;border-radius:10px;overflow-x:auto;line-height:1.5}
.example,.check{background:var(--surface);border:1px solid var(--rule);border-left:4px solid var(--accent);border-radius:12px;padding:1.1rem 1.25rem;margin:1.75rem 0}
.check{border-left-color:var(--check)}
.check>p:first-child strong{color:var(--check)}
.example ol{list-style:none;counter-reset:step;padding:0;margin:0 0 1rem}
.example li{counter-increment:step;position:relative;padding-left:2.4rem;margin:.6rem 0}
.example li::before{content:counter(step);position:absolute;left:0;top:.1rem;width:1.65rem;height:1.65rem;border-radius:50%;background:var(--accent);color:var(--background);font-size:.85rem;font-weight:600;line-height:1.65rem;text-align:center}
.check p:first-child,.prompt{margin-top:0}
summary{display:inline-block;cursor:pointer;color:var(--accent);font-weight:600;font-size:.95rem;border:1px solid var(--line);border-radius:999px;padding:.35rem 1rem;list-style:none}
summary::-webkit-details-marker{display:none}
summary::before{content:"▸ ";content:"▸ " / ""}
details[open] summary::before{content:"▾ ";content:"▾ " / ""}
summary:hover{background:var(--selected)}
details>p{margin:.85rem 0 0;padding-left:1rem;border-left:3px solid var(--rule)}
sup{line-height:0}
sup a{text-decoration:none;font-weight:600;font-size:.85em}
.sources{font-size:.95rem}
.sources li{margin:.4rem 0;overflow-wrap:anywhere}
@media print{
body{background:#fff;color:#000;font-size:12pt}
main{max-width:none;padding:0}
a,summary,.meta,figcaption,.fits,.check>p:first-child strong{color:#000}
.example,.check,.goals{border-color:#000;break-inside:avoid}
figure{break-inside:avoid}
figure img{filter:none}
details::details-content{content-visibility:visible;display:block}
summary{border:0;padding:0}
.sources a::after{content:" (" attr(href) ")"}
}
`;

const inline = (s: string) => inlineRuns(s).runs
  .map((r) => (r.kind === "code" ? `<code>${esc(r.value)}</code>` : r.kind === "bold" ? `<strong>${esc(r.value)}</strong>` : esc(r.value)))
  .join("");

// A figure's id in the rendered-figures map: a scene (and whether it's lit), or a drawing's own contents.
export const figureKey = (f: Figure) => (isDrawn(f) ? `drawn:${JSON.stringify(f)}` : `${f.storyboard}#${f.scene}${f.highlight ? "+lit" : ""}`);

// The page, from a valid reading and its figures (figureKey → data: URI). Pure, so tests need no render.
// `frame` places the page in its course (specs/pages.md); built on its own, it has the bar alone.
export const readingHtml = (reading: Reading, figures: Map<string, string>, frame?: Frame) => {
  // Sources are numbered in the order they're first cited (rule 8); uncited ones follow.
  const numbers = new Map<string, number>();
  const cite = (ids: string[] | undefined) => {
    const marks = (ids ?? []).map((id) => {
      if (!numbers.has(id)) numbers.set(id, numbers.size + 1);
      const n = numbers.get(id)!;
      return `<a href="#source-${n}" aria-label="Source ${n}">[${n}]</a>`;
    });
    return marks.length ? `<sup>${marks.join("")}</sup>` : "";
  };
  const answer = (summary: string, body: string) => `<details><summary>${summary}</summary><p>${body}</p></details>`;

  const block = (b: Block): string => {
    if ("text" in b) return `<p>${inline(b.text)}${cite(b.sources)}</p>`;
    if ("figure" in b) {
      const src = figures.get(figureKey(b.figure));
      if (!src) throw new Error(`No image for figure ${figureKey(b.figure)}`);
      return `<figure><img src="${src}" alt="${esc(b.alt)}" width="960" height="540"><figcaption>${inline(b.caption)}</figcaption></figure>`;
    }
    if ("example" in b) {
      return `<section class="example" aria-label="Worked example"><h3>Worked example: ${inline(b.example)}${cite(b.sources)}</h3>
<ol role="list">${b.steps.map((s) => `<li>${inline(s.text)}${cite(s.sources)}</li>`).join("")}</ol>
<p class="prompt"><strong>Explain it to yourself:</strong> ${inline(b.explain)}</p>
${answer("Show a model answer", inline(b.answer))}</section>`;
    }
    if ("code" in b) return `<pre><code>${esc(b.code)}</code></pre>`;
    return `<section class="check" aria-label="Check yourself"><p><strong>Check yourself:</strong> ${inline(b.check)}</p>
${answer("Show answer", `${inline(b.answer)}${cite(b.sources)}`)}</section>`;
  };

  const parts: string[] = [
    `<h1>${esc(reading.title)}</h1>`,
    `<p class="meta">About ${readingMinutes(reading)} minute${readingMinutes(reading) > 1 ? "s" : ""} to read</p>`,
    `<div class="goals"><p><strong>After this, you can:</strong></p><ul>${reading.objectives.map((o) => `<li>${esc(o.text)}</li>`).join("")}</ul></div>`,
  ];
  if (reading.fits) parts.push(`<p class="fits">${inline(reading.fits.text)} <a href="${esc(reading.fits.href)}">Open it</a></p>`);
  if (reading.terms) {
    parts.push(`<h2>Key terms</h2><dl>${reading.terms.map((t) => `<dt>${esc(t.term)}</dt><dd>${inline(t.definition)}${cite(t.sources)}</dd>`).join("")}</dl>`);
  }
  for (const s of reading.sections) parts.push(`<h2>${inline(s.heading)}</h2>`, ...s.blocks.map(block));
  parts.push(`<h2>Summary</h2><ul>${reading.summary.map((s) => `<li>${inline(s)}</li>`).join("")}</ul>`);
  for (const s of reading.sources) if (!numbers.has(s.id)) numbers.set(s.id, numbers.size + 1);
  const byNumber = [...reading.sources].sort((a, b) => numbers.get(a.id)! - numbers.get(b.id)!);
  parts.push(`<h2>Sources</h2><ol class="sources">${byNumber.map((s) => `<li id="source-${numbers.get(s.id)}"><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a></li>`).join("")}</ol>`);

  return page({ title: reading.title, css: CSS, body: parts.join("\n"), dataImages: true, frame });
};

// Renders each figure once (its scene's last frame, half size, 960×540) and caches the PNG in `cacheDir`, keyed by
// what it's drawn from, so a rewrite of the reading doesn't re-render unchanged figures. Each storyboard renders in
// one Remotion pass: a module storyboard with its highlights removed (or kept, for `highlight: true`), and the
// reading's own drawings as one throwaway storyboard (drawnStoryboard).
// With `cachedOnly` (a rebuild inside a course, specs/pages.md) it renders nothing: a figure not in the cache is an error.
export const renderFigures = (reading: Reading, dir: string, cacheDir: string, { cachedOnly = false } = {}) => {
  const figures = new Map<string, string>();
  const jobs = new Map<string, { board: Storyboard; items: Map<string, { scene: string; hash: string }> }>();
  const hash = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 12);
  for (const f of figuresOf(reading)) {
    if (isDrawn(f)) continue;
    const job = `${f.storyboard}${f.highlight ? "+lit" : ""}`;
    if (!jobs.has(job)) {
      const source = readFileSync(resolve(dir, f.storyboard), "utf8");
      const board = Storyboard.parse(JSON.parse(source));
      if (!f.highlight) for (const s of board.video.scenes) for (const b of s.beats) { delete b.highlight; for (const t of b.steps ?? []) delete t.highlight; }
      jobs.set(job, { board, items: new Map() });
    }
    jobs.get(job)!.items.set(figureKey(f), { scene: f.scene, hash: hash(`${JSON.stringify(jobs.get(job)!.board)}\n${f.scene}`) });
  }
  const drawn = drawnStoryboard(reading);
  if (drawn.video.scenes.length) {
    const items = new Map(figuresOf(reading).filter(isDrawn).map((f, i) => [figureKey(f), { scene: `figure-${i + 1}`, hash: hash(JSON.stringify(f)) }]));
    jobs.set("drawn", { board: drawn, items });
  }
  const lists = [...jobs.values()].map(({ board, items }) => {
    const list = [...items].map(([key, i]) => ({ key, ...i, frame: shotsFor(board, i.scene).at(-1)!.frame, file: join(cacheDir, `${i.scene}-${i.hash}.png`) }));
    return { board, list, missing: list.filter((i) => !existsSync(i.file)) };
  });
  const uncached = lists.flatMap(({ missing }) => missing.map((i) => i.file));
  if (cachedOnly && uncached.length) throw new Error(`Figures not rendered yet: run node scripts/reading.ts on ${join(dir, "reading.json")} first. Missing:\n${uncached.map((f) => `  ${f}`).join("\n")}`);
  mkdirSync(cacheDir, { recursive: true });
  for (const { board, list, missing } of lists) {
    if (missing.length) {
      const tmp = mkdtempSync(join(tmpdir(), "vla-figures-"));
      try {
        const props = join(tmp, "storyboard.json");
        writeFileSync(props, JSON.stringify(board));
        const out = join(tmp, "frames");
        mkdirSync(out);
        const files = renderFrames(props, [...new Set(missing.map((i) => i.frame))].sort((a, b) => a - b), out, ["--scale=0.5"], {}, dir);
        for (const i of missing) {
          const file = files.get(i.frame);
          if (!file) throw new Error(`Remotion wrote no image for scene "${i.scene}"`);
          copyFileSync(file, i.file);
        }
      } finally {
        rmSync(tmp, { recursive: true, force: true });
      }
    }
    for (const i of list) figures.set(i.key, `data:image/png;base64,${readFileSync(i.file).toString("base64")}`);
  }
  return figures;
};

if (import.meta.main) {
  const [path, out] = process.argv.slice(2);
  const input = readJson(path, "Usage: node scripts/reading.ts <path/to/reading.json> [out.html]");
  const errors = check(input, dirname(path!));
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exit(1);
  }
  const reading = input as Reading;
  const target = out ?? join(dirname(path!), "reading.html");
  const figures = renderFigures(reading, dirname(path!), join(dirname(target), "figures"));
  writeFileSync(target, readingHtml(reading, figures));
  console.log(`Wrote ${target}`);
}
