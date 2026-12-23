"use client";

import { BOARD_H, BOARD_W } from "@/lib/board/constants";
import type { PenInfo } from "@/lib/board/pen";
import type { BoardTheme } from "@/lib/board/themes";

/** The things in the teacher's hand: something to write with, which depends on the board, and an eraser. */

export function Pen({ pen, color, theme }: { pen: PenInfo; color: string; theme: BoardTheme }) {
  const { x, y, tilt, opacity, lift } = pen;
  // Lifted off the board it looks a little bigger, and its shadow falls further away.
  const up = 1 + 0.07 * lift;
  return (
    <g transform={`translate(${x.toFixed(1)} ${(y - 9 * lift).toFixed(1)})`} opacity={opacity < 1 ? opacity.toFixed(3) : undefined} style={{ pointerEvents: "none" }} data-screen="" aria-hidden>
      <g transform={`translate(${(5 + 11 * lift).toFixed(1)} ${(5 + 17 * lift).toFixed(1)}) rotate(${(tilt + 5).toFixed(1)})`} opacity={((theme === "paper" ? 0.15 : 0.34) * (1 - 0.35 * lift)).toFixed(3)}>
        <path d="M0 0L-5 -13L-9 -24V-104Q-9 -110 -3 -110H3Q9 -110 9 -104V-24L5 -13Z" fill="#000" />
      </g>
      <g transform={`rotate(${tilt.toFixed(1)}) scale(${up.toFixed(3)})`}>{theme === "chalkboard" ? <Chalk color={color} /> : theme === "slate" ? <Stylus color={color} /> : <Marker color={color} />}</g>
    </g>
  );
}

function Marker({ color }: { color: string }) {
  return (
    <>
      <path d="M0 0L-4.6 -12H4.6Z" fill={color} />
      <path d="M-4.6 -12L-9 -24H9L4.6 -12Z" fill="#475569" />
      <rect x={-9.5} y={-102} width={19} height={79} rx={3} fill="#f8fafc" stroke="#cbd5e1" strokeWidth={1.2} />
      <rect x={3.4} y={-101} width={5.4} height={77} rx={2} fill="#0f172a" opacity={0.08} />
      <rect x={-6} y={-96} width={2.6} height={50} rx={1.3} fill="#fff" />
      <rect x={-9.5} y={-41} width={19} height={8} fill={color} />
      <path d="M-9.5 -98V-111Q-9.5 -117 -3.5 -117H3.5Q9.5 -117 9.5 -111V-98Z" fill={color} />
      <rect x={-5.6} y={-112} width={2.6} height={11} rx={1.3} fill="#fff" opacity={0.45} />
    </>
  );
}

function Chalk({ color }: { color: string }) {
  return (
    <>
      <path d="M-3 0Q0 2.5 4 -1L8.5 -8V-66Q7 -71 2 -69T-8.5 -67V-7Z" fill={color} />
      <path d="M-3 0Q0 2.5 4 -1L8.5 -8V-66Q7 -71 2 -69T-8.5 -67V-7Z" fill="#fff" opacity={0.58} />
      <path d="M3.4 -2L8.5 -8V-66Q7.4 -69.5 3.4 -69Z" fill="#0b1712" opacity={0.17} />
      {[[-13, 3, 1.7], [9, 5, 2], [15, -2, 1.3], [-6, 9, 1.4]].map(([cx, cy, r]) => (
        <circle key={cx} cx={cx} cy={cy} r={r} fill={color} opacity={0.5} />
      ))}
    </>
  );
}

function Stylus({ color }: { color: string }) {
  return (
    <>
      <circle r={17} fill={color} opacity={0.16} />
      <circle r={8} fill={color} opacity={0.4} />
      <path d="M0 0L-4 -14H4Z" fill="#e2e8f0" />
      <path d="M-4 -14L-6.5 -26V-112Q-6.5 -117 0 -117T6.5 -112V-26L4 -14Z" fill="#d7dee9" stroke="#f8fafc" strokeWidth={1} />
      <path d="M2 -26V-116Q6.5 -116 6.5 -112V-26Z" fill="#0f172a" opacity={0.2} />
      <rect x={-6.5} y={-34} width={13} height={4} fill={color} />
      <circle r={2.8} fill="#fff" />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Erasing                                                             */
/* ------------------------------------------------------------------ */

/** The board is wiped in this many swipes, down and up in turn, working from left to right. */
const SWIPES = 5;
/** How far the swipes lean. */
const SLANT = 130;
const BAND = (BOARD_W + SLANT * 2) / SWIPES;
/** The eraser starts and ends each swipe just off the board. */
const OFF = 130;

/** Left edge of swipe k at height y. */
const edge = (k: number, y: number) => -SLANT + k * BAND + SLANT * (1 - y / BOARD_H);

/** The swipe going on at `progress`, and how far down the board the eraser is. */
export function wipeAt(progress: number) {
  const s = Math.min(SWIPES - 1e-6, Math.max(0, progress) * SWIPES);
  const k = Math.floor(s);
  const f = 0.5 - 0.5 * Math.cos(Math.PI * (s - k));
  const down = k % 2 === 0;
  const y = -OFF + (BOARD_H + OFF * 2) * (down ? f : 1 - f);
  return { k, down, y, x: edge(k, y) + BAND / 2 };
}

/** The part of the board the eraser hasn't reached yet, as polygon points. */
export function unwiped(progress: number): string {
  const { k, down, y } = wipeAt(progress);
  const at = Math.min(BOARD_H, Math.max(0, y));
  const [passed, ahead] = [k + 1, k];
  const pts: [number, number][] = [
    [edge(down ? passed : ahead, 0), 0],
    [BOARD_W + 60, 0],
    [BOARD_W + 60, BOARD_H],
    [edge(down ? ahead : passed, BOARD_H), BOARD_H],
    [edge(down ? ahead : passed, at), at],
    [edge(down ? passed : ahead, at), at],
  ];
  return pts.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(" ");
}

/** A felt eraser, and the faint smears it leaves for a moment. */
export function Eraser({ progress, theme, accent }: { progress: number; theme: BoardTheme; accent: string }) {
  if (progress <= 0) return null;
  const { k, x, y, down } = wipeAt(progress);
  const lean = (Math.atan2(SLANT, BOARD_H) * 180) / Math.PI;
  const chalk = theme === "chalkboard";
  const smear = chalk ? "rgba(255, 255, 255, 0.05)" : theme === "slate" ? "rgba(148, 178, 255, 0.045)" : "rgba(71, 85, 105, 0.035)";
  const fading = Math.min(1, (1 - progress) * 5);
  const w = BAND * 1.06;
  return (
    <g style={{ pointerEvents: "none" }} data-screen="" aria-hidden>
      {Array.from({ length: k + 1 }, (_, i) => {
        const top = i < k ? 0 : down ? 0 : Math.max(0, y);
        const bottom = i < k ? BOARD_H : down ? Math.min(BOARD_H, y) : BOARD_H;
        if (bottom <= top) return null;
        const strip = (a: number, b: number) => [edge(i, top) + BAND * a, edge(i, top) + BAND * b, edge(i, bottom) + BAND * b, edge(i, bottom) + BAND * a].map((px, n) => `${px.toFixed(1)},${(n < 2 ? top : bottom).toFixed(1)}`).join(" ");
        return (
          <g key={i} fill={smear} opacity={fading.toFixed(2)}>
            <polygon points={strip(0.02, 0.98)} />
            <polygon points={strip(0.16, 0.38)} />
            <polygon points={strip(0.61, 0.76)} />
          </g>
        );
      })}
      {progress < 1 && (
        <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(lean + (down ? 3 : -3)).toFixed(1)})`}>
          <rect x={-w / 2 + 12} y={-40} width={w} height={106} rx={16} fill="#000" opacity={theme === "paper" ? 0.13 : 0.32} />
          {/* felt */}
          <rect x={-w / 2} y={-52} width={w} height={104} rx={14} fill={chalk ? "#8b9a92" : theme === "slate" ? "#334155" : "#475569"} />
          {[-0.36, -0.12, 0.12, 0.36].map((f) => (
            <line key={f} x1={w * f} y1={-50} x2={w * f} y2={50} stroke="#000" strokeWidth={3} opacity={0.16} />
          ))}
          {/* grip */}
          <rect x={-w / 2 + 10} y={-38} width={w - 20} height={70} rx={10} fill={chalk ? "#c08a52" : theme === "slate" ? "#1e293b" : "#f8fafc"} stroke={chalk ? "#8a5a2b" : theme === "slate" ? accent : "#cbd5e1"} strokeWidth={2.5} />
          <rect x={-w / 2 + 26} y={-28} width={w - 52} height={7} rx={3.5} fill="#fff" opacity={chalk ? 0.28 : theme === "slate" ? 0.16 : 0.95} />
          {!chalk && <rect x={-w / 2 + 26} y={12} width={w - 52} height={8} rx={4} fill={accent} opacity={0.85} />}
        </g>
      )}
    </g>
  );
}
