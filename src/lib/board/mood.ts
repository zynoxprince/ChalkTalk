import type { TimedScene } from "./timeline";

/** What kind of backdrop suits a board. */
export type BackdropMood = "cosmic" | "physics" | "bio" | "tech" | "chemistry" | "earth" | "finance" | "studio";

/**
 * Words that point to a subject. The first list settles it ("photosynthesis"
 * is biology, however often the sun comes up); the second only hints, because
 * the word turns up elsewhere too ("compound" interest, a "cell" in a table).
 * Every keyword that matches counts and the highest score wins, so one stray
 * word can't put a solar system behind a lesson about plants.
 */
const WORDS: [Exclude<BackdropMood, "studio">, string, string][] = [
  [
    "cosmic",
    "black holes?|galax(?:y|ies)|universe|cosmos|cosmic|spacetime|solar system|astronom\\w*|eclipses?|supernovas?|nebula|big bang|moon phases?|rockets?|satellites?|relativity|light years?|exoplanets?",
    "gravity|space|sun|earth|moon|planets?|orbits?|stars?|solar|booster|staging|speed of light",
  ],
  [
    "bio",
    "photosynthesis|chloroplasts?|mitosis|chromosomes?|cytokinesis|dna|genes?|genetics?|cardiac|ecg|heartbeat|vaccines?|immune|immunity|biology|ecosystems?|evolution|natural selection|virus(?:es)?|bacteria|antibod(?:y|ies)|neurons?|enzymes?|proteins?|digest\\w*|kidneys?",
    "leaf|leaves|plants?|cells?|heart|blood|brain|nature|trees?|flowers?|muscles?|lungs?|syringe|germs?|animals?|species|sleep|memory",
  ],
  [
    "tech",
    "neural networks?|artificial intelligence|machine learning|language models?|transformers?|algorithms?|computers?|software|internet|encrypt\\w*|blockchain|bitcoin|databases?|servers?|wi-?fi|binary search|backpropagation|gradient descent|programming|operating systems?|quantum computers?|sorting",
    "neural|network|ai|code|cpu|data|binary|crypto|cipher|https|ledger|hash|machine|silicon|chip|gradient|weights?|attention|sort|search|tokens?|bits?",
  ],
  [
    "chemistry",
    "chemi\\w+|molecul\\w+|periodic table|acids?|catalysts?|polymers?|covalent|ionic|oxidation|combustion|ph scale|reactions?",
    "bases?|bonds?|elements?|carbon|oxygen|hydrogen|compounds?|flask|ph|ions?|solution|glucose|atoms?",
  ],
  [
    "physics",
    "quantum|electromagnet\\w*|electricity|voltage|circuits?|magnet\\w*|thermodynamic\\w*|pendulums?|doppler|prisms?|photons?|momentum|friction|double.?slit|refraction|calculus|derivatives?|integrals?|matri(?:x|ces)|fourier|pythagor\\w*|geometry|engines?|projectiles?|lens(?:es)?",
    "waves?|sound|energy|atom|orbitals?|bohr|electric|heat|gas|force|frequency|radio|laser|kinetic|therm\\w*|pressure|spectrum|linear|light|motion|speed|probability",
  ],
  [
    "earth",
    "climate|greenhouse|global warming|volcano\\w*|tectonic\\w*|earthquakes?|weather|seasons?|glaciers?|geolog\\w*|water cycle|atmosphere|hurricanes?|tornado\\w*|tides?|co2",
    "ocean|sea|mountains?|rivers?|wind|rain|storms?|clouds?|crust|mantle|warming|carbon dioxide|summer|winter|tilt",
  ],
  [
    "finance",
    "compound interest|interest rates?|inflation|econom\\w*|stock market|stocks?|invest\\w*|currenc(?:y|ies)|gdp|banks?|banking|finance|financial|supply (?:and|&) demand|recession|mortgages?",
    "money|markets?|supply|demand|interest|trade|tax(?:es)?|prices?|debt|savings?|dollars?|coins?",
  ],
];

const PATTERNS = WORDS.map(([mood, strong, weak]) => [mood, new RegExp(`\\b(?:${strong})\\b`, "g"), new RegExp(`\\b(?:${weak})\\b`, "g")] as const);

/** Each distinct keyword counts once, so repeating a label doesn't outvote the topic. */
const distinct = (text: string, re: RegExp) => new Set(text.match(re) ?? []).size;

function score(text: string, weight: number, into: Map<BackdropMood, number>) {
  const t = text.toLowerCase();
  if (!t.trim()) return;
  for (const [mood, strong, weak] of PATTERNS) {
    const points = distinct(t, strong) * 4 + distinct(t, weak);
    if (points) into.set(mood, (into.get(mood) ?? 0) + points * weight);
  }
}

const cache = new WeakMap<TimedScene, Map<string, BackdropMood>>();

/**
 * The backdrop for a board, from its title and what's drawn on it. `topic` (what
 * the learner asked) weighs most, so a lesson keeps one mood from board to board.
 */
export function inferBackdropMood(scene: TimedScene | null, topic = ""): BackdropMood {
  if (!scene) return "studio";
  let byTopic = cache.get(scene);
  if (!byTopic) cache.set(scene, (byTopic = new Map()));
  const known = byTopic.get(topic);
  if (known) return known;
  const scores = new Map<BackdropMood, number>();
  score(topic, 6, scores);
  score(scene.title, 3, scores);
  score(scene.elements.map((e) => `${e.label ?? ""} ${(e.iconName ?? "").replace(/-/g, " ")}`).join(" . "), 1, scores);
  let mood: BackdropMood = "studio";
  let best = 0;
  for (const [m, s] of scores)
    if (s > best) {
      best = s;
      mood = m;
    }
  byTopic.set(topic, mood);
  return mood;
}
