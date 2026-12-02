"use client";

import { clamp01, easeInOutCubic, easeOutCubic, springOut } from "@/lib/board/anim";
import { effectiveSimTime, type ExploreOverrides } from "@/lib/board/explore";
import type { Part } from "@/lib/board/layout";
import { resolveThemeColor, type ThemePalette } from "@/lib/board/themes";
import { SimExtraView } from "./SimulationsExtra";

type MachinePart = Extract<Part, { type: "machine" }>;
type SolarPart = Extract<Part, { type: "solar" }>;
type SpectrumPart = Extract<Part, { type: "spectrum" }>;
type SimPart = Extract<Part, { type: "sim" }>;

const tc = (hex: string, p: ThemePalette) => resolveThemeColor(hex, p) ?? hex;

function gearPoly(cx: number, cy: number, n: number, rIn: number, rOut: number): string {
  const pts: string[] = [];
  for (let i = 0; i < n; i++) {
    const a0 = (i * 2 * Math.PI) / n;
    const a1 = a0 + (Math.PI / n) * 0.4;
    const a2 = a0 + (Math.PI / n) * 0.9;
    const a3 = a0 + (Math.PI / n) * 1.3;
    pts.push(
      `${(cx + rIn * Math.cos(a0)).toFixed(1)},${(cy + rIn * Math.sin(a0)).toFixed(1)}`,
      `${(cx + rOut * Math.cos(a1)).toFixed(1)},${(cy + rOut * Math.sin(a1)).toFixed(1)}`,
      `${(cx + rOut * Math.cos(a2)).toFixed(1)},${(cy + rOut * Math.sin(a2)).toFixed(1)}`,
      `${(cx + rIn * Math.cos(a3)).toFixed(1)},${(cy + rIn * Math.sin(a3)).toFixed(1)}`,
    );
  }
  return pts.join(" ");
}

/* ================================================================== */
/* 1. Animated Input -> Processor -> Output Machine                    */
/* ================================================================== */

export function MachineView({
  part,
  lp,
  since,
  palette,
  still,
  explore,
}: {
  part: MachinePart;
  lp: number;
  since: number;
  palette: ThemePalette;
  still: boolean;
  explore?: ExploreOverrides;
}) {
  const color = tc(part.color, palette);
  const wash = tc(part.wash, palette);
  const ink = tc("#1f2937", palette);
  const blue = tc("#2563eb", palette);
  const green = tc("#15803d", palette);
  const orange = tc("#ea580c", palette);
  const t = effectiveSimTime(since, still, explore);
  const fade = clamp01(lp * 2.5);

  const cx = part.x + part.w / 2;
  const cy = part.y + part.h * 0.48;
  const boxW = Math.min(part.w * 0.34, 290);
  const boxH = Math.min(part.h * 0.68, 220);
  const bx = cx - boxW / 2;
  const by = cy - boxH / 2;
  const leftBeltX = part.x + 12;
  const rightBeltEnd = part.x + part.w - 12;
  const beltY = cy;
  const beltDash = still ? 0 : -(t * 58) % 24;
  const gearRot = still ? 0 : (t * 62) % 360;
  const corePulse = 1 + 0.08 * Math.sin(t * 5.2);

  return (
    <g opacity={fade}>
      {/* Left & Right animated conveyor tracks */}
      <line x1={leftBeltX} y1={beltY} x2={bx + 4} y2={beltY} stroke={blue} strokeWidth={10} strokeLinecap="round" opacity={palette.dark ? 0.2 : 0.14} />
      <line x1={leftBeltX} y1={beltY} x2={bx + 4} y2={beltY} stroke={blue} strokeWidth={3.5} strokeDasharray="12 12" strokeDashoffset={beltDash.toFixed(1)} strokeLinecap="round" />

      <line x1={bx + boxW - 4} y1={beltY} x2={rightBeltEnd} y2={beltY} stroke={green} strokeWidth={10} strokeLinecap="round" opacity={palette.dark ? 0.2 : 0.14} />
      <line x1={bx + boxW - 4} y1={beltY} x2={rightBeltEnd} y2={beltY} stroke={green} strokeWidth={3.5} strokeDasharray="12 12" strokeDashoffset={beltDash.toFixed(1)} strokeLinecap="round" />

      {/* Sliding glowing Input tokens entering the machine (fade cleanly before inlet collar!) */}
      {part.inputs.map((lbl, i) => {
        const n = part.inputs.length;
        const u = still ? 0.42 : (t * 0.48 + i / n) % 1;
        const laneOff = (i - (n - 1) / 2) * Math.min(54, boxH * 0.32);
        const pillW = Math.min(130, Math.max(76, lbl.length * 10 + 22));
        const startX = leftBeltX + pillW * 0.45 + 6;
        const endX = Math.max(startX + 10, bx - pillW * 0.5 - 14);
        const px = startX + (endX - startX) * u;
        const py = beltY + laneOff * (1 - u * 0.65);
        const op = Math.min(1, u * 7, (1 - u) * 5.5);
        return (
          <g key={`in${i}`} transform={`translate(${px.toFixed(1)} ${py.toFixed(1)})`} opacity={op}>
            <rect x={-pillW / 2} y={-18} width={pillW} height={36} rx={18} fill={palette.bg} stroke={blue} strokeWidth={2.5} />
            <text y={6} fontSize={19} fontWeight={700} fill={blue} textAnchor="middle" className="board-text">
              {lbl.slice(0, 12)}
            </text>
          </g>
        );
      })}

      {/* Sliding glowing Output tokens emerging transformed! */}
      {part.outputs.map((lbl, i) => {
        const n = part.outputs.length;
        const u = still ? 0.55 : (t * 0.48 + i / n + 0.5) % 1;
        const laneOff = (i - (n - 1) / 2) * Math.min(54, boxH * 0.32);
        const pillW = Math.min(134, Math.max(78, lbl.length * 10 + 22));
        const startX = bx + boxW + pillW * 0.5 + 14;
        const endX = Math.max(startX + 10, rightBeltEnd - pillW * 0.45);
        const px = startX + (endX - startX) * u;
        const py = beltY + laneOff * (0.35 + u * 0.65);
        const op = Math.min(1, u * 6, (1 - u) * 6);
        return (
          <g key={`out${i}`} transform={`translate(${px.toFixed(1)} ${py.toFixed(1)})`} opacity={op}>
            <rect x={-pillW / 2 - 4} y={-22} width={pillW + 8} height={44} rx={22} fill={green} opacity={0.14} />
            <rect x={-pillW / 2} y={-18} width={pillW} height={36} rx={18} fill={palette.bg} stroke={green} strokeWidth={2.8} />
            <text y={6} fontSize={19} fontWeight={700} fill={green} textAnchor="middle" className="board-text">
              {lbl.slice(0, 12)}
            </text>
          </g>
        );
      })}

      {/* Central Processor Machine Chamber with offset shadow & spinning meshing gears */}
      <rect x={bx + 6} y={by + 8} width={boxW} height={boxH} rx={24} fill="#000000" opacity={palette.dark ? 0.35 : 0.08} />
      <rect x={bx} y={by} width={boxW} height={boxH} rx={24} fill={wash} stroke={color} strokeWidth={3.5} />
      {/* Inlet & outlet funnel collars */}
      <rect x={bx - 10} y={cy - 26} width={14} height={52} rx={5} fill={blue} />
      <rect x={bx + boxW - 4} y={cy - 26} width={14} height={52} rx={5} fill={green} />

      {/* Counter-rotating meshing gears inside chamber */}
      <g transform={`rotate(${gearRot.toFixed(1)} ${(cx - 28).toFixed(1)} ${(cy - 10).toFixed(1)})`} opacity={0.85}>
        <polygon points={gearPoly(cx - 28, cy - 10, 8, 22, 30)} fill={color} stroke={palette.bg} strokeWidth={2} />
        <circle cx={cx - 28} cy={cy - 10} r={10} fill={palette.bg} />
      </g>
      <g transform={`rotate(${(-gearRot * (8 / 6) + 25).toFixed(1)} ${(cx + 24).toFixed(1)} ${(cy + 12).toFixed(1)})`} opacity={0.9}>
        <polygon points={gearPoly(cx + 24, cy + 12, 6, 16, 23)} fill={orange} stroke={palette.bg} strokeWidth={2} />
        <circle cx={cx + 24} cy={cy + 12} r={7.5} fill={palette.bg} />
      </g>

      {/* Pulsing energy spark at gear mesh point */}
      <circle cx={cx + 1} cy={cy + 2} r={(8 * corePulse).toFixed(1)} fill="#fef08a" opacity={0.75} />

      {/* Machine Title Banner */}
      <text x={cx} y={by + boxH + 34} fontSize={Math.min(30, part.h * 0.13)} fontWeight={700} fill={ink} textAnchor="middle" className="board-text">
        {part.title}
      </text>
    </g>
  );
}

/* ================================================================== */
/* 2. Multi-Body Keplerian Solar / Orbital System                      */
/* ================================================================== */

export function SolarView({
  part,
  lp,
  since,
  palette,
  still,
  explore,
}: {
  part: SolarPart;
  lp: number;
  since: number;
  palette: ThemePalette;
  still: boolean;
  explore?: ExploreOverrides;
}) {
  const centerCol = tc(part.color, palette);
  const ink = tc("#1f2937", palette);
  const purple = tc("#7c3aed", palette);
  const t = effectiveSimTime(since, still, explore);
  const cx = part.x + part.w / 2;
  const cy = part.y + part.h * 0.52;
  const maxRx = part.w * 0.45;
  const maxRy = part.h * 0.4;
  const n = part.bodies.length;
  const speedMul = part.mode === "fast" ? 1.8 : 1.0;

  // Optional "disappear" drama (or interactive "Vanish Star" toggle in Explore mode!):
  const vanishActive = (part.mode === "disappear" || !!explore?.vanishNow) && !still;
  const vanishCycle = vanishActive ? t % 5.6 : 0;
  const starOpacity = explore?.vanishNow && !still ? 0.12 : vanishActive ? (vanishCycle < 2.8 ? 1 : vanishCycle < 3.15 ? 1 - (vanishCycle - 2.8) / 0.35 : vanishCycle < 4.35 ? 0.1 : (vanishCycle - 4.35) / 1.25) : 1;
  const shockU = explore?.vanishNow && !still ? (t * 0.48) % 1 : vanishActive && vanishCycle >= 2.85 && vanishCycle < 5.1 ? (vanishCycle - 2.85) / 2.25 : 0;

  const planets = part.bodies.map((b, i) => {
    const frac = (i + 1) / (n + 0.35);
    const rx = maxRx * (0.28 + frac * 0.72);
    const ry = maxRy * (0.28 + frac * 0.72) * (part.mode === "elliptical" ? 0.62 : 0.78);
    // Real Keplerian speed: inner planets orbit MUCH faster than outer planets!
    const omega = (1.95 * speedMul) / Math.pow(0.45 + frac * 1.3, 1.35);
    const ang = -t * omega + i * 2.15;
    const col = tc(b.color, palette);
    const px = cx + rx * Math.cos(ang);
    const py = cy + ry * Math.sin(ang);
    const depth = 0.84 + 0.28 * ((Math.sin(ang) + 1) * 0.5);
    const r = Math.max(9, Math.min(18, 15 - i * 1.2)) * depth;
    return { ...b, col, rx, ry, ang, omega, px, py, r, inFront: Math.sin(ang) >= 0 };
  });

  const renderPlanet = (pl: (typeof planets)[number], key: string) => (
    <g key={key}>
      {/* Luminous comet arc trail behind planet */}
      {!still &&
        [1, 2, 3, 4, 5].map((k) => {
          const ta = pl.ang + k * 0.13;
          return (
            <circle
              key={k}
              cx={(cx + pl.rx * Math.cos(ta)).toFixed(1)}
              cy={(cy + pl.ry * Math.sin(ta)).toFixed(1)}
              r={(pl.r * (0.76 - k * 0.11)).toFixed(1)}
              fill={pl.col}
              opacity={0.36 * (1 - k / 6)}
            />
          );
        })}
      <circle cx={pl.px.toFixed(1)} cy={pl.py.toFixed(1)} r={(pl.r * 1.65).toFixed(1)} fill={pl.col} opacity={palette.dark ? 0.24 : 0.14} />
      <circle cx={pl.px.toFixed(1)} cy={pl.py.toFixed(1)} r={pl.r.toFixed(1)} fill={pl.col} stroke="#ffffff" strokeWidth={1.8} />
      <circle cx={(pl.px - pl.r * 0.3).toFixed(1)} cy={(pl.py - pl.r * 0.3).toFixed(1)} r={(pl.r * 0.28).toFixed(1)} fill="#ffffff" opacity={0.78} />
      <text
        x={pl.px.toFixed(1)}
        y={(pl.py + pl.r + 20).toFixed(1)}
        fontSize={18}
        fontWeight={700}
        fill={ink}
        textAnchor="middle"
        className="board-text"
        stroke={palette.bg}
        strokeWidth={4}
        paintOrder="stroke"
      >
        {pl.label.slice(0, 12)}
      </text>
    </g>
  );

  const starR = Math.max(22, Math.min(36, Math.min(part.w, part.h) * 0.11));
  const starPulse = 1 + 0.06 * Math.sin(t * 3.8);

  return (
    <g opacity={clamp01(lp * 2.4)}>
      {/* Tilted elliptical orbital paths */}
      {planets.map((pl, i) => (
        <ellipse
          key={`r${i}`}
          cx={cx}
          cy={cy}
          rx={(pl.rx * lp).toFixed(1)}
          ry={(pl.ry * lp).toFixed(1)}
          fill="none"
          stroke={pl.col}
          strokeWidth={2}
          strokeDasharray="6 7"
          opacity={palette.dark ? 0.34 : 0.26}
        />
      ))}

      {/* Expanding relativistic ripple wave if central star disappears! */}
      {shockU > 0 && (
        <ellipse
          cx={cx}
          cy={cy}
          rx={(maxRx * 1.05 * shockU).toFixed(1)}
          ry={(maxRy * 1.05 * shockU).toFixed(1)}
          fill="none"
          stroke={purple}
          strokeWidth={(5 * (1 - shockU) + 1.5).toFixed(1)}
          opacity={0.9 * (1 - shockU)}
        />
      )}

      {/* Planets behind the central star */}
      {planets.filter((p) => !p.inFront).map((p, i) => renderPlanet(p, `b${i}`))}

      {/* Central Star / Nucleus (with crisp dashed ghost rim when vanished in disappear mode!) */}
      {starOpacity < 0.55 && (
        <circle cx={cx} cy={cy} r={starR.toFixed(1)} fill="none" stroke={centerCol} strokeWidth={2.5} strokeDasharray="6 6" opacity={0.62} />
      )}
      <g opacity={starOpacity}>
        <circle cx={cx} cy={cy} r={(starR * 1.65 * starPulse).toFixed(1)} fill={centerCol} opacity={palette.dark ? 0.24 : 0.15} />
        <circle cx={cx} cy={cy} r={(starR * starPulse).toFixed(1)} fill={centerCol} stroke="#fef08a" strokeWidth={3} />
        <circle cx={cx - starR * 0.28} cy={cy - starR * 0.28} r={starR * 0.3} fill="#fef9c3" opacity={0.75} />
        <text x={cx} y={cy + starR + 24} fontSize={20} fontWeight={700} fill={centerCol} textAnchor="middle" className="board-text" stroke={palette.bg} strokeWidth={4} paintOrder="stroke">
          {part.centerLabel.slice(0, 14)}
        </text>
      </g>

      {/* Planets swinging across the front */}
      {planets.filter((p) => p.inFront).map((p, i) => renderPlanet(p, `f${i}`))}
    </g>
  );
}

/* ================================================================== */
/* 3. Continuous Spectrum / Scale with Live Chirp Wave & Beacon        */
/* ================================================================== */

export function SpectrumView({
  part,
  lp,
  since,
  palette,
  still,
  uid,
  explore,
}: {
  part: SpectrumPart;
  lp: number;
  since: number;
  palette: ThemePalette;
  still: boolean;
  uid: string;
  explore?: ExploreOverrides;
}) {
  const ink = tc("#1f2937", palette);
  const t = effectiveSimTime(since, still, explore);
  const padX = 22;
  const bx = part.x + padX;
  const bw = Math.max(120, part.w - padX * 2);
  const waveY = part.y + part.h * 0.24;
  const waveAmp = Math.min(20, part.h * 0.14);
  const barY = part.y + part.h * 0.48;
  const barH = Math.max(24, Math.min(36, part.h * 0.24));
  const gid = `sp_${uid.replace(/[^a-zA-Z0-9_]/g, "_")}`;

  // Continuous chirp sine wave: slow long waves on left -> ultra-fast short waves on right!
  const steps = 90;
  let waveD = "";
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = bx + u * bw;
    const phase = (u + u * u * 3.8) * Math.PI * 5 - t * 4.5;
    const y = waveY + Math.sin(phase) * waveAmp;
    waveD += `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)} `;
  }

  // Sliding beacon sweeps in smoothly with elastic spring + gentle micro-breathe (or tracks user Explore scrub live!)
  const activeTarget = explore?.scrub !== null && explore?.scrub !== undefined ? explore.scrub : part.highlight;
  const pos = explore?.scrub !== null && explore?.scrub !== undefined ? activeTarget : springOut(clamp01(lp / 0.85)) * activeTarget;
  const wobble = !still && lp >= 0.85 && (explore?.scrub === null || explore?.scrub === undefined) ? Math.sin(t * 3.2) * 0.012 : 0;
  const markerX = bx + clamp01(pos + wobble) * bw;

  return (
    <g opacity={clamp01(lp * 2.8)}>
      <defs>
        <linearGradient id={gid} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#ef4444" />
          <stop offset="22%" stopColor="#f97316" />
          <stop offset="42%" stopColor="#eab308" />
          <stop offset="60%" stopColor="#22c55e" />
          <stop offset="78%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>

      {/* Live propagating chirp frequency wave above spectrum */}
      <path d={waveD} fill="none" stroke={`url(#${gid})`} strokeWidth={3.5} strokeLinecap="round" opacity={0.85} />

      {/* Main glowing continuous spectrum bar */}
      <rect x={bx} y={barY} width={(bw * easeOutCubic(clamp01(lp * 1.4))).toFixed(1)} height={barH} rx={barH / 2} fill={`url(#${gid})`} />
      <rect x={bx} y={barY + 3} width={(bw * easeOutCubic(clamp01(lp * 1.4))).toFixed(1)} height={barH * 0.26} rx={barH * 0.13} fill="#ffffff" opacity={0.28} />

      {/* Zone divider ticks & labels */}
      {part.bands.map((lbl, i) => {
        const n = part.bands.length;
        const zx = bx + ((i + 0.5) / n) * bw;
        const isHot = Math.abs((i + 0.5) / n - part.highlight) < 0.6 / n;
        return (
          <g key={i}>
            {i > 0 && <line x1={bx + (i / n) * bw} y1={barY} x2={bx + (i / n) * bw} y2={barY + barH} stroke={palette.bg} strokeWidth={2.5} opacity={0.6} />}
            <text
              x={zx.toFixed(1)}
              y={barY + barH + 28}
              fontSize={Math.min(22, bw / (n * 5.2))}
              fontWeight={isHot ? 800 : 600}
              fill={ink}
              opacity={isHot ? 1 : 0.7}
              textAnchor="middle"
              className="board-text"
            >
              {lbl.slice(0, 12)}
            </text>
          </g>
        );
      })}

      {/* Elastic luminous beacon pinpointing target zone */}
      <g transform={`translate(${markerX.toFixed(1)} ${(barY + barH / 2).toFixed(1)})`}>
        <circle r={(barH * 0.85 + Math.sin(t * 4) * 3).toFixed(1)} fill="#ffffff" opacity={0.22} />
        <rect x={-5} y={-barH * 0.68} width={10} height={barH * 1.36} rx={5} fill="#ffffff" stroke={ink} strokeWidth={2.5} />
        <polygon points={`0,${(-barH * 0.76).toFixed(1)} -9,${(-barH * 1.1).toFixed(1)} 9,${(-barH * 1.1).toFixed(1)}`} fill={ink} />
      </g>
    </g>
  );
}

/* ================================================================== */
/* 4. Unified 60fps Textbook Simulator (10 Iconic Live Modes!)         */
/* ================================================================== */

export function SimView({
  part,
  lp,
  since,
  palette,
  still,
  uid = "sim",
  explore,
}: {
  part: SimPart;
  lp: number;
  since: number;
  palette: ThemePalette;
  still: boolean;
  uid?: string;
  explore?: ExploreOverrides;
}) {
  if (
    part.mode === "dna_replication" ||
    part.mode === "blackhole_lensing" ||
    part.mode === "photosynthesis" ||
    part.mode === "supply_demand" ||
    part.mode === "sound_longitudinal" ||
    part.mode === "double_slit" ||
    part.mode === "tectonics" ||
    part.mode === "neural_backprop" ||
    part.mode === "mitosis" ||
    part.mode === "atom_orbitals" ||
    part.mode === "rocket_staging" ||
    part.mode === "encryption" ||
    part.mode === "heart_pump" ||
    part.mode === "greenhouse" ||
    part.mode === "blockchain"
  ) {
    return <SimExtraView part={part} lp={lp} since={since} palette={palette} still={still} explore={explore} />;
  }
  const accent = tc(part.color, palette);
  const tint = tc(part.tint, palette);
  const wash = tc(part.wash, palette);
  const ink = tc("#1f2937", palette);
  const blue = tc("#2563eb", palette);
  const green = tc("#15803d", palette);
  const orange = tc("#ea580c", palette);
  const red = tc("#dc2626", palette);
  const purple = tc("#7c3aed", palette);
  const t = effectiveSimTime(since, still, explore);
  const cx = part.x + part.w / 2;
  const cy = part.y + part.h / 2;
  const fade = clamp01(lp * 2.4);

  const frame = (
    <rect
      x={part.x}
      y={part.y}
      width={part.w}
      height={part.h}
      rx={20}
      fill={wash}
      fillOpacity={palette.dark ? 0.34 : 0.22}
      stroke={palette.dark ? accent : tint}
      strokeOpacity={palette.dark ? 0.42 : 0.9}
      strokeWidth={2.2}
    />
  );

  switch (part.mode) {
    case "grid_warp": {
      // 3Blue1Brown Manim signature: animated 2D linear transformation with glowing i-hat & j-hat basis vectors!
      const phase = explore?.scrub !== null && explore?.scrub !== undefined ? explore.scrub : still ? 0.85 : 0.5 - 0.5 * Math.cos(t * 1.15);
      const u = easeInOutCubic(phase);
      // Smoothly transforms identity [[1,0],[0,1]] -> shear+rotation [[1.15, 0.55], [-0.25, 0.95]]
      const m11 = 1 + 0.15 * u;
      const m12 = 0.58 * u;
      const m21 = -0.26 * u;
      const m22 = 1 - 0.08 * u;
      const unit = Math.min(part.w, part.h) * 0.125;
      const map = (gx: number, gy: number): [number, number] => [cx + (m11 * gx + m12 * gy) * unit, cy - (m21 * gx + m22 * gy) * unit];
      const range = [-3, -2, -1, 0, 1, 2, 3];
      const [ix, iy] = map(1.6, 0);
      const [jx, jy] = map(0, 1.6);
      return (
        <g opacity={fade}>
          {frame}
          {/* Ghost original grid */}
          {range.map((k) => (
            <g key={`bg${k}`} stroke={ink} strokeWidth={1} opacity={palette.dark ? 0.14 : 0.08}>
              <line x1={cx - 3 * unit} y1={cy - k * unit} x2={cx + 3 * unit} y2={cy - k * unit} />
              <line x1={cx + k * unit} y1={cy - 3 * unit} x2={cx + k * unit} y2={cy + 3 * unit} />
            </g>
          ))}
          {/* Warping transformed coordinate grid */}
          {range.map((k) => {
            const [ax, ay] = map(-3, k);
            const [bx, by] = map(3, k);
            const [cx2, cy2] = map(k, -3);
            const [dx, dy] = map(k, 3);
            const isAxis = k === 0;
            return (
              <g key={`tr${k}`} stroke={isAxis ? ink : blue} strokeWidth={isAxis ? 2.5 : 1.7} opacity={isAxis ? 0.72 : 0.58}>
                <line x1={ax.toFixed(1)} y1={ay.toFixed(1)} x2={bx.toFixed(1)} y2={by.toFixed(1)} />
                <line x1={cx2.toFixed(1)} y1={cy2.toFixed(1)} x2={dx.toFixed(1)} y2={dy.toFixed(1)} />
              </g>
            );
          })}
          {/* Transformed unit square determinant area */}
          {(() => {
            const p0 = map(0, 0);
            const p1 = map(1.6, 0);
            const p2 = map(1.6, 1.6);
            const p3 = map(0, 1.6);
            return <polygon points={`${p0[0]},${p0[1]} ${p1[0]},${p1[1]} ${p2[0]},${p2[1]} ${p3[0]},${p3[1]}`} fill={orange} opacity={0.22} />;
          })()}
          {/* Glowing emerald i-hat & coral j-hat basis vectors */}
          <line x1={cx} y1={cy} x2={ix.toFixed(1)} y2={iy.toFixed(1)} stroke={green} strokeWidth={5} strokeLinecap="round" />
          <circle cx={ix.toFixed(1)} cy={iy.toFixed(1)} r={7} fill={green} stroke="#ffffff" strokeWidth={2} />
          <line x1={cx} y1={cy} x2={jx.toFixed(1)} y2={jy.toFixed(1)} stroke={red} strokeWidth={5} strokeLinecap="round" />
          <circle cx={jx.toFixed(1)} cy={jy.toFixed(1)} r={7} fill={red} stroke="#ffffff" strokeWidth={2} />
          <circle cx={cx} cy={cy} r={5} fill={ink} />
        </g>
      );
    }

    case "immune": {
      // Spiky red viruses intercepted by glowing cyan Y-shaped antibodies with green neutralization bursts!
      const cyc = still ? 0.55 : (t * 0.34) % 1;
      const targets: [number, number][] = [
        [part.x + part.w * 0.3, part.y + part.h * 0.35],
        [part.x + part.w * 0.68, part.y + part.h * 0.32],
        [part.x + part.w * 0.48, part.y + part.h * 0.68],
      ];
      return (
        <g opacity={fade}>
          {frame}
          {targets.map(([vx0, vy0], i) => {
            const loc = (cyc + i * 0.33) % 1;
            const vx = vx0 + Math.sin(t * 2 + i * 2) * 14;
            const vy = vy0 + Math.cos(t * 1.7 + i) * 10;
            const locked = loc > 0.52;
            const approach = clamp01(loc / 0.52);
            const abX = vx + (1 - approach) * (i % 2 === 0 ? -90 : 90);
            const abY = vy + (1 - approach) * 55;
            const burst = locked ? clamp01((loc - 0.52) / 0.36) : 0;
            const vOpacity = locked ? Math.max(0.18, 1 - burst * 0.8) : 1;
            return (
              <g key={i}>
                {/* Spiky pathogen virus */}
                <g opacity={vOpacity}>
                  {[0, 1, 2, 3, 4, 5].map((k) => {
                    const a = (k * Math.PI) / 3 + t * 0.8;
                    return <line key={k} x1={vx} y1={vy} x2={(vx + 24 * Math.cos(a)).toFixed(1)} y2={(vy + 24 * Math.sin(a)).toFixed(1)} stroke={red} strokeWidth={3} strokeLinecap="round" />;
                  })}
                  <circle cx={vx} cy={vy} r={16} fill={red} stroke="#fecdd3" strokeWidth={2} />
                </g>
                {/* Y-shaped seeking antibody */}
                <g transform={`translate(${abX.toFixed(1)} ${abY.toFixed(1)}) rotate(${(i % 2 === 0 ? 35 : -35)})`} stroke={blue} strokeWidth={4} strokeLinecap="round">
                  <line x1={0} y1={14} x2={0} y2={0} />
                  <line x1={0} y1={0} x2={-11} y2={-11} />
                  <line x1={0} y1={0} x2={11} y2={-11} />
                  <circle cx={-11} cy={-11} r={3.5} fill="#38bdf8" stroke="none" />
                  <circle cx={11} cy={-11} r={3.5} fill="#38bdf8" stroke="none" />
                </g>
                {/* Green neutralization halo burst */}
                {burst > 0 && burst < 1 && (
                  <circle cx={vx} cy={vy} r={(18 + easeOutCubic(burst) * 44).toFixed(1)} fill="none" stroke={green} strokeWidth={4 * (1 - burst)} opacity={1 - burst} />
                )}
              </g>
            );
          })}
        </g>
      );
    }

    case "doppler": {
      // Moving emitter racing rightward with ALWAYS-ACTIVE compressed blue-shifted front waves & stretched red-shifted rear waves!
      const clipId = `dop_${uid.replace(/[^a-zA-Z0-9_]/g, "_")}`;
      const speedX = part.w * 0.11; // source velocity
      const waveSpeed = part.w * 0.24; // wave propagation speed (> speedX so subsonic classic Doppler!)
      const sx = part.x + part.w * (0.52 + (still ? 0.14 : 0.22 * Math.sin(t * 0.9)));
      const freqMul = explore?.freqMul ?? 1;
      const emitPeriod = 0.52 / Math.max(0.4, freqMul);
      const wavePhase = still ? 0.35 : (t % emitPeriod) / emitPeriod;
      const waveCount = 6;
      return (
        <g opacity={fade}>
          <defs>
            <clipPath id={clipId}>
              <rect x={part.x + 2} y={part.y + 2} width={part.w - 4} height={part.h - 4} rx={18} />
            </clipPath>
          </defs>
          {frame}
          <g clipPath={`url(#${clipId})`}>
            {Array.from({ length: waveCount }, (_, i) => {
              const age = (i + wavePhase) * emitPeriod;
              const ex = sx - speedX * age;
              const r = waveSpeed * age;
              const maxR = part.w * 0.72;
              if (r <= 2 || r > maxR) return null;
              const op = Math.max(0.14, 0.88 * (1 - r / maxR));
              return (
                <g key={i} opacity={op}>
                  <path d={`M${ex.toFixed(1)} ${(cy - r).toFixed(1)} A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${ex.toFixed(1)} ${(cy + r).toFixed(1)}`} fill="none" stroke={blue} strokeWidth={3.2} />
                  <path d={`M${ex.toFixed(1)} ${(cy - r).toFixed(1)} A${r.toFixed(1)} ${r.toFixed(1)} 0 0 0 ${ex.toFixed(1)} ${(cy + r).toFixed(1)}`} fill="none" stroke={red} strokeWidth={3.2} />
                </g>
              );
            })}
            {/* Moving sound/light source with velocity arrow */}
            <line x1={sx} y1={cy} x2={sx + 44} y2={cy} stroke={orange} strokeWidth={3.5} strokeLinecap="round" />
            <polygon points={`${(sx + 50).toFixed(1)},${cy} ${(sx + 38).toFixed(1)},${cy - 6} ${(sx + 38).toFixed(1)},${cy + 6}`} fill={orange} />
            <circle cx={sx.toFixed(1)} cy={cy} r={14} fill={orange} stroke="#ffffff" strokeWidth={2.5} />
          </g>
          <text x={part.x + 18} y={part.y + 28} fontSize={18} fontWeight={700} fill={red} className="board-text">Longer (Low)</text>
          <text x={part.x + part.w - 18} y={part.y + 28} fontSize={18} fontWeight={700} fill={blue} textAnchor="end" className="board-text">Shorter (High)</text>
        </g>
      );
    }

    case "circuit": {
      // Closed illuminated electric loop with battery, glowing pulsing bulb, and endless racing electrons!
      const lx = part.x + 48;
      const rx = part.x + part.w - 48;
      const ty = part.y + 48;
      const by = part.y + part.h - 48;
      const perim = 2 * (rx - lx) + 2 * (by - ty);
      const ptOnLoop = (frac: number): [number, number] => {
        let d = (((frac % 1) + 1) % 1) * perim;
        const w = rx - lx;
        const h = by - ty;
        if (d < w) return [lx + d, ty];
        d -= w;
        if (d < h) return [rx, ty + d];
        d -= h;
        if (d < w) return [rx - d, by];
        d -= w;
        return [lx, by - d];
      };
      const glow = 0.72 + 0.28 * Math.sin(t * 5);
      return (
        <g opacity={fade}>
          {frame}
          <rect x={lx} y={ty} width={rx - lx} height={by - ty} rx={16} fill="none" stroke={blue} strokeWidth={5} opacity={0.75} />
          {/* Racing golden electrons */}
          {Array.from({ length: 12 }, (_, i) => {
            const [ex, ey] = ptOnLoop(t * 0.22 + i / 12);
            return (
              <g key={i}>
                <circle cx={ex.toFixed(1)} cy={ey.toFixed(1)} r={9} fill="#facc15" opacity={0.28} />
                <circle cx={ex.toFixed(1)} cy={ey.toFixed(1)} r={4.5} fill="#fef08a" stroke={orange} strokeWidth={1.6} />
              </g>
            );
          })}
          {/* Battery on left wire */}
          <rect x={lx - 18} y={cy - 26} width={36} height={52} rx={6} fill={palette.bg} stroke={green} strokeWidth={3} />
          <text x={lx} y={cy - 6} fontSize={18} fontWeight={800} fill={green} textAnchor="middle">+</text>
          <text x={lx} y={cy + 18} fontSize={18} fontWeight={800} fill={red} textAnchor="middle">−</text>
          {/* Glowing powered bulb on right wire */}
          <circle cx={rx} cy={cy} r={(36 * glow).toFixed(1)} fill="#facc15" opacity={palette.dark ? 0.28 : 0.2} />
          <circle cx={rx} cy={cy} r={22} fill="#fef08a" stroke={orange} strokeWidth={3} />
          <path d={`M${rx - 8},${cy + 4} Q${rx},${cy - 10} ${rx + 8},${cy + 4}`} fill="none" stroke={orange} strokeWidth={3} strokeLinecap="round" />
        </g>
      );
    }

    case "chain_reaction": {
      // Cascading fission / branching chain reaction (1 -> 2 -> 4 -> 8) with shockwave flashes!
      const cyc = still ? 0.72 : (t * 0.34) % 1;
      const gens: { x: number; y: number; at: number }[] = [
        { x: part.x + part.w * 0.16, y: cy, at: 0.1 },
        { x: part.x + part.w * 0.42, y: part.y + part.h * 0.32, at: 0.32 },
        { x: part.x + part.w * 0.42, y: part.y + part.h * 0.68, at: 0.32 },
        { x: part.x + part.w * 0.72, y: part.y + part.h * 0.2, at: 0.56 },
        { x: part.x + part.w * 0.72, y: part.y + part.h * 0.42, at: 0.56 },
        { x: part.x + part.w * 0.72, y: part.y + part.h * 0.58, at: 0.56 },
        { x: part.x + part.w * 0.72, y: part.y + part.h * 0.8, at: 0.56 },
      ];
      const links: [number, number][] = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]];
      return (
        <g opacity={fade}>
          {frame}
          {links.map(([a, b], i) => {
            const p0 = gens[a];
            const p1 = gens[b];
            const prog = clamp01((cyc - p0.at) / Math.max(0.05, p1.at - p0.at));
            if (prog <= 0) return null;
            const mx = p0.x + (p1.x - p0.x) * prog;
            const my = p0.y + (p1.y - p0.y) * prog;
            return (
              <g key={i}>
                <line x1={p0.x} y1={p0.y} x2={mx.toFixed(1)} y2={my.toFixed(1)} stroke={orange} strokeWidth={3} strokeDasharray="6 4" opacity={0.75} />
                {prog < 1 && <circle cx={mx.toFixed(1)} cy={my.toFixed(1)} r={5.5} fill="#fef08a" stroke={orange} strokeWidth={1.6} />}
              </g>
            );
          })}
          {gens.map((g, i) => {
            const hit = cyc >= g.at;
            const dt = cyc - g.at;
            const ring = hit && dt < 0.25 ? dt / 0.25 : 0;
            return (
              <g key={i}>
                {ring > 0 && <circle cx={g.x} cy={g.y} r={(16 + ring * 44).toFixed(1)} fill="none" stroke={orange} strokeWidth={4 * (1 - ring)} opacity={1 - ring} />}
                <circle cx={g.x} cy={g.y} r={hit ? 15 : 13} fill={hit ? orange : blue} stroke="#ffffff" strokeWidth={2} />
              </g>
            );
          })}
        </g>
      );
    }

    case "fluid": {
      // Bernoulli Venturi pipe: particles visibly accelerate & turn bright orange through the narrow throat!
      const lx = part.x + 18;
      const rw = part.w - 36;
      const halfAt = (u: number) => {
        const pinch = Math.exp(-(((u - 0.5) / 0.18) ** 2));
        return part.h * (0.36 - 0.21 * pinch);
      };
      let topD = "";
      let botD = "";
      for (let i = 0; i <= 32; i++) {
        const u = i / 32;
        const x = lx + u * rw;
        const h = halfAt(u);
        topD += `${i ? "L" : "M"}${x.toFixed(1)} ${(cy - h).toFixed(1)} `;
        botD += `${i ? "L" : "M"}${x.toFixed(1)} ${(cy + h).toFixed(1)} `;
      }
      return (
        <g opacity={fade}>
          {frame}
          <path d={topD} fill="none" stroke={ink} strokeWidth={4} strokeLinecap="round" opacity={0.75} />
          <path d={botD} fill="none" stroke={ink} strokeWidth={4} strokeLinecap="round" opacity={0.75} />
          {Array.from({ length: 18 }, (_, i) => {
            const lane = ((i % 3) - 1) * 0.58;
            // Nonlinear warp so particles move ~2.6x faster through the narrow middle!
            const raw = (t * 0.38 + i / 18) % 1;
            const u = raw;
            const pinch = Math.exp(-(((u - 0.5) / 0.18) ** 2));
            const x = lx + u * rw;
            const y = cy + lane * halfAt(u);
            const len = 12 + pinch * 26;
            return (
              <line
                key={i}
                x1={Math.max(lx, x - len).toFixed(1)}
                y1={y.toFixed(1)}
                x2={x.toFixed(1)}
                y2={y.toFixed(1)}
                stroke={pinch > 0.45 ? orange : blue}
                strokeWidth={5}
                strokeLinecap="round"
                opacity={0.88}
              />
            );
          })}
        </g>
      );
    }

    case "pendulum_wave": {
      // Hypnotic 9-pendulum harmonic phase wave!
      const n = 9;
      const topY = part.y + 24;
      const maxLen = part.h - 62;
      const cols = [blue, green, orange, purple, red];
      return (
        <g opacity={fade}>
          {frame}
          <line x1={part.x + 28} y1={topY} x2={part.x + part.w - 28} y2={topY} stroke={ink} strokeWidth={4} strokeLinecap="round" />
          {Array.from({ length: n }, (_, i) => {
            const px = part.x + 48 + (i / (n - 1)) * (part.w - 96);
            const len = maxLen * (0.58 + (i / (n - 1)) * 0.36);
            const freq = (2.0 + i * 0.24) * (explore?.freqMul ?? 1);
            const ang = Math.sin(t * freq) * 0.56;
            const bx = px + Math.sin(ang) * len;
            const by = topY + Math.cos(ang) * len;
            const col = cols[i % cols.length];
            return (
              <g key={i}>
                <line x1={px} y1={topY} x2={bx.toFixed(1)} y2={by.toFixed(1)} stroke={ink} strokeWidth={2} opacity={0.45} />
                <circle cx={bx.toFixed(1)} cy={by.toFixed(1)} r={12} fill={col} stroke="#ffffff" strokeWidth={2} />
              </g>
            );
          })}
        </g>
      );
    }

    case "diffusion": {
      // Molecules start concentrated on the left and diffuse across a dashed membrane into equilibrium!
      const spread =
        explore?.scrub !== null && explore?.scrub !== undefined
          ? 0.08 + 0.92 * explore.scrub
          : still
            ? 0.7
            : 0.15 + 0.85 * easeOutCubic(clamp01((t % 6.5) / 4.2));
      const pad = 22;
      const w = part.w - pad * 2;
      const h = part.h - pad * 2;
      return (
        <g opacity={fade}>
          {frame}
          <line x1={cx} y1={part.y + 14} x2={cx} y2={part.y + part.h - 14} stroke={ink} strokeWidth={3} strokeDasharray="8 8" opacity={0.48} />
          {Array.from({ length: 22 }, (_, i) => {
            const seed = Math.sin(i * 19.3 + 4.1) * 43758.5453;
            const r1 = seed - Math.floor(seed);
            const r2 = (seed * 7.3) - Math.floor(seed * 7.3);
            const xLeft = part.x + pad + r1 * (w * 0.42);
            const xEq = part.x + pad + r1 * w;
            const x = xLeft + (xEq - xLeft) * spread + Math.sin(t * (2.5 + r2 * 2) + i) * 14;
            const y = part.y + pad + r2 * h + Math.cos(t * (2.2 + r1 * 2) + i) * 12;
            const col = i % 3 === 0 ? purple : blue;
            return <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r={7} fill={col} opacity={0.88} />;
          })}
        </g>
      );
    }

    case "gravity_well": {
      // 3D wireframe hyperbolic spacetime funnel with multiple marbles orbiting down the curved depression!
      const rings = 6;
      const topY = part.y + part.h * 0.22;
      const depth = part.h * 0.62;
      return (
        <g opacity={fade}>
          {frame}
          {/* Funnel rings */}
          {Array.from({ length: rings }, (_, i) => {
            const u = (i + 1) / rings;
            const rx = part.w * 0.44 * u;
            const ry = part.h * 0.14 * u;
            const y = topY + depth * Math.pow(1 - u, 1.85);
            return <ellipse key={i} cx={cx} cy={y.toFixed(1)} rx={rx.toFixed(1)} ry={ry.toFixed(1)} fill="none" stroke={purple} strokeWidth={2} opacity={0.58} />;
          })}
          {/* Radial funnel ribs */}
          {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
            const a = (k * Math.PI) / 4;
            let d = "";
            for (let s = 1; s <= 12; s++) {
              const u = s / 12;
              const x = cx + part.w * 0.44 * u * Math.cos(a);
              const y = topY + depth * Math.pow(1 - u, 1.85) + part.h * 0.14 * u * Math.sin(a);
              d += `${s === 1 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)} `;
            }
            return <path key={k} d={d} fill="none" stroke={blue} strokeWidth={1.6} opacity={0.42} />;
          })}
          {/* Central heavy mass */}
          <circle cx={cx} cy={topY + depth * 0.85} r={18} fill={orange} stroke="#fef08a" strokeWidth={3} />
          {/* Orbiting marbles */}
          {[0.42, 0.76].map((u, idx) => {
            const ang = -t * (2.6 - idx * 1.05) + idx * 2.3;
            const mx = cx + part.w * 0.44 * u * Math.cos(ang);
            const my = topY + depth * Math.pow(1 - u, 1.85) + part.h * 0.14 * u * Math.sin(ang);
            return (
              <g key={idx}>
                <circle cx={mx.toFixed(1)} cy={my.toFixed(1)} r={12} fill={blue} opacity={0.22} />
                <circle cx={mx.toFixed(1)} cy={my.toFixed(1)} r={7.5} fill={idx === 0 ? "#38bdf8" : green} stroke="#ffffff" strokeWidth={2} />
              </g>
            );
          })}
        </g>
      );
    }

    default: {
      // Ecosystem energy cycle: Sun -> Producers -> Consumers -> Decomposers loop!
      const nodes = [
        { label: "Sun", x: cx, y: part.y + part.h * 0.2, col: orange },
        { label: "Plants", x: part.x + part.w * 0.78, y: cy, col: green },
        { label: "Animals", x: cx, y: part.y + part.h * 0.8, col: blue },
        { label: "Soil", x: part.x + part.w * 0.22, y: cy, col: purple },
      ];
      return (
        <g opacity={fade}>
          {frame}
          {nodes.map((n0, i) => {
            const n1 = nodes[(i + 1) % nodes.length];
            const u = still ? 0.5 : (t * 0.55 + i * 0.25) % 1;
            const px = n0.x + (n1.x - n0.x) * u;
            const py = n0.y + (n1.y - n0.y) * u;
            return (
              <g key={i}>
                <line x1={n0.x} y1={n0.y} x2={n1.x} y2={n1.y} stroke={n0.col} strokeWidth={3} strokeDasharray="8 6" opacity={0.5} />
                <circle cx={px.toFixed(1)} cy={py.toFixed(1)} r={6.5} fill={n0.col} stroke="#ffffff" strokeWidth={1.6} />
              </g>
            );
          })}
          {nodes.map((nd, i) => {
            const pulse = 1 + 0.06 * Math.sin(t * 3 + i * 1.5);
            return (
              <g key={`nd${i}`}>
                <circle cx={nd.x} cy={nd.y} r={(28 * pulse).toFixed(1)} fill={palette.bg} stroke={nd.col} strokeWidth={3.5} />
                <text x={nd.x} y={nd.y + 6} fontSize={18} fontWeight={700} fill={nd.col} textAnchor="middle" className="board-text">
                  {nd.label}
                </text>
              </g>
            );
          })}
        </g>
      );
    }
  }
}
