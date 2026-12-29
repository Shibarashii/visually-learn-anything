# Rubric

Every rule comes from the sources in the project spec (`claude/SPEC.md`, "Design foundations"); keep the two in sync. The validator (`scripts/validate.ts`) checks the mechanical rules. You check the **judged** items yourself in step 5, against the storyboard and the review stills.

## Judged items (your self-review)

- [ ] **Accuracy:** every factual beat says only what its cited source says. Re-read the source when unsure.
- [ ] **Coherence:** no seductive details (interesting but irrelevant facts), no decorative graphics, no background music.
- [ ] **Graphics show the content:** each demonstration uses the graphic that fits (the table in SKILL.md step 4). Physical things and spatial layouts are drawn and moved, not boxed; things look like what they are, and messages show their contents.
- [ ] **Colour codes:** each hue marks one side, the same in every scene; nothing is coloured for looks.
- [ ] **Signaling:** the hook or activation previews what's coming; narration uses pointer words; each beat highlights what it's talking about: one thing, or the 2–3 parts that act as one. Nothing the narration describes arrives faded.
- [ ] **The hook fits:** the learner can understand it from what they knew before the video; a question only for a problem they already know.
- [ ] **Few new ideas:** about three new terms, commands, options or symbols at most, each command introduced and each option shown when its problem appears.
- [ ] **Personalization:** conversational, second person ("your question…"), not formal or textbook-like.
- [ ] **Temporal contiguity:** each highlight, token, move or `show` happens on the beat whose first words describe it, and answers appear on the beat that gives them. Scene-setting sits in its own beat before. In a beat about two things, the second arrives on a step with its own sentence (validator: `timing`).
- [ ] **Arrows:** each reads true aloud as "A goes to B" or "A becomes B", and a pair of things points the same way everywhere (validator notes arrows back to an older part).
- [ ] **Stills:** everything is readable and nothing overlaps. The review loop (lint, critic, at most 2 rounds) fixed it or listed it in `review.md`.
- [ ] **One running example:** one concrete instance runs from hook to quiz, real values before the name of the idea (worked examples, Barbieri et al. 2023; concreteness fading, Fyfe et al. 2014).
- [ ] **Worked once, then run:** the first step is shown in full; the rest run one step at a time, never jumping to the end; each new kind of result has its working shown once.
- [ ] **Never leave the picture:** hook, prompts, recap and quiz show the running example's drawing, built up and kept (Fiorella & Mayer 2016). No presenter (Beege et al. 2023).
- [ ] **Labels stay true:** nothing left on screen contradicts the picture after it changes.
- [ ] **Mute test:** a fresh subagent shown only the stills explains the mechanism.

## The principles

Mayer, R. E. (2023). Research-based principles for designing multimedia instruction. In Overson et al. (Eds.), *In Their Own Words*, APA Div. 2. Median effect sizes (d) are in brackets.

**Foundation, multimedia (1.35):** people learn more deeply from words and graphics than from words alone. Every demonstration scene uses a graphic primitive (validator).

| Principle (d) | Rule | Checked by |
|---|---|---|
| Coherence (0.86) | No seductive details, decorative visuals or background music | you |
| Signaling (0.70) | Preview at the start, pointer words, one focus per beat | validator + you |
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
- **Colour:** colour coding linked information and improved retention and transfer (Ozcelik et al. 2009); colour for mood alone has small effects (Brom et al. 2018; Wong & Adesope 2021). Colour is never the only cue (WCAG 2.2 SC 1.4.1).
- **Cueing and feedback:** visual cues improve retention and transfer (Schneider et al. 2018; Alpizar et al. 2020), and shown feedback carries the learning from a question (Wisniewski et al. 2020; Yang et al. 2021).
- **Drawings:**
  - Simple drawings beat detailed ones (Butcher 2006).
  - Animation beats static pictures most when it shows the change itself: d = 0.40 (Höffler & Leutner 2007).
- **Captions:** closed captions satisfy WCAG 2.2 SC 1.2.2 (technique G87). They ship as `video.srt`, never burned in.
- **Contrast:** text ≥ 4.5:1 and graphics ≥ 3:1 (WCAG 2.2 SC 1.4.3 and 1.4.11), enforced by the theme.
