import { AbsoluteFill, useCurrentFrame } from "remotion";
import { SAFE_AREA, drawingBox, fitDrawing } from "../layout.ts";
import { kit } from "../kit.ts";
import { continues, crowdBeats, drawingOf, expandSteps, labelPlan, settle, shownAfter } from "../motion.ts";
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

// Where a scene draws its drawing: an illustration as drawn, a reused drawing fitted under the band.
// A timeline owns the canvas's bottom band, so a drawing with one keeps the whole canvas.
const placement = (scenes: Scene[], scene: Scene) => {
  if (scene.primitive === "illustration") return { scale: 1, dx: 0, dy: 0 };
  const { parts, base, hidden, arrows, timeline } = drawingOf(scenes, scene);
  if (timeline) return fitDrawing(WHOLE, ROOM);
  // Fit what this scene ever shows: a reused part it hides from the start, or a part it never shows, takes no room.
  // Labels count where Canvas actually places them on each beat (same beats, same plan), not where they were drawn.
  const beats = crowdBeats(parts, expandSteps(scene.beats), hidden, base);
  const shown = shownAfter(beats, hidden);
  const unseen = parts.map((p) => p.id).filter((id) => !beats.some((_, i) => shown(id, i)));
  const labels = labelPlan(parts, beats, base, hidden, arrows, false).boxes;
  return fitDrawing(drawingBox(parts, base, unseen, thingBox, labels) || WHOLE, ROOM);
};

export const WithDrawing: React.FC<{ scenes: Scene[]; scene: Scene; children: React.ReactNode }> = ({ scenes, scene, children }) => {
  const frame = useCurrentFrame();
  const { parts, base, hidden, arrows, timeline, mark, schematic } = drawingOf(scenes, scene);
  const to = placement(scenes, scene);
  // Same picture as the scene before: glide it from there to here, rather than fading the whole screen out and in.
  const before = continues(scenes, scene);
  const from = before ? placement(scenes, before) : to;
  const t = before ? settle(frame) : 1;
  const [scale, dx, dy] = [from.scale + (to.scale - from.scale) * t, from.dx + (to.dx - from.dx) * t, from.dy + (to.dy - from.dy) * t];
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `translate(${dx}px, ${dy}px) scale(${scale})`, transformOrigin: "0 0" }}>
        <Canvas parts={parts} beats={scene.beats} base={base} hidden={hidden} arrows={arrows} timeline={timeline} mark={mark} still={Boolean(before)} />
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
