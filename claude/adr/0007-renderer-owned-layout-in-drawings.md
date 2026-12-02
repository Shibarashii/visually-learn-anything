# ADR 0007: Renderer-owned layout in drawings, as `arrange` on illustration scenes

- **Status:** Accepted (2026-12-02)
- **Date:** 2026-12-02

## Context

Claude writes every coordinate of a drawing by hand without seeing it (ADR 0004), and placement is where drawings fail. In the T20a test bank (claude/test-bank.md), placement caused 16 of 58 failures and missing structure caused 20. Two needs came up across fields:
- **An arranged group** (3 topics): a container that holds its items (cell and nucleus, basket and goods), a chain (amino acids, commits), and a ring (a soap micelle).
- **Nodes with arrows inside a drawing** (2 topics): git's commit chain and parent arrows, placed by hand.

Prior work points the same way. ALGOGEN (arXiv 2605.12159) has the model name a layout type (grid, circular, horizontal array…) and refer to elements by id, rather than writing coordinates. EcoVid (arXiv 2611.40472) leaves placement to the model and fixes collisions with a measure-and-repair loop. That is our lint plus review loop (ADR 0006), which still leaves Claude doing the arithmetic.

Remotion has no layout for SVG, and no installed package does graph or group layout (elkjs and d3-force would be new dependencies). The layouts needed here are a few lines of arithmetic each.

Options considered:

1. **A new container shape inside a part**, whose child shapes it lays out. Rejected. Items would be shapes, not parts, so they couldn't be shown, moved or highlighted one at a time. The narration does exactly that ("the ribosome reads one codon at a time").
2. **A `layout` field on each part** (its slot in a parent). Rejected. One arrangement gets spread over many parts, so its order is implicit and a reorder means editing several parts.
3. **Free-form constraints** ("left of", "above", "inside"). Rejected. It needs a constraint solver (a dependency), and its failures are hard to explain in a validator message.
4. **A list of arrangements on the scene, each naming parts by id.** Chosen.

## Decision

An illustration scene, or a scene's `drawing`, may have `arrange: [{ parts, as?, in?, at?, gap?, arrows? }, …]` (a drawing arranges its own parts; added in T20d after three hooks hand-drew a before/after arrow):

- `parts`: two or more part ids, in order.
- `as`: `"row"` (default), `"column"` or `"ring"`.
- `in`: a container part. The group is centred in that part's box, and the validator fails it if it doesn't fit. Without `in`, `at: [x, y]` is the group's centre.
- `gap`: the space between items in pixels (default 40). For a ring, the radius grows until items are `gap` apart.
- `arrows`: draw an arrow from each item to the next (a chain or sequence). An arrow shows only while both of its ends are shown, and fades with them.

Each part is still drawn in its own coordinates, anywhere. The renderer measures the part's box (its solid shapes, as for the highlight tile) and moves it, with its label, so the box's centre lands on its slot. The offset is the part's base pose, the same mechanism that brings back an earlier scene's drawing (`drawingOf`). Beats' `move`, `show` and `highlight` work unchanged on top of it. A scene that reuses the drawing (`drawing.from`) starts from the arranged positions.

## Consequences

- Claude names the order and the container; the renderer does the coordinates. Overlaps inside a group, and items spilling out of a container, become impossible or a validator error instead of a lint finding after rendering.
- It is a schema change, but additive: storyboards without `arrange` render exactly as before.
- A part can be in one arrangement only. Nesting works through `in` (a group placed inside a part that is itself arranged), in the order the arrangements are listed.
- Branching graphs and trees are not covered. A branching sequence stays a `flow-diagram`; a `tree` waits for T20e to show the need.
- ponytail: arrows run straight between box edges (centre to centre, clipped), with no routing. That is enough for a row, column or ring of items. Add routing when a group needs it.
