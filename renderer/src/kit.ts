// The kit: common things drawn once by hand, reviewed, and placed by name with a `thing` shape (ADR 0005).
// Shared by the renderer and the validator, so a name that passes validation always draws.
// Style (SPEC "A house library of things"): front-on, flat lines in theme paints, no text. Strokes default to 6px
// at any size, like icon shapes. Paths use absolute M, L, C, Q and Z only, so the box test can read every point.
import type { Shape } from "./storyboard.ts";

export type KitShape = Exclude<Shape, { shape: "thing" | "art" | "terminal" }>;
export type Thing = {
  name: string;
  // Width and height in kit units; every shape stays inside.
  box: [number, number];
  shapes: KitShape[];
  // Where a part's label fits inside the thing, in kit units: [x, y, width, height].
  labelBox?: [number, number, number, number];
  // One line for the catalogue the skill reads.
  about: string;
};

const things: Thing[] = [
  {
    name: "server",
    box: [240, 300],
    about: "A rack server: two units with lights, and a blank plate below for its name.",
    labelBox: [20, 185, 200, 90],
    shapes: [
      { shape: "rect", x: 3, y: 3, width: 234, height: 294, rx: 24, fill: "fill" },
      { shape: "rect", x: 20, y: 20, width: 200, height: 60, rx: 8, fill: "surface" },
      { shape: "rect", x: 20, y: 100, width: 200, height: 60, rx: 8, fill: "surface" },
      { shape: "circle", cx: 46, cy: 50, r: 8, fill: "text" },
      { shape: "circle", cx: 46, cy: 130, r: 8, fill: "text" },
      { shape: "line", x1: 80, y1: 50, x2: 196, y2: 50, stroke: "line" },
      { shape: "line", x1: 80, y1: 130, x2: 196, y2: 130, stroke: "line" },
    ],
  },
  {
    name: "laptop",
    box: [320, 205],
    about: "An open laptop: a screen (room for a short label) on a flat base.",
    labelBox: [58, 21, 204, 134],
    shapes: [
      { shape: "rect", x: 40, y: 3, width: 240, height: 172, rx: 20, fill: "fill" },
      { shape: "rect", x: 58, y: 21, width: 204, height: 134, rx: 4, fill: "surface" },
      { shape: "rect", x: 3, y: 175, width: 314, height: 27, rx: 10, fill: "fill" },
      { shape: "line", x1: 135, y1: 188, x2: 185, y2: 188, stroke: "line" },
    ],
  },
  {
    name: "phone",
    box: [140, 260],
    about: "A smartphone, front-on, with its screen.",
    labelBox: [15, 30, 110, 190],
    shapes: [
      { shape: "rect", x: 3, y: 3, width: 134, height: 254, rx: 24, fill: "fill" },
      { shape: "rect", x: 15, y: 30, width: 110, height: 190, rx: 6, fill: "surface" },
      { shape: "line", x1: 55, y1: 17, x2: 85, y2: 17, stroke: "line" },
      { shape: "line", x1: 50, y1: 239, x2: 90, y2: 239, stroke: "line" },
    ],
  },
  {
    name: "browser",
    box: [360, 260],
    about: "A browser window. Its label goes in the address bar (a domain name), so place it wide: about 500.",
    labelBox: [100, 12, 245, 46],
    shapes: [
      { shape: "rect", x: 3, y: 3, width: 354, height: 254, rx: 24, fill: "surface" },
      { shape: "path", d: "M 3 70 L 3 17 Q 3 3 17 3 L 343 3 Q 357 3 357 17 L 357 70 Z", fill: "fill" },
      { shape: "circle", cx: 28, cy: 35, r: 7, fill: "line", stroke: "line" },
      { shape: "circle", cx: 50, cy: 35, r: 7, fill: "line", stroke: "line" },
      { shape: "circle", cx: 72, cy: 35, r: 7, fill: "line", stroke: "line" },
      { shape: "rect", x: 100, y: 12, width: 245, height: 46, rx: 23, fill: "surface", stroke: "line", strokeWidth: 4 },
      { shape: "rect", x: 30, y: 95, width: 120, height: 90, rx: 6, fill: "fill", stroke: "line" },
      { shape: "line", x1: 175, y1: 110, x2: 330, y2: 110, stroke: "line" },
      { shape: "line", x1: 175, y1: 140, x2: 330, y2: 140, stroke: "line" },
      { shape: "line", x1: 175, y1: 170, x2: 290, y2: 170, stroke: "line" },
      { shape: "line", x1: 30, y1: 215, x2: 330, y2: 215, stroke: "line" },
    ],
  },
  {
    name: "router",
    box: [300, 200],
    about: "A home router with two antennas, lights and ports.",
    shapes: [
      { shape: "line", x1: 75, y1: 100, x2: 55, y2: 8 },
      { shape: "line", x1: 225, y1: 100, x2: 245, y2: 8 },
      { shape: "rect", x: 3, y: 95, width: 294, height: 85, rx: 24, fill: "fill" },
      { shape: "circle", cx: 40, cy: 138, r: 8, fill: "text" },
      { shape: "circle", cx: 70, cy: 138, r: 8, fill: "text" },
      { shape: "circle", cx: 100, cy: 138, r: 8, fill: "text" },
      { shape: "rect", x: 170, y: 126, width: 24, height: 24, rx: 3, fill: "surface", stroke: "line", strokeWidth: 4 },
      { shape: "rect", x: 205, y: 126, width: 24, height: 24, rx: 3, fill: "surface", stroke: "line", strokeWidth: 4 },
      { shape: "rect", x: 240, y: 126, width: 24, height: 24, rx: 3, fill: "surface", stroke: "line", strokeWidth: 4 },
      { shape: "line", x1: 30, y1: 192, x2: 60, y2: 192, strokeWidth: 10 },
      { shape: "line", x1: 240, y1: 192, x2: 270, y2: 192, strokeWidth: 10 },
    ],
  },
  {
    name: "database",
    box: [220, 260],
    about: "A database cylinder, with room for a short label on its lower band.",
    labelBox: [25, 160, 170, 70],
    shapes: [
      { shape: "path", d: "M 3 40 L 3 220 Q 3 257 110 257 Q 217 257 217 220 L 217 40 Z", fill: "fill" },
      { shape: "path", d: "M 3 110 Q 3 147 110 147 Q 217 147 217 110", stroke: "line" },
      { shape: "ellipse", cx: 110, cy: 40, rx: 107, ry: 37, fill: "surface" },
    ],
  },
  {
    name: "document",
    box: [200, 260],
    about: "A page of text with a folded corner.",
    labelBox: [20, 85, 160, 120],
    shapes: [
      { shape: "path", d: "M 3 3 L 140 3 L 197 60 L 197 257 L 3 257 Z", fill: "surface" },
      { shape: "path", d: "M 140 3 L 140 60 L 197 60 Z", fill: "fill" },
      { shape: "line", x1: 30, y1: 100, x2: 170, y2: 100, stroke: "line" },
      { shape: "line", x1: 30, y1: 130, x2: 170, y2: 130, stroke: "line" },
      { shape: "line", x1: 30, y1: 160, x2: 170, y2: 160, stroke: "line" },
      { shape: "line", x1: 30, y1: 190, x2: 170, y2: 190, stroke: "line" },
      { shape: "line", x1: 30, y1: 220, x2: 120, y2: 220, stroke: "line" },
    ],
  },
  {
    name: "envelope",
    box: [260, 180],
    about: "A message. A short label (its contents) fits below the flap; for longer contents, place it small (about 110) with the label just above it. Either way the label travels with it.",
    labelBox: [30, 105, 200, 65],
    shapes: [
      { shape: "rect", x: 3, y: 3, width: 254, height: 174, rx: 20, fill: "surface" },
      { shape: "path", d: "M 8 12 L 130 98 L 252 12", stroke: "text" },
    ],
  },
  {
    name: "person",
    box: [200, 260],
    about: "A person, head and shoulders. Label it outside.",
    shapes: [
      { shape: "path", d: "M 10 257 L 10 200 Q 10 125 100 125 Q 190 125 190 200 L 190 257 Z", fill: "fill" },
      { shape: "circle", cx: 100, cy: 58, r: 52, fill: "fill" },
    ],
  },
  {
    name: "lock",
    box: [200, 240],
    about: "A closed padlock. Label it outside.",
    shapes: [
      { shape: "path", d: "M 45 110 L 45 70 Q 45 5 100 5 Q 155 5 155 70 L 155 110", strokeWidth: 14 },
      { shape: "rect", x: 3, y: 105, width: 194, height: 132, rx: 24, fill: "fill" },
      { shape: "circle", cx: 100, cy: 158, r: 14, fill: "text" },
      { shape: "line", x1: 100, y1: 160, x2: 100, y2: 198, strokeWidth: 12 },
    ],
  },
  {
    name: "key",
    box: [300, 130],
    about: "A key, lying flat. Label it outside.",
    shapes: [
      { shape: "rect", x: 115, y: 52, width: 182, height: 26, rx: 6, fill: "fill" },
      { shape: "path", d: "M 225 78 L 225 112 L 250 112 L 250 78", fill: "fill" },
      { shape: "path", d: "M 265 78 L 265 100 L 287 100 L 287 78", fill: "fill" },
      { shape: "circle", cx: 65, cy: 65, r: 60, fill: "fill" },
      { shape: "circle", cx: 50, cy: 65, r: 18, fill: "surface" },
    ],
  },
];

export const kit: ReadonlyMap<string, Thing> = new Map(things.map((t) => [t.name, t]));

// A thing's label box on the canvas, for a thing placed at (x, y) and `size` wide.
export const labelRect = (shape: Extract<Shape, { shape: "thing" }>) => {
  const thing = kit.get(shape.name);
  if (!thing?.labelBox) return undefined;
  const s = shape.size / thing.box[0];
  const [x, y, width, height] = thing.labelBox;
  return { x: shape.x + x * s, y: shape.y + y * s, width: width * s, height: height * s };
};
