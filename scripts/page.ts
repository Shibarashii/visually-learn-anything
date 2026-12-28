// The shell shared by every page (claude/specs/pages.md; quiz.md, reading.md, practice.md): colour tokens
// in light and dark, the brand header and font (specs/brand-identity.md), escaping, and a Content-Security-Policy
// that blocks every request. Inline style and script are allowed by hash, never by 'unsafe-inline'; the font is
// embedded as a data: URI, so the page stays one offline file.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { join } from "node:path";
import { icons as ph } from "@iconify-json/ph";
import { isFramed, langOf, terminalLines, type CodeFrame, type Lang } from "../renderer/src/code.ts";
import { tokenize } from "../renderer/src/syntax.ts";
import { theme } from "../renderer/src/theme.ts";

// Light comes from the renderer theme (Material Calm). Dark uses the brand's dark values (specs/brand-identity.md)
// and Material dark greys. Text keeps 4.5:1 and lines 3:1 on every surface (tested in test/quiz.test.ts).
export const colours = {
  // `rule` is for decorative dividers only (no contrast needed); `check` marks Check-yourself boxes (no blue: that's
  // the worked example's); `selected` tints a chosen quiz option; `face` is the owl's face discs. `keyword`, `string`,
  // `number` and `key` colour code (specs/code-frames.md): the videos' colours in light.
  light: { background: theme.background, surface: theme.surface, text: theme.text, textDim: theme.textDim, line: theme.line, rule: "#dadce0", accent: theme.accent, check: theme.palette.violet.ink, right: theme.palette.green.ink, wrong: theme.palette.rose.ink, rightTint: theme.palette.green.tint, wrongTint: theme.palette.rose.tint, selected: theme.codeHighlight, code: theme.fill, face: theme.codeHighlight, keyword: theme.syntax.keyword, string: theme.syntax.string, number: theme.syntax.number, key: theme.syntax.key },
  dark: { background: "#202124", surface: "#303134", text: "#f8f9fa", textDim: "#bdc1c6", line: "#9aa0a6", rule: "#5f6368", accent: "#8ab4f8", check: "#d7aefb", right: "#81c995", wrong: "#f28b82", rightTint: "#1e3a2a", wrongTint: "#4a2424", selected: "#283d5c", code: "#3c4043", face: "#f8f9fa", keyword: "#d7aefb", string: "#81c995", number: "#fcad70", key: "#78d9ec" },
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

// The bar at the top of every page (specs/pages.md): the lockup, a breadcrumb trail when the page sits in a course
// (course › module › item, the last one this page), and the theme toggle.
export type Crumb = { href: string; label: string };
export const siteHeader = (trail: Crumb[] = []) => `<header class="site"><div class="bar">
${trail.length ? `<a class="logo" href="${escapeHtml(trail[0].href)}">${LOCKUP}</a>` : `<span class="logo">${LOCKUP}</span>`}
${trail.length ? `<nav class="crumbs" aria-label="Breadcrumbs"><ol>${trail.map((c, i) => `<li><a href="${escapeHtml(c.href)}"${i === trail.length - 1 ? ' aria-current="page"' : ""}>${escapeHtml(c.label)}</a></li>`).join("")}</ol></nav>\n` : ""}${TOGGLE}
</div></header>`;

// A Phosphor icon, decorative (the text beside it names the thing).
export const icon = (name: string) => `<svg class="ic" viewBox="0 0 256 256" aria-hidden="true" focusable="false">${ph.icons[name].body}</svg>`;

// What a page sits in: the bar's trail and, inside a module, the sidebar. Page builders pass data; the shell owns the
// markup, so every page's bar and sidebar are the same.
// `done` is an item's progress key (specs/pages.md, "progress"); `item` on a frame is the page's own, and `mark`
// ends the page with a "Mark as complete" button (readings and practices).
export type SideLink = { label: string; href: string; icon?: string; current?: boolean; done?: string };
export type Side = { label: string; top: SideLink; glossary?: SideLink; groups: { title: string; links: SideLink[] }[] };
export type Frame = { trail?: Crumb[]; side?: Side; item?: string; mark?: boolean };
// What the progress script shows on a done item; hidden until then, and without the script.
export const TICK = `<span class="tick" hidden>${icon("check-circle")}<span class="vh">Completed</span></span>`;
export const doneAttr = (key?: string) => (key ? ` data-done="${escapeHtml(key)}"` : "");
// A bar over these items' keys, "N of M items done"; hidden until the progress script fills it in.
export const countBar = (keys: string[], label: string) => `<p class="count" hidden data-count="${escapeHtml(JSON.stringify(keys))}"><progress aria-label="${escapeHtml(label)}"></progress><span></span></p>`;
// A toggle (`aria-pressed`): its label stays the same and the pressed state shows as a filled button with a check.
const MARK = `<p class="mark"><button id="mark" type="button" hidden aria-pressed="false">${icon("check-circle")}<span>Mark as complete</span></button></p>`;
const sideLink = (l: SideLink) => `<a href="${escapeHtml(l.href)}"${l.current ? ' aria-current="page"' : ""}${doneAttr(l.done)}>${l.icon ? icon(l.icon) : ""}<span>${escapeHtml(l.label)}</span>${l.done ? TICK : ""}</a>`;
const keysOf = (side: Side) => side.groups.flatMap((g) => g.links.flatMap((l) => (l.done ? [l.done] : [])));
export const sidebar = (side: Side) => `<nav class="side" aria-label="${escapeHtml(side.label)}">
<p class="side-top">${sideLink(side.top)}</p>
${keysOf(side).length ? `${countBar(keysOf(side), `${side.label} progress`)}\n` : ""}${side.glossary ? `<p class="side-glossary">${sideLink(side.glossary)}</p>\n` : ""}${side.groups.map((g) => `<details open><summary>${icon("caret-down")}<span>${escapeHtml(g.title)}</span></summary>\n<ol>${g.links.map((l) => `<li>${sideLink(l)}</li>`).join("")}</ol></details>`).join("\n")}
</nav>`;

// The light/dark toggle: the learner's pick, kept in localStorage for every page, wins over the system setting.
// The button stays hidden without JavaScript, where the page follows prefers-color-scheme as before.
export const THEME_SCRIPT = `const r=document.documentElement,k="vla-theme";
try{const t=localStorage.getItem(k);if(t)r.dataset.theme=t}catch{}
const dark=()=>r.dataset.theme?r.dataset.theme==="dark":matchMedia("(prefers-color-scheme: dark)").matches;
addEventListener("DOMContentLoaded",()=>{const b=document.getElementById("theme");b.hidden=false;const sync=()=>b.setAttribute("aria-pressed",String(dark()));sync();
b.onclick=()=>{r.dataset.theme=dark()?"light":"dark";try{localStorage.setItem(k,r.dataset.theme)}catch{}sync()}});`;

// The sidebar keeps its place between pages of a module (specs/pages.md, T49): runs right after the sidebar, before the
// first paint. It restores the scroll and the lessons the learner collapsed (this tab only, keyed by the module page's
// address), opens the current item's lesson, scrolls the current item into view if it's out of it, and saves on leaving.
export const SIDE_SCRIPT = `{const n=document.currentScript.previousElementSibling,k="vla-side:"+n.querySelector(".side-top a").href,d=[...n.querySelectorAll("details")];
let v=null;try{v=JSON.parse(sessionStorage.getItem(k))}catch{}
if(v)for(const i of v.closed)if(d[i])d[i].open=false;
const c=n.querySelector("[aria-current=page]"),l=c&&c.closest("details");if(l)l.open=true;
if(v)n.scrollTop=v.top;
if(c){const a=c.getBoundingClientRect(),b=n.getBoundingClientRect();if(a.top<b.top||a.bottom>b.bottom)n.scrollTop+=a.top-b.top-b.height/3}
addEventListener("pagehide",()=>{try{sessionStorage.setItem(k,JSON.stringify({top:n.scrollTop,closed:d.flatMap((e,i)=>e.open?[]:[i])}))}catch{}})}`;

// Progress (specs/pages.md, "progress"): one localStorage key per done item, named by the `data-done` attributes the
// frame writes. It shows each done item's check, fills each `data-count` bar and wires "Mark as complete";
// `document.vlaDone(on)` marks or unmarks the page's own item (`<main data-item>`). With storage blocked it does nothing, and everything it shows stays hidden.
export const PROGRESS_SCRIPT = `let s;try{s=localStorage;s.length}catch{s=null}
if(s){const has=k=>s.getItem(k)==="1";
const paint=()=>{for(const e of document.querySelectorAll("[data-done]"))e.querySelector(".tick").hidden=!has(e.dataset.done);
for(const e of document.querySelectorAll("[data-count]")){const k=JSON.parse(e.dataset.count),n=k.filter(has).length,p=e.querySelector("progress");p.max=k.length;p.value=n;e.lastChild.textContent=n+" of "+k.length+" items done";e.hidden=false}
const b=document.getElementById("mark"),i=document.querySelector("main").dataset.item;if(b&&i){b.hidden=false;b.setAttribute("aria-pressed",String(has(i)));b.onclick=()=>document.vlaDone(b.getAttribute("aria-pressed")!=="true")}};
document.vlaDone=(on=true)=>{const k=document.querySelector("main").dataset.item;if(!k)return;try{on?s.setItem(k,"1"):s.removeItem(k)}catch{}paint()};
addEventListener("DOMContentLoaded",paint);addEventListener("pageshow",e=>{if(e.persisted)paint()});addEventListener("storage",paint)}`;

// Page scripts written as TypeScript files here: types stripped, imports dropped (they only point at each other and at
// types), joined into one module script.
export const inlineScript = (...files: string[]) => files
  .map((f) => stripTypeScriptTypes(readFileSync(join(import.meta.dirname, f), "utf8")))
  .map((code) => code.replace(/^\s*import\s[^;]*;\s*$/gm, ""))
  .join("\n");

// "Something's off here" (specs/pages.md, "flags"), on every page that is an item. Outside <main>, so no page kind's
// CSS reaches it; hidden until its script finds it can store a flag.
export const flagScript = () => inlineScript("flags.ts", "flags-page.ts");
const FLAGS = `<button id="flag" type="button" hidden aria-haspopup="dialog">${icon("flag")}<span>Something's off here<span id="flag-count"></span></span></button>
<p id="flag-saved" class="vh" role="status"></p>
<dialog id="flags" aria-labelledby="flags-title">
<div class="flag-top"><h1 id="flags-title">Something's off here</h1><button id="flag-close" type="button" aria-label="Close">${icon("x")}</button></div>
<form>
<p id="flag-at"></p>
<label for="flag-note">What's wrong? (optional)</label>
<textarea id="flag-note" rows="3" maxlength="300" autofocus aria-describedby="flag-at"></textarea>
<p><button type="submit">Save flag</button></p>
</form>
<p id="flag-said" role="status"></p>
<section id="flag-list" aria-labelledby="flag-list-title" hidden>
<h2 id="flag-list-title">Your flags</h2>
<ul></ul>
<template id="flag-row"><li><span></span><button type="button">${icon("trash")}Delete</button></li></template>
<button id="flag-copy" type="button">Copy flags</button>
<textarea id="flag-copied" readonly rows="4" aria-label="Flags to copy" hidden></textarea>
</section>
<p class="flag-how">Flags stay in this browser. Copy them and paste them into your chat with Claude.</p>
</dialog>
`;

const vars = (c: Record<string, string>) => Object.entries(c).map(([k, v]) => `--${k}:${v}`).join(";");

// Three tiers (specs/pages.md, "Style isolation"). The fonts and colour tokens are unlayered. The shell's element
// defaults sit in `@layer base` and each page kind's CSS in `@layer page`, which beats base whatever the selectors.
// The chrome (bar, sidebar, frame, skip link) is unlayered, so any layered rule loses to it, and it sets every box
// property it relies on: a page's `button{…}` or `h2{…}` can't reach the toggle or the sidebar. Type follows the
// reading research in claude/specs/reading.md ("Look"): 18px, line height 1.6, about 70 characters a line.
const FONT_STACK = `"Google Sans Flex",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif`;
const TOKENS_CSS = `@layer base, page;
@font-face{font-family:"Google Sans Flex";font-weight:100 1000;font-display:swap;src:url(data:font/woff2;base64,${FONT}) format("woff2")}
:root{${vars(colours.light)};color-scheme:light}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){${vars(colours.dark)};color-scheme:dark}}
:root[data-theme=dark]{${vars(colours.dark)};color-scheme:dark}
`;
const BASE_CSS = `@layer base{
:where(*,*::before,*::after){box-sizing:border-box}
body{margin:0;background:var(--background);color:var(--text);font:18px/1.6 ${FONT_STACK}}
main{max-width:38rem;margin:0 auto;padding:1.5rem 0 4rem}
.with-side>main{margin:0}
main:focus{outline:none}
h1{font-size:2rem;line-height:1.2;font-weight:600;letter-spacing:-.01em;margin:0 0 .35rem}
h2{font-size:1.4rem;line-height:1.3;font-weight:600}
p{margin:0 0 1.1em}
a{color:var(--accent);text-underline-offset:.15em}
:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
}
`;
const CHROME_CSS = `
.skip{position:absolute;top:.5rem;left:1rem;z-index:2;box-sizing:border-box;margin:0;padding:.5rem 1rem;border:2px solid var(--accent);border-radius:8px;background:var(--background);color:var(--text);font:600 1rem/1.4 ${FONT_STACK};text-decoration:none}
.skip:not(:focus){clip-path:inset(50%);width:1px;height:1px;overflow:hidden;white-space:nowrap;padding:0;border:0}
.site{display:block;box-sizing:border-box;margin:0;padding:0;border:0;border-bottom:1px solid var(--rule);background:none;color:var(--text);font:400 .95rem/1.6 ${FONT_STACK}}
.bar{box-sizing:border-box;max-width:76rem;margin:0 auto;padding:.5rem 1rem;display:flex;flex-wrap:wrap;align-items:center;gap:.25rem 1.25rem}
.logo{display:flex;align-items:center;gap:.5rem;margin:0;padding:0;font-weight:500;color:var(--text);text-decoration:none;flex:none}
.logo svg{display:block;width:28px;height:28px;flex:none}
.logo b{font-weight:500;color:var(--accent)}
.owl-head{fill:var(--accent)} .owl-face{fill:var(--face)} .owl-ink{fill:#202124}
.crumbs{flex:1 1 0;min-width:0;margin:0;padding:0}
.crumbs ol{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;align-items:center;gap:.1rem .4rem}
.crumbs li{display:flex;align-items:center;gap:.4rem;min-width:0;margin:0;padding:0}
.crumbs li+li::before{content:"›" / "";color:var(--textDim)}
.crumbs a{color:var(--textDim);text-decoration:underline;text-underline-offset:.15em;display:inline-block;max-inline-size:12rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:bottom}
.crumbs a[aria-current]{color:var(--text);font-weight:600;text-decoration:none;max-inline-size:none;white-space:normal}
.theme{box-sizing:border-box;flex:none;display:grid;place-items:center;width:44px;height:44px;min-width:0;min-height:0;margin:0 0 0 auto;padding:0;border:1px solid var(--line);border-radius:50%;background:none;color:var(--text);font:inherit;cursor:pointer;filter:none;opacity:1;box-shadow:none}
[hidden]{display:none!important}
.theme svg{display:block;width:22px;height:22px}
.frame{box-sizing:border-box;max-width:76rem;margin:0 auto;padding:0 1rem}
.with-side{display:grid;grid-template-columns:17rem minmax(0,1fr);gap:3rem;align-items:start}
.side{box-sizing:border-box;position:sticky;top:0;max-height:100vh;max-height:100dvh;overflow:auto;scrollbar-gutter:stable;overscroll-behavior:contain;margin:0;padding:1.5rem 0 2rem;border:0;background:none;color:var(--text);font:400 .92rem/1.45 ${FONT_STACK}}
:is(.site,.side) ::before,:is(.site,.side) ::after{content:none}
.side details{margin:0;padding:0;border:0;border-radius:0;background:none}
.side summary{box-sizing:border-box;display:flex;background:none;gap:.4rem;align-items:flex-start;margin:1.2rem 0 .4rem;padding:.2rem .6rem;border:0;border-radius:8px;list-style:none;font-size:.8rem;line-height:1.45;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:var(--textDim);cursor:pointer}
.side summary::-webkit-details-marker{display:none}
.side summary:hover{background:var(--surface)}
.side summary .ic{width:14px;height:14px;margin:.15rem 0 0;rotate:0deg}
.side details:not([open])>summary .ic{rotate:-90deg}
@media (prefers-reduced-motion:no-preference){.side summary .ic{transition:rotate .2s}}
.side ol{list-style:none;margin:0;padding:0 0 0 calc(14px + .4rem)}
.side li,.side-top,.side-glossary{margin:0;padding:0} .side-glossary{margin-top:.8rem}
.side a{display:flex;gap:.5rem;align-items:flex-start;margin:0;padding:.45rem .6rem;border:0;border-radius:8px;background:none;color:var(--text);font-weight:400;text-decoration:none}
.side-top a{font-weight:600}
.side a:hover{background:var(--surface)}
.side a[aria-current=page]{background:var(--selected);font-weight:600}
.side .ic{display:block;width:18px;height:18px;flex:none;margin:.1rem 0 0;color:var(--textDim)}
.side .tick{flex:none;margin:0 0 0 auto}.side .tick .ic{color:var(--right)}
.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.count{display:grid;gap:.3rem;margin:.4rem 0 0;padding:0;font-size:.85rem;color:var(--textDim)}.side .count{padding:0 .6rem}
.count progress{display:block;width:100%;margin:0;accent-color:var(--accent)}
.mark{margin:2.5rem 0 0;padding:0}
#mark{box-sizing:border-box;display:inline-flex;gap:.5rem;align-items:center;min-height:44px;margin:0;padding:.6rem 1.2rem;border:2px solid var(--accent);border-radius:999px;background:none;color:var(--accent);font:600 1rem/1.2 ${FONT_STACK};cursor:pointer}
#mark .ic{width:20px;height:20px;flex:none;opacity:.35}
#mark[aria-pressed=true]{background:var(--accent);color:var(--surface)}#mark[aria-pressed=true] .ic{opacity:1}
#mark:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
#flag{box-sizing:border-box;position:fixed;z-index:1;right:1rem;bottom:1rem;display:inline-flex;gap:.5rem;align-items:center;min-height:44px;min-width:44px;margin:0;padding:.5rem 1rem;border:1px solid var(--line);border-radius:999px;background:var(--surface);color:var(--text);font:500 .9rem/1.2 ${FONT_STACK};cursor:pointer}
#flag:hover{border-color:var(--accent)}
#flag .ic{width:20px;height:20px;flex:none;color:var(--accent)}
html:has(#flag){scroll-padding-bottom:5rem}
#flags{box-sizing:border-box;width:min(32rem,calc(100vw - 2rem));max-height:calc(100dvh - 2rem);overflow:auto;padding:1.25rem 1.5rem;border:1px solid var(--line);border-radius:14px;background:var(--background);color:var(--text);font:400 1rem/1.5 ${FONT_STACK};overscroll-behavior:contain}
#flags::backdrop{background:rgb(0 0 0/.5);overflow:hidden;overscroll-behavior:contain}
.flag-top{display:flex;gap:1rem;align-items:center;justify-content:space-between;margin:-.5rem -.75rem .25rem 0}
#flags h1{margin:0;font-size:1.3rem;line-height:1.3;font-weight:600}
#flags h2{margin:0 0 .4rem;font-size:1rem;font-weight:600}
#flags p{margin:0 0 .75rem;padding:0;overflow-wrap:anywhere}
#flags label{display:block;margin:0 0 .3rem;font-weight:500}
#flags textarea{resize:vertical;box-sizing:border-box;display:block;width:100%;min-height:44px;margin:0 0 .75rem;padding:.5rem .65rem;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--text);font:400 1rem/1.4 ${FONT_STACK}}
#flags button{box-sizing:border-box;min-height:44px;margin:0;padding:.5rem 1.1rem;border:1.5px solid var(--accent);border-radius:999px;background:none;color:var(--accent);font:600 .95rem/1.2 ${FONT_STACK};cursor:pointer}
#flags button[type=submit]{background:var(--accent);color:var(--background)}
#flags #flag-close{display:grid;place-items:center;flex:none;width:44px;padding:0;border-color:transparent;color:var(--textDim)}
#flags #flag-close:hover{background:var(--surface);border-color:var(--line);color:var(--text)}
#flags .ic{display:block;width:20px;height:20px;flex:none}
#flag-list{margin:0 0 1rem;padding:.75rem 0 0;border-top:1px solid var(--rule)}
#flag-list ul{list-style:none;margin:0 0 .75rem;padding:0}
#flag-list li{display:flex;gap:.75rem;align-items:center;justify-content:space-between;margin:0;padding:.35rem 0}
#flag-list li span{min-width:0;overflow-wrap:anywhere}
#flags li button{display:inline-flex;gap:.35rem;align-items:center;flex:none;padding:.4rem .8rem;border-color:transparent;color:var(--wrong);font-size:.85rem}
#flags li button:hover{background:var(--wrongTint);border-color:var(--wrong)}
#flags li .ic{width:18px;height:18px}
#flag-copied{margin:.75rem 0 0}
#flags .flag-how{margin:0;font-size:.88rem;color:var(--textDim)}
:is(#flag,#flags :is(textarea,button)):focus-visible{outline:3px solid var(--accent);outline-offset:2px}
@media (max-width:48rem){#flag{padding:.5rem;justify-content:center}#flag>span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}}
:is(.site,.side,.skip) :focus-visible,.skip:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
@media (max-width:56rem){.with-side{grid-template-columns:minmax(0,1fr);gap:0}.side{position:static;max-height:none;scrollbar-gutter:auto;order:2;border-top:1px solid var(--rule)}}
@media (max-width:48rem){.crumbs{order:1;flex-basis:100%}.crumbs a{max-inline-size:9rem}}
@media (forced-colors:active){.crumbs a[aria-current],.side a[aria-current=page]{text-decoration:underline}}
@media print{.crumbs,.theme,.side,.skip,.mark,#flag{display:none}.with-side{display:block}.bar{max-width:none;padding:0}}
`;

export const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const hash = (s: string) => `'sha256-${createHash("sha256").update(s).digest("base64")}'`;

// A whole page. `body` is the trusted content of `<main>`, built by the caller with escapeHtml; `css` is the page
// kind's own, layered below the chrome; `frame` places it in a course (the bar's trail, the module sidebar).
// `script` (optional) runs as a module. `dataImages` allows `data:` images (reading figures) and nothing else;
// `media` allows the page's own video and inline `data:` captions (the video page).
export const page = ({ title, css, body, script, dataImages = false, media = false, frame = {} }: { title: string; css: string; body: string; script?: string; dataImages?: boolean; media?: boolean; frame?: Frame }) => {
  const style = `${TOKENS_CSS}${BASE_CSS}${CHROME_CSS}@layer page{${css}}\n`;
  const csp = [
    "default-src 'none'", `style-src ${hash(style)}`, "font-src data:", `script-src ${hash(THEME_SCRIPT)} ${hash(PROGRESS_SCRIPT)}${frame.side ? ` ${hash(SIDE_SCRIPT)}` : ""}${script ? ` ${hash(script)}` : ""}${frame.item ? ` ${hash(flagScript())}` : ""}`, dataImages ? "img-src data:" : "", media ? "media-src 'self' data:" : "",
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
<script>${PROGRESS_SCRIPT}</script>
</head>
<body>
${frame.side ? `<a class="skip" href="#content">Skip to content</a>\n` : ""}${siteHeader(frame.trail)}
<div class="frame${frame.side ? " with-side" : ""}">
${frame.side ? `${sidebar(frame.side)}\n<script>${SIDE_SCRIPT}</script>\n` : ""}<main id="content"${frame.side ? ' tabindex="-1"' : ""}${frame.item ? ` data-item="${escapeHtml(frame.item)}"` : ""}>
${body}
${frame.mark ? `${MARK}\n` : ""}</main>
</div>
${script ? `<script type="module">${script}</script>\n` : ""}${frame.item ? `${FLAGS}<script type="module">${flagScript()}</script>\n` : ""}</body>
</html>
`;
};

// Code on reading and practice pages (claude/specs/code-frames.md): a page kind puts this in its own CSS.
export const CODE_CSS = `
code{font-family:ui-monospace,"JetBrains Mono",monospace;font-size:.86em}
:not(pre)>code{background:var(--code);padding:.1em .35em;border-radius:4px}
pre{background:var(--code);border:1px solid var(--rule);padding:.85rem 1rem;border-radius:10px;overflow-x:auto;line-height:1.5}
figure.code{margin:1rem 0;border:1px solid var(--line);border-radius:10px;overflow:hidden;background:var(--surface)}
figure.code>figcaption{display:flex;margin:0;background:var(--code);border-bottom:1px solid var(--rule);color:var(--text);font-size:.85rem;line-height:1.4}
figure.code>figcaption span{display:flex;gap:.45rem;align-items:center;min-width:0;padding:.45rem .9rem;overflow-wrap:anywhere}
figure.code.editor>figcaption span{background:var(--surface);border-right:1px solid var(--rule);font-family:ui-monospace,"JetBrains Mono",monospace}
figure.code .ic{width:16px;height:16px;flex:none;fill:currentColor;color:var(--textDim)}
figure.code>pre{margin:0;border:0;border-radius:0;background:none}
.ln::before{content:attr(data-n) "  ";content:attr(data-n) "  " / "";color:var(--textDim)}
.cmd::before{content:"$ ";content:"$ " / "";color:var(--textDim)}
.more::before{content:"  ";content:"  " / ""}
.tk-comment,.out{color:var(--textDim)}
.tk-keyword{color:var(--keyword)} .tk-string{color:var(--string)} .tk-number{color:var(--number)} .tk-key{color:var(--key)}
@media print{pre,code,figure.code,figure.code *,figure.code ::before{color:#000!important;background:#fff!important}figure.code{border-color:#000;break-inside:avoid}figure.code>pre{white-space:pre-wrap}}
`;

const LANG_NAME: Record<Lang, string> = { python: "Python", javascript: "JavaScript", typescript: "TypeScript", json: "JSON", yaml: "YAML", dockerfile: "Dockerfile", go: "Go", rust: "Rust" };
const TERMINAL_CLASS = { command: "cmd", more: "more", comment: "tk-comment", output: "out" } as const;
// The block's lines as HTML. A string or comment over several lines gets a span on each.
const coloured = (code: string, lang: Lang | undefined) => (lang ? tokenize(code, lang) : [{ text: code, kind: "plain" as const }])
  .map((t) => (t.kind === "plain" ? escapeHtml(t.text) : t.text.split("\n").map((l) => (l ? `<span class="tk-${t.kind}">${escapeHtml(l)}</span>` : "")).join("\n")))
  .join("").split("\n");

// One code block in the frame that says where it lives, or today's plain box. Line numbers and the `$` are drawn by
// CSS, so selecting and copying takes only the code.
export const codeBlock = (code: string, frame: CodeFrame = {}): string => {
  if (!isFramed(frame)) return `<pre><code>${escapeHtml(code)}</code></pre>`;
  const figure = (look: string, name: string, title: string, lines: string[]) =>
    `<figure class="code ${look}"><figcaption><span>${icon(name)}${escapeHtml(title)}</span></figcaption><pre><code>${lines.join("\n")}</code></pre></figure>`;
  if (frame.terminal) return figure("terminal", "terminal-window", "Terminal", terminalLines(code).map((l) => (l.text ? `<span class="${TERMINAL_CLASS[l.kind]}">${escapeHtml(l.text)}</span>` : "")));
  const lang = langOf(frame);
  const lines = coloured(code, lang);
  const width = frame.line === undefined ? 0 : String(frame.line + lines.length - 1).length;
  return figure("editor", "file-code", frame.file ?? LANG_NAME[frame.lang!], lines.map((line, i) =>
    `${frame.line === undefined ? "" : `<span class="ln" data-n="${String(frame.line + i).padStart(width)}"></span>`}${line}`));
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
