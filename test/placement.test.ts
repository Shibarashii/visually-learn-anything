import assert from "node:assert/strict";
import { test } from "node:test";
import { Course } from "../renderer/src/course.ts";
import { Quiz } from "../renderer/src/quiz.ts";
import { applyPlacement, checkPrequiz, place } from "../scripts/placement.ts";
import { check } from "../scripts/validate-course.ts";

const course = () => Course.parse({
  title: "How the internet works",
  learner: { prior: "some", goal: "gist", hours: 2, purpose: "curiosity" },
  outcomes: ["o1", "o2", "o3"].map((id) => ({ id, text: `Outcome ${id}` })),
  sources: [{ id: "rfc-1034", title: "RFC 1034", url: "https://www.rfc-editor.org/rfc/rfc1034" }],
  modules: ["m1", "m2", "m3"].map((m, i) => ({
    id: m, title: `Module ${m}`,
    objectives: [{ id: `${m}-a`, text: "Describe it", outcome: `o${i + 1}` }, { id: `${m}-b`, text: "Explain a part", outcome: `o${i + 1}` }],
    lessons: [
      { id: "whole", title: "The whole", items: [
        { id: "overview", kind: "video", role: "epitome", title: "Overview", objectives: [`${m}-a`] },
        { id: "part-a", kind: "reading", title: "A closer look", objectives: [`${m}-a`] },
        { id: "check", kind: "quiz", title: "Check", objectives: [`${m}-a`] },
      ] },
      { id: "part", title: "A part", items: [{ id: "part-b", kind: "video", title: "A part", objectives: [`${m}-b`] }] },
    ],
    quiz: { id: "quiz", title: "Quiz", objectives: [`${m}-a`, `${m}-b`] },
  })),
});

// Two questions on each module; option 0 is right, option 2 is "I don't know yet".
const question = (id: string, objective: string) => ({
  id, objective, type: "single", prompt: "Which?",
  options: [
    { text: "Right", correct: true, why: "Because." },
    { text: "Wrong", why: "Because not." },
    { text: "I don't know yet", why: "That's fine: the module teaches it." },
  ],
});
const prequiz = () => Quiz.parse({
  title: "Before you start",
  objectives: ["m1-a", "m2-a", "m3-a"].map((id) => ({ id, text: "Describe it" })),
  sources: [],
  questions: ["m1", "m2", "m3"].flatMap((m) => [question(`${m}-q1`, `${m}-a`), question(`${m}-q2`, `${m}-a`)]),
});

test("a module is review only when both its questions are right; the first module stays teach", () => {
  const answers = { "m1-q1": 0, "m1-q2": 0, "m2-q1": 0, "m2-q2": 0, "m3-q1": 0, "m3-q2": 2 };
  const p = place(course(), prequiz(), answers);
  assert.deepEqual(p.map((x) => x.placement), ["teach", "review", "teach"]);
  assert.deepEqual(p.map((x) => `${x.right}/${x.total}`), ["2/2", "2/2", "1/2"], "\"I don't know yet\" counts as wrong");
});

test("one right answer isn't enough to skip a module", () => {
  const q = prequiz();
  q.questions = q.questions.filter((x) => x.id !== "m2-q2");
  assert.equal(place(course(), q, { "m2-q1": 0 })[1].placement, "teach");
});

test("placing a module in review drops its overview item, and the outline stays valid", () => {
  const placed = applyPlacement(course(), place(course(), prequiz(), { "m2-q1": 0, "m2-q2": 0 }));
  assert.equal(placed.modules[1].placement, "review");
  assert.deepEqual(placed.modules[1].lessons!.map((l) => l.items.map((i) => i.id)), [["part-a", "check"], ["part-b"]]);
  assert.deepEqual(check(placed), []);
});

test("a lesson left with nothing to teach goes, its check with it", () => {
  const c = course();
  c.modules[1].lessons![0].items.splice(1, 1);
  const placed = applyPlacement(c, place(c, prequiz(), { "m2-q1": 0, "m2-q2": 0 }));
  assert.deepEqual(placed.modules[1].lessons!.map((l) => l.id), ["part"]);
});

test("the pre-quiz's own rules", () => {
  assert.deepEqual(checkPrequiz(course(), prequiz()), []);
  const noDontKnow = prequiz();
  (noDontKnow.questions[0] as any).options.pop();
  assert.match(checkPrequiz(course(), noDontKnow).join("\n"), /needs an "I don't know yet" option/);
  const unknown = prequiz();
  unknown.objectives.push({ id: "m9-a", text: "Elsewhere" });
  unknown.questions[0].objective = "m9-a";
  assert.match(checkPrequiz(course(), unknown).join("\n"), /isn't one of the course's module objectives/);
  const tooMany = prequiz();
  tooMany.questions.push(...["x1", "x2", "x3"].map((id) => question(id, "m3-a") as any));
  assert.match(checkPrequiz(course(), tooMany).join("\n"), /9 questions/);
});
