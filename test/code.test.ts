// Code frames on pages (claude/specs/code-frames.md): languages, terminals, markup and the validators' shared check.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { entryLines, frameErrors, langOf, terminalLines, type Lang } from "../renderer/src/code.ts";
import { tokenLines, tokenize } from "../renderer/src/syntax.ts";
import { plainCode } from "../scripts/module.ts";
import { CODE_CSS, codeBlock } from "../scripts/page.ts";
import { check as checkReading } from "../scripts/validate-reading.ts";

const kinds = (line: string, lang?: Lang) => {
  const tokens = tokenize(line, lang);
  assert.equal(tokens.map((t) => t.text).join(""), line, "every character is kept");
  return tokens.filter((t) => t.kind !== "plain").map((t) => `${t.kind}:${t.text}`);
};

test("each language colours its own words, names and comments", () => {
  assert.deepEqual(kinds("def f(x): return x.type + 60  # why", "python"), ["keyword:def", "keyword:return", "number:60", "comment:# why"]);
  assert.deepEqual(kinds("const a = this.#b; // `x`", "javascript"), ["keyword:const", "keyword:this", "comment:// `x`"]);
  assert.deepEqual(kinds("interface A { b: 'c' } /* d */", "typescript"), ["keyword:interface", "string:'c'", "comment:/* d */"]);
  assert.deepEqual(kinds('{ "url": "https://a.b/#c", "n": -1.5, "ok": true }', "json"), ["key:\"url\"", "string:\"https://a.b/#c\"", "key:\"n\"", "number:-1.5", "key:\"ok\"", "keyword:true"]);
  assert.deepEqual(kinds("  - image: myapp:1.4 # pinned", "yaml"), ["key:image", "comment:# pinned"]);
  assert.deepEqual(kinds("replicas: 3", "yaml"), ["key:replicas", "number:3"]);
  assert.deepEqual(kinds("note: don't stop, it's https://a.b#c", "yaml"), ["key:note"]);
  assert.deepEqual(kinds('- "8080:3000"', "yaml"), ["string:\"8080:3000\""]);
  assert.deepEqual(kinds("FROM node:22 AS build", "dockerfile"), ["keyword:FROM", "keyword:AS"]);
  assert.deepEqual(kinds('CMD ["node", "server.js"]', "dockerfile"), ["keyword:CMD", "string:\"node\"", "string:\"server.js\""]);
  assert.deepEqual(kinds("func f() string { return `a` }", "go"), ["keyword:func", "keyword:return", "string:`a`"]);
  assert.deepEqual(kinds("fn f<'a>(x: &'a str, y: &'a str) { let c = 'z'; }", "rust"), ["keyword:fn", "keyword:let", "string:'z'"]);
});

test("strings and comments over several lines are one colour, and code goes on after them", () => {
  const doc = '"""Answer from the notes, and don\'t guess\n    if nothing is there.\n    """';
  assert.deepEqual(kinds(`def ask(q):\n    ${doc}\n    return q`, "python"), ["keyword:def", `string:${doc}`, "keyword:return"]);
  assert.deepEqual(kinds('"""never closed\nif x', "python"), ['string:"""never closed\nif x']);
  assert.deepEqual(kinds("a = 'open\nif b: pass", "python"), ["keyword:if", "keyword:pass"], "a plain quote ends with its line");
  assert.deepEqual(kinds("/* if\n * for */\nconst a = `if\nfor`;", "typescript"), ["comment:/* if\n * for */", "keyword:const", "string:`if\nfor`"]);
  assert.deepEqual(kinds("a: 1\nb: true\n# c\nd: x", "yaml"), ["key:a", "number:1", "key:b", "keyword:true", "comment:# c", "key:d"]);
  assert.deepEqual(kinds("FROM a AS b\nRUN x", "dockerfile"), ["keyword:FROM", "keyword:AS", "keyword:RUN"]);
  const html = codeBlock('x = """if\n\nfor"""', { file: "a.py", line: 1 });
  assert.equal(copied(html), 'x = """if\n\nfor"""');
  assert.match(html, /<span class="ln" data-n="3"><\/span><span class="tk-string">for&quot;&quot;&quot;<\/span>/);
});

test("names that look like keywords aren't, and whole numbers are coloured", () => {
  assert.deepEqual(kinds('send({ type: "a", from: m.from, of: 3, as }); const type = from;', "typescript"), ['string:"a"', "number:3", "keyword:const"]);
  assert.deepEqual(kinds('import type { A as B } from "a"; for (const x of y) {}', "typescript"), ["keyword:import", "keyword:type", "keyword:as", "keyword:from", 'string:"a"', "keyword:for", "keyword:const", "keyword:of"]);
  assert.deepEqual(kinds("a = 1e-5 + 0xFF + 3j + 1_000.5", "python"), ["number:1e-5", "number:0xFF", "number:3j", "number:1_000.5"]);
  assert.deepEqual(kinds('{"n": -1.5e10}', "json"), ['key:"n"', "number:-1.5e10"]);
  assert.deepEqual(kinds("let n = 5u32; 0..10", "rust"), ["keyword:let", "number:5u32", "number:0", "number:10"]);
});

test("a file's name gives its language; an unknown one gives none", () => {
  assert.equal(langOf({ file: "src/limiter.py" }), "python");
  assert.equal(langOf({ file: "Dockerfile" }), "dockerfile");
  assert.equal(langOf({ file: "Dockerfile.dev" }), "dockerfile");
  assert.equal(langOf({ file: "dockerfile.py" }), "python");
  assert.equal(langOf({ file: "dockerfiles.txt" }), undefined);
  assert.equal(langOf({ file: "web.yml" }), "yaml");
  assert.equal(langOf({ file: "notes.txt" }), undefined);
  assert.equal(langOf({ file: "x.constructor" }), undefined);
  assert.equal(langOf({}), undefined);
});

test("a terminal tells commands from output", () => {
  assert.deepEqual(terminalLines("$ ls \\\n  -a\nfile.txt").map((l) => [l.kind, l.text]), [["command", "ls \\"], ["more", "  -a"], ["output", "file.txt"]]);
  assert.deepEqual(terminalLines("# build it\ndocker build .\n\ndocker push x").map((l) => l.kind), ["comment", "command", "output", "command"]);
});

// What copying gives: the code element's text, since the `$` and line numbers are CSS.
const copied = (html: string) => html.match(/<code>([^]*)<\/code>/)![1].replace(/<[^>]*>/g, "").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&amp;", "&");

test("frames: copying gives only the code, and everything is escaped", () => {
  const code = 'if a < b:\n    print("<script>&amp;")\n\nx = 1';
  for (const frame of [{}, { file: "a.py" }, { file: "a.py", line: 98 }, { file: "a.txt" }, { lang: "python" as const }]) {
    const html = codeBlock(code, frame);
    assert.equal(copied(html), code);
    assert.doesNotMatch(html, /<script/);
  }
  assert.equal(copied(codeBlock("$ echo hi\nhi", { terminal: true })), "echo hi\nhi");
});

test("frames: each look has its caption, and no field means today's box", () => {
  const prompt = "Reply for the customer in one line, from the notes";
  assert.equal(codeBlock(prompt), `<pre><code>${prompt}</code></pre>`);
  assert.match(codeBlock("x", { file: "<a>.py" }), /<figcaption><span><svg[^]*<\/svg>&lt;a&gt;\.py<\/span>/);
  assert.match(codeBlock("{}", { lang: "json" }), /<\/svg>JSON<\/span>/);
  assert.match(codeBlock("ls", { terminal: true }), /<\/svg>Terminal<\/span>[^]*<span class="cmd">ls<\/span>/);
  assert.deepEqual([...codeBlock("a\nb\nc", { file: "a.py", line: 9 }).matchAll(/data-n="([^"]*)"/g)].map((m) => m[1]), [" 9", "10", "11"]);
  assert.doesNotMatch(codeBlock("a", { file: "a.py" }), /data-n/);
});

test("validator: one look per block, and each field makes sense", () => {
  const one = (b: Parameters<typeof frameErrors>[1], says: string) => assert.match(frameErrors("x", b).join("\n"), new RegExp(`^\\[code\\] x: .*${says}`));
  one({ code: "a", file: "a.py", terminal: true }, "at most one");
  one({ code: "a", lang: "json", line: 3 }, "needs a `file`");
  one({ file: "a.py" }, "needs `code`");
  one({ code: "# only a comment", terminal: true }, "at least one command");
  assert.deepEqual(frameErrors("x", { code: "a", file: "a.py", line: 3 }), []);
  assert.deepEqual(frameErrors("x", { code: "a" }), []);

  const reading = JSON.parse(readFileSync("examples/rag/reading.json", "utf8"));
  const block = reading.sections.flatMap((s: any) => s.blocks).find((b: any) => "code" in b);
  Object.assign(block, { file: "a.py", terminal: true });
  assert.ok(checkReading(reading, "examples/rag").some((e) => e.startsWith("[code]")));
  delete block.terminal;
  assert.deepEqual(checkReading(reading, "examples/rag"), []);
  block.line = 0;
  assert.ok(checkReading(reading, "examples/rag").some((e) => e.startsWith("[schema]")));
});

test("module.ts check notes code blocks with no look, and only those", () => {
  const notes = plainCode({ project: { run: { code: "python3 demo.py", answer: "3" } }, steps: [{ solution: { code: "a = 1\nb" } }, { solution: { code: "x", file: "a.py" } }], sections: [{ blocks: [{ code: "ls", terminal: true }] }] });
  assert.equal(notes.length, 1);
  assert.match(notes[0], /^\[plain-code\] "a = 1" has no/);
});

test("printing from dark mode gives black on white, line numbers and plain boxes included", () => {
  assert.match(CODE_CSS, /@media print\{pre,code,[^{]*figure\.code ::before\{color:#000!important;background:#fff!important\}/);
});

test("a terminal entry: `$ ` lines are commands, and with none it's all output (T76)", () => {
  assert.deepEqual(entryLines("$ docker ps\nIMAGE"), [{ kind: "command", text: "docker ps" }, { kind: "output", text: "IMAGE" }]);
  assert.deepEqual(entryLines("$ docker run \\\n  nginx\nc122").map((l) => l.kind), ["command", "more", "output"]);
  assert.deepEqual(entryLines("  -d \\\n  nginx\nc122", true).map((l) => l.kind), ["more", "more", "output"], "the entry before it ended mid-command (T78)");
  assert.deepEqual(entryLines("Hello\n# not a comment").map((l) => l.kind), ["output", "output"]);
});

test("tokenLines: joins back to the code, and splits a comment that runs over lines (T76)", () => {
  const code = "/* a\nb */\n\nconst x = 1";
  const lines = tokenLines(code, "javascript");
  assert.equal(lines.map((l) => l.map((t) => t.text).join("")).join("\n"), code);
  assert.deepEqual([lines[0][0].kind, lines[1][0].kind], ["comment", "comment"]);
});
