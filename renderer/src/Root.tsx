import { Composition, staticFile, type CalculateMetadataFunction } from "remotion";
import "./fonts.ts";
import { Lesson } from "./Lesson.tsx";
import { FPS, Storyboard, totalFrames, withArtBoxes } from "./storyboard.ts";

// Fetched art's proportions come from its credit file in the public dir (ADR 0008), read once before rendering.
const calculateMetadata: CalculateMetadataFunction<Storyboard> = async ({ props }) => ({
  durationInFrames: totalFrames(props),
  props: await withArtBoxes(Storyboard.parse(props), async (name) => (await (await fetch(staticFile(`art/${name}.json`))).json()).box),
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
