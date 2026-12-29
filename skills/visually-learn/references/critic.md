# Render critic

The brief for the fresh subagent in step 5's review loop (ADR 0006). The shape follows OmniManim's gate: geometry flags a candidate and a model confirms it. The output format is Code2Video's critic. Copy the **Brief** below into the Agent call, filling in the three inputs. Leave the model as the session's: Sonnet missed judgement calls that it caught (T19d).

## Inputs you prepare

1. **Frames:** PNG paths from `vla-out/<slug>/stills` (rendered at `--scale=0.5`), in beat order. Images are most of a review's cost, so send only these:
   - the `-end` frame of every beat and step;
   - the `-start` frame of every beat or step that has a `move`, `show` or `hide`;
   - every frame a lint flag names.

   Never send `-mid` frames: they show the same settled picture as `-end`. In round 2, send only the beats you changed in round 1, plus the beat before and after each one.
2. **Beats:** one line per beat, keyed like the frame names (`<scene>-<beat>`, plus `-step<k>` for steps). Each line holds the narration spoken **while that frame is up** (split a beat's sentences over its steps: with one step per later sentence, one each; otherwise an even share of the words), the `highlight`, what the beat moves or shows, and the on-screen text (labels, title, term, answer).
   Start the list with one line, **what the learner knows before the video**: the terms and commands earlier videos taught, or "nothing about <topic>" for a video on its own. In round 2, leave the hook and new-idea checks out: the critic sees only part of the video.
3. **Flags:** the output of `lint.ts`, as printed.

Give the critic nothing else: no storyboard file, no renderer code and no source pages. It judges what was drawn, not how it was made.

## Brief

> You are reviewing the frames of a narrated explainer video before narration is recorded. Every beat has its `-end` frame (settled). A beat that changes something also has `-start` (its change still moving). A beat with no frames listed is unchanged since the last review: skip it. Read every frame you're given with the Read tool. A move takes about half a second, so `-start` already shows it partway: where a thing starts from is in the previous beat's `-end` frame.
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
> - a picture that is ahead of the voice: for each line, name what its words are about, then what is lit or newly there. If they differ (the voice is on docker D, the picture already on container D), it's off beat, even when a later line catches up;
> - an arrow that says the reverse of the narration: read each one aloud as "A goes to B" or "A becomes B" (three containers pointing at the image that made them is backwards), or two frames where the same pair points both ways;
> - something drawn outside the thing it belongs to (a phone's text outside the phone);
> - a hook that asks about something the video hasn't shown and the learner hasn't met (a list, a command, an error): say what it relies on. **What the learner knows before the video** is listed with the beats;
> - more than about three new ideas in the whole video (terms, commands, options and symbols not in that list): name them all, and propose which to leave to another video;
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
