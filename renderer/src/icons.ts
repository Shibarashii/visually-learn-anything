// Lucide icons as SVG data (`@iconify-json/lucide`, ISC). Shared by the renderer and the validator, so a
// name that passes validation always draws. ponytail: follows one level of alias, which is all Lucide uses.
import { icons } from "@iconify-json/lucide";

export const iconBody = (name: string): string | undefined =>
  icons.icons[icons.aliases?.[name]?.parent ?? name]?.body;
