// Several authors render review frames at once (T70). Remotion's CLI puts every run's geometry under one folder of the
// plugin, so this runs stills.ts twice at the same time with a stand-in for `npx remotion render`: it writes frames and
// geometry where the real one does, naming the storyboard it was given, once both runs have started.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";

const root = resolve(import.meta.dirname, "..");
const NPX = `#!/usr/bin/env node
const fs = require("node:fs"), path = require("node:path");
const args = process.argv.slice(2), flag = (n) => args.find((a) => a.startsWith("--" + n + "=")).split("=")[1];
const geometry = path.join("out", "Lesson", "geometry", process.env.REMOTION_GEOMETRY);
fs.mkdirSync(geometry, { recursive: true });
for (const f of flag("frames").split(",")) {
  fs.writeFileSync(path.join(args[3], f.padStart(4, "0") + ".png"), "");
  fs.writeFileSync(path.join(geometry, f + ".json"), flag("props"));
}
const started = process.env.STARTED;
fs.writeFileSync(path.join(started, String(process.pid)), "");
const end = Date.now() + 10000;
(function wait() { if (fs.readdirSync(started).length < 2 && Date.now() < end) setTimeout(wait, 20); })();
`;

test("two runs of stills.ts at once each get their own geometry, and leave none behind", async () => {
  const dir = mkdtempSync(join(tmpdir(), "vla-stills-test-"));
  try {
    const [bin, started] = [join(dir, "bin"), join(dir, "started")];
    mkdirSync(bin);
    mkdirSync(started);
    writeFileSync(join(bin, "npx"), NPX);
    chmodSync(join(bin, "npx"), 0o755);
    const env = { ...process.env, PATH: `${bin}${delimiter}${process.env.PATH}`, STARTED: started };
    const boards = ["one", "two"].map((name) => join(dir, `${name}.json`));
    for (const b of boards) copyFileSync(join(root, "examples", "hello", "storyboard.json"), b);
    const geometry = join(root, "out", "Lesson", "geometry");
    const before = existsSync(geometry) ? readdirSync(geometry) : [];
    await Promise.all(boards.map((b) => promisify(execFile)("node", [join(root, "scripts", "stills.ts"), b, `${b}.frames`], { env })));
    for (const b of boards) {
      const files = readdirSync(`${b}.frames`).filter((f) => f.endsWith(".json"));
      assert.ok(files.length > 2);
      for (const f of files) assert.equal(readFileSync(join(`${b}.frames`, f), "utf8"), b, `${f} came from the other run`);
    }
    assert.deepEqual(readdirSync(geometry).filter((f) => !before.includes(f)), [], "each run removes its own folder");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
