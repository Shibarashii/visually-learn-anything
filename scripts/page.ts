// The shell shared by the quiz and reading pages (claude/specs/quiz.md, reading.md): colour tokens in light and
// dark, system fonts, escaping, and a Content-Security-Policy that blocks every request. Inline style and script
// are allowed by hash, never by 'unsafe-inline'.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { theme } from "../renderer/src/theme.ts";

// Light comes from the renderer theme (Material Calm). Dark uses the brand's dark values (specs/brand-identity.md)
// and Material dark greys. Text keeps 4.5:1 and lines 3:1 on every surface (tested in test/quiz.test.ts).
export const colours = {
  light: { background: theme.background, surface: theme.surface, text: theme.text, textDim: theme.textDim, line: theme.line, accent: theme.accent, right: theme.palette.green.ink, wrong: theme.palette.rose.ink, rightTint: theme.palette.green.tint, wrongTint: theme.palette.rose.tint, code: theme.fill },
  dark: { background: "#202124", surface: "#303134", text: "#f8f9fa", textDim: "#bdc1c6", line: "#9aa0a6", accent: "#8ab4f8", right: "#81c995", wrong: "#f28b82", rightTint: "#1e3a2a", wrongTint: "#4a2424", code: "#3c4043" },
};

const vars = (c: Record<string, string>) => Object.entries(c).map(([k, v]) => `--${k}:${v}`).join(";");

const BASE_CSS = `
:root{${vars(colours.light)};color-scheme:light dark}
@media (prefers-color-scheme:dark){:root{${vars(colours.dark)}}}
*{box-sizing:border-box}
body{margin:0;background:var(--background);color:var(--text);font:18px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:44rem;margin:0 auto;padding:2rem 1rem 4rem}
h1{font-size:1.75rem;line-height:1.2;margin:0 0 .25rem}
a{color:var(--accent)}
:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
`;

export const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const hash = (s: string) => `'sha256-${createHash("sha256").update(s).digest("base64")}'`;

// A whole page. `body` is trusted markup built by the caller with escapeHtml; `script` (optional) runs as a module.
// `dataImages` allows `data:` images (reading figures) and nothing else.
export const page = ({ title, css, body, script, dataImages = false }: { title: string; css: string; body: string; script?: string; dataImages?: boolean }) => {
  const style = BASE_CSS + css;
  const csp = [
    "default-src 'none'", `style-src ${hash(style)}`, script ? `script-src ${hash(script)}` : "", dataImages ? "img-src data:" : "",
    "base-uri 'none'", "form-action 'none'",
  ].filter(Boolean).join("; ");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="referrer" content="no-referrer">
<title>${escapeHtml(title)}</title>
<style>${style}</style>
</head>
<body>
${body}
${script ? `<script type="module">${script}</script>\n` : ""}</body>
</html>
`;
};

// Reads a JSON file and exits with a message when it can't (the scripts' shared CLI start).
export const readJson = (path: string | undefined, usage: string): unknown => {
  if (!path) {
    console.error(usage);
    process.exit(1);
  }
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    console.error(`Can't read ${path}: ${(error as Error).message}`);
    process.exit(1);
  }
};
