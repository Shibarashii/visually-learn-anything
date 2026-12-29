# Pattern: code trace

Running code, shown line by line on real values. Read this only when the lesson is about what code *does* when it runs, not what it says.

## When to use it

- Recursion, function calls and returns, the call stack.
- A loop counting or building something up, one iteration at a time.
- A variable or data structure changing as lines run (a swap, a list being sorted, a pointer moving).

## When not to

- The learner only needs to read or type the code (syntax, an API). Use the `code` primitive and highlight lines.
- The trace would need more than about 3 levels of calls or 4 iterations to make its point. Pick a smaller input.
- What happens at run time isn't in your sources. Don't trace behaviour you can't cite.

## The picture

An `illustration` with two kinds of part, and a running line:

1. **The code panel:** one `text` shape holding the whole function, top-left, never edited, with its `"lang"` (which colours it and adds a 54px title bar) and `"numbers": true` so the narration's "line four" can be found at a glance. It stays the same, so the viewer always knows where they are. Number it wherever it appears (hook included), and only code: leave commands, codons and formulas unnumbered.
2. **The run-time state:** what the code builds as it runs. For calls, that's one stack frame per call (a coloured `rect`, labelled `fact(3): n = 3` beside it), stacked upward with at least a 40px gap: a highlighted frame's glow reaches 36px past it. For a loop, it's the variables' current values.

**The running line** is not a part: a beat or step's `run: { "code-panel": 2 }` bands line 2 (from 1) of the panel and draws a pointer left of it, until a later `run` changes it (`null` clears it). It stays on while the highlight moves to the frame, so the viewer sees which line runs and what it does at once. Leave the panel's `x` at least 1.3 × its `size` for the pointer. A new call starts back at line 1. A scene starts with no running line, so set it on the first beat.

**A block** the narration names (an `if`'s indented block, an `else` that gets skipped) is a range: `run: { "code-panel": [4, 7] }` bands lines 4 to 7, so the code lights up as it's spoken about. Never fake it with a second `text` part laid over the panel: its padding covers the neighbouring lines.

## The beat recipe

1. **Point, then run.** Set `run` to the line first, in its own beat or step, and name the line ("first, line two: the base case"). Then show what that line does.
2. **Substitute in steps.** Show the running line inside its frame as a `text` shape, and rewrite it one step per beat, one part per version at the same `x, y`. Hide the old version and show the new one: `return n * fact(n - 1)`, then `return 3 * fact(3 - 1)`, then `return 3 * fact(2)`. Work the first call in full. Later calls may take two versions in one beat.
3. **Pause, don't vanish.** When a frame calls another, leave its last line on screen. It's waiting there, and the narration says so.
4. **A return travels.** A returned value is a free label (`returns 1`) beside the callee's frame. Hide the frame, `move` the label down to the caller's row, then swap the caller's line for its substituted version (`return 2 * 1`) and highlight it. The narration names the swap: "that 1 takes the place of fact of 1".
5. **Calls and returns are two scenes.** The two halves rarely fit in 60 s together. Redraw the second scene's parts in the state the first one ended in, with the same ids, so the labels count as already introduced.
6. **Keep the picture.** The prompt, recap and quiz use `drawing.from` with the returns scene. That scene ends with an empty stack, so `show` the frames again.

A highlight lights a whole part, never part of a line. So the line that just changed is the part you highlight, and the narration says which piece changed. A highlighted line gets the code band (blue fill and outline), not a glow. Lint flags a code panel that crosses another panel or straddles a part's edge (`text-overlap`); a line inside its frame is fine.

## A model scene (shape only; never copy the function or values)

```json
{ "id": "calls", "role": "demonstration", "primitive": "illustration",
  "parts": [
    { "id": "code-panel", "shapes": [{ "shape": "text", "x": 120, "y": 40, "size": 34, "lang": "python", "text": "def fact(n):\n    if n == 1:\n        return 1\n    return n * fact(n - 1)" }] },
    { "id": "call-3", "color": "violet", "label": "fact(3): n = 3", "labelAt": [480, 710], "shapes": [{ "shape": "rect", "x": 700, "y": 660, "width": 600, "height": 100, "rx": 16, "fill": "fill", "strokeWidth": 6 }] },
    { "id": "l3-a", "shapes": [{ "shape": "text", "x": 755, "y": 664, "size": 34, "text": "return n * fact(n - 1)" }] },
    { "id": "l3-b", "shapes": [{ "shape": "text", "x": 755, "y": 664, "size": 34, "text": "return 3 * fact(3 - 1)" }] }
  ],
  "beats": [
    { "narration": "You call fact of 3…", "highlight": "call-3", "show": ["call-3"], "run": { "code-panel": 1 } },
    { "narration": "First, line two: the base case… so Python skips to the last line.",
      "run": { "code-panel": 2 }, "steps": [{ "run": { "code-panel": 4 } }] },
    { "narration": "That last line is n times fact of n minus 1.", "highlight": "l3-a", "show": ["l3-a"] },
    { "narration": "Swap in the 3…", "highlight": "l3-b", "show": ["l3-b"], "hide": ["l3-a"] }
  ] }
```
