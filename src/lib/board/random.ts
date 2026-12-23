/** Deterministic pseudo-random numbers in [0, 1): the same seed always gives the same sequence. */
export function mulberry32(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bounces a coordinate back and forth inside [0, length]. */
export const reflect = (v: number, length: number) => {
  const m = ((v % (2 * length)) + 2 * length) % (2 * length);
  return m <= length ? m : 2 * length - m;
};
