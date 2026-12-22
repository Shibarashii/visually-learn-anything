// Writes a self-contained, self-marking quiz page from a quiz.json (claude/specs/quiz.md, "The page").
// Usage: node scripts/quiz.ts <quiz.json> [out.html]   → default: quiz.html beside the input
// One file, no network (scripts/page.ts). The marking code is the same quiz-mark.ts the tests use.
import { readFileSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { dirname, join } from "node:path";
import type { Quiz } from "../renderer/src/quiz.ts";
import { escapeHtml, page, readJson, type Frame } from "./page.ts";
import { check } from "./validate-quiz.ts";

const CSS = `
.intro,.hint,.sources{color:var(--textDim)}
.intro{margin-bottom:1.5rem}
.hint,.sources{font-size:.9rem;margin:.25rem 0}
.question{background:var(--surface);border:1px solid var(--rule);border-radius:14px;padding:1.1rem 1.25rem 1.25rem;margin:0 0 1.25rem}
legend{font-weight:600;line-height:1.45;padding:0;float:left;width:100%;margin-bottom:.75rem}
legend+*{clear:both}
.option{border:1px solid var(--rule);border-radius:10px;margin:.5rem 0;transition:border-color .15s,background .15s}
.option label{display:flex;gap:.75rem;align-items:flex-start;padding:.65rem .9rem;min-height:2.75rem;cursor:pointer}
.option:hover{border-color:var(--accent)}
.option:has(input:checked){border-color:var(--accent);background:var(--selected)}
.typed{display:block;cursor:pointer}
input[type=radio],input[type=checkbox]{flex:none;width:1.15rem;height:1.15rem;margin:.25rem 0 0;accent-color:var(--accent)}
input[type=text]{font:inherit;color:var(--text);background:var(--background);border:1px solid var(--line);border-radius:8px;padding:.45rem .65rem;min-height:2.75rem;width:12rem;margin-left:.25rem}
input:disabled,input:disabled+*{cursor:default}
.option:has(input:disabled):hover{border-color:var(--rule)}
.key,.key:has(input:checked),.key:hover{background:var(--rightTint);border-color:var(--right);border-left-width:4px}
.distractor:has(input:checked),.distractor:has(input:checked):hover{background:var(--wrongTint);border-color:var(--wrong);border-left-width:4px}
.distractor:not(:has(input:checked)) .why{color:var(--textDim)}
.why{font-size:.95rem;line-height:1.5;margin:0 .9rem .7rem 2.8rem}
.typed+.why{margin:.75rem 0 0}
.verdict{display:inline-block;font-weight:600;font-size:.9rem;border:1.5px solid currentColor;border-radius:999px;padding:.1rem .75rem;margin:0 0 .75rem;clear:both}
.right{color:var(--right)} .wrong{color:var(--wrong)}
main button{font:inherit;font-weight:600;color:var(--background);background:var(--accent);border:1.5px solid var(--accent);border-radius:999px;padding:.6rem 1.5rem;min-height:2.75rem;cursor:pointer;margin:.25rem .5rem 0 0}
main button:hover{filter:brightness(1.08)}
main button:disabled{opacity:.5;cursor:default;filter:none}
#copy{background:transparent;color:var(--accent)}
#result{background:var(--surface);border:1px solid var(--rule);border-top:4px solid var(--accent);border-radius:14px;padding:1.25rem 1.25rem 1.4rem;margin:0 0 1.5rem}
#result h2{font-size:1.6rem;margin:0 0 .75rem}
#result h2:focus{outline:none}
#result ul{list-style:none;padding:0;margin:0 0 1rem}
#result li{color:var(--text);position:relative;padding-left:1.75rem;margin:.5rem 0}
#result li::before{position:absolute;left:0;font-weight:700}
#result li.right::before{content:"✓";content:"✓" / "";color:var(--right)}
#result li.wrong::before{content:"✗";content:"✗" / "";color:var(--wrong)}
.revisit{color:var(--text)}
textarea{width:100%;font:14px/1.4 ui-monospace,monospace;margin-top:.75rem;background:var(--background);color:var(--text);border:1px solid var(--line);border-radius:8px;padding:.5rem}
#status{min-height:1.5em;font-weight:600}
`;

// quiz-mark.ts then quiz-page.ts, types stripped, imports dropped (they only point at each other and at types).
const pageScript = () => ["quiz-mark.ts", "quiz-page.ts"]
  .map((f) => stripTypeScriptTypes(readFileSync(join(import.meta.dirname, f), "utf8")))
  .map((code) => code.replace(/^\s*import\s[^;]*;\s*$/gm, ""))
  .join("\n");

// `frame` places the quiz in its course (specs/pages.md); built on its own, it has the bar alone.
export const quizHtml = (quiz: Quiz, frame?: Frame) => {
  const script = pageScript();
  // JSON inside <script type="application/json"> isn't run; escaping "<" keeps "</script>" in quiz text from ending it.
  const data = JSON.stringify(quiz).replace(/</g, "\\u003c");
  return page({
    title: `${quiz.title} · Quiz`,
    css: CSS,
    script,
    frame,
    body: `<h1>${escapeHtml(quiz.title)}</h1>
<p class="intro">${quiz.questions.length} questions. Answer them all, then press Submit to see how you did and why.</p>
<section id="result" aria-labelledby="result-heading" hidden></section>
<form id="questions" novalidate></form>
<p id="status" role="status" aria-live="polite"></p>
<noscript><p>This quiz needs JavaScript to mark your answers.</p></noscript>
<script type="application/json" id="quiz-data">${data}</script>`,
  });
};

if (import.meta.main) {
  const [path, out] = process.argv.slice(2);
  const input = readJson(path, "Usage: node scripts/quiz.ts <path/to/quiz.json> [out.html]");
  const errors = check(input);
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exit(1);
  }
  const target = out ?? join(dirname(path!), "quiz.html");
  writeFileSync(target, quizHtml(input as Quiz));
  console.log(`Wrote ${target}`);
}
