// Find Phosphor icon names for a storyboard. Usage: node scripts/icons.ts <word>...
import { iconNames } from "../renderer/src/icons.ts";

const names = iconNames();
for (const word of process.argv.slice(2)) {
  const found = names.filter((n) => n.includes(word));
  console.log(`${word}: ${found.slice(0, 24).join(" ") || "none"}`);
}
