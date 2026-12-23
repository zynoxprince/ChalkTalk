"use client";

import type { ReactNode } from "react";
import { clamp01, smooth } from "@/lib/board/anim";
import { effectiveSimTime, type ExploreOverrides } from "@/lib/board/explore";
import type { Part } from "@/lib/board/layout";
import { textWidth } from "@/lib/board/text";
import { resolveThemeColor, type ThemePalette } from "@/lib/board/themes";

/**
 * What every simulation is drawn with. A simulation is a function from a stage
 * (its size, colours, the time and the learner's slider) to SVG, and nothing
 * else: it keeps no state, so pausing, seeking and replaying are exact.
 *
 * Each draws on a canvas 460 units high whose width follows the space it's
 * given, scaled to fit. Text of 24 or more stays readable on a phone.
 */

export interface SimViewProps {
  part: Extract<Part, { type: "sim" | "algo" }>;
  lp: number;
  since: number;
  palette: ThemePalette;
  still: boolean;
  explore?: ExploreOverrides;
  uid?: string;
}

export interface Inks {
  ink: string;
  blue: string;
  green: string;
  orange: string;
  purple: string;
  red: string;
  /** The colour the lesson chose. */
  accent: string;
  /** The board itself. */
  bg: string;
}

export interface Stage {
  W: number;
  H: number;
  /** Seconds since it was put up. */
  t: number;
  still: boolean;
  dark: boolean;
  c: Inks;
  /** The learner's slider (0..1), or null while it runs by itself. */
  scrub: number | null;
  freq: number;
  /** What an algorithm works on, or a simulation's settings. */
  items: string[];
  /** A unique name for clip paths and gradients. */
  id: (name: string) => string;
}

export type Pt = [number, number];
export type Sim = (s: Stage) => ReactNode;

export const STAGE_H = 460;

/** Rounds for the DOM: a tenth of a unit is finer than a pixel. */
export const n = (v: number) => Math.round(v * 10) / 10;
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const line = (pts: Pt[], close = false) => pts.map(([x, y], i) => `${i ? "L" : "M"}${n(x)} ${n(y)}`).join("") + (close ? "Z" : "");
export const TAU = Math.PI * 2;

/** Points along a smooth curve through the given ones (Catmull–Rom). */
export function through(pts: Pt[], between = 8): Pt[] {
  const at = (i: number) => pts[Math.min(pts.length - 1, Math.max(0, i))];
  const out: Pt[] = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [p, a, b, q] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let j = 1; j <= between; j++) {
      const u = j / between;
      const mid = (k: 0 | 1) => 0.5 * (2 * a[k] + (b[k] - p[k]) * u + (2 * p[k] - 5 * a[k] + 4 * b[k] - q[k]) * u * u + (3 * a[k] - p[k] - 3 * b[k] + q[k]) * u ** 3);
      out.push([mid(0), mid(1)]);
    }
  }
  return out;
}

/** The first number in a simulation's settings that looks like this, e.g. /(\d+)\s*%/. */
export function setting(items: string[], like: RegExp): number | null {
  for (const item of items) {
    const found = item.replace(/(\d),(?=\d{3})/g, "$1").match(like);
    if (found && Number.isFinite(Number(found[1]))) return Number(found[1]);
  }
  return null;
}

/** A value that eases from one [time, value] to the next, and starts over at the end. */
export function keyed(frames: [number, number][], time: number): number {
  const q = time % frames[frames.length - 1][0];
  const i = frames.findIndex(([at]) => at > q);
  const [a, b] = [frames[i - 1], frames[i]];
  return lerp(a[1], b[1], smooth((q - a[0]) / (b[0] - a[0])));
}

/** Remembers the last results of a slow calculation that always gives the same answer. */
export function remember<A extends (string | number)[], T>(make: (...args: A) => T, keep = 24): (...args: A) => T {
  const seen = new Map<string, T>();
  return (...args) => {
    const key = args.join("|");
    if (!seen.has(key)) {
      if (seen.size >= keep) seen.delete(seen.keys().next().value!);
      seen.set(key, make(...args));
    }
    return seen.get(key)!;
  };
}

/** A colour between two hex colours. */
export function mix(a: string, b: string, k: number): string {
  const [x, y] = [parseInt(a.slice(1), 16), parseInt(b.slice(1), 16)];
  const ch = (shift: number) => Math.round(lerp((x >> shift) & 255, (y >> shift) & 255, clamp01(k)));
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}

export function SimStage({ draw, part, lp, since, palette, still, explore, uid = "sim" }: SimViewProps & { draw: Sim }) {
  const W = Math.min(1040, Math.max(640, (STAGE_H * part.w) / part.h));
  const k = Math.min(part.w / W, part.h / STAGE_H);
  const of = (hex: string) => resolveThemeColor(hex, palette) ?? hex;
  const safe = `${uid}_${part.mode}`.replace(/[^a-zA-Z0-9_]/g, "_");
  const stage: Stage = {
    W,
    H: STAGE_H,
    t: effectiveSimTime(since, still, explore),
    still,
    dark: palette.dark,
    c: { ink: of("#1f2937"), blue: of("#2563eb"), green: of("#15803d"), orange: of("#ea580c"), purple: of("#7c3aed"), red: of("#dc2626"), accent: of(part.color), bg: palette.bg },
    scrub: explore?.scrub ?? null,
    freq: explore?.freqMul ?? 1,
    items: part.items,
    id: (name) => `${safe}_${name}`,
  };
  return (
    <g transform={`translate(${n(part.x + (part.w - W * k) / 2)} ${n(part.y + (part.h - STAGE_H * k) / 2)}) scale(${k.toFixed(4)})`} opacity={clamp01(lp * 2.5)}>
      <rect width={W} height={STAGE_H} rx={18} fill={palette.dark ? "rgba(255, 255, 255, 0.035)" : "rgba(255, 255, 255, 0.66)"} stroke={palette.dark ? "rgba(255, 255, 255, 0.15)" : "rgba(15, 23, 42, 0.13)"} strokeWidth={1.8} />
      {draw(stage)}
    </g>
  );
}

/** Path data for a crowd of round dots: one element on the page, however many there are. Give the path a stroke width and round caps. */
export const dots = (pts: Pt[]) => pts.map(([x, y]) => `M${n(x)} ${n(y)}h.01`).join("");

/** A ball of protons and neutrons (or any two kinds), packed like seeds in a sunflower. */
export function Cluster({ count, r, colors, edge }: { count: number; r: number; colors: [string, string]; edge: string }) {
  const at = (i: number): Pt => {
    const [a, d] = [i * 2.4, r * 0.98 * Math.sqrt(i + 0.3)];
    return [d * Math.cos(a), d * Math.sin(a)];
  };
  const all = Array.from({ length: count }, (_, i) => at(i)).reverse();
  return (
    <g fill="none" strokeLinecap="round">
      <path d={dots(all)} stroke={edge} strokeWidth={n(r * 2 + 3)} />
      <path d={dots(all.filter((_, i) => i % 5 < 3))} stroke={colors[0]} strokeWidth={n(r * 2)} />
      <path d={dots(all.filter((_, i) => i % 5 >= 3))} stroke={colors[1]} strokeWidth={n(r * 2)} />
    </g>
  );
}

/** Words on the board. A halo keeps them readable over a drawing. */
interface LabelProps {
  x: number;
  y: number;
  children: ReactNode;
  size?: number;
  color: string;
  anchor?: "start" | "middle" | "end";
  weight?: number;
  halo?: string;
  opacity?: number;
  /** The most space it may take: on a narrow stage the words get smaller instead of leaving the frame. */
  room?: number;
}

const wordsOf = (node: ReactNode): string => (Array.isArray(node) ? node.map(wordsOf).join("") : typeof node === "string" || typeof node === "number" ? String(node) : "");

export function Label({ x, y, children, size: full = 26, color, anchor = "start", weight = 700, halo, opacity, room }: LabelProps) {
  const size = room ? n(full * Math.min(1, Math.max(0.6, room / textWidth(wordsOf(children), full)))) : full;
  return (
    <text x={n(x)} y={n(y)} fontSize={size} fontWeight={weight} fill={color} textAnchor={anchor} className="board-text" opacity={opacity} stroke={halo} strokeWidth={halo ? size * 0.2 : undefined} strokeLinejoin="round" paintOrder={halo ? "stroke" : undefined}>
      {children}
    </text>
  );
}

export function Arrow({ from, to, color, width = 4, head = 13, dashed, opacity }: { from: Pt; to: Pt; color: string; width?: number; head?: number; dashed?: boolean; opacity?: number }) {
  const a = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  if (long < 1.5) return null;
  const h = Math.min(head, long * 0.7);
  const wing = (s: number): Pt => [to[0] - h * Math.cos(a - s), to[1] - h * Math.sin(a - s)];
  return (
    <g stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={opacity}>
      <path d={line([from, to])} strokeDasharray={dashed ? `${width * 2.4} ${width * 2.2}` : undefined} />
      <path d={line([wing(0.48), to, wing(-0.48)])} />
    </g>
  );
}

/** A glowing dot: light, a signal, an ion. */
export function Spark({ x, y, r = 6, color, core = "#ffffff", glow = 0.25 }: { x: number; y: number; r?: number; color: string; core?: string; glow?: number }) {
  return (
    <>
      <circle cx={n(x)} cy={n(y)} r={n(r * 2.1)} fill={color} opacity={glow} />
      <circle cx={n(x)} cy={n(y)} r={n(r)} fill={color} />
      <circle cx={n(x)} cy={n(y)} r={n(r * 0.42)} fill={core} />
    </>
  );
}
