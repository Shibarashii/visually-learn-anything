import { AbsoluteFill, Series } from "remotion";
import type { Scene, Storyboard } from "./storyboard.ts";
import { Title } from "./primitives/Title.tsx";

export const FPS = 30;

// Rounded per beat, so the scene lengths add up exactly to the composition length.
const beatFrames = (seconds: number) => Math.max(1, Math.round(seconds * FPS));
export const sceneFrames = (scene: Scene) =>
  scene.beats.reduce((frames, beat) => frames + beatFrames(beat.durationInSeconds), 0);
export const totalFrames = (storyboard: Storyboard) =>
  storyboard.video.scenes.reduce((frames, scene) => frames + sceneFrames(scene), 0);

export const Lesson: React.FC<Storyboard> = ({ video }) => (
  <AbsoluteFill style={{ backgroundColor: "#0f172a" }}>
    <Series>
      {video.scenes.map((scene) => (
        <Series.Sequence key={scene.id} name={scene.id} durationInFrames={sceneFrames(scene)}>
          <Title title={scene.title} />
        </Series.Sequence>
      ))}
    </Series>
  </AbsoluteFill>
);
