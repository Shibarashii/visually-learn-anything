import { AbsoluteFill, interpolate, interpolateColors, useCurrentFrame } from "remotion";
import { useHighlight } from "../highlight.ts";
import { CODE_LINE_HEIGHT, CODE_PADDING, codeFontSize } from "../layout.ts";
import type { Scene } from "../storyboard.ts";
import { tokenize } from "../syntax.ts";
import { theme } from "../theme.ts";

type CodeScene = Extract<Scene, { primitive: "code" }>;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// A short snippet, shown verbatim and syntax-tinted. A beat's `highlight` is a 1-based line number;
// that line gets a band and an accent bar. Other lines stay full contrast (no dimming), so they remain legible.
export const Code: React.FC<{ scene: CodeScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { focus } = useHighlight(scene.beats);
  const fontSize = codeFontSize(scene.code);
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "100px 160px", opacity: interpolate(frame, [0, 10], [0, 1], clamp) }}>
      <div
        style={{
          padding: `${CODE_PADDING}px 0`,
          borderRadius: 24,
          backgroundColor: theme.surface,
          fontFamily: theme.mono,
          fontSize,
          lineHeight: CODE_LINE_HEIGHT,
          whiteSpace: "pre",
          color: theme.text,
        }}
      >
        {scene.code.split("\n").map((line, i) => {
          const lit = focus(String(i + 1));
          return (
            <div
              key={i}
              style={{
                padding: `0 ${CODE_PADDING}px`,
                // Every colour passes 4.5:1 on both ends of this blend, so contrast holds mid-crossfade too.
                backgroundColor: interpolateColors(lit, [0, 1], [theme.surface, theme.codeHighlight]),
                boxShadow: `inset ${8 * lit}px 0 0 ${theme.accent}`,
              }}
            >
              {tokenize(line).map((token, j) => (
                <span key={j} style={{ color: token.kind === "plain" ? theme.text : theme.syntax[token.kind] }}>
                  {token.text}
                </span>
              ))}
              {line === "" ? " " : null}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
