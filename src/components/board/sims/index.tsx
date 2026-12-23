"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { Part } from "@/lib/board/layout";
import type { AlgoMode, SimMode } from "@/lib/board/sims";
import { SimStage, type Sim, type SimViewProps } from "./kit";

type Mode = SimMode | AlgoMode;

/**
 * Which file draws what. They're loaded in these packs, on demand, so a page
 * only fetches the simulations it shows. A lesson fetches its own ahead of time.
 */
const PACKS: (() => Promise<Partial<Record<Mode, Sim>>>)[] = [];
const WHERE = {} as Record<Mode, number>;
/** `drawn` maps each simulation in the file to the function that draws it. */
function pack<M>(load: () => Promise<M>, drawn: Partial<Record<Mode, (m: M) => Sim>>) {
  for (const mode of Object.keys(drawn) as Mode[]) WHERE[mode] = PACKS.length;
  PACKS.push(async () => {
    const m = await load();
    return Object.fromEntries(Object.entries(drawn).map(([mode, pick]) => [mode, pick(m)]));
  });
}

pack(() => import("./algorithms"), {
  pathfinding: (m) => m.pathfinding,
  merge_sort: (m) => m.mergeSort,
  hash_table: (m) => m.hashTable,
  search: (m) => m.binarySearch,
  queue: (m) => m.queueLine,
  stack: (m) => m.stackPile,
  tree: (m) => m.treeWalk,
  sort: (m) => m.bubbleSort,
});
pack(() => import("./computing"), {
  gradient_descent: (m) => m.gradientDescent,
  internet_packets: (m) => m.internetPackets,
  attention: (m) => m.attention,
  encryption: (m) => m.encryption,
  blockchain: (m) => m.blockchain,
  neural_backprop: (m) => m.backprop,
});
pack(() => import("./heart"), { heart_pump: (m) => m.heart });
pack(() => import("./cells"), {
  mitosis: (m) => m.mitosis,
  dna_replication: (m) => m.dnaReplication,
  photosynthesis: (m) => m.photosynthesis,
  ecosystem: (m) => m.ecosystem,
});
pack(() => import("./biology"), {
  neuron_spike: (m) => m.neuronSpike,
  natural_selection: (m) => m.naturalSelection,
  epidemic: (m) => m.epidemic,
  immune: (m) => m.immune,
});
pack(() => import("./earth"), {
  water_cycle: (m) => m.waterCycle,
  greenhouse: (m) => m.greenhouse,
  tectonics: (m) => m.tectonics,
  sun_angle: (m) => m.sunAngle,
});
pack(() => import("./space"), {
  seasons: (m) => m.seasons,
  moon_phases: (m) => m.moonPhases,
  eclipse: (m) => m.eclipse,
  light_clock: (m) => m.lightClock,
  rocket_staging: (m) => m.rocketStaging,
  blackhole_lensing: (m) => m.lensing,
  gravity_well: (m) => m.gravityWell,
});
pack(() => import("./physics"), {
  engine: (m) => m.engine,
  lens: (m) => m.lens,
  em_wave: (m) => m.emWave,
  projectile: (m) => m.projectile,
  states_of_matter: (m) => m.statesOfMatter,
  pendulum_wave: (m) => m.pendulumWave,
});
pack(() => import("./waves"), {
  sound_longitudinal: (m) => m.soundWaves,
  double_slit: (m) => m.doubleSlit,
  doppler: (m) => m.doppler,
});
pack(() => import("./matter"), {
  circuit: (m) => m.circuit,
  chain_reaction: (m) => m.chainReaction,
  fluid: (m) => m.fluidFlow,
  diffusion: (m) => m.diffusion,
  atom_orbitals: (m) => m.atomOrbitals,
});
pack(() => import("./maths"), {
  compound_growth: (m) => m.compoundGrowth,
  fourier: (m) => m.fourier,
  pythagoras: (m) => m.pythagoras,
  bell_curve: (m) => m.bellCurve,
  supply_demand: (m) => m.supplyDemand,
  grid_warp: (m) => m.gridWarp,
});

const ready = new Map<Mode, Sim>();
const asked = new Map<number, Promise<void>>();
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

/** Fetches a simulation's pack, once. If that fails (offline), the next one to ask tries again. */
export function loadSim(mode: Mode): Promise<void> {
  const i = WHERE[mode];
  let loading = asked.get(i);
  if (!loading) {
    loading = PACKS[i]().then(
      (sims) => {
        for (const [name, draw] of Object.entries(sims)) ready.set(name as Mode, draw);
        listeners.forEach((fn) => fn());
      },
      () => void asked.delete(i),
    );
    asked.set(i, loading);
  }
  return loading;
}

/** Everything these boards will need, before they need it. */
export function preloadSims(scenes: readonly { elements: readonly { parts: readonly Part[] }[] }[]): void {
  for (const scene of scenes) for (const el of scene.elements) for (const part of el.parts) if (part.type === "sim" || part.type === "algo") void loadSim(part.mode);
}

/** How to draw one, once its pack is here. */
export const drawingOf = (mode: Mode): Sim | undefined => ready.get(mode);

const empty: Sim = () => null;

/** A live simulation or algorithm. Until its pack arrives there's just the frame. */
export function LiveSim(props: SimViewProps) {
  const { mode } = props.part;
  const draw = useSyncExternalStore(subscribe, () => drawingOf(mode) ?? empty, () => empty);
  useEffect(() => void loadSim(mode), [mode]);
  return <SimStage draw={draw} {...props} />;
}
