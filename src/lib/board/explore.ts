import type { BoardElement, Part } from "./layout";
import { simInfo } from "./sims";

export interface ExploreOverrides {
  /** Multiplier for simulation/animation playback speed (default 1.0, range 0.25..3.0). */
  speedMul: number;
  /** Frequency multiplier for waves & ripples (default 1.0, range 0.5..2.5). */
  freqMul: number;
  /** Manual scrub value in [0, 1] for curve cursor, spectrum beacon, or morph sims (null = auto). */
  scrub: number | null;
  /** Manual trigger for solar star-vanish shockwave drama. */
  vanishNow: boolean;
  /** Extra live seconds elapsed while user plays with simulations during pause. */
  liveOffset: number;
}

export const DEFAULT_EXPLORE: ExploreOverrides = {
  speedMul: 1,
  freqMul: 1,
  scrub: null,
  vanishNow: false,
  liveOffset: 0,
};

export interface ExploreCapabilities {
  /** True when the current frame has any live simulation, wave, orbit, algo, or dynamic diagram. */
  available: boolean;
  /** Friendly short label for the hero interactive widget on screen. */
  label: string;
  /** Show frequency slider (waves / ripples / interference). */
  hasFrequency: boolean;
  /** Show direct scrub slider (curve cursor / spectrum beacon / transform progress). */
  scrubLabel: string | null;
  /** Show "Vanish Star" trigger for solar systems. */
  hasSolarVanish: boolean;
}

export const NO_EXPLORE: ExploreCapabilities = { available: false, label: "", hasFrequency: false, scrubLabel: null, hasSolarVanish: false };

/** Inspects visible elements on the current board to expose Bret-Victor style live controls. */
export function detectExploreCapabilities(elements: BoardElement[]): ExploreCapabilities {
  let available = false;
  let label = "Live Simulation";
  let hasFrequency = false;
  let scrubLabel: string | null = null;
  let hasSolarVanish = false;

  for (const el of elements) {
    for (const part of el.parts) {
      if (part.type === "sim" || part.type === "algo") {
        const sim = simInfo(part.mode);
        available = true;
        label = sim?.label ?? "Live Simulation";
        if (sim?.scrub) scrubLabel = sim.scrub;
        if (sim?.frequency) hasFrequency = true;
      } else if (part.type === "wave") {
        available = true;
        label = part.standing ? "Standing Wave" : "Live Wave";
        hasFrequency = true;
      } else if (part.type === "solar") {
        available = true;
        label = "Orbital System";
        hasSolarVanish = true;
      } else if (part.type === "spectrum") {
        available = true;
        label = "Spectrum Explorer";
        if (!scrubLabel) scrubLabel = "Position";
      } else if (part.type === "tracer") {
        available = true;
        label = part.mode === "tangent" ? "Live Tangent" : part.mode === "area" ? "Integral Area" : "Curve Explorer";
        if (!scrubLabel) scrubLabel = "Curve x";
      } else if (part.type === "diagram") {
        available = true;
        label = part.mode === "stack" ? "3D Layer Stack" : "Cutaway Layers";
      } else if (part.type === "field") {
        available = true;
        label = "Physical Field";
        if (part.mode === "ripples" || part.mode === "interference") hasFrequency = true;
      } else if (part.type === "network") {
        available = true;
        label = "Neural Network";
      } else if (part.type === "machine") {
        available = true;
        label = part.title || "Process Machine";
      } else if (part.type === "race") {
        available = true;
        label = "Speed Race";
      } else if (part.type === "particles") {
        available = true;
        if (label === "Live Simulation") label = "Particle Motion";
      } else if (part.type === "stream" || part.type === "beam") {
        available = true;
        if (label === "Live Simulation") label = part.type === "beam" ? "Energy Beam" : "Live Stream";
      } else if (part.type === "icon" && el.iconName) {
        available = true;
        if (label === "Live Simulation") label = "Living Visual";
      }
    }
  }

  return { available, label, hasFrequency, scrubLabel, hasSolarVanish };
}

/** Computes effective simulation time given base `since` and optional live explore overrides. */
export function effectiveSimTime(since: number, still: boolean, explore?: ExploreOverrides): number {
  if (still) return 0.5;
  if (!explore) return since;
  return (since + explore.liveOffset) * explore.speedMul;
}

export function isInteractivePart(part: Part): boolean {
  return (
    part.type === "sim" ||
    part.type === "wave" ||
    part.type === "solar" ||
    part.type === "spectrum" ||
    part.type === "tracer" ||
    part.type === "algo" ||
    part.type === "diagram" ||
    part.type === "field" ||
    part.type === "network" ||
    part.type === "machine" ||
    part.type === "race" ||
    part.type === "particles"
  );
}
