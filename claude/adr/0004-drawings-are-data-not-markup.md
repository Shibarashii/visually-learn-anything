# ADR 0004: Drawings are storyboard data, not SVG markup

- **Status:** Accepted
- **Date:** 2026-11-29

## Context

Some concepts are about what a thing looks like or how it moves (a valve opening, a piston pushing air), which boxes and arrows can't show. T7c lets Claude draw them in the `illustration` primitive. The storyboard is written by Claude, from web research, so whatever it holds must be safe to render.

The obvious format is an SVG string. But an SVG string can carry `<script>`, event handlers, `<foreignObject>`, external `href`s and `<style>`. Rendering it safely would need an SVG sanitizer, which is a new dependency or a hand-written allow-list that has to keep up with SVG. It could also carry `<text>`, which would bypass the "on-screen text only from fields" and 12-word rules, and raw colours, which would bypass the contrast tests.

## Decision

- **Shapes are JSON objects in the storyboard:** `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon` and `path`, using SVG's own attribute names so they're familiar to write. They're grouped into named `parts`.
- **The zod schema is the allow-list.** Geometry is numbers. A `path`'s `d` and a `points` string must match a regex of path commands and numbers.
- **Colours are theme names** (`none`, `surface`, `fill`, `line`, `text`), not hex values. The accent is reserved for the highlight.
- **The renderer builds each React element from those fields alone** and never injects a string as markup.
- **Labels are a part's `label` field**, drawn by the renderer at `labelAt`, never text inside the drawing.

## Consequences

- No sanitizer and no new dependency. Markup can't get through because the format can't express it, and `test/validate.test.ts` checks a `<script>` in a path is rejected.
- Every drawing keeps the theme's contrast (tested), and on-screen text stays countable by the validator.
- Claude can't paste an SVG from the web. It redraws simply, which is what Butcher (2006) recommends anyway.
- There are no gradients, filters, text-on-path or clipping. Add a shape or attribute to the schema when a lesson needs one.
