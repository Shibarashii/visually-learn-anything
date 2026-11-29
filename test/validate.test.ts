import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { validate } from "../scripts/validate.ts";

// A small but complete lesson for a novice: hook, activation, key terms, mechanism, prompt, recap, quiz.
// Each test breaks exactly one rule and checks the error names that rule and where it happened.
const validStoryboard = () => ({
  lesson: {
    topic: "How RAG works",
    learner: { prior: "none", goal: "gist" },
    objectives: ["Explain how retrieval grounds an LLM's answer in external documents"],
    sources: [{ id: "s1", title: "Lewis et al. 2020", url: "https://arxiv.org/abs/2005.11401" }],
  },
  video: {
    scenes: [
      { id: "hook", role: "hook", primitive: "title", title: "How does RAG work?", beats: [{ narration: "Why do chatbots make things up?" }] },
      { id: "activation", role: "activation", primitive: "title", title: "Like an open-book exam", beats: [{ narration: "Think of an open-book exam." }] },
      {
        id: "key-terms", role: "key-terms", primitive: "term-card", term: "Embedding", gloss: "A list of numbers that captures meaning",
        beats: [{ narration: "An embedding turns text into numbers.", sources: ["s1"] }],
      },
      {
        id: "mechanism", role: "demonstration", primitive: "flow-diagram",
        nodes: [{ id: "q", label: "Your question", icon: "message-circle-question" }, { id: "db", label: "Vector index", icon: "database" }, { id: "llm", label: "LLM" }],
        edges: [["q", "db"], ["db", "llm"]],
        beats: [
          { narration: "First, your question becomes a vector.", highlight: "q", sources: ["s1"] },
          { narration: "Then the index returns the closest passages.", highlight: "db", sources: ["s1"] },
        ],
      },
      { id: "predict", role: "application", primitive: "prompt", question: "What happens if the index is empty?", beats: [{ narration: "Pause and predict." }] },
      { id: "recap", role: "integration", primitive: "recap", points: ["Embed the question", "Retrieve passages", "Generate the answer"], beats: [{ narration: "Embed, retrieve, generate.", sources: ["s1"] }] },
      {
        id: "quiz", role: "integration", primitive: "quiz",
        items: [{ question: "What does the index return?", answer: "The closest passages" }, { question: "What is an embedding?", answer: "Numbers that capture meaning" }],
        beats: [
          { narration: "What does the index return?", pauseSeconds: 3 },
          { narration: "The closest passages." },
          { narration: "What is an embedding?", pauseSeconds: 3 },
          { narration: "Numbers that capture meaning." },
        ],
      },
    ],
  },
});

type Board = ReturnType<typeof validStoryboard>;
const scene = (board: Board, id: string) => board.video.scenes.find((s) => s.id === id) as any;
const errorsFor = (board: unknown, rule: string) => validate(board).filter((e) => e.startsWith(`[${rule}]`));

test("a complete novice lesson passes", () => {
  assert.deepEqual(validate(validStoryboard()), []);
});

test("the committed hello example passes", () => {
  assert.deepEqual(validate(JSON.parse(readFileSync("examples/hello/storyboard.json", "utf8"))), []);
});

test("schema: a malformed storyboard names the bad field", () => {
  const board = validStoryboard();
  delete (board.lesson as any).learner;
  assert.match(errorsFor(board, "schema").join("\n"), /lesson\.learner/);
});

test("length: a video over 6:00 fails", () => {
  const board = validStoryboard();
  for (const s of board.video.scenes) s.beats.push({ narration: "word ".repeat(140), sources: ["s1"] } as any); // ~56 s each
  assert.match(errorsFor(board, "length").join("\n"), /6:00/);
});

test("scene-count: fewer than 4 scenes fails", () => {
  const board = validStoryboard();
  board.video.scenes = board.video.scenes.slice(0, 3);
  assert.equal(errorsFor(board, "scene-count").length, 1);
});

test("scene-count: more than 8 scenes fails", () => {
  const board = validStoryboard();
  for (let i = 0; i < 2; i++) board.video.scenes.push({ ...scene(board, "activation"), id: `extra-${i}` });
  assert.equal(errorsFor(board, "scene-count").length, 1);
});

test("scene-length: a scene over 60 s fails and names the scene", () => {
  const board = validStoryboard();
  scene(board, "mechanism").beats[0].narration = "word ".repeat(160); // 64 s at 150 wpm
  assert.match(errorsFor(board, "scene-length").join("\n"), /scene "mechanism"/);
});

test("scene-length: real narration durations override the estimate", () => {
  const board = validStoryboard();
  scene(board, "hook").beats[0].durationInSeconds = 61;
  assert.match(errorsFor(board, "scene-length").join("\n"), /scene "hook"/);
});

test("on-screen-words: any on-screen text element over 12 words fails and names the scene", () => {
  const board = validStoryboard();
  scene(board, "key-terms").gloss = "a long list of numbers that a model uses to capture the meaning of some text";
  assert.match(errorsFor(board, "on-screen-words").join("\n"), /scene "key-terms"/);
});

test("on-screen-words: a diagram may show more than 12 words in total if each label is short", () => {
  const board = validStoryboard();
  scene(board, "mechanism").nodes = ["a", "b", "c", "d", "e"].map((id) => ({ id, label: "Three word label" }));
  scene(board, "mechanism").edges = [];
  scene(board, "mechanism").beats.forEach((b: any) => delete b.highlight);
  assert.deepEqual(errorsFor(board, "on-screen-words"), []);
});

test("citations: a demonstration beat without a source fails and names the beat", () => {
  const board = validStoryboard();
  scene(board, "mechanism").beats[1].sources = [];
  assert.match(errorsFor(board, "citations").join("\n"), /scene "mechanism" beat 2/);
});

test("citations: key-terms and recap beats must cite too", () => {
  const board = validStoryboard();
  delete scene(board, "key-terms").beats[0].sources;
  delete scene(board, "recap").beats[0].sources;
  assert.equal(errorsFor(board, "citations").length, 2);
});

test("citations: hook, activation, prompt and quiz beats may go uncited", () => {
  assert.deepEqual(errorsFor(validStoryboard(), "citations"), []);
});

test("sources: citing an id that isn't in lesson.sources fails", () => {
  const board = validStoryboard();
  scene(board, "mechanism").beats[0].sources = ["s9"];
  assert.match(errorsFor(board, "sources").join("\n"), /"s9".*scene "mechanism" beat 1/);
});

test("key-terms: a novice lesson without a key-terms scene fails", () => {
  const board = validStoryboard();
  board.video.scenes = board.video.scenes.filter((s) => s.role !== "key-terms");
  assert.equal(errorsFor(board, "key-terms").length, 1);
});

test("key-terms: an expert lesson with a key-terms scene fails (pre-training boundary condition)", () => {
  const board = validStoryboard();
  board.lesson.learner.prior = "expert";
  assert.equal(errorsFor(board, "key-terms").length, 1);
});

test("prompts: a lesson without a pause-and-predict prompt fails", () => {
  const board = validStoryboard();
  board.video.scenes = board.video.scenes.filter((s) => s.primitive !== "prompt");
  assert.equal(errorsFor(board, "prompts").length, 1);
});

test("prompts: more than 2 prompts fails", () => {
  const board = validStoryboard();
  for (let i = 0; i < 2; i++) board.video.scenes.splice(5, 0, { ...scene(board, "predict"), id: `predict-${i}` });
  board.video.scenes = board.video.scenes.filter((s) => s.id !== "activation"); // stay within 8 scenes
  assert.equal(errorsFor(board, "prompts").length, 1);
});

test("quiz: fewer than 2 recall questions fails", () => {
  const board = validStoryboard();
  scene(board, "quiz").items.pop();
  scene(board, "quiz").beats.splice(2);
  assert.equal(errorsFor(board, "quiz").length, 1);
});

test("quiz: more than 3 recall questions fails", () => {
  const board = validStoryboard();
  scene(board, "quiz").items.push({ question: "Q3?", answer: "A3" }, { question: "Q4?", answer: "A4" });
  scene(board, "quiz").beats.push(...["Q3?", "A3.", "Q4?", "A4."].map((narration) => ({ narration })));
  assert.equal(errorsFor(board, "quiz").length, 1);
});

test("quiz: each item needs an ask beat and an answer beat", () => {
  const board = validStoryboard();
  scene(board, "quiz").beats.pop();
  assert.match(errorsFor(board, "quiz").join("\n"), /scene "quiz".*3 beats for 2 items/);
});

test("scene-length: silent pauses count toward the 60 s limit", () => {
  const board = validStoryboard();
  scene(board, "predict").beats[0].pauseSeconds = 61;
  assert.match(errorsFor(board, "scene-length").join("\n"), /scene "predict"/);
});

test("icons: a name Lucide doesn't have fails, naming the scene and node", () => {
  const board = validStoryboard();
  scene(board, "mechanism").nodes[1].icon = "databse";
  assert.match(errorsFor(board, "icons").join("\n"), /"databse".*scene "mechanism" node "db"/);
});

test("icons: Lucide's alias names are accepted", () => {
  const board = validStoryboard();
  scene(board, "mechanism").nodes[1].icon = "activity-square"; // an alias of square-activity
  assert.deepEqual(errorsFor(board, "icons"), []);
});

test("icons: a term card's icon is checked too", () => {
  const board = validStoryboard();
  scene(board, "key-terms").icon = "not-an-icon";
  assert.match(errorsFor(board, "icons").join("\n"), /"not-an-icon".*scene "key-terms"/);
});

test("multimedia: a demonstration scene must be a diagram, comparison or code", () => {
  const board = validStoryboard();
  Object.assign(scene(board, "mechanism"), { primitive: "title", title: "How it works", beats: [{ narration: "It retrieves, then generates.", sources: ["s1"] }] });
  assert.match(errorsFor(board, "multimedia").join("\n"), /scene "mechanism"/);
});

test("references: a highlight must name something shown in that scene", () => {
  const board = validStoryboard();
  scene(board, "mechanism").beats[1].highlight = "nope";
  assert.match(errorsFor(board, "references").join("\n"), /"nope".*scene "mechanism" beat 2/);
});

test("references: a diagram edge must connect nodes that exist", () => {
  const board = validStoryboard();
  scene(board, "mechanism").edges.push(["llm", "ghost"]);
  assert.match(errorsFor(board, "references").join("\n"), /"ghost"/);
});

test("scene-ids: duplicate scene ids fail", () => {
  const board = validStoryboard();
  scene(board, "activation").id = "hook";
  assert.equal(errorsFor(board, "scene-ids").length, 1);
});
