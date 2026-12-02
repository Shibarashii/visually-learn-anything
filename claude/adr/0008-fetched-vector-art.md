# ADR 0008: Fetched vector art for objects, in a simple or a detailed mode

- **Status:** Accepted (2026-12-02)
- **Date:** 2026-12-02

## Context

The T20e rerun (claude/test-bank.md) left 10 failures from a missing object, across 4 topics: a ribosome, an antibody, an immune cell, a soap molecule, a yeast cell. Phosphor has none of them and Material Symbols has 2. T21a proposed drawing them into the kit by hand (ADR 0005). That doesn't scale: every new field brings new objects, and each hand drawing needs a review round.

Public SVG libraries already draw these objects, under licences that allow reuse:
- **Iconify** (api.iconify.design): 200+ icon sets behind one search API, with the licence of each set (game-icons, healthicons, mdi, pinhead…).
- **Bioicons** (bioicons.com): 2,829 science drawings, each filed under its licence (CC0, MIT, BSD, CC-BY, CC-BY-SA) in its path on GitHub.

SVG Repo is skipped: its licence forbids redistributing the files as they are.

A prototype (2026-12-02, 19 drawings) found:
- **Simple drawings restyle well.** Recoloured into our ink and tint, a phospholipid, a budding yeast, a virus, an antibody (four versions) and a volcano still read as themselves and match our drawings.
- **Detailed drawings don't.** A shaded B lymphocyte and a yeast became blobs. As downloaded, they were accurate and clear. Some objects (a ribosome on mRNA) exist only as detailed drawings.
- **Names lie.** `iconmind:cell` is a spreadsheet cell. A candidate has to be looked at, not picked by name.
- **Some objects aren't there.** No printing press anywhere. Freehand drawing stays the fallback.

The user's direction: accuracy first. Simple filled or outline drawings are preferred so the look stays close to ours, and a mixed look is better than an inaccurate object. An object that can't be shown with simple shapes uses a detailed drawing that is faithful to it.

ADR 0005 rejected downloading diagrams: a flat picture can't move per part, has text baked in, has a licence and style that change per file, and SVG can carry scripts. This decision answers each point. It fetches one object, not a diagram, so it becomes one shape inside a part and parts still show, move and highlight on their own. Text is stripped and checked. The licence is checked and credited. Simple mode keeps the style. The browser's image sandbox plus an allow-list keeps scripts out.

## Decision

**An `art` shape** (schema change): `{ "shape": "art", "name": "antibody", "x", "y", "size", "detailed"? }`. It draws the saved drawing `size` wide with its top-left at (x, y), its height in proportion. Each file is trimmed to what it draws when saved, and its width and height go in its credit file as `box`; the renderer (`calculateMetadata`) and the validator read that, so layout, tiles and checks use the drawing's real box without opening the SVG. Like `icon` and `thing`, it moves, shows, fades and highlights with its part.

**Two modes, chosen per object by `detailed` (both are saved, so switching needs no new download):**

| Mode | When | How it's drawn |
|---|---|---|
| **Simple** (default) | the restyled drawing still clearly shows the object | Split into three layers by lightness (as in the prototype): near-white is surface, light is tint, the rest is line. Its strokes are rescaled so the thickest is 6px at any size (`vector-effect: non-scaling-stroke`), the line weight of icons and kit things. Each layer is drawn as an SVG mask filled with the part's surface, tint or line colour, so it matches our drawings and takes the part's `color`. |
| **Detailed** | only the drawing's own detail and colours show it (a lymphocyte, a ribosome on mRNA, an organ) | Drawn as an image with its own colours and shading. The part's label still carries the part's colour. |

**Safety: the renderer never puts fetched markup in the page.** Both modes load the file as an image (SVG `<image>`, inside a `<mask>` for simple mode). Chrome draws an SVG image without running its scripts or loading anything it links to. On top of that, `scripts/art.ts` rewrites every file through an allow-list as it saves it. The allow-list keeps paths, basic shapes, groups, `defs`, gradients, `use` pointing inside the file, and presentation attributes. Class rules and inline styles become attributes (through the same allow-list). It drops everything else, including `script`, `style`, `foreignObject`, `image`, `text`, links, event handlers and external references. A file with text in it is refused rather than stripped, because text that is part of the drawing (a label, a letter) means the drawing is wrong without it. This loosens ADR 0004 for this one case: an SVG file, not storyboard data, but never markup in the page.

**Dependency (ask first):** `fast-xml-parser` (MIT), used only by `scripts/art.ts` to parse and rewrite SVG. A regex can't do an allow-list safely, and Node has no XML parser. The renderer doesn't use it.

**`scripts/art.ts`:**
- `node scripts/art.ts <word>…` searches Iconify (sets with an allowed licence only) and Bioicons, and downloads the candidates to a scratch folder. It writes a preview sheet PNG with each candidate twice, restyled and as downloaded, numbered.
- Each candidate is cleaned as it downloads, so the sheet shows exactly what a video would. The sheet is itself a one-scene storyboard rendered by `scripts/stills.ts`.
- `node scripts/art.ts save <candidate> <dir> <name>` copies a candidate to `<dir>/art/`: `<name>.svg` (detailed), `<name>.surface.svg`, `<name>.fill.svg` and `<name>.line.svg` (simple mode's layers), and `<name>.json`: `{ title, author, licence, url }`.

**Licences:** CC0, public domain, MIT, BSD, Apache-2.0 and CC-BY are allowed. CC-BY-SA and anything non-commercial are not, because they would bind the whole video. The validator fails an `art` shape whose files or credit are missing, or whose licence is outside the list. `scripts/sources.ts` adds an "Art" section to `sources.md` crediting every drawing, as CC-BY requires.

**How Claude picks** (in the skill):
1. Prefer a Phosphor icon or a kit thing when one shows the object.
2. Otherwise run `scripts/art.ts` and look at the sheet. Never pick by name.
3. Accurate first. Use simple mode when the restyled version is still clearly the object. If it isn't, use detailed mode with the original drawing.
4. Prefer simple filled or outline drawings over shaded ones when both are accurate.
5. Draw freehand only when nothing fits.

The stills review (ADR 0006) checks the result like any part.

## Consequences

- New objects cost one search and a look, not a hand drawing and a review round. The kit (ADR 0005) keeps computing things and other common things. Its hand-drawn science objects (T21a) are dropped.
- A run needs the network for `scripts/art.ts`. Rendering doesn't: the files sit in the video's folder, which is already the render's `--public-dir`.
- Detailed drawings break the one-style rule (SPEC "One style") on purpose, and their colours aren't covered by the contrast tests. That is acceptable for a picture, with no text in it and labels kept in theme colours. The spec's style rule gets this exception, with the user's direction as its reason.
- Examples now commit their `art/` folder next to `storyboard.json` (cleaned, licensed and credited files, not generated output). CLAUDE.md's hygiene rule changes to say so.
- Highlight and fade work on the image as a whole. A detailed drawing can't light up one of its own pieces. A piece that needs to move or light up on its own has to be its own part.
- Rescaling strokes thickens hairline detail: a drawing outlined in hairlines (Servier's antibodies) turns into a solid shape when restyled. Use detailed mode for those, or pick a drawing made of shapes.
- ponytail: bounds count curve control points and an arc's whole ellipse, so a trimmed box can run a little wide. Simple mode splits layers by luminance, which breaks a drawing whose meaning is in its colours. Use detailed mode for those. Search covers Iconify and Bioicons only. NIH BioArt (no API) and Openclipart can be added when a run misses an object they have.
