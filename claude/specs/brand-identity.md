# Brand identity: the blue owl and video bookends (2026-12-02)

**Status:** T25f done (SPEC, ADR 0012, todo). The designs for all four flows (intro, lesson-scene watermark, outro, GitHub) were approved by the user on 2026-12-02 and sit in Figma under *Ready for development*. Nothing is built yet. The renderer, schema and SPEC are unchanged. The "Ask first" items under "Proposed tasks" still need an answer before code.

The look stays **Material Calm** (SPEC → Look → "Brand identity: Material Calm"). This brief adds what it lacked: a name treatment, a mark, colour for both, and how the brand appears in the intro, the watermark, the outro and on GitHub. Values come from `renderer/src/theme.ts`, which stays the source of truth.

## Figma

The design file is `yupSKQsxeW6tYGTssYaSbC`. Its pages follow the same workflow as the user's other design files: work moves from exploration, to review, to ready for development. Divider pages separate the groups.

| Page | What's there |
|---|---|
| `Cover` | The owl, the name, links to the spec and tokens, and an "In this file" list of pages |
| `Discovery` | Explorations and the options not chosen. Section *Look directions* holds sketches A–G (F became Material Calm). Section *Owl explorations* holds every owl round and the colour options. |
| `Flow — in review` | Designs waiting for approval, one section per flow. Nothing waiting now. |
| `Prototype` | Play it: Intro → Lesson scene → Outro. Each advances after 3 s or on click, with a 0.5 s dissolve. |
| `Brand identity` | Colours, type, the logo and the rules, in light and dark |
| `Local components` | `brand/owl`, `brand/owl-dark`, `brand/lockup`, `brand/lockup-dark` and `video/watermark` |
| `Ready for development` | Approved 2026-12-02, one section per flow: *Video · Intro*, *Video · Lesson scene*, *Video · Outro*, *GitHub · README and social preview*. Frames are named `Flow — variant · Light/Dark`. |

Every page uses instances of the local components, so a change there updates every page.

## Name

**Visually Learn Anything**, spaced, as in `plugin.json`'s `displayName`.

- Font: Google Sans Flex Medium (500).
- **"Visually" is in brand blue; "Learn Anything" is in ink.** On light that's `#1967d2` and `#202124`; on dark it's `#8ab4f8` and `#f8f9fa`.
- The repo slug `VisuallyLearnAnything` is for code and URLs only.

## Mark: the blue owl face

It's an owl's head only, in the spirit of GitHub's and Docker's marks:

- rounded, with no ear tufts (pointed tufts read as a cat in round 1);
- a two-disc face;
- dark irises with small glints;
- a narrow dark beak between the eyes.

There are two versions with the same outline, so they're always the same size. Never recolour one into the other.

| Part | `brand/owl` (light backgrounds) | `brand/owl-dark` (dark backgrounds) |
|---|---|---|
| Head | `#1967d2` | `#8ab4f8` |
| Face discs | `#e8f0fe` | `#f8f9fa` |
| Eyes and beak | `#202124` | `#202124` |

On dark, the face stays light with dark pupils, so it never shows the dark "glasses" the user rejected.

```svg
<!-- brand/owl, 160×160 grid. For brand/owl-dark use #8ab4f8 for the head and #f8f9fa for the face. -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
  <path fill="#1967d2" d="M80 22C96 14 120 12 136 22C150 34 154 56 152 80C150 118 120 148 80 148C40 148 10 118 8 80C6 56 10 34 24 22C40 12 64 14 80 22Z"/>
  <path fill="#e8f0fe" d="M80 59A30 30 0 1 0 80 89A30 30 0 1 0 80 59Z"/>
  <path fill="#202124" fill-rule="evenodd" d="M43 76A13 13 0 1 0 69 76A13 13 0 1 0 43 76Z M91 76A13 13 0 1 0 117 76A13 13 0 1 0 91 76Z M56 71A4 4 0 1 0 64 71A4 4 0 1 0 56 71Z M104 71A4 4 0 1 0 112 71A4 4 0 1 0 104 71Z"/>
  <path fill="#202124" d="M74 54L86 54L80 84Z"/>
</svg>
```

Usage:

- **Minimum size:** 16 px. Below 24 px the glints disappear, and that's fine.
- **Clear space:** ¼ of the mark's height on every side.
- **Lockup:** the mark sits left of the wordmark. The mark is 112 px with 64 px text, and the gap is 28 px (¼ of the mark).
- Don't use gradients, shadows or outlines, and don't rotate it.

### Why the brand may be blue when blue is the lesson highlight

Brand blue `#1967d2` is the same token as `theme.accent`, the one highlighted thing per beat. To keep the two from being confused, the coloured brand appears **only where no lesson content is on screen**: the intro, the outro and GitHub. During lessons a small lockup shows, at 60% opacity. *(Changed 2026-12-02 at the user's request: the watermark was grey; now it carries the brand colours, faded so its blue doesn't read as a highlight.)*

## Tagline and voice

The tagline isn't chosen yet. It stays **off-screen** (README, plugin description, video descriptions), because on-screen words count toward the 12-word budget. The candidates:

1. "See how things work."
2. "One idea at a time."

Until it's chosen, the GitHub frames use the `plugin.json` description: "Turn "how does X work?" into a short narrated explainer video."

Voice is the same as the narration rules: plain, calm, second person, short sentences. No exclamation marks, no hype words, no "simply" or "easy".

## Colours and fonts

| Use | Token | Value | Contrast |
|---|---|---|---|
| Owl head, "Visually" | `accent` | `#1967d2` | 5.1:1 on `#f8f9fa` |
| Owl face | `codeHighlight` | `#e8f0fe` | — |
| Owl head and "Visually" on dark | new: `brandOnDark` | `#8ab4f8` | 7.6:1 on `#202124` |
| Eyes, beak, "Learn Anything", intro title | `text` | `#202124` | 15.3:1 |
| Outro sources line | `textDim` | `#5f6368` | 5.7:1 |
| Watermark | brand colours at 60% | about `#72a1e2` (blue part) | about 2.6:1; a logotype, which WCAG 1.4.3 exempts from the contrast minimum |
| Background | `background` | `#f8f9fa` | — |
| Font | `font` | Google Sans Flex: Medium for the wordmark, Regular for titles | — |

Only `#8ab4f8` is new. It's used outside videos (README dark mode), so it only needs a token if the renderer ever draws on dark. Until then it lives in the SVG asset.

## Bookends: intro, watermark, outro

- **Timing:** 30 fps, using the existing settle spring (`motion.ts`: critically damped, `SETTLE_FRAMES = 15`, no overshoot).
- **Sound:** none of them has music or a stinger (coherence).
- **Frames:** Figma pages 02–04, at full 1920×1080.

### Intro: 3.0 s (90 frames)

- **Layout:**
  - the title leads: 112 px Medium `#202124`, centred, balanced over at most two lines;
  - the lockup sits small above it (wordmark 36 px, owl 63 px), 56 px gap.
  - *(Changed 2026-12-02 at the user's request: the brand used to be the big element and the title 72 px below it.)*
- **Title:** `lesson.topic`, so no schema change. The wordmark is 3 words, so the title gets at most 9 to keep the card at 12 words or fewer. The validator must check this.
- **Motion:**
  - f0–15: the owl settles in (opacity 0→1, rising 24 px, the renderer's `enter`);
  - f8–23: the wordmark settles in;
  - f23–38: the title settles in;
  - f38–75: hold;
  - f75–90: fades to the background; scene 1 then enters as usual.
- **Narration** starts with scene 1. *Open question:* start it over the hold (f38) instead, to avoid 2.5 s of silence?

### Watermark: every lesson scene

- **Text:** "Visually Learn Anything", 30 px Medium in the brand colours ("Visually" blue, the rest ink), with the owl (about 40 px tall) to its left, 12 px gap, all at 60% opacity. *(Was 24 px grey text with no owl; changed 2026-12-02 at the user's request.)*
- **Placement:**
  - right edge at x = 1760, the safe area's right edge;
  - centred at y ≈ 1030 in the 100 px bottom margin.
  - That's outside the 1600×880 safe area and below the 120 px timeline band (ADR 0009).
- **Bottom-right, not centred,** because players draw `.srt` captions bottom-centre.
- **Static:** it never animates. It's hidden during the intro and outro.

### Outro: 3.0 s (90 frames)

- **Layout:**
  - `brand/lockup` centred at y ≈ 486;
  - "Sources are listed with this video" (6 words), 32 px Regular `#5f6368`, centred at y ≈ 648. This points to `sources.md`.
- **Motion:** cuts in on the background; the owl settles in from f0, the wordmark from f8 and the line from f15, all settled by f30; hold to the end. The last frame is the still.

### Learning pages (outside the videos)

- **Header:** every reading, quiz, module and course page opens with the lockup. The owl is about 28 px, beside "Visually" in brand blue and "Learn Anything" in ink, at 0.95rem Medium, above the title. It's inline SVG coloured by the page tokens, so dark mode gets the `#8ab4f8` head and `#f8f9fa` face. Lesson content follows, so the header is small and comes first, like the video intro (reading.md → "Look").

### GitHub (outside the videos)

- **README header:** `brand/lockup` above the one-line description. Two `<img>` tags, `lockup.svg#gh-light-mode-only` and `lockup-dark.svg#gh-dark-mode-only`, so the lockup follows GitHub's own theme. *(Changed 2026-12-03: `<picture>` with `prefers-color-scheme` followed the browser's mode instead, so the ink "Learn Anything" vanished when GitHub's theme and the browser's mode differed. Other Markdown viewers show both images.)*
- **Social preview:** 1280×640, with the owl at 200 px, the wordmark and the description, kept inside the central 1200×560.

## Checks against the project's rules

| Rule | How the brand meets it |
|---|---|
| No background music or decorative B-roll (coherence) | Bookends are silent; no stinger, no animated background. |
| Calm motion, no overshoot | Only the existing settle spring and linear cross-fades. |
| ≤ 12 words on screen per beat | Intro: 3 + title ≤ 9. Watermark: 3. Outro: 3 + 6 = 9. |
| Text contrast ≥ 4.5:1 | Blue 5.1:1, ink 15.3:1 and grey 5.7:1 on `#f8f9fa`; light blue 7.6:1 on `#202124`. |
| One highlight, in blue | The coloured brand never shares the screen with lesson content; the in-lesson watermark is a small lockup faded to 60%, in the margin outside the safe area. |
| Safe area and timeline band (ADR 0009) | The watermark sits in the bottom margin, outside both. |
| Captions are a separate `.srt` | Unchanged, but **every cue shifts by 3.0 s** (see tasks). |
| ≤ 6:00 (Guo et al. 2014) | The bookends use 6 s of the cap, so lesson content gets at most 5:54. |

### Evidence: none found for intro length

I found no peer-reviewed study on how long a branded intro can run before it hurts engagement or learning. The nearest work is about total length:

- Guo et al. 2014, already in the SPEC;
- [PMC10861978](https://pmc.ncbi.nlm.nih.gov/articles/PMC10861978/);
- [PubMed 36897137](https://pubmed.ncbi.nlm.nih.gov/36897137/);
- [PMC11912274](https://pmc.ncbi.nlm.nih.gov/articles/PMC11912274/).

Some of these find retention falls as a video goes on, which only argues for keeping the start short.

So the 3 s durations are a **product choice**, not an instructional-design rule. Don't add "intro ≤ N s" to the SPEC's rule table without a citation.

## Rejected, one line each

- **The Glow, The Diagram and Beat chips:** abstract marks; the user wanted a logo.
- **Wordmarks W2 (stacked), W3 ("Learn" pill) and W4 (glowing i-dot):** the user chose plain text, now with "Visually" in blue.
- **Other silhouettes** (fox, lantern, magnifier, kiwi): the user wanted an owl.
- **A single lit blue eye or dot:** the user disliked it; colour now goes on the whole head instead.
- **Round 1 owls:** pointed tufts read as a cat.
- **Round 2 full-body owls:** the user preferred the face only.
- **The monochrome face:** it felt blank; the user asked for colour.
- **Teal, amber and violet:** the user chose blue.
- **The outline ring for dark backgrounds:** replaced by the filled light-tone owl, which is the same size as the light one.
- **The badge and two-tone dark versions:** not chosen.

## Proposed tasks

They're in order, with what each needs approved first. None adds a dependency: Google Sans Flex is already installed, and the mark is inline SVG.

1. **T25a: Brand mark in code.**
   - Add `renderer/src/brand.tsx` with `Owl` and `Lockup` drawn from `theme` tokens.
   - Add a test that the blue, ink and grey text keep their contrast.
   - It's not a storyboard primitive, and it needs no schema change.
   - *Approval:* a new renderer file for brand art.
2. **T25b: Watermark.**
   - Overlay it in the `Lesson` composition on scene frames.
   - `lint.ts` exempts it from the safe-area rule, but nothing else may overlap it.
   - Stills show it.
3. **T25c: Intro bookend.** A renderer-owned 90-frame sequence before scene 1. Everything that counts time shifts by 90 frames:
   - `captions.ts` (`.srt` cue times);
   - `stills.ts` and `lint.ts` frame indices;
   - `smoke.ts` duration checks;
   - the validator's 6:00 total, which now includes 6 s of bookends;
   - the validator also checks that `lesson.topic` is at most 9 words.

   *Approval:*
   - Confirm a fixed bookend isn't a "primitive". It's renderer code, not something a storyboard picks.
   - A schema change is needed only for a display title separate from `lesson.topic` (`video.title`) or a per-storyboard opt-out (`video.bookends`). The default is neither (YAGNI).
4. **T25d: Outro bookend.** 90 frames after the last scene, with the same time shifts as T25c for the total length.
5. **T25e: Repo assets.**
   - Export `owl.svg`, `owl-dark.svg`, `lockup.svg`, `lockup-dark.svg` and `social-preview.png` from the Figma brand kit and the GitHub page.
   - Use them in the README header via the `#gh-light-mode-only` / `#gh-dark-mode-only` pair.
   - *Approval:* the folder (suggest `docs/brand/`). Uploading the social preview in GitHub settings is the user's step, since it publishes.
6. **T25f: Record the decision.**
   - Update SPEC → Look with an "Owl mark and bookends" paragraph that links here.
   - Add ADR 0012, "Renderer-owned bookends": like ADR 0007 and ADR 0009, Claude names the content and the renderer owns the layout.
   - Add todo entries T25a–T25e.
   - Per CLAUDE.md, the SPEC changes before the code.

Open questions for the user:

- Does the narration start over the intro hold?
- Which tagline?
- Confirm bookends aren't a "primitive".
