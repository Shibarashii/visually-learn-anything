// Just enough syntax tinting for short teaching snippets, without a highlighter dependency.
// ponytail: language-agnostic regex, so `#` always starts a comment (wrong for CSS colours, C preprocessor,
// JS private fields) and there are no multi-line strings or comments. Swap in a real highlighter if that matters.
// Pages pass a language (claude/specs/code-frames.md), which fixes the first of these; videos don't yet.
import type { Lang } from "./code.ts";

export type Token = { text: string; kind: "plain" | "keyword" | "string" | "number" | "comment" | "key" };

const KEYWORDS = [
  "async", "await", "break", "case", "class", "const", "continue", "def", "elif", "else", "export", "false",
  "False", "fn", "for", "from", "func", "function", "if", "import", "in", "let", "new", "None", "null", "of",
  "pub", "return", "self", "struct", "this", "true", "True", "try", "except", "catch", "type", "var", "while", "with",
];
// Order matters: comments and strings win over anything that appears inside them.
const TOKEN = new RegExp(
  [
    String.raw`(\/\/.*|#.*)`,
    String.raw`("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|` + "`(?:\\\\.|[^`\\\\])*`)",
    String.raw`\b(\d+(?:\.\d+)?)\b`,
    String.raw`\b(${KEYWORDS.join("|")})\b`,
  ].join("|"),
  "g",
);
const KINDS = ["comment", "string", "number", "keyword", "key"] as const;

// With a language, the text may be a whole block, so strings and comments can run over several lines.
// ponytail: a nested template literal, a quote inside a JavaScript regex and a YAML `|` block still confuse it; swap
// in a real highlighter if they come up.
const DOUBLE = String.raw`"(?:\\.|[^"\\\n])*"`;
const SINGLE = String.raw`'(?:\\.|[^'\\\n])*'`;
const TRIPLE = String.raw`"""[^]*?(?:"""|$(?![^]))|'''[^]*?(?:'''|$(?![^]))`; // one that never closes runs to the end
const BACKTICK = "`(?:\\\\.|[^`\\\\])*`";
const HASH = String.raw`#.*`;
const LOOSE_HASH = String.raw`(?<!\S)#.*`; // YAML and Dockerfiles: `a#b` is one word
const SLASHES = String.raw`\/\/.*|\/\*[^]*?(?:\*\/|$(?![^]))`;
const NUMBER = String.raw`\b(?:0[xXbBoO][\da-fA-F_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?)(?:[jn]|[iuf](?:8|16|32|64|128|size))?\b`;
const VALUE = String.raw`(?<![^\s\[,])-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?(?![^\s\],])`; // a whole value: not the 22 in `node:22`
const NEVER = "(?!)";
const words = (list: string) => String.raw`(?<![.\w$])(?:${list.trim().split(/\s+/).join("|")})(?![\w$])`;
const JS = "async await break case catch class const continue default delete do else export extends false finally for function if import in instanceof let new null return static super switch this throw true try typeof undefined var void while yield";
// Words that are also ordinary names (`{ type: "text", from }`): keywords only where the next thing fits.
const JS_SOFT = String.raw`(?<![.\w$])(?:from(?=\s*["'])|(?:as|of)(?=\s+[\w$\[{("'\`]))`;
const TS_SOFT = String.raw`${JS_SOFT}|(?<![.\w$])(?:type|readonly|satisfies)(?=\s+[\w$\[{])`;

// The same five groups for every language, in KINDS' order.
type Rules = { comment: string; string: string; number: string; keyword: string; key?: string };
const RULES: Record<Lang, Rules> = {
  python: { comment: HASH, string: `${TRIPLE}|${DOUBLE}|${SINGLE}`, number: NUMBER, keyword: words("and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return self True try while with yield") },
  javascript: { comment: SLASHES, string: `${DOUBLE}|${SINGLE}|${BACKTICK}`, number: NUMBER, keyword: `${words(JS)}|${JS_SOFT}` },
  typescript: { comment: SLASHES, string: `${DOUBLE}|${SINGLE}|${BACKTICK}`, number: NUMBER, keyword: `${words(`${JS} enum implements interface private public`)}|${TS_SOFT}` },
  json: { comment: NEVER, string: String.raw`${DOUBLE}(?!\s*:)`, number: String.raw`-?${NUMBER}`, keyword: words("true false null"), key: String.raw`${DOUBLE}(?=\s*:)` },
  // A quote inside a word ("don't") doesn't start a string.
  yaml: { comment: LOOSE_HASH, string: String.raw`(?<!\w)(?:${DOUBLE}|${SINGLE})(?!\s*:(?:\s|$))`, number: VALUE, keyword: String.raw`(?<=[:\-]\s+)(?:true|false|null)(?=\s*(?:#|$))`, key: String.raw`(?<=^\s*(?:-\s+)*)(?:${DOUBLE}|${SINGLE}|[\w./-]+)(?=\s*:(?:\s|$))` },
  dockerfile: { comment: LOOSE_HASH, string: String.raw`(?<!\w)(?:${DOUBLE}|${SINGLE})`, number: VALUE, keyword: String.raw`(?<=^\s*)(?:ADD|ARG|CMD|COPY|ENTRYPOINT|ENV|EXPOSE|FROM|HEALTHCHECK|LABEL|ONBUILD|RUN|SHELL|STOPSIGNAL|USER|VOLUME|WORKDIR)(?=\s)|(?<=^\s*FROM\s.*\s)AS(?=\s)` },
  go: { comment: SLASHES, string: `${DOUBLE}|\`[^\`]*\`|${SINGLE}`, number: NUMBER, keyword: words("break case chan const continue default defer else fallthrough false for func go goto if import interface map nil package range return select struct switch true type var") },
  // Only a single character between single quotes: `'a` alone is a lifetime.
  rust: { comment: SLASHES, string: String.raw`${DOUBLE}|'(?:\\.|[^'\\])'`, number: NUMBER, keyword: words("as async await break const continue crate else enum false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while") },
};
const compiled = new Map<Lang, RegExp>();
const patternFor = (lang: Lang) => {
  if (!compiled.has(lang)) {
    const r = RULES[lang];
    compiled.set(lang, new RegExp([r.comment, r.string, r.number, r.keyword, r.key ?? NEVER].map((g) => `(${g})`).join("|"), "gm"));
  }
  return compiled.get(lang)!;
};

// One line, or a whole block when there's a language.
export const tokenize = (line: string, lang?: Lang): Token[] => {
  const tokens: Token[] = [];
  let at = 0;
  for (const match of line.matchAll(lang ? patternFor(lang) : TOKEN)) {
    if (match.index > at) tokens.push({ text: line.slice(at, match.index), kind: "plain" });
    tokens.push({ text: match[0], kind: KINDS[match.slice(1).findIndex((group) => group !== undefined)] });
    at = match.index + match[0].length;
  }
  if (at < line.length) tokens.push({ text: line.slice(at), kind: "plain" });
  return tokens;
};

// A whole block's tokens, line by line; a string or comment over several lines is split at each.
export const tokenLines = (code: string, lang?: Lang): Token[][] => {
  const lines: Token[][] = [[]];
  for (const t of tokenize(code, lang)) {
    t.text.split("\n").forEach((text, i) => {
      if (i) lines.push([]);
      if (text) lines.at(-1)!.push({ ...t, text });
    });
  }
  return lines;
};

// A drawing's text box: coloured only when its language is known, never by guessing (T80).
export const panelTokens = (text: string, lang?: Lang): Token[][] =>
  lang ? tokenLines(text, lang) : text.split("\n").map((line) => [{ text: line, kind: "plain" }]);
