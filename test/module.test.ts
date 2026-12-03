import assert from "node:assert/strict";
import { test } from "node:test";
import { Course } from "../renderer/src/course.ts";
import { indexHtml, starts } from "../scripts/module.ts";

const course = () => Course.parse({
  title: "How the internet works",
  learner: { prior: "none", goal: "gist" },
  outcomes: [{ id: "o1", text: "Explain how a request travels" }],
  sources: [{ id: "rfc-1034", title: "RFC 1034", url: "https://www.rfc-editor.org/rfc/rfc1034" }],
  modules: [{
    id: "one-request", title: "One request, end to end",
    objectives: [{ id: "steps", text: "Describe the steps of loading a page", outcome: "o1" }, { id: "dns", text: "Explain how DNS finds a server", outcome: "o1" }],
    items: [
      { id: "overview", kind: "video", role: "epitome", title: "One web request", objectives: ["steps"] },
      { id: "dns", kind: "video", title: "How DNS finds a server", objectives: ["dns"] },
      { id: "dns-reading", kind: "reading", title: "A DNS lookup <step by step>", objectives: ["dns"] },
      { id: "quiz", kind: "quiz", title: "Check yourself", objectives: ["steps", "dns"] },
    ],
  }],
});

test("init starts each item's file from the outline, in numbered folders", () => {
  const c = course();
  const [overview, dns, reading, quiz] = starts(c, c.modules[0]) as any[];
  assert.equal(overview.path, "01-one-request/01-overview/storyboard.json");
  assert.deepEqual(overview.file.lesson, { topic: "One web request", learner: { prior: "none", goal: "gist" }, objectives: ["Describe the steps of loading a page"], sources: c.sources });
  assert.equal(dns.file.lesson.objectives[0], "Explain how DNS finds a server");
  assert.equal(reading.path, "01-one-request/03-dns-reading/reading.json");
  assert.deepEqual(reading.file.fits.href, "../01-overview/video.mp4", "a reading points back to the overview");
  assert.deepEqual(quiz.file.objectives.map((o: any) => o.revisit.map((r: any) => r.href)), [["../01-overview/video.mp4"], ["../02-dns/video.mp4", "../03-dns-reading/reading.html"]]);
});

test("a review module's items are written for an expert", () => {
  const c = course();
  c.modules[0].placement = "review";
  c.modules[0].items.shift();
  const [dns, reading] = starts(c, c.modules[0]) as any[];
  assert.equal(dns.file.lesson.learner.prior, "expert");
  assert.equal(reading.file.learner.prior, "expert");
  assert.equal(reading.file.fits, undefined, "no overview to point back to");
});

test("the index lists items in order, with links and lengths, escaped", () => {
  const c = course();
  const html = indexHtml(c, c.modules[0], ["2.5 min video", "3 min video", "4 min reading", "6 questions"]);
  const links = [...html.matchAll(/<li><a href="([^"]+)">([^<]*)<\/a>/g)].map((m) => m[1]);
  assert.deepEqual(links, ["01-overview/video.mp4", "02-dns/video.mp4", "03-dns-reading/reading.html", "04-quiz/quiz.html"]);
  assert.match(html, /A DNS lookup &lt;step by step&gt;/);
  assert.match(html, /Video, the overview · 2.5 min video/);
  assert.doesNotMatch(html, /<script/);
});
