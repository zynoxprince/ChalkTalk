import { drawEase, smooth } from "./anim";
import { cameraAt, FULL_VIEW } from "./camera";
import { motionTransform, type MotionFrame } from "./motion";
import { ERASE_TIME, SCENE_GAP } from "./constants";
import type { Rect } from "./layout";
import type { TimedElement, TimedScene, TimedSegment, Timeline } from "./timeline";

/**
 * What the board looks like at time t. Pure and allocation-light: the renderer
 * calls this every animation frame, and seeking is just calling it with a new t.
 */

export { pointAlong } from "./path";
export { penPosition, penState, type PenInfo } from "./pen";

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

/** The line being spoken at t (its index in `tl.segments`, or -1) and its current word (-1 before the first). */
export function captionAt(tl: Timeline, t: number): { index: number; wordIndex: number } {
  let index = -1;
  for (let i = 0; i < tl.segments.length && tl.segments[i].start <= t; i++) index = i;
  if (index < 0 || t > tl.segments[index].end + 0.6) return { index: -1, wordIndex: -1 };
  let wordIndex = -1;
  const { words } = tl.segments[index];
  while (wordIndex + 1 < words.length && words[wordIndex + 1].start <= t) wordIndex++;
  return { index, wordIndex };
}

/** Motions the camera leans towards while they happen, for this long. */
const FOLLOWED = new Set(["launch", "collide", "move", "attract", "repel", "drop", "swap"]);
const FOLLOW_TIME = 1.7;

/** Something on its way across the board, for the camera to lean towards: the lean fades in and out, so the view never jumps. */
function tracked(items: FrameItem[], t: number): [number, number, number] | undefined {
  let best: [number, number, number] | undefined;
  for (const { el, motion } of items) {
    if (!motion?.offset || !el.motions) continue;
    for (const m of el.motions) {
      const u = (t - m.start) / FOLLOW_TIME;
      if (u <= 0 || u >= 1 || !FOLLOWED.has(m.type)) continue;
      const weight = smooth(u / 0.3) * smooth((1 - u) / 0.45);
      if (!best || weight > best[2]) best = [el.bbox.x + el.bbox.w / 2 + motion.offset[0], el.bbox.y + el.bbox.h / 2 + motion.offset[1], weight];
    }
  }
  return best;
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

  const caption = captionAt(tl, t);
  const track = opts.still || t < scene.start + 0.15 || t > scene.contentEnd - 0.15 ? undefined : tracked(items, t);
  return { t, scene, items, erase, segment: tl.segments[caption.index] ?? null, wordIndex: caption.wordIndex, active, view: cameraAt(scene.camera, t, { still: opts.still, impacts: scene.impacts, track }) };
}
