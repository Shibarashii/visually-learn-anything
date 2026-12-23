# ADR 0011: Things appear when named, two at a time, and shrink when the screen is crowded

- **Status:** Accepted (2026-12-02; the user chose all three options below). Amended by ADR 0014: a shrunk part's label now shrinks with it; and by T38 (2026-12-05, the user's choice): lined-up siblings shrink together, only when none is in focus. **The shrink was removed on 2026-12-23 (T51); see the last section.** The two `reveal` rules stand
- **Date:** 2026-12-02

## Context

The user watched the Tailscale test video and found that too many things pop up at once, that things appear before the narration mentions them, and that the screen gets crowded.

A count across storyboards backs this up. It matches a part's label words against the narration, so it is a heuristic:

| Storyboards | Drawing scenes | Open with more than 3 labelled parts | Beats adding more than 2 | Labelled parts on screen before they're named |
|---|---|---|---|---|
| Test bank (13) | 25 | 12 | 22 | 63 of 124 |
| Tailscale run | 3 | 2 | 2 | 15 of 26 |

The SPEC already says "Parts appear when they're described" (Schneider et al. 2018), but only as a permission: `show` exists, and nothing checks that authors use it. Nothing limits how much appears at once, or how much stays on screen.

Working memory holds about four chunks (Cowan 2001). Signaling helps learners pick what matters (Schneider et al. 2018; Alpizar et al. 2020). A diagram built up as it's explained beats one shown already drawn (Fiorella & Mayer 2016).

## Options

**Things that appear before they're named**
1. Leave it to the skill's guidance and the critic. Rejected: the guidance is already there and the bank ignores it half the time.
2. Have the validator check that a part is named by the time it shows. **Chosen, as an error** (the user's choice).

**Several things at once**
1. At most 1 new labelled thing per beat (or step).
2. **At most 2** (the user's choice). This still lets a pair appear together (a message and its reply, the two ends of a link).
3. At most 3.

**A crowded screen**
1. Zoom the whole drawing out as it fills. Rejected: the focus shrinks along with everything else.
2. Cap the count, and have authors hide old things. Rejected: the context a learner needs goes away.
3. **Shrink what the narration has left behind** (the user's choice). When more than 4 labelled things are on screen, the ones out of focus shrink to 70%. They stay in place with their labels, and grow back when the narration returns to them.

## Decision

**Named before shown (validator error, `reveal`).** A labelled part in an illustration, or in a scene's own `drawing.parts`, that first becomes visible on a beat must be named in that beat's narration or an earlier one in the scene. "Named" means the narration contains one of the significant words of its label or its id: accents folded, case ignored, a plural `s` ignored, stop words skipped. Parts already labelled in an earlier scene count as introduced. For a part whose label is a value (an address, a number), the author gives it an id made of the words the narration uses (`public-address`).

**At most 2 new per beat (validator error, `reveal`).** A beat may add at most 2 labelled parts that aren't on screen yet, and so may each of its steps. The scene's opening counts as part of its first beat. Parts already introduced in an earlier scene don't count.

**Shrink what's left behind (renderer, `crowdBeats` in `motion.ts`).** After `expandSteps`, one function goes through the beats.
- **Crowded:** more than 4 solid labelled parts are on screen.
- **In focus:** a part that is highlighted, shown or moved on this beat, or named in this beat's or the previous beat's narration.
- On a crowded beat, every out-of-focus part shrinks to 0.7 around its centre, as a `scale` added to that beat's `move` (multiplied by any scale the author set).
- When a shrunk part comes back into focus, or the screen stops being crowded, it grows back.
- **Siblings together (T38, 2026-12-05):** parts lined up as one list (the same height sharing a top or left edge, or the same width sharing a left or top edge, where the arrangement puts them) shrink only when every one of them is out of focus. The LLM course showed lists in two sizes (bars of odds, segments of a context window) once the narration moved along them. The user chose this over keeping labels full size or leaving it. It's a geometric guess: two same-size boxes that happen to share an edge count as a list.
- **Never shrunk:** parts made only of lines (a tunnel, an arrow), whose ends must stay on what they join; free labels; and a part whose box holds another shown part (a container, a cell, the crust).

Because it is written as moves, everything that follows moves follows the shrink: the spring, label placement, arrows, the validator's label check and stills.

## Consequences

- Existing storyboards fail `reveal` until they're revised. The examples are fixed in this change; the bank isn't (it's a test set, and the rerun in T24c measures the new rule against it).
- Authors write more beats or steps for a busy scene, so scenes get a little longer.
- The word match is a heuristic. A synonym in the narration ("the box" for "Homeserver") fails it. The fix is to name the thing plainly, which also helps the learner.
- Shrinking is motion that the narration doesn't describe. It is kept calm: the same settle spring, and only on crowded beats.

## Sources

- Cowan, N. (2001). The magical number 4 in short-term memory: A reconsideration of mental storage capacity. *Behavioral and Brain Sciences, 24*(1), 87–114. doi:10.1017/S0140525X01003922. Abstract read 2026-12-02.
- Schneider et al. (2018), Alpizar et al. (2020) and Fiorella & Mayer (2016), as listed in the SPEC.

## Amendment: the shrink is removed (2026-12-23, T51)

The user watched module 1 of the containers course and saw objects resize at random, out of step with the narration. In "Containers inside VMs" at 1:41, two containers appear inside a VM and that makes the screen crowded, so the hypervisor and the physical machine under the VM shrank at that moment. The narration was about the containers, and the VM no longer sat on what it runs on.

- **Decision (the user's choice):** delete `crowdBeats`. Nothing resizes unless the storyboard asks for it with `scale`. On a crowded screen the highlight already fades everything else (`dimBeats`, T40), which finds the focus without motion.
- **Why not add more exceptions:** lines, containers, line ends and lined-up siblings already were exceptions, and stacked layers would have been the next. Size and contact carry meaning in a drawing (what sits on what), and the renderer can't tell when they do.
- **Consequence:** a crowded drawing stays at full size, so its labels have less free room. The validator still notes a label with no clear place.
