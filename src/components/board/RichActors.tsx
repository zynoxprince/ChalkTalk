"use client";

import { clamp01, easeOutCubic, springOut } from "@/lib/board/anim";
import type { ThemePalette } from "@/lib/board/themes";
import { EXTRA_RICH_ALIASES, renderExtraActor } from "./RichActorsExtra";
import { LIFE_ALIASES, renderLifeActor } from "./RichActorsLife";
import { NATURE_ALIASES, renderNature } from "./RichActorsNature";
import { renderThing, THING_ALIASES } from "./RichActorsThings";

/**
 * Kurzgesagt-inspired, multi-layered living vector actors rendered in pure
 * zero-filter SVG (60 fps safe, 100% deterministic function of `lp` and `age`).
 *
 * Each actor draws in a normalized 0..100 coordinate box centered at (50, 50)
 * and maps cleanly into the exact bbox of an `icon` element, upgrading top
 * educational icons automatically for both live AI lessons and saved samples.
 */

const RICH_ALIASES: Record<string, string> = {
  sun: "sun",
  earth: "earth",
  globe: "earth",
  orbit: "blackhole",
  atom: "atom",
  dna: "dna",
  heart: "heart",
  "heart-pulse": "heart",
  activity: "heart",
  brain: "brain",
  rocket: "rocket",
  leaf: "leaf",
  cpu: "cpu",
  microchip: "cpu",
  "flask-conical": "flask",
  cloud: "cloud",
  "cloud-rain": "cloud-rain",
  "cloud-lightning": "cloud-lightning",
  battery: "battery",
  "battery-charging": "battery",
  zap: "zap",
  cog: "cog",
  settings: "cog",
  lightbulb: "lightbulb",
  coins: "coins",
  shield: "shield",
  "shield-check": "shield",
  satellite: "satellite",
  moon: "moon",
  flame: "flame",
};

export function hasRichActor(iconName: string | undefined): boolean {
  return !!iconName && (iconName in RICH_ALIASES || iconName in EXTRA_RICH_ALIASES || iconName in LIFE_ALIASES || iconName in THING_ALIASES || iconName in NATURE_ALIASES);
}

/** Staggered smooth entrance scale for sub-layers (0 -> 1). */
function stage(lp: number, start: number, end: number): number {
  if (lp <= start) return 0;
  if (lp >= end) return 1;
  return springOut(clamp01((lp - start) / (end - start)));
}

function fade(lp: number, start: number, end: number): number {
  return easeOutCubic(clamp01((lp - start) / Math.max(0.01, end - start)));
}

export interface RichActorProps {
  name: string;
  x: number;
  y: number;
  size: number;
  color: string;
  lp: number;
  age: number;
  still: boolean;
  palette: ThemePalette;
  uid: string;
}

export function RichActor({ name, x, y, size, color, lp, age, still, palette, uid }: RichActorProps) {
  const actor = RICH_ALIASES[name] ?? EXTRA_RICH_ALIASES[name] ?? LIFE_ALIASES[name] ?? THING_ALIASES[name] ?? NATURE_ALIASES[name];
  if (!actor || lp <= 0) return null;
  const t = still ? 0 : Math.max(0, age + lp * 0.4);
  const dark = palette.dark;
  const s = size / 100;
  const id = `ra_${uid.replace(/[^a-zA-Z0-9_]/g, "_")}`;

  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(4)})`}>
      {name in RICH_ALIASES
        ? renderActor(actor, { color, lp, t, dark, id, still })
        : name in LIFE_ALIASES
          ? renderLifeActor(actor, { lp, t, dark })
          : name in THING_ALIASES
            ? renderThing(actor, { lp, t, dark })
            : name in NATURE_ALIASES
              ? renderNature(actor, { lp, t, dark })
              : renderExtraActor(actor, { color, lp, t, dark, id, still })}
    </g>
  );
}

interface Ctx {
  color: string;
  lp: number;
  t: number;
  dark: boolean;
  id: string;
  still: boolean;
}

function renderActor(actor: string, ctx: Ctx) {
  const { color, lp, t, dark, id } = ctx;
  const outline = dark ? "#f8fafc" : "#1e293b";

  switch (actor) {
    case "sun": {
      const sCore = stage(lp, 0, 0.55);
      const sRays = fade(lp, 0.3, 0.85);
      const rot1 = (t * 14) % 360;
      const rot2 = (-t * 9) % 360;
      const pulse = 1 + 0.045 * Math.sin(t * 3.1);
      const innerPulse = 1 + 0.07 * Math.sin(t * 4.7 + 1);
      return (
        <g>
          <defs>
            <radialGradient id={`${id}_g`} cx="38%" cy="34%" r="65%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="48%" stopColor="#fb923c" />
              <stop offset="100%" stopColor="#ea580c" />
            </radialGradient>
          </defs>
          {/* Soft atmospheric glow rings */}
          <circle cx={50} cy={50} r={46 * pulse * sCore} fill="#fb923c" opacity={dark ? 0.18 : 0.11} />
          <circle cx={50} cy={50} r={37 * pulse * sCore} fill="#facc15" opacity={dark ? 0.24 : 0.16} />
          {/* Secondary counter-rotating scalloped corona */}
          <g opacity={sRays * 0.72} transform={`rotate(${rot2.toFixed(1)} 50 50)`}>
            {Array.from({ length: 12 }, (_, i) => {
              const a = (i * Math.PI) / 6;
              const len = 39 + 5 * Math.sin(t * 3.8 + i * 1.4);
              return (
                <line
                  key={i}
                  x1={(50 + 30 * Math.cos(a)).toFixed(1)}
                  y1={(50 + 30 * Math.sin(a)).toFixed(1)}
                  x2={(50 + len * Math.cos(a)).toFixed(1)}
                  y2={(50 + len * Math.sin(a)).toFixed(1)}
                  stroke="#fb923c"
                  strokeWidth={3.2}
                  strokeLinecap="round"
                />
              );
            })}
          </g>
          {/* Primary blazing triangular flare rays */}
          <g opacity={sRays} transform={`rotate(${rot1.toFixed(1)} 50 50)`}>
            {Array.from({ length: 8 }, (_, i) => {
              const deg = i * 45;
              const tip = 47 + 3.2 * Math.sin(t * 4.5 + i);
              return (
                <polygon
                  key={i}
                  points={`50,${(50 - tip).toFixed(1)} 45.2,21 54.8,21`}
                  fill={i % 2 === 0 ? "#facc15" : "#fb923c"}
                  transform={`rotate(${deg} 50 50)`}
                />
              );
            })}
          </g>
          {/* Solar core with granulation & prominence loops */}
          <g transform={`translate(50 50) scale(${sCore.toFixed(3)}) translate(-50 -50)`}>
            <circle cx={50} cy={50} r={27} fill={`url(#${id}_g)`} stroke="#c2410c" strokeWidth={2.2} />
            {/* Animated boiling plasma spots */}
            <circle cx={40 + Math.sin(t * 1.7) * 2.5} cy={41 + Math.cos(t * 1.5) * 2} r={5.5 * innerPulse} fill="#fef9c3" opacity={0.62} />
            <circle cx={60 + Math.cos(t * 1.9) * 2} cy={57 + Math.sin(t * 1.4) * 2.5} r={4.2} fill="#fdba74" opacity={0.52} />
            <path
              d="M27,44 Q18,35 28,29"
              fill="none"
              stroke="#fde047"
              strokeWidth={2.4}
              strokeLinecap="round"
              opacity={0.55 + 0.35 * Math.sin(t * 3.4)}
            />
            <path
              d="M72,56 Q81,64 71,71"
              fill="none"
              stroke="#fb923c"
              strokeWidth={2.2}
              strokeLinecap="round"
              opacity={0.5 + 0.35 * Math.cos(t * 2.9)}
            />
          </g>
        </g>
      );
    }

    case "earth": {
      const sGlobe = stage(lp, 0, 0.55);
      const sAtmo = fade(lp, 0.25, 0.85);
      // Parallax drift of continents & faster clouds clipped cleanly inside sphere!
      const drift = (t * 9) % 72;
      const cloudDrift = (t * 15) % 72;
      const moonAng = t * 1.35 + 0.5;
      const mx = 50 + 44 * Math.cos(moonAng);
      const my = 50 + 18 * Math.sin(moonAng);
      const moonInFront = Math.sin(moonAng) >= 0;
      const moonR = 5.4 + 1.3 * Math.sin(moonAng);
      const moonNode = (
        <g opacity={sAtmo}>
          <circle cx={mx.toFixed(1)} cy={my.toFixed(1)} r={moonR.toFixed(1)} fill={dark ? "#e2e8f0" : "#cbd5e1"} stroke={dark ? "#94a3b8" : "#64748b"} strokeWidth={1.6} />
          <circle cx={(mx - 1.5).toFixed(1)} cy={(my - 1.2).toFixed(1)} r={1.3} fill={dark ? "#94a3b8" : "#94a3b8"} opacity={0.7} />
        </g>
      );
      return (
        <g>
          <defs>
            <clipPath id={`${id}_c`}>
              <circle cx={50} cy={50} r={31} />
            </clipPath>
            <radialGradient id={`${id}_ocean`} cx="35%" cy="32%" r="72%">
              <stop offset="0%" stopColor="#60a5fa" />
              <stop offset="65%" stopColor="#2563eb" />
              <stop offset="100%" stopColor="#1e3a8a" />
            </radialGradient>
          </defs>
          {/* Orbit track behind */}
          <ellipse cx={50} cy={50} rx={44} ry={18} fill="none" stroke="#60a5fa" strokeWidth={1.6} strokeDasharray="4 5" opacity={sAtmo * (dark ? 0.45 : 0.3)} />
          {!moonInFront && moonNode}
          {/* Atmospheric halo */}
          <circle cx={50} cy={50} r={35.5 * sGlobe} fill="#38bdf8" opacity={dark ? 0.2 : 0.13} />
          <g transform={`translate(50 50) scale(${sGlobe.toFixed(3)}) translate(-50 -50)`}>
            <circle cx={50} cy={50} r={31} fill={`url(#${id}_ocean)`} />
            {/* Clipped parallax-scrolling continents (2 tiled copies for seamless wrap!) */}
            <g clipPath={`url(#${id}_c)`}>
              {[0, -72].map((off) => (
                <g key={off} transform={`translate(${(drift + off).toFixed(1)} 0)`} fill="#22c55e">
                  <path d="M24,36 Q32,26 42,32 Q48,38 40,48 Q33,52 26,45 Z" />
                  <path d="M40,56 Q48,54 50,65 Q46,75 38,70 Z" />
                  <path d="M57,30 Q69,27 77,36 Q78,48 67,50 Q58,47 56,38 Z" />
                  <path d="M66,57 Q74,56 76,65 Q69,71 63,65 Z" />
                </g>
              ))}
              {/* Faster secondary translucent cloud bands */}
              {[0, -72].map((off) => (
                <g key={`cl_${off}`} transform={`translate(${(cloudDrift + off).toFixed(1)} 0)`} fill="#ffffff" opacity={0.78}>
                  <rect x={22} y={33} width={18} height={4.5} rx={2.2} />
                  <rect x={52} y={48} width={22} height={5} rx={2.5} />
                  <rect x={34} y={63} width={16} height={4} rx={2} />
                </g>
              ))}
              {/* Subtle terminator shadow crescent for 3D depth */}
              <path d="M58,18 A32,32 0 0,1 58,82 A26,32 0 0,0 58,18 Z" fill="#0f172a" opacity={0.26} />
            </g>
            {/* Crisp specular highlight + rim */}
            <circle cx={50} cy={50} r={31} fill="none" stroke={dark ? "#93c5fd" : "#1d4ed8"} strokeWidth={2.2} />
            <path d="M31,32 A24,24 0 0,1 48,23" fill="none" stroke="#ffffff" strokeWidth={2.5} strokeLinecap="round" opacity={0.55} />
          </g>
          {moonInFront && moonNode}
        </g>
      );
    }

    case "blackhole": {
      const sCore = stage(lp, 0, 0.55);
      const sDisk = fade(lp, 0.2, 0.85);
      const spin = (t * 42) % 360;
      const pulse = 1 + 0.04 * Math.sin(t * 3.8);
      return (
        <g>
          <defs>
            <radialGradient id={`${id}_bh`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#020617" />
              <stop offset="68%" stopColor="#0f172a" />
              <stop offset="85%" stopColor="#fb923c" />
              <stop offset="100%" stopColor="#facc15" stopOpacity="0" />
            </radialGradient>
          </defs>
          {/* Outer gravitational lensing glow */}
          <circle cx={50} cy={50} r={44 * sCore} fill="#7c3aed" opacity={dark ? 0.16 : 0.08} />
          {/* Lensed top & bottom light arches (Interstellar / Gargantua effect!) */}
          <g opacity={sDisk}>
            <path d="M22,49 A28,26 0 0,1 78,49" fill="none" stroke="#fb923c" strokeWidth={4.5} opacity={0.78} />
            <path d="M25,49 A25,22 0 0,1 75,49" fill="none" stroke="#fef08a" strokeWidth={2} opacity={0.9} />
            <path d="M28,53 A22,17 0 0,0 72,53" fill="none" stroke="#f97316" strokeWidth={3} opacity={0.62} />
          </g>
          {/* Back half of accretion disk */}
          <g transform="rotate(-14 50 50)" opacity={sDisk}>
            <ellipse cx={50} cy={50} rx={45} ry={13.5} fill="none" stroke="#ea580c" strokeWidth={5.5} opacity={0.5} />
            <ellipse cx={50} cy={50} rx={38} ry={10.5} fill="none" stroke="#fbbf24" strokeWidth={3} opacity={0.75} />
          </g>
          {/* Event Horizon & photon ring */}
          <g transform={`translate(50 50) scale(${sCore.toFixed(3)}) translate(-50 -50)`}>
            <circle cx={50} cy={50} r={22.5 * pulse} fill={`url(#${id}_bh)`} />
            <circle cx={50} cy={50} r={17.5} fill="#020617" stroke="#fde047" strokeWidth={2.2} />
          </g>
          {/* Front luminous accretion sweep + spiraling hot plasma glints */}
          <g transform="rotate(-14 50 50)" opacity={sDisk}>
            <path d="M6,50 A44,13.5 0 0,0 94,50" fill="none" stroke="#fb923c" strokeWidth={5.2} strokeLinecap="round" opacity={0.92} />
            <path d="M13,50 A37,10.5 0 0,0 87,50" fill="none" stroke="#fef08a" strokeWidth={2.5} strokeLinecap="round" />
            {[0, 1, 2, 3, 4].map((i) => {
              const ang = ((spin + i * 72) * Math.PI) / 180;
              const rx = 31 + (i % 3) * 6;
              const ry = rx * 0.29;
              const px = 50 + rx * Math.cos(ang);
              const py = 50 + ry * Math.sin(ang);
              const front = Math.sin(ang) > -0.15;
              return front ? (
                <circle key={i} cx={px.toFixed(1)} cy={py.toFixed(1)} r={(2.4 + (i % 2)).toFixed(1)} fill={i % 2 ? "#fef08a" : "#c084fc"} opacity={0.92} />
              ) : null;
            })}
          </g>
        </g>
      );
    }

    case "atom": {
      const sNuc = stage(lp, 0, 0.45);
      const sOrb = fade(lp, 0.25, 0.85);
      const vibX = Math.sin(t * 14) * 0.9;
      const vibY = Math.cos(t * 11) * 0.9;
      const rings = [
        { tilt: -30, speed: 2.8, phase: 0, col: "#38bdf8" },
        { tilt: 30, speed: 3.3, phase: 2.1, col: "#a78bfa" },
        { tilt: 90, speed: 2.5, phase: 4.2, col: "#34d399" },
      ];
      return (
        <g>
          <circle cx={50} cy={50} r={42 * sNuc} fill={color} opacity={dark ? 0.1 : 0.06} />
          {/* 3 tilted orbital paths + glowing electrons with comet tails */}
          {rings.map((r, i) => {
            const ang = t * r.speed + r.phase;
            const ex = 40 * Math.cos(ang);
            const ey = 15.5 * Math.sin(ang);
            return (
              <g key={i} transform={`translate(50 50) rotate(${r.tilt})`} opacity={sOrb}>
                <ellipse rx={40} ry={15.5} fill="none" stroke={r.col} strokeWidth={2.2} opacity={dark ? 0.55 : 0.48} />
                {[1, 2, 3].map((k) => {
                  const ta = ang - k * 0.22;
                  return (
                    <circle
                      key={k}
                      cx={(40 * Math.cos(ta)).toFixed(1)}
                      cy={(15.5 * Math.sin(ta)).toFixed(1)}
                      r={(3.8 - k * 0.8).toFixed(1)}
                      fill={r.col}
                      opacity={0.45 - k * 0.11}
                    />
                  );
                })}
                <circle cx={ex.toFixed(1)} cy={ey.toFixed(1)} r={6.5} fill={r.col} opacity={0.24} />
                <circle cx={ex.toFixed(1)} cy={ey.toFixed(1)} r={4.2} fill={r.col} stroke="#ffffff" strokeWidth={1.2} />
              </g>
            );
          })}
          {/* Vibrating proton/neutron nucleus cluster */}
          <g transform={`translate(${(50 + vibX).toFixed(1)} ${(50 + vibY).toFixed(1)}) scale(${sNuc.toFixed(3)})`}>
            <circle r={13} fill="#fb923c" opacity={0.22} />
            <circle cx={-4} cy={-3.5} r={5.2} fill="#ef4444" stroke="#ffffff" strokeWidth={1.1} />
            <circle cx={4.2} cy={-2.5} r={5} fill="#3b82f6" stroke="#ffffff" strokeWidth={1.1} />
            <circle cx={-2.8} cy={4.2} r={4.8} fill="#3b82f6" stroke="#ffffff" strokeWidth={1.1} />
            <circle cx={3.8} cy={4} r={5.1} fill="#ef4444" stroke="#ffffff" strokeWidth={1.1} />
            <circle cx={0} cy={0.3} r={4.8} fill="#f97316" stroke="#ffffff" strokeWidth={1.1} />
          </g>
        </g>
      );
    }

    case "dna": {
      // Real-time mathematically projected 3D rotating double helix!
      const sAll = fade(lp, 0, 0.7);
      const rungs = 9;
      const ptsA: [number, number][] = [];
      const ptsB: [number, number][] = [];
      const bars: { x1: number; x2: number; y: number; depth: number; idx: number }[] = [];
      for (let i = 0; i < rungs; i++) {
        const u = i / (rungs - 1);
        const y = 12 + u * 76;
        const theta = u * Math.PI * 2.2 - t * 2.3;
        const x1 = 50 + 24 * Math.sin(theta);
        const x2 = 50 - 24 * Math.sin(theta);
        const depth = Math.cos(theta);
        ptsA.push([x1, y]);
        ptsB.push([x2, y]);
        bars.push({ x1, x2, y, depth, idx: i });
      }
      const dPath = (pts: [number, number][]) =>
        pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
      const pairCols = ["#f59e0b", "#10b981", "#ec4899", "#38bdf8"];
      return (
        <g opacity={sAll}>
          {/* Base-pair rungs with depth opacity */}
          {bars.map((b) => {
            const c1 = pairCols[b.idx % pairCols.length];
            const c2 = pairCols[(b.idx + 2) % pairCols.length];
            const mid = (b.x1 + b.x2) / 2;
            const op = 0.45 + 0.5 * Math.abs(b.depth);
            const show = clamp01(lp * 1.4 - b.idx * 0.08);
            return (
              <g key={b.idx} opacity={op * show}>
                <line x1={b.x1.toFixed(1)} y1={b.y.toFixed(1)} x2={mid.toFixed(1)} y2={b.y.toFixed(1)} stroke={c1} strokeWidth={3.4} strokeLinecap="round" />
                <line x1={mid.toFixed(1)} y1={b.y.toFixed(1)} x2={b.x2.toFixed(1)} y2={b.y.toFixed(1)} stroke={c2} strokeWidth={3.4} strokeLinecap="round" />
              </g>
            );
          })}
          {/* Sugar-phosphate backbones */}
          <path d={dPath(ptsA)} fill="none" stroke="#38bdf8" strokeWidth={5.2} strokeLinecap="round" strokeLinejoin="round" />
          <path d={dPath(ptsB)} fill="none" stroke="#a78bfa" strokeWidth={5.2} strokeLinecap="round" strokeLinejoin="round" />
          {/* Glowing phosphate beads */}
          {ptsA.map((p, i) => (
            <circle key={`a${i}`} cx={p[0].toFixed(1)} cy={p[1].toFixed(1)} r={3.6} fill="#e0f2fe" stroke="#0284c7" strokeWidth={1.4} />
          ))}
          {ptsB.map((p, i) => (
            <circle key={`b${i}`} cx={p[0].toFixed(1)} cy={p[1].toFixed(1)} r={3.6} fill="#f3e8ff" stroke="#7c3aed" strokeWidth={1.4} />
          ))}
        </g>
      );
    }

    case "heart": {
      const sBody = stage(lp, 0, 0.55);
      // Realistic 2-phase lub-dub beat!
      const cyc = (t % 1.15) / 1.15;
      const lub = Math.exp(-(((cyc - 0.14) / 0.055) ** 2)) * 0.12;
      const dub = Math.exp(-(((cyc - 0.3) / 0.05) ** 2)) * 0.075;
      const beat = 1 + lub + dub;
      const ecgOffset = -((t * 42) % 44);
      return (
        <g>
          <defs>
            <linearGradient id={`${id}_h`} x1="20%" y1="15%" x2="85%" y2="85%">
              <stop offset="0%" stopColor="#fb7185" />
              <stop offset="55%" stopColor="#e11d48" />
              <stop offset="100%" stopColor="#9f1239" />
            </linearGradient>
            <clipPath id={`${id}_hc`}>
              <path d="M50,84 C24,66 12,48 16,32 C20,17 36,16 50,30 C64,16 80,17 84,32 C88,48 76,66 50,84 Z" />
            </clipPath>
          </defs>
          {/* Expanding pulse ring */}
          <circle cx={50} cy={50} r={(30 + cyc * 18).toFixed(1)} fill="none" stroke="#fb7185" strokeWidth={2.5 * (1 - cyc)} opacity={0.6 * (1 - cyc) * sBody} />
          <g transform={`translate(50 52) scale(${(sBody * beat).toFixed(3)}) translate(-50 -52)`}>
            <path
              d="M50,84 C24,66 12,48 16,32 C20,17 36,16 50,30 C64,16 80,17 84,32 C88,48 76,66 50,84 Z"
              fill={`url(#${id}_h)`}
              stroke={dark ? "#fecdd3" : "#881337"}
              strokeWidth={2.4}
            />
            {/* Glossy specular crescent */}
            <path d="M25,33 Q28,23 38,26" fill="none" stroke="#ffffff" strokeWidth={3.2} strokeLinecap="round" opacity={0.55} />
            {/* Live sweeping ECG heartbeat waveform inside */}
            <g clipPath={`url(#${id}_hc)`} opacity={fade(lp, 0.4, 0.9)}>
              <path
                d="M0,52 L16,52 L22,45 L27,60 L33,34 L39,62 L44,52 L60,52 L66,45 L71,60 L77,34 L83,62 L88,52 L140,52"
                fill="none"
                stroke="#fff1f2"
                strokeWidth={2.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                transform={`translate(${ecgOffset.toFixed(1)} 0)`}
              />
            </g>
          </g>
        </g>
      );
    }

    case "brain": {
      const sBrain = stage(lp, 0, 0.55);
      const sSparks = fade(lp, 0.35, 0.9);
      const nodes: [number, number][] = [
        [33, 38],
        [45, 31],
        [62, 34],
        [70, 48],
        [56, 56],
        [37, 56],
        [49, 44],
      ];
      const edges: [number, number][] = [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 4],
        [4, 5],
        [5, 0],
        [0, 6],
        [1, 6],
        [2, 6],
        [4, 6],
      ];
      return (
        <g>
          <defs>
            <linearGradient id={`${id}_br`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f472b6" />
              <stop offset="55%" stopColor="#c084fc" />
              <stop offset="100%" stopColor="#7c3aed" />
            </linearGradient>
          </defs>
          <circle cx={50} cy={50} r={42 * sBrain} fill="#a855f7" opacity={dark ? 0.14 : 0.08} />
          <g transform={`translate(50 50) scale(${sBrain.toFixed(3)}) translate(-50 -50)`}>
            {/* Stylized left + right cortex silhouette */}
            <path
              d="M50,21 C37,16 22,24 21,38 C14,44 16,60 27,65 C30,74 44,77 50,70 C56,77 70,74 73,65 C84,60 86,44 79,38 C78,24 63,16 50,21 Z"
              fill={`url(#${id}_br)`}
              stroke={dark ? "#f5d0fe" : "#581c87"}
              strokeWidth={2.4}
            />
            {/* Brain stem */}
            <path d="M46,72 L46,84 Q50,87 54,84 L54,72" fill="#c084fc" stroke={dark ? "#f5d0fe" : "#581c87"} strokeWidth={2} />
            {/* Center fissure & subtle sulci */}
            <path d="M50,22 L50,69" stroke="#ffffff" strokeWidth={1.8} opacity={0.45} />
            {/* Live cascading synaptic pathways */}
            <g opacity={sSparks}>
              {edges.map(([a, b], i) => {
                const p1 = nodes[a];
                const p2 = nodes[b];
                const pulse = ((t * 1.45 + i * 0.23) % 1);
                const sx = p1[0] + (p2[0] - p1[0]) * pulse;
                const sy = p1[1] + (p2[1] - p1[1]) * pulse;
                return (
                  <g key={i}>
                    <line x1={p1[0]} y1={p1[1]} x2={p2[0]} y2={p2[1]} stroke="#fef08a" strokeWidth={1.5} opacity={0.45} />
                    <circle cx={sx.toFixed(1)} cy={sy.toFixed(1)} r={2.3} fill="#fef08a" opacity={0.9} />
                  </g>
                );
              })}
              {nodes.map(([nx, ny], i) => {
                const glow = 0.5 + 0.5 * Math.sin(t * 5.2 - i * 1.1);
                return (
                  <g key={`n${i}`}>
                    <circle cx={nx} cy={ny} r={(3.8 + glow * 2.2).toFixed(1)} fill="#fef08a" opacity={0.28 * glow} />
                    <circle cx={nx} cy={ny} r={2.6} fill="#ffffff" />
                  </g>
                );
              })}
            </g>
          </g>
        </g>
      );
    }

    case "rocket": {
      const sShip = stage(lp, 0, 0.55);
      const bob = Math.sin(t * 4.2) * 2.8;
      const sway = Math.sin(t * 2.6) * 2.2;
      const flameStretch = 1 + 0.24 * Math.sin(t * 18);
      const flameSquash = 1 - 0.1 * Math.sin(t * 18);
      return (
        <g transform={`translate(0 ${bob.toFixed(1)}) rotate(${sway.toFixed(1)} 50 50)`}>
          <defs>
            <linearGradient id={`${id}_hull`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="65%" stopColor="#e2e8f0" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>
          </defs>
          {/* Rising exhaust smoke puffs */}
          {[0, 1, 2, 3].map((i) => {
            const u = (t * 2.2 + i * 0.25) % 1;
            const px = 50 + Math.sin(i * 2.3 + u * 5) * 9 * u;
            const py = 78 + u * 18;
            return (
              <circle
                key={i}
                cx={px.toFixed(1)}
                cy={py.toFixed(1)}
                r={(4.5 + u * 4.5).toFixed(1)}
                fill={dark ? "#cbd5e1" : "#94a3b8"}
                opacity={(1 - u) * 0.42 * sShip}
              />
            );
          })}
          {/* 3-layer roaring squash-and-stretch thruster flame */}
          <g transform={`translate(50 74) scale(${(flameSquash * sShip).toFixed(3)} ${(flameStretch * sShip).toFixed(3)}) translate(-50 -74)`}>
            <path d="M41,73 Q50,99 59,73 Z" fill="#ef4444" />
            <path d="M43.5,73 Q50,92 56.5,73 Z" fill="#fb923c" />
            <path d="M46.5,73 Q50,85 53.5,73 Z" fill="#fef08a" />
          </g>
          {/* Rocket body */}
          <g transform={`translate(50 50) scale(${sShip.toFixed(3)}) translate(-50 -50)`}>
            {/* Fins */}
            <path d="M35,56 L22,74 L37,71 Z" fill="#ef4444" stroke={outline} strokeWidth={1.8} strokeLinejoin="round" />
            <path d="M65,56 L78,74 L63,71 Z" fill="#dc2626" stroke={outline} strokeWidth={1.8} strokeLinejoin="round" />
            {/* Nozzle */}
            <path d="M42,70 L39,76 L61,76 L58,70 Z" fill="#475569" stroke={outline} strokeWidth={1.6} />
            {/* Hull */}
            <path d="M50,12 C62,23 66,44 63,71 L37,71 C34,44 38,23 50,12 Z" fill={`url(#${id}_hull)`} stroke={outline} strokeWidth={2.2} />
            {/* Red nose cone */}
            <path d="M50,12 C56,18 60,25 61.5,31 L38.5,31 C40,25 44,18 50,12 Z" fill="#ef4444" stroke={outline} strokeWidth={1.8} />
            {/* Porthole with sheen */}
            <circle cx={50} cy={46} r={9} fill="#0ea5e9" stroke="#334155" strokeWidth={2.5} />
            <path d="M45,43 A6,6 0 0,1 53,41" fill="none" stroke="#ffffff" strokeWidth={2.2} strokeLinecap="round" opacity={0.85} />
          </g>
        </g>
      );
    }

    case "leaf": {
      const sLeaf = stage(lp, 0, 0.55);
      const sway = Math.sin(t * 1.9) * 4;
      const cellGlow = 0.55 + 0.45 * Math.sin(t * 3.2);
      return (
        <g transform={`rotate(${sway.toFixed(1)} 28 80)`}>
          <defs>
            <linearGradient id={`${id}_lf`} x1="15%" y1="85%" x2="85%" y2="15%">
              <stop offset="0%" stopColor="#15803d" />
              <stop offset="55%" stopColor="#22c55e" />
              <stop offset="100%" stopColor="#86efac" />
            </linearGradient>
          </defs>
          {/* Rising O2 energy bubbles */}
          {[0, 1, 2].map((i) => {
            const u = (t * 0.72 + i * 0.33) % 1;
            const bx = 34 + i * 18 + Math.sin(u * 5 + i) * 5;
            const by = 52 - u * 42;
            return (
              <circle
                key={i}
                cx={bx.toFixed(1)}
                cy={by.toFixed(1)}
                r={(3.4 - u * 1.2).toFixed(1)}
                fill="#38bdf8"
                opacity={Math.sin(Math.PI * u) * 0.75 * sLeaf}
              />
            );
          })}
          <g transform={`translate(50 50) scale(${sLeaf.toFixed(3)}) translate(-50 -50)`}>
            <path
              d="M22,80 C18,44 40,18 82,16 C82,58 58,82 22,80 Z"
              fill={`url(#${id}_lf)`}
              stroke={dark ? "#bbf7d0" : "#14532d"}
              strokeWidth={2.4}
              strokeLinejoin="round"
            />
            {/* Stem & veins */}
            <path d="M16,86 Q44,58 76,22" fill="none" stroke="#dcfce7" strokeWidth={3} strokeLinecap="round" />
            <path d="M38,63 L34,44 M52,49 L48,32 M47,54 L65,52 M61,39 L73,37" fill="none" stroke="#dcfce7" strokeWidth={2} strokeLinecap="round" opacity={0.85} />
            {/* Pulsing chlorophyll glints */}
            <circle cx={43} cy={43} r={3.5} fill="#fef08a" opacity={0.55 * cellGlow} />
            <circle cx={59} cy={35} r={2.8} fill="#fef08a" opacity={0.45 + 0.4 * (1 - cellGlow)} />
            <circle cx={56} cy={59} r={3} fill="#fef08a" opacity={0.5 * cellGlow} />
          </g>
        </g>
      );
    }

    case "cpu": {
      const sChip = stage(lp, 0, 0.55);
      const sTrace = fade(lp, 0.3, 0.85);
      const pins = [30, 43, 57, 70];
      return (
        <g>
          <defs>
            <linearGradient id={`${id}_cpu`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
          </defs>
          {/* Racing pin signals */}
          <g opacity={sTrace}>
            {pins.map((p, i) => {
              const pulse = (t * 2.2 + i * 0.25) % 1;
              return (
                <g key={i} stroke="#38bdf8" strokeWidth={3} strokeLinecap="round">
                  <line x1={p} y1={11} x2={p} y2={23} opacity={0.55} />
                  <line x1={p} y1={77} x2={p} y2={89} opacity={0.55} />
                  <line x1={11} y1={p} x2={23} y2={p} opacity={0.55} />
                  <line x1={77} y1={p} x2={89} y2={p} opacity={0.55} />
                  <circle cx={p} cy={(23 - pulse * 12).toFixed(1)} r={2.3} fill="#38bdf8" stroke="none" />
                  <circle cx={(77 + pulse * 12).toFixed(1)} cy={p} r={2.3} fill="#a78bfa" stroke="none" />
                </g>
              );
            })}
          </g>
          {/* Silicon package */}
          <g transform={`translate(50 50) scale(${sChip.toFixed(3)}) translate(-50 -50)`}>
            <rect x={22} y={22} width={56} height={56} rx={10} fill={`url(#${id}_cpu)`} stroke="#38bdf8" strokeWidth={2.5} />
            <rect x={32} y={32} width={36} height={36} rx={6} fill="#1e3a5f" stroke="#60a5fa" strokeWidth={1.8} />
            {/* Animated circuit trace & blinking status LEDs */}
            <path d="M38,44 L48,44 L52,56 L62,56 M38,56 L46,56 L50,44 L62,44" fill="none" stroke="#38bdf8" strokeWidth={2.2} strokeLinecap="round" opacity={0.85} />
            {[0, 1, 2].map((i) => {
              const on = Math.sin(t * 6.5 + i * 2.1) > 0;
              return <circle key={i} cx={38 + i * 12} cy={63} r={2.4} fill={on ? "#4ade80" : "#166534"} />;
            })}
          </g>
        </g>
      );
    }

    case "flask": {
      const sFlask = stage(lp, 0, 0.55);
      // Sloshing sine-wave liquid surface!
      const waveY1 = 56 + Math.sin(t * 3.4) * 3.5;
      const waveY2 = 56 - Math.sin(t * 3.4) * 3.5;
      return (
        <g>
          <defs>
            <clipPath id={`${id}_fc`}>
              <path d="M40,18 L60,18 L60,40 L82,78 Q85,84 78,84 L22,84 Q15,84 18,78 L40,40 Z" />
            </clipPath>
            <linearGradient id={`${id}_liq`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#34d399" />
              <stop offset="100%" stopColor="#059669" />
            </linearGradient>
          </defs>
          {/* Vapor wisps rising from mouth */}
          {[0, 1].map((i) => {
            const u = (t * 0.8 + i * 0.5) % 1;
            const vx = 47 + i * 6 + Math.sin(u * 5 + i) * 4;
            const vy = 15 - u * 13;
            return <circle key={i} cx={vx.toFixed(1)} cy={vy.toFixed(1)} r={(3 + u * 2.5).toFixed(1)} fill="#34d399" opacity={(1 - u) * 0.5 * sFlask} />;
          })}
          <g transform={`translate(50 52) scale(${sFlask.toFixed(3)}) translate(-50 -52)`}>
            {/* Glass background */}
            <path d="M40,18 L60,18 L60,40 L82,78 Q85,84 78,84 L22,84 Q15,84 18,78 L40,40 Z" fill={dark ? "#1e293b" : "#f1f5f9"} opacity={0.85} />
            {/* Sloshing glowing emerald liquid + bubbles */}
            <g clipPath={`url(#${id}_fc)`}>
              <path d={`M10,${waveY1.toFixed(1)} Q50,${(52 + Math.cos(t * 3.4) * 4).toFixed(1)} 90,${waveY2.toFixed(1)} L90,92 L10,92 Z`} fill={`url(#${id}_liq)`} />
              {[0, 1, 2, 3].map((i) => {
                const u = (t * 1.15 + i * 0.25) % 1;
                const bx = 34 + i * 10 + Math.sin(u * 4 + i) * 3;
                const by = 82 - u * 34;
                return <circle key={i} cx={bx.toFixed(1)} cy={by.toFixed(1)} r={(2.4 + (i % 2)).toFixed(1)} fill="#d1fae5" opacity={Math.sin(Math.PI * u) * 0.9} />;
              })}
            </g>
            {/* Glass outline & rim + specular sheen */}
            <path d="M40,18 L60,18 L60,40 L82,78 Q85,84 78,84 L22,84 Q15,84 18,78 L40,40 Z" fill="none" stroke={dark ? "#e2e8f0" : "#334155"} strokeWidth={2.8} strokeLinejoin="round" />
            <rect x={36} y={14} width={28} height={5} rx={2.5} fill={dark ? "#e2e8f0" : "#334155"} />
            <path d="M44,44 L29,73" fill="none" stroke="#ffffff" strokeWidth={2.5} strokeLinecap="round" opacity={0.6} />
          </g>
        </g>
      );
    }

    case "cloud":
    case "cloud-rain":
    case "cloud-lightning": {
      const sCl = stage(lp, 0, 0.55);
      const drift1 = Math.sin(t * 1.4) * 2.5;
      const drift2 = Math.cos(t * 1.8) * 2;
      const isStorm = actor === "cloud-lightning";
      const isRain = actor === "cloud-rain" || isStorm;
      const flash = isStorm ? Math.max(0, Math.sin(t * 4.5) ** 7) : 0;
      return (
        <g>
          {/* Rain streaks */}
          {isRain &&
            [0, 1, 2, 3].map((i) => {
              const u = (t * 1.9 + i * 0.25) % 1;
              const rx = 28 + i * 14 - u * 4;
              const ry = 63 + u * 26;
              return (
                <line
                  key={i}
                  x1={rx.toFixed(1)}
                  y1={ry.toFixed(1)}
                  x2={(rx - 3).toFixed(1)}
                  y2={(ry + 8).toFixed(1)}
                  stroke="#38bdf8"
                  strokeWidth={2.8}
                  strokeLinecap="round"
                  opacity={Math.sin(Math.PI * u) * 0.85 * sCl}
                />
              );
            })}
          {/* Crackling lightning bolt */}
          {isStorm && (
            <polygon
              points="52,58 43,75 51,75 46,92 61,70 53,70 58,58"
              fill="#facc15"
              stroke="#ea580c"
              strokeWidth={1.3}
              opacity={(0.45 + 0.55 * flash) * sCl}
            />
          )}
          {/* Multi-puff billowing cloud with subtle secondary lag */}
          <g transform={`translate(${(50 + drift1).toFixed(1)} 48) scale(${sCl.toFixed(3)}) translate(-50 -48)`}>
            <circle cx={34} cy={46 + drift2 * 0.4} r={16} fill={isStorm ? "#64748b" : "#e2e8f0"} />
            <circle cx={53} cy={38 - drift2 * 0.3} r={20} fill={isStorm ? "#94a3b8" : "#f8fafc"} />
            <circle cx={69} cy={49 + drift2 * 0.4} r={14} fill={isStorm ? "#64748b" : "#e2e8f0"} />
            <rect x={22} y={45} width={58} height={18} rx={9} fill={isStorm ? "#64748b" : "#f1f5f9"} />
            <path
              d="M27,62 L73,62 A13,13 0 0,0 74,36 A19,19 0 0,0 38,31 A15,15 0 0,0 27,62 Z"
              fill="none"
              stroke={dark ? "#cbd5e1" : "#475569"}
              strokeWidth={2.4}
              strokeLinejoin="round"
            />
          </g>
        </g>
      );
    }

    case "battery": {
      const sBat = stage(lp, 0, 0.55);
      const level = Math.floor((t * 2.2) % 4) + 1;
      const barCols = ["#ef4444", "#f97316", "#facc15", "#22c55e"];
      return (
        <g transform={`translate(50 50) scale(${sBat.toFixed(3)}) translate(-50 -50)`}>
          <rect x={41} y={13} width={18} height={7} rx={3} fill={dark ? "#cbd5e1" : "#475569"} />
          <rect x={28} y={20} width={44} height={66} rx={8} fill={dark ? "#1e293b" : "#f8fafc"} stroke={dark ? "#cbd5e1" : "#334155"} strokeWidth={3} />
          {[0, 1, 2, 3].map((i) => {
            const lit = i < level;
            const y = 71 - i * 13;
            return (
              <rect
                key={i}
                x={34}
                y={y}
                width={32}
                height={9.5}
                rx={3}
                fill={lit ? barCols[level - 1] : dark ? "#334155" : "#e2e8f0"}
                opacity={lit ? 0.95 : 0.45}
              />
            );
          })}
          {/* Electric charge spark */}
          <polygon points="53,36 44,53 51,53 47,67 59,49 52,49" fill="#fef08a" stroke="#ca8a04" strokeWidth={1.2} opacity={0.85} />
        </g>
      );
    }

    case "zap": {
      const sZ = stage(lp, 0, 0.55);
      const jitter = Math.sin(t * 22) * 1.4;
      const glow = 1 + 0.1 * Math.sin(t * 9);
      return (
        <g transform={`translate(${jitter.toFixed(1)} 0)`}>
          <circle cx={50} cy={50} r={38 * glow * sZ} fill="#facc15" opacity={dark ? 0.18 : 0.12} />
          {[0, 1, 2].map((i) => {
            const u = (t * 2.1 + i * 0.33) % 1;
            const ang = i * 2.1 + 0.4;
            const px = 50 + (22 + u * 22) * Math.cos(ang);
            const py = 50 + (22 + u * 22) * Math.sin(ang);
            return <circle key={i} cx={px.toFixed(1)} cy={py.toFixed(1)} r={(3.2 * (1 - u)).toFixed(1)} fill="#fde047" opacity={(1 - u) * sZ} />;
          })}
          <g transform={`translate(50 50) scale(${sZ.toFixed(3)}) translate(-50 -50)`}>
            <polygon points="57,10 24,54 47,54 39,90 76,44 53,44" fill="#facc15" stroke="#ea580c" strokeWidth={2.6} strokeLinejoin="round" />
            <polygon points="54,19 32,50 49,50 45,76 68,47 51,47" fill="#fef9c3" opacity={0.75} />
          </g>
        </g>
      );
    }

    case "cog": {
      // Two meshing toothed gears counter-rotating in exact mathematical ratio (8 teeth : 6 teeth)!
      const sG = stage(lp, 0, 0.55);
      const rotBig = (t * 42) % 360;
      const rotSmall = (-(t * 42 * (8 / 6)) + 30) % 360;
      const gearTeeth = (n: number, rIn: number, rOut: number) => {
        const pts: string[] = [];
        for (let i = 0; i < n; i++) {
          const a0 = (i * 2 * Math.PI) / n;
          const a1 = a0 + (Math.PI / n) * 0.42;
          const a2 = a0 + (Math.PI / n) * 0.9;
          const a3 = a0 + (Math.PI / n) * 1.32;
          pts.push(
            `${(rIn * Math.cos(a0)).toFixed(1)},${(rIn * Math.sin(a0)).toFixed(1)}`,
            `${(rOut * Math.cos(a1)).toFixed(1)},${(rOut * Math.sin(a1)).toFixed(1)}`,
            `${(rOut * Math.cos(a2)).toFixed(1)},${(rOut * Math.sin(a2)).toFixed(1)}`,
            `${(rIn * Math.cos(a3)).toFixed(1)},${(rIn * Math.sin(a3)).toFixed(1)}`,
          );
        }
        return pts.join(" ");
      };
      return (
        <g transform={`translate(50 50) scale(${sG.toFixed(3)}) translate(-50 -50)`}>
          <g transform={`translate(37 54) rotate(${rotBig.toFixed(1)})`}>
            <polygon points={gearTeeth(8, 20, 26)} fill="#3b82f6" stroke={outline} strokeWidth={2} strokeLinejoin="round" />
            <circle r={10} fill={dark ? "#111622" : "#faf8f3"} stroke={outline} strokeWidth={2} />
          </g>
          <g transform={`translate(71 36) rotate(${rotSmall.toFixed(1)})`}>
            <polygon points={gearTeeth(6, 13.5, 18.5)} fill="#f97316" stroke={outline} strokeWidth={2} strokeLinejoin="round" />
            <circle r={6.2} fill={dark ? "#111622" : "#faf8f3"} stroke={outline} strokeWidth={2} />
          </g>
        </g>
      );
    }

    case "lightbulb": {
      const sB = stage(lp, 0, 0.55);
      const glow = 0.72 + 0.28 * Math.sin(t * 4);
      return (
        <g>
          <circle cx={50} cy={42} r={34 * glow * sB} fill="#facc15" opacity={dark ? 0.22 : 0.14} />
          {/* Twinkling idea rays */}
          {[-60, -30, 0, 30, 60].map((deg, i) => {
            const rad = ((deg - 90) * Math.PI) / 180;
            const tw = 0.55 + 0.45 * Math.sin(t * 4.5 + i);
            return (
              <line
                key={i}
                x1={(50 + 30 * Math.cos(rad)).toFixed(1)}
                y1={(42 + 30 * Math.sin(rad)).toFixed(1)}
                x2={(50 + (36 + 5 * tw) * Math.cos(rad)).toFixed(1)}
                y2={(42 + (36 + 5 * tw) * Math.sin(rad)).toFixed(1)}
                stroke="#f59e0b"
                strokeWidth={2.8}
                strokeLinecap="round"
                opacity={tw * fade(lp, 0.35, 0.9)}
              />
            );
          })}
          <g transform={`translate(50 50) scale(${sB.toFixed(3)}) translate(-50 -50)`}>
            <path d="M36,62 C26,52 26,22 50,20 C74,22 74,52 64,62 L60,72 L40,72 Z" fill="#fef08a" stroke="#d97706" strokeWidth={2.5} strokeLinejoin="round" />
            {/* Glowing filament */}
            <path d="M44,68 L44,48 Q47,42 50,48 Q53,42 56,48 L56,68" fill="none" stroke="#ea580c" strokeWidth={2.4} strokeLinecap="round" opacity={glow} />
            {/* Screw base */}
            <rect x={40} y={72} width={20} height={6} rx={2.5} fill="#94a3b8" stroke={outline} strokeWidth={1.6} />
            <rect x={42} y={78} width={16} height={6} rx={2.5} fill="#64748b" stroke={outline} strokeWidth={1.6} />
            <path d="M46,84 L54,84 Q50,90 46,84 Z" fill="#475569" />
          </g>
        </g>
      );
    }

    case "coins": {
      const sC = stage(lp, 0, 0.55);
      const sheen = ((t * 0.9) % 1) * 56 - 10;
      return (
        <g>
          {/* Rising golden sparkles */}
          {[0, 1, 2].map((i) => {
            const u = (t * 0.95 + i * 0.33) % 1;
            const sx = 28 + i * 22;
            const sy = 40 - u * 26;
            return <circle key={i} cx={sx} cy={sy.toFixed(1)} r={(3.2 * (1 - u * 0.5)).toFixed(1)} fill="#facc15" opacity={Math.sin(Math.PI * u) * sC} />;
          })}
          <g transform={`translate(50 54) scale(${sC.toFixed(3)}) translate(-50 -54)`}>
            {/* Back coin stack */}
            {[68, 58, 48].map((y, i) => (
              <g key={i}>
                <ellipse cx={38} cy={y + 6} rx={22} ry={8.5} fill="#d97706" stroke="#92400e" strokeWidth={1.8} />
                <ellipse cx={38} cy={y} rx={22} ry={8.5} fill="#fbbf24" stroke="#b45309" strokeWidth={1.8} />
              </g>
            ))}
            {/* Front tall gleaming coin */}
            <circle cx={62} cy={60} r={22} fill="#f59e0b" stroke="#92400e" strokeWidth={2.2} />
            <circle cx={62} cy={60} r={16.5} fill="#fde047" stroke="#d97706" strokeWidth={1.6} />
            <text x={62} y={67} textAnchor="middle" fontSize={21} fontWeight={800} fill="#92400e" className="board-text">
              $
            </text>
            {/* Glint */}
            <circle cx={(42 + sheen * 0.45).toFixed(1)} cy={48} r={2.8} fill="#ffffff" opacity={0.75} />
          </g>
        </g>
      );
    }

    case "shield": {
      const sSh = stage(lp, 0, 0.55);
      const pulse = (t * 0.85) % 1;
      const sweepY = 18 + pulse * 68;
      return (
        <g>
          <defs>
            <clipPath id={`${id}_sc`}>
              <path d="M50,12 L82,24 L80,52 C78,70 64,82 50,88 C36,82 22,70 20,52 L18,24 Z" />
            </clipPath>
            <linearGradient id={`${id}_sg`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#1d4ed8" />
            </linearGradient>
          </defs>
          {/* Expanding force-field rim */}
          <path
            d="M50,12 L82,24 L80,52 C78,70 64,82 50,88 C36,82 22,70 20,52 L18,24 Z"
            fill="none"
            stroke="#38bdf8"
            strokeWidth={3}
            opacity={(1 - pulse) * 0.55 * sSh}
            transform={`translate(50 50) scale(${(1 + pulse * 0.18).toFixed(3)}) translate(-50 -50)`}
          />
          <g transform={`translate(50 50) scale(${sSh.toFixed(3)}) translate(-50 -50)`}>
            <path d="M50,12 L82,24 L80,52 C78,70 64,82 50,88 C36,82 22,70 20,52 L18,24 Z" fill={`url(#${id}_sg)`} stroke={dark ? "#bae6fd" : "#1e3a8a"} strokeWidth={2.5} strokeLinejoin="round" />
            <g clipPath={`url(#${id}_sc)`}>
              <rect x={14} y={sweepY.toFixed(1)} width={72} height={10} fill="#ffffff" opacity={0.28} transform="rotate(-18 50 50)" />
            </g>
            <path d="M36,51 L46,61 L65,39" fill="none" stroke="#ffffff" strokeWidth={5.2} strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </g>
      );
    }

    case "satellite": {
      const sSat = stage(lp, 0, 0.55);
      const bob = Math.sin(t * 2.1) * 3;
      return (
        <g transform={`translate(0 ${bob.toFixed(1)})`}>
          {/* Concentric broadcast waves */}
          {[0, 0.5].map((off, i) => {
            const q = (t * 0.9 + off) % 1;
            const r = 10 + q * 34;
            return (
              <path
                key={i}
                d={`M${(58 + r * 0.5).toFixed(1)},${(58 + r * 0.85).toFixed(1)} A${r.toFixed(1)},${r.toFixed(1)} 0 0,0 ${(58 + r * 0.85).toFixed(1)},${(58 + r * 0.5).toFixed(1)}`}
                fill="none"
                stroke="#38bdf8"
                strokeWidth={3 * (1 - q * 0.5)}
                strokeLinecap="round"
                opacity={(1 - q) * 0.85 * sSat}
              />
            );
          })}
          <g transform={`translate(50 50) rotate(-32) scale(${sSat.toFixed(3)}) translate(-50 -50)`}>
            {/* Solar wings */}
            <rect x={10} y={40} width={26} height={18} rx={3} fill="#2563eb" stroke={outline} strokeWidth={2} />
            <rect x={64} y={40} width={26} height={18} rx={3} fill="#2563eb" stroke={outline} strokeWidth={2} />
            <line x1={18} y1={40} x2={18} y2={58} stroke="#93c5fd" strokeWidth={1.3} />
            <line x1={27} y1={40} x2={27} y2={58} stroke="#93c5fd" strokeWidth={1.3} />
            <line x1={73} y1={40} x2={73} y2={58} stroke="#93c5fd" strokeWidth={1.3} />
            <line x1={82} y1={40} x2={82} y2={58} stroke="#93c5fd" strokeWidth={1.3} />
            {/* Main bus + dish */}
            <rect x={39} y={36} width={22} height={26} rx={4} fill="#e2e8f0" stroke={outline} strokeWidth={2.2} />
            <circle cx={50} cy={49} r={4} fill="#fb923c" />
            <path d="M40,63 Q50,74 60,63" fill="none" stroke="#94a3b8" strokeWidth={3} />
            <circle cx={50} cy={70} r={2.8} fill="#38bdf8" />
          </g>
        </g>
      );
    }

    case "moon": {
      const sM = stage(lp, 0, 0.55);
      const bob = Math.sin(t * 1.6) * 2.5;
      return (
        <g transform={`translate(0 ${bob.toFixed(1)})`}>
          {/* Companion twinkling stars */}
          {[
            [20, 22, 0],
            [82, 26, 1.4],
            [79, 76, 2.7],
          ].map(([sx, sy, ph], i) => {
            const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 3.6 + ph));
            return (
              <circle key={i} cx={sx} cy={sy} r={(2.2 + tw * 1.4).toFixed(1)} fill="#fde047" opacity={tw * sM} />
            );
          })}
          <circle cx={50} cy={50} r={35 * sM} fill="#cbd5e1" opacity={dark ? 0.16 : 0.1} />
          <g transform={`translate(50 50) scale(${sM.toFixed(3)}) translate(-50 -50)`}>
            <circle cx={50} cy={50} r={29} fill="#e2e8f0" stroke="#64748b" strokeWidth={2.2} />
            <path d="M56,22 A29,29 0 0,1 56,78 A22,29 0 0,0 56,22 Z" fill="#94a3b8" opacity={0.42} />
            <circle cx={38} cy={40} r={6} fill="#cbd5e1" stroke="#94a3b8" strokeWidth={1.3} />
            <circle cx={54} cy={58} r={4.5} fill="#cbd5e1" stroke="#94a3b8" strokeWidth={1.3} />
            <circle cx={42} cy={62} r={3} fill="#cbd5e1" />
          </g>
        </g>
      );
    }

    case "flame": {
      const sF = stage(lp, 0, 0.55);
      const sway = Math.sin(t * 8.5) * 3.8;
      const stretch = 1 + 0.08 * Math.sin(t * 11);
      return (
        <g>
          {/* Rising glowing embers */}
          {[0, 1, 2, 3].map((i) => {
            const u = (t * 1.3 + i * 0.25) % 1;
            const ex = 40 + i * 7 + Math.sin(u * 6 + i * 2) * 8;
            const ey = 54 - u * 44;
            return <circle key={i} cx={ex.toFixed(1)} cy={ey.toFixed(1)} r={(3.2 * (1 - u * 0.6)).toFixed(1)} fill="#fb923c" opacity={Math.sin(Math.PI * u) * sF} />;
          })}
          <g transform={`translate(50 84) scale(${sF.toFixed(3)} ${(sF * stretch).toFixed(3)}) translate(-50 -84)`}>
            <path
              d={`M50,86 C24,84 22,56 ${38 + sway * 0.5},38 C42,48 44,30 ${50 + sway},14 C64,32 78,52 74,70 C70,82 60,86 50,86 Z`}
              fill="#ef4444"
              stroke="#b91c1c"
              strokeWidth={1.8}
            />
            <path
              d={`M50,85 C33,83 32,62 ${43 + sway * 0.4},48 C47,54 48,40 ${50 + sway * 0.7},29 C60,44 68,58 64,73 C61,81 56,85 50,85 Z`}
              fill="#fb923c"
            />
            <path
              d={`M50,83 C40,82 40,68 46,58 C49,62 50,51 ${50 + sway * 0.4},46 C56,56 60,67 57,76 C55,81 53,83 50,83 Z`}
              fill="#fef08a"
            />
          </g>
        </g>
      );
    }

    default:
      return null;
  }
}
