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

const Primitive: React.FC<{ scene: Scene }> = ({ scene }) => {
  switch (scene.primitive) {
    case "title": return <Title title={scene.title} />;
    case "term-card": return <TermCard scene={scene} />;
    case "flow-diagram": return <FlowDiagram scene={scene} />;
    case "prompt": return <Prompt scene={scene} />;
    case "quiz": return <Quiz scene={scene} />;
    case "recap": return <Recap scene={scene} />;
    case "compare": return <Compare scene={scene} />;
    case "code": return <Code scene={scene} />;
    case "illustration": return <Illustration scene={scene} />;
    case "cycle": return <Cycle scene={scene} />;
    case "stack": return <Stack scene={scene} />;
    case "chart": return <Chart scene={scene} />;
  }
};

export const Lesson: React.FC<Storyboard> = ({ video }) => (
  <AbsoluteFill style={{ backgroundColor: theme.background }}>
    <Series>
      {video.scenes.map((scene) => (
        <Series.Sequence key={scene.id} name={scene.id} durationInFrames={sceneFrames(scene)}>
          <Primitive scene={scene} />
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
