// Writes closed captions (video.srt, named like video.mp4 so players load them automatically) next to a narrated storyboard. Never burned into the video:
// closed captions satisfy WCAG 2.2 SC 1.2.2 without breaking Mayer's redundancy principle (SPEC).
// Usage: node scripts/captions.ts <dir>/storyboard.json   → <dir>/video.srt
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { FPS, INTRO_FRAMES, Storyboard, beatFrames, beatSeconds } from "../renderer/src/storyboard.ts";

export type Cue = { startSeconds: number; endSeconds: number; text: string };

const sentences = new Intl.Segmenter("en", { granularity: "sentence" });

// One cue per sentence. Each beat starts on the frame where the video shows it; its sentences
// share the beat's audio in proportion to their length.
// ponytail: proportional timing, not word-level. Upgrade to ElevenLabs /with-timestamps if captions drift (SPEC open question 3).
// ponytail: a very long sentence becomes one long cue; split at ~2 lines of 42 chars if that reads badly.
export const captionCues = (storyboard: Storyboard): Cue[] => {
  const cues: Cue[] = [];
  let beatStartFrame = INTRO_FRAMES; // narration starts with scene 1, after the brand intro
  for (const beat of storyboard.video.scenes.flatMap((scene) => scene.beats)) {
    const parts = [...sentences.segment(beat.narration)].map((s) => s.segment.trim()).filter(Boolean);
    const totalChars = parts.reduce((n, p) => n + p.length, 0);
    const beatStart = beatStartFrame / FPS;
    let chars = 0;
    for (const text of parts) {
      const startSeconds = beatStart + (beatSeconds(beat) * chars) / totalChars;
      chars += text.length;
      cues.push({ startSeconds, endSeconds: beatStart + (beatSeconds(beat) * chars) / totalChars, text });
    }
    beatStartFrame += beatFrames(beat);
  }
  return cues;
};

const timestamp = (seconds: number) => {
  const ms = Math.round(seconds * 1000);
  const pad = (n: number, width = 2) => String(n).padStart(width, "0");
  return `${pad(Math.floor(ms / 3_600_000))}:${pad(Math.floor(ms / 60_000) % 60)}:${pad(Math.floor(ms / 1000) % 60)},${pad(ms % 1000, 3)}`;
};

export const toSrt = (cues: Cue[]) =>
  cues.map((c, i) => `${i + 1}\n${timestamp(c.startSeconds)} --> ${timestamp(c.endSeconds)}\n${c.text}\n`).join("\n");

const main = (storyboardPath: string | undefined) => {
  if (!storyboardPath) throw new Error("Usage: node scripts/captions.ts <path/to/storyboard.json>");
  const storyboard = Storyboard.parse(JSON.parse(readFileSync(storyboardPath, "utf8")));
  const out = join(dirname(storyboardPath), "video.srt");
  writeFileSync(out, toSrt(captionCues(storyboard)));
  console.log(`Wrote ${out}`);
};

if (import.meta.main) {
  try {
    main(process.argv[2]);
  } catch (error) {
    console.error((error as Error).message);
    process.exit(1);
  }
}
