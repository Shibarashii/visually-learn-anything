import assert from "node:assert/strict";
import { test } from "node:test";
import { cacheKey, wavSeconds, type TtsRequest } from "../scripts/tts.ts";

const req: TtsRequest = { voiceId: "v", text: "Hello.", previousText: null, nextText: "Next." };

test("cache key is stable and changes with anything sent to the API", () => {
  assert.equal(cacheKey(req), cacheKey({ ...req }));
  assert.notEqual(cacheKey(req), cacheKey({ ...req, text: "Hello!" }));
  assert.notEqual(cacheKey(req), cacheKey({ ...req, nextText: "Other." }));
  assert.notEqual(cacheKey(req), cacheKey({ ...req, voiceId: "w" }));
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
