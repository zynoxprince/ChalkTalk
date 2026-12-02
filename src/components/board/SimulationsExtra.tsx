"use client";

import { clamp01, easeInOutCubic, easeOutCubic } from "@/lib/board/anim";
import { effectiveSimTime, type ExploreOverrides } from "@/lib/board/explore";
import type { Part } from "@/lib/board/layout";
import { resolveThemeColor, type ThemePalette } from "@/lib/board/themes";

type DiagramPart = Extract<Part, { type: "diagram" }>;
type AlgoPart = Extract<Part, { type: "algo" }>;
type SimPart = Extract<Part, { type: "sim" }>;

const tc = (hex: string, p: ThemePalette) => resolveThemeColor(hex, p) ?? hex;

/** Proportional label size that stays crisp in both 6x3 split tiles and full-canvas Lab mode. */
const badgeFont = (h: number) => Math.max(14, Math.min(24, Math.round(h * 0.044)));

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

/* ================================================================== */
/* 2. AlgoView: Sort, Binary Search, LLM Self-Attention, Queue, Tree   */
/* ================================================================== */

function buildBubbleSteps(initial: number[]) {
  const arr = [...initial];
  const steps: { arr: number[]; compare: [number, number]; swapped: boolean }[] = [];
  for (let i = 0; i < arr.length; i++) {
    for (let j = 0; j < arr.length - 1 - i; j++) {
      const before = [...arr];
      const swapped = arr[j] > arr[j + 1];
      if (swapped) {
        const tmp = arr[j];
        arr[j] = arr[j + 1];
        arr[j + 1] = tmp;
      }
      steps.push({ arr: before, compare: [j, j + 1], swapped });
    }
  }
  steps.push({ arr: [...arr], compare: [-1, -1], swapped: false });
  return steps;
}

export function AlgoView({
  part,
  lp,
  since,
  palette,
  still,
  explore,
}: {
  part: AlgoPart;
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
  const bFont = badgeFont(part.h);
  const frameBg = palette.dark ? "rgba(255,255,255,0.03)" : "rgba(15,23,42,0.025)";
  const frameStroke = palette.dark ? `${accent}48` : "rgba(15,23,42,0.14)";
  const frame = <rect x={part.x} y={part.y} width={part.w} height={part.h} rx={18} fill={frameBg} stroke={frameStroke} strokeWidth={2} />;

  switch (part.mode) {
    case "attention": {
      // LLM Transformer Self-Attention: soaring curved attention arcs, glowing Query pill & bold live weight bars!
      const rawTokens = part.items.length >= 3 ? part.items.slice(0, 7) : ["The", "cat", "sat", "on", "the", "mat"];
      const n = rawTokens.length;
      const pillY = part.y + part.h * 0.62;
      const pillH = Math.max(40, Math.min(62, Math.round(part.h * 0.13)));
      const spanW = part.w - Math.max(44, part.w * 0.08);
      const gap = Math.max(10, Math.min(18, part.w * 0.016));
      const pillW = Math.min(168, (spanW - gap * (n - 1)) / n);
      const totalW = n * pillW + (n - 1) * gap;
      const startX = part.x + (part.w - totalW) / 2;

      const stepDur = 1.9;
      const rawPos = still ? 1 : (t / stepDur) % n;
      const qIdx = Math.floor(rawPos);
      const qLocal = rawPos - qIdx;

      const weights = rawTokens.map((_, k) => {
        if (k === qIdx) return 0.34;
        const dist = Math.abs(k - qIdx);
        const harmonic = 0.25 + 0.55 * Math.abs(Math.sin((qIdx + 1) * 1.9 + (k + 1) * 2.7));
        return Math.max(0.06, harmonic / (0.65 + dist * 0.45));
      });
      const wSum = weights.reduce((a, b) => a + b, 0) || 1;
      const normW = weights.map((w) => w / wSum);
      const maxW = Math.max(...normW);

      const qx = startX + qIdx * (pillW + gap) + pillW / 2;
      const arcTopLimit = part.y + bFont + 24;
      const arcAnchorY = pillY - pillH / 2 - 2;
      const tokFont = Math.max(18, Math.min(28, Math.round(pillH * 0.48)));
      const pctFont = Math.max(13, Math.min(20, Math.round(part.h * 0.036)));

      return (
        <g opacity={fade}>
          {frame}
          <text x={part.x + 22} y={part.y + bFont + 12} fontSize={bFont} fontWeight={800} fill={purple} opacity={0.92} className="board-text">
            SELF-ATTENTION WEIGHTS
          </text>

          {/* Soaring curved glowing attention arcs from active Query token to every Key token */}
          {rawTokens.map((_, k) => {
            if (k === qIdx) return null;
            const kx = startX + k * (pillW + gap) + pillW / 2;
            const w = normW[k];
            const strength = w / maxW;
            const midX = (qx + kx) / 2;
            const spanFrac = Math.abs(k - qIdx) / Math.max(1, n - 1);
            const ctrlY = Math.max(arcTopLimit, arcAnchorY - part.h * (0.24 + spanFrac * 0.44));
            const d = `M ${qx.toFixed(1)} ${arcAnchorY.toFixed(1)} Q ${midX.toFixed(1)} ${ctrlY.toFixed(1)} ${kx.toFixed(1)} ${arcAnchorY.toFixed(1)}`;
            const col = strength > 0.65 ? purple : strength > 0.38 ? blue : accent;
            const u = still ? 0.5 : (qLocal * 1.35 + k * 0.17) % 1;
            const bx = (1 - u) * (1 - u) * qx + 2 * (1 - u) * u * midX + u * u * kx;
            const by = (1 - u) * (1 - u) * arcAnchorY + 2 * (1 - u) * u * ctrlY + u * u * arcAnchorY;
            return (
              <g key={`arc${k}`}>
                <path d={d} fill="none" stroke={col} strokeWidth={(2 + strength * 8).toFixed(1)} opacity={0.22 + strength * 0.72} strokeLinecap="round" />
                {!still && strength > 0.32 && (
                  <circle cx={bx.toFixed(1)} cy={by.toFixed(1)} r={(3.8 + strength * 4).toFixed(1)} fill="#fef08a" stroke={col} strokeWidth={1.8} opacity={0.95} />
                )}
              </g>
            );
          })}

          {/* Token pills + live mini attention weight bars beneath each token */}
          {rawTokens.map((tok, i) => {
            const x = startX + i * (pillW + gap);
            const cx = x + pillW / 2;
            const isQ = i === qIdx;
            const w = normW[i];
            const barTop = pillY + pillH / 2 + 12;
            const barMaxH = Math.max(24, part.y + part.h - barTop - pctFont - 16);
            const barH = Math.max(8, (w / maxW) * barMaxH);
            const barW = Math.max(26, Math.min(46, pillW * 0.34));
            const col = isQ ? orange : w / maxW > 0.62 ? purple : blue;
            return (
              <g key={`tok${i}`}>
                {isQ && <rect x={x - 5} y={pillY - pillH / 2 - 5} width={pillW + 10} height={pillH + 10} rx={17} fill={orange} opacity={0.2} />}
                <rect
                  x={x}
                  y={pillY - pillH / 2}
                  width={pillW}
                  height={pillH}
                  rx={13}
                  fill={isQ ? orange : palette.bg}
                  fillOpacity={isQ ? (palette.dark ? 0.32 : 0.18) : 0.96}
                  stroke={col}
                  strokeWidth={isQ ? 3.4 : 2.2}
                />
                <text x={cx} y={pillY + tokFont * 0.34} fontSize={tokFont} fontWeight={800} fill={isQ ? orange : ink} textAnchor="middle" className="board-text">
                  {tok.slice(0, 9)}
                </text>
                <rect x={cx - barW / 2} y={barTop} width={barW} height={barH.toFixed(1)} rx={6} fill={col} opacity={0.82} />
                <text x={cx} y={barTop + barH + pctFont + 4} fontSize={pctFont} fontWeight={800} fill={col} textAnchor="middle" className="board-text">
                  {Math.round(w * 100)}%
                </text>
              </g>
            );
          })}
        </g>
      );
    }

    case "sort": {
      // Live animated Bubble Sort bars with smooth swap interpolation & comparison bracket!
      const parsed = part.items.map((s) => Number(s.replace(/[^0-9.-]/g, ""))).filter((v) => Number.isFinite(v) && v > 0);
      const baseVals = parsed.length >= 4 ? parsed.slice(0, 7) : [52, 24, 68, 18, 44, 34];
      const steps = buildBubbleSteps(baseVals);
      const stepDur = 0.62;
      const totalCycle = steps.length * stepDur + 1.4;
      const cycT = still ? stepDur * 2.4 : t % totalCycle;
      const stepIdx = Math.min(steps.length - 1, Math.floor(cycT / stepDur));
      const frac = clamp01((cycT - stepIdx * stepDur) / stepDur);
      const step = steps[stepIdx];
      const maxVal = Math.max(...baseVals, 1);
      const n = baseVals.length;
      const padX = Math.max(28, part.w * 0.04);
      const gap = Math.max(14, part.w * 0.02);
      const barW = (part.w - padX * 2 - gap * (n - 1)) / n;
      const baseY = part.y + part.h - Math.max(40, part.h * 0.09);
      const maxBarH = part.h - bFont - 96;
      const valFont = Math.max(17, Math.min(28, Math.round(part.h * 0.05)));
      const isDone = stepIdx === steps.length - 1;

      return (
        <g opacity={fade}>
          {frame}
          <text x={part.x + 22} y={part.y + bFont + 12} fontSize={bFont} fontWeight={800} fill={isDone ? green : blue} className="board-text">
            {isDone ? "SORTED ✓" : `STEP ${stepIdx + 1}/${steps.length - 1} · COMPARE${step.swapped ? " & SWAP" : ""}`}
          </text>
          {step.arr.map((val, i) => {
            let slotX = part.x + padX + i * (barW + gap);
            const [ci, cj] = step.compare;
            const isCmp = i === ci || i === cj;
            if (step.swapped && isCmp && !still) {
              const e = easeInOutCubic(frac);
              const shift = (barW + gap) * e;
              slotX += i === ci ? shift : -shift;
            }
            const bh = Math.max(28, (val / maxVal) * maxBarH);
            const col = isDone ? green : isCmp ? (step.swapped ? orange : blue) : accent;
            return (
              <g key={`b${i}`}>
                <rect x={slotX.toFixed(1)} y={(baseY - bh).toFixed(1)} width={barW.toFixed(1)} height={bh.toFixed(1)} rx={10} fill={col} opacity={isCmp || isDone ? 0.9 : 0.56} />
                <text x={(slotX + barW / 2).toFixed(1)} y={(baseY - bh - 10).toFixed(1)} fontSize={valFont} fontWeight={800} fill={col} textAnchor="middle" className="board-text">
                  {val}
                </text>
              </g>
            );
          })}
          {step.compare[0] >= 0 && (
            <path
              d={`M ${(part.x + padX + step.compare[0] * (barW + gap) + barW / 2).toFixed(1)} ${baseY + 8} v 12 H ${(part.x + padX + step.compare[1] * (barW + gap) + barW / 2).toFixed(1)} v -12`}
              fill="none"
              stroke={step.swapped ? orange : blue}
              strokeWidth={3.5}
              strokeLinecap="round"
            />
          )}
        </g>
      );
    }

    case "search": {
      // Binary Search narrowing L / M / R pointers — clean L=R merge when converged!
      const vals = part.items.length >= 5 ? part.items.slice(0, 8) : ["4", "11", "18", "25", "32", "41", "53", "67"];
      const n = vals.length;
      const targetIdx = Math.min(n - 2, Math.max(1, Math.floor(n * 0.65)));
      const trace: { lo: number; hi: number; mid: number; found: boolean }[] = [];
      let lo = 0;
      let hi = n - 1;
      for (let s = 0; s < 5 && lo <= hi; s++) {
        const mid = Math.floor((lo + hi) / 2);
        const found = mid === targetIdx;
        trace.push({ lo, hi, mid, found });
        if (found) break;
        if (mid < targetIdx) lo = mid + 1;
        else hi = mid - 1;
      }
      const stepIdx = still ? trace.length - 1 : Math.floor((t / 1.45) % (trace.length + 1));
      const cur = trace[Math.min(trace.length - 1, stepIdx)];
      const padX = Math.max(24, part.w * 0.035);
      const gap = Math.max(10, part.w * 0.012);
      const boxW = (part.w - padX * 2 - gap * (n - 1)) / n;
      const boxH = Math.max(58, Math.min(104, part.h * 0.24));
      const boxY = part.y + part.h * 0.5 - boxH / 2;
      const numFont = Math.max(20, Math.min(34, Math.round(boxH * 0.42)));
      const ptrFont = Math.max(15, Math.min(22, Math.round(part.h * 0.042)));

      return (
        <g opacity={fade}>
          {frame}
          <text x={part.x + 22} y={part.y + bFont + 14} fontSize={bFont} fontWeight={800} fill={cur.found ? green : blue} className="board-text">
            TARGET: {vals[targetIdx]} {cur.found ? "· FOUND!" : `· CHECK MID [${cur.mid}]`}
          </text>
          {vals.map((v, i) => {
            const x = part.x + padX + i * (boxW + gap);
            const inRange = i >= cur.lo && i <= cur.hi;
            const isMid = i === cur.mid;
            const col = isMid ? (cur.found ? green : orange) : inRange ? blue : ink;
            const mergedLR = cur.lo === cur.hi && i === cur.lo;
            return (
              <g key={`s${i}`} opacity={inRange ? 1 : 0.26}>
                {isMid && cur.found && (
                  <rect x={x - 6} y={boxY - 6} width={boxW + 12} height={boxH + 12} rx={16} fill={green} opacity={0.22} />
                )}
                <rect
                  x={x}
                  y={boxY}
                  width={boxW}
                  height={boxH}
                  rx={12}
                  fill={isMid ? col : palette.bg}
                  fillOpacity={isMid ? (palette.dark ? 0.34 : 0.18) : 0.96}
                  stroke={col}
                  strokeWidth={isMid ? 3.5 : 2}
                />
                <text x={x + boxW / 2} y={boxY + boxH / 2 + numFont * 0.34} fontSize={numFont} fontWeight={800} fill={isMid ? col : ink} textAnchor="middle" className="board-text">
                  {v.slice(0, 6)}
                </text>
                {mergedLR ? (
                  <text x={x + boxW / 2} y={boxY + boxH + ptrFont + 10} fontSize={ptrFont} fontWeight={800} fill={green} textAnchor="middle" className="board-text">
                    L = R
                  </text>
                ) : (
                  <>
                    {i === cur.lo && (
                      <text x={x + boxW / 2} y={boxY + boxH + ptrFont + 10} fontSize={ptrFont} fontWeight={800} fill={blue} textAnchor="middle" className="board-text">
                        L
                      </text>
                    )}
                    {i === cur.hi && (
                      <text x={x + boxW / 2} y={boxY + boxH + ptrFont + 10} fontSize={ptrFont} fontWeight={800} fill={purple} textAnchor="middle" className="board-text">
                        R
                      </text>
                    )}
                  </>
                )}
                {isMid && (
                  <text x={x + boxW / 2} y={boxY - 14} fontSize={ptrFont} fontWeight={800} fill={cur.found ? green : orange} textAnchor="middle" className="board-text">
                    {cur.found ? "✓ HIT" : "MID ▼"}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      );
    }

    case "queue": {
      const items = part.items.length >= 3 ? part.items.slice(0, 5) : ["Req 1", "Req 2", "Req 3", "Req 4"];
      const cy = part.y + part.h * 0.54;
      const trackX0 = part.x + Math.max(66, part.w * 0.08);
      const trackX1 = part.x + part.w - Math.max(66, part.w * 0.08);
      const trackW = trackX1 - trackX0;
      const pillW = Math.min(136, trackW / (items.length + 0.55));
      const pillH = Math.max(44, Math.min(64, part.h * 0.16));
      const cols = [blue, purple, green, orange, red];

      return (
        <g opacity={fade}>
          {frame}
          <line x1={trackX0} y1={cy - pillH * 0.72} x2={trackX1} y2={cy - pillH * 0.72} stroke={accent} strokeWidth={3.5} opacity={0.45} />
          <line x1={trackX0} y1={cy + pillH * 0.72} x2={trackX1} y2={cy + pillH * 0.72} stroke={accent} strokeWidth={3.5} opacity={0.45} />
          <text x={part.x + 16} y={cy + 7} fontSize={bFont} fontWeight={800} fill={blue} className="board-text">
            IN →
          </text>
          <text x={trackX1 + 10} y={cy + 7} fontSize={bFont} fontWeight={800} fill={green} className="board-text">
            → OUT
          </text>
          {items.map((lbl, i) => {
            const u = still ? (i + 0.5) / items.length : (t * 0.28 + i / items.length) % 1;
            const x = trackX0 + u * (trackW - pillW);
            const op = Math.min(1, u * 7, (1 - u) * 7);
            const col = cols[i % cols.length];
            return (
              <g key={`q${i}`} opacity={op}>
                <rect x={x.toFixed(1)} y={cy - pillH / 2} width={pillW} height={pillH} rx={13} fill={palette.bg} stroke={col} strokeWidth={2.8} />
                <text x={(x + pillW / 2).toFixed(1)} y={cy + 7} fontSize={Math.max(17, Math.min(24, pillH * 0.42))} fontWeight={800} fill={col} textAnchor="middle" className="board-text">
                  {lbl.slice(0, 8)}
                </text>
              </g>
            );
          })}
        </g>
      );
    }

    default: {
      const cx = part.x + part.w / 2;
      const y0 = part.y + part.h * 0.2;
      const y1 = part.y + part.h * 0.52;
      const y2 = part.y + part.h * 0.82;
      const dx1 = part.w * 0.24;
      const dx2 = part.w * 0.125;
      const labels = part.items.length >= 3 ? part.items : ["Root", "A", "B", "1", "2", "3", "4"];
      const nodes = [
        { x: cx, y: y0, lbl: labels[0] ?? "Root" },
        { x: cx - dx1, y: y1, lbl: labels[1] ?? "L" },
        { x: cx + dx1, y: y1, lbl: labels[2] ?? "R" },
        { x: cx - dx1 - dx2, y: y2, lbl: labels[3] ?? "1" },
        { x: cx - dx1 + dx2, y: y2, lbl: labels[4] ?? "2" },
        { x: cx + dx1 - dx2, y: y2, lbl: labels[5] ?? "3" },
        { x: cx + dx1 + dx2, y: y2, lbl: labels[6] ?? "4" },
      ];
      const edges: [number, number][] = [
        [0, 1],
        [0, 2],
        [1, 3],
        [1, 4],
        [2, 5],
        [2, 6],
      ];
      const visitOrder = [0, 1, 3, 4, 2, 5, 6];
      const stepPos = still ? 3.5 : (t * 1.4) % (visitOrder.length + 1);
      const curStep = Math.floor(stepPos);
      const activeNode = visitOrder[Math.min(visitOrder.length - 1, curStep)];
      const r = Math.max(20, Math.min(34, part.h * 0.095));

      return (
        <g opacity={fade}>
          {frame}
          {edges.map(([a, b], i) => {
            const visited = visitOrder.indexOf(b) <= curStep;
            return (
              <line
                key={`e${i}`}
                x1={nodes[a].x}
                y1={nodes[a].y}
                x2={nodes[b].x}
                y2={nodes[b].y}
                stroke={visited ? green : accent}
                strokeWidth={visited ? 3.8 : 2.2}
                opacity={visited ? 0.92 : 0.36}
              />
            );
          })}
          {nodes.map((nd, i) => {
            const ord = visitOrder.indexOf(i);
            const visited = ord <= curStep;
            const isCur = i === activeNode;
            const col = isCur ? orange : visited ? green : blue;
            return (
              <g key={`n${i}`}>
                {isCur && <circle cx={nd.x} cy={nd.y} r={(r + 10).toFixed(1)} fill={orange} opacity={0.25} />}
                <circle cx={nd.x} cy={nd.y} r={r.toFixed(1)} fill={palette.bg} stroke={col} strokeWidth={isCur ? 3.8 : 2.6} />
                <text x={nd.x} y={nd.y + 6} fontSize={Math.max(15, Math.round(r * 0.68))} fontWeight={800} fill={col} textAnchor="middle" className="board-text">
                  {nd.lbl.slice(0, 5)}
                </text>
              </g>
            );
          })}
        </g>
      );
    }
  }
}

/* ================================================================== */
/* 3. SimExtraView: 8 High-Craft Proportional Textbook Simulations     */
/* ================================================================== */

export function SimExtraView({
  part,
  lp,
  since,
  palette,
  still,
  explore,
}: {
  part: SimPart;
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
  const cx = part.x + part.w / 2;
  const cy = part.y + part.h / 2;
  const bFont = badgeFont(part.h);
  const frameBg = palette.dark ? "rgba(255,255,255,0.03)" : "rgba(15,23,42,0.025)";
  const frameStroke = palette.dark ? `${accent}48` : "rgba(15,23,42,0.14)";
  const frame = <rect x={part.x} y={part.y} width={part.w} height={part.h} rx={18} fill={frameBg} stroke={frameStroke} strokeWidth={2} />;

  switch (part.mode) {
    case "dna_replication": {
      const unzipFrac = explore?.scrub !== null && explore?.scrub !== undefined ? 0.2 + 0.65 * explore.scrub : still ? 0.48 : 0.28 + 0.44 * (0.5 + 0.5 * Math.sin(t * 0.9));
      const x0 = part.x + 28;
      const x1 = part.x + part.w - 28;
      const forkX = x0 + (x1 - x0) * unzipFrac;
      const amp = Math.max(24, Math.min(48, part.h * 0.14));
      const forkSpread = part.h * 0.25;
      const daughterGap = Math.max(22, part.h * 0.085);
      const pairs = 18;
      const baseCols = [
        [blue, orange],
        [green, purple],
      ];

      let topStrand = "";
      let botStrand = "";
      let newTop = "";
      let newBot = "";
      const rungs: { x: number; y1: number; y2: number; c1: string; c2: string; split: boolean; ymTop: number; ymBot: number }[] = [];

      for (let i = 0; i <= 42; i++) {
        const u = i / 42;
        const x = x0 + (x1 - x0) * u;
        const phase = u * Math.PI * 5 - t * 2.2;
        const past = Math.max(0, (x - forkX) / Math.max(40, x1 - forkX));
        const sep = easeOutCubic(past) * forkSpread;
        const yA = cy - sep + Math.sin(phase) * amp * (1 - past * 0.55);
        const yB = cy + sep - Math.sin(phase) * amp * (1 - past * 0.55);
        topStrand += `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${yA.toFixed(1)} `;
        botStrand += `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${yB.toFixed(1)} `;
        if (past > 0.06) {
          const yNewA = yA + daughterGap * easeOutCubic(Math.min(1, past * 2.2));
          const yNewB = yB - daughterGap * easeOutCubic(Math.min(1, past * 2.2));
          newTop += `${newTop ? "L" : "M"}${x.toFixed(1)} ${yNewA.toFixed(1)} `;
          newBot += `${newBot ? "L" : "M"}${x.toFixed(1)} ${yNewB.toFixed(1)} `;
        }
      }

      for (let i = 1; i < pairs; i++) {
        const u = i / pairs;
        const x = x0 + (x1 - x0) * u;
        const phase = u * Math.PI * 5 - t * 2.2;
        const past = Math.max(0, (x - forkX) / Math.max(40, x1 - forkX));
        const sep = easeOutCubic(past) * forkSpread;
        const y1 = cy - sep + Math.sin(phase) * amp * (1 - past * 0.55);
        const y2 = cy + sep - Math.sin(phase) * amp * (1 - past * 0.55);
        const [c1, c2] = baseCols[i % 2];
        rungs.push({
          x,
          y1,
          y2,
          c1,
          c2,
          split: past > 0.05,
          ymTop: y1 + daughterGap * easeOutCubic(Math.min(1, past * 2.2)),
          ymBot: y2 - daughterGap * easeOutCubic(Math.min(1, past * 2.2)),
        });
      }

      const wSize = Math.max(16, Math.min(28, part.h * 0.07));
      return (
        <g opacity={fade}>
          {frame}
          {rungs.map((rg, i) =>
            !rg.split ? (
              <g key={`r${i}`}>
                <line x1={rg.x.toFixed(1)} y1={rg.y1.toFixed(1)} x2={rg.x.toFixed(1)} y2={((rg.y1 + rg.y2) / 2).toFixed(1)} stroke={rg.c1} strokeWidth={3.6} strokeLinecap="round" />
                <line x1={rg.x.toFixed(1)} y1={((rg.y1 + rg.y2) / 2).toFixed(1)} x2={rg.x.toFixed(1)} y2={rg.y2.toFixed(1)} stroke={rg.c2} strokeWidth={3.6} strokeLinecap="round" />
              </g>
            ) : (
              <g key={`r${i}`}>
                <line x1={rg.x.toFixed(1)} y1={rg.y1.toFixed(1)} x2={rg.x.toFixed(1)} y2={rg.ymTop.toFixed(1)} stroke={rg.c1} strokeWidth={3.2} strokeLinecap="round" opacity={0.88} />
                <line x1={rg.x.toFixed(1)} y1={rg.y2.toFixed(1)} x2={rg.x.toFixed(1)} y2={rg.ymBot.toFixed(1)} stroke={rg.c2} strokeWidth={3.2} strokeLinecap="round" opacity={0.88} />
              </g>
            ),
          )}
          <path d={topStrand} fill="none" stroke={blue} strokeWidth={5} strokeLinecap="round" />
          <path d={botStrand} fill="none" stroke={purple} strokeWidth={5} strokeLinecap="round" />
          {newTop && <path d={newTop} fill="none" stroke={green} strokeWidth={4} strokeDasharray="9 5" strokeLinecap="round" />}
          {newBot && <path d={newBot} fill="none" stroke={orange} strokeWidth={4} strokeDasharray="9 5" strokeLinecap="round" />}
          <polygon
            points={`${(forkX - wSize).toFixed(1)},${cy} ${(forkX + wSize * 0.78).toFixed(1)},${(cy - wSize * 1.1).toFixed(1)} ${(forkX + wSize * 0.78).toFixed(1)},${(cy + wSize * 1.1).toFixed(1)}`}
            fill="#f59e0b"
            stroke="#fef08a"
            strokeWidth={2.5}
          />
          <text x={forkX} y={part.y + bFont + 12} fontSize={bFont} fontWeight={800} fill={orange} textAnchor="middle" className="board-text">
            HELICASE UNZIPS
          </text>
        </g>
      );
    }

    case "blackhole_lensing": {
      // Physically smooth Gravitational Lensing: parallel starlight enters from left, bends cleanly around the event horizon toward an Einstein focal shimmer on right!
      const bhR = Math.min(part.w, part.h) * 0.14;
      const x0 = part.x + 28;
      const x1 = part.x + part.w - 28;
      const offsets = [-0.74, -0.5, -0.28, 0.28, 0.5, 0.74];
      const focusX = part.x + part.w * 0.86;
      return (
        <g opacity={fade}>
          <rect x={part.x} y={part.y} width={part.w} height={part.h} rx={18} fill={palette.dark ? "#050714" : "#0f172a"} stroke={purple} strokeWidth={2} />
          {/* Background starfield */}
          {[0.1, 0.22, 0.34, 0.66, 0.79, 0.9, 0.16, 0.74].map((fx, i) => (
            <circle
              key={`st${i}`}
              cx={(part.x + part.w * fx).toFixed(1)}
              cy={(part.y + part.h * (0.14 + ((i * 29) % 72) / 100)).toFixed(1)}
              r={i % 2 === 0 ? 2.4 : 1.6}
              fill="#e2e8f0"
              opacity={0.45 + 0.35 * Math.sin(t * 2.5 + i * 2)}
            />
          ))}
          {/* Smooth hyperbolic-lensing starlight beams curving cleanly around the black hole! */}
          {offsets.map((off, i) => {
            const sign = off >= 0 ? 1 : -1;
            const impact = Math.abs(off);
            const yStart = cy + off * (part.h * 0.44);
            // Closest approach clears the photon ring cleanly while bending smoothly inward past cx!
            const passY = cy + sign * Math.max(bhR * 1.38 + (impact - 0.25) * part.h * 0.36, bhR * 1.34);
            // Stronger deflection for rays grazing closer to the photon sphere!
            const deflect = (0.38 / (0.28 + impact * 1.15)) * (part.h * 0.44);
            const yEnd = yStart - sign * deflect;
            const d = `M ${x0.toFixed(1)} ${yStart.toFixed(1)} C ${(cx - bhR * 1.6).toFixed(1)} ${yStart.toFixed(1)} ${(cx - bhR * 0.6).toFixed(1)} ${passY.toFixed(1)} ${cx.toFixed(1)} ${passY.toFixed(1)} S ${(focusX - bhR * 0.5).toFixed(1)} ${yEnd.toFixed(1)} ${x1.toFixed(1)} ${yEnd.toFixed(1)}`;
            // Sample smooth path for traveling photon bead
            const pu = still ? 0.56 : (t * 0.48 + i * 0.16) % 1;
            let px: number;
            let py: number;
            if (pu < 0.5) {
              const s = pu * 2;
              const inv = 1 - s;
              const c1x = cx - bhR * 1.6;
              const c2x = cx - bhR * 0.6;
              px = inv ** 3 * x0 + 3 * inv ** 2 * s * c1x + 3 * inv * s ** 2 * c2x + s ** 3 * cx;
              py = inv ** 3 * yStart + 3 * inv ** 2 * s * yStart + 3 * inv * s ** 2 * passY + s ** 3 * passY;
            } else {
              const s = (pu - 0.5) * 2;
              const inv = 1 - s;
              const c1x = cx + bhR * 0.6;
              const c2x = focusX - bhR * 0.5;
              px = inv ** 3 * cx + 3 * inv ** 2 * s * c1x + 3 * inv * s ** 2 * c2x + s ** 3 * x1;
              py = inv ** 3 * passY + 3 * inv ** 2 * s * passY + 3 * inv * s ** 2 * yEnd + s ** 3 * yEnd;
            }
            const rayCol = impact < 0.36 ? "#fde047" : "#38bdf8";
            return (
              <g key={`ray${i}`}>
                <path d={d} fill="none" stroke={rayCol} strokeWidth={impact < 0.36 ? 3.2 : 2.5} opacity={0.78} strokeLinecap="round" />
                <circle cx={px.toFixed(1)} cy={py.toFixed(1)} r={5.5} fill="#ffffff" stroke={rayCol} strokeWidth={2.2} />
              </g>
            );
          })}
          {/* Einstein focal glow on right where bent rays converge */}
          <circle cx={focusX} cy={cy} r={(16 + 4 * Math.sin(t * 3.5)).toFixed(1)} fill="#fde047" opacity={0.16} />
          {/* Tilted accretion ring & blazing Photon Sphere */}
          <ellipse cx={cx} cy={cy} rx={bhR * 2.15} ry={bhR * 0.58} fill="none" stroke="#f97316" strokeWidth={5.5} opacity={0.55} transform={`rotate(-14 ${cx} ${cy})`} />
          <circle cx={cx} cy={cy} r={(bhR * 1.44).toFixed(1)} fill="none" stroke="#f59e0b" strokeWidth={7} opacity={0.32} />
          <circle cx={cx} cy={cy} r={(bhR * 1.16).toFixed(1)} fill="none" stroke="#fef08a" strokeWidth={3.5} opacity={0.95} />
          <circle cx={cx} cy={cy} r={bhR.toFixed(1)} fill="#020617" />
          <text x={part.x + 22} y={part.y + bFont + 12} fontSize={bFont} fontWeight={800} fill="#fde047" opacity={0.9} className="board-text">
            LIGHT BENDS AROUND MASS
          </text>
        </g>
      );
    }

    case "photosynthesis": {
      // Rich proportional Chloroplast cross-section with large grana stacks, golden sunbeams, H2O drops, O2 bubbles & Glucose!
      const leafRx = part.w * 0.25;
      const leafRy = part.h * 0.28;
      const sunPulse = explore?.scrub !== null && explore?.scrub !== undefined ? 0.4 + 0.8 * explore.scrub : 0.78 + 0.22 * Math.sin(t * 3.2);
      const pillW = Math.max(24, leafRx * 0.28);
      const pillH = Math.max(9, leafRy * 0.14);
      const o2R = Math.max(12, Math.min(22, part.h * 0.038));
      const hexR = Math.max(18, Math.min(34, part.h * 0.058));

      return (
        <g opacity={fade}>
          {frame}
          {/* Warm sunlight cone + golden photons streaming in from top-left */}
          <polygon
            points={`${part.x + 24},${part.y + 34} ${part.x + part.w * 0.22},${part.y + 18} ${cx - leafRx * 0.2},${cy - leafRy * 0.65} ${cx - leafRx * 0.78},${cy - leafRy * 0.2}`}
            fill="#facc15"
            opacity={palette.dark ? 0.12 * sunPulse : 0.14 * sunPulse}
          />
          {[0, 1, 2].map((i) => {
            const u = still ? 0.5 : (t * 0.75 + i * 0.33) % 1;
            const sx = part.x + 34 + i * Math.max(28, part.w * 0.04);
            const sy = part.y + 32;
            const ex = cx - leafRx * 0.55 + i * (leafRx * 0.25);
            const ey = cy - leafRy * 0.48;
            const px = sx + (ex - sx) * u;
            const py = sy + (ey - sy) * u;
            return (
              <g key={`sun${i}`}>
                <line x1={sx} y1={sy} x2={ex} y2={ey} stroke="#f59e0b" strokeWidth={3} strokeDasharray="8 7" opacity={0.62 * sunPulse} />
                <circle cx={px.toFixed(1)} cy={py.toFixed(1)} r={Math.max(6.5, part.h * 0.018)} fill="#fde047" stroke="#f59e0b" strokeWidth={2} />
              </g>
            );
          })}
          <text x={part.x + 22} y={part.y + bFont + 12} fontSize={bFont} fontWeight={800} fill={orange} className="board-text">
            SUNLIGHT
          </text>

          {/* Blue H2O + CO2 droplets entering from bottom-left */}
          {[0, 1, 2].map((i) => {
            const u = still ? (i + 0.4) / 3 : (t * 0.58 + i / 3) % 1;
            const px = part.x + 42 + (cx - leafRx * 0.85 - part.x - 42) * u;
            const py = part.y + part.h - 44 - (part.y + part.h - 44 - (cy + leafRy * 0.2)) * u;
            return (
              <g key={`h2o${i}`} opacity={Math.min(1, u * 5, (1 - u) * 5)}>
                <circle cx={px.toFixed(1)} cy={py.toFixed(1)} r={o2R * 0.75} fill="#38bdf8" stroke={blue} strokeWidth={2.2} />
              </g>
            );
          })}
          <text x={part.x + 22} y={part.y + part.h - 18} fontSize={bFont} fontWeight={800} fill={blue} className="board-text">
            H₂O + CO₂
          </text>

          {/* Central Chloroplast chamber with bold proportional thylakoid grana stacks & stromal bridges! */}
          <ellipse cx={cx} cy={cy} rx={leafRx * 1.12} ry={leafRy * 1.12} fill={green} opacity={0.14 * sunPulse} />
          <ellipse cx={cx} cy={cy} rx={leafRx} ry={leafRy} fill={palette.dark ? "#064e3b" : "#dcfce7"} stroke={green} strokeWidth={4} />
          <ellipse cx={cx} cy={cy} rx={leafRx * 0.9} ry={leafRy * 0.86} fill="none" stroke={green} strokeWidth={1.6} strokeDasharray="6 6" opacity={0.42} />
          {/* Stromal horizontal bridges connecting grana */}
          <line x1={cx - leafRx * 0.52} y1={cy - pillH * 0.6} x2={cx + leafRx * 0.52} y2={cy - pillH * 0.6} stroke={green} strokeWidth={4} opacity={0.45} />
          <line x1={cx - leafRx * 0.52} y1={cy + pillH * 0.8} x2={cx + leafRx * 0.52} y2={cy + pillH * 0.8} stroke={green} strokeWidth={4} opacity={0.45} />
          {[-0.44, 0, 0.44].map((fx, g) => (
            <g key={`gr${g}`}>
              {[-1.7, -0.6, 0.5, 1.6].map((fy, k) => (
                <rect
                  key={k}
                  x={(cx + fx * leafRx - pillW / 2).toFixed(1)}
                  y={(cy + fy * (pillH * 1.25) - pillH / 2).toFixed(1)}
                  width={pillW.toFixed(1)}
                  height={pillH.toFixed(1)}
                  rx={pillH / 2}
                  fill={green}
                  stroke={palette.dark ? "#86efac" : "#14532d"}
                  strokeWidth={1.4}
                  opacity={0.72 + 0.22 * Math.sin(t * 4 + g + k)}
                />
              ))}
            </g>
          ))}

          {/* Rising cyan O2 bubbles & bold golden Glucose hexagon emerging on right! */}
          {[0, 1, 2].map((i) => {
            const u = still ? (i + 0.35) / 3 : (t * 0.52 + i / 3) % 1;
            const px = cx + leafRx * 0.92 + u * (part.w * 0.22);
            const py = cy - 18 - u * (part.h * 0.28) + Math.sin(u * 8 + i) * 7;
            const op = Math.min(1, u * 6, (1 - u) * 5);
            return (
              <g key={`o2${i}`} opacity={op}>
                <circle cx={px.toFixed(1)} cy={py.toFixed(1)} r={o2R} fill="#e0f2fe" stroke="#0284c7" strokeWidth={2.4} />
                <text x={px.toFixed(1)} y={(py + o2R * 0.34).toFixed(1)} fontSize={Math.max(11, Math.round(o2R * 0.72))} fontWeight={800} fill="#0284c7" textAnchor="middle" className="board-text">
                  O₂
                </text>
              </g>
            );
          })}
          {(() => {
            const u = still ? 0.55 : (t * 0.45) % 1;
            const gx = cx + leafRx * 0.95 + u * (part.w * 0.19);
            const gy = cy + leafRy * 0.35 + u * 18;
            const hexPts = [0, 1, 2, 3, 4, 5].map((k) => `${(gx + hexR * Math.cos((k * Math.PI) / 3)).toFixed(1)},${(gy + hexR * Math.sin((k * Math.PI) / 3)).toFixed(1)}`).join(" ");
            return (
              <g opacity={Math.min(1, u * 6, (1 - u) * 5)}>
                <polygon points={hexPts} fill="#fef08a" stroke={orange} strokeWidth={3} strokeLinejoin="round" />
                <text x={gx.toFixed(1)} y={(gy + 5).toFixed(1)} fontSize={Math.max(11, Math.round(hexR * 0.52))} fontWeight={800} fill={orange} textAnchor="middle" className="board-text">
                  C₆
                </text>
              </g>
            );
          })()}
          <text x={part.x + part.w - 22} y={part.y + bFont + 12} fontSize={bFont} fontWeight={800} fill="#0284c7" textAnchor="end" className="board-text">
            O₂ OUT
          </text>
          <text x={part.x + part.w - 22} y={part.y + part.h - 18} fontSize={bFont} fontWeight={800} fill={orange} textAnchor="end" className="board-text">
            GLUCOSE
          </text>
        </g>
      );
    }

    case "supply_demand": {
      const padL = Math.max(48, part.w * 0.06);
      const padR = Math.max(30, part.w * 0.04);
      const padT = Math.max(32, part.h * 0.08);
      const padB = Math.max(44, part.h * 0.1);
      const axX0 = part.x + padL;
      const axX1 = part.x + part.w - padR;
      const axY0 = part.y + padT;
      const axY1 = part.y + part.h - padB;
      const aw = axX1 - axX0;
      const ah = axY1 - axY0;

      const shift = explore?.scrub !== null && explore?.scrub !== undefined ? (explore.scrub - 0.5) * 0.48 : still ? 0.14 : Math.sin(t * 1.1) * 0.22;
      const qStar = clamp01(0.5 + shift / 1.4);
      const pStar = clamp01(0.5 + shift / 2);
      const sx = (q: number) => axX0 + q * aw;
      const sy = (p: number) => axY1 - p * ah;
      const eqX = sx(qStar);
      const eqY = sy(pStar);
      const axFont = Math.max(16, Math.min(24, Math.round(part.h * 0.044)));

      return (
        <g opacity={fade}>
          {frame}
          <line x1={axX0} y1={axY0} x2={axX0} y2={axY1} stroke={ink} strokeWidth={3} opacity={0.68} />
          <line x1={axX0} y1={axY1} x2={axX1} y2={axY1} stroke={ink} strokeWidth={3} opacity={0.68} />
          <text x={axX0 - 12} y={axY0 + 14} fontSize={axFont} fontWeight={800} fill={ink} textAnchor="end" className="board-text">
            P
          </text>
          <text x={axX1} y={axY1 + axFont + 8} fontSize={axFont} fontWeight={800} fill={ink} textAnchor="end" className="board-text">
            Quantity
          </text>

          <line x1={sx(0.1)} y1={sy(0.78)} x2={sx(0.9)} y2={sy(0.22)} stroke={blue} strokeWidth={2.2} strokeDasharray="7 7" opacity={0.28} />
          <line x1={sx(0.1)} y1={sy(0.22)} x2={sx(0.9)} y2={sy(0.78)} stroke={green} strokeWidth={4.5} strokeLinecap="round" />
          <text x={sx(0.91)} y={sy(0.8)} fontSize={axFont + 3} fontWeight={800} fill={green} className="board-text">
            S
          </text>
          <line
            x1={sx(Math.max(0.05, 0.1 + shift * 0.65)).toFixed(1)}
            y1={sy(Math.min(0.96, 0.78 + shift * 0.55)).toFixed(1)}
            x2={sx(Math.min(0.95, 0.9 + shift * 0.65)).toFixed(1)}
            y2={sy(Math.max(0.06, 0.22 + shift * 0.55)).toFixed(1)}
            stroke={blue}
            strokeWidth={4.5}
            strokeLinecap="round"
          />
          <text x={sx(Math.min(0.94, 0.9 + shift * 0.65)).toFixed(1)} y={sy(Math.max(0.1, 0.22 + shift * 0.55) + 0.04).toFixed(1)} fontSize={axFont + 3} fontWeight={800} fill={blue} className="board-text">
            D
          </text>

          <line x1={axX0} y1={eqY.toFixed(1)} x2={eqX.toFixed(1)} y2={eqY.toFixed(1)} stroke={orange} strokeWidth={2.6} strokeDasharray="6 6" opacity={0.88} />
          <line x1={eqX.toFixed(1)} y1={eqY.toFixed(1)} x2={eqX.toFixed(1)} y2={axY1} stroke={orange} strokeWidth={2.6} strokeDasharray="6 6" opacity={0.88} />
          <text x={axX0 - 10} y={(eqY + axFont * 0.34).toFixed(1)} fontSize={axFont} fontWeight={800} fill={orange} textAnchor="end" className="board-text">
            P*
          </text>
          <text x={eqX.toFixed(1)} y={axY1 + axFont + 6} fontSize={axFont} fontWeight={800} fill={orange} textAnchor="middle" className="board-text">
            Q*
          </text>
          <circle cx={eqX.toFixed(1)} cy={eqY.toFixed(1)} r={16} fill={orange} opacity={0.24} />
          <circle cx={eqX.toFixed(1)} cy={eqY.toFixed(1)} r={8.5} fill={orange} stroke="#ffffff" strokeWidth={2.4} />
        </g>
      );
    }

    case "sound_longitudinal": {
      // Bold air molecule lattice + pulsing speaker cone showing unmistakably traveling compression bands!
      const freqMul = explore?.freqMul ?? 1;
      const cols = 20;
      const rows = 5;
      const spkW = Math.max(48, part.w * 0.075);
      const x0 = part.x + spkW + 18;
      const x1 = part.x + part.w - 26;
      const y0 = part.y + bFont + 32;
      const y1 = part.y + part.h - 28;
      const dx = (x1 - x0) / (cols - 1);
      const dy = (y1 - y0) / (rows - 1);
      const k = ((Math.PI * 4) / (x1 - x0)) * freqMul;
      const omega = 4.6 * freqMul;
      const amp = Math.min(28, dx * 0.82);
      const speakerPush = still ? 0 : Math.sin(-omega * t) * Math.max(7, spkW * 0.18);
      const spkHalfH = Math.min(part.h * 0.24, 90);
      const dotR = Math.max(5.2, Math.min(9.5, part.w * 0.008));

      return (
        <g opacity={fade}>
          {frame}
          {/* Bold pulsing Speaker Cone on left */}
          <polygon
            points={`${part.x + 14},${cy - spkHalfH * 0.36} ${part.x + spkW * 0.45},${cy - spkHalfH * 0.36} ${(part.x + spkW * 0.88 + speakerPush).toFixed(1)},${cy - spkHalfH} ${(part.x + spkW * 0.88 + speakerPush).toFixed(1)},${cy + spkHalfH} ${part.x + spkW * 0.45},${cy + spkHalfH * 0.36} ${part.x + 14},${cy + spkHalfH * 0.36}`}
            fill={accent}
            stroke={palette.bg}
            strokeWidth={2}
            opacity={0.88}
          />
          {/* Traveling bright compression glow bands */}
          {[0, 1].map((b) => {
            const bandU = ((t * omega) / (Math.PI * 2) + b) % 2;
            const bx = x0 + (bandU / 2) * (x1 - x0);
            const bw = Math.max(42, (x1 - x0) * 0.08);
            return <rect key={`cb${b}`} x={(bx - bw / 2).toFixed(1)} y={y0 - 16} width={bw} height={y1 - y0 + 32} rx={14} fill={blue} opacity={palette.dark ? 0.18 : 0.1} />;
          })}
          {/* Air molecules oscillating horizontally */}
          {Array.from({ length: rows }, (_, r) =>
            Array.from({ length: cols }, (_, c) => {
              const bx = x0 + c * dx;
              const by = y0 + r * dy;
              const phase = k * (bx - x0) - omega * t;
              const px = bx + Math.sin(phase) * amp;
              const compression = Math.cos(phase);
              const isTracer = r === 2 && c === 9;
              return (
                <g key={`m${r}-${c}`}>
                  {isTracer && (
                    <>
                      <line x1={(bx - amp).toFixed(1)} y1={(by + dotR * 2.3).toFixed(1)} x2={(bx + amp).toFixed(1)} y2={(by + dotR * 2.3).toFixed(1)} stroke={orange} strokeWidth={2.4} strokeDasharray="4 3" opacity={0.75} />
                      <circle cx={px.toFixed(1)} cy={by.toFixed(1)} r={(dotR * 2.4).toFixed(1)} fill={orange} opacity={0.26} />
                    </>
                  )}
                  <circle
                    cx={px.toFixed(1)}
                    cy={by.toFixed(1)}
                    r={(isTracer ? dotR * 1.45 : dotR + Math.max(0, compression) * 2.2).toFixed(1)}
                    fill={isTracer ? orange : compression > 0.25 ? blue : accent}
                    opacity={isTracer ? 1 : 0.45 + Math.max(0, compression) * 0.52}
                  />
                </g>
              );
            }),
          )}
          <text x={part.x + part.w - 20} y={part.y + bFont + 10} fontSize={bFont * 0.92} fontWeight={800} fill={orange} textAnchor="end" className="board-text">
            ● 1 PARTICLE VIBRATES · WAVE TRAVELS →
          </text>
        </g>
      );
    }

    case "double_slit": {
      // Quantum wave emitter -> double-slit barrier -> overlapping interference waves -> bold fringe detector screen + envelope!
      const emitX = part.x + Math.max(34, part.w * 0.04);
      const wallX = part.x + part.w * 0.36;
      const screenX = part.x + part.w - Math.max(66, part.w * 0.1);
      const slitGap = Math.max(40, part.h * 0.22);
      const s1Y = cy - slitGap / 2;
      const s2Y = cy + slitGap / 2;
      const buildup = explore?.scrub !== null && explore?.scrub !== undefined ? explore.scrub : still ? 0.85 : clamp01(0.4 + 0.6 * Math.min(1, (t % 7) / 4.2));
      const clipId = `ds-clip-${Math.round(part.x)}-${Math.round(part.y)}`;
      const maxBarW = Math.max(36, part.w * 0.072);
      const barH = Math.max(7, (part.h - 54) / 28);

      return (
        <g opacity={fade}>
          <defs>
            <clipPath id={clipId}>
              <rect x={wallX + 4} y={part.y + 8} width={screenX - wallX - 8} height={part.h - 16} />
            </clipPath>
          </defs>
          {frame}
          {[0, 1, 2, 3].map((i) => {
            const u = still ? (i + 0.5) / 4 : (t * 0.7 + i * 0.25) % 1;
            const wx = emitX + (wallX - emitX - 8) * u;
            return <line key={`in${i}`} x1={wx.toFixed(1)} y1={part.y + 34} x2={wx.toFixed(1)} y2={part.y + part.h - 28} stroke={blue} strokeWidth={2.8} opacity={0.65 * (1 - u * 0.2)} />;
          })}
          <circle cx={emitX} cy={cy} r={Math.max(9, part.h * 0.025)} fill={orange} stroke="#fef08a" strokeWidth={2.4} />

          <g clipPath={`url(#${clipId})`}>
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const u = still ? (i + 0.4) / 6 : (t * 0.58 + i / 6) % 1;
              const rad = u * (screenX - wallX) * 1.15;
              const op = 0.72 * (1 - u * 0.62);
              return (
                <g key={`w${i}`}>
                  <circle cx={wallX} cy={s1Y} r={rad.toFixed(1)} fill="none" stroke={blue} strokeWidth={2.5} opacity={op} />
                  <circle cx={wallX} cy={s2Y} r={rad.toFixed(1)} fill="none" stroke={purple} strokeWidth={2.5} opacity={op} />
                </g>
              );
            })}
          </g>

          <line x1={wallX} y1={part.y + 14} x2={wallX} y2={s1Y - 12} stroke={ink} strokeWidth={7} strokeLinecap="round" />
          <line x1={wallX} y1={s1Y + 12} x2={wallX} y2={s2Y - 12} stroke={ink} strokeWidth={7} strokeLinecap="round" />
          <line x1={wallX} y1={s2Y + 12} x2={wallX} y2={part.y + part.h - 14} stroke={ink} strokeWidth={7} strokeLinecap="round" />

          <line x1={screenX} y1={part.y + 18} x2={screenX} y2={part.y + part.h - 18} stroke={ink} strokeWidth={3.5} opacity={0.65} />
          {Array.from({ length: 23 }, (_, i) => {
            const fy = part.y + 26 + (i / 22) * (part.h - 52);
            const norm = (fy - cy) / (part.h * 0.42);
            const cosVal = Math.cos(norm * Math.PI * 2.5);
            const env = Math.exp(-norm * norm * 1.35);
            const intensity = cosVal * cosVal * env * buildup;
            const bw = Math.max(4, intensity * maxBarW);
            return (
              <rect
                key={`fr${i}`}
                x={(screenX + 4).toFixed(1)}
                y={(fy - barH / 2).toFixed(1)}
                width={bw.toFixed(1)}
                height={barH.toFixed(1)}
                rx={barH / 2}
                fill={intensity > 0.42 ? "#38bdf8" : purple}
                opacity={0.25 + intensity * 0.75}
              />
            );
          })}
          <text x={part.x + 22} y={part.y + bFont + 12} fontSize={bFont} fontWeight={800} fill={purple} className="board-text">
            INTERFERENCE FRINGES
          </text>
        </g>
      );
    }

    case "tectonics": {
      // Proportional Subduction + Mantle Convection Swirls + Majestic Volcanic Mountain Ridge!
      const mantleY = part.y + part.h * 0.56;
      const subU = still ? 0.5 : (t * 0.42) % 1;
      const plateSlide = (t * 30) % 38;
      const swirlR = Math.max(24, Math.min(part.w * 0.065, part.h * 0.13));
      const vLeft = cx + part.w * 0.06;
      const vPeakX = cx + part.w * 0.21;
      const vPeakY = part.y + part.h * 0.2;
      const vRight = cx + part.w * 0.36;
      const plateThick = Math.max(18, Math.min(28, part.h * 0.055));

      return (
        <g opacity={fade}>
          {frame}
          {/* Ocean water layer above left oceanic crust */}
          <rect x={part.x + 6} y={mantleY - plateThick * 1.75} width={cx - part.x + 4} height={plateThick * 1.3} rx={6} fill={blue} opacity={palette.dark ? 0.2 : 0.14} />
          {/* Glowing magma mantle base */}
          <rect x={part.x + 4} y={mantleY} width={part.w - 8} height={part.y + part.h - mantleY - 4} rx={14} fill={red} opacity={palette.dark ? 0.3 : 0.17} />

          {/* Bold proportional mantle convection swirl currents */}
          {[part.x + part.w * 0.24, part.x + part.w * 0.76].map((mx, i) => {
            const dir = i === 0 ? 1 : -1;
            const rot = still ? 0 : (t * 50 * dir) % 360;
            const my = mantleY + (part.y + part.h - mantleY) * 0.5;
            return (
              <g key={`cv${i}`} transform={`rotate(${rot.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)})`}>
                <circle cx={mx} cy={my} r={swirlR.toFixed(1)} fill="none" stroke={orange} strokeWidth={4} strokeDasharray="24 14" opacity={0.82} />
                <circle cx={mx} cy={my} r={(swirlR * 0.52).toFixed(1)} fill="none" stroke="#fde047" strokeWidth={2.2} strokeDasharray="12 10" opacity={0.55} />
              </g>
            );
          })}

          {/* Subducting Oceanic Plate diving downward into mantle */}
          <path
            d={`M ${part.x + 14} ${mantleY - plateThick * 0.45} L ${cx - 12} ${mantleY - plateThick * 0.45} Q ${cx + part.w * 0.05} ${mantleY - plateThick * 0.35} ${cx + part.w * 0.09} ${part.y + part.h - 24}`}
            fill="none"
            stroke={blue}
            strokeWidth={plateThick}
            strokeLinecap="round"
          />
          <path
            d={`M ${part.x + 20} ${mantleY - plateThick * 0.45} L ${cx - 12} ${mantleY - plateThick * 0.45} Q ${cx + part.w * 0.05} ${mantleY - plateThick * 0.35} ${cx + part.w * 0.085} ${part.y + part.h - 28}`}
            fill="none"
            stroke="#93c5fd"
            strokeWidth={3.5}
            strokeDasharray="12 14"
            strokeDashoffset={still ? 0 : -plateSlide}
            strokeLinecap="round"
          />

          {/* Continental Plate + Wide Sweeping Volcanic Mountain Ridge */}
          <path
            d={`M ${cx + 2} ${mantleY - plateThick * 0.72} L ${vLeft.toFixed(1)} ${mantleY - plateThick * 0.72} L ${(vPeakX - 14).toFixed(1)} ${vPeakY.toFixed(1)} L ${(vPeakX + 14).toFixed(1)} ${vPeakY.toFixed(1)} L ${vRight.toFixed(1)} ${mantleY - plateThick * 0.72} L ${part.x + part.w - 12} ${mantleY - plateThick * 0.72} L ${part.x + part.w - 12} ${mantleY + plateThick * 0.65} L ${cx + 2} ${mantleY + plateThick * 0.65} Z`}
            fill={palette.dark ? "#334155" : "#cbd5e1"}
            stroke={ink}
            strokeWidth={2.8}
            strokeLinejoin="round"
          />

          {/* Rising glowing magma chamber & conduit up to volcanic crater */}
          <ellipse cx={cx + part.w * 0.14} cy={part.y + part.h - 36} rx={part.w * 0.06} ry={18} fill={orange} opacity={0.55} />
          <line
            x1={(cx + part.w * 0.14).toFixed(1)}
            y1={part.y + part.h - 36}
            x2={vPeakX.toFixed(1)}
            y2={(vPeakY + 4).toFixed(1)}
            stroke={orange}
            strokeWidth={7.5}
            strokeDasharray="14 10"
            strokeDashoffset={still ? 0 : plateSlide * 1.4}
            strokeLinecap="round"
          />
          {/* Glowing crater & rising steam puffs */}
          <ellipse cx={vPeakX} cy={vPeakY} rx={15} ry={5} fill="#fde047" />
          {[0, 0.5].map((off, i) => {
            const u = (subU + off) % 1;
            return (
              <circle
                key={`pf${i}`}
                cx={(vPeakX + Math.sin(u * 5 + i) * 14).toFixed(1)}
                cy={(vPeakY - 12 - u * Math.min(72, part.h * 0.16)).toFixed(1)}
                r={(10 + u * 16).toFixed(1)}
                fill={i === 0 ? orange : "#94a3b8"}
                opacity={0.62 * (1 - u)}
              />
            );
          })}
          <text x={part.x + 22} y={part.y + bFont + 12} fontSize={bFont} fontWeight={800} fill={blue} className="board-text">
            SUBDUCTION & MAGMA
          </text>
        </g>
      );
    }

    case "mitosis": {
      // Living Cell Division: Metaphase alignment -> Anaphase spindle pull -> Cytokinesis pinching into two glowing daughter cells!
      const cyc = explore?.scrub !== null && explore?.scrub !== undefined ? explore.scrub : still ? 0.52 : (t * 0.16) % 1;
      const cellR = Math.min(part.w * 0.2, part.h * 0.34);
      const isMeta = cyc < 0.3;
      const isAna = cyc >= 0.3 && cyc < 0.65;
      const anaU = isAna ? easeInOutCubic((cyc - 0.3) / 0.35) : cyc >= 0.65 ? 1 : 0;
      const cytoU = cyc >= 0.65 ? easeInOutCubic((cyc - 0.65) / 0.35) : 0;
      const splitDx = cytoU * (cellR * 1.15);
      const poleDx = cellR * (0.76 + cytoU * 0.55);
      const chromSep = anaU * (cellR * 0.56) + cytoU * (cellR * 0.6);
      const chromCols = [blue, orange, purple, green];
      const phaseTxt = isMeta ? "1. METAPHASE · CHROMOSOMES ALIGN" : isAna ? "2. ANAPHASE · SPINDLES PULL APART" : "3. CYTOKINESIS · TWO DAUGHTER CELLS!";
      const phaseCol = isMeta ? blue : isAna ? orange : green;

      return (
        <g opacity={fade}>
          {frame}
          <text x={cx} y={part.y + bFont + 12} fontSize={bFont} fontWeight={800} fill={phaseCol} textAnchor="middle" className="board-text">
            {phaseTxt}
          </text>

          {/* Cell membrane(s): stretches into peanut pinch then cleanly separates into 2 glowing daughter cells! */}
          {cytoU < 0.72 ? (
            <g>
              <ellipse
                cx={(cx - splitDx * 0.65).toFixed(1)}
                cy={cy}
                rx={(cellR * (1.06 - cytoU * 0.14)).toFixed(1)}
                ry={(cellR * (0.94 - cytoU * 0.08)).toFixed(1)}
                fill={green}
                fillOpacity={palette.dark ? 0.16 : 0.12}
                stroke={green}
                strokeWidth={3.5}
              />
              <ellipse
                cx={(cx + splitDx * 0.65).toFixed(1)}
                cy={cy}
                rx={(cellR * (1.06 - cytoU * 0.14)).toFixed(1)}
                ry={(cellR * (0.94 - cytoU * 0.08)).toFixed(1)}
                fill={green}
                fillOpacity={palette.dark ? 0.16 : 0.12}
                stroke={green}
                strokeWidth={3.5}
              />
            </g>
          ) : (
            [-1, 1].map((side) => (
              <g key={`dc${side}`}>
                <circle cx={(cx + side * splitDx).toFixed(1)} cy={cy} r={(cellR * 0.9).toFixed(1)} fill={green} fillOpacity={palette.dark ? 0.2 : 0.13} stroke={green} strokeWidth={3.8} />
                {/* Reforming glowing nuclear envelope */}
                <circle cx={(cx + side * splitDx).toFixed(1)} cy={cy} r={(cellR * 0.48).toFixed(1)} fill="none" stroke={purple} strokeWidth={2.2} strokeDasharray="6 5" opacity={0.8} />
              </g>
            ))
          )}

          {/* Twin Centrosomes & Golden Spindle Fibers */}
          {[-1, 1].map((side) => {
            const px = cx + side * poleDx;
            return (
              <g key={`pole${side}`}>
                {cytoU < 0.75 &&
                  [-0.48, -0.16, 0.16, 0.48].map((fy, i) => (
                    <line
                      key={`sp${i}`}
                      x1={px.toFixed(1)}
                      y1={cy}
                      x2={(cx + side * chromSep).toFixed(1)}
                      y2={(cy + fy * cellR * 0.95).toFixed(1)}
                      stroke="#f59e0b"
                      strokeWidth={2}
                      strokeDasharray="5 5"
                      opacity={0.62 * (1 - cytoU)}
                    />
                  ))}
                <circle cx={px.toFixed(1)} cy={cy} r={Math.max(6, cellR * 0.08)} fill="#fbbf24" stroke={orange} strokeWidth={2} />
              </g>
            );
          })}

          {/* 4 Pairs of Sister Chromatids separating cleanly toward each daughter cell! */}
          {[-0.48, -0.16, 0.16, 0.48].map((fy, i) => {
            const y = cy + fy * cellR * 0.92;
            const col = chromCols[i % chromCols.length];
            const arm = Math.max(10, cellR * 0.14);
            return (
              <g key={`ch${i}`}>
                {[-1, 1].map((side) => {
                  const x = cx + side * (Math.max(4, chromSep));
                  return (
                    <path
                      key={side}
                      d={`M ${(x - side * arm * 0.5).toFixed(1)} ${(y - arm * 0.65).toFixed(1)} Q ${(x + side * arm * 0.25).toFixed(1)} ${y.toFixed(1)} ${(x - side * arm * 0.5).toFixed(1)} ${(y + arm * 0.65).toFixed(1)}`}
                      fill="none"
                      stroke={col}
                      strokeWidth={Math.max(4, cellR * 0.055)}
                      strokeLinecap="round"
                    />
                  );
                })}
              </g>
            );
          })}
        </g>
      );
    }

    case "atom_orbitals": {
      // Bohr / Quantum Atom Energy Shells (n=1, 2, 3) with live Photon Absorption -> Excited Jump -> Emission Flash!
      const cyc = explore?.scrub !== null && explore?.scrub !== undefined ? explore.scrub : still ? 0.42 : (t * 0.24) % 1;
      const maxR = Math.min(part.w * 0.34, part.h * 0.4);
      const r1 = maxR * 0.38;
      const r2 = maxR * 0.68;
      const r3 = maxR;
      const isAbsorb = cyc < 0.45;
      const isExcited = cyc >= 0.45 && cyc < 0.62;
      const emitU = cyc >= 0.62 ? (cyc - 0.62) / 0.38 : 0;
      const jumpUp = cyc >= 0.3 && cyc < 0.48 ? easeOutCubic((cyc - 0.3) / 0.18) : cyc >= 0.48 && cyc < 0.64 ? 1 : 0;
      const dropDown = cyc >= 0.64 && cyc < 0.78 ? easeInOutCubic((cyc - 0.64) / 0.14) : cyc >= 0.78 ? 1 : 0;
      const activeR = dropDown > 0 ? r3 - (r3 - r2) * dropDown : r1 + (r3 - r1) * jumpUp;
      const eAng = still ? -0.45 : -t * 2.4;
      const ex = cx + activeR * Math.cos(eAng);
      const ey = cy + activeR * Math.sin(eAng);
      const badgeTxt = isAbsorb ? "1. PHOTON ABSORBED ↑ (n=1 → n=3)" : isExcited ? "2. EXCITED QUANTUM STATE (n=3)" : "3. PHOTON EMITTED ↓ (hν FLASH!)";
      const badgeCol = isAbsorb ? orange : isExcited ? purple : "#06b6d4";

      // Helper for tiny wavy photon arrow
      const photonWave = (xA: number, yA: number, xB: number, yB: number, col: string) => {
        const dx = xB - xA;
        const dy = yB - yA;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        let d = "";
        for (let i = 0; i <= 18; i++) {
          const u = i / 18;
          const off = Math.sin(u * Math.PI * 5) * 7 * Math.sin(Math.PI * u);
          d += `${i === 0 ? "M" : "L"}${(xA + dx * u + nx * off).toFixed(1)} ${(yA + dy * u + ny * off).toFixed(1)} `;
        }
        return (
          <g>
            <path d={d} fill="none" stroke={col} strokeWidth={3.5} strokeLinecap="round" />
            <circle cx={xB.toFixed(1)} cy={yB.toFixed(1)} r={5.5} fill="#fef08a" stroke={col} strokeWidth={2} />
          </g>
        );
      };

      return (
        <g opacity={fade}>
          {frame}
          <text x={cx} y={part.y + bFont + 12} fontSize={bFont} fontWeight={800} fill={badgeCol} textAnchor="middle" className="board-text">
            {badgeTxt}
          </text>

          {/* Concentric Quantum Shells n=1, n=2, n=3 */}
          {[
            { r: r1, lbl: "n=1", col: blue },
            { r: r2, lbl: "n=2", col: purple },
            { r: r3, lbl: "n=3", col: accent },
          ].map((sh, i) => (
            <g key={`sh${i}`}>
              <circle cx={cx} cy={cy} r={sh.r.toFixed(1)} fill="none" stroke={sh.col} strokeWidth={2.2} strokeDasharray="8 7" opacity={0.55} />
              <text x={(cx + sh.r + 8).toFixed(1)} y={(cy + 6).toFixed(1)} fontSize={Math.max(13, bFont * 0.78)} fontWeight={700} fill={sh.col} opacity={0.82} className="board-text">
                {sh.lbl}
              </text>
            </g>
          ))}

          {/* Pulsing Proton/Neutron Nucleus */}
          <circle cx={cx} cy={cy} r={Math.max(18, maxR * 0.16)} fill={orange} opacity={0.2} />
          {[
            [-5, -4, red],
            [5, -3, blue],
            [-4, 5, blue],
            [5, 5, red],
            [0, 0, orange],
          ].map(([dx, dy, col], i) => (
            <circle key={`nu${i}`} cx={cx + (dx as number)} cy={cy + (dy as number)} r={Math.max(6, maxR * 0.055)} fill={col as string} stroke="#ffffff" strokeWidth={1.4} />
          ))}

          {/* Incoming Golden Photon striking electron during absorption */}
          {cyc < 0.34 && (() => {
            const u = clamp01(cyc / 0.32);
            const sx = part.x + 28 + (ex - part.x - 28) * Math.max(0, u - 0.35);
            const sy = part.y + 44 + (ey - part.y - 44) * Math.max(0, u - 0.35);
            const tx = part.x + 28 + (ex - part.x - 28) * u;
            const ty = part.y + 44 + (ey - part.y - 44) * u;
            return photonWave(sx, sy, tx, ty, "#f59e0b");
          })()}

          {/* Emitted Cyan Photon racing outward after relaxation jump! */}
          {emitU > 0.15 && (() => {
            const u = clamp01((emitU - 0.15) / 0.85);
            const endX = part.x + part.w - 28;
            const endY = part.y + 46;
            const sx = ex + (endX - ex) * Math.max(0, u - 0.38);
            const sy = ey + (endY - ey) * Math.max(0, u - 0.38);
            const tx = ex + (endX - ex) * u;
            const ty = ey + (endY - ey) * u;
            return photonWave(sx, sy, tx, ty, "#06b6d4");
          })()}

          {/* Inner companion electron on n=1 */}
          <circle cx={(cx + r1 * Math.cos(eAng + Math.PI)).toFixed(1)} cy={(cy + r1 * Math.sin(eAng + Math.PI)).toFixed(1)} r={7} fill={blue} stroke="#ffffff" strokeWidth={2} />
          {/* Active Jumping Quantum Electron */}
          <circle cx={ex.toFixed(1)} cy={ey.toFixed(1)} r={16} fill={badgeCol} opacity={0.28} />
          <circle cx={ex.toFixed(1)} cy={ey.toFixed(1)} r={9} fill={badgeCol} stroke="#ffffff" strokeWidth={2.2} />
        </g>
      );
    }

    case "rocket_staging": {
      // Multi-stage orbital launch: Earth horizon -> Stage 1 burn -> Booster separation -> Stage 2 into circular Orbit!
      const u = explore?.scrub !== null && explore?.scrub !== undefined ? explore.scrub : still ? 0.56 : (t * 0.18) % 1;
      const x0 = part.x + part.w * 0.14;
      const y0 = part.y + part.h * 0.78;
      const ctrlX = part.x + part.w * 0.26;
      const ctrlY = part.y + part.h * 0.22;
      const x1 = part.x + part.w * 0.86;
      const y1 = part.y + part.h * 0.28;
      const inv = 1 - u;
      const rx = inv * inv * x0 + 2 * inv * u * ctrlX + u * u * x1;
      const ry = inv * inv * y0 + 2 * inv * u * ctrlY + u * u * y1;
      // Tangent angle along launch curve
      const dxdt = 2 * inv * (ctrlX - x0) + 2 * u * (x1 - ctrlX);
      const dydt = 2 * inv * (ctrlY - y0) + 2 * u * (y1 - ctrlY);
      const angDeg = (Math.atan2(dydt, dxdt) * 180) / Math.PI + 90;
      const separated = u >= 0.44;
      const inOrbit = u >= 0.78;
      const badgeTxt = inOrbit ? "3. PAYLOAD IN ORBIT ✓" : separated ? "2. STAGE 1 DETACHES · STAGE 2 IGNITES!" : "1. STAGE 1 LIFTOFF · FULL THRUST";
      const badgeCol = inOrbit ? green : separated ? "#38bdf8" : orange;

      return (
        <g opacity={fade}>
          <rect x={part.x} y={part.y} width={part.w} height={part.h} rx={18} fill={palette.dark ? "#070b1a" : "#0f172a"} stroke={blue} strokeWidth={2} />
          {/* Twinkling space stars */}
          {[0.12, 0.28, 0.44, 0.62, 0.78, 0.9, 0.52, 0.72].map((fx, i) => (
            <circle key={`rs${i}`} cx={(part.x + part.w * fx).toFixed(1)} cy={(part.y + part.h * (0.14 + ((i * 23) % 45) / 100)).toFixed(1)} r={i % 2 ? 1.8 : 2.5} fill="#e2e8f0" opacity={0.45 + 0.4 * Math.sin(t * 3 + i)} />
          ))}
          {/* Curved Earth atmosphere glow & planet horizon arc */}
          <path
            d={`M ${part.x + 8} ${part.y + part.h * 0.86} Q ${cx} ${part.y + part.h * 0.66} ${part.x + part.w - 8} ${part.y + part.h * 0.86} L ${part.x + part.w - 8} ${part.y + part.h - 4} L ${part.x + 8} ${part.y + part.h - 4} Z`}
            fill="#1d4ed8"
            opacity={0.75}
          />
          <path
            d={`M ${part.x + 8} ${part.y + part.h * 0.82} Q ${cx} ${part.y + part.h * 0.61} ${part.x + part.w - 8} ${part.y + part.h * 0.82}`}
            fill="none"
            stroke="#38bdf8"
            strokeWidth={6}
            opacity={0.42}
          />

          {/* Glowing orbital trajectory path */}
          <path d={`M ${x0.toFixed(1)} ${y0.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`} fill="none" stroke="#94a3b8" strokeWidth={2.5} strokeDasharray="8 8" opacity={0.5} />

          {/* Detached tumbling Stage 1 booster falling back cleanly */}
          {separated && (() => {
            const dt = (u - 0.44) / 0.56;
            const sepX = 0.56 * 0.56 * x0 + 2 * 0.56 * 0.44 * ctrlX + 0.44 * 0.44 * x1;
            const sepY = 0.56 * 0.56 * y0 + 2 * 0.56 * 0.44 * ctrlY + 0.44 * 0.44 * y1;
            const bx = sepX + dt * 42;
            const by = sepY + dt * dt * part.h * 0.42;
            return (
              <g transform={`translate(${bx.toFixed(1)} ${by.toFixed(1)}) rotate(${(55 + dt * 130).toFixed(0)})`} opacity={Math.max(0.15, 1 - dt * 0.85)}>
                <rect x={-7} y={-14} width={14} height={28} rx={3} fill="#94a3b8" stroke="#e2e8f0" strokeWidth={1.6} />
                <polygon points="-7,14 -13,22 -7,20" fill="#ef4444" />
                <polygon points="7,14 13,22 7,20" fill="#ef4444" />
              </g>
            );
          })()}

          {/* Active Rocket / Deployed Orbital Satellite */}
          <g transform={`translate(${rx.toFixed(1)} ${ry.toFixed(1)}) rotate(${angDeg.toFixed(1)})`}>
            {!inOrbit ? (
              <>
                {/* Flickering exhaust plume */}
                <polygon
                  points={`-6,${separated ? 14 : 26} 6,${separated ? 14 : 26} 0,${(separated ? 34 : 54) + Math.sin(t * 28) * 6}`}
                  fill={separated ? "#38bdf8" : "#f97316"}
                  opacity={0.9}
                />
                <polygon
                  points={`-3,${separated ? 14 : 26} 3,${separated ? 14 : 26} 0,${(separated ? 26 : 42) + Math.cos(t * 24) * 4}`}
                  fill="#fef08a"
                />
                {/* Stage 1 body (attached until separation) */}
                {!separated && (
                  <>
                    <rect x={-9} y={2} width={18} height={24} rx={3} fill="#cbd5e1" stroke="#ffffff" strokeWidth={1.6} />
                    <polygon points="-9,18 -17,28 -9,26" fill="#ef4444" />
                    <polygon points="9,18 17,28 9,26" fill="#ef4444" />
                  </>
                )}
                {/* Stage 2 & Nosecone */}
                <path d="M-8,14 V-8 Q0,-26 8,-8 V14 Z" fill="#f8fafc" stroke="#38bdf8" strokeWidth={1.8} />
                <circle cx={0} cy={-4} r={3.5} fill="#0ea5e9" />
              </>
            ) : (
              /* Deployed Solar Satellite glowing in orbit! */
              <g>
                <rect x={-34} y={-5} width={22} height={10} rx={2} fill="#2563eb" stroke="#93c5fd" strokeWidth={1.5} />
                <rect x={12} y={-5} width={22} height={10} rx={2} fill="#2563eb" stroke="#93c5fd" strokeWidth={1.5} />
                <rect x={-10} y={-10} width={20} height={20} rx={4} fill="#fbbf24" stroke="#ffffff" strokeWidth={2} />
                <circle cx={0} cy={0} r={22} fill="none" stroke={green} strokeWidth={2} opacity={0.55} />
              </g>
            )}
          </g>

          <text x={part.x + 22} y={part.y + bFont + 12} fontSize={bFont} fontWeight={800} fill={badgeCol} className="board-text">
            {badgeTxt}
          </text>
        </g>
      );
    }

    case "encryption": {
      // End-to-End Public/Private Key Cryptography: Plaintext -> Public Lock -> Scrambled Cipher past Hacker -> Private Unlock -> Plaintext!
      const lockX = part.x + part.w * 0.28;
      const keyX = part.x + part.w * 0.72;
      const leftX = part.x + 24;
      const rightX = part.x + part.w - 24;
      const trackY = cy + 6;
      const dash = still ? 0 : -(t * 52) % 24;
      const pillW = Math.max(76, Math.min(126, part.w * 0.14));
      const pillH = Math.max(34, Math.min(46, part.h * 0.14));
      const pFont = Math.max(15, Math.min(22, Math.round(pillH * 0.48)));

      return (
        <g opacity={fade}>
          {frame}
          <text x={cx} y={part.y + bFont + 12} fontSize={bFont} fontWeight={800} fill={purple} textAnchor="middle" className="board-text">
            END-TO-END ENCRYPTION
          </text>

          {/* 3-segment glowing channel: Blue plaintext -> Purple encrypted tunnel -> Green verified */}
          <line x1={leftX} y1={trackY} x2={lockX} y2={trackY} stroke={blue} strokeWidth={4} strokeDasharray="10 10" strokeDashoffset={dash} />
          <line x1={lockX} y1={trackY} x2={keyX} y2={trackY} stroke={purple} strokeWidth={12} opacity={palette.dark ? 0.22 : 0.14} strokeLinecap="round" />
          <line x1={lockX} y1={trackY} x2={keyX} y2={trackY} stroke={purple} strokeWidth={4} strokeDasharray="10 10" strokeDashoffset={dash} />
          <line x1={keyX} y1={trackY} x2={rightX} y2={trackY} stroke={green} strokeWidth={4} strokeDasharray="10 10" strokeDashoffset={dash} />

          {/* Traveling packets transforming across the Lock and Key gates! */}
          {[0, 0.33, 0.66].map((off, i) => {
            const u = still ? (i + 0.5) / 3 : (t * 0.26 + off) % 1;
            const px = leftX + pillW * 0.4 + u * (rightX - leftX - pillW * 0.8);
            const inCipher = px > lockX && px < keyX;
            const unlocked = px >= keyX;
            const col = unlocked ? green : inCipher ? purple : blue;
            const txt = inCipher ? (i % 2 === 0 ? "#9X!Q7" : "@4K$Z2") : "HELLO";
            const op = Math.min(1, u * 9, (1 - u) * 9);
            return (
              <g key={`pk${i}`} transform={`translate(${px.toFixed(1)} ${trackY.toFixed(1)})`} opacity={op}>
                <rect x={-pillW / 2} y={-pillH / 2} width={pillW} height={pillH} rx={pillH / 2} fill={palette.bg} stroke={col} strokeWidth={2.8} />
                <text y={pFont * 0.34} fontSize={pFont} fontWeight={800} fill={col} textAnchor="middle" className="board-text">
                  {txt}
                </text>
              </g>
            );
          })}

          {/* Public Key Lock Gate */}
          <g transform={`translate(${lockX.toFixed(1)} ${trackY.toFixed(1)})`}>
            <circle r={Math.max(29, part.h * 0.115)} fill={palette.bg} />
            <circle r={Math.max(24, part.h * 0.095)} fill={palette.bg} stroke={orange} strokeWidth={3.5} />
            <path d="M-8,-4 V-10 A8,8 0 0 1 8,-10 V-4" fill="none" stroke={orange} strokeWidth={3} />
            <rect x={-12} y={-4} width={24} height={18} rx={4} fill={orange} />
            <text y={Math.max(42, part.h * 0.16)} fontSize={Math.max(14, bFont * 0.85)} fontWeight={800} fill={orange} textAnchor="middle" className="board-text">
              PUBLIC LOCK
            </text>
          </g>

          {/* Private Key Unlock Gate */}
          <g transform={`translate(${keyX.toFixed(1)} ${trackY.toFixed(1)})`}>
            <circle r={Math.max(29, part.h * 0.115)} fill={palette.bg} />
            <circle r={Math.max(24, part.h * 0.095)} fill={palette.bg} stroke={green} strokeWidth={3.5} />
            <circle cx={-5} cy={0} r={7} fill="none" stroke={green} strokeWidth={3.2} />
            <line x1={2} y1={0} x2={14} y2={0} stroke={green} strokeWidth={3.2} strokeLinecap="round" />
            <line x1={10} y1={0} x2={10} y2={6} stroke={green} strokeWidth={3} strokeLinecap="round" />
            <text y={Math.max(42, part.h * 0.16)} fontSize={Math.max(14, bFont * 0.85)} fontWeight={800} fill={green} textAnchor="middle" className="board-text">
              PRIVATE KEY
            </text>
          </g>

          {/* Eavesdropper peeking at the middle cipher tunnel — gets confused "???"! */}
          <g transform={`translate(${cx.toFixed(1)} ${(part.y + part.h - Math.max(36, part.h * 0.15)).toFixed(1)})`}>
            <line x1={0} y1={-18} x2={0} y2={-(part.y + part.h - Math.max(36, part.h * 0.15) - trackY - 24)} stroke={red} strokeWidth={2} strokeDasharray="4 4" opacity={0.55} />
            <rect x={-58} y={-16} width={116} height={32} rx={16} fill={palette.bg} stroke={red} strokeWidth={2.2} />
            <text y={5} fontSize={Math.max(13, bFont * 0.78)} fontWeight={800} fill={red} textAnchor="middle" className="board-text">
              SPY SEES: ???
            </text>
          </g>
        </g>
      );
    }

    case "heart_pump": {
      // 4-Chamber Cardiac Pump + Lungs/Body circulation + live scrolling PQRST ECG monitor!
      const rate = explore?.freqMul ?? 1;
      const bpm = Math.round(72 * rate);
      const period = 60 / Math.max(30, bpm);
      const p = still ? 0.3 : (((t % period) + period) % period) / period;
      const atriaBeat = Math.exp(-(((p - 0.14) / 0.055) ** 2));
      const ventBeat = Math.exp(-(((p - 0.34) / 0.072) ** 2));
      const valveOpen = p < 0.25 || p > 0.56;

      const hcy = part.y + part.h * 0.42;
      const hw = Math.min(part.w * 0.28, part.h * 0.36);
      const hh = Math.min(part.h * 0.34, hw * 1.15);
      const lx = part.x + part.w * 0.13;
      const rx = part.x + part.w * 0.87;
      const organW = Math.max(76, Math.min(132, part.w * 0.16));
      const organH = Math.max(38, Math.min(58, part.h * 0.13));
      const sFont = Math.max(12, Math.min(18, Math.round(bFont * 0.78)));

      // Smooth bezier vessel evaluator so blood cells ride seamlessly along arteries & veins
      const bez = (p0: [number, number], p1: [number, number], p2: [number, number], p3: [number, number], u: number) => {
        const m = 1 - u;
        return [
          m * m * m * p0[0] + 3 * m * m * u * p1[0] + 3 * m * u * u * p2[0] + u * u * u * p3[0],
          m * m * m * p0[1] + 3 * m * m * u * p1[1] + 3 * m * u * u * p2[1] + u * u * u * p3[1],
        ] as [number, number];
      };
      const bezPath = (p0: [number, number], p1: [number, number], p2: [number, number], p3: [number, number]) =>
        `M ${p0[0].toFixed(1)} ${p0[1].toFixed(1)} C ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}, ${p3[0].toFixed(1)} ${p3[1].toFixed(1)}`;

      // Vessel paths (zero overlap!):
      // 1) RV (left-lower) -> Lungs (blue, deoxygenated)
      const vRvLung: [[number, number], [number, number], [number, number], [number, number]] = [
        [cx - hw * 0.52, hcy + hh * 0.24],
        [cx - hw * 1.05, hcy + hh * 0.42],
        [lx + organW * 0.55, hcy + hh * 0.34],
        [lx + organW * 0.45, hcy + organH * 0.18],
      ];
      // 2) Lungs -> LA (red, oxygenated, sweeping cleanly over top of heart)
      const vLungLa: [[number, number], [number, number], [number, number], [number, number]] = [
        [lx + organW * 0.35, hcy - organH * 0.48],
        [lx + organW * 0.9, part.y + part.h * 0.14],
        [cx + hw * 0.45, part.y + part.h * 0.14],
        [cx + hw * 0.38, hcy - hh * 0.44],
      ];
      // 3) LV (right-lower) -> Body (red, oxygenated)
      const vLvBody: [[number, number], [number, number], [number, number], [number, number]] = [
        [cx + hw * 0.52, hcy + hh * 0.18],
        [cx + hw * 1.05, hcy - hh * 0.18],
        [rx - organW * 0.65, hcy - hh * 0.26],
        [rx - organW * 0.46, hcy - organH * 0.15],
      ];
      // 4) Body -> RA (blue, deoxygenated, sweeping cleanly beneath heart above ECG)
      const vBodyRa: [[number, number], [number, number], [number, number], [number, number]] = [
        [rx - organW * 0.3, hcy + organH * 0.48],
        [rx - organW * 0.7, part.y + part.h * 0.68],
        [cx - hw * 0.75, part.y + part.h * 0.68],
        [cx - hw * 0.48, hcy - hh * 0.26],
      ];

      // Live scrolling ECG PQRST trace in bottom telemetry bar
      const ecgX0 = part.x + 22;
      const ecgX1 = part.x + part.w - 22;
      const ecgY = part.y + part.h * 0.855;
      const ecgH = Math.max(24, part.h * 0.16);
      const ecgVal = (u: number) => {
        const g = (c: number, s: number) => Math.exp(-(((u - c) / s) ** 2));
        return 0.18 * g(0.14, 0.032) - 0.14 * g(0.28, 0.012) + 1.0 * g(0.32, 0.014) - 0.28 * g(0.36, 0.014) + 0.3 * g(0.56, 0.045);
      };
      const samples = 84;
      let ecgD = "";
      for (let i = 0; i <= samples; i++) {
        const f = i / samples;
        const x = ecgX0 + f * (ecgX1 - ecgX0);
        const phase = (((f * 2.2 - t / period) % 1) + 1) % 1;
        const y = ecgY - ecgVal(phase) * (ecgH * 0.56);
        ecgD += `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)} `;
      }
      const leadU = still ? 0.72 : 0.88;
      const leadX = ecgX0 + leadU * (ecgX1 - ecgX0);
      const leadPhase = (((leadU * 2.2 - t / period) % 1) + 1) % 1;
      const leadY = ecgY - ecgVal(leadPhase) * (ecgH * 0.56);

      const aScale = 1 - atriaBeat * 0.12;
      const vScale = 1 - ventBeat * 0.14;
      const dotR = Math.max(4, Math.min(6.5, part.h * 0.014));

      return (
        <g opacity={fade}>
          {frame}
          <text x={part.x + 22} y={part.y + bFont + 12} fontSize={bFont} fontWeight={800} fill={red} className="board-text">
            CARDIAC PUMP · {bpm} BPM
          </text>
          <text x={part.x + part.w - 22} y={part.y + bFont + 12} fontSize={sFont} fontWeight={800} fill={ventBeat > 0.25 ? red : blue} textAnchor="end" className="board-text">
            {ventBeat > 0.25 ? "SYSTOLE (PUMP)" : atriaBeat > 0.25 ? "ATRIAL FILL" : "DIASTOLE (RELAX)"}
          </text>

          {/* Circulation vessels */}
          {[
            { pts: vRvLung, col: blue },
            { pts: vLungLa, col: red },
            { pts: vLvBody, col: red },
            { pts: vBodyRa, col: blue },
          ].map((v, vi) => (
            <g key={`v${vi}`}>
              <path d={bezPath(v.pts[0], v.pts[1], v.pts[2], v.pts[3])} fill="none" stroke={v.col} strokeWidth={Math.max(8, part.h * 0.022)} opacity={palette.dark ? 0.24 : 0.16} strokeLinecap="round" />
              <path d={bezPath(v.pts[0], v.pts[1], v.pts[2], v.pts[3])} fill="none" stroke={v.col} strokeWidth={2.4} opacity={0.75} strokeLinecap="round" />
              {[0, 0.33, 0.66].map((off, bi) => {
                const u = still ? (off + 0.15) % 1 : ((t * rate * 0.55 + off) % 1 + 1) % 1;
                const [bx, by] = bez(v.pts[0], v.pts[1], v.pts[2], v.pts[3], u);
                return <circle key={`b${vi}-${bi}`} cx={bx.toFixed(1)} cy={by.toFixed(1)} r={dotR.toFixed(1)} fill={v.col} stroke="#ffffff" strokeWidth={1.2} />;
              })}
            </g>
          ))}

          {/* Lungs & Body endpoint organs */}
          <g transform={`translate(${lx.toFixed(1)} ${hcy.toFixed(1)})`}>
            <rect x={-organW / 2} y={-organH / 2} width={organW} height={organH} rx={14} fill={palette.bg} stroke={blue} strokeWidth={2.6} />
            <rect x={-organW / 2} y={-organH / 2} width={organW} height={organH} rx={14} fill={blue} opacity={palette.dark ? 0.2 : 0.1} />
            <text y={-2} fontSize={sFont} fontWeight={800} fill={blue} textAnchor="middle" className="board-text">
              LUNGS
            </text>
            <text y={sFont * 0.92} fontSize={Math.max(11, sFont * 0.78)} fontWeight={700} fill={red} textAnchor="middle" className="board-text">
              +O₂ IN
            </text>
          </g>
          <g transform={`translate(${rx.toFixed(1)} ${hcy.toFixed(1)})`}>
            <rect x={-organW / 2} y={-organH / 2} width={organW} height={organH} rx={14} fill={palette.bg} stroke={orange} strokeWidth={2.6} />
            <rect x={-organW / 2} y={-organH / 2} width={organW} height={organH} rx={14} fill={orange} opacity={palette.dark ? 0.2 : 0.1} />
            <text y={-2} fontSize={sFont} fontWeight={800} fill={orange} textAnchor="middle" className="board-text">
              BODY
            </text>
            <text y={sFont * 0.92} fontSize={Math.max(11, sFont * 0.78)} fontWeight={700} fill={ink} textAnchor="middle" opacity={0.8} className="board-text">
              O₂ USED
            </text>
          </g>

          {/* Stylized 4-Chamber Pulsing Heart */}
          <g transform={`translate(${cx.toFixed(1)} ${hcy.toFixed(1)})`}>
            {ventBeat > 0.15 && (
              <ellipse cx={0} cy={0} rx={(hw * (0.72 + ventBeat * 0.2)).toFixed(1)} ry={(hh * (0.64 + ventBeat * 0.18)).toFixed(1)} fill="none" stroke={red} strokeWidth={2.5} opacity={ventBeat * 0.55} />
            )}
            {/* Right Atrium (Blue, top-left) */}
            <g transform={`translate(${(-hw * 0.28).toFixed(1)} ${(-hh * 0.24).toFixed(1)}) scale(${aScale.toFixed(3)})`}>
              <rect x={-hw * 0.26} y={-hh * 0.24} width={hw * 0.52} height={hh * 0.46} rx={14} fill={palette.bg} stroke={blue} strokeWidth={3} />
              <rect x={-hw * 0.26} y={-hh * 0.24} width={hw * 0.52} height={hh * 0.46} rx={14} fill={blue} opacity={palette.dark ? 0.32 : 0.18} />
              <text y={sFont * 0.34} fontSize={sFont} fontWeight={800} fill={blue} textAnchor="middle" className="board-text">
                RA
              </text>
            </g>
            {/* Left Atrium (Red, top-right) */}
            <g transform={`translate(${(hw * 0.28).toFixed(1)} ${(-hh * 0.24).toFixed(1)}) scale(${aScale.toFixed(3)})`}>
              <rect x={-hw * 0.26} y={-hh * 0.24} width={hw * 0.52} height={hh * 0.46} rx={14} fill={palette.bg} stroke={red} strokeWidth={3} />
              <rect x={-hw * 0.26} y={-hh * 0.24} width={hw * 0.52} height={hh * 0.46} rx={14} fill={red} opacity={palette.dark ? 0.32 : 0.18} />
              <text y={sFont * 0.34} fontSize={sFont} fontWeight={800} fill={red} textAnchor="middle" className="board-text">
                LA
              </text>
            </g>
            {/* Right Ventricle (Blue, bottom-left) */}
            <g transform={`translate(${(-hw * 0.28).toFixed(1)} ${(hh * 0.26).toFixed(1)}) scale(${vScale.toFixed(3)})`}>
              <rect x={-hw * 0.27} y={-hh * 0.26} width={hw * 0.54} height={hh * 0.52} rx={16} fill={palette.bg} stroke={blue} strokeWidth={3.4} />
              <rect x={-hw * 0.27} y={-hh * 0.26} width={hw * 0.54} height={hh * 0.52} rx={16} fill={blue} opacity={palette.dark ? 0.38 : 0.22} />
              <text y={sFont * 0.34} fontSize={sFont} fontWeight={800} fill={blue} textAnchor="middle" className="board-text">
                RV
              </text>
            </g>
            {/* Left Ventricle (Red, bottom-right, thickest muscular wall) */}
            <g transform={`translate(${(hw * 0.28).toFixed(1)} ${(hh * 0.26).toFixed(1)}) scale(${vScale.toFixed(3)})`}>
              <rect x={-hw * 0.27} y={-hh * 0.26} width={hw * 0.54} height={hh * 0.52} rx={16} fill={palette.bg} stroke={red} strokeWidth={4.2} />
              <rect x={-hw * 0.27} y={-hh * 0.26} width={hw * 0.54} height={hh * 0.52} rx={16} fill={red} opacity={palette.dark ? 0.42 : 0.24} />
              <text y={sFont * 0.34} fontSize={sFont} fontWeight={800} fill={red} textAnchor="middle" className="board-text">
                LV
              </text>
            </g>
            {/* Central muscular septum */}
            <line x1={0} y1={-hh * 0.48} x2={0} y2={hh * 0.52} stroke={ink} strokeWidth={3} opacity={0.35} strokeLinecap="round" />
            {/* Animated AV Valve Flaps */}
            {[-1, 1].map((side) => {
              const vx = side * hw * 0.28;
              const openDrop = valveOpen ? 7 : 0;
              return (
                <g key={`vlv${side}`}>
                  <line x1={(vx - 11).toFixed(1)} y1={0} x2={(vx - 2).toFixed(1)} y2={openDrop} stroke="#fef08a" strokeWidth={3.2} strokeLinecap="round" />
                  <line x1={(vx + 11).toFixed(1)} y1={0} x2={(vx + 2).toFixed(1)} y2={openDrop} stroke="#fef08a" strokeWidth={3.2} strokeLinecap="round" />
                </g>
              );
            })}
          </g>

          {/* Bottom live ECG telemetry strip */}
          <rect
            x={ecgX0 - 6}
            y={ecgY - ecgH * 0.66}
            width={ecgX1 - ecgX0 + 12}
            height={ecgH * 1.12}
            rx={12}
            fill={palette.dark ? "rgba(15,23,42,0.72)" : "rgba(15,23,42,0.06)"}
            stroke={green}
            strokeOpacity={0.36}
            strokeWidth={1.6}
          />
          <line x1={ecgX0} y1={ecgY} x2={ecgX1} y2={ecgY} stroke={green} strokeWidth={1} strokeDasharray="4 6" opacity={0.28} />
          <path d={ecgD} fill="none" stroke={green} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={leadX.toFixed(1)} cy={leadY.toFixed(1)} r={6.5} fill={green} opacity={0.3} />
          <circle cx={leadX.toFixed(1)} cy={leadY.toFixed(1)} r={3.6} fill="#fef08a" stroke={green} strokeWidth={1.8} />
          <rect
            x={ecgX0 + 2}
            y={ecgY - ecgH * 0.6}
            width={Math.max(82, sFont * 5.6)}
            height={Math.max(18, sFont * 1.15)}
            rx={6}
            fill={palette.bg}
            fillOpacity={0.86}
          />
          <text x={ecgX0 + 8} y={ecgY - ecgH * 0.6 + Math.max(13, sFont * 0.84)} fontSize={Math.max(11, sFont * 0.72)} fontWeight={800} fill={green} opacity={0.95} className="board-text">
            ECG · P-QRS-T
          </text>
        </g>
      );
    }

    case "greenhouse": {
      // Solar rays pass straight through atmosphere to warm Earth; CO2 blanket traps & re-radiates wavy red Infrared heat!
      const co2 = explore?.scrub !== null && explore?.scrub !== undefined ? explore.scrub : still ? 0.62 : 0.28 + 0.62 * (0.5 + 0.5 * Math.sin(t * 0.55 - 0.5));
      const ppm = Math.round(280 + co2 * 420);
      const deltaC = (0.6 + co2 * 3.8).toFixed(1);
      const tempCol = co2 > 0.65 ? red : co2 > 0.38 ? orange : green;
      const sFont = Math.max(12, Math.min(18, Math.round(bFont * 0.8)));

      const sunX = part.x + part.w * 0.14;
      const sunY = part.y + part.h * 0.25;
      const sunR = Math.max(20, Math.min(38, part.h * 0.085));
      const atmoY = part.y + part.h * 0.48;
      const atmoThick = Math.max(26, part.h * (0.09 + co2 * 0.09));
      const groundY = part.y + part.h * 0.83;
      const xL = part.x + 14;
      const xR = part.x + part.w - 14;

      // 5 wavy outgoing IR beams; number trapped grows dynamically with CO2!
      const trappedN = Math.min(5, Math.max(1, Math.round(1 + co2 * 3.8)));
      const irIndices = [0, 1, 2, 3, 4];
      const molCount = 4 + Math.round(co2 * 8);

      return (
        <g opacity={fade}>
          {frame}
          <text x={part.x + 22} y={part.y + bFont + 12} fontSize={bFont} fontWeight={800} fill={orange} className="board-text">
            GREENHOUSE EFFECT
          </text>
          <text x={part.x + part.w - 22} y={part.y + bFont + 12} fontSize={sFont} fontWeight={800} fill={tempCol} textAnchor="end" className="board-text">
            CO₂ {ppm} ppm · +{deltaC}°C
          </text>

          {/* Curved Translucent Atmosphere / CO2 Blanket */}
          <path
            d={`M ${xL} ${(atmoY + 18).toFixed(1)} Q ${cx} ${(atmoY - 26).toFixed(1)} ${xR} ${(atmoY + 18).toFixed(1)}`}
            fill="none"
            stroke={co2 > 0.55 ? orange : blue}
            strokeWidth={atmoThick.toFixed(1)}
            opacity={palette.dark ? 0.16 + co2 * 0.22 : 0.1 + co2 * 0.16}
            strokeLinecap="round"
          />
          <path
            d={`M ${xL} ${(atmoY + 18).toFixed(1)} Q ${cx} ${(atmoY - 26).toFixed(1)} ${xR} ${(atmoY + 18).toFixed(1)}`}
            fill="none"
            stroke={co2 > 0.55 ? orange : blue}
            strokeWidth={2}
            strokeDasharray="8 6"
            opacity={0.55}
          />

          {/* Floating CO2 Molecules (O=C=O linear triads) inside blanket */}
          {Array.from({ length: molCount }, (_, i) => {
            const frac = (i + 0.5) / molCount;
            const mx = xL + 42 + frac * (xR - xL - 84);
            const curveY = atmoY + 18 - Math.sin(frac * Math.PI) * 26;
            const bob = still ? 0 : Math.sin(t * 2.2 + i * 1.4) * 5;
            const my = curveY + bob + (i % 2 ? -6 : 6);
            return (
              <g key={`co2-${i}`} transform={`translate(${mx.toFixed(1)} ${my.toFixed(1)})`}>
                <line x1={-9} y1={0} x2={9} y2={0} stroke={orange} strokeWidth={2.2} />
                <circle cx={-9} cy={0} r={4.2} fill={red} />
                <circle cx={0} cy={0} r={5.2} fill={palette.dark ? "#94a3b8" : "#334155"} stroke={palette.bg} strokeWidth={1.2} />
                <circle cx={9} cy={0} r={4.2} fill={red} />
              </g>
            );
          })}

          {/* Glowing Sun top-left */}
          <g transform={`translate(${sunX.toFixed(1)} ${sunY.toFixed(1)})`}>
            <circle r={(sunR * 1.4).toFixed(1)} fill="#facc15" opacity={palette.dark ? 0.2 : 0.25} />
            <circle r={sunR.toFixed(1)} fill="#f59e0b" stroke="#fef08a" strokeWidth={2.5} />
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
              const ang = (i * Math.PI) / 4 + (still ? 0 : t * 0.45);
              return (
                <line
                  key={`sr${i}`}
                  x1={(Math.cos(ang) * sunR * 1.18).toFixed(1)}
                  y1={(Math.sin(ang) * sunR * 1.18).toFixed(1)}
                  x2={(Math.cos(ang) * sunR * 1.48).toFixed(1)}
                  y2={(Math.sin(ang) * sunR * 1.48).toFixed(1)}
                  stroke="#f59e0b"
                  strokeWidth={2.8}
                  strokeLinecap="round"
                />
              );
            })}
          </g>

          {/* 3 Incoming Visible Sunlight Rays (straight golden beams passing right through CO2!) */}
          {[0, 1, 2].map((i) => {
            const sx = sunX + sunR * 0.8 + i * 16;
            const sy = sunY + sunR * 0.65;
            const ex = part.x + part.w * (0.24 + i * 0.13);
            const ey = groundY - 4;
            const u = still ? 0.55 : (t * 0.65 + i * 0.31) % 1;
            const px = sx + (ex - sx) * u;
            const py = sy + (ey - sy) * u;
            return (
              <g key={`sunray${i}`}>
                <line x1={sx.toFixed(1)} y1={sy.toFixed(1)} x2={ex.toFixed(1)} y2={ey.toFixed(1)} stroke="#f59e0b" strokeWidth={3.2} strokeDasharray="10 6" opacity={0.82} />
                <circle cx={px.toFixed(1)} cy={py.toFixed(1)} r={5.5} fill="#fef08a" stroke="#d97706" strokeWidth={1.8} />
              </g>
            );
          })}
          <text x={part.x + part.w * 0.055} y={atmoY + 38} fontSize={Math.max(11, sFont * 0.78)} fontWeight={800} fill="#d97706" className="board-text">
            SUNLIGHT IN ↓
          </text>

          {/* 5 Outgoing Infrared Heat Waves: escaped vs CO2-trapped & bounced back! */}
          {irIndices.map((idx) => {
            const xBase = part.x + part.w * (0.44 + idx * 0.115);
            const isTrapped = idx < trappedN;
            const topY = isTrapped ? atmoY + 2 : part.y + bFont + 50;
            let waveD = "";
            for (let k = 0; k <= 16; k++) {
              const f = k / 16;
              const wy = groundY - 6 - f * (groundY - 6 - topY);
              const wx = xBase + Math.sin(f * Math.PI * 4 - t * 5 + idx) * 6.5;
              waveD += `${k === 0 ? "M" : "L"}${wx.toFixed(1)} ${wy.toFixed(1)} `;
            }
            const u = still ? 0.5 : (t * 0.58 + idx * 0.19) % 1;
            const upPhase = !isTrapped || u < 0.52;
            const segU = isTrapped ? (upPhase ? u / 0.52 : (u - 0.52) / 0.48) : u;
            const dotY = upPhase ? groundY - 6 - segU * (groundY - 6 - topY) : topY + segU * (groundY - 10 - topY);
            const dotX = upPhase ? xBase : xBase + 14;
            return (
              <g key={`ir${idx}`}>
                <path d={waveD} fill="none" stroke={isTrapped ? red : orange} strokeWidth={3} opacity={isTrapped ? 0.92 : 0.68} strokeLinecap="round" />
                {!isTrapped && (
                  <polygon
                    points={`${xBase.toFixed(1)},${(topY - 7).toFixed(1)} ${(xBase - 5).toFixed(1)},${(topY + 3).toFixed(1)} ${(xBase + 5).toFixed(1)},${(topY + 3).toFixed(1)}`}
                    fill={orange}
                    opacity={0.78}
                  />
                )}
                {isTrapped && (
                  <>
                    {/* Bounced return heat beam back down toward Earth! */}
                    <path
                      d={`M ${(xBase + 3).toFixed(1)} ${(topY + 4).toFixed(1)} Q ${(xBase + 18).toFixed(1)} ${((topY + groundY) / 2).toFixed(1)} ${(xBase + 14).toFixed(1)} ${(groundY - 8).toFixed(1)}`}
                      fill="none"
                      stroke={red}
                      strokeWidth={2.6}
                      strokeDasharray="6 5"
                      opacity={0.85}
                    />
                    <circle cx={xBase.toFixed(1)} cy={topY.toFixed(1)} r={(6 + 3 * Math.sin(t * 6 + idx)).toFixed(1)} fill={red} opacity={0.34} />
                  </>
                )}
                <circle cx={dotX.toFixed(1)} cy={dotY.toFixed(1)} r={5} fill={isTrapped ? red : orange} stroke="#fef08a" strokeWidth={1.4} />
              </g>
            );
          })}
          <text x={part.x + part.w * 0.68} y={part.y + bFont + 36} fontSize={Math.max(11, sFont * 0.78)} fontWeight={800} fill={trappedN >= 4 ? red : orange} textAnchor="middle" className="board-text">
            {trappedN >= 4 ? "MOST HEAT TRAPPED!" : "PARTIAL HEAT ESCAPES ↑"}
          </text>

          {/* Curved Living Earth Surface */}
          <path
            d={`M ${xL} ${(part.y + part.h - 10).toFixed(1)} L ${xL} ${(groundY + 12).toFixed(1)} Q ${cx} ${(groundY - 22).toFixed(1)} ${xR} ${(groundY + 12).toFixed(1)} L ${xR} ${(part.y + part.h - 10).toFixed(1)} Z`}
            fill={blue}
            opacity={palette.dark ? 0.36 : 0.24}
          />
          <path
            d={`M ${xL} ${(groundY + 12).toFixed(1)} Q ${cx} ${(groundY - 22).toFixed(1)} ${xR} ${(groundY + 12).toFixed(1)}`}
            fill="none"
            stroke={green}
            strokeWidth={6}
            strokeLinecap="round"
          />
          {/* Subtle glowing warm surface aura as CO2 warms Earth */}
          <path
            d={`M ${xL + 24} ${(groundY + 4).toFixed(1)} Q ${cx} ${(groundY - 26).toFixed(1)} ${xR - 24} ${(groundY + 4).toFixed(1)}`}
            fill="none"
            stroke={red}
            strokeWidth={4}
            opacity={co2 * 0.55}
            strokeLinecap="round"
          />
          <text x={cx} y={part.y + part.h - 18} fontSize={sFont} fontWeight={800} fill={green} textAnchor="middle" className="board-text">
            EARTH SURFACE (WARMS &amp; RADIATES INFRARED)
          </text>
        </g>
      );
    }

    case "blockchain": {
      // 4 Linked Cryptographic Blocks (#101..#104): altering Block #102 mutates its hash and cascades red broken links down the chain!
      const autoPhase = still ? 0.72 : (t % 8) / 8;
      const tampered = explore?.scrub !== null && explore?.scrub !== undefined ? explore.scrub > 0.35 : autoPhase >= 0.5;
      const tamperU =
        explore?.scrub !== null && explore?.scrub !== undefined
          ? clamp01((explore.scrub - 0.35) / 0.65)
          : tampered
            ? clamp01((autoPhase - 0.5) / 0.18)
            : 0;

      const sFont = Math.max(12, Math.min(18, Math.round(bFont * 0.8)));
      const monoFont = Math.max(12, Math.min(19, Math.round(part.h * 0.036)));
      const padX = Math.max(20, part.w * 0.032);
      const linkGap = Math.max(24, part.w * 0.042);
      const blkW = (part.w - padX * 2 - linkGap * 3) / 4;
      const blkH = Math.max(124, Math.min(248, part.h * 0.56));
      const blkY = part.y + part.h * 0.52 - blkH / 2;

      const blocks = [
        { num: "#101", data: "Tx: $20", prev: "0000", hash: "7A4F", broken: false, mutated: false },
        {
          num: "#102",
          data: tampered ? "Tx: $999!" : "Tx: $50",
          prev: "7A4F",
          hash: tampered ? "DEAD" : "9C2B",
          broken: tampered,
          mutated: tampered,
        },
        {
          num: "#103",
          data: "Tx: $15",
          prev: "9C2B",
          hash: tampered ? "BAD!" : "3E8D",
          broken: tampered && tamperU > 0.35,
          mutated: false,
        },
        {
          num: "#104",
          data: "Tx: $40",
          prev: "3E8D",
          hash: tampered ? "BAD!" : "F10A",
          broken: tampered && tamperU > 0.68,
          mutated: false,
        },
      ];

      return (
        <g opacity={fade}>
          {frame}
          <text x={part.x + 22} y={part.y + bFont + 12} fontSize={bFont} fontWeight={800} fill={tampered ? red : green} className="board-text">
            BLOCKCHAIN LEDGER
          </text>
          <text x={part.x + part.w - 22} y={part.y + bFont + 12} fontSize={sFont} fontWeight={800} fill={tampered ? red : green} textAnchor="end" className="board-text">
            {tampered ? "⚠ TAMPER DETECTED — HASH MISMATCH!" : "✓ ALL HASH LINKS VERIFIED"}
          </text>

          {/* Chain links between blocks */}
          {[0, 1, 2].map((i) => {
            const x0 = part.x + padX + (i + 1) * blkW + i * linkGap;
            const x1 = x0 + linkGap;
            const ly = blkY + blkH * 0.56;
            const brokenLink = i >= 1 && blocks[i + 1].broken;
            const mid = (x0 + x1) / 2;
            const pulseU = still ? 0.5 : (t * 0.8 + i * 0.3) % 1;
            return (
              <g key={`lnk${i}`}>
                {brokenLink ? (
                  <>
                    <line x1={x0} y1={ly} x2={mid - 6} y2={ly - 4} stroke={red} strokeWidth={3.8} strokeLinecap="round" />
                    <line x1={mid + 6} y1={ly + 4} x2={x1} y2={ly} stroke={red} strokeWidth={3.8} strokeLinecap="round" />
                    <circle cx={mid} cy={ly} r={11} fill={palette.bg} stroke={red} strokeWidth={2.4} />
                    <text x={mid} y={ly + 5} fontSize={14} fontWeight={900} fill={red} textAnchor="middle" className="board-text">
                      ✕
                    </text>
                  </>
                ) : (
                  <>
                    <line x1={x0} y1={ly} x2={x1} y2={ly} stroke={green} strokeWidth={4} strokeLinecap="round" />
                    <circle cx={(x0 + (x1 - x0) * pulseU).toFixed(1)} cy={ly} r={4.8} fill="#fef08a" stroke={green} strokeWidth={1.8} />
                  </>
                )}
              </g>
            );
          })}

          {/* 4 Cryptographic Blocks */}
          {blocks.map((b, i) => {
            const bx = part.x + padX + i * (blkW + linkGap);
            const shakeX = b.mutated && !still && tamperU < 0.9 ? Math.sin(t * 42) * 3.5 : 0;
            const col = b.broken ? red : green;
            const hdrH = Math.max(28, blkH * 0.22);
            return (
              <g key={`blk${i}`} transform={`translate(${(bx + shakeX).toFixed(1)} ${blkY.toFixed(1)})`}>
                {b.mutated && <rect x={-5} y={-5} width={blkW + 10} height={blkH + 10} rx={18} fill={red} opacity={0.18 + 0.1 * Math.sin(t * 9)} />}
                <rect x={0} y={0} width={blkW} height={blkH} rx={14} fill={palette.bg} stroke={col} strokeWidth={b.mutated ? 3.6 : 2.6} />
                <path
                  d={`M 0 14 Q 0 0 14 0 L ${(blkW - 14).toFixed(1)} 0 Q ${blkW.toFixed(1)} 0 ${blkW.toFixed(1)} 14 L ${blkW.toFixed(1)} ${hdrH.toFixed(1)} L 0 ${hdrH.toFixed(1)} Z`}
                  fill={col}
                  opacity={palette.dark ? 0.34 : 0.18}
                />
                <text x={blkW / 2} y={hdrH * 0.68} fontSize={sFont} fontWeight={800} fill={col} textAnchor="middle" className="board-text">
                  BLOCK {b.num}
                </text>
                <text x={10} y={hdrH + blkH * 0.2} fontSize={monoFont} fontWeight={b.mutated ? 800 : 700} fill={b.mutated ? red : ink} className="board-text">
                  {b.data}
                </text>
                <text x={10} y={hdrH + blkH * 0.44} fontSize={monoFont * 0.92} fontWeight={700} fill={b.broken && !b.mutated ? red : blue} className="board-text">
                  PREV: {b.prev}
                </text>
                <rect x={8} y={hdrH + blkH * 0.54} width={blkW - 16} height={Math.max(24, blkH * 0.2)} rx={7} fill={col} opacity={palette.dark ? 0.28 : 0.14} />
                <text x={blkW / 2} y={hdrH + blkH * 0.68} fontSize={monoFont * 0.94} fontWeight={800} fill={col} textAnchor="middle" className="board-text">
                  HASH: {b.hash}
                </text>
              </g>
            );
          })}

          <text x={cx} y={part.y + part.h - 16} fontSize={Math.max(12, sFont * 0.85)} fontWeight={700} fill={ink} opacity={0.75} textAnchor="middle" className="board-text">
            {tampered ? "Changing Block #102 alters its hash — breaking #103 and #104 immediately!" : "Each block locks in the previous hash — making history tamper-evident"}
          </text>
        </g>
      );
    }

    default: {
      // "neural_backprop": 3-layer Neural Network cycling Forward Pass -> Error Loss -> Backprop Weight Update!
      const cycle = explore?.scrub !== null && explore?.scrub !== undefined ? explore.scrub : still ? 0.65 : (t * 0.28) % 1;
      const isForward = cycle < 0.46;
      const isLoss = cycle >= 0.46 && cycle < 0.58;
      const phaseU = isForward ? cycle / 0.46 : isLoss ? (cycle - 0.46) / 0.12 : (cycle - 0.58) / 0.42;
      const layerCounts = [3, 4, 2];
      const xs = [part.x + part.w * 0.18, cx, part.x + part.w * 0.82];
      const topPad = bFont + 38;
      const pts: { x: number; y: number }[][] = layerCounts.map((cnt, li) =>
        Array.from({ length: cnt }, (_, ni) => ({
          x: xs[li],
          y: part.y + topPad + ((ni + 0.5) / cnt) * (part.h - topPad - 24),
        })),
      );
      const badgeCol = isForward ? blue : isLoss ? red : purple;
      const badgeTxt = isForward ? "1. FORWARD PASS →" : isLoss ? "2. COMPUTE ERROR!" : "3. ← BACKPROP UPDATE";
      const nodeR = Math.max(13, Math.min(24, part.h * 0.044));

      return (
        <g opacity={fade}>
          {frame}
          <text x={cx} y={part.y + bFont + 14} fontSize={bFont} fontWeight={800} fill={badgeCol} textAnchor="middle" className="board-text">
            {badgeTxt}
          </text>
          {[0, 1].map((li) =>
            pts[li].map((p0, a) =>
              pts[li + 1].map((p1, b) => {
                const baseW = 1.8 + ((a * 3 + b * 5) % 4) * 0.65;
                const boost = !isForward && !isLoss ? 1.5 * Math.sin(phaseU * Math.PI) : 0;
                const activeHop = isForward
                  ? phaseU * 2 >= li && phaseU * 2 <= li + 1
                    ? phaseU * 2 - li
                    : -1
                  : !isLoss
                    ? (1 - phaseU) * 2 >= li && (1 - phaseU) * 2 <= li + 1
                      ? (1 - phaseU) * 2 - li
                      : -1
                    : -1;
                return (
                  <g key={`e${li}-${a}-${b}`}>
                    <line
                      x1={p0.x}
                      y1={p0.y}
                      x2={p1.x}
                      y2={p1.y}
                      stroke={isForward ? blue : purple}
                      strokeWidth={(baseW + boost).toFixed(1)}
                      opacity={activeHop >= 0 ? 0.78 : 0.24}
                    />
                    {activeHop >= 0 && !still && (
                      <circle
                        cx={(p0.x + (p1.x - p0.x) * activeHop).toFixed(1)}
                        cy={(p0.y + (p1.y - p0.y) * activeHop).toFixed(1)}
                        r={Math.max(4.8, nodeR * 0.3)}
                        fill={isForward ? "#fde047" : "#e879f9"}
                        stroke={isForward ? orange : purple}
                        strokeWidth={1.6}
                      />
                    )}
                  </g>
                );
              }),
            ),
          )}
          {pts.map((layer, li) =>
            layer.map((nd, ni) => {
              const isOutLoss = li === 2 && isLoss;
              const col = isOutLoss ? red : li === 0 ? blue : li === 1 ? purple : green;
              return (
                <g key={`nd${li}-${ni}`}>
                  {isOutLoss && <circle cx={nd.x} cy={nd.y} r={(nodeR * 1.55 + phaseU * 12).toFixed(1)} fill={red} opacity={0.34 * (1 - phaseU * 0.5)} />}
                  <circle cx={nd.x} cy={nd.y} r={nodeR.toFixed(1)} fill={palette.bg} stroke={col} strokeWidth={3.4} />
                  <circle cx={nd.x} cy={nd.y} r={(nodeR * 0.4).toFixed(1)} fill={col} opacity={0.88} />
                </g>
              );
            }),
          )}
        </g>
      );
    }
  }
}
