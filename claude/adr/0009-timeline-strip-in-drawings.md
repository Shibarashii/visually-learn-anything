# ADR 0009: Time in drawings, as a renderer-drawn timeline strip

- **Status:** Accepted (2026-12-02)
- **Date:** 2026-12-02

## Context

Two bank topics (claude/test-bank.md) needed time passing inside a drawing:
- **printing-press** hand-drew its timeline: a line, ticks, date labels and a triangle moved along it, placed by guesswork.
- **vaccines** had no way to say "weeks later". The real virus just appeared on the same canvas, so the second episode didn't read as a jump in time.

Options considered:

1. **A `timeline` primitive.** Rejected. A primitive owns the screen, but here the drawing changes as time passes, so the two have to share it.
2. **Free-form time captions** ("Later…"). Rejected. They say that time passed, but not how much, or in what order.
3. **A timeline strip on illustration scenes, with a marker that beats move.** Chosen.

## Decision

An illustration scene may have `timeline: [mark, …]`: 2–6 marks of at most 3 words each ("1440", "3 weeks later"). The renderer draws them as a strip along the bottom of the canvas, evenly spaced, with labelled ticks in the theme's look.

A beat's `time` names a mark. A marker slides there as the beat starts, with the settle spring, and holds until another beat moves it, like `move`. Before any `time`, it sits on the first mark. The current mark's label is drawn in the text colour; the others are dimmed.

The strip owns the bottom 120px of the canvas, a band where parts and labels may not be drawn. The validator fails a part or label drawn into that band, and a `time` that isn't one of the marks. Marks count as on-screen text. A scene that reuses the drawing (`drawing.from`) shows the strip as that scene ended.

## Consequences

- Claude names the marks and the beat each one belongs to; the renderer does the coordinates, as with `arrange` (ADR 0007).
- It's an additive schema change: storyboards without `timeline` render as before.
- A two-mark strip is the "weeks later" episode cut: the same beat can `hide` the first episode's parts and `show` the second's.
- Not covered: marks spaced by real time (1440, 1450, 1500 at proportional distances), and time on non-illustration scenes. ponytail: even spacing covers both bank topics; add real spacing when a topic needs uneven gaps to read correctly.
