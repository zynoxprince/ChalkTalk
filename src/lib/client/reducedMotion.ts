import { useSyncExternalStore } from "react";

const query = "(prefers-reduced-motion: reduce)";
const subscribe = (changed: () => void) => {
  const mq = window.matchMedia(query);
  mq.addEventListener("change", changed);
  return () => mq.removeEventListener("change", changed);
};

/** Whether the viewer has asked their device for less movement. */
export const useReducedMotion = () => useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
