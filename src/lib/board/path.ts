/** Walking along polylines. Lengths are measured once per line and remembered, because moving things ask for them every frame. */

type Pt = [number, number];

const measured = new WeakMap<readonly Pt[], Float64Array>();

/** Distance from the start of the line to each of its points. */
function distances(line: readonly Pt[]): Float64Array {
  let d = measured.get(line);
  if (!d) {
    d = new Float64Array(line.length);
    for (let i = 1; i < line.length; i++) d[i] = d[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    measured.set(line, d);
  }
  return d;
}

export const lengthOf = (line: readonly Pt[]): number => (line.length ? distances(line)[line.length - 1] : 0);

/** Position along a polyline at fraction f (0..1) of its length. */
export function pointAlong(line: readonly Pt[], f: number): Pt {
  if (!line.length) return [0, 0];
  if (line.length === 1 || f <= 0) return line[0];
  const d = distances(line);
  const total = d[d.length - 1];
  if (f >= 1 || total === 0) return line[line.length - 1];
  const at = f * total;
  let lo = 0;
  let hi = d.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (d[mid] <= at) lo = mid;
    else hi = mid;
  }
  const span = d[hi] - d[lo];
  const k = span ? (at - d[lo]) / span : 0;
  return [line[lo][0] + (line[hi][0] - line[lo][0]) * k, line[lo][1] + (line[hi][1] - line[lo][1]) * k];
}
