// Generates src/lib/board/icons.generated.ts: a curated, tree-shakeable subset
// of Lucide icons the lesson model may draw. Run: node scripts/gen-icons.mjs
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lucide = require("lucide");

const CURATED = `
atom flask-conical microscope dna leaf sprout tree-deciduous tree-pine flower sun moon star cloud cloud-rain cloud-lightning
droplet droplets flame snowflake wind zap magnet battery lightbulb thermometer earth globe mountain waves fish bug bird cat dog
rabbit heart heart-pulse brain bone eye ear hand footprints pill syringe stethoscope activity apple carrot wheat egg
cpu server database hard-drive laptop monitor smartphone wifi router code terminal binary key lock lock-open shield
shield-check network mail message-circle link file file-text folder search settings cog wrench hammer plug cable radio
satellite rocket plane car bike train-front ship truck fuel coins banknote wallet piggy-bank credit-card chart-line
chart-column chart-pie trending-up trending-down building building-2 factory store shopping-cart scale landmark briefcase
handshake user users baby person-standing graduation-cap school book book-open notebook-pen pencil ruler calculator clock
hourglass calendar timer sigma pi infinity percent divide plus minus x equal triangle square circle hexagon pentagon cone
cylinder box music palette camera image film gamepad-2 puzzle target flag map map-pin compass house castle crown sword
scroll gavel vote trophy medal gift bell megaphone mic recycle trash-2 package layers shapes sparkles circle-help
triangle-alert circle-check circle-x arrow-right arrow-up arrow-down arrow-left refresh-cw repeat shuffle split merge
git-branch workflow orbit telescope gauge weight ship-wheel anchor tent sailboat bus tractor dumbbell utensils
cookie pizza coffee glass-water milk candy salad soup beef drumstick bot turtle bed umbrella pyramid balloon
`.split(/\s+/).filter(Boolean);

/** Things Lucide has no icon for, drawn in its style (24 x 24, lines only). */
const CUSTOM = {
  virus: [["circle", { cx: 12, cy: 12, r: 5 }], ["path", { d: "M12 7V2.5M12 17v4.5M7 12H2.5M17 12h4.5M8.5 8.5 5.3 5.3M15.5 8.5l3.2-3.2M8.5 15.5l-3.2 3.2M15.5 15.5l3.2 3.2" }]],
  bacteria: [["rect", { x: 5, y: 8, width: 12, height: 8, rx: 4 }], ["path", { d: "M17 12c1.5-2 2.5 2 4 0M8 8 7 5M12 8V5M8 16l-1 3M12 16v3" }], ["path", { d: "M9 12h.01M13 12h.01" }]],
  cell: [["path", { d: "M12 3c5 0 9 3.5 9 8.5S17.5 21 12 21s-9-4-9-9 4-9 9-9Z" }], ["circle", { cx: 13, cy: 12, r: 3.5 }], ["path", { d: "M7 9h.01M8 15.5h.01M16.5 7.5h.01" }]],
  molecule: [["circle", { cx: 12, cy: 9, r: 4.5 }], ["circle", { cx: 5, cy: 17, r: 2.5 }], ["circle", { cx: 19, cy: 17, r: 2.5 }]],
  volcano: [["path", { d: "M3 21 9 9h6l6 12Z" }], ["path", { d: "M9 9c1 2 2 0 3 2s2-2 3-2M12 6V3M8.5 6 7 4M15.5 6 17 4" }]],
  lungs: [["path", { d: "M12 3v8M12 11c-1.5 1-2 2-2 4v3c0 2-1.5 3-3.5 3S3 19.5 3 17c0-5 2-10 4.5-10S10 9 10 11M12 11c1.5 1 2 2 2 4v3c0 2 1.5 3 3.5 3s3.5-1.5 3.5-4c0-5-2-10-4.5-10S14 9 14 11" }]],
  bee: [["ellipse", { cx: 12, cy: 15, rx: 7, ry: 5 }], ["path", { d: "M10 10.5v9M14 10.5v9M11 10C8 9 6 6 8 4.5S12 6 12 10c0-4 2-7 4-5.5S16 9 13 10" }]],
  butterfly: [["path", { d: "M12 7v11M12 8C10 4 4 3 4 7s3 5 8 5c-5 0-6 2-5 5s4 2 5-1M12 8c2-4 8-5 8-1s-3 5-8 5c5 0 6 2 5 5s-4 2-5-1" }]],
  cow: [["path", { d: "M6 8C4 8 3 6.5 3 5c2 0 3 .5 4 1.5M18 8c2 0 3-1.5 3-3-2 0-3 .5-4 1.5M6.5 7h11l-1 9c0 3-2 5-4.5 5s-4.5-2-4.5-5Z" }], ["path", { d: "M8 15h8M10 11h.01M14 11h.01" }]],
  dinosaur: [["path", { d: "M3 19c2 0 3-6 8-6 3 0 3-1 3-4V6c0-2 1.5-3 3.5-3S21 4.5 21 6s-1 2-3 2v5c0 3-1 5-2 6v2h-2v-2h-4v2H8v-2.5" }], ["path", { d: "M18 5.5h.01" }]],
  ball: [["circle", { cx: 12, cy: 12, r: 9.5 }], ["path", { d: "M12 2.5v19M2.5 12h19M5 5.5c3.5 4 3.5 9 0 13M19 5.5c-3.5 4-3.5 9 0 13" }]],
  candle: [["path", { d: "M8 11h8v10H8ZM12 11V8.5M12 2c2 2.5 2.5 3.5 2.5 4.5a2.5 2.5 0 0 1-5 0C9.5 5.5 10 4.5 12 2Z" }]],
  kettle: [["path", { d: "M6 10h12l1.5 11h-15ZM8 10c0-3 1.5-4.5 4-4.5S16 7 16 10M12 5.5V4M18.5 14l3-3M7 6c-3 1-4 5-2 9" }]],
};

const ALIASES = {
  water: "droplet", rain: "cloud-rain", storm: "cloud-lightning", lightning: "zap", energy: "zap", electricity: "zap",
  power: "zap", fire: "flame", heat: "flame", hot: "flame", cold: "snowflake", ice: "snowflake", planet: "earth",
  world: "globe", plant: "sprout", seed: "sprout", tree: "tree-deciduous", forest: "tree-pine", money: "banknote",
  cash: "banknote", dollar: "banknote", coin: "coins", bank: "landmark", government: "landmark", computer: "monitor",
  pc: "monitor", phone: "smartphone", mobile: "smartphone", person: "user", human: "user", people: "users",
  population: "users", idea: "lightbulb", light: "lightbulb", bulb: "lightbulb", chart: "chart-line", graph: "chart-line",
  "bar-chart": "chart-column", "line-chart": "chart-line", "pie-chart": "chart-pie", growth: "trending-up",
  decline: "trending-down", time: "clock", warning: "triangle-alert", danger: "triangle-alert", question: "circle-help",
  correct: "circle-check", wrong: "circle-x", home: "house", city: "building-2", company: "building", shop: "store",
  cart: "shopping-cart", law: "gavel", justice: "scale", balance: "scale", election: "vote", gene: "dna",
  germ: "bacteria", microbe: "bacteria", bacterium: "bacteria", pathogen: "virus", flu: "virus", insect: "bug", beetle: "bug", medicine: "pill", vaccine: "syringe", doctor: "stethoscope",
  health: "heart-pulse", pulse: "heart-pulse", food: "utensils", meal: "utensils", sugar: "candy", glucose: "candy",
  oxygen: "wind", air: "wind", gas: "wind", sound: "megaphone", music: "music", data: "database", storage: "database",
  internet: "globe", web: "globe", network: "network", security: "shield", password: "key", email: "mail",
  message: "message-circle", chat: "message-circle", document: "file-text", book: "book-open", study: "graduation-cap",
  student: "graduation-cap", teacher: "school", calendar: "calendar", space: "rocket", star: "star", sky: "cloud",
  ocean: "waves", sea: "waves", wave: "waves", river: "waves", mountain: "mountain", rock: "mountain",
  factory: "factory", industry: "factory", car: "car", vehicle: "car", train: "train-front", boat: "sailboat",
  temperature: "thermometer", speed: "gauge", pressure: "gauge", mass: "weight", gravity: "orbit", orbit: "orbit",
  magnet: "magnet", battery: "battery", recycle: "recycle", waste: "trash-2", goal: "target", aim: "target",
  winner: "trophy", map: "map", location: "map-pin", direction: "compass", history: "scroll", king: "crown",
  war: "sword", castle: "castle", art: "palette", photo: "camera", picture: "image", movie: "film", game: "gamepad-2",
  code: "code", program: "code", software: "code", cpu: "cpu", processor: "cpu", chip: "cpu", server: "server",
  cloud: "cloud", wifi: "wifi", signal: "radio", satellite: "satellite", search: "search", settings: "settings",
  gear: "cog", tool: "wrench", tools: "wrench", build: "hammer", loop: "repeat", cycle: "refresh-cw",
  split: "split", merge: "merge", branch: "git-branch", process: "workflow", math: "sigma", sum: "sigma",
  robot: "bot", ai: "bot", chatbot: "bot", agent: "bot", machine: "cog", engine: "cog", eruption: "volcano", lava: "volcano",
  breath: "lungs", breathing: "lungs", lung: "lungs", respiration: "lungs", tortoise: "turtle", slow: "turtle", sleep: "bed",
  sleeping: "bed", rest: "bed", cattle: "cow", livestock: "cow", dino: "dinosaur", extinct: "dinosaur", fossil: "bone",
  egypt: "pyramid", football: "ball", soccer: "ball", basketball: "ball", sport: "ball", h2o: "molecule", compound: "molecule",
  wax: "candle", boil: "kettle", boiling: "kettle", steam: "kettle", tea: "kettle", pollinator: "bee", insurance: "umbrella",
  protection: "umbrella", helium: "balloon", mosquito: "bug", present: "gift", skyscraper: "building-2", office: "building",
  eye: "eye", vision: "eye", hear: "ear", brain: "brain", mind: "brain", think: "brain", bone: "bone",
  muscle: "dumbbell", exercise: "dumbbell", baby: "baby", child: "baby",
};

const pascal = (k) => k.split("-").map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join("");

const found = [];
const missing = [];
for (const name of [...new Set(CURATED)]) {
  const exp = pascal(name);
  if (Array.isArray(lucide[exp])) found.push([name, exp]);
  else missing.push(name);
}
const aliasOut = Object.entries(ALIASES).filter(([, target]) => target in CUSTOM || found.some(([n]) => n === target));

const lines = [
  "// Generated by scripts/gen-icons.mjs — do not edit by hand.",
  `import { ${found.map(([, e]) => e).join(", ")} } from "lucide";`,
  "",
  "export type IconNode = [tag: string, attrs: Record<string, string | number>][];",
  "",
  "export const ICONS: Record<string, IconNode> = {",
  ...found.map(([n, e]) => `  ${JSON.stringify(n)}: ${e} as IconNode,`),
  ...Object.entries(CUSTOM).map(([n, nodes]) => `  ${JSON.stringify(n)}: ${JSON.stringify(nodes)},`),
  "};",
  "",
  "export const ICON_ALIASES: Record<string, string> = {",
  ...aliasOut.map(([a, t]) => `  ${JSON.stringify(a)}: ${JSON.stringify(t)},`),
  "};",
  "",
];
writeFileSync(new URL("../src/lib/board/icons.generated.ts", import.meta.url), lines.join("\n"));
console.log(`icons: ${found.length} found, ${Object.keys(CUSTOM).length} drawn here, aliases: ${aliasOut.length}`);
if (missing.length) console.log("missing:", missing.join(", "));
