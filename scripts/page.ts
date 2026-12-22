// The shell shared by the quiz, reading, module and course pages (claude/specs/quiz.md, reading.md): colour tokens
// in light and dark, the brand header and font (specs/brand-identity.md), escaping, and a Content-Security-Policy
// that blocks every request. Inline style and script are allowed by hash, never by 'unsafe-inline'; the font is
// embedded as a data: URI, so the page stays one offline file.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { icons as ph } from "@iconify-json/ph";
import { theme } from "../renderer/src/theme.ts";

// Light comes from the renderer theme (Material Calm). Dark uses the brand's dark values (specs/brand-identity.md)
// and Material dark greys. Text keeps 4.5:1 and lines 3:1 on every surface (tested in test/quiz.test.ts).
export const colours = {
  // `rule` is for decorative dividers only (no contrast needed); `check` marks Check-yourself boxes (no blue: that's
  // the worked example's); `selected` tints a chosen quiz option; `face` is the owl's face discs.
  light: { background: theme.background, surface: theme.surface, text: theme.text, textDim: theme.textDim, line: theme.line, rule: "#dadce0", accent: theme.accent, check: theme.palette.violet.ink, right: theme.palette.green.ink, wrong: theme.palette.rose.ink, rightTint: theme.palette.green.tint, wrongTint: theme.palette.rose.tint, selected: theme.codeHighlight, code: theme.fill, face: theme.codeHighlight },
  dark: { background: "#202124", surface: "#303134", text: "#f8f9fa", textDim: "#bdc1c6", line: "#9aa0a6", rule: "#5f6368", accent: "#8ab4f8", check: "#d7aefb", right: "#81c995", wrong: "#f28b82", rightTint: "#1e3a2a", wrongTint: "#4a2424", selected: "#283d5c", code: "#3c4043", face: "#f8f9fa" },
};

// Google Sans Flex, Latin, weight axis only (~50 KB; OFL). Other scripts fall back to system-ui glyph by glyph.
const FONT = readFileSync(new URL(import.meta.resolve("@fontsource-variable/google-sans-flex/files/google-sans-flex-latin-wght-normal.woff2"))).toString("base64");

// The brand lockup (docs/brand/owl.svg): owl, then "Visually" in brand blue and "Learn Anything" in ink.
const LOCKUP = `<svg viewBox="0 0 160 160" aria-hidden="true" focusable="false">
<path class="owl-head" d="M80 22C96 14 120 12 136 22C150 34 154 56 152 80C150 118 120 148 80 148C40 148 10 118 8 80C6 56 10 34 24 22C40 12 64 14 80 22Z"/>
<path class="owl-face" d="M80 59A30 30 0 1 0 80 89A30 30 0 1 0 80 59Z"/>
<path class="owl-ink" fill-rule="evenodd" d="M43 76A13 13 0 1 0 69 76A13 13 0 1 0 43 76ZM91 76A13 13 0 1 0 117 76A13 13 0 1 0 91 76ZM56 71A4 4 0 1 0 64 71A4 4 0 1 0 56 71ZM104 71A4 4 0 1 0 112 71A4 4 0 1 0 104 71Z"/>
<path class="owl-ink" d="M74 54H86L80 84Z"/>
</svg><span><b>Visually</b> Learn Anything</span>`;
const TOGGLE = `<button id="theme" class="theme" type="button" aria-label="Dark mode" aria-pressed="false" hidden><svg viewBox="0 0 256 256" aria-hidden="true" focusable="false">${ph.icons["circle-half"].body}</svg></button>`;

// The bar at the top of every page (curriculum "Pages"): the lockup, a breadcrumb trail when the page sits in a
// course (course › module › item, the last one this page), and the theme toggle. `module.ts index` also writes it
// into quiz, reading and practice pages, which are built before the course around them exists.
export type Crumb = { href: string; label: string };
export const siteHeader = (trail: Crumb[] = []) => `<header class="site"><div class="bar">
${trail.length ? `<a class="logo" href="${escapeHtml(trail[0].href)}">${LOCKUP}</a>` : `<span class="logo">${LOCKUP}</span>`}
${trail.length ? `<nav class="crumbs" aria-label="Breadcrumbs"><ol>${trail.map((c, i) => `<li><a href="${escapeHtml(c.href)}"${i === trail.length - 1 ? ' aria-current="page"' : ""}>${escapeHtml(c.label)}</a></li>`).join("")}</ol></nav>\n` : ""}${TOGGLE}
</div></header>`;
// Swaps a built page's bar for a new one; the bar holds no style, so the page's CSP hashes still hold.
export const withHeader = (html: string, trail: Crumb[]) => html.replace(/<header class="site">[^]*?<\/header>/, siteHeader(trail));

// The light/dark toggle: the learner's pick, kept in localStorage for every page, wins over the system setting.
// The button stays hidden without JavaScript, where the page follows prefers-color-scheme as before.
export const THEME_SCRIPT = `const r=document.documentElement,k="vla-theme";
try{const t=localStorage.getItem(k);if(t)r.dataset.theme=t}catch{}
const dark=()=>r.dataset.theme?r.dataset.theme==="dark":matchMedia("(prefers-color-scheme: dark)").matches;
addEventListener("DOMContentLoaded",()=>{const b=document.getElementById("theme");b.hidden=false;const sync=()=>b.setAttribute("aria-pressed",String(dark()));sync();
b.onclick=()=>{r.dataset.theme=dark()?"light":"dark";try{localStorage.setItem(k,r.dataset.theme)}catch{}sync()}});`;

const vars = (c: Record<string, string>) => Object.entries(c).map(([k, v]) => `--${k}:${v}`).join(";");

// Type follows the reading research in claude/specs/reading.md ("Look"): 18px, line height 1.6, about 70
// characters a line, headings that stand out for scanning.
const BASE_CSS = `
@font-face{font-family:"Google Sans Flex";font-weight:100 1000;font-display:swap;src:url(data:font/woff2;base64,${FONT}) format("woff2")}
:root{${vars(colours.light)};color-scheme:light}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){${vars(colours.dark)};color-scheme:dark}}
:root[data-theme=dark]{${vars(colours.dark)};color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:var(--background);color:var(--text);font:18px/1.6 "Google Sans Flex",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:38rem;margin:0 auto;padding:0 1rem}
main{padding-top:1.5rem;padding-bottom:4rem}
.site{border-bottom:1px solid var(--rule)}
.bar{max-width:76rem;margin:0 auto;padding:.5rem 1rem;display:flex;flex-wrap:wrap;align-items:center;gap:.25rem 1.25rem;font-size:.95rem}
.logo{display:flex;align-items:center;gap:.5rem;font-weight:500;color:var(--text);text-decoration:none;flex:none}
.logo svg{width:28px;height:28px;flex:none}
.logo b{font-weight:500;color:var(--accent)}
.crumbs{flex:1 1 0;min-width:0}
.crumbs ol{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;align-items:center;gap:.1rem .4rem}
.crumbs li{display:flex;align-items:center;gap:.4rem;min-width:0}
.crumbs li+li::before{content:"›" / "";color:var(--textDim)}
.crumbs a{color:var(--textDim);text-decoration:underline;text-underline-offset:.15em;display:inline-block;max-inline-size:12rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:bottom}
.crumbs a[aria-current]{color:var(--text);font-weight:600;text-decoration:none;max-inline-size:none;white-space:normal}
@media (max-width:48rem){.crumbs{order:1;flex-basis:100%}.crumbs a{max-inline-size:9rem}}
@media (forced-colors:active){.crumbs a[aria-current]{text-decoration:underline}}
@media print{.crumbs,.theme{display:none}}
.theme{margin-inline-start:auto;display:grid;place-items:center;width:44px;height:44px;border:1px solid var(--line);border-radius:50%;background:none;color:var(--text);cursor:pointer}
.theme[hidden]{display:none}
.theme svg{width:22px;height:22px}
.owl-head{fill:var(--accent)} .owl-face{fill:var(--face)} .owl-ink{fill:#202124}
h1{font-size:2rem;line-height:1.2;font-weight:600;letter-spacing:-.01em;margin:0 0 .35rem}
h2{font-size:1.4rem;line-height:1.3;font-weight:600}
p{margin:0 0 1.1em}
a{color:var(--accent);text-underline-offset:.15em}
:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
`;

export const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const hash = (s: string) => `'sha256-${createHash("sha256").update(s).digest("base64")}'`;

// A whole page. `body` is trusted markup built by the caller with escapeHtml; `script` (optional) runs as a module.
// `dataImages` allows `data:` images (reading figures) and nothing else; `media` allows the page's own video and inline
// `data:` captions (the video page).
export const page = ({ title, css, body, script, dataImages = false, media = false, trail }: { title: string; css: string; body: string; script?: string; dataImages?: boolean; media?: boolean; trail?: Crumb[] }) => {
  const style = BASE_CSS + css;
  const csp = [
    "default-src 'none'", `style-src ${hash(style)}`, "font-src data:", `script-src ${hash(THEME_SCRIPT)}${script ? ` ${hash(script)}` : ""}`, dataImages ? "img-src data:" : "", media ? "media-src 'self' data:" : "",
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
<script>${THEME_SCRIPT}</script>
</head>
<body>
${siteHeader(trail)}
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
