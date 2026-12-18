#!/usr/bin/env bash
# Builds the README hero video: the demo storyboard rendered by the lesson renderer, with a real clip from each
# showcase video played inside its example scene's frame. Run from the repo root after npm ci; needs ffmpeg and
# ELEVENLABS_API_KEY (or pass --engine=local through TTS_ARGS). Writes vla-out/hero/hero.mp4 (under 10 MB, for a
# GitHub upload). The showcase renders are local only (showcase/ is gitignored).
set -euo pipefail
out=vla-out/hero
mkdir -p "$out"
cp docs/brand/hero/storyboard.json "$out/storyboard.json"
node scripts/tts.ts "$out/storyboard.json" ${TTS_ARGS:-}
npx remotion render Lesson "$out/demo.mp4" --props="$out/storyboard.json" --public-dir="$out" --log=error

# Clips: one sentence each, cut on caption boundaries (video.srt). Their lengths are the scenes' pauseSeconds.
nested=showcase/how-nested-if-statements-work/video.mp4             # 2:03.733–2:12.133 "Swap in 110 for height…"
water=showcase/how-does-city-water-reach-your-tap/video.mp4          # 0:44.400–0:55.213 "Next, a pump lifts it…"

# A clip fills its frame's inside (the 1280×720 rect at 320,210, inset past the rounded corners). Its first frame
# shows as a poster once the frame has settled (0.5 s), and it plays when the scene's narration ends. The timings
# come from the narrated storyboard; this prints each clip's filters and the outro's start.
# The clips' sound is played "through a speaker" (thinner, a little room, a little quieter), so their voice reads as the
# example playing, not as the demo's narrator, though both are the same voice.
export SPEAKER="highpass=f=350,lowpass=f=3800,aecho=0.8:0.6:25|45:0.25|0.15,volume=2.4"
read -r -d '' filters < <(node -e '
const SPEAKER = process.env.SPEAKER;
import("./renderer/src/storyboard.ts").then((m) => {
  const s = require("./'"$out"'/storyboard.json"), at = {};
  let f = m.INTRO_FRAMES;
  for (const sc of s.video.scenes) { at[sc.id] = [f / m.FPS, sc.beats[0].durationInSeconds, sc.beats[0].pauseSeconds]; f += m.sceneFrames(sc); }
  const clip = (input, id, tag, main) => {
    const [start, say, len] = at[id], from = start + 0.5, play = start + say;
    return `[${input}:v]scale=1260:709,tpad=start_duration=${say - 0.5}:start_mode=clone,setpts=PTS-STARTPTS+${from}/TB[${tag}v];
      [${input}:a]${SPEAKER},adelay=delays=${Math.round(play * 1000)}:all=1[${tag}a];
      [${main}][${tag}v]overlay=330:216:eof_action=pass:enable=\x27between(t,${from},${play + len})\x27[${main}${tag}];`;
  };
  console.log(`[0:v]split[m][p]; [p]crop=540:80:690:120[blank]; [m][blank]overlay=690:600:enable=\x27gte(t,${f / m.FPS})\x27[o];`);
  console.log(clip(1, "example-nested", "n", "o"), clip(2, "example-water", "w", "on"));
})') || true

# The outro's "Sources are listed with this video" line is covered (first filter line above) with a patch of empty
# background from the same frame, so it ends on the logo alone.
ffmpeg -y -v error \
  -i "$out/demo.mp4" -ss 123.733 -to 132.133 -i "$nested" -ss 44.400 -to 55.213 -i "$water" \
  -filter_complex "$filters [onw]format=yuv420p[v]; [0:a][na][wa]amix=inputs=3:duration=first:normalize=0[a]" \
  -map "[v]" -map "[a]" -c:v libx264 -preset slow -crf 23 -maxrate 1500k -bufsize 3000k \
  -c:a aac -b:a 128k -movflags +faststart "$out/hero.mp4"
ls -l "$out/hero.mp4"
