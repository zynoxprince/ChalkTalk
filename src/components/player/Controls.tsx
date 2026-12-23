"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { PLAYBACK_RATES, type LessonPlayer, type PlayerState } from "@/lib/player/player";
import { usePlayhead } from "@/lib/player/usePlayback";
import type { BoardTheme } from "@/lib/board/themes";
import { Icon } from "@/components/ui/Icon";

export interface Chapter {
  title: string;
  start: number;
  pending?: boolean;
}

export const fmt = (s: number) => {
  const v = Math.max(0, Math.floor(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
};

interface ControlsProps {
  /** Whose playhead to follow. */
  player: LessonPlayer;
  state: PlayerState;
  duration: number;
  readyUntil: number;
  complete: boolean;
  chapters: Chapter[];
  captions: boolean;
  sfx?: boolean;
  rate?: number;
  muted?: boolean;
  theme?: BoardTheme;
  fullscreen?: boolean;
  /** Dark glass styling when floating inside fullscreen theater mode. */
  darkSurface?: boolean;
  onToggle: () => void;
  onRestart: () => void;
  onSeek: (t: number) => void;
  onCaptions: () => void;
  onToggleSfx?: () => void;
  onCycleRate?: () => void;
  onToggleMute?: () => void;
  onCycleTheme?: () => void;
  onToggleFullscreen?: () => void;
  onAsk?: () => void;
  askLabel?: string;
  disabled?: boolean;
}

export function nextRate(current: number): number {
  const idx = PLAYBACK_RATES.findIndex((r) => Math.abs(r - current) < 0.01);
  return PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
}

export function Controls({
  player,
  state,
  duration,
  readyUntil,
  complete,
  chapters,
  captions,
  sfx = true,
  rate = 1,
  muted = false,
  theme = "paper",
  fullscreen = false,
  darkSurface = false,
  onToggle,
  onRestart,
  onSeek,
  onCaptions,
  onToggleSfx,
  onCycleRate,
  onToggleMute,
  onCycleTheme,
  onToggleFullscreen,
  onAsk,
  askLabel = "Raise hand",
  disabled,
}: ControlsProps) {
  const playing = state === "playing" || state === "buffering";
  const seconds = usePlayhead(player, Math.floor);
  const btnTone = darkSurface
    ? "text-white/80 hover:bg-white/15 hover:text-white"
    : "text-ink/70 hover:bg-black/5 hover:text-ink";
  const activeTone = darkSurface
    ? "bg-white/20 text-white"
    : "bg-accent-soft text-accent";
  const mutedText = darkSurface ? "text-white/75" : "text-ink/60";

  return (
    <div className="flex flex-col gap-1">
      {/* Row 1: Full-width chaptered seek bar — huge thumb-friendly scrub area on phones AND desktop! */}
      <SeekBar
        player={player}
        duration={duration}
        readyUntil={readyUntil}
        complete={complete}
        chapters={chapters}
        darkSurface={darkSurface}
        onSeek={onSeek}
        disabled={disabled}
      />

      {/* Row 2: Crisp transport & video controls — budgeted to fit cleanly even on 360px phones */}
      <div className="flex min-w-0 items-center justify-between gap-1 sm:gap-2">
        <div className="flex min-w-0 items-center gap-0.5 sm:gap-1.5">
          <button
            type="button"
            onClick={onToggle}
            disabled={disabled}
            aria-label={playing ? "Pause (Space)" : state === "ended" ? "Replay (Space)" : "Play (Space)"}
            className={`grid size-9 shrink-0 place-items-center rounded-full shadow-sm transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-40 sm:size-10 ${
              darkSurface ? "bg-white text-ink hover:bg-white/90" : "bg-ink text-white hover:bg-black"
            }`}
          >
            {state === "buffering" ? (
              <Icon name="loader" className="size-4 animate-spin sm:size-5" />
            ) : playing ? (
              <Icon name="pause" className="size-4 sm:size-5" />
            ) : state === "ended" ? (
              <Icon name="restart" className="size-4 sm:size-5" />
            ) : (
              <Icon name="play" className="size-4 translate-x-px sm:size-5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSeek(Math.max(0, player.time() - 5))}
            disabled={disabled}
            aria-label="Rewind 5 seconds (Left arrow)"
            title="Back 5s (←)"
            className={`grid h-8 w-7 shrink-0 place-items-center rounded-full text-[11px] font-bold transition active:scale-95 disabled:opacity-40 max-[380px]:w-6 max-[380px]:text-[10px] sm:size-9 ${btnTone}`}
          >
            <span className="font-mono tracking-tighter">-5</span>
          </button>

          <button
            type="button"
            onClick={() => onSeek(Math.min(duration, player.time() + 5))}
            disabled={disabled}
            aria-label="Skip forward 5 seconds (Right arrow)"
            title="Forward 5s (→)"
            className={`grid h-8 w-7 shrink-0 place-items-center rounded-full text-[11px] font-bold transition active:scale-95 disabled:opacity-40 max-[380px]:w-6 max-[380px]:text-[10px] sm:size-9 ${btnTone}`}
          >
            <span className="font-mono tracking-tighter">+5</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            disabled={disabled}
            aria-label="Restart from the beginning (R)"
            title="Restart (R)"
            className={`hidden size-9 shrink-0 place-items-center rounded-full transition active:scale-95 disabled:opacity-40 sm:grid ${btnTone}`}
          >
            <Icon name="restart" className="size-[17px]" />
          </button>

          <span className={`ml-0.5 shrink-0 whitespace-nowrap font-mono text-[11px] tabular-nums max-[380px]:text-[10px] sm:ml-1 sm:text-xs ${mutedText}`}>
            {fmt(seconds)}
            <span className="opacity-45 sm:mx-1">/</span>
            {complete ? fmt(duration) : `~${fmt(duration)}`}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
          {onCycleRate && (
            <button
              type="button"
              onClick={onCycleRate}
              disabled={disabled}
              aria-label={`Playback speed ${rate}x. Click to change`}
              title="Playback speed (< / >)"
              className={`flex h-8 shrink-0 items-center justify-center rounded-full px-1.5 font-mono text-[11px] font-semibold tabular-nums transition active:scale-95 disabled:opacity-40 max-[380px]:px-1 max-[380px]:text-[10px] sm:h-9 sm:px-2.5 sm:text-xs ${
                rate !== 1 ? activeTone : btnTone
              }`}
            >
              {rate}×
            </button>
          )}

          {onToggleMute && (
            <button
              type="button"
              onClick={onToggleMute}
              aria-pressed={muted}
              aria-label={muted ? "Unmute (M)" : "Mute (M)"}
              title={muted ? "Unmute (M)" : "Mute (M)"}
              className={`grid size-8 shrink-0 place-items-center rounded-full transition active:scale-95 max-[380px]:size-7 sm:size-9 ${muted ? activeTone : btnTone}`}
            >
              <Icon name={muted ? "mute" : "volume"} className="size-[16px] sm:size-[17px]" />
            </button>
          )}

          {onToggleSfx && (
            <button
              type="button"
              onClick={onToggleSfx}
              aria-pressed={sfx}
              aria-label={sfx ? "Disable motion sound effects (S)" : "Enable motion sound effects (S)"}
              title={sfx ? "Motion SFX on (S)" : "Motion SFX off (S)"}
              className={`hidden size-9 shrink-0 place-items-center rounded-full transition active:scale-95 sm:grid ${sfx ? activeTone : btnTone}`}
            >
              <Icon name="sfx" className="size-[16px]" />
            </button>
          )}

          <button
            type="button"
            onClick={onCaptions}
            aria-pressed={captions}
            aria-label={captions ? "Hide captions (C)" : "Show captions (C)"}
            title="Captions (C)"
            className={`grid size-8 shrink-0 place-items-center rounded-full transition active:scale-95 max-[380px]:size-7 sm:size-9 ${captions ? activeTone : btnTone}`}
          >
            <Icon name={captions ? "captions" : "captionsOff"} className="size-[16px] sm:size-[17px]" />
          </button>

          {onCycleTheme && (
            <button
              type="button"
              onClick={onCycleTheme}
              aria-label={`Board theme: ${theme}. Click to switch`}
              title={`Board theme: ${theme} (T)`}
              className={`hidden size-9 shrink-0 place-items-center rounded-full transition active:scale-95 sm:grid ${btnTone}`}
            >
              <Icon name={theme === "paper" ? "sun" : theme === "chalkboard" ? "palette" : "moon"} className="size-[17px]" />
            </button>
          )}

          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-label={fullscreen ? "Exit fullscreen (F)" : "Fullscreen board (F)"}
              title={fullscreen ? "Exit fullscreen (F)" : "Fullscreen (F)"}
              className={`grid size-8 shrink-0 place-items-center rounded-full transition active:scale-95 max-[380px]:size-7 sm:size-9 ${btnTone}`}
            >
              <Icon name={fullscreen ? "minimize" : "maximize"} className="size-[15px] sm:size-[16px]" />
            </button>
          )}

          {onAsk && (
            <button
              type="button"
              onClick={onAsk}
              aria-label={`${askLabel}: pause and ask a question (/)`}
              className="ml-0.5 flex size-8 shrink-0 items-center justify-center gap-1.5 rounded-full bg-marker text-xs font-semibold text-ink shadow-sm transition hover:bg-amber-300 active:scale-95 focus-visible:outline-2 focus-visible:outline-accent sm:ml-1 sm:h-9 sm:w-auto sm:px-3.5 sm:text-sm"
              title="Pause and ask a question (/)"
            >
              <Icon name="hand" className="size-4" />
              <span className="hidden sm:inline">{askLabel}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function SeekBar({
  player,
  duration,
  readyUntil,
  complete,
  chapters,
  darkSurface,
  onSeek,
  disabled,
}: {
  player: LessonPlayer;
  duration: number;
  readyUntil: number;
  complete: boolean;
  chapters: Chapter[];
  darkSurface?: boolean;
  onSeek: (t: number) => void;
  disabled?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const played = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const pct = (v: number) => (duration > 0 ? Math.min(100, Math.max(0, (v / duration) * 100)) : 0);
  const time = usePlayhead(player, Math.round);

  // The playhead moves every frame, so it's moved directly, with transforms: no React work and no page layout.
  useLayoutEffect(() => {
    const paint = () => {
      const f = duration > 0 ? Math.min(1, Math.max(0, player.getSnapshot().time / duration)) : 0;
      if (played.current) played.current.style.transform = `scaleX(${f.toFixed(5)})`;
      if (knob.current) knob.current.style.transform = `translateX(${(f * 100).toFixed(3)}%)`;
    };
    paint();
    return player.subscribe(paint);
  }, [player, duration]);

  const timeAt = useCallback(
    (clientX: number) => {
      const r = ref.current?.getBoundingClientRect();
      if (!r || duration <= 0) return 0;
      return Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * duration;
    },
    [duration],
  );

  const chapterAt = (t: number) => {
    let c: Chapter | undefined;
    for (const ch of chapters) if (ch.start <= t + 0.01) c = ch;
    return c;
  };
  const current = chapterAt(time);
  const hoverChapter = hover !== null ? chapterAt(hover) : undefined;
  // Keep hover/scrub tooltip inside viewport edges so it never clips on narrow phones.
  const tooltipLeft = hover !== null ? Math.min(86, Math.max(14, pct(hover))) : 50;

  return (
    <div className="relative flex h-7 min-w-0 items-center sm:h-6">
      <div
        ref={ref}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label="Seek"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={time}
        aria-valuetext={`${fmt(time)} of ${fmt(duration)}${current ? `, ${current.title}` : ""}`}
        aria-disabled={disabled}
        className="group relative h-8 w-full cursor-pointer touch-none select-none outline-none"
        onPointerDown={(e) => {
          if (disabled) return;
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
          setDragging(true);
          const next = timeAt(e.clientX);
          setHover(next);
          onSeek(next);
        }}
        onPointerMove={(e) => {
          const next = timeAt(e.clientX);
          setHover(next);
          if (dragging) onSeek(next);
        }}
        onPointerUp={() => {
          setDragging(false);
          setHover(null);
        }}
        onPointerCancel={() => {
          setDragging(false);
          setHover(null);
        }}
        onPointerLeave={() => {
          if (!dragging) setHover(null);
        }}
        onKeyDown={(e) => {
          if (disabled) return;
          const step = e.shiftKey ? 15 : 5;
          if (e.key === "ArrowRight") onSeek(player.time() + step);
          else if (e.key === "ArrowLeft") onSeek(player.time() - step);
          else if (e.key === "Home") onSeek(0);
          else if (e.key === "End") onSeek(duration);
          else return;
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <div
          className={`absolute inset-x-0 top-1/2 -translate-y-1/2 overflow-hidden rounded-full transition-all ${
            dragging ? "h-2.5" : "h-1.5 group-hover:h-2 group-focus-visible:h-2"
          } ${darkSurface ? "bg-white/20" : "bg-black/10"}`}
        >
          <div
            className={`absolute inset-0 origin-left transition-transform duration-500 ease-out ${darkSurface ? "bg-white/30" : "bg-black/15"}`}
            style={{ transform: `scaleX(${pct(complete ? duration : readyUntil) / 100})` }}
          />
          <div ref={played} className="absolute inset-0 origin-left bg-accent will-change-transform" />
          {chapters.slice(1).map((c, i) => (
            <div key={i} className={`absolute inset-y-0 w-[3px] -translate-x-1/2 ${c.pending ? "bg-white/50" : darkSurface ? "bg-black/60" : "bg-paper"}`} style={{ left: `${pct(c.start)}%` }} />
          ))}
        </div>
        {/* As wide as the bar, so sliding it by a percentage of itself puts the knob at that point of the bar. */}
        <div ref={knob} className="pointer-events-none absolute inset-0 will-change-transform">
          <div
            className={`absolute left-0 top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent shadow ring-2 ring-white transition-transform ${
              dragging ? "scale-[1.4]" : "group-hover:scale-125 group-focus-visible:scale-125"
            }`}
          />
        </div>
      </div>
      {hover !== null && duration > 0 && (
        <div
          className="pointer-events-none absolute bottom-full mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1 text-xs font-medium text-white shadow-lg"
          style={{ left: `${tooltipLeft}%` }}
        >
          <span className="font-mono">{fmt(hover)}</span>
          {hoverChapter ? <span className="opacity-85"> · {hoverChapter.title}</span> : null}
          {!complete && hover > readyUntil ? <span className="text-amber-300"> · preparing…</span> : null}
        </div>
      )}
    </div>
  );
}
