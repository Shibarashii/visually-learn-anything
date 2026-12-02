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
// `box` is the trimmed drawing's width and height, so the renderer can size it without opening the SVG.
export type Credit = { title: string; author: string; licence: string; url: string; box?: [number, number] };
// Restyled art's thickest stroke, in screen pixels at any size, like icons and kit things.
export const LINE = 6;
// Simple mode's layers, painted bottom to top in the part's surface, tint and line colours.
export const LAYERS = ["surface", "fill", "line"] as const;
type Layer = (typeof LAYERS)[number];

// The allow-list: drawing elements and their presentation attributes, nothing that runs, links out or writes text.
const ELEMENTS = new Set(["svg", "g", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon", "defs", "linearGradient",
  "radialGradient", "stop", "use", "clipPath", "mask", "symbol"]);
const TEXT = new Set(["text", "tspan", "textPath"]);
const SHAPES = new Set(["path", "rect", "circle", "ellipse", "line", "polyline", "polygon"]);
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

// ---- bounds ----
// The box a drawing's shapes cover, in viewBox units, so a saved file is trimmed to its drawing (no blank margin
// making its box bigger than what's drawn). ponytail: curves count their control points and an arc its whole
// ellipse, so a box can run a little wide; strokes aren't counted (restyled ones are at most 3px past the edge).
type Matrix = [number, number, number, number, number, number];
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];
const determinant = (m: Matrix) => m[0] * m[3] - m[1] * m[2];
const times = (m: Matrix, n: Matrix): Matrix => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const NUMBER = /[\s,]*(-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)/y;
export const transformOf = (text = ""): Matrix => {
  let m = IDENTITY;
  for (const [, fn, args] of text.matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const a = [...args.matchAll(/-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g)].map((x) => Number(x[0]));
    const r = ((a[0] ?? 0) * Math.PI) / 180;
    const step: Record<string, Matrix> = {
      matrix: a as Matrix, translate: [1, 0, 0, 1, a[0] ?? 0, a[1] ?? 0], scale: [a[0] ?? 1, 0, 0, a[1] ?? a[0] ?? 1, 0, 0],
      rotate: times(times([1, 0, 0, 1, a[1] ?? 0, a[2] ?? 0], [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]), [1, 0, 0, 1, -(a[1] ?? 0), -(a[2] ?? 0)]),
      skewX: [1, 0, Math.tan(r), 1, 0, 0], skewY: [1, Math.tan(r), 0, 1, 0, 0],
    };
    if (step[fn]) m = times(m, step[fn]);
  }
  return m;
};

// Every point a path passes through or bends towards, in its own units.
export const pathPoints = (d: string): number[][] => {
  const points: number[][] = [];
  let i = 0;
  const read = (re: RegExp) => { re.lastIndex = i; const m = re.exec(d); if (m) i = re.lastIndex; return m?.[1]; };
  const num = () => { const v = read(NUMBER); if (v === undefined) throw new Error("bad path"); return Number(v); };
  const flag = () => Number(read(/[\s,]*([01])/y));
  let [x, y, sx, sy, cmd] = [0, 0, 0, 0, ""];
  for (;;) {
    const c = read(/\s*([a-zA-Z])/y);
    if (c) cmd = c;
    else if (read(/\s*$/y) !== undefined || i >= d.length) break;
    if (!cmd) break;
    const rel = cmd === cmd.toLowerCase();
    const [ox, oy] = rel ? [x, y] : [0, 0];
    const at = (px: number, py: number) => { points.push([px, py]); };
    switch (cmd.toUpperCase()) {
      case "Z": [x, y] = [sx, sy]; continue;
      case "M": [x, y] = [ox + num(), oy + num()]; [sx, sy] = [x, y]; at(x, y); cmd = rel ? "l" : "L"; break;
      case "L": case "T": [x, y] = [ox + num(), oy + num()]; at(x, y); break;
      case "H": x = (rel ? x : 0) + num(); at(x, y); break;
      case "V": y = (rel ? y : 0) + num(); at(x, y); break;
      case "C": at(ox + num(), oy + num()); at(ox + num(), oy + num()); [x, y] = [ox + num(), oy + num()]; at(x, y); break;
      case "S": case "Q": at(ox + num(), oy + num()); [x, y] = [ox + num(), oy + num()]; at(x, y); break;
      case "A": {
        let [rx, ry] = [Math.abs(num()), Math.abs(num())];
        const phi = (num() * Math.PI) / 180;
        const [large, sweep] = [flag(), flag()];
        const [x2, y2] = [ox + num(), oy + num()];
        if (rx && ry) {
          // The arc's centre (SVG spec, appendix B.2.4), then its whole ellipse's box.
          const [cos, sin] = [Math.cos(phi), Math.sin(phi)];
          const [dx, dy] = [(x - x2) / 2, (y - y2) / 2];
          const [x1p, y1p] = [cos * dx + sin * dy, -sin * dx + cos * dy];
          const grow = Math.sqrt(Math.max(1, (x1p / rx) ** 2 + (y1p / ry) ** 2));
          [rx, ry] = [rx * grow, ry * grow];
          const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p) / (rx * rx * y1p * y1p + ry * ry * x1p * x1p || 1)));
          const [cxp, cyp] = [(k * rx * y1p) / ry, (-k * ry * x1p) / rx];
          const [cx, cy] = [cos * cxp - sin * cyp + (x + x2) / 2, sin * cxp + cos * cyp + (y + y2) / 2];
          const [hw, hh] = [Math.hypot(rx * cos, ry * sin), Math.hypot(rx * sin, ry * cos)];
          at(cx - hw, cy - hh); at(cx + hw, cy + hh);
        }
        [x, y] = [x2, y2];
        at(x, y);
        break;
      }
      default: throw new Error(`bad path command ${cmd}`);
    }
  }
  return points;
};

const numbersIn = (text = "") => [...text.matchAll(/-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g)].map((m) => Number(m[0]));
// Corner points of each visible shape, through every transform, `use` followed to what it points at.
export const drawingBounds = (svgNode: Node): [number, number, number, number] | undefined => {
  const byId = new Map<string, Node>();
  const index = (list: Node[]) => { for (const n of list) { const t = tagOf(n); if (t === "#text") continue; const id = n[":@"]?.id; if (id) byId.set(id, n); index(n[t]); } };
  index([svgNode]);
  const xs: number[] = [], ys: number[] = [];
  const SKIP = new Set(["defs", "clipPath", "mask", "symbol", "linearGradient", "radialGradient", "stop"]);
  const visit = (node: Node, m: Matrix, depth: number, fill: string, stroke: string) => {
    const tag = tagOf(node);
    const a = node[":@"] ?? {};
    if (a.display === "none" || a.visibility === "hidden" || depth > 20) return;
    const here = times(m, transformOf(a.transform));
    [fill, stroke] = [a.fill ?? fill, a.stroke ?? stroke];
    const n = (k: string) => parseFloat(a[k] ?? "0") || 0;
    let pts: number[][] = [];
    switch (tag) {
      case "svg": case "g": for (const c of node[tag]) if (tagOf(c) !== "#text") visit(c, here, depth + 1, fill, stroke); return;
      case "use": case "symbol": {
        const target = tag === "use" ? byId.get((a.href ?? a["xlink:href"] ?? "").slice(1)) : undefined;
        if (target) {
          const t = tagOf(target);
          const moved = times(here, [1, 0, 0, 1, n("x"), n("y")]);
          if (t === "symbol") for (const c of target[t]) { if (tagOf(c) !== "#text") visit(c, moved, depth + 1, fill, stroke); }
          else visit(target, moved, depth + 1, fill, stroke);
        }
        return;
      }
      case "rect": pts = [[n("x"), n("y")], [n("x") + n("width"), n("y") + n("height")]]; break;
      case "circle": pts = [[n("cx") - n("r"), n("cy") - n("r")], [n("cx") + n("r"), n("cy") + n("r")]]; break;
      case "ellipse": pts = [[n("cx") - n("rx"), n("cy") - n("ry")], [n("cx") + n("rx"), n("cy") + n("ry")]]; break;
      case "line": pts = [[n("x1"), n("y1")], [n("x2"), n("y2")]]; break;
      case "polyline": case "polygon": { const v = numbersIn(a.points); pts = v.flatMap((_, i) => (i % 2 ? [] : [[v[i], v[i + 1]]])); break; }
      case "path": pts = pathPoints(a.d ?? ""); break;
      default: if (SKIP.has(tag)) return;
    }
    if (fill === "none" && (stroke === "none" || stroke === undefined)) return; // invisible (a hit area)
    // A rect or ellipse box turned by a transform: use all four corners.
    if (pts.length === 2 && tag !== "line") pts = [pts[0], [pts[1][0], pts[0][1]], [pts[0][0], pts[1][1]], pts[1]];
    for (const [px, py] of pts) { xs.push(here[0] * px + here[2] * py + here[4]); ys.push(here[1] * px + here[3] * py + here[5]); }
  };
  visit(svgNode, IDENTITY, 0, "#000000", "none");
  if (!xs.length) return undefined;
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  return [x0, y0, Math.max(...xs) - x0, Math.max(...ys) - y0];
};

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
  const drawn = (list: Node[]): boolean => list.some((n) => SHAPES.has(tagOf(n)) || (tagOf(n) !== "#text" && drawn(n[tagOf(n)])));
  if (!drawn([svgNode])) throw new Error("has no vector shapes (a bitmap wrapped in SVG?)");
  const attrs = svgNode[":@"]!;
  if (!attrs.viewBox) {
    const [w, h] = [attrs.width, attrs.height].map((v) => parseFloat(v ?? ""));
    if (!(w > 0 && h > 0)) throw new Error("has no viewBox or size");
    attrs.viewBox = `0 0 ${w} ${h}`;
  }
  delete attrs.width;
  delete attrs.height;
  // Trim to the drawing (kept inside the original viewBox, which clipped it), with a 2% margin for strokes.
  const [vx, vy, vw, vh] = numbersIn(attrs.viewBox);
  const b = drawingBounds(svgNode);
  if (b && vw > 0 && vh > 0) {
    const pad = 0.02 * Math.max(b[2], b[3]);
    const [x0, y0] = [Math.max(vx, b[0] - pad), Math.max(vy, b[1] - pad)];
    const [x1, y1] = [Math.min(vx + vw, b[0] + b[2] + pad), Math.min(vy + vh, b[1] + b[3] + pad)];
    if (x1 > x0 && y1 > y0) attrs.viewBox = [x0, y0, x1 - x0, y1 - y0].map((v) => +v.toFixed(3)).join(" ");
  }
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
// Strokes are rescaled so the thickest is LINE screen pixels at any size (`vector-effect: non-scaling-stroke`), and
// the rest in proportion, so restyled art keeps our line weight instead of its source's.
export const layer = (cleaned: string, which: Layer): string => {
  const tree: Node[] = new XMLParser(options).parse(cleaned);
  const stroked: [Record<string, string>, number][] = [];
  const widths = (list: Node[], stroke: string, width: number) => {
    for (const node of list) {
      const tag = tagOf(node);
      if (tag === "#text") continue;
      const a = (node[":@"] ??= {});
      const [s, w] = [a.stroke ?? stroke, a["stroke-width"] !== undefined ? parseFloat(a["stroke-width"]) || 1 : width];
      if (SHAPES.has(tag) && s !== "none" && w > 0) stroked.push([a, w * Math.sqrt(Math.abs(determinant(transformOf(a.transform))))]);
      widths(node[tag], s, w);
    }
  };
  widths(tree, "none", 1);
  const thickest = Math.max(0, ...stroked.map(([, w]) => w));
  for (const [a, w] of stroked) Object.assign(a, { "stroke-width": +((LINE * w) / thickest).toFixed(2), "vector-effect": "non-scaling-stroke" });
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
  const [, , w, h] = numbersIn(/viewBox="([^"]*)"/.exec(cleaned)?.[1]);
  credit = { ...credit, box: [w, h] };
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
// Each drawing fits a 160×180 cell, centred, in its own proportions.
export const sheetBoard = (boxes: [number, number][]): Storyboard => {
  const parts: Part[] = [];
  for (const [i, [w, h]] of boxes.entries()) {
    const [x, y] = [(i % 4) * 400, Math.floor(i / 4) * 293];
    const size = Math.min(160, (180 * w) / h);
    const [dx, dy] = [(160 - size) / 2, (180 - (size * h) / w) / 2];
    parts.push(
      { id: `c${i + 1}`, color: "teal", label: String(i + 1), labelAt: [x + 200, y + 240], shapes: [{ shape: "art", name: `c${i + 1}`, x: x + 30 + dx, y: y + 20 + dy, size }] },
      { id: `c${i + 1}-detailed`, shapes: [{ shape: "art", name: `c${i + 1}`, x: x + 210 + dx, y: y + 20 + dy, size, detailed: true }] },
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
  const boxes = Array.from({ length: n }, (_, i) => (JSON.parse(readFileSync(join(out, "art", `c${i + 1}.json`), "utf8")) as Credit).box!);
  writeFileSync(join(out, "storyboard.json"), JSON.stringify(sheetBoard(boxes), null, 2));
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
  const [w, h] = (JSON.parse(readFileSync(join(to, `${name}.json`), "utf8")) as Credit).box ?? [1, 1];
  console.log(`Saved ${name} to ${to}. Draw it with { "shape": "art", "name": "${name}", "x", "y", "size" } (add "detailed": true for its own colours).`);
  console.log(`size is its width; its height is ${(h / w).toFixed(2)} × size (200 wide → ${Math.round((200 * h) / w)} tall).`);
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
