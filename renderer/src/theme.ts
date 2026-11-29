// Shared colours (Tailwind slate/sky values). Every text colour keeps ≥ 4.5:1 contrast on every
// surface, dimmed labels included (WCAG 2.2 SC 1.4.3); checked in test/renderer.test.ts.
export const theme = {
  background: "#0f172a", // slate-900
  surface: "#1e293b", // slate-800: node and card fill
  text: "#f8fafc", // slate-50
  textDim: "#94a3b8", // slate-400: de-emphasised labels while something else is highlighted
  line: "#475569", // slate-600: arrows and resting borders
  accent: "#38bdf8", // sky-400: the one highlighted thing per beat (signaling)
  font: "Inter, system-ui, sans-serif",
  mono: "ui-monospace, Menlo, Consolas, 'DejaVu Sans Mono', monospace",
  codeHighlight: "#123552", // the highlighted code line's band: every syntax colour stays ≥ 4.5:1 on it
  syntax: {
    keyword: "#c4b5fd", // violet-300
    string: "#86efac", // green-300
    number: "#fdba74", // orange-300
    comment: "#a3b1c6", // a touch lighter than textDim so comments pass on the highlight band
  },
};
