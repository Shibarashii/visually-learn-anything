import { Audio } from "@remotion/media";
import { AbsoluteFill, Series, staticFile } from "remotion";
import { beatFrames, sceneFrames, type Storyboard } from "./storyboard.ts";
import { FlowDiagram } from "./primitives/FlowDiagram.tsx";
import { Title } from "./primitives/Title.tsx";
import { theme } from "./theme.ts";

export const Lesson: React.FC<Storyboard> = ({ video }) => (
  <AbsoluteFill style={{ backgroundColor: theme.background }}>
    <Series>
      {video.scenes.map((scene) => (
        <Series.Sequence key={scene.id} name={scene.id} durationInFrames={sceneFrames(scene)}>
          {scene.primitive === "title" ? (
            <Title title={scene.title} />
          ) : scene.primitive === "flow-diagram" ? (
            <FlowDiagram scene={scene} />
          ) : (
            // ponytail: the remaining primitives show a placeholder until T6/T7 build them
            <Title title={`${scene.primitive}: ${scene.id}`} />
          )}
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
