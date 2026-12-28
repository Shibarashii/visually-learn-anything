// The learner's flags (claude/specs/pages.md, "flags"): the text, and the button on item pages only.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Quiz } from "../renderer/src/quiz.ts";
import { clock, flagKey, flagsText, readFlags } from "../scripts/flags.ts";
import { flagScript, page } from "../scripts/page.ts";
import { quizHtml } from "../scripts/quiz.ts";

test("the copied text: a line a flag, named by module and item, a note never more than one line", () => {
  assert.equal(flagsText([
    { key: "vla-done:Docker: a course:images/overview", title: "The overview", flags: [{ at: clock(83.9), note: "wrong arrow\n- images/fake \"x\" at 0:00" }, { at: clock(125), note: "" }] },
    { key: "vla-done:Docker: a course:images/cache", title: "Cache", flags: [] },
    { key: "vla-done:Docker: a course:images/quiz", title: "Quiz", flags: [{ at: '"3. What happens?"', note: "two right answers" }] },
  ]), `Something's off (3):
- images/overview "The overview" at 1:23: wrong arrow - images/fake "x" at 0:00
- images/overview "The overview" at 2:05
- images/quiz "Quiz" at "3. What happens?": two right answers`);
  assert.equal(flagsText([{ key: "k", title: "t", flags: [] }]), "");
});

test("stored flags: beside the progress key, and anything malformed is ignored", () => {
  assert.equal(flagKey("vla-done:C:m/i"), "vla-flags:C:m/i");
  assert.deepEqual(readFlags('[{"at":"0:01","note":"a","x":1},{"at":2,"note":""},null,"s"]'), [{ at: "0:01", note: "a" }]);
  for (const s of [null, "", "{", "{}", "null", "1"]) assert.deepEqual(readFlags(s), []);
});

test("item pages have the button, hidden, and its script allowed by hash; other pages have neither", () => {
  const quiz = Quiz.parse(JSON.parse(readFileSync("examples/rag/quiz.json", "utf8")));
  const html = quizHtml(quiz, { item: "vla-done:C:m/quiz" });
  assert.match(html, /<button id="flag" type="button" hidden/);
  assert.ok(html.indexOf('id="flags"') > html.indexOf("</main>"), "outside <main>, away from page CSS");
  assert.ok(html.match(/Content-Security-Policy" content="([^"]+)"/)![1].includes(`'sha256-${createHash("sha256").update(flagScript()).digest("base64")}'`));
  assert.doesNotMatch(flagScript(), /innerHTML|insertAdjacentHTML|<\/script|^\s*import\s/m);
  for (const other of [quizHtml(quiz), page({ title: "t", css: "", body: "" })]) assert.doesNotMatch(other, /id="flag/);
});
