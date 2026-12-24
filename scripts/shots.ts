// Takes the Setup page's screenshots (curriculum rule 21): opens each picture's public web page, finds the link or
// button by its text, draws a box around it and saves the page as a visitor sees it. A page that no longer has that
// text is an error, never a box in the wrong place. Uses the headless Chrome that renders the videos.
// Usage: node scripts/shots.ts <course.json>   → <course>/setup/<key>-<date>.png; the page uses each picture's newest
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { setupSteps } from "../renderer/src/course.ts";
import type { Course, Guide, SetupStep } from "../renderer/src/course.ts";
import { readJson } from "./page.ts";
import { check } from "./validate-course.ts";

type Picture = NonNullable<SetupStep["picture"]>;
type Wanted = { os: Guide["os"]; p: Picture };
export type Shots = Map<string, { date: string; file: string; src: string }>;
// Named by what it shows, so changing the page, the button or the box never leaves an old picture in place.
export const shotKey = (os: Guide["os"], p: Picture) => createHash("sha256").update(JSON.stringify([os, p.url, p.click, p.image])).digest("hex").slice(0, 12);
const pictures = (course: Course): Wanted[] => [...new Map((course.setup ?? []).flatMap((t) => t.guides)
  .flatMap((g) => setupSteps(g).flatMap((s) => (s.picture ? [{ os: g.os, p: s.picture }] : []))).map((w) => [shotKey(w.os, w.p), w])).values()];
const filesOf = (dir: string, key: string) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.startsWith(`${key}-`) && f.endsWith(".png")).sort() : []);

export const readShots = (root: string, course: Course): { shots: Shots; missing: Picture[] } => {
  const shots: Shots = new Map();
  const missing = pictures(course).filter(({ os, p }) => {
    const key = shotKey(os, p);
    const file = filesOf(join(root, "setup"), key).at(-1);
    if (file) shots.set(key, { date: file.slice(key.length + 1, -4), file: `setup/${file}`, src: `data:image/png;base64,${readFileSync(join(root, "setup", file)).toString("base64")}` });
    return !file;
  });
  return { shots, missing: missing.map((w) => w.p) };
};

// A tall window, so what to click is in view without scrolling past the site's own top bar; the picture then stops
// below it, at `LEAST` or more.
const VIEW = { width: 1280, height: 1400 };
const LEAST = 800;
// Download pages offer each visitor their own system's file, so ask as that system's browser would.
const AGENT = {
  windows: { userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36", platform: "Win32" },
  mac: { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36", platform: "MacIntel" },
  linux: { userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36", platform: "Linux x86_64" },
} as const;
// Runs in the page; returns what to capture. The text must match exactly one thing on screen, so the box can't land on
// a look-alike.
const MARK = (p: Picture) => `(async () => {
  const click = ${JSON.stringify(p.click)}, image = ${JSON.stringify(p.image ?? null)};
  const text = (e) => (e.innerText ?? "").trim().replace(/\\s+/g, " ");
  const match = image ? (e) => new URL(e.src).pathname.endsWith("/" + image.file)
    : click.endsWith("…") ? (e) => text(e).startsWith(click.slice(0, -1)) : (e) => text(e) === click;
  // Let the page settle first: some swap in the visitor's own download button, or a banner, after loading.
  for (let i = 0; i < 60 && document.readyState !== "complete"; i++) await new Promise((r) => setTimeout(r, 250));
  await new Promise((r) => setTimeout(r, 3000));
  let found = [];
  for (let i = 0; i < 20 && !found.length; i++) {
    found = [...document.querySelectorAll(image ? "img[src]" : "a,button,[role=button]")].filter((e) => e.checkVisibility() && match(e));
    if (!found.length) await new Promise((r) => setTimeout(r, 250));
  }
  if (found.length !== 1) return { found: found.length };
  const [e] = found;
  await document.fonts.ready;
  const draw = (x, y, w, h) => {
    const d = document.createElement("div");
    d.style.cssText = "all:initial;position:fixed;box-sizing:border-box;z-index:2147483647;border:5px solid #d92d20;border-radius:8px;left:" + x + "px;top:" + y + "px;width:" + w + "px;height:" + h + "px";
    document.documentElement.append(d);
  };
  if (image) {
    e.loading = "eager"; await e.decode();
    const w = e.naturalWidth, h = e.naturalHeight, only = document.createElement("img");
    only.src = e.src; await only.decode();
    only.style.cssText = "all:initial;position:fixed;left:0;top:0;width:" + w + "px;height:" + h + "px;z-index:2147483646;background:#fff";
    document.documentElement.append(only);
    draw(...image.box);
    return { found: 1, width: w, height: h };
  }
  if (e.getBoundingClientRect().bottom > innerHeight - 100) e.scrollIntoView({ block: "center", behavior: "instant" });
  const b = e.getBoundingClientRect();
  // Cookie and donation banners would cover the page: hide them, and answer none. The site's own top bar stays.
  for (const x of document.querySelectorAll("body *")) {
    if (x.contains(e) || !["fixed", "sticky"].includes(getComputedStyle(x).position)) continue;
    const r = x.getBoundingClientRect(), over = r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top;
    if (over || r.top > b.bottom || (getComputedStyle(x).position === "fixed" && r.bottom > 160)) x.style.setProperty("display", "none", "important");
  }
  draw(b.x - 10, b.y - 10, b.width + 20, b.height + 20);
  return { found: 1, width: innerWidth, height: Math.min(innerHeight, Math.max(${LEAST}, Math.round(b.bottom) + 150)) };
})()`;

// One picture in its own tab, over Chrome's DevTools protocol (Node has fetch and WebSocket built in).
const take = async (port: string, { os, p }: Wanted): Promise<Buffer> => {
  const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json() as { webSocketDebuggerUrl: string };
  const socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((ok, no) => { socket.onopen = ok; socket.onerror = () => no(new Error("couldn't reach the browser")); });
  let n = 0;
  const waiting = new Map<number, (m: any) => void>();
  socket.onmessage = (e) => { const m = JSON.parse(String(e.data)); waiting.get(m.id)?.(m); };
  const send = (method: string, params: object = {}) => new Promise<any>((ok, no) => {
    const late = setTimeout(() => no(new Error(`${method} took too long`)), 40_000);
    waiting.set(++n, (m) => { clearTimeout(late); if (m.error) no(new Error(m.error.message)); else ok(m.result); });
    socket.send(JSON.stringify({ id: n, method, params }));
  });
  try {
    await send("Emulation.setDeviceMetricsOverride", { ...VIEW, deviceScaleFactor: p.image ? 1 : 1.5, mobile: false });
    await send("Emulation.setUserAgentOverride", AGENT[os]);
    await send("Emulation.setScrollbarsHidden", { hidden: true });
    const { errorText } = await send("Page.navigate", { url: p.url });
    if (errorText) throw new Error(errorText);
    const { result } = await send("Runtime.evaluate", { expression: MARK(p), awaitPromise: true, returnByValue: true });
    const at = result.value as { found: number; width: number; height: number } | undefined;
    if (at?.found !== 1) throw new Error(`${at?.found ?? "no"} ${p.image ? `pictures are called "${p.image.file}"` : `links or buttons say "${p.click}"`}; look at the page and update the step`);
    const { data } = await send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: at.width, height: at.height, scale: 1 } });
    return Buffer.from(data, "base64");
  } finally { socket.close(); }
};

if (import.meta.main) {
  const path = process.argv[2];
  const input = readJson(path, "Usage: node scripts/shots.ts <path/to/course.json>");
  const invalid = check(input);
  if (invalid.length) { console.error(invalid.join("\n")); process.exit(1); }
  const wanted = pictures(input as Course);
  if (!wanted.length) { console.log("No pictures in `setup`."); process.exit(0); }
  const dir = join(dirname(path!), "setup");
  mkdirSync(dir, { recursive: true });
  const { ensureBrowser } = await import("@remotion/renderer"); // slow to load, and module.ts imports this file too
  const status = await ensureBrowser();
  if (!("path" in status)) throw new Error("No headless Chrome: run npx remotion browser ensure");
  const profile = mkdtempSync(join(tmpdir(), "vla-shots-"));
  const chrome = spawn(status.path, ["--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  try {
    const port = await new Promise<string>((ok, no) => {
      let log = "";
      chrome.stderr.on("data", (d) => { log += d; const m = log.match(/ws:\/\/[^:]+:(\d+)/); if (m) ok(m[1]); });
      chrome.on("exit", () => no(new Error(`Chrome didn't start: ${log}`)));
    });
    const date = new Date().toISOString().slice(0, 10);
    await Promise.all(wanted.map(async (w) => {
      const { p } = w;
      const key = shotKey(w.os, p);
      try {
        const png = await take(port, w).catch(() => take(port, w)); // once more, for a slow connection
        writeFileSync(join(dir, `${key}-${date}.png`), png);
        console.log(`ok      ${p.click}`);
      } catch (e) {
        console.error(`FAILED  ${p.click} (${p.url}): ${(e as Error).message}`);
        process.exitCode = 1;
      }
    }));
  } finally {
    const gone = new Promise((r) => chrome.on("exit", r));
    chrome.kill();
    await gone;
    rmSync(profile, { recursive: true, force: true });
  }
}
