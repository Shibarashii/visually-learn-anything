// Writes a practice page from a practice.json (claude/specs/practice.md, "The page"): one offline file with no
// JavaScript but a coding practice's files box. Hints nest inside each other so they open in order, and every solution is behind a <details>.
// A coding practice (claude/specs/coding-practice.md) also gets exercise/README.md, to read inside the editor.
// Usage: node scripts/practice.ts <practice.json> [out.html]   → default: practice.html beside the input
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { isWorked, Practice, type Step } from "../renderer/src/practice.ts";
import { terminalLines } from "../renderer/src/code.ts";
import { inlineRuns } from "../renderer/src/reading.ts";
import { CODE_CSS, codeBlock, escapeHtml as esc, page, readJson, type Frame } from "./page.ts";
import { check } from "./validate-practice.ts";
import { packFiles, type Files } from "./zip.ts";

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
${CODE_CSS}pre{margin:.75rem 0}
.step{background:var(--surface);border:1px solid var(--rule);border-left:4px solid var(--right);border-radius:12px;padding:1.1rem 1.25rem;margin:1.25rem 0}
.step.worked{border-left-color:var(--accent)}
.tag{font-size:.85rem;font-weight:600;color:var(--right);text-transform:uppercase;letter-spacing:.04em;margin:0 0 .25rem}
.worked .tag{color:var(--accent)}
.try{font-weight:600}
.folder{border:2px solid var(--accent);border-radius:12px;padding:1rem 1.25rem;margin:1.25rem 0}
.folder h3{font-size:1.2rem} .folder p{margin:0 0 .6rem} .folder p:last-child{margin:0}
.folder ol{margin:0 0 .6rem;padding-left:1.4rem} .folder li{margin:.3rem 0}
.folder .open a{display:inline-block;padding:.6rem 1.2rem;border-radius:999px;background:var(--accent);color:var(--surface);font-weight:600;text-decoration:none}
.folder code{overflow-wrap:anywhere} #folder-path{user-select:all}
.run{margin:.5rem 0 0}
.run+figure.code{margin-top:.35rem}
pre.prompt{white-space:pre-wrap}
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

// What the learner pastes into an assistant (coding-practice.md rule 10): hints and comments, never a grade.
export const reviewPrompt = (p: Practice) => `Review my solution in this folder. First run \`${p.project!.test}\` and tell me what it says.

If a test fails, give me one hint about the first failing step.

If they all pass, comment on these:
${p.checks.map((c) => `- ${c.text}`).join("\n")}

Point to the line you mean. Don't edit my files, give me a grade or show a full solution unless I ask.`;

// Where each stage starts on the page, and what the learner is told there.
const STAGE = {
  change: { title: "Change it", lead: "Make one small change to the program you just ran." },
  complete: { title: "Complete it", lead: "Fill in the gaps, one at a time. Try each one before you open its hints: struggling a little first is part of how it sticks." },
  build: { title: "Build it yourself", lead: "Now you decide how. Meet each requirement in your own way; any solution that passes its test is right." },
} as const;
const stageOf = (s: Step | undefined) => (s && !isWorked(s) ? s.stage : undefined);
const names = (files: string[]) => files.map((f) => `\`${f}\``).join(", ").replace(/, ([^,]*)$/, " and $1");
// The files the steps' solutions are in, so the learner knows where to write (coding-practice.md rule 12).
const writeIn = (p: Practice) => {
  const files = [...new Set(p.steps.flatMap((s) => s.solution.file ?? []))];
  return `Write your code in ${names(files)}, and leave the other files as they are.`;
};

// Where the page's own `exercise` folder is, from the page's file:// address: its path, a link that opens it in VS Code
// (`vscode://file/<path>/` opens a folder) and a command to go there. Runs in the browser, so it uses nothing from here.
export const folderOf = (href: string) => {
  const url = new URL("exercise/", href);
  const windows = /^\/[A-Za-z]:/.test(url.pathname);
  const at = decodeURIComponent(url.pathname).slice(windows ? 1 : 0, -1);
  const path = windows ? at.replaceAll("/", "\\") : at;
  return { path, vscode: `vscode://file${url.pathname}`, cd: windows ? `cd "${path}"` : `cd '${path.replaceAll("'", "'\\''")}'` };
};
// Only from disk: a page served over http can't know where its folder is.
const FOLDER_SCRIPT = `const folderOf=${folderOf};
if(location.protocol==="file:"){const f=folderOf(location.href),e=(id)=>document.getElementById(id);
e("folder-vscode").href=f.vscode;e("folder-path").textContent=f.path;e("folder-cd").textContent=f.cd;e("folder-here").hidden=false}`;
// The folder a practice comes with, as a download: a page can't open a folder on the learner's computer, and a course is
// often served, so the files come to them. A coding practice opened from disk can also open its own folder in VS Code.
const filesBox = (p: Practice, files?: Files) => `<section class="folder" aria-labelledby="folder"><h3 id="folder">Get the files</h3>
${files ? `<p class="open"><a href="${esc(encodeURIComponent(files.name))}.zip" download>Download the files</a></p>
<ol><li>Unzip the file you downloaded, and move the <code>${esc(files.name)}</code> folder wherever you like.</li>
${p.project
    ? "<li>Open that folder in your editor. In VS Code, choose File, then Open Folder.</li>\n<li>Run every command from inside that folder. VS Code's own terminal (Terminal, then New Terminal) starts there.</li>"
    : `<li>Open your terminal in that folder. In most file managers, you can right-click inside the folder and choose something like "Open in Terminal".</li>
<li>Type <code>ls</code>. You should see ${inline(names(files.top))}.</li>`}</ol>
<p>To start over, download the files again.</p>` : ""}${p.project ? `<p>${inline(writeIn(p))}</p>
<div id="folder-here" hidden><p>Or work in the course's own copy. You'd be changing its real files. <a id="folder-vscode">Open it in VS Code</a></p>
<p>Its folder is <code id="folder-path"></code>. In another terminal, go there first:</p>
<pre><code id="folder-cd"></code></pre></div>` : ""}</section>`;

// exercise/README.md: the task, steps and commands. No hints, answers or solutions: the page has those.
export const readme = (p: Practice) => {
  const { run, test } = p.project!;
  // Inline text is already Markdown (code and bold); anything else that Markdown would read as markup is escaped.
  const md = (s: string) => inlineRuns(s).runs
    .map((r) => (r.kind === "code" ? `\`${r.value}\`` : r.kind === "bold" ? `**${r.value}**` : r.value.replace(/[\\*_<>[\]#]/g, "\\$&")))
    .join("");
  const block = (code: string) => `\`\`\`\n${code}\n\`\`\``;
  const parts = [
    `# ${md(p.title)}`,
    md(p.task),
    "Hints and the solution are on the practice's page. Run every command from inside this folder.",
    writeIn(p),
    "To start over, download the files again from the practice's page.",
  ];
  if (p.setup?.length) parts.push("## Before you start", ...p.setup.flatMap((w) => [...(w.text ? [md(w.text)] : []), ...(w.code ? [block(w.terminal ? terminalLines(w.code).map((l) => l.text).join("\n") : w.code)] : [])]));
  parts.push("## Run it", md(run.text), "Decide on your answer, then run it:", block(run.code));
  p.steps.forEach((s, i) => {
    const stage = stageOf(s);
    if (!stage || isWorked(s)) return;
    if (stage !== stageOf(p.steps[i - 1])) parts.push(`## ${STAGE[stage].title}`);
    parts.push(`### Step ${i + 1}`, md(s.text), block(s.test!));
  });
  parts.push("## Run all the tests", block(test), "## Ask for a review", "When you're done or stuck, paste this into Claude Code, or another assistant that can read this folder:", block(reviewPrompt(p)));
  return `${parts.join("\n\n")}\n`;
};

// The page, from a valid practice. Pure, so tests need no files.
// `frame` places the page in its course (specs/pages.md); built on its own, it has the bar alone.
// `files` is what it comes with, from packFiles: a zip beside the page.
// `tools` are links to the course's Setup page, for the tools this practice uses (curriculum rule 21).
export const practiceHtml = (p: Practice, frame?: Frame, tools: { label: string; href: string }[] = [], files?: Files) => {
  // Sources are numbered in the order the page first cites them; uncited ones follow (as in the reading).
  const cited = [
    ...(p.setup ?? []).flatMap((w) => w.sources ?? []),
    ...p.steps.flatMap((s) => [...(isWorked(s) ? [] : s.hints.flatMap((h) => h.sources ?? [])), ...(s.solution.sources ?? [])]),
    ...(p.expected.sources ?? []),
    ...p.sources.map((s) => s.id),
  ];
  const numbers = new Map([...new Set(cited)].map((id, i) => [id, i + 1]));
  const cite = (ids: string[] | undefined) => {
    const marks = (ids ?? []).map((id) => {
      const n = numbers.get(id)!;
      return `<a href="#source-${n}" aria-label="Source ${n}">[${n}]</a>`;
    });
    return marks.length ? `<sup>${marks.join("")}</sup>` : "";
  };
  // The source marks end the text; code alone gets them on a line of their own.
  const work = (w: Step["solution"]) =>
    `${w.text ? `<p>${inline(w.text)}${cite(w.sources)}</p>` : ""}${w.code ? `${codeBlock(w.code, w)}${w.text ? "" : `<p class="cites">${cite(w.sources)}</p>`}` : ""}`;
  const details = (summary: string, body: string) => `<details><summary>${summary}</summary><div class="inset">${body}</div></details>`;

  // Hint k+1 and then the solution open only from inside hint k (rule 4): built from the inside out.
  const hinted = (s: Exclude<Step, { worked: true }>) =>
    s.hints.reduceRight((inner, h, k) => details(`Hint ${k + 1}`, `<p>${inline(h.text)}${cite(h.sources)}</p>${inner}`), details("Show the solution", work(s.solution)));

  const command = (label: string, code: string) => `<p class="run">${label}</p>${codeBlock(code, { terminal: true })}`;

  const steps = p.steps.map((s, i) => isWorked(s)
    ? `<section class="step worked" id="step-${esc(s.id)}" aria-labelledby="h-${esc(s.id)}"><p class="tag">Worked for you</p><h3 id="h-${esc(s.id)}">${i + 1}. ${inline(s.text)}</h3>${work(s.solution)}</section>`
    : `<section class="step" id="step-${esc(s.id)}" aria-labelledby="h-${esc(s.id)}"><p class="tag">Your turn</p><h3 id="h-${esc(s.id)}">${i + 1}. ${inline(s.text)}</h3>${s.test ? command("Test it:", s.test) : ""}${hinted(s)}</section>`);
  const stepNumber = new Map(p.steps.map((s, i) => [s.id, i + 1]));

  const parts: string[] = [
    `<h1>${esc(p.title)}</h1>`,
    `<p class="meta">Practice · about ${p.minutes} minutes</p>`,
    `<div class="goals"><p><strong>After this, you can:</strong></p><ul>${p.objectives.map((o) => `<li>${esc(o.text)}</li>`).join("")}</ul></div>`,
  ];
  if (p.fits) parts.push(`<p class="fits">${inline(p.fits.text)} <a href="${esc(p.fits.href)}">Open it</a></p>`);
  parts.push(`<h2>The task</h2><div class="task"><p>${inline(p.task)}</p></div>`);
  const { project } = p;
  const toolLine = tools.length ? `<p>This practice uses ${tools.map((t) => `<a href="${esc(t.href)}">${esc(t.label)}</a>`).join(" and ")}. If you haven't set ${tools.length > 1 ? "them" : "it"} up yet, do that first.</p>` : "";
  const box = files || project ? filesBox(p, files) : "";
  const setup = (p.setup ?? []).map(work).join("");
  // A coding practice's setup checks its tools, so its files come last; otherwise the setup works on the files.
  if (setup || box || toolLine) parts.push(`<h2>Before you start</h2>${toolLine}${project ? setup + box : box + setup}`);
  if (project) {
    parts.push(`<h2>Run it</h2><p>${inline(project.run.text)}</p>${command("Decide on your answer, then run it:", project.run.code)}${details("Compare with what happens", `<p>${inline(project.run.answer)}</p>`)}`);
    p.steps.forEach((s, i) => {
      const stage = stageOf(s);
      if (stage && stage !== stageOf(p.steps[i - 1])) parts.push(`<h2>${STAGE[stage].title}</h2><p class="try">${STAGE[stage].lead}</p>`);
      parts.push(steps[i]);
    });
    parts.push(`<h2>Run all the tests</h2>${command("Everything should pass, the earlier steps included:", project.test)}`);
  } else parts.push(`<h2>Steps</h2><p class="try">Try each step yourself before you open its hints. Struggling a little first is part of how it sticks.</p>`, ...steps);
  parts.push(`<h2>What you should see</h2><p>${inline(p.expected.text)}${cite(p.expected.sources)}</p>`);
  parts.push(`<h2>${project ? "Check your code" : "Check your result"}</h2><fieldset><legend>${project ? "Tests can't judge these. Tick each one that's true of your code" : "Tick each one your result shows"}</legend>${p.checks.map((c, i) => `<div class="criterion"><label><input type="checkbox" id="check-${i + 1}"> <span>${inline(c.text)}</span></label>${details("Not quite?", `<p>${inline(c.ifNot)}${c.step ? ` <a href="#step-${esc(c.step)}">Go to step ${stepNumber.get(c.step)}</a>` : ""}</p>`)}</div>`).join("")}</fieldset>`);
  if (project) parts.push(`<h2>Ask for a review</h2><p>When you're done or stuck, open your folder in Claude Code, or another assistant that can read it, and paste this. Its comments can be wrong; the tests decide what works.</p><pre class="prompt"><code>${esc(reviewPrompt(p))}</code></pre>`);
  parts.push(`<h2>Worked solution</h2><div class="solution">${details("Show the whole solution", `<ol>${p.steps.map((s) => `<li><p><strong>${inline(s.text)}</strong></p>${work(s.solution)}</li>`).join("")}</ol><p><strong>Explain it to yourself:</strong> ${inline(p.explain)}</p>${details("Show a model answer", `<p>${inline(p.answer)}</p>`)}`)}</div>`);
  const byNumber = [...p.sources].sort((a, b) => numbers.get(a.id)! - numbers.get(b.id)!);
  parts.push(`<h2>Sources</h2><ol class="sources">${byNumber.map((s) => `<li id="source-${numbers.get(s.id)}"><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a></li>`).join("")}</ol>`);

  return page({ title: p.title, css: CSS, body: parts.join("\n"), frame, script: project && FOLDER_SCRIPT });
};

if (import.meta.main) {
  const [path, out] = process.argv.slice(2);
  const input = readJson(path, "Usage: node scripts/practice.ts <path/to/practice.json> [out.html]");
  const errors = check(input, dirname(path!));
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exit(1);
  }
  const target = out ?? join(dirname(path!), "practice.html");
  const p = Practice.parse(input);
  const files = packFiles(dirname(path!), { out: dirname(target), readme: p.project && readme(p) });
  if (p.project) console.log(`Wrote ${join(dirname(path!), "exercise", "README.md")}`);
  if (files) console.log(`Wrote ${join(dirname(target), `${files.name}.zip`)}`);
  writeFileSync(target, practiceHtml(p, undefined, [], files));
  console.log(`Wrote ${target}`);
}
