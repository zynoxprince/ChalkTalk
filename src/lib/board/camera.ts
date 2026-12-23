import { clamp01 } from "./anim";
import { BOARD_H, BOARD_W } from "./constants";
import type { Rect } from "./layout";

/**
 * A gentle virtual camera, like an editor following the teacher's pen: it glides
 * in towards whatever is being drawn, holds with a subtle Ken Burns breathing
 * drift while focused, drifts back out to show the whole board when the narration
 * pauses its drawing, and always shows the whole board before it's erased.
 *
 * Moves follow minimum-jerk paths: no jolt at the start or the end, and when a
 * new target comes up mid-move, the camera carries its speed over into the next
 * move instead of stopping dead. Far moves take longer and pull back a little on
 * the way, so the board doesn't rush past.
 *
 * Planned once per board from the timeline (pure), so seeking lands on exactly
 * the same view, and the board itself never re-lays out.
 */

export const FULL_VIEW: Rect = { x: 0, y: 0, w: BOARD_W, h: BOARD_H };

/** Never zoom in further than this: the learner keeps the context around the action. */
export const MAX_ZOOM = 1.48;
/** Zooms smaller than this aren't worth a camera move. */
const MIN_ZOOM = 1.07;
/** Space kept around the focus. */
const PAD = 78;
/** Shortest and longest camera move, in seconds. */
const MOVE_TIME: [number, number] = [0.85, 1.6];
/** This much of a move is over when the pen lands: it starts early enough to be nearly there. */
const LEAD = 0.62;
/** Drawings that start this close together are framed together (unless they sit far apart). */
const BEAT = 1.45;
/** After this long without new drawing, pull back to show the whole board. */
const DRIFT = 3.0;
/** Drawings this recent (seconds) stay in the picture with a new one, if the view is still at least this close. */
const COMPANY = 5;
const COMPANY_ZOOM = 1.12;

/** Middle of the view and the logarithm of its width, so equal steps look like equal amounts of zoom. */
type Vec = [number, number, number];

export interface CameraKey {
  /** When this move starts. */
  t: number;
  /** How long it takes. */
  dur: number;
  /** Where the camera is when it starts (mid-move if the previous move hadn't finished). */
  from: Rect;
  /** Where it's going. */
  to: Rect;
  /** Speed and acceleration carried over from the previous move. */
  speed?: Vec;
  accel?: Vec;
  /** How far it pulls back on the way (in the logarithm of the width). */
  lift?: number;
}

export interface Focusable {
  start: number;
  dur: number;
  bbox: Rect;
  kind: string;
  actionId?: string;
}

const ASPECT = BOARD_W / BOARD_H;

const same = (a: Rect, b: Rect) => Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.w - b.w) < 0.5 && Math.abs(a.h - b.h) < 0.5;

export const unite = (a: Rect, b: Rect): Rect => {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
};

const contains = (outer: Rect, inner: Rect) => inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;

/** The board-shaped view that frames `focus` with some room around it, kept on the board. */
export function frame(focus: Rect): Rect {
  let w = Math.max(focus.w + PAD * 2, (focus.h + PAD * 2) * ASPECT, BOARD_W / MAX_ZOOM);
  w = Math.min(w, BOARD_W);
  const h = w / ASPECT;
  const cx = focus.x + focus.w / 2;
  const cy = focus.y + focus.h / 2;
  const x = Math.min(Math.max(0, cx - w / 2), BOARD_W - w);
  const y = Math.min(Math.max(0, cy - h / 2), BOARD_H - h);
  return { x, y, w, h };
}

const toVec = (r: Rect): Vec => [r.x + r.w / 2, r.y + r.h / 2, Math.log(r.w)];

/** The board-shaped view around a point, kept on the board and within the zoom limit. */
function toRect([cx, cy, z]: Vec): Rect {
  const w = Math.min(BOARD_W, Math.max(BOARD_W / MAX_ZOOM, Math.exp(z)));
  const h = w / ASPECT;
  return { x: Math.min(Math.max(0, cx - w / 2), BOARD_W - w), y: Math.min(Math.max(0, cy - h / 2), BOARD_H - h), w, h };
}

/**
 * The move's position at t: the quintic that starts with the speed and
 * acceleration the camera already has and arrives with neither. Starting from
 * rest it's the same curve as `smooth`.
 */
function along(key: CameraKey, t: number): Vec {
  const T = key.dur;
  const u = clamp01((t - key.t) / T);
  const a = toVec(key.from);
  const b = toVec(key.to);
  const at = (i: 0 | 1 | 2) => {
    const v = (key.speed?.[i] ?? 0) * T;
    const c = (key.accel?.[i] ?? 0) * T * T;
    const D = b[i] - a[i] - v - c / 2;
    const V = -v - c;
    const A = -c;
    return a[i] + u * (v + u * (c / 2 + u * (10 * D - 4 * V + A / 2 + u * (-15 * D + 7 * V - A + u * (6 * D - 3 * V + A / 2)))));
  };
  // A bump that begins and ends as gently as the move itself.
  const bump = (4 * u * (1 - u)) ** 3;
  return [at(0), at(1), at(2) + (key.lift ?? 0) * bump];
}

function viewDuring(key: CameraKey, t: number): Rect {
  if (t >= key.t + key.dur) return key.to;
  return toRect(along(key, t));
}

/** How big a move is: panning counted in view sizes, zooming in doublings. */
function effort(from: Rect, to: Rect): { pan: number; zoom: number } {
  const w = Math.sqrt(from.w * to.w);
  return { pan: Math.hypot((to.x + to.w / 2 - from.x - from.w / 2) / w, (to.y + to.h / 2 - from.y - from.h / 2) / (w / ASPECT)), zoom: Math.abs(Math.log(to.w / from.w)) };
}

function moveTime(from: Rect, to: Rect): number {
  const { pan, zoom } = effort(from, to);
  return Math.min(MOVE_TIME[1], Math.max(MOVE_TIME[0], 0.6 + 0.66 * Math.hypot(1.6 * Math.asinh(pan), 1.2 * zoom)));
}

/** The best path between two close-ups rises a little in between (van Wijk & Nuij, "Smooth and efficient zooming and panning"). */
function liftFor(from: Rect, to: Rect): number {
  const { pan } = effort(from, to);
  const room = Math.log(BOARD_W / Math.max(from.w, to.w));
  return Math.min(room * 0.8, 0.4 * Math.log(1 + pan * pan));
}

/** The next move, taking over from wherever the previous one has got to. */
function moveFrom(prev: CameraKey, t: number, to: Rect): CameraKey {
  const from = viewDuring(prev, t);
  const dur = moveTime(from, to);
  const key: CameraKey = { t, dur, from, to, lift: liftFor(from, to) };
  if (t < prev.t + prev.dur) {
    const h = 1e-3;
    const [p, q, r] = [along(prev, t - h), along(prev, t), along(prev, t + h)];
    key.speed = [0, 1, 2].map((i) => (r[i] - p[i]) / (2 * h)) as Vec;
    key.accel = [0, 1, 2].map((i) => (r[i] - 2 * q[i] + p[i]) / (h * h)) as Vec;
  }
  return key;
}

const overlapArea = (a: Rect, b: Rect) => {
  const w = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const h = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return w * h;
};

/**
 * Plans the camera for one board. `contentEnd` is when its last line ends;
 * `final: false` means more of the board is still being written.
 */
export function planCamera(elements: Focusable[], start: number, contentEnd: number, opts: { final?: boolean } = {}): CameraKey[] {
  const final = opts.final ?? true;
  const els = elements.filter((e) => e.kind !== "title" && e.bbox.w > 0 && e.bbox.h > 0).sort((p, q) => p.start - q.start);

  // Group nearby drawings that start close together into beats, but NEVER merge
  // separate objects on opposite ends of the board into one giant static wide shot!
  const beats: { t0: number; t1: number; rect: Rect; actionId?: string }[] = [];
  for (const e of els) {
    const last = beats[beats.length - 1];
    const sameAction = !!e.actionId && e.actionId === last?.actionId;
    const merged = last ? unite(last.rect, e.bbox) : e.bbox;
    const compactEnough = sameAction || (merged.w <= BOARD_W * 0.68 && merged.h <= BOARD_H * 0.72);
    if (last && e.start - last.t0 <= BEAT && compactEnough) {
      last.rect = merged;
      last.t1 = Math.max(last.t1, e.start + e.dur);
    } else {
      beats.push({ t0: e.start, t1: e.start + e.dur, rect: e.bbox, actionId: e.actionId });
    }
  }

  // Let the board's title be written in full view before the camera moves in.
  const title = elements.find((e) => e.kind === "title");
  const earliest = title ? title.start + title.dur * 0.85 : start;
  const targets: { t: number; to: Rect }[] = [];
  let view = FULL_VIEW;
  const moveTo = (t: number, to: Rect) => {
    if (same(to, view)) return;
    const prev = targets[targets.length - 1];
    targets.push({ t: Math.max(t, prev ? prev.t : start, earliest), to });
    view = to;
  };

  // A chart or a table is one thing to look at, however many pieces it's drawn in.
  const wholes = new Map<string, { start: number; bbox: Rect }>();
  for (const e of els) {
    if (!e.actionId) continue;
    const known = wholes.get(e.actionId);
    wholes.set(e.actionId, known ? { start: known.start, bbox: unite(known.bbox, e.bbox) } : { start: e.start, bbox: e.bbox });
  }

  beats.forEach((beat, i) => {
    // What must not be cut in half: the pieces of what's being drawn, and everything else as a whole.
    const others = [...els.filter((e) => !e.actionId || e.actionId === beat.actionId), ...[...wholes].filter(([id]) => id !== beat.actionId).map(([, whole]) => whole)]
      .filter((o) => o.start <= beat.t0 + 1.2 && o.bbox.w >= 40 && o.bbox.h >= 24)
      // Nothing should touch the edge of the picture either.
      .map((o) => ({ start: o.start, bbox: { x: Math.max(0, o.bbox.x - 10), y: Math.max(0, o.bbox.y - 10), w: Math.min(BOARD_W, o.bbox.w + 20), h: Math.min(BOARD_H, o.bbox.h + 20) } }));
    // Something new is usually about what came just before it: keep that in the picture
    // too, as long as it's still a closer view than the whole board.
    let focusRect = beat.rect;
    for (const other of els.filter((e) => e.start < beat.t0 && e.start > beat.t0 - COMPANY).reverse()) {
      const wider = unite(focusRect, other.bbox);
      if (BOARD_W / frame(wider).w >= COMPANY_ZOOM) focusRect = wider;
    }
    // Context-aware anti-half-crop framing: if framing this beat awkwardly slices
    // any visible labeled box, note, equation, or hero element in half, widen to keep it intact!
    let target = frame(focusRect);
    for (const other of others) {
      const area = other.bbox.w * other.bbox.h;
      const frac = overlapArea(target, other.bbox) / Math.max(1, area);
      if (frac > 0.14 && frac < 0.9) {
        focusRect = unite(focusRect, other.bbox);
        target = frame(focusRect);
      }
    }
    // Second pass: push tiny edge-grazing slivers (0.5%..14%) cleanly off-frame via gentle pan or slight crop!
    const minW = BOARD_W / MAX_ZOOM;
    for (const other of others) {
      const area = other.bbox.w * other.bbox.h;
      const frac = overlapArea(target, other.bbox) / Math.max(1, area);
      if (frac > 0.005 && frac <= 0.14) {
        const rightEdge = target.x + target.w;
        if (other.bbox.x >= target.x + target.w * 0.65 && other.bbox.x < rightEdge) {
          const desiredRight = other.bbox.x - 10;
          const nx = Math.max(0, desiredRight - target.w);
          if (nx <= focusRect.x - 16 && nx + target.w >= focusRect.x + focusRect.w + 16 && nx + target.w <= desiredRight + 1) {
            target = { ...target, x: nx };
          } else {
            const nw = desiredRight - target.x;
            const nh = nw / ASPECT;
            if (nw >= minW && nw >= focusRect.x + focusRect.w - target.x + 18 && nh >= focusRect.h + 32) {
              const ny = Math.min(Math.max(0, focusRect.y + focusRect.h / 2 - nh / 2), BOARD_H - nh);
              target = { x: target.x, y: ny, w: nw, h: nh };
            }
          }
        } else if (other.bbox.x + other.bbox.w <= target.x + target.w * 0.35 && other.bbox.x + other.bbox.w > target.x) {
          const desiredLeft = other.bbox.x + other.bbox.w + 10;
          const nx = Math.min(BOARD_W - target.w, desiredLeft);
          if (nx <= focusRect.x - 16 && nx + target.w >= focusRect.x + focusRect.w + 16 && nx >= desiredLeft - 1) {
            target = { ...target, x: nx };
          } else {
            const nw = target.x + target.w - desiredLeft;
            const nh = nw / ASPECT;
            if (nw >= minW && desiredLeft <= focusRect.x - 18 && nh >= focusRect.h + 32) {
              const ny = Math.min(Math.max(0, focusRect.y + focusRect.h / 2 - nh / 2), BOARD_H - nh);
              target = { x: desiredLeft, y: ny, w: nw, h: nh };
            }
          }
        }
      }
    }
    // What couldn't be kept out of the picture cleanly is taken in whole.
    for (const other of others) {
      const frac = overlapArea(target, other.bbox) / Math.max(1, other.bbox.w * other.bbox.h);
      if (frac > 0.012 && frac < 0.9) {
        focusRect = unite(focusRect, other.bbox);
        target = frame(focusRect);
      }
    }
    const zoom = BOARD_W / target.w;
    const zoomedIn = !same(view, FULL_VIEW);
    if (zoom < MIN_ZOOM) moveTo(beat.t0 - LEAD * moveTime(view, FULL_VIEW), FULL_VIEW);
    // Already in view with a little margin: hold still rather than nudging the camera.
    else if (!(zoomedIn && contains(view, { x: focusRect.x - 24, y: focusRect.y - 24, w: focusRect.w + 48, h: focusRect.h + 48 }))) moveTo(beat.t0 - LEAD * moveTime(view, target), target);
    const next = beats[i + 1]?.t0 ?? (final ? contentEnd : null);
    if (next !== null && next - beat.t1 > DRIFT + LEAD + MOVE_TIME[0]) moveTo(beat.t1 + DRIFT, FULL_VIEW);
  });
  // Step back to the whole board as the last line finishes, so the learner sees
  // the complete board for a moment before it's erased (but give the last
  // drawing a moment in focus first).
  if (final) {
    const lastStart = beats.length ? beats[beats.length - 1].t0 : start;
    const back = moveTime(view, FULL_VIEW);
    // ...in time for the eraser, which starts just after the last line.
    moveTo(Math.min(Math.max(lastStart + 0.8, contentEnd - back - 0.4), contentEnd - back * 0.9), FULL_VIEW);
  }

  const keys: CameraKey[] = [{ t: start, dur: 0, from: FULL_VIEW, to: FULL_VIEW }];
  for (const target of targets) keys.push(moveFrom(keys[keys.length - 1], target.t, target.to));
  return keys;
}

/**
 * Where the camera looks at time t. When holding on a zoomed-in beat, adds a
 * silky micro-Ken-Burns breath (zero jumps at keyframe boundaries, strictly inside
 * board edges and <= MAX_ZOOM) so the frame feels alive like a directed video.
 * When `impacts` contains a collision/shake timestamp within 0.44s of `t`, adds
 * a crisp damped micro camera-shake strictly clamped inside board bounds.
 */
export function cameraAt(
  keys: readonly CameraKey[],
  t: number,
  /** `track`: a moving element to lean towards, and how strongly (0..1, fading in and out with its motion). */
  opts?: { still?: boolean; impacts?: readonly number[]; track?: readonly [x: number, y: number, weight?: number] },
): Rect {
  if (!keys.length || t <= keys[0].t) return keys[0]?.from ?? FULL_VIEW;
  let lo = 0;
  let hi = keys.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (keys[mid].t <= t) lo = mid;
    else hi = mid - 1;
  }
  const key = keys[lo];
  let view = viewDuring(key, t);
  if (opts?.still) return view;
  const elapsed = t - key.t;
  // Smooth micro-push during zoomed-in holds; starts and ends at 0 so transitions are seamless.
  if (elapsed > key.dur && key.to.w < BOARD_W - 10) {
    const next = keys[lo + 1];
    const holdDur = next ? Math.max(0.2, next.t - (key.t + key.dur)) : 6;
    if (holdDur >= 0.8) {
      const holdFrac = clamp01((elapsed - key.dur) / holdDur);
      const env = 0.5 - 0.5 * Math.cos(2 * Math.PI * holdFrac);
      const minW = BOARD_W / MAX_ZOOM;
      const targetW = Math.max(minW, view.w * (1 - 0.048 * env));
      const targetH = targetW / ASPECT;
      const cx = view.x + view.w / 2;
      const cy = view.y + view.h / 2;
      const x = Math.min(Math.max(0, cx - targetW / 2), BOARD_W - targetW);
      const y = Math.min(Math.max(0, cy - targetH / 2), BOARD_H - targetH);
      view = { x, y, w: targetW, h: targetH };
    }
  }
  // Subtle cinematographer pan bias toward actively moving actors (launch, collide, move, attract, repel) when zoomed in.
  if (opts?.track && view.w < BOARD_W - 20) {
    const [tx, ty, weight = 1] = opts.track;
    const cx = view.x + view.w / 2;
    const cy = view.y + view.h / 2;
    const ncx = cx + (tx - cx) * 0.16 * weight;
    const ncy = cy + (ty - cy) * 0.16 * weight;
    view = {
      x: Math.min(Math.max(0, ncx - view.w / 2), BOARD_W - view.w),
      y: Math.min(Math.max(0, ncy - view.h / 2), BOARD_H - view.h),
      w: view.w,
      h: view.h,
    };
  }
  // Damped micro camera-shake on collisions / dramatic shakes, strictly inside bounds!
  if (opts?.impacts?.length) {
    let sx = 0;
    let sy = 0;
    let active = 0;
    for (const imp of opts.impacts) {
      const dt = t - imp;
      if (dt > 0 && dt < 0.44) {
        const decay = Math.exp(-7.5 * dt);
        const env = Math.sin(Math.PI * (dt / 0.44));
        sx += 10 * decay * Math.sin(48 * dt);
        sy += 6.5 * decay * Math.sin(41 * dt + 0.4) * Math.min(1, dt / 0.03);
        active = Math.max(active, env);
      }
    }
    if (active > 0) {
      const minW = BOARD_W / MAX_ZOOM;
      // Give FULL_VIEW a 1.6% punch-in during the 0.44s shake so there's safe pan margin inside board bounds.
      const w = Math.max(minW, Math.min(view.w, BOARD_W * (1 - 0.016 * active)));
      const h = w / ASPECT;
      const cx = view.x + view.w / 2 + sx;
      const cy = view.y + view.h / 2 + sy;
      const x = Math.min(Math.max(0, cx - w / 2), BOARD_W - w);
      const y = Math.min(Math.max(0, cy - h / 2), BOARD_H - h);
      view = { x, y, w, h };
    }
  }
  return view;
}
