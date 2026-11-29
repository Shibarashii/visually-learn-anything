import { Audio } from "@remotion/media";
import { AbsoluteFill, Series, staticFile } from "remotion";
import { beatFrames, sceneFrames, type Storyboard } from "./storyboard.ts";
import { Title } from "./primitives/Title.tsx";

export const Lesson: React.FC<Storyboard> = ({ video }) => (
  <AbsoluteFill style={{ backgroundColor: "#0f172a" }}>
    <Series>
      {video.scenes.map((scene) => (
        <Series.Sequence key={scene.id} name={scene.id} durationInFrames={sceneFrames(scene)}>
          {/* ponytail: non-title primitives show a placeholder until T5/T6 build them */}
          <Title title={scene.primitive === "title" ? scene.title : `${scene.primitive}: ${scene.id}`} />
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
