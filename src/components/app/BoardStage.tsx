"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { LiveBoard, type ExploreMode } from "@/components/board/LiveBoard";
import { Icon } from "@/components/ui/Icon";
import type { ExploreCapabilities } from "@/lib/board/explore";
import { BOARD_THEMES, type BoardTheme } from "@/lib/board/themes";
import type { TimedElement, Timeline } from "@/lib/board/timeline";
import type { LessonPlayer, PlayerState } from "@/lib/player/player";

export type StageMode =
  | { kind: "planning"; topic: string }
  | { kind: "lesson" }
  | { kind: "answer"; question: string; done: boolean; freshBoard: boolean };

interface BoardStageProps {
  mode: StageMode;
  timeline: Timeline | null;
  player: LessonPlayer;
  state: PlayerState;
  /** Where the lesson stands while it isn't moving; null while it plays. */
  parkedAt: number | null;
  /** The answer being given, and the moment of the lesson it was asked at. */
  answer?: { timeline: Timeline; player: LessonPlayer; askedAt: number } | null;
  focusedId?: string | null;
  theme?: BoardTheme;
  fullscreen?: boolean;
  explore?: ExploreMode | null;
  exploreCapabilities?: ExploreCapabilities;
  onToggleExplore?: () => void;
  svgRef?: RefObject<SVGSVGElement | null>;
  suggestions?: string[];
  onAsk?: (el: TimedElement) => void;
  onPlay: () => void;
  onToggle?: () => void;
  onSeekRelative?: (delta: number) => void;
  onReplay: () => void;
  onQuiz?: () => void;
  onNewLesson?: (topic: string) => void;
  onBackToLesson?: () => void;
  hasQuiz: boolean;
  /** Optional children rendered inside the stage (e.g. overlay captions in fullscreen). */
  children?: React.ReactNode;
}

type TapFeedback = { id: number; kind: "back" | "forward" | "play" | "pause" };

export function BoardStage(p: BoardStageProps) {
  const { mode, theme = "paper", fullscreen = false } = p;
  const atStart = p.parkedAt !== null && p.parkedAt < 0.3;
  const palette = BOARD_THEMES[theme] ?? BOARD_THEMES.paper;
  const [feedback, setFeedback] = useState<TapFeedback | null>(null);
  const lastTap = useRef<{ t: number; side: "left" | "center" | "right" }>({ t: 0, side: "center" });
  const singleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fbSeq = useRef(0);

  useEffect(
    () => () => {
      if (singleTimer.current) clearTimeout(singleTimer.current);
    },
    [],
  );

  const flash = (kind: TapFeedback["kind"]) => {
    const id = ++fbSeq.current;
    setFeedback({ id, kind });
    setTimeout(() => setFeedback((cur) => (cur?.id === id ? null : cur)), 650);
  };

  const handleBoardClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (mode.kind !== "lesson" || !p.timeline || p.state === "ended" || (p.state === "idle" && atStart)) return;
    if ((e.target as HTMLElement).closest("button, a, [role='button']")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xFrac = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;
    const side: "left" | "center" | "right" = xFrac < 0.3 ? "left" : xFrac > 0.7 ? "right" : "center";
    const now = Date.now();
    if (side !== "center" && p.onSeekRelative && lastTap.current.side === side && now - lastTap.current.t < 280) {
      if (singleTimer.current) {
        clearTimeout(singleTimer.current);
        singleTimer.current = null;
      }
      lastTap.current = { t: 0, side: "center" };
      p.onSeekRelative(side === "left" ? -5 : 5);
      flash(side === "left" ? "back" : "forward");
      return;
    }
    lastTap.current = { t: now, side };
    if (!p.onToggle) return;
    const triggerToggle = () => {
      const willPlay = p.state !== "playing" && p.state !== "buffering";
      p.onToggle?.();
      flash(willPlay ? "play" : "pause");
    };
    if (side === "center" || !p.onSeekRelative) {
      triggerToggle();
    } else {
      if (singleTimer.current) clearTimeout(singleTimer.current);
      singleTimer.current = setTimeout(() => {
        singleTimer.current = null;
        triggerToggle();
      }, 220);
    }
  };

  return (
    <div className={`flex flex-col ${fullscreen ? "h-full w-full justify-center" : "w-full lg:h-full lg:min-h-0"}`}>
      {/* Answer mode bar sits cleanly above the board so it never covers drawings on phones */}
      {mode.kind === "answer" && (
        <div className="mb-1.5 flex shrink-0 items-center justify-between gap-2 rounded-xl border border-amber-300/70 bg-amber-50/95 px-2.5 py-1.5 shadow-sm sm:px-3">
          <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-amber-950 sm:text-sm" title={mode.question}>
            <Icon name="hand" className="size-3.5 shrink-0 text-amber-700 sm:size-4" />
            <span className="truncate">Answering: “{mode.question}”</span>
          </span>
          <button
            type="button"
            onClick={p.onBackToLesson}
            className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold shadow-sm transition active:scale-95 sm:px-3.5 sm:py-1.5 sm:text-sm ${
              mode.done ? "bg-accent text-white hover:bg-indigo-700" : "bg-white text-ink ring-1 ring-black/10 hover:bg-black/5"
            }`}
          >
            <Icon name="restart" className="size-3.5 sm:size-4" />
            <span>Back to lesson</span>
          </button>
        </div>
      )}

      <div className={fullscreen ? "flex min-h-0 flex-1 items-center justify-center" : "board-fit-area w-full lg:flex lg:min-h-0 lg:flex-1 lg:items-center lg:justify-center"}>
        <div
          onClick={handleBoardClick}
          style={{ backgroundColor: palette.bg }}
          className={`relative select-none overflow-hidden ${
            fullscreen
              ? "mx-auto max-h-full w-full max-w-[177.78vh] rounded-xl shadow-2xl ring-1 ring-white/10"
              : `board-fit-box w-full rounded-2xl border shadow-[0_1px_2px_rgb(0_0_0/0.04),0_10px_28px_-14px_rgb(0_0_0/0.22)] ${palette.dark ? "border-white/10" : "border-black/10"}`
          }`}
        >
        {mode.kind === "answer" && mode.freshBoard && p.answer ? (
          <LiveBoard key="fresh" player={p.answer.player} timeline={p.answer.timeline} theme={theme} svgRef={p.svgRef} className="block aspect-video w-full" />
        ) : (
          <LiveBoard
            key="lesson"
            player={p.player}
            timeline={p.timeline}
            frozenAt={p.answer?.askedAt ?? null}
            answer={mode.kind === "answer" ? p.answer : null}
            interactive={mode.kind === "lesson"}
            focusedId={p.focusedId}
            onAsk={p.onAsk}
            theme={theme}
            explore={mode.kind === "lesson" ? p.explore : null}
            svgRef={p.svgRef}
            className="block aspect-video w-full"
          />
        )}

        {/* Double-tap / tap-to-pause animated feedback */}
        {feedback && (
          <div
            key={feedback.id}
            className={`animate-tap-feedback pointer-events-none absolute inset-y-0 flex items-center justify-center ${
              feedback.kind === "back" ? "left-0 w-1/3" : feedback.kind === "forward" ? "right-0 w-1/3" : "inset-x-0"
            }`}
          >
            <span className="flex items-center gap-1.5 rounded-full bg-black/65 px-3.5 py-2 text-sm font-bold text-white shadow-lg backdrop-blur-sm">
              {feedback.kind === "back" ? (
                <>
                  <Icon name="skipBack" className="size-4" /> -5s
                </>
              ) : feedback.kind === "forward" ? (
                <>
                  +5s <Icon name="skipForward" className="size-4" />
                </>
              ) : feedback.kind === "play" ? (
                <Icon name="play" className="size-5 translate-x-px" />
              ) : (
                <Icon name="pause" className="size-5" />
              )}
            </span>
          </div>
        )}

        {/* Subtle paused tap-to-ask hint + Bret Victor "Explore live" simulation trigger */}
        {mode.kind === "lesson" && p.state === "paused" && !atStart && (
          <>
            <div className="pointer-events-none absolute bottom-2 left-2 hidden sm:block">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-ink/75 px-2.5 py-1 text-[11px] font-medium text-white/95 shadow backdrop-blur-sm">
                <Icon name="pointer" className="size-3" /> Tap any drawing to ask about it
              </span>
            </div>
            {p.exploreCapabilities?.available && !p.explore && p.onToggleExplore && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  p.onToggleExplore?.();
                }}
                className="absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg transition hover:bg-indigo-700 active:scale-95 sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs"
              >
                <Icon name="sliders" className="size-3 sm:size-3.5" />
                <span>Explore live</span>
              </button>
            )}
          </>
        )}

        {mode.kind === "planning" && <PlanningOverlay topic={mode.topic} dark={palette.dark} bg={palette.bg} />}

        {mode.kind === "lesson" && p.state === "buffering" && (
          <div className="appear-late pointer-events-none absolute inset-x-0 bottom-3 flex justify-center sm:bottom-4">
            <span className="flex items-center gap-2 rounded-full bg-ink/85 px-3.5 py-1.5 text-xs text-white shadow-lg backdrop-blur sm:text-sm">
              <Icon name="loader" className="size-3.5 animate-spin sm:size-4" />
              The tutor is preparing the next part…
            </span>
          </div>
        )}

        {mode.kind === "lesson" && (p.state === "idle" || p.state === "paused") && atStart && p.timeline && (
          <button
            type="button"
            onClick={p.onPlay}
            className={`group absolute inset-0 grid place-items-center backdrop-blur-[1px] transition ${
              palette.dark ? "bg-black/30 hover:bg-black/20" : "bg-board/40 hover:bg-board/20"
            }`}
            aria-label="Start the lesson"
          >
            <span className="flex items-center gap-2.5 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white shadow-xl transition group-hover:scale-105 sm:gap-3 sm:px-6 sm:py-3.5 sm:text-base">
              <Icon name="play" className="size-4 sm:size-5" /> Start the lesson
            </span>
          </button>
        )}

        {mode.kind === "lesson" && p.state === "ended" && (
          <div
            className={`absolute inset-0 flex items-center justify-center overflow-y-auto p-3 backdrop-blur-[3px] sm:p-6 ${
              palette.dark ? "bg-black/70 text-white" : "bg-board/85 text-ink"
            }`}
          >
            <div className="flex max-w-lg flex-col items-center gap-2.5 text-center sm:gap-4">
              <p className="font-hand text-3xl font-bold leading-none sm:text-5xl">Lesson complete!</p>
              <p className={`max-w-sm text-xs sm:text-sm ${palette.dark ? "text-white/75" : "text-ink/70"}`}>
                Check what stuck with a quick quiz, ask the tutor anything, or explore what&apos;s next.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {p.hasQuiz && p.onQuiz && (
                  <button
                    type="button"
                    onClick={p.onQuiz}
                    className="flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-semibold text-white shadow transition hover:bg-indigo-700 active:scale-95 sm:gap-2 sm:px-5 sm:py-2.5 sm:text-sm"
                  >
                    <Icon name="quiz" className="size-3.5 sm:size-4" /> Take the quiz
                  </button>
                )}
                <button
                  type="button"
                  onClick={p.onReplay}
                  className={`flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition active:scale-95 sm:gap-2 sm:px-5 sm:py-2.5 sm:text-sm ${
                    palette.dark ? "border-white/20 bg-white/10 text-white hover:bg-white/20" : "border-black/15 bg-white text-ink hover:bg-black/5"
                  }`}
                >
                  <Icon name="restart" className="size-3.5 sm:size-4" /> Replay
                </button>
              </div>
              {p.suggestions && p.suggestions.length > 0 && p.onNewLesson && (
                <div className="mt-0.5 hidden flex-wrap justify-center gap-1.5 sm:flex">
                  {p.suggestions.slice(0, 3).map((sug) => (
                    <button
                      key={sug}
                      type="button"
                      onClick={() => p.onNewLesson?.(sug)}
                      className={`flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition ${
                        palette.dark
                          ? "border-white/15 bg-white/10 text-white/90 hover:border-white/40 hover:bg-white/20"
                          : "border-black/10 bg-white/90 text-ink/80 hover:border-accent hover:text-accent"
                      }`}
                    >
                      <Icon name="sparkles" className="size-3 text-accent" /> {sug}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {p.children}
        </div>
      </div>
    </div>
  );
}

const PLAN_STEPS = ["Designing board sketches…", "Choreographing animations…", "Warming up tutor voice…"];

function PlanningOverlay({ topic, dark, bg }: { topic: string; dark: boolean; bg: string }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setStep((s) => (s + 1) % PLAN_STEPS.length), 1600);
    return () => clearInterval(id);
  }, []);

  return (
    <div style={{ backgroundColor: bg }} className={`absolute inset-0 grid place-items-center p-4 ${dark ? "text-white" : "text-ink"}`}>
      <div className="flex flex-col items-center gap-3 text-center sm:gap-5">
        <svg viewBox="0 0 240 110" className="w-36 sm:w-56" aria-hidden>
          <path
            d="M20 84 C 52 24, 84 24, 108 66 S 162 104, 184 44 S 212 24, 218 36"
            fill="none"
            stroke={dark ? "#60a5fa" : "#4f46e5"}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray="440"
            strokeDashoffset="440"
            style={{ animation: "ct-dash 2s ease-in-out infinite alternate" }}
          />
          <circle cx="52" cy="40" r="5" fill={dark ? "#fb923c" : "#ea580c"} opacity="0.65" className="animate-pulse" />
          <circle cx="152" cy="82" r="4" fill={dark ? "#4ade80" : "#15803d"} opacity="0.65" className="animate-pulse" />
          <g className="animate-float">
            <polygon points="208,34 202,20 214,20" fill={dark ? "#60a5fa" : "#4f46e5"} />
            <rect x="201" y="-32" width="14" height="52" rx="4" fill={dark ? "#cbd5e1" : "#475569"} />
            <rect x="201" y="-42" width="14" height="14" rx="4" fill={dark ? "#60a5fa" : "#6366f1"} />
          </g>
        </svg>
        <div>
          <p className="font-hand text-2xl font-bold sm:text-4xl">Setting up your board…</p>
          <p className={`mt-1 max-w-md text-xs sm:text-sm ${dark ? "text-white/65" : "text-ink/60"}`}>
            on <span className={`font-medium ${dark ? "text-white/90" : "text-ink/85"}`}>“{topic}”</span> · {PLAN_STEPS[step]}
          </p>
        </div>
      </div>
    </div>
  );
}
