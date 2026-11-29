import { Composition, type CalculateMetadataFunction } from "remotion";
import { FPS, Lesson, totalFrames } from "./Lesson.tsx";
import { Storyboard } from "./storyboard.ts";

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
      lesson: { topic: "Preview" },
      video: {
        scenes: [
          {
            id: "preview",
            primitive: "title",
            title: "Pass a storyboard with --props",
            beats: [{ narration: "Preview.", durationInSeconds: 2 }],
          },
        ],
      },
    }}
  />
);
