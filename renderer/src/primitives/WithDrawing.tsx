import { AbsoluteFill } from "remotion";
import { SAFE_AREA, drawingBox, fitDrawing } from "../layout.ts";
import { kit } from "../kit.ts";
import { drawingOf } from "../motion.ts";
import type { Scene } from "../storyboard.ts";
import { theme } from "../theme.ts";
import { Canvas, SchematicNote } from "./Illustration.tsx";

// Never leave the picture (SPEC "One example, told well"): the scene's text sits in a band across the top,
// and the drawing stays on screen below it. What fits is the drawing's own box (its visible parts and labels), not the
// whole canvas, so a drawing that used part of the canvas isn't shrunk for room it never needed (T29).
const BAND = { top: 80, height: 260 };
const DRAWING_TOP = BAND.top + BAND.height + 10;
const ROOM = { x: SAFE_AREA.x, y: DRAWING_TOP, width: SAFE_AREA.width, height: 975 - DRAWING_TOP };
const WHOLE = { x: 0, y: 0, width: SAFE_AREA.width, height: SAFE_AREA.height };
const thingBox = (name: string) => kit.get(name)?.box;

export const WithDrawing: React.FC<{ scenes: Scene[]; scene: Scene; children: React.ReactNode }> = ({ scenes, scene, children }) => {
  const { parts, base, hidden, arrows, timeline, mark, schematic } = drawingOf(scenes, scene);
  // A timeline owns the canvas's bottom band, so a drawing with one keeps the whole canvas.
  const content = (!timeline && drawingBox(parts, base, hidden, thingBox)) || WHOLE;
  const { scale, dx, dy } = fitDrawing(content, ROOM);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `translate(${dx}px, ${dy}px) scale(${scale})`, transformOrigin: "0 0" }}>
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
