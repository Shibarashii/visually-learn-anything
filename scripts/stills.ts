// Review stills: render a storyboard to PNGs without narration, so Claude can look at what it drew and
// redraw before TTS costs money (SKILL.md step 5). One still per scene at its last frame, or, given a
// scene id, one per beat of that scene (to check each move of an illustration).
// Usage: node scripts/stills.ts <storyboard.json> <out-dir> [scene-id]
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Storyboard, beatFrames, sceneFrames } from "../renderer/src/storyboard.ts";

// The last frame of each scene (or of each beat of one scene), when every highlight and move has settled.
export const shotsFor = (board: Storyboard, sceneId?: string) => {
  const shots: { name: string; frame: number }[] = [];
  let start = 0;
  for (const scene of board.video.scenes) {
    if (scene.id === sceneId) {
      let end = start;
      for (const [i, beat] of scene.beats.entries()) {
        end += beatFrames(beat);
        shots.push({ name: `${scene.id}-${i + 1}`, frame: end - 1 });
      }
    } else if (sceneId === undefined) {
      shots.push({ name: scene.id, frame: start + sceneFrames(scene) - 1 });
    }
    start += sceneFrames(scene);
  }
  return shots;
};

if (import.meta.main) {
  const [path, outDir, sceneId] = process.argv.slice(2);
  if (!path || !outDir) {
    console.error("Usage: node scripts/stills.ts <storyboard.json> <out-dir> [scene-id]");
    process.exit(1);
  }
  const shots = shotsFor(Storyboard.parse(JSON.parse(readFileSync(path, "utf8"))), sceneId);
  if (!shots.length) {
    console.error(`No scene "${sceneId}" in ${path}`);
    process.exit(1);
  }
  mkdirSync(outDir, { recursive: true });
  // ponytail: one CLI call per still, so each re-bundles (a few seconds each). Use @remotion/renderer's
  // renderStill with one bundle if review loops get slow; it would be a new direct dependency.
  // Remotion reads remotion.config.ts from the folder it runs in, so run it from the plugin root (ADR 0002).
  const root = resolve(import.meta.dirname, "..");
  for (const { name, frame } of shots) {
    const out = resolve(outDir, `${name}.png`);
    execFileSync("npx", ["remotion", "still", "Lesson", out, `--props=${resolve(path)}`, `--frame=${frame}`, "--is-production=false", "--log=error"], { stdio: "inherit", cwd: root });
    console.log(out);
  }
}
