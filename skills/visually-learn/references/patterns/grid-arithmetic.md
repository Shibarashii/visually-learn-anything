# Pattern: grid arithmetic

A worked example on real numbers, drawn as `grid` shapes. Read this only when the mechanism transforms a grid of numbers cell by cell.

## When to use it

- Convolution, image filters, pooling, blurring or edge detection.
- Matrix multiplication or attention scores, at toy size (3×3 to 6×6).
- Any "slide a window and combine" mechanism over a 2-D array: a spreadsheet formula filled across cells, or a game-of-life step.

## When not to

- The numbers aren't the point (a network, a protocol, a pipeline). Draw the layout instead.
- The real data is too big to show. Pick a toy instance small enough that each cell holds a readable value (the validator fails cells with text under 24px). Use an analogy only if no toy instance exists.
- The arithmetic isn't in your sources. Don't make up a mechanism to have something to compute.

## The beat recipe

1. **The instance.** Show the input as numbers, shaded (`shade: true`), so it reads as a picture and as data at once. Choose values that make the arithmetic easy: 0s and one repeated value.
2. **The operator.** Show it (a filter, a weight matrix) beside the input, in its own hue, plus the window it will cover.
3. **Worked once, slowly.** On the first position, show one row's sum as a label and then the total, and fill the first output cell. Take one or two beats.
4. **Each new kind of result, once.** The first time the output turns negative or zero, give it its own beat with its working.
5. **Let it run.** Put the remaining positions in one beat's `steps`: each step moves the window one position and `show`s that output cell. Never jump to the last position.
6. **Keep the picture.** The next scene (pooling, a second operation) starts from this output, and the prompt, recap and quiz reuse it with `drawing.from`.

Keep worked sums true. A label like "−1·0 + 0·0 + 1·9 = 9" is only true at one position, so give it the beat for that position and phrase what stays on screen generally ("each row: right − left"). Overlaid parts hide what's under them, so a reused part you lay over must be drawn again on top.

## A model scene (shape only; never copy the topic or values)

```json
{ "id": "convolve", "role": "demonstration", "primitive": "illustration",
  "parts": [
    { "id": "image", "label": "Image", "labelAt": [310, 740], "shapes": [{ "shape": "grid", "x": 40, "y": 140, "cell": 90, "values": [[0, 0, 9, 9, 0, 0]], "shade": true }] },
    { "id": "window", "color": "orange", "shapes": [{ "shape": "rect", "x": 40, "y": 140, "width": 270, "height": 270, "stroke": "line", "strokeWidth": 8 }] },
    { "id": "map", "label": "Feature map", "labelAt": [1380, 550], "color": "violet", "shapes": [{ "shape": "grid", "x": 1200, "y": 140, "cell": 90, "values": [[null, null, null, null]] }] },
    { "id": "m0-0", "color": "violet", "shapes": [{ "shape": "grid", "x": 1200, "y": 140, "cell": 90, "values": [[27]], "shade": [-27, 27] }] },
    { "id": "m0-1", "color": "violet", "shapes": [{ "shape": "grid", "x": 1290, "y": 140, "cell": 90, "values": [[27]], "shade": [-27, 27] }] }
  ],
  "beats": [
    { "narration": "First, the filter sits on the top-left patch…", "highlight": "window", "show": ["m0-0"] },
    { "narration": "Keep sliding, across and down, and the map fills in…", "highlight": "map",
      "steps": [{ "move": { "window": { "x": 90 } }, "show": ["m0-1"] }] }
  ] }
```

Each output cell is its own part, so it can appear on the step that computes it. Shade every cell against one fixed range (`shade: [min, max]`) so a cell drawn alone matches the full grid.
