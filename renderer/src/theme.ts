// Shared look (SPEC: Tech Stack → Look). Light theme: dark text on off-white (Tailwind slate/blue values).
// Every text colour keeps ≥ 4.5:1 contrast on every surface, dimmed labels included (WCAG 2.2 SC 1.4.3),
// and arrows and borders keep ≥ 3:1 (SC 1.4.11). Both are checked in test/renderer.test.ts.
export const theme = {
  background: "#f8fafc", // slate-50: off-white, softer than pure white at full screen
  surface: "#ffffff", // node, card and code panel fill
  text: "#0f172a", // slate-900
  textDim: "#64748b", // slate-500: de-emphasised labels while something else is highlighted
  line: "#7a889c", // arrows and resting borders: as light as 3:1 allows
  accent: "#2563eb", // blue-600: the one highlighted thing per beat (signaling)
  font: "'Inter Variable', Inter, system-ui, sans-serif",
  mono: "'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, monospace",
  fill: "#f1f5f9", // slate-100: the one tint drawings may fill with; strokes keep 3:1 on it
  codeHighlight: "#eff6ff", // blue-50: the highlighted code line's band
  syntax: {
    keyword: "#6d28d9", // violet-700
    string: "#15803d", // green-700
    number: "#c2410c", // orange-700
    comment: "#5b6b7f", // a touch darker than textDim so comments pass on the highlight band
  },
};
