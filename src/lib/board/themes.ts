import { BOARD_BG, HATCH, INK, MARKER_YELLOW, NOTE_FILL, NOTE_STROKE, SHADOW, WASH } from "./constants";

export type BoardTheme = "paper" | "chalkboard" | "slate";

export interface ThemePalette {
  id: BoardTheme;
  label: string;
  dark: boolean;
  bg: string;
  dot: string;
  vignette: string;
  /** CSS gradients that give the surface its material: light on paper, wiped chalk, a studio glow. */
  texture: string[];
  map: Record<string, string>;
}

const CHALK_MAP: Record<string, string> = {
  [BOARD_BG]: "#172a22",
  [INK.ink]: "#f5f3ec",
  [INK.blue]: "#60a5fa",
  [INK.green]: "#4ade80",
  [INK.red]: "#f87171",
  [INK.orange]: "#fb923c",
  [INK.purple]: "#c084fc",
  [HATCH.ink]: "#345246",
  [HATCH.blue]: "#274c77",
  [HATCH.green]: "#1f593b",
  [HATCH.red]: "#662c32",
  [HATCH.orange]: "#6b3e1f",
  [HATCH.purple]: "#4a2c6b",
  [WASH.ink]: "#223b30",
  [WASH.blue]: "#1c3852",
  [WASH.green]: "#1a402e",
  [WASH.red]: "#452229",
  [WASH.orange]: "#472d1b",
  [WASH.purple]: "#34244d",
  [NOTE_FILL]: "#3d361d",
  [NOTE_STROKE]: "#f59e0b",
  [MARKER_YELLOW]: "#eab308",
  [SHADOW]: "rgba(0, 0, 0, 0.34)",
};

const SLATE_MAP: Record<string, string> = {
  [BOARD_BG]: "#111622",
  [INK.ink]: "#f1f5f9",
  [INK.blue]: "#38bdf8",
  [INK.green]: "#34d399",
  [INK.red]: "#fb7185",
  [INK.orange]: "#fbbf24",
  [INK.purple]: "#a78bfa",
  [HATCH.ink]: "#334155",
  [HATCH.blue]: "#1e3a5f",
  [HATCH.green]: "#134e4a",
  [HATCH.red]: "#5c1f30",
  [HATCH.orange]: "#5c3b14",
  [HATCH.purple]: "#3b2466",
  [WASH.ink]: "#1e293b",
  [WASH.blue]: "#172b45",
  [WASH.green]: "#133530",
  [WASH.red]: "#3b1826",
  [WASH.orange]: "#3b2812",
  [WASH.purple]: "#2a1d4a",
  [NOTE_FILL]: "#2d2817",
  [NOTE_STROKE]: "#f59e0b",
  [MARKER_YELLOW]: "#facc15",
  [SHADOW]: "rgba(0, 0, 0, 0.42)",
};

export const BOARD_THEMES: Record<BoardTheme, ThemePalette> = {
  paper: {
    id: "paper",
    label: "Paper",
    dark: false,
    bg: BOARD_BG,
    dot: "#e7e2d8",
    vignette: "rgba(176, 156, 118, 0.13)",
    texture: ["radial-gradient(70% 60% at 30% 8%, rgba(255, 255, 255, 0.9), rgba(255, 255, 255, 0) 100%)"],
    map: {},
  },
  chalkboard: {
    id: "chalkboard",
    label: "Chalk",
    dark: true,
    bg: "#172a22",
    dot: "#254035",
    vignette: "rgba(3, 10, 7, 0.5)",
    // Chalk that was wiped off before: long, faint, slightly slanted smears.
    texture: [
      "radial-gradient(38% 5% at 28% 22%, rgba(255, 255, 255, 0.045), rgba(255, 255, 255, 0) 100%)",
      "radial-gradient(44% 7% at 66% 38%, rgba(255, 255, 255, 0.035), rgba(255, 255, 255, 0) 100%)",
      "radial-gradient(34% 6% at 40% 63%, rgba(255, 255, 255, 0.04), rgba(255, 255, 255, 0) 100%)",
      "radial-gradient(46% 5% at 74% 82%, rgba(255, 255, 255, 0.035), rgba(255, 255, 255, 0) 100%)",
      "linear-gradient(172deg, rgba(255, 255, 255, 0.035), rgba(255, 255, 255, 0) 46%, rgba(0, 0, 0, 0.12))",
    ],
    map: CHALK_MAP,
  },
  slate: {
    id: "slate",
    label: "Studio",
    dark: true,
    bg: "#111622",
    dot: "#1e293b",
    vignette: "rgba(2, 4, 11, 0.6)",
    texture: ["radial-gradient(80% 70% at 50% -12%, rgba(148, 178, 255, 0.13), rgba(148, 178, 255, 0) 100%)"],
    map: SLATE_MAP,
  },
};

export const THEME_ORDER: BoardTheme[] = ["paper", "chalkboard", "slate"];

/** Maps a canonical board color to the active theme in O(1). */
export function resolveThemeColor(color: string | undefined, palette: ThemePalette): string | undefined {
  if (!color) return undefined;
  return palette.map[color] ?? color;
}
