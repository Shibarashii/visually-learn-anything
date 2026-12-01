import { Audio } from "@remotion/media";
import { AbsoluteFill, Series, staticFile } from "remotion";
import { beatFrames, sceneFrames, type Scene, type Storyboard } from "./storyboard.ts";
import { Chart } from "./primitives/Chart.tsx";
import { Code } from "./primitives/Code.tsx";
import { Compare } from "./primitives/Compare.tsx";
import { Cycle } from "./primitives/Cycle.tsx";
import { FlowDiagram } from "./primitives/FlowDiagram.tsx";
import { Illustration } from "./primitives/Illustration.tsx";
import { Prompt } from "./primitives/Prompt.tsx";
import { Quiz } from "./primitives/Quiz.tsx";
import { Recap } from "./primitives/Recap.tsx";
import { Stack } from "./primitives/Stack.tsx";
import { TermCard } from "./primitives/TermCard.tsx";
import { Title } from "./primitives/Title.tsx";
import { theme } from "./theme.ts";
import { Geometry } from "./geometry.tsx";

const Primitive: React.FC<{ scenes: Scene[]; scene: Scene }> = ({ scenes, scene }) => {
  switch (scene.primitive) {
    case "title": return <Title scenes={scenes} scene={scene} />;
    case "term-card": return <TermCard scene={scene} />;
    case "flow-diagram": return <FlowDiagram scene={scene} />;
    case "prompt": return <Prompt scenes={scenes} scene={scene} />;
    case "quiz": return <Quiz scenes={scenes} scene={scene} />;
    case "recap": return <Recap scenes={scenes} scene={scene} />;
    case "compare": return <Compare scene={scene} />;
    case "code": return <Code scene={scene} />;
    case "illustration": return <Illustration scene={scene} />;
    case "cycle": return <Cycle scene={scene} />;
    case "stack": return <Stack scene={scene} />;
    case "chart": return <Chart scene={scene} />;
  }
};

export const Lesson: React.FC<Storyboard> = ({ video }) => (
  <AbsoluteFill data-geo-root style={{ backgroundColor: theme.background }}>
    <Series>
      {video.scenes.map((scene) => (
        <Series.Sequence key={scene.id} name={scene.id} durationInFrames={sceneFrames(scene)}>
          <Primitive scenes={video.scenes} scene={scene} />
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
    <Geometry />
  </AbsoluteFill>
);
