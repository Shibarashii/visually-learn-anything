// The kit: common things drawn once by hand, reviewed, and placed by name with a `thing` shape (ADR 0005).
// Shared by the renderer and the validator, so a name that passes validation always draws.
// Style (SPEC "A house library of things"): front-on, flat lines in theme paints, no text. Strokes default to 6px
// at any size, like icon shapes. Paths use absolute M, L, C, Q and Z only, so the box test can read every point.
import type { Shape } from "./storyboard.ts";

export type KitShape = Exclude<Shape, { shape: "thing" }>;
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
      { shape: "rect", x: 3, y: 3, width: 234, height: 294, rx: 16, fill: "fill" },
      { shape: "rect", x: 20, y: 20, width: 200, height: 60, rx: 8, fill: "surface" },
      { shape: "rect", x: 20, y: 100, width: 200, height: 60, rx: 8, fill: "surface" },
      { shape: "circle", cx: 46, cy: 50, r: 8, fill: "text" },
      { shape: "circle", cx: 46, cy: 130, r: 8, fill: "text" },
      { shape: "line", x1: 80, y1: 50, x2: 196, y2: 50, stroke: "line" },
      { shape: "line", x1: 80, y1: 130, x2: 196, y2: 130, stroke: "line" },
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
