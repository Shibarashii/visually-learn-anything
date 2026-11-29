import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { theme } from "../theme.ts";

// Headline sizing follows Remotion's video-layout guidance (≥84px at 1080 wide, scaled to 1920).
export const Title: React.FC<{ title: string }> = ({ title }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 15], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "100px 160px" }}>
      <h1
        style={{
          opacity,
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
