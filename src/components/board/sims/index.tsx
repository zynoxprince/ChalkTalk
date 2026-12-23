"use client";

import type { AlgoMode, SimMode } from "@/lib/board/sims";
import { SimStage, type Sim, type SimViewProps } from "./kit";
import * as biology from "./biology";
import * as computing from "./computing";
import * as earth from "./earth";
import * as maths from "./maths";
import * as physics from "./physics";
import * as space from "./space";

/** The simulations drawn with the kit, by name. */
const DRAWN: Partial<Record<SimMode | AlgoMode, Sim>> = {
  seasons: space.seasons,
  moon_phases: space.moonPhases,
  eclipse: space.eclipse,
  light_clock: space.lightClock,
  neuron_spike: biology.neuronSpike,
  natural_selection: biology.naturalSelection,
  epidemic: biology.epidemic,
  immune: biology.immune,
  gradient_descent: computing.gradientDescent,
  internet_packets: computing.internetPackets,
  pathfinding: computing.pathfinding,
  merge_sort: computing.mergeSort,
  hash_table: computing.hashTable,
  compound_growth: maths.compoundGrowth,
  fourier: maths.fourier,
  pythagoras: maths.pythagoras,
  bell_curve: maths.bellCurve,
  water_cycle: earth.waterCycle,
  greenhouse: earth.greenhouse,
  engine: physics.engine,
  lens: physics.lens,
  em_wave: physics.emWave,
  projectile: physics.projectile,
  states_of_matter: physics.statesOfMatter,
  pendulum_wave: physics.pendulumWave,
};

export const isDrawn = (mode: SimMode | AlgoMode) => mode in DRAWN;

export function DrawnSim(props: SimViewProps) {
  const draw = DRAWN[props.part.mode];
  return draw ? <SimStage draw={draw} {...props} /> : null;
}
