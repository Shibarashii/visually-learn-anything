// Narrates every beat of a storyboard and writes the audio path and exact duration back into the
// storyboard, so the video's timing follows the narration (ADR 0002, T2). ElevenLabs by default;
// `--engine=local` (or VLA_TTS_ENGINE=local) uses Kokoro on this machine for free (ADR 0015).
// Usage: node scripts/tts.ts <dir>/storyboard.json [--engine=local]   → <dir>/audio/<hash>.wav
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { Storyboard, type Beat } from "../renderer/src/storyboard.ts";

const MODEL_ID = "eleven_v4";
const OUTPUT_FORMAT = "wav_24000"; // 44.1 kHz WAV needs a Pro plan; 24 kHz is plenty for speech.
const DEFAULT_VOICE_ID = "JBFqnCBsd6RMkjVDRZzb"; // "George", the voice in ElevenLabs' quickstart.
const KOKORO_MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";
const KOKORO_DTYPE = "q8"; // 8-bit weights: ~90 MB download, runs on the CPU
const DEFAULT_KOKORO_VOICE = "bm_george"; // British male, closest to the ElevenLabs default "George"

export type Engine = "elevenlabs" | "local";

export type TtsRequest = {
  engine: Engine;
  voiceId: string;
  text: string;
  previousText: string | null;
  nextText: string | null;
};

// Neighbouring narration is part of the request (it shapes the prosody), so it's part of the key.
// ponytail: content-addressed files never get deleted; old takes pile up in audio/ until the run folder is removed.
export const cacheKey = (req: TtsRequest) =>
  createHash("sha256")
    .update(
      JSON.stringify([
        // ElevenLabs keys are unchanged from before the local engine, so existing takes stay cached.
        ...(req.engine === "local" ? [KOKORO_MODEL, KOKORO_DTYPE] : [MODEL_ID, OUTPUT_FORMAT]),
        req.voiceId,
        req.text,
        req.previousText,
        req.nextText,
      ]),
    )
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

// 16-bit PCM mono WAV, the same shape ElevenLabs sends, from Kokoro's float samples.
export const pcm16Wav = (samples: Float32Array, sampleRate: number) => {
  const wav = Buffer.alloc(44 + samples.length * 2);
  wav.write("RIFF", 0, "ascii");
  wav.writeUInt32LE(36 + samples.length * 2, 4);
  wav.write("WAVEfmt ", 8, "ascii");
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20); // PCM
  wav.writeUInt16LE(1, 22); // mono
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36, "ascii");
  wav.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s, i) => wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), 44 + i * 2));
  return wav;
};

// Kokoro reads a capital A with a word straight after it as the article ("uh"): "dash A lists". "eigh" sounds exactly like
// the letter. Only the voice gets this text, so captions keep the A.
// ponytail: an A that opens a sentence is left alone, as it's nearly always the article ("A container…").
export const forKokoro = (text: string) => text.replace(/(?<=[\w,;] )A(?= \w)/g, "eigh");

// Loaded only when used, so ElevenLabs runs never load the model. The first run downloads it to
// node_modules/@huggingface/transformers/.cache.
let kokoro: Promise<typeof import("kokoro-js") & { tts: import("kokoro-js").KokoroTTS }> | undefined;
const synthesizeLocally = async (req: TtsRequest) => {
  kokoro ??= import("kokoro-js").then(async (mod) => ({
    ...mod,
    tts: await mod.KokoroTTS.from_pretrained(KOKORO_MODEL, { dtype: KOKORO_DTYPE, device: "cpu" }),
  }));
  const { tts, TextSplitterStream } = await kokoro;
  // The splitter cuts sentences, keeping each call under Kokoro's token limit. Passed a plain string,
  // kokoro-js 1.2.1 never closes its own splitter and the loop hangs, so close ours.
  const splitter = new TextSplitterStream();
  splitter.push(req.text);
  splitter.close();
  const chunks: Float32Array[] = [];
  let sampleRate = 24000;
  for await (const { audio } of tts.stream(splitter, { voice: req.voiceId as never })) {
    chunks.push(audio.audio);
    sampleRate = audio.sampling_rate;
  }
  const samples = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
  chunks.reduce((at, c) => (samples.set(c, at), at + c.length), 0);
  return pcm16Wav(samples, sampleRate);
};

export class QuotaError extends Error {}

// ElevenLabs answers 401 with detail.status "quota_exceeded" when the credits run out.
export const isQuotaError = (status: number, body: string) =>
  status === 401 && /quota_exceeded/.test(body);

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
  if (!res.ok) {
    const body = (await res.text()).slice(0, 500);
    throw new (isQuotaError(res.status, body) ? QuotaError : Error)(`ElevenLabs ${res.status}: ${body}`);
  }
  return Buffer.from(await res.arrayBuffer());
};

// --engine=… beats VLA_TTS_ENGINE; ElevenLabs is the default, but without a key there's nothing to call.
export const chooseEngine = (args: string[], env: Record<string, string | undefined>): Engine => {
  const asked = args.find((a) => a.startsWith("--engine="))?.slice("--engine=".length) ?? env.VLA_TTS_ENGINE;
  if (asked !== undefined && asked !== "local" && asked !== "elevenlabs") {
    throw new Error(`Unknown TTS engine "${asked}"; use elevenlabs or local.`);
  }
  return asked ?? (env.ELEVENLABS_API_KEY ? "elevenlabs" : "local");
};

const narrate = async (storyboard: Storyboard, dir: string, engine: Engine) => {
  const apiKey = process.env.ELEVENLABS_API_KEY ?? "";
  if (engine === "elevenlabs" && !apiKey) {
    throw new Error("ELEVENLABS_API_KEY is not set. Add it to your environment or a .env file, or use --engine=local.");
  }
  const voiceId =
    engine === "local"
      ? process.env.KOKORO_VOICE || DEFAULT_KOKORO_VOICE
      : process.env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE_ID;
  const beats: Beat[] = storyboard.video.scenes.flatMap((scene) => scene.beats);
  let calls = 0;
  for (const [i, beat] of beats.entries()) {
    const req: TtsRequest = {
      engine,
      voiceId,
      text: engine === "local" ? forKokoro(beat.narration) : beat.narration,
      // Kokoro doesn't use neighbouring text, so leave it out of the key: editing one beat redoes one beat.
      previousText: engine === "local" ? null : (beats[i - 1]?.narration ?? null),
      nextText: engine === "local" ? null : (beats[i + 1]?.narration ?? null),
    };
    beat.audio = `audio/${cacheKey(req)}.wav`;
    const file = join(dir, beat.audio);
    if (!existsSync(file)) {
      writeFileSync(file, engine === "local" ? await synthesizeLocally(req) : await synthesize(req, apiKey));
      calls++;
    }
    beat.durationInSeconds = wavSeconds(readFileSync(file));
  }
  console.log(`Narrated ${beats.length} beats with ${engine} (${calls} generated, ${beats.length - calls} cached).`);
};

const main = async (args: string[]) => {
  const storyboardPath = args.find((a) => !a.startsWith("--"));
  if (!storyboardPath) throw new Error("Usage: node scripts/tts.ts <path/to/storyboard.json> [--engine=local]");
  try {
    process.loadEnvFile();
  } catch {
    // No .env in the working directory is fine; the key may already be in the environment.
  }
  const storyboard = Storyboard.parse(JSON.parse(readFileSync(storyboardPath, "utf8")));
  const dir = dirname(storyboardPath);
  mkdirSync(join(dir, "audio"), { recursive: true });

  const engine = chooseEngine(args, process.env);
  if (engine === "local" && !args.some((a) => a.startsWith("--engine=")) && !process.env.VLA_TTS_ENGINE) {
    console.warn("ELEVENLABS_API_KEY is not set; narrating with the free local voice (Kokoro).");
  }
  try {
    await narrate(storyboard, dir, engine);
  } catch (error) {
    if (!(error instanceof QuotaError)) throw error;
    // Redo every beat locally rather than mix two voices in one video; ElevenLabs takes stay cached.
    console.warn(`${error.message}\nElevenLabs credits are used up; narrating the whole video with the free local voice (Kokoro).`);
    await narrate(storyboard, dir, "local");
  }
  writeFileSync(storyboardPath, JSON.stringify(storyboard, null, 2) + "\n");
};

if (import.meta.main) {
  main(process.argv.slice(2)).catch((error: Error) => {
    console.error(error.message);
    process.exit(1);
  });
}
