"use client";

import { clamp01, easeOutCubic } from "@/lib/board/anim";
import { effectiveSimTime, type ExploreOverrides } from "@/lib/board/explore";
import type { Part } from "@/lib/board/layout";
import { resolveThemeColor, type ThemePalette } from "@/lib/board/themes";

type DiagramPart = Extract<Part, { type: "diagram" }>;

const tc = (hex: string, p: ThemePalette) => resolveThemeColor(hex, p) ?? hex;

/* ================================================================== */
/* 1. DiagramView: Concentric Cutaway Sphere & 3D Isometric Stack      */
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
