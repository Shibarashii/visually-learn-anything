// Just enough syntax tinting for short teaching snippets, without a highlighter dependency.
// ponytail: language-agnostic regex, so `#` always starts a comment (wrong for CSS colours, C preprocessor,
// JS private fields) and there are no multi-line strings or comments. Swap in a real highlighter if that matters.
export type Token = { text: string; kind: "plain" | "keyword" | "string" | "number" | "comment" };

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
const KINDS = ["comment", "string", "number", "keyword"] as const;

export const tokenize = (line: string): Token[] => {
  const tokens: Token[] = [];
  let at = 0;
  for (const match of line.matchAll(TOKEN)) {
    if (match.index > at) tokens.push({ text: line.slice(at, match.index), kind: "plain" });
    tokens.push({ text: match[0], kind: KINDS[match.slice(1).findIndex((group) => group !== undefined)] });
    at = match.index + match[0].length;
  }
  if (at < line.length) tokens.push({ text: line.slice(at), kind: "plain" });
  return tokens;
};
