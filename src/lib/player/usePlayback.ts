"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { LessonPlayer, PlayerSnapshot } from "./player";

const IDLE: PlayerSnapshot = { state: "idle", time: 0, duration: 0, readyUntil: 0, rate: 1, muted: false };
const noopSubscribe = () => () => {};
const idle = () => IDLE;

/**
 * Re-renders on every animation frame while the lesson plays, and parks the
 * RAF loop while idle, paused, buffering, or ended to save mobile battery.
 */
export function usePlayback(player: LessonPlayer | null): PlayerSnapshot {
  const snap = useSyncExternalStore(player?.subscribe ?? noopSubscribe, player?.getSnapshot ?? idle, idle);
  const running = snap.state === "playing";
  useEffect(() => {
    if (!player || !running) return;
    let raf = 0;
    const loop = () => {
      player.tick();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [player, running]);
  return snap;
}
