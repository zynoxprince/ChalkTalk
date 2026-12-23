import rough from "roughjs";
import type { Drawable, Op, OpSet, Options } from "roughjs/bin/core";

/**
 * Hand-drawn shapes via rough.js. The generator is DOM-free, so paths are
 * computed once during layout. A fixed seed per element keeps every frame
 * identical (otherwise sketchy lines would "boil" on each render).
 *
 * rough.js returns a shape as loose fragments: a rectangle is eight lines (each
 * side drawn twice), its shading dozens more. SVG restarts a dash pattern on
 * every fragment, so revealing them with `stroke-dashoffset` would draw all of
 * them at once, long before the pen gets round. Here fragments that continue
 * each other are joined into strokes a hand could make: an outline is one trip
 * round the shape (gone over twice, for the sketchy look), and shading is a
 * single scribble back and forth.
 */

type Pt = [number, number];

const gen = rough.generator();

export interface RoughPath {
  d: string;
  /** outline = the pen stroke; solid = a filled area; hatch = hand-shaded fill strokes. */
  kind: "outline" | "solid" | "hatch";
  /** How many times `d` goes over the shape, side by side; more precisely, its whole length in units of its longest pass. */
  laps: number;
  /** Where the pen is as this path is drawn. */
  pen: Pt[];
  /** Which part of the drawing time this path takes, when a shape needs several separate strokes. */
  span: [number, number];
}

export function seedFrom(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (Math.abs(h) % 2_000_000_000) + 1;
}

/* ------------------------------------------------------------------ */
/* Joining fragments into strokes                                      */
/* ------------------------------------------------------------------ */

/** One uninterrupted fragment: where it starts, and the curves (two control points and an end) or lines (an end) after it. */
interface Fragment {
  start: Pt;
  steps: number[][];
}

const n1 = (v: number) => Math.round(v * 10) / 10;
const endOf = (f: Fragment): Pt => {
  const s = f.steps[f.steps.length - 1];
  return [s[s.length - 2], s[s.length - 1]];
};
const apart = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function fragments(ops: Op[]): Fragment[] {
  const out: Fragment[] = [];
  for (const { op, data } of ops) {
    if (op === "move") out.push({ start: [data[0], data[1]], steps: [] });
    else out[out.length - 1]?.steps.push(data);
  }
  return out.filter((f) => f.steps.length > 0);
}

/** The same fragment, drawn from its other end. */
function reversed(f: Fragment): Fragment {
  const pts: Pt[] = [f.start];
  for (const s of f.steps) for (let i = 0; i < s.length; i += 2) pts.push([s[i], s[i + 1]]);
  pts.reverse();
  const steps: number[][] = [];
  let at = 1;
  for (let k = f.steps.length - 1; k >= 0; k--) {
    const n = f.steps[k].length / 2;
    steps.push(pts.slice(at, at + n).flat());
    at += n;
  }
  return { start: pts[0], steps };
}

function toD(chain: Fragment[]): string {
  let d = "";
  chain.forEach((f, i) => {
    d += `${i ? "L" : "M"}${n1(f.start[0])} ${n1(f.start[1])}`;
    for (const s of f.steps) d += `${s.length === 6 ? "C" : "L"}${s.map(n1).join(" ")}`;
  });
  return d;
}

/** Points along a chain, close enough together for the pen to follow. */
function toPoints(chain: Fragment[]): Pt[] {
  const out: Pt[] = [];
  for (const f of chain) {
    out.push(f.start);
    let from = f.start;
    for (const s of f.steps) {
      if (s.length === 6) {
        for (const t of [0.25, 0.5, 0.75]) {
          const u = 1 - t;
          const mix = (i: 0 | 1) => u * u * u * from[i] + 3 * u * u * t * s[i] + 3 * u * t * t * s[2 + i] + t * t * t * s[4 + i];
          out.push([mix(0), mix(1)]);
        }
      }
      from = [s[s.length - 2], s[s.length - 1]];
      out.push(from);
    }
  }
  return out;
}

const lengthOf = (pts: Pt[]) => pts.reduce((sum, p, i) => (i ? sum + apart(p, pts[i - 1]) : 0), 0);

/** Fragments this close together are one stroke. */
const JOIN = 7;

/**
 * An outline's fragments as strokes. rough.js goes over everything twice, so
 * strokes come in pairs that run side by side; separate parts of a shape
 * follow one another.
 */
function outlineStrokes(ops: Op[]): RoughPath[] {
  const all = fragments(ops);
  if (!all.length) return [];
  const groups: Fragment[][][] = [];
  if (all.length === 2) {
    groups.push([[all[0]], [all[1]]]);
  } else {
    for (const f of all) {
      const group = groups[groups.length - 1];
      const follows = group?.filter((chain) => apart(endOf(chain[chain.length - 1]), f.start) <= JOIN).sort((a, b) => a.length - b.length)[0];
      if (follows) follows.push(f);
      else if (group?.length === 1 && apart(group[0][0].start, f.start) <= JOIN) group.push([f]);
      else groups.push([[f]]);
    }
  }
  const drawn = groups.map((chains) => {
    // The pen follows the longest pass, so it reaches the end exactly when the ink does.
    const passes = chains.map((chain) => ({ d: toD(chain), points: toPoints(chain) })).map((c) => ({ ...c, length: lengthOf(c.points) }));
    const longest = passes.reduce((a, b) => (b.length > a.length ? b : a));
    return { d: passes.map((c) => c.d).join(""), laps: passes.reduce((sum, c) => sum + c.length, 0) / (longest.length || 1), pen: longest.points, length: longest.length };
  });
  return inTurn(drawn, "outline");
}

/** Gives each stroke its share of the time, by length. */
function inTurn(strokes: { d: string; laps: number; pen: Pt[]; length: number }[], kind: RoughPath["kind"]): RoughPath[] {
  const total = strokes.reduce((s, x) => s + x.length, 0) || 1;
  let at = 0;
  return strokes.map(({ d, laps, pen, length }) => {
    const from = at / total;
    at += length;
    return { d, kind, laps, pen, span: [from, at / total] };
  });
}

/**
 * Shading lines as one scribble: every other line is drawn backwards and the
 * pen stays down at the turns. Where the shape is hollow (between the points of
 * a star) it lifts and carries on in the next part.
 */
function hatchStrokes(ops: Op[], gap: number): RoughPath[] {
  const chains: Fragment[][] = [];
  for (const line of fragments(ops)) {
    let best: { chain: Fragment[]; line: Fragment; far: number } | null = null;
    for (const chain of chains.slice(-4)) {
      const tip = endOf(chain[chain.length - 1]);
      for (const l of [line, reversed(line)]) {
        const far = apart(tip, l.start);
        if (far <= gap * 3.2 && (!best || far < best.far)) best = { chain, line: l, far };
      }
    }
    if (best) best.chain.push(best.line);
    else chains.push([line]);
  }
  return inTurn(
    chains.map((chain) => ({ d: toD(chain), laps: 1, pen: scribble(chain), length: lengthOf(toPoints(chain)) })),
    "hatch",
  );
}

/** Shading is far quicker than the eye can follow line by line, so the pen sweeps across it in a wide, wavy stroke. */
function scribble(chain: Fragment[]): Pt[] {
  const swings = Math.max(1, Math.min(2, Math.round(chain.length / 9)));
  const n = swings * 10;
  return Array.from({ length: n + 1 }, (_, i) => {
    const line = chain[Math.min(chain.length - 1, Math.floor((i / n) * chain.length))];
    const [a, b] = [line.start, endOf(line)];
    const [p, q] = a[1] < b[1] ? [a, b] : [b, a];
    const k = 0.5 + 0.17 * Math.sin((i / n) * swings * Math.PI * 2);
    return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  });
}

/* ------------------------------------------------------------------ */
/* Shapes                                                              */
/* ------------------------------------------------------------------ */

const base = (seed: number, extra: Options = {}): Options => ({
  seed,
  roughness: 1.15,
  bowing: 0.9,
  strokeWidth: 3,
  disableMultiStroke: false,
  preserveVertices: true,
  ...extra,
});

/** Options for light hand shading in `color`. */
export const hatchFill = (color: string, gap = 12): Options => ({ fill: color, fillStyle: "hachure", hachureGap: gap, fillWeight: 2.2, hachureAngle: -41 });

/** Draws a shape's fill and outline. The fill comes first in the list, so it sits underneath. */
function shape(make: (o: Options) => Drawable, seed: number, defaults: Options, extra: Options = {}): RoughPath[] {
  const options = base(seed, { ...defaults, ...extra });
  const { fill, ...outline } = options;
  const out: RoughPath[] = [];
  if (fill) {
    // Shading is drawn a little neater than the outline: from a roughness of 1, rough.js lets lines run well past the edge.
    const inside = make({ ...options, stroke: "none", roughness: Math.min(0.85, options.roughness ?? 1), disableMultiStrokeFill: true });
    for (const set of inside.sets) {
      if (set.type === "fillSketch") out.push(...hatchStrokes(set.ops, options.hachureGap ?? 12));
      else if (set.type === "fillPath") out.push({ d: solid(set), kind: "solid", laps: 1, pen: [], span: [0, 1] });
    }
  }
  if (options.stroke !== "none") for (const set of make(outline).sets) if (set.type === "path") out.push(...outlineStrokes(set.ops));
  return out;
}

// One decimal is plenty at board scale and keeps the DOM light.
const solid = (set: OpSet) => gen.opsToPath(set, 1);

export const roughRect = (x: number, y: number, w: number, h: number, seed: number, extra?: Options) => shape((o) => gen.rectangle(x, y, w, h, o), seed, {}, extra);

export const roughEllipse = (cx: number, cy: number, w: number, h: number, seed: number, extra?: Options) =>
  shape((o) => gen.ellipse(cx, cy, w, h, o), seed, { curveStepCount: 12 }, extra);

export const roughLine = (x1: number, y1: number, x2: number, y2: number, seed: number, extra?: Options) =>
  shape((o) => gen.line(x1, y1, x2, y2, o), seed, { roughness: 0.9 }, extra);

export const roughCurve = (points: Pt[], seed: number, extra?: Options) => shape((o) => gen.curve(points, o), seed, { roughness: 0.8 }, extra);

export const roughLinear = (points: Pt[], seed: number, extra?: Options) => shape((o) => gen.linearPath(points, o), seed, { roughness: 0.8 }, extra);

/** Any SVG path (already in board coordinates), hand-drawn. */
export const roughPath = (d: string, seed: number, extra?: Options) => shape((o) => gen.path(d, o), seed, { roughness: 0.7, bowing: 0.5 }, extra);
