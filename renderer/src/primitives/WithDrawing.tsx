import { AbsoluteFill } from "remotion";
import { SAFE_AREA } from "../layout.ts";
import { drawingOf } from "../motion.ts";
import type { Scene } from "../storyboard.ts";
import { theme } from "../theme.ts";
import { Canvas, SchematicNote } from "./Illustration.tsx";

// Never leave the picture (SPEC "One example, told well"): the scene's text sits in a band across the top,
// and the drawing, scaled to fit below it, stays on screen.
const BAND = { top: 80, height: 260 };
const SCALE = 0.71;
const DRAWING_TOP = BAND.top + BAND.height + 10;

export const WithDrawing: React.FC<{ scenes: Scene[]; scene: Scene; children: React.ReactNode }> = ({ scenes, scene, children }) => {
  const { parts, base, hidden, arrows, timeline, mark, schematic } = drawingOf(scenes, scene);
  const dx = (1920 - SAFE_AREA.width * SCALE) / 2 - SAFE_AREA.x * SCALE;
  const dy = DRAWING_TOP - SAFE_AREA.y * SCALE;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `translate(${dx}px, ${dy}px) scale(${SCALE})`, transformOrigin: "0 0" }}>
        <Canvas parts={parts} beats={scene.beats} base={base} hidden={hidden} arrows={arrows} timeline={timeline} mark={mark} />
      </AbsoluteFill>
      {schematic && <SchematicNote />}
      <div
        style={{
          position: "absolute", left: SAFE_AREA.x, width: SAFE_AREA.width, top: BAND.top, height: BAND.height,
          display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 20,
          fontFamily: theme.font, textAlign: "center",
        }}
      >
        {children}
      </div>
    </AbsoluteFill>
  );
};
