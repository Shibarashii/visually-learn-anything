# Rubric

Every rule comes from the sources in the project spec (`claude/SPEC.md`, "Design foundations"); keep the two in sync. The validator (`scripts/validate.ts`) checks the mechanical rules. You check the **judged** items yourself in step 5, against the storyboard and the review stills.

## Judged items (your self-review)

- [ ] **Accuracy:** every factual beat says only what its cited source says. Re-read the source when unsure.
- [ ] **Coherence:** no seductive details (interesting but irrelevant facts), no decorative graphics, no background music.
- [ ] **Graphics show the content:** each demonstration uses the graphic that fits (see the table in SKILL.md step 4). Physical things, spatial layouts (networks, maps, routes) and changes in them are drawn and moved, not boxed.
- [ ] **Icons are concrete:** each icon names a thing with a recognisable look, and labels for abstractions have no icon.
- [ ] **Drawings are simple:** line drawings with only the parts the narration needs, labelled on the part.
- [ ] **Signaling:** the hook or activation previews what's coming; narration uses pointer words; each beat highlights the one thing it's talking about.
- [ ] **Personalization:** conversational, second person ("your question…"), not formal or textbook-like.
- [ ] **Temporal contiguity:** each highlight, token or move happens in the beat whose narration describes it.
- [ ] **Stills:** every label is readable and inside its box, and nothing overlaps.

## The principles

Mayer, R. E. (2023). Research-based principles for designing multimedia instruction. In Overson et al. (Eds.), *In Their Own Words*, APA Div. 2. Median effect sizes (d) are in brackets.

**Foundation, multimedia (1.35):** people learn more deeply from words and graphics than from words alone. Every demonstration scene uses a graphic primitive (validator).

| Principle (d) | Rule | Checked by |
|---|---|---|
| Coherence (0.86) | No seductive details, decorative visuals or background music | you |
| Signaling (0.70) | Preview at the start, pointer words, one highlight per beat | validator + you |
| Redundancy (0.10) | No narration printed on screen; short labels only | validator (≤ 12 words per on-screen element) |
| Spatial contiguity (0.82) | Labels sit on what they name, never in a legend | primitives |
| Temporal contiguity (1.31) | The visual change happens while the narration describes it | per-beat audio timing + you |
| Segmenting (0.67) | 4–8 scenes, each ≤ 60 s | validator |
| Pre-training (0.78) | Key-terms scene before the mechanism; skipped for experts | validator |
| Modality (1.00) | Words are spoken; only short technical labels on screen | validator |
| Personalization (1.00) | Conversational, second person | you |
| Voice (0.74) | Natural neural voice | TTS choice |
| Embodiment (0.58) | Not used (no on-screen agent) | — |
| Image (0.19) | No talking head or presenter image | primitives |
| Generative activity (0.71) | 1–2 pause-and-predict prompts and 2–3 recall questions | validator |

**Other sources:**
- **Length:** 6:00 at most. Engagement drops sharply after about 6 minutes (Guo, Kim & Rubin 2014).
- **Lesson structure:** Merrill (2002), *First principles of instruction*: problem-centred hook, activation, demonstration, application, integration.
- **Objectives:** revised Bloom (Anderson & Krathwohl 2001), a verb plus knowledge.
- **Graphics:** Clark & Lyons (2011), *Graphics for Learning*: representational, organizational, relational and transformational graphics, never decorative.
- **Drawings:**
  - Simple drawings beat detailed ones (Butcher 2006).
  - Animation beats static pictures most when it shows the change itself: d = 0.40 (Höffler & Leutner 2007).
- **Captions:** closed captions satisfy WCAG 2.2 SC 1.2.2 (technique G87). They ship as `video.srt`, never burned in.
- **Contrast:** text ≥ 4.5:1 and graphics ≥ 3:1 (WCAG 2.2 SC 1.4.3 and 1.4.11), enforced by the theme.
