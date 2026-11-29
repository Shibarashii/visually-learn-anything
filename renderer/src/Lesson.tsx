import { Audio } from "@remotion/media";
import { AbsoluteFill, Series, staticFile } from "remotion";
import { beatSeconds, type Beat, type Scene, type Storyboard } from "./storyboard.ts";
import { Title } from "./primitives/Title.tsx";

export const FPS = 30;

// Rounded up per beat so a narration clip is never cut short, and scene lengths add up
// exactly to the composition length (temporal contiguity: each visual lasts as long as its words).
const beatFrames = (beat: Beat) => Math.ceil(beatSeconds(beat) * FPS);
const sceneFrames = (scene: Scene) => scene.beats.reduce((frames, beat) => frames + beatFrames(beat), 0);
export const totalFrames = (storyboard: Storyboard) =>
  storyboard.video.scenes.reduce((frames, scene) => frames + sceneFrames(scene), 0);

export const Lesson: React.FC<Storyboard> = ({ video }) => (
  <AbsoluteFill style={{ backgroundColor: "#0f172a" }}>
    <Series>
      {video.scenes.map((scene) => (
        <Series.Sequence key={scene.id} name={scene.id} durationInFrames={sceneFrames(scene)}>
          <Title title={scene.title} />
          <Series>
            {scene.beats.map((beat, i) => (
              <Series.Sequence key={i} name={`${scene.id}-${i + 1}`} durationInFrames={beatFrames(beat)}>
                {beat.audio ? <Audio src={staticFile(beat.audio)} /> : null}
              </Series.Sequence>
            ))}
          </Series>
        </Series.Sequence>
      ))}
    </Series>
  </AbsoluteFill>
);
