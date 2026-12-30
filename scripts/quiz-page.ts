/// <reference lib="dom" />
// The quiz page's behaviour (claude/specs/quiz.md, "The page"). scripts/quiz.ts inlines this file and quiz-mark.ts,
// types stripped and imports dropped, into one self-contained quiz.html. Every bit of quiz text goes in as text,
// never as markup.
import { MASTERY, codePieces, mark, passed, summary, type Answer } from "./quiz-mark.ts";
import type { Question, Quiz } from "../renderer/src/quiz.ts";

const quiz: Quiz = JSON.parse(document.getElementById("quiz-data")!.textContent!);
const sourceById = new Map(quiz.sources.map((s) => [s.id, s]));

type Child = Node | string;
const el = (tag: string, props: Record<string, string> = {}, ...children: Child[]) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) node.setAttribute(k, v);
  node.append(...children);
  return node;
};

// Quiz text, with its `code` in code style.
const rich = (s: string) => codePieces(s).map((piece, i) => (i % 2 ? el("code", {}, piece) : piece));

const shuffled = <T,>(items: T[]) => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

const sourceLinks = (ids: string[] | undefined) => {
  const list = (ids ?? []).flatMap((id) => {
    const s = sourceById.get(id);
    return s ? [el("a", { href: s.url, target: "_blank", rel: "noopener noreferrer" }, s.title)] : [];
  });
  if (!list.length) return [];
  const p = el("p", { class: "sources" }, "Source: ");
  list.forEach((a, i) => p.append(...(i ? [", ", a] : [a])));
  return [p];
};

const form = document.getElementById("questions") as HTMLFormElement;
const result = document.getElementById("result")!;
const status = document.getElementById("status")!;
let order: { q: Question; options: number[] }[] = [];
let warned = false;

const render = (shuffle: boolean) => {
  const questions = shuffle ? shuffled(quiz.questions) : quiz.questions;
  order = questions.map((q) => ({
    q,
    options: "options" in q ? (shuffle ? shuffled(q.options.map((_, i) => i)) : q.options.map((_, i) => i)) : [],
  }));
  form.replaceChildren(...order.map(({ q, options }, n) => {
    const set = el("fieldset", { class: "question", id: `q-${q.id}` }, el("legend", {}, `${n + 1}. `, ...rich(q.prompt)));
    if (q.type === "single" || q.type === "multiple") {
      if (q.type === "multiple") set.append(el("p", { class: "hint" }, "Choose all that apply."));
      for (const i of options) {
        const input = el("input", { type: q.type === "single" ? "radio" : "checkbox", name: q.id, value: String(i) });
        set.append(el("div", { class: "option" }, el("label", {}, input, el("span", {}, ...rich(q.options[i].text)))));
      }
    } else {
      const input = el("input", { type: "text", name: q.id, autocomplete: "off", spellcheck: "false", ...(q.type === "number" ? { inputmode: "decimal" } : {}) });
      set.append(el("label", { class: "typed" }, "Your answer ", input, ...(q.type === "number" && q.unit ? [" ", q.unit] : [])));
    }
    return set;
  }), el("button", { type: "submit" }, "Submit"));
  result.hidden = true;
  status.textContent = "";
  warned = false;
};

const answers = () => {
  const out: Record<string, Answer | undefined> = {};
  for (const { q } of order) {
    const inputs = [...form.querySelectorAll<HTMLInputElement>(`[name="${CSS.escape(q.id)}"]`)];
    if (q.type === "single") { const c = inputs.find((i) => i.checked); out[q.id] = c ? Number(c.value) : undefined; }
    else if (q.type === "multiple") out[q.id] = inputs.filter((i) => i.checked).map((i) => Number(i.value));
    else out[q.id] = inputs[0].value;
  }
  return out;
};

const verdict = (correct: boolean, answered: boolean) =>
  el("p", { class: `verdict ${correct ? "right" : "wrong"}` }, el("span", { "aria-hidden": "true" }, correct ? "✓ " : "✗ "), correct ? "Correct" : answered ? "Incorrect" : "Not answered");

const showFeedback = (q: Question, correct: boolean, answered: boolean) => {
  const set = document.getElementById(`q-${q.id}`)!;
  set.querySelector("legend")!.after(verdict(correct, answered));
  if (q.type === "single" || q.type === "multiple") {
    const rows = set.querySelectorAll<HTMLElement>(".option");
    rows.forEach((row) => {
      const input = row.querySelector("input")!;
      const o = q.options[Number(input.value)];
      row.classList.add(o.correct ? "key" : "distractor");
      const label = `${input.checked ? "Your choice: " : ""}${o.correct ? "right answer. " : "not this one. "}`;
      row.append(el("div", { class: "why" }, el("strong", {}, label[0].toUpperCase() + label.slice(1)), ...rich(o.why), ...sourceLinks(o.sources)));
    });
  } else {
    const answer = q.type === "number" ? `${q.answer}${q.unit ? ` ${q.unit}` : ""}` : q.accept[0];
    set.append(el("div", { class: "why" }, el("strong", {}, "Answer: ", ...rich(answer), ". "), ...rich(q.why), ...sourceLinks(q.sources)));
  }
};

const copy = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = "Results copied. Paste them into your chat with Claude.";
  } catch { // no clipboard (some browsers block it for local files): show the text to copy by hand
    const box = el("textarea", { readonly: "", rows: String(text.split("\n").length), "aria-label": "Results to copy" }) as HTMLTextAreaElement;
    box.value = text;
    result.append(box);
    box.select();
    status.textContent = "Select the text and copy it.";
  }
};

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const given = answers();
  const marked = mark(quiz, given);
  const missing = order.map(({ q }, n) => (marked.questions.find((m) => m.id === q.id)!.answered ? 0 : n + 1)).filter(Boolean);
  if (missing.length && !warned) {
    warned = true;
    status.textContent = `Question${missing.length > 1 ? "s" : ""} ${missing.join(", ")} ${missing.length > 1 ? "aren't" : "isn't"} answered. Press Submit again to mark anyway.`;
    return;
  }
  form.querySelectorAll("input, button").forEach((i) => ((i as HTMLInputElement).disabled = true));
  for (const { q } of order) {
    const m = marked.questions.find((x) => x.id === q.id)!;
    showFeedback(q, m.correct, m.answered);
  }
  const below = marked.objectives.filter((s) => !s.mastered);
  result.replaceChildren(
    el("h2", { tabindex: "-1", id: "result-heading" }, `Your score: ${marked.score} out of ${marked.total}`),
    el("ul", {}, ...marked.objectives.map((s, i) => {
      const o = quiz.objectives[i];
      const item = el("li", { class: s.mastered ? "right" : "wrong" }, ...rich(o.text), `: ${s.right} of ${s.total}`);
      if (!s.mastered) {
        item.append(` (below ${MASTERY * 100}%)`);
        if (o.revisit?.length) {
          const back = el("span", { class: "revisit" }, " Go back to: ");
          o.revisit.forEach((r, n) => back.append(...(n ? [", "] : []), el("a", { href: r.href }, r.label)));
          item.append(back);
        }
      }
      return item;
    })),
    el("p", {}, below.length
      ? `Go back over the objectives below ${MASTERY * 100}%, then retry. Retrying tomorrow helps more than retrying now.`
      : "Well done. Retry in a few days to keep it: spaced practice makes it stick."),
    el("div", { class: "actions" }, el("button", { type: "button", id: "retry" }, "Retry"), el("button", { type: "button", id: "copy" }, "Copy results")),
  );
  result.hidden = false;
  // A pass marks the quiz done in the course's progress (pages.md); a lower score never un-marks an earlier pass.
  if (passed(marked)) (document as Document & { vlaDone?: () => void }).vlaDone?.();
  document.getElementById("retry")!.addEventListener("click", () => { render(true); form.querySelector("input")?.focus(); });
  document.getElementById("copy")!.addEventListener("click", () => {
    // In a course, the module's flags go along (pages.md, "flags").
    const flags = (document as Document & { vlaFlags?: () => string }).vlaFlags?.();
    copy(summary(quiz, marked) + (flags ? `\n\n${flags}` : ""));
  });
  status.textContent = `Marked: ${marked.score} out of ${marked.total}.`;
  result.querySelector("h2")!.focus();
});

render(false);
