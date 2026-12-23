import type { Color } from "@/lib/lesson/schema";

/** Logical board size. The SVG scales this to any screen via its viewBox. */
export const BOARD_W = 1600;
export const BOARD_H = 900;
export const BOARD_BG = "#fdfcf8";

/** Title band at the top of every board. */
export const TITLE = { x: 64, baseline: 98, size: 68, maxWidth: 1470 };

/** Content grid below the title: 12 columns x 6 rows. */
export const GRID = { cols: 12, rows: 6, x: 40, y: 140, w: 1520, h: 730 };
export const CELL_W = GRID.w / GRID.cols;
export const CELL_H = GRID.h / GRID.rows;

export const INK: Record<Color, string> = {
  ink: "#1f2937",
  blue: "#2563eb",
  green: "#15803d",
  red: "#dc2626",
  orange: "#ea580c",
  purple: "#7c3aed",
};
/** Light tints for hand-hatched fills ("coloured in" shapes). */
export const HATCH: Record<Color, string> = {
  ink: "#d6d3d1",
  blue: "#93c5fd",
  green: "#86efac",
  red: "#fca5a5",
  orange: "#fdba74",
  purple: "#c4b5fd",
};
/** Pale washes behind icons, numbers and tokens. */
export const WASH: Record<Color, string> = {
  ink: "#efeae0",
  blue: "#dbeafe",
  green: "#dcfce7",
  red: "#fee2e2",
  orange: "#ffedd5",
  purple: "#ede9fe",
};
export const MARKER_YELLOW = "#facc15";
/** Soft shadow under shapes on the board (a theme can deepen it). */
export const SHADOW = "rgba(24, 20, 12, 0.1)";
export const NOTE_FILL = "#fef3c7";
export const NOTE_STROKE = "#d97706";

/** Seconds of silence between narration segments, and between boards. */
export const SEGMENT_GAP = 0.35;
export const SCENE_GAP = 1.2;
/** Erase animation at the end of a board (inside SCENE_GAP). */
export const ERASE_TIME = 0.9;
/** Drawing starts slightly before the cue word is spoken, like a real teacher. */
export const CUE_LEAD = 0.15;
/** Speaking-rate estimate used before real audio durations are known. */
export const WORDS_PER_SECOND = 2.55;
