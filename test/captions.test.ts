import assert from "node:assert/strict";
import { test } from "node:test";
import { captionCues, toSrt, type Cue } from "../scripts/captions.ts";
import { FPS, INTRO_FRAMES, totalFrames, type Storyboard } from "../renderer/src/storyboard.ts";

const storyboard: Storyboard = {
  lesson: { topic: "RAG", learner: { prior: "none", goal: "gist" }, objectives: ["Explain RAG"], sources: [] },
  video: {
    scenes: [
      {
        id: "intro",
        role: "hook",
        primitive: "title",
        title: "How does RAG work?",
        beats: [
          // 2.01 s rounds up to 61 frames, so the next beat starts at 61/30 s, not 2.01 s.
          { narration: "Retrieval finds passages.  Then the model answers.", durationInSeconds: 2.01 },
        ],
      },
      {
        id: "question",
        role: "activation",
        primitive: "title",
        title: "Your question",
        beats: [{ narration: "It starts with your question.", durationInSeconds: 1.84 }],
      },
    ],
  },
};

const INTRO = INTRO_FRAMES / FPS;

test("no caption covers a beat's silent pause", () => {
  const paused: Storyboard = structuredClone(storyboard);
  paused.video.scenes[0].beats[0].pauseSeconds = 3;
  const [first, second, third] = captionCues(paused);
  assert.ok(second.endSeconds <= INTRO + 2.01 + 1e-9, `first beat's speech ends at ${second.endSeconds}`);
  assert.equal(third.startSeconds, (INTRO_FRAMES + Math.ceil(5.01 * FPS)) / FPS);
  assert.equal(first.startSeconds, INTRO);
});

const words = (text: string) => text.trim().split(/\s+/);

test("caption text matches the narration word for word", () => {
  const narration = storyboard.video.scenes.flatMap((s) => s.beats.map((b) => b.narration)).join(" ");
  assert.deepEqual(words(captionCues(storyboard).map((c) => c.text).join(" ")), words(narration));
});

test("each sentence becomes its own cue", () => {
  assert.deepEqual(
    captionCues(storyboard).map((c) => c.text),
    ["Retrieval finds passages.", "Then the model answers.", "It starts with your question."],
  );
});

test("cues are in order and never overlap", () => {
  const cues = captionCues(storyboard);
  for (const [i, cue] of cues.entries()) {
    assert.ok(cue.startSeconds < cue.endSeconds, `cue ${i} has positive length`);
    if (i > 0) assert.ok(cues[i - 1].endSeconds <= cue.startSeconds, `cue ${i} starts after cue ${i - 1} ends`);
  }
});

test("a beat's captions start on the frame where the video shows that beat", () => {
  const cues = captionCues(storyboard);
  assert.equal(cues[0].startSeconds, INTRO, "narration starts after the 3 s brand intro (ADR 0012)");
  assert.equal(cues[2].startSeconds, (INTRO_FRAMES + 61) / FPS);
});

test("sentences inside a beat split its audio in proportion to their length", () => {
  const [first, second] = captionCues(storyboard);
  const ratio = (first.endSeconds - first.startSeconds) / (second.endSeconds - second.startSeconds);
  assert.ok(Math.abs(ratio - "Retrieval finds passages.".length / "Then the model answers.".length) < 1e-9);
  assert.ok(Math.abs(second.endSeconds - INTRO - 2.01) < 1e-9, "the last sentence ends when the beat's audio ends");
});

test("the last cue ends within the video's duration", () => {
  const cues = captionCues(storyboard);
  assert.ok(cues.at(-1)!.endSeconds <= totalFrames(storyboard) / FPS);
});

// Independent minimal SRT reader, so the test doesn't trust the writer's own format.
const parseSrt = (srt: string): Cue[] =>
  srt
    .trim()
    .split(/\n\n+/)
    .map((block, i) => {
      const [index, timing, ...text] = block.split("\n");
      assert.equal(index, String(i + 1), "cues are numbered from 1");
      const m = timing.match(/^(\d\d):(\d\d):(\d\d),(\d{3}) --> (\d\d):(\d\d):(\d\d),(\d{3})$/);
      assert.ok(m, `timing line is valid SRT: ${timing}`);
      const t = (h: string, min: string, s: string, ms: string) => (+h * 3_600_000 + +min * 60_000 + +s * 1000 + +ms) / 1000;
      return { startSeconds: t(m[1], m[2], m[3], m[4]), endSeconds: t(m[5], m[6], m[7], m[8]), text: text.join("\n") };
    });

test("SRT output round-trips to the same cues at millisecond precision", () => {
  const cues: Cue[] = [
    { startSeconds: 0, endSeconds: 1.2345, text: "First." },
    { startSeconds: 3725.5, endSeconds: 3727, text: "Over an hour in." },
  ];
  assert.deepEqual(parseSrt(toSrt(cues)), [
    { startSeconds: 0, endSeconds: 1.235, text: "First." },
    { startSeconds: 3725.5, endSeconds: 3727, text: "Over an hour in." },
  ]);
});
