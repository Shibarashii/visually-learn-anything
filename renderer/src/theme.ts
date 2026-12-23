import type { Hue } from "./storyboard.ts";

// Shared look (SPEC: Tech Stack → Look → "Brand identity: Material Calm"). Light theme: dark text on off-white,
// in Google Material grey/tonal values. These tokens are the source of truth; the Figma sketches are not.
// Every text colour keeps ≥ 4.5:1 contrast on every surface, dimmed labels included (WCAG 2.2 SC 1.4.3),
// and arrows and borders keep ≥ 3:1 (SC 1.4.11). Both are checked in test/renderer.test.ts.
export const theme = {
  background: "#f8f9fa", // grey 50: off-white, softer than pure white at full screen
  surface: "#ffffff", // node, card and code panel fill
  text: "#202124", // grey 900
  textDim: "#5f6368", // grey 700: de-emphasised labels while something else is highlighted
  line: "#80868b", // arrows and resting borders: as light as 3:1 allows
  accent: "#1967d2", // blue 700: the one highlighted thing per beat (signaling)
  fade: 0.4, // sketch F: while something is highlighted, every other part and box fades to 40% (labels dim to textDim instead)
  halo: "#e1ebfd", // between blue 50 and 100, as dark as 3:1 for grey lines allows: the soft glow behind the highlighted part
  font: "'Google Sans Flex Variable', system-ui, sans-serif",
  mono: "'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, monospace",
  fill: "#f1f3f4", // grey 100: the one tint drawings may fill with; strokes keep 3:1 on it
  codeHighlight: "#e8f0fe", // blue 50: the highlighted code line's band
  // Colour coding (Ozcelik et al. 2009): the same thing keeps one hue in every scene. `ink` (Material tone ~40) is for strokes,
  // borders, icons and text; `tint` (tone ~95) for fills. No blue, which stays the highlight. Labels always stay,
  // so colour is never the only cue (WCAG 1.4.1). Contrast is tested in test/renderer.test.ts.
  palette: {
    orange: { ink: "#a75400", tint: "#fef7e0" },
    green: { ink: "#188038", tint: "#e6f4ea" },
    violet: { ink: "#8430ce", tint: "#f3e8fd" },
    teal: { ink: "#00796b", tint: "#e0f2f1" },
    rose: { ink: "#c5221f", tint: "#fce8e6" },
  } satisfies Record<Hue, { ink: string; tint: string }>,
  syntax: {
    keyword: "#8430ce", // purple 700
    string: "#137333", // green 800: green 700 misses 4.5:1 on the highlight band
    number: "#a75400", // the orange ink
    key: "#00796b", // the teal ink: names in JSON and YAML, on pages only for now
    comment: "#5f6368", // textDim: already passes on the highlight band
  },
};
