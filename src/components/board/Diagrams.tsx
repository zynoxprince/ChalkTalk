"use client";

import { clamp01, easeOutCubic, springOut } from "@/lib/board/anim";
import { effectiveSimTime, type ExploreOverrides } from "@/lib/board/explore";
import type { Part } from "@/lib/board/layout";
import { resolveThemeColor, type ThemePalette } from "@/lib/board/themes";

type MachinePart = Extract<Part, { type: "machine" }>;
type SolarPart = Extract<Part, { type: "solar" }>;
type SpectrumPart = Extract<Part, { type: "spectrum" }>;
type DiagramPart = Extract<Part, { type: "diagram" }>;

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
/* 4. Layers: a cutaway sphere, or a floating stack of plates           */
/* ================================================================== */

export function DiagramView({
  part,
  lp,
  since,
  palette,
  still,
  explore,
}: {
  part: DiagramPart;
  lp: number;
  since: number;
  palette: ThemePalette;
  still: boolean;
  explore?: ExploreOverrides;
}) {
  const t = effectiveSimTime(since, still, explore);
  const fade = clamp01(lp * 2.5);
  const ink = tc("#1f2937", palette);
  const blue = tc("#2563eb", palette);
  const green = tc("#15803d", palette);
  const orange = tc("#ea580c", palette);
  const purple = tc("#7c3aed", palette);
  const red = tc("#dc2626", palette);
  const accent = tc(part.color, palette);
  const layerCols = [orange, red, purple, blue, green, accent];
  const layers = part.layers.length >= 2 ? part.layers : ["Core", "Mantle", "Crust"];
  const n = layers.length;
  const activeIdx = still ? 0 : Math.floor(t / 1.9) % n;

  if (part.mode === "concentric") {
    // Cutaway concentric sphere + leader callouts horizontally balanced inside part.w!
    const maxR = Math.min(part.h * 0.44, part.w * 0.27);
    const fontSize = Math.max(18, Math.min(26, Math.round(part.h * 0.048)));
    const pillH = Math.max(34, Math.min(48, Math.round(fontSize * 1.8)));
    const maxLblLen = Math.max(...layers.map((l) => Math.min(22, l.length)), 6);
    const estPillW = Math.min(part.w * 0.34, Math.max(112, maxLblLen * (fontSize * 0.56) + 28));
    const leaderGap = Math.max(44, Math.min(82, part.w * 0.08));
    const totalContentW = maxR * 2 + leaderGap + estPillW;
    const leftEdge = part.x + Math.max(16, (part.w - totalContentW) / 2);
    const cx = leftEdge + maxR;
    const cy = part.y + part.h * 0.52;
    const labelStartX = cx + maxR + leaderGap;
    const labelSpanH = Math.min(part.h * 0.84, n * (pillH + 18));
    const labelTopY = cy - labelSpanH / 2 + labelSpanH / (n * 2);

    return (
      <g opacity={fade}>
        {/* Concentric rings painted outer -> inner so core sits on top */}
        {[...layers].reverse().map((_, revI) => {
          const idx = n - 1 - revI;
          const frac = (idx + 1) / n;
          const revP = clamp01((lp - idx * 0.1) * 2.2);
          const r = maxR * (0.24 + 0.76 * frac) * easeOutCubic(revP);
          const col = layerCols[idx % layerCols.length];
          const isActive = idx === activeIdx;
          const pulse = isActive && !still ? 1 + 0.03 * Math.sin(t * 5.2) : 1;
          return (
            <g key={`ring${idx}`}>
              <circle
                cx={cx}
                cy={cy}
                r={(r * pulse).toFixed(1)}
                fill={col}
                opacity={palette.dark ? (isActive ? 0.36 : 0.22) : isActive ? 0.24 : 0.13}
              />
              <circle
                cx={cx}
                cy={cy}
                r={(r * pulse).toFixed(1)}
                fill="none"
                stroke={col}
                strokeWidth={isActive ? 4.2 : 2.6}
                opacity={isActive ? 1 : 0.84}
              />
            </g>
          );
        })}

        {/* Specular cutaway highlight wedge (3D cross-section sheen) */}
        <path
          d={`M ${cx} ${cy} L ${(cx - maxR * 0.72).toFixed(1)} ${(cy - maxR * 0.68).toFixed(1)} A ${maxR.toFixed(1)} ${maxR.toFixed(1)} 0 0 1 ${(cx + maxR * 0.25).toFixed(1)} ${(cy - maxR * 0.96).toFixed(1)} Z`}
          fill="#ffffff"
          opacity={palette.dark ? 0.09 : 0.26}
        />
        {/* Glowing inner core beacon */}
        <circle cx={cx} cy={cy} r={(maxR * 0.11 * (1 + 0.1 * Math.sin(t * 4))).toFixed(1)} fill="#fef08a" opacity={0.9} />

        {/* Non-overlapping leader lines & callout pills */}
        {layers.map((lbl, idx) => {
          const midR = maxR * (0.24 + 0.76 * ((idx + 0.5) / n));
          const ang = -0.68 + (idx / Math.max(1, n - 1)) * 1.36;
          const ax = cx + (idx === 0 ? 0 : midR * Math.cos(ang));
          const ay = cy + (idx === 0 ? 0 : midR * Math.sin(ang));
          const ly = labelTopY + (idx * labelSpanH) / n;
          const col = layerCols[idx % layerCols.length];
          const isActive = idx === activeIdx;
          const show = clamp01((lp - 0.18 - idx * 0.08) * 3);
          const clean = lbl.slice(0, 22);
          const textW = Math.max(92, Math.min(part.x + part.w - labelStartX - 14, clean.length * (fontSize * 0.56) + 28));
          return (
            <g key={`lbl${idx}`} opacity={show}>
              <polyline
                points={`${ax.toFixed(1)},${ay.toFixed(1)} ${(labelStartX - 24).toFixed(1)},${ly.toFixed(1)} ${(labelStartX - 4).toFixed(1)},${ly.toFixed(1)}`}
                fill="none"
                stroke={col}
                strokeWidth={isActive ? 3.2 : 2}
                strokeDasharray={isActive ? undefined : "6 5"}
                opacity={isActive ? 0.96 : 0.68}
              />
              <circle cx={ax.toFixed(1)} cy={ay.toFixed(1)} r={isActive ? 6 : 4.5} fill={col} stroke={palette.bg} strokeWidth={1.8} />
              <rect
                x={labelStartX}
                y={ly - pillH / 2}
                width={textW}
                height={pillH}
                rx={pillH * 0.32}
                fill={isActive ? col : palette.bg}
                fillOpacity={isActive ? (palette.dark ? 0.3 : 0.15) : 0.94}
                stroke={col}
                strokeWidth={isActive ? 2.8 : 1.7}
              />
              <text
                x={labelStartX + 14}
                y={ly + fontSize * 0.34}
                fontSize={fontSize}
                fontWeight={isActive ? 800 : 700}
                fill={isActive ? col : ink}
                className="board-text"
              >
                {clean}
              </text>
            </g>
          );
        })}
      </g>
    );
  }

  // "stack": 3D Isometric floating layers with extruded thickness & glowing vertical data pulse!
  const fontSize = Math.max(18, Math.min(26, Math.round(part.h * 0.046)));
  const pillH = Math.max(34, Math.min(46, Math.round(fontSize * 1.75)));
  const plateRx = Math.min(part.w * 0.25, 240);
  const plateRy = Math.min(48, Math.max(26, part.h * 0.095));
  const extrude = Math.max(11, Math.min(18, Math.round(part.h * 0.032)));
  const leaderGap = Math.max(34, Math.min(64, part.w * 0.06));
  const maxLblLen = Math.max(...layers.map((l) => Math.min(24, l.length)), 8);
  const estPillW = Math.min(part.w * 0.36, Math.max(120, maxLblLen * (fontSize * 0.54) + 28));
  const totalW = plateRx * 2 + leaderGap + estPillW;
  const cx = part.x + Math.max(plateRx + 16, (part.w - totalW) / 2 + plateRx);
  const labelX = cx + plateRx + leaderGap;
  const topY = part.y + plateRy + 28;
  const botY = part.y + part.h - plateRy - 32;
  const stepY = n > 1 ? (botY - topY) / (n - 1) : 0;
  const beamU = still ? 0.5 : (t * 0.55) % 1;
  const beamY = botY - (botY - topY) * beamU;

  return (
    <g opacity={fade}>
      {/* Central glowing spine connecting the floating plates */}
      <line x1={cx} y1={topY - 12} x2={cx} y2={botY + 18} stroke={accent} strokeWidth={3.2} strokeDasharray="7 6" opacity={0.46} />

      {/* Render bottom-to-top so higher plates overlap lower plates with true 3D depth */}
      {[...layers].reverse().map((lbl, revI) => {
        const idx = n - 1 - revI;
        const floatY = still ? 0 : Math.sin(t * 2.2 - idx * 0.72) * 3.8;
        const py = topY + idx * stepY + floatY;
        const col = layerCols[idx % layerCols.length];
        const isActive = idx === activeIdx;
        const enter = clamp01((lp - revI * 0.08) * 2.4);
        const drop = (1 - easeOutCubic(enter)) * 24;
        const y = py - drop;
        const topPts = `${cx},${(y - plateRy).toFixed(1)} ${(cx + plateRx).toFixed(1)},${y.toFixed(1)} ${cx},${(y + plateRy).toFixed(1)} ${(cx - plateRx).toFixed(1)},${y.toFixed(1)}`;
        const leftSide = `${(cx - plateRx).toFixed(1)},${y.toFixed(1)} ${cx},${(y + plateRy).toFixed(1)} ${cx},${(y + plateRy + extrude).toFixed(1)} ${(cx - plateRx).toFixed(1)},${(y + extrude).toFixed(1)}`;
        const rightSide = `${(cx + plateRx).toFixed(1)},${y.toFixed(1)} ${cx},${(y + plateRy).toFixed(1)} ${cx},${(y + plateRy + extrude).toFixed(1)} ${(cx + plateRx).toFixed(1)},${(y + extrude).toFixed(1)}`;
        const clean = lbl.slice(0, 24);
        const pillW = Math.max(100, Math.min(part.x + part.w - labelX - 12, clean.length * (fontSize * 0.54) + 28));
        return (
          <g key={`st${idx}`} opacity={enter}>
            {idx === n - 1 && (
              <ellipse cx={cx} cy={y + plateRy + extrude + 8} rx={plateRx * 0.85} ry={plateRy * 0.45} fill="#000000" opacity={palette.dark ? 0.35 : 0.09} />
            )}
            <polygon points={leftSide} fill={col} opacity={palette.dark ? 0.54 : 0.38} />
            <polygon points={rightSide} fill={col} opacity={palette.dark ? 0.36 : 0.24} />
            <polygon points={topPts} fill={palette.bg} stroke={col} strokeWidth={isActive ? 3.6 : 2.4} strokeLinejoin="round" />
            <polygon points={topPts} fill={col} opacity={isActive ? (palette.dark ? 0.34 : 0.22) : palette.dark ? 0.14 : 0.09} />
            <ellipse cx={cx} cy={y} rx={Math.max(12, plateRx * 0.08)} ry={Math.max(5, plateRy * 0.15)} fill={col} opacity={isActive ? 0.88 : 0.48} />

            {/* Connector & right-side label pill */}
            <line
              x1={(cx + plateRx + 4).toFixed(1)}
              y1={y.toFixed(1)}
              x2={(labelX - 6).toFixed(1)}
              y2={y.toFixed(1)}
              stroke={col}
              strokeWidth={isActive ? 3 : 1.8}
              strokeDasharray={isActive ? undefined : "5 4"}
              opacity={isActive ? 0.96 : 0.65}
            />
            <rect
              x={labelX}
              y={y - pillH / 2}
              width={pillW}
              height={pillH}
              rx={pillH * 0.32}
              fill={isActive ? col : palette.bg}
              fillOpacity={isActive ? (palette.dark ? 0.3 : 0.16) : 0.94}
              stroke={col}
              strokeWidth={isActive ? 2.8 : 1.7}
            />
            <text
              x={labelX + 14}
              y={y + fontSize * 0.34}
              fontSize={fontSize}
              fontWeight={isActive ? 800 : 700}
              fill={isActive ? col : ink}
              className="board-text"
            >
              {clean}
            </text>
          </g>
        );
      })}

      {/* Vertical luminous signal packet ascending through the stack */}
      {!still && (
        <g>
          <circle cx={cx} cy={beamY.toFixed(1)} r={13} fill={accent} opacity={0.3} />
          <circle cx={cx} cy={beamY.toFixed(1)} r={6.5} fill="#fef08a" stroke={accent} strokeWidth={2.2} />
        </g>
      )}
    </g>
  );
}
