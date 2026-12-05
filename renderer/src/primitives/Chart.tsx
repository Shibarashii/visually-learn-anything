import { AbsoluteFill, interpolateColors, useCurrentFrame } from "remotion";
import { LINE_HEIGHT, SAFE_AREA, formatValue, layoutChart } from "../layout.ts";
import { enter, settle, useHighlight, CROWD } from "../motion.ts";
import type { Scene } from "../storyboard.ts";
import { theme } from "../theme.ts";

type ChartScene = Extract<Scene, { primitive: "chart" }>;

// Numbers compared (relational graphic): bars or a line from a zero baseline, each value written on its
// bar or point so no axis needs reading, and no gridlines (coherence). A beat's `highlight` names a point.
export const Chart: React.FC<{ scene: ChartScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { bars, baseline, slot, labelFont } = layoutChart(scene.points);
  const { focus, readable } = useHighlight(scene.beats, () => scene.points.length > CROWD);
  const grow = (i: number) => settle(frame - i * 3);
  const centre = (i: number) => bars[i].x + bars[i].width / 2;
  const tip = (i: number) => ({ x: centre(i), y: baseline - bars[i].height * grow(i) });
  const mark = (id: string) => interpolateColors(focus(id), [0, 1], [theme.line, theme.accent]);
  const text = (id: string) => interpolateColors(focus(id), [0, 1], [interpolateColors(readable(id), [0, 1], [theme.textDim, theme.text]), theme.accent]);

  return (
    <AbsoluteFill style={enter(frame)}>
      <svg width="100%" height="100%" style={{ position: "absolute" }}>
        <line x1={SAFE_AREA.x} y1={baseline} x2={SAFE_AREA.x + SAFE_AREA.width} y2={baseline} stroke={theme.line} strokeWidth={4} />
        {scene.kind === "bar"
          ? scene.points.map((p, i) => (
              <rect key={p.id} x={bars[i].x} y={tip(i).y} width={bars[i].width} height={baseline - tip(i).y} rx={8} fill={mark(p.id)} />
            ))
          : (
            <>
              <polyline points={scene.points.map((_, i) => `${tip(i).x},${tip(i).y}`).join(" ")} fill="none" stroke={theme.line} strokeWidth={6} strokeLinejoin="round" />
              {scene.points.map((p, i) => <circle key={p.id} cx={tip(i).x} cy={tip(i).y} r={10 + 6 * focus(p.id)} fill={mark(p.id)} />)}
            </>
          )}
      </svg>
      {scene.points.map((p, i) => (
        <div key={p.id}>
          <div style={{ position: "absolute", left: centre(i) - slot / 2, width: slot, top: tip(i).y - 16, transform: "translateY(-100%)", display: "flex", justifyContent: "center", textAlign: "center", opacity: grow(i) }}>
            {/* On a line chart the line can pass behind a value, so values get a backing (text contrast is tested on surface). */}
            <div style={{ padding: "0 12px", borderRadius: 12, backgroundColor: scene.kind === "line" ? theme.surface : undefined, fontFamily: theme.font, fontSize: 44, fontWeight: 700, color: text(p.id) }}>
              {formatValue(p.value, scene.unit)}
            </div>
          </div>
          <div style={{ position: "absolute", left: centre(i) - slot / 2, width: slot, top: baseline + 16, textAlign: "center", fontFamily: theme.font, fontSize: labelFont, fontWeight: 600, lineHeight: LINE_HEIGHT, color: text(p.id) }}>
            {p.label}
          </div>
        </div>
      ))}
    </AbsoluteFill>
  );
};
