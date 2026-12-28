/// <reference lib="dom" />
// The "Something's off here" button and its dialog (claude/specs/pages.md, "flags"). scripts/page.ts inlines this file
// and flags.ts, types stripped and imports dropped. A note goes in as text, never as markup.
import { clock, flagKey, flagsText, oneLine, readFlags, type Flag, type Flagged } from "./flags.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const main = document.querySelector("main")!;
const open = $<HTMLButtonElement>("flag");
const dialog = $<HTMLDialogElement>("flags");
const note = $<HTMLTextAreaElement>("flag-note");
const video = document.querySelector("video");
const own = main.dataset.item!;
let store: Storage | undefined;
try { store = localStorage; store.length; } catch { store = undefined; }

// The module's items, from the sidebar; the final quiz has none, so only itself.
const links = [...document.querySelectorAll<HTMLElement>(".side a[data-done]")];
const items = links.length ? links.map((a) => ({ key: a.dataset.done!, title: a.querySelector(":scope > span:not(.tick)")!.textContent! }))
  : [{ key: own, title: document.querySelector("h1")!.textContent! }];
const flagged = (): Flagged[] => items.map((i) => ({ ...i, flags: readFlags(store!.getItem(flagKey(i.key))) }));
const save = (key: string, flags: Flag[]) => {
  try {
    if (flags.length) store!.setItem(flagKey(key), JSON.stringify(flags)); else store!.removeItem(flagKey(key));
    return true;
  } catch { return false; } // the store is full
};

// The last heading or question that starts in the window's upper half, or above it.
const place = () => {
  if (video) return clock(video.currentTime);
  const above = [...main.querySelectorAll("h1,h2,h3,legend")].filter((h) => h.getClientRects().length && h.getBoundingClientRect().top <= innerHeight / 2);
  const text = oneLine((above.at(-1) ?? main.querySelector("h1")!).textContent!);
  return `"${text.length > 80 ? `${text.slice(0, 79)}…` : text}"`;
};

const button = (text: string, label: string, onclick: () => void) => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = text;
  b.setAttribute("aria-label", label);
  b.onclick = onclick;
  return b;
};
const render = () => {
  const all = flagged();
  const n = all.reduce((sum, i) => sum + i.flags.length, 0);
  $("flag-count").textContent = n ? ` (${n})` : "";
  $("flag-list").hidden = !n;
  $("flag-copied").hidden = true;
  $("flag-list").querySelector("ul")!.replaceChildren(...all.flatMap(({ key, title, flags }) => flags.map((f, i) => {
    const li = document.createElement("li");
    const text = document.createElement("span");
    text.textContent = `${title}, ${f.at}${f.note ? `: ${f.note}` : ""}`;
    li.append(text, button("Delete", `Delete the flag on ${title}, ${f.at}`, () => {
      // Read again: another tab may have changed the list since it was drawn.
      const now = readFlags(store!.getItem(flagKey(key)));
      const at = now.findIndex((x) => x.at === f.at && x.note === f.note);
      save(key, now.filter((_, k) => k !== at));
      render();
      $("flag-said").textContent = "Flag deleted.";
      note.focus();
    }));
    return li;
  })));
};

if (store) {
  let at = "";
  let playing = false;
  open.hidden = false;
  render();
  // The quiz page adds this to its results.
  (document as Document & { vlaFlags?: () => string }).vlaFlags = () => flagsText(flagged());
  open.onclick = () => {
    at = place();
    playing = !!video && !video.paused && !video.ended;
    video?.pause();
    render();
    $("flag-at").textContent = video ? `At ${at} in this video.` : `At ${at}.`;
    $("flag-said").textContent = $("flag-saved").textContent = "";
    dialog.showModal();
  };
  dialog.querySelector("form")!.onsubmit = (e) => {
    e.preventDefault();
    if (!save(own, [...readFlags(store!.getItem(flagKey(own))), { at, note: oneLine(note.value) }])) {
      $("flag-said").textContent = "Your browser couldn't save this flag.";
      return;
    }
    note.value = "";
    render();
    dialog.close();
    $("flag-saved").textContent = `Flag saved at ${at}.`;
  };
  // Enter saves, so a flag stays two presses; Shift+Enter starts a new line, and an input method keeps its Enter.
  note.onkeydown = (e) => {
    if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
    e.preventDefault();
    note.form!.requestSubmit();
  };
  $("flag-close").onclick = () => dialog.close();
  dialog.onclose = () => { if (playing) video!.play().catch(() => {}); };
  $("flag-copy").onclick = async () => {
    const text = flagsText(flagged());
    try {
      await navigator.clipboard.writeText(text);
      $("flag-said").textContent = "Flags copied. Paste them into your chat with Claude.";
    } catch { // no clipboard: show the text to copy by hand
      const box = $<HTMLTextAreaElement>("flag-copied");
      box.value = text;
      box.hidden = false;
      box.select();
      $("flag-said").textContent = "Select the text and copy it.";
    }
  };
  addEventListener("storage", render);
  addEventListener("pageshow", (e) => { if (e.persisted) render(); });
}
