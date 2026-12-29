import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { check, courseNotes } from "../scripts/validate-course.ts";
import { Course } from "../renderer/src/course.ts";
import { outlineMd } from "../scripts/outline.ts";

// One valid module of two lessons, as in curriculum.md's example; each test breaks exactly one rule.
const validCourse = (): any => ({
  title: "How the internet works",
  learner: { prior: "some", goal: "use", hours: 4, purpose: "debug web apps" },
  outcomes: [{ id: "o1", text: "Explain how a request travels from a browser to a server and back" }],
  sources: [{ id: "rfc-1034", title: "RFC 1034", url: "https://www.rfc-editor.org/rfc/rfc1034" }],
  modules: [{
    id: "m1",
    title: "One request, end to end",
    objectives: [
      { id: "m1-a", text: "Describe the steps of loading a web page", outcome: "o1" },
      { id: "m1-b", text: "Explain how DNS finds a server", outcome: "o1" },
    ],
    placement: "teach",
    lessons: [
      { id: "trip", title: "The whole trip", items: [
        { id: "overview", kind: "video", role: "epitome", title: "One web request, end to end", objectives: ["m1-a"] },
        { id: "trip-check", kind: "quiz", title: "Check: the trip", objectives: ["m1-a"] },
      ] },
      { id: "dns", title: "Finding the server", items: [
        { id: "dns", kind: "video", title: "How DNS finds a server", objectives: ["m1-b"] },
        { id: "dns-reading", kind: "reading", title: "Following a DNS lookup", objectives: ["m1-b"] },
      ] },
    ],
    quiz: { id: "quiz", title: "Quiz: one request", objectives: ["m1-a", "m1-b"] },
  }],
});
const broken = (change: (c: any) => void) => {
  const c = validCourse();
  change(c);
  return check(c);
};
const fails = (errors: string[], tag: string, text: string) =>
  assert.ok(errors.some((e) => e.startsWith(`[${tag}]`) && e.includes(text)), `expected [${tag}] …${text}… in:\n${errors.join("\n")}`);
const m1 = (c: any) => c.modules[0];
const lesson = (c: any, k: number) => m1(c).lessons[k].items;

test("the fixture and the spec's example are valid", () => {
  assert.deepEqual(check(validCourse()), []);
  const spec = readFileSync("claude/specs/curriculum.md", "utf8");
  const example = spec.match(/`course.json`\. Each item's own file[\s\S]*?```json\n([\s\S]*?)```/)![1];
  assert.deepEqual(check(JSON.parse(example)), []);
});

test("ids and sources", () => {
  fails(broken((c) => { m1(c).id = "Module_1"; }), "id", "isn't kebab-case");
  fails(broken((c) => { c.outcomes[0].id = "m1-a"; m1(c).objectives.forEach((o: any) => (o.outcome = "m1-a")); }), "id", '"m1-a" is used twice');
  fails(broken((c) => { lesson(c, 1)[1].id = "overview"; }), "id", 'item "overview" is used twice');
  fails(broken((c) => { m1(c).quiz.id = "dns"; }), "id", 'item "dns" is used twice');
  fails(broken((c) => { m1(c).lessons[1].id = "trip"; }), "id", 'lesson "trip" is used twice');
  fails(broken((c) => { c.sources[0].url = "http://www.rfc-editor.org/rfc/rfc1034"; }), "source", "https://");
  for (const id of ["all", "final"]) fails(broken((c) => { m1(c).id = id; }), "id", `module "${id}" is reserved`);
});

test("order: epitome first, a check closes each lesson", () => {
  fails(broken((c) => { c.learner.prior = "expert"; m1(c).lessons.reverse(); }), "order", "starts with its epitome");
  fails(broken((c) => { lesson(c, 0)[0].role = "elaboration"; }), "order", "starts with its epitome");
  fails(broken((c) => { lesson(c, 1)[0].role = "epitome"; }), "order", "2 epitome items");
  fails(broken((c) => { lesson(c, 0).pop(); }), "order", "a lesson ends with a check");
  fails(broken((c) => { lesson(c, 0).reverse(); }), "order", "the check comes last");
  fails(broken((c) => { lesson(c, 0).push({ id: "again", kind: "quiz", title: "Again", objectives: ["m1-a"] }); }), "order", "2 checks");
  assert.deepEqual(broken((c) => { lesson(c, 1).push({ id: "dns-check", kind: "quiz", title: "Check: DNS", objectives: ["m1-b"] }); }), [], "the last lesson may have its own check");
});

test("a review module has no epitome", () => {
  fails(broken((c) => { m1(c).placement = "review"; }), "order", "a review module has no epitome");
  assert.deepEqual(broken((c) => { m1(c).placement = "review"; lesson(c, 0).unshift({ id: "trip-video", kind: "video", title: "The trip again", objectives: ["m1-a"] }); lesson(c, 0).splice(1, 1); }), []);
});

test("size defaults", () => {
  fails(broken((c) => { m1(c).lessons.pop(); m1(c).objectives.pop(); m1(c).quiz.objectives.pop(); }), "size", "1 lessons");
  assert.deepEqual(broken((c) => { m1(c).placement = "review"; m1(c).lessons.shift(); m1(c).objectives.shift(); m1(c).quiz.objectives.shift(); m1(c).objectives.push({ id: "m1-c", text: "x", outcome: "o1" }); lesson(c, 0)[1].objectives = ["m1-c"]; m1(c).quiz.objectives.push("m1-c"); }), [], "a review module may have 1 lesson");
  // No caps on lessons or videos (rule 16, ADR 0017): the subject sets them.
  assert.deepEqual(broken((c) => { m1(c).lessons.splice(1, 0, ...["l3", "l4", "l5"].map((id) => ({ id, title: "More", items: [{ id: `${id}-v`, kind: "video", title: "More", objectives: ["m1-a"] }, { id: `${id}-c`, kind: "quiz", title: "Check", objectives: ["m1-a"] }] }))); }), [], "5 lessons are fine");
  assert.deepEqual(broken((c) => { lesson(c, 1).push(...[1, 2, 3, 4, 5, 6].map((i) => ({ id: `extra-${i}`, kind: "video", title: "More", objectives: ["m1-b"] }))); }), [], "8 videos and readings are fine");
  fails(broken((c) => { lesson(c, 0).splice(0, 1); }), "size", "no video or reading");
  fails(broken((c) => { m1(c).objectives.push({ id: "m1-c", text: "More", outcome: "o1" }); lesson(c, 1)[1].objectives = ["m1-a", "m1-c"]; m1(c).quiz.objectives.push("m1-c"); }), "size", "teaches 3 objectives");
  fails(broken((c) => { m1(c).objectives.pop(); m1(c).quiz.objectives.pop(); lesson(c, 1).forEach((i: any) => (i.objectives = ["m1-a"])); }), "size", "1 objectives");
});

test("alignment: objectives taught, checked, quizzed, own module's, linked to outcomes", () => {
  fails(broken((c) => { m1(c).objectives.push({ id: "m1-c", text: "Untaught", outcome: "o1" }); m1(c).quiz.objectives.push("m1-c"); }), "alignment", 'objective "m1-c" isn\'t taught');
  fails(broken((c) => { m1(c).quiz.objectives.pop(); }), "alignment", 'objective "m1-b" isn\'t checked by the quiz');
  fails(broken((c) => { lesson(c, 0)[1].objectives = ["m1-b"]; }), "alignment", 'objective "m1-a" isn\'t on its check');
  fails(broken((c) => { lesson(c, 0)[1].objectives.push("m1-b"); }), "alignment", 'objective "m1-b" isn\'t taught yet');
  fails(broken((c) => { lesson(c, 1)[0].objectives = ["m2-a"]; }), "alignment", 'objective "m2-a" isn\'t this module\'s');
  fails(broken((c) => { m1(c).objectives[0].outcome = "o9"; }), "alignment", 'unknown outcome "o9"');
  fails(broken((c) => { c.outcomes.push({ id: "o2", text: "Nothing serves this" }); }), "alignment", 'outcome "o2" has no module objective');
});

test("a video title fits the intro card", () => {
  fails(broken((c) => { lesson(c, 1)[0].title = "How the domain name system finds the server you asked for"; }), "title", "at most 9 words");
  assert.deepEqual(broken((c) => { lesson(c, 1)[1].title = "How the domain name system finds the server you asked for"; }), [], "readings have no such cap");
});

// A course: the module above, repeated with its own ids, three times.
const validMultiCourse = (): any => {
  const c = validCourse();
  const m = c.modules[0];
  const ids = (mid: string, objectives: string[]) => objectives.map((o) => o.replace("m1", mid));
  c.outcomes = ["o1", "o2", "o3"].map((id) => ({ id, text: `Outcome ${id}` }));
  c.modules = ["m1", "m2", "m3"].map((mid, i) => ({
    ...structuredClone(m), id: mid,
    objectives: m.objectives.map((o: any) => ({ ...o, id: o.id.replace("m1", mid), outcome: `o${i + 1}` })),
    lessons: m.lessons.map((l: any) => ({ ...l, items: l.items.map((it: any) => ({ ...it, objectives: ids(mid, it.objectives) })) })),
    quiz: { ...m.quiz, objectives: ids(mid, m.quiz.objectives) },
  }));
  return c;
};
const brokenCourse = (change: (c: any) => void) => { const c = validMultiCourse(); change(c); return check(c); };
const dropOverview = (m: any) => { m.placement = "review"; m.lessons.shift(); m.objectives.shift(); m.quiz.objectives.shift(); };

test("a course: 2 modules or more, 3–5 outcomes, the intake, overview module first", () => {
  assert.deepEqual(check(validMultiCourse()), []);
  assert.deepEqual(brokenCourse((c) => { c.modules.pop(); c.modules[1].objectives[1].outcome = "o3"; }), [], "two modules make a course");
  assert.deepEqual(brokenCourse((c) => { c.modules.push(...["m4", "m5", "m6", "m7"].map((id) => ({ ...structuredClone(c.modules[2]), id, objectives: c.modules[2].objectives.map((o: any) => ({ ...o, id: o.id.replace("m3", id) })), lessons: c.modules[2].lessons.map((l: any) => ({ ...l, items: l.items.map((it: any) => ({ ...it, objectives: it.objectives.map((o: string) => o.replace("m3", id)) })) })), quiz: { ...c.modules[2].quiz, objectives: c.modules[2].quiz.objectives.map((o: string) => o.replace("m3", id)) } }))); }), [], "7 modules are fine (no cap, rule 16)");
  fails(brokenCourse((c) => { c.outcomes.push({ id: "o4", text: "x" }, { id: "o5", text: "x" }, { id: "o6", text: "x" }); c.modules[0].objectives.push(...["o4", "o5", "o6"].map((o) => ({ id: `m1-${o}`, text: "x", outcome: o }))); c.modules[0].lessons[1].items[1].objectives.push("m1-o4", "m1-o5", "m1-o6"); }), "size", "6 outcomes");
  fails(brokenCourse((c) => { delete c.learner.hours; }), "learner", "`hours`");
  fails(brokenCourse((c) => { delete c.learner.purpose; }), "learner", "`purpose`");
  fails(brokenCourse((c) => { dropOverview(c.modules[0]); }), "order", "stays `teach`");
});

// ADR 0017: the course plan writes modules without lessons; each is planned in its own run.
const unplanned = (c: any, i: number, hours = 1.5) => { const m = c.modules[i]; delete m.lessons; delete m.quiz; m.hours = hours; };

test("a module not planned yet needs its rough hours, and lessons and quiz come together", () => {
  assert.deepEqual(brokenCourse((c) => { unplanned(c, 1); unplanned(c, 2); }), []);
  fails(brokenCourse((c) => { unplanned(c, 1); delete c.modules[1].hours; }), "plan", "rough `hours`");
  fails(brokenCourse((c) => { delete c.modules[1].quiz; }), "plan", "both `lessons` and `quiz`");
  fails(brokenCourse((c) => { unplanned(c, 1); c.modules[1].objectives[0].outcome = "nope"; }), "alignment", "unknown outcome");
});

test("the in-depth goal", () => {
  assert.deepEqual(brokenCourse((c) => { c.learner.goal = "in-depth"; }), []);
  fails(brokenCourse((c) => { c.learner.goal = "deep"; }), "schema", "learner.goal");
});

test("a plan longer than the learner's hours marks a core path that fits", () => {
  const over = (c: any) => { c.learner.hours = 3; c.modules.forEach((_: any, i: number) => unplanned(c, i, 1.5)); };
  fails(brokenCourse(over), "core", "mark a core path");
  assert.deepEqual(brokenCourse((c) => { over(c); c.modules[0].core = true; c.modules[1].core = true; }), []);
  fails(brokenCourse((c) => { over(c); c.modules.forEach((m: any) => (m.core = true)); }), "core", "needs about 4.5 hours");
  fails(brokenCourse((c) => { over(c); c.modules[1].core = true; c.modules[2].core = true; }), "core", "opens the course");
  assert.deepEqual(brokenCourse((c) => { c.learner.hours = 10; c.modules.forEach((_: any, i: number) => unplanned(c, i, 1.5)); }), [], "a plan that fits needs no core path");
});

test("practice: never the epitome, only after a video or reading teaches its objective", () => {
  const practice = { id: "dig-it", kind: "practice", title: "Follow a lookup with dig", objectives: ["m1-b"], shownIn: "dns" };
  const applied = (change: (c: any) => void) => broken((c) => { m1(c).objectives[1].text = "Follow a DNS lookup with dig"; change(c); });
  assert.deepEqual(applied((c) => { lesson(c, 1).push(practice); }), [], "after the DNS video");
  fails(applied((c) => { lesson(c, 1).push({ ...practice, shownIn: "trip-check" }); }), "order", '`shownIn` "trip-check"');
  fails(applied((c) => { lesson(c, 1).splice(1, 0, { ...practice, shownIn: "dns-reading" }); }), "order", '`shownIn` "dns-reading"');
  fails(broken((c) => { lesson(c, 1).push(practice); }), "level", 'practice "dig-it": its objectives only explain');
  fails(broken((c) => { lesson(c, 1).unshift(practice); }), "order", 'practice "dig-it": objective "m1-b" isn\'t taught');
  fails(broken((c) => { lesson(c, 0)[0] = { ...practice, objectives: ["m1-a"] }; }), "order", "starts with its epitome");
  fails(broken((c) => { lesson(c, 1).splice(0, 2, practice); }), "size", "no video or reading");
  fails(broken((c) => { lesson(c, 1).push({ ...practice, role: "epitome" }); }), "schema", "items");
});

// Rule 18 (T52): written introductions.
test("introductions: every module once in the map, short, all or none, with known sources", () => {
  const withIntro = (change: (c: any) => void = () => {}) => brokenCourse((c) => {
    c.intro = { why: "Pages come from other computers.", needs: ["A browser"], parts: [{ title: "All of it", text: "The trip.", modules: c.modules.map((m: any) => m.id) }], sources: [c.sources[0].id] };
    for (const m of c.modules) m.intro = { summary: "Follow one request.", why: "You type an address. Then what?" };
    change(c);
  });
  assert.deepEqual(withIntro(), []);
  fails(withIntro((c) => c.intro.parts[0].modules.pop()), "intro", "every module once");
  fails(withIntro((c) => c.intro.parts[0].modules.reverse()), "intro", "in the course's order");
  fails(withIntro((c) => delete c.modules[1].intro), "intro", "has no `intro`");
  fails(withIntro((c) => (c.modules[0].intro.summary = "word ".repeat(26))), "intro", "26 words");
  fails(withIntro((c) => (c.intro.why = "word ".repeat(81))), "intro", "81 words");
  fails(withIntro((c) => (c.intro.sources = ["nope"])), "intro", 'unknown source "nope"');
});

test("a course's first module may put one basics lesson before its overview (rule 1)", () => {
  const swap = (c: any) => { const [a, b] = m1(c).lessons; b.items.push({ id: "dns-check", kind: "quiz", title: "Check", objectives: ["m1-b"] }); m1(c).lessons = [b, a]; };
  assert.deepEqual(broken(swap), []);
  fails(broken((c) => { swap(c); c.learner.prior = "expert"; }), "order", "starts with its epitome");
  fails(broken((c) => { swap(c); c.modules.unshift({ ...structuredClone(m1(validCourse())), id: "m0" }); }), "order", 'module "m1": a module starts');
  fails(broken((c) => { swap(c); m1(c).lessons[1].items.unshift({ id: "extra", kind: "video", title: "Extra", objectives: ["m1-a"] }); }), "order", "starts with its epitome");
});

test("glossary: short, no repeats, each term taught by an item and cited (rule 19)", () => {
  const term = { term: "DNS", text: "The system that turns a name into an address.", item: "dns", sources: ["rfc-1034"] };
  const withTerms = (...terms: any[]) => broken((c) => { m1(c).glossary = terms; });
  assert.deepEqual(withTerms(term), []);
  fails(withTerms({ ...term, text: "word ".repeat(31) }), "glossary", "31 words");
  fails(withTerms(term, { ...term, term: "dns" }), "glossary", "listed twice");
  fails(withTerms({ ...term, item: "quiz" }), "glossary", "isn't a video or reading");
  fails(withTerms({ ...term, sources: ["nope"] }), "glossary", 'unknown source "nope"');
  fails(broken((c) => { m1(c).glossary = [term]; m1(c).hours = 1; delete m1(c).lessons; delete m1(c).quiz; }), "glossary", "not planned yet");
});

test("setup: a guide per system, every step cited, and no practice ahead of its tool (rule 21)", () => {
  const guide = (os: string, name: string) => ({ os, name, download: { label: "Get dig", source: "rfc-1034" }, install: [{ text: "Click **Get dig**.", sources: ["rfc-1034"], picture: { url: "https://example.com/", click: "Get dig", credit: "CC0" } }], check: { code: "dig -v", see: "A version." } });
  const tool = { id: "dig", name: "dig", why: "Looks names up.", from: "m1", guides: [guide("windows", "Windows"), guide("mac", "Mac"), guide("linux", "Ubuntu")] };
  const withSetup = (change: (c: any, t: any) => void = () => {}) => broken((c: any) => { const t = structuredClone(tool); c.learner.system = "Ubuntu"; c.setup = [t]; change(c, t); });
  const practice = (tools: string[]) => (c: any) => m1(c).lessons.at(-1).items.push({ id: "try-dig", kind: "practice", title: "Try dig", objectives: ["m1-b"], tools });
  assert.deepEqual(withSetup(), []);
  fails(withSetup((c) => (c.learner.system = "Fedora")), "setup", 'no guide named "Fedora"');
  fails(withSetup((_, t) => (t.from = "nope")), "setup", 'names no module: "nope"');
  fails(withSetup((_, t) => (t.guides[1].os = "linux")), "setup", "no guide for mac");
  fails(withSetup((_, t) => (t.guides[1].name = "Windows")), "setup", "same name");
  fails(withSetup((_, t) => t.guides.reverse()), "setup", "most used");
  assert.deepEqual(withSetup((_, t) => (t.guides[0].install[0].picture.click = "Get di…")), [], "a button whose text goes on");
  fails(withSetup((_, t) => delete t.guides[0].install[0].sources), "schema", "sources");
  fails(withSetup((_, t) => (t.guides[0].download.source = "nope")), "setup", 'unknown source "nope"');
  fails(withSetup((_, t) => (t.guides[0].install[0].text = "Click it.")), "setup", "name what to click");
  fails(withSetup((_, t) => (t.guides[0].install[0].picture.url = "http://localhost/")), "setup", "public https");
  assert.ok(!withSetup(practice(["dig"])).some((e: string) => e.startsWith("[setup]")));
  fails(withSetup(practice(["kubectl"])), "setup", '"kubectl", which isn\'t in');
  fails(withSetup((c, t) => { practice(["dig"])(c); c.modules.push({ ...structuredClone(m1(c)), id: "later" }); t.from = "later"; }), "setup", "before the module");
});

// The fixture as a chain with an app that grows (rules 22 to 24).
const chain = (change: (c: any) => void = () => {}) => {
  const c = validCourse();
  c.shape = { kind: "chain", why: "Each topic needs the one before.", instead: "A tour first: more context, less to do." };
  c.thread = { kind: "app", name: "shop", text: "A small shop." };
  m1(c).milestone = { works: "The shop answers a request" };
  m1(c).objectives.push({ id: "m1-c", text: "Run the shop on your own computer", outcome: "o1" });
  m1(c).quiz.objectives.push("m1-c");
  lesson(c, 1)[0].objectives.push("m1-c");
  lesson(c, 1).push({ id: "serve", kind: "practice", title: "Serve the shop", objectives: ["m1-c"], milestone: true });
  change(c);
  return c;
};

test("a growing app takes one step in every module, and leaves the next one's problem (rules 23, 24)", () => {
  const next = (c: any) => c.modules.push({ id: "m2", title: "Two", placement: "teach", hours: 1, objectives: [{ id: "m2-a", text: "Explain two", outcome: "o1" }], milestone: { works: "Two shops" } });
  assert.deepEqual(check(chain()), []);
  fails(check(chain((c) => { delete c.thread; })), "thread", "has a `thread`");
  fails(check(chain((c) => { delete m1(c).milestone; })), "milestone", "no `milestone`");
  fails(check(chain((c) => { m1(c).milestone.problem = "Nothing"; })), "milestone", "the last module leaves no `problem`");
  fails(check(chain(next)), "milestone", "no `problem`");
  const two = check(chain((c) => { next(c); m1(c).milestone.problem = "One shop isn't enough"; }));
  assert.ok(!two.some((e) => e.startsWith("[milestone]")), "a module not planned yet needs no milestone practice");
  fails(check(chain((c) => { delete lesson(c, 1).at(-1).milestone; })), "milestone", "0 milestone practices");
  fails(check(chain((c) => { lesson(c, 0).splice(1, 0, { id: "early", kind: "practice", title: "Early", objectives: ["m1-a"], milestone: true }); })), "milestone", "2 milestone practices");
  // An example that runs through a course has nothing to build.
  assert.deepEqual(check(chain((c) => { c.thread.kind = "example"; delete m1(c).milestone; delete lesson(c, 1).at(-1).milestone; })), []);
});

test("commands: short, once in the course, taught by an item of their module, from known sources (rule 26)", () => {
  const cmd = { group: "Find", command: "dig", text: "Asks for a name's address.", example: "$ dig example.com", item: "dns", sources: ["rfc-1034"] };
  const withCmd = (over: object, twice = false) => broken((c) => { m1(c).commands = [{ ...cmd, ...over }, ...(twice ? [cmd] : [])]; });
  assert.deepEqual(withCmd({}), []);
  fails(withCmd({ item: "trip-check" }), "commands", "isn't a video or reading");
  fails(withCmd({ sources: ["nope"] }), "commands", 'unknown source "nope"');
  fails(withCmd({ text: "word ".repeat(21) }), "commands", "21 words");
  fails(withCmd({}, true), "commands", "listed twice");
});

test("new ideas: more than three in a video, or one that's new twice, is a note and not an error", () => {
  const c = validCourse();
  lesson(c, 0)[0].new = ["port", "image", "container"];
  assert.deepEqual(courseNotes(c), []);
  lesson(c, 1)[0].new = ["DNS", "cache", "resolver", "Port"];
  assert.deepEqual(check(c), []);
  const notes = courseNotes(c);
  assert.equal(notes.length, 2);
  assert.match(notes[0], /4 new ideas/);
  assert.match(notes[1], /"Port" is already new in "overview"/);
});

test("the outline shows the shape, its best alternative and each module's milestone (rules 22, 25)", () => {
  const md = outlineMd(Course.parse(chain()));
  assert.match(md, /## How this course is ordered/);
  assert.match(md, /\*\*The best alternative:\*\* A tour first/);
  assert.match(md, /\| 1\. One request, end to end \| The shop answers a request \|/);
  assert.match(md, /Practice \(milestone\).*Serve the shop/);
  assert.doesNotMatch(outlineMd(Course.parse(validCourse())), /How this course is ordered/);
});
