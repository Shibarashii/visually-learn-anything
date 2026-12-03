// Writes a reading page from a reading.json (claude/specs/reading.md, "The page"): one offline file with no
// JavaScript. Hidden answers use <details>, and figures are scenes from the module's storyboards rendered once
// and embedded as data: images.
// Usage: node scripts/reading.ts <reading.json> [out.html]   → default: reading.html beside the input
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { inlineRuns, readingMinutes, type Block, type Reading } from "../renderer/src/reading.ts";
import { Storyboard } from "../renderer/src/storyboard.ts";
import { escapeHtml as esc, page, readJson } from "./page.ts";
import { renderFrames, shotsFor } from "./stills.ts";
import { check } from "./validate-reading.ts";

const CSS = `
.meta,figcaption,.fits{color:var(--textDim)}
.meta{margin:0 0 1rem}
h2{font-size:1.35rem;line-height:1.3;margin:2.25rem 0 .5rem}
h3{font-size:1.05rem;margin:0 0 .5rem}
.objectives{margin:.25rem 0 1.5rem}
dt{font-weight:600}
dd{margin:0 0 .75rem}
figure{margin:1.25rem 0}
figure img{display:block;width:100%;height:auto;border:1px solid var(--line);border-radius:8px}
figcaption{font-size:.9rem;margin-top:.4rem}
code{font-family:ui-monospace,"JetBrains Mono",monospace;font-size:.88em}
:not(pre)>code{background:var(--code);padding:.05em .3em;border-radius:4px}
pre{background:var(--code);padding:.75rem 1rem;border-radius:8px;overflow-x:auto}
.example,.check{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:1rem 1.25rem;margin:1.25rem 0}
.example ol{padding-left:1.4rem}
.example li{margin:.35rem 0}
.check p:first-child,.prompt{margin-top:0}
summary{cursor:pointer;color:var(--accent);font-weight:600}
details p{margin:.5rem 0 0}
sup{line-height:0}
sup a{text-decoration:none}
.sources li{margin:.35rem 0;overflow-wrap:anywhere}
@media print{
body{background:#fff;color:#000;font-size:12pt}
main{max-width:none;padding:0}
a,summary,.meta,figcaption,.fits{color:#000}
.example,.check{border-color:#000;break-inside:avoid}
figure{break-inside:avoid}
details::details-content{content-visibility:visible;display:block}
.sources a::after{content:" (" attr(href) ")"}
}
`;

const inline = (s: string) => inlineRuns(s).runs
  .map((r) => (r.kind === "code" ? `<code>${esc(r.value)}</code>` : r.kind === "bold" ? `<strong>${esc(r.value)}</strong>` : esc(r.value)))
  .join("");

export const figureKey = (f: { storyboard: string; scene: string }) => `${f.storyboard}#${f.scene}`;

// The page, from a valid reading and its figures (figureKey → data: URI). Pure, so tests need no render.
export const readingHtml = (reading: Reading, figures: Map<string, string>) => {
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
<ol>${b.steps.map((s) => `<li>${inline(s.text)}${cite(s.sources)}</li>`).join("")}</ol>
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
    `<p><strong>After this, you can:</strong></p><ul class="objectives">${reading.objectives.map((o) => `<li>${esc(o.text)}</li>`).join("")}</ul>`,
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

  return page({ title: reading.title, css: CSS, body: `<main>\n${parts.join("\n")}\n</main>`, dataImages: true });
};

// Renders each figure's scene end once (half size, 960×540) and caches the PNG in `cacheDir`, keyed by the
// storyboard's contents and the scene, so a rewrite of the reading doesn't re-render unchanged figures.
export const renderFigures = (reading: Reading, dir: string, cacheDir: string) => {
  const figures = new Map<string, string>();
  const wanted = reading.sections.flatMap((s) => s.blocks.flatMap((b) => ("figure" in b ? [b.figure] : [])));
  const byStoryboard = new Map<string, typeof wanted>();
  for (const f of wanted) byStoryboard.set(f.storyboard, [...(byStoryboard.get(f.storyboard) ?? []), f]);
  mkdirSync(cacheDir, { recursive: true });
  for (const [storyboard, list] of byStoryboard) {
    const path = resolve(dir, storyboard);
    const source = readFileSync(path, "utf8");
    const board = Storyboard.parse(JSON.parse(source));
    const items = [...new Map(list.map((f) => [f.scene, f])).values()].map((f) => {
      const frame = shotsFor(board, f.scene).at(-1)!.frame; // the scene's last beat, settled
      const key = createHash("sha256").update(`${source}\n${f.scene}`).digest("hex").slice(0, 12);
      return { f, frame, file: join(cacheDir, `${f.scene}-${key}.png`) };
    });
    const missing = items.filter((i) => !existsSync(i.file));
    if (missing.length) {
      const tmp = mkdtempSync(join(tmpdir(), "vla-figures-"));
      try {
        const files = renderFrames(path, [...new Set(missing.map((i) => i.frame))].sort((a, b) => a - b), tmp, ["--scale=0.5"]);
        for (const i of missing) {
          const file = files.get(i.frame);
          if (!file) throw new Error(`Remotion wrote no image for scene "${i.f.scene}"`);
          copyFileSync(file, i.file);
        }
      } finally {
        rmSync(tmp, { recursive: true, force: true });
      }
    }
    for (const i of items) figures.set(figureKey(i.f), `data:image/png;base64,${readFileSync(i.file).toString("base64")}`);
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
