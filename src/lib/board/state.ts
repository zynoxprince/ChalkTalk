import { drawEase } from "./anim";
import { cameraAt, FULL_VIEW } from "./camera";
import { motionTransform, type MotionFrame } from "./motion";
import { ERASE_TIME, SCENE_GAP } from "./constants";
import type { Pt, Rect } from "./layout";
import type { TimedElement, TimedScene, TimedSegment, Timeline } from "./timeline";

/**
 * What the board looks like at time t. Pure and allocation-light: the renderer
 * calls this every animation frame, and seeking is just calling it with a new t.
 */

/** How long an emphasised element's bump lasts. */
export const BUMP_TIME = 0.55;

export interface FrameItem {
  el: TimedElement;
  /** Drawing progress, 0 (just started) .. 1 (done), eased like a hand. */
  p: number;
  /** 0..1 through a bump when an annotation points at this element; 0 otherwise. */
  bump: number;
  /** Seconds since a cross_out hit this element (-1 if not crossed out yet). */
  recoil: number;
  /** Seconds since a check hit this element (-1 if not checked yet). */
  triumph: number;
  /** Seconds since a morph arrived at this element (-1 if not arrived yet). */
  morphArrival: number;
  /** Seconds since the element finished drawing (negative while drawing). */
  age: number;
  /** Seconds since the element started (drives particles, waves, fields, streams). */
  since: number;
  /** Transforms while a demonstration moves this element. */
  motion?: MotionFrame;
}

export interface Frame {
  t: number;
  scene: TimedScene | null;
  items: FrameItem[];
  /** 0..1 progress of the eraser sweeping the board before the next scene. */
  erase: number;
  segment: TimedSegment | null;
  /** Index of the word being spoken in `segment` (-1 before the first word). */
  wordIndex: number;
  /** The element currently being drawn (for the pen cursor). */
  active: FrameItem | null;
  /** The part of the board the camera shows. */
  view: Rect;
}

export function sceneIndexAt(tl: Timeline, t: number): number {
  let idx = 0;
  for (let i = 0; i < tl.scenes.length; i++) if (tl.scenes[i].start <= t) idx = i;
  return idx;
}

export function segmentAt(tl: Timeline, t: number): TimedSegment | null {
  let found: TimedSegment | null = null;
  for (const s of tl.segments) {
    if (s.start <= t) found = s;
    else break;
  }
  return found;
}

/** `still`: for reduced motion, continuous motions are left out and one-off ones shown finished. */
export function frameAt(tl: Timeline, t: number, opts: { still?: boolean } = {}): Frame {
  const empty: Frame = { t, scene: null, items: [], erase: 0, segment: null, wordIndex: -1, active: null, view: FULL_VIEW };
  if (!tl.scenes.length) return empty;
  const si = sceneIndexAt(tl, t);
  const scene = tl.scenes[si];
  const items: FrameItem[] = [];
  let active: FrameItem | null = null;
  for (const el of scene.elements) {
    if (el.start > t) continue;
    const raw = el.dur > 0 ? Math.min(1, (t - el.start) / el.dur) : 1;
    if (el.transient && raw >= 1) continue;
    let bump = 0;
    if (el.emphasis) {
      for (const at of el.emphasis) if (t > at && t < at + BUMP_TIME) bump = (t - at) / BUMP_TIME;
    }
    const item: FrameItem = {
      el,
      p: raw >= 1 ? 1 : drawEase(raw),
      bump,
      recoil: el.crossedOutAt !== undefined && t >= el.crossedOutAt ? t - el.crossedOutAt : -1,
      triumph: el.checkedAt !== undefined && t >= el.checkedAt ? t - el.checkedAt : -1,
      morphArrival: el.morphArrivalAt !== undefined && t >= el.morphArrivalAt ? t - el.morphArrivalAt : -1,
      age: t - el.start - el.dur,
      since: t - el.start,
      motion: el.motions ? motionTransform(el.motions, el.bbox, t, opts.still, el.art) : undefined,
    };
    items.push(item);
    if (raw < 1 && (!active || el.start >= active.el.start)) active = item;
  }

  let erase = 0;
  const next = tl.scenes[si + 1];
  if (next) {
    const eraseStart = next.start - SCENE_GAP + (SCENE_GAP - ERASE_TIME) / 2;
    if (t >= eraseStart) erase = Math.min(1, (t - eraseStart) / ERASE_TIME);
  }

  const segment = segmentAt(tl, t);
  let wordIndex = -1;
  if (segment && t <= segment.end + 0.6) {
    for (let i = 0; i < segment.words.length; i++) {
      if (segment.words[i].start <= t) wordIndex = i;
      else break;
    }
  }
  let track: [number, number] | undefined;
  if (!opts.still && t > scene.start + 0.15 && t < scene.contentEnd - 0.15) {
    for (const it of items) {
      if (!it.motion?.move || !it.el.motions?.length) continue;
      const activeMove = it.el.motions.some(
        (m) =>
          (m.type === "launch" || m.type === "collide" || m.type === "move" || m.type === "attract" || m.type === "repel") &&
          t >= m.start &&
          t <= m.start + 1.25,
      );
      if (!activeMove) continue;
      const tr = it.motion.move.match(/^translate\((-?[\d.]+) (-?[\d.]+)\)/);
      const dx = tr ? Number(tr[1]) : 0;
      const dy = tr ? Number(tr[2]) : 0;
      track = [it.el.bbox.x + it.el.bbox.w / 2 + dx, it.el.bbox.y + it.el.bbox.h / 2 + dy];
    }
  }
  return { t, scene, items, erase, segment: segment && t <= segment.end + 0.6 ? segment : null, wordIndex, active, view: cameraAt(scene.camera, t, { still: opts.still, impacts: scene.impacts, track }) };
}

/** Position along a polyline at fraction f (0..1) of its length. */
export function pointAlong(trail: Pt[], f: number): Pt {
  if (trail.length === 0) return [0, 0];
  if (trail.length === 1 || f <= 0) return trail[0];
  const lens: number[] = [];
  let total = 0;
  for (let i = 1; i < trail.length; i++) {
    const l = Math.hypot(trail[i][0] - trail[i - 1][0], trail[i][1] - trail[i - 1][1]);
    lens.push(l);
    total += l;
  }
  if (f >= 1 || total === 0) return trail[trail.length - 1];
  let d = f * total;
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i]) {
      const r = lens[i] === 0 ? 0 : d / lens[i];
      return [trail[i][0] + (trail[i + 1][0] - trail[i][0]) * r, trail[i][1] + (trail[i + 1][1] - trail[i][1]) * r];
    }
    d -= lens[i];
  }
  return trail[trail.length - 1];
}

export interface PenInfo {
  x: number;
  y: number;
  color: string;
  /** Natural writing sway angle in degrees. */
  tilt: number;
  /** Smooth fade-out at the very end of an element so the pen lifts gently. */
  opacity: number;
}

/** Rich pen state for the element currently being drawn (position, ink color, writing sway, lift-off). */
export function penState(item: FrameItem | null): PenInfo | null {
  if (!item) return null;
  const { el, p } = item;
  const opacity = p > 0.94 ? Math.max(0, (1 - p) / 0.06) : Math.min(1, p / 0.06);
  for (const part of el.parts) {
    if (p < part.a || p > part.b) continue;
    const local = part.b > part.a ? (p - part.a) / (part.b - part.a) : 1;
    const wobble = 32 + 5 * Math.sin(local * Math.PI * 10);
    if (part.type === "text") {
      const n = part.lines.length;
      const li = Math.min(n - 1, Math.floor(local * n));
      const lineLocal = local * n - li;
      const w = part.widths[li] ?? 0;
      const x0 = part.anchor === "middle" ? part.x - w / 2 : part.x;
      return { x: x0 + w * lineLocal, y: part.y + li * part.size * part.lineHeight - part.size * 0.15, color: part.color, tilt: 28 + 6 * Math.sin(lineLocal * Math.PI * 14), opacity };
    }
    if (part.type === "stroke" && part.trail) {
      const [x, y] = pointAlong(part.trail, local);
      return { x, y, color: part.color, tilt: wobble, opacity };
    }
    if (part.type === "icon") {
      return { x: part.x + part.size * local, y: part.y + part.size * (0.3 + 0.4 * Math.sin(local * Math.PI)), color: part.color, tilt: wobble, opacity };
    }
    if (part.type === "bar") {
      return { x: part.x + part.w * (0.2 + 0.6 * local), y: part.base - part.h * Math.min(1, local / 0.75), color: part.color, tilt: 30, opacity };
    }
    if (part.type === "wedge") {
      const ang = part.a0 + (part.a1 - part.a0) * local;
      return { x: part.cx + part.r * 0.78 * Math.sin(ang), y: part.cy - part.r * 0.78 * Math.cos(ang), color: part.color, tilt: wobble, opacity };
    }
    if (part.type === "wave") {
      const px = part.x + part.w * local;
      const py = part.y + part.h / 2 + Math.sin(local * part.cycles * Math.PI * 2) * part.h * part.amp;
      return { x: px, y: py, color: part.color, tilt: wobble, opacity };
    }
    if (part.type === "beam" || part.type === "stream") {
      const [x, y] = pointAlong(part.trail, local);
      return { x, y, color: part.color, tilt: wobble, opacity };
    }
    if (part.type === "field") {
      const ang = local * Math.PI * 2;
      const rx = part.w * 0.35 * local;
      const ry = part.h * 0.35 * local;
      return { x: part.x + part.w / 2 + rx * Math.cos(ang), y: part.y + part.h / 2 + ry * Math.sin(ang), color: part.color, tilt: wobble, opacity };
    }
    if (part.type === "network") {
      return { x: part.x + part.w * (0.1 + 0.8 * local), y: part.y + part.h * (0.5 + 0.25 * Math.sin(local * Math.PI * 4)), color: part.color, tilt: wobble, opacity };
    }
    if (part.type === "race") {
      const li = Math.min(part.lanes.length - 1, Math.floor(local * part.lanes.length));
      const laneH = part.h / Math.max(1, part.lanes.length);
      return { x: part.x + part.w * ((local * part.lanes.length) % 1), y: part.y + (li + 0.5) * laneH, color: part.lanes[li]?.color ?? "#2563eb", tilt: wobble, opacity };
    }
    if (part.type === "machine" || part.type === "spectrum" || part.type === "sim" || part.type === "diagram" || part.type === "algo") {
      return { x: part.x + part.w * (0.1 + 0.8 * local), y: part.y + part.h * (0.5 + 0.18 * Math.sin(local * Math.PI * 3)), color: part.color, tilt: wobble, opacity };
    }
    if (part.type === "solar") {
      const ang = local * Math.PI * 2;
      return { x: part.x + part.w / 2 + part.w * 0.32 * Math.cos(ang), y: part.y + part.h / 2 + part.h * 0.22 * Math.sin(ang), color: part.color, tilt: wobble, opacity };
    }
    if (part.type === "formula") {
      return { x: part.x + (local - 0.5) * part.text.length * part.size * 0.45, y: part.y - part.size * 0.18, color: part.color, tilt: 28 + 6 * Math.sin(local * Math.PI * 12), opacity };
    }
    if (part.type === "gauge") {
      const ang = -Math.PI + Math.PI * part.fraction * local;
      return { x: part.cx + part.r * 0.78 * Math.cos(ang), y: part.cy + part.r * 0.78 * Math.sin(ang), color: part.color, tilt: wobble, opacity };
    }
    if (part.type === "count") {
      return { x: part.x + part.size * (local - 0.5) * 1.6, y: part.y - part.size * 0.25, color: part.color, tilt: wobble, opacity };
    }
  }
  return null;
}

/** Where the pen tip is for the element being drawn, if anywhere sensible. */
export function penPosition(item: FrameItem | null): Pt | null {
  const s = penState(item);
  return s ? [s.x, s.y] : null;
}
