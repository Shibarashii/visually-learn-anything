// Writes sources.md next to a storyboard: every source the video cites, with the scenes that cite it.
// Usage: node scripts/sources.ts <dir>/storyboard.json   → <dir>/sources.md
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { Storyboard } from "../renderer/src/storyboard.ts";
import type { Credit } from "./art.ts";

// Sources in the order the video first cites them; a source nothing cites isn't listed.
export const sourcesMarkdown = (board: Storyboard, dir?: string) => {
  const citedIn = new Map<string, string[]>();
  for (const scene of board.video.scenes) {
    for (const id of scene.beats.flatMap((b) => b.sources ?? [])) {
      const scenes = citedIn.get(id) ?? [];
      if (!scenes.includes(scene.id)) scenes.push(scene.id);
      citedIn.set(id, scenes);
    }
  }
  const lines = [...citedIn].map(([id, scenes], i) => {
    const source = board.lesson.sources.find((s) => s.id === id);
    return source ? `${i + 1}. [${source.title}](${source.url}): cited in ${scenes.join(", ")}` : `${i + 1}. ${id} (not in lesson.sources)`;
  });
  // Fetched art (ADR 0008) is credited as its licence asks, from the credit scripts/art.ts saved with it.
  const art = [...new Set(board.video.scenes.flatMap((scene) => {
    const parts = scene.primitive === "illustration" ? scene.parts : "drawing" in scene ? (scene.drawing?.parts ?? []) : [];
    return parts.flatMap((p) => p.shapes.flatMap((s) => (s.shape === "art" ? [s.name] : [])));
  }))];
  const credits = dir === undefined ? [] : art.map((name) => {
    const c = JSON.parse(readFileSync(join(dir, "art", `${name}.json`), "utf8")) as Credit;
    return `- [${c.title}](${c.url}) by ${c.author}, ${c.licence}`;
  });
  const artSection = credits.length ? `\n## Art\n\n${credits.join("\n")}\n` : "";
  return `# Sources: ${board.lesson.topic}\n\n${lines.join("\n")}\n${artSection}`;
};

if (import.meta.main) {
  const path = process.argv[2];
  if (!path) {
    console.error("Usage: node scripts/sources.ts <path/to/storyboard.json>");
    process.exit(1);
  }
  const out = join(dirname(path), "sources.md");
  writeFileSync(out, sourcesMarkdown(Storyboard.parse(JSON.parse(readFileSync(path, "utf8"))), dirname(path)));
  console.log(`Wrote ${out}`);
}
