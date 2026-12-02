import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CATALOGUE, catalogue } from "../scripts/kit.ts";
import { kit, type KitShape } from "../renderer/src/kit.ts";
import { textBlock } from "../renderer/src/layout.ts";
import { Shape } from "../renderer/src/storyboard.ts";

// Every point a shape draws through, so the test can check it stays inside its thing's box.
const pointsOf = (s: KitShape): number[][] => {
  const pairs = (text: string) => {
    const n = text.match(/-?[\d.]+(?:e[+-]?\d+)?/gi)?.map(Number) ?? [];
    return n.flatMap((_, i) => (i % 2 ? [] : [[n[i], n[i + 1]]]));
  };
  switch (s.shape) {
    case "rect": return [[s.x, s.y], [s.x + s.width, s.y + s.height]];
    case "circle": return [[s.cx - s.r, s.cy - s.r], [s.cx + s.r, s.cy + s.r]];
    case "ellipse": return [[s.cx - s.rx, s.cy - s.ry], [s.cx + s.rx, s.cy + s.ry]];
    case "line": return [[s.x1, s.y1], [s.x2, s.y2]];
    case "icon": return [[s.x, s.y], [s.x + s.size, s.y + s.size]];
    case "grid": return [[s.x, s.y], [s.x + s.cell * s.values[0].length, s.y + s.cell * s.values.length]];
    case "polyline": case "polygon": return pairs(s.points);
    case "path": return pairs(s.d);
    case "text": { const b = textBlock(s); return [[b.x, b.y], [b.x + b.width, b.y + b.height]]; }
  }
};

for (const [name, thing] of kit) {
  test(`kit: "${name}" is valid shape data in theme paints, inside its box`, () => {
    const [w, h] = thing.box;
    for (const [i, shape] of thing.shapes.entries()) {
      assert.ok(Shape.safeParse(shape).success, `shape ${i} doesn't parse`);
      if (shape.shape === "path") assert.match(shape.d, /^[MLCQZ\d\s,.eE+-]+$/, `shape ${i}: use absolute M, L, C, Q, Z so every point can be checked`);
      for (const [x, y] of pointsOf(shape)) assert.ok(x >= 0 && x <= w && y >= 0 && y <= h, `shape ${i} reaches (${x}, ${y}), outside ${w}×${h}`);
    }
    if (thing.labelBox) {
      const [x, y, bw, bh] = thing.labelBox;
      assert.ok(x >= 0 && y >= 0 && x + bw <= w && y + bh <= h, "labelBox is outside the box");
    }
    assert.ok(thing.about.length > 0);
  });
}

test("kit: references/kit.md matches the kit (run `node scripts/kit.ts` after changing it)", () => {
  assert.equal(readFileSync(CATALOGUE, "utf8"), catalogue());
});
