"use client";

import { createElement, memo } from "react";
import { bumpScale, clamp01, easeInOutCubic, easeOutBack, easeOutCubic, formatNumber, noteTilt, popScale, springOut } from "@/lib/board/anim";
import { BOARD_H, BOARD_W } from "@/lib/board/constants";
import { effectiveSimTime, type ExploreOverrides } from "@/lib/board/explore";
import type { IconNode } from "@/lib/board/icons";
import type { Part } from "@/lib/board/layout";
import type { MotionEffect, MotionFrame } from "@/lib/board/motion";
import { pointAlong } from "@/lib/board/state";
import { textWidth } from "@/lib/board/text";
import { BOARD_THEMES, resolveThemeColor, type ThemePalette } from "@/lib/board/themes";
import type { TimedElement } from "@/lib/board/timeline";
import { SemanticIconFX, semanticIconIdle } from "./LivingDecor";
import { hasRichActor, RichActor } from "./RichActors";
import { MachineView, SimView, SolarView, SpectrumView } from "./Simulations";
import { AlgoView, DiagramView } from "./SimulationsExtra";

function local(part: Part, p: number) {
  if (part.b <= part.a) return p >= part.a ? 1 : 0;
  return clamp01((p - part.a) / (part.b - part.a));
}

/** Staggered glowing packets run along each finished arrow/cycle continuously. */
const PACKET_EVERY = 2.4;
const PACKET_TRAVEL = 1.0;
const PACKET = 0.07;

/** Plot curve tracer timing. */
const TRACER_EVERY = 3.4;
const TRACER_TRAVEL = 1.8;

/** Deterministic pseudo-random numbers (particles start in the same places every time). */
function mulberry32(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bounces a coordinate back and forth inside [0, length]. */
const reflect = (v: number, length: number) => {
  const m = ((v % (2 * length)) + 2 * length) % (2 * length);
  return m <= length ? m : 2 * length - m;
};

type ParticlesPart = Extract<Part, { type: "particles" }>;
const particleCache = new WeakMap<
  ParticlesPart,
  { x0: number; y0: number; vx: number; vy: number; scale: number; angle: number; rad: number; phase: number }[]
>();
function particlesOf(part: ParticlesPart) {
  let ps = particleCache.get(part);
  if (!ps) {
    ps = Array.from({ length: part.n }, (_, i) => {
      const rnd = mulberry32(part.seed + i * 7919);
      const angle = rnd() * Math.PI * 2;
      const speed = part.speed * (0.62 + rnd() * 0.78);
      return {
        x0: rnd() * part.w,
        y0: rnd() * part.h,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        scale: 0.78 + rnd() * 0.44,
        angle,
        rad: 0.2 + rnd() * 0.78,
        phase: rnd(),
      };
    });
    particleCache.set(part, ps);
  }
  return ps;
}

function particlePos(part: ParticlesPart, q: ReturnType<typeof particlesOf>[number], tNow: number): [number, number, number] {
  const cx = part.x + part.w / 2;
  const cy = part.y + part.h / 2;
  switch (part.mode) {
    case "flow-right": {
      const sp = Math.max(40, part.speed) * (0.75 + q.phase * 0.5);
      const x = part.x + (((q.x0 + sp * tNow) % part.w) + part.w) % part.w;
      const y = part.y + reflect(q.y0 + Math.sin(tNow * 2.4 + q.angle) * 14, part.h);
      return [x, y, 0.9];
    }
    case "flow-left": {
      const sp = Math.max(40, part.speed) * (0.75 + q.phase * 0.5);
      const x = part.x + (((q.x0 - sp * tNow) % part.w) + part.w) % part.w;
      const y = part.y + reflect(q.y0 + Math.sin(tNow * 2.4 + q.angle) * 14, part.h);
      return [x, y, 0.9];
    }
    case "orbit": {
      const omega = (part.speed / 58) * (1.35 - q.rad * 0.55);
      const ang = q.angle + omega * tNow;
      const rx = (part.w * 0.46) * q.rad;
      const ry = (part.h * 0.44) * q.rad;
      return [cx + rx * Math.cos(ang), cy + ry * Math.sin(ang), 0.9];
    }
    case "explode": {
      const period = Math.max(1.2, 220 / Math.max(45, part.speed));
      const u = ((tNow / period) + q.phase) % 1;
      const dist = easeOutCubic(u);
      const x = cx + Math.cos(q.angle) * (part.w * 0.48) * dist;
      const y = cy + Math.sin(q.angle) * (part.h * 0.48) * dist;
      const alpha = Math.min(1, u * 6, (1 - u) * 3.5);
      return [x, y, alpha];
    }
    default: {
      const x = part.x + reflect(q.x0 + q.vx * tNow, part.w);
      const y = part.y + reflect(q.y0 + q.vy * tNow, part.h);
      return [x, y, 0.88];
    }
  }
}

function PartView({
  part,
  lp,
  clipId,
  age,
  since,
  palette,
  still,
  iconName,
  explore,
}: {
  part: Part;
  lp: number;
  clipId: string;
  age: number;
  since: number;
  palette: ThemePalette;
  still: boolean;
  iconName?: string;
  explore?: ExploreOverrides;
}) {
  if (lp <= 0) return null;
  const done = lp >= 1;
  const tc = (hex: string | undefined) => resolveThemeColor(hex, palette) ?? hex ?? "";
  switch (part.type) {
    case "stroke": {
      const color = tc(part.color);
      const dash = part.dashed && done ? "10 8" : done ? undefined : "1 1";
      const blendMode = part.blend ? (palette.dark ? "screen" : "multiply") : undefined;
      const opacity = part.blend && palette.dark ? (part.opacity ?? 0.55) * 0.65 : part.opacity;
      return (
        <path
          d={part.d}
          fill="none"
          stroke={color}
          strokeWidth={part.width}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={opacity}
          pathLength={done ? undefined : 1}
          strokeDasharray={dash}
          strokeDashoffset={done ? undefined : 1 - lp}
          style={blendMode ? { mixBlendMode: blendMode } : undefined}
        />
      );
    }
    case "fill": {
      const color = tc(part.color);
      const op = part.opacity ?? 1;
      if (!part.origin) return <path d={part.d} fill={color} stroke="none" opacity={op * lp} />;
      const [ox, oy] = part.origin;
      const s = done ? 1 : 0.5 + 0.5 * springOut(lp);
      return <path d={part.d} fill={color} stroke="none" opacity={op} transform={s === 1 ? undefined : `translate(${ox} ${oy}) scale(${s}) translate(${-ox} ${-oy})`} />;
    }
    case "text": {
      const n = part.lines.length;
      const lh = part.size * part.lineHeight;
      const color = tc(part.color);
      const halo = part.halo ? tc(part.halo) : undefined;
      const rise = !done && !still ? (1 - easeOutCubic(clamp01(lp * 2.6))) * 9 : 0;
      return (
        <g transform={rise > 0.2 ? `translate(0 ${rise.toFixed(1)})` : undefined}>
          {!done && (
            <clipPath id={clipId}>
              {part.lines.map((_, i) => {
                const w = part.widths[i] ?? 0;
                const x0 = part.anchor === "middle" ? part.x - w / 2 : part.x;
                const f = clamp01(lp * n - i);
                return <rect key={i} x={x0 - 8} y={part.y + i * lh - part.size * 1.05} width={(w + 20) * f} height={lh + part.size * 0.35} />;
              })}
            </clipPath>
          )}
          <text
            x={part.x}
            y={part.y}
            fontSize={part.size}
            fill={color}
            textAnchor={part.anchor}
            fontWeight={part.weight}
            className="board-text"
            clipPath={done ? undefined : `url(#${clipId})`}
            stroke={halo}
            strokeWidth={halo ? Math.max(4, part.size * 0.14) : undefined}
            strokeLinejoin={halo ? "round" : undefined}
            paintOrder={halo ? "stroke" : undefined}
          >
            {part.lines.map((l, i) => (
              <tspan key={i} x={part.x} dy={i === 0 ? 0 : lh}>
                {l}
              </tspan>
            ))}
          </text>
        </g>
      );
    }
    case "icon": {
      const color = tc(part.color);
      if (iconName && hasRichActor(iconName)) {
        const liveAge = explore ? effectiveSimTime(age, still, explore) : age;
        return <RichActor name={iconName} x={part.x} y={part.y} size={part.size} color={color} lp={lp} age={liveAge} still={still} palette={palette} uid={clipId} />;
      }
      const n = part.nodes.length;
      const s = part.size / 24;
      return (
        <g transform={`translate(${part.x} ${part.y}) scale(${s})`} fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round">
          {part.nodes.map(([tag, attrs], i) => {
            const f = clamp01(lp * n - i);
            if (f <= 0) return null;
            const finished = f >= 1;
            return createElement(tag, {
              key: i,
              ...attrs,
              vectorEffect: "non-scaling-stroke",
              strokeWidth: 4,
              pathLength: finished ? undefined : 1,
              strokeDasharray: finished ? undefined : "1 1",
              strokeDashoffset: finished ? undefined : 1 - f,
            });
          })}
        </g>
      );
    }
    case "dot": {
      const [x, y] = pointAlong(part.trail, lp);
      const fade = Math.min(1, lp * 10, (1 - lp) * 7);
      const color = tc(part.color);
      const wash = part.token ? tc(part.token.wash) : color;
      return (
        <g opacity={fade}>
          {[1, 2, 3, 4, 5, 6, 7].map((i) => {
            const [tx, ty] = pointAlong(part.trail, Math.max(0, lp - i * 0.02));
            return <circle key={i} cx={tx} cy={ty} r={part.r * (1 - i / 9)} fill={color} opacity={0.34 * (1 - i / 8)} />;
          })}
          {part.token ? (
            <Token x={x} y={y} color={color} wash={wash} icon={part.token.icon} label={part.token.label} />
          ) : (
            <>
              <circle cx={x} cy={y} r={part.r * 2.5} fill={color} opacity={0.16} />
              <circle cx={x} cy={y} r={part.r * 1.4} fill={color} opacity={0.35} />
              <circle cx={x} cy={y} r={part.r} fill={color} />
              <circle cx={x} cy={y} r={part.r * 0.42} fill="#ffffff" opacity={0.85} />
            </>
          )}
        </g>
      );
    }
    case "stream": {
      // Continuous endless stream of glowing orbs, icons, or mini-pills flowing from start to end!
      const color = tc(part.color);
      const wash = tc(part.wash);
      const ramp = clamp01(lp * 2.5);
      const tNow = effectiveSimTime(since, still, explore) * part.speed * 0.44;
      const hasToken = !!part.icon || !!part.label;
      return (
        <g opacity={ramp}>
          {Array.from({ length: part.count }, (_, i) => {
            const u = ((tNow + i / part.count) % 1 + 1) % 1;
            const fade = Math.min(1, u * 7, (1 - u) * 7);
            if (fade <= 0.01) return null;
            const [x, y] = pointAlong(part.trail, u);
            return (
              <g key={i} opacity={fade}>
                {!still &&
                  [1, 2, 3].map((k) => {
                    const [tx, ty] = pointAlong(part.trail, Math.max(0, u - k * 0.024));
                    return <circle key={k} cx={tx.toFixed(1)} cy={ty.toFixed(1)} r={(hasToken ? 9 - k * 2 : 7 - k * 1.5).toFixed(1)} fill={color} opacity={0.3 * (1 - k / 4)} />;
                  })}
                {hasToken ? (
                  <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(0.76)`}>
                    <Token x={0} y={0} color={color} wash={wash} icon={part.icon} label={part.label} />
                  </g>
                ) : (
                  <>
                    <circle cx={x.toFixed(1)} cy={y.toFixed(1)} r={16} fill={color} opacity={palette.dark ? 0.24 : 0.14} />
                    <circle cx={x.toFixed(1)} cy={y.toFixed(1)} r={8.5} fill={color} />
                    <circle cx={x.toFixed(1)} cy={y.toFixed(1)} r={3.5} fill="#ffffff" opacity={0.9} />
                  </>
                )}
              </g>
            );
          })}
        </g>
      );
    }
    case "beam": {
      // Dramatic luminous ray or undulating wave-beam shooting from A → B with racing wavefront pulses!
      const color = tc(part.color);
      const p1 = part.trail[0];
      const p2 = part.trail[part.trail.length - 1];
      if (!p1 || !p2) return null;
      const dx = p2[0] - p1[0];
      const dy = p2[1] - p1[1];
      const dist = Math.hypot(dx, dy) || 1;
      const nx = -dy / dist;
      const ny = dx / dist;
      const steps = part.wavy ? 44 : 18;
      const tLive = effectiveSimTime(since, still, explore);
      const phase = still ? 0 : tLive * part.speed * 7.5;
      const cycles = Math.max(2, Math.round(dist / 95));
      const amp = part.wavy ? Math.min(20, Math.max(10, dist * 0.032)) : 0;
      const revealFrac = done ? 1 : easeOutCubic(lp);
      let d = "";
      const sampled: [number, number][] = [];
      for (let i = 0; i <= steps; i++) {
        const u = (i / steps) * revealFrac;
        const [bx, by] = pointAlong(part.trail, u);
        const env = Math.min(1, u * 7, (1 - u) * 7);
        const off = amp ? Math.sin(u * cycles * Math.PI * 2 - phase) * amp * env : 0;
        const px = bx + nx * off;
        const py = by + ny * off;
        sampled.push([px, py]);
        d += `${i ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)} `;
      }
      const head = sampled[sampled.length - 1] ?? p2;
      const pulsePhase1 = still ? 0.5 : (tLive * part.speed * 0.72) % 1;
      const pulsePhase2 = still ? 0.0 : (tLive * part.speed * 0.72 + 0.5) % 1;
      const impactPulse = done && !still ? 0.5 + 0.5 * Math.sin(tLive * 6.5) : 0;
      return (
        <g>
          {/* Outer glowing energy sheath */}
          <path d={d.trim()} fill="none" stroke={color} strokeWidth={24} strokeLinecap="round" strokeLinejoin="round" opacity={palette.dark ? 0.22 : 0.14} />
          <path d={d.trim()} fill="none" stroke={color} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" opacity={0.42} />
          {/* Crisp core beam */}
          <path d={d.trim()} fill="none" stroke={color} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />
          <path d={d.trim()} fill="none" stroke="#ffffff" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" opacity={0.75} />
          {/* Racing luminous wavefront pulses */}
          {!still &&
            done &&
            [pulsePhase1, pulsePhase2].map((u, idx) => {
              const [px, py] = pointAlong(part.trail, u);
              const env = Math.min(1, u * 7, (1 - u) * 7);
              const off = amp ? Math.sin(u * cycles * Math.PI * 2 - phase) * amp * env : 0;
              const rx = px + nx * off;
              const ry = py + ny * off;
              return (
                <g key={idx} opacity={env}>
                  <circle cx={rx.toFixed(1)} cy={ry.toFixed(1)} r={17} fill={color} opacity={0.28} />
                  <circle cx={rx.toFixed(1)} cy={ry.toFixed(1)} r={8} fill={color} />
                  <circle cx={rx.toFixed(1)} cy={ry.toFixed(1)} r={3.8} fill="#ffffff" />
                </g>
              );
            })}
          {/* Leading wavefront / arrival impact glow */}
          <circle cx={head[0].toFixed(1)} cy={head[1].toFixed(1)} r={(14 + impactPulse * 10).toFixed(1)} fill={color} opacity={done ? 0.22 * (1 - impactPulse * 0.5) : 0.35} />
          <circle cx={head[0].toFixed(1)} cy={head[1].toFixed(1)} r={6.5} fill="#ffffff" opacity={done ? 0.7 : 0.95} />
        </g>
      );
    }
    case "field": {
      // Live animated field: warped spacetime grid, concentric ripples, rotating rays, or magnetic dipole loops!
      const color = tc(part.color);
      const tint = tc(part.tint);
      const cx = part.x + part.w / 2;
      const cy = part.y + part.h / 2;
      const tNow = effectiveSimTime(since, still, explore) * (explore?.freqMul ?? 1);
      const fade = clamp01(lp * 2.2);

      if (part.mode === "spacetime") {
        // Warped 2D gravity mesh with expanding concentric ripples!
        const cols = 10;
        const rows = 6;
        const maxR = Math.min(part.w, part.h) * 0.46;
        const warp = (gx: number, gy: number): [number, number] => {
          const dx = gx - cx;
          const dy = gy - cy;
          const dist = Math.hypot(dx, dy);
          const norm = dist / (maxR || 1);
          // Central gravity well depression + outward propagating gravitational wave ripple
          const well = 34 * Math.exp(-norm * norm * 1.4) * lp;
          const ripple = Math.sin(norm * 8.5 - tNow * 4.2) * Math.exp(-norm * 0.75) * 11 * lp;
          return [gx, gy + well + ripple];
        };
        const hPaths: string[] = [];
        for (let r = 0; r <= rows; r++) {
          let d = "";
          for (let c = 0; c <= cols * 2; c++) {
            const [wx, wy] = warp(part.x + (c / (cols * 2)) * part.w, part.y + (r / rows) * part.h);
            d += `${c ? "L" : "M"}${wx.toFixed(1)} ${wy.toFixed(1)} `;
          }
          hPaths.push(d);
        }
        const vPaths: string[] = [];
        for (let c = 0; c <= cols; c++) {
          let d = "";
          for (let r = 0; r <= rows * 2; r++) {
            const [wx, wy] = warp(part.x + (c / cols) * part.w, part.y + (r / (rows * 2)) * part.h);
            d += `${r ? "L" : "M"}${wx.toFixed(1)} ${wy.toFixed(1)} `;
          }
          vPaths.push(d);
        }
        return (
          <g opacity={fade}>
            {hPaths.map((d, i) => (
              <path key={`h${i}`} d={d} fill="none" stroke={color} strokeWidth={2} opacity={palette.dark ? 0.58 : 0.45} />
            ))}
            {vPaths.map((d, i) => (
              <path key={`v${i}`} d={d} fill="none" stroke={color} strokeWidth={1.8} opacity={palette.dark ? 0.44 : 0.34} />
            ))}
            {/* Expanding gravitational ripple rings */}
            {[0, 0.33, 0.66].map((off, i) => {
              const q = (tNow * 0.55 + off) % 1;
              return (
                <ellipse
                  key={`r${i}`}
                  cx={cx}
                  cy={cy + 20 * lp}
                  rx={(part.w * 0.48 * q).toFixed(1)}
                  ry={(part.h * 0.4 * q).toFixed(1)}
                  fill="none"
                  stroke={color}
                  strokeWidth={3.5 * (1 - q * 0.6)}
                  opacity={0.78 * (1 - q)}
                />
              );
            })}
            {/* Central mass core sitting in the curved well */}
            <circle cx={cx} cy={cy + 16 * lp} r={22} fill={tint} stroke={color} strokeWidth={3} />
            <circle cx={cx} cy={cy + 16 * lp} r={10} fill={color} opacity={0.85} />
          </g>
        );
      }

      if (part.mode === "magnetic") {
        // Animated dipole field loops with traveling directional beads
        const rxMax = part.w * 0.44;
        const ryMax = part.h * 0.45;
        return (
          <g opacity={fade}>
            {[0.45, 0.72, 1].map((scale, idx) => {
              const rx = rxMax * scale;
              const ry = ryMax * scale;
              const topY = cy - ry * 0.55;
              const botY = cy + ry * 0.55;
              const ang = (tNow * (1.4 - idx * 0.2) + idx * 1.1) % (Math.PI * 2);
              return (
                <g key={idx}>
                  <ellipse cx={cx} cy={topY} rx={rx} ry={ry * 0.48} fill="none" stroke={color} strokeWidth={2.5} strokeDasharray="8 6" opacity={0.62} />
                  <ellipse cx={cx} cy={botY} rx={rx} ry={ry * 0.48} fill="none" stroke={color} strokeWidth={2.5} strokeDasharray="8 6" opacity={0.62} />
                  {!still && (
                    <>
                      <circle cx={(cx + rx * Math.cos(ang)).toFixed(1)} cy={(topY + ry * 0.48 * Math.sin(ang)).toFixed(1)} r={5.5} fill={color} />
                      <circle cx={(cx + rx * Math.cos(-ang)).toFixed(1)} cy={(botY + ry * 0.48 * Math.sin(-ang)).toFixed(1)} r={5.5} fill={color} />
                    </>
                  )}
                </g>
              );
            })}
            <rect x={cx - 46} y={cy - 16} width={92} height={32} rx={8} fill={tint} stroke={color} strokeWidth={3} />
            <text x={cx - 22} y={cy + 7} fontSize={20} fill={color} textAnchor="middle" fontWeight={700} className="board-text">
              N
            </text>
            <text x={cx + 22} y={cy + 7} fontSize={20} fill={color} textAnchor="middle" fontWeight={700} className="board-text">
              S
            </text>
          </g>
        );
      }

      if (part.mode === "blackhole") {
        // Gargantua-style animated black hole field: lensed arches, swirling accretion vortex & inward-spiraling matter!
        const rx = part.w * 0.44;
        const ry = part.h * 0.16;
        const rH = Math.min(part.w, part.h) * 0.18;
        const orange = tc("#ea580c");
        const purple = tc("#7c3aed");
        const pulse = 1 + 0.04 * Math.sin(tNow * 3.8);
        return (
          <g opacity={fade}>
            {/* Subtle gravitational lensing aura */}
            <ellipse cx={cx} cy={cy} rx={rx * 1.05} ry={part.h * 0.44} fill={purple} opacity={palette.dark ? 0.12 : 0.07} />
            {/* Lensed top & bottom light arches */}
            <path
              d={`M${(cx - rH * 1.8).toFixed(1)} ${cy.toFixed(1)} A${(rH * 1.8).toFixed(1)} ${(rH * 1.65).toFixed(1)} 0 0 1 ${(cx + rH * 1.8).toFixed(1)} ${cy.toFixed(1)}`}
              fill="none"
              stroke={orange}
              strokeWidth={6}
              opacity={0.78}
            />
            <path
              d={`M${(cx - rH * 1.55).toFixed(1)} ${cy.toFixed(1)} A${(rH * 1.55).toFixed(1)} ${(rH * 1.38).toFixed(1)} 0 0 1 ${(cx + rH * 1.55).toFixed(1)} ${cy.toFixed(1)}`}
              fill="none"
              stroke="#fef08a"
              strokeWidth={2.5}
              opacity={0.85}
            />
            <path
              d={`M${(cx - rH * 1.45).toFixed(1)} ${(cy + 4).toFixed(1)} A${(rH * 1.45).toFixed(1)} ${(rH * 1.1).toFixed(1)} 0 0 0 ${(cx + rH * 1.45).toFixed(1)} ${(cy + 4).toFixed(1)}`}
              fill="none"
              stroke={orange}
              strokeWidth={4}
              opacity={0.55}
            />
            {/* Back accretion bands */}
            <g transform={`rotate(-11 ${cx.toFixed(1)} ${cy.toFixed(1)})`}>
              <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={orange} strokeWidth={11} opacity={0.35} />
              <ellipse cx={cx} cy={cy} rx={rx * 0.8} ry={ry * 0.78} fill="none" stroke="#fbbf24" strokeWidth={5} opacity={0.62} />
            </g>
            {/* Pitch-black Event Horizon & blazing photon ring */}
            <circle cx={cx} cy={cy} r={(rH * 1.18 * pulse).toFixed(1)} fill={orange} opacity={0.32} />
            <circle cx={cx} cy={cy} r={rH.toFixed(1)} fill="#020617" stroke="#fde047" strokeWidth={3} />
            {/* Front accretion sweep + 12 spiraling glowing plasma particles */}
            <g transform={`rotate(-11 ${cx.toFixed(1)} ${cy.toFixed(1)})`}>
              <path
                d={`M${(cx - rx).toFixed(1)} ${cy.toFixed(1)} A${rx.toFixed(1)} ${ry.toFixed(1)} 0 0 0 ${(cx + rx).toFixed(1)} ${cy.toFixed(1)}`}
                fill="none"
                stroke={orange}
                strokeWidth={9}
                strokeLinecap="round"
                opacity={0.88}
              />
              <path
                d={`M${(cx - rx * 0.82).toFixed(1)} ${cy.toFixed(1)} A${(rx * 0.82).toFixed(1)} ${(ry * 0.8).toFixed(1)} 0 0 0 ${(cx + rx * 0.82).toFixed(1)} ${cy.toFixed(1)}`}
                fill="none"
                stroke="#fef08a"
                strokeWidth={3.5}
                strokeLinecap="round"
                opacity={0.92}
              />
              {!still &&
                Array.from({ length: 12 }, (_, i) => {
                  const u = (tNow * 0.38 + i / 12) % 1;
                  const radFrac = 1.05 - u * 0.65;
                  const ang = tNow * (2.2 + (1 - radFrac) * 2.5) + i * 1.7;
                  const px = cx + rx * radFrac * Math.cos(ang);
                  const py = cy + ry * radFrac * Math.sin(ang);
                  const inFront = Math.sin(ang) > -0.15;
                  return inFront ? (
                    <circle key={i} cx={px.toFixed(1)} cy={py.toFixed(1)} r={(3.2 + (1 - u) * 2.2).toFixed(1)} fill={i % 3 === 0 ? "#fef08a" : i % 2 === 0 ? orange : purple} opacity={Math.sin(Math.PI * u) * 0.95} />
                  ) : null;
                })}
            </g>
          </g>
        );
      }

      if (part.mode === "prism") {
        // White light beam refracting through a glass prism into 6 animated rainbow spectral waves!
        const pCx = part.x + part.w * 0.42;
        const pCy = cy + part.h * 0.04;
        const triR = Math.min(part.w * 0.22, part.h * 0.42);
        const top: [number, number] = [pCx, pCy - triR];
        const bl: [number, number] = [pCx - triR * 0.92, pCy + triR * 0.72];
        const br: [number, number] = [pCx + triR * 0.92, pCy + triR * 0.72];
        const inHit: [number, number] = [pCx - triR * 0.46, pCy - triR * 0.14];
        const startPt: [number, number] = [part.x + 8, pCy + triR * 0.18];
        const rainbow = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#3b82f6", "#8b5cf6"];
        const beamColor = palette.dark ? "#f8fafc" : "#1e293b";
        const rightX = part.x + part.w - 8;
        return (
          <g opacity={fade}>
            {/* Incoming white light beam + animated photon pulses */}
            <line x1={startPt[0]} y1={startPt[1]} x2={inHit[0]} y2={inHit[1]} stroke={beamColor} strokeWidth={11} strokeLinecap="round" opacity={0.18} />
            <line x1={startPt[0]} y1={startPt[1]} x2={inHit[0]} y2={inHit[1]} stroke={beamColor} strokeWidth={4.5} strokeLinecap="round" />
            {!still &&
              [0, 0.5].map((off, i) => {
                const u = (tNow * 1.1 + off) % 1;
                const bx = startPt[0] + (inHit[0] - startPt[0]) * u;
                const by = startPt[1] + (inHit[1] - startPt[1]) * u;
                return <circle key={i} cx={bx.toFixed(1)} cy={by.toFixed(1)} r={5.5} fill={palette.dark ? "#ffffff" : "#fbbf24"} opacity={0.9} />;
              })}
            {/* Dispersed animated spectral sine rays */}
            {rainbow.map((col, i) => {
              const frac = (i / (rainbow.length - 1)) - 0.5;
              const outHit: [number, number] = [pCx + triR * (0.38 + i * 0.06), pCy + frac * triR * 0.52];
              const endY = pCy + frac * part.h * 0.76 + part.h * 0.06;
              // Internal glass dispersion line
              const steps = 20;
              let d = `M${outHit[0].toFixed(1)} ${outHit[1].toFixed(1)}`;
              const freq = 2.4 + i * 0.55;
              for (let s = 1; s <= steps; s++) {
                const u = s / steps;
                const x = outHit[0] + (rightX - outHit[0]) * u;
                const baseY = outHit[1] + (endY - outHit[1]) * u;
                const wave = Math.sin(u * freq * Math.PI * 2 - tNow * (5.2 + i * 0.6)) * (3.5 + u * 3);
                d += ` L${x.toFixed(1)} ${(baseY + wave).toFixed(1)}`;
              }
              return (
                <g key={i}>
                  <line x1={inHit[0]} y1={inHit[1]} x2={outHit[0]} y2={outHit[1]} stroke={col} strokeWidth={2.4} opacity={0.55} />
                  <path d={d} fill="none" stroke={col} strokeWidth={4.2} strokeLinecap="round" opacity={0.9} />
                </g>
              );
            })}
            {/* Translucent glass prism triangle */}
            <polygon
              points={`${top[0].toFixed(1)},${top[1].toFixed(1)} ${bl[0].toFixed(1)},${bl[1].toFixed(1)} ${br[0].toFixed(1)},${br[1].toFixed(1)}`}
              fill={palette.dark ? "#38bdf8" : "#e0f2fe"}
              fillOpacity={palette.dark ? 0.16 : 0.42}
              stroke={palette.dark ? "#bae6fd" : "#0284c7"}
              strokeWidth={3.5}
              strokeLinejoin="round"
            />
            {/* Prism specular edge highlight */}
            <line x1={top[0] - 4} y1={top[1] + 18} x2={bl[0] + 18} y2={bl[1] - 12} stroke="#ffffff" strokeWidth={3} strokeLinecap="round" opacity={0.65} />
          </g>
        );
      }

      if (part.mode === "interference") {
        // Dual coherent wave sources emitting overlapping constructive/destructive wave fronts!
        const s1x = cx - part.w * 0.21;
        const s2x = cx + part.w * 0.21;
        const maxR = Math.min(part.w * 0.44, part.h * 0.47);
        const col2 = tc("#7c3aed");
        return (
          <g opacity={fade}>
            {[s1x, s2x].map((sx, si) => (
              <g key={si}>
                {[0, 0.2, 0.4, 0.6, 0.8].map((off, i) => {
                  const q = (tNow * 0.52 + off) % 1;
                  const r = maxR * q;
                  return (
                    <circle
                      key={i}
                      cx={sx.toFixed(1)}
                      cy={cy.toFixed(1)}
                      r={r.toFixed(1)}
                      fill="none"
                      stroke={si === 0 ? color : col2}
                      strokeWidth={(1.4 + 3.4 * (1 - q)).toFixed(1)}
                      opacity={(0.78 * (1 - q)).toFixed(2)}
                    />
                  );
                })}
                <circle cx={sx} cy={cy} r={10} fill={si === 0 ? color : col2} />
                <circle cx={sx} cy={cy} r={4} fill="#ffffff" opacity={0.85} />
              </g>
            ))}
            {/* Constructive-interference antinode glints pulsing down the central bisector */}
            {!still &&
              [-2, -1, 0, 1, 2].map((k) => {
                const py = cy + k * (part.h * 0.16);
                const pulse = 0.5 + 0.5 * Math.sin(tNow * 5.5 - Math.abs(k) * 1.1);
                return (
                  <g key={k} opacity={0.25 + 0.7 * pulse}>
                    <circle cx={cx} cy={py.toFixed(1)} r={(5 + pulse * 5).toFixed(1)} fill="#facc15" opacity={0.35} />
                    <circle cx={cx} cy={py.toFixed(1)} r={(3 + pulse * 2).toFixed(1)} fill="#fde047" />
                  </g>
                );
              })}
          </g>
        );
      }

      if (part.mode === "vector_field") {
        // 3Blue1Brown-style flowing 2D vector field grid + glowing streamline tracers!
        const cols = 7;
        const rows = 5;
        const dxCell = part.w / cols;
        const dyCell = part.h / rows;
        const lenMax = Math.min(dxCell, dyCell) * 0.36;
        const vecAt = (x: number, y: number): [number, number] => {
          const nx = (x - cx) / (part.w * 0.5);
          const ny = (y - cy) / (part.h * 0.5);
          // Smooth dynamic swirl + harmonic ripple vector field
          const vx = -ny * 0.85 + Math.cos(nx * 2.2 + tNow * 1.3) * 0.45;
          const vy = nx * 0.85 + Math.sin(ny * 2.2 - tNow * 1.3) * 0.45;
          return [vx, vy];
        };
        const paletteRamp = [tc("#2563eb"), tc("#15803d"), tc("#ea580c"), tc("#7c3aed")];
        return (
          <g opacity={fade}>
            {Array.from({ length: rows }, (_, r) =>
              Array.from({ length: cols }, (_, c) => {
                const gx = part.x + (c + 0.5) * dxCell;
                const gy = part.y + (r + 0.5) * dyCell;
                const [vx, vy] = vecAt(gx, gy);
                const mag = Math.hypot(vx, vy) || 1;
                const ux = vx / mag;
                const uy = vy / mag;
                const len = lenMax * clamp01(0.45 + mag * 0.48) * lp;
                const x1 = gx - ux * len * 0.45;
                const y1 = gy - uy * len * 0.45;
                const x2 = gx + ux * len * 0.55;
                const y2 = gy + uy * len * 0.55;
                const head = 7;
                const hx1 = x2 - ux * head - uy * head * 0.55;
                const hy1 = y2 - uy * head + ux * head * 0.55;
                const hx2 = x2 - ux * head + uy * head * 0.55;
                const hy2 = y2 - uy * head - ux * head * 0.55;
                const col = paletteRamp[Math.min(paletteRamp.length - 1, Math.floor(mag * 1.8))];
                return (
                  <g key={`${r}_${c}`} stroke={col} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" opacity={0.85}>
                    <line x1={x1.toFixed(1)} y1={y1.toFixed(1)} x2={x2.toFixed(1)} y2={y2.toFixed(1)} />
                    <path d={`M${hx1.toFixed(1)} ${hy1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)} L${hx2.toFixed(1)} ${hy2.toFixed(1)}`} fill="none" />
                  </g>
                );
              }),
            )}
            {/* Luminous flow particles drifting along field streamlines */}
            {!still &&
              Array.from({ length: 6 }, (_, i) => {
                const ang = tNow * 1.15 + (i * Math.PI * 2) / 6;
                const rad = 0.24 + (i % 3) * 0.14;
                const px = cx + part.w * rad * Math.cos(ang);
                const py = cy + part.h * rad * Math.sin(ang);
                return (
                  <g key={`p${i}`}>
                    <circle cx={px.toFixed(1)} cy={py.toFixed(1)} r={9} fill={color} opacity={0.22} />
                    <circle cx={px.toFixed(1)} cy={py.toFixed(1)} r={4.5} fill="#ffffff" stroke={color} strokeWidth={2} />
                  </g>
                );
              })}
          </g>
        );
      }

      if (part.mode === "rays") {
        // Rotating radiant energy beams & pulsing core
        const maxR = Math.min(part.w, part.h) * 0.46;
        const rot = still ? 0 : (tNow * 24) % 360;
        return (
          <g opacity={fade}>
            <circle cx={cx} cy={cy} r={(maxR * (0.45 + 0.08 * Math.sin(tNow * 3.5))).toFixed(1)} fill={tint} opacity={0.7} />
            <g transform={`rotate(${rot.toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)})`} stroke={color} strokeLinecap="round">
              {Array.from({ length: 12 }, (_, i) => {
                const ang = (i * Math.PI * 2) / 12;
                const r0 = maxR * 0.34;
                const r1 = maxR * (0.78 + 0.2 * Math.sin(tNow * 4 + i * 1.4));
                return (
                  <line
                    key={i}
                    x1={(cx + r0 * Math.cos(ang)).toFixed(1)}
                    y1={(cy + r0 * Math.sin(ang)).toFixed(1)}
                    x2={(cx + r1 * Math.cos(ang)).toFixed(1)}
                    y2={(cy + r1 * Math.sin(ang)).toFixed(1)}
                    strokeWidth={i % 2 === 0 ? 4 : 2.5}
                    opacity={i % 2 === 0 ? 0.85 : 0.5}
                  />
                );
              })}
            </g>
            <circle cx={cx} cy={cy} r={(maxR * 0.26).toFixed(1)} fill={color} opacity={0.9} />
            <circle cx={cx} cy={cy} r={(maxR * 0.12).toFixed(1)} fill="#ffffff" opacity={0.8} />
          </g>
        );
      }

      // Default: continuous expanding concentric wave ripples!
      return (
        <g opacity={fade}>
          {[0, 0.2, 0.4, 0.6, 0.8].map((off, i) => {
            const q = (tNow * 0.48 + off) % 1;
            return (
              <ellipse
                key={i}
                cx={cx}
                cy={cy}
                rx={(part.w * 0.47 * q).toFixed(1)}
                ry={(part.h * 0.45 * q).toFixed(1)}
                fill="none"
                stroke={color}
                strokeWidth={(1.5 + 4.5 * (1 - q)).toFixed(1)}
                strokeDasharray={i % 2 === 1 ? "12 8" : undefined}
                opacity={(0.85 * (1 - q)).toFixed(2)}
              />
            );
          })}
          <circle cx={cx} cy={cy} r={(16 + 4 * Math.sin(tNow * 4)).toFixed(1)} fill={tint} stroke={color} strokeWidth={3} />
          <circle cx={cx} cy={cy} r={6} fill={color} />
        </g>
      );
    }
    case "flow": {
      // Staggered glowing packets keep streaming along finished arrows/cycles so flow feels genuinely alive.
      if (!done || age <= 0 || still) return null;
      const color = tc(part.color);
      return (
        <g fill="none" strokeLinecap="round">
          {[0, PACKET_EVERY * 0.48].map((delay, idx) => {
            const t = age - delay;
            if (t <= 0) return null;
            const phase = (t % PACKET_EVERY) / PACKET_TRAVEL;
            if (phase >= 1) return null;
            const offset = PACKET - easeInOutCubic(phase) * (1 + PACKET * 2);
            const fade = Math.min(1, t / 0.45, phase * 8, (1 - phase) * 6);
            return (
              <g key={idx} opacity={fade}>
                <path d={part.d} pathLength={1} stroke={color} strokeWidth={24} opacity={palette.dark ? 0.24 : 0.16} strokeDasharray={`${PACKET * 1.7} 3`} strokeDashoffset={offset + PACKET * 0.3} />
                <path d={part.d} pathLength={1} stroke={color} strokeWidth={10.5} opacity={0.95} strokeDasharray={`${PACKET} 3`} strokeDashoffset={offset} />
                <path d={part.d} pathLength={1} stroke="#ffffff" strokeWidth={3.8} opacity={0.9} strokeDasharray={`${PACKET * 0.48} 3`} strokeDashoffset={offset - PACKET * 0.2} />
              </g>
            );
          })}
        </g>
      );
    }
    case "tracer": {
      // 3Blue1Brown-style plot visualizer: live sliding tangent line, animated Riemann integral bars, or glowing tracer bead!
      if (!done || age <= 0.1 || part.trail.length < 2) return null;
      const color = tc(part.color);
      const orange = tc("#ea580c");
      const green = tc("#15803d");

      if (part.mode === "area" && part.axisY !== undefined) {
        // Animated Riemann integral rectangles rising cleanly under the curve!
        const bars = 14;
        const nPts = part.trail.length;
        const sweep = still ? 1 : clamp01((age - 0.1) / 1.45);
        return (
          <g>
            {Array.from({ length: bars }, (_, i) => {
              const i0 = Math.floor((i / bars) * (nPts - 1));
              const i1 = Math.floor(((i + 1) / bars) * (nPts - 1));
              const [x0, y0] = part.trail[i0];
              const [x1, y1] = part.trail[Math.min(nPts - 1, i1)];
              const ym = (y0 + y1) / 2;
              const grow = springOut(clamp01((sweep * bars - i * 0.7) / 2.2));
              if (grow <= 0.01) return null;
              const curY = part.axisY! + (ym - part.axisY!) * grow;
              const ry = Math.min(curY, part.axisY!);
              const rh = Math.abs(part.axisY! - curY);
              return (
                <rect
                  key={i}
                  x={x0.toFixed(1)}
                  y={ry.toFixed(1)}
                  width={Math.max(2, x1 - x0 - 2).toFixed(1)}
                  height={rh.toFixed(1)}
                  rx={2}
                  fill={i % 2 === 0 ? color : green}
                  fillOpacity={palette.dark ? 0.28 : 0.22}
                  stroke={color}
                  strokeWidth={1.6}
                  opacity={0.85}
                />
              );
            })}
          </g>
        );
      }

      if (part.mode === "tangent") {
        // Live sliding tangent line & rise/run slope triangle!
        const tLive = effectiveSimTime(Math.max(0, age - 0.1), still, explore);
        const u =
          explore?.scrub !== null && explore?.scrub !== undefined
            ? 0.08 + 0.84 * explore.scrub
            : still
              ? 0.62
              : 0.12 + 0.76 * (0.5 - 0.5 * Math.cos(tLive * 1.15));
        const [x, y] = pointAlong(part.trail, u);
        const [xa, ya] = pointAlong(part.trail, Math.max(0, u - 0.02));
        const [xb, yb] = pointAlong(part.trail, Math.min(1, u + 0.02));
        const dx = xb - xa;
        const dy = yb - ya;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        const span = 78;
        const triRun = 46;
        const triRise = dx !== 0 ? (dy / dx) * triRun : 0;
        return (
          <g>
            {/* Dashed rise/run slope triangle */}
            {Math.abs(triRise) < 110 && (
              <path
                d={`M${x.toFixed(1)} ${y.toFixed(1)} L${(x + triRun).toFixed(1)} ${y.toFixed(1)} L${(x + triRun).toFixed(1)} ${(y + triRise).toFixed(1)}`}
                fill="none"
                stroke={green}
                strokeWidth={2.5}
                strokeDasharray="6 4"
                opacity={0.85}
              />
            )}
            {/* Glowing tangent line */}
            <line
              x1={(x - ux * span).toFixed(1)}
              y1={(y - uy * span).toFixed(1)}
              x2={(x + ux * span).toFixed(1)}
              y2={(y + uy * span).toFixed(1)}
              stroke={orange}
              strokeWidth={4}
              strokeLinecap="round"
            />
            <circle cx={x} cy={y} r={14} fill={orange} opacity={0.25} />
            <circle cx={x} cy={y} r={7} fill={orange} stroke="#ffffff" strokeWidth={2} />
          </g>
        );
      }

      if (still && (explore?.scrub === null || explore?.scrub === undefined)) return null;
      const tLive = effectiveSimTime(Math.max(0, age - 0.1), still, explore);
      const phase = explore?.scrub !== null && explore?.scrub !== undefined ? explore.scrub : (tLive % TRACER_EVERY) / TRACER_TRAVEL;
      if (phase >= 1) return null;
      const u = explore?.scrub !== null && explore?.scrub !== undefined ? clamp01(phase) : easeInOutCubic(phase);
      const [x, y] = pointAlong(part.trail, u);
      const fade = explore?.scrub !== null && explore?.scrub !== undefined ? 1 : Math.min(1, phase * 7, (1 - phase) * 6);
      return (
        <g opacity={fade}>
          {part.axisY !== undefined && (
            <line x1={x} y1={y} x2={x} y2={part.axisY} stroke={color} strokeWidth={2} strokeDasharray="5 5" opacity={0.38} />
          )}
          {[1, 2, 3, 4].map((i) => {
            const [tx, ty] = pointAlong(part.trail, Math.max(0, u - i * 0.018));
            return <circle key={i} cx={tx} cy={ty} r={7 - i * 1.1} fill={color} opacity={0.28 * (1 - i / 5)} />;
          })}
          <circle cx={x} cy={y} r={14} fill={color} opacity={palette.dark ? 0.28 : 0.18} />
          <circle cx={x} cy={y} r={7} fill={color} />
          <circle cx={x} cy={y} r={3} fill="#ffffff" opacity={0.9} />
        </g>
      );
    }
    case "ripple": {
      const color = tc(part.color);
      return (
        <g>
          <ellipse cx={part.cx} cy={part.cy} rx={part.rx} ry={part.ry} fill={color} opacity={0.12 * Math.sin(Math.PI * lp)} />
          {[0, 0.22, 0.44].map((delay, i) => {
            const q = clamp01((lp - delay) / 0.56);
            if (q <= 0 || q >= 1) return null;
            const s = 1 + 0.52 * easeOutCubic(q);
            return <ellipse key={i} cx={part.cx} cy={part.cy} rx={part.rx * s} ry={part.ry * s} fill="none" stroke={color} strokeWidth={1.5 + 5.5 * (1 - q)} opacity={0.78 * (1 - q)} />;
          })}
          {!still && lp < 0.72 && (
            <g opacity={(1 - lp / 0.72) * 0.75} stroke={color} strokeWidth={3} strokeLinecap="round">
              {[0, 1, 2, 3, 4, 5].map((i) => {
                const ang = (i * Math.PI) / 3 + 0.25;
                const r0 = 1.06 + 0.25 * easeOutCubic(lp / 0.72);
                const r1 = r0 + 0.14 * (1 - lp / 0.72);
                return (
                  <line
                    key={i}
                    x1={(part.cx + part.rx * r0 * Math.cos(ang)).toFixed(1)}
                    y1={(part.cy + part.ry * r0 * Math.sin(ang)).toFixed(1)}
                    x2={(part.cx + part.rx * r1 * Math.cos(ang)).toFixed(1)}
                    y2={(part.cy + part.ry * r1 * Math.sin(ang)).toFixed(1)}
                  />
                );
              })}
            </g>
          )}
        </g>
      );
    }
    case "spotlight": {
      // Zero-filter SVG evenodd cutout that dims the rest of the board while framing the target.
      const env = lp < 0.14 ? easeOutCubic(lp / 0.14) : lp > 0.82 ? easeOutCubic((1 - lp) / 0.18) : 1;
      if (env <= 0.01) return null;
      const color = tc(part.color);
      const breathe = still ? 1 : 1 + 0.03 * Math.sin(since * 3.8);
      const rx = part.rx * breathe;
      const ry = part.ry * breathe;
      const cutout = `M-40 -40 H${BOARD_W + 40} V${BOARD_H + 40} H-40 Z M${(part.cx - rx).toFixed(1)} ${part.cy.toFixed(1)} A${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 0 ${(part.cx + rx).toFixed(1)} ${part.cy.toFixed(1)} A${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 0 ${(part.cx - rx).toFixed(1)} ${part.cy.toFixed(1)} Z`;
      const dashOff = still ? 0 : -since * 32;
      return (
        <g style={{ pointerEvents: "none" }}>
          <path d={cutout} fill={palette.dark ? "#000000" : "#111827"} fillRule="evenodd" opacity={(palette.dark ? 0.42 : 0.2) * env} />
          <ellipse cx={part.cx} cy={part.cy} rx={rx + 6} ry={ry + 6} fill="none" stroke={color} strokeWidth={12} opacity={0.14 * env} />
          <ellipse cx={part.cx} cy={part.cy} rx={rx} ry={ry} fill="none" stroke={color} strokeWidth={3.5} strokeDasharray="14 10" strokeDashoffset={dashOff} opacity={0.82 * env} />
        </g>
      );
    }
    case "bar": {
      // Grows up from the axis with elastic overshoot; the value counts up on top.
      const g = done ? 1 : Math.max(0, easeOutBack(clamp01(lp / 0.8)));
      const hh = part.h * Math.min(1.06, g);
      const top = part.base - hh;
      const k = clamp01(lp / 0.85);
      const shown = done || !part.value.num ? part.value.text : formatNumber(part.value.num, part.value.num.value * easeOutCubic(k));
      const color = tc(part.color);
      const tint = tc(part.tint);
      return (
        <g>
          {!done && (
            <clipPath id={clipId}>
              <rect x={part.x - 10} y={top - 6} width={part.w + 20} height={hh + 12} />
            </clipPath>
          )}
          <g clipPath={done ? undefined : `url(#${clipId})`}>
            <rect x={part.x + 2} y={top + 2} width={Math.max(4, part.w - 4)} height={Math.max(2, hh - 2)} rx={6} fill={color} opacity={palette.dark ? 0.2 : 0.12} />
            {part.hatch && <path d={part.hatch} fill="none" stroke={tint} strokeWidth={2.2} strokeLinecap="round" opacity={0.9} />}
            <path d={part.outline} fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
            {hh > 16 && <rect x={part.x + 6} y={top + 5} width={Math.max(4, part.w - 12)} height={4} rx={2} fill="#ffffff" opacity={palette.dark ? 0.28 : 0.52} />}
            {done && !still && hh > 36 && (() => {
              const u = (since * 0.45 + part.x * 0.002) % 2.4;
              if (u > 1) return null;
              const sy = part.base - hh * u;
              return <rect x={part.x + 4} y={sy.toFixed(1)} width={Math.max(4, part.w - 8)} height={12} rx={4} fill="#ffffff" opacity={(palette.dark ? 0.14 : 0.22) * Math.sin(Math.PI * u)} />;
            })()}
          </g>
          <text x={part.x + part.w / 2} y={top - part.value.size * 0.45} fontSize={part.value.size} fill={color} textAnchor="middle" fontWeight={700} className="board-text" opacity={clamp01(lp * 4)}>
            {shown}
          </text>
        </g>
      );
    }
    case "wedge": {
      // Sweeps open clockwise from 12 o'clock with subtle glossy highlight rim!
      const sweep = (part.a1 - part.a0) * (done ? 1 : easeOutCubic(lp));
      if (sweep < 0.002) return null;
      const at = (ang: number, rad = part.r) => `${(part.cx + rad * Math.sin(ang)).toFixed(1)} ${(part.cy - rad * Math.cos(ang)).toFixed(1)}`;
      const d =
        sweep >= Math.PI * 2 - 1e-3
          ? `M${part.cx} ${part.cy - part.r} A${part.r} ${part.r} 0 1 1 ${part.cx} ${part.cy + part.r} A${part.r} ${part.r} 0 1 1 ${part.cx} ${part.cy - part.r} Z`
          : `M${part.cx} ${part.cy} L${at(part.a0)} A${part.r} ${part.r} 0 ${sweep > Math.PI ? 1 : 0} 1 ${at(part.a0 + sweep)} Z`;
      const rimR = Math.max(8, part.r - 8);
      const rimD = sweep < Math.PI * 2 - 1e-3 ? `M${at(part.a0 + 0.06, rimR)} A${rimR} ${rimR} 0 ${sweep > Math.PI ? 1 : 0} 1 ${at(part.a0 + Math.max(0.06, sweep - 0.06), rimR)}` : "";
      return (
        <g>
          <path d={d} fill={tc(part.tint)} fillOpacity={0.9} stroke={tc(part.color)} strokeWidth={2.5} strokeLinejoin="round" />
          {rimD && sweep > 0.25 && <path d={rimD} fill="none" stroke="#ffffff" strokeWidth={2.4} strokeLinecap="round" opacity={palette.dark ? 0.22 : 0.45} />}
        </g>
      );
    }
    case "particles": {
      // Dynamic physics particles: bounce, directed flow, orbital swirl, or radial burst!
      const ps = particlesOf(part);
      const shown = done ? ps.length : Math.ceil(lp * ps.length);
      const color = tc(part.color);
      const showTrail = !still && (part.speed >= 100 || part.mode !== "bounce");
      return (
        <g>
          {ps.slice(0, shown).map((q, i) => {
            const tNow = still ? 0 : effectiveSimTime(since, still, explore);
            const [cx, cy, alpha] = particlePos(part, q, tNow);
            const r = part.r * q.scale;
            return (
              <g key={i} opacity={alpha}>
                {showTrail &&
                  [0.045, 0.09].map((dt, ti) => {
                    const [tx, ty] = particlePos(part, q, Math.max(0, tNow - dt));
                    if (Math.hypot(tx - cx, ty - cy) > part.w * 0.4) return null;
                    return <circle key={ti} cx={tx.toFixed(1)} cy={ty.toFixed(1)} r={(r * (0.72 - ti * 0.22)).toFixed(1)} fill={color} opacity={0.3 - ti * 0.12} />;
                  })}
                {showTrail && <circle cx={cx.toFixed(1)} cy={cy.toFixed(1)} r={(r * 1.9).toFixed(1)} fill={color} opacity={palette.dark ? 0.22 : 0.13} />}
                <circle cx={cx.toFixed(1)} cy={cy.toFixed(1)} r={r.toFixed(1)} fill={color} />
                <circle cx={(cx - r * 0.25).toFixed(1)} cy={(cy - r * 0.25).toFixed(1)} r={(r * 0.3).toFixed(1)} fill="#ffffff" opacity={0.68} />
              </g>
            );
          })}
        </g>
      );
    }
    case "wave": {
      // Continuously propagating or standing wave with smooth area shading and crest tracer.
      const color = tc(part.color);
      const tint = tc(part.tint);
      const midY = part.y + part.h / 2;
      const ampPx = part.h * part.amp;
      const tLive = effectiveSimTime(since, still, explore);
      const cycles = part.cycles * (explore?.freqMul ?? 1);
      const phase = still ? 0 : tLive * part.speed * Math.PI * 1.1;
      const steps = 64;
      let d = "";
      let area = `M${part.x.toFixed(1)} ${midY.toFixed(1)}`;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = part.x + u * part.w;
        const k = u * cycles * Math.PI * 2;
        const yVal = part.standing ? Math.sin(k) * Math.cos(phase) : Math.sin(k - phase);
        const edge = Math.min(1, u * 10, (1 - u) * 10);
        const y = midY + yVal * ampPx * (part.standing ? 1 : 0.4 + 0.6 * edge);
        d += `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)} `;
        area += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
      }
      area += ` L${(part.x + part.w).toFixed(1)} ${midY.toFixed(1)} Z`;
      const dotU = still ? 0.5 : 0.15 + ((tLive * 0.28) % 0.7);
      const dotX = part.x + dotU * part.w;
      const dotK = dotU * cycles * Math.PI * 2;
      const dotY = midY + (part.standing ? Math.sin(dotK) * Math.cos(phase) : Math.sin(dotK - phase)) * ampPx;
      return (
        <g>
          {!done && (
            <clipPath id={clipId}>
              <rect x={part.x - 4} y={part.y - 4} width={(part.w + 8) * lp} height={part.h + 8} />
            </clipPath>
          )}
          <g clipPath={done ? undefined : `url(#${clipId})`}>
            <path d={area} fill={tint} opacity={palette.dark ? 0.55 : 0.65} />
            <path d={d.trim()} fill="none" stroke={color} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />
            {done && !still && (
              <>
                <circle cx={dotX.toFixed(1)} cy={dotY.toFixed(1)} r={11} fill={color} opacity={0.22} />
                <circle cx={dotX.toFixed(1)} cy={dotY.toFixed(1)} r={5.5} fill={color} />
                <circle cx={dotX.toFixed(1)} cy={dotY.toFixed(1)} r={2.2} fill="#ffffff" />
              </>
            )}
          </g>
        </g>
      );
    }
    case "gauge": {
      // Semicircular instrument dial with animated sweeping needle + live micro-quiver + counting readout.
      const color = tc(part.color);
      const tint = tc(part.tint);
      const wash = tc(part.wash);
      const ink = tc("#1f2937");
      const k = done ? 1 : springOut(clamp01(lp / 0.88));
      const quiver = done && !still ? Math.sin(since * 4.2) * 0.012 + Math.sin(since * 7.1) * 0.006 : 0;
      const curFrac = clamp01(part.fraction * k + quiver);
      const startAng = Math.PI;
      const endAng = 0;
      const curAng = startAng - curFrac * Math.PI;
      const pt = (ang: number, rad: number): [number, number] => [part.cx + rad * Math.cos(ang), part.cy - rad * Math.sin(ang)];
      const [sx, sy] = pt(startAng, part.r);
      const [ex, ey] = pt(endAng, part.r);
      const [ax, ay] = pt(curAng, part.r);
      const trackD = `M${sx.toFixed(1)} ${sy.toFixed(1)} A${part.r.toFixed(1)} ${part.r.toFixed(1)} 0 0 1 ${ex.toFixed(1)} ${ey.toFixed(1)}`;
      const fillD = `M${sx.toFixed(1)} ${sy.toFixed(1)} A${part.r.toFixed(1)} ${part.r.toFixed(1)} 0 0 1 ${ax.toFixed(1)} ${ay.toFixed(1)}`;
      const [nx, ny] = pt(curAng, part.r * 0.78);
      const [bx1, by1] = pt(curAng + Math.PI / 2, 6);
      const [bx2, by2] = pt(curAng - Math.PI / 2, 6);
      const valProgress = clamp01(lp / 0.85);
      const shown = done || !part.num ? part.display : formatNumber(part.num, part.num.value * easeOutCubic(valProgress));
      const readoutSize = Math.max(22, Math.min(40, part.r * 0.42));
      return (
        <g>
          <path d={trackD} fill="none" stroke={wash} strokeWidth={18} strokeLinecap="round" opacity={clamp01(lp * 5)} />
          <path d={trackD} fill="none" stroke={tint} strokeWidth={3} strokeLinecap="round" opacity={0.6 * clamp01(lp * 4)} />
          {curFrac > 0.01 && <path d={fillD} fill="none" stroke={color} strokeWidth={14} strokeLinecap="round" opacity={0.92} />}
          {[0, 0.25, 0.5, 0.75, 1].map((tick, i) => {
            const ang = Math.PI - tick * Math.PI;
            const [t1x, t1y] = pt(ang, part.r - 12);
            const [t2x, t2y] = pt(ang, part.r + 12);
            return <line key={i} x1={t1x.toFixed(1)} y1={t1y.toFixed(1)} x2={t2x.toFixed(1)} y2={t2y.toFixed(1)} stroke={ink} strokeWidth={2.5} strokeLinecap="round" opacity={0.45 * clamp01(lp * 4)} />;
          })}
          <polygon points={`${bx1.toFixed(1)},${by1.toFixed(1)} ${nx.toFixed(1)},${ny.toFixed(1)} ${bx2.toFixed(1)},${by2.toFixed(1)}`} fill={ink} opacity={clamp01(lp * 5)} />
          <circle cx={part.cx} cy={part.cy} r={10} fill={color} opacity={clamp01(lp * 5)} />
          <circle cx={part.cx} cy={part.cy} r={4} fill="#ffffff" opacity={0.9 * clamp01(lp * 5)} />
          <text x={part.cx} y={part.cy - part.r * 0.28} fontSize={readoutSize} fill={color} textAnchor="middle" fontWeight={700} className="board-text" opacity={clamp01(lp * 4)}>
            {shown}
          </text>
          <text x={sx + 4} y={part.cy + 29} fontSize={18} fill={ink} opacity={0.6 * clamp01(lp * 3)} textAnchor="middle" className="board-text">
            {part.minLabel}
          </text>
          <text x={ex - 4} y={part.cy + 29} fontSize={18} fill={ink} opacity={0.6 * clamp01(lp * 3)} textAnchor="middle" className="board-text">
            {part.maxLabel}
          </text>
        </g>
      );
    }
    case "network": {
      // Multi-layer neural / graph network with glowing forward & return pulses and node activation flash!
      const color = tc(part.color);
      const tint = tc(part.tint);
      const wash = tc(part.wash);
      const ink = tc("#1f2937");
      const warm = tc("#ea580c");
      const purple = tc("#7c3aed");
      const tNow = effectiveSimTime(since, still, explore);
      const nLayers = part.layers.length;
      const labelH = 34;
      const innerY = part.y + 18;
      const innerH = Math.max(60, part.h - labelH - 28);
      const innerX = part.x + 42;
      const innerW = Math.max(80, part.w - 84);
      const nodeCoords: [number, number][][] = part.layers.map((layer, li) => {
        const lx = nLayers === 1 ? part.x + part.w / 2 : innerX + (li / (nLayers - 1)) * innerW;
        return Array.from({ length: layer.count }, (_, ni) => {
          const ly = innerY + ((ni + 0.5) / layer.count) * innerH;
          return [lx, ly];
        });
      });
      const nodeR = Math.max(12, Math.min(22, innerH / (Math.max(...part.layers.map((l) => l.count)) * 3.1)));
      const hops = Math.max(1, nLayers - 1);
      // Forward wave travels across hops cleanly over a 2.6s loop
      const waveCycle = (tNow * 0.72) % (hops + 0.7);
      const layerColors = [color, tc("#15803d"), purple, warm];
      return (
        <g opacity={clamp01(lp * 2.5)}>
          {/* Subtle glass frame */}
          <rect
            x={part.x}
            y={part.y}
            width={part.w}
            height={part.h}
            rx={18}
            fill={wash}
            fillOpacity={palette.dark ? 0.36 : 0.24}
            stroke={tint}
            strokeWidth={2}
          />
          {/* Synaptic connections + traveling signal pulses */}
          {nodeCoords.slice(0, -1).map((fromLayer, li) => {
            const toLayer = nodeCoords[li + 1];
            const hopProg = waveCycle - li;
            const edgeReveal = clamp01((lp - li * 0.18) / 0.45);
            return (
              <g key={`e${li}`} opacity={edgeReveal}>
                {fromLayer.map(([x1, y1], fi) =>
                  toLayer.map(([x2, y2], ti) => {
                    const mx = (x1 + x2) / 2;
                    const d = `M${x1.toFixed(1)} ${y1.toFixed(1)} C${mx.toFixed(1)} ${y1.toFixed(1)} ${mx.toFixed(1)} ${y2.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
                    const stagger = ((fi * 3 + ti * 5) % 4) * 0.06;
                    const u = hopProg - stagger;
                    const firing = !still && u > 0 && u < 1;
                    // Cubic Bezier evaluation at u
                    const inv = 1 - u;
                    const px = firing ? inv ** 3 * x1 + 3 * inv ** 2 * u * mx + 3 * inv * u ** 2 * mx + u ** 3 * x2 : 0;
                    const py = firing ? inv ** 3 * y1 + 3 * inv ** 2 * u * y1 + 3 * inv * u ** 2 * y2 + u ** 3 * y2 : 0;
                    const activeWeight = ((fi + ti) % 3 === 0) ? 2.8 : 1.7;
                    return (
                      <g key={`${fi}_${ti}`}>
                        <path d={d} fill="none" stroke={firing ? warm : color} strokeWidth={firing ? activeWeight + 1 : activeWeight} opacity={firing ? 0.72 : palette.dark ? 0.32 : 0.24} />
                        {firing && (
                          <>
                            <circle cx={px.toFixed(1)} cy={py.toFixed(1)} r={7} fill={warm} opacity={0.28} />
                            <circle cx={px.toFixed(1)} cy={py.toFixed(1)} r={3.8} fill="#fef08a" stroke={warm} strokeWidth={1.3} />
                          </>
                        )}
                      </g>
                    );
                  }),
                )}
              </g>
            );
          })}
          {/* Nodes + arrival activation flash + layer captions */}
          {nodeCoords.map((layerPts, li) => {
            const lc = layerColors[li % layerColors.length];
            const nodeScale = springOut(clamp01((lp - li * 0.16) / 0.38));
            const arrived = !still ? Math.max(0, 1 - Math.abs(waveCycle - li) * 2.2) : 0;
            const lx = layerPts[0]?.[0] ?? part.x + part.w / 2;
            return (
              <g key={`l${li}`}>
                {layerPts.map(([nx, ny], ni) => {
                  const glow = arrived * (0.65 + 0.35 * Math.sin(tNow * 6 + ni * 1.3));
                  const r = nodeR * nodeScale * (1 + glow * 0.14);
                  return (
                    <g key={ni}>
                      {glow > 0.08 && <circle cx={nx} cy={ny} r={(r * 1.65).toFixed(1)} fill={lc} opacity={0.28 * glow} />}
                      <circle cx={nx} cy={ny} r={r.toFixed(1)} fill={palette.bg} stroke={lc} strokeWidth={3.2} />
                      <circle cx={nx} cy={ny} r={(r * (0.48 + 0.22 * glow)).toFixed(1)} fill={lc} opacity={0.85} />
                    </g>
                  );
                })}
                <text x={lx} y={part.y + part.h - 10} fontSize={20} fontWeight={700} fill={ink} textAnchor="middle" className="board-text" opacity={clamp01(lp * 2)}>
                  {part.layers[li].label}
                </text>
              </g>
            );
          })}
        </g>
      );
    }
    case "race": {
      // Animated side-by-side speed comparison race tracks with glowing pods & finish-line celebration!
      const ink = tc("#1f2937");
      const n = part.lanes.length;
      const laneH = part.h / Math.max(1, n);
      const labelW = Math.min(175, part.w * 0.25);
      const rightPad = 88;
      const trackX = part.x + labelW + 24;
      const trackW = Math.max(120, part.w - labelW - rightPad - 32);
      const finishX = trackX + trackW;
      // 3.6s race loop: 2.45s sprint + 1.15s finish hold so winners/ties are unmistakable!
      const cycle = 3.6;
      const raceT = still ? 2.45 : (effectiveSimTime(Math.max(0, since - 0.15), still, explore) % cycle);
      const sprintFrac = clamp01(raceT / 2.45);
      const finishPulse = !still && raceT >= 2.42 && raceT < 3.1 ? Math.sin(((raceT - 2.42) / 0.68) * Math.PI) : 0;
      return (
        <g opacity={clamp01(lp * 3)}>
          {/* Start & Finish gates */}
          <line x1={trackX} y1={part.y + 6} x2={trackX} y2={part.y + part.h - 6} stroke={ink} strokeWidth={2.5} opacity={0.35} />
          <line x1={finishX} y1={part.y + 4} x2={finishX} y2={part.y + part.h - 4} stroke={ink} strokeWidth={4} strokeDasharray="8 6" opacity={0.65} />
          {part.lanes.map((lane, i) => {
            const cy = part.y + (i + 0.5) * laneH;
            const col = tc(lane.color);
            const ratio = clamp01(lane.value / part.max);
            const podR = Math.max(10, Math.min(15, laneH * 0.24));
            const usableW = Math.max(20, trackW - podR * 2.2);
            // Fastest lane(s) (ratio === 1) cross finish at sprintFrac === 1; slower lanes trail proportionally!
            const eased = easeInOutCubic(sprintFrac);
            const dist = usableW * ratio * eased * lp;
            const podX = trackX + podR * 1.1 + dist;
            const laneReveal = clamp01((lp - i * 0.12) / 0.4);
            const atFinish = ratio >= 0.99 && finishPulse > 0.05;
            return (
              <g key={i} opacity={laneReveal}>
                {/* Lane track groove */}
                <rect x={trackX} y={cy - podR * 0.72} width={trackW} height={podR * 1.44} rx={podR * 0.72} fill={col} opacity={palette.dark ? 0.14 : 0.1} />
                {/* Progress glow trail behind pod */}
                {dist > 2 && (
                  <rect x={trackX} y={cy - podR * 0.5} width={podR * 1.1 + dist} height={podR} rx={podR * 0.5} fill={col} opacity={palette.dark ? 0.45 : 0.34} />
                )}
                {/* High-speed streak lines behind moving pod */}
                {!still && sprintFrac > 0.04 && sprintFrac < 0.98 && (
                  <g stroke={col} strokeLinecap="round" opacity={0.65}>
                    <line x1={Math.max(trackX, podX - 38 * ratio)} y1={cy - podR * 0.55} x2={podX - podR} y2={cy - podR * 0.55} strokeWidth={2.2} />
                    <line x1={Math.max(trackX, podX - 50 * ratio)} y1={cy} x2={podX - podR} y2={cy} strokeWidth={3} />
                    <line x1={Math.max(trackX, podX - 32 * ratio)} y1={cy + podR * 0.55} x2={podX - podR} y2={cy + podR * 0.55} strokeWidth={2.2} />
                  </g>
                )}
                {/* Finish burst ring when winner hits finish line */}
                {atFinish && (
                  <circle cx={finishX} cy={cy} r={(podR * (1.2 + finishPulse * 1.4)).toFixed(1)} fill="none" stroke={col} strokeWidth={3.5} opacity={finishPulse * 0.85} />
                )}
                {/* Racing pod */}
                <circle cx={podX.toFixed(1)} cy={cy.toFixed(1)} r={(podR * 1.55).toFixed(1)} fill={col} opacity={palette.dark ? 0.25 : 0.16} />
                <ellipse cx={podX.toFixed(1)} cy={cy.toFixed(1)} rx={(podR * 1.25).toFixed(1)} ry={(podR * 0.9).toFixed(1)} fill={col} stroke="#ffffff" strokeWidth={2} />
                <circle cx={(podX + podR * 0.35).toFixed(1)} cy={(cy - podR * 0.18).toFixed(1)} r={(podR * 0.28).toFixed(1)} fill="#ffffff" opacity={0.9} />
                {/* Lane label on left with clean separation from start gate */}
                <text x={part.x + labelW - 6} y={cy + 8} fontSize={Math.min(25, laneH * 0.36)} fontWeight={700} fill={col} textAnchor="end" className="board-text">
                  {lane.label}
                </text>
                {/* Display value on right */}
                {lane.display && (
                  <text x={finishX + 12} y={cy + 7} fontSize={Math.min(22, laneH * 0.32)} fontWeight={700} fill={ink} textAnchor="start" className="board-text" opacity={0.82}>
                    {lane.display}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      );
    }
    case "machine":
      return <MachineView part={part} lp={lp} since={since} palette={palette} still={still} explore={explore} />;
    case "solar":
      return <SolarView part={part} lp={lp} since={since} palette={palette} still={still} explore={explore} />;
    case "spectrum":
      return <SpectrumView part={part} lp={lp} since={since} palette={palette} still={still} uid={clipId} explore={explore} />;
    case "sim":
      return <SimView part={part} lp={lp} since={since} palette={palette} still={still} uid={clipId} explore={explore} />;
    case "diagram":
      return <DiagramView part={part} lp={lp} since={since} palette={palette} still={still} explore={explore} />;
    case "algo":
      return <AlgoView part={part} lp={lp} since={since} palette={palette} still={still} explore={explore} />;
    case "formula": {
      // 3Blue1Brown-style color-coded mathematical formula where each variable gets its own semantic hue!
      const tokens = part.text.match(/[A-Za-zΑ-Ωα-ω]+[²³⁰¹⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉]*|\d+(?:[.,]\d+)?|[=+\-×÷*/^()·]|\s+|./g) ?? [part.text];
      const paletteCycle = [tc("#ea580c"), tc("#2563eb"), tc("#15803d"), tc("#7c3aed"), tc("#dc2626")];
      const varMap = new Map<string, string>();
      const ink = tc("#1f2937");
      const tokenColor = (tok: string) => {
        if (/^[A-Za-zΑ-Ωα-ω]/.test(tok)) {
          const base = tok[0].toLowerCase();
          if (!varMap.has(base)) varMap.set(base, paletteCycle[varMap.size % paletteCycle.length]);
          return varMap.get(base)!;
        }
        if (/^[=+\-×÷*/()·]$/.test(tok)) return ink;
        return tc(part.color);
      };
      const n = Math.max(1, tokens.length);
      return (
        <text x={part.x} y={part.y} fontSize={part.size} textAnchor="middle" fontWeight={700} className="board-text">
          {tokens.map((tok, i) => {
            const f = done ? 1 : clamp01(lp * n - i * 0.72);
            return (
              <tspan key={i} fill={tokenColor(tok)} opacity={f}>
                {tok}
              </tspan>
            );
          })}
        </text>
      );
    }
    case "count": {
      const shown = done || !part.num ? part.text : formatNumber(part.num, part.num.value * easeOutCubic(lp));
      return (
        <text x={part.x} y={part.y} fontSize={part.size} fill={tc(part.color)} textAnchor={part.anchor} fontWeight={part.weight} className="board-text" opacity={clamp01(lp * 5)}>
          {shown}
        </text>
      );
    }
  }
}

/** Crisp hand-drawn sparkle burst when key numbers, equations, or checkmarks arrive. */
function ArrivalSparkles({ cx, cy, rx, ry, color, phase }: { cx: number; cy: number; rx: number; ry: number; color: string; phase: number }) {
  if (phase <= 0 || phase >= 1) return null;
  const fade = Math.sin(Math.PI * phase);
  const spread = easeOutCubic(phase);
  return (
    <g stroke={color} strokeWidth={3} strokeLinecap="round" opacity={0.85 * fade} style={{ pointerEvents: "none" }}>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const ang = -Math.PI / 6 + (i * Math.PI) / 3;
        const r0 = 0.92 + 0.2 * spread;
        const r1 = r0 + 0.14 * (1 - spread * 0.5);
        return (
          <line
            key={i}
            x1={(cx + rx * r0 * Math.cos(ang)).toFixed(1)}
            y1={(cy + ry * r0 * Math.sin(ang)).toFixed(1)}
            x2={(cx + rx * r1 * Math.cos(ang)).toFixed(1)}
            y2={(cy + ry * r1 * Math.sin(ang)).toFixed(1)}
          />
        );
      })}
    </g>
  );
}

/** Choreographic FX overlays spawned by `collide`, `launch`, and `morph` motions. */
function MotionEffectsView({ effects, color, palette }: { effects: MotionEffect[]; color: string; palette: ThemePalette }) {
  const accent = resolveThemeColor(color, palette) ?? color;
  const gold = resolveThemeColor("#ea580c", palette) ?? "#f59e0b";
  const purple = resolveThemeColor("#7c3aed", palette) ?? "#a78bfa";
  return (
    <g style={{ pointerEvents: "none" }} aria-hidden>
      {effects.map((fx, idx) => {
        const [x, y] = fx.at;
        const p = fx.phase;
        if (fx.type === "collide") {
          const sp = easeOutCubic(p);
          const fade = Math.max(0, 1 - p);
          return (
            <g key={idx}>
              {/* Bright core impact flash */}
              {p < 0.35 && <circle cx={x} cy={y} r={(36 * (1 - p / 0.35) + 14).toFixed(1)} fill="#fef08a" opacity={0.75 * (1 - p / 0.35)} />}
              {/* Dual expanding luminous shockwave rings */}
              <circle cx={x} cy={y} r={(18 + sp * 130).toFixed(1)} fill="none" stroke={gold} strokeWidth={(6 * fade + 1).toFixed(1)} opacity={fade * 0.9} />
              <circle cx={x} cy={y} r={(10 + sp * 88).toFixed(1)} fill="none" stroke="#fef08a" strokeWidth={(4 * fade + 1).toFixed(1)} opacity={fade * 0.8} />
              {/* 14-ray impact starburst */}
              <g stroke={gold} strokeWidth={3.5} strokeLinecap="round" opacity={fade * 0.95}>
                {Array.from({ length: 14 }, (_, i) => {
                  const ang = (i * Math.PI * 2) / 14 + 0.12;
                  const r0 = 20 + sp * 54;
                  const r1 = r0 + (i % 2 === 0 ? 44 : 26) * fade;
                  return (
                    <line
                      key={i}
                      x1={(x + r0 * Math.cos(ang)).toFixed(1)}
                      y1={(y + r0 * Math.sin(ang)).toFixed(1)}
                      x2={(x + r1 * Math.cos(ang)).toFixed(1)}
                      y2={(y + r1 * Math.sin(ang)).toFixed(1)}
                    />
                  );
                })}
              </g>
            </g>
          );
        }
        if (fx.type === "launch") {
          const ang = (fx.angle ?? -Math.PI / 2) + Math.PI; // trail opposite travel direction
          const ux = Math.cos(ang);
          const uy = Math.sin(ang);
          const nx = -uy;
          const ny = ux;
          const fade = Math.sin(Math.PI * p);
          return (
            <g key={idx} opacity={fade * 0.85} stroke={accent} strokeLinecap="round">
              {[-28, -12, 0, 12, 28].map((lat, i) => {
                const len = (52 + (i % 2) * 34) * (1 - p * 0.35);
                const sx = x + nx * lat + ux * 28;
                const sy = y + ny * lat + uy * 28;
                return (
                  <line
                    key={i}
                    x1={sx.toFixed(1)}
                    y1={sy.toFixed(1)}
                    x2={(sx + ux * len).toFixed(1)}
                    y2={(sy + uy * len).toFixed(1)}
                    strokeWidth={i === 2 ? 4.5 : 2.8}
                    opacity={i === 2 ? 0.95 : 0.65}
                  />
                );
              })}
            </g>
          );
        }
        if (fx.type === "attract" || fx.type === "repel") {
          const ang = fx.angle ?? 0;
          const fade = Math.sin(Math.PI * p);
          const col = fx.type === "attract" ? accent : gold;
          const dir = fx.type === "attract" ? -1 : 1;
          return (
            <g key={idx} opacity={fade * 0.88} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((ang * 180) / Math.PI).toFixed(1)})`}>
              {[0, 1, 2].map((i) => {
                const rad = fx.type === "attract" ? 72 * (1 - p) + i * 16 : 22 + easeOutCubic(p) * 68 + i * 14;
                return (
                  <path
                    key={i}
                    d={`M${(dir * rad * 0.45).toFixed(1)},${(-rad * 0.55).toFixed(1)} Q${(dir * rad).toFixed(1)},0 ${(dir * rad * 0.45).toFixed(1)},${(rad * 0.55).toFixed(1)}`}
                    fill="none"
                    stroke={col}
                    strokeWidth={3.5 - i * 0.6}
                    strokeLinecap="round"
                    opacity={0.9 - i * 0.22}
                  />
                );
              })}
            </g>
          );
        }
        if (fx.type === "explode") {
          const sp = easeOutCubic(p);
          const fade = Math.max(0, 1 - p);
          const shardCols = [gold, accent, purple, "#38bdf8", "#f43f5e", "#22c55e"];
          return (
            <g key={idx}>
              {p < 0.28 && <circle cx={x} cy={y} r={(42 * (1 - p / 0.28) + 18).toFixed(1)} fill="#fef08a" opacity={0.85 * (1 - p / 0.28)} />}
              <circle cx={x} cy={y} r={(24 + sp * 145).toFixed(1)} fill="none" stroke={gold} strokeWidth={(6 * fade + 1).toFixed(1)} opacity={fade * 0.85} />
              <circle cx={x} cy={y} r={(12 + sp * 95).toFixed(1)} fill="none" stroke={accent} strokeWidth={(4 * fade + 1).toFixed(1)} opacity={fade * 0.72} />
              {Array.from({ length: 14 }, (_, i) => {
                const ang = (i * Math.PI * 2) / 14 + (i % 3) * 0.14;
                const dist = 16 + sp * (82 + (i % 4) * 28);
                const sx = x + dist * Math.cos(ang);
                const sy = y + dist * Math.sin(ang) + sp * sp * 28;
                const spin = (i % 2 === 0 ? 1 : -1) * sp * 260;
                const sz = (10 + (i % 3) * 4) * (1 - p * 0.55);
                const col = shardCols[i % shardCols.length];
                return (
                  <polygon
                    key={i}
                    points={`0,${(-sz).toFixed(1)} ${(sz * 0.75).toFixed(1)},${(sz * 0.6).toFixed(1)} ${(-sz * 0.65).toFixed(1)},${(sz * 0.45).toFixed(1)}`}
                    fill={col}
                    opacity={fade * 0.95}
                    transform={`translate(${sx.toFixed(1)} ${sy.toFixed(1)}) rotate(${spin.toFixed(0)})`}
                  />
                );
              })}
            </g>
          );
        }
        if (fx.type === "glow") {
          const sp = easeOutCubic(p);
          const fade = Math.sin(Math.PI * p);
          return (
            <g key={idx} opacity={fade * 0.85}>
              <circle cx={x} cy={y} r={(46 + sp * 58).toFixed(1)} fill="none" stroke={accent} strokeWidth={(4.5 * (1 - p * 0.5)).toFixed(1)} opacity={0.62} />
              <circle cx={x} cy={y} r={(32 + sp * 34).toFixed(1)} fill={accent} opacity={palette.dark ? 0.14 : 0.09} />
            </g>
          );
        }
        // morph sparkle burst
        const sp = easeOutCubic(p);
        const fade = Math.sin(Math.PI * p);
        return (
          <g key={idx} opacity={fade}>
            <circle cx={x} cy={y} r={(22 + sp * 95).toFixed(1)} fill="none" stroke={purple} strokeWidth={4 * (1 - p * 0.6)} opacity={0.75} />
            {Array.from({ length: 12 }, (_, i) => {
              const ang = (i * Math.PI * 2) / 12 + sp * 0.5;
              const dist = 16 + sp * (65 + (i % 3) * 22);
              const sx = x + dist * Math.cos(ang);
              const sy = y + dist * Math.sin(ang);
              return <circle key={i} cx={sx.toFixed(1)} cy={sy.toFixed(1)} r={(5.5 * (1 - p * 0.65)).toFixed(1)} fill={i % 2 === 0 ? "#fde047" : purple} />;
            })}
          </g>
        );
      })}
    </g>
  );
}

/** Something travelling along a path: a small icon in a bubble, or a word on a pill. */
function Token({ x, y, color, wash, icon, label }: { x: number; y: number; color: string; wash: string; icon: IconNode | null; label: string | null }) {
  if (icon) {
    const s = 46;
    return (
      <g transform={`translate(${x} ${y})`}>
        <circle r={s * 0.72} fill={color} opacity={0.16} />
        <circle r={s * 0.66} fill={wash} stroke={color} strokeWidth={3} />
        <g transform={`translate(${-s / 2} ${-s / 2}) scale(${s / 24})`} fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round">
          {icon.map(([tag, attrs], i) => createElement(tag, { key: i, ...attrs, vectorEffect: "non-scaling-stroke", strokeWidth: 3 }))}
        </g>
      </g>
    );
  }
  const size = 30;
  const w = textWidth(label ?? "", size) + 30;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-w / 2} y={-size * 0.8} width={w} height={size * 1.6} rx={size * 0.8} fill={wash} stroke={color} strokeWidth={3} />
      <text y={size * 0.33} fontSize={size} fill={color} textAnchor="middle" fontWeight={700} className="board-text">
        {label}
      </text>
    </g>
  );
}

interface ElementViewProps {
  el: TimedElement;
  p: number;
  /** 0..1 through a bump when the narration points at this element. */
  bump: number;
  /** Seconds since a cross_out hit this element (-1 if never). */
  recoil: number;
  /** Seconds since a check hit this element (-1 if never). */
  triumph: number;
  /** Seconds since a morph arrived at this element (-1 if never). */
  morphArrival?: number;
  /** Seconds since it finished drawing (drives flowing arrows, tracers, sparkles, semantic icon FX). */
  age: number;
  /** Seconds since it started (drives particles, waves, gauges, fields, streams). */
  since: number;
  /** Transforms while a demonstration moves it. */
  motion?: MotionFrame;
  uid: string;
  palette?: ThemePalette;
  still?: boolean;
  explore?: ExploreOverrides;
  interactive: boolean;
  focused: boolean;
  onAsk?: (el: TimedElement) => void;
}

function ElementViewImpl({ el, p, bump, recoil, triumph, morphArrival = -1, age, since, motion, uid, palette = BOARD_THEMES.paper, still = false, explore, interactive, focused, onAsk }: ElementViewProps) {
  const clickable = interactive && el.clickable && !!el.label && p >= 1 && !!onAsk;
  const isRich = el.kind === "icon" && hasRichActor(el.iconName);
  const view = (part: Part, i: number) => {
    // Rich Kurzgesagt actors render their own multi-layered glow/atmosphere; skip flat monochrome wash circle behind them.
    if (isRich && i === 0 && part.type === "fill") return null;
    return (
      <PartView
        key={i}
        part={part}
        lp={local(part, p)}
        age={age}
        since={since}
        palette={palette}
        still={still}
        iconName={el.iconName}
        explore={explore}
        clipId={`${uid}-${el.id}-${i}`.replace(/[^a-zA-Z0-9_-]/g, "_")}
      />
    );
  };

  // Automatic living procedural FX & idle motion for icons when no explicit AI motion overrides it.
  // Rich actors animate their own internal sub-layers, so give them only a gentle buoyant hover.
  const idle =
    el.iconName && !motion && p >= 1
      ? isRich
        ? { dy: still || age <= 0 ? 0 : -2.6 * Math.sin(age * 1.5) * Math.min(1, age / 0.8), scale: 1, rot: 0 }
        : semanticIconIdle(el.iconName, age, still)
      : { dy: 0, scale: 1, rot: 0 };
  const artCx = el.art ? el.art.x + el.art.w / 2 : el.bbox.x + el.bbox.w / 2;
  const artCy = el.art ? el.art.y + el.art.h / 2 : el.bbox.y + el.bbox.h / 2;
  const idleTurn = idle.rot ? `rotate(${idle.rot.toFixed(1)} ${artCx.toFixed(1)} ${artCy.toFixed(1)})` : undefined;
  const effectiveTurn = motion?.turn ?? idleTurn;

  // A spinning, swinging, or semantically rotating element turns its drawing while captions stay upright.
  const stays = (part: Part) => part.type === "text" || (part.type === "stroke" && !!part.fixed);
  const body = effectiveTurn ? (
    <>
      {el.parts.map((part, i) => (stays(part) && part.type !== "text" ? view(part, i) : null))}
      <g transform={effectiveTurn}>{el.parts.map((part, i) => (stays(part) ? null : view(part, i)))}</g>
      {el.parts.map((part, i) => (part.type === "text" ? view(part, i) : null))}
    </>
  ) : (
    el.parts.map(view)
  );

  // Kinetic motion-graphics slide-in entrance (smooth upward spring glide over first 34% of draw).
  let slideDy = 0;
  let slideScale = 1;
  let enterOpacity = 1;
  if (el.slideIn && !still && p < 0.36) {
    const u = clamp01(p / 0.36);
    const sp = springOut(u);
    slideDy = (1 - sp) * 24;
    slideScale = 0.92 + 0.08 * sp;
    enterOpacity = clamp01(u * 3.5);
  }

  // Subtle living motion for finished hero icons and sequential flow/cycle nodes.
  let ambientDy = idle.dy;
  let flowScale = 1;
  if (!still && p >= 1 && age > 0) {
    if (el.gentleFloat && !motion && !el.iconName) {
      ambientDy += -3.8 * Math.sin((age * Math.PI * 2) / 4.2) * Math.min(1, age / 0.9);
    }
    if (el.flowPulse) {
      const { index, total, period } = el.flowPulse;
      const slot = period / Math.max(1, total);
      const localPhase = (((since - index * slot) % period) + period) % period;
      if (localPhase < 0.72) flowScale = 1 + 0.042 * Math.sin((Math.PI * localPhase) / 0.72);
    }
  }

  // Reactive cross_out recoil physics (damped shake + slight tilt + dim to recede behind red X).
  let recoilDx = 0;
  let recoilTilt = 0;
  let recoilOpacity = 1;
  if (recoil >= 0) {
    if (!still && recoil < 0.85) {
      recoilDx = 11 * Math.exp(-4.2 * recoil) * Math.sin(38 * recoil);
    }
    const settleFrac = still ? 1 : clamp01(recoil / 0.45);
    recoilTilt = -2.2 * settleFrac;
    recoilOpacity = 1 - 0.48 * settleFrac;
  }

  // Reactive check triumph & morph-arrival flash/pop.
  let triumphScale = 1;
  const triumphFlash = !still && triumph >= 0 && triumph < 0.75 ? Math.sin((Math.PI * triumph) / 0.75) : 0;
  if (triumphFlash > 0) triumphScale = 1 + 0.06 * triumphFlash;
  const morphFlash = !still && morphArrival >= 0 && morphArrival < 0.75 ? Math.sin((Math.PI * morphArrival) / 0.75) : 0;
  if (morphFlash > 0) triumphScale *= 1 + 0.09 * morphFlash;

  // Pop in as it appears; bump when something points at it; slight tilt settle for sticky notes.
  const s = (el.pop ? popScale(p) : 1) * bumpScale(bump) * flowScale * slideScale * idle.scale * triumphScale;
  const tilt = (el.noteTilt && !still ? noteTilt(p) : 0) + recoilTilt;
  const cx = el.bbox.x + el.bbox.w / 2;
  const cy = el.bbox.y + el.bbox.h / 2;
  const totalDx = recoilDx;
  const totalDy = ambientDy + slideDy;
  const innerParts: string[] = [];
  if (totalDx || totalDy) innerParts.push(`translate(${totalDx.toFixed(1)} ${totalDy.toFixed(1)})`);
  if (tilt) innerParts.push(`rotate(${tilt.toFixed(2)} ${cx.toFixed(1)} ${cy.toFixed(1)})`);
  if (Math.abs(s - 1) > 1e-4) innerParts.push(`translate(${cx} ${cy}) scale(${s.toFixed(4)}) translate(${-cx} ${-cy})`);
  const transform = innerParts.length ? innerParts.join(" ") : undefined;
  const groupOpacity = enterOpacity * recoilOpacity * (motion?.opacity ?? 1);

  const sparklePhase = el.sparkle && !still && age > -0.22 && age < 0.55 ? clamp01((age + 0.22) / 0.77) : 0;
  const sparkleColor = el.sparkle ? resolveThemeColor(el.sparkle.color, palette) ?? el.sparkle.color : "";
  const iconFxColor = el.iconColor ? resolveThemeColor(el.iconColor, palette) ?? el.iconColor : "";
  const greenFlash = resolveThemeColor("#15803d", palette) ?? "#15803d";
  const purpleFlash = resolveThemeColor("#7c3aed", palette) ?? "#a78bfa";
  const effectsNode = motion?.effects?.length && !still ? <MotionEffectsView effects={motion.effects} color={el.iconColor ?? "#2563eb"} palette={palette} /> : null;

  if (groupOpacity <= 0.005) {
    return effectsNode;
  }

  const cardShadow = (el.kind === "box" || el.kind === "equation" || el.kind === "flow-node" || el.kind === "cycle-node" || el.kind === "note") && el.bbox.w >= 80 && el.bbox.h >= 40;
  const isNoteCard = el.kind === "note" && el.bbox.w >= 80 && el.bbox.h >= 50;
  const isGlassCard = (el.kind === "box" || el.kind === "equation" || el.kind === "flow-node") && el.bbox.w >= 90 && el.bbox.h >= 46;
  const sheenPhase = el.kind === "equation" && !still && p >= 1 && age > 0 ? (age % 4.6) / 1.15 : -1;
  const sheenClipId = `sh-${uid}-${el.id}`.replace(/[^a-zA-Z0-9_-]/g, "_");
  const noteAccent = resolveThemeColor("#ea580c", palette) ?? "#f59e0b";
  const flowGlow = flowScale > 1.004 ? clamp01((flowScale - 1) / 0.042) : 0;
  const flowAccent = resolveThemeColor("#2563eb", palette) ?? "#38bdf8";
  const heroNumAura = el.kind === "number" && !still && p >= 1 && age > 0 ? 0.5 + 0.5 * Math.sin(age * 2.6) : 0;

  const content = (
    <g opacity={groupOpacity < 0.999 ? groupOpacity.toFixed(3) : undefined}>
      {cardShadow && (
        <rect
          x={el.bbox.x + 5}
          y={el.bbox.y + 7}
          width={el.bbox.w}
          height={el.bbox.h}
          rx={12}
          fill="#000000"
          opacity={(palette.dark ? 0.3 : 0.06) * clamp01(p * 3)}
          style={{ pointerEvents: "none" }}
        />
      )}
      {triumphFlash > 0 && (
        <rect
          x={el.bbox.x - 10}
          y={el.bbox.y - 10}
          width={el.bbox.w + 20}
          height={el.bbox.h + 20}
          rx={18}
          fill={greenFlash}
          opacity={0.18 * triumphFlash}
          style={{ pointerEvents: "none" }}
        />
      )}
      {morphFlash > 0 && (
        <ellipse
          cx={cx}
          cy={cy}
          rx={(el.bbox.w * 0.58 + 16).toFixed(1)}
          ry={(el.bbox.h * 0.58 + 16).toFixed(1)}
          fill={purpleFlash}
          opacity={0.22 * morphFlash}
          style={{ pointerEvents: "none" }}
        />
      )}
      {/* Living sequential wave halo sweeping step-by-step around cycles, flowcharts & timelines */}
      {flowGlow > 0.05 && (
        <rect
          x={el.bbox.x - 5}
          y={el.bbox.y - 5}
          width={el.bbox.w + 10}
          height={el.bbox.h + 10}
          rx={16}
          fill="none"
          stroke={flowAccent}
          strokeWidth={(2.2 + flowGlow * 2.5).toFixed(1)}
          opacity={(palette.dark ? 0.65 : 0.48) * flowGlow}
          style={{ pointerEvents: "none" }}
        />
      )}
      {/* Subtle breathing sunburst aura behind finished Hero Number statistics */}
      {heroNumAura > 0 && (
        <ellipse
          cx={cx}
          cy={cy}
          rx={(el.bbox.w * (0.48 + 0.06 * heroNumAura)).toFixed(1)}
          ry={(el.bbox.h * (0.46 + 0.06 * heroNumAura)).toFixed(1)}
          fill="none"
          stroke={sparkleColor || flowAccent}
          strokeWidth={2.4}
          strokeDasharray="10 10"
          opacity={(palette.dark ? 0.24 : 0.16) * (0.45 + 0.55 * heroNumAura)}
          style={{ pointerEvents: "none" }}
        />
      )}
      {el.iconName && !isRich && el.art && p >= 0.85 && (
        <SemanticIconFX iconName={el.iconName} cx={artCx} cy={artCy} size={Math.max(el.art.w, el.art.h)} color={iconFxColor} age={Math.max(0, age + 0.15)} still={still} dark={palette.dark} />
      )}
      {transform ? <g transform={transform}>{body}</g> : body}
      {/* Studio-grade left accent stripe + folded corner highlight on sticky callout notes */}
      {isNoteCard && p >= 0.35 && (
        <g transform={transform} style={{ pointerEvents: "none" }} opacity={clamp01((p - 0.35) * 3)}>
          <rect x={el.bbox.x + 10} y={el.bbox.y + 14} width={5} height={Math.max(20, el.bbox.h - 28)} rx={2.5} fill={noteAccent} opacity={palette.dark ? 0.82 : 0.72} />
          <polygon
            points={`${el.bbox.x + el.bbox.w - 26},${el.bbox.y + 10} ${el.bbox.x + el.bbox.w - 10},${el.bbox.y + 26} ${el.bbox.x + el.bbox.w - 26},${el.bbox.y + 26}`}
            fill={noteAccent}
            opacity={palette.dark ? 0.35 : 0.24}
          />
        </g>
      )}
      {/* Crisp specular top rim highlight on studio cards & equations */}
      {isGlassCard && p >= 0.65 && (
        <line
          x1={el.bbox.x + 22}
          y1={el.bbox.y + 13}
          x2={el.bbox.x + el.bbox.w - 22}
          y2={el.bbox.y + 13}
          stroke="#ffffff"
          strokeWidth={2.2}
          strokeLinecap="round"
          opacity={(palette.dark ? 0.16 : 0.52) * clamp01((p - 0.65) * 3)}
          style={{ pointerEvents: "none" }}
        />
      )}
      {/* Periodic luminous diagonal glass sheen sweeping across finished equation hero cards */}
      {sheenPhase >= 0 && sheenPhase <= 1 && (
        <g style={{ pointerEvents: "none" }}>
          <defs>
            <clipPath id={sheenClipId}>
              <rect x={el.bbox.x + 10} y={el.bbox.y + 10} width={Math.max(20, el.bbox.w - 20)} height={Math.max(20, el.bbox.h - 20)} rx={10} />
            </clipPath>
          </defs>
          <g clipPath={`url(#${sheenClipId})`}>
            {(() => {
              const sx = el.bbox.x - 60 + (el.bbox.w + 120) * easeInOutCubic(sheenPhase);
              return (
                <polygon
                  points={`${sx.toFixed(1)},${el.bbox.y} ${(sx + 38).toFixed(1)},${el.bbox.y} ${(sx + 10).toFixed(1)},${el.bbox.y + el.bbox.h} ${(sx - 28).toFixed(1)},${el.bbox.y + el.bbox.h}`}
                  fill="#ffffff"
                  opacity={(palette.dark ? 0.14 : 0.28) * Math.sin(Math.PI * sheenPhase)}
                />
              );
            })()}
          </g>
        </g>
      )}
      {sparklePhase > 0 && <ArrivalSparkles cx={cx} cy={cy} rx={el.bbox.w * 0.56} ry={el.bbox.h * 0.56} color={sparkleColor} phase={sparklePhase} />}
    </g>
  );

  if (!clickable) {
    return (
      <>
        <g transform={motion?.move}>{content}</g>
        {effectsNode}
      </>
    );
  }
  const pad = 10;
  return (
    <>
      <g
        className={`board-el${focused ? " is-focused" : ""}`}
        role="button"
        tabIndex={0}
        aria-label={`Ask about “${el.label}”`}
        onClick={(e) => {
          e.stopPropagation();
          onAsk?.(el);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onAsk?.(el);
          }
        }}
      >
        {/* The hit area moves with the element. */}
        <g transform={motion?.move}>
          <rect className="board-el-hit" x={el.bbox.x - pad} y={el.bbox.y - pad} width={el.bbox.w + pad * 2} height={el.bbox.h + pad * 2} rx={14} />
          {content}
        </g>
      </g>
      {effectsNode}
    </>
  );
}

export const ElementView = memo(
  ElementViewImpl,
  (a, b) =>
    a.el === b.el &&
    a.p === b.p &&
    a.bump === b.bump &&
    a.recoil === b.recoil &&
    a.triumph === b.triumph &&
    a.morphArrival === b.morphArrival &&
    a.palette === b.palette &&
    a.still === b.still &&
    a.explore === b.explore &&
    a.motion?.move === b.motion?.move &&
    a.motion?.turn === b.motion?.turn &&
    a.motion?.opacity === b.motion?.opacity &&
    !a.motion?.effects?.length &&
    !b.motion?.effects?.length &&
    // Re-render on clock ticks while ambiently alive, equation sheen/hero-num aura active, OR during arrival sparkle window.
    ((!a.el.ambient && a.el.kind !== "equation" && a.el.kind !== "number" && !(a.el.sparkle && a.age < 0.6)) || a.since === b.since) &&
    a.interactive === b.interactive &&
    a.focused === b.focused &&
    a.onAsk === b.onAsk,
);

export function Pen({ x, y, color = "#6366f1", tilt = 32, opacity = 1, dark = false }: { x: number; y: number; color?: string; tilt?: number; opacity?: number; dark?: boolean }) {
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} opacity={opacity} style={{ pointerEvents: "none" }} aria-hidden>
      {/* Soft contact ink ring right at the nib */}
      <circle r={11} fill={color} opacity={0.18} />
      <circle r={4.5} fill={color} opacity={0.55} />
      <g transform={`rotate(${tilt.toFixed(1)})`}>
        <g opacity={dark ? 0.35 : 0.14} transform="translate(10 8)">
          <rect x={-9} y={-98} width={18} height={84} rx={6} fill="#000" />
        </g>
        {/* Tip colored with the active ink */}
        <polygon points="0,0 -5,-12 5,-12" fill={color} />
        <polygon points="-5,-12 -8,-20 8,-20 5,-12" fill={dark ? "#cbd5e1" : "#334155"} />
        {/* Barrel */}
        <rect x={-9} y={-88} width={18} height={69} rx={5} fill={dark ? "#e2e8f0" : "#475569"} />
        {/* Color band + cap */}
        <rect x={-9} y={-102} width={18} height={18} rx={6} fill={color} />
        <rect x={-9} y={-32} width={18} height={6} fill={color} opacity={0.9} />
        <rect x={-3} y={-82} width={4} height={46} rx={2} fill="#ffffff" opacity={dark ? 0.55 : 0.26} />
      </g>
    </g>
  );
}

/** Sleek theme-aware cinema transition between boards (luminous light-curtain on Studio, chalk sweep on Chalk, crisp card-wipe on Paper). */
export function Eraser({ progress, width, height, color, dark = false }: { progress: number; width: number; height: number; color: string; dark?: boolean }) {
  const ease = easeInOutCubic(progress);
  const slant = 210;
  const x = ease * (width + slant + 160) - 80;
  const poly = `0,0 ${Math.max(0, x + slant).toFixed(1)},0 ${Math.max(0, x - slant * 0.45).toFixed(1)},${height} 0,${height}`;
  const accent = dark ? "#38bdf8" : "#6366f1";
  const warm = dark ? "#fbbf24" : "#f97316";
  const edgeOpacity = Math.sin(Math.PI * progress);
  return (
    <g style={{ pointerEvents: "none" }} aria-hidden>
      <polygon points={poly} fill={color} />
      {/* Multi-layered luminous cinema light-curtain edge */}
      <line x1={x + slant} y1={0} x2={x - slant * 0.45} y2={height} stroke={accent} strokeWidth={dark ? 36 : 26} opacity={(dark ? 0.28 : 0.16) * edgeOpacity} />
      <line x1={x + slant} y1={0} x2={x - slant * 0.45} y2={height} stroke={dark ? "#f8fafc" : accent} strokeWidth={dark ? 5 : 4} opacity={(dark ? 0.72 : 0.5) * edgeOpacity} />
      <line x1={x + slant - 28} y1={0} x2={x - slant * 0.45 - 28} y2={height} stroke={warm} strokeWidth={2.5} opacity={0.45 * edgeOpacity} />
      {/* Shimmering particles trailing the diagonal cinema curtain */}
      {progress > 0.04 && progress < 0.96 && (
        <g>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => {
            const frac = (i + 0.5) / 7;
            const py = frac * height;
            const edgeX = x + slant * (1 - 1.45 * frac);
            const lag = 18 + (i % 3) * 24 + Math.sin(progress * 16 + i * 2) * 14;
            const r = 4 + (i % 3) * 2.5;
            return <circle key={i} cx={(edgeX - lag).toFixed(1)} cy={py.toFixed(1)} r={r} fill={i % 2 === 0 ? accent : warm} opacity={0.55 * edgeOpacity} />;
          })}
        </g>
      )}
    </g>
  );
}
