"use client";

import { useId, useMemo, useSyncExternalStore, type RefObject } from "react";
import { clamp01, easeOutCubic } from "@/lib/board/anim";
import { FULL_VIEW } from "@/lib/board/camera";
import { BOARD_H, BOARD_W } from "@/lib/board/constants";
import type { ExploreOverrides } from "@/lib/board/explore";
import { frameAt, penState, type Frame } from "@/lib/board/state";
import { BOARD_THEMES, resolveThemeColor, type BoardTheme } from "@/lib/board/themes";
import type { TimedElement, TimedScene, Timeline } from "@/lib/board/timeline";
import { ElementView, Eraser, Pen } from "./BoardParts";
import { inferBackdropMood, SceneBackdrop, type BackdropMood } from "./LivingDecor";

export interface BoardOverlay {
  timeline: Timeline;
  time: number;
}

interface BoardProps {
  timeline: Timeline | null;
  time: number;
  /** Optional pre-computed frame (avoids duplicate frameAt work when parent already computed it). */
  precomputedFrame?: Frame | null;
  /** A second timeline drawn on top (answers to questions). */
  overlay?: BoardOverlay | null;
  interactive?: boolean;
  focusedId?: string | null;
  onAsk?: (el: TimedElement) => void;
  showPen?: boolean;
  /** Follow the action with the camera (zoom and pan). Defaults to true. */
  camera?: boolean;
  /** Board surface theme: warm paper, classroom chalkboard, or dark studio slate. */
  theme?: BoardTheme;
  /** Optional interactive Explore-mode overrides (speed, frequency, scrub, star vanish). */
  explore?: ExploreOverrides;
  /** Optional ref to the underlying SVG element (used for PNG snapshot export). */
  svgRef?: RefObject<SVGSVGElement | null>;
  className?: string;
  children?: React.ReactNode;
}

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
const subscribeReducedMotion = (cb: () => void) => {
  const mq = window.matchMedia(reducedMotionQuery);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

/** With reduced motion, elements appear fully drawn at their cue, nothing moves and the camera stays put. */
function settle(frame: Frame | null, reduced: boolean): Frame | null {
  if (!frame || !reduced) return frame;
  return {
    ...frame,
    items: frame.items
      .filter((i) => !i.el.transient)
      .map((i) => ({ ...i, p: 1, bump: 0, recoil: i.recoil >= 0 ? 1 : -1, triumph: -1, morphArrival: -1, age: 0, since: 0 })),
    active: null,
    erase: 0,
    view: FULL_VIEW,
  };
}

/** Freeze any mid-stroke base elements cleanly at p=1 when an answer overlay annotates the paused board. */
function freezeBase(frame: Frame | null): Frame | null {
  if (!frame) return null;
  return {
    ...frame,
    items: frame.items.filter((i) => !i.el.transient).map((i) => (i.p < 1 ? { ...i, p: 1, bump: 0, age: 0 } : { ...i, bump: 0 })),
    active: null,
    erase: 0,
  };
}

function sceneBadgeLabel(scene: TimedScene | null): string | null {
  if (!scene) return null;
  if (scene.kind === "intro") return "INTRO";
  if (scene.kind === "recap") return "RECAP";
  if (scene.kind === "chapter") {
    const n = scene.id.replace(/\D/g, "");
    return n ? `CHAPTER ${n}` : "CHAPTER";
  }
  return null;
}

export function Board({
  timeline,
  time,
  precomputedFrame,
  overlay,
  interactive = false,
  focusedId = null,
  onAsk,
  showPen = true,
  camera = true,
  theme = "paper",
  explore,
  svgRef,
  className,
  children,
}: BoardProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const reduced = useSyncExternalStore(subscribeReducedMotion, () => window.matchMedia(reducedMotionQuery).matches, () => false);
  const palette = BOARD_THEMES[theme] ?? BOARD_THEMES.paper;

  const baseFrame: Frame | null = useMemo(() => {
    const raw = precomputedFrame !== undefined && !reduced && !overlay ? precomputedFrame : timeline ? frameAt(timeline, time, { still: reduced }) : null;
    const settled = settle(raw, reduced);
    return overlay ? freezeBase(settled) : settled;
  }, [precomputedFrame, timeline, time, reduced, overlay]);

  const over: Frame | null = useMemo(() => settle(overlay ? frameAt(overlay.timeline, overlay.time, { still: reduced }) : null, reduced), [overlay, reduced]);

  // While an answer is drawn over a paused board, only the answer's pen moves.
  const pen = showPen ? penState(over ? over.active : (baseFrame?.active ?? null)) : null;
  const label = baseFrame?.scene ? `Whiteboard: ${baseFrame.scene.title}` : "Whiteboard";
  // Answers are drawn over the whole board, so the camera steps back for them.
  const view = camera && baseFrame && !over ? baseFrame.view : FULL_VIEW;

  // Show a gentle kinetic motif while the intro opener speaks (centered initially, then balancing the right stage beside the hero icon before the agenda arrives).
  const showIntroMotif = !overlay && !reduced && baseFrame?.scene?.kind === "intro" && baseFrame.items.length <= 2 && baseFrame.erase === 0;
  const introMotifOffsetX = baseFrame?.items.length === 2 ? 310 : 0;

  // Smooth cinema scene-in zoom punch at the start of every board.
  const sceneAge = baseFrame?.scene ? Math.max(0, time - baseFrame.scene.start) : 10;
  const sceneIn = reduced || overlay ? 1 : easeOutCubic(clamp01(sceneAge / 0.52));
  const sceneScale = 0.97 + 0.03 * sceneIn;
  const sceneTransform = sceneScale < 0.999 ? `translate(${BOARD_W / 2} ${BOARD_H / 2}) scale(${sceneScale.toFixed(4)}) translate(${-BOARD_W / 2} ${-BOARD_H / 2})` : undefined;

  const badge = !overlay ? sceneBadgeLabel(baseFrame?.scene ?? null) : null;
  const speaking = !reduced && !overlay && !!baseFrame?.segment && baseFrame.wordIndex >= 0;
  const mood = inferBackdropMood(baseFrame?.scene ?? null);
  const sceneSpan = baseFrame?.scene ? Math.max(0.1, baseFrame.scene.contentEnd - baseFrame.scene.start) : 1;
  const sceneProgress = !overlay && baseFrame?.scene ? clamp01((time - baseFrame.scene.start) / sceneSpan) : 0;
  // Smoothly fade the top-left title and top-right chapter badge when the camera zooms away so neither ever clips mid-character!
  const titleFade = reduced || overlay ? 1 : clamp01(1 - Math.max((view.x - 20) / 64, (view.y - 8) / 38));
  const badgeFade = reduced || overlay ? 1 : clamp01(1 - Math.max((1545 - (view.x + view.w)) / 68, (view.y - 8) / 38));
  const titleFlareU = !reduced && !overlay && baseFrame?.scene && sceneAge > 0.08 && sceneAge < 1.15 ? clamp01((sceneAge - 0.08) / 1.07) : 0;

  return (
    <svg
      ref={svgRef}
      viewBox={`${view.x.toFixed(2)} ${view.y.toFixed(2)} ${view.w.toFixed(2)} ${view.h.toFixed(2)}`}
      className={className}
      role="group"
      aria-label={label}
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <pattern id={`${uid}-dots`} width="40" height="40" patternUnits="userSpaceOnUse">
          <circle cx="20" cy="20" r="1.6" fill={palette.dot} />
        </pattern>
        <radialGradient id={`${uid}-vig`} cx="50%" cy="46%" r="68%">
          <stop offset="68%" stopColor="transparent" stopOpacity={0} />
          <stop offset="100%" stopColor={palette.vignette} stopOpacity={1} />
        </radialGradient>
      </defs>
      <rect width={BOARD_W} height={BOARD_H} fill={palette.bg} />
      <rect width={BOARD_W} height={BOARD_H} fill={`url(#${uid}-dots)`} />
      <SceneBackdrop scene={baseFrame?.scene ?? null} t={time} palette={palette} still={reduced} view={view} />
      <rect width={BOARD_W} height={BOARD_H} fill={`url(#${uid}-vig)`} style={{ pointerEvents: "none" }} />

      {showIntroMotif && <IntroKineticMotif t={time} mood={mood} palette={palette} offsetX={introMotifOffsetX} />}

      {/* Subtle animated Chapter Pill in top-right corner */}
      {badge && badgeFade > 0.02 && (
        <g transform={`translate(${1460 + (1 - sceneIn) * 32} 56)`} opacity={(0.88 * sceneIn * badgeFade).toFixed(3)} style={{ pointerEvents: "none" }} aria-hidden>
          <rect x={-76} y={-20} width={152} height={40} rx={20} fill={resolveThemeColor("#dbeafe", palette)} stroke={resolveThemeColor("#2563eb", palette)} strokeWidth={2} opacity={0.92} />
          <text y={6} fontSize={18} fontWeight={700} letterSpacing={1.4} fill={resolveThemeColor("#2563eb", palette)} textAnchor="middle" fontFamily="var(--font-geist-sans), sans-serif">
            {badge}
          </text>
        </g>
      )}

      {/* Crisp chapter-open kinetic spark sweeping cleanly along the title underline */}
      {titleFlareU > 0 && titleFlareU < 1 && titleFade > 0.5 && (
        <g opacity={Math.sin(Math.PI * titleFlareU) * 0.85 * titleFade} style={{ pointerEvents: "none" }} aria-hidden>
          {(() => {
            const fx = 72 + easeOutCubic(titleFlareU) * 440;
            const fy = 104;
            const col = resolveThemeColor("#2563eb", palette) ?? "#38bdf8";
            return (
              <>
                <line x1={(fx - 64).toFixed(1)} y1={fy} x2={fx.toFixed(1)} y2={fy} stroke={col} strokeWidth={5} strokeLinecap="round" opacity={0.45} />
                <circle cx={fx.toFixed(1)} cy={fy} r={8} fill="#fde047" opacity={0.4} />
                <circle cx={fx.toFixed(1)} cy={fy} r={3.8} fill="#ffffff" />
              </>
            );
          })()}
        </g>
      )}

      <g transform={sceneTransform} opacity={sceneIn < 0.999 ? (0.35 + 0.65 * sceneIn).toFixed(3) : undefined}>
        {baseFrame?.items.map(({ el, p, bump, recoil, triumph, morphArrival, age, since, motion }) => {
          const isTitle = el.kind === "title";
          if (isTitle && titleFade <= 0.02) return null;
          const node = (
            <ElementView
              key={`${el.sceneId}:${el.id}`}
              el={el}
              p={p}
              bump={bump}
              recoil={recoil}
              triumph={triumph}
              morphArrival={morphArrival}
              age={age}
              since={since}
              motion={motion}
              uid={uid}
              palette={palette}
              still={reduced}
              explore={explore}
              interactive={interactive && !overlay}
              focused={focusedId === el.id}
              onAsk={onAsk}
            />
          );
          return isTitle && titleFade < 0.999 ? (
            <g key={`${el.sceneId}:${el.id}`} opacity={titleFade.toFixed(3)}>
              {node}
            </g>
          ) : (
            node
          );
        })}
      </g>

      {over && (
        <g>
          {over.items.map(({ el, p, bump, recoil, triumph, morphArrival, age, since, motion }) => (
            <ElementView
              key={`ov:${el.sceneId}:${el.id}`}
              el={el}
              p={p}
              bump={bump}
              recoil={recoil}
              triumph={triumph}
              morphArrival={morphArrival}
              age={age}
              since={since}
              motion={motion}
              uid={`${uid}ov`}
              palette={palette}
              still={reduced}
              interactive={false}
              focused={false}
            />
          ))}
        </g>
      )}

      {/* Subtle live narrator voice-energy visualizer in the bottom-right corner */}
      {speaking && <VoicePulseCorner t={time} wordIndex={baseFrame?.wordIndex ?? 0} palette={palette} />}

      {/* Sleek cinema chapter progress ribbon along bottom board edge with glowing playhead tip */}
      {!overlay && baseFrame?.scene && sceneProgress > 0.005 && baseFrame.erase === 0 && (
        <g style={{ pointerEvents: "none" }} aria-hidden>
          <rect x={0} y={BOARD_H - 5} width={BOARD_W} height={5} fill={resolveThemeColor("#2563eb", palette)} opacity={palette.dark ? 0.16 : 0.09} />
          <rect x={0} y={BOARD_H - 5} width={(BOARD_W * sceneProgress).toFixed(1)} height={5} fill={resolveThemeColor("#2563eb", palette)} opacity={palette.dark ? 0.78 : 0.52} />
          {speaking && (
            <circle cx={(BOARD_W * sceneProgress).toFixed(1)} cy={BOARD_H - 2.5} r={5.5} fill={resolveThemeColor("#ea580c", palette)} opacity={0.85} />
          )}
        </g>
      )}

      {baseFrame && baseFrame.erase > 0 && !overlay && <Eraser progress={baseFrame.erase} width={BOARD_W} height={BOARD_H} color={palette.bg} dark={palette.dark} />}
      {pen && <Pen x={pen.x} y={pen.y} color={resolveThemeColor(pen.color, palette) ?? pen.color} tilt={pen.tilt} opacity={pen.opacity} dark={palette.dark} />}
      {children}
    </svg>
  );
}

/** Ultra-subtle 5-bar voice energy pulse in the bottom-right corner synced to speaking cadence. */
function VoicePulseCorner({ t, wordIndex, palette }: { t: number; wordIndex: number; palette: typeof BOARD_THEMES.paper }) {
  const accent = resolveThemeColor("#2563eb", palette) ?? "#2563eb";
  const warm = resolveThemeColor("#ea580c", palette) ?? "#ea580c";
  return (
    <g transform="translate(1522 864)" opacity={0.45} style={{ pointerEvents: "none" }} aria-hidden>
      {[-2, -1, 0, 1, 2].map((b, i) => {
        const h = 8 + Math.abs(Math.sin(t * 9.5 + i * 1.15 + wordIndex * 0.7)) * 18 * (1 - Math.abs(b) * 0.22);
        return <line key={b} x1={b * 10} y1={(-h / 2).toFixed(1)} x2={b * 10} y2={(h / 2).toFixed(1)} stroke={b === 0 ? warm : accent} strokeWidth={4.5} strokeLinecap="round" />;
      })}
    </g>
  );
}

/** Topic-aware kinetic intro motif while the instant opener speaks before the hero illustration/agenda arrives. */
function IntroKineticMotif({ t, mood, palette, offsetX = 0 }: { t: number; mood: BackdropMood; palette: typeof BOARD_THEMES.paper; offsetX?: number }) {
  const accent = resolveThemeColor("#2563eb", palette) ?? "#2563eb";
  const warm = resolveThemeColor("#ea580c", palette) ?? "#ea580c";
  const mint = resolveThemeColor("#15803d", palette) ?? "#15803d";
  const purple = resolveThemeColor("#7c3aed", palette) ?? "#7c3aed";
  const fadeIn = Math.min(1, Math.max(0, (t - 0.12) / 0.55));
  if (fadeIn <= 0) return null;
  const cx = BOARD_W / 2 + offsetX;
  const cy = BOARD_H * 0.56;

  if (mood === "cosmic") {
    return (
      <g opacity={fadeIn * 0.9} style={{ pointerEvents: "none" }} aria-hidden>
        {[120, 195, 270].map((r, i) => {
          const ang = t * (1.2 - i * 0.25) + i * 2.1;
          const ox = cx + r * Math.cos(ang);
          const oy = cy + r * 0.44 * Math.sin(ang);
          const col = i === 0 ? warm : i === 1 ? accent : purple;
          return (
            <g key={i}>
              <ellipse cx={cx} cy={cy} rx={r} ry={r * 0.44} fill="none" stroke={col} strokeWidth={2.5} strokeDasharray="10 12" opacity={0.28} />
              <circle cx={ox.toFixed(1)} cy={oy.toFixed(1)} r={12 - i * 2} fill={col} opacity={0.85} />
              <circle cx={ox.toFixed(1)} cy={oy.toFixed(1)} r={22 - i * 3} fill={col} opacity={0.18} />
            </g>
          );
        })}
        <circle cx={cx} cy={cy} r={(36 + Math.sin(t * 3.5) * 4).toFixed(1)} fill={warm} opacity={0.22} />
        <circle cx={cx} cy={cy} r={22} fill={warm} />
      </g>
    );
  }

  if (mood === "tech") {
    const pts: [number, number][] = [
      [cx - 200, cy - 70],
      [cx - 200, cy + 70],
      [cx, cy - 95],
      [cx, cy],
      [cx, cy + 95],
      [cx + 200, cy - 55],
      [cx + 200, cy + 55],
    ];
    const edges = [
      [0, 2], [0, 3], [1, 3], [1, 4], [2, 5], [3, 5], [3, 6], [4, 6],
    ];
    return (
      <g opacity={fadeIn * 0.88} style={{ pointerEvents: "none" }} aria-hidden>
        {edges.map(([a, b], i) => {
          const u = (t * 0.9 + i * 0.14) % 1;
          const x = pts[a][0] + (pts[b][0] - pts[a][0]) * u;
          const y = pts[a][1] + (pts[b][1] - pts[a][1]) * u;
          return (
            <g key={i}>
              <line x1={pts[a][0]} y1={pts[a][1]} x2={pts[b][0]} y2={pts[b][1]} stroke={accent} strokeWidth={2.5} opacity={0.26} />
              <circle cx={x.toFixed(1)} cy={y.toFixed(1)} r={5.5} fill={i % 2 ? warm : purple} />
            </g>
          );
        })}
        {pts.map(([nx, ny], i) => (
          <circle key={i} cx={nx} cy={ny} r={14 + Math.sin(t * 4 + i) * 2.5} fill={palette.bg} stroke={i < 2 ? accent : i < 5 ? mint : purple} strokeWidth={3.5} />
        ))}
      </g>
    );
  }

  if (mood === "bio") {
    return (
      <g opacity={fadeIn * 0.88} style={{ pointerEvents: "none" }} aria-hidden>
        {[0, 1, 2].map((i) => {
          const ang = t * 0.55 + (i * Math.PI * 2) / 3;
          const bx = cx + Math.cos(ang) * 145;
          const by = cy + Math.sin(ang) * 72;
          const r = 48 + Math.sin(t * 2.8 + i * 2) * 6;
          return (
            <g key={i}>
              <circle cx={bx.toFixed(1)} cy={by.toFixed(1)} r={(r * 1.25).toFixed(1)} fill={mint} opacity={0.12} />
              <circle cx={bx.toFixed(1)} cy={by.toFixed(1)} r={r.toFixed(1)} fill="none" stroke={i === 1 ? accent : mint} strokeWidth={3} opacity={0.75} />
              <circle cx={bx.toFixed(1)} cy={by.toFixed(1)} r={(r * 0.34).toFixed(1)} fill={i === 1 ? purple : mint} opacity={0.65} />
            </g>
          );
        })}
      </g>
    );
  }

  if (mood === "chemistry") {
    const hexPts = (rad: number, rot: number) =>
      [0, 1, 2, 3, 4, 5].map((k) => `${(cx + rad * Math.cos((k * Math.PI) / 3 + rot)).toFixed(1)},${(cy + rad * Math.sin((k * Math.PI) / 3 + rot)).toFixed(1)}`).join(" ");
    return (
      <g opacity={fadeIn * 0.9} style={{ pointerEvents: "none" }} aria-hidden>
        <polygon points={hexPts(118, t * 0.28)} fill={purple} fillOpacity={0.08} stroke={purple} strokeWidth={3.5} strokeLinejoin="round" />
        <polygon points={hexPts(72, -t * 0.42)} fill="none" stroke={accent} strokeWidth={2.5} strokeDasharray="8 8" opacity={0.65} />
        {[0, 1, 2, 3, 4, 5].map((k) => {
          const ang = (k * Math.PI) / 3 + t * 0.28;
          return <circle key={k} cx={(cx + 118 * Math.cos(ang)).toFixed(1)} cy={(cy + 118 * Math.sin(ang)).toFixed(1)} r={10} fill={k % 2 === 0 ? warm : accent} />;
        })}
      </g>
    );
  }

  if (mood === "physics") {
    const mkWave = (freq: number, phase: number, amp: number) => {
      let d = "";
      for (let i = 0; i <= 48; i++) {
        const u = i / 48;
        const x = cx - 260 + u * 520;
        const env = Math.sin(Math.PI * u);
        const y = cy + Math.sin(u * Math.PI * freq - t * 4.2 + phase) * amp * env;
        d += `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)} `;
      }
      return d;
    };
    return (
      <g opacity={fadeIn * 0.88} style={{ pointerEvents: "none" }} aria-hidden>
        <path d={mkWave(4, 0, 74)} fill="none" stroke={accent} strokeWidth={4.5} strokeLinecap="round" opacity={0.8} />
        <path d={mkWave(6, 1.4, 52)} fill="none" stroke={purple} strokeWidth={3.2} strokeLinecap="round" opacity={0.65} />
        <path d={mkWave(2.5, 2.8, 36)} fill="none" stroke={warm} strokeWidth={2.5} strokeDasharray="10 8" opacity={0.55} />
      </g>
    );
  }

  if (mood === "earth") {
    return (
      <g opacity={fadeIn * 0.85} style={{ pointerEvents: "none" }} aria-hidden>
        {[64, 120, 178, 236].map((r, i) => {
          const pulse = 1 + 0.04 * Math.sin(t * 2.1 - i * 0.7);
          const col = i === 0 ? warm : i === 1 ? mint : accent;
          return <ellipse key={i} cx={cx} cy={cy} rx={(r * 1.25 * pulse).toFixed(1)} ry={(r * 0.56 * pulse).toFixed(1)} fill="none" stroke={col} strokeWidth={3 - i * 0.4} opacity={0.65 - i * 0.12} />;
        })}
      </g>
    );
  }

  if (mood === "finance") {
    const pts = [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const u = i / 6;
      const x = cx - 210 + u * 420;
      const y = cy + 75 - u * 135 - Math.sin(t * 2.5 + i * 1.1) * 16;
      return [x, y] as [number, number];
    });
    const d = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
    return (
      <g opacity={fadeIn * 0.88} style={{ pointerEvents: "none" }} aria-hidden>
        <path d={d} fill="none" stroke={mint} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />
        {pts.map(([x, y], i) => (
          <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r={i === pts.length - 1 ? 10 : 6} fill={i === pts.length - 1 ? warm : mint} />
        ))}
      </g>
    );
  }

  const bars = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
  return (
    <g opacity={fadeIn * 0.85} style={{ pointerEvents: "none" }} aria-hidden>
      {[135, 195, 255].map((r, i) => {
        const rr = r + Math.sin(t * 2.1 - i * 0.9) * 8;
        return <circle key={i} cx={cx} cy={cy} r={rr.toFixed(1)} fill="none" stroke={i === 1 ? warm : accent} strokeWidth={2.5} strokeDasharray="12 14" opacity={0.16 - i * 0.035} />;
      })}
      <g>
        {bars.map((b, i) => {
          const x = cx + b * 34;
          const h = 28 + Math.abs(Math.sin(t * 5.2 + i * 0.7)) * 72 * (1 - Math.abs(b) * 0.12);
          const col = Math.abs(b) <= 1 ? accent : Math.abs(b) <= 3 ? warm : mint;
          return <line key={b} x1={x} y1={(cy - h / 2).toFixed(1)} x2={x} y2={(cy + h / 2).toFixed(1)} stroke={col} strokeWidth={11} strokeLinecap="round" opacity={0.72} />;
        })}
      </g>
    </g>
  );
}
