import { useEffect, useLayoutEffect, useState } from "react";
import { Artifact, continueRender, delayRender, useCurrentFrame } from "remotion";
import { theme } from "./theme.ts";

// Review geometry (ADR 0006): when REMOTION_GEOMETRY=1, each rendered frame writes what it drew as
// `geometry/<frame>.json`: every tagged element's box in video pixels, as laid out, with real font widths,
// transforms and halo reach. `scripts/stills.ts` turns it on; normal renders never measure or write anything.
export const GEOMETRY = process.env.REMOTION_GEOMETRY === "1";

// Primitives tag what they draw: `data-geo="part|stroke|halo|label"`, `data-geo-id` (the storyboard id) and
// `data-geo-pad`, how far ink reaches past the element's box (getBoundingClientRect leaves SVG strokes out).
// Labels also carry `broken`: a word in them is split across two lines. Arrows (`data-geo="arrow"`, id `from>to`) are
// one straight segment each: its box's diagonal, rising (bottom-left to top-right) when `data-geo-rising` is set.
export type GeoBox = { kind: string; id: string; x: number; y: number; width: number; height: number; opacity: number; broken?: boolean; rising?: boolean };

// Whether any word of the element's text sits on more than one line: a Range over the word gets one rect per line.
const splitsAWord = (el: Element) => {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (const match of (node.textContent ?? "").matchAll(/\S+/g)) {
      const range = document.createRange();
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) return true;
    }
  }
  return false;
};

// Boxes are relative to the composition's root (`data-geo-root` in Lesson): the renderer offsets the page itself.
const measure = (): GeoBox[] => {
  const root = document.querySelector("[data-geo-root]")!.getBoundingClientRect();
  return [...document.querySelectorAll<HTMLElement | SVGElement>("[data-geo]")].flatMap((el) => {
    // What shows is the product of every opacity up to the root (a part fading in, inside a scene fading in).
    let opacity = 1;
    for (let e: Element | null = el; e && !e.hasAttribute("data-geo-root"); e = e.parentElement) {
      opacity *= Number(e.getAttribute("opacity") ?? getComputedStyle(e).opacity);
    }
    if (opacity < 0.05) return []; // not shown yet
    const r = el.getBoundingClientRect();
    const pad = Number(el.dataset.geoPad ?? 0);
    const round = (n: number) => Math.round(n);
    return [{
      ...(el.dataset.geo === "label" ? { broken: splitsAWord(el) } : {}),
      ...(el.dataset.geoRising ? { rising: true } : {}),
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
    // Measure only once the page looks like the screenshot will: the renderer sizes the composition's container
    // after this first commit (until then the root is 0×0 and anything laid out by flexbox is wrong), and fonts
    // change text widths. Wait a frame at a time for both; give up after about two seconds and measure anyway.
    let tries = 0;
    const attempt = () => {
      const root = document.querySelector("[data-geo-root]")!.getBoundingClientRect();
      const ready = root.width > 0 && document.fonts.check(`40px "${theme.font.split(",")[0].replace(/['"]/g, "")}"`);
      if (!ready && tries++ < 120) return void requestAnimationFrame(attempt);
      setContent(JSON.stringify({ frame, size: [root.width, root.height], boxes: measure() }));
    };
    attempt();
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
