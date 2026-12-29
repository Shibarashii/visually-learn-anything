<h1 align="center">
  <img src="docs/brand/lockup.svg#gh-light-mode-only" alt="Visually Learn Anything" width="410">
  <img src="docs/brand/lockup-dark.svg#gh-dark-mode-only" alt="Visually Learn Anything" width="410">
</h1>

https://github.com/user-attachments/assets/d508a600-e3f3-494d-a0de-8ad82cae3bd5

A Claude Code plugin that turns "how does X work?" into a short narrated explainer video. You get an MP4, closed captions (`video.srt`) and a list of the sources it was built from.

Claude asks two questions about you, researches the topic from real sources, plans a lesson, and writes a storyboard. The plugin then checks the storyboard against evidence-based instructional design rules, narrates it and renders it. Every fact in the video cites a source you can follow.

For a whole subject rather than one mechanism, a second command builds a course: modules of short lessons, each with videos, readings, hands-on practice and a self-marking check, in the order the subject's topics depend on each other.

## Contents

- [Samples](#samples)
- [What makes it different](#what-makes-it-different)
- [Requirements](#requirements)
- [Setup](#setup)
- [Usage](#usage)
  - [A course](#a-course)
- [Costs and first run](#costs-and-first-run)
- [Development](#development)
- [Licences](#licences)

## Samples

Each video below was made by the plugin from a single prompt. Turn on the sound: the narration is the lesson.

<table>
<tr>
<td width="50%">

**How nested if statements work**<br>
*Knows some Python, wants to use it · 4:13*

https://github.com/user-attachments/assets/547de670-9b16-4fcc-b359-3e5fd739f8f5

</td>
<td width="50%">

**How does city water reach your tap?**<br>
*New to the topic, wants the gist · 3:32*

https://github.com/user-attachments/assets/ca992a63-7fff-425e-9776-6e2ffd15eda8

</td>
</tr>
<tr>
<td width="50%">

**How recursion works in the background**<br>
*Knows some Python, wants the gist · 3:30*

https://github.com/user-attachments/assets/45881912-4563-4daa-8729-5ca0fc6b3109

</td>
<td width="50%">

**How does spaced repetition help you remember?**<br>
*Knows a little, wants the gist · 2:46*

https://github.com/user-attachments/assets/71632ed0-ecb3-4e35-80a3-4b586bc784ef

</td>
</tr>
</table>

## What makes it different

- **Structured by learning research, not vibes.** Lessons follow Merrill's *First Principles of Instruction*: a hook, an analogy to what you know, key terms, a step-by-step demonstration, a pause-and-predict question, a recap and a short quiz. Mayer's multimedia principles shape the screen: short labels instead of printed narration, one highlight per step, and visuals that change exactly when the narration describes them. A validator enforces the mechanical rules before any money is spent on narration.
- **Visuals that show the content.** Flow diagrams with a token that travels each step, cycles, layer stacks, cited charts, side-by-side comparisons, code, and simple line drawings whose parts move as they're described. Nothing decorative, no background music, no talking heads.
- **Fitted to you.** A beginner who wants the gist gets a 2–3 minute video with key terms. An expert who wants to use it gets a deeper 4–6 minute video with a worked example and no key terms.
- **Captions are accessible but optional.** They ship as a sidecar `.srt` file (WCAG 2.2 SC 1.2.2), never burned into the picture.

## Requirements

- [Claude Code](https://code.claude.com)
- Node.js 22.18 or newer
- An [ElevenLabs](https://elevenlabs.io) API key for narration (optional: without one, a free local voice narrates instead)

## Setup

### Install from the marketplace

In Claude Code, add this repository as a plugin marketplace and install the plugin:

```
/plugin marketplace add Shibarashii/visually-learn-anything
/plugin install visually-learn-anything@visually-learn-anything
```

Restart Claude Code if it asks you to. The first run installs the plugin's Node packages and headless Chrome. For ElevenLabs narration, set your key as in step 2 below; without one, the free local voice narrates.

### Install from a clone

Use this to work on the plugin, or to pin a copy of it.

1. Get the plugin and install its dependencies:

   ```bash
   git clone https://github.com/Shibarashii/visually-learn-anything.git
   cd visually-learn-anything && npm ci
   ```

2. Optional: put your ElevenLabs key in the environment, or in a `.env` file in the folder where you'll run Claude Code. [`.env.example`](.env.example) lists every setting; copy it to `.env` and uncomment what you need:

   ```bash
   ELEVENLABS_API_KEY=your-key-here
   ```

   Optionally set `ELEVENLABS_VOICE_ID` to use a different voice. Never commit your `.env` file.

   Without a key, the free local [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) voice narrates on your CPU. To use it even when you have a key, set `VLA_TTS_ENGINE=local`. Voices and options are in [docs/narration.md](docs/narration.md).

3. Start Claude Code with the plugin, from the folder you want the videos in:

   ```bash
   claude --plugin-dir /path/to/visually-learn-anything
   ```

   Replace `/path/to/visually-learn-anything` with where you cloned it (from inside that folder, `claude --plugin-dir .` works too).

## Usage

```
/visually-learn-anything:visually-learn how does RAG work
```

Claude asks about your prior knowledge and your goal, then works through research, the storyboard, checks, narration and rendering. The output lands in `./vla-out/<topic>/`:

- `video.mp4`: the video.
- `video.srt`: closed captions. Most players load them automatically when they sit next to the video.
- `sources.md`: every source cited, with the scenes that cite it.
- `storyboard.json`: the lesson itself, if you want to tweak and re-render.

### A course

```
/visually-learn-anything:visually-learn-course how the internet works
```

Claude asks about you and how much time you have, offers a short pre-quiz to skip what you already know, and shows an outline (modules, minutes, number of videos and narration cost) for you to approve before anything is generated. It then builds one module per run: a few lessons of about 30 minutes each, with the videos and readings each objective needs, a hands-on practice where you should do the task yourself, and a short check at the end, then a self-marking module quiz. Take the module, paste the quiz's results back into the chat, and ask for the next module when you're ready. Everything lands in `./vla-out/<course>/`; open its `index.html` to start. The pages work offline.

See something wrong? Press **Something's off here** on any page. It saves the video's time, or your place on the page, with an optional note. Your flags stay in your browser until you copy them: they're added to the module quiz's **Copy results**, or use **Copy flags** in the same window. Paste them into the chat and Claude fixes them.

## Costs and first run

- **Narration** is the only part that can cost money, and only with ElevenLabs; the local voice is free. A 2–3 minute video is about 2,000 characters of ElevenLabs text. Claude tells you the count before narrating, and unchanged sentences are cached, so re-renders after small edits cost little.
- **Disk:** about 300 MB of Node packages, plus about 240 MB for the headless Chrome that Remotion downloads on the first render, and about 90 MB for the Kokoro model on the first local narration.
- **Time:** a 3-minute video renders in about a minute on a recent laptop, after a few minutes of research and checking.

## Development

```bash
npm ci
node --test                                      # all tests
npx tsc --noEmit                                 # type check
node scripts/validate.ts examples/rag/storyboard.json
npx remotion studio --props=examples/rag/storyboard.json
```

To render the golden example yourself:

```bash
mkdir -p vla-out/rag && cp examples/rag/storyboard.json vla-out/rag/
node scripts/tts.ts vla-out/rag/storyboard.json            # add --engine=local for the free voice
node scripts/captions.ts vla-out/rag/storyboard.json
node scripts/sources.ts vla-out/rag/storyboard.json
npx remotion render Lesson vla-out/rag/video.mp4 --props=vla-out/rag/storyboard.json --public-dir=vla-out/rag
node scripts/smoke.ts vla-out/rag
```

The design, the research behind each rule, and the architecture decisions are in [claude/SPEC.md](claude/SPEC.md) and [claude/adr/](claude/adr/).

To report a problem or send a change, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Licences

This project is MIT-licensed. It depends on software under other licences:

- **[Remotion](https://www.remotion.dev)** renders the video. Remotion is source-available, **not** open source: it's free for individuals and small companies, and larger companies need a [company licence](https://www.remotion.dev/docs/license). If you have a licence key, set `REMOTION_LICENSE_KEY` and the plugin passes it to the renderer. Without a key, Remotion sends no render telemetry; with one, it reports each render to Remotion ([details](https://www.remotion.dev/docs/telemetry)).
- **[Google Sans Flex](https://fonts.google.com/specimen/Google+Sans+Flex)** and **[JetBrains Mono](https://www.jetbrains.com/lp/mono/)** fonts, via Fontsource, are under the SIL Open Font License 1.1.
- **[Phosphor](https://phosphoricons.com)** icons are under the MIT licence.
- Narration is generated by ElevenLabs under your own ElevenLabs account and its terms, or locally by [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache-2.0) through `kokoro-js` (Apache-2.0), which bundles espeak-ng (GPL-3.0) for pronunciation.
