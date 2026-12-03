// Writes a self-contained, self-marking quiz page from a quiz.json (claude/specs/quiz.md, "The page").
// Usage: node scripts/quiz.ts <quiz.json> [out.html]   → default: quiz.html beside the input
// One file, no network: style and script are inline, allowed by hash in a Content-Security-Policy that blocks
// every request. The marking code is the same quiz-mark.ts the tests use.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { dirname, join } from "node:path";
import type { Quiz } from "../renderer/src/quiz.ts";
import { theme } from "../renderer/src/theme.ts";
import { check } from "./validate-quiz.ts";

// Light comes from the renderer theme (Material Calm). Dark uses the brand's dark values (specs/brand-identity.md)
// and Material dark greys. Text keeps 4.5:1 and lines 3:1 on every surface (tested in test/quiz.test.ts).
export const colours = {
  light: { background: theme.background, surface: theme.surface, text: theme.text, textDim: theme.textDim, line: theme.line, accent: theme.accent, right: theme.palette.green.ink, wrong: theme.palette.rose.ink, rightTint: theme.palette.green.tint, wrongTint: theme.palette.rose.tint },
  dark: { background: "#202124", surface: "#303134", text: "#f8f9fa", textDim: "#bdc1c6", line: "#9aa0a6", accent: "#8ab4f8", right: "#81c995", wrong: "#f28b82", rightTint: "#1e3a2a", wrongTint: "#4a2424" },
};

const vars = (c: Record<string, string>) => Object.entries(c).map(([k, v]) => `--${k}:${v}`).join(";");

const CSS = `
:root{${vars(colours.light)};color-scheme:light dark}
@media (prefers-color-scheme:dark){:root{${vars(colours.dark)}}}
*{box-sizing:border-box}
body{margin:0;background:var(--background);color:var(--text);font:18px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:44rem;margin:0 auto;padding:2rem 1rem 4rem}
h1{font-size:1.75rem;line-height:1.2;margin:0 0 .25rem}
.intro,.hint,.sources{color:var(--textDim)}
.hint,.sources{font-size:.9rem;margin:.25rem 0}
a{color:var(--accent)}
.question{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:1rem 1.25rem;margin:0 0 1rem}
legend{font-weight:600;padding:0 .25rem;float:left;width:100%;margin-bottom:.5rem}
legend+*{clear:both}
.option{border-radius:8px;padding:.25rem .5rem;margin:.25rem 0}
.option label,.typed{display:block;cursor:pointer}
input[type=radio],input[type=checkbox]{width:1.1rem;height:1.1rem;accent-color:var(--accent);vertical-align:-.15rem}
input[type=text]{font:inherit;color:var(--text);background:var(--background);border:1px solid var(--line);border-radius:6px;padding:.3rem .5rem;width:12rem}
.key{background:var(--rightTint)}
.distractor .why{color:var(--textDim)}
.why{font-size:.95rem;margin:.25rem 0 .25rem 1.6rem}
.typed+.why{margin-left:0}
.verdict{font-weight:600;margin:0 0 .5rem;clear:both}
.right{color:var(--right)} .wrong{color:var(--wrong)}
button{font:inherit;font-weight:600;color:var(--background);background:var(--accent);border:0;border-radius:999px;padding:.6rem 1.5rem;cursor:pointer;margin-right:.5rem}
button:disabled{opacity:.5;cursor:default}
:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
#result{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:1rem 1.25rem;margin:1rem 0}
#result h2{margin:0 0 .5rem}
#result li{margin:.25rem 0}
.revisit{color:var(--text)}
textarea{width:100%;font:14px/1.4 ui-monospace,monospace;margin-top:.75rem}
#status{min-height:1.5em;font-weight:600}
`;

// quiz-mark.ts then quiz-page.ts, types stripped, imports dropped (they only point at each other and at types).
const pageScript = () => ["quiz-mark.ts", "quiz-page.ts"]
  .map((f) => stripTypeScriptTypes(readFileSync(join(import.meta.dirname, f), "utf8")))
  .map((code) => code.replace(/^\s*import\s[^;]*;\s*$/gm, ""))
  .join("\n");

const hash = (s: string) => `'sha256-${createHash("sha256").update(s).digest("base64")}'`;
const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export const quizHtml = (quiz: Quiz) => {
  const script = pageScript();
  // JSON inside <script type="application/json"> isn't run; escaping "<" keeps "</script>" in quiz text from ending it.
  const data = JSON.stringify(quiz).replace(/</g, "\\u003c");
  const csp = `default-src 'none'; style-src ${hash(CSS)}; script-src ${hash(script)}; base-uri 'none'; form-action 'none'`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="referrer" content="no-referrer">
<title>${escapeHtml(quiz.title)} · Quiz</title>
<style>${CSS}</style>
</head>
<body>
<main>
<h1>${escapeHtml(quiz.title)}</h1>
<p class="intro">${quiz.questions.length} questions. Answer them all, then press Submit to see how you did and why.</p>
<section id="result" aria-labelledby="result-heading" hidden></section>
<form id="questions" novalidate></form>
<p id="status" role="status" aria-live="polite"></p>
<noscript><p>This quiz needs JavaScript to mark your answers.</p></noscript>
</main>
<script type="application/json" id="quiz-data">${data}</script>
<script type="module">${script}</script>
</body>
</html>
`;
};

if (import.meta.main) {
  const [path, out] = process.argv.slice(2);
  if (!path) {
    console.error("Usage: node scripts/quiz.ts <path/to/quiz.json> [out.html]");
    process.exit(1);
  }
  let input: unknown;
  try {
    input = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    console.error(`Can't read ${path}: ${(error as Error).message}`);
    process.exit(1);
  }
  const errors = check(input);
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exit(1);
  }
  const target = out ?? join(dirname(path), "quiz.html");
  writeFileSync(target, quizHtml(input as Quiz));
  console.log(`Wrote ${target}`);
}
