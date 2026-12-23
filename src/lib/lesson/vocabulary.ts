/**
 * The words of the lesson format: what can be drawn, how it can move, and for
 * whom. Kept apart from the schemas so the browser doesn't have to download the
 * validation library to know a list of names.
 */

export const COLORS = ["ink", "blue", "green", "red", "orange", "purple"] as const;
export type Color = (typeof COLORS)[number];

/** Things that occupy space on the board. */
export const ELEMENT_KINDS = [
  "text",
  "note",
  "box",
  "circle",
  "icon",
  "list",
  "flow",
  "cycle",
  "plot",
  "bars",
  "number",
  "sketch",
  "particles",
  "timeline",
  "pie",
  "compare",
  "wave",
  "gauge",
  "equation",
  "field",
  "network",
  "race",
  "machine",
  "solar",
  "spectrum",
  "sim",
  "diagram",
  "algo",
] as const;

/** Things that connect two elements. */
export const CONNECTOR_KINDS = ["arrow", "line", "stream", "beam"] as const;

/** Things drawn on top of an existing element. */
export const ANNOTATION_KINDS = [
  "highlight",
  "circle_around",
  "underline",
  "cross_out",
  "check",
  "callout",
  "trace",
  "pulse",
  "spotlight",
] as const;

/** Things that make an existing element move or transform (demonstrations). */
export const MOTION_KINDS = [
  "orbit",
  "spin",
  "swing",
  "move",
  "vibrate",
  "grow",
  "bounce",
  "float",
  "breathe",
  "shake",
  "collide",
  "spiral_in",
  "launch",
  "morph",
  "fade_out",
  "attract",
  "repel",
  "zoom_pop",
  "wave_ride",
  "explode_apart",
  "flip_card",
  "pulse_glow",
  "drop",
  "swap",
  "tilt",
] as const;

export const ACTION_KINDS = [
  ...ELEMENT_KINDS,
  ...CONNECTOR_KINDS,
  ...ANNOTATION_KINDS,
  ...MOTION_KINDS,
] as const;
export type ActionKind = (typeof ACTION_KINDS)[number];
export type ElementKind = (typeof ELEMENT_KINDS)[number];
export type ConnectorKind = (typeof CONNECTOR_KINDS)[number];
export type AnnotationKind = (typeof ANNOTATION_KINDS)[number];
export type MotionKind = (typeof MOTION_KINDS)[number];

export const isElementKind = (k: string): k is ElementKind =>
  (ELEMENT_KINDS as readonly string[]).includes(k);
export const isConnectorKind = (k: string): k is ConnectorKind =>
  (CONNECTOR_KINDS as readonly string[]).includes(k);
export const isAnnotationKind = (k: string): k is AnnotationKind =>
  (ANNOTATION_KINDS as readonly string[]).includes(k);
export const isMotionKind = (k: string): k is MotionKind =>
  (MOTION_KINDS as readonly string[]).includes(k);

export const LEVELS = ["beginner", "intermediate", "advanced"] as const;
export type Level = (typeof LEVELS)[number];

export const ANSWER_MODES = ["annotate", "new_board", "chat_only"] as const;
export type AnswerMode = (typeof ANSWER_MODES)[number];
