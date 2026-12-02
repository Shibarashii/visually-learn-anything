import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { enter } from "./motion.ts";
import { INTRO_FRAMES } from "./storyboard.ts";
import { theme } from "./theme.ts";

// The brand (claude/specs/brand-identity.md, ADR 0012): a blue owl face, the wordmark, and the bookends and watermark
// the renderer adds to every video. Storyboards never name any of it; the title comes from lesson.topic.
// Brand blue is the highlight blue, so the coloured owl only appears in the intro and outro, never over lesson content.
// ponytail: light owl only. The dark-background owl (#8ab4f8 head) is for the README and is exported from Figma (T25e).

const WATERMARK_OPACITY = 0.6;
const FADE_OUT = 15; // the intro's last frames fade to the background before scene 1 enters

const circle = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}Z`;
const HEAD = "M80 22C96 14 120 12 136 22C150 34 154 56 152 80C150 118 120 148 80 148C40 148 10 118 8 80C6 56 10 34 24 22C40 12 64 14 80 22Z";
const FACE = "M80 59A30 30 0 1 0 80 89A30 30 0 1 0 80 59Z";
const EYES = circle(56, 76, 13) + circle(104, 76, 13) + circle(60, 71, 4) + circle(108, 71, 4); // irises, glints cut out
const BEAK = "M74 54L86 54L80 84Z";

export const Owl: React.FC<{ size: number; style?: React.CSSProperties }> = ({ size, style }) => (
  <svg width={size} height={size} viewBox="0 0 160 160" style={style} aria-hidden>
    <path d={HEAD} fill={theme.accent} />
    <path d={FACE} fill={theme.codeHighlight} />
    <path d={EYES} fill={theme.text} fillRule="evenodd" />
    <path d={BEAK} fill={theme.text} />
  </svg>
);

// "Visually" in brand blue, the rest in ink; Google Sans Flex Medium.
const Wordmark: React.FC<{ size: number; style?: React.CSSProperties }> = ({ size, style }) => (
  <span style={{ fontFamily: theme.font, fontWeight: 500, fontSize: size, color: theme.text, whiteSpace: "nowrap", ...style }}>
    <span style={{ color: theme.accent }}>Visually</span> Learn Anything
  </span>
);

// The lockup: owl at 1.75× the text size, gap a quarter of the owl. `delay` staggers the wordmark after the owl.
const Lockup: React.FC<{ frame: number; delay?: number; size?: number }> = ({ frame, delay = 0, size = 64 }) => (
  <div style={{ display: "flex", alignItems: "center", gap: size * 0.44 }}>
    <Owl size={size * 1.75} style={enter(frame)} />
    <Wordmark size={size} style={enter(frame, delay)} />
  </div>
);

const Card: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <AbsoluteFill style={{ backgroundColor: theme.background, alignItems: "center", justifyContent: "center", gap: 80, ...style }}>
    {children}
  </AbsoluteFill>
);

// Intro: the title leads; the brand sits small above it. Owl, wordmark, then title settle in; hold; fade to the
// background for scene 1. Silent. `textWrap: balance` keeps a two-line title even, never one word left alone.
export const Intro: React.FC<{ title: string }> = ({ title }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [INTRO_FRAMES - FADE_OUT, INTRO_FRAMES], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <Card style={{ opacity, gap: 56 }}>
      <Lockup frame={frame} delay={8} size={36} />
      <div style={{ fontFamily: theme.font, fontWeight: 500, fontSize: 112, lineHeight: 1.15, color: theme.text, textAlign: "center", textWrap: "balance", maxWidth: 1600, ...enter(frame, 23) }}>{title}</div>
    </Card>
  );
};

// Outro: the lockup and where the sources are; holds to the end, so the last frame is the still. Silent.
export const Outro: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <Card>
      <Lockup frame={frame} delay={8} />
      <div style={{ fontFamily: theme.font, fontSize: 32, color: theme.textDim, ...enter(frame, 15) }}>Sources are listed with this video</div>
    </Card>
  );
};

// On every lesson scene: a small lockup (owl and wordmark) at 60% opacity in the bottom margin, right edge on the safe area's
// (x 1760), centred on y 1030. Faded so it reads as a signature, not as a second blue highlight.
// Outside the safe area and the timeline band, so nothing a scene draws may reach it (lint's off-canvas rule).
// Untagged for geometry on purpose: it's fixed chrome, not something a storyboard placed.
export const Watermark: React.FC = () => (
  // Opacity on the group, so the owl's face doesn't let its head show through. A 46 px box draws a ~40 px head.
  <div style={{ position: "absolute", right: 1920 - 1760, top: 1030, transform: "translateY(-50%)", display: "flex", alignItems: "center", gap: 12, opacity: WATERMARK_OPACITY }}>
    <Owl size={46} />
    <Wordmark size={30} />
  </div>
);
