"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { LessonPlayer, PlayerStatus } from "./player";

/**
 * React and the playhead. Only the board changes on every frame, so only the
 * board subscribes to every frame; everything else subscribes to what it shows
 * (a status, a word, a second) and re-renders when that changes. Rendering the
 * whole lesson screen 60 times a second is what drops frames on slower phones.
 */

const IDLE: PlayerStatus = { state: "idle", duration: 0, readyUntil: 0, rate: 1, muted: false, parkedAt: 0 };
const noopSubscribe = () => () => {};
const idle = () => IDLE;

/** Playback state, speed, mute and so on. Doesn't re-render while only the time moves. */
export function usePlayerStatus(player: LessonPlayer | null): PlayerStatus {
  return useSyncExternalStore(player?.subscribe ?? noopSubscribe, player?.getStatus ?? idle, idle);
}

/** Something worked out from the playhead. Re-renders only when the result changes, so return a primitive. */
export function usePlayhead<T extends string | number | boolean | null>(player: LessonPlayer | null, select: (time: number) => T): T {
  const read = () => select(player ? player.getSnapshot().time : 0);
  return useSyncExternalStore(player?.subscribe ?? noopSubscribe, read, () => select(0));
}

/** Runs the player's clock on every animation frame while it plays, and parks it otherwise to save battery. */
export function usePlayerClock(player: LessonPlayer | null) {
  const running = usePlayerStatus(player).state === "playing";
  useEffect(() => {
    if (!player || !running) return;
    let raf = 0;
    const loop = (frame: number) => {
      player.tick(frame / 1000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [player, running]);
}
