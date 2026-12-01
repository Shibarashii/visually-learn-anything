# ADR 0005: A kit of drawn things, placed by name

- **Status:** Accepted (2026-12-01)
- **Date:** 2026-12-01

## Context

Every run draws its laptops, servers and envelopes freehand (ADR 0004), so the same thing looks different in every video, and sometimes crude. The end-to-end runs kept falling back to blank boxes (T10, T11). Code2Video's ablation (SPEC → Design foundations) found that a library of ready-made icons and logos was one of its most valuable parts, because those are hard to draw from scratch.

Options considered:

1. **Download diagrams for each topic** (Wikimedia Commons, Iconfinder, image search). Rejected. A downloaded diagram is a flat picture: no highlight per step, no moving packet, no parts that appear. It usually has text baked in, which breaks the 12-word and "text only from fields" rules. Its licence changes per file, its style changes per scene, and SVG can carry scripts (ADR 0004).
2. **Lottie animations** (LottieFiles). Rejected. Its licence forbids collecting its animations into a similar service, so we can't bundle them, and most are decorative.
3. **Colour icon sets** (Fluent Emoji, Noto). Deferred (SPEC open question 7). They bring their own colours and gradients, outside the theme paints and contrast tests.
4. **Kit drawings as snippets Claude copies into the storyboard.** Rejected. Claude would have to translate and scale every path coordinate by hand, which is where freehand drawing already goes wrong.
5. **A kit of drawings as data, placed by name with a `thing` shape.** Chosen.

## Decision

- `renderer/src/kit.ts` holds the kit: entries of `{ name, box, shapes, labelBox?, about }`, where `shapes` use the illustration shape schema and theme paints.
- A storyboard places one with `{ "shape": "thing", "name", "x", "y", "size" }`. The renderer scales the kit shapes into that box and keeps stroke widths fixed. The validator rejects unknown names, the same way `icons.ts` works for Lucide.
- Kit things are drawn by hand in this repo and reviewed by a person through stills. The skill never adds to the kit during a run. A freehand drawing that worked well is promoted into the kit by a later commit.

## Consequences

- Common things look the same and look right in every video, and Claude spends its drawing effort on the topic's own mechanism.
- No new dependency and no sanitizer. Kit entries are checked by the same schema as storyboard shapes, plus a test that every shape stays inside its box.
- A thing moves, shows and highlights as one unit with its part. To animate a piece of a thing (a disk lighting up), draw that piece as its own part. Add sub-part ids only if a run needs them.
- The kit is only as wide as what we've drawn. Things outside it are still drawn freehand, so the kit should grow from what real runs needed.
