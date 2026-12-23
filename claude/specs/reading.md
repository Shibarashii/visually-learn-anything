# Reading: the learner-paced layer of a module (micro spec, T28c)

**Status:** **APPROVED** · 2026-12-03, with JSON as the format (Open Question 1 settled). Nothing is built (T28d). Macro spec: [curriculum.md](curriculum.md) (rules 2, 11, 12; Open Question 4, which this spec answers). Decision: [ADR 0013](../adr/0013-course-and-quiz-files.md).

## Overview

A reading is the part of a module the learner goes through at their own pace, rereads, and comes back to. It isn't a transcript of the video. It carries what a 6-minute video can't hold:
- the worked example in full, with real values;
- definitions to look up;
- the details and edge cases.

It reuses pictures from the module's videos, so the reading and the videos point at the same drawing. Short "check yourself" questions sit between sections.

It's written as `reading.json` and turned into one offline `reading.html`, with the same page shell as the quiz (look, CSP, accessibility). Pictures are embedded in the file, so it's still a single file with no network.

| Part | What it does | Why |
|---|---|---|
| Header | Title, "after this you can…" (the objectives), reading time | Alignment (curriculum rule 4); reading time from Brysbaert (2019) |
| Where this fits | One or two sentences placing it in the module overview, with a link | Zoom in (curriculum rule 2) |
| Key terms | Short definitions, before the sections that use them. Left out for expert learners | Pre-training (SPEC); expertise reversal (curriculum) |
| Sections | Each heading states its point. Text, figures, code | Signaling (SPEC) |
| Worked example | Steps with real values, then a self-explanation prompt | Worked examples (SPEC); self-explanation (Bisra et al.) |
| Check yourself | A "why" or "predict" question with a hidden answer, after a section | Adjunct questions (Hamaker) |
| Summary and sources | What to keep, and where to read further | Integration (Merrill, SPEC); citations (curriculum rule 12) |

**In scope:** the parts above, figures taken from the module's storyboards, verbatim code blocks, a validator, and a page that also prints well.
**Out of scope:** maths notation, interactive figures, external images, comments or highlighting, and saving reading progress.

## Design foundations

SPEC's Mayer principles apply to text with pictures as much as to video: the multimedia, coherence, signaling, spatial contiguity, pre-training and personalization principles all began with printed lessons. So does Barbieri et al. (2023) on worked examples. These are new. The legend is the same as before: ◻ = citation confirmed but the full text not read. All were checked on 2026-12-03.

| Source | What we take from it |
|---|---|
| ◻ Rey, G. D. (2012). A review of research and a meta-analysis of the seductive detail effect. *Educational Research Review, 7*(3), 216–237. doi:10.1016/j.edurev.2012.05.003. Abstract read | 39 effects: interesting but irrelevant text and pictures hurt retention (small to medium) and transfer (medium), and they hurt more when study time is short. So a reading has no anecdotes, trivia or decorative pictures that don't serve an objective, even though readers have more time than viewers |
| ◻ Hamaker, C. (1986). The effects of adjunct questions on prose learning. *Review of Educational Research, 56*(2), 212–242. Abstract read | Questions inserted into a text strongly helped on the same questions later and somewhat on related ones. Higher-order questions helped higher-order tests and may help more broadly. So "check yourself" questions ask why or what would happen, not what a word means |
| ◻ Bisra, K., Liu, Q., Nesbit, J. C., Salimi, F., & Winne, P. H. (2018). Inducing self-explanation: A meta-analysis. *Educational Psychology Review, 30*. doi:10.1007/s10648-018-9434-x. Abstract and summaries read | 69 effect sizes from 64 reports: prompting learners to explain things to themselves helped, g = 0.55. So a worked example ends with a prompt to explain a step, with a model answer hidden until the learner opens it |
| ◻ Brysbaert, M. (2019). How many words do we read per minute? A review and meta-analysis of reading rate. *Journal of Memory and Language*. Abstract read | 190 studies (18,573 participants): adults read English non-fiction silently at about 238 words per minute. So the page shows reading time as words ÷ 238, rounded up. It's an estimate for adults reading in their first language, and the page says "about" |

## Rules

1. **Add, don't repeat** (curriculum rule 11). A reading isn't the narration written down. Each reading has at least one thing the video doesn't: the worked example in full, a detail or an edge case. *Judged in review.*
2. **One worked example, in full** (Barbieri et al.; Fyfe et al., both in SPEC). Real values, one step per block, concrete first. It ends with a self-explanation prompt and its model answer, hidden (Bisra et al.).
3. **Check yourself between sections** (Hamaker). **Default:** one check after every one or two sections, at least two per reading. Each asks why, predict or compare, at the level of the objective (Anderson & Krathwohl, SPEC). The answer is hidden behind a button. These are practice, not marked: the quiz marks.
4. **Every heading states its point** (signaling, SPEC). "Search finds the nearest meaning, not the same words", not "Search".
5. **Key terms first, for novices only** (pre-training, SPEC; Kalyuga et al., curriculum). A `terms` block before the first section. It's left out when the learner profile says expert, and the validator checks that.
6. **At least one figure, never decorative** (multimedia, SPEC; Rey). A figure is either the end state of a scene from one of the module's storyboards, so the reading shows the same drawing the video built, or a drawing of its own (an illustration's `parts`), for something the video doesn't show (rule 1). Either way nothing is highlighted, unless the text refers to the lit part (`"highlight": true` on a scene figure). It sits right after the paragraph that refers to it (spatial contiguity, SPEC). It has a caption and alt text (WCAG 2.2 SC 1.1.1).
7. **No seductive details** (Rey; coherence, SPEC). No anecdotes, history or trivia unless an objective needs them. *Judged in review.*
8. **Cite facts** (curriculum rule 12). Paragraphs, steps, terms and check answers carry `sources`. Sources are numbered in the order they're first cited, and listed at the end with their links.
9. **Second person, plain words** (personalization, SPEC). "You", short sentences, the same everyday anchor the module's overview used (curriculum rule 3).
10. **Nothing the learner hasn't met** (curriculum rule 20). Each word is taught by an earlier item or explained where it's used, and nothing goes deeper than this point of the course needs. *Judged in review, with a note from `module.ts check`.*
11. **Length** (**default**, no source sets one): 600–1,800 words, about 3–8 minutes at 238 wpm; sections at most 350 words. The validator fails a reading outside these limits.

## Format (by example)

Prose is written as data, like drawings (ADR 0004), so the validator can see every part. Inline text allows only `` `code` `` and `**key term**`. There are no links (sources are cited by id) and no HTML.

```json
{
  "title": "How RAG finds the right passages",
  "learner": { "prior": "some", "goal": "use" },
  "objectives": [
    { "id": "describe-embedding", "text": "Describe what an embedding is and why it makes search by meaning possible" }
  ],
  "fits": { "text": "This zooms into the search step from the overview video.", "href": "../01-overview/video.mp4" },
  "sources": [
    { "id": "openai-embeddings", "title": "Vector embeddings (OpenAI API docs)", "url": "https://developers.openai.com/api/docs/guides/embeddings" }
  ],
  "terms": [
    { "term": "Embedding", "definition": "A list of numbers a model computes from text.", "sources": ["openai-embeddings"] }
  ],
  "sections": [
    {
      "heading": "Search finds the nearest meaning, not the same words",
      "objectives": ["describe-embedding"],
      "blocks": [
        { "text": "Texts with similar meanings get **embeddings** that sit close together.", "sources": ["openai-embeddings"] },
        { "figure": { "storyboard": "../01-overview/storyboard.json", "scene": "answer" }, "caption": "Your question's embedding lands near the closest passages.", "alt": "A question's dot among passage dots, with the three nearest circled." },
        { "example": "Finding the closest passage",
          "steps": [
            { "text": "Your question becomes `[0.12, 0.80]`.", "sources": ["openai-embeddings"] },
            { "text": "Passage A is `[0.10, 0.82]`, passage B is `[0.90, 0.05]`; A is far closer.", "sources": ["openai-embeddings"] }
          ],
          "explain": "Why does A win, even if it shares no words with your question?",
          "answer": "Distance between embeddings measures meaning, not shared words." },
        { "code": "similarity = dot(a, b) / (norm(a) * norm(b))" },
        { "check": "If two passages say the same thing in different words, where do their embeddings sit?", "answer": "Close together, because they mean the same thing.", "sources": ["openai-embeddings"] }
      ]
    }
  ],
  "summary": ["Embeddings turn meaning into position.", "Search returns the nearest positions, so a relevant passage can share no words with your question."]
}
```

- `learner` uses the storyboard's `lesson.learner` schema (imported, not copied) and drives rule 5.
- A drawn figure is `{ "figure": { "parts": [...], "arrange"?: [...], "arrows"?: [...] }, "caption", "alt" }`, drawn on the illustration's 1600×880 canvas; `examples/rag/reading.json` has one.
- `fits.href` and `figure.storyboard` are relative paths inside the course folder. A module run fills them in. A hand-written example points to its own storyboard.
- A block is exactly one of `text`, `figure`, `example`, `code` or `check`. A `code` block may say where it lives, with `file` (and `line`), `lang` or `terminal` ([code-frames.md](code-frames.md)).

**Validator** (`scripts/validate-reading.ts`) fails on:
- schema errors;
- ids that aren't kebab-case or are duplicated;
- an unknown objective or source;
- an objective no section names;
- a source URL that isn't `https://`;
- inline markup other than code and bold, including unclosed markers;
- no `example` block;
- fewer than two `check` blocks;
- no `figure`;
- a figure with no alt text, or one whose storyboard or scene doesn't exist;
- a drawn figure that breaks the storyboard validator's scene rules (parts, arrangements, arrows, icons, art, on-screen words), reported at its block; `reveal`, which paces parts to narration, and the whole-video rules don't apply;
- `terms` present for an expert learner, or missing for a novice (`prior: "none"`);
- a total length outside 600–1,800 words, or a section over 350.

## The page

Written by `scripts/reading.ts <reading.json> [out.html]` (default: `reading.html` beside the input).

- **Shared shell with the quiz:**
  - the same CSS tokens (light and dark), brand header and embedded font, and a hashed-inline CSP;
  - the shared frame (curriculum "Pages"): built on its own, the bar alone; in a course, `module.ts index` rebuilds the page from `reading.json` with the course's bar and sidebar, reusing the figures cached in `figures/` beside it;
  - the same escaping: all text goes in as text, and only the two inline marks become `<code>` and `<strong>`;
  - the quiz's shell moves into one shared module rather than being copied.
- **Figures:** `reading.ts` renders each scene's last frame (or drawn figure) as a PNG with Remotion's still render (as `stills.ts` already does), then embeds it as a `data:` URI. The CSP adds `img-src data:` and nothing else. This is the costly step, a few seconds per figure, so renders are cached by storyboard and scene.
- **Checks and self-explanation answers** use `<details>`/`<summary>` ("Show answer"), so they work with the keyboard and screen readers and need no script. The page needs **no JavaScript** apart from the shared light/dark toggle (curriculum "Pages") and the shared progress script with its "Mark as complete" button (pages.md, T48), and works fully without them.
- **Structure:**
  - `h1` title, then `h2` per section, one main landmark.
  - Figures are `<figure>` with `<figcaption>` and `alt`.
  - Code blocks are `<pre><code>`, scrollable, never wrapped mid-token, in an editor or terminal frame when labelled ([code-frames.md](code-frames.md)).
- **Print:** `@media print` drops the colours to black on white, opens every `<details>`, and prints each source's URL after its title.
- **Reading time** is shown in the header as "About N minutes".

### Look

Decided 2026-12-03 with the user. It lives in `scripts/page.ts` (every page) and the `CSS` in `reading.ts` and `quiz.ts`.

- **Brand:** each page opens with the small lockup (owl + "Visually Learn Anything"; [brand-identity.md](brand-identity.md) → "Learning pages"). Body text is set in Google Sans Flex, embedded as a `data:` font (Latin, weight axis only, about 50 KB; OFL, already a dependency). The CSP adds `font-src data:`. No site serves these pages (curriculum.md: no web server), so they carry the brand themselves; if a site later wraps them, it can drop the header.
- **Type:** 18px with a line height of 1.6. Comprehension improved with size up to 18 pt, and extreme line spacing hurt it (Rello, Pielot & Marcos 2016, "Make It Big!", CHI '16, doi:10.1145/2858036.2858204). WCAG 2.2 SC 1.4.12 uses 1.5 as its line-height metric.
- **Line length:** the text column is 38rem, about 70 characters. Comprehension peaks at medium lengths, and a review advises at most about 70 characters (Nanavati & Bias 2005, *Visible Language* 39(2), https://journals.uc.edu/index.php/vl/article/view/5765; Dyson 2004 found faster reading at longer lines, but readers prefer 45–72).
- **Scanning:** readers skim headings and the first words of lines ("layer-cake" scanning, Nielsen Norman Group, https://www.nngroup.com/articles/text-scanning-patterns-eyetracking/). So `h2`s get a rule above them, and each box says what it is in its first words: a worked example has a blue left bar and numbered steps; Check yourself has a violet bar and a violet label. "Show answer" is a pill button, and the answer opens in an inset.
- **Figures:** rounded, with a soft border, and dimmed to 88% brightness in dark mode, so the light scene doesn't glare.

## Testing strategy

- **Validator (`node --test`):** one failing fixture per check listed above, plus a valid fixture. A test that the committed example validates.
- **Page:**
  - no `<script>` but the shared theme toggle's;
  - no outside requests (`src`/`href` only `data:` images and the source links);
  - escaping of `<` in text;
  - `**`/`` ` `` turn into only `<strong>`/`<code>`;
  - every `<img>` has a non-empty `alt`;
  - the reading time equals words ÷ 238, rounded up.
- **By hand (T28d acceptance):** the RAG example's reading from `file://`: keyboard through the answers, print preview, and a check against rules 1 and 7, which are judged.

## Open questions

1. ~~**Markdown instead of JSON.**~~ **Resolved 2026-12-03:** JSON, approved by the user. Markdown is easier to write and reads well on GitHub. But turning it into a page needs a parser, which is a new dependency or a homemade subset, and it hides structure the validator needs: which paragraph cites what, where the checks are. JSON is recommended; say if you'd rather have Markdown.
2. ~~**Figure rendering cost.**~~ **Resolved in T28d:** both RAG figures render in one Remotion pass in about 2 seconds, cached by storyboard contents and scene, so no reuse of review frames is needed.
3. **Length defaults.** 600–1,800 words and 350 per section are starting points. Adjust after the first module review (T28f).
4. ~~**Figures keep the last beat's highlight**~~ (raised in T28d). **Resolved 2026-12-03 with the user:** a scene figure renders with nothing highlighted, from a copy of the storyboard with every `highlight` removed (no renderer change; timing is unchanged, so the frame is the same). `"highlight": true` keeps the last beat's highlight, for when the reading's text refers to the lit part.
5. ~~**Reading-only figures.**~~ **Resolved 2026-12-03 with the user (option A of two):** a figure can hold an illustration's `parts`, `arrange` and `arrows` (the storyboard's own types, imported), so a reading can draw what the video doesn't (rule 1). `scripts/reading.ts` wraps a reading's drawings into one throwaway storyboard, one single-beat illustration scene each (`drawnStoryboard` in `renderer/src/reading.ts`), and renders them in one Remotion pass, cached by the drawing's contents. Measured on the RAG reading, three figures (two scenes, one drawing; two passes) take 4.0 s uncached; cached runs stay about 0.2 s. The rejected option B, a side storyboard per reading, needed narration and beats nobody hears and tripped the storyboard's whole-video rules.
