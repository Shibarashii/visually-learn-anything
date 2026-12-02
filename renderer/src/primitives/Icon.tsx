import { iconArt } from "../icons.ts";
import { theme } from "../theme.ts";

// A Phosphor icon in `color`, at (x, y) inside an SVG or inline in HTML: its tonal body in `tint` under the outline
// (sketch F). The validator has already rejected unknown names, so a missing one draws nothing. The SVG comes from the
// pinned package, never from the storyboard.
export const Icon: React.FC<{ name: string; size: number; color: string; tint?: string; line?: number; x?: number; y?: number }> = (
  { name, size, color, tint = theme.surface, line = 6, x, y },
) => {
  const art = iconArt(name, size, line);
  return art ? (
    <svg x={x} y={y} width={size} height={size} viewBox="0 0 256 256" overflow="visible" style={{ color, flex: "none" }}>
      <g fill={tint} dangerouslySetInnerHTML={{ __html: art.tint }} />
      <g dangerouslySetInnerHTML={{ __html: art.outline }} />
    </svg>
  ) : null;
};
