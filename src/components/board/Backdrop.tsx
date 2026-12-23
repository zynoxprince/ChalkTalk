"use client";

import { memo, type CSSProperties, type ReactNode } from "react";
import { FULL_VIEW } from "@/lib/board/camera";
import { BOARD_H, BOARD_W, INK } from "@/lib/board/constants";
import type { Rect } from "@/lib/board/layout";
import type { BackdropMood } from "@/lib/board/mood";
import { resolveThemeColor, type ThemePalette } from "@/lib/board/themes";

/**
 * The surface behind the drawing: paper, chalkboard or studio wall, with a quiet
 * backdrop that suits the topic. Everything here is painted once into its own
 * layer; as time passes and the camera moves, layers are only shifted, scaled
 * and faded, which the GPU does without repainting. (Drawn inside the board's
 * SVG, the same decoration made the browser repaint the whole board every
 * frame, half of all its painting.) Still a pure function of time and view.
 */

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const f1 = (n: number) => Math.round(n * 10) / 10;

interface Sheet {
  /** How far it follows the camera: 1 = drawn on the board, 0 = infinitely far away. */
  depth: number;
  /** Drifts this far per second (board units) and wraps around, in one direction only. */
  drift?: { x?: number; y?: number };
  /** Fades in and out gently, with this period in seconds. */
  twinkle?: number;
  phase?: number;
  art: ReactNode;
}

type Tone = Record<"blue" | "green" | "red" | "orange" | "purple" | "ink", string>;

/** The look of each mood. Shapes are drawn in board coordinates. */
function sheetsFor(mood: BackdropMood, c: Tone, dark: boolean): Sheet[] {
  const o = (light: number, onDark: number) => (dark ? onDark : light);
  switch (mood) {
    case "cosmic": {
      const stars = (from: number, n: number, big: boolean) =>
        Array.from({ length: n }, (_, k) => {
          const i = from + k;
          const x = f1(20 + hash(i * 3 + 1) * (BOARD_W - 40));
          const y = f1(20 + hash(i * 3 + 2) * (BOARD_H - 40));
          const r = f1((big ? 1.8 : 0.9) + hash(i * 3 + 3) * (big ? 2 : 1.4));
          const col = i % 5 === 0 ? c.orange : i % 3 === 0 ? c.blue : i % 7 === 0 ? c.purple : c.ink;
          return big && i % 3 === 0 ? (
            // A four-pointed glint.
            <path key={i} d={`M${x} ${y - r * 4} Q${x} ${y} ${x + r * 4} ${y} Q${x} ${y} ${x} ${y + r * 4} Q${x} ${y} ${x - r * 4} ${y} Q${x} ${y} ${x} ${y - r * 4}Z`} fill={col} />
          ) : (
            <circle key={i} cx={x} cy={y} r={r} fill={col} />
          );
        });
      return [
        { depth: 0.3, art: <g opacity={o(0.16, 0.5)}>{stars(0, 46, false)}</g> },
        { depth: 0.42, twinkle: 3.4, art: <g opacity={o(0.22, 0.75)}>{stars(60, 13, true)}</g> },
        { depth: 0.42, twinkle: 4.6, phase: 0.5, art: <g opacity={o(0.22, 0.75)}>{stars(90, 13, true)}</g> },
      ];
    }
    case "bio": {
      const cells = (from: number, n: number, size: number) =>
        Array.from({ length: n }, (_, k) => {
          const i = from + k;
          const x = f1(40 + hash(i * 5 + 1) * (BOARD_W - 80));
          const y = f1(hash(i * 5 + 2) * BOARD_H);
          const r = f1(size * (0.5 + hash(i * 5 + 3)));
          const col = i % 4 === 0 ? c.orange : i % 3 === 0 ? c.blue : c.green;
          return (
            <g key={i} fill="none" stroke={col} strokeWidth={1.6}>
              <circle cx={x} cy={y} r={r} fill={col} fillOpacity={0.12} />
              {i % 2 === 0 && <circle cx={f1(x - r * 0.2)} cy={f1(y + r * 0.1)} r={f1(r * 0.34)} fill={col} fillOpacity={0.35} stroke="none" />}
            </g>
          );
        });
      return [
        { depth: 0.35, drift: { y: -9 }, art: <g opacity={o(0.13, 0.22)}>{cells(0, 13, 24)}</g> },
        { depth: 0.55, drift: { y: -17 }, art: <g opacity={o(0.15, 0.26)}>{cells(40, 12, 11)}</g> },
      ];
    }
    case "chemistry": {
      // Loose fragments of a molecule: rings, bonds and atoms.
      const frag = (i: number) => {
        const x = 90 + hash(i * 6 + 1) * (BOARD_W - 180);
        const y = 60 + hash(i * 6 + 2) * (BOARD_H - 120);
        const r = 24 + hash(i * 6 + 3) * 26;
        const turn = hash(i * 6 + 4) * Math.PI;
        const pt = (k: number, rad = r) => [f1(x + rad * Math.cos((k * Math.PI) / 3 + turn)), f1(y + rad * Math.sin((k * Math.PI) / 3 + turn))];
        const col = i % 3 === 0 ? c.purple : i % 2 ? c.green : c.blue;
        return (
          <g key={i} stroke={col} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round">
            <polygon points={[0, 1, 2, 3, 4, 5].map((k) => pt(k).join(",")).join(" ")} />
            <path d={`M${pt(0).join(" ")} L${pt(0, r * 1.75).join(" ")} M${pt(3).join(" ")} L${pt(3, r * 1.75).join(" ")}`} />
            {[0, 3].map((k) => (
              <circle key={k} cx={pt(k, r * 1.75)[0]} cy={pt(k, r * 1.75)[1]} r={5} fill={col} stroke="none" />
            ))}
          </g>
        );
      };
      return [
        { depth: 0.35, drift: { x: 6 }, art: <g opacity={o(0.1, 0.17)}>{[0, 1, 2, 3, 4, 5].map(frag)}</g> },
        { depth: 0.55, drift: { x: -9 }, art: <g opacity={o(0.12, 0.2)}>{[10, 11, 12, 13].map(frag)}</g> },
      ];
    }
    case "tech": {
      // Circuit traces with nodes that light up in turn.
      const trace = (i: number) => {
        const x = Math.round((60 + hash(i * 7 + 1) * (BOARD_W - 420)) / 40) * 40;
        const y = Math.round((60 + hash(i * 7 + 2) * (BOARD_H - 220)) / 40) * 40;
        const a = 80 + Math.round(hash(i * 7 + 3) * 4) * 40;
        const d = hash(i * 7 + 4) > 0.5 ? 40 : -40;
        const b = 40 + Math.round(hash(i * 7 + 5) * 3) * 40;
        return { d: `M${x} ${y} h${a} l40 ${d} h${b}`, from: [x, y], to: [x + a + 40 + b, y + d] };
      };
      const traces = Array.from({ length: 11 }, (_, i) => trace(i));
      const lines = (
        <g opacity={o(0.1, 0.2)} fill="none" stroke={c.blue} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          {traces.map((t, i) => (
            <path key={i} d={t.d} stroke={i % 3 === 0 ? c.purple : c.blue} />
          ))}
        </g>
      );
      const nodes = (which: number) => (
        <g opacity={o(0.3, 0.6)}>
          {traces.map((t, i) => (i % 2 === which ? [t.from, t.to].map(([x, y], k) => <circle key={`${i}${k}`} cx={x} cy={y} r={5} fill={i % 3 === 0 ? c.purple : c.blue} />) : null))}
        </g>
      );
      return [
        { depth: 0.45, art: lines },
        { depth: 0.45, twinkle: 2.8, art: nodes(0) },
        { depth: 0.45, twinkle: 2.8, phase: 0.5, art: nodes(1) },
      ];
    }
    case "physics": {
      const ribbon = (y: number, amp: number, waves: number, col: string, dash?: string) => {
        // A whole number of waves, so the sheet can wrap around without a seam.
        const half = BOARD_W / (waves * 2);
        let d = `M0 ${y}`;
        for (let k = 0; k < waves * 2; k++) d += ` q${f1(half / 2)} ${k % 2 ? amp : -amp} ${f1(half)} 0`;
        return <path key={y} d={d} fill="none" stroke={col} strokeWidth={2.4} strokeDasharray={dash} />;
      };
      return [
        { depth: 0.3, drift: { x: 26 }, art: <g opacity={o(0.1, 0.2)}>{[ribbon(250, 70, 2, c.blue), ribbon(660, 84, 2, c.purple)]}</g> },
        { depth: 0.5, drift: { x: -38 }, art: <g opacity={o(0.12, 0.2)}>{[ribbon(450, 46, 4, c.orange, "3 13")]}</g> },
      ];
    }
    case "earth": {
      const contour = (y: number, amp: number, col: string) => {
        const w = BOARD_W / 4;
        return <path key={y} d={`M0 ${y} q${w / 2} ${-amp} ${w} 0 t${w} 0 t${w} 0 t${w} 0`} fill="none" stroke={col} strokeWidth={2.2} />;
      };
      const gusts = Array.from({ length: 8 }, (_, i) => {
        const x = f1(hash(i * 4 + 1) * (BOARD_W - 260));
        const y = f1(70 + hash(i * 4 + 2) * (BOARD_H - 160));
        const w = f1(70 + hash(i * 4 + 3) * 120);
        return <path key={i} d={`M${x} ${y} q${w / 2} -14 ${w} 0`} fill="none" stroke={i % 2 ? c.blue : c.green} strokeWidth={2.6} strokeLinecap="round" />;
      });
      return [
        { depth: 0.3, drift: { x: -7 }, art: <g opacity={o(0.1, 0.18)}>{[contour(610, 60, c.green), contour(690, 66, c.green), contour(770, 72, c.blue), contour(850, 78, c.blue)]}</g> },
        { depth: 0.5, drift: { x: 44 }, art: <g opacity={o(0.12, 0.2)}>{gusts}</g> },
      ];
    }
    case "finance": {
      const bars = Array.from({ length: 16 }, (_, i) => {
        const h = f1(60 + i * 17 + hash(i * 3) * 70);
        return <rect key={i} x={30 + i * 98} y={f1(BOARD_H - h)} width={52} height={h} rx={6} fill={i % 3 === 0 ? c.orange : c.green} />;
      });
      return [
        { depth: 0.3, art: <g opacity={o(0.045, 0.09)}>{bars}</g> },
        {
          depth: 0.5,
          twinkle: 6,
          art: (
            <path d="M-20 730 L240 660 L430 690 L700 540 L900 575 L1180 380 L1380 410 L1620 230" fill="none" stroke={c.green} strokeWidth={3} strokeLinejoin="round" strokeDasharray="2 12" strokeLinecap="round" opacity={o(0.28, 0.42)} />
          ),
        },
      ];
    }
    default: {
      // Doodles in the margins of a notebook.
      const doodle = (i: number) => {
        const x = f1(60 + hash(i * 9 + 1) * (BOARD_W - 120));
        const y = f1(60 + hash(i * 9 + 2) * (BOARD_H - 120));
        const s = 9 + hash(i * 9 + 3) * 9;
        const col = i % 3 === 0 ? c.orange : i % 2 ? c.blue : c.purple;
        const shape =
          i % 4 === 0
            ? `M${x} ${f1(y - s)} L${x} ${f1(y + s)} M${f1(x - s)} ${y} L${f1(x + s)} ${y}`
            : i % 4 === 1
              ? `M${f1(x - s)} ${y} q${f1(s / 2)} ${f1(-s)} ${f1(s)} 0 t${f1(s)} 0`
              : i % 4 === 2
                ? `M${f1(x + s)} ${y} a${f1(s)} ${f1(s)} 0 1 1 ${f1(-s)} ${f1(-s)}`
                : `M${x} ${f1(y - s)} L${f1(x + s)} ${f1(y + s * 0.7)} L${f1(x - s)} ${f1(y + s * 0.7)} Z`;
        return <path key={i} d={shape} fill="none" stroke={col} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />;
      };
      return [
        { depth: 0.35, twinkle: 7, art: <g opacity={o(0.16, 0.24)}>{Array.from({ length: 11 }, (_, i) => doodle(i))}</g> },
        { depth: 0.55, twinkle: 9, phase: 0.5, art: <g opacity={o(0.16, 0.24)}>{Array.from({ length: 11 }, (_, i) => doodle(i + 20))}</g> },
      ];
    }
  }
}

/** Where each mood's soft pools of colour sit: x %, y %, width %, height %, ink. */
const POOLS: Record<BackdropMood, [number, number, number, number, keyof Tone][]> = {
  cosmic: [[20, 26, 62, 66, "purple"], [82, 74, 66, 70, "blue"], [55, 45, 40, 44, "orange"]],
  physics: [[22, 66, 60, 66, "blue"], [78, 30, 58, 62, "purple"]],
  bio: [[18, 74, 64, 70, "green"], [80, 28, 58, 62, "blue"]],
  tech: [[20, 40, 60, 70, "blue"], [82, 62, 60, 68, "purple"]],
  chemistry: [[24, 34, 60, 64, "green"], [78, 70, 60, 66, "purple"]],
  earth: [[50, 100, 120, 60, "blue"], [18, 24, 56, 54, "green"]],
  finance: [[80, 28, 60, 64, "orange"], [20, 76, 62, 66, "green"]],
  studio: [[22, 30, 58, 60, "blue"], [80, 72, 60, 62, "orange"]],
};

/** An ink colour at low strength, as rgba, so gradients fade to nothing without a grey rim. */
function tint(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

const LAYER: CSSProperties = { position: "absolute", left: 0, top: 0, width: "100%", height: "100%", transformOrigin: "0 0", willChange: "transform" };

/** The transform that makes a board-sized layer show `view` (which has the board's shape). */
function toView(view: Rect): string {
  const z = BOARD_W / view.w;
  return `translate(${((-view.x / BOARD_W) * 100 * z).toFixed(3)}%, ${((-view.y / BOARD_H) * 100 * z).toFixed(3)}%) scale(${z.toFixed(4)})`;
}

const between = (view: Rect, depth: number): Rect => ({ x: view.x * depth, y: view.y * depth, w: BOARD_W + (view.w - BOARD_W) * depth, h: BOARD_H + (view.h - BOARD_H) * depth });

const tones = (palette: ThemePalette): Tone => {
  const of = (k: keyof Tone) => resolveThemeColor(INK[k], palette) ?? INK[k];
  return { blue: of("blue"), green: of("green"), red: of("red"), orange: of("orange"), purple: of("purple"), ink: of("ink") };
};

/** The painted part of a sheet. Drawn once: nothing in here depends on time. A drifting sheet is two copies, so it can wrap around. */
const SheetArt = memo(function SheetArt({ mood, palette, index }: { mood: BackdropMood; palette: ThemePalette; index: number }) {
  const sheet = sheetsFor(mood, tones(palette), palette.dark)[index];
  if (!sheet) return null;
  const wide = sheet.drift?.x ? 2 : 1;
  const tall = sheet.drift?.y ? 2 : 1;
  return (
    <svg viewBox={`0 0 ${BOARD_W * wide} ${BOARD_H * tall}`} style={{ display: "block", width: `${wide * 100}%`, height: `${tall * 100}%` }}>
      {sheet.art}
      {wide > 1 && <g transform={`translate(${BOARD_W} 0)`}>{sheet.art}</g>}
      {tall > 1 && <g transform={`translate(0 ${BOARD_H})`}>{sheet.art}</g>}
    </svg>
  );
});

const Surface = memo(function Surface({ mood, palette }: { mood: BackdropMood; palette: ThemePalette }) {
  const c = tones(palette);
  const strength = palette.dark ? 0.17 : 0.075;
  const pools = POOLS[mood].map(([x, y, w, h, ink]) => `radial-gradient(${w / 2}% ${h / 2}% at ${x}% ${y}%, ${tint(c[ink], strength)}, ${tint(c[ink], strength * 0.45)} 45%, ${tint(c[ink], 0)} 100%)`);
  return <div style={{ position: "absolute", inset: 0, backgroundImage: [...palette.texture, ...pools].join(", ") }} />;
});

export function Backdrop({ mood, t, palette, still, view = FULL_VIEW }: { mood: BackdropMood; t: number; palette: ThemePalette; still: boolean; view?: Rect }) {
  const time = still ? 0 : t;
  const sheets = sheetSpecs(mood);
  // Dots sit on the board itself: 40 board units apart.
  const dots: CSSProperties = {
    ...LAYER,
    backgroundImage: `radial-gradient(circle at center, ${palette.dot} 0.11cqw, transparent 0.14cqw)`,
    backgroundSize: `${(40 / BOARD_W) * 100}cqw ${(40 / BOARD_W) * 100}cqw`,
    transform: toView(view),
  };
  return (
    <div aria-hidden style={{ position: "absolute", inset: 0, overflow: "hidden", containerType: "size", background: palette.bg, pointerEvents: "none" }}>
      <div style={{ ...LAYER, transform: toView(between(view, 0.25)) }}>
        <Surface mood={mood} palette={palette} />
      </div>
      <div style={dots} />
      {sheets.map((sheet, i) => {
        const v = toView(between(view, sheet.depth));
        const wrap = (speed: number | undefined, span: number) => {
          if (!speed) return 0;
          const moved = ((time * speed) % span + span) % span;
          return ((moved - span) / span) * 100;
        };
        const shift = sheet.drift ? ` translate(${wrap(sheet.drift.x, BOARD_W).toFixed(3)}%, ${wrap(sheet.drift.y, BOARD_H).toFixed(3)}%)` : "";
        const glow = sheet.twinkle ? 0.55 + 0.45 * Math.sin(2 * Math.PI * (time / sheet.twinkle + (sheet.phase ?? 0))) : 1;
        return (
          <div key={`${mood}${i}`} style={{ ...LAYER, transform: v + shift, opacity: glow < 1 ? glow.toFixed(3) : undefined, willChange: "transform, opacity" }}>
            <SheetArt mood={mood} palette={palette} index={i} />
          </div>
        );
      })}
      <div style={{ position: "absolute", inset: 0, background: `radial-gradient(75% 85% at 50% 46%, transparent 62%, ${palette.vignette} 100%)` }} />
    </div>
  );
}

const NO_TONE: Tone = { blue: "", green: "", red: "", orange: "", purple: "", ink: "" };
const specs = new Map<BackdropMood, Omit<Sheet, "art">[]>();
/** How a mood's sheets move (their art doesn't matter here). */
function sheetSpecs(mood: BackdropMood) {
  let s = specs.get(mood);
  if (!s) specs.set(mood, (s = sheetsFor(mood, NO_TONE, false).map(({ depth, drift, twinkle, phase }) => ({ depth, drift, twinkle, phase }))));
  return s;
}
