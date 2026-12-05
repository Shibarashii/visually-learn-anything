# Narration engines

`scripts/tts.ts` voices every beat and writes `audio/<hash>.wav` plus each beat's exact duration into the storyboard. It has two engines, and both write the same 24 kHz WAV, so captions, the render and `smoke.ts` work the same with either.

| Engine | How to choose it | Cost | Voice |
|---|---|---|---|
| ElevenLabs (default) | `ELEVENLABS_API_KEY` set | Paid, per character | `ELEVENLABS_VOICE_ID`, default "George" |
| Kokoro, local | `--engine=local` or `VLA_TTS_ENGINE=local`, or automatic when there's no key | Free, runs on your CPU | `KOKORO_VOICE`, default `bm_george` |

```bash
node scripts/tts.ts vla-out/<slug>/storyboard.json --engine=local
```

- The first local run downloads the Kokoro model (about 90 MB) from Hugging Face. Later runs work offline.
- If ElevenLabs says the credits are used up, `tts.ts` narrates the whole video locally and prints a warning, so one video never has two voices.
- Both engines cache by content. Switching engines makes new files, and the old ones stay in `audio/`.
- Kokoro's voice names are listed in its [VOICES.md](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md).

Why Kokoro was chosen: [ADR 0015](../claude/adr/0015-free-local-tts.md).
