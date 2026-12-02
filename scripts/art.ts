// Fetched vector art (ADR 0008): find a drawing of one object, look at it, save it cleaned and credited.
// Usage:
//   node scripts/art.ts <word>…                         → searches Iconify and Bioicons, writes vla-out/art/<word>/sheet.png
//   node scripts/art.ts save <candidate> <dir> <name>   → copies a candidate (e.g. vla-out/art/antibody/art/c3) to <dir>/art/<name>.*
// Every file is rewritten through an allow-list as it's downloaded, and drawings with text in them are refused.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { XMLBuilder, XMLParser } from "fast-xml-parser";
import type { Part, Storyboard } from "../renderer/src/storyboard.ts";

// Licences that let a video use a drawing with a credit. Not CC-BY-SA (it would bind the whole video) or NC.
export const LICENCES = ["CC0-1.0", "Unlicense", "MIT", "ISC", "BSD", "BSD-2-Clause", "BSD-3-Clause", "Apache-2.0", "CC-BY-3.0", "CC-BY-4.0"];
export type Credit = { title: string; author: string; licence: string; url: string };
// Simple mode's layers, painted bottom to top in the part's surface, tint and line colours.
export const LAYERS = ["surface", "fill", "line"] as const;
type Layer = (typeof LAYERS)[number];

// The allow-list: drawing elements and their presentation attributes, nothing that runs, links out or writes text.
const ELEMENTS = new Set(["svg", "g", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon", "defs", "linearGradient",
  "radialGradient", "stop", "use", "clipPath", "mask", "symbol"]);
const TEXT = new Set(["text", "tspan", "textPath"]);
const ATTRIBUTES = new Set(["id", "d", "x", "y", "x1", "y1", "x2", "y2", "cx", "cy", "r", "rx", "ry", "fx", "fy", "fr", "width", "height",
  "points", "transform", "viewBox", "preserveAspectRatio", "fill", "fill-opacity", "fill-rule", "stroke", "stroke-width", "stroke-opacity",
  "stroke-linecap", "stroke-linejoin", "stroke-miterlimit", "stroke-dasharray", "stroke-dashoffset", "opacity", "clip-path", "clip-rule",
  "mask", "offset", "stop-color", "stop-opacity", "gradientUnits", "gradientTransform", "spreadMethod", "maskUnits", "maskContentUnits",
  "clipPathUnits", "display", "visibility", "vector-effect", "href", "xlink:href", "xmlns", "xmlns:xlink"]);
const PAINTS = ["fill", "stroke", "stop-color"];

type Node = { [tag: string]: Node[] } & { ":@"?: Record<string, string>; "#text"?: string };
const options = { preserveOrder: true, ignoreAttributes: false, attributeNamePrefix: "", processEntities: false, parseTagValue: false, trimValues: true };
const tagOf = (node: Node) => Object.keys(node).find((k) => k !== ":@")!;

// A url(...) may only point inside the file, an href only at an id in it.
const safeValue = (name: string, value: string) =>
  name === "href" || name === "xlink:href" ? /^#[\w.-]+$/.test(value)
    : !/url\(/i.test(value) || /^url\(\s*['"]?#[\w.-]+['"]?\s*\)$/i.test(value);

const declarations = (css: string) =>
  Object.fromEntries(css.split(";").map((d) => d.split(":").map((x) => x.trim())).filter(([k, v]) => k && v).map(([k, v]) => [k.toLowerCase(), v]));

// `.a, .b { fill: #fff }` rules from <style>, by class. ponytail: plain class selectors only (what editors export).
const classRules = (nodes: Node[]) => {
  const rules: Record<string, Record<string, string>> = {};
  const walk = (list: Node[]) => {
    for (const node of list) {
      const tag = tagOf(node);
      if (tag === "#text") continue;
      if (tag === "style") {
        const css = node.style.map((t) => t["#text"] ?? "").join("");
        for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
          for (const sel of selectors.split(",").map((x) => x.trim())) if (/^\.[\w-]+$/.test(sel)) Object.assign((rules[sel.slice(1)] ??= {}), declarations(body));
        }
      } else walk(node[tag]);
    }
  };
  walk(nodes);
  return rules;
};

const hasText = (nodes: Node[]): boolean => nodes.some((node) => {
  const tag = tagOf(node);
  return TEXT.has(tag) || (tag !== "#text" && hasText(node[tag]));
});

// Rewrites an SVG through the allow-list. Class and style rules become attributes, so nothing needs a <style>.
// Throws on text (a label baked into a drawing) and on files without a size.
export const clean = (svg: string): string => {
  const tree: Node[] = new XMLParser(options).parse(svg);
  const root = tree.find((n) => tagOf(n) === "svg");
  if (!root) throw new Error("not an SVG");
  if (hasText(tree)) throw new Error("has text in it");
  const rules = classRules(tree);
  const keep = (list: Node[]): Node[] => list.flatMap((node) => {
    const tag = tagOf(node);
    if (!ELEMENTS.has(tag)) return [];
    const given = node[":@"] ?? {};
    const merged: Record<string, string> = { ...given };
    for (const c of (given.class ?? "").split(/\s+/)) Object.assign(merged, rules[c]);
    Object.assign(merged, declarations(given.style ?? ""));
    const attrs = Object.fromEntries(Object.entries(merged).filter(([k, v]) => ATTRIBUTES.has(k) && safeValue(k, String(v))));
    return [{ [tag]: keep(node[tag]), ":@": attrs } as Node];
  });
  const [svgNode] = keep([root]);
  const attrs = svgNode[":@"]!;
  if (!attrs.viewBox) {
    const [w, h] = [attrs.width, attrs.height].map((v) => parseFloat(v ?? ""));
    if (!(w > 0 && h > 0)) throw new Error("has no viewBox or size");
    attrs.viewBox = `0 0 ${w} ${h}`;
  }
  delete attrs.width;
  delete attrs.height;
  attrs.xmlns = "http://www.w3.org/2000/svg";
  attrs.fill ??= "#000000"; // SVG's default, made explicit so a layer can recolour it
  return new XMLBuilder(options).build([svgNode]);
};

// Which theme paint a colour becomes, by lightness (the prototype's thresholds): near-white is surface, light is
// tint, the rest is line. ponytail: unknown colour names count as line.
const NAMED: Record<string, string> = { black: "#000000", white: "#ffffff", gray: "#808080", grey: "#808080", silver: "#c0c0c0" };
export const paintOf = (colour: string): Layer | undefined => {
  const c = colour.trim().toLowerCase();
  if (c === "none" || c === "transparent" || c.startsWith("url(")) return undefined;
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(c)?.slice(1).map(Number);
  let hex = NAMED[c] ?? (c.startsWith("#") ? c : undefined);
  if (hex && (hex.length === 4 || hex.length === 5)) hex = "#" + [...hex.slice(1, 4)].map((d) => d + d).join("");
  const [r, g, b] = rgb ?? (hex ? [1, 3, 5].map((i) => parseInt(hex!.slice(i, i + 2), 16)) : [0, 0, 0]);
  const l = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return l > 0.93 ? "surface" : l > 0.55 ? "fill" : "line";
};

// One simple-mode layer of a cleaned SVG: that layer's paint in white, every other paint black, so as an SVG mask it
// keeps exactly the pixels drawn in that paint (later shapes still cover earlier ones).
export const layer = (cleaned: string, which: Layer): string => {
  const tree: Node[] = new XMLParser(options).parse(cleaned);
  const walk = (list: Node[]) => {
    for (const node of list) {
      const tag = tagOf(node);
      if (tag === "#text") continue;
      const attrs = node[":@"] ?? {};
      for (const p of PAINTS) {
        if (attrs[p] === undefined) continue;
        const paint = attrs[p] === "currentColor" ? "line" : paintOf(attrs[p]);
        if (paint) attrs[p] = paint === which ? "#ffffff" : "#000000";
      }
      walk(node[tag]);
    }
  };
  walk(tree);
  return new XMLBuilder(options).build(tree);
};

// Writes <out>/<stem>.svg (cleaned, for detailed mode), one file per layer, and the credit.
export const writeArt = (svg: string, credit: Credit, out: string, stem: string) => {
  const cleaned = clean(svg);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, `${stem}.svg`), cleaned);
  for (const l of LAYERS) writeFileSync(join(out, `${stem}.${l}.svg`), layer(cleaned, l));
  writeFileSync(join(out, `${stem}.json`), JSON.stringify(credit, null, 2) + "\n");
};

// The files an art shape needs, relative to the video folder.
export const artFiles = (name: string, detailed = false) =>
  [`art/${name}.json`, ...(detailed ? [`art/${name}.svg`] : LAYERS.map((l) => `art/${name}.${l}.svg`))];

// ---- search ----
type Candidate = { id: string; svgUrl: string; credit: Credit };
const MAX = 12;

const iconify = async (word: string): Promise<Candidate[]> => {
  const res = await fetch(`https://api.iconify.design/search?query=${encodeURIComponent(word)}&limit=999`);
  if (!res.ok) throw new Error(`Iconify search failed: ${res.status}`);
  const { icons, collections } = (await res.json()) as { icons: string[]; collections: Record<string, { name: string; author?: { name: string }; license?: { spdx?: string } }> };
  const seen = new Set<string>();
  return icons.flatMap((full) => {
    const [prefix, name] = full.split(":");
    const set = collections[prefix];
    const licence = set?.license?.spdx ?? "";
    if (!LICENCES.includes(licence) || seen.has(prefix)) return []; // one per icon set, for variety
    seen.add(prefix);
    return [{ id: full, svgUrl: `https://api.iconify.design/${prefix}/${name}.svg`,
      credit: { title: `${name} (${set.name})`, author: set.author?.name ?? set.name, licence, url: `https://icon-sets.iconify.design/${prefix}/${name}/` } }];
  });
};

// Bioicons files its drawings by licence: static/icons/<licence>/<category>/<author>/<name>.svg.
const BIOICONS: Record<string, string> = { "cc-0": "CC0-1.0", mit: "MIT", bsd: "BSD", "cc-by-3.0": "CC-BY-3.0", "cc-by-4.0": "CC-BY-4.0" };
const bioicons = async (word: string, cacheDir: string): Promise<Candidate[]> => {
  // The repository's file list, cached for a day (GitHub allows 60 unauthenticated calls an hour).
  const cache = join(cacheDir, "bioicons-tree.json");
  let paths: string[];
  try {
    const { at, paths: p } = JSON.parse(readFileSync(cache, "utf8"));
    if (Date.now() - at > 86_400_000) throw new Error("stale");
    paths = p;
  } catch {
    const res = await fetch("https://api.github.com/repos/duerrsimon/bioicons/git/trees/HEAD?recursive=1");
    if (!res.ok) throw new Error(`Bioicons file list failed: ${res.status}`);
    paths = ((await res.json()) as { tree: { path: string }[] }).tree.map((t) => t.path).filter((p) => p.startsWith("static/icons/") && p.endsWith(".svg"));
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(cache, JSON.stringify({ at: Date.now(), paths }));
  }
  const w = word.toLowerCase().replace(/[\s_-]+/g, "");
  return paths.flatMap((path) => {
    const segments = path.split("/");
    const [folder, author, file] = [segments[2], segments.at(-2)!, segments.at(-1)!];
    const licence = BIOICONS[folder];
    const name = file.replace(/\.svg$/, "");
    if (!licence || !name.toLowerCase().replace(/[\s_-]+/g, "").includes(w)) return [];
    return [{ id: `bioicons:${name}`, svgUrl: `https://raw.githubusercontent.com/duerrsimon/bioicons/HEAD/${path}`,
      credit: { title: `${name.replace(/[_-]+/g, " ")} (Bioicons)`, author: author.replace(/[_-]+/g, " "), licence, url: `https://github.com/duerrsimon/bioicons/blob/HEAD/${path}` } }];
  });
};

// A one-scene storyboard showing every candidate twice: restyled (left) and detailed (right), numbered.
export const sheetBoard = (count: number): Storyboard => {
  const parts: Part[] = [];
  for (let i = 0; i < count; i++) {
    const [x, y] = [(i % 4) * 400, Math.floor(i / 4) * 293];
    parts.push(
      { id: `c${i + 1}`, color: "teal", label: String(i + 1), labelAt: [x + 200, y + 240], shapes: [{ shape: "art", name: `c${i + 1}`, x: x + 30, y: y + 20, size: 160 }] },
      { id: `c${i + 1}-detailed`, shapes: [{ shape: "art", name: `c${i + 1}`, x: x + 210, y: y + 20, size: 160, detailed: true }] },
    );
  }
  return {
    lesson: { topic: "Art candidates", learner: { prior: "none", goal: "gist" }, objectives: ["Pick a drawing"], sources: [] },
    video: { scenes: [{ id: "sheet", role: "demonstration", primitive: "illustration", parts, beats: [{ narration: "Candidates.", pauseSeconds: 2 }] }] },
  };
};

const search = async (words: string[]) => {
  const root = resolve(import.meta.dirname, "..");
  const out = join(root, "vla-out", "art", words.join("-").toLowerCase().replace(/[^a-z0-9-]+/g, "-"));
  const found: Candidate[] = [];
  for (const word of words) found.push(...(await bioicons(word, join(root, "vla-out", "art"))).slice(0, MAX / 2), ...(await iconify(word)));
  const lines: string[] = [];
  let n = 0;
  for (const c of found) {
    if (n === MAX) break;
    const res = await fetch(c.svgUrl);
    if (!res.ok) continue;
    try {
      writeArt(await res.text(), c.credit, join(out, "art"), `c${n + 1}`);
    } catch (error) {
      console.log(`skipped ${c.id}: ${(error as Error).message}`);
      continue;
    }
    n++;
    lines.push(`${n}. ${c.id} (${c.credit.licence}, ${c.credit.author})`);
  }
  if (!n) {
    console.log(`Nothing usable for "${words.join(" ")}". Try another word, or draw it freehand.`);
    return;
  }
  writeFileSync(join(out, "storyboard.json"), JSON.stringify(sheetBoard(n), null, 2));
  execFileSync("node", [join(root, "scripts", "stills.ts"), join(out, "storyboard.json"), join(out, "frames")], { stdio: ["ignore", "ignore", "inherit"] });
  copyFileSync(join(out, "frames", "sheet-1-end.png"), join(out, "sheet.png"));
  console.log(`${lines.join("\n")}\n\nSheet (each restyled, then detailed): ${join(out, "sheet.png")}`);
  console.log(`Save one: node scripts/art.ts save ${join(out, "art", "c<n>")} <video-dir> <name>`);
};

const save = (candidate: string, dir: string, name: string) => {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) throw new Error(`"${name}" isn't a kebab-case name`);
  const [from, stem] = [dirname(candidate), basename(candidate)];
  const to = join(dir, "art");
  mkdirSync(to, { recursive: true });
  for (const suffix of ["svg", "json", ...LAYERS.map((l) => `${l}.svg`)]) {
    const file = join(from, `${stem}.${suffix}`);
    if (!existsSync(file)) throw new Error(`${file} is missing; pass a candidate like vla-out/art/<word>/art/c3`);
    copyFileSync(file, join(to, `${name}.${suffix}`));
  }
  console.log(`Saved ${name} to ${to}. Draw it with { "shape": "art", "name": "${name}", "x", "y", "size" } (add "detailed": true for its own colours).`);
};

if (import.meta.main) {
  const args = process.argv.slice(2);
  if (args[0] === "save" && args.length === 4) save(args[1], args[2], args[3]);
  else if (args.length && args[0] !== "save") await search(args);
  else {
    console.error("Usage: node scripts/art.ts <word>…  |  node scripts/art.ts save <candidate> <dir> <name>");
    process.exit(1);
  }
}
