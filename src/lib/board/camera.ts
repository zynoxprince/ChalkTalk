import { easeInOutQuint, clamp01 } from "./anim";
import { BOARD_H, BOARD_W } from "./constants";
import type { Rect } from "./layout";

/**
 * A gentle virtual camera, like an editor following the teacher's pen: it eases
 * in towards whatever is being drawn, holds with a subtle Ken Burns breathing
 * drift while focused, drifts back out to show the whole board when the narration
 * pauses its drawing, and always shows the whole board before it's erased.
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
/** How long a camera move takes. */
export const MOVE_TIME = 0.82;
/** Start moving a little before the drawing starts, so the camera arrives as the pen lands. */
const LEAD = 0.48;
/** Drawings that start this close together are framed together (unless they sit far apart). */
const BEAT = 1.45;
/** After this long without new drawing, pull back to show the whole board. */
const DRIFT = 3.0;

export interface CameraKey {
  /** When this move starts. */
  t: number;
  /** Where the camera is when it starts (mid-move if the previous move hadn't finished). */
  from: Rect;
  /** Where it's going. */
  to: Rect;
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

const lerpRect = (a: Rect, b: Rect, k: number): Rect => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, w: a.w + (b.w - a.w) * k, h: a.h + (b.h - a.h) * k });

function viewDuring(key: CameraKey, t: number): Rect {
  return lerpRect(key.from, key.to, easeInOutQuint(clamp01((t - key.t) / MOVE_TIME)));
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

  beats.forEach((beat, i) => {
    // Context-aware anti-half-crop framing: if framing this beat awkwardly slices
    // any visible labeled box, note, equation, or hero element in half, widen to keep it intact!
    let focusRect = beat.rect;
    let target = frame(focusRect);
    for (const other of els) {
      if (other.start > beat.t0 + 1.2 || other.bbox.w < 130 || other.bbox.h < 64) continue;
      const area = other.bbox.w * other.bbox.h;
      const frac = overlapArea(target, other.bbox) / Math.max(1, area);
      if (frac > 0.14 && frac < 0.9) {
        focusRect = unite(focusRect, other.bbox);
        target = frame(focusRect);
      }
    }
    // Second pass: push tiny edge-grazing slivers (0.5%..14%) cleanly off-frame via gentle pan or slight crop!
    const minW = BOARD_W / MAX_ZOOM;
    for (const other of els) {
      if (other.start > beat.t0 + 1.2 || other.bbox.w < 100 || other.bbox.h < 60) continue;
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
    const zoom = BOARD_W / target.w;
    const zoomedIn = !same(view, FULL_VIEW);
    if (zoom < MIN_ZOOM) moveTo(beat.t0 - LEAD, FULL_VIEW);
    // Already in view with a little margin: hold still rather than nudging the camera.
    else if (!(zoomedIn && contains(view, { x: focusRect.x - 24, y: focusRect.y - 24, w: focusRect.w + 48, h: focusRect.h + 48 }))) moveTo(beat.t0 - LEAD, target);
    const next = beats[i + 1]?.t0 ?? (final ? contentEnd : null);
    if (next !== null && next - beat.t1 > DRIFT + LEAD + MOVE_TIME) moveTo(beat.t1 + DRIFT, FULL_VIEW);
  });
  // Step back to the whole board as the last line finishes, so the learner sees
  // the complete board for a moment before it's erased (but give the last
  // drawing a moment in focus first).
  if (final) {
    const lastStart = beats.length ? beats[beats.length - 1].t0 : start;
    moveTo(Math.max(lastStart + 0.8, contentEnd - MOVE_TIME - 0.6), FULL_VIEW);
  }

  const keys: CameraKey[] = [{ t: start, from: FULL_VIEW, to: FULL_VIEW }];
  for (const target of targets) {
    const prev = keys[keys.length - 1];
    keys.push({ t: target.t, from: viewDuring(prev, target.t), to: target.to });
  }
  return keys;
}

/**
 * Where the camera looks at time t. When holding on a zoomed-in beat, adds a
 * silky micro-Ken-Burns breath (zero jumps at keyframe boundaries, strictly inside
 * board edges and <= MAX_ZOOM) so the frame feels alive like a directed video.
 * When `impacts` contains a collision/shake timestamp within 0.44s of `t`, adds
 * a crisp damped micro camera-shake strictly clamped inside board bounds.
 */
export function cameraAt(keys: readonly CameraKey[], t: number, opts?: { still?: boolean; impacts?: readonly number[]; track?: [number, number] }): Rect {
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
  if (elapsed > MOVE_TIME && key.to.w < BOARD_W - 10) {
    const next = keys[lo + 1];
    const holdDur = next ? Math.max(0.2, next.t - (key.t + MOVE_TIME)) : 4;
    if (holdDur >= 0.4) {
      const holdFrac = clamp01((elapsed - MOVE_TIME) / holdDur);
      const env = Math.sin(Math.PI * holdFrac);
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
    const [tx, ty] = opts.track;
    const cx = view.x + view.w / 2;
    const cy = view.y + view.h / 2;
    const ncx = cx + (tx - cx) * 0.16;
    const ncy = cy + (ty - cy) * 0.16;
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
        sy += 6.5 * decay * Math.cos(41 * dt);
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
