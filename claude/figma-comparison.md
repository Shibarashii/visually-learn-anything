# Would drawing in Figma give better videos? (2026-12-02)

**Answer: no.** Drawings made in Figma looked better because of how they were drawn, not because of Figma. Both of those habits already work in this pipeline.

## Test

I used one scene, the bank volcano's `erupt` cross-section (crust, cone, vent, magma chamber, gas, lava, plume), at 1600×880 in the theme's colours.

1. **Figma arm:** I drew it with `use_figma`, one `createNodeFromSvg` per part, and checked one screenshot.
2. **Control arm:** I took the same path data and made it storyboard `path` shapes (`vla-out/figma-cmp/shapes/gen.py`). Then I ran `stills.ts` and `lint.ts`.
3. **Round trip:** I exported a Figma part with `download_assets` as SVG.

## What I found

- **The geometry is identical.** The storyboard `path` shape takes the same cubic curves (`C`), and Remotion draws them the same way. A coloured part with `fill: "fill"` gets its hue's tint, so the colours match the Figma frame too.
- **Figma adds nothing to the shapes.**
  - The SVG export of a part is the path I typed, with the commands normalised (`L` becomes `H`/`V`).
  - Dashed strokes came back as hundreds of tiny segments.
  - Exporting a whole node gave the whole frame, background included.
- **What made the Figma draft look better:**
  1. I drew organic outlines with curves, where the bank drafts use polygons and rectangles.
  2. I looked at a picture before calling it done.
  `path` shapes and `stills.ts` already cover both.
- **What Figma can't do for us:**
  - It has no beat timing synced to narration.
  - It has no per-part highlight, and no labels placed and moved per beat.
  - It has no captions, and no `[label]` or lint checks.
  - Its `export_video` animates keyframes, not a narrated lesson.
  - Art imported from Figma would be a picture. Per ADR 0010, labels avoid pictures, and a picture highlights as one block.
- **Cost:** `generate_vector_illustration` uses Figma AI credits. I didn't call it.

## What the control run showed (renderer issues, not drawing issues)

- **Wrong label position:** the "Vent" label ended up inside the plume. The vent is a thin part that sits mostly behind the cone, so it has no clear slot. When no slot is clear, the label falls back to a spot on another part.
- **Boxy highlight:** the highlight around a `path` part is a rounded box, not its outline. This looks crude around a cloud shape.
- The gas label can end up far from bubbles that have moved, as in the bank version.

## Recommendation

1. Stay with Remotion.
2. In SKILL.md, tell authors to draw natural shapes (landforms, cells, clouds, organs) as curved `path` shapes rather than polygons. Also tell them to look at the stills before rendering.
3. Fix the two renderer issues above as their own tasks.
