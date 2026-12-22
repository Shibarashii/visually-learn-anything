// Writes a practice page from a practice.json (claude/specs/practice.md, "The page"): one offline file with no
// JavaScript. Hints nest inside each other so they open in order, and every solution is behind a <details>.
// Usage: node scripts/practice.ts <practice.json> [out.html]   → default: practice.html beside the input
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { isWorked, Practice, type Step } from "../renderer/src/practice.ts";
import { inlineRuns } from "../renderer/src/reading.ts";
import { escapeHtml as esc, page, readJson, type Frame } from "./page.ts";
import { check } from "./validate-practice.ts";

// The reading's look (reading.md → "Look"): a step the learner does has a green bar, a worked step the worked
// example's blue one.
const CSS = `
.meta,.fits{color:var(--textDim)}
.meta{margin:0 0 1.25rem}
.goals,.task{background:var(--surface);border:1px solid var(--rule);border-radius:12px;padding:1rem 1.25rem;margin:0 0 1.5rem}
.goals p{margin:0 0 .25rem}
.goals ul{margin:0;padding-left:1.25rem}
.task p:last-child{margin:0}
h2{margin:2.5rem 0 .75rem;padding-top:1.5rem;border-top:1px solid var(--rule)}
h3{font-size:1.1rem;line-height:1.35;font-weight:600;margin:0 0 .5rem}
code{font-family:ui-monospace,"JetBrains Mono",monospace;font-size:.86em}
:not(pre)>code{background:var(--code);padding:.1em .35em;border-radius:4px}
pre{background:var(--code);border:1px solid var(--rule);padding:.85rem 1rem;border-radius:10px;overflow-x:auto;line-height:1.5;margin:.75rem 0}
.step{background:var(--surface);border:1px solid var(--rule);border-left:4px solid var(--right);border-radius:12px;padding:1.1rem 1.25rem;margin:1.25rem 0}
.step.worked{border-left-color:var(--accent)}
.tag{font-size:.85rem;font-weight:600;color:var(--right);text-transform:uppercase;letter-spacing:.04em;margin:0 0 .25rem}
.worked .tag{color:var(--accent)}
.try{font-weight:600}
summary{display:inline-block;cursor:pointer;color:var(--accent);font-weight:600;font-size:.95rem;border:1px solid var(--line);border-radius:999px;padding:.35rem 1rem;margin-top:.6rem;list-style:none}
summary::-webkit-details-marker{display:none}
summary::before{content:"▸ ";content:"▸ " / ""}
details[open]>summary::before{content:"▾ ";content:"▾ " / ""}
summary:hover{background:var(--selected)}
details>.inset{margin:.75rem 0 0;padding-left:1rem;border-left:3px solid var(--rule)}
.inset>p{margin:0 0 .5rem}
fieldset{border:1px solid var(--rule);border-radius:12px;padding:1rem 1.25rem;margin:0}
legend{padding:0 .35rem;font-weight:600}
.criterion{margin:.5rem 0 1rem}
.criterion label{display:flex;gap:.6rem;align-items:flex-start;min-height:44px;cursor:pointer}
.criterion input{width:1.25rem;height:1.25rem;margin-top:.2rem;flex:none;accent-color:var(--right)}
.solution ol{padding-left:1.4rem}
.solution li{margin:.75rem 0}
sup{line-height:0}
.cites{margin:-.4rem 0 .5rem;font-size:.9rem}
sup a{text-decoration:none;font-weight:600;font-size:.85em}
.sources{font-size:.95rem}
.sources li{margin:.4rem 0;overflow-wrap:anywhere}
@media print{
body{background:#fff;color:#000;font-size:12pt}
main{max-width:none;padding:0}
a,summary,.meta,.fits,.tag,.worked .tag{color:#000}
.step,.goals,.task,fieldset{border-color:#000;break-inside:avoid}
details::details-content{content-visibility:visible;display:block}
summary{border:0;padding:0}
.sources a::after{content:" (" attr(href) ")"}
}
`;

const inline = (s: string) => inlineRuns(s).runs
  .map((r) => (r.kind === "code" ? `<code>${esc(r.value)}</code>` : r.kind === "bold" ? `<strong>${esc(r.value)}</strong>` : esc(r.value)))
  .join("");

// The page, from a valid practice. Pure, so tests need no files.
// `frame` places the page in its course (specs/pages.md); built on its own, it has the bar alone.
export const practiceHtml = (p: Practice, frame?: Frame) => {
  // Sources are numbered in the order they're first cited; uncited ones follow (as in the reading).
  const numbers = new Map<string, number>();
  const cite = (ids: string[] | undefined) => {
    const marks = (ids ?? []).map((id) => {
      if (!numbers.has(id)) numbers.set(id, numbers.size + 1);
      const n = numbers.get(id)!;
      return `<a href="#source-${n}" aria-label="Source ${n}">[${n}]</a>`;
    });
    return marks.length ? `<sup>${marks.join("")}</sup>` : "";
  };
  // The source marks end the text; code alone gets them on a line of their own.
  const work = (w: Step["solution"]) =>
    `${w.text ? `<p>${inline(w.text)}${cite(w.sources)}</p>` : ""}${w.code ? `<pre><code>${esc(w.code)}</code></pre>${w.text ? "" : `<p class="cites">${cite(w.sources)}</p>`}` : ""}`;
  const details = (summary: string, body: string) => `<details><summary>${summary}</summary><div class="inset">${body}</div></details>`;

  // Hint k+1 and then the solution open only from inside hint k (rule 4): built from the inside out.
  const hinted = (s: Exclude<Step, { worked: true }>) =>
    s.hints.reduceRight((inner, h, k) => details(`Hint ${k + 1}`, `<p>${inline(h.text)}${cite(h.sources)}</p>${inner}`), details("Show the solution", work(s.solution)));

  const steps = p.steps.map((s, i) => isWorked(s)
    ? `<section class="step worked" id="step-${esc(s.id)}" aria-labelledby="h-${esc(s.id)}"><p class="tag">Worked for you</p><h3 id="h-${esc(s.id)}">${i + 1}. ${inline(s.text)}</h3>${work(s.solution)}</section>`
    : `<section class="step" id="step-${esc(s.id)}" aria-labelledby="h-${esc(s.id)}"><p class="tag">Your turn</p><h3 id="h-${esc(s.id)}">${i + 1}. ${inline(s.text)}</h3>${hinted(s)}</section>`);
  const stepNumber = new Map(p.steps.map((s, i) => [s.id, i + 1]));

  const parts: string[] = [
    `<h1>${esc(p.title)}</h1>`,
    `<p class="meta">Practice · about ${p.minutes} minutes</p>`,
    `<div class="goals"><p><strong>After this, you can:</strong></p><ul>${p.objectives.map((o) => `<li>${esc(o.text)}</li>`).join("")}</ul></div>`,
  ];
  if (p.fits) parts.push(`<p class="fits">${inline(p.fits.text)} <a href="${esc(p.fits.href)}">Open it</a></p>`);
  parts.push(`<h2>The task</h2><div class="task"><p>${inline(p.task)}</p></div>`);
  if (p.setup?.length) parts.push(`<h2>Before you start</h2>${p.setup.map(work).join("")}`);
  parts.push(`<h2>Steps</h2><p class="try">Try each step yourself before you open its hints. Struggling a little first is part of how it sticks.</p>`, ...steps);
  parts.push(`<h2>What you should see</h2><p>${inline(p.expected.text)}${cite(p.expected.sources)}</p>`);
  parts.push(`<h2>Check your result</h2><fieldset><legend>Tick each one your result shows</legend>${p.checks.map((c, i) => `<div class="criterion"><label><input type="checkbox" id="check-${i + 1}"> <span>${inline(c.text)}</span></label>${details("Not quite?", `<p>${inline(c.ifNot)}${c.step ? ` <a href="#step-${esc(c.step)}">Go to step ${stepNumber.get(c.step)}</a>` : ""}</p>`)}</div>`).join("")}</fieldset>`);
  parts.push(`<h2>Worked solution</h2><div class="solution">${details("Show the whole solution", `<ol>${p.steps.map((s) => `<li><p><strong>${inline(s.text)}</strong></p>${work(s.solution)}</li>`).join("")}</ol><p><strong>Explain it to yourself:</strong> ${inline(p.explain)}</p>${details("Show a model answer", `<p>${inline(p.answer)}</p>`)}`)}</div>`);
  for (const s of p.sources) if (!numbers.has(s.id)) numbers.set(s.id, numbers.size + 1);
  const byNumber = [...p.sources].sort((a, b) => numbers.get(a.id)! - numbers.get(b.id)!);
  parts.push(`<h2>Sources</h2><ol class="sources">${byNumber.map((s) => `<li id="source-${numbers.get(s.id)}"><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a></li>`).join("")}</ol>`);

  return page({ title: p.title, css: CSS, body: parts.join("\n"), frame });
};

if (import.meta.main) {
  const [path, out] = process.argv.slice(2);
  const input = readJson(path, "Usage: node scripts/practice.ts <path/to/practice.json> [out.html]");
  const errors = check(input);
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exit(1);
  }
  const target = out ?? join(dirname(path!), "practice.html");
  writeFileSync(target, practiceHtml(Practice.parse(input)));
  console.log(`Wrote ${target}`);
}
