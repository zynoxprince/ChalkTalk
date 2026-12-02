/**
 * Easing and small animation helpers shared by the timeline (pure frames) and
 * the renderer. Everything here is a pure function of progress or time, so
 * seeking always lands on exactly the same picture.
 */

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export const easeOutCubic = (x: number) => 1 - (1 - x) ** 3;

export const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);

/** Silky cinema deceleration (gentler landing than cubic). */
export const easeOutQuint = (x: number) => 1 - (1 - x) ** 5;

/** Buttery cinema S-curve for smooth virtual camera glides. */
export const easeInOutQuint = (x: number) => (x < 0.5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2);

/** Damped spring overshoot: natural, energetic arrival without stiffness. */
export const springOut = (x: number) => {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return 1 - Math.exp(-6.2 * x) * Math.cos(10.5 * x);
};

/** Playful slight rotation settle when a sticky note slaps onto the board (degrees). */
export const noteTilt = (p: number, span = 0.34) => {
  if (p >= span) return -0.8;
  const u = clamp01(p / span);
  return -6.5 + 5.7 * springOut(u);
};

/** Overshoots a little past 1 before settling: things "pop" into place. */
export const easeOutBack = (x: number) => {
  const c1 = 1.5;
  const c3 = c1 + 1;
  return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2;
};

/** Drawing progress: the hand speeds up and slows down, but never stalls. */
export const drawEase = (x: number) => 0.32 * x + 0.68 * easeInOutCubic(x);

/** Scale for an element popping in during the first `span` of its drawing (0.55 → ~1.06 → 1). */
export const popScale = (p: number, span = 0.32) => (p >= span ? 1 : 0.52 + 0.48 * springOut(clamp01(p / span)));

/** Brief bump when the narration points at something: 1 → 1 + amount → 1. */
export const bumpScale = (phase: number, amount = 0.085) => (phase <= 0 || phase >= 1 ? 1 : 1 + amount * Math.sin(Math.PI * phase));

/** Volume-preserving squash & stretch: k > 0 widens/flattens, k < 0 stretches tall. */
export function squashStretch(k: number): [number, number] {
  const c = Math.max(-0.26, Math.min(0.28, k));
  const sx = 1 + c;
  return [sx, 1 / sx];
}

/** Anticipation curve: pulls gently backwards before accelerating forward to 1. */
export function anticipate(u: number): number {
  const x = clamp01(u);
  const c1 = 1.7;
  const c3 = c1 + 1;
  return c3 * x ** 3 - c1 * x ** 2;
}

export interface NumberParts {
  prefix: string;
  value: number;
  decimals: number;
  grouped: boolean;
  suffix: string;
}

/** Splits "$133.10", "93 million km", "70%" or "1,000" into prefix, number and suffix. */
export function parseNumber(text: string): NumberParts | null {
  const m = /-?\d[\d,]*(?:\.\d+)?/.exec(text);
  if (!m) return null;
  const token = m[0];
  const value = Number(token.replace(/,/g, ""));
  if (!Number.isFinite(value)) return null;
  const decimals = token.includes(".") ? token.split(".")[1].length : 0;
  return { prefix: text.slice(0, m.index), value, decimals, grouped: token.includes(","), suffix: text.slice(m.index + token.length) };
}

/** A year ("1914") or an ID shouldn't count up from zero; quantities should. */
export function countsUp(text: string, n: NumberParts | null): n is NumberParts {
  if (!n) return false;
  const bare = `${n.prefix}${n.suffix}`.trim();
  const looksLikeYear = n.decimals === 0 && !n.grouped && n.value >= 1000 && n.value <= 2100 && /^(in|year|AD|BC|BCE|CE)?$/i.test(bare);
  return !looksLikeYear;
}

export function formatNumber(n: NumberParts, value: number): string {
  const [whole, frac] = Math.abs(value).toFixed(n.decimals).split(".");
  const int = n.grouped ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : whole;
  return `${n.prefix}${value < 0 ? "-" : ""}${int}${frac ? `.${frac}` : ""}${n.suffix}`;
}
