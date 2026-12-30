import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { check, validate } from "../scripts/validate.ts";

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
        nodes: [{ id: "q", label: "Your question", icon: "question" }, { id: "db", label: "Vector index", icon: "database" }, { id: "llm", label: "LLM" }],
        edges: [["q", "db"], ["db", "llm"]],
        beats: [
          { narration: "First, your question becomes a vector.", highlight: "q", sources: ["s1"] },
          { narration: "Then the index returns the closest passages.", highlight: "db", sources: ["s1"] },
        ],
      },
      {
        id: "predict", role: "application", primitive: "prompt", question: "What happens if the index is empty?", answer: "Nothing to retrieve, so no grounding",
        beats: [{ narration: "Pause and predict.", pauseSeconds: 4 }, { narration: "Nothing comes back, so the answer isn't grounded." }],
      },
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

test("title: a topic over 9 words fails, since the intro shows it beside the wordmark", () => {
  const board = validStoryboard();
  board.lesson.topic = "How a single web request travels from a browser to a server";
  assert.match(errorsFor(board, "title").join("\n"), /12 words/);
  board.lesson.topic = "How a web request reaches a server";
  assert.deepEqual(errorsFor(board, "title"), []);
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

test("icons: a name Phosphor doesn't have fails, naming the scene and node", () => {
  const board = validStoryboard();
  scene(board, "mechanism").nodes[1].icon = "databse";
  assert.match(errorsFor(board, "icons").join("\n"), /"databse".*scene "mechanism" node "db"/);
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

// A drawn demonstration: a pump with a piston that moves and a valve that swings open.
const withPump = () => {
  const board = validStoryboard();
  const index = board.video.scenes.findIndex((s) => s.id === "mechanism");
  (board.video.scenes as any)[index] = {
    id: "mechanism", role: "demonstration", primitive: "illustration",
    parts: [
      { id: "cylinder", shapes: [{ shape: "rect", x: 560, y: 300, width: 200, height: 500, stroke: "text" }] },
      { id: "piston", label: "Piston", labelAt: [900, 560], shapes: [{ shape: "rect", x: 572, y: 540, width: 176, height: 40, fill: "fill" }] },
      { id: "valve", label: "Inlet valve", labelAt: [400, 760], pivot: [560, 735], shapes: [{ shape: "line", x1: 560, y1: 735, x2: 560, y2: 775 }] },
      { id: "air", shapes: [{ shape: "circle", cx: 500, cy: 755, r: 10, fill: "line", stroke: "none" }, { shape: "path", d: "M 10 10 L 20 20 A 5 5 0 0 1 30 30 Z" }] },
    ],
    beats: [
      { narration: "Pull the handle and the piston rises.", highlight: "piston", move: { piston: { y: -200 } }, sources: ["s1"] },
      { narration: "The inlet valve swings open and air rushes in.", highlight: "valve", show: ["valve"], move: { valve: { rotate: -50 }, air: { x: 200, y: -60 } }, sources: ["s1"] },
    ],
  };
  return board;
};

test("illustration: a drawn demonstration with labelled, moving parts passes", () => {
  assert.deepEqual(validate(withPump()), []);
});

test("illustration: a move naming a part that isn't drawn fails, naming the scene and part", () => {
  const board = withPump();
  scene(board, "mechanism").beats[0].move = { handle: { y: -200 } };
  const [error] = errorsFor(board, "illustration");
  assert.match(error, /scene "mechanism" beat 1.*"handle"/);
});

test("illustration: scaling a part grows it from its box, or its pivot when it's only lines (T21b)", () => {
  const board = withPump();
  scene(board, "mechanism").beats[0].move = { piston: { scale: 1.5 } };
  assert.deepEqual(validate(board), []);
  scene(board, "mechanism").beats[0].move = { valve: { scale: 2 } };
  assert.deepEqual(validate(board), [], "the valve's pivot is where it grows from");
  delete scene(board, "mechanism").parts[2].pivot;
  assert.match(errorsFor(board, "illustration")[0], /scales part "valve".*only lines/);
  scene(board, "mechanism").beats[0].move = { piston: { scale: 0 } };
  assert.match(validate(board).join(), /schema/);
});

test("illustration: rotating a part needs a pivot", () => {
  const board = withPump();
  delete scene(board, "mechanism").parts[2].pivot;
  assert.match(errorsFor(board, "illustration")[0], /part "valve".*pivot/);
});

test("illustration: labelAt is a hint (ADR 0010), but a hint must be on the canvas and a lone label needs one", () => {
  const board = withPump();
  delete scene(board, "mechanism").parts[1].labelAt;
  assert.deepEqual(validate(board), [], "the renderer places a label with no hint");
  scene(board, "mechanism").parts[2].labelAt = [1700, 760];
  scene(board, "mechanism").parts.push({ id: "note", label: "Here" });
  const errors = errorsFor(board, "illustration");
  assert.equal(errors.length, 2, errors.join("\n"));
  assert.match(errors[0], /part "valve".*1600×880/);
  assert.match(errors[1], /part "note" is only a label, so it needs labelAt/);
});

test("label notes (ADR 0010): a label with no clear place is reported, not failed", () => {
  const board = withPump();
  const mech = scene(board, "mechanism");
  // A label wider than the canvas fits nowhere.
  mech.parts.push({ id: "piston-dot", label: "W".repeat(55), labelAt: [800, 100], shapes: [{ shape: "circle", cx: 800, cy: 40, r: 5 }] });
  const { errors, notes } = check(board);
  assert.deepEqual(errors, []);
  assert.ok(notes.some((n) => /label "piston-dot" has no clear place/.test(n)), notes.join("\n"));
});

test("label notes (T56): more than 8 labels on screen at once is reported, not failed", () => {
  const crowd = (n: number) => {
    const board = withPump();
    const mech = scene(board, "mechanism");
    const ids = [...Array(n).keys()].map((i) => `valve-${i}`);
    mech.parts = ids.map((id, i) => ({ id, label: "Valve", labelAt: [100 + i * 170, 440], shapes: [] }));
    mech.beats = ids.map((id) => ({ ...mech.beats[0], narration: "Another valve opens.", highlight: id, show: [id], move: undefined, steps: undefined }));
    return check(board).notes.filter((x) => /labels on screen/.test(x));
  };
  assert.deepEqual(crowd(8), []);
  assert.match(crowd(9)[0], /scene "mechanism" has 9 labels on screen at once/);
});

test("illustration: part ids must be unique within the scene", () => {
  const board = withPump();
  scene(board, "mechanism").parts[3].id = "piston";
  assert.match(errorsFor(board, "illustration")[0], /part "piston" is drawn twice/);
});

test("illustration: moves only make sense in an illustration", () => {
  const board = validStoryboard();
  scene(board, "mechanism").beats[0].move = { q: { x: 10 } };
  assert.match(errorsFor(board, "illustration")[0], /scene "mechanism" beat 1.*only illustration scenes/);
});

test("illustration: part labels count as on-screen text", () => {
  const board = withPump();
  scene(board, "mechanism").parts[1].label = "one two three four five six seven eight nine ten eleven twelve thirteen";
  assert.equal(errorsFor(board, "on-screen-words").length, 1);
});

test("schema: drawings take theme colour names, never raw colours", () => {
  const board = withPump();
  scene(board, "mechanism").parts[0].shapes[0].stroke = "#ff0000";
  assert.match(errorsFor(board, "schema")[0], /parts\.0\.shapes\.0\.stroke/);
});

test("schema: a path may only hold path commands and numbers, so no markup gets through", () => {
  const board = withPump();
  scene(board, "mechanism").parts[3].shapes[1].d = 'M 0 0"/><script>alert(1)</script>';
  assert.match(errorsFor(board, "schema")[0], /parts\.3\.shapes\.1\.d/);
});

test("schema: shapes outside the allow-list are rejected", () => {
  const board = withPump();
  scene(board, "mechanism").parts[0].shapes[0] = { shape: "image", href: "https://example.com/x.png" };
  assert.equal(errorsFor(board, "schema").length, 1);
});

// The demonstration scene swapped for another graphic primitive.
const withMechanism = (mechanism: object) => {
  const board = validStoryboard();
  const index = board.video.scenes.findIndex((s) => s.id === "mechanism");
  (board.video.scenes as any)[index] = { id: "mechanism", role: "demonstration", ...mechanism };
  return board;
};
const cited = (highlight: string) => ({ narration: "This step happens next.", highlight, sources: ["s1"] });

test("cycle, stack and chart each count as a graphic for the demonstration", () => {
  const nodes = [{ id: "a", label: "Embed", icon: "binary" }, { id: "b", label: "Retrieve" }, { id: "c", label: "Generate" }];
  for (const mechanism of [
    { primitive: "cycle", nodes, beats: [cited("a"), cited("b")] },
    { primitive: "stack", layers: nodes, beats: [cited("c")] },
    { primitive: "chart", kind: "bar", unit: "%", points: [{ id: "x", label: "Without RAG", value: 40 }, { id: "y", label: "With RAG", value: 70 }], beats: [cited("y")] },
  ]) {
    assert.deepEqual(validate(withMechanism(mechanism)), [], (mechanism as any).primitive);
  }
});

test("cycle: node icons and highlights are checked like a flow diagram's", () => {
  const board = withMechanism({
    primitive: "cycle",
    nodes: [{ id: "a", label: "A", icon: "not-an-icon" }, { id: "b", label: "B" }, { id: "c", label: "C" }],
    beats: [cited("z")],
  });
  assert.match(errorsFor(board, "icons")[0], /scene "mechanism" node "a"/);
  assert.match(errorsFor(board, "references")[0], /highlight "z"/);
});

test("citations: a chart's numbers are facts, so its beats cite a source in any role", () => {
  const board = validStoryboard();
  scene(board, "activation").primitive = "chart";
  Object.assign(scene(board, "activation"), { kind: "line", points: [{ id: "a", label: "2000", value: 1 }, { id: "b", label: "2020", value: 2 }] });
  assert.match(errorsFor(board, "citations")[0], /scene "activation" beat 1/);
});

test("schema: a chart needs 2 to 8 points", () => {
  const point = (i: number) => ({ id: `p${i}`, label: `P${i}`, value: i });
  for (const count of [1, 9]) {
    const board = withMechanism({ primitive: "chart", kind: "bar", points: Array.from({ length: count }, (_, i) => point(i)), beats: [cited("p0")] });
    assert.match(errorsFor(board, "schema")[0], /points/, `${count} points`);
  }
});

test("colour: parts, nodes, layers and panels may take a palette hue, and icons may sit inside drawings", () => {
  const board = withPump();
  const pump = scene(board, "mechanism");
  pump.parts[1].color = "orange";
  pump.parts.push({ id: "server", color: "teal", shapes: [{ shape: "icon", name: "hard-drives", x: 1200, y: 300, size: 160 }] });
  assert.deepEqual(validate(board), []);
});

test("colour: a hue outside the palette fails the schema", () => {
  const board = validStoryboard();
  scene(board, "mechanism").nodes[1].color = "pink";
  assert.match(errorsFor(board, "schema").join("\n"), /color/);
});

test("icons: an icon drawn inside an illustration is checked, naming the scene and part", () => {
  const board = withPump();
  scene(board, "mechanism").parts[0].shapes.push({ shape: "icon", name: "servr", x: 0, y: 0, size: 100 });
  assert.match(errorsFor(board, "icons").join("\n"), /"servr".*scene "mechanism" part "cylinder"/);
});

test("kit: a thing placed by name can be coloured, shown, moved and highlighted like any part", () => {
  const board = withPump();
  const pump = scene(board, "mechanism");
  pump.parts.push({ id: "resolver", color: "teal", label: "Resolver", labelAt: [1260, 506], shapes: [{ shape: "thing", name: "server", x: 1100, y: 200, size: 320 }] });
  pump.beats[1].show = ["valve", "resolver"];
  pump.beats[1].narration = "The inlet valve opens and the resolver shifts left.";
  pump.beats[1].move.resolver = { x: -100 };
  pump.beats[1].highlight = "resolver";
  assert.deepEqual(validate(board), []);
});

test("kit: a name the kit doesn't have fails, naming the scene, part and the kit's names", () => {
  const board = withPump();
  scene(board, "mechanism").parts.push({ id: "box", shapes: [{ shape: "thing", name: "servr", x: 0, y: 0, size: 200 }] });
  assert.match(errorsFor(board, "kit").join("\n"), /"servr" in scene "mechanism" part "box" is not a kit thing; the kit has .*server/);
});

test("kit: a label inside a thing's label box must fit it", () => {
  const board = withPump();
  scene(board, "mechanism").parts.push({ id: "resolver", label: "DNS resolver", labelAt: [1260, 506], shapes: [{ shape: "thing", name: "server", x: 1100, y: 200, size: 320 }] });
  assert.match(errorsFor(board, "illustration").join("\n"), /part "resolver": label "DNS resolver" doesn't fit inside its shape/);
});

test("prompts: a prompt must show its answer, on a beat after the question", () => {
  const noAnswer = validStoryboard();
  delete scene(noAnswer, "predict").answer;
  assert.match(errorsFor(noAnswer, "schema").join("\n"), /answer/);
  const oneBeat = validStoryboard();
  scene(oneBeat, "predict").beats = [{ narration: "Pause and predict.", pauseSeconds: 4 }];
  assert.match(errorsFor(oneBeat, "prompts").join("\n"), /scene "predict".*answer beat/);
});

test("on-screen-words: a prompt's answer is on-screen text too", () => {
  const board = validStoryboard();
  scene(board, "predict").answer = "one two three four five six seven eight nine ten eleven twelve thirteen";
  assert.match(errorsFor(board, "on-screen-words").join("\n"), /scene "predict"/);
});

test("multimedia: two text panels side by side don't count as a demonstration's graphic", () => {
  const board = validStoryboard();
  const index = board.video.scenes.findIndex((s) => s.id === "mechanism");
  (board.video.scenes as any)[index] = {
    id: "mechanism", role: "demonstration", primitive: "compare",
    panels: [{ id: "fresh", label: "Fresh SYN" }, { id: "old", label: "Old duplicate SYN" }],
    beats: [{ narration: "A fresh request, and an old one.", highlight: "fresh", sources: ["s1"] }],
  };
  assert.match(errorsFor(board, "multimedia").join("\n"), /scene "mechanism".*compare/);
});

test("illustration: parts named in a beat's show appear on that beat", () => {
  const board = withPump();
  scene(board, "mechanism").beats[1].show = ["valve", "air"];
  assert.deepEqual(validate(board), []);
});

test("illustration: show must name a drawn part, in an illustration scene", () => {
  const unknown = withPump();
  scene(unknown, "mechanism").beats[1].show = ["smoke"];
  assert.match(errorsFor(unknown, "illustration").join("\n"), /beat 2 shows "smoke", which is not a drawn part/);
  const outside = validStoryboard();
  scene(outside, "mechanism").beats[0].show = ["db"];
  assert.match(errorsFor(outside, "illustration").join("\n"), /only illustration scenes have parts to show/);
});

test("illustration: hide must name a drawn part, not one the same change shows, and a hidden part can't be highlighted", () => {
  const unknown = withPump();
  scene(unknown, "mechanism").beats[1].hide = ["smoke"];
  assert.match(errorsFor(unknown, "illustration").join("\n"), /beat 2 hides "smoke", which is not a drawn part/);
  const both = withPump();
  scene(both, "mechanism").beats[1].show = ["air"];
  scene(both, "mechanism").beats[1].hide = ["air"];
  assert.match(errorsFor(both, "illustration").join("\n"), /beat 2 both shows and hides "air"/);
  const lit = withPump();
  scene(lit, "mechanism").beats[0].hide = ["air"];
  scene(lit, "mechanism").beats[1].highlight = "air";
  assert.match(errorsFor(lit, "references").join("\n"), /highlight "air" in .* beat 2 is hidden by then/);
});

test("illustration: a label placed inside its part's shape must fit inside it", () => {
  const tooShort = withPump();
  // The run's LISTEN tag: 60px tall, label 8px below centre, so the label's backing covered the bottom border.
  scene(tooShort, "mechanism").parts.push({ id: "listen", label: "LISTEN", labelAt: [1420, 353], shapes: [{ shape: "rect", x: 1250, y: 315, width: 340, height: 60, rx: 30 }] });
  assert.match(errorsFor(tooShort, "illustration").join("\n"), /part "listen": label "LISTEN" doesn't fit inside its shape/);

  const tooNarrow = withPump();
  scene(tooNarrow, "mechanism").parts.push({ id: "seq", label: "Sequence number", labelAt: [495, 530], shapes: [{ shape: "rect", x: 330, y: 400, width: 330, height: 260 }] });
  assert.match(errorsFor(tooNarrow, "illustration").join("\n"), /part "seq": label "Sequence number" doesn't fit/);

  const roomy = withPump();
  scene(roomy, "mechanism").parts.push({ id: "listen", label: "LISTEN", labelAt: [1420, 345], shapes: [{ shape: "rect", x: 1250, y: 300, width: 340, height: 90, rx: 45 }] });
  assert.deepEqual(errorsFor(roomy, "illustration"), [], "a label with room inside its shape passes; labels outside their shapes aren't checked");
});

// A grid of numbers drawn as one shape: pixels, a filter, a feature map (T12a).
const withGrid = () => {
  const board = withPump();
  scene(board, "mechanism").parts = [
    { id: "image", label: "Image", labelAt: [300, 760], shapes: [{ shape: "grid", x: 100, y: 200, cell: 80, values: [[0, 0, 9], [0, 0, 9], [0, 0, 9]], shade: true }] },
    { id: "map", shapes: [{ shape: "grid", x: 900, y: 200, cell: 80, values: [[null, null], [null, null]] }] },
  ];
  scene(board, "mechanism").beats = [{ narration: "Each pixel of the image is a number.", highlight: "image", sources: ["s1"] }];
  return board;
};

test("grid: a grid of values, with empty cells, passes", () => {
  assert.deepEqual(validate(withGrid()), []);
});

test("grid: every row needs the same number of values", () => {
  const board = withGrid();
  scene(board, "mechanism").parts[0].shapes[0].values = [[0, 0, 9], [0, 9]];
  assert.match(validate(board).join("\n"), /same number of values/);
});

test("grid: values too long for their cells fail, naming the part", () => {
  const board = withGrid();
  scene(board, "mechanism").parts[0].shapes[0].cell = 40;
  scene(board, "mechanism").parts[0].shapes[0].values = [[1234, 0], [0, 0]];
  assert.match(errorsFor(board, "illustration")[0], /part "image".*too small/);
});

test("grid: values are shown verbatim, so they don't count as on-screen words", () => {
  const board = withGrid();
  scene(board, "mechanism").parts[0].shapes[0].values = [Array(13).fill(1)];
  assert.equal(errorsFor(board, "on-screen-words").length, 0);
});

test("grid: a label placed inside the grid must fit, like any closed shape", () => {
  const board = withGrid();
  scene(board, "mechanism").parts[0].labelAt = [220, 320];
  scene(board, "mechanism").parts[0].label = "A very long label inside";
  assert.match(errorsFor(board, "illustration")[0], /doesn't fit/);
});

// Hook, prompt, recap and quiz scenes can keep the picture on screen (T12b).
const withDrawing = () => {
  const board = withGrid();
  scene(board, "predict").drawing = {
    from: "mechanism",
    parts: [{ id: "answer", label: "One column left", labelAt: [700, 800], shapes: [{ shape: "rect", x: 450, y: 760, width: 500, height: 80 }] }],
  };
  scene(board, "predict").beats[1].show = ["answer"];
  scene(board, "predict").beats[1].highlight = "answer";
  scene(board, "recap").drawing = { from: "mechanism" };
  scene(board, "recap").beats[0].highlight = "image";
  return board;
};

test("drawing: a prompt and recap that reuse an earlier drawing, with an answer part, pass", () => {
  assert.deepEqual(validate(withDrawing()), []);
});

test("drawing: from must name an earlier illustration scene", () => {
  for (const from of ["quiz", "key-terms", "nowhere"]) {
    const board = withDrawing();
    scene(board, "predict").drawing.from = from;
    assert.match(errorsFor(board, "illustration").join("\n"), new RegExp(`scene "predict".*"${from}".*earlier illustration`), from);
  }
});

test("drawing: a hook can draw its own parts, since nothing has been drawn yet", () => {
  const board = withDrawing();
  scene(board, "hook").drawing = { parts: [{ id: "cat", shapes: [{ shape: "icon", name: "cat", x: 700, y: 300, size: 200 }] }] };
  scene(board, "hook").beats[0].highlight = "cat";
  scene(board, "hook").beats[0].narration = "Why does this cat make things up?";
  assert.deepEqual(validate(board), []);
});

test("drawing: shows and highlights must name a drawing part, and new parts can't reuse an id", () => {
  const board = withDrawing();
  scene(board, "predict").beats[1].show = ["ghost"];
  scene(board, "predict").drawing.parts[0].id = "image";
  scene(board, "predict").beats[1].highlight = "image";
  const errors = errorsFor(board, "illustration").join("\n");
  assert.match(errors, /"ghost", which is not a drawn part/);
  assert.match(errors, /part "image" is drawn twice/);
});

test("drawing: needs a from or parts", () => {
  const board = withDrawing();
  scene(board, "recap").drawing = {};
  assert.match(errorsFor(board, "schema").join("\n"), /drawing/);
});

test("drawing: labels on a scene's own drawing parts count as on-screen text", () => {
  const board = withDrawing();
  scene(board, "predict").drawing.parts[0].label = "one two three four five six seven eight nine ten eleven twelve thirteen";
  assert.equal(errorsFor(board, "on-screen-words").length, 1);
});

test("steps: a beat can stride a part step by step, and the validator checks each step", () => {
  const board = withPump();
  const beat = scene(board, "mechanism").beats[0];
  beat.narration = "Pull the handle and the piston rises, a little at a time, until it reaches the top of the cylinder.";
  beat.steps = [{ move: { piston: { y: -100 } } }, { move: { piston: { y: -200 } }, show: ["air"] }];
  assert.deepEqual(validate(board), []);
  beat.steps[1].move = { handle: { y: -200 } };
  assert.match(errorsFor(board, "illustration").join("\n"), /scene "mechanism" beat 1 step 2.*"handle"/);
});

test("steps: each step needs time to settle before the next", () => {
  const board = withPump();
  scene(board, "mechanism").beats[0].steps = Array.from({ length: 8 }, (_, i) => ({ move: { piston: { y: -25 * i } } }));
  assert.match(errorsFor(board, "illustration").join("\n"), /scene "mechanism" beat 1 has 8 steps.*longer narration/);
});

test("layout: a word too wide for its box even at the smallest font is flagged", () => {
  const board = validStoryboard();
  const ids = ["a", "b", "c", "d", "e", "f", "g"];
  Object.assign(scene(board, "mechanism"), {
    nodes: ids.map((id) => ({ id, label: id === "d" ? "Rerank candidates" : `Step ${id}` })),
    edges: ids.slice(1).map((id, i) => [ids[i], id]),
  });
  assert.match(errorsFor(board, "layout").join("\n"), /"candidates" in node "d" is too wide for its box even at the smallest font/);
  scene(board, "mechanism").nodes[3].label = "Rerank results";
  assert.deepEqual(errorsFor(board, "layout"), []);
});


test("text blocks: verbatim text sits in drawings, but must fit the canvas and stay readable", () => {
  const board = withPump();
  const pump = scene(board, "mechanism");
  pump.parts.push({ id: "cmd", shapes: [{ shape: "text", x: 900, y: 600, text: "git commit -m \"fix the pump\"" }] });
  assert.deepEqual(validate(board), [], "long verbatim text isn't counted as on-screen words");
  pump.parts.at(-1).shapes[0].x = 1300;
  assert.match(errorsFor(board, "illustration")[0], /part "cmd".*runs off the 1600×880 canvas/);
  pump.parts.at(-1).shapes[0] = { shape: "text", x: 0, y: 0, text: "AUG", size: 16 };
  assert.match(errorsFor(board, "illustration")[0], /under 24px/);
});

test("arrange: parts placed by the renderer pass; unknown ids, a part in two groups and a group too big for its container fail", () => {
  const board = withPump();
  const pump = scene(board, "mechanism");
  const bead = (id: string) => ({ id, color: "green", shapes: [{ shape: "circle", cx: 0, cy: 0, r: 30, fill: "fill" }] });
  pump.parts.push(bead("b1"), bead("b2"), bead("b3"));
  pump.arrange = [{ parts: ["b1", "b2", "b3"], at: [1200, 300], arrows: true }];
  assert.deepEqual(validate(board), []);
  pump.arrange = [{ parts: ["b1", "b9"], at: [1200, 300] }, { parts: ["b1", "b2"], at: [1200, 500] }];
  const errors = errorsFor(board, "arrange");
  assert.ok(errors.some((e) => /"b9", which is not a part/.test(e)), errors.join("\n"));
  assert.ok(errors.some((e) => /"b1" is in two arrangements/.test(e)), errors.join("\n"));
  pump.arrange = [{ parts: ["b1", "b2", "b3"], in: "piston" }];
  assert.match(errorsFor(board, "arrange")[0], /don't fit inside "piston"/);
  pump.arrange = [{ parts: ["b1", "b2", "b3"], at: [1580, 300] }];
  assert.match(errorsFor(board, "arrange")[0], /off the 1600×880 canvas/);
  pump.arrange = [{ parts: ["b1", "b2"] }];
  assert.match(errorsFor(board, "arrange")[0], /needs `in` .* or `at`/);
});

test("free arrows (T21d): back and branching arrows between parts pass; unknown, self and lines-only ends fail", () => {
  const board = withPump();
  const pump = scene(board, "mechanism");
  const bead = (id: string) => ({ id, color: "green", shapes: [{ shape: "circle", cx: 0, cy: 0, r: 30, fill: "fill" }] });
  pump.parts.push(bead("b1"), bead("b2"), bead("b3"));
  pump.arrange = [{ parts: ["b1", "b2"], at: [1200, 300] }];
  pump.arrows = [["b2", "b1"], ["b3", "b1"]];
  assert.deepEqual(validate(board), []);
  pump.parts.push({ id: "ray", shapes: [{ shape: "line", x1: 0, y1: 0, x2: 50, y2: 50 }] });
  pump.arrows = [["b9", "b1"], ["b2", "b2"], ["b1", "ray"]];
  const errors = errorsFor(board, "arrows");
  assert.ok(errors.some((e) => /"b9", which is not a part/.test(e)), errors.join("\n"));
  assert.ok(errors.some((e) => /from "b2" to itself/.test(e)), errors.join("\n"));
  assert.ok(errors.some((e) => /"ray", which has no solid shape/.test(e)), errors.join("\n"));
});

test("free labels (T21e): a part may be only a label; a part with neither shapes nor a label fails", () => {
  const board = withPump();
  const pump = scene(board, "mechanism");
  pump.parts.push({ id: "air-note", label: "This year", labelAt: [1200, 200] });
  pump.beats[1].show = ["valve", "air-note"];
  assert.deepEqual(validate(board), []);
  delete pump.parts.at(-1).label;
  assert.ok(validate(board).some((e) => /needs shapes, a label, or both/.test(e)), validate(board).join("\n"));
});

test("timeline (T21c): beats name a mark, marks stay short, and the strip's band stays clear", () => {
  const board = withPump();
  const mech = scene(board, "mechanism");
  mech.timeline = ["Before", "After"];
  mech.parts[0].shapes[0].height = 400; // the cylinder ends at y 700, above the band
  mech.parts[2].labelAt = [400, 700];
  mech.parts[3].shapes[0].cy = 700;
  mech.beats[1].time = "After";
  assert.deepEqual(validate(board), []);
  mech.beats[1].time = "Later";
  assert.match(errorsFor(board, "timeline")[0], /time "Later" is not a mark; use one of "Before", "After"/);
  mech.beats[1].time = "After";
  mech.parts[0].shapes[0].height = 500;
  assert.match(errorsFor(board, "timeline")[0], /part "cylinder" reaches y 800, into the timeline's band/);
  mech.parts[0].shapes[0].height = 400;
  mech.parts[1].labelAt = [900, 560];
  mech.timeline = ["Before", "A long while after that"];
  mech.beats[1].time = "Before";
  assert.match(errorsFor(board, "timeline")[0], /over 3 words/);
  delete mech.timeline;
  assert.match(errorsFor(board, "timeline")[0], /sets time "Before", but its drawing has no timeline/);
});

test("reveal (ADR 0011): a labelled part appears no earlier than the beat that names it, at most 2 new at a time", () => {
  assert.deepEqual(errorsFor(withPump(), "reveal"), []);
  // Shown a beat before the narration names it.
  const early = withPump();
  scene(early, "mechanism").beats[1].show = [];
  assert.match(errorsFor(early, "reveal").join("\n"), /"Inlet valve" \(valve\) appears in scene "mechanism" beat 1 before the narration names it/);
  // Three new things on one beat.
  const burst = withPump();
  const mech = scene(burst, "mechanism");
  mech.parts.push({ id: "gauge", label: "Gauge", shapes: [{ shape: "circle", cx: 1200, cy: 300, r: 40 }] }, { id: "hose", label: "Hose", shapes: [{ shape: "rect", x: 1100, y: 600, width: 200, height: 30 }] });
  mech.beats[1].show = ["valve", "gauge", "hose"];
  mech.beats[1].narration = "The inlet valve opens, the gauge reads it and the hose fills.";
  assert.match(errorsFor(burst, "reveal").join("\n"), /beat 2 brings in 3 new labelled things at once \(valve, gauge, hose\); show at most 2/);
  // One per step is fine; and a match ignores case, accents and plurals.
  mech.beats[1].show = ["valve"];
  mech.beats[1].steps = [{ show: ["gauge"] }, { show: ["hose"] }];
  mech.beats[1].narration = "The inlet valve opens, the GAUGES read it and the hosés fill.";
  assert.deepEqual(errorsFor(burst, "reveal"), []);
});

test("illustration: run marks a line of one code panel, in range, with room for its pointer, one at a time (T26c)", () => {
  const withCode = () => {
    const board = withPump();
    scene(board, "mechanism").parts.push(
      { id: "code", shapes: [{ shape: "text", x: 100, y: 600, size: 30, text: "a = 1\nb = 2" }] },
      { id: "more", shapes: [{ shape: "text", x: 900, y: 600, size: 30, text: "c = 3" }] },
    );
    return board;
  };
  const ok = withCode();
  scene(ok, "mechanism").beats[0].run = { code: 1 };
  scene(ok, "mechanism").beats[1].run = { code: 2 };
  assert.deepEqual(errorsFor(ok, "illustration"), []);
  const runs = (run: object, beat = 1) => { const b = withCode(); scene(b, "mechanism").beats[beat].run = run; return errorsFor(b, "illustration").join("\n"); };
  assert.match(runs({ smoke: 1 }), /runs a line of "smoke", which is not a drawn part/);
  assert.match(runs({ valve: 1 }), /isn't one code panel/);
  assert.match(runs({ code: 3 }), /runs line 3 of "code", which has 2 lines/);
  assert.equal(runs({ code: [1, 2] }), "");
  assert.match(runs({ code: [1, 3] }), /runs line 3 of "code", which has 2 lines/);
  const tight = withCode();
  scene(tight, "mechanism").parts.at(-2).shapes[0].x = 20;
  scene(tight, "mechanism").beats[1].run = { code: 1 };
  assert.match(errorsFor(tight, "illustration").join("\n"), /pointer needs x ≥ 39/);
  const two = withCode();
  scene(two, "mechanism").beats[0].run = { code: 1 };
  scene(two, "mechanism").beats[1].run = { more: 1 };
  assert.match(errorsFor(two, "illustration").join("\n"), /runs lines in code and more at once/);
  scene(two, "mechanism").beats[1].run = { code: null, more: 1 };
  assert.deepEqual(errorsFor(two, "illustration"), []);
});

test("steps: a step's highlight must name a part shown by then (T27a)", () => {
  const board = withPump();
  const beat = scene(board, "mechanism").beats[0];
  beat.narration = "Pull the handle and the piston rises, a little at a time, until the inlet valve at the bottom opens.";
  beat.steps = [{ move: { piston: { y: -100 } }, highlight: "piston" }, { show: ["valve"], highlight: "valve" }];
  assert.deepEqual(validate(board), []);
  beat.steps[0].highlight = "valve";
  assert.match(errorsFor(board, "references").join("\n"), /highlight "valve" in scene "mechanism" beat 1 step 1 is hidden by then/);
  beat.steps[0].highlight = "nope";
  assert.match(errorsFor(board, "references").join("\n"), /"nope".*step 1 is not shown/);
});

test("highlight: up to 3 of a drawing's parts can be lit together (T57)", () => {
  const board = withPump();
  const beat = scene(board, "mechanism").beats[1];
  beat.highlight = ["piston", "valve"];
  assert.deepEqual(validate(board), []);
  beat.highlight = ["piston", "piston"];
  assert.match(errorsFor(board, "references").join("\n"), /names the same part twice/);
  beat.highlight = ["piston", "nope"];
  assert.match(errorsFor(board, "references").join("\n"), /"nope".*is not shown/);
  beat.highlight = ["a", "b", "c", "d"];
  assert.notDeepEqual(validate(board), [], "4 is too many");
  // A flow diagram's token travels to one node, so its highlight stays single.
  const flow = validStoryboard();
  scene(flow, "mechanism").beats[1].highlight = ["q", "db"];
  assert.match(errorsFor(flow, "references").join("\n"), /only a drawing's parts can be lit together/);
});

test("highlight notes (T58): a part that arrives faded while the narration names it is reported, not failed", () => {
  const board = withPump();
  const mech = scene(board, "mechanism");
  const box = (id: string, x: number, y = 100) => ({ id, label: id, shapes: [{ shape: "rect", x, y, width: 200, height: 100, fill: "fill" }] });
  mech.parts = [box("tank", 0), box("hose", 300), box("fan", 600), box("gauge", 900), box("server", 0, 600), box("command", 300, 600)];
  const beat = (narration: string, highlight: string, show: string[]) => ({ ...mech.beats[0], narration, highlight, show, move: undefined, steps: undefined });
  mech.beats = [beat("A tank and a hose.", "tank", ["tank", "hose"]), beat("A fan and a gauge.", "fan", ["fan", "gauge"]), beat("The server runs the command.", "server", ["server", "command"])];
  const last = mech.beats[2];
  const notes = () => check(board).notes.filter((n) => n.startsWith("[highlight]"));
  assert.match(notes()[0], /beat 3: "command" faded on arrival, with only "server" lit/);
  assert.equal(notes().length, 1, "up to four labelled parts, nothing fades");
  last.highlight = ["server", "command"];
  assert.deepEqual(notes(), [], "lit together");
});

test("move: opacity fades a part partway, between 0.1 and 1 (T27b)", () => {
  const board = withPump();
  scene(board, "mechanism").beats[0].move = { piston: { opacity: 0.4 } };
  assert.deepEqual(validate(board), []);
  scene(board, "mechanism").beats[0].move = { piston: { opacity: 0 } };
  assert.ok(errorsFor(board, "schema").length > 0, "fully gone is `hide`, not opacity 0");
});

// T53: a course's welcome (curriculum rule 18).
test("welcome: no key terms, prompt or quiz needed, none allowed, and 3:00 at most", () => {
  const board: any = validStoryboard();
  const lessonOnly = (s: any) => s.role === "key-terms" || s.primitive === "prompt" || s.primitive === "quiz";
  board.video.format = "welcome";
  assert.equal(errorsFor(board, "welcome").length, board.video.scenes.filter(lessonOnly).length);
  board.video.scenes = board.video.scenes.filter((s: any) => !lessonOnly(s));
  assert.deepEqual(validate(board), []);
  delete board.video.format;
  assert.ok(["key-terms", "prompts", "quiz"].every((rule) => errorsFor(board, rule).length === 1), "a lesson still needs all three");
  board.video.format = "welcome";
  for (const s of board.video.scenes) s.beats[0].pauseSeconds = 45;
  assert.ok(errorsFor(board, "length").some((e: string) => e.includes("a welcome is")));
});

test("timing (T67): a part first named in a later sentence arrives on a step, not at the beat's start", () => {
  const board = withPump();
  const beat = scene(board, "mechanism").beats[1];
  beat.narration = "The piston has pulled the water up behind it. Now the inlet valve swings open.";
  assert.match(errorsFor(board, "timing").join("\n"), /beat 2: "valve" appears \d\.\d s before the narration gets to it, in sentence 2/);
  Object.assign(beat, { highlight: "piston", show: undefined, move: undefined, steps: [{ show: ["valve"], highlight: "valve" }] });
  assert.deepEqual(errorsFor(board, "timing"), []);
  // Lighting too early is the same mistake as appearing too early.
  beat.highlight = "valve"; beat.show = ["valve"]; beat.steps = undefined;
  assert.match(errorsFor(board, "timing").join("\n"), /"valve"/);
  // A short opener passes, and so does the part that opens an empty scene.
  beat.narration = "Now look. The inlet valve swings open.";
  assert.deepEqual(errorsFor(board, "timing"), []);
  scene(board, "mechanism").beats[0].narration = "Here's how water gets up from deep in the ground. The piston rises.";
  scene(board, "mechanism").beats[0].show = ["piston"];
  assert.deepEqual(errorsFor(board, "timing"), []);
});

test("timing (T70): the limit is stricter on estimates than on a real voice, which may run slower", () => {
  const board = withPump();
  const beat = scene(board, "mechanism").beats[1];
  beat.narration = "Watch the other side. The inlet valve swings open."; // 9 words: 3.6 s estimated, sentence 2 at about 1.5 s
  assert.equal(errorsFor(board, "timing").length, 1);
  beat.durationInSeconds = 3.3; // the same lead, now measured: about 1.4 s
  assert.deepEqual(errorsFor(board, "timing"), []);
  beat.durationInSeconds = 4.5;
  assert.equal(errorsFor(board, "timing").length, 1);
});

test("arrow notes (T67): an arrow from a newer part back to an older one is reported, not failed", () => {
  const board = withPump();
  const pump = scene(board, "mechanism");
  const box = (id: string, x: number) => ({ id, shapes: [{ shape: "rect", x, y: 100, width: 80, height: 80 }] });
  pump.parts.push(box("image", 1100), box("container", 1400));
  pump.beats[1].show = ["valve", "container"];
  pump.arrows = [["container", "image"]];
  const { errors, notes } = check(board);
  assert.deepEqual(errors, []);
  assert.ok(notes.some((n) => /^\[arrows\].*"container" → "image" points from a newer part/.test(n)), notes.join("\n"));
  pump.arrows = [["image", "container"]];
  assert.ok(!check(board).notes.some((n) => n.startsWith("[arrows]")));
});

test("terminal and editor frames: a good one passes, and each rule fails on its own (T76)", () => {
  const board = (change: (s: any) => void = () => {}) => {
    const b = validStoryboard();
    const s: any = {
      id: "mechanism", role: "demonstration", primitive: "illustration",
      parts: [
        { id: "term", shapes: [{ shape: "terminal", x: 20, y: 60, width: 820, rows: 6 }] },
        { id: "run", shapes: [{ shape: "text", in: "term", text: "$ docker run hello-world" }] },
        { id: "out", shapes: [{ shape: "text", in: "term", text: "Hello from Docker!\n..." }] },
        { id: "file", shapes: [{ shape: "text", x: 900, y: 60, file: "compose.yaml", text: "services:\n  web:" }] },
      ],
      beats: [
        { narration: "First, type the command.", show: ["run"], highlight: "run", sources: ["s1"] },
        { narration: "Then the message comes back.", show: ["out"], highlight: "out", sources: ["s1"] },
      ],
    };
    change(s);
    (b.video.scenes as any[])[3] = s;
    return b;
  };
  assert.deepEqual(validate(board()), []);
  const fails = (rule: string, pattern: RegExp, change: (s: any) => void) => {
    const errors = errorsFor(board(change), rule);
    assert.equal(errors.length, 1, `${pattern}: ${validate(board(change)).join("\n")}`);
    assert.match(errors[0], pattern);
  };
  const shape = (s: any, i: number) => s.parts[i].shapes[0];
  fails("terminal", /not a terminal part/, (s) => { shape(s, 1).in = "file"; });
  fails("terminal", /line 1 has 60 characters and "term" fits 43/, (s) => { shape(s, 2).text = "x".repeat(60); });
  fails("terminal", /7 lines don't fit the 6 rows/, (s) => { shape(s, 2).text = "a\n".repeat(6) + "a"; s.beats[1].highlight = "run"; s.beats[1].hide = []; s.beats[1].highlight = undefined; });
  fails("terminal", /runs off/, (s) => { shape(s, 0).y = 700; });
  fails("terminal", /too small to read/, (s) => { shape(s, 0).size = 20; });
  fails("terminal", /no label/, (s) => { s.parts[2].label = "message"; });
  fails("terminal", /the terminal places it/, (s) => { s.beats[1].move = { out: { x: 5 } }; });
  fails("terminal", /highlight it instead/, (s) => { s.beats[1].run = { out: 1 }; });
  fails("terminal", /slid out of the top/, (s) => { shape(s, 2).text = "a\nb\nc\nd\ne\nf"; s.beats[1].highlight = "run"; });
  fails("terminal", /while its terminal "term" is hidden/, (s) => { s.beats[1].hide = ["term"]; });
  fails("code", /17 lines in an editor/, (s) => { shape(s, 3).text = "a:\n".repeat(16) + "b:"; shape(s, 3).size = 24; });
  // Marks (T79): each names one piece of its entry, and lights only while that entry shows.
  const marked = (marks: Record<string, string>) => (s: any) => { shape(s, 1).marks = marks; s.beats[0].highlight = Object.keys(marks)[0]; };
  assert.deepEqual(validate(board(marked({ image: "hello-world" }))), []);
  fails("terminal", /exactly once/, marked({ letter: "o" }));
  fails("terminal", /id of another part/, marked({ file: "run" }));
  fails("references", /hidden by then/, (s) => { marked({ image: "hello-world" })(s); s.beats[0].show = []; s.beats[1].show = ["run", "out"]; });
  // The format itself: an entry has no place of its own, a panel does, and one look at a time.
  for (const bad of [{ shape: "text", in: "term", text: "a", x: 1, y: 1 }, { shape: "text", text: "a" }, { shape: "text", x: 1, y: 1, text: "a", file: "a.py", plain: true }, { shape: "text", x: 1, y: 1, text: "a", marks: { m: "a" } }]) {
    assert.ok(validate(board((s) => { s.parts[3].shapes = [bad]; })).length > 0, JSON.stringify(bad));
  }
  const notes = (change: (s: any) => void) => check(board(change)).notes.filter((n) => /^\[(code|highlight)\]/.test(n));
  assert.deepEqual(notes(() => {}), []);
  assert.match(notes((s) => { s.parts[3].shapes[0] = { shape: "text", x: 900, y: 60, text: "$ docker ps" }; })[0], /box of its own/);
  // A split that only a narrow panel would force (T78), in one entry or several; one that's really too long is fine.
  const splitNote = (text: string) => notes((s) => { shape(s, 1).text = text; });
  assert.match(splitNote("$ docker run \\\n  hello-world")[0], /fits on one line: \$ docker run hello-world;/);
  assert.match(splitNote("$ docker run -d --name site \\\n  -p 8080:80 nginx")[0], /at `size` 29/);
  assert.match(notes((s) => { shape(s, 1).text = "$ docker run \\"; shape(s, 2).text = "  hello-world"; })[0], /"run" splits/);
  assert.deepEqual(splitNote("$ docker run -d --name web --network app-net \\\n  -p 8080:3000 myapp:1.4"), []);
  assert.match(notes((s) => { shape(s, 0).rows = 8; shape(s, 2).text = "a\nb\nc\nd\ne\nf"; })[0], /6 terminal rows/);
});

test("typed notes (T92): a command or option the narration says to type is on screen that beat, or it's noted", () => {
  const typed = (narration: string, change: (s: any) => void = () => {}) => {
    const board = validStoryboard();
    Object.assign(scene(board, "mechanism"), {
      primitive: "illustration", nodes: undefined, edges: undefined,
      parts: [
        { id: "term", shapes: [{ shape: "terminal", x: 0, y: 0, width: 820, rows: 6 }] },
        { id: "ps", shapes: [{ shape: "text", in: "term", text: "$ docker compose ps" }] },
        { id: "up", shapes: [{ shape: "text", in: "term", text: "$ docker compose up -d --build" }] },
      ],
      beats: [{ narration, sources: ["s1"] }, { narration: "Then the shop starts.", show: ["up"], sources: ["s1"] }],
    });
    change(scene(board, "mechanism"));
    const { errors, notes } = check(board);
    assert.deepEqual(errors, []);
    return notes.filter((n) => n.startsWith("[typed]"));
  };
  assert.match(typed("Then add dash A, to see that one too.")[0], /scene "mechanism" beat 1: .*"-a"/);
  assert.match(typed("Add dash dash build to the command.")[0], /"--build"/);
  assert.match(typed("In the evening, you run docker compose down.")[0], /"docker compose down"/);
  assert.match(typed("Use the same two files with docker compose up, dash D.")[0], /"docker compose up"/, "shown only on the next beat");
  // On screen, only mentioned, negated, or not a command.
  assert.deepEqual(typed("You run docker compose ps."), []);
  assert.deepEqual(typed("You see the same steps as with docker build."), []);
  assert.deepEqual(typed("You don't type dash P this time."), []);
  assert.deepEqual(typed("You add the shop to the file."), []);
  // One that arrives on a step of the same beat counts.
  assert.deepEqual(typed("Now run docker compose up. Add dash D and dash dash build.", (s) => { s.beats[0].steps = [{ show: ["up"] }]; s.beats[1].show = undefined; }), []);
});
