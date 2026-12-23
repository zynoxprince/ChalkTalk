import { clamp01, drawEase, smooth } from "./anim";
import type { Part, Pt } from "./layout";
import { pointAlong } from "./path";
import type { FrameItem } from "./state";
import type { TimedScene } from "./timeline";

/**
 * The hand holding the pen. It stays on the ink of whatever is being drawn and,
 * between strokes, lifts and travels to where the next one starts instead of
 * vanishing and reappearing. The route is planned once per board from the
 * timeline, so the pen is where it should be however you got to that moment.
 */

export interface PenInfo {
  x: number;
  y: number;
  color: string;
  /** Lean, in degrees. */
  tilt: number;
  opacity: number;
  /** 0 = on the board, 1 = at the top of a hop between strokes. */
  lift: number;
}

type TextPart = Extract<Part, { type: "text" }>;

/** Going back to the start of the next line takes about as long as writing this much of a line. */
const RETURN = 0.4;

/**
 * Writing a text at `local` (0..1): how much of each line is there, and, on the
 * way to the next line, how far back the pen has got. Longer lines take longer.
 */
function writing(part: TextPart, local: number): { written: number[]; line: number; back: number } {
  const widths = part.widths.map((w) => Math.max(1, w));
  const total = widths.reduce((s, w, i) => s + w + (i ? widths[i - 1] * RETURN : 0), 0);
  let at = clamp01(local) * total;
  const written = widths.map(() => 0);
  for (let i = 0; i < widths.length; i++) {
    if (at < widths[i]) {
      written[i] = at / widths[i];
      return { written, line: i, back: 0 };
    }
    written[i] = 1;
    at -= widths[i];
    if (i < widths.length - 1) {
      const trip = widths[i] * RETURN;
      if (at < trip) return { written, line: i, back: at / trip };
      at -= trip;
    }
  }
  return { written, line: widths.length - 1, back: 0 };
}

/** How far each line of a text is written at `local` (0..1). */
export const linesWritten = (part: TextPart, local: number): number[] => writing(part, local).written;

const lean = (local: number, strokes: number) => 30 + 4 * Math.sin(local * Math.PI * strokes);

/** Where the pen is on a part that's `local` of the way done, if it's drawn with a pen at all (simulations, icons and counters aren't). */
function onPart(part: Part, local: number): { x: number; y: number; tilt: number; lift?: number } | null {
  switch (part.type) {
    case "text": {
      const { written, line, back } = writing(part, local);
      const left = (i: number) => (part.anchor === "middle" ? part.x - (part.widths[i] ?? 0) / 2 : part.x);
      const base = (i: number) => part.y + i * part.size * part.lineHeight - part.size * 0.17;
      if (back > 0) {
        const k = smooth(back);
        const end = left(line) + (part.widths[line] ?? 0);
        return { x: end + (left(line + 1) - end) * k, y: base(line) + (base(line + 1) - base(line)) * k - 14 * Math.sin(Math.PI * k), tilt: 30, lift: Math.sin(Math.PI * k) };
      }
      const f = written[line];
      // Up and down over the letters, a couple of letters at a time: any faster is a blur.
      const letters = Math.max(1, (part.lines[line] ?? "").length / 2.6);
      return { x: left(line) + (part.widths[line] ?? 0) * f, y: base(line) - part.size * 0.15 * Math.sin(f * letters * Math.PI * 2), tilt: lean(f, letters) };
    }
    case "stroke": {
      const line = part.pen ?? part.trail;
      if (!line?.length) return null;
      const [x, y] = pointAlong(line, local);
      return { x, y, tilt: lean(local, 4) };
    }
    case "wedge": {
      const a = part.a0 + (part.a1 - part.a0) * local;
      return { x: part.cx + part.r * Math.sin(a), y: part.cy - part.r * Math.cos(a), tilt: lean(local, 2) };
    }
    case "formula": {
      const w = part.text.length * part.size * 0.45;
      return { x: part.x + (local - 0.5) * w, y: part.y - part.size * (0.18 + 0.12 * Math.sin(local * part.text.length * 2.4)), tilt: lean(local, 6) };
    }
    default:
      return null;
  }
}

/** The pen on an element being drawn (fading as it lands and leaves). */
export function penState(item: Pick<FrameItem, "el" | "p"> | null): PenInfo | null {
  if (!item) return null;
  const { el, p } = item;
  const opacity = p > 0.94 ? Math.max(0, (1 - p) / 0.06) : Math.min(1, p / 0.06);
  for (const part of el.parts) {
    if (p < part.a || p > part.b) continue;
    const at = onPart(part, part.b > part.a ? (p - part.a) / (part.b - part.a) : 1);
    if (at) return { lift: 0, ...at, color: "color" in part ? part.color : "#1f2937", opacity };
  }
  return null;
}

/** Where the pen tip is for the element being drawn, if anywhere sensible. */
export function penPosition(item: Pick<FrameItem, "el" | "p"> | null): Pt | null {
  const s = penState(item);
  return s ? [s.x, s.y] : null;
}

/* ------------------------------------------------------------------ */
/* The route                                                           */
/* ------------------------------------------------------------------ */

/** One stretch of time with the pen on the board, drawing one part. */
interface Stint {
  t0: number;
  t1: number;
  part: Part;
  /** The element's own timing: progress is eased, so time has to go through it. */
  start: number;
  dur: number;
  color: string;
}

/** A quick hand crosses the board at about this speed (units per second), and takes at least this long (s) for any hop. */
const HAND_SPEED = 3400;
const HOP = 0.1;
/** Up to this long a gap, the pen waits near the board; beyond it, it's put down. */
const LINGER = 1.3;
/** Longest it takes to cross to the next stroke. */
const TRAVEL = 0.45;
const FADE = 0.28;

/** When an element's eased progress reaches p. */
function timeOf(start: number, dur: number, p: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (drawEase(mid) < p) lo = mid;
    else hi = mid;
  }
  return start + dur * hi;
}

function planRoute(scene: TimedScene): Stint[] {
  const all: Stint[] = [];
  for (const el of scene.elements) {
    for (const part of el.parts) {
      // Shadows and highlights under a shape aren't pen strokes.
      if (part.b - part.a < 0.02 || !onPart(part, 0)) continue;
      all.push({ t0: timeOf(el.start, el.dur, part.a), t1: timeOf(el.start, el.dur, part.b), part, start: el.start, dur: el.dur, color: "color" in part ? part.color : "#1f2937" });
    }
  }
  all.sort((a, b) => a.t0 - b.t0 || b.t1 - a.t1);
  // One hand. It leaves a stroke early to be on time for the next (the rest of the line finishes by itself),
  // joins the next one a moment late if it has to, and lets go of one it can't reach in time.
  const route: Stint[] = [];
  for (const s of all) {
    const prev = route[route.length - 1];
    if (!prev) {
      route.push({ ...s });
      continue;
    }
    const target = during(s, s.t0);
    const reach = (from: { x: number; y: number }) => HOP + Math.hypot(target.x - from.x, target.y - from.y) / HAND_SPEED;
    const half = (prev.t0 + prev.t1) / 2;
    let leave = Math.min(prev.t1, Math.max(half, s.t0 - reach(during(prev, prev.t1))));
    // Leaving early changes where it leaves from, so check again from there.
    leave = Math.min(prev.t1, Math.max(half, s.t0 - reach(during(prev, leave))));
    const arrive = Math.max(s.t0, leave + reach(during(prev, leave)));
    if (arrive > (s.t0 + s.t1) / 2) continue;
    prev.t1 = leave;
    route.push({ ...s, t0: arrive });
  }
  return route;
}

const routes = new WeakMap<TimedScene, Stint[]>();

function during(s: Stint, t: number) {
  const p = s.dur > 0 ? drawEase(clamp01((t - s.start) / s.dur)) : 1;
  return onPart(s.part, clamp01((p - s.part.a) / (s.part.b - s.part.a)))!;
}

/** The pen at time t, or null while it's put down. */
export function penAt(scene: TimedScene | null, t: number): PenInfo | null {
  if (!scene) return null;
  let route = routes.get(scene);
  if (!route) routes.set(scene, (route = planRoute(scene)));
  if (!route.length) return null;
  // The last stint that has begun.
  let lo = -1;
  let hi = route.length;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (route[mid].t0 <= t) lo = mid;
    else hi = mid;
  }
  const cur = route[lo];
  const next = route[lo + 1];
  if (cur && t <= cur.t1) return { lift: 0, ...during(cur, t), color: cur.color, opacity: 1 };

  if (cur && next && next.t0 - cur.t1 <= LINGER) {
    // Lift, travel, land. A long wait is spent hovering where it was.
    const a = during(cur, cur.t1);
    const b = during(next, next.t0);
    const travel = Math.min(TRAVEL, next.t0 - cur.t1);
    const u = clamp01((t - (next.t0 - travel)) / travel);
    const k = smooth(u);
    const gap = Math.hypot(b.x - a.x, b.y - a.y);
    const waited = smooth(clamp01((t - cur.t1) / 0.18));
    const lift = Math.min(1, gap / 60) * (u > 0 ? Math.max(Math.sin(Math.PI * u), (1 - k) * waited) : waited);
    return {
      x: a.x + (b.x - a.x) * k,
      y: a.y + (b.y - a.y) * k - Math.min(46, gap * 0.14) * Math.sin(Math.PI * k),
      tilt: a.tilt + (b.tilt - a.tilt) * k + Math.max(-9, Math.min(9, (b.x - a.x) * 0.02)) * Math.sin(Math.PI * k),
      color: k < 0.5 ? cur.color : next.color,
      opacity: 1,
      lift,
    };
  }
  // Put down after the last stroke, picked up again just before the next.
  const away = cur ? clamp01((t - cur.t1) / FADE) : 1;
  if (cur && away < 1) {
    const a = during(cur, cur.t1);
    return { ...a, x: a.x + 26 * smooth(away), y: a.y - 34 * smooth(away), color: cur.color, opacity: 1 - smooth(away), lift: away };
  }
  const near = next ? clamp01((t - (next.t0 - FADE)) / FADE) : 0;
  if (next && near > 0) {
    const b = during(next, next.t0);
    return { ...b, x: b.x + 26 * (1 - smooth(near)), y: b.y - 34 * (1 - smooth(near)), color: next.color, opacity: smooth(near), lift: 1 - near };
  }
  return null;
}
