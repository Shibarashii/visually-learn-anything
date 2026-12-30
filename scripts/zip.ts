// A practice's files as one zip to download (claude/specs/practice.md, "Get the files"). Node can compress but has no
// zip format, so this writes the few headers itself (PKWARE APPNOTE 6.3) rather than add a dependency.
// ponytail: no zip64, so 65,535 files and 4 GB at most; an exercise is a handful of small files.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { crc32, deflateRawSync } from "node:zlib";

const JUNK = new Set(["node_modules", "__pycache__", ".git", ".DS_Store"]); // what running an exercise leaves behind
const filesIn = (dir: string, under = ""): string[] => readdirSync(join(dir, under), { withFileTypes: true })
  .filter((e) => !JUNK.has(e.name))
  .sort((a, b) => (a.name < b.name ? -1 : 1))
  .flatMap((e) => (e.isDirectory() ? filesIn(dir, `${under}${e.name}/`) : e.isFile() ? [`${under}${e.name}`] : []));

// Every file of `dir`, inside one folder called `name`. The same files always give the same bytes: dates are fixed.
export const zipFolder = (dir: string, name: string): Buffer => {
  const local: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  const files = filesIn(dir);
  for (const file of files) {
    const path = Buffer.from(`${name}/${file}`);
    const data = readFileSync(join(dir, file));
    const packed = deflateRawSync(data);
    // Shared by both headers: version 2.0, UTF-8 names, deflate, 00:00 on 1980-01-01, CRC, sizes, name length, no extra field.
    const common = Buffer.alloc(26);
    [20, 0x0800, 8, 0, 0x21].forEach((v, i) => common.writeUInt16LE(v, i * 2));
    [crc32(data), packed.length, data.length].forEach((v, i) => common.writeUInt32LE(v, 10 + i * 4));
    common.writeUInt16LE(path.length, 22);
    local.push(Buffer.from("PK\x03\x04"), common, path, packed);
    const rest = Buffer.alloc(14);
    // Unix permissions, so a script stays runnable.
    rest.writeUInt32LE(((statSync(join(dir, file)).mode & 0o111 ? 0o100755 : 0o100644) << 16) >>> 0, 6);
    rest.writeUInt32LE(offset, 10);
    central.push(Buffer.from("PK\x01\x02\x14\x03", "latin1"), common, rest, path);
    offset += 4 + common.length + path.length + packed.length;
  }
  const end = Buffer.alloc(18);
  end.writeUInt16LE(files.length, 4);
  end.writeUInt16LE(files.length, 6);
  end.writeUInt32LE(central.reduce((n, b) => n + b.length, 0), 8);
  end.writeUInt32LE(offset, 12);
  return Buffer.concat([...local, ...central, Buffer.from("PK\x05\x06"), end]);
};

// What the page needs to offer a practice's files: the folder's name once unzipped, and what `ls` shows in it.
export type Files = { name: string; top: string[] };

// Zips the folder a practice comes with into `out`, named after the item: an app's `start/`, or a coding practice's
// `exercise/`, whose generated README (`readme`) is written first so the zip has the current one. `keep` leaves an
// exercise's zip that's already there: by then the learner may have worked in the folder itself.
export const packFiles = (dir: string, { out = dir, readme, keep = false }: { out?: string; readme?: string; keep?: boolean } = {}): Files | undefined => {
  const from = join(dir, readme === undefined ? "start" : "exercise");
  if (!existsSync(from)) return undefined;
  const name = basename(resolve(dir)).replace(/^\d+-/, "");
  const zip = join(out, `${name}.zip`);
  if (!(keep && readme !== undefined && existsSync(zip))) {
    if (readme !== undefined) writeFileSync(join(from, "README.md"), readme);
    if (!filesIn(from).length) return undefined;
    writeFileSync(zip, zipFolder(from, name));
  }
  return { name, top: [...new Set(filesIn(from).map((f) => f.split("/")[0]))].filter((f) => !f.startsWith(".")) };
};
