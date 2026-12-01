import { useEffect, useLayoutEffect, useState } from "react";
import { Artifact, continueRender, delayRender, useCurrentFrame } from "remotion";

// Review geometry (ADR 0006): when REMOTION_GEOMETRY=1, each rendered frame writes what it drew as
// `geometry/<frame>.json`: every tagged element's box in video pixels, as laid out, with real font widths,
// transforms and halo reach. `scripts/stills.ts` turns it on; normal renders never measure or write anything.
export const GEOMETRY = process.env.REMOTION_GEOMETRY === "1";

// Primitives tag what they draw: `data-geo="part|halo|label"`, `data-geo-id` (the storyboard id) and
// `data-geo-pad`, how far ink reaches past the element's box (getBoundingClientRect leaves SVG strokes out).
export type GeoBox = { kind: string; id: string; x: number; y: number; width: number; height: number; opacity: number };

// Boxes are relative to the composition's root (`data-geo-root` in Lesson): the renderer offsets the page itself.
const measure = (): GeoBox[] => {
  const root = document.querySelector("[data-geo-root]")!.getBoundingClientRect();
  return [...document.querySelectorAll<HTMLElement | SVGElement>("[data-geo]")].flatMap((el) => {
    const opacity = Number(el.getAttribute("opacity") ?? getComputedStyle(el).opacity);
    if (opacity < 0.05) return []; // not shown yet
    const r = el.getBoundingClientRect();
    const pad = Number(el.dataset.geoPad ?? 0);
    const round = (n: number) => Math.round(n);
    return [{
      kind: el.dataset.geo!, id: el.dataset.geoId!, opacity: Math.round(opacity * 100) / 100,
      x: round(r.x - root.x - pad), y: round(r.y - root.y - pad), width: round(r.width + 2 * pad), height: round(r.height + 2 * pad),
    }];
  });
};

// Remounted every frame (keyed by frame in Lesson), so each frame holds its own delayRender until measured.
const Measure: React.FC<{ frame: number }> = ({ frame }) => {
  const [handle] = useState(() => delayRender(`Measuring geometry for frame ${frame}`));
  const [content, setContent] = useState<string>();
  useLayoutEffect(() => {
    // Fonts change text widths, so measure only once they've loaded.
    document.fonts.ready.then(() => setContent(JSON.stringify({ frame, boxes: measure() })));
  }, [frame]);
  useEffect(() => {
    if (content) continueRender(handle);
  }, [content, handle]);
  return content ? <Artifact filename={`geometry/${frame}.json`} content={content} /> : null;
};

export const Geometry: React.FC = () => {
  const frame = useCurrentFrame();
  return GEOMETRY ? <Measure key={frame} frame={frame} /> : null;
};
