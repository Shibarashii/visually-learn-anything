import { AbsoluteFill, useCurrentFrame } from "remotion";
import { enter } from "../motion.ts";
import type { Scene } from "../storyboard.ts";
import { theme } from "../theme.ts";
import { WithDrawing } from "./WithDrawing.tsx";

// Headline sizing follows Remotion's video-layout guidance (≥84px at 1080 wide, scaled to 1920).
type TitleScene = Extract<Scene, { primitive: "title" }>;

export const Title: React.FC<{ scenes: Scene[]; scene: TitleScene }> = ({ scenes, scene }) => {
  const frame = useCurrentFrame();
  const { title } = scene;
  if (scene.drawing) {
    return (
      <WithDrawing scenes={scenes} scene={scene}>
        <h1 style={{ ...enter(frame), margin: 0, color: theme.text, fontSize: 96, fontWeight: 700, lineHeight: 1.1 }}>{title}</h1>
      </WithDrawing>
    );
  }

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "100px 160px" }}>
      <h1
        style={{
          ...enter(frame),
          margin: 0,
          color: theme.text,
          fontFamily: theme.font,
          fontSize: 150,
          fontWeight: 700,
          lineHeight: 1.1,
          textAlign: "center",
        }}
      >
        {title}
      </h1>
    </AbsoluteFill>
  );
};
