// The learner's flags as text (claude/specs/pages.md, "flags"). Used by every item page and the tests; it is inlined
// into the page with its types stripped: keep it free of runtime imports.
export type Flag = { at: string; note: string };
export type Flagged = { key: string; title: string; flags: Flag[] };

// An item's flags sit beside its progress mark: the same key with another prefix.
export const flagKey = (done: string) => done.replace(/^vla-done:/, "vla-flags:");
// 83.9 → "1:23"
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
export const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

// What's stored, which any page of the same origin could have written: keep only well-formed flags.
export const readFlags = (stored: string | null): Flag[] => {
  let list: unknown;
  try { list = JSON.parse(stored ?? "[]"); } catch { return []; }
  return Array.isArray(list) ? list.filter((f) => typeof f?.at === "string" && typeof f?.note === "string").map(({ at, note }) => ({ at, note })) : [];
};

// The text to paste into the chat, or "" with no flags. `key` is the item's progress key; its last part names the item.
export const flagsText = (items: Flagged[]) => {
  const lines = items.flatMap(({ key, title, flags }) => flags.map(({ at, note }) =>
    `- ${key.slice(key.lastIndexOf(":") + 1)} "${oneLine(title)}" at ${oneLine(at)}${oneLine(note) ? `: ${oneLine(note)}` : ""}`));
  return lines.length ? `Something's off (${lines.length}):\n${lines.join("\n")}` : "";
};
