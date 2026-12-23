import { useSyncExternalStore } from "react";
import { THEME_ORDER, type BoardTheme } from "@/lib/board/themes";

/** A small value kept in the browser between visits. The server, and the first paint, see the fallback. */
function remembered<T>(key: string, fallback: T, parse: (raw: string) => T | undefined, format: (value: T) => string) {
  let value: T | undefined;
  const listeners = new Set<() => void>();
  return {
    fallback: () => fallback,
    get: (): T => {
      if (value === undefined) {
        try {
          const raw = window.localStorage.getItem(key);
          value = (raw === null ? undefined : parse(raw)) ?? fallback;
        } catch {
          value = fallback; // storage blocked, or not what we wrote
        }
      }
      return value;
    },
    set: (next: T) => {
      value = next;
      try {
        window.localStorage.setItem(key, format(next));
      } catch {
        // It still holds for this visit.
      }
      listeners.forEach((fn) => fn());
    },
    subscribe: (fn: () => void) => {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
  };
}

const theme = remembered<BoardTheme>("chalktalk.theme", "paper", (raw) => THEME_ORDER.find((t) => t === raw), String);
export const useTheme = () => useSyncExternalStore(theme.subscribe, theme.get, theme.fallback);
export const setTheme = theme.set;

const NONE: string[] = [];
const recent = remembered<string[]>(
  "chalktalk.recent",
  NONE,
  (raw) => {
    const list: unknown = JSON.parse(raw);
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string").slice(0, 6) : undefined;
  },
  JSON.stringify,
);
export const useRecentTopics = () => useSyncExternalStore(recent.subscribe, recent.get, recent.fallback);
/** Puts a topic at the front of the list. */
export const addRecentTopic = (topic: string) => recent.set([topic, ...recent.get().filter((t) => t.toLowerCase() !== topic.toLowerCase())].slice(0, 6));
