import type { MotionKind } from "@/lib/lesson/schema";
import { clamp01, easeInOutCubic, easeOutBack, easeOutCubic, easeOutQuint, squashStretch } from "./anim";

/**
 * Demonstrations & choreographic physics: elements orbit, spin, swing, glide,
 * vibrate, bounce, collide with shockwave recoil, spiral inward, launch with
 * squash-and-stretch anticipation, morph into another element, or fade out.
 * Everything is a pure function of time, so seeking and replay are exact.
 */

type Pt = [number, number];
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MotionSpec {
  type: MotionKind;
  /** Element ids that move. */
  targets: string[];
  /** Orbit or spiral centre (board coordinates). */
  center?: Pt;
  /** Vertical squash of the orbit (an ellipse reads as a tilted circle). */
  ky?: number;
  /** The orbit's radius, when it differs from the element's starting distance (pulled in to fit the board). */
  radius?: number;
  /** Destination element box for `move`, `collide`, `morph`, or optional `launch`. */
  toBox?: Box;
  /** Target id of `to` (used by timeline to trigger reciprocal impact/morph reactions). */
  toId?: string;
  /** Size factor for `grow`. */
  factor?: number;
}

export interface TimedMotion extends MotionSpec {
  /** When the motion begins. */
  start: number;
}

/** Exact seconds after motion start when `collide` hits, `morph` bursts, and `explode_apart` detonates. */
export const COLLIDE_IMPACT_TIME = 0.52;
export const MORPH_BURST_TIME = 0.62;
export const EXPLODE_BURST_TIME = 0.18;

/** Seconds for one orbit, one spin turn, one swing, one bounce, one float, one breath. */
const ORBIT_PERIOD = 6.6;
const SPIN_PERIOD = 3.8;
const SWING_PERIOD = 2.0;
const BOUNCE_PERIOD = 1.15;
const FLOAT_PERIOD = 3.4;
const BREATHE_PERIOD = 2.2;

/** Time that eases in from rest: speeds up over the first second, then constant speed. */
const easedTime = (s: number) => (s < 1 ? (s * s) / 2 : s - 0.5);

const centerOf = (b: Box): Pt => [b.x + b.w / 2, b.y + b.h / 2];

/** Where a ray from `b`'s centre towards `toward` leaves `b`, pushed out by `pad`. */
function edgeToward(b: Box, toward: Pt, pad: number): Pt {
  const [cx, cy] = centerOf(b);
  const dx = toward[0] - cx;
  const dy = toward[1] - cy;
  if (dx === 0 && dy === 0) return [cx, cy];
  const tx = dx !== 0 ? (b.w / 2 + pad) / Math.abs(dx) : Infinity;
  const ty = dy !== 0 ? (b.h / 2 + pad) / Math.abs(dy) : Infinity;
  const t = Math.min(tx, ty, 1);
  return [cx + dx * t, cy + dy * t];
}

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Transient visual FX spawned by choreographic motions (shockwaves, speed lines, sparkle bursts, force arcs, shatter shards, radiant halos). */
export interface MotionEffect {
  type: "collide" | "launch" | "morph" | "attract" | "repel" | "explode" | "glow";
  /** 0..1 progress through the FX window. */
  phase: number;
  /** Board coordinates where the FX is anchored. */
  at: Pt;
  /** Direction angle in radians (used by launch speed lines & force arcs). */
  angle?: number;
}

/** How an element is moved at a moment: `move` applies to all of it, `turn` only to its drawing (captions stay upright). */
export interface MotionFrame {
  move?: string;
  turn?: string;
  opacity?: number;
  effects?: MotionEffect[];
}

/**
 * The SVG transforms for an element with motions at time t (undefined if it
 * isn't moving). With `still`, continuous motions are left out and one-off ones
 * (move, grow, collide, launch, morph, fade_out) are shown at their end state,
 * for reduced motion. `art` is the drawing without its caption: spins and swings
 * pivot on it.
 */
export function motionTransform(motions: readonly TimedMotion[] | undefined, bbox: Box, t: number, still = false, art?: Box): MotionFrame | undefined {
  if (!motions?.length) return undefined;
  const c = centerOf(bbox);
  const drawing = art ?? bbox;
  let dx = 0;
  let dy = 0;
  let rot = 0;
  let pivot: Pt | null = null;
  let scaleX = 1;
  let scaleY = 1;
  let opacity = 1;
  let hasOpacity = false;
  const effects: MotionEffect[] = [];

  for (const m of motions) {
    const s = t - m.start;
    if (s <= 0) continue;
    switch (m.type) {
      case "orbit": {
        if (still || !m.center) break;
        const ky = m.ky ?? 0.55;
        const ox = c[0] - m.center[0];
        const oy = (c[1] - m.center[1]) / ky;
        const R0 = Math.hypot(ox, oy) || 1;
        // Glides onto a ring that was pulled in to fit the board while it starts to travel.
        const R = m.radius ? R0 + (m.radius - R0) * easeInOutCubic(Math.min(1, s / 1.3)) : R0;
        const phase = Math.atan2(oy, ox) - ((2 * Math.PI) / ORBIT_PERIOD) * easedTime(s);
        dx += m.center[0] + R * Math.cos(phase) - c[0];
        dy += m.center[1] + R * ky * Math.sin(phase) - c[1];
        // Subtle 3D perspective: slightly larger when swinging across the front, smaller behind.
        const depth = 1 + 0.075 * Math.sin(phase) * Math.min(1, s / 0.8);
        scaleX *= depth;
        scaleY *= depth;
        break;
      }
      case "spiral_in": {
        if (!m.center) break;
        const ky = m.ky ?? 0.58;
        const ox = c[0] - m.center[0];
        const oy = (c[1] - m.center[1]) / ky;
        const R0 = Math.hypot(ox, oy) || 1;
        const minR = Math.max(46, Math.min(R0 * 0.24, 90));
        if (still) {
          const ang = Math.atan2(oy, ox);
          dx += m.center[0] + minR * Math.cos(ang) - c[0];
          dy += m.center[1] + minR * ky * Math.sin(ang) - c[1];
          scaleX *= 0.72;
          scaleY *= 0.72;
          break;
        }
        // Smooth inward decay over ~3.6s with Kepler-style acceleration as radius shrinks!
        const decay = 1 - Math.exp(-s / 1.55);
        const R = R0 + (minR - R0) * decay;
        const theta = Math.atan2(oy, ox) - (1.85 * s + 0.75 * s * Math.min(2.2, decay * 2.2));
        dx += m.center[0] + R * Math.cos(theta) - c[0];
        dy += m.center[1] + R * ky * Math.sin(theta) - c[1];
        const shrink = 1 - 0.3 * decay;
        const depth = 1 + 0.08 * Math.sin(theta);
        scaleX *= shrink * depth;
        scaleY *= shrink * depth;
        break;
      }
      case "spin":
        if (still) break;
        rot += (360 * easedTime(s)) / SPIN_PERIOD;
        pivot ??= centerOf(drawing);
        break;
      case "swing":
        if (still) break;
        rot += 24 * Math.sin((2 * Math.PI * s) / SWING_PERIOD) * Math.min(1, s / 0.7);
        pivot ??= [drawing.x + drawing.w / 2, drawing.y];
        break;
      case "vibrate":
        if (still) break;
        dx += 4 * Math.sin(2 * Math.PI * 7.8 * s);
        dy += 4 * Math.sin(2 * Math.PI * 6.4 * s + 1.3);
        break;
      case "shake": {
        if (still || s > 1.2) break;
        const decay = Math.exp(-3.8 * s);
        dx += 14 * decay * Math.sin(36 * s);
        dy += 3.5 * decay * Math.cos(28 * s);
        rot += 4.5 * decay * Math.sin(30 * s);
        pivot ??= centerOf(drawing);
        break;
      }
      case "bounce": {
        if (still) break;
        const ramp = Math.min(1, s / 0.35);
        const phase = (s % BOUNCE_PERIOD) / BOUNCE_PERIOD;
        // Parabolic gravity arc (4u(1-u)) with gentle elastic squash-and-stretch on landing.
        const arc = 4 * phase * (1 - phase);
        const height = Math.min(44, Math.max(22, drawing.h * 0.24));
        dy -= height * arc * ramp;
        if (arc < 0.18) {
          const [sx, sy] = squashStretch((1 - arc / 0.18) * 0.1 * ramp);
          scaleX *= sx;
          scaleY *= sy;
        } else if (arc > 0.72) {
          const [sx, sy] = squashStretch(-((arc - 0.72) / 0.28) * 0.045 * ramp);
          scaleX *= sx;
          scaleY *= sy;
        }
        break;
      }
      case "float": {
        if (still) break;
        const ramp = Math.min(1, s / 0.9);
        const w = (2 * Math.PI * s) / FLOAT_PERIOD;
        dy += -8.5 * Math.sin(w) * ramp;
        dx += 3 * Math.sin(w * 0.5 + 0.7) * ramp;
        rot += 2.4 * Math.sin(w * 0.7 + 0.5) * ramp;
        pivot ??= centerOf(drawing);
        break;
      }
      case "breathe": {
        if (still) break;
        const ramp = Math.min(1, s / 0.6);
        const pulse = 1 + 0.095 * Math.sin((2 * Math.PI * s) / BREATHE_PERIOD) * ramp;
        scaleX *= pulse;
        scaleY *= pulse;
        break;
      }
      case "move": {
        if (!m.toBox) break;
        const dest = edgeToward(m.toBox, c, Math.max(bbox.w, bbox.h) / 2 + 8);
        const k = still ? 1 : easeInOutCubic(Math.min(1, s / 1.25));
        dx += (dest[0] - c[0]) * k;
        dy += (dest[1] - c[1]) * k;
        // Gentle buoyant arc + subtle squash-and-stretch mid-glide.
        if (!still && k > 0 && k < 1) {
          const arc = Math.sin(Math.PI * k);
          dy -= arc * 18;
          const [sx, sy] = squashStretch(arc * 0.055);
          scaleX *= sx;
          scaleY *= sy;
        }
        break;
      }
      case "collide": {
        if (!m.toBox) break;
        const hit = edgeToward(m.toBox, c, Math.min(bbox.w, bbox.h) * 0.32);
        const rest = edgeToward(m.toBox, c, Math.max(bbox.w, bbox.h) * 0.52 + 24);
        const vx = hit[0] - c[0];
        const vy = hit[1] - c[1];
        const dist = Math.hypot(vx, vy) || 1;
        const ux = vx / dist;
        const uy = vy / dist;
        if (still) {
          dx += rest[0] - c[0];
          dy += rest[1] - c[1];
          break;
        }
        if (s < 0.22) {
          // Anticipation pullback + wind-up compression!
          const u = easeOutCubic(s / 0.22);
          dx -= ux * 30 * u;
          dy -= uy * 30 * u;
          const [sx, sy] = squashStretch(-0.11 * u);
          scaleX *= sx;
          scaleY *= sy;
        } else if (s < COLLIDE_IMPACT_TIME) {
          // High-speed lunge into impact with kinetic stretch!
          const u = (s - 0.22) / (COLLIDE_IMPACT_TIME - 0.22);
          const accel = u * u;
          const startX = -ux * 30;
          const startY = -uy * 30;
          dx += startX + (vx - startX) * accel;
          dy += startY + (vy - startY) * accel;
          const [sx, sy] = squashStretch(0.14 * Math.sin(Math.PI * u));
          scaleX *= sx;
          scaleY *= sy;
        } else {
          // Impact slam squash -> elastic rebound back to rest!
          const dt = s - COLLIDE_IMPACT_TIME;
          const rebound = easeOutQuint(clamp01(dt / 0.65));
          dx += vx + (rest[0] - hit[0]) * rebound;
          dy += vy + (rest[1] - hit[1]) * rebound;
          if (dt < 0.34) {
            const impactSquash = Math.exp(-9 * dt) * Math.cos(24 * dt) * 0.22;
            const [sx, sy] = squashStretch(-impactSquash);
            scaleX *= sx;
            scaleY *= sy;
          }
          if (dt < 0.72) {
            const contactPt: Pt = [
              (hit[0] + centerOf(m.toBox)[0]) * 0.5,
              (hit[1] + centerOf(m.toBox)[1]) * 0.5,
            ];
            effects.push({ type: "collide", phase: clamp01(dt / 0.72), at: contactPt });
          }
        }
        break;
      }
      case "launch": {
        const dest: Pt = m.toBox
          ? edgeToward(m.toBox, c, Math.max(bbox.w, bbox.h) / 2 + 10)
          : [c[0], Math.max(155, c[1] - Math.min(185, Math.max(90, c[1] - 155)))];
        const vx = dest[0] - c[0];
        const vy = dest[1] - c[1];
        const angle = Math.atan2(vy, vx);
        if (still) {
          dx += vx;
          dy += vy;
          break;
        }
        if (s < 0.24) {
          // Anticipation crouch squash right before blastoff!
          const u = easeOutCubic(s / 0.24);
          dy += 12 * u;
          const [sx, sy] = squashStretch(0.16 * u);
          scaleX *= sx;
          scaleY *= sy;
        } else if (s < 0.94) {
          // Explosive rocket acceleration with stretch + speed lines FX!
          const u = clamp01((s - 0.24) / 0.7);
          const k = easeOutQuint(u);
          dx += vx * k;
          dy += 12 * (1 - k) + vy * k - Math.sin(Math.PI * k) * (m.toBox ? 28 : 0);
          const stretch = Math.sin(Math.PI * Math.min(1, u * 1.15));
          const [sx, sy] = squashStretch(-0.14 * stretch);
          scaleX *= sx;
          scaleY *= sy;
          effects.push({
            type: "launch",
            phase: u,
            at: [c[0] + vx * k, c[1] + vy * k],
            angle,
          });
        } else {
          // Elastic settle + subtle hover at destination
          const dt = s - 0.94;
          dx += vx;
          dy += vy + (m.toBox ? 0 : -5 * Math.sin(dt * 2.4) * Math.min(1, dt / 0.5));
          if (dt < 0.35) {
            const [sx, sy] = squashStretch(0.08 * Math.exp(-8 * dt) * Math.cos(18 * dt));
            scaleX *= sx;
            scaleY *= sy;
          }
        }
        break;
      }
      case "morph": {
        if (!m.toBox) break;
        const tc = centerOf(m.toBox);
        if (still) {
          opacity = 0;
          hasOpacity = true;
          break;
        }
        const dur = 0.72;
        if (s < dur) {
          const u = clamp01(s / dur);
          const k = easeInOutCubic(u);
          dx += (tc[0] - c[0]) * k;
          dy += (tc[1] - c[1]) * k - Math.sin(Math.PI * k) * 34;
          const sc = 1 - 0.74 * k;
          scaleX *= sc;
          scaleY *= sc;
          rot += 32 * k;
          pivot ??= centerOf(drawing);
          opacity *= 1 - clamp01((u - 0.25) / 0.75);
          hasOpacity = true;
        } else {
          opacity = 0;
          hasOpacity = true;
        }
        if (s >= 0.45 && s < 1.15) {
          effects.push({ type: "morph", phase: clamp01((s - 0.45) / 0.7), at: tc });
        }
        break;
      }
      case "fade_out": {
        const dur = 0.68;
        const u = still ? 1 : clamp01(s / dur);
        const k = easeOutCubic(u);
        opacity *= 1 - k;
        hasOpacity = true;
        if (!still) {
          dy -= 16 * k;
          const sc = 1 - 0.14 * k;
          scaleX *= sc;
          scaleY *= sc;
        }
        break;
      }
      case "grow": {
        const k = still ? 1 : easeOutBack(Math.min(1, s / 1.1));
        const sc = 1 + ((m.factor ?? 1.6) - 1) * k;
        scaleX *= sc;
        scaleY *= sc;
        break;
      }
      case "attract": {
        if (!m.toBox) break;
        const dest = edgeToward(m.toBox, c, Math.max(bbox.w, bbox.h) * 0.45 + 10);
        const vx = dest[0] - c[0];
        const vy = dest[1] - c[1];
        const ang = Math.atan2(vy, vx);
        if (still) {
          dx += vx;
          dy += vy;
          break;
        }
        const dur = 1.05;
        if (s < dur) {
          // Magnetic pull: starts slow, accelerates sharply as inverse-square attraction strengthens!
          const u = clamp01(s / dur);
          const pull = u < 0.72 ? (u / 0.72) ** 2.4 * 0.92 : 0.92 + 0.08 * easeOutBack((u - 0.72) / 0.28);
          dx += vx * pull;
          dy += vy * pull;
          const stretch = Math.sin(Math.PI * Math.min(1, u * 1.1)) * 0.1;
          const [sx, sy] = squashStretch(stretch);
          scaleX *= sx;
          scaleY *= sy;
          effects.push({
            type: "attract",
            phase: u,
            at: [c[0] + vx * pull, c[1] + vy * pull],
            angle: ang,
          });
        } else {
          dx += vx;
          dy += vy;
          const dt = s - dur;
          if (dt < 0.35) {
            const [sx, sy] = squashStretch(-0.08 * Math.exp(-8 * dt) * Math.cos(20 * dt));
            scaleX *= sx;
            scaleY *= sy;
          }
        }
        break;
      }
      case "repel": {
        if (!m.toBox) break;
        const tc = centerOf(m.toBox);
        let ux = c[0] - tc[0];
        let uy = c[1] - tc[1];
        const d = Math.hypot(ux, uy) || 1;
        ux /= d;
        uy /= d;
        // Clamp repel distance so element stays gracefully inside the 1600x900 board!
        const rawPush = Math.min(180, Math.max(90, 260 - d * 0.25));
        const tx = Math.min(1520 - bbox.w / 2, Math.max(80 + bbox.w / 2, c[0] + ux * rawPush)) - c[0];
        const ty = Math.min(840 - bbox.h / 2, Math.max(155 + bbox.h / 2, c[1] + uy * rawPush)) - c[1];
        const ang = Math.atan2(ty, tx);
        if (still) {
          dx += tx;
          dy += ty;
          break;
        }
        const dur = 0.85;
        const u = clamp01(s / dur);
        const k = easeOutQuint(u);
        dx += tx * k;
        dy += ty * k;
        if (u < 0.9) {
          const [sx, sy] = squashStretch(0.14 * Math.sin(Math.PI * u));
          scaleX *= sx;
          scaleY *= sy;
          effects.push({ type: "repel", phase: u, at: [(c[0] + tc[0]) * 0.5, (c[1] + tc[1]) * 0.5], angle: ang });
        }
        break;
      }
      case "zoom_pop": {
        if (still) break;
        const dur = 1.9;
        if (s < dur) {
          const u = s / dur;
          const env = u < 0.25 ? easeOutBack(u / 0.25) : u < 0.72 ? 1 : 1 - easeInOutCubic((u - 0.72) / 0.28);
          const sc = 1 + 0.26 * Math.max(0, env);
          scaleX *= sc;
          scaleY *= sc;
        }
        break;
      }
      case "wave_ride": {
        if (still) break;
        const ramp = Math.min(1, s / 0.65);
        const w = s * 2.5;
        dx += Math.sin(w * 0.5) * 26 * ramp;
        dy += Math.sin(w) * 16 * ramp;
        rot += Math.cos(w) * 9.5 * ramp;
        pivot ??= centerOf(drawing);
        break;
      }
      case "explode_apart": {
        if (still) {
          opacity *= 0.22;
          hasOpacity = true;
          break;
        }
        if (s < EXPLODE_BURST_TIME) {
          // Dramatic anticipation inward pinch right before shattering!
          const u = easeOutCubic(s / EXPLODE_BURST_TIME);
          const sc = 1 - 0.16 * u;
          scaleX *= sc;
          scaleY *= sc;
        } else {
          const dt = s - EXPLODE_BURST_TIME;
          const burstDur = 0.78;
          const u = clamp01(dt / burstDur);
          const sc = 0.84 + 0.56 * easeOutCubic(Math.min(1, u * 1.6));
          scaleX *= sc;
          scaleY *= sc;
          opacity *= Math.max(0, 1 - easeOutCubic(Math.min(1, u * 1.45)));
          hasOpacity = true;
          if (u < 1) {
            effects.push({ type: "explode", phase: u, at: c });
          }
        }
        break;
      }
      case "flip_card": {
        if (still) break;
        const dur = 0.88;
        if (s < dur) {
          const u = easeInOutCubic(clamp01(s / dur));
          // 3D horizontal card-flip squash along X with buoyant mid-air lift!
          const cos = Math.abs(Math.cos(Math.PI * u));
          scaleX *= Math.max(0.04, cos);
          scaleY *= 1 + 0.06 * Math.sin(Math.PI * u);
          dy -= 14 * Math.sin(Math.PI * u);
          if (u > 0.32 && u < 0.72) {
            effects.push({ type: "glow", phase: clamp01((u - 0.32) / 0.4), at: c });
          }
        }
        break;
      }
      case "pulse_glow": {
        if (still) break;
        const ramp = Math.min(1, s / 0.55);
        const pulse = 1 + 0.055 * Math.sin(s * 3.4) * ramp;
        scaleX *= pulse;
        scaleY *= pulse;
        effects.push({ type: "glow", phase: (s * 0.55) % 1, at: c });
        break;
      }
    }
  }

  const move: string[] = [];
  if (dx || dy) move.push(`translate(${r1(dx)} ${r1(dy)})`);
  if (Math.abs(scaleX - 1) > 1e-4 || Math.abs(scaleY - 1) > 1e-4) {
    const sx = Math.round(scaleX * 1000) / 1000;
    const sy = Math.round(scaleY * 1000) / 1000;
    const sc = sx === sy ? `scale(${sx})` : `scale(${sx} ${sy})`;
    move.push(`translate(${r1(c[0])} ${r1(c[1])}) ${sc} translate(${r1(-c[0])} ${r1(-c[1])})`);
  }
  const turn = rot && pivot ? `rotate(${r1(rot)} ${r1(pivot[0])} ${r1(pivot[1])})` : undefined;
  const outOpacity = hasOpacity ? Math.max(0, Math.min(1, opacity)) : undefined;
  if (!move.length && !turn && outOpacity === undefined && !effects.length) return undefined;
  return {
    move: move.length ? move.join(" ") : undefined,
    turn,
    opacity: outOpacity,
    effects: effects.length ? effects : undefined,
  };
}

/** Continuous motions keep an element moving for the rest of its board. */
export const isContinuous = (type: MotionKind) =>
  type === "orbit" ||
  type === "spiral_in" ||
  type === "spin" ||
  type === "swing" ||
  type === "vibrate" ||
  type === "bounce" ||
  type === "float" ||
  type === "breathe" ||
  type === "wave_ride" ||
  type === "pulse_glow";
