import { Composition, type CalculateMetadataFunction } from "remotion";
import "./fonts.ts";
import { Lesson } from "./Lesson.tsx";
import { FPS, Storyboard, totalFrames } from "./storyboard.ts";

const calculateMetadata: CalculateMetadataFunction<Storyboard> = ({ props }) => ({
  durationInFrames: totalFrames(props),
});

export const RemotionRoot: React.FC = () => (
  <Composition
    id="Lesson"
    component={Lesson}
    schema={Storyboard}
    calculateMetadata={calculateMetadata}
    durationInFrames={60}
    fps={FPS}
    width={1920}
    height={1080}
    defaultProps={{
      lesson: {
        topic: "Preview",
        learner: { prior: "none", goal: "gist" },
        objectives: ["Preview a storyboard"],
        sources: [],
      },
      video: {
        scenes: [
          {
            id: "preview",
            role: "hook",
            primitive: "title",
            title: "Pass a storyboard with --props",
            beats: [{ narration: "Pass a storyboard with props." }],
          },
        ],
      },
    }}
  />
);
