import { iconBody } from "../icons.ts";

// A Lucide icon in `color` (its strokes use currentColor). The validator has already rejected unknown
// names, so a missing one just draws nothing. The SVG body comes from the pinned package, never from the storyboard.
export const Icon: React.FC<{ name: string; size: number; color: string }> = ({ name, size, color }) => {
  const body = iconBody(name);
  return body ? (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ color, flex: "none" }} dangerouslySetInnerHTML={{ __html: body }} />
  ) : null;
};
