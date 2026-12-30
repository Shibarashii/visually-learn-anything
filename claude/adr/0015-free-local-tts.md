# ADR 0015: A free local voice (Kokoro) as a fallback for ElevenLabs

- **Status:** Accepted
- **Date:** 2026-12-05

## Context

Narration through ElevenLabs costs money, and when the credits ran out the only option was a silent preview. We wanted a free engine that runs locally, needs no account, has an OSI-approved licence, and writes output that `captions.ts`, `smoke.ts` and the render accept unchanged. The contract is small. `tts.ts` writes one WAV per beat to `audio/<hash>.wav` and stores `beat.audio` and `beat.durationInSeconds`, the length read from the WAV header. Captions share each beat's time between its sentences in proportion to their length, so no engine needs word timestamps.

| | Kokoro (`kokoro-js`) | Piper | espeak-ng |
|---|---|---|---|
| Licence | Apache-2.0 code and voices. Its dependencies are Apache-2.0 or MIT, plus espeak-ng (GPL-3.0) compiled to wasm inside `phonemizer` | GPL-3.0 (`piper1-gpl`). Each voice has its own licence, and some are non-commercial | GPL-3.0 |
| Quality | Close to ElevenLabs for plain narration | Decent, but flat | Robotic, which the spec rules out ("Voice" row) |
| Install | npm, about 250 MB of `node_modules` plus a ~90 MB model on first use | A separate program for every user to install, plus a voice | A system package |

## Decision

- **Kokoro-82M via `kokoro-js` 1.2.1**, pinned, with `q8` weights on the CPU and the voice `bm_george` (`KOKORO_VOICE` overrides it). It is British and male, like the ElevenLabs default "George", so switching engines changes the voice as little as possible. It was picked by ear over `af_heart`, which Kokoro rates highest.
- **ElevenLabs stays the default.** `--engine=local` or `VLA_TTS_ENGINE=local` chooses Kokoro. With no `ELEVENLABS_API_KEY`, `tts.ts` uses Kokoro and prints a warning.
- **A quota error redoes the whole video locally.** ElevenLabs reports used-up credits as a 401 with status `quota_exceeded`. Switching only the remaining beats would mix two voices in one video. The ElevenLabs takes already made stay cached.
- **The output format doesn't change.** Kokoro's float samples are written as a 24 kHz, 16-bit mono WAV, the same format ElevenLabs sends.
- **Cache keys name the engine.** ElevenLabs keys hash exactly what they hashed before, so existing takes stay valid. Local keys leave out the neighbouring narration, which Kokoro doesn't use, so editing one beat redoes only that beat.
- **The letter A is respelled for Kokoro** (T89, 2026-12-30). It reads "dash A lists" as "dash uh lists", so `tts.ts` sends it "eigh" for a capital A in mid-sentence with a word straight after. The storyboard and captions keep the A, and ElevenLabs gets the text unchanged. Only beats with such an A get a new cache key.
- **Install scripts stay blocked.** `onnxruntime-node`, `sharp` and `protobufjs` ask to run install scripts. The Linux x64 binaries ship inside `onnxruntime-node`, so Kokoro works without them. They're denied explicitly in `allowScripts`, as esbuild is (ADR 0002).

## Consequences

- Measured on a 12-core laptop on 2026-12-05: `examples/hello` (14 beats, 72 s) narrated in 39 s once the model was cached. The rendered MP4 passed `smoke.ts`, and its mean audio level was −24 dB.
- `node_modules` grows by about 250 MB, most of it `onnxruntime-node` (208 MB). The model is cached under `node_modules/@huggingface/transformers/.cache`, so each plugin version downloads it again. That makes Claude Code's 60 s automatic install (ADR 0002) more likely to time out. The skill's preflight checks for `kokoro-js` as well as `remotion`, so a partial install gets finished.
- `kokoro-js` 1.2.1 hangs when `stream()` is given a plain string, because it never closes its own sentence splitter. `tts.ts` passes a `TextSplitterStream` that it closes itself. Check this again when upgrading.
- `npm audit` flags `sharp` (libvips) and `tar`, both pulled in through `@huggingface/transformers`. We pass text only and never decode images or extract archives, but upgrade when fixed versions arrive.
- Other installed platforms need an `onnxruntime-node` binary. Linux x64 is what was tested.
