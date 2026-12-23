import type { Action, Cell } from "@/lib/lesson/schema";
import { isAnnotationKind, isConnectorKind, isElementKind, isMotionKind, type Color, type MotionKind } from "@/lib/lesson/vocabulary";
import {
  BOARD_BG,
  CELL_H,
  CELL_W,
  GRID,
  HATCH,
  INK,
  MARKER_YELLOW,
  NOTE_FILL,
  NOTE_STROKE,
  SHADOW,
  TITLE,
  BOARD_H,
  BOARD_W,
  WASH,
} from "./constants";
import { countsUp, parseNumber, type NumberParts } from "./anim";
import { ICON_EXTENTS } from "./iconExtents";
import { iconNodes, resolveIcon, type IconNode } from "./icons";
import { parsePlot } from "./expr";
import { FLOOR, type MotionSpec } from "./motion";
import { hatchFill, roughCurve, roughEllipse, roughLine, roughLinear, roughPath, roughRect, seedFrom, type RoughPath } from "./rough";
import { pickAlgo, pickSim, simInfo, type AlgoMode, type SimMode } from "./sims";
import { parseSketch } from "./sketch";
import { fitText, textWidth } from "./text";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export type Pt = [number, number];

/** One drawable piece of an element, revealed during [a, b] of the element's progress. */
export type Part =
  | {
      type: "stroke";
      d: string;
      color: string;
      width: number;
      a: number;
      b: number;
      opacity?: number;
      blend?: boolean;
      /** The line it follows (an arrow's route, say), for things that travel along it. */
      trail?: Pt[];
      /** Where the pen is while it's drawn. Defaults to the trail. */
      pen?: Pt[];
      /** How many times `d` goes over the line, side by side (see rough.ts). Defaults to once. */
      laps?: number;
      /** Stays put while the drawing swings or spins (the beam a pendulum hangs from). */
      fixed?: boolean;
      /** Dashed stroke (e.g. rays, hidden lines, axes). */
      dashed?: boolean;
    }
  | {
      type: "fill";
      d: string;
      color: string;
      a: number;
      b: number;
      opacity?: number;
      /** Pops in (scales up from this point) instead of fading in. */
      origin?: Pt;
      /** Where its shapes overlap, it's left open (a shadow that doesn't show through what casts it). */
      hollow?: boolean;
    }
  | {
      type: "text";
      x: number;
      y: number;
      lines: string[];
      size: number;
      lineHeight: number;
      color: string;
      anchor: "start" | "middle";
      weight: number;
      /** Width of each line in px (for the left-to-right writing reveal). */
      widths: number[];
      a: number;
      b: number;
      /** Outline in this colour behind the letters, so text stays crisp over hatching. */
      halo?: string;
    }
  | { type: "icon"; nodes: IconNode; x: number; y: number; size: number; color: string; a: number; b: number }
  | {
      type: "dot";
      trail: Pt[];
      color: string;
      r: number;
      a: number;
      b: number;
      /** Something that travels instead of a plain dot: a small icon or a word. */
      token?: { icon: IconNode | null; label: string | null; wash: string };
    }
  /** Beads that keep flowing along a finished arrow, showing its direction. */
  | { type: "flow"; d: string; trail: Pt[]; color: string; a: number; b: number }
  /** Rings that spread out and fade, to draw the eye. */
  | {
      type: "ripple";
      cx: number;
      cy: number;
      rx: number;
      ry: number;
      /** How far the rings spread. */
      reach: number;
      /** Rounded corners instead of an ellipse, for things that are rectangular. */
      square?: boolean;
      color: string;
      a: number;
      b: number;
    }
  /** A bar that grows up from `base` with its value counting up on top. */
  | {
      type: "bar";
      x: number;
      w: number;
      h: number;
      base: number;
      outline: string;
      hatch: string;
      color: string;
      tint: string;
      value: { text: string; num: NumberParts | null; size: number };
      a: number;
      b: number;
    }
  /** A pie wedge sweeping open from a0 to a1 (radians, clockwise from 12 o'clock). */
  | { type: "wedge"; cx: number; cy: number; r: number; a0: number; a1: number; color: string; tint: string; a: number; b: number }
  /** Particles moving inside a box; positions are a pure function of time. */
  | {
      type: "particles";
      x: number;
      y: number;
      w: number;
      h: number;
      n: number;
      speed: number;
      r: number;
      color: string;
      seed: number;
      mode: "bounce" | "flow-right" | "flow-left" | "orbit" | "explode";
      a: number;
      b: number;
    }
  /** A number that counts up from zero as it's written. */
  | {
      type: "count";
      x: number;
      y: number;
      size: number;
      color: string;
      anchor: "start" | "middle";
      weight: number;
      text: string;
      num: NumberParts | null;
      a: number;
      b: number;
    }
  /** A live propagating or standing sine wave inside a frame. */
  | {
      type: "wave";
      x: number;
      y: number;
      w: number;
      h: number;
      cycles: number;
      amp: number;
      speed: number;
      standing: boolean;
      color: string;
      tint: string;
      a: number;
      b: number;
    }
  /** An animated semicircular gauge/dial whose needle sweeps to a target reading. */
  | {
      type: "gauge";
      cx: number;
      cy: number;
      r: number;
      fraction: number;
      display: string;
      minLabel: string;
      maxLabel: string;
      color: string;
      tint: string;
      wash: string;
      num: NumberParts | null;
      a: number;
      b: number;
    }
  /** Softly dims the board outside an illuminated focus ellipse. */
  | { type: "spotlight"; cx: number; cy: number; rx: number; ry: number; color: string; a: number; b: number }
  /** A luminous bead, live sliding tangent line, or animated Riemann integral sweeping along a finished plot curve. */
  | { type: "tracer"; trail: Pt[]; color: string; axisY?: number; mode?: "bead" | "tangent" | "area"; a: number; b: number }
  /** Endless continuous stream of glowing packets, icons, or tokens along a path. */
  | {
      type: "stream";
      trail: Pt[];
      count: number;
      speed: number;
      color: string;
      wash: string;
      icon: IconNode | null;
      label: string | null;
      a: number;
      b: number;
    }
  /** A dramatic luminous laser / light / gravity wavefront racing along a route. */
  | {
      type: "beam";
      trail: Pt[];
      color: string;
      tint: string;
      speed: number;
      wavy: boolean;
      a: number;
      b: number;
    }
  /** Live animated physical field (spacetime, ripples, rays, magnetic, blackhole, prism, interference, vector_field). */
  | {
      type: "field";
      x: number;
      y: number;
      w: number;
      h: number;
      mode: "spacetime" | "ripples" | "rays" | "magnetic" | "blackhole" | "prism" | "interference" | "vector_field";
      color: string;
      tint: string;
      a: number;
      b: number;
    }
  /** Live animated multi-layer neural/graph network with pulsing signal propagation. */
  | {
      type: "network";
      x: number;
      y: number;
      w: number;
      h: number;
      layers: { label: string; count: number }[];
      color: string;
      tint: string;
      wash: string;
      a: number;
      b: number;
    }
  /** Live animated side-by-side speed comparison race tracks. */
  | {
      type: "race";
      x: number;
      y: number;
      w: number;
      h: number;
      lanes: { label: string; value: number; display: string; color: string }[];
      max: number;
      a: number;
      b: number;
    }
  /** Live animated Input -> Processor -> Output machine with conveyors, spinning gears & transforming tokens. */
  | {
      type: "machine";
      x: number;
      y: number;
      w: number;
      h: number;
      title: string;
      inputs: string[];
      outputs: string[];
      color: string;
      tint: string;
      wash: string;
      a: number;
      b: number;
    }
  /** Live multi-body Keplerian orbital simulation with trails & depth scaling. */
  | {
      type: "solar";
      x: number;
      y: number;
      w: number;
      h: number;
      centerLabel: string;
      bodies: { label: string; color: string }[];
      mode: "normal" | "fast" | "elliptical" | "disappear";
      color: string;
      a: number;
      b: number;
    }
  /** Live continuous spectrum / scale bar with chirp wave & sliding glowing indicator beacon. */
  | {
      type: "spectrum";
      x: number;
      y: number;
      w: number;
      h: number;
      bands: string[];
      highlight: number;
      color: string;
      a: number;
      b: number;
    }
  /** One of the live simulations (see sims.ts). */
  | {
      type: "sim";
      x: number;
      y: number;
      w: number;
      h: number;
      mode: SimMode;
      /** Settings, such as an interest rate, so that it matches what's being said. */
      items: string[];
      color: string;
      tint: string;
      wash: string;
      a: number;
      b: number;
    }
  /** Layered cross-section cutaway sphere/rings OR 3D isometric floating stack diagram. */
  | {
      type: "diagram";
      x: number;
      y: number;
      w: number;
      h: number;
      mode: "concentric" | "stack";
      layers: string[];
      color: string;
      tint: string;
      wash: string;
      a: number;
      b: number;
    }
  /** Live algorithm, data-structure, or LLM Transformer self-attention visualizer. */
  | {
      type: "algo";
      x: number;
      y: number;
      w: number;
      h: number;
      mode: AlgoMode;
      items: string[];
      color: string;
      tint: string;
      wash: string;
      a: number;
      b: number;
    }
  /** 3Blue1Brown-style color-coded mathematical formula line. */
  | {
      type: "formula";
      x: number;
      y: number;
      size: number;
      text: string;
      color: string;
      a: number;
      b: number;
    };

export interface BoardElement {
  id: string;
  actionId: string;
  kind: string;
  /** Human-readable text for "ask about this". */
  label: string | null;
  bbox: Rect;
  parts: Part[];
  /** Natural drawing duration in seconds. */
  natural: number;
  /** Order inside a composite (list items, flow nodes...). */
  seq: number;
  seqCount: number;
  clickable: boolean;
  /** Disappears once finished (e.g. a tracing dot). */
  transient: boolean;
  /** Scales in with a little bounce as it appears. */
  pop?: boolean;
  /** Lands with a playful sticky-note tilt settle. */
  noteTilt?: boolean;
  /** Smooth motion-graphics slide-in choreography on entrance. */
  slideIn?: "up" | "left" | "right";
  /** Canonical Lucide icon name (drives automatic semantic procedural animations). */
  iconName?: string;
  /** Canonical ink color for semantic icon effects. */
  iconColor?: string;
  /** Large hero drawing that gently breathes/floats when idle. */
  gentleFloat?: boolean;
  /** Sequential shimmer wave across flow/cycle nodes after drawing finishes. */
  flowPulse?: { index: number; total: number; period: number };
  /** Crisp celebratory sparkle burst on arrival (ticks, key numbers). */
  sparkle?: { color: string };
  /** Keeps moving after it's drawn (flowing arrows, particles, waves, icons), so it needs the clock. */
  ambient?: boolean;
  /** Elements this annotation points at: they get a small bump when it starts. */
  targets?: string[];
  /** Elements that must already be on the board before this one starts (what an arrow joins, what a note points at). */
  deps?: string[];
  /** For motion actions: which elements move and how (applied to them by the timeline). */
  motion?: MotionSpec;
  /** The drawing without its caption (spins and swings pivot on it). */
  art?: Rect;
  /** What can actually be seen of it, the main piece first (a drawing, its caption). Arrows go to these, not to the empty space around them. */
  hull?: Rect[];
}

export interface SceneLayout {
  elements: BoardElement[];
  warnings: string[];
}

interface Ref {
  bbox: Rect;
  el?: BoardElement;
  path?: Pt[];
  /** The element ids this reference stands for (several for a whole flow or list). */
  ids: string[];
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const clampInt = (v: number, lo: number, hi: number) => clamp(Math.round(Number.isFinite(v) ? v : lo), lo, hi);
const textDur = (s: string) => clamp(0.032 * s.length + 0.3, 0.45, 2.0);
const colorOf = (c: Color | null | undefined, fallback: Color = "ink") => INK[c ?? fallback] ?? INK.ink;
const inset = (r: Rect, d: number): Rect => ({ x: r.x + d, y: r.y + d, w: Math.max(4, r.w - 2 * d), h: Math.max(4, r.h - 2 * d) });
const center = (r: Rect): Pt => [r.x + r.w / 2, r.y + r.h / 2];
/** Keeps a box on the board (effects like ripples may spill past the edge visually). */
const onBoard = (r: Rect): Rect => {
  const x = clamp(r.x, 0, BOARD_W);
  const y = clamp(r.y, 0, BOARD_H);
  return { x, y, w: clamp(r.x + r.w, 0, BOARD_W) - x, h: clamp(r.y + r.h, 0, BOARD_H) - y };
};
const union = (rs: Rect[]): Rect => {
  const x1 = Math.min(...rs.map((r) => r.x));
  const y1 = Math.min(...rs.map((r) => r.y));
  const x2 = Math.max(...rs.map((r) => r.x + r.w));
  const y2 = Math.max(...rs.map((r) => r.y + r.h));
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
};

export function cellRect(c: Cell): Rect {
  return { x: GRID.x + c.col * CELL_W, y: GRID.y + c.row * CELL_H, w: c.w * CELL_W, h: c.h * CELL_H };
}

function rectPerimeter(r: Rect): Pt[] {
  return [
    [r.x, r.y],
    [r.x + r.w, r.y],
    [r.x + r.w, r.y + r.h],
    [r.x, r.y + r.h],
    [r.x, r.y],
  ];
}

function ellipsePoints(cx: number, cy: number, rx: number, ry: number, n = 24): Pt[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = -Math.PI / 2 + (i / n) * Math.PI * 2;
    return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)] as Pt;
  });
}

/** How far along the ray from `from` in direction `d` it comes out of the rect (in units of d), or null if it misses. */
function rayExit(from: Pt, d: Pt, r: Rect): number | null {
  let lo = 0;
  let hi = Infinity;
  for (const i of [0, 1] as const) {
    const [min, max] = i ? [r.y, r.y + r.h] : [r.x, r.x + r.w];
    if (Math.abs(d[i]) < 1e-9) {
      if (from[i] < min || from[i] > max) return null;
      continue;
    }
    const [a, b] = [(min - from[i]) / d[i], (max - from[i]) / d[i]];
    lo = Math.max(lo, Math.min(a, b));
    hi = Math.min(hi, Math.max(a, b));
  }
  return hi >= lo && Number.isFinite(hi) ? hi : null;
}

const hullOf = (r: Ref): Rect[] => r.el?.hull ?? [r.bbox];
/** The middle of the drawing itself: where arrows aim. */
const heartOf = (r: Ref): Pt => center(hullOf(r)[0]);

/** Where a line from the heart of something towards `toward` comes out of it, clear of its drawing and its caption. */
function leave(r: Ref, toward: Pt, pad: number): Pt {
  const from = heartOf(r);
  const d: Pt = [toward[0] - from[0], toward[1] - from[1]];
  let t = 0;
  for (const box of hullOf(r)) t = Math.max(t, rayExit(from, d, inset(box, -pad)) ?? 0);
  return [from[0] + d[0] * t, from[1] + d[1] * t];
}

/** Point where a ray from the rect's centre towards `toward` leaves the rect. */
function edgePoint(r: Rect, toward: Pt, pad = 0): Pt {
  const [cx, cy] = center(r);
  const dx = toward[0] - cx;
  const dy = toward[1] - cy;
  if (dx === 0 && dy === 0) return [cx, cy];
  const tx = dx !== 0 ? (r.w / 2 + pad) / Math.abs(dx) : Infinity;
  const ty = dy !== 0 ? (r.h / 2 + pad) / Math.abs(dy) : Infinity;
  const t = Math.min(tx, ty);
  return [cx + dx * t, cy + dy * t];
}

interface FillOpts {
  color: string;
  a: number;
  b: number;
  opacity?: number;
  origin?: Pt;
}

/**
 * Turns rough.js paths into timed parts: the outline is drawn during [a, b];
 * a solid fill and hand-hatching (if the shape has them) get their own windows.
 * Fills come first in the list so they sit underneath the outline.
 */
function strokeParts(
  paths: RoughPath[],
  color: string,
  width: number,
  a: number,
  b: number,
  trail?: Pt[],
  fill?: FillOpts,
  hatch?: FillOpts,
  dashed?: boolean,
): Part[] {
  const parts: Part[] = [];
  /** The path's own share of a window of time (shapes made of several strokes draw them in turn). */
  const during = (from: number, to: number, [x, y]: [number, number]) => ({ a: from + (to - from) * x, b: from + (to - from) * y });
  for (const p of paths) {
    if (p.kind === "solid") {
      if (fill) parts.push({ type: "fill", d: p.d, color: fill.color, a: fill.a, b: fill.b, opacity: fill.opacity, origin: fill.origin });
    } else if (p.kind === "hatch") {
      if (hatch) parts.push({ type: "stroke", d: p.d, color: hatch.color, width: 2.6, ...during(hatch.a, hatch.b, p.span), opacity: hatch.opacity, pen: p.pen });
    } else {
      parts.push({ type: "stroke", d: p.d, color, width, ...during(a, b, p.span), trail, pen: p.pen, laps: p.laps, ...(dashed ? { dashed: true } : {}) });
    }
  }
  return parts;
}

const tintOf = (c: Color | null | undefined, fallback: Color = "ink") => HATCH[c ?? fallback] ?? HATCH.ink;
const washOf = (c: Color | null | undefined, fallback: Color = "ink") => WASH[c ?? fallback] ?? WASH.ink;

/** The clean outline of a box or an ellipse, for washes and shadows that shouldn't look sketchy. */
function cleanShape(r: Rect, round: boolean): string {
  if (!round) return `M${r.x} ${r.y}h${r.w}v${r.h}h${-r.w}Z`;
  const [rx, ry] = [r.w / 2, r.h / 2];
  return `M${r.x} ${r.y + ry}a${rx} ${ry} 0 1 0 ${r.w} 0a${rx} ${ry} 0 1 0 ${-r.w} 0Z`;
}

/** What lies under a shaded shape: a thin shadow along its lower right edges, and a wash of its own colour. Both come in with the shading. */
function bodyParts(r: Rect, round: boolean, wash: string, a: number, b: number): Part[] {
  const shape = cleanShape(r, round);
  return [
    { type: "fill", d: `${cleanShape({ ...r, x: r.x + 5, y: r.y + 7 }, round)}${shape}`, color: SHADOW, a, b, opacity: 1, hollow: true },
    { type: "fill", d: shape, color: wash, a, b, opacity: 0.75 },
  ];
}

/** A soft colour spot behind an icon or number that pops in first. */
function blobPart(cx: number, cy: number, w: number, h: number, color: string, seed: number, a = 0, b = 0.2): Part {
  const d = roughEllipse(cx, cy, w, h, seed, { fill: color, fillStyle: "solid", stroke: "none", roughness: 1.4 })[0]?.d ?? "";
  return { type: "fill", d, color, a, b, origin: [cx, cy] };
}

function arrowHead(tip: Pt, from: Pt, size: number): [Pt, Pt] {
  const ang = Math.atan2(tip[1] - from[1], tip[0] - from[0]);
  const spread = 0.5;
  return [
    [tip[0] - size * Math.cos(ang - spread), tip[1] - size * Math.sin(ang - spread)],
    [tip[0] - size * Math.cos(ang + spread), tip[1] - size * Math.sin(ang + spread)],
  ];
}

/* ------------------------------------------------------------------ */
/* Grid occupancy                                                      */
/* ------------------------------------------------------------------ */

export class Occupancy {
  cells: boolean[][];
  constructor() {
    this.cells = Array.from({ length: GRID.rows }, () => Array(GRID.cols).fill(false));
  }
  fits(c: Cell): boolean {
    for (let r = c.row; r < c.row + c.h; r++)
      for (let k = c.col; k < c.col + c.w; k++) if (r >= GRID.rows || k >= GRID.cols || this.cells[r][k]) return false;
    return true;
  }
  mark(c: Cell) {
    for (let r = c.row; r < Math.min(GRID.rows, c.row + c.h); r++)
      for (let k = c.col; k < Math.min(GRID.cols, c.col + c.w); k++) this.cells[r][k] = true;
  }
  markRect(r: Rect) {
    const c0 = clampInt(Math.floor((r.x - GRID.x) / CELL_W), 0, GRID.cols - 1);
    const c1 = clampInt(Math.ceil((r.x + r.w - GRID.x) / CELL_W) - 1, 0, GRID.cols - 1);
    const r0 = clampInt(Math.floor((r.y - GRID.y) / CELL_H), 0, GRID.rows - 1);
    const r1 = clampInt(Math.ceil((r.y + r.h - GRID.y) / CELL_H) - 1, 0, GRID.rows - 1);
    if (r.y + r.h < GRID.y) return;
    this.mark({ col: c0, row: r0, w: c1 - c0 + 1, h: r1 - r0 + 1 });
  }
  /** Nearest free slot of the given size to (col,row), by distance between top-left corners. */
  nearest(w: number, h: number, col: number, row: number, ok?: (c: Cell) => boolean): Cell | null {
    let best: Cell | null = null;
    let bestD = Infinity;
    for (let r = 0; r + h <= GRID.rows; r++)
      for (let k = 0; k + w <= GRID.cols; k++) {
        const c = { col: k, row: r, w, h };
        if (!this.fits(c) || (ok && !ok(c))) continue;
        const d = Math.abs(k - col) + Math.abs(r - row) * 1.3;
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
    return best;
  }
}

const DEFAULT_SIZE: Record<string, { w: number; h: number }> = {
  text: { w: 4, h: 1 },
  note: { w: 3, h: 2 },
  box: { w: 3, h: 1 },
  circle: { w: 2, h: 2 },
  icon: { w: 2, h: 2 },
  list: { w: 5, h: 3 },
  flow: { w: 10, h: 2 },
  cycle: { w: 6, h: 4 },
  plot: { w: 5, h: 4 },
  bars: { w: 6, h: 4 },
  number: { w: 3, h: 2 },
  sketch: { w: 3, h: 3 },
  particles: { w: 3, h: 3 },
  timeline: { w: 10, h: 2 },
  pie: { w: 5, h: 3 },
  compare: { w: 8, h: 4 },
  wave: { w: 5, h: 2 },
  gauge: { w: 3, h: 3 },
  equation: { w: 6, h: 2 },
  field: { w: 5, h: 3 },
  network: { w: 6, h: 4 },
  race: { w: 7, h: 3 },
  machine: { w: 8, h: 3 },
  solar: { w: 6, h: 4 },
  spectrum: { w: 8, h: 2 },
  sim: { w: 6, h: 4 },
  diagram: { w: 6, h: 4 },
  algo: { w: 7, h: 4 },
};

export function clampCell(c: Cell): Cell {
  const w = clampInt(c.w, 1, GRID.cols);
  const h = clampInt(c.h, 1, GRID.rows);
  return { col: clampInt(c.col, 0, GRID.cols - w), row: clampInt(c.row, 0, GRID.rows - h), w, h };
}

/** Puts an element where the model asked, or as close as possible without overlap. */
export function placeCell(occ: Occupancy, want: Cell | null, kind: string): Cell {
  const def = DEFAULT_SIZE[kind] ?? { w: 3, h: 1 };
  const desired = want ? clampCell(want) : null;
  if (desired && occ.fits(desired)) {
    occ.mark(desired);
    return desired;
  }
  const w0 = desired?.w ?? def.w;
  const h0 = desired?.h ?? def.h;
  const col0 = desired?.col ?? 0;
  const row0 = desired?.row ?? 0;
  const sizes: [number, number][] = [];
  for (let dw = 0; dw <= Math.ceil(w0 / 2); dw++)
    for (let dh = 0; dh <= Math.ceil(h0 / 2); dh++) sizes.push([Math.max(1, w0 - dw), Math.max(1, h0 - dh)]);
  sizes.sort((p, q) => q[0] * q[1] - p[0] * p[1]);
  for (const [w, h] of sizes) {
    const c = occ.nearest(w, h, col0, row0);
    if (c) {
      occ.mark(c);
      return c;
    }
  }
  const fallback = desired ?? clampCell({ col: 0, row: 0, ...def });
  occ.mark(fallback);
  return fallback;
}

/** A simulation has labels of its own to read, so it takes the free room around it, up to about 9 × 5 cells. */
function growCell(c: Cell, free: (c: Cell) => boolean): Cell {
  for (let best = c; ; ) {
    const taller = best.h < 5 ? [{ ...best, h: best.h + 1 }, { ...best, row: best.row - 1, h: best.h + 1 }] : [];
    const wider = best.w < 9 ? [{ ...best, w: best.w + 1 }, { ...best, col: best.col - 1, w: best.w + 1 }] : [];
    // They're drawn for a space about 1.7 times as wide as it's high.
    const next = (best.w < best.h * 1.7 ? [...wider, ...taller] : [...taller, ...wider]).find((n) => n.col >= 0 && n.row >= 0 && free(n));
    if (!next) return best;
    best = next;
  }
}

/* ------------------------------------------------------------------ */
/* Element builders                                                    */
/* ------------------------------------------------------------------ */

function textPart(
  text: string,
  box: Rect,
  color: string,
  opts: { max?: number; min?: number; maxLines?: number; anchor?: "start" | "middle"; weight?: number; a?: number; b?: number; halo?: string } = {},
): { part: Extract<Part, { type: "text" }>; bbox: Rect } {
  const fit = fitText(text, box.w, box.h, { max: opts.max, min: opts.min, maxLines: opts.maxLines });
  const anchor = opts.anchor ?? "start";
  const blockH = fit.lines.length * fit.size * fit.lineHeight;
  const top = box.y + (box.h - blockH) / 2;
  const x = anchor === "middle" ? box.x + box.w / 2 : box.x;
  const widths = fit.lines.map((l) => textWidth(l, fit.size));
  const bx = anchor === "middle" ? box.x + (box.w - fit.width) / 2 : box.x;
  return {
    part: {
      type: "text",
      x,
      y: top + fit.size * 0.8,
      lines: fit.lines,
      size: fit.size,
      lineHeight: fit.lineHeight,
      color,
      anchor,
      weight: opts.weight ?? 600,
      widths,
      a: opts.a ?? 0,
      b: opts.b ?? 1,
      halo: opts.halo,
    },
    bbox: { x: bx, y: top, w: fit.width, h: blockH },
  };
}

function el(base: Omit<BoardElement, "seq" | "seqCount" | "clickable" | "transient"> & Partial<BoardElement>): BoardElement {
  return { seq: 0, seqCount: 1, clickable: true, transient: false, ...base };
}

function buildTitle(title: string): BoardElement {
  const fit = fitText(title, TITLE.maxWidth, TITLE.size * 1.2, { max: TITLE.size, min: 34, maxLines: 1 });
  const width = textWidth(fit.lines[0], fit.size);
  const uy = TITLE.baseline + 16;
  const ux2 = TITLE.x + Math.min(width, 560);
  return el({
    id: "__title",
    actionId: "__title",
    kind: "title",
    label: title,
    bbox: { x: TITLE.x, y: TITLE.baseline - fit.size, w: width, h: fit.size * 1.2 },
    parts: [
      { type: "text", x: TITLE.x, y: TITLE.baseline, lines: fit.lines, size: fit.size, lineHeight: 1.1, color: INK.ink, anchor: "start", weight: 700, widths: [width], a: 0, b: 0.8 },
      ...strokeParts(roughLine(TITLE.x, uy, ux2, uy + 3, seedFrom(title), { strokeWidth: 3.5 }), INK.blue, 3.5, 0.75, 1, [[TITLE.x, uy], [ux2, uy]]),
    ],
    natural: clamp(0.03 * title.length + 0.6, 0.8, 1.6),
    clickable: false,
  });
}

function buildElement(a: Action, rect: Rect, warnings: string[]): BoardElement[] {
  const color = colorOf(a.color);
  const seed = seedFrom(a.id);
  const text = (a.text ?? "").trim();
  switch (a.kind) {
    case "text": {
      const { part, bbox } = textPart(text || "…", inset(rect, 10), color, { max: 66, min: 24, maxLines: 4 });
      return [el({ id: a.id, actionId: a.id, kind: a.kind, label: text, bbox, parts: [part], natural: textDur(text) })];
    }
    case "note": {
      // A sticky note slaps onto the board (with a soft shadow), then gets written on.
      const r = inset(rect, 10);
      const shadow = roughRect(r.x + 7, r.y + 9, r.w, r.h, seed + 9, { fill: "#000000", fillStyle: "solid", stroke: "none" });
      const paths = roughRect(r.x, r.y, r.w, r.h, seed, { fill: NOTE_FILL, fillStyle: "solid", stroke: NOTE_STROKE, strokeWidth: 2.5 });
      const { part } = textPart(text || "…", inset(r, 18), color, { max: 48, min: 20, maxLines: 5, anchor: "middle" });
      return [
        el({
          id: a.id,
          actionId: a.id,
          kind: a.kind,
          label: text,
          bbox: r,
          parts: [
            ...strokeParts(shadow, NOTE_STROKE, 0, 0, 0, undefined, { color: "#000000", a: 0, b: 0.02, opacity: 0.07 }),
            ...strokeParts(paths, NOTE_STROKE, 2.5, 0.02, 0.28, rectPerimeter(r), { color: NOTE_FILL, a: 0, b: 0.02 }),
            { ...part, a: 0.28, b: 1 },
          ],
          natural: 0.55 + textDur(text),
          pop: true,
          noteTilt: true,
        }),
      ];
    }
    case "box":
    case "circle": {
      // Outline first, then coloured in with hand hatching, then labelled.
      const r = inset(rect, 12);
      const isBox = a.kind === "box";
      const tint = tintOf(a.color);
      const paths = isBox
        ? roughRect(r.x, r.y, r.w, r.h, seed, { stroke: color, ...hatchFill(tint) })
        : roughEllipse(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h, seed, { stroke: color, ...hatchFill(tint) });
      const trail = isBox ? rectPerimeter(r) : ellipsePoints(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, r.h / 2);
      const inner = isBox ? inset(r, 14) : { x: r.x + r.w * 0.15, y: r.y + r.h * 0.2, w: r.w * 0.7, h: r.h * 0.6 };
      const parts: Part[] = [...bodyParts(r, !isBox, washOf(a.color), 0.4, 0.62), ...strokeParts(paths, color, 3, 0, 0.42, trail, undefined, { color: tint, a: 0.4, b: 0.62, opacity: 0.85 })];
      if (text) parts.push({ ...textPart(text, inner, INK.ink, { max: 54, min: 18, maxLines: 3, anchor: "middle", halo: BOARD_BG }).part, a: 0.55, b: 1 });
      return [el({ id: a.id, actionId: a.id, kind: a.kind, label: text || null, bbox: r, parts, natural: 0.95 + (text ? textDur(text) * 0.7 : 0) })];
    }
    case "icon": {
      // A pale colour spot pops in, the line drawing is sketched over it, then the caption.
      const r = inset(rect, 8);
      const name = resolveIcon(a.icon) ?? resolveIcon(text);
      const nodes = name ? iconNodes(name) : null;
      const capH = text ? Math.min(64, r.h * 0.32) : 0;
      if (!nodes) {
        warnings.push(`unknown icon "${a.icon}" for ${a.id}; drew a box instead`);
        return buildElement({ ...a, kind: "box", text: text || a.icon || "?" }, rect, warnings);
      }
      // The picture itself is what gets sized and centred, not the square it's drawn in: a car is wide and low.
      const [x0, y0, x1, y1] = (ICON_EXTENTS[name ?? ""] ?? [5, 5, 95, 95]).map((v) => v / 100);
      const room = { w: r.w, h: r.h - capH };
      const plain = Math.min(room.w, room.h);
      const size = Math.max(36, Math.min(plain * 1.16, (room.w * 0.94) / (x1 - x0), (room.h * 0.94) / (y1 - y0)));
      const ix = r.x + (r.w - size * (x0 + x1)) / 2;
      // A low picture and its caption meet halfway.
      const slack = text ? Math.max(0, (room.h - size * (y1 - y0)) / 2 - 10) / 2 : 0;
      const iy = r.y + (room.h - size * (y0 + y1)) / 2 + slack;
      const parts: Part[] = [
        blobPart(ix + size * 0.53, iy + size * 0.54, size * 1.12, size * 1.04, washOf(a.color), seed + 3, 0, 0.2),
        { type: "icon", nodes, x: ix, y: iy, size, color, a: 0.08, b: text ? 0.72 : 1 },
      ];
      const hull: Rect[] = [{ x: ix + size * x0, y: iy + size * y0, w: size * (x1 - x0), h: size * (y1 - y0) }];
      if (text) {
        const caption = textPart(text, { x: r.x - 10, y: r.y + r.h - capH - slack, w: r.w + 20, h: capH }, INK.ink, { max: 46, min: 18, maxLines: 2, anchor: "middle" });
        parts.push({ ...caption.part, a: 0.62, b: 1 });
        hull.push(caption.bbox);
      }
      const isHero = r.w >= 310 || r.h >= 310;
      return [
        el({
          id: a.id,
          actionId: a.id,
          kind: a.kind,
          label: text || name,
          bbox: union(hull),
          hull,
          art: { x: ix, y: iy, w: size, h: size },
          parts,
          natural: 1.1 + (text ? textDur(text) * 0.45 : 0),
          iconName: name ?? undefined,
          iconColor: color,
          slideIn: "up",
          ambient: true,
          ...(isHero ? { gentleFloat: true } : {}),
        }),
      ];
    }
    case "list": {
      const items = (a.items ?? []).map((s) => s.trim()).filter(Boolean).slice(0, 6);
      if (!items.length && text) items.push(text);
      if (!items.length) return [];
      const r = inset(rect, 10);
      // Bullets can be small drawings ("check" for takeaways) instead of dots.
      const bulletIcon = a.icon ? iconNodes(resolveIcon(a.icon) ?? "") : null;
      const indent = bulletIcon ? 52 : 34;
      let size = 54;
      let wrapped: ReturnType<typeof fitText>[] = [];
      for (; size >= 20; size -= 2) {
        wrapped = items.map((it) => fitText(it, r.w - indent, 999, { max: size, min: size, maxLines: 3 }));
        const total = wrapped.reduce((s, f) => s + f.lines.length * size * 1.12, 0) + (items.length - 1) * size * 0.35;
        if (total <= r.h) break;
      }
      const totalH = wrapped.reduce((s, f) => s + f.lines.length * size * 1.12, 0) + (items.length - 1) * size * 0.35;
      let y = r.y + Math.max(0, (r.h - totalH) / 2);
      return items.map((it, k) => {
        const f = wrapped[k];
        const h = f.lines.length * size * 1.12;
        const by = y + size * 0.45;
        const bullet = roughEllipse(r.x + 10, by, 13, 13, seed + k, { stroke: color, strokeWidth: 3, fill: color, fillStyle: "solid" });
        const iconSize = Math.min(40, size * 0.85);
        const bulletParts: Part[] = bulletIcon
          ? [{ type: "icon", nodes: bulletIcon, x: r.x, y: by - iconSize / 2, size: iconSize, color, a: 0, b: 0.2 }]
          : strokeParts(bullet, color, 3, 0, 0.12, undefined, { color, a: 0, b: 0.15, origin: [r.x + 10, by] });
        const tx = r.x + indent;
        const part: Part = { type: "text", x: tx, y: y + size * 0.8, lines: f.lines, size, lineHeight: 1.12, color: INK.ink, anchor: "start", weight: 600, widths: f.lines.map((l) => textWidth(l, size)), a: 0.15, b: 1 };
        const bbox = { x: tx, y, w: f.width, h };
        y += h + size * 0.35;
        return el({
          id: `${a.id}.${k}`,
          actionId: a.id,
          kind: "list-item",
          label: it,
          bbox,
          parts: [...bulletParts, part],
          natural: textDur(it) + 0.15,
          seq: k,
          seqCount: items.length,
        });
      });
    }
    case "flow": {
      const items = (a.items ?? []).map((s) => s.trim()).filter(Boolean).slice(0, 6);
      if (items.length < 2) return items.length ? buildElement({ ...a, kind: "box", text: items[0] }, rect, warnings) : [];
      const r = inset(rect, 10);
      const n = items.length;
      const horizontal = r.w >= r.h * 1.3;
      const gap = horizontal ? clamp(r.w * 0.08, 44, 96) : clamp(r.h * 0.12, 30, 70);
      const nodeW = horizontal ? (r.w - gap * (n - 1)) / n : Math.min(r.w, 420);
      const nodeH = horizontal ? Math.min(r.h, Math.max(84, nodeW * 0.62)) : (r.h - gap * (n - 1)) / n;
      const nodes: Rect[] = items.map((_, k) =>
        horizontal
          ? { x: r.x + k * (nodeW + gap), y: r.y + (r.h - nodeH) / 2, w: nodeW, h: nodeH }
          : { x: r.x + (r.w - nodeW) / 2, y: r.y + k * (nodeH + gap), w: nodeW, h: nodeH },
      );
      const out: BoardElement[] = [];
      const tint = tintOf(a.color);
      items.forEach((it, k) => {
        const nr = nodes[k];
        const paths = roughRect(nr.x, nr.y, nr.w, nr.h, seed + k * 7, { stroke: color, ...hatchFill(tint) });
        const { part } = textPart(it, inset(nr, 12), INK.ink, { max: 48, min: 16, maxLines: 3, anchor: "middle", halo: BOARD_BG });
        out.push(
          el({
            id: `${a.id}.${k}`,
            actionId: a.id,
            kind: "flow-node",
            label: it,
            bbox: nr,
            parts: [
              ...bodyParts(nr, false, washOf(a.color), 0.4, 0.6),
              ...strokeParts(paths, color, 3, 0, 0.42, rectPerimeter(nr), undefined, { color: tint, a: 0.4, b: 0.6, opacity: 0.85 }),
              { ...part, a: 0.56, b: 1 },
            ],
            natural: 0.7 + textDur(it) * 0.6,
            seq: k * 2,
            seqCount: n * 2 - 1,
            flowPulse: { index: k, total: n, period: Math.max(3.6, n * 1.15) },
            ambient: true,
          }),
        );
        if (k < n - 1) {
          const nx = nodes[k + 1];
          const p1: Pt = horizontal ? [nr.x + nr.w + 8, nr.y + nr.h / 2] : [nr.x + nr.w / 2, nr.y + nr.h + 6];
          const p2: Pt = horizontal ? [nx.x - 10, nx.y + nx.h / 2] : [nx.x + nx.w / 2, nx.y - 8];
          out.push(arrowElement(`${a.id}.a${k}`, a.id, [p1, p2], color, null, seed + k * 13, { seq: k * 2 + 1, seqCount: n * 2 - 1, flow: true }));
        }
      });
      return out;
    }
    case "cycle": {
      const items = (a.items ?? []).map((s) => s.trim()).filter(Boolean).slice(0, 6);
      if (items.length < 3) return buildElement({ ...a, kind: "flow" }, rect, warnings);
      const r = inset(rect, 8);
      const n = items.length;
      const nodeW = clamp(r.w * (n > 4 ? 0.3 : 0.36), 120, 280);
      const nodeH = clamp(r.h * (n > 4 ? 0.2 : 0.24), 64, 110);
      const [cx, cy] = center(r);
      const rx = Math.max(10, (r.w - nodeW) / 2);
      const ry = Math.max(10, (r.h - nodeH) / 2);
      const angle = (k: number) => -Math.PI / 2 + (k / n) * Math.PI * 2;
      const nodes: Rect[] = items.map((_, k) => ({ x: cx + rx * Math.cos(angle(k)) - nodeW / 2, y: cy + ry * Math.sin(angle(k)) - nodeH / 2, w: nodeW, h: nodeH }));
      const out: BoardElement[] = [];
      const tint = tintOf(a.color);
      items.forEach((it, k) => {
        const nr = nodes[k];
        const paths = roughEllipse(nr.x + nr.w / 2, nr.y + nr.h / 2, nr.w, nr.h, seed + k * 5, { stroke: color, ...hatchFill(tint, 11) });
        const { part } = textPart(it, { x: nr.x + nr.w * 0.12, y: nr.y + nr.h * 0.16, w: nr.w * 0.76, h: nr.h * 0.68 }, INK.ink, { max: 40, min: 15, maxLines: 2, anchor: "middle", halo: BOARD_BG });
        out.push(
          el({
            id: `${a.id}.${k}`,
            actionId: a.id,
            kind: "cycle-node",
            label: it,
            bbox: nr,
            parts: [
              ...bodyParts(nr, true, washOf(a.color), 0.4, 0.6),
              ...strokeParts(paths, color, 3, 0, 0.42, ellipsePoints(nr.x + nr.w / 2, nr.y + nr.h / 2, nr.w / 2, nr.h / 2), undefined, { color: tint, a: 0.4, b: 0.6, opacity: 0.85 }),
              { ...part, a: 0.56, b: 1 },
            ],
            natural: 0.7 + textDur(it) * 0.5,
            seq: k * 2,
            seqCount: n * 2,
            flowPulse: { index: k, total: n, period: Math.max(4.0, n * 1.2) },
            ambient: true,
          }),
        );
        // Arc from node k to node k+1 along the ring, trimmed outside both nodes.
        const k2 = (k + 1) % n;
        const a0 = angle(k);
        const a1 = k2 === 0 ? angle(n) : angle(k2);
        const pts: Pt[] = [];
        for (let s = 0; s <= 40; s++) {
          const t = a0 + ((a1 - a0) * s) / 40;
          pts.push([cx + rx * 1.04 * Math.cos(t), cy + ry * 1.04 * Math.sin(t)]);
        }
        const inside = (p: Pt, q: Rect) => p[0] > q.x - 12 && p[0] < q.x + q.w + 12 && p[1] > q.y - 12 && p[1] < q.y + q.h + 12;
        const arc = pts.filter((p) => !inside(p, nodes[k]) && !inside(p, nodes[k2]));
        if (arc.length >= 3) {
          const sample = [arc[0], arc[Math.floor(arc.length / 2)], arc[arc.length - 1]];
          const tip = arc[arc.length - 1];
          const [h1, h2] = arrowHead(tip, arc[Math.max(0, arc.length - 4)], 20);
          const parts: Part[] = [
            ...strokeParts(roughCurve(sample, seed + k * 11, { stroke: color, strokeWidth: 3 }), color, 3, 0, 0.8, arc),
            ...strokeParts(roughLinear([h1, tip, h2], seed + k * 17, { stroke: color, strokeWidth: 3 }), color, 3, 0.8, 1),
            flowPart(arc.slice(0, Math.max(2, arc.length - 3)), color),
          ];
          out.push(
            el({
              id: `${a.id}.a${k}`,
              actionId: a.id,
              kind: "cycle-arrow",
              label: null,
              bbox: union(arc.map(([x, y]) => ({ x, y, w: 1, h: 1 }))),
              parts,
              natural: 0.45,
              seq: k * 2 + 1,
              seqCount: n * 2,
              clickable: false,
              ambient: true,
            }),
          );
        }
      });
      return out;
    }
    case "plot": {
      const rawExpr = a.expr ?? "";
      const plotMode: "bead" | "tangent" | "area" = /\b(tangent|derivative|slope)\b/i.test(rawExpr)
        ? "tangent"
        : /\b(area|integral|riemann)\b/i.test(rawExpr)
          ? "area"
          : "bead";
      const cleanedExpr = rawExpr.replace(/\b(tangent|derivative|slope|area|integral|riemann)\b/gi, "").replace(/;\s*$/, "").trim();
      const parsed = cleanedExpr ? parsePlot(cleanedExpr) : null;
      if (!parsed) {
        warnings.push(`could not plot "${a.expr}" for ${a.id}`);
        return buildElement({ ...a, kind: "box", text: text || a.expr || "graph" }, rect, warnings);
      }
      const r = inset(rect, 12);
      const labelH = text ? 46 : 0;
      const p: Rect = { x: r.x + 18, y: r.y + labelH + 8, w: r.w - 36, h: r.h - labelH - 20 };
      const { fn, xMin, xMax } = parsed;
      const N = 160;
      const xs = Array.from({ length: N + 1 }, (_, i) => xMin + ((xMax - xMin) * i) / N);
      const ys = xs.map((x) => fn(x));
      const finite = ys.filter((y) => Number.isFinite(y)).sort((m, q) => m - q);
      if (finite.length < 4) return buildElement({ ...a, kind: "box", text: text || "graph" }, rect, warnings);
      let yMin = finite[Math.floor(finite.length * 0.02)];
      let yMax = finite[Math.ceil(finite.length * 0.98) - 1];
      if (yMax - yMin < 1e-9) {
        yMin -= 1;
        yMax += 1;
      }
      const span = yMax - yMin;
      if (yMin > 0 && yMin < span * 0.6) yMin = 0;
      if (yMax < 0 && -yMax < span * 0.6) yMax = 0;
      const pad = (yMax - yMin) * 0.08;
      yMin -= pad;
      yMax += pad;
      const X = (x: number) => p.x + ((x - xMin) / (xMax - xMin)) * p.w;
      const Y = (y: number) => p.y + p.h - ((y - yMin) / (yMax - yMin)) * p.h;
      const axisY = yMin <= 0 && yMax >= 0 ? Y(0) : p.y + p.h;
      const axisX = xMin <= 0 && xMax >= 0 ? X(0) : p.x;
      const trail: Pt[] = [];
      // Where the curve breaks off (an asymptote, say) the pen lifts, so each unbroken run is a stroke of its own.
      const runs: Pt[][] = [];
      let pen = false;
      xs.forEach((x, i) => {
        const y = ys[i];
        if (!Number.isFinite(y) || y < yMin - pad * 3 || y > yMax + pad * 3) {
          pen = false;
          return;
        }
        const at: Pt = [X(x), clamp(Y(y), p.y - 6, p.y + p.h + 6)];
        if (!pen) runs.push([]);
        runs[runs.length - 1].push(at);
        trail.push(at);
        pen = true;
      });
      const xTip: Pt = [p.x + p.w, axisY];
      const yTip: Pt = [axisX, p.y];
      const [xh1, xh2] = arrowHead(xTip, [p.x, axisY], 16);
      const [yh1, yh2] = arrowHead(yTip, [axisX, p.y + p.h], 16);
      const curveEnd = text ? 0.82 : 0.92;
      const parts: Part[] = [];
      // Crisp 3Blue1Brown / Desmos-style subtle coordinate gridlines behind the curve
      for (const frac of [0.25, 0.5, 0.75]) {
        const gx = p.x + p.w * frac;
        const gy = p.y + p.h * frac;
        parts.push(
          { type: "stroke", d: `M${gx.toFixed(1)} ${p.y.toFixed(1)} L${gx.toFixed(1)} ${(p.y + p.h).toFixed(1)}`, color: INK.ink, width: 1.2, opacity: 0.14, dashed: true, a: 0, b: 0.18 },
          { type: "stroke", d: `M${p.x.toFixed(1)} ${gy.toFixed(1)} L${(p.x + p.w).toFixed(1)} ${gy.toFixed(1)}`, color: INK.ink, width: 1.2, opacity: 0.14, dashed: true, a: 0, b: 0.18 },
        );
      }
      // When the curve is one unbroken stroke, shade the area under it once it's drawn.
      const continuous = trail.length === xs.length && trail.length > 1;
      if (continuous) {
        const area = `M${trail[0][0].toFixed(1)} ${axisY.toFixed(1)} ${trail.map(([x, y]) => `L${x.toFixed(1)} ${y.toFixed(1)}`).join(" ")} L${trail[trail.length - 1][0].toFixed(1)} ${axisY.toFixed(1)} Z`;
        parts.push({ type: "fill", d: area, color: washOf(a.color, "blue"), a: curveEnd - 0.06, b: curveEnd + 0.08, opacity: 0.9 });
      }
      parts.push(
        ...strokeParts(roughLine(p.x, axisY, xTip[0], axisY, seed, { strokeWidth: 2.5 }), INK.ink, 2.5, 0, 0.16, [[p.x, axisY], xTip]),
        ...strokeParts(roughLinear([xh1, xTip, xh2], seed + 2, { strokeWidth: 2.5 }), INK.ink, 2.5, 0.16, 0.2),
        ...strokeParts(roughLine(axisX, p.y + p.h, axisX, yTip[1], seed + 1, { strokeWidth: 2.5 }), INK.ink, 2.5, 0.12, 0.26, [[axisX, p.y + p.h], yTip]),
        ...strokeParts(roughLinear([yh1, yTip, yh2], seed + 3, { strokeWidth: 2.5 }), INK.ink, 2.5, 0.26, 0.3),
        ...runs
          .filter((run) => run.length > 1)
          .map((run): Part => {
            const from = (run[0][0] - p.x) / p.w;
            const to = (run[run.length - 1][0] - p.x) / p.w;
            return { type: "stroke", d: polyD(run), color, width: 4.5, a: 0.3 + (curveEnd - 0.3) * from, b: 0.3 + (curveEnd - 0.3) * to, trail: run };
          }),
      );
      if (trail.length >= 6) parts.push({ type: "tracer", trail, color, axisY, mode: plotMode, a: curveEnd, b: 1 });
      if (text) parts.push({ ...textPart(text, { x: r.x, y: r.y, w: r.w, h: labelH }, color, { max: 42, min: 18, maxLines: 1, anchor: "middle" }).part, a: 0.84, b: 1 });
      return [el({ id: a.id, actionId: a.id, kind: a.kind, label: text || a.expr, bbox: r, parts, natural: 2.3, ambient: trail.length >= 6 })];
    }
    case "bars": {
      const entries = parseBars(a.items);
      if (entries.length < 2) return buildElement({ ...a, kind: "list" }, rect, warnings);
      const r = inset(rect, 12);
      const n = entries.length;
      // An optional chart title (text) sits above the bars.
      const titleH = text ? clamp(r.h * 0.13, 30, 48) : 0;
      const valueSize = clamp(r.h * 0.11, 22, 40);
      const labelH = clamp(r.h * 0.17, 34, 64);
      const top = r.y + titleH + valueSize * 1.5;
      const base = r.y + r.h - labelH;
      const slot = r.w / n;
      const barW = clamp(slot * 0.62, 26, 170);
      const max = Math.max(...entries.map((e) => e.value));
      const tint = tintOf(a.color, "blue");
      const title = text ? textPart(text, { x: r.x, y: r.y, w: r.w, h: titleH }, color, { max: 40, min: 18, maxLines: 1, anchor: "middle" }) : null;
      const axisLine = strokeParts(roughLine(r.x - 6, base, r.x + r.w + 6, base + 2, seed, { strokeWidth: 3 }), INK.ink, 3, title ? 0.45 : 0, 1, [[r.x - 6, base], [r.x + r.w + 6, base]]);
      const axis = el({
        id: `${a.id}.axis`,
        actionId: a.id,
        kind: "bars-axis",
        label: text || null,
        bbox: title ? union([title.bbox, { x: r.x, y: base - 2, w: r.w, h: 4 }]) : { x: r.x, y: base - 2, w: r.w, h: 4 },
        parts: title ? [{ ...title.part, a: 0, b: 0.5 }, ...axisLine] : axisLine,
        natural: title ? 0.4 + textDur(text) : 0.4,
        clickable: false,
        seq: 0,
        seqCount: n + 1,
      });
      const bars = entries.map((e, k) => {
        const x = r.x + slot * k + (slot - barW) / 2;
        const h = max > 0 ? Math.max(8, (Math.max(0, e.value) / max) * (base - top)) : 8;
        const paths = roughRect(x, base - h, barW, h, seed + k * 7, { stroke: color, ...hatchFill(tint, 10) });
        const label = textPart(e.label, { x: x - (slot - barW) / 2 + 4, y: base + 6, w: slot - 8, h: labelH - 8 }, INK.ink, { max: 34, min: 14, maxLines: 2, anchor: "middle" });
        return el({
          id: `${a.id}.${k}`,
          actionId: a.id,
          kind: "bar",
          label: `${e.label}: ${e.display}`,
          bbox: { x, y: base - h - valueSize * 1.3, w: barW, h: h + valueSize * 1.3 },
          parts: [
            {
              type: "bar",
              x,
              w: barW,
              h,
              base,
              outline: paths.find((p) => p.kind === "outline")?.d ?? "",
              hatch: paths.find((p) => p.kind === "hatch")?.d ?? "",
              color,
              tint,
              value: { text: e.display, num: countsUp(e.display, parseNumber(e.display)) ? parseNumber(e.display) : null, size: valueSize },
              a: 0,
              b: 0.85,
            },
            { ...label.part, a: 0.1, b: 0.6 },
          ],
          natural: 1.1,
          seq: k + 1,
          seqCount: n + 1,
        });
      });
      return [axis, ...bars];
    }
    case "number": {
      // A key quantity that counts up as it appears, on a pale colour spot, with an optional caption.
      if (!/\d/.test(text)) return buildElement({ ...a, kind: "text" }, rect, warnings);
      const r = inset(rect, 10);
      const caption = (a.items?.[0] ?? "").trim();
      const capH = caption ? clamp(r.h * 0.3, 30, 60) : 0;
      const box: Rect = { x: r.x, y: r.y, w: r.w, h: r.h - capH };
      const fit = fitText(text, box.w * 0.92, box.h * 0.8, { max: 120, min: 26, maxLines: 1 });
      const width = textWidth(fit.lines[0] ?? text, fit.size);
      const cx = box.x + box.w / 2;
      const baseline = box.y + box.h / 2 + fit.size * 0.33;
      const num = parseNumber(text);
      const [spotW, spotH] = [Math.min(box.w, width + fit.size * 0.9), Math.min(box.h, fit.size * 1.25)];
      const hull: Rect[] = [{ x: cx - spotW / 2, y: box.y + box.h / 2 + 4 - spotH / 2, w: spotW, h: spotH }];
      const parts: Part[] = [
        blobPart(cx, box.y + box.h / 2 + 4, spotW, spotH, washOf(a.color, "orange"), seed + 5, 0, 0.18),
        { type: "count", x: cx, y: baseline, size: fit.size, color, anchor: "middle", weight: 700, text, num: countsUp(text, num) ? num : null, a: 0.05, b: 0.8 },
      ];
      if (caption) {
        const c = textPart(caption, { x: r.x - 10, y: r.y + r.h - capH, w: r.w + 20, h: capH }, INK.ink, { max: 40, min: 16, maxLines: 2, anchor: "middle" });
        parts.push({ ...c.part, a: 0.7, b: 1 });
        hull.push(c.bbox);
      }
      return [el({ id: a.id, actionId: a.id, kind: a.kind, label: caption ? `${text} ${caption}` : text, bbox: union(hull), hull, parts, natural: 1.5 + (caption ? textDur(caption) * 0.4 : 0), sparkle: { color } })];
    }
    case "sketch": {
      // The model's own line drawing, drawn shape by shape in the board's hand-drawn style.
      const r = inset(rect, 10);
      const capH = text ? Math.min(52, r.h * 0.2) : 0;
      const box: Rect = { x: r.x, y: r.y, w: r.w, h: r.h - capH };
      const shapes = parseSketch(a.items, box);
      if (!shapes.length) {
        warnings.push(`sketch ${a.id}: no shapes it could draw`);
        return text ? buildElement({ ...a, kind: "box" }, rect, warnings) : [];
      }
      const n = shapes.length;
      const span = text ? 0.86 : 1;
      const parts: Part[] = [];
      // The drawing's own bounds: arrows, notes and the camera go to what's drawn, not to empty space around it.
      const bounds: Rect[] = [];
      // Which parts each shape became (to find a pendulum's beam afterwards).
      const ranges: [number, number][] = [];
      shapes.forEach((sh, i) => {
        const first = parts.length;
        const a0 = (i / n) * span;
        const a1 = ((i + 1) / n) * span;
        const c = sh.color ? INK[sh.color] : color;
        if (sh.text) {
          const tb: Rect = { x: sh.text.x - 140, y: sh.text.y - sh.text.size * 0.75, w: 280, h: sh.text.size * 1.5 };
          const t = textPart(sh.text.words, tb, c, { max: sh.text.size, min: 14, maxLines: 1, anchor: "middle" });
          parts.push({ ...t.part, a: a0, b: a1 });
          bounds.push(t.bbox);
          return;
        }
        bounds.push(inset(union([...sh.trail, ...(sh.head ?? [])].map(([x, y]) => ({ x, y, w: 0, h: 0 }))), -4));
        const tint = tintOf(sh.color ?? a.color);
        const sw = sh.weight === "thick" ? 5 : sh.weight === "thin" ? 2 : 3;
        const fillOpts = sh.closed && sh.fill === "hatch" ? hatchFill(tint, 10) : sh.fill === "solid" ? { fill: c, fillStyle: "solid" } : {};
        const paths = roughPath(sh.d, seed + i * 11, { stroke: c, strokeWidth: sw, ...fillOpts });
        parts.push(
          ...strokeParts(
            paths,
            c,
            sw,
            a0,
            a0 + (a1 - a0) * (sh.fill === "hatch" ? 0.6 : 1),
            sh.trail,
            sh.fill === "solid" ? { color: c, a: a0 + (a1 - a0) * 0.5, b: a1, opacity: 0.9 } : undefined,
            sh.fill === "hatch" ? { color: tint, a: a0 + (a1 - a0) * 0.5, b: a1, opacity: 0.85 } : undefined,
            sh.dashed,
          ),
        );
        if (sh.head) parts.push(...strokeParts(roughLinear(sh.head, seed + i * 13, { stroke: c, strokeWidth: sw }), c, sw, a0 + (a1 - a0) * 0.8, a1));
        ranges[i] = [first, parts.length];
      });
      const art = union(bounds);
      // A flat line across the very top (the beam a pendulum hangs from) stays put while the rest swings.
      const beamY = art.y + Math.max(12, art.h * 0.08);
      shapes.forEach((sh, i) => {
        if (sh.text || sh.closed || sh.head || !ranges[i]) return;
        const xs = sh.trail.map((q) => q[0]);
        const ys = sh.trail.map((q) => q[1]);
        const flat = Math.max(...xs) - Math.min(...xs) > 3 * (Math.max(...ys) - Math.min(...ys));
        if (!flat || Math.max(...ys) > beamY || shapes.length < 2) return;
        for (let k = ranges[i][0]; k < ranges[i][1]; k++) {
          const part = parts[k];
          if (part.type === "stroke") parts[k] = { ...part, fixed: true };
        }
      });
      let bbox = art;
      const hull = [art];
      if (text) {
        // The caption sits just under the drawing, centred on it.
        const capY = Math.min(r.y + r.h - capH, art.y + art.h + 4);
        const cx = clamp(art.x + art.w / 2, r.x + r.w / 2 - 20, r.x + r.w / 2 + 20);
        const cap = textPart(text, { x: cx - r.w / 2 - 10, y: capY, w: r.w + 20, h: capH }, INK.ink, { max: 44, min: 16, maxLines: 1, anchor: "middle" });
        parts.push({ ...cap.part, a: 0.86, b: 1 });
        hull.push(cap.bbox);
        bbox = union([art, cap.bbox]);
      }
      return [el({ id: a.id, actionId: a.id, kind: a.kind, label: text || "the drawing", bbox: inset(bbox, -6), hull, art, parts, natural: Math.min(3.4, 0.5 + n * 0.4) + (text ? 0.4 : 0) })];
    }
    case "particles": {
      // Animated particle simulation: gas, heat, directed flow, orbital swirl, or radial burst.
      const r = inset(rect, 10);
      const capH = text ? Math.min(46, r.h * 0.2) : 0;
      const box: Rect = { x: r.x, y: r.y, w: r.w, h: r.h - capH };
      const spec = (a.expr ?? "").toLowerCase();
      const count = clampInt(Number(spec.match(/\d+/)?.[0] ?? 16), 4, 34);
      const speed = /very fast|hot/.test(spec) ? 230 : /fast/.test(spec) ? 155 : /slow|cold/.test(spec) ? 45 : 95;
      const mode: Extract<Part, { type: "particles" }>["mode"] = /flow\s*left|left/.test(spec)
        ? "flow-left"
        : /flow|stream|right|current|wind/.test(spec)
          ? "flow-right"
          : /orbit|swirl|vortex|spin|disk/.test(spec)
            ? "orbit"
            : /explode|burst|radiate|expand|bang/.test(spec)
              ? "explode"
              : "bounce";
      const inner = inset(box, 14);
      const parts: Part[] = [
        ...strokeParts(roughRect(box.x, box.y, box.w, box.h, seed, { stroke: color, strokeWidth: 2.5, roughness: 0.9 }), color, 2.5, 0, 0.4, rectPerimeter(box)),
        { type: "particles", x: inner.x, y: inner.y, w: inner.w, h: inner.h, n: count, speed, r: clamp(Math.min(inner.w, inner.h) / 34, 5, 10), color, seed, mode, a: 0.3, b: 0.7 },
      ];
      if (text) parts.push({ ...textPart(text, { x: r.x - 10, y: r.y + r.h - capH, w: r.w + 20, h: capH }, INK.ink, { max: 40, min: 16, maxLines: 1, anchor: "middle" }).part, a: 0.7, b: 1 });
      return [el({ id: a.id, actionId: a.id, kind: a.kind, label: text || "particles", bbox: r, parts, natural: 1.3, ambient: true })];
    }
    case "timeline": {
      // Events along a line, labels alternating above and below; short "dates" become numbered stops.
      const events = (a.items ?? [])
        .map((it) => {
          const i = it.indexOf(":");
          return i > 0 ? { date: it.slice(0, i).trim(), label: it.slice(i + 1).trim() } : { date: "", label: it.trim() };
        })
        .filter((e) => e.label)
        .slice(0, 7);
      if (events.length < 2) return buildElement({ ...a, kind: "list" }, rect, warnings);
      const r = inset(rect, 10);
      const n = events.length;
      const axisY = r.y + r.h / 2;
      const xs = events.map((_, k) => r.x + (r.w * (k + 0.5)) / n);
      const [h1, h2] = arrowHead([r.x + r.w, axisY], [r.x, axisY], 18);
      const axis = el({
        id: `${a.id}.axis`,
        actionId: a.id,
        kind: "timeline-axis",
        label: null,
        bbox: { x: r.x, y: axisY - 10, w: r.w, h: 20 },
        parts: [
          ...strokeParts(roughLine(r.x, axisY, r.x + r.w, axisY + 2, seed, { stroke: INK.ink, strokeWidth: 3 }), INK.ink, 3, 0, 0.85, [[r.x, axisY], [r.x + r.w, axisY]]),
          ...strokeParts(roughLinear([h1, [r.x + r.w, axisY], h2], seed + 1, { stroke: INK.ink, strokeWidth: 3 }), INK.ink, 3, 0.85, 1),
          flowPart([[r.x, axisY], [r.x + r.w - 20, axisY]], color),
        ],
        natural: 0.7,
        clickable: false,
        ambient: true,
        seq: 0,
        seqCount: n + 1,
      });
      const slotW = Math.min(r.w / n, 320) * 1.55;
      const items = events.map((e, k) => {
        const x = xs[k];
        const up = k % 2 === 0;
        const numbered = e.date.length > 0 && e.date.length <= 3;
        const parts: Part[] = [];
        let markerBox: Rect;
        if (numbered) {
          const d = 50;
          parts.push(
            ...strokeParts(roughEllipse(x, axisY, d, d, seed + k * 7, { stroke: color, strokeWidth: 3, fill: washOf(a.color, "blue"), fillStyle: "solid" }), color, 3, 0, 0.3, ellipsePoints(x, axisY, d / 2, d / 2), {
              color: washOf(a.color, "blue"),
              a: 0,
              b: 0.08,
              origin: [x, axisY],
            }),
            { ...textPart(e.date, { x: x - d / 2, y: axisY - d / 2, w: d, h: d }, color, { max: 30, min: 16, maxLines: 1, anchor: "middle" }).part, weight: 700, a: 0.2, b: 0.35 },
          );
          markerBox = { x: x - d / 2, y: axisY - d / 2, w: d, h: d };
        } else {
          parts.push(...strokeParts(roughEllipse(x, axisY, 18, 18, seed + k * 7, { stroke: color, strokeWidth: 3, fill: color, fillStyle: "solid" }), color, 3, 0, 0.15, undefined, { color, a: 0, b: 0.15, origin: [x, axisY] }));
          const dateX = clamp(x - slotW / 2, r.x, Math.max(r.x, r.x + r.w - slotW));
          const dateBox: Rect = { x: dateX, y: up ? axisY - 52 : axisY + 14, w: slotW, h: 38 };
          if (e.date) parts.push({ ...textPart(e.date, dateBox, color, { max: 32, min: 16, maxLines: 1, anchor: "middle" }).part, weight: 700, a: 0.1, b: 0.4 });
          markerBox = { x: x - 9, y: axisY - 9, w: 18, h: 18 };
        }
        const gap = numbered ? 34 : e.date ? 58 : 18;
        const clampedX = clamp(x - slotW / 2, r.x, Math.max(r.x, r.x + r.w - slotW));
        const labelBox: Rect = up ? { x: clampedX, y: r.y, w: slotW, h: axisY - gap - r.y } : { x: clampedX, y: axisY + gap, w: slotW, h: r.y + r.h - axisY - gap };
        const label = textPart(e.label, labelBox, INK.ink, { max: 38, min: 15, maxLines: 3, anchor: "middle" });
        parts.push({ ...label.part, a: 0.35, b: 1 });
        return el({
          id: `${a.id}.${k}`,
          actionId: a.id,
          kind: "timeline-event",
          label: e.date ? `${e.date}: ${e.label}` : e.label,
          bbox: onBoard(union([markerBox, label.bbox])),
          parts,
          natural: 0.5 + textDur(e.label) * 0.6,
          seq: k + 1,
          seqCount: n + 1,
          flowPulse: { index: k, total: n, period: Math.max(4.0, n * 1.3) },
          ambient: true,
        });
      });
      return [axis, ...items];
    }
    case "pie": {
      // Shares of a whole: wedges sweep open one by one, with a legend of percentages.
      const entries = parseBars(a.items).filter((e) => e.value > 0);
      const total = entries.reduce((sum, e) => sum + e.value, 0);
      if (entries.length < 2 || total <= 0) return buildElement({ ...a, kind: "list" }, rect, warnings);
      const r = inset(rect, 10);
      const titleH = text ? clamp(r.h * 0.14, 28, 46) : 0;
      const area: Rect = { x: r.x, y: r.y + titleH, w: r.w, h: r.h - titleH };
      const rad = Math.max(40, Math.min(area.h / 2 - 8, area.w * 0.26));
      const cx = area.x + rad + 10;
      const cy = area.y + area.h / 2;
      const legendX = cx + rad + 34;
      const rowH = Math.min(56, area.h / entries.length);
      const legendTop = cy - (rowH * entries.length) / 2;
      const palette: Color[] = ["blue", "orange", "green", "purple", "red", "ink"];
      const ring = el({
        id: `${a.id}.ring`,
        actionId: a.id,
        kind: "pie-ring",
        label: text || null,
        bbox: { x: cx - rad, y: cy - rad, w: rad * 2, h: rad * 2 },
        parts: [
          ...strokeParts(roughEllipse(cx, cy, rad * 2, rad * 2, seed, { stroke: INK.ink, strokeWidth: 2.5 }), INK.ink, 2.5, 0, 0.7, ellipsePoints(cx, cy, rad, rad)),
          ...(text ? [{ ...textPart(text, { x: r.x, y: r.y, w: r.w, h: titleH }, color, { max: 40, min: 18, maxLines: 1, anchor: "middle" }).part, a: 0.3, b: 1 } as Part] : []),
        ],
        natural: text ? 0.6 + textDur(text) * 0.5 : 0.6,
        clickable: false,
        seq: 0,
        seqCount: entries.length + 1,
      });
      let acc = 0;
      const wedges = entries.map((e, k) => {
        const tone = palette[k % palette.length];
        const a0 = (acc / total) * Math.PI * 2;
        acc += e.value;
        const a1 = (acc / total) * Math.PI * 2;
        const pct = `${Math.round((e.value / total) * 100)}%`;
        const ly = legendTop + k * rowH;
        const swatch = roughRect(legendX, ly + rowH * 0.22, rowH * 0.5, rowH * 0.5, seed + k * 5, { stroke: INK[tone], strokeWidth: 2, fill: HATCH[tone], fillStyle: "solid" });
        const legend = textPart(`${e.label} · ${pct}`, { x: legendX + rowH * 0.7, y: ly, w: Math.max(80, r.x + r.w - legendX - rowH * 0.7), h: rowH }, INK.ink, { max: 34, min: 14, maxLines: 1 });
        return el({
          id: `${a.id}.${k}`,
          actionId: a.id,
          kind: "pie-wedge",
          label: `${e.label}: ${pct}`,
          bbox: union([{ x: cx - rad, y: cy - rad, w: rad * 2, h: rad * 2 }, legend.bbox]),
          parts: [
            { type: "wedge", cx, cy, r: rad, a0, a1, color: INK[tone], tint: HATCH[tone], a: 0, b: 0.75 },
            ...strokeParts(swatch, INK[tone], 2, 0.3, 0.5, undefined, { color: HATCH[tone], a: 0.3, b: 0.4 }),
            { ...legend.part, a: 0.45, b: 1 },
          ],
          natural: 1.1,
          seq: k + 1,
          seqCount: entries.length + 1,
        });
      });
      return [ring, ...wedges];
    }
    case "compare": {
      // A small table: headers first, then one row at a time.
      const rows = (a.items ?? [])
        .map((it) => it.split("|").map((c) => c.trim()))
        .filter((cells) => cells.length >= 2)
        .slice(0, 6);
      if (rows.length < 2) return buildElement({ ...a, kind: "list", items: (a.items ?? []).map((it) => it.replace(/\s*\|\s*/g, " — ")) }, rect, warnings);
      const cols = Math.min(3, Math.max(...rows.map((cells) => cells.length)));
      const r = inset(rect, 10);
      const headH = r.h / (rows.length + 0.25) * 1.25;
      const rowH = (r.h - headH) / (rows.length - 1);
      const colW = r.w / cols;
      const tint = washOf(a.color, "blue");
      const size = Math.min(40, rowH * 0.42);
      const cellPart = (txt: string, i: number, y: number, h: number, c: string, weight: number, a0: number, b0: number): Part => ({
        ...textPart(txt, { x: r.x + i * colW + 10, y: y + 4, w: colW - 20, h: h - 8 }, c, { max: size, min: 14, maxLines: 2, anchor: "middle" }).part,
        weight,
        a: a0,
        b: b0,
      });
      const lines: Part[] = [
        ...strokeParts(roughRect(r.x, r.y, r.w, r.h, seed, { stroke: color, strokeWidth: 2.5, roughness: 0.8 }), color, 2.5, 0, 0.35, rectPerimeter(r)),
        ...Array.from({ length: cols - 1 }, (_, i) => strokeParts(roughLine(r.x + (i + 1) * colW, r.y, r.x + (i + 1) * colW, r.y + r.h, seed + 3 + i, { stroke: color, strokeWidth: 2 }), color, 2, 0.2, 0.45)).flat(),
        ...strokeParts(roughLine(r.x, r.y + headH, r.x + r.w, r.y + headH, seed + 9, { stroke: color, strokeWidth: 2.5 }), color, 2.5, 0.35, 0.5),
      ];
      const headCols: Color[] = cols === 2 ? ["blue", "orange"] : ["blue", "orange", "green"];
      const headFills: Part[] = Array.from({ length: cols }, (_, i) => {
        const colTone = headCols[i % headCols.length];
        const fillRect = roughRect(r.x + i * colW + 3, r.y + 3, colW - 6, headH - 6, seed + 11 + i, { fill: washOf(colTone), fillStyle: "solid", stroke: "none" });
        return strokeParts(fillRect, INK[colTone], 0, 0, 0, undefined, { color: washOf(colTone), a: 0, b: 0.16, opacity: 0.92 });
      }).flat();
      const head = el({
        id: `${a.id}.head`,
        actionId: a.id,
        kind: "compare-head",
        label: rows[0].join(" vs "),
        bbox: r,
        parts: [...headFills, ...lines, ...rows[0].slice(0, cols).map((h, i) => cellPart(h, i, r.y, headH, INK[headCols[i % headCols.length]], 700, 0.5 + i * 0.1, 0.8 + i * 0.07))],
        natural: 1.2,
        clickable: false,
        seq: 0,
        seqCount: rows.length,
      });
      const body = rows.slice(1).map((cells, k) => {
        const y = r.y + headH + k * rowH;
        const parts: Part[] = [];
        if (k % 2 === 1) {
          const zebra = roughRect(r.x + 4, y + 2, r.w - 8, rowH - 4, seed + 40 + k, { fill: tint, fillStyle: "solid", stroke: "none" });
          parts.push(...strokeParts(zebra, color, 0, 0, 0, undefined, { color: tint, a: 0, b: 0.12, opacity: 0.36 }));
        }
        parts.push(...cells.slice(0, cols).map((c, i) => cellPart(c, i, y, rowH, INK.ink, 600, (i / cols) * 0.9, ((i + 1) / cols) * 0.9 + 0.1)));
        if (k < rows.length - 2) parts.push(...strokeParts(roughLine(r.x + 6, y + rowH, r.x + r.w - 6, y + rowH, seed + 20 + k, { stroke: HATCH[a.color ?? "ink"], strokeWidth: 2 }), HATCH[a.color ?? "ink"], 2, 0, 0.3));
        return el({ id: `${a.id}.${k}`, actionId: a.id, kind: "compare-row", label: cells.join(" | "), bbox: { x: r.x, y, w: r.w, h: rowH }, parts, natural: 0.4 + textDur(cells.join(" ")) * 0.6, seq: k + 1, seqCount: rows.length });
      });
      return [head, ...body];
    }
    case "wave": {
      // A live propagating or standing wave inside a crisp hand-drawn frame: light, sound, radio, AC, tides.
      const r = inset(rect, 10);
      const capH = text ? Math.min(46, r.h * 0.22) : 0;
      const box: Rect = { x: r.x, y: r.y, w: r.w, h: r.h - capH };
      const spec = (a.expr ?? "").toLowerCase();
      const standing = /standing/.test(spec);
      const freqM = spec.match(/(?:freq(?:uency)?\s*=?\s*|(\d+(?:\.\d+)?)\s*(?:hz|cycles?|waves?))(\d+(?:\.\d+)?)?/);
      const rawCycles = Number(freqM?.[2] ?? freqM?.[1] ?? (/high|short/.test(spec) ? 4 : /low|long/.test(spec) ? 1.5 : 2.5));
      const cycles = clamp(Number.isFinite(rawCycles) ? rawCycles : 2.5, 1, 6);
      const speed = /very fast/.test(spec) ? 4.8 : /fast|high/.test(spec) ? 3.4 : /slow|low/.test(spec) ? 1.4 : 2.3;
      const amp = /small|quiet|low amp/.test(spec) ? 0.24 : /big|loud|high amp/.test(spec) ? 0.4 : 0.34;
      const inner = inset(box, 14);
      const midY = inner.y + inner.h / 2;
      const parts: Part[] = [
        ...strokeParts(roughRect(box.x, box.y, box.w, box.h, seed, { stroke: color, strokeWidth: 2.5, roughness: 0.85 }), color, 2.5, 0, 0.35, rectPerimeter(box)),
        ...strokeParts(roughLine(inner.x, midY, inner.x + inner.w, midY, seed + 2, { stroke: INK.ink, strokeWidth: 1.8, roughness: 0.5 }), INK.ink, 1.8, 0.2, 0.4, undefined, undefined, undefined, true),
        { type: "wave", x: inner.x, y: inner.y, w: inner.w, h: inner.h, cycles, amp, speed, standing, color, tint: washOf(a.color, "blue"), a: 0.32, b: 0.85 },
      ];
      if (text) parts.push({ ...textPart(text, { x: r.x - 10, y: r.y + r.h - capH, w: r.w + 20, h: capH }, INK.ink, { max: 40, min: 16, maxLines: 1, anchor: "middle" }).part, a: 0.72, b: 1 });
      return [el({ id: a.id, actionId: a.id, kind: a.kind, label: text || "wave", bbox: r, parts, natural: 1.5, ambient: true })];
    }
    case "gauge": {
      // An animated semicircular instrument dial whose needle sweeps to a target reading.
      const r = inset(rect, 10);
      const capH = text ? Math.min(50, r.h * 0.24) : 0;
      const dial: Rect = { x: r.x, y: r.y, w: r.w, h: r.h - capH };
      const rawSpec = (a.expr ?? text ?? "50%").trim();
      const rangeM = rawSpec.match(/(-?\d+(?:\.\d+)?)\s*(?:\.\.|to|-)\s*(-?\d+(?:\.\d+)?)\s*[:=]\s*(-?\d+(?:\.\d+)?)/i);
      let fraction = 0.5;
      let display = "";
      let minLabel = "0";
      let maxLabel = "100";
      if (rangeM) {
        const lo = Number(rangeM[1]);
        const hi = Number(rangeM[2]);
        const val = Number(rangeM[3]);
        fraction = hi > lo ? clamp((val - lo) / (hi - lo), 0.04, 0.98) : 0.5;
        display = rangeM[3];
        minLabel = rangeM[1];
        maxLabel = rangeM[2];
      } else {
        const parsedNum = parseNumber(rawSpec) ?? parseNumber(text);
        if (parsedNum) {
          display = rawSpec.includes("%") || (parsedNum.value >= 0 && parsedNum.value <= 100 && /%/.test(rawSpec)) ? `${parsedNum.value}%` : `${parsedNum.prefix}${parsedNum.value}${parsedNum.suffix}`.trim();
          fraction = rawSpec.includes("%") || parsedNum.value <= 100 ? clamp(parsedNum.value / 100, 0.04, 0.98) : 0.72;
          minLabel = "0";
          maxLabel = rawSpec.includes("%") ? "100%" : "100";
        } else {
          const low = rawSpec.toLowerCase();
          fraction = /very high|max|full/.test(low) ? 0.92 : /high|hot|fast/.test(low) ? 0.8 : /low|cold|slow/.test(low) ? 0.2 : 0.5;
          display = `${Math.round(fraction * 100)}%`;
          minLabel = "Low";
          maxLabel = "High";
        }
      }
      const rad = Math.max(46, Math.min(dial.w * 0.42, dial.h * 0.68));
      const cx = dial.x + dial.w / 2;
      const cy = dial.y + Math.min(dial.h - 16, rad + Math.max(12, (dial.h - rad - 16) * 0.55));
      const num = parseNumber(display);
      const parts: Part[] = [
        {
          type: "gauge",
          cx,
          cy,
          r: rad,
          fraction,
          display,
          minLabel,
          maxLabel,
          color,
          tint: tintOf(a.color, "blue"),
          wash: washOf(a.color, "blue"),
          num: countsUp(display, num) ? num : null,
          a: 0,
          b: text ? 0.82 : 1,
        },
      ];
      if (text) parts.push({ ...textPart(text, { x: r.x - 10, y: r.y + r.h - capH, w: r.w + 20, h: capH }, INK.ink, { max: 42, min: 16, maxLines: 1, anchor: "middle" }).part, a: 0.72, b: 1 });
      return [el({ id: a.id, actionId: a.id, kind: a.kind, label: text ? `${text}: ${display}` : display, bbox: r, parts, natural: 1.5, ambient: true })];
    }
    case "equation": {
      // A standout formula or law card with a soft hand-drawn wash, accent bar, bold formula, and optional meaning line.
      if (!text) return [];
      const r = inset(rect, 10);
      const meaning = (a.items?.[0] ?? "").trim();
      const meanH = meaning ? clamp(r.h * 0.32, 28, 50) : 0;
      const wash = washOf(a.color, "blue");
      const card = roughRect(r.x, r.y, r.w, r.h, seed, { fill: wash, fillStyle: "solid", stroke: color, strokeWidth: 2.8, roughness: 0.9 });
      const bar = roughLine(r.x + 12, r.y + 14, r.x + 12, r.y + r.h - 14, seed + 4, { stroke: color, strokeWidth: 7, roughness: 0.6 });
      const formulaBox: Rect = { x: r.x + 28, y: r.y + 8, w: r.w - 40, h: r.h - meanH - 12 };
      const formula = textPart(text, formulaBox, color, { max: 72, min: 24, maxLines: 2, anchor: "middle", weight: 700 });
      const singleLineFormula = formula.part.lines.length === 1;
      const parts: Part[] = [
        ...strokeParts(card, color, 2.8, 0.04, 0.34, rectPerimeter(r), { color: wash, a: 0, b: 0.16, opacity: 0.92, origin: center(r) }),
        ...strokeParts(bar, color, 7, 0.12, 0.32),
        singleLineFormula
          ? { type: "formula", x: formula.part.x, y: formula.part.y, size: formula.part.size, text, color, a: 0.28, b: meaning ? 0.78 : 1 }
          : { ...formula.part, a: 0.28, b: meaning ? 0.78 : 1 },
      ];
      if (meaning) {
        parts.push({
          ...textPart(meaning, { x: r.x + 24, y: r.y + r.h - meanH - 4, w: r.w - 36, h: meanH }, INK.ink, { max: 32, min: 15, maxLines: 1, anchor: "middle" }).part,
          a: 0.72,
          b: 1,
        });
      }
      return [el({ id: a.id, actionId: a.id, kind: a.kind, label: meaning ? `${text} (${meaning})` : text, bbox: r, parts, natural: 1.2 + textDur(text) * 0.6, pop: true, slideIn: "up", sparkle: { color }, ambient: true })];
    }
    case "field": {
      // Live animated physical field simulation: spacetime, ripples, rays, magnetic, blackhole, prism, interference, vector_field.
      const r = inset(rect, 10);
      const capH = text ? Math.min(48, r.h * 0.2) : 0;
      const box: Rect = { x: r.x, y: r.y, w: r.w, h: r.h - capH };
      const spec = `${a.expr ?? ""} ${text}`.toLowerCase();
      const mode: Extract<Part, { type: "field" }>["mode"] = /black\s*hole|horizon|accretion|singularity|vortex/.test(spec)
        ? "blackhole"
        : /prism|rainbow|spectrum|refract|dispers|white light/.test(spec)
          ? "prism"
          : /interfer|double\s*slit|superpos|overlap|diffract/.test(spec)
            ? "interference"
            : /vector|gradient|flow\s*field|fluid|wind\s*field|slope|velocity\s*field|force\s*field/.test(spec)
              ? "vector_field"
              : /spacetime|gravity|fabric|warp|curvature|grid/.test(spec)
                ? "spacetime"
                : /magnet|dipole|pole|loop|charge/.test(spec)
                  ? "magnetic"
                  : /ray|sun|burst|star|shine|radiat|light/.test(spec)
                    ? "rays"
                    : "ripples";
      const parts: Part[] = [
        { type: "field", x: box.x, y: box.y, w: box.w, h: box.h, mode, color, tint: washOf(a.color, "blue"), a: 0, b: text ? 0.8 : 1 },
      ];
      if (text) parts.push({ ...textPart(text, { x: r.x - 10, y: r.y + r.h - capH, w: r.w + 20, h: capH }, INK.ink, { max: 42, min: 16, maxLines: 1, anchor: "middle", halo: BOARD_BG }).part, a: 0.68, b: 1 });
      return [el({ id: a.id, actionId: a.id, kind: a.kind, label: text || `${mode} field`, bbox: r, parts, natural: 1.4, slideIn: "up", ambient: true })];
    }
    case "network": {
      // Live animated multi-layer neural/graph network with continuous pulsing forward signals.
      const r = inset(rect, 10);
      const capH = text ? Math.min(46, r.h * 0.18) : 0;
      const box: Rect = { x: r.x, y: r.y, w: r.w, h: r.h - capH - (text ? 10 : 0) };
      const raw = (a.items ?? []).map((s) => s.trim()).filter(Boolean).slice(0, 4);
      const defaultCounts = [3, 4, 3, 2];
      const layers: { label: string; count: number }[] = raw.length >= 2
        ? raw.map((it, i) => {
            const m = it.match(/^(.*?)\s*[:=]\s*(\d+)\s*$/);
            if (m) return { label: m[1].trim() || `L${i + 1}`, count: clampInt(Number(m[2]), 1, 5) };
            const nM = it.match(/(\d+)/);
            const lbl = it.replace(/\d+/g, "").trim() || `Layer ${i + 1}`;
            return { label: lbl, count: nM ? clampInt(Number(nM[1]), 1, 5) : defaultCounts[i % defaultCounts.length] };
          })
        : [
            { label: "Input", count: 3 },
            { label: "Hidden", count: 4 },
            { label: "Output", count: 2 },
          ];
      const parts: Part[] = [
        { type: "network", x: box.x, y: box.y, w: box.w, h: box.h, layers, color, tint: tintOf(a.color, "blue"), wash: washOf(a.color, "blue"), a: 0, b: text ? 0.84 : 1 },
      ];
      if (text) parts.push({ ...textPart(text, { x: r.x - 10, y: r.y + r.h - capH, w: r.w + 20, h: capH }, INK.ink, { max: 40, min: 16, maxLines: 1, anchor: "middle", halo: BOARD_BG }).part, a: 0.72, b: 1 });
      return [el({ id: a.id, actionId: a.id, kind: a.kind, label: text || "neural network", bbox: r, parts, natural: 1.6, slideIn: "up", ambient: true })];
    }
    case "race": {
      // Animated side-by-side speed comparison race tracks with glowing racing pods & speed streaks.
      const parsed = parseBars(a.items);
      const rawItems = (a.items ?? []).map((s) => s.trim()).filter(Boolean).slice(0, 5);
      const lanePalette = [INK.orange, INK.blue, INK.green, INK.purple, INK.red];
      const entries =
        parsed.length >= 2
          ? parsed.slice(0, 5)
          : rawItems.length >= 2
            ? rawItems.map((lbl, i) => ({ label: lbl, value: Math.max(20, 100 - i * 24), display: "" }))
            : [];
      if (entries.length < 2) return buildElement({ ...a, kind: "list" }, rect, warnings);
      const r = inset(rect, 10);
      const titleH = text ? clamp(r.h * 0.2, 34, 48) : 0;
      const trackBox: Rect = { x: r.x, y: r.y + titleH, w: r.w, h: r.h - titleH };
      const max = Math.max(1, ...entries.map((e) => Math.max(0.01, e.value)));
      const lanes = entries.map((e, i) => ({
        label: e.label,
        value: Math.max(0.01, e.value),
        display: e.display,
        color: i === 0 && a.color ? color : lanePalette[i % lanePalette.length],
      }));
      const parts: Part[] = [];
      if (text) {
        parts.push({ ...textPart(text, { x: r.x, y: r.y, w: r.w, h: titleH }, color, { max: 40, min: 18, maxLines: 1, anchor: "middle" }).part, a: 0, b: 0.3 });
      }
      parts.push({ type: "race", x: trackBox.x, y: trackBox.y, w: trackBox.w, h: trackBox.h, lanes, max, a: text ? 0.2 : 0, b: 1 });
      return [el({ id: a.id, actionId: a.id, kind: a.kind, label: text || lanes.map((l) => l.label).join(" vs "), bbox: r, parts, natural: 1.5, slideIn: "up", ambient: true })];
    }
    case "machine": {
      // Animated Input -> Processor -> Output visual engine with moving conveyor belts & transforming tokens!
      const r = inset(rect, 10);
      const raw = (a.items ?? []).map((s) => s.trim()).filter(Boolean);
      const inputs: string[] = [];
      const outputs: string[] = [];
      let afterArrow = false;
      for (const item of raw) {
        const m = item.split(/\s*(?:->|→|=>)\s*/);
        if (m.length >= 2) {
          if (m[0].trim()) inputs.push(m[0].trim());
          for (const out of m.slice(1)) if (out.trim()) outputs.push(out.trim());
          afterArrow = true;
        } else if (afterArrow) {
          outputs.push(item);
        } else {
          inputs.push(item);
        }
      }
      if (!outputs.length && inputs.length >= 2) {
        const mid = Math.ceil(inputs.length / 2);
        outputs.push(...inputs.splice(mid));
      }
      if (!inputs.length) inputs.push("Input");
      if (!outputs.length) outputs.push("Output");
      const title = text || "Processor";
      const parts: Part[] = [
        {
          type: "machine",
          x: r.x,
          y: r.y,
          w: r.w,
          h: r.h,
          title,
          inputs: inputs.slice(0, 3),
          outputs: outputs.slice(0, 3),
          color,
          tint: tintOf(a.color, "blue"),
          wash: washOf(a.color, "blue"),
          a: 0,
          b: 1,
        },
      ];
      return [el({ id: a.id, actionId: a.id, kind: a.kind, label: title, bbox: r, parts, natural: 1.6, slideIn: "up", ambient: true })];
    }
    case "solar": {
      // Multi-body Keplerian orbital simulation with trails, tilted perspective rings, and optional star disappearance wave!
      const r = inset(rect, 10);
      const raw = (a.items ?? []).map((s) => s.trim()).filter(Boolean).slice(0, 6);
      const centerLabel = raw[0] || text || "Sun";
      const orbitPalette = [INK.blue, INK.green, INK.red, INK.purple, INK.orange];
      const orbitNames = raw.length >= 2 ? raw.slice(1) : ["Inner", "Earth", "Outer"];
      const bodies = orbitNames.map((lbl, i) => ({ label: lbl, color: orbitPalette[i % orbitPalette.length] }));
      const spec = (a.expr ?? "").toLowerCase();
      const mode: Extract<Part, { type: "solar" }>["mode"] = /disappear|vanish|gone|remove/.test(spec)
        ? "disappear"
        : /ellip|comet|eccentric/.test(spec)
          ? "elliptical"
          : /fast|quick/.test(spec)
            ? "fast"
            : "normal";
      const parts: Part[] = [
        { type: "solar", x: r.x, y: r.y, w: r.w, h: r.h, centerLabel, bodies, mode, color: colorOf(a.color, "orange"), a: 0, b: 1 },
      ];
      return [el({ id: a.id, actionId: a.id, kind: a.kind, label: text || `${centerLabel} system`, bbox: r, parts, natural: 1.6, slideIn: "up", ambient: true })];
    }
    case "spectrum": {
      // Continuous glowing spectrum / scale bar with live chirp wave preview and sliding luminous indicator beacon!
      const r = inset(rect, 10);
      const titleH = text ? clamp(r.h * 0.22, 30, 44) : 0;
      const box: Rect = { x: r.x, y: r.y + titleH, w: r.w, h: r.h - titleH };
      const bands = (a.items ?? []).map((s) => s.trim()).filter(Boolean).slice(0, 6);
      const safeBands = bands.length >= 2 ? bands : ["Low", "Medium", "High"];
      const spec = (a.expr ?? "").trim().toLowerCase();
      let highlight = 0.5;
      const pctM = spec.match(/(\d+(?:\.\d+)?)\s*%/);
      if (pctM) {
        highlight = clamp(Number(pctM[1]) / 100, 0.05, 0.95);
      } else if (spec) {
        const hitIdx = safeBands.findIndex((b) => b.toLowerCase().includes(spec) || spec.includes(b.toLowerCase()));
        if (hitIdx >= 0) highlight = (hitIdx + 0.5) / safeBands.length;
      }
      const parts: Part[] = [];
      if (text) parts.push({ ...textPart(text, { x: r.x, y: r.y, w: r.w, h: titleH }, color, { max: 38, min: 18, maxLines: 1, anchor: "middle" }).part, a: 0, b: 0.28 });
      parts.push({ type: "spectrum", x: box.x, y: box.y, w: box.w, h: box.h, bands: safeBands, highlight, color, a: text ? 0.18 : 0, b: 1 });
      return [el({ id: a.id, actionId: a.id, kind: a.kind, label: text || safeBands.join(" – "), bbox: r, parts, natural: 1.4, slideIn: "up", ambient: true })];
    }
    case "sim": {
      const r = inset(rect, 10);
      const capH = text ? Math.min(46, r.h * 0.19) : 0;
      const box: Rect = { x: r.x, y: r.y, w: r.w, h: r.h - capH - (text ? 8 : 0) };
      const mode = pickSim(a.expr, text);
      const parts: Part[] = [
        { type: "sim", x: box.x, y: box.y, w: box.w, h: box.h, mode, items: (a.items ?? []).map((s) => s.trim()).filter(Boolean), color, tint: tintOf(a.color, "blue"), wash: washOf(a.color, "blue"), a: 0, b: text ? 0.84 : 1 },
      ];
      if (text) parts.push({ ...textPart(text, { x: r.x - 10, y: r.y + r.h - capH, w: r.w + 20, h: capH }, INK.ink, { max: 40, min: 16, maxLines: 1, anchor: "middle", halo: BOARD_BG }).part, a: 0.72, b: 1 });
      return [el({ id: a.id, actionId: a.id, kind: a.kind, label: text || (simInfo(mode)?.label ?? mode), bbox: r, parts, natural: 1.5, slideIn: "up", ambient: true })];
    }
    case "diagram": {
      // Layered cutaway sphere/rings (Earth, cell, atom, atmosphere) OR 3D isometric exploded stack (OSI, software, cake, geology).
      const r = inset(rect, 10);
      const capH = text ? Math.min(44, r.h * 0.18) : 0;
      const box: Rect = { x: r.x, y: r.y, w: r.w, h: r.h - capH - (text ? 8 : 0) };
      const exprL = (a.expr ?? "").toLowerCase();
      const spec = `${exprL} ${text}`.toLowerCase();
      const mode: Extract<Part, { type: "diagram" }>["mode"] = /concentric|cutaway|core|sphere|cross/.test(exprL)
        ? "concentric"
        : /stack|osi|tier|iso|arch|protocol|cake|strata|level/.test(spec)
          ? "stack"
          : "concentric";
      const raw = (a.items ?? []).map((s) => s.trim()).filter(Boolean).slice(0, 5);
      const layers = raw.length >= 2 ? raw : mode === "stack" ? ["Application", "Transport", "Network", "Hardware"] : ["Crust", "Mantle", "Outer Core", "Inner Core"];
      const parts: Part[] = [
        { type: "diagram", x: box.x, y: box.y, w: box.w, h: box.h, mode, layers, color, tint: tintOf(a.color, "blue"), wash: washOf(a.color, "blue"), a: 0, b: text ? 0.84 : 1 },
      ];
      if (text) parts.push({ ...textPart(text, { x: r.x - 10, y: r.y + r.h - capH, w: r.w + 20, h: capH }, INK.ink, { max: 40, min: 16, maxLines: 1, anchor: "middle", halo: BOARD_BG }).part, a: 0.72, b: 1 });
      return [el({ id: a.id, actionId: a.id, kind: a.kind, label: text || layers[0], bbox: r, parts, natural: 1.5, slideIn: "up", ambient: true })];
    }
    case "algo": {
      // Items are what it works on; without any, it brings its own example.
      const r = inset(rect, 10);
      const capH = text ? Math.min(44, r.h * 0.18) : 0;
      const box: Rect = { x: r.x, y: r.y, w: r.w, h: r.h - capH - (text ? 8 : 0) };
      const mode = pickAlgo(a.expr, text);
      const items = (a.items ?? []).map((s) => s.trim()).filter(Boolean).slice(0, 8);
      const parts: Part[] = [
        { type: "algo", x: box.x, y: box.y, w: box.w, h: box.h, mode, items, color, tint: tintOf(a.color, "blue"), wash: washOf(a.color, "blue"), a: 0, b: text ? 0.84 : 1 },
      ];
      if (text) parts.push({ ...textPart(text, { x: r.x - 10, y: r.y + r.h - capH, w: r.w + 20, h: capH }, INK.ink, { max: 40, min: 16, maxLines: 1, anchor: "middle", halo: BOARD_BG }).part, a: 0.72, b: 1 });
      return [el({ id: a.id, actionId: a.id, kind: a.kind, label: text || (simInfo(mode)?.label ?? mode), bbox: r, parts, natural: 1.5, slideIn: "up", ambient: true })];
    }
    default:
      return [];
  }
}

/** Bar chart items such as "Year 1: $110", "Mars = 0.38" or "Cats 40%": label, numeric value and how to show it. */
export function parseBars(items: string[] | null): { label: string; value: number; display: string }[] {
  const out: { label: string; value: number; display: string }[] = [];
  for (const raw of (items ?? []).slice(0, 8)) {
    const s = raw.trim();
    const sep = Math.max(s.lastIndexOf(":"), s.lastIndexOf("="));
    let label: string;
    let display: string;
    if (sep > 0) {
      label = s.slice(0, sep).trim();
      display = s.slice(sep + 1).trim();
    } else {
      const m = /(-?[$€£]?\d[\d,]*(?:\.\d+)?\s*%?\S*)\s*$/.exec(s);
      if (!m) return [];
      label = s.slice(0, m.index).trim();
      display = m[1].trim();
    }
    const num = parseNumber(display);
    if (!num || !label) return [];
    out.push({ label, value: num.value, display });
  }
  return out;
}

/** Beads that run along a finished line. On a black line they're blue: black ones would look like dirt. */
const flowPart = (trail: Pt[], color: string): Part => ({ type: "flow", d: polyD(trail), trail, color: color === INK.ink ? INK.blue : color, a: 1, b: 1 });

const polyD = (pts: Pt[]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");

/** The polyline with its last `cut` units removed. */
function trimEnd(pts: Pt[], cut: number): Pt[] {
  const out = [...pts];
  let left = cut;
  while (out.length > 2 && left > 0) {
    const [a, b] = [out[out.length - 2], out[out.length - 1]];
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (seg > left) break;
    out.pop();
    left -= seg;
  }
  const [a, b] = [out[out.length - 2], out[out.length - 1]];
  const seg = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const k = Math.max(0, (seg - left) / seg);
  out[out.length - 1] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  return out;
}

/** The point halfway along a polyline. */
function midAlong(pts: Pt[]): Pt {
  const half = pathLength(pts) / 2;
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (acc + seg >= half) {
      const k = seg ? (half - acc) / seg : 0;
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    }
    acc += seg;
  }
  return pts[pts.length - 1];
}

interface ArrowOpts {
  seq?: number;
  seqCount?: number;
  head?: boolean;
  /** Beads keep flowing along it once it's drawn. */
  flow?: boolean;
  /** Where the label goes: 1 = above (right of a vertical arrow), -1 = below (left of it). */
  side?: 1 | -1;
  others?: Others;
}

const NOTHING: Others = { boxes: [], paths: [] };

/** An arrow along a route: two points for a straight one, more for a curve. */
function arrowElement(id: string, actionId: string, route: Pt[], color: string, label: string | null, seed: number, opts: ArrowOpts = {}): BoardElement {
  const { seq = 0, seqCount = 1, head = true, flow = false, side = 1, others = NOTHING } = opts;
  const p1 = route[0];
  const p2 = route[route.length - 1];
  const curved = route.length > 2;
  const shaft = curved ? roughCurve(route, seed, { stroke: color, strokeWidth: 3 }) : roughLine(p1[0], p1[1], p2[0], p2[1], seed, { stroke: color, strokeWidth: 3 });
  const parts: Part[] = strokeParts(shaft, color, 3, 0, head ? 0.75 : 1, route);
  if (head) {
    // Aimed along the last stretch of the route.
    const back = curved ? trimEnd(route, 26) : [p1];
    const [h1, h2] = arrowHead(p2, back[back.length - 1], 20);
    parts.push(...strokeParts(roughLinear([h1, p2, h2], seed + 1, { stroke: color, strokeWidth: 3 }), color, 3, 0.75, 1));
  }
  const len = pathLength(route);
  // Beads flow along the shaft once it's drawn (stopping short of the head).
  if (flow && head && len > 60) parts.push(flowPart(trimEnd(route, 18), color));
  let bbox = union(route.map(([x, y]) => ({ x, y, w: 1, h: 1 })));
  if (label) {
    const spot = labelSpot(label, route, { w: Math.max(160, Math.min(320, textWidth(label, 30) + 20)), h: 47 }, side, others);
    const t = textPart(label, spot.box, color, { max: 34, min: 18, maxLines: 2, anchor: spot.anchor, halo: BOARD_BG });
    // Left of a vertical arrow, the words end right next to it.
    const shift = spot.anchor === "start" && spot.side < 0 ? spot.box.w - t.bbox.w : 0;
    parts.push({ ...t.part, x: t.part.x + shift, a: 0.55, b: 1 });
    bbox = union([bbox, { ...t.bbox, x: t.bbox.x + shift }]);
  }
  return el({ id, actionId, kind: "arrow", label, bbox, parts, natural: (label ? 0.9 : 0.5) + (curved ? 0.2 : 0), seq, seqCount, clickable: !!label, ambient: flow && head && len > 60 });
}

/** Points along a quadratic Bézier. */
function quadPoints(p1: Pt, c: Pt, p2: Pt, n = 16): Pt[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return [u * u * p1[0] + 2 * u * t * c[0] + t * t * p2[0], u * u * p1[1] + 2 * u * t * c[1] + t * t * p2[1]] as Pt;
  });
}

/** What else is on the board, for things that look for a clear way or a free spot. */
interface Others {
  boxes: Rect[];
  /** Where connectors run. */
  paths: Pt[][];
}

const overlap = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const within = ([x, y]: Pt, r: Rect, pad = 0) => x > r.x + pad && x < r.x + r.w - pad && y > r.y + pad && y < r.y + r.h - pad;

/** Points along a polyline, about `step` apart. */
function walk(path: Pt[], step = 8): Pt[] {
  const out: Pt[] = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const [p, q] = [path[i - 1], path[i]];
    const k = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / step));
    for (let j = 1; j <= k; j++) out.push([p[0] + ((q[0] - p[0]) * j) / k, p[1] + ((q[1] - p[1]) * j) / k]);
  }
  return out;
}

/** How much of a spot is taken already: 0 is free, 1 is all of it. */
function taken(spot: Rect, { boxes, paths }: Others): number {
  let sum = 0;
  for (const b of boxes) sum += overlap(spot, b) / (spot.w * spot.h);
  for (const p of paths) if (walk(p).some((q) => within(q, spot, 4))) sum += 0.35;
  return sum;
}

/** How far a route runs across other things, or off the board. */
function trespass(route: Pt[], { boxes }: Others): number {
  const edge: Rect = { x: 12, y: 24, w: BOARD_W - 24, h: BOARD_H - 40 };
  return walk(route).filter((q) => !within(q, edge) || boxes.some((b) => within(q, b, 4))).length * 8;
}

/**
 * How a connector gets from one element to another: straight across the gap,
 * shifted sideways by `shift` (so a pair going there and back runs side by
 * side). If something stands in the way it bows around it, and if the two sit
 * too close for a straight arrow to read, it loops around the side.
 */
function connectorRoute(fromRef: Ref, toRef: Ref, shift: Pt, others: Others): { route: Pt[]; side: 1 | -1 } {
  const [from, to] = [union(hullOf(fromRef)), union(hullOf(toRef))];
  const c1 = heartOf(fromRef);
  const c2 = heartOf(toRef);
  const p1 = leave(fromRef, c2, 12);
  const p2 = leave(toRef, c1, 14);
  const dx = c2[0] - c1[0];
  const dy = c2[1] - c1[1];
  const d = Math.hypot(dx, dy) || 1;
  const gap = ((p2[0] - p1[0]) * dx + (p2[1] - p1[1]) * dy) / d;
  const facing = facingOf(from, to);
  const vertical = facing ? facing.axis === "y" : Math.abs(dy) >= Math.abs(dx);
  const best = (options: { route: Pt[]; side: 1 | -1 }[]) => options.map((o, i) => ({ o, cost: trespass(o.route, others) + pathLength(o.route) * 0.12 + i * 4 })).sort((p, q) => p.cost - q.cost)[0].o;
  if (gap >= 44) {
    const route: Pt[] = [
      [p1[0] + shift[0], p1[1] + shift[1]],
      [p2[0] + shift[0], p2[1] + shift[1]],
    ];
    // Labels go on the outer side of a shifted pair.
    const side = vertical ? (shift[0] < 0 ? -1 : 1) : shift[1] > 0 ? -1 : 1;
    if (trespass(route, others) < 40) return { route, side };
    const bows = [-1, 1].flatMap((s) => [0.24, 0.42, 0.62].map((k) => {
      const out = clamp(d * k, 70, 340) * s;
      const via: Pt = [(c1[0] + c2[0]) / 2 - (dy / d) * out, (c1[1] + c2[1]) / 2 + (dx / d) * out];
      const bow = quadPoints(leave(fromRef, via, 12), via, leave(toRef, via, 14), 20);
      return { route: bow, side: (vertical ? Math.sign(via[0] - (c1[0] + c2[0]) / 2) : -Math.sign(via[1] - (c1[1] + c2[1]) / 2)) as 1 | -1 };
    }));
    return best([{ route, side }, ...bows]);
  }
  // The loop leaves and enters at the drawings themselves (an icon, not the space around it).
  const fa = hullOf(fromRef)[0];
  const ta = hullOf(toRef)[0];
  if (vertical) {
    // One above the other: loop around the right or left side.
    const room = BOARD_W - Math.max(from.x + from.w, to.x + to.w) >= Math.min(from.x, to.x) ? 1 : -1;
    const loop = (s: 1 | -1) => {
      const ex = (r: Rect) => (s > 0 ? r.x + r.w + 8 : r.x - 8);
      const a: Pt = [ex(fa), fa.y + fa.h / 2];
      const b: Pt = [ex(ta), ta.y + ta.h / 2];
      const out = (s > 0 ? Math.max(a[0], b[0]) : Math.min(a[0], b[0])) + s * 110;
      return { route: quadPoints(a, [out, (a[1] + b[1]) / 2], b), side: s };
    };
    return shift[0] ? loop(Math.sign(shift[0]) as 1 | -1) : best([loop(room), loop(-room as 1 | -1)]);
  }
  // Side by side: loop over the top (or underneath, when the title is in the way).
  const top = Math.min(from.y, to.y);
  const bottom = Math.max(from.y + from.h, to.y + to.h);
  const room: 1 | -1 = top - GRID.y >= 60 || top - GRID.y >= BOARD_H - bottom ? -1 : 1;
  const loop = (s: 1 | -1) => {
    // Under a captioned drawing the caption is in the way, so a loop below leaves from the bottom of the whole element.
    const ey = (art: Rect, r: Rect) => (s < 0 ? art.y - 8 : r.y + r.h + 8);
    const a: Pt = [fa.x + fa.w / 2, ey(fa, from)];
    const b: Pt = [ta.x + ta.w / 2, ey(ta, to)];
    const out = (s < 0 ? Math.min(a[1], b[1]) : Math.max(a[1], b[1])) + s * 96;
    return { route: quadPoints(a, [(a[0] + b[0]) / 2, out], b), side: (s < 0 ? 1 : -1) as 1 | -1 };
  };
  return shift[1] ? loop(Math.sign(shift[1]) as 1 | -1) : best([loop(room), loop(-room as 1 | -1)]);
}

/** Which way two things face each other, and how far apart they are (null if they sit diagonally, or overlap). */
function facingOf(a: Rect, b: Rect): { axis: "x" | "y"; gap: number } | null {
  const across = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const down = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (across > 0 && down <= 0) return { axis: "y", gap: -down };
  if (down > 0 && across <= 0) return { axis: "x", gap: -across };
  return null;
}

/** A spot for a connector's words, beside the middle of it: on the side asked for, unless that one is taken. */
function labelSpot(label: string, route: Pt[], size: { w: number; h: number }, side: 1 | -1, others: Others, beside = true): { box: Rect; anchor: "start" | "middle"; side: 1 | -1 } {
  const [mx, my] = midAlong(route);
  const [p, q] = [route[0], route[route.length - 1]];
  const vertical = beside && Math.abs(q[0] - p[0]) < Math.abs(q[1] - p[1]);
  const at = (s: 1 | -1, w: number): Rect => (vertical ? { x: s > 0 ? mx + 12 : mx - 12 - w, y: my - size.h / 2, w, h: size.h } : { x: mx - w / 2, y: s > 0 ? my - 12 - size.h : my + 12, w, h: size.h });
  const cost = (s: 1 | -1) => {
    const words = at(s, Math.min(size.w, textWidth(label, 28)));
    return taken(words, others) + (words.x < 8 || words.x + words.w > BOARD_W - 8 || words.y + words.h > BOARD_H - 8 ? 1 : 0);
  };
  const best = cost(side) > cost(-side as 1 | -1) + 0.1 ? (-side as 1 | -1) : side;
  return { box: at(best, size.w), anchor: vertical ? "start" : "middle", side: best };
}

/** How much room a connector wants between two neighbours. What flows needs a little more than an arrow. */
const ELBOW_ROOM: Record<string, number> = { arrow: 78, line: 74, stream: 98, beam: 92 };

interface Placed {
  a: Action;
  rect: Rect;
  built: BoardElement[];
}

/**
 * Two drawings that touch leave no room for the arrow between them. So they both
 * give way a little on the sides that face each other, as long as neither has to
 * shrink too much for it.
 */
function makeRoom(placed: Placed[], acts: Action[]) {
  const owner = (ref: string | null) => {
    if (!ref) return undefined;
    const id = ref.trim().replace(/(\[\d+\]|[.:]\d+)$/, "");
    return placed.find((p) => p.a.id === id) ?? placed.find((p) => p.a.text?.trim().toLowerCase() === id.toLowerCase());
  };
  const links = acts.flatMap((a) => {
    if (!isConnectorKind(a.kind)) return [];
    const [p, q] = [owner(a.from), owner(a.to)];
    return p && q && p !== q && p.built.length && q.built.length ? [{ p, q, need: ELBOW_ROOM[a.kind] ?? 78 }] : [];
  });
  if (!links.length) return;
  const original = new Map(placed.map((p) => [p, p.rect]));
  const seen = (p: Placed) => union(p.built.flatMap((e) => e.hull ?? [e.bbox]));
  // Some drawings don't fill their space, so what they give isn't what shows: look again, and give a little more.
  for (let round = 0; round < 3; round++) {
    const give = new Map<Placed, { l: number; r: number; t: number; b: number }>();
    const of = (p: Placed) => give.get(p) ?? give.set(p, { l: 0, r: 0, t: 0, b: 0 }).get(p)!;
    for (const { p, q, need } of links) {
      const [a, b] = [seen(p), seen(q)];
      const facing = facingOf(a, b);
      if (!facing || facing.gap >= need - 2) continue;
      const each = (need - facing.gap) / 2;
      if (facing.axis === "x") {
        const [left, right] = a.x < b.x ? [p, q] : [q, p];
        of(left).r = Math.max(of(left).r, each);
        of(right).l = Math.max(of(right).l, each);
      } else {
        const [upper, lower] = a.y < b.y ? [p, q] : [q, p];
        of(upper).b = Math.max(of(upper).b, each);
        of(lower).t = Math.max(of(lower).t, each);
      }
    }
    if (!give.size) return;
    for (const [p, g] of give) {
      const full = original.get(p)!;
      const spare = { x: Math.max(0, p.rect.w - Math.max(full.w * 0.72, 120)), y: Math.max(0, p.rect.h - Math.max(full.h * 0.7, 88)) };
      const kx = Math.min(1, spare.x / Math.max(1, g.l + g.r));
      const ky = Math.min(1, spare.y / Math.max(1, g.t + g.b));
      const [l, r, t, b] = [g.l * kx, g.r * kx, g.t * ky, g.b * ky];
      if (l + r + t + b < 1) continue;
      p.rect = { x: p.rect.x + l, y: p.rect.y + t, w: p.rect.w - l - r, h: p.rect.h - t - b };
      p.built = buildElement(p.a, p.rect, []);
    }
  }
}

/** A gentle arc between two elements (for things that travel without an arrow). */
function arcBetween(from: Ref, to: Ref): Pt[] {
  const p1 = leave(from, heartOf(to), 6);
  const p2 = leave(to, heartOf(from), 6);
  const dx = p2[0] - p1[0];
  const dy = p2[1] - p1[1];
  const dist = Math.hypot(dx, dy) || 1;
  // Bow the arc upwards (or to the left when travelling straight up/down).
  let nx = -dy / dist;
  let ny = dx / dist;
  if (ny > 0 || (Math.abs(ny) < 1e-6 && nx > 0)) {
    nx = -nx;
    ny = -ny;
  }
  const bow = Math.min(140, dist * 0.18);
  const cx = (p1[0] + p2[0]) / 2 + nx * bow;
  const cy = (p1[1] + p2[1]) / 2 + ny * bow;
  return Array.from({ length: 25 }, (_, i) => {
    const t = i / 24;
    const u = 1 - t;
    return [u * u * p1[0] + 2 * u * t * cx + t * t * p2[0], u * u * p1[1] + 2 * u * t * cy + t * t * p2[1]] as Pt;
  });
}

const pathLength = (pts: Pt[]) => pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);

/* ------------------------------------------------------------------ */
/* Scene layout                                                        */
/* ------------------------------------------------------------------ */

export interface LayoutOptions {
  /** Board title, written first. Omit for answer overlays drawn on an existing board. */
  title?: string | null;
  /** Elements already on the board (answer overlays annotate these). */
  base?: BoardElement[];
}

export function layoutScene(actions: Action[], opts: LayoutOptions = {}): SceneLayout {
  const warnings: string[] = [];
  const elements: BoardElement[] = [];
  const occ = new Occupancy();
  const refs = new Map<string, Ref>();
  const labels: [string, string][] = [];

  const register = (e: BoardElement, path?: Pt[]) => {
    refs.set(e.id, { bbox: e.bbox, el: e, path, ids: [e.id] });
    if (e.label) labels.push([e.label.toLowerCase().trim(), e.id]);
  };

  for (const b of opts.base ?? []) {
    register(b, pathOf(b));
    if (b.kind !== "title") occ.markRect(b.bbox);
  }

  if (opts.title) {
    const t = buildTitle(opts.title);
    elements.push(t);
  }

  const seen = new Set<string>(refs.keys());
  const uniq = (id: string) => {
    let out = id || "el";
    let n = 2;
    while (seen.has(out)) out = `${id}_${n++}`;
    seen.add(out);
    return out;
  };
  const acts = actions.map((a) => ({ ...a, id: uniq(a.id) }));

  /** The cell to ask for: a simulation may have what nobody else on this board wants. */
  const wants = (a: Action): Cell | null => {
    if (a.kind !== "sim" && a.kind !== "algo") return a.at;
    const others = new Occupancy();
    for (const o of acts) if (o !== a && o.at && isElementKind(o.kind)) others.mark(clampCell(o.at));
    return growCell(clampCell(a.at ?? { col: 0, row: 0, ...DEFAULT_SIZE[a.kind] }), (c) => others.fits(c) && occ.fits(c));
  };

  // Pass 1: things that take space.
  const placed: Placed[] = [];
  for (const a of acts) {
    if (!isElementKind(a.kind)) continue;
    const rect = cellRect(placeCell(occ, wants(a), a.kind));
    placed.push({ a, rect, built: buildElement(a, rect, warnings) });
  }
  makeRoom(placed, acts);
  for (const { a, built } of placed) {
    if (!built.length) {
      warnings.push(`nothing to draw for ${a.id}`);
      continue;
    }
    for (const e of built) {
      elements.push(e);
      register(e, pathOf(e));
    }
    if (built.length > 1) {
      const group = union(built.map((e) => e.bbox));
      const chain = built.filter((e) => e.kind.endsWith("-node")).map((e) => center(e.bbox));
      refs.set(a.id, { bbox: group, path: chain.length > 1 ? chain : undefined, ids: built.map((e) => e.id) });
    }
  }

  const resolve = (ref: string | null): Ref | null => {
    if (!ref) return null;
    const raw = ref.trim();
    const norm = raw.replace(/\[(\d+)\]$/, ".$1").replace(/:(\d+)$/, ".$1");
    for (const key of [raw, norm]) {
      const hit = refs.get(key);
      if (hit) return hit;
    }
    const lower = norm.toLowerCase();
    for (const [k, v] of refs) if (k.toLowerCase() === lower) return v;
    const byLabel = labels.find(([l]) => l === lower) ?? (lower.length >= 3 ? labels.find(([l]) => l.includes(lower) || lower.includes(l)) : undefined);
    return byLabel ? refs.get(byLabel[1]) ?? null : null;
  };

  // Connectors joining the same two elements (there and back) run side by side, not on top of each other.
  const pairKey = (x: Ref, y: Ref) => [x.ids.join(","), y.ids.join(",")].sort().join("|");
  const pairCount = new Map<string, number>();
  for (const a of acts) {
    if (!isConnectorKind(a.kind)) continue;
    const [f, t] = [resolve(a.from), resolve(a.to)];
    if (f && t && f !== t) pairCount.set(pairKey(f, t), (pairCount.get(pairKey(f, t)) ?? 0) + 1);
  }
  const pairSeen = new Map<string, number>();

  // Pass 2: connectors and annotations, which need the geometry of what they're about. Connectors go
  // first, so that whatever is written beside them can keep out of their way.
  const extras: BoardElement[] = [];
  const present = [...(opts.base ?? []), ...elements];
  /** Everything on the board so far except these. */
  const besides = (...ids: string[]): Others => {
    const out: Others = { boxes: [], paths: [] };
    for (const e of [...present, ...extras]) {
      if (ids.includes(e.id) || e.motion || e.transient || !e.parts.length || MARKS.has(e.kind)) continue;
      const path = pathOf(e);
      if (path) out.paths.push(path);
      else out.boxes.push(...(e.hull ?? [e.bbox]));
    }
    return out;
  };
  const add = (e: BoardElement, path?: Pt[], deps?: string[]) => {
    if (deps) e.deps = deps;
    extras.push(e);
    register(e, path);
  };
  const joins = (a: Action) => isConnectorKind(a.kind) && !!resolve(a.from) && !!resolve(a.to);
  const rest = acts.filter((a) => !isElementKind(a.kind));
  for (const a of [...rest.filter(joins), ...rest.filter((r) => !joins(r))]) {
    if (isConnectorKind(a.kind)) {
      const from = resolve(a.from);
      const to = resolve(a.to);
      if (!from || !to) {
        warnings.push(`${a.kind} ${a.id}: unknown ${!from ? `from "${a.from}"` : `to "${a.to}"`}`);
        continue;
      }
      const c1 = heartOf(from);
      const c2 = heartOf(to);
      if (Math.hypot(c2[0] - c1[0], c2[1] - c1[1]) < 30) continue;
      const key = pairKey(from, to);
      const n = pairCount.get(key) ?? 1;
      const k = pairSeen.get(key) ?? 0;
      pairSeen.set(key, k + 1);
      let shift: Pt = [0, 0];
      if (n > 1) {
        // Offsets measured across the pair's line in a fixed order, so A→B and B→A land on opposite sides.
        const [u, v] = from.ids.join(",") <= to.ids.join(",") ? [c1, c2] : [c2, c1];
        const len = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1;
        const off = (k - (n - 1) / 2) * (a.kind === "stream" || a.kind === "beam" ? 60 : 36); // streams carry labels
        shift = [(-(v[1] - u[1]) / len) * off, ((v[0] - u[0]) / len) * off];
      }
      const others = besides(...from.ids, ...to.ids);
      const { route, side } = connectorRoute(from, to, shift, others);
      const ends = [...from.ids, ...to.ids];
      if (a.kind === "stream") {
        // On a short way, what flows runs on into the thing it's going to.
        if (route.length === 2 && pathLength(route) < 130) {
          const [p, q] = route;
          const k = Math.min(46, 130 - pathLength(route)) / pathLength(route);
          route[1] = [q[0] + (q[0] - p[0]) * k, q[1] + (q[1] - p[1]) * k];
        }
        const color = colorOf(a.color, "blue");
        const iconName = resolveIcon(a.icon);
        const icon = iconName ? iconNodes(iconName) : null;
        const label = a.text?.trim() || null;
        const spec = (a.expr ?? "").toLowerCase();
        const speed = /fast|quick|high/.test(spec) ? 1.45 : /slow|gentle/.test(spec) ? 0.65 : 1.0;
        const len = pathLength(route);
        const count = clampInt(Math.round(len / 115), 3, 7);
        const parts: Part[] = [
          { type: "stroke", d: polyD(route), color, width: 2.5, opacity: 0.28, a: 0, b: 0.35, trail: route, dashed: true },
          {
            type: "stream",
            trail: route,
            count,
            speed,
            color,
            wash: washOf(a.color, "blue"),
            icon,
            label: !icon && label && label.length <= 12 ? label : null,
            a: 0.25,
            b: 1,
          },
        ];
        let bbox = onBoard(union(route.map(([x, y]) => ({ x: x - 18, y: y - 18, w: 36, h: 36 }))));
        if (label && (icon || label.length > 12)) {
          const spot = labelSpot(label, route, { w: Math.max(150, Math.min(300, textWidth(label, 28) + 20)), h: 42 }, side, others, false);
          // Clear of the tokens passing by.
          const t = textPart(label, { ...spot.box, y: spot.box.y - spot.side * 12 }, color, { max: 30, min: 16, maxLines: 1, anchor: "middle", halo: BOARD_BG });
          parts.push({ ...t.part, a: 0.45, b: 1 });
          bbox = onBoard(union([bbox, t.bbox]));
        }
        add(el({ id: a.id, actionId: a.id, kind: "stream", label, bbox, parts, natural: 1.0, clickable: !!label, ambient: true }), route, ends);
        continue;
      }
      if (a.kind === "beam") {
        const color = colorOf(a.color, "orange");
        const label = a.text?.trim() || null;
        const spec = (a.expr ?? "").toLowerCase();
        const speed = /fast|light|quick/.test(spec) ? 1.55 : /slow/.test(spec) ? 0.75 : 1.15;
        const wavy = /wave|ripple|gravity|oscillat|sin/.test(spec) || /wave|gravity|ripple/i.test(label ?? "");
        const parts: Part[] = [{ type: "beam", trail: route, color, tint: washOf(a.color, "orange"), speed, wavy, a: 0, b: 1 }];
        let bbox = onBoard(union(route.map(([x, y]) => ({ x: x - 22, y: y - 22, w: 44, h: 44 }))));
        if (label) {
          const spot = labelSpot(label, route, { w: Math.max(160, Math.min(320, textWidth(label, 30) + 20)), h: 44 }, side, others, false);
          const t = textPart(label, spot.box, color, { max: 32, min: 16, maxLines: 1, anchor: "middle", halo: BOARD_BG });
          parts.push({ ...t.part, a: 0.5, b: 1 });
          bbox = onBoard(union([bbox, t.bbox]));
        }
        add(el({ id: a.id, actionId: a.id, kind: "beam", label, bbox, parts, natural: 1.05, clickable: !!label, ambient: true }), route, ends);
        continue;
      }
      const isArrow = a.kind === "arrow";
      add(arrowElement(a.id, a.id, route, colorOf(a.color), a.text?.trim() || null, seedFrom(a.id), { head: isArrow, flow: isArrow, side, others }), route, ends);
    } else if (a.kind === "trace") {
      // Along an arrow or a flow, or straight from one element to another.
      const along = resolve(a.target) ?? (a.from && a.to ? null : resolve(a.to ?? a.from));
      let trail = along?.path ?? (along?.el ? pathOf(along.el) : undefined);
      let deps = along?.ids ?? [];
      if (!trail || trail.length < 2) {
        const from = resolve(a.from);
        const to = resolve(a.to);
        if (from && to && from !== to) {
          trail = arcBetween(from, to);
          deps = [...from.ids, ...to.ids];
        }
      }
      if (!trail || trail.length < 2) {
        warnings.push(`trace ${a.id}: nothing to travel along ("${a.target ?? `${a.from} → ${a.to}`}")`);
        continue;
      }
      const e = buildTrace(a, trail);
      e.deps = deps;
      extras.push(e);
    } else if (isMotionKind(a.kind)) {
      // A demonstration: an existing element starts to move.
      const target = resolve(a.target ?? a.from);
      const to = resolve(a.to);
      const needsTo = NEEDS_TO.has(a.kind);
      const mayHaveTo = needsTo || a.kind === "launch" || a.kind === "drop";
      if (!target || (needsTo && (!to || to === target))) {
        warnings.push(`${a.kind} ${a.id}: unknown ${!target ? `target "${a.target}"` : `"to" element "${a.to}"`}`);
        continue;
      }
      const destRef = to && to !== target ? to : null;
      const e = buildMotion(a, target, mayHaveTo ? destRef : null, refs);
      e.deps = [...target.ids, ...(destRef && mayHaveTo ? destRef.ids : [])];
      extras.push(e);
    } else if (isAnnotationKind(a.kind)) {
      const target = resolve(a.target ?? a.to ?? a.from);
      if (!target) {
        warnings.push(`${a.kind} ${a.id}: unknown target "${a.target}"`);
        continue;
      }
      const e = buildAnnotation(a, target, occ, besides(...target.ids), warnings);
      if (e) add(e, undefined, target.ids);
    }
  }
  // Back in the order they were asked for: what comes later is drawn on top.
  const turn = new Map(acts.map((a, i) => [a.id, i]));
  extras.sort((p, q) => (turn.get(p.actionId) ?? 0) - (turn.get(q.actionId) ?? 0));

  return { elements: [...elements, ...extras], warnings };
}

function pathOf(e: BoardElement): Pt[] | undefined {
  if (e.kind !== "arrow" && e.kind !== "stream" && e.kind !== "beam") return undefined;
  const s = e.parts.find((p) => (p.type === "stroke" && p.trail) || p.type === "stream" || p.type === "beam");
  return s && "trail" in s ? s.trail : undefined;
}

function textInfo(e?: BoardElement) {
  const t = e?.parts.find((p) => p.type === "text");
  return t && t.type === "text" ? t : null;
}

/** Pictures with a turn of their own: gears mesh, a globe goes round its axis. Asked to spin, they do that faster. */
const TURNS_ITSELF = new Set(["cog", "settings", "earth", "globe"]);

/** Motions that are about two things: the one that moves and the one it moves towards, around or away from. */
const NEEDS_TO = new Set<string>(["orbit", "move", "collide", "spiral_in", "morph", "attract", "repel", "swap"]);
/** One-off motions that should start right on their cue. */
const SNAPPY = new Set<string>(["collide", "launch", "morph", "fade_out", "attract", "repel", "zoom_pop", "drop", "swap", "tilt"]);

/** A motion: the element itself draws only an orbit's path; the timeline applies the movement to the targets. */
function buildMotion(a: Action, target: Ref, to: Ref | null, all: ReadonlyMap<string, Ref>): BoardElement {
  const T = target.bbox;
  const type = a.kind as MotionKind;
  const motion: MotionSpec = { type, targets: target.ids };
  if (type === "pulse_glow") {
    // Of a whole flow or cycle its stations light up, one after the other; the arrows between them don't.
    const stations = target.ids.filter((id) => !all.get(id)?.el?.kind.endsWith("arrow"));
    if (stations.length) motion.targets = stations;
    if (motion.targets.length > 1) motion.stagger = 0.45;
    if (a.color) motion.color = colorOf(a.color);
  }
  const base = { id: a.id, actionId: a.id, kind: a.kind, label: null, clickable: false };
  if (type === "orbit" && to) {
    // A dotted orbit path through the target's current position, then it starts to travel.
    const C = center(to.bbox);
    const P = center(T);
    // Seen at a slant, unless it's asked to be round (from straight above).
    const ky = /round|circle|circular/i.test(a.expr ?? "") ? 1 : Math.abs(P[1] - C[1]) > Math.abs(P[0] - C[0]) * 1.5 ? 0.85 : 0.55;
    const R0 = Math.max(40, Math.hypot(P[0] - C[0], (P[1] - C[1]) / ky));
    // The ring stays on the board, below the title (what rides on it may peek past the edge for a
    // moment); if it has to shrink, the element glides onto it as it starts to travel. It may pass in
    // front of the thing in the middle, but never sits on it.
    const fit = Math.min(C[0] - 10, BOARD_W - 10 - C[0], (C[1] - (GRID.y - 24)) / ky, (BOARD_H - 10 - C[1]) / ky);
    const near = (Math.max(to.bbox.w, to.bbox.h) + Math.max(T.w, T.h)) * 0.3;
    const R = R0 > fit ? Math.min(R0, Math.max(fit, near, 40)) : R0;
    const pts = ellipsePoints(C[0], C[1], R, R * ky, 72);
    motion.center = C;
    motion.ky = ky;
    if (Math.abs(R - R0) > 2) motion.radius = Math.round(R);
    const ringColor = a.color ? colorOf(a.color) : INK.ink;
    return el({
      ...base,
      bbox: onBoard(union([{ x: C[0] - R, y: C[1] - R * ky, w: R * 2, h: R * 2 * ky }, T])),
      parts: [{ type: "stroke", d: polyD(pts), color: ringColor, width: 2.5, opacity: 0.55, a: 0, b: 1, trail: pts, dashed: true }],
      natural: 1.1,
      motion,
    });
  }
  if (type === "spiral_in" && to) {
    motion.center = center(to.bbox);
    motion.ky = 0.58;
    motion.toId = to.ids[0];
    return el({ ...base, bbox: union([T, to.bbox]), parts: [], natural: 0.2, motion });
  }
  if (to) {
    motion.toBox = to.bbox;
    motion.toId = to.ids[0];
  }
  if (type === "drop" && !to) {
    // It lands on whatever is below it, even something that's only drawn later.
    const under = [...all.values()].filter((o) => !o.ids.some((id) => target.ids.includes(id)) && o.el?.kind !== "title" && Math.min(o.bbox.x + o.bbox.w, T.x + T.w) - Math.max(o.bbox.x, T.x) > T.w * 0.15 && o.bbox.y > T.y + T.h * 0.55);
    motion.floor = Math.min(FLOOR, ...under.map((o) => o.bbox.y - 4));
    if (motion.floor - (T.y + T.h) < 40) {
      motion.floor = T.y + T.h;
      motion.hop = 130;
    }
  }
  if (type === "spin" && TURNS_ITSELF.has(target.el?.iconName ?? "")) motion.inner = true;
  if (type === "tilt") {
    const deg = Number(String(a.expr ?? "").match(/-?\d+(?:\.\d+)?/)?.[0]);
    motion.factor = Number.isFinite(deg) && deg !== 0 ? clamp(deg, -180, 180) : 23.5;
  }
  if (type === "grow") {
    const f = Number(String(a.expr ?? "").match(/\d+(?:\.\d+)?/)?.[0]);
    motion.factor = Number.isFinite(f) && f > 0 ? clamp(f, 0.3, 2.5) : 1.6;
  }
  // The camera should see where it's going, too.
  const path = to ? union([T, to.bbox]) : type === "drop" ? { ...T, h: Math.max(T.h, (motion.floor ?? FLOOR) - T.y) } : T;
  return el({ ...base, bbox: path, parts: [], natural: SNAPPY.has(type) ? 0.15 : 0.3, motion });
}

/** Things without corners: rings around them are ellipses. */
const ROUND = new Set(["circle", "cycle-node", "icon", "sketch", "number", "gauge", "particles"]);
export const isRound = (e?: { kind: string }) => !!e && ROUND.has(e.kind);

/** Marks made on top of something: they don't take up room of their own. */
const MARKS = new Set(["title", "highlight", "underline", "circle_around", "cross_out", "pulse", "spotlight", "trace"]);
/** Annotations that make their target give a little bump as they start. */
const EMPHASIS = new Set(["pulse", "circle_around", "check", "callout", "spotlight"]);

/** A dot (or a small icon or word) that travels along a path, with a fading comet tail. */
function buildTrace(a: Action, trail: Pt[]): BoardElement {
  const color = colorOf(a.color, "orange");
  const iconName = resolveIcon(a.icon);
  const icon = iconName ? iconNodes(iconName) : null;
  const label = !icon && a.text?.trim() ? a.text.trim().slice(0, 16) : null;
  const token = icon || label ? { icon, label, wash: washOf(a.color, "orange") } : undefined;
  return el({
    id: a.id,
    actionId: a.id,
    kind: a.kind,
    label: null,
    clickable: false,
    bbox: onBoard(union(trail.map(([x, y]) => ({ x: x - 20, y: y - 20, w: 40, h: 40 })))),
    parts: [{ type: "dot", trail, color, r: 12, a: 0, b: 1, token }],
    natural: clamp(pathLength(trail) / 420, 1.3, 2.6),
    transient: true,
  });
}

function buildAnnotation(a: Action, target: Ref, occ: Occupancy, others: Others, warnings: string[]): BoardElement | null {
  const seed = seedFrom(a.id);
  const T = target.bbox;
  const base = { id: a.id, actionId: a.id, kind: a.kind, label: null, clickable: false, targets: EMPHASIS.has(a.kind) ? target.ids : undefined };
  switch (a.kind) {
    case "pulse": {
      // Rings in the shape of the target spread out from it while it bumps: "look here".
      const shape = target.el?.hull?.[0] ?? T;
      const [cx, cy] = center(shape);
      const color = colorOf(a.color, "orange");
      const [rx, ry] = [shape.w / 2 + 8, shape.h / 2 + 8];
      const reach = clamp(Math.min(shape.w, shape.h) * 0.36, 28, 64);
      return el({
        ...base,
        bbox: onBoard({ x: cx - rx - reach, y: cy - ry - reach, w: (rx + reach) * 2, h: (ry + reach) * 2 }),
        parts: [{ type: "ripple", cx, cy, rx, ry, reach, square: !isRound(target.el), color, a: 0, b: 1 }],
        natural: 1.35,
        transient: true,
      });
    }
    case "spotlight": {
      // Softly dims the board outside a warm glowing focus ellipse around the target.
      const [cx, cy] = center(T);
      const color = colorOf(a.color, "blue");
      const rx = Math.max(T.w * 0.62 + 28, 86);
      const ry = Math.max(T.h * 0.62 + 24, 72);
      return el({
        ...base,
        bbox: onBoard({ x: cx - rx, y: cy - ry, w: rx * 2, h: ry * 2 }),
        parts: [{ type: "spotlight", cx, cy, rx, ry, color, a: 0, b: 1 }],
        natural: 3.2,
        transient: true,
      });
    }
    case "highlight": {
      const t = textInfo(target.el);
      const strokes: Part[] = [];
      if (t) {
        const n = t.lines.length;
        t.lines.forEach((_, i) => {
          const w = t.widths[i];
          const x0 = t.anchor === "middle" ? t.x - w / 2 : t.x;
          const y = t.y + i * t.size * t.lineHeight - t.size * 0.3;
          strokes.push({ type: "stroke", d: `M${x0 - 8} ${y} L${x0 + w + 8} ${y + 2}`, color: MARKER_YELLOW, width: t.size * 0.95, opacity: 0.55, blend: true, a: i / n, b: (i + 1) / n, trail: [[x0 - 8, y], [x0 + w + 8, y]] });
        });
      } else {
        const y = T.y + T.h / 2;
        strokes.push({ type: "stroke", d: `M${T.x - 8} ${y} L${T.x + T.w + 8} ${y + 2}`, color: MARKER_YELLOW, width: Math.min(70, T.h * 0.7), opacity: 0.5, blend: true, a: 0, b: 1, trail: [[T.x, y], [T.x + T.w, y]] });
      }
      return el({ ...base, bbox: T, parts: strokes, natural: 0.5 });
    }
    case "circle_around": {
      const pad = Math.max(14, Math.min(T.w, T.h) * 0.15);
      const w = T.w + pad * 2.2;
      const h = T.h + pad * 2;
      const [cx, cy] = center(T);
      const color = colorOf(a.color, "red");
      const paths = roughEllipse(cx, cy, w, h, seed, { stroke: color, strokeWidth: 3.5, roughness: 1.4 });
      return el({ ...base, bbox: { x: cx - w / 2, y: cy - h / 2, w, h }, parts: strokeParts(paths, color, 3.5, 0, 1, ellipsePoints(cx, cy, w / 2, h / 2)), natural: 0.65 });
    }
    case "underline": {
      const t = textInfo(target.el);
      let x1 = T.x;
      let x2 = T.x + T.w;
      let y = T.y + T.h + 8;
      if (t) {
        const last = t.lines.length - 1;
        const w = t.widths[last];
        x1 = t.anchor === "middle" ? t.x - w / 2 : t.x;
        x2 = x1 + w;
        y = t.y + last * t.size * t.lineHeight + t.size * 0.22;
      }
      const color = colorOf(a.color, "blue");
      const paths = roughLine(x1 - 4, y, x2 + 4, y + 3, seed, { stroke: color, strokeWidth: 4 });
      return el({ ...base, bbox: { x: x1, y: y - 4, w: x2 - x1, h: 8 }, parts: strokeParts(paths, color, 4, 0, 1, [[x1, y], [x2, y]]), natural: 0.45 });
    }
    case "cross_out": {
      const color = colorOf(a.color, "red");
      const r = inset(T, -6);
      return el({
        ...base,
        targets: target.ids,
        bbox: r,
        parts: [
          ...strokeParts(roughLine(r.x, r.y, r.x + r.w, r.y + r.h, seed, { stroke: color, strokeWidth: 4.5 }), color, 4.5, 0, 0.5, [[r.x, r.y], [r.x + r.w, r.y + r.h]]),
          ...strokeParts(roughLine(r.x + r.w, r.y, r.x, r.y + r.h, seed + 1, { stroke: color, strokeWidth: 4.5 }), color, 4.5, 0.5, 1, [[r.x + r.w, r.y], [r.x, r.y + r.h]]),
        ],
        natural: 0.6,
      });
    }
    case "check": {
      const color = colorOf(a.color, "green");
      const s = clamp(T.h * 0.9, 40, 80);
      // Beside it if that's free, otherwise stamped on a corner.
      const spots: Pt[] = [
        [T.x + T.w + 16, T.y + (T.h - s) / 2],
        [T.x + T.w - s * 0.62, T.y - s * 0.46],
        [T.x + T.w - s * 0.62, T.y + T.h - s * 0.56],
        [T.x - s - 16, T.y + (T.h - s) / 2],
        [T.x - s * 0.38, T.y - s * 0.46],
      ];
      const cost = ([x, y]: Pt, i: number) => taken({ x, y, w: s, h: s }, others) + i * 0.05 + (x < 20 || x + s > BOARD_W - 20 || y < TITLE.baseline + 20 || y + s > BOARD_H - 16 ? 3 : 0);
      const [x0, y0] = spots.map((at, i) => ({ at, c: cost(at, i) })).sort((p, q) => p.c - q.c)[0].at;
      const pts: Pt[] = [
        [x0, y0 + s * 0.55],
        [x0 + s * 0.38, y0 + s],
        [x0 + s, y0],
      ];
      const tick = roughLinear(pts, seed, { stroke: color, strokeWidth: 6 });
      // A paper-coloured edge keeps it readable on top of an outline.
      const edge = tick.map((p): Part => ({ type: "stroke", d: p.d, color: BOARD_BG, width: 15, a: p.span[0], b: p.span[1] }));
      return el({ ...base, bbox: { x: x0, y: y0, w: s, h: s }, parts: [...edge, ...strokeParts(tick, color, 6, 0, 1, pts)], natural: 0.45, pop: true, sparkle: { color } });
    }
    case "callout": {
      const text = (a.text ?? "").trim();
      if (!text) {
        warnings.push(`callout ${a.id} has no text`);
        return null;
      }
      const color = colorOf(a.color, "purple");
      const [tcx, tcy] = center(T);
      const tc = { col: clampInt((tcx - GRID.x) / CELL_W, 0, GRID.cols - 1), row: clampInt((tcy - GRID.y) / CELL_H, 0, GRID.rows - 1) };
      const clear = (c: Cell) => taken(inset(cellRect(c), 14), others) < 0.1;
      const slot = occ.nearest(3, 1, tc.col + 1, tc.row - 1, clear) ?? occ.nearest(2, 1, tc.col, tc.row, clear) ?? occ.nearest(3, 1, tc.col + 1, tc.row - 1) ?? occ.nearest(2, 1, tc.col, tc.row);
      let box: Rect;
      if (slot) {
        occ.mark(slot);
        box = inset(cellRect(slot), 8);
      } else {
        box = { x: clamp(T.x, GRID.x, GRID.x + GRID.w - 340), y: Math.max(GRID.y - 10, T.y - 70), w: 340, h: 56 };
      }
      const t = textPart(text, box, color, { max: 40, min: 18, maxLines: 2, halo: BOARD_BG });
      const tb = t.bbox;
      const from = edgePoint(tb, [tcx, tcy], 8);
      const to = edgePoint(T, center(tb), 10);
      const dx = to[0] - from[0];
      const dy = to[1] - from[1];
      const dist = Math.hypot(dx, dy) || 1;
      const bow = Math.min(46, dist * 0.16);
      const ctrl: Pt = [(from[0] + to[0]) / 2 - (dy / dist) * bow, (from[1] + to[1]) / 2 + (dx / dist) * bow];
      const route = dist > 55 ? quadPoints(from, ctrl, to, 12) : [from, to];
      const arrow = arrowElement(`${a.id}.arrow`, a.id, route, color, null, seed);
      return el({ ...base, label: text, clickable: true, bbox: onBoard(union([tb, arrow.bbox])), parts: [{ ...t.part, a: 0, b: 0.58 }, ...arrow.parts.map((p) => ({ ...p, a: 0.52 + p.a * 0.48, b: 0.52 + p.b * 0.48 }))], natural: textDur(text) + 0.5 });
    }
    default:
      return null;
  }
}
