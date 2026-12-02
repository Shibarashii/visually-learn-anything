import assert from "node:assert/strict";
import { test } from "node:test";
import { captionCues, toSrt } from "../scripts/captions.ts";
import { parseSrt, smokeCheck } from "../scripts/smoke.ts";
import { sourcesMarkdown } from "../scripts/sources.ts";
import type { Storyboard } from "../renderer/src/storyboard.ts";

// A narrated two-scene storyboard, as tts.ts leaves it: every beat has its audio file and exact length.
const narrated = (): Storyboard => ({
  lesson: {
    topic: "How RAG works",
    learner: { prior: "none", goal: "gist" },
    objectives: ["Explain RAG"],
    sources: [
      { id: "lewis", title: "Lewis et al. 2020", url: "https://arxiv.org/abs/2005.11401" },
      { id: "aws", title: "What is RAG? (AWS)", url: "https://aws.amazon.com/what-is/retrieval-augmented-generation/" },
      { id: "unused", title: "Listed, never cited", url: "https://example.com/unused" },
    ],
  },
  video: {
    scenes: [
      { id: "hook", role: "hook", primitive: "title", title: "Why?", beats: [{ narration: "Why do chatbots get facts wrong? Let's see.", audio: "audio/a.wav", durationInSeconds: 3, sources: ["lewis"] }] },
      {
        id: "mechanism", role: "demonstration", primitive: "title", title: "How",
        beats: [
          { narration: "First, the question is embedded.", audio: "audio/b.wav", durationInSeconds: 2.5, sources: ["aws", "lewis"] },
          { narration: "Pause and think.", audio: "audio/c.wav", durationInSeconds: 1, pauseSeconds: 2, sources: ["aws"] },
        ],
      },
    ],
  },
});
const audio = { "audio/a.wav": 3, "audio/b.wav": 2.5, "audio/c.wav": 1 } as Record<string, number>;
// 3 s + 2.5 s + 1 s + 2 s pause = 8.5 s = 255 frames, plus the 3 s brand intro and outro (ADR 0012) = 14.5 s.
const run = (board = narrated()) => ({
  board,
  srt: toSrt(captionCues(board)),
  videoSeconds: 14.5,
  audioSeconds: (path: string) => audio[path],
  sourcesMd: sourcesMarkdown(board),
});

test("sources.md lists each source with the scenes that cite it, in citation order", () => {
  const md = sourcesMarkdown(narrated());
  assert.match(md, /^# Sources: How RAG works/);
  assert.match(md, /1\. \[Lewis et al\. 2020\]\(https:\/\/arxiv\.org\/abs\/2005\.11401\): cited in hook, mechanism/);
  assert.match(md, /2\. \[What is RAG\? \(AWS\)\]\(https:\/\/aws\.amazon\.com\/what-is\/retrieval-augmented-generation\/\): cited in mechanism/);
  assert.doesNotMatch(md, /example\.com/, "a source nothing cites isn't listed");
});

test("a consistent run passes the smoke test", () => {
  assert.deepEqual(smokeCheck(run()), []);
});

test("smoke: a beat without narration audio fails", () => {
  const board = narrated();
  delete board.video.scenes[1].beats[0].audio;
  assert.match(smokeCheck(run(board)).join("\n"), /scene "mechanism" beat 1 has no audio/);
});

test("smoke: a stored duration that doesn't match its WAV fails", () => {
  const board = narrated();
  board.video.scenes[0].beats[0].durationInSeconds = 4;
  assert.match(smokeCheck(run(board)).join("\n"), /scene "hook" beat 1.*4 s.*3 s/);
});

test("smoke: a video whose length doesn't match the storyboard fails", () => {
  assert.match(smokeCheck({ ...run(), videoSeconds: 9.5 }).join("\n"), /video is 9\.50 s.*14\.50 s/);
});

test("smoke: a video over 6:00 fails", () => {
  const board = narrated();
  board.video.scenes[0].beats[0].durationInSeconds = 400;
  const errors = smokeCheck({ ...run(board), audioSeconds: (p: string) => (p === "audio/a.wav" ? 400 : audio[p]), videoSeconds: 405.5 });
  assert.match(errors.join("\n"), /over 6:00/);
});

test("smoke: captions must parse and say the narration word for word", () => {
  const good = run();
  assert.match(smokeCheck({ ...good, srt: good.srt.replace("embedded", "embodied") }).join("\n"), /captions don't match the narration/);
  assert.match(smokeCheck({ ...good, srt: good.srt.replace("-->", "->") }).join("\n"), /video\.srt cue 1/);
});

test("smoke: sources.md must list every cited source", () => {
  assert.match(smokeCheck({ ...run(), sourcesMd: "# Sources\n" }).join("\n"), /sources\.md is missing https:\/\/arxiv\.org/);
});

test("parseSrt reads cues back with their times", () => {
  const cues = parseSrt("1\n00:00:00,000 --> 00:00:01,500\nHello there.\n\n2\n00:00:01,500 --> 00:01:02,250\nSecond\nline.\n");
  assert.deepEqual(cues, [
    { startSeconds: 0, endSeconds: 1.5, text: "Hello there." },
    { startSeconds: 1.5, endSeconds: 62.25, text: "Second line." },
  ]);
});
