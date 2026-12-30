import assert from "node:assert/strict";
import { test } from "node:test";
import { cacheKey, chooseEngine, forKokoro, isQuotaError, pcm16Wav, wavSeconds, type TtsRequest } from "../scripts/tts.ts";

const req: TtsRequest = { engine: "elevenlabs", voiceId: "v", text: "Hello.", previousText: null, nextText: "Next." };

test("cache key is stable and changes with anything sent to the API", () => {
  assert.equal(cacheKey(req), cacheKey({ ...req }));
  assert.notEqual(cacheKey(req), cacheKey({ ...req, text: "Hello!" }));
  assert.notEqual(cacheKey(req), cacheKey({ ...req, nextText: "Other." }));
  assert.notEqual(cacheKey(req), cacheKey({ ...req, voiceId: "w" }));
  assert.notEqual(cacheKey(req), cacheKey({ ...req, engine: "local" }));
});

test("ElevenLabs cache keys are the same as before the local engine existed", () => {
  assert.equal(cacheKey(req), "914a429ce6e6fc2d");
});

test("engine: flag beats env, ElevenLabs by default, local when there's no key", () => {
  const key = { ELEVENLABS_API_KEY: "k" };
  assert.equal(chooseEngine([], key), "elevenlabs");
  assert.equal(chooseEngine([], {}), "local");
  assert.equal(chooseEngine(["--engine=local"], key), "local");
  assert.equal(chooseEngine([], { ...key, VLA_TTS_ENGINE: "local" }), "local");
  assert.equal(chooseEngine(["--engine=elevenlabs"], { VLA_TTS_ENGINE: "local" }), "elevenlabs");
  assert.throws(() => chooseEngine(["--engine=piper"], key), /Unknown TTS engine/);
});

test("only ElevenLabs' quota error triggers the local fallback", () => {
  assert.ok(isQuotaError(401, '{"detail":{"status":"quota_exceeded","message":"..."}}'));
  assert.ok(!isQuotaError(401, '{"detail":{"status":"invalid_api_key"}}'));
  assert.ok(!isQuotaError(500, "quota_exceeded"));
});

test("pcm16Wav writes a WAV whose header gives the exact length", () => {
  const wav = pcm16Wav(new Float32Array(36000).fill(2), 24000);
  assert.equal(wavSeconds(wav), 1.5);
  assert.equal(wav.readInt16LE(44), 32767); // clipped, not wrapped
});

const wav = (seconds: number, declaredDataSize?: number) => {
  const byteRate = 24000 * 2; // 24 kHz, 16-bit mono
  const data = Buffer.alloc(seconds * byteRate);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVEfmt ", 8, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(24000, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(declaredDataSize ?? data.length, 40);
  return Buffer.concat([header, data]);
};

test("wavSeconds reads the exact duration from the header", () => {
  assert.equal(wavSeconds(wav(2)), 2);
});

test("wavSeconds falls back to the bytes present when the data size is a streaming placeholder", () => {
  assert.equal(wavSeconds(wav(1, 0xffffffff)), 1);
});

test("wavSeconds rejects non-WAV input", () => {
  assert.throws(() => wavSeconds(Buffer.from("ID3 not a wav file at all")), /Not a WAV/);
});

test("the local voice is told how to say the letter A before a word, and nothing else changes (T89)", () => {
  assert.equal(forKokoro("Dash A lists them all."), "Dash eigh lists them all.");
  assert.equal(forKokoro("Docker P S, dash A. The A is for all."), "Docker P S, dash A. The eigh is for all.");
  assert.equal(forKokoro("After a code edit, A runs two steps again."), "After a code edit, eigh runs two steps again.");
  for (const same of ["A container runs.", "It ended. A second one starts.", "Why? A port is closed.", "Add dash A.", "With dash A, you'd see a list.", "An API and a CA cert."]) {
    assert.equal(forKokoro(same), same);
  }
});
