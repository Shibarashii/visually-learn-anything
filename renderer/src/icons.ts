// Phosphor icons (`@iconify-json/ph`, MIT) as SVG data from the pinned package, shared by the renderer and the validator,
// so a name that passes validation always draws. Each icon is drawn the sketch-F way: its duotone layer becomes a tinted
// body under the outline, and the outline's weight is picked by size so the line stays near the drawings' 6px (a single
// weight would grow heavy as icons get bigger). ponytail: follows one level of alias, which is all Phosphor uses.
import { icons as ph } from "@iconify-json/ph";

const body = (name: string) => ph.icons[ph.aliases?.[name]?.parent ?? name]?.body;
// Phosphor's outline weights and their stroke width on its 256-unit grid.
const WEIGHTS: [suffix: string, stroke: number][] = [["", 16], ["-light", 12], ["-thin", 8]];

export type IconArt = { tint: string; outline: string };
export const iconArt = (name: string, size: number, line = 6): IconArt | undefined => {
  const duotone = body(`${name}-duotone`);
  if (!duotone) return undefined;
  const off = ([, stroke]: [string, number]) => Math.abs((stroke * size) / 256 - line);
  const [suffix] = WEIGHTS.reduce((best, w) => (off(w) < off(best) ? w : best));
  const tint = (duotone.match(/<path[^>]*opacity="\.2"[^>]*\/>/g) ?? []).join("").replaceAll(' opacity=".2"', "");
  return { tint, outline: body(name + suffix) ?? "" };
};
export const hasIcon = (name: string) => iconArt(name, 24) !== undefined;
// Every name a storyboard may use (the duotone set), for scripts/icons.ts.
export const iconNames = () => Object.keys(ph.icons).filter((n) => n.endsWith("-duotone")).map((n) => n.slice(0, -"-duotone".length));
