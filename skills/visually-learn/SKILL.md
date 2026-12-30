---
name: visually-learn
description: Turn "how does X work?" into a short narrated explainer video (MP4 with closed captions and a cited sources list), researched from real sources and structured by evidence-based instructional design. Use when the user asks for a video explaining how something works, or runs /visually-learn.
argument-hint: <question, e.g. how does RAG work>
---

# Visually learn

Make a 2–6 minute narrated explainer for the user's question: `$ARGUMENTS`. The output goes in `./vla-out/<slug>/` in the user's working directory: `video.mp4`, `video.srt` (closed captions, never burned in) and `sources.md`.

You write one file, `storyboard.json`. The plugin's scripts check it, narrate it and render it. Facts come only from sources you fetched in this session. The look and timing come from fixed, tested primitives. Don't write React or touch the renderer.

`<slug>` is the question in kebab-case, e.g. `how-does-rag-work`. All paths below are relative to the user's working directory unless they start with `${CLAUDE_PLUGIN_ROOT}`.

## 0. Preflight (once per session)

```bash
test -d "${CLAUDE_PLUGIN_ROOT}/node_modules/remotion" && test -d "${CLAUDE_PLUGIN_ROOT}/node_modules/kokoro-js" || npm ci --prefix "${CLAUDE_PLUGIN_ROOT}"
(cd "${CLAUDE_PLUGIN_ROOT}" && npx remotion browser ensure)
```

The first command covers an automatic install that timed out. The second downloads the headless Chrome that renders the video (about 240 MB, once per plugin version).

Then check the narration key is set, without printing it:

```bash
test -n "$ELEVENLABS_API_KEY" || grep -qs '^ELEVENLABS_API_KEY=' .env && echo "key found" || echo "no key"
```

If there's no key, tell the user step 6 will use the free local voice (Kokoro), and that an ElevenLabs API key in `ELEVENLABS_API_KEY` or a `.env` file in this folder gives the better voice. Never ask the user to paste the key into the chat, and never echo it.

## 1. Learner check

Ask both questions in one AskUserQuestion call:
- **Prior knowledge** of the topic: `none`, `some` or `expert`.
- **Goal:** `gist` (understand the idea) or `use` (be able to apply it).

These set `lesson.learner` and shape everything after:
- **Gist:** 2–3 minutes, Understand objectives only.
- **Use:** 4–6 minutes, Understand and Apply objectives, with a worked example in the demonstration.
- **Expert:** no key-terms scene, since pre-training doesn't help experts (the validator enforces this). Use denser narration and go deeper.
- **None or some:** a key-terms scene before the mechanism. Draw the term when it has parts or a shape; a text card only labels it.

## 2. Research

Use WebSearch and WebFetch to find 3–6 authoritative sources: the original paper or primary author, official documentation, standards, or a reputable textbook-style explainer. Avoid content farms and unsourced blogs.

- **Read every page you cite.** Note the specific sentences that support each claim you'll make.
- **Never cite from memory,** and never cite a page you didn't fetch.
- **Record each source** as `{ "id", "title", "url" }`. Every URL must be public.
- **If a source contradicts another,** prefer the primary one and don't teach the disputed point.
- **Leave out what the sources don't support,** even if you believe it's true.

## 3. Lesson plan

Read `${CLAUDE_PLUGIN_ROOT}/skills/visually-learn/references/lesson-template.md`, then write:
- 1–3 objectives, each a revised-Bloom verb plus knowledge, e.g. "Explain how retrieval grounds an answer in your documents".
- **The new ideas**, listed: every term, command, option or symbol the learner hasn't met. About three at most. With more, cut the video's scope to three and say what you left out; in a course, tell the user the item needs splitting.
- **The hook**, chosen by what the learner knows before the video (the template's table). Never a question they couldn't understand yet.
- The scene list, following the Merrill skeleton in the template: hook → activation → key terms (non-experts) → demonstration → pause and predict → recap → quiz.

## 4. Storyboard

Write `vla-out/<slug>/storyboard.json`.
- **The format** is defined only in `${CLAUDE_PLUGIN_ROOT}/renderer/src/storyboard.ts`. Read it.
- **A finished lesson** showing the format is `${CLAUDE_PLUGIN_ROOT}/examples/rag/storyboard.json`.
- **Smaller examples of each primitive** are in `${CLAUDE_PLUGIN_ROOT}/examples/primitives/`.
- **The examples show the JSON format only.** Never reuse their scenes, ids, analogies or wording, even when the topic matches. Design the lesson from your own plan and your own sources.

**Tell it on one example:**
- Carry one small, concrete instance (one image, one request) from hook to quiz. Each new idea happens to it.
- Real values first, then name the idea.
- Work the first step slowly and in full. Then let the rest run in one beat's `steps`, one step at a time; never jump to the end. Show the working once for each new kind of result (the first negative, the first zero).
- Never leave the picture: hook, prompts, recap and quiz get a `drawing` (`from` an earlier illustration), not a text screen.
- Draw what the question is about. If a prompt or quiz asks about something the reused drawing lacks (a lost packet, a friend's phone), add it as the scene's own `drawing.parts` and `show` it on the beat that names it; `hide` a reused part that would give the answer away. Put the scene straight after the illustration it reuses when you can: the picture then stays on screen instead of fading in again.
- A result from a step you never show gets named as such ("learned weights").
- A part laid over a reused part hides it, so draw the hidden part again on top. A highlight only shows on a labelled or uncoloured part.

| The mechanism… | Read first |
|---|---|
| Transforms a grid of numbers cell by cell (convolution, pooling, matrix multiply) | `${CLAUDE_PLUGIN_ROOT}/skills/visually-learn/references/patterns/grid-arithmetic.md` |
| Is code running: calls, recursion, a loop, a variable changing | `${CLAUDE_PLUGIN_ROOT}/skills/visually-learn/references/patterns/code-trace.md` |

**Narration:**
- Plain text, conversational, second person ("your question…"). One idea per beat.
- About 150 words a minute. A beat is usually 1–2 sentences.
- Use pointer words ("first", "then", "so") to signal steps.
- **The change starts with the beat.** A beat's `move`, `show`, `hide`, highlight and token all start the moment the beat starts. So a beat that changes the picture opens with the words that describe the change ("First, the client sends a SYN…"). Put scene-setting ("Say your browser wants a page…") in a beat of its own before it, with no move.
- **Next sentence, next step.** A beat of two sentences about two things ("Docker D manages your images. To run one, it turns to container D.") starts on the first thing: `highlight` docker-d. The second arrives with its own sentence, on a step: `"steps": [{ "show": ["container-d"], "highlight": "container-d" }]`. Never put the part the beat ends on at the beat's start. With exactly one step per later sentence, each step lands as its sentence starts; use `{}` for a sentence that changes nothing. With any other number, steps split the beat evenly, which suits several changes inside one long sentence ("Run C asks the kernel for the limits, and starts your web app"). The validator's `timing` check fails a part that arrives more than 1.5 s before the sentence that names it (1.15 s before narration, because the real voice may be slower than the estimate), unless it opens an empty scene.

**On-screen text:**
- It comes only from `label`, `title`, `term`, `gloss`, `question`, `answer` and recap `points` fields.
- Each piece is 12 words at most and never copies the narration. Prefer 1–4 words for a diagram label.
- **Commands and their output:** explain every word or symbol the learner hasn't met in one phrase, or leave it out. Drop from a command what it runs without. Easy to miss: a backslash at a line's end, `:latest`, `0.0.0.0`, `daemon`, a `#` note beside a command.
- **Output looks like the learner's own terminal.** The first time a command's output is shown, show its real lines if they fit the panel, and say which part to look at ("There are seven columns. For now, you only need two: image and status."). Cut it only when it's too long, or on later showings: put `...` everywhere something is missing (`...   IMAGE   ...   STATUS   ...`), and have the narration say it's shortened the first time. Take the real lines from a source or a run, never from memory.
- **A command's first time:** say what it's for before it's shown, then how to read it (`docker` the tool, `run` the action, `hello-world` the image), what a short name or option stands for, and what the learner should see when it works.
- **One option at a time, when its problem appears:** the server takes over the terminal, so `-d`; the page won't open, so `-p`. Never a full command first and its parts explained after.
- **A retry after an error:** run the exact sequence for real first, failure included. A failed command can leave something behind (a container that holds the name), so the retry fails too. If you can't run it, don't show it as tried: say so in `review.md`.

**Every factual beat cites:** add `sources` ids to each beat in key-terms, demonstration and recap scenes, and to every beat of a chart. Cite hook and activation beats too when they state facts.

**One focus per beat:** `highlight` names what the narration is talking about. In a drawing, list 2 or 3 parts when they act as one or the narration names them together: the server and the command it runs (`["production-server", "pull-command"]`), a thing and its label card, two copies started at once. Check every beat that `show`s more than it lights: a part that arrives faded while the narration describes it belongs in the list. Leave out background, contrast ("not the host's files") and the container around a lit part, and never list parts just because they're on screen. When a step makes the thing happen (a card lands in a box), put the `highlight` on that step, not on the beat, so it doesn't light before the thing arrives; it holds for the later steps. A code trace also marks its running line with `run` (see the code-trace pattern); that is not a highlight.

**Choosing the graphic for each scene.** A graphic must show the content; it never decorates.

| The concept is… | Use |
|---|---|
| A physical thing, or a change in one (a valve opens, a piston moves) | `illustration`: draw it and `move` the part the narration describes |
| A layout in space: a network, a route, two machines talking | `illustration`: draw the layout as it is and `move` what travels, one hop per beat |
| Steps with no real layout (a pipeline of software stages) | `flow-diagram`, 3–4 nodes; split 5 or more across two scenes |
| A loop that repeats | `cycle`, 3–6 nodes |
| Layers built on each other | `stack`, 2–6 layers |
| Numbers from a source | `chart` (`bar`, or `line` for a sequence), short `unit` |
| Code the learner will read or type | `code`, 12 lines at most |
| Two everyday options, for an analogy (activation only) | `compare` |

- **Prefer a drawing.** If the topic has a shape, a place or a physical part, draw it. A video of only boxes and arrows means you skipped this.
- **Draw the analogy** when it maps step by step onto the mechanism (two phones trading "Hello?", "Hello!", one per beat), and **draw the key term** when it names a thing (a message drawn with its fields labelled). `term-card` is for abstract ideas.
- **Illustrations** are simple line drawings on a 1600×880 canvas. Group shapes into `parts` named after what the narration mentions, and label 3–6 of them. **The renderer places labels** beside their parts, clear of other parts, lines and labels, and moves them as parts move or grow. **A scene's labels share one side** (all below, all above or all to the right), so leave the same side free around every part: about 70px below or above, with no arrow leaving through it. A stack of layers is easier to name inside its middle layer (56px tall or more). Leave out `labelAt` unless you want a label in a particular spot (inside a container, on a screen); it is then a hint, kept when clear. If `validate.ts` prints a `[label]` note, a label found no clear place: make room around that part. If it says a scene has too many labels, hide what's finished or split the scene; don't leave a box nameless.
  - **Natural shapes are curves.** Draw landforms, cells, clouds, organs and other organic outlines as `path` shapes with curves (`C`, `Q`), not polygons or rectangles; give a filled part `"fill": "fill"` for its hue's tint.
  - **Common things come from the kit**, not labelled rectangles or freehand: laptops, phones, browsers, servers, routers, databases, documents, messages, people, locks, keys. Read `${CLAUDE_PLUGIN_ROOT}/skills/visually-learn/references/kit.md` before drawing, and place them as `thing` shapes. Anything else concrete is an icon shape. Prefer a Phosphor name, which draws with a soft filled body; find names with `node "${CLAUDE_PLUGIN_ROOT}/scripts/icons.ts" <word>…`. Draw freehand only the topic's own mechanism. Never edit the kit.
  - **An object with no kit thing or icon** (a ribosome, an antibody, a yeast cell) is fetched art. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/art.ts" <word>…` and look at the sheet it prints: each candidate drawn twice, restyled into theme colours (left) and with its own colours (right). Never pick by name alone. Pick the one that most accurately shows the object; among accurate ones, prefer simple filled or outline drawings. Save it with the `save` command the script prints, into the video folder, then draw it with `{ "shape": "art", "name", "x", "y", "size" }`: `size` is its width, and the save command prints its height at a given width. Add `"detailed": true` only when the restyled version no longer clearly shows the object (a lymphocyte's nucleus, a ribosome on mRNA, hairline detail that restyling turns solid). No candidate fits? Try a synonym, then draw it freehand. A piece of the object that the narration moves or highlights on its own needs its own part.
  - A message is an `envelope` whose label is its contents (`"SYN, seq 100"`); the label travels with it. Once a message is delivered and used, `hide` it (on that beat or a step), so used messages don't pile up.
  - **Time passing** (dates, a sequence over years, "weeks later") is the scene's `timeline`: `"timeline": ["1440", "1470", "1500"]` (2–6 marks, 3 words each at most), and `"time": "1470"` on the beat where the narration gets there. The renderer draws the strip along the bottom and slides a marker to each beat's mark; keep parts and labels above y 760. For a second episode ("weeks later"), use two marks and, on the same beat, `hide` the first episode's parts and `show` the second's. Never draw a timeline by hand.
  - **Growth** is a `scale` in a move (`{ "dough": { "scale": 1.5 } }`): the part grows around its `pivot`, or the centre of its box. A part grows as a whole, so several things in one part also spread apart; to grow each in place (bubbles), make each its own part. Leave room for the grown size.
  - **Fading** (a memory weakening, a signal dimming) is an `opacity` in a move (`{ "word": { "opacity": 0.4 } }`, 0.1–1). It holds like any move; `{ "opacity": 1 }` brings it back. Fully gone is `hide`.
  - **A sketched graph or quantity** (a curve drawn by hand, not plotted from a source's numbers): set `"schematic": true` on the illustration. The renderer writes "Illustration, not real data" under it, and on any scene that reuses its drawing. Leave the axes unnumbered rather than invent a scale.
  - **Let the renderer place groups.** Things in a row, a column or a ring, a chain with arrows, or items inside a container (a cell's organelles, a basket's goods) go in the scene's `arrange` (or its `drawing`'s, in a hook, prompt, recap or quiz): `[{ "parts": ["c1", "c2", "c3"], "at": [800, 450], "arrows": true }, { "parts": ["nucleus"], "in": "cell" }]` (`as`: row, column or ring; `gap` default 40). Draw each part anywhere, with its `labelAt` relative to how you drew it: the renderer moves the part, label and all, onto its slot. Prefer this to hand-placing coordinates.
  - **An arrow says "goes to" or "becomes".** Point it the way things happen: from the maker to what it makes, from the sender to the receiver (image → container, never container → image). Read it aloud with the narration: "docker run starts web 1 from the image" is `["image", "web-one"]`. The same two things keep the same direction in every scene and video of a course. For any other meaning ("uses", "belongs to", a commit's parent), say it in the narration as the arrow appears, or draw no arrow.
  - **Arrows that branch or point back** (two containers from one image, a commit to its parent) go in the scene's (or `drawing`'s) `arrows`: `[["image", "web-one"], ["image", "web-two"]]`, from part to part. Don't draw them as lines; the renderer keeps them on the parts' edges as they move.
  - **A label on its own** ("This year", a caption beside a group) is a part with `label` and `labelAt` and no `shapes`. Never draw a dummy shape to hang a label on.
  - **Verbatim text** (code, a command, codons, a formula) is a `text` shape, `{ "shape": "text", "x", "y", "text": "git commit\ngit push", "size"? }`: a small panel sized from its text (36px font by default, about 22px per character plus padding). It's coloured as code only with a `lang` or `file`, which also draws the editor around it. Never fake text with a `grid` or rects.
  - **Commands and their output** go in a terminal, never in boxes of their own. Draw one part for the panel, `{ "id": "terminal", "shapes": [{ "shape": "terminal", "x": 20, "y": 540, "width": 1560, "rows": 5 }] }`, then one part per command or output: `{ "id": "run", "shapes": [{ "shape": "text", "in": "terminal", "text": "$ docker run hello-world" }] }`. Start a command with `$ `; lines without it are output. `show` an entry on the beat that says it: it lands under the last one, and the oldest rows slide out at the top when the panel is full. `hide` old entries to clear them. Highlight an entry by its id, and give a row the narration points at its own entry.
    - **Where it goes:** across the bottom first, as above, where editors put it: 84 characters a line, with the picture above y 520. Put it on the left instead (`"x": 20, "y": 60, "width": 820, "rows": 16`, 43 characters a line, picture from x 880) when the output is long, or the picture is tall. Choose by the longest command, the most rows on screen at once and the picture's shape, then keep it in the same place through the video; move it only between scenes, when one really needs the other.
    - **One command, one line.** Split a command only when it's too long for a terminal across the bottom, as people do when typing it: a `\` at the end of each line and one option per line. Never split it to explain it. Name its pieces with `marks` on its entry, `"marks": { "publish": "-p 8080:80" }`, and `highlight` them by name (`"publish"`) as the narration reaches each.
  - **A file, code or data** gets an editor: add `"file": "compose.yaml"` to a `text` shape (or `"lang": "json"` when it isn't in a file). Show 16 lines at most. Add `"numbers": true` only when it starts at the file's first line, and point at a line with `run`.
  - **Build the picture up as you talk.** `show` each labelled part on the beat whose narration first names it, including the answer to a question (a labelled part such as `"ack 101"`). A scene opens with at most 2 labelled things, and each beat (or each of its `steps`) adds at most 2 more. The validator's `reveal` check fails a part that appears before the narration names one of its label's words or its id. Name things plainly ("the home router", not "it"). For a value label (an address, a number), give the part an id made of the words you say (`public-address`). Parts labelled in an earlier scene are already introduced.
  - **Don't fear a full picture.** When more than 4 labelled things are on screen, a beat's highlight fades the rest, and nothing changes size unless you `scale` it. So keep the context on screen, and `hide` only what is finished (a delivered message).
- **Colour means "which side".** `color` marks what belongs together (the client and its messages one hue, the server another), the same in every scene, 2–4 hues a lesson. Leave shared or abstract things uncoloured.
- **Icons** (`icon` on a node, layer or panel) only for concrete things with a recognisable look.
- **Prompts** have a question beat with `pauseSeconds` (4–6), then an answer beat; `answer` is a short phrase shown on that beat. A quiz has an ask beat and an answer beat per item.

**Before moving on from a scene, go through it beat by beat.** Picture and voice disagreeing is the fault reviewers find most. At each sentence, list what is on screen and ask:
- Is all of it, labels included, already true? Nothing is drawn before the sentence that downloads, creates or stops it, and every value, name or edit the voice mentions is there to see.
- Does the scene open in the state the last one ended in? If not, the voice says what changed ("we've removed that container").
- Is it a what-if? Then the voice says so ("suppose the server had crashed"), and the next scene goes back to what really happened.

## 5. Validate and self-review (before any money is spent)

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/validate.ts" vla-out/<slug>/storyboard.json
```

Fix every error and run it again until it prints `OK`. Judge every `[highlight]` note too: if the part it names is half of what the narration describes, light both; if it's background or contrast, leave it. For an `[arrows]` note, read the arrow aloud and flip it if it says the reverse of what happens. For a `[typed]` note, show the command or option on the beat that says to type it. Then render the review frames and lint what they drew:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/stills.ts" vla-out/<slug>/storyboard.json vla-out/<slug>/stills --scale=0.5
node "${CLAUDE_PLUGIN_ROOT}/scripts/lint.ts" vla-out/<slug>/storyboard.json vla-out/<slug>/stills
```

Each beat (and each step) gets three frames in one fast render: `-start` while its change is still moving, `-mid` and `-end` once it has settled. Each frame comes with its measured geometry. Half scale keeps the review cheap and doesn't change the geometry. `lint.ts` flags overlaps, glows crowding neighbours, text that overflows or breaks mid-word, things outside the safe area, and parts left parked. A flag is a candidate, not a verdict.

**The review loop.** At most 2 rounds:
1. **Critic.** Brief a fresh subagent (Agent tool) as `${CLAUDE_PLUGIN_ROOT}/skills/visually-learn/references/critic.md` says, with the frames it lists (not all of them), each beat's narration and highlight, and the lint flags. It rules each flag and adds what geometry can't measure, then returns JSON.
2. **Fix.** Fix what it found by editing `storyboard.json` only. Never edit the renderer, the kit or the theme during a run.
3. **Check again.** Validate, render the stills again and lint again.

Whatever is still open after round 2 goes in `vla-out/<slug>/review.md`, as `critic.md` describes.

Then check the judged items in `${CLAUDE_PLUGIN_ROOT}/skills/visually-learn/references/rubric.md` yourself, including that every claim matches the source it cites.

**The mute test.** Give a fresh subagent (`model: "sonnet"`) only the `-end` frame paths, in order, with no storyboard, narration or topic. It must explain the mechanism from the pictures alone and name any confusing frame. Fix what it misses in the drawing, not the narration.

After any change to the storyboard, validate and render its stills again before moving on (`stills.ts … <scene-id>` renders one scene). Never narrate a version you haven't looked at. Say briefly what you fixed.

## 6. Narrate

With a key, tell the user how many characters will be sent to ElevenLabs (the sum of every beat's `narration`). Without one, say it's the free local voice. Then run:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/tts.ts" vla-out/<slug>/storyboard.json &&
node "${CLAUDE_PLUGIN_ROOT}/scripts/validate.ts" vla-out/<slug>/storyboard.json &&
node "${CLAUDE_PLUGIN_ROOT}/scripts/captions.ts" vla-out/<slug>/storyboard.json &&
node "${CLAUDE_PLUGIN_ROOT}/scripts/sources.ts" vla-out/<slug>/storyboard.json
```

- When the ElevenLabs credits run out, `tts.ts` narrates the whole video with the free local voice and says so. Pass that on to the user.
- **If `tts.ts` fails** (bad key, network), stop. Don't run the commands after it: captions and sources need real audio timings. Tell the user the error and that rerunning step 6 resumes, since finished beats are cached.
- `tts.ts` writes each beat's audio and exact duration into the storyboard, and caches by content. After an edit, only changed beats (and their neighbours) are sent again.
- Validate again, because real durations replace the estimates. If a limit is now exceeded, shorten the narration and narrate again.

## 7. Render and check

Render from the plugin root, because Remotion reads its config from the folder it runs in. Use absolute output paths:

```bash
OUT="$PWD/vla-out/<slug>"
(cd "${CLAUDE_PLUGIN_ROOT}" && npx remotion render Lesson "$OUT/video.mp4" --props="$OUT/storyboard.json" --public-dir="$OUT" ${REMOTION_LICENSE_KEY:+--license-key="$REMOTION_LICENSE_KEY"})
node "${CLAUDE_PLUGIN_ROOT}/scripts/smoke.ts" vla-out/<slug>
node "${CLAUDE_PLUGIN_ROOT}/scripts/stills.ts" vla-out/<slug>/storyboard.json vla-out/<slug>/final-frames
node "${CLAUDE_PLUGIN_ROOT}/scripts/lint.ts" vla-out/<slug>/storyboard.json vla-out/<slug>/final-frames
```

The smoke test confirms the audio, video length, captions and sources agree. Fix anything it reports. The real narration moved the beat boundaries, so lint runs again on the final timings. Add any new flag the step 5 loop didn't already settle to `review.md`.

**Remotion licence:** Remotion is free for individuals and small companies, and larger companies need a company licence (remotion.dev/license).
- Pass a licence key only when the user has set `REMOTION_LICENSE_KEY` themselves, as the command above does.
- Never pass `free-license` on the user's behalf: it declares that the user qualifies.
- Without a key, Remotion sends no render telemetry. With one, it reports each render to Remotion (remotion.dev/docs/telemetry).

## 8. Report

Give the user:
- The path to `video.mp4`, its length and scene count.
- A note that `video.srt` holds the closed captions; most players load it automatically when it sits next to the video.
- The sources list.
- Anything you left out because the sources didn't support it.
- What the review loop fixed, and every open issue in `review.md` (or that there are none). Never hide one.

On the first run in a session, mention the Remotion licence note in one line.
