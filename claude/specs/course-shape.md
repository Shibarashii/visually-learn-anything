# Course shape: how a course is ordered, and what carries it (micro spec)

**Status:** **APPROVED** by the user 2026-12-29, with the `course.json` changes and the shop as the containers course's app. T80–T85 are done: the user approved the trial's outlines the same day, so courses may use the rules. Only `chain` came up in the trial; `fields` and `mixed` are untried. It changes rules 1–3, 14 and 18 of [curriculum.md](curriculum.md) and adds rules 22–26.

## Objective

A learner taking the containers course flagged its first lesson: "a big jump", with commands that "just pop up" and a hook that asks about something they'd never seen. The causes are in our rules, not in one video:

- Every course opens with a module that teaches the whole subject. That made module 1 of a chain-like subject 28 videos (about 92 minutes), reaching Kubernetes rollouts before the learner had built an image.
- The video template says every hook is a question.
- We limit new things per beat (2), but not per video.

This spec tells an agent how to choose a course's shape from its subject, what carries the learner through it, and how to pace it.

## How to decide (the agent's procedure)

1. **Start from the end.** Write the one real job the learner can do when they finish, in a sentence.
2. **Ask what depends on what.** For each pair of topics in the foundations map (rule 16): can the learner do B without having done A?
3. **Choose the shape** from the answers (rule 22).
4. **Choose the thread:** the one app or example that runs through every module (rule 23).
5. **Order the modules** so that each solves a problem the one before leaves (rule 24).
6. **Test the outline** (below) and fix the order before anything is written.
7. **Show the learner the choice** (rule 25).

## Rules

**22. The subject chooses the shape.**

| Shape | When | How it opens | Example |
|---|---|---|---|
| `chain` | Most topics need the one before | The welcome video (2–3 minutes) gives the big picture. Module 1 is the first link of the chain, not a tour | Docker to Kubernetes |
| `fields` | Most topics can be learned in any order | Module 1 tours the fields. Each lesson shows one and, where the setup is light, lets the learner do one small thing in it | Google's IT Support certificate |
| `mixed` | Separate fields, each a chain inside | A short tour in module 1, then a run of modules per field, each in chain order | Web development, for someone deciding between front end and back end. For someone building one app it came out as a `chain` in the trial (T85): the purpose matters, not only the subject |

- In a `chain`, a later topic may be **named** early ("this is where Kubernetes comes in"). It isn't **taught** before what it needs.
- In every shape, module 1 of a `use` or `in-depth` course has the learner do something. No module is only theory.
- With a tool, the learner uses it before a later module looks inside it.

**23. One thread through the course.**

- **To do something** (`use`, `in-depth`, and the subject makes something): an **app that grows**. Each module ends with a **milestone**, a practice that takes the app one step further with what that module taught.
- **To understand something** (`gist`, or nothing to make): **one example** followed throughout, such as a single web request. No milestones. Don't force a project onto it.
- The thread is the app or example the videos follow, so the learner builds what they watch.
- **We give the app's code.** The learner's work is the course's subject, unless the subject is writing code.
- **Lesson practices use other small apps,** so the learner meets the skill in varied situations. Only milestones use the thread.
- **Every milestone starts from a ready folder** holding the app as the previous milestone should have left it. The learner may use their own instead, so one mistake never blocks the rest.
- A milestone may replace a module's last practice rather than add to it. A module with nothing to add to the app (looking inside a tool) inspects the app instead.

**24. Every module has the same frame.**

1. **Opens with the problem** the last module left, one the learner has seen happen. Module 1 opens with the problem the subject solves.
2. **Teaches each idea just before it's used:** see it, do it, understand why. Theory is only what the next task needs.
3. **Ends with something that works,** and a new problem the learner can see. The last module ends the course.

A module still opens with its overview item (rule 1), which teaches that module's mechanism at its simplest. In a `chain` that's now the only level the epitome works at.

**25. Show the choice, and how sure we are.**

- The outline names the shape, says why in one sentence, and gives the best alternative with its trade-off.
- It says which parts rest on research and which are the agent's judgement.
- If the learner prefers another order, the agent says what that would cost and what evidence there is against it, then does what the learner decides. It doesn't call an idea better because the learner suggested it.

## Pacing inside a video

These go in the video skill and [SPEC.md](../SPEC.md), so they hold for a single video too.

- **About three new ideas in a video, at most.** A new term, command, option or symbol counts as one. More than three means two videos. A word explained in passing and not needed again doesn't count.
- **One option at a time, when its problem appears.** Run the server plainly and it takes over the terminal, so `-d`. The page won't open, so `-p`. Never a full command first and its parts explained after.
- **The hook fits the video:**

| The video… | Opens with |
|---|---|
| Solves a problem the learner already knows | That problem, as a question or a statement |
| Is the first time they do something | What they'll do and what they'll have at the end |
| Continues the one before | Where that one stopped |

  A question is allowed only if the learner can understand it from what they know before the video starts. A puzzle the video itself creates goes where it happens.

- **A command is introduced the first time it appears:** what it's for, before it's shown; how to read it (`docker` the tool, `run` the action, `hello-world` the image); what a short name or option stands for; what the learner should see when it works.
- **An overview says what to take from it:** "Just notice that the image is copied and the container runs. You'll do this yourself in module 2." Never only "don't worry, we'll explain later".

## The Commands page

**26. One Commands page for the course.** A cheat sheet for the whole course, beside the glossary, for a course whose subject has commands.

- **An entry:** the command, what it does in plain words (at most 20), one real example from the course, and a link to the item that teaches it.
- **Grouped by task** ("See what's running"), not by alphabet. Commands used every day are marked.
- **It keeps the module's sidebar** (T87): each built module has its own copy, with the same full list, as its glossary does. The course page links to a copy without a sidebar, since the course page has none.
- **It grows as modules are built.** It can't list later modules' commands, because those modules aren't planned yet (rule 17).
- **For looking up, not for learning:** a practice may use a command only if an item before it taught it, or its step gives it.

## Testing the outline

The outline review (rule 14) checks these in place of its "module 1 teaches the whole subject":

1. Does the shape fit? Take two modules next to each other and swap them. In a `chain` something breaks; in `fields` nothing does.
2. Does any module use an idea taught later?
3. Can you say in one sentence why each module follows the one before?
4. Is there a module with nothing to do, in a `use` or `in-depth` course?
5. Does the thread reach every module, and is each `problem` really solved by the next one?

## Format

In `course.json`, all optional, so existing courses stay valid and build unchanged:

```json
{
  "shape": { "kind": "chain", "why": "…", "instead": "…" },
  "thread": { "kind": "app", "name": "myapp", "text": "A small shop with an orders page and a database" },
  "modules": [{
    "id": "building-images",
    "milestone": { "works": "Your own image of the shop runs", "problem": "Replace the container and the orders are gone" },
    "commands": [{ "group": "Build an image", "command": "docker build -t <name> .", "text": "…", "example": "…", "everyday": true, "item": "…", "sources": ["…"] }],
    "lessons": [{ "items": [
      { "id": "open-it-in-a-browser", "kind": "video", "new": ["port", "-p"], "…": "…" },
      { "id": "package-the-shop", "kind": "practice", "milestone": true, "…": "…" }
    ] }]
  }]
}
```

- `shape.instead`: the best alternative and its trade-off, for the outline.
- `milestone` on a module: what works at its end and the problem left, set when the course is outlined. The last module has no `problem`.
- `milestone: true` on a practice: the module's project. It's the last practice in the module.
- `new` on a video or reading: the ideas it introduces, listed by the lesson planner.

`practice.json` doesn't change. Its `project` field already means a coding practice's folder, which is why this is called a milestone.

**Validator** (`validate-course.ts`), the milestone errors only for a course that has a `shape`:

- **Errors:** a `thread` of kind `app` where a module has no `milestone`, or a planned module has no milestone practice or more than one; a `commands` entry whose `item` isn't in that module.
- **Notes, not errors:** a video with more than three `new` ideas; an idea that's `new` twice.
- A `chain` doesn't need the first-module basics exception: its module 1 opens with its own overview. One that has a basics lesson, such as a course built earlier, stays valid.

**Also fixed here, no format change:** a `text` shape with no `file` or `lang` is no longer coloured as code. The guess colours "from" in "Hello from Docker!" and "var" in `/var/lib`. Boxes of real code need a `lang`; `plain` stays valid and does nothing new.

## How it looks for Docker to Kubernetes

A `chain` with an app. This shows the rules working; the course itself is changed separately.

| Module | The shop at the end | The problem left |
|---|---|---|
| 1. Using Docker | A ready-made web server shows your own page | Remove the container and the page is gone |
| 2. Building images | Your own image of the shop runs | Replace the container and the orders are gone |
| 3. Networks, ports and data | The shop and its database, connected, orders kept | Several long commands, every time |
| 4. Compose | One command starts everything | It works, but you don't know how |
| 5. Under the hood | You find its process, and see it hit a memory limit | It can do more than it needs to |
| 6. Security | It runs without root, with only the access it needs | One machine, and if it stops, so does the shop |
| 7–11. Kubernetes | Three copies, updated without downtime, data safe | More parts, so more can break |
| 12. Troubleshooting | You fix a broken version of it | |

## Design foundations

◻ = read in part, or via an abstract or summary. New rows for curriculum.md's table:

| Source | What it backs |
|---|---|
| ◻ Merrill, M. D. (2007). A task-centered instructional strategy. *Journal of Research on Technology in Education, 40*(1). The passages on topic-centred teaching, task order and his trials read, not the whole paper | For learners new to a subject, skills taught inside whole tasks beat topic after topic with one application at the end. Show the simplest whole task first, without much detail. For very complex tasks, start with part of one task and grow it. Add few new components per task, and vary the tasks. He calls his own evidence for the approach partly anecdotal |
| ◻ Freeman, S., et al. (2014). Active learning increases student performance in science, engineering, and mathematics. *PNAS, 111*(23). Search summary read | 225 studies: exam scores just under half a standard deviation higher with active learning; failure rates 21.8% against 33.8% in lectures. Backs having something to do in every module, not a particular frequency |
| ◻ Kester, L., Kirschner, P. A., van Merriënboer, J. J. G., & Bäumer, A. (2001). Just-in-time information presentation and the acquisition of complex cognitive skills. Search summary read | Theory just before the tasks it's for; steps and commands during them. Backs rule 24.2 |
| ◻ Koedinger et al. (2015), via Carnegie Mellon's news page | In one online course, each activity went with six times the learning of each video or page. An association, not a cause |
| ◻ Sinha, T., & Kapur, M. (2021). *Review of Educational Research*. doi:10.3102/00346543211019105. Search summary and a news article read | 53 studies: trying a problem before being taught often works better (g = 0.36), mostly for concepts in science and maths. A counterpoint to "see it, then do it", which we keep because worked examples suit novices (Barbieri et al. 2023) |
| ◻ Google IT Support certificate, Coursera pages, read 2026-12-29 | Its first course is an overview of the later ones and has labs in three of its six modules. Backs the `fields` shape as an existing practice, not as proof it works |

**What is research and what is our judgement:**

| Claim | Basis |
|---|---|
| No theory-only opening; practise throughout | Research, several sources |
| A short overview at the start | Research (Luiten et al., Ausubel), abstracts only |
| Few new things at a time | Research (Cowan; Merrill) |
| **Three** new ideas per video | Judgement |
| Choosing `chain` or `fields` by dependency | Judgement. We found no study comparing whole modules in these orders |
| One growing app | Merrill recommends growing one task when it's very complex; one app for a whole course is our reading of that |
| Hook types, introducing commands, the Commands page | One learner's flags, consistent with pre-training (Mayer) |

## Decided: the app is the shop (the user, 2026-12-29)

We talked about a **guestbook**. While writing this, I found that the containers course's videos already show one: `myapp` is a small shop with an "orders page" and a Postgres database, and eight videos mention its orders. **We use the shop.** It needs everything a guestbook would, and the learner builds the app they watch. A guestbook would mean new narration for the videos that mention orders.

## Boundaries

- **Always:** decide the shape from dependencies, and say why. Give the ready folder.
- **Ask first:** changing the format above; restructuring a course that's already built.
- **Never:** copy another course's shape because it worked there; teach a later link early to make an overview complete; add a milestone that teaches something new.

## Not included

- **Restructuring the containers course.** The main session does that after this lands. Moving modules changes folder numbers, and six videos say a module's number or "the first module" aloud.
- Rewriting other modules' hooks. 41 of its 112 videos end their hook with a question; only the ones a learner couldn't understand need changing.
- Exporting the Commands page, or searching it.

## Build order

| Task | What | Done when |
|---|---|---|
| T80 | Stop colouring boxes with no language | "Hello from Docker!" and `/var/lib` are plain; a box with `lang` and the `code` primitive look the same as before |
| T81 | Pacing rules in SPEC.md, the video skill, its lesson template and its critic | The template no longer asks for a question; the critic fails a hook the learner can't understand and a fourth new idea |
| T82 | `shape`, `thread`, `milestone` and `new` in the format and validator | Tests for each error and note; existing courses validate with the same output |
| T83 | Rules 1–3, 14, 18 and 22–25 in curriculum.md, the course skill, the planners' and the teaching critic's briefs | No brief still asks a `chain` for a module 1 that teaches the whole subject; the outline shows the shape and its alternative |
| T84 | The Commands page | Built from two modules of a test course, checked in the browser at desktop and phone width |
| T85 | **Trial on three subjects, outlines only:** Docker to Kubernetes, how the internet works, web development | A fresh agent, given only the skill, picks a shape and gives its reason; the user judges the three outlines before any course uses the rules |

T80 and T81 stand alone and help every video. T85 comes before the containers course is restructured: if the outlines are poor, the rules change first.
