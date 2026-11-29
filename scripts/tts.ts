// Narrates every beat of a storyboard with ElevenLabs and writes the audio path and exact
// duration back into the storyboard, so the video's timing follows the narration (ADR 0002, T2).
// Usage: node scripts/tts.ts <dir>/storyboard.json   → <dir>/audio/<hash>.wav
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { Storyboard, type Beat } from "../renderer/src/storyboard.ts";

const MODEL_ID = "eleven_v4";
const OUTPUT_FORMAT = "wav_24000"; // 44.1 kHz WAV needs a Pro plan; 24 kHz is plenty for speech.
const DEFAULT_VOICE_ID = "JBFqnCBsd6RMkjVDRZzb"; // "George", the voice in ElevenLabs' quickstart.

export type TtsRequest = {
  voiceId: string;
  text: string;
  previousText: string | null;
  nextText: string | null;
};

// Neighbouring narration is part of the request (it shapes the prosody), so it's part of the key.
// ponytail: content-addressed files never get deleted; old takes pile up in audio/ until the run folder is removed.
export const cacheKey = (req: TtsRequest) =>
  createHash("sha256")
    .update(JSON.stringify([MODEL_ID, OUTPUT_FORMAT, req.voiceId, req.text, req.previousText, req.nextText]))
    .digest("hex")
    .slice(0, 16);

// Exact length from the WAV header: data chunk size / byte rate.
export const wavSeconds = (wav: Buffer) => {
  if (wav.toString("ascii", 0, 4) !== "RIFF" || wav.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error("Not a WAV file");
  }
  let byteRate = 0;
  for (let offset = 12; offset + 8 <= wav.length; ) {
    const id = wav.toString("ascii", offset, offset + 4);
    const size = wav.readUInt32LE(offset + 4);
    if (id === "fmt ") byteRate = wav.readUInt32LE(offset + 16);
    // ElevenLabs may stream WAV with a placeholder data size; fall back to the bytes actually present.
    if (id === "data") return Math.min(size, wav.length - offset - 8) / byteRate;
    offset += 8 + size + (size % 2);
  }
  throw new Error("WAV file has no data chunk");
};

const synthesize = async (req: TtsRequest, apiKey: string) => {
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${req.voiceId}?output_format=${OUTPUT_FORMAT}`,
    {
      method: "POST",
      headers: { "xi-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        text: req.text,
        model_id: MODEL_ID,
        previous_text: req.previousText,
        next_text: req.nextText,
      }),
    },
  );
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${(await res.text()).slice(0, 500)}`);
  return Buffer.from(await res.arrayBuffer());
};

const main = async (storyboardPath: string | undefined) => {
  if (!storyboardPath) throw new Error("Usage: node scripts/tts.ts <path/to/storyboard.json>");
  try {
    process.loadEnvFile();
  } catch {
    // No .env in the working directory is fine; the key may already be in the environment.
  }
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    throw new Error("ELEVENLABS_API_KEY is not set. Add it to your environment or to a .env file.");
  }
  const voiceId = process.env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE_ID;

  const storyboard = Storyboard.parse(JSON.parse(readFileSync(storyboardPath, "utf8")));
  const dir = dirname(storyboardPath);
  mkdirSync(join(dir, "audio"), { recursive: true });

  const beats: Beat[] = storyboard.video.scenes.flatMap((scene) => scene.beats);
  let calls = 0;
  for (const [i, beat] of beats.entries()) {
    const req: TtsRequest = {
      voiceId,
      text: beat.narration,
      previousText: beats[i - 1]?.narration ?? null,
      nextText: beats[i + 1]?.narration ?? null,
    };
    beat.audio = `audio/${cacheKey(req)}.wav`;
    const file = join(dir, beat.audio);
    if (!existsSync(file)) {
      writeFileSync(file, await synthesize(req, apiKey));
      calls++;
    }
    beat.durationInSeconds = wavSeconds(readFileSync(file));
  }

  writeFileSync(storyboardPath, JSON.stringify(storyboard, null, 2) + "\n");
  console.log(`Narrated ${beats.length} beats (${calls} API calls, ${beats.length - calls} cached).`);
};

if (import.meta.main) {
  main(process.argv[2]).catch((error: Error) => {
    console.error(error.message);
    process.exit(1);
  });
}
