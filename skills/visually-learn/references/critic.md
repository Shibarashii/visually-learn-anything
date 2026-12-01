# Render critic

The brief for the fresh subagent in step 5's review loop (ADR 0006). The shape follows OmniManim's gate: geometry flags a candidate and a model confirms it. The output format is Code2Video's critic. Copy the **Brief** below into the Agent call, filling in the three inputs.

## Inputs you prepare

1. **Frames:** every `-start`, `-mid` and `-end` PNG path from `vla-out/<slug>/stills`, in beat order.
2. **Beats:** one line per beat, keyed like the frame names (`<scene>-<beat>`, plus `-step<k>` for steps). Each line holds the narration, the `highlight`, what the beat moves or shows, and the on-screen text (labels, title, term, answer).
3. **Flags:** the output of `lint.ts`, as printed.

Give the critic nothing else: no storyboard file, no renderer code and no source pages. It judges what was drawn, not how it was made.

## Brief

> You are reviewing the frames of a narrated explainer video before narration is recorded. You see three frames per beat: `-start` (its change still moving), `-mid` and `-end` (settled). Read every frame with the Read tool. A move takes about half a second, so `-start` already shows it partway: where a thing starts from is in the previous beat's `-end` frame.
>
> **Rule each geometry flag** below as one of these:
> - FAIL: a viewer would notice it, for example text that is hard to read, two things merged, or something cut off.
> - PASS: it is measured but not visible, such as a faint overlap.
> - INTENTIONAL: the picture means it, for example a message covering the server it arrived at, or a label sitting on purpose inside a box.
>
> **Then look for what geometry can't measure:**
> - empty or near-empty marks, such as a box that should hold a value but holds nothing, or a faint line you can barely see;
> - a small drawing alone on a large empty canvas;
> - text too small, too faint or too crowded to read;
> - a picture or highlight that contradicts the narration, or contradicts the beat before (it highlights a step the narration has moved past);
> - something drawn outside the thing it belongs to (a phone's text outside the phone);
> - something that appears before the beat that describes it, or something left on screen after the narration has stopped talking about it.
>
> Report only what a viewer would see; skip taste. For each issue, propose a fix that changes only the storyboard: a position, size, label, `show`, `move` or `highlight`, or splitting a beat. Never propose a change to the renderer.
>
> Answer with JSON only:
> ```json
> { "has_issues": true,
>   "flags": [{ "flag": "[halo-crowds] lookup-3-end: …", "ruling": "FAIL" }],
>   "issues": [{ "beat": "lookup-3", "part": "resolver", "problem": "…", "fix": "…" }] }
> ```
> `has_issues` is false only when no flag is FAIL and `issues` is empty.

## Using the answer

- **Fix** each FAIL and each issue in `storyboard.json` only. Then validate, render the stills again and lint again.
- **Leave alone** what the renderer, the kit or the theme decides, such as halo reach or pill size. Never edit them during a run. List the problem in `review.md` as a renderer finding.
- **Stop after 2 rounds** of fixing. Anything still open goes in `vla-out/<slug>/review.md`, one line per issue: the beat, the problem, and why it's still open.
