"use client";

import { useEffect, useMemo, useState } from "react";
import type { ExploreOverrides } from "@/lib/board/explore";
import type { Timeline } from "@/lib/board/timeline";
import type { LessonPlayer } from "@/lib/player/player";
import { usePlayhead } from "@/lib/player/usePlayback";
import { Board, type BoardProps } from "./Board";
import { preloadSims } from "./sims";

/** A learner trying out the simulations on a paused board. */
export interface ExploreMode {
  overrides: ExploreOverrides;
  /** The simulations' own clock is running. */
  running: boolean;
  /** Changes whenever exploring starts over, which rewinds that clock. */
  session: number;
}

interface LiveBoardProps extends Omit<BoardProps, "time" | "overlay" | "explore"> {
  player: LessonPlayer;
  /** Show this moment instead of the playhead's. */
  frozenAt?: number | null;
  /** An answer being drawn over the board, with its own playhead. */
  answer?: { timeline: Timeline; player: LessonPlayer } | null;
  explore?: ExploreMode | null;
}

const same = (t: number) => t;

/** Seconds since exploring started, not counting the time it was frozen. */
function useExploreClock(mode: ExploreMode | null | undefined): number {
  const [clock, setClock] = useState({ session: -1, seconds: 0 });
  const running = !!mode?.running;
  const session = mode?.session ?? -1;
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    let raf = requestAnimationFrame(function tick(now) {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      setClock((c) => ({ session, seconds: (c.session === session ? c.seconds : 0) + dt }));
      raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, [running, session]);
  return clock.session === session ? clock.seconds : 0;
}

/**
 * The board following a playhead. This is the only part of the lesson screen
 * that renders every frame.
 */
export function LiveBoard({ player, frozenAt = null, answer, explore, ...board }: LiveBoardProps) {
  const time = usePlayhead(player, (t) => frozenAt ?? t);
  const answerTime = usePlayhead(answer?.player ?? null, same);
  const answerTimeline = answer?.timeline;
  useEffect(() => preloadSims(board.timeline?.scenes ?? []), [board.timeline]);
  useEffect(() => preloadSims(answerTimeline?.scenes ?? []), [answerTimeline]);
  const overlay = useMemo(() => (answerTimeline ? { timeline: answerTimeline, time: answerTime } : null), [answerTimeline, answerTime]);
  const seconds = useExploreClock(explore);
  const overrides = explore?.overrides;
  const live = useMemo(() => (overrides ? { ...overrides, liveOffset: seconds } : undefined), [overrides, seconds]);
  return <Board {...board} time={time} overlay={overlay} explore={live} />;
}
