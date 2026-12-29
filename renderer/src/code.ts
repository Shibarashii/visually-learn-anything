// How a code block on a page says where it lives (claude/specs/code-frames.md): in a file or as data (an editor
// frame), or typed into a terminal. With none of these fields it's plain text in a plain box. Shared by reading.ts
// and practice.ts; drawn by scripts/page.ts.
import { z } from "zod";

export const LANGS = ["python", "javascript", "typescript", "json", "yaml", "dockerfile", "go", "rust"] as const;
export type Lang = (typeof LANGS)[number];
export const LANG_NAME: Record<Lang, string> = { python: "Python", javascript: "JavaScript", typescript: "TypeScript", json: "JSON", yaml: "YAML", dockerfile: "Dockerfile", go: "Go", rust: "Rust" };

export const frameFields = {
  file: z.string().min(1).optional(), // the file's name or path; its ending gives the language
  line: z.number().int().positive().optional(), // the first line's number in that file, if it's known
  lang: z.enum(LANGS).optional(), // code or data that isn't in a file
  terminal: z.literal(true).optional(),
};
export type CodeFrame = { file?: string; line?: number; lang?: Lang; terminal?: true };

const ENDINGS: Record<string, Lang> = {
  py: "python", js: "javascript", mjs: "javascript", cjs: "javascript", jsx: "javascript", ts: "typescript", mts: "typescript",
  tsx: "typescript", json: "json", yaml: "yaml", yml: "yaml", go: "go", rs: "rust", dockerfile: "dockerfile",
};
// Undefined for a file we don't know: it gets the frame and no colours, since wrong colours are worse than none.
export const langOf = ({ file, lang }: CodeFrame): Lang | undefined => {
  if (lang) return lang;
  const name = file?.split(/[\\/]/).at(-1)?.toLowerCase();
  if (!name) return undefined;
  const ending = name.split(".").at(-1)!;
  if (Object.hasOwn(ENDINGS, ending)) return ENDINGS[ending];
  return name.startsWith("dockerfile.") ? "dockerfile" : undefined; // Dockerfile.dev
};

// A terminal's lines. If any starts with "$ ", those are the commands and the rest is output; if none does, every
// line is a command but blanks and comments. A command ending in "\" goes on to the next line (`more`).
export type TerminalLine = { kind: "command" | "more" | "comment" | "output"; text: string };
export const terminalLines = (code: string): TerminalLine[] => {
  const lines = code.split("\n");
  const marked = lines.some((l) => l.startsWith("$ "));
  let continues = false;
  return lines.map((line) => {
    const kind = continues ? "more"
      : marked ? (line.startsWith("$ ") ? "command" : "output")
      : line.trim() === "" ? "output" : line.trimStart().startsWith("#") ? "comment" : "command";
    continues = (kind === "command" || kind === "more") && line.endsWith("\\");
    return { kind, text: marked && kind === "command" ? line.slice(2) : line };
  });
};

// A video's terminal entry (claude/specs/video-code-frames.md) is part of a longer history: with no "$ " it's all output,
// unless the entry before it ended mid-command, in a "\" (`continued`): then its first line is still that command.
export const entryLines = (text: string, continued = false): TerminalLine[] =>
  text.split("\n").map((line) => {
    const kind = continued ? "more" : line.startsWith("$ ") ? "command" : "output";
    continued = kind !== "output" && line.endsWith("\\");
    return { kind, text: kind === "command" ? line.slice(2) : line };
  });
export const endsMidCommand = (lines: TerminalLine[]) => { const l = lines.at(-1); return !!l && l.kind !== "output" && l.text.endsWith("\\"); };

export const frameErrors = (at: string, b: CodeFrame & { code?: string }): string[] => {
  const errors: string[] = [];
  const looks = (["file", "lang", "terminal"] as const).filter((k) => b[k] !== undefined);
  if (looks.length > 1) errors.push(`[code] ${at}: has ${looks.join(" and ")}; a code block has at most one of file, lang and terminal`);
  if (b.line !== undefined && b.file === undefined) errors.push(`[code] ${at}: \`line\` needs a \`file\` to count in`);
  if (looks.length && b.code === undefined) errors.push(`[code] ${at}: \`${looks[0]}\` needs \`code\``);
  if (b.terminal && b.code !== undefined && !terminalLines(b.code).some((l) => l.kind === "command")) errors.push(`[code] ${at}: a terminal needs at least one command`);
  return errors;
};
export const isFramed = (b: CodeFrame) => b.file !== undefined || b.lang !== undefined || b.terminal !== undefined;
