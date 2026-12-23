import type { Color } from "@/lib/lesson/schema";

/**
 * Every live simulation and algorithm the tutor can put on a board, described in
 * one place. The layout engine finds the one a lesson asks for, the prompt
 * lists them for the model, Explore mode takes its sliders from here and the
 * Sim Lab its catalogue. To add one, describe it here and draw it in
 * components/board/sims.
 */

export type SimCategory = "AI & CS" | "Physics" | "Space" | "Biology" | "Earth" | "Maths & Money";
export const SIM_CATEGORIES: SimCategory[] = ["AI & CS", "Physics", "Space", "Biology", "Earth", "Maths & Money"];

export interface SimInfo {
  id: string;
  label: string;
  category: SimCategory;
  color: Color;
  /** What it shows, for the tutor (one short line). */
  about: string;
  /** Words in a request or a caption that mean this one. */
  match: RegExp;
  /** What its items are, if it takes any: what an algorithm works on, or a simulation's settings. */
  items?: string;
  /** What the learner can change by hand in Explore mode. */
  scrub?: string;
  /** It has waves whose frequency can be changed. */
  frequency?: boolean;
  /** The Sim Lab's heading, and the lesson it leads to. */
  title: string;
  topic: string;
}

const define = <const T extends readonly SimInfo[]>(list: T) => list;

/**
 * Order matters where words overlap: the first match wins, so the more specific
 * simulation comes first ("gradient descent" before backpropagation's "gradient").
 */
export const SIMS = define([
  // Biology
  { id: "heart_pump", label: "Heart & ECG", category: "Biology", color: "red", about: "four-chamber beating heart pumping blood through lungs and body, with a live ECG", match: /heart[\s_-]*pump|cardiac|ventricle|atrium|circulat|blood[\s_-]*flow|heartbeat|ecg/, frequency: true, title: "Four-Chamber Heart & ECG", topic: "How does the human heart pump blood?" },
  { id: "neuron_spike", label: "Nerve Signal", category: "Biology", color: "orange", about: "an electrical spike racing down a nerve cell: sodium rushes in, potassium flows out, with the voltage trace", match: /action[\s_-]*potential|neuron[\s_-]*(?:spike|fir|signal)|nerve[\s_-]*(?:impulse|signal|cell)|axon|synap/, scrub: "Moment", title: "A Nerve Signal on Its Way", topic: "How do nerve cells send signals?" },
  { id: "natural_selection", label: "Natural Selection", category: "Biology", color: "green", about: "beetles on dark bark: birds eat the ones that stand out, and over generations the population turns dark", match: /natural[\s_-]*selection|evolution|evolv|survival[\s_-]*of|adaptation|camouflage/, scrub: "Generation", title: "Natural Selection, Generation by Generation", topic: "How does natural selection work?" },
  { id: "epidemic", label: "Epidemic", category: "Biology", color: "red", about: "people moving about pass on an infection while the infected curve rises and falls; keeping apart flattens it", match: /epidemic|pandemic|outbreak|contagio|infection[\s_-]*(?:curve|spread|rate)|flatten|herd[\s_-]*immunity/, scrub: "Keeping apart", title: "How an Epidemic Spreads", topic: "Why do epidemics grow so fast and then stop?" },
  // Earth
  { id: "greenhouse", label: "Greenhouse Effect", category: "Earth", color: "orange", about: "sunlight warms the ground while carbon dioxide traps and sends back infrared heat", match: /greenhouse|global[\s_-]*warm|climate[\s_-]*change|co2[\s_-]*trap|carbon[\s_-]*blanket|infrared[\s_-]*trap/, scrub: "CO₂ Level", title: "The Greenhouse Effect", topic: "How does the greenhouse effect warm Earth?" },
  { id: "water_cycle", label: "Water Cycle", category: "Earth", color: "blue", about: "the sea evaporates, clouds form and drift, rain falls on mountains and rivers run back", match: /water[\s_-]*cycle|evaporat|condensation|precipitation|hydrolog|rainfall/, scrub: "Sunshine", title: "The Water Cycle", topic: "How does the water cycle work?" },
  { id: "sun_angle", label: "Slanted Sunlight", category: "Earth", color: "orange", about: "the same sunbeam lands on a small patch when the sun is high and is smeared over much more ground when it's low, so summer is hot and winter cold", match: /sun\w*[\s_-]*angle|slant\w*[\s_-]*(?:sun|light|ray)|direct[\s_-]*(?:sun|ray)|(?:why|how|cold|warm|hot).{0,40}(?:equator|poles?\b)/, scrub: "Height of the sun", title: "Why a Low Sun Is a Cold Sun", topic: "Why is it colder at the poles than at the equator?" },
  // Space
  { id: "seasons", label: "Seasons", category: "Space", color: "orange", about: "the tilted Earth travels round the sun; shows the season in both halves of the world, how steeply sunlight lands and the length of the day", items: "a starting month such as [\"January\"]; a year takes 20 seconds", match: /season|axial[\s_-]*tilt|earth'?s?[\s_-]*tilt|solstice|equinox/, scrub: "Time of year", title: "Why We Have Seasons", topic: "Why do we have seasons?" },
  { id: "moon_phases", label: "Moon Phases", category: "Space", color: "purple", about: "the moon circles Earth, half lit by the sun, next to how it looks from the ground", match: /moon[\s_-]*phase|phases?[\s_-]*of[\s_-]*the[\s_-]*moon|lunar[\s_-]*(?:phase|cycle|month)|moon.{0,20}(?:shape|look|chang|month)|crescent|gibbous/, scrub: "Day of the month", title: "The Phases of the Moon", topic: "Why does the moon change shape?" },
  { id: "eclipse", label: "Solar Eclipse", category: "Space", color: "purple", about: "the moon's shadow sweeps over Earth, with the view of the sun being covered", match: /eclipse|umbra/, scrub: "Moon's position", title: "A Solar Eclipse", topic: "How do solar eclipses happen?" },
  { id: "light_clock", label: "Light Clock", category: "Space", color: "purple", about: "a clock made of bouncing light, at rest and flying past: the moving one ticks slower (time dilation)", match: /time[\s_-]*(?:dilat|slow)|(?:slow|dilat)\w*[\s_-]*time|light[\s_-]*clock|special[\s_-]*relativ|twin[\s_-]*paradox/, scrub: "Speed", title: "Moving Clocks Run Slow", topic: "Why does time slow down when you move fast?" },
  // Computing
  { id: "blockchain", label: "Blockchain Ledger", category: "AI & CS", color: "green", about: "hash-linked blocks: changing one breaks every link after it", match: /blockchain|ledger|merkle|bitcoin|ethereum|hash[\s_-]*chain|decentraliz|tamper/, scrub: "Change block 2", title: "A Tamper-Evident Blockchain", topic: "How does blockchain work?" },
  { id: "internet_packets", label: "Internet Packets", category: "AI & CS", color: "blue", about: "a message is split into numbered packets that take different routes and are put back together", match: /packet|router|routing|internet|tcp|network[\s_-]*traffic/, scrub: "Cut a cable", title: "How a Message Crosses the Internet", topic: "How does the internet send a message?" },
  { id: "gradient_descent", label: "Gradient Descent", category: "AI & CS", color: "blue", about: "a ball steps downhill on a loss curve while the loss falls; too big a step overshoots", items: "null to compare three step sizes, or [\"just right\"]", match: /gradient[\s_-]*descent|loss[\s_-]*(?:landscape|curve|surface)|learning[\s_-]*rate|optimi[sz]/, scrub: "Step size", title: "Gradient Descent", topic: "How does gradient descent train a neural network?" },
  // Biology, Physics and Space (the original set)
  { id: "mitosis", label: "Cell Division", category: "Biology", color: "green", about: "chromosomes line up, pull apart, and one cell becomes two", match: /mitosis|cell[\s_-]*divi|cytokinesis|chromosome|anaphase|metaphase/, scrub: "Cell Cycle", title: "Cell Division (Mitosis)", topic: "How do cells divide in mitosis?" },
  { id: "atom_orbitals", label: "Electron Jumps", category: "Physics", color: "purple", about: "electrons jump between shells, taking in and giving off photons", match: /orbital|bohr|electrons?[\s_-]*(?:orbit|jump)|structure of (?:an? |the )?atom|energy[\s_-]*level|photon[\s_-]*jump|electron[\s_-]*shell|atom[\s_-]*orbit/, scrub: "Jump Phase", title: "Electrons Jumping Between Shells", topic: "How do electrons orbit atoms?" },
  { id: "rocket_staging", label: "Rocket Staging", category: "Space", color: "blue", about: "lift-off, boosters and first stage dropping away, and a satellite reaching orbit, with height and speed", match: /rocket|stag(?:e|ing)|launch[\s_-]*orbit|booster|escape[\s_-]*veloc/, scrub: "Altitude", title: "A Rocket to Orbit", topic: "How do rockets reach orbit?" },
  { id: "encryption", label: "End-to-End Encryption", category: "AI & CS", color: "purple", about: "Ben hands out open padlocks (public key), Ann locks her message, an eavesdropper sees nonsense, only Ben's private key opens it", match: /encrypt|crypt|cipher|public[\s_-]*key|private[\s_-]*key|https|tls|rsa|aes/, scrub: "Progress", title: "Public-Key Encryption", topic: "How does encryption protect messages?" },
  { id: "dna_replication", label: "DNA Replication", category: "Biology", color: "green", about: "the double helix unzips and each half is completed into a new copy", match: /dna|replicat|helicase|unzip|strand/, scrub: "Unzip", title: "DNA Copies Itself", topic: "How does DNA replicate?" },
  { id: "blackhole_lensing", label: "Gravitational Lensing", category: "Space", color: "orange", about: "real light paths bending round a black hole, and a star behind it smeared into a ring", match: /lensing|einstein|bend\w*\s*(?:star)?light/, scrub: "Mass", title: "A Black Hole Bends Light", topic: "How do black holes bend light?" },
  { id: "lens", label: "Lens & Image", category: "Physics", color: "blue", about: "rays from an object pass through a convex lens and meet to form an image", match: /\blens(?:es)?\b|convex|focal|focus(?:ing)?[\s_-]*light|image[\s_-]*formation|magnif/, scrub: "Object distance", title: "How a Lens Makes an Image", topic: "How does a camera lens focus light?" },
  { id: "photosynthesis", label: "Photosynthesis", category: "Biology", color: "green", about: "a chloroplast takes in light, water and carbon dioxide and gives out oxygen and sugar", match: /photosynth|chloroplast|glucose|atp/, scrub: "Sunlight", title: "Inside a Chloroplast", topic: "How does photosynthesis work?" },
  { id: "compound_growth", label: "Compound Growth", category: "Maths & Money", color: "green", about: "savings grow year by year; interest earned on interest pulls away from simple interest", items: "your own numbers, e.g. [\"10%\", \"$100\", \"30 years\"]", match: /compound|exponential[\s_-]*growth|snowball|interest/, scrub: "Interest rate", title: "Interest on Interest", topic: "What is compound interest?" },
  { id: "supply_demand", label: "Supply & Demand", category: "Maths & Money", color: "green", about: "a heatwave, then rain: demand for ice cream shifts and the price moves to where the lines cross", match: /supply|demand|equilibr.*price|market|econom/, scrub: "Demand shift", title: "Where Supply Meets Demand", topic: "How do supply and demand set prices?" },
  { id: "sound_longitudinal", label: "Sound Waves", category: "Physics", color: "blue", about: "a loudspeaker pushes air into travelling bands of compression", match: /\bsounds?\b|longitudinal|rarefact|air\s*wave/, frequency: true, title: "Sound Travelling Through Air", topic: "How do sound waves travel through air?" },
  { id: "double_slit", label: "Double-Slit", category: "Physics", color: "blue", about: "waves from two slits overlap and build bright and dark fringes", match: /double[\s_-]*slit|quantum[\s_-]*slit|young|fringe|photon[\s_-]*slit/, scrub: "Buildup", title: "The Double-Slit Experiment", topic: "What is the double-slit experiment?" },
  { id: "tectonics", label: "Plate Tectonics", category: "Earth", color: "red", about: "an ocean plate dives under a continent: it sticks and slips (earthquake) and feeds a volcano", match: /tectonic|plate|subduct|volcano|magma|earthquake|crust/, scrub: "Time", title: "One Plate Dives Under Another", topic: "What causes earthquakes and volcanoes?" },
  { id: "engine", label: "Four-Stroke Engine", category: "Physics", color: "orange", about: "a cutaway cylinder with piston, crank, valves and spark going through intake, compression, power and exhaust", match: /(?<!search )engine|piston|crankshaft|four[\s_-]*stroke|cylinder/, scrub: "Crank angle", title: "Inside a Four-Stroke Engine", topic: "How does a car engine work?" },
  { id: "fourier", label: "Fourier Circles", category: "Maths & Money", color: "purple", about: "spinning circles add up to draw a square wave", match: /fourier|epicycle|square[\s_-]*wave/, scrub: "Circles", title: "Circles That Draw a Wave", topic: "What is a Fourier transform?" },
  { id: "em_wave", label: "Light Wave", category: "Physics", color: "orange", about: "electric and magnetic fields ripple at right angles as light travels", match: /electromagnetic|em[\s_-]*wave|light[\s_-]*wave|what is light|light (?:is )?made|polari[sz]/, frequency: true, title: "Light Is an Electromagnetic Wave", topic: "What is light made of?" },
  { id: "projectile", label: "Projectile Motion", category: "Physics", color: "orange", about: "a cannonball's arc with its sideways and up-down speeds drawn as arrows", items: "null to try several angles, or one such as [\"60°\"]", match: /projectile|cannon|trajector|parabol|ballistic|\bthrow|thrown/, scrub: "Launch angle", title: "The Path of a Cannonball", topic: "Why do thrown balls follow a curve?" },
  { id: "pythagoras", label: "Pythagoras", category: "Maths & Money", color: "purple", about: "four triangles slide round inside a square, showing that a² + b² = c²", match: /pythag|right[\s_-]*triangle|hypotenuse|a(?:²|\^2)\s*\+\s*b/, scrub: "Rearrange", title: "Pythagoras, Without Words", topic: "Why is a² + b² = c²?" },
  { id: "bell_curve", label: "Bell Curve", category: "Maths & Money", color: "blue", about: "balls bounce through pegs and pile up into a bell curve", match: /galton|bell[\s_-]*curve|normal[\s_-]*distribution|gaussian|central[\s_-]*limit|probability[\s_-]*distribution/, scrub: "Balls dropped", title: "Chance Makes a Bell Curve", topic: "What is a normal distribution?" },
  { id: "states_of_matter", label: "States of Matter", category: "Physics", color: "red", about: "heat turns a trembling solid into a liquid and then a gas", match: /states?[\s_-]*of[\s_-]*matter|phase[\s_-]*change|melt|boil|freez|solid|liquid/, scrub: "Temperature", title: "Solid, Liquid, Gas", topic: "Why does ice melt and water boil?" },
  { id: "neural_backprop", label: "Backpropagation", category: "AI & CS", color: "purple", about: "a network guesses cat or dog, sees how wrong it was, sends corrections back and gets better each round", match: /backprop|gradient|loss|train.*net|weight\s*update/, scrub: "Cycle", title: "How a Network Learns", topic: "How do neural networks learn with backpropagation?" },
  { id: "chain_reaction", label: "Chain Reaction", category: "Physics", color: "orange", about: "one uranium split triggers two, then four, then eight; with control rods it stays at one for one", match: /chain|fission|nuclear|domino|cascade/, scrub: "Control rods", title: "A Nuclear Chain Reaction", topic: "How does a nuclear chain reaction work?" },
  { id: "immune", label: "Immune Defence", category: "Biology", color: "green", about: "antibodies find, lock onto and disarm viruses", match: /immune|vaccine|antibod|virus|pathogen|cell|white blood/, title: "Antibodies Against Viruses", topic: "How does the immune system fight viruses?" },
  { id: "circuit", label: "Electric Circuit", category: "Physics", color: "blue", about: "electrons go round a closed loop from a battery through a bulb; more voltage, more current, more light", match: /circuit|current|voltage|resistor|ohm|electron|wire|bulb/, scrub: "Voltage", title: "A Simple Circuit", topic: "How does an electric circuit work?" },
  { id: "fluid", label: "Fluid Flow", category: "Physics", color: "blue", about: "a fluid speeds up where a pipe narrows (Bernoulli)", match: /fluid|bernoulli|pipe|flow|venturi|aerodyn|pressure/, scrub: "Squeeze", title: "Faster Through the Narrow Part", topic: "Why does water speed up in a narrow pipe?" },
  { id: "grid_warp", label: "Matrix Warp", category: "Maths & Money", color: "blue", about: "a matrix turns, leans and stretches a whole grid, with its four numbers changing live", match: /grid|matrix|linear|transform|shear|basis|eigen|vector space/, scrub: "Transform", title: "What a Matrix Does to Space", topic: "How do matrices transform space?" },
  { id: "pendulum_wave", label: "Pendulum Wave", category: "Physics", color: "purple", about: "pendulums of slightly different lengths drift in and out of step, making travelling waves", match: /pendulum|harmonic|oscillat|metronome/, frequency: true, title: "A Wave Made of Pendulums", topic: "Why do pendulums swing at different speeds?" },
  { id: "doppler", label: "Doppler Effect", category: "Physics", color: "orange", about: "a moving source squeezes the waves ahead of it and stretches those behind", match: /doppler|siren|redshift|blueshift|ambulance|frequency shift/, scrub: "Speed", title: "The Doppler Effect", topic: "How does the Doppler effect work?" },
  { id: "diffusion", label: "Diffusion", category: "Biology", color: "purple", about: "molecules spread out until both sides are even", match: /diffus|osmos|membrane|concentrat|equilibr|entropy/, scrub: "Spread", title: "Spreading Out Evenly", topic: "How does diffusion work?" },
  { id: "gravity_well", label: "Gravity Well", category: "Space", color: "purple", about: "a star dents a stretched sheet of space; planets orbit in the dent and a passing rock is turned aside", match: /gravity|well|funnel|spacetime|orbit|marble/, scrub: "Mass", title: "Space Curved by Mass", topic: "How does gravity curve spacetime?" },
  { id: "ecosystem", label: "Ecosystem Cycle", category: "Biology", color: "green", about: "energy and nutrients go from sun to plants to animals to soil and back", match: /ecosystem|food[\s_-]*(?:chain|web)|nutrient|decompos/, title: "Everything Gets Reused", topic: "How does an ecosystem recycle nutrients?" },
]);

export type SimMode = (typeof SIMS)[number]["id"];

export const ALGOS = define([
  { id: "attention", label: "Self-Attention", category: "AI & CS", color: "purple", about: "each word looks back at the words before it, with arcs as thick as the attention it pays (\"it\" finds \"cat\")", items: "a short sentence with something for a pronoun to refer to, one word each", match: /attention|transformer|llm|language[\s_-]*model|token|gpt/, title: "How a Language Model Pays Attention", topic: "How do large language models work?" },
  { id: "pathfinding", label: "Finding a Route", category: "AI & CS", color: "blue", about: "a search spreads out from the start, around walls, until it reaches the goal, then traces the shortest route", match: /path[\s_-]*find|shortest|dijkstra|a\*|maze|route|breadth|bfs|navigat/, scrub: "Progress", title: "Finding the Shortest Route", topic: "How do maps find the shortest route?" },
  { id: "merge_sort", label: "Merge Sort", category: "AI & CS", color: "green", about: "a list is split into single numbers, then merged back in order", items: "4–8 numbers or words", match: /merge|divide[\s_-]*and[\s_-]*conquer/, scrub: "Progress", title: "Merge Sort: Split, Then Merge", topic: "How does merge sort work?" },
  { id: "hash_table", label: "Hash Table", category: "AI & CS", color: "orange", about: "a hash function turns each key straight into the number of its box", items: "4–6 short names or words", match: /hash|dictionary|key[\s_-]*value|bucket/, title: "A Hash Table Finds Things at Once", topic: "How does a hash table work?" },
  { id: "tree", label: "Tree Traversal", category: "AI & CS", color: "green", about: "a branching tree explored depth first: down, back up, next branch", items: "up to 7 names, top first, then level by level", match: /tree|bst|branch|decision|hierarch|dfs/, scrub: "Progress", title: "Walking Through a Tree", topic: "What is a binary tree?" },
  { id: "search", label: "Binary Search", category: "AI & CS", color: "green", about: "look in the middle, throw away half, repeat", items: "6–8 numbers", match: /search|binary|bisect|find|lookup/, scrub: "Progress", title: "Binary Search Narrows It Down", topic: "How does binary search work?" },
  { id: "stack", label: "Stack", category: "AI & CS", color: "purple", about: "last in, first out: things are put on top and taken off the top (undo)", items: "3–5 short names of things", match: /stack|lifo|undo|push|pop/, scrub: "Progress", title: "Last In, First Out", topic: "What is a stack in computing?" },
  { id: "queue", label: "Queue", category: "AI & CS", color: "blue", about: "people in a line: first in, first out", items: "4–7 first names", match: /queue|fifo|buffer|pipeline/, title: "First In, First Out", topic: "What is a queue in computing?" },
  { id: "sort", label: "Bubble Sort", category: "AI & CS", color: "blue", about: "neighbours are compared and swapped until all are in order", items: "5–7 numbers", match: /sort|order|bubble/, scrub: "Progress", title: "Bubble Sort, Step by Step", topic: "How do sorting algorithms work?" },
]);

export type AlgoMode = (typeof ALGOS)[number]["id"];

/** The one a lesson asked for: by its exact name first, otherwise by what the words are about. */
function pick<T extends SimInfo>(list: readonly T[], expr: string, caption: string, fallback: T["id"]): T["id"] {
  const asked = expr.toLowerCase();
  // Whole words only: "lensing" isn't "lens". The longest name wins ("binary search" over "search").
  const exact = list.filter((s) => new RegExp(`(?:^|[^a-z])${s.id.replace(/_/g, "[ _-]")}(?:$|[^a-z])`).test(asked)).sort((a, b) => b.id.length - a.id.length)[0];
  if (exact) return exact.id;
  const byRequest = list.find((s) => s.match.test(asked));
  if (byRequest) return byRequest.id;
  return list.find((s) => s.match.test(caption.toLowerCase()))?.id ?? fallback;
}

export const pickSim = (expr: string | null, caption: string): SimMode => pick<(typeof SIMS)[number]>(SIMS, expr ?? "", caption, "ecosystem");
export const pickAlgo = (expr: string | null, caption: string): AlgoMode => pick<(typeof ALGOS)[number]>(ALGOS, expr ?? "", caption, "sort");

/** The list the tutor chooses from, by subject: "name: what it shows". */
export const catalogue = (list: readonly SimInfo[]) =>
  SIM_CATEGORIES.map((category) => ({ category, sims: list.filter((s) => s.category === category) }))
    .filter(({ sims }) => sims.length)
    .map(({ category, sims }) => `  ${category}:\n${sims.map((s) => `  - ${s.id}: ${s.about}${s.items ? ` [items: ${s.items}]` : ""}`).join("\n")}`)
    .join("\n");

const byId = new Map<string, SimInfo>([...SIMS, ...ALGOS].map((s) => [s.id, s]));
export const simInfo = (id: string): SimInfo | undefined => byId.get(id);
