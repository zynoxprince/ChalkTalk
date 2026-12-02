import type { Action, Scene } from "./schema";

/**
 * A hand-written lesson used by tests and the engine playground. It exercises
 * every element kind without calling any AI service.
 */

const A = (a: Partial<Action> & Pick<Action, "id" | "kind" | "cue">): Action => ({
  text: null,
  items: null,
  icon: null,
  at: null,
  from: null,
  to: null,
  target: null,
  color: null,
  expr: null,
  ...a,
});

export const FIXTURE_SCENES: Scene[] = [
  {
    id: "intro",
    kind: "intro",
    title: "How Photosynthesis Works",
    segments: [
      {
        id: "intro-0",
        sig: "",
        narration: "Every leaf is a tiny food factory. Today we'll see what goes in, what happens inside, and what comes out.",
        actions: [
          A({ id: "factory", kind: "icon", icon: "factory", text: "Leaf = food factory", at: { col: 0, row: 1, w: 3, h: 3 }, cue: "tiny food factory" }),
          A({ id: "agenda", kind: "list", items: ["What goes in", "What happens inside", "What comes out"], at: { col: 5, row: 1, w: 6, h: 3 }, cue: "what goes in" }),
        ],
      },
    ],
  },
  {
    id: "c1",
    kind: "chapter",
    title: "Inputs and outputs",
    segments: [
      {
        id: "c1-0",
        sig: "",
        narration: "Picture a leaf in sunlight. It takes in light from the sun, water from the roots, and carbon dioxide from the air.",
        actions: [
          A({ id: "leaf", kind: "icon", icon: "leaf", text: "Leaf", color: "green", at: { col: 5, row: 2, w: 2, h: 2 }, cue: "Picture a leaf" }),
          A({ id: "sun", kind: "icon", icon: "sun", text: "Light", color: "orange", at: { col: 1, row: 0, w: 2, h: 2 }, cue: "light from the sun" }),
          A({ id: "a1", kind: "arrow", from: "sun", to: "leaf", cue: "light from the sun" }),
          A({ id: "water", kind: "icon", icon: "droplet", text: "Water", color: "blue", at: { col: 1, row: 4, w: 2, h: 2 }, cue: "water from the roots" }),
          A({ id: "a2", kind: "arrow", from: "water", to: "leaf", cue: "water from the roots" }),
          A({ id: "drop", kind: "trace", target: "a2", icon: "droplet", color: "blue", cue: "from the roots" }),
          A({ id: "co2", kind: "box", text: "CO₂", at: { col: 9, row: 0, w: 2, h: 1 }, cue: "carbon dioxide" }),
          A({ id: "a3", kind: "arrow", from: "co2", to: "leaf", cue: "carbon dioxide" }),
        ],
      },
      {
        id: "c1-1",
        sig: "",
        narration: "Out come two things: sugar, the plant's food, and oxygen, which it releases for us to breathe.",
        actions: [
          A({ id: "sugar", kind: "box", text: "Sugar (glucose)", color: "green", at: { col: 9, row: 3, w: 3, h: 1 }, cue: "sugar" }),
          A({ id: "a4", kind: "arrow", from: "leaf", to: "sugar", cue: "sugar" }),
          A({ id: "o2", kind: "box", text: "O₂", color: "green", at: { col: 9, row: 5, w: 2, h: 1 }, cue: "oxygen" }),
          A({ id: "a5", kind: "arrow", from: "leaf", to: "o2", cue: "oxygen" }),
          A({ id: "h1", kind: "highlight", target: "o2", cue: "for us to breathe" }),
          A({ id: "p1", kind: "pulse", target: "sugar", cue: "the plant's food" }),
        ],
      },
    ],
  },
  {
    id: "c2",
    kind: "chapter",
    title: "Inside the chloroplast",
    segments: [
      {
        id: "c2-0",
        sig: "",
        narration: "Inside each leaf cell, chloroplasts run a two-step process. First, light reactions capture energy. Then, the Calvin cycle builds sugar.",
        actions: [
          A({ id: "steps", kind: "flow", items: ["Sunlight", "Light reactions", "Calvin cycle", "Sugar"], at: { col: 0, row: 0, w: 12, h: 2 }, cue: "two-step process", color: "blue" }),
          A({ id: "t1", kind: "trace", target: "steps", cue: "builds sugar" }),
        ],
      },
      {
        id: "c2-1",
        sig: "",
        narration: "A common mistake: plants do not get their food from the soil. The mass comes from carbon dioxide in the air.",
        actions: [
          A({ id: "wrong", kind: "note", text: "Food comes from soil", at: { col: 1, row: 3, w: 4, h: 2 }, cue: "common mistake" }),
          A({ id: "x1", kind: "cross_out", target: "wrong", cue: "do not get their food" }),
          A({ id: "right", kind: "text", text: "Mass comes from CO₂ in the air", color: "green", at: { col: 6, row: 3, w: 6, h: 1 }, cue: "The mass comes from" }),
          A({ id: "ok1", kind: "check", target: "right", cue: "carbon dioxide in the air" }),
          A({ id: "u1", kind: "underline", target: "right", cue: "in the air" }),
        ],
      },
      {
        id: "c2-2",
        sig: "",
        narration: "Light intensity raises the rate quickly at first, then it levels off, as this curve shows.",
        actions: [
          A({ id: "curve", kind: "plot", expr: "1 - exp(-x); 0..5", text: "rate vs light", color: "purple", at: { col: 7, row: 4, w: 5, h: 2 }, cue: "Light intensity" }),
          A({ id: "c1n", kind: "callout", text: "levels off", target: "curve", cue: "levels off" }),
        ],
      },
    ],
  },
  {
    id: "c3",
    kind: "chapter",
    title: "Light makes the difference",
    segments: [
      {
        id: "c3-0",
        sig: "",
        narration: "A leaf captures only about one percent of the sunlight that reaches it, yet that is enough to power almost all life on Earth.",
        actions: [
          A({ id: "share", kind: "number", text: "1%", items: ["of sunlight captured"], color: "orange", at: { col: 0, row: 0, w: 4, h: 2 }, cue: "about one percent" }),
          A({ id: "earth", kind: "icon", icon: "earth", text: "All life", color: "green", at: { col: 0, row: 3, w: 4, h: 3 }, cue: "enough to power" }),
          A({ id: "power", kind: "trace", from: "share", to: "earth", icon: "zap", color: "orange", cue: "all life on Earth" }),
        ],
      },
      {
        id: "c3-1",
        sig: "",
        narration: "Grow three seedlings in shade, by a window and in full sun, and the one in full sun grows fastest.",
        actions: [
          A({ id: "growth", kind: "bars", items: ["Shade: 2 cm", "Window: 5 cm", "Full sun: 9 cm"], color: "green", at: { col: 5, row: 0, w: 7, h: 5 }, cue: "three seedlings" }),
          A({ id: "best", kind: "pulse", target: "growth[2]", cue: "grows fastest" }),
        ],
      },
    ],
  },
  {
    id: "c4",
    kind: "chapter",
    title: "Things in motion",
    segments: [
      {
        id: "c4-0",
        sig: "",
        narration: "Watch the Earth travel around the sun, while a pendulum swings back and forth.",
        actions: [
          A({ id: "earth2", kind: "icon", icon: "earth", text: "Earth", color: "blue", at: { col: 7, row: 2, w: 2, h: 2 }, cue: "Watch the Earth" }),
          A({ id: "sun2", kind: "icon", icon: "sun", text: "Sun", color: "orange", at: { col: 3, row: 1, w: 3, h: 3 }, cue: "around the sun" }),
          A({ id: "year", kind: "orbit", target: "earth2", to: "sun2", cue: "travel around" }),
          A({
            id: "pendulum",
            kind: "sketch",
            items: ["line 25 6 75 6", "line 50 6 50 68", "fill orange circle 50 78 11"],
            text: "Pendulum",
            at: { col: 9, row: 0, w: 3, h: 3 },
            cue: "a pendulum",
          }),
          A({ id: "tick", kind: "swing", target: "pendulum", cue: "swings back and forth" }),
        ],
      },
      {
        id: "c4-1",
        sig: "",
        narration: "Heat makes molecules jiggle faster, and gears keep on turning.",
        actions: [
          A({ id: "gas", kind: "particles", text: "Warm gas", expr: "16 fast", color: "red", at: { col: 9, row: 3, w: 3, h: 3 }, cue: "Heat makes molecules" }),
          A({ id: "gear", kind: "icon", icon: "cog", text: "Gear", color: "purple", at: { col: 0, row: 4, w: 2, h: 2 }, cue: "gears keep" }),
          A({ id: "turn", kind: "spin", target: "gear", cue: "keep on turning" }),
        ],
      },
    ],
  },
  {
    id: "c5",
    kind: "chapter",
    title: "Charts at a glance",
    segments: [
      {
        id: "c5-0",
        sig: "",
        narration: "A fresh leaf is mostly water, with some sugars and a little of everything else.",
        actions: [A({ id: "leafpie", kind: "pie", text: "A fresh leaf", items: ["Water: 80", "Sugars: 15", "Other: 5"], color: "green", at: { col: 0, row: 0, w: 5, h: 3 }, cue: "mostly water" })],
      },
      {
        id: "c5-1",
        sig: "",
        narration: "Plants make their own food, while animals have to eat theirs.",
        actions: [
          A({ id: "vs", kind: "compare", items: ["Plants | Animals", "Make food | Eat food", "Give oxygen | Use oxygen"], color: "blue", at: { col: 6, row: 0, w: 6, h: 3 }, cue: "Plants make their own" }),
        ],
      },
      {
        id: "c5-2",
        sig: "",
        narration: "And through the year, a plant sprouts, grows, drops its leaves and rests.",
        actions: [
          A({ id: "year2", kind: "timeline", items: ["Spring: Sprouts", "Summer: Grows fast", "Autumn: Drops leaves", "Winter: Rests"], color: "green", at: { col: 0, row: 4, w: 12, h: 2 }, cue: "through the year" }),
        ],
      },
    ],
  },
  {
    id: "c6",
    kind: "chapter",
    title: "Waves, gauges and energy",
    segments: [
      {
        id: "c6-0",
        sig: "",
        narration: "Sunlight travels as a fast wave, pushing our solar efficiency meter up to seventy-eight percent, guided by one famous equation.",
        actions: [
          A({ id: "lightwave", kind: "wave", text: "Light wave", expr: "freq=3 fast", color: "orange", at: { col: 0, row: 0, w: 6, h: 2 }, cue: "fast wave" }),
          A({ id: "meter", kind: "gauge", text: "Efficiency", expr: "78%", color: "green", at: { col: 7, row: 0, w: 4, h: 3 }, cue: "seventy-eight percent" }),
          A({ id: "formula", kind: "equation", text: "E = h × f", items: ["Energy = Planck's constant × frequency"], color: "purple", at: { col: 0, row: 3, w: 6, h: 2 }, cue: "famous equation" }),
          A({ id: "focus_eq", kind: "spotlight", target: "formula", color: "purple", cue: "famous equation" }),
        ],
      },
      {
        id: "c6-1",
        sig: "",
        narration: "Photons bounce off mirrors while warm clouds float overhead and living cells breathe with steady rhythm.",
        actions: [
          A({ id: "photon", kind: "sketch", items: ["fill orange star 50 50 32", "dash blue line 10 90 90 90"], text: "Photon", at: { col: 7, row: 3, w: 2, h: 2 }, cue: "Photons bounce" }),
          A({ id: "hop", kind: "bounce", target: "photon", cue: "bounce off" }),
          A({ id: "heart_cell", kind: "icon", icon: "heart", text: "Pulse", color: "red", at: { col: 10, row: 3, w: 2, h: 2 }, cue: "living cells breathe" }),
          A({ id: "beat", kind: "breathe", target: "heart_cell", cue: "breathe with" }),
        ],
      },
    ],
  },
  {
    id: "c7",
    kind: "chapter",
    title: "Ripples in Spacetime",
    segments: [
      {
        id: "c7-0",
        sig: "",
        narration: "Gravity is not instant! Instead, the Sun curves spacetime itself, sending gravitational waves and beams of sunlight racing toward Earth at the exact same speed.",
        actions: [
          A({ id: "myth", kind: "box", text: "Instant gravity?", color: "red", at: { col: 4, row: 0, w: 4, h: 1 }, cue: "not instant" }),
          A({ id: "x_myth", kind: "cross_out", target: "myth", cue: "not instant" }),
          A({ id: "sun3", kind: "icon", icon: "sun", text: "Sun", color: "orange", at: { col: 0, row: 3, w: 3, h: 3 }, cue: "the Sun curves" }),
          A({ id: "earth3", kind: "icon", icon: "earth", text: "Earth", color: "blue", at: { col: 9, row: 3, w: 3, h: 3 }, cue: "toward Earth" }),
          A({ id: "fabric", kind: "field", expr: "spacetime", text: "Spacetime ripples", color: "purple", at: { col: 3, row: 1, w: 6, h: 2 }, cue: "curves spacetime" }),
          A({ id: "gbeam", kind: "beam", from: "sun3", to: "earth3", text: "Gravity wave", expr: "wave fast", color: "purple", cue: "gravitational waves" }),
          A({ id: "lbeam", kind: "stream", from: "sun3", to: "earth3", icon: "zap", text: "Light", expr: "fast", color: "orange", cue: "beams of sunlight" }),
        ],
      },
    ],
  },
  {
    id: "c8",
    kind: "chapter",
    title: "Black Holes, Races & Neural Nets",
    segments: [
      {
        id: "c8-0",
        sig: "",
        narration: "Near a spinning black hole, stray probes spiral inward while light and gravity tie in a cosmic race, and a neural network learns the pattern.",
        actions: [
          A({ id: "bh", kind: "field", text: "Event Horizon", expr: "blackhole", at: { col: 0, row: 0, w: 5, h: 3 }, cue: "spinning black hole", color: "orange" }),
          A({ id: "probe", kind: "icon", icon: "rocket", text: "Probe", at: { col: 5, row: 0, w: 2, h: 2 }, cue: "stray probes", color: "red" }),
          A({ id: "cap", kind: "spiral_in", target: "probe", to: "bh", cue: "spiral inward" }),
          A({ id: "crace", kind: "race", text: "Cosmic Speed Race", items: ["Light: 100", "Gravity: 100", "Sound: 12"], at: { col: 0, row: 3, w: 6, h: 3 }, cue: "cosmic race", color: "orange" }),
          A({ id: "nnet", kind: "network", text: "Deep Network", items: ["Input: 3", "Hidden: 4", "Output: 2"], at: { col: 6, row: 2, w: 6, h: 4 }, cue: "neural network learns", color: "blue" }),
        ],
      },
    ],
  },
  {
    id: "c9",
    kind: "chapter",
    title: "Prisms, Collisions & Living Biology",
    segments: [
      {
        id: "c9-0",
        sig: "",
        narration: "A glass prism splits white light into rainbow waves beside a flowing vector field, while atoms collide near spinning DNA and firing neural synapses.",
        actions: [
          A({ id: "pr", kind: "field", text: "Light Prism", expr: "prism", at: { col: 0, row: 0, w: 6, h: 3 }, cue: "glass prism splits", color: "blue" }),
          A({ id: "vf", kind: "field", text: "Vector Field", expr: "vector_field", at: { col: 6, row: 0, w: 6, h: 3 }, cue: "flowing vector field", color: "purple" }),
          A({ id: "at1", kind: "icon", icon: "atom", text: "Atom", at: { col: 0, row: 3, w: 3, h: 3 }, cue: "while atoms", color: "blue" }),
          A({ id: "dna1", kind: "icon", icon: "dna", text: "DNA", at: { col: 5, row: 3, w: 3, h: 3 }, cue: "spinning DNA", color: "green" }),
          A({ id: "hit", kind: "collide", target: "at1", to: "dna1", cue: "atoms collide" }),
          A({ id: "br1", kind: "icon", icon: "brain", text: "Cortex", at: { col: 9, row: 3, w: 3, h: 3 }, cue: "neural synapses", color: "purple" }),
        ],
      },
    ],
  },
  {
    id: "c10",
    kind: "chapter",
    title: "Machines, Orbits & Spectrums",
    segments: [
      {
        id: "c10-0",
        sig: "",
        narration: "A chloroplast machine turns sunlight and water into sugar, planets orbit in a live solar system, and visible light sits right inside the spectrum.",
        actions: [
          A({ id: "mach", kind: "machine", text: "Chloroplast", items: ["Sunlight", "Water -> Sugar", "Oxygen"], at: { col: 0, row: 0, w: 6, h: 3 }, cue: "chloroplast machine", color: "green" }),
          A({ id: "sol", kind: "solar", text: "Solar System", items: ["Sun", "Mercury", "Earth", "Mars"], expr: "disappear", at: { col: 6, row: 0, w: 6, h: 4 }, cue: "live solar system", color: "orange" }),
          A({ id: "spec", kind: "spectrum", text: "EM Spectrum", items: ["Radio", "Infrared", "Visible", "UV", "X-Ray"], expr: "Visible", at: { col: 0, row: 3, w: 6, h: 3 }, cue: "inside the spectrum", color: "purple" }),
        ],
      },
    ],
  },
  {
    id: "c11",
    kind: "chapter",
    title: "Live Physics, Calculus & Immunity",
    segments: [
      {
        id: "c11-0",
        sig: "",
        narration: "Watch a matrix warp space, antibodies neutralize viruses, waves bunch in the Doppler effect, and a live tangent line glide along a parabola.",
        actions: [
          A({ id: "gw", kind: "sim", text: "Linear Transform", expr: "grid_warp", at: { col: 0, row: 0, w: 4, h: 3 }, cue: "matrix warp space", color: "blue" }),
          A({ id: "im", kind: "sim", text: "Immune Defense", expr: "immune", at: { col: 4, row: 0, w: 4, h: 3 }, cue: "antibodies neutralize", color: "green" }),
          A({ id: "dp", kind: "sim", text: "Doppler Shift", expr: "doppler", at: { col: 8, row: 0, w: 4, h: 3 }, cue: "Doppler effect", color: "orange" }),
          A({ id: "tan", kind: "plot", text: "y = x² (slope)", expr: "x^2; -2..2 tangent", at: { col: 0, row: 3, w: 6, h: 3 }, cue: "live tangent line", color: "blue" }),
          A({ id: "eq4", kind: "equation", text: "E = m × c²", items: ["Color-coded mass-energy law"], at: { col: 6, row: 3, w: 6, h: 3 }, cue: "along a parabola", color: "purple" }),
        ],
      },
    ],
  },
  {
    id: "c12",
    kind: "chapter",
    title: "Transformers, Quantum & DNA",
    segments: [
      {
        id: "c12-0",
        sig: "",
        narration: "Watch self-attention connect tokens in a language model, quantum waves build double-slit fringes, a floating 3D architecture stack pulse with signals, and helicase unzip DNA.",
        actions: [
          A({ id: "att", kind: "algo", text: "Transformer Self-Attention", expr: "attention", items: ["The", "cat", "sat", "on", "mat"], at: { col: 0, row: 0, w: 6, h: 3 }, cue: "self-attention connect tokens", color: "purple" }),
          A({ id: "ds", kind: "sim", text: "Double-Slit Experiment", expr: "double_slit", at: { col: 6, row: 0, w: 6, h: 3 }, cue: "double-slit fringes", color: "blue" }),
          A({ id: "stk", kind: "diagram", text: "3D Layer Stack", expr: "stack", items: ["Application", "AI Model", "Runtime", "Hardware"], at: { col: 0, row: 3, w: 6, h: 3 }, cue: "3D architecture stack", color: "green" }),
          A({ id: "dnaf", kind: "sim", text: "DNA Replication", expr: "dna_replication", at: { col: 6, row: 3, w: 6, h: 3 }, cue: "helicase unzip DNA", color: "orange" }),
        ],
      },
    ],
  },
  {
    id: "c13",
    kind: "chapter",
    title: "Earth, Markets, Sound & Quakes",
    segments: [
      {
        id: "c13-0",
        sig: "",
        narration: "Slice open Earth's glowing concentric layers, shift supply and demand to move market equilibrium, watch sound compress air molecules, and see ocean plates subduct into magma.",
        actions: [
          A({ id: "ecut", kind: "diagram", text: "Earth Layers", expr: "concentric", items: ["Inner Core", "Outer Core", "Mantle", "Crust"], at: { col: 0, row: 0, w: 6, h: 3 }, cue: "concentric layers", color: "orange" }),
          A({ id: "mkt", kind: "sim", text: "Supply & Demand", expr: "supply_demand", at: { col: 6, row: 0, w: 6, h: 3 }, cue: "market equilibrium", color: "green" }),
          A({ id: "snd", kind: "sim", text: "Sound Wave", expr: "sound_longitudinal", at: { col: 0, row: 3, w: 6, h: 3 }, cue: "compress air molecules", color: "blue" }),
          A({ id: "tec", kind: "sim", text: "Plate Tectonics", expr: "tectonics", at: { col: 6, row: 3, w: 6, h: 3 }, cue: "subduct into magma", color: "red" }),
        ],
      },
    ],
  },
  {
    id: "c14",
    kind: "chapter",
    title: "Cells, Atoms, Rockets & Crypto",
    segments: [
      {
        id: "c14-0",
        sig: "",
        narration: "Watch a cell divide in mitosis, quantum electrons leap between shells, a two-stage rocket reach orbit, and public-key encryption scramble secrets safely past spies.",
        actions: [
          A({ id: "mit", kind: "sim", text: "Cell Mitosis", expr: "mitosis", at: { col: 0, row: 0, w: 6, h: 3 }, cue: "cell divide in mitosis", color: "green" }),
          A({ id: "orb", kind: "sim", text: "Quantum Orbitals", expr: "atom_orbitals", at: { col: 6, row: 0, w: 6, h: 3 }, cue: "electrons leap", color: "purple" }),
          A({ id: "rkt", kind: "sim", text: "Rocket Staging", expr: "rocket_staging", at: { col: 0, row: 3, w: 6, h: 3 }, cue: "rocket reach orbit", color: "blue" }),
          A({ id: "enc", kind: "sim", text: "Public-Key Crypto", expr: "encryption", at: { col: 6, row: 3, w: 6, h: 3 }, cue: "scramble secrets", color: "purple" }),
        ],
      },
    ],
  },
  {
    id: "c15",
    kind: "chapter",
    title: "Heart, Climate & Blockchain",
    segments: [
      {
        id: "c15-0",
        sig: "",
        narration: "Feel a four-chamber heart pump blood in sync with an ECG trace, see carbon dioxide trap infrared heat in the greenhouse effect, and watch a tamper cascade break a blockchain ledger.",
        actions: [
          A({ id: "hrt", kind: "sim", text: "Cardiac Pump & ECG", expr: "heart_pump", at: { col: 0, row: 0, w: 6, h: 3 }, cue: "four-chamber heart", color: "red" }),
          A({ id: "gh", kind: "sim", text: "Greenhouse Effect", expr: "greenhouse", at: { col: 6, row: 0, w: 6, h: 3 }, cue: "trap infrared heat", color: "orange" }),
          A({ id: "blk", kind: "sim", text: "Blockchain Ledger", expr: "blockchain", at: { col: 1, row: 3, w: 10, h: 3 }, cue: "break a blockchain", color: "green" }),
        ],
      },
    ],
  },
  {
    id: "recap",
    kind: "recap",
    title: "Recap",
    segments: [
      {
        id: "recap-0",
        sig: "",
        narration: "So: light, water and carbon dioxide go in, the chloroplast does the work, and sugar and oxygen come out. That's the cycle of life on Earth.",
        actions: [
          A({ id: "loop", kind: "cycle", items: ["Light + water + CO₂", "Chloroplast", "Sugar + O₂", "Life on Earth"], at: { col: 2, row: 0, w: 8, h: 6 }, cue: "light, water", color: "green" }),
          A({ id: "ring", kind: "circle_around", target: "Chloroplast", cue: "the chloroplast does the work" }),
        ],
      },
    ],
  },
];
