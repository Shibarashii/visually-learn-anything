import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Quiz } from "../renderer/src/quiz.ts";
import { colours } from "../scripts/page.ts";
import { quizHtml } from "../scripts/quiz.ts";
import { codePieces, mark, markQuestion, normalise, parseNumber, passed, summary } from "../scripts/quiz-mark.ts";
import { check } from "../scripts/validate-quiz.ts";

// A small valid quiz with one question of each type. Each validator test breaks exactly one rule.
const validQuiz = () => ({
  title: "How RAG works",
  objectives: [{ id: "o1", text: "Explain grounding" }, { id: "o2", text: "Describe embeddings" }],
  sources: [{ id: "s1", title: "Lewis et al. 2020", url: "https://arxiv.org/abs/2005.11401" }],
  questions: [
    {
      id: "q-single", objective: "o1", type: "single", prompt: "Pick one",
      options: [{ text: "Right", correct: true, why: "Because", sources: ["s1"] }, { text: "Wrong", why: "Because not" }, { text: "Also wrong", why: "No" }],
    },
    {
      id: "q-multiple", objective: "o1", type: "multiple", prompt: "Pick all",
      options: [{ text: "A", correct: true, why: "Yes" }, { text: "B", correct: true, why: "Yes" }, { text: "C", why: "No" }],
    },
    { id: "q-number", objective: "o2", type: "number", prompt: "How many?", answer: 1200, tolerance: 0.5, unit: "passages", why: "Count" },
    { id: "q-exact", objective: "o2", type: "exact", prompt: "Name it", accept: ["Domain Name System", "dns"], why: "It is" },
  ],
});
const quiz = validQuiz() as Quiz;
const q = (id: string) => quiz.questions.find((x) => x.id === id)!;
const broken = (change: (f: any) => void) => {
  const f = validQuiz();
  change(f);
  return check(f);
};
const fails = (errors: string[], tag: string, text: string) =>
  assert.ok(errors.some((e) => e.startsWith(`[${tag}]`) && e.includes(text)), `expected [${tag}] …${text}… in:\n${errors.join("\n")}`);

test("the fixture and the committed RAG quiz are valid", () => {
  assert.deepEqual(check(validQuiz()), []);
  assert.deepEqual(check(JSON.parse(readFileSync("examples/rag/quiz.json", "utf8"))), []);
});

test("single choice: only the correct option scores", () => {
  assert.equal(markQuestion(q("q-single"), 0), true);
  assert.equal(markQuestion(q("q-single"), 1), false);
  assert.equal(markQuestion(q("q-single"), undefined), false);
});

test("multiple choice is all or nothing", () => {
  assert.equal(markQuestion(q("q-multiple"), [1, 0]), true);
  assert.equal(markQuestion(q("q-multiple"), [0]), false, "missing one correct option");
  assert.equal(markQuestion(q("q-multiple"), [0, 1, 2]), false, "one wrong option added");
  assert.equal(markQuestion(q("q-multiple"), []), false);
});

test("numbers: tolerance edges, thousands commas and spaces, junk", () => {
  assert.equal(markQuestion(q("q-number"), "1200"), true);
  assert.equal(markQuestion(q("q-number"), "1,200"), true);
  assert.equal(markQuestion(q("q-number"), " 1 200 "), true);
  assert.equal(markQuestion(q("q-number"), "1200.5"), true, "on the tolerance edge");
  assert.equal(markQuestion(q("q-number"), "1199.5"), true, "on the other edge");
  assert.equal(markQuestion(q("q-number"), "1200.6"), false);
  assert.equal(markQuestion(q("q-number"), "1200 passages"), false, "not a number");
  assert.equal(markQuestion(q("q-number"), ""), false);
  assert.ok(Number.isNaN(parseNumber("12.3.4")));
  assert.equal(parseNumber("-.5"), -0.5);
});

test("exact answers ignore case, outer and inner spacing, and Unicode width", () => {
  assert.equal(markQuestion(q("q-exact"), "  domain   NAME system "), true);
  assert.equal(markQuestion(q("q-exact"), "ＤＮＳ"), true, "full-width letters fold under NFKC");
  assert.equal(markQuestion(q("q-exact"), "DNS server"), false);
  assert.equal(normalise("A B"), "a b");
});

test("mark scores each objective and flags those below mastery", () => {
  const r = mark(quiz, { "q-single": 0, "q-multiple": [0, 1], "q-number": "5", "q-exact": undefined });
  assert.equal(r.score, 2);
  assert.deepEqual(r.objectives, [
    { id: "o1", right: 2, total: 2, mastered: true },
    { id: "o2", right: 0, total: 2, mastered: false },
  ]);
  assert.equal(r.questions.find((m) => m.id === "q-exact")!.answered, false);
  assert.equal(summary(quiz, r), "Quiz: How RAG works — 2/4\no1 Explain grounding: 2/2\no2 Describe embeddings: 0/2 (below 80%)\nMissed: q-number, q-exact");
});

test("validator: ids, sources and alignment", () => {
  fails(broken((f) => { f.questions[0].id = "Q_Single"; }), "id", "isn't kebab-case");
  fails(broken((f) => { f.questions[1].id = "q-single"; }), "id", "used twice");
  fails(broken((f) => { f.questions[0].objective = "o9"; }), "alignment", 'unknown objective "o9"');
  fails(broken((f) => { f.objectives.push({ id: "o3", text: "Unchecked" }); }), "alignment", 'objective "o3" has no question');
  fails(broken((f) => { f.questions[0].options![0].sources = ["s9"]; }), "source", 'unknown source "s9"');
  fails(broken((f) => { f.sources[0].url = "http://example.com/a"; }), "source", "https://");
  fails(broken((f) => { f.questions = f.questions.slice(0, 2); f.objectives.pop(); }), "size", "2 questions");
});

test("validator: options and item-writing", () => {
  fails(broken((f) => { f.questions[0].options![1].correct = true; }), "options", "exactly one correct");
  fails(broken((f) => { f.questions[0].options = f.questions[0].options!.slice(0, 1); }), "options", "1 options; single takes 2–5");
  fails(broken((f) => { f.questions[1].options!.forEach((o: any) => (o.correct = true)); }), "options", "at least one correct and one wrong");
  fails(broken((f) => { f.questions[0].options![2].text = "None of the above"; }), "item-writing", "all of the above");
  fails(broken((f) => { delete f.questions[0].options![1].why; }), "schema", "why");
});

test("validator: cues that give the answer away (quiz.md rule 2)", () => {
  fails(broken((f) => { f.questions[0].options![1].text = "It never fails"; }), "item-writing", "never");
  fails(broken((f) => { f.questions[0].prompt = "Which one is NOT true?"; }), "item-writing", "negative");
  fails(broken((f) => { f.questions[0].prompt = "Which of these is not a step?"; }), "item-writing", "negative");
  fails(broken((f) => { f.questions[0].options![0].text = "Right, and much longer than the rest"; }), "item-writing", "longer than every wrong option");
  // Four choice questions whose right option is longest in three: a pattern a test-wise learner can follow.
  const longest = (f: any) => {
    for (const id of ["a", "b", "c"]) {
      f.questions.push({ id: `q-${id}`, objective: "o1", type: "single", prompt: "Pick one",
        options: [{ text: "Right one", correct: true, why: "Yes" }, { text: "Wrong 1", why: "No" }, { text: "Wrong 2", why: "No" }] });
    }
  };
  fails(broken(longest), "item-writing", "longest in 3 of 5");
  assert.deepEqual(broken((f) => { f.questions[0].options![0].text = "Right, a bit longer"; f.questions[0].options![1].text = "Wrong, about as long"; }), []);
});

test("validator: number and exact questions", () => {
  fails(broken((f) => { f.questions[2].tolerance = -1; }), "number", "negative");
  fails(broken((f) => { f.questions[3].accept = []; }), "exact", "at least one");
  fails(broken((f) => { f.questions[3].accept = ["one two three four five six"]; }), "exact", "over 5 words");
});

test("the page loads nothing from outside and escapes quiz text", () => {
  const evil = validQuiz();
  evil.title = "<script>alert(1)</script>";
  evil.questions[0].prompt = "</script><img src=x onerror=alert(1)>";
  const html = quizHtml(evil as Quiz);
  assert.match(html, /<meta http-equiv="Content-Security-Policy" content="default-src 'none';/);
  assert.doesNotMatch(html, /<script[^>]*\ssrc=/i);
  assert.doesNotMatch(html, /<link\b/i);
  assert.doesNotMatch(html, /<img\b/i, "quiz text must not become markup");
  assert.doesNotMatch(html, /url\((?!data:font\/woff2;base64,)/i, "only the embedded font");
  assert.doesNotMatch(html, /<script>alert/);
  assert.equal(html.match(/<\/script>/g)!.length, 4, "only the page's own scripts close: the theme toggle, progress, the quiz data and the quiz");
});

// WCAG 2.2 relative luminance and contrast ratio, as in test/renderer.test.ts.
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test("page colours keep 4.5:1 for text and 3:1 for lines, light and dark", () => {
  for (const [mode, c] of Object.entries(colours)) {
    for (const bg of [c.background, c.surface]) {
      for (const fg of [c.text, c.textDim, c.accent, c.right, c.wrong]) assert.ok(contrast(fg, bg) >= 4.5, `${mode}: ${fg} on ${bg} is ${contrast(fg, bg).toFixed(2)}:1`);
      assert.ok(contrast(c.line, bg) >= 3, `${mode}: line ${c.line} on ${bg}`);
    }
    assert.ok(contrast(c.check, c.surface) >= 4.5, `${mode}: Check-yourself label`);
    // Code frames: coloured code on the frame, the caption's text on its bar.
    for (const k of ["keyword", "string", "number", "key"] as const) assert.ok(contrast(c[k], c.surface) >= 4.5, `${mode}: ${k} in code`);
    for (const fg of [c.text, c.textDim]) assert.ok(contrast(fg, c.code) >= 4.5, `${mode}: ${fg} on a code box`);
    for (const tint of [c.rightTint, c.wrongTint, c.selected]) {
      for (const fg of [c.text, c.textDim, c.accent]) assert.ok(contrast(fg, tint) >= 4.5, `${mode}: ${fg} on tint ${tint} is ${contrast(fg, tint).toFixed(2)}:1`);
    }
    assert.ok(contrast(c.background, c.accent) >= 4.5, `${mode}: button text`);
    assert.ok(contrast(c.surface, c.accent) >= 4.5, `${mode}: pressed "Mark as complete" text`);
    assert.ok(contrast(c.right, c.selected) >= 3, `${mode}: a done check on the current sidebar item`);
  }
});

test("a quiz is passed at 80% or more of its questions right (progress, T48)", () => {
  const at = (score: number, total: number) => passed({ score, total });
  assert.equal(at(79, 100), false);
  assert.equal(at(80, 100), true);
  assert.equal(at(4, 5), true);
  assert.equal(at(3, 4), false);
  assert.equal(at(5, 5), true);
  assert.equal(at(0, 0), false, "an empty quiz is never passed");
});

test("quiz text: `code` is told apart, and a lone backtick stays (T90)", () => {
  assert.deepEqual(codePieces("Type `docker ps -a`, then `ls`."), ["Type ", "docker ps -a", ", then ", "ls", "."]);
  assert.deepEqual(codePieces("`ls`"), ["", "ls", ""]);
  assert.deepEqual(codePieces("No code"), ["No code"]);
  assert.deepEqual(codePieces("A lone ` stays"), ["A lone ` stays"]);
  assert.deepEqual(codePieces("2 ** 3 and <b>"), ["2 ** 3 and <b>"], "nothing else is markup");
});
