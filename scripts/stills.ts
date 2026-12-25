// Review frames: render a storyboard to PNGs without narration, so Claude (and the critic) can look at what it
// drew and redraw before TTS costs money (SKILL.md step 5, ADR 0006). Three frames per beat, and per step of a
// beat with `steps`: `start` while its move, show or highlight is still changing (things passing through each
// other, a halo growing), `mid`, and `end` when everything has settled. All of them render in one pass.
// Usage: node scripts/stills.ts <storyboard.json> <out-dir> [scene-id]
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { INTRO_FRAMES, Storyboard, beatFrames, totalFrames } from "../renderer/src/storyboard.ts";
import { SETTLE_FRAMES, expandSteps } from "../renderer/src/motion.ts";

export const shotsFor = (board: Storyboard, sceneId?: string) => {
  const shots: { name: string; frame: number }[] = [];
  // The brand bookends get one frame each (fully in, before the intro fades) when the whole video is asked for.
  if (sceneId === undefined) shots.push({ name: "intro", frame: INTRO_FRAMES - 30 }, { name: "outro", frame: totalFrames(board) - 1 });
  let start = INTRO_FRAMES;
  for (const scene of board.video.scenes) {
    for (const [i, beat] of scene.beats.entries()) {
      // expandSteps splits a beat into its opening and one piece per step, with frame counts that add up to the beat's.
      for (const [k, piece] of expandSteps([beat]).entries()) {
        const frames = beatFrames(piece);
        if (sceneId === undefined || scene.id === sceneId) {
          const name = `${scene.id}-${i + 1}` + (k ? `-step${k}` : "");
          const end = start + frames - 1;
          shots.push(
            { name: `${name}-start`, frame: Math.min(start + Math.floor(SETTLE_FRAMES / 2), end) },
            { name: `${name}-mid`, frame: start + Math.floor(frames / 2) },
            { name: `${name}-end`, frame: end },
          );
        }
        start += frames;
      }
    }
  }
  return shots;
};

// Renders chosen frames of a storyboard as PNGs in one pass (one bundle, one browser; `--frames`, v4.0.502+) into
// `dir`, and returns frame number → file. Remotion reads remotion.config.ts from the folder it runs in, so it runs
// from the plugin root (ADR 0002). `--public-dir`: the storyboard's folder, where its art/ lives (ADR 0008).
// `--muted`: a narrated storyboard names its WAVs, which a render would otherwise fetch and fail on when absent.
// `publicDir` overrides it for a storyboard written elsewhere (a reading's drawn figures).
export const renderFrames = (path: string, frames: number[], dir: string, extra: string[] = [], env: Record<string, string> = {}, publicDir = dirname(path)) => {
  execFileSync("npx", ["remotion", "render", "Lesson", dir, `--frames=${frames.join(",")}`, "--image-format=png", "--muted",
    "--image-sequence-pattern=[frame].[ext]", `--props=${resolve(path)}`, `--public-dir=${resolve(publicDir)}`, "--is-production=false", "--log=error", ...extra],
  { stdio: "inherit", cwd: resolve(import.meta.dirname, ".."), env: { ...process.env, ...env } });
  // Remotion zero-pads the frame number, so match files by number, not by name.
  return new Map(readdirSync(dir).map((f) => [Number(f.split(".")[0]), join(dir, f)]));
};

if (import.meta.main) {
  // `--scale=0.5` goes straight to Remotion: smaller PNGs for the reviewers, same geometry (T19b).
  const args = process.argv.slice(2);
  const scale = args.find((a) => a.startsWith("--scale="));
  const [path, outDir, sceneId] = args.filter((a) => a !== scale);
  if (!path || !outDir) {
    console.error("Usage: node scripts/stills.ts <storyboard.json> <out-dir> [scene-id] [--scale=0.5]");
    process.exit(1);
  }
  const shots = shotsFor(Storyboard.parse(JSON.parse(readFileSync(path, "utf8"))), sceneId);
  if (!shots.length) {
    console.error(`No scene "${sceneId}" in ${path}`);
    process.exit(1);
  }
  mkdirSync(outDir, { recursive: true });
  // Short beats can sample the same frame twice, so render each frame once and copy it to every name.
  const frames = [...new Set(shots.map((s) => s.frame))].sort((a, b) => a - b);
  const tmp = mkdtempSync(join(tmpdir(), "vla-frames-"));
  // REMOTION_GEOMETRY makes each frame write what it drew (renderer/src/geometry.tsx); the CLI always
  // puts artifacts under out/Lesson/ in the plugin root, so each run gets a folder of its own there, named after its
  // unique temp folder: several authors render at once (T70). Each file is then copied next to its PNG.
  const root = resolve(import.meta.dirname, "..");
  const run = basename(tmp);
  const geometry = join(root, "out", "Lesson", "geometry", run);
  try {
    const files = renderFrames(path, frames, tmp, scale ? [scale] : [], { REMOTION_GEOMETRY: run });
    for (const { name, frame } of shots) {
      const file = files.get(frame);
      if (!file) throw new Error(`Remotion wrote no image for frame ${frame}`);
      copyFileSync(file, resolve(outDir, `${name}.png`));
      copyFileSync(join(geometry, `${frame}.json`), resolve(outDir, `${name}.json`));
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
    rmSync(geometry, { recursive: true, force: true });
  }
  console.log(`${shots.length} frames, each with its geometry (.json), in ${resolve(outDir)}`);
}
