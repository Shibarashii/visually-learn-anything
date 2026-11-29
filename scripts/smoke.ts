// Smoke test for a finished run: the narration, video, captions and sources all agree.
// Usage: node scripts/smoke.ts <dir>   (expects storyboard.json, video.mp4, video.srt, sources.md and audio/)
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { FPS, Storyboard, totalFrames } from "../renderer/src/storyboard.ts";
import type { Cue } from "./captions.ts";
import { wavSeconds } from "./tts.ts";

const MAX_VIDEO_SECONDS = 6 * 60;
const TOLERANCE = 0.1; // seconds: container rounding in the MP4, never a whole beat

const toSeconds = (t: string) => {
  const [h, m, s, ms] = t.split(/[:,]/).map(Number);
  return h * 3600 + m * 60 + s + ms / 1000;
};

// SRT: numbered blocks of "HH:MM:SS,mmm --> HH:MM:SS,mmm" then text lines (joined with a space).
export const parseSrt = (srt: string): Cue[] =>
  srt.trim().split(/\r?\n\r?\n/).map((block, i) => {
    const [index, times, ...text] = block.split(/\r?\n/);
    const match = times?.match(/^(\d\d:\d\d:\d\d,\d{3}) --> (\d\d:\d\d:\d\d,\d{3})$/);
    if (index !== String(i + 1) || !match || !text.length) throw new Error(`video.srt cue ${i + 1} is malformed`);
    return { startSeconds: toSeconds(match[1]), endSeconds: toSeconds(match[2]), text: text.join(" ") };
  });

const words = (text: string) => text.split(/\s+/).filter(Boolean).join(" ");

export const smokeCheck = (run: {
  board: Storyboard;
  srt: string;
  videoSeconds: number;
  audioSeconds: (path: string) => number | undefined;
  sourcesMd: string;
}): string[] => {
  const errors: string[] = [];
  const { board } = run;

  for (const scene of board.video.scenes) {
    for (const [i, beat] of scene.beats.entries()) {
      const at = `scene "${scene.id}" beat ${i + 1}`;
      if (!beat.audio || beat.durationInSeconds === undefined) {
        errors.push(`${at} has no audio; run tts.ts`);
        continue;
      }
      const actual = run.audioSeconds(beat.audio);
      if (actual === undefined) errors.push(`${at}: ${beat.audio} is missing`);
      else if (Math.abs(actual - beat.durationInSeconds) > 0.01) {
        errors.push(`${at} says ${beat.durationInSeconds} s, but ${beat.audio} is ${actual} s`);
      }
    }
  }

  const expected = totalFrames(board) / FPS;
  if (Math.abs(run.videoSeconds - expected) > TOLERANCE) {
    errors.push(`video is ${run.videoSeconds.toFixed(2)} s; the storyboard's frames add up to ${expected.toFixed(2)} s`);
  }
  if (run.videoSeconds > MAX_VIDEO_SECONDS) errors.push(`video is ${run.videoSeconds.toFixed(0)} s, over 6:00`);

  try {
    const cues = parseSrt(run.srt);
    for (const [i, cue] of cues.entries()) {
      if (cue.endSeconds <= cue.startSeconds || (i > 0 && cue.startSeconds < cues[i - 1].endSeconds - 0.001)) {
        errors.push(`video.srt cue ${i + 1} runs backwards or overlaps the one before`);
      }
    }
    if (cues.length && cues.at(-1)!.endSeconds > run.videoSeconds + TOLERANCE) errors.push("video.srt runs past the end of the video");
    const narration = words(board.video.scenes.flatMap((s) => s.beats.map((b) => b.narration)).join(" "));
    if (words(cues.map((c) => c.text).join(" ")) !== narration) errors.push("captions don't match the narration word for word");
  } catch (error) {
    errors.push((error as Error).message);
  }

  const cited = new Set(board.video.scenes.flatMap((s) => s.beats.flatMap((b) => b.sources ?? [])));
  for (const source of board.lesson.sources.filter((s) => cited.has(s.id))) {
    if (!run.sourcesMd.includes(source.url)) errors.push(`sources.md is missing ${source.url}`);
  }
  return errors;
};

if (import.meta.main) {
  const dir = process.argv[2];
  if (!dir) {
    console.error("Usage: node scripts/smoke.ts <run-dir>");
    process.exit(1);
  }
  const read = (name: string) => (existsSync(join(dir, name)) ? readFileSync(join(dir, name), "utf8") : "");
  for (const name of ["storyboard.json", "video.mp4"]) {
    if (!existsSync(join(dir, name))) {
      console.error(`${join(dir, name)} is missing.`);
      process.exit(1);
    }
  }
  const board = Storyboard.parse(JSON.parse(read("storyboard.json")));
  const probe = execFileSync("npx", ["remotion", "ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", resolve(dir, "video.mp4")], {
    encoding: "utf8",
    cwd: resolve(import.meta.dirname, ".."), // the plugin's own Remotion, not whatever is in the user's folder
  });
  const errors = smokeCheck({
    board,
    srt: read("video.srt"),
    videoSeconds: Number(probe.trim()),
    audioSeconds: (path) => (existsSync(join(dir, path)) ? wavSeconds(readFileSync(join(dir, path))) : undefined),
    sourcesMd: read("sources.md"),
  });
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exit(1);
  }
  console.log(`OK: ${(totalFrames(board) / FPS).toFixed(1)} s, narration, captions and sources agree.`);
}
