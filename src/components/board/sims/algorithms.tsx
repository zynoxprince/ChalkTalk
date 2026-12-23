"use client";

import { clamp01, easeOutCubic, smooth, springOut } from "@/lib/board/anim";
import { Label, lerp, line, mix, n, remember, Spark, type Pt, type Sim } from "./kit";

const MAP = [
  "................",
  ".....#......#...",
  ".....#......#...",
  "..S..#..##..#...",
  ".....#...#..#.G.",
  "...###...#..#...",
  ".........#......",
  ".........#......",
];
const [COLS, ROWS] = [MAP[0].length, MAP.length];

/** A breadth-first search: how many steps each square is from the start, in the order they're reached. */
const search = remember((start: number, goal: number) => {
  const reached = new Map<number, number>([[start, 0]]);
  const came = new Map<number, number>();
  const queue = [start];
  for (let i = 0; i < queue.length && queue[i] !== goal; i++) {
    const [x, y] = [queue[i] % COLS, Math.floor(queue[i] / COLS)];
    for (const [nx, ny] of [[x + 1, y], [x, y + 1], [x, y - 1], [x - 1, y]]) {
      const id = ny * COLS + nx;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || MAP[ny][nx] === "#" || reached.has(id)) continue;
      reached.set(id, reached.get(queue[i])! + 1);
      came.set(id, queue[i]);
      queue.push(id);
    }
  }
  const route = [goal];
  while (route[0] !== start) route.unshift(came.get(route[0])!);
  return { reached, order: queue.slice(0, queue.indexOf(goal) + 1), route };
});

/** The search spreads out evenly like water, so the first time it touches the goal it has found the shortest way. */
export const pathfinding: Sim = (s) => {
  const { W, H, c, t } = s;
  const find = (ch: string) => MAP.findIndex((r) => r.includes(ch)) * COLS + MAP.find((r) => r.includes(ch))!.indexOf(ch);
  const [start, goal] = [find("S"), find("G")];
  const { reached, order, route } = search(start, goal);
  const far = reached.get(goal)!;
  const [spread, trace, rest] = [far * 0.26, route.length * 0.075, 2.6];
  const total = 0.6 + spread + trace + rest;
  const time = s.scrub !== null ? s.scrub * (total - rest + 0.4) : s.still ? 0.6 + spread + trace : t % total;
  const wave = ((time - 0.6) / spread) * far;
  const walked = clamp01((time - 0.6 - spread) / trace) * (route.length - 1);
  const size = Math.min((W - 60) / COLS, (H - 104) / ROWS);
  const [x0, y0] = [(W - size * COLS) / 2, 66];
  const centre = (id: number): Pt => [x0 + ((id % COLS) + 0.5) * size, y0 + (Math.floor(id / COLS) + 0.5) * size];
  const looked = order.filter((id) => reached.get(id)! <= wave).length;
  const found = wave >= far;
  const path: Pt[] = route.slice(0, Math.floor(walked) + 1).map(centre);
  if (walked % 1 > 0) {
    const [a, b] = [centre(route[Math.floor(walked)]), centre(route[Math.ceil(walked)])];
    path.push([lerp(a[0], b[0], walked % 1), lerp(a[1], b[1], walked % 1)]);
  }
  return (
    <>
      {Array.from({ length: COLS * ROWS }, (_, id) => {
        const [x, y] = centre(id);
        const wall = MAP[Math.floor(id / COLS)][id % COLS] === "#";
        const d = reached.get(id);
        const age = d === undefined ? -1 : wave - d;
        const lit = !wall && age >= 0 && (d! <= far || id === goal);
        const pop = lit ? springOut(clamp01(age / 2.2)) : 1;
        const half = (size / 2 - 2) * pop;
        return (
          <g key={id}>
            {!wall && <rect x={n(x - size / 2 + 2)} y={n(y - size / 2 + 2)} width={n(size - 4)} height={n(size - 4)} rx={6} fill={c.ink} opacity={0.06} />}
            {(wall || lit) && <rect x={n(x - half)} y={n(y - half)} width={n(half * 2)} height={n(half * 2)} rx={6} fill={wall ? c.ink : mix(c.blue, c.purple, d! / far)} opacity={wall ? 0.72 : age < 1.4 ? 0.85 : found ? 0.24 : 0.4} />}
          </g>
        );
      })}
      {path.length > 1 && walked > 0 && <path d={line(path)} fill="none" stroke={c.orange} strokeWidth={size * 0.24} strokeLinecap="round" strokeLinejoin="round" />}
      {[start, goal].map((id, i) => {
        const [x, y] = centre(id);
        return (
          <g key={id} transform={`translate(${n(x)} ${n(y)})`}>
            <circle r={n(size * 0.4 + (i && found ? 3 * Math.sin(t * 6) : 0))} fill={i ? c.red : c.green} stroke="#fff" strokeWidth={3} />
            {i ? <path d="M-5 9V-9L8 -4L-5 1" fill="none" stroke="#fff" strokeWidth={3.4} strokeLinejoin="round" strokeLinecap="round" /> : <circle r={5.5} fill="#fff" />}
          </g>
        );
      })}
      <Label x={x0} y={44} size={29} color={found ? c.orange : c.blue} room={size * COLS - 214}>
        {time < 0.6 ? "From the green dot to the flag" : found ? `Shortest way: ${far} steps` : "Look one step further in every direction…"}
      </Label>
      <Label x={x0 + size * COLS} y={44} size={26} color={c.ink} anchor="end" opacity={0.75}>
        {Math.max(0, looked)} squares checked
      </Label>
      <Label x={W / 2} y={H - 14} size={23} color={c.ink} anchor="middle" opacity={0.7}>
        {found ? "the first path to arrive has to be the shortest" : "walls send the search round the outside"}
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

interface Move {
  /** Row (0 at the top) and position from the left, in card widths. */
  row: number;
  x: number;
}
/** Each card's place after every stage: halves split until each stands alone, then come back in order. */
const sortPlan = remember((...values: string[]) => {
  const numeric = values.every((v) => v.trim() !== "" && Number.isFinite(Number(v)));
  const before = (a: number, b: number) => (numeric ? Number(values[a]) - Number(values[b]) : values[a].localeCompare(values[b])) || a - b;
  let groups: number[][] = [values.map((_, i) => i)];
  const split: number[][][] = [groups];
  while (groups.some((g) => g.length > 1)) {
    groups = groups.flatMap((g) => (g.length > 1 ? [g.slice(0, Math.ceil(g.length / 2)), g.slice(Math.ceil(g.length / 2))] : [g]));
    split.push(groups);
  }
  // Merging undoes the splits, one level at a time.
  const merged = split.slice(0, -1).reverse().map((level) => level.map((g) => [...g].sort(before)));
  const stages = [...split, ...merged];
  const places = stages.map((level, k) => {
    const row = k < split.length ? k : 2 * (split.length - 1) - k;
    const gap = 0.5;
    const width = values.length + (level.length - 1) * gap;
    const at = new Map<number, Move & { turn: number }>();
    let x = -width / 2;
    for (const g of level) {
      g.forEach((id, turn) => at.set(id, { row, x: x + turn + 0.5, turn }));
      x += g.length + gap;
    }
    return at;
  });
  return { places, stages, splits: split.length - 1, order: values.map((_, i) => i).sort(before) };
});

/** A single number is always in order, and two ordered piles are easy to combine: just keep taking the smaller front card. */
export const mergeSort: Sim = (s) => {
  const { W, H, c, t } = s;
  const values = s.items.length > 1 ? s.items : ["38", "27", "43", "3", "9", "82", "10", "51"];
  const { places, stages, splits, order } = sortPlan(...values);
  const [splitting, merging] = [0.95, 1.9];
  const starts = places.map((_, k) => (k <= splits ? 0.5 + (k - 1) * splitting : 0.5 + splits * splitting + (k - 1 - splits) * merging));
  const end = starts[starts.length - 1] + merging;
  const time = s.scrub !== null ? s.scrub * end : s.still ? end : t % (end + 2.4);
  const stage = starts.filter((at, k) => k > 0 && time >= at).length;
  const size = Math.min(76, (W - 60) / (values.length + (values.length - 1) * 0.5 + 0.2));
  const [top, rowH] = [104, Math.min(100, 250 / splits)];
  const rank = new Map(order.map((id, i) => [id, i]));
  return (
    <>
      {/* where the cards have been */}
      {places.slice(0, Math.min(stage, splits + 1)).map((level) =>
        [...level.values()].map((m) => <rect key={`${m.row} ${m.x}`} x={n(W / 2 + (m.x - 0.44) * size)} y={n(top + m.row * rowH - size * 0.44)} width={n(size * 0.88)} height={n(size * 0.88)} rx={10} fill="none" stroke={c.ink} strokeWidth={2} strokeDasharray="4 7" opacity={0.24} />),
      )}
      {values.map((v, id) => {
        // Where it was after the last stage, and where this one takes it.
        const from = places[Math.max(0, stage - 1)].get(id)!;
        const to = places[stage].get(id)!;
        const back = stage > splits;
        // Going back up, cards are taken one at a time: always the smaller of the two in front.
        const group = stages[stage].find((g) => g.includes(id))!.length;
        const wait = back ? (to.turn / group) * (merging - 0.75) : 0;
        const u = stage === 0 ? 1 : smooth((time - starts[stage] - wait) / (back ? 0.6 : 0.7));
        const x = W / 2 + lerp(from.x, to.x, u) * size;
        const y = top + lerp(from.row, to.row, u) * rowH;
        const moving = u > 0 && u < 1;
        const tone = mix(c.blue, c.orange, rank.get(id)! / Math.max(1, values.length - 1));
        const settled = stage === places.length - 1 && u >= 1;
        return (
          <g key={id} transform={`translate(${n(x)} ${n(y)}) scale(${moving && back ? 1.08 : 1})`}>
            <rect x={n(-size * 0.44)} y={n(-size * 0.44)} width={n(size * 0.88)} height={n(size * 0.88)} rx={10} fill={c.bg} />
            <rect x={n(-size * 0.44)} y={n(-size * 0.44)} width={n(size * 0.88)} height={n(size * 0.88)} rx={10} fill={tone} fillOpacity={moving ? 0.5 : 0.28} stroke={settled ? c.green : tone} strokeWidth={3.4} />
            <Label x={0} y={size * 0.15} size={Math.min(34, (size * 1.5) / Math.max(2, v.length) + 4)} color={c.ink} anchor="middle">
              {v}
            </Label>
          </g>
        );
      })}
      <Label x={W / 2} y={46} size={31} color={stage > splits ? c.green : c.accent} anchor="middle">
        {time >= end - 0.2 ? "Sorted!" : stage > splits ? "Merge: keep taking the smaller front card" : stage === 0 ? "A pile of cards to sort" : "Split in half, and in half again"}
      </Label>
      <Label x={W / 2} y={H - 20} size={24} color={c.ink} anchor="middle" opacity={0.75}>
        {stage > splits ? "two piles that are in order are easy to combine" : stage === splits ? "a card on its own is always in order" : "small piles are easier than big ones"}
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

const BOXES = 7;
/** The sum of the letters' codes, divided by the number of boxes: what's left over is the box. */
const hashOf = (key: string) => [...key].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % BOXES;

/** No searching: the key itself tells you which box to open. */
export const hashTable: Sim = (s) => {
  const { W, H, c, t } = s;
  const keys = (s.items.length ? s.items : ["Ada", "Ben", "Cleo", "Dan", "Eve", "Finn"]).slice(0, 6);
  const each = 1.35;
  const filled = keys.length * each + 0.6;
  const total = filled + 4;
  const time = s.scrub !== null ? s.scrub * total : s.still ? filled + 2.6 : t % (total + 0.8);
  const machine: Pt = [W * 0.42, H * 0.47];
  const wanted = keys[Math.min(keys.length - 1, 2)];
  const looking = time > filled + 0.4;
  const active = looking ? wanted : keys[Math.min(keys.length - 1, Math.max(0, Math.floor((time - 0.3) / each)))];
  const [bx, by, bh] = [W * 0.66, 34, (H - 68) / BOXES];
  const bw = W - bx - 26;
  const box = (k: number): Pt => [bx, by + k * bh];
  // How far along the current key is: to the machine, through it, to its box.
  const u = looking ? clamp01((time - filled - 0.6) / 2) : clamp01((time - 0.3 - keys.indexOf(active) * each) / each);
  const inside = u > 0.34 && u < 0.62;
  const code = hashOf(active);
  const card = (x: number, y: number, text: string, color: string, k = 1) => (
    <g transform={`translate(${n(x)} ${n(y)}) scale(${Math.round(k * 100) / 100})`}>
      <rect x={-44} y={-19} width={88} height={38} rx={10} fill={c.bg} />
      <rect x={-44} y={-19} width={88} height={38} rx={10} fill={color} fillOpacity={0.24} stroke={color} strokeWidth={3} />
      <Label x={0} y={9} size={Math.min(27, 150 / Math.max(3, text.length))} color={c.ink} anchor="middle">
        {text}
      </Label>
    </g>
  );
  // Two names have to fit side by side in a drawer.
  const fits = Math.min(1, (bw - 52) / 188);
  const seat = (i: number): Pt => {
    const k = hashOf(keys[i]);
    const nth = keys.slice(0, i).filter((o) => hashOf(o) === k).length;
    return [bx + 45 + (nth + 0.5) * 94 * fits, box(k)[1] + bh / 2];
  };
  const travel = (from: Pt, to: Pt): { x: number; y: number; k: number } => {
    if (u < 0.34) {
      const k = smooth(u / 0.34);
      return { x: lerp(from[0], machine[0] - 40, k), y: lerp(from[1], machine[1], k), k: 1 - 0.4 * smooth((k - 0.7) / 0.3) };
    }
    const k = smooth((u - 0.62) / 0.38);
    return { x: lerp(machine[0] + 40, to[0], k), y: lerp(machine[1], to[1], k), k: lerp(0.6 + 0.4 * smooth(k / 0.4), fits, smooth((k - 0.4) / 0.6)) };
  };
  const turn = t * (inside ? 260 : 24);
  const gear = (x: number, y: number, r: number, dir: number) => (
    <g transform={`translate(${x} ${y}) rotate(${n(turn * dir)})`} fill={c.accent}>
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={i} x={-4} y={-r - 6} width={8} height={12} rx={2} transform={`rotate(${i * 45})`} />
      ))}
      <circle r={r} />
      <circle r={r * 0.42} fill={c.bg} />
    </g>
  );
  return (
    <>
      <Label x={W * 0.115} y={48} size={27} color={c.ink} anchor="middle" opacity={0.8}>
        names
      </Label>
      {/* the boxes */}
      {Array.from({ length: BOXES }, (_, k) => {
        const [x, y] = box(k);
        const open = k === code && u > 0.6 && time > 0.3;
        return (
          <g key={k}>
            <rect x={n(x)} y={n(y + 4)} width={n(bw)} height={n(bh - 8)} rx={11} fill={open ? c.accent : c.ink} fillOpacity={open ? 0.2 : 0.05} stroke={open ? c.accent : c.ink} strokeOpacity={open ? 1 : 0.35} strokeWidth={open ? 4 : 2.4} />
            <Label x={x + 24} y={y + bh / 2 + 10} size={30} color={open ? c.accent : c.ink} anchor="middle">
              {k}
            </Label>
          </g>
        );
      })}
      {/* the machine */}
      <path d={`M${n(W * 0.2)} ${n(machine[1])}H${n(machine[0] - 78)}M${n(machine[0] + 80)} ${n(machine[1])}H${n(bx - 12)}`} stroke={c.ink} strokeWidth={3} strokeDasharray="3 10" strokeLinecap="round" opacity={0.4} />
      <g transform={`translate(${n(machine[0] + (inside ? Math.sin(t * 46) * 2 : 0))} ${n(machine[1])})`}>
        <rect x={-76} y={-72} width={152} height={144} rx={20} fill={c.bg} />
        <rect x={-76} y={-72} width={152} height={144} rx={20} fill={c.accent} fillOpacity={0.14} stroke={c.accent} strokeWidth={4} />
        {gear(-22, 4, 20, 1)}
        {gear(23, -14, 15, -1.34)}
        {gear(21, 30, 12, -1.6)}
      </g>
      <Label x={machine[0]} y={machine[1] - 88} size={26} color={c.accent} anchor="middle">
        hash function
      </Label>
      {u > 0.42 && time > 0.3 && (
        <Label x={machine[0]} y={machine[1] + 112} size={34} color={c.ink} anchor="middle">
          {active} → {code}
        </Label>
      )}
      {/* names waiting, on their way, and in their boxes */}
      {keys.map((key, i) => {
        const start: Pt = [W * 0.115, 92 + i * ((H - 130) / keys.length)];
        const begun = time - 0.3 - i * each;
        if (begun < 0) return <g key={key}>{card(...start, key, c.blue)}</g>;
        if (begun >= each) {
          const hit = looking && key === wanted && u > 0.94;
          return <g key={key}>{card(...seat(i), key, hit ? c.green : c.blue, fits * (hit ? 1.1 + 0.04 * Math.sin(t * 7) : 1))}</g>;
        }
        if (inside) return null;
        const p = travel(start, seat(i));
        return <g key={key}>{card(p.x, p.y, key, c.orange, p.k)}</g>;
      })}
      {looking && (() => {
        const start: Pt = [W * 0.115, H * 0.47];
        const p = travel(start, [bx - 4, seat(keys.indexOf(wanted))[1]]);
        return (
          <>
            <Label x={start[0]} y={start[1] - 48} size={27} color={c.green} anchor="middle">
              where’s {wanted}?
            </Label>
            {u < 0.34 && card(p.x, p.y, wanted, c.green, p.k)}
            {u >= 0.62 && u < 0.98 && <Spark x={p.x} y={p.y} r={9} color={c.green} />}
          </>
        );
      })()}
      <Label x={W * 0.33} y={H - 20} size={25} color={looking && u > 0.94 ? c.green : c.ink} anchor="middle" opacity={0.9} room={W * 0.66 - 24}>
        {looking ? (u > 0.94 ? "found at once: no searching" : "the same sum gives the same box") : "a small sum turns each name into a box number"}
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

const numbers = (items: string[], fallback: number[], keep = 8) => {
  const given = items.map((v) => Number(v)).filter((v) => Number.isFinite(v));
  return (given.length >= 4 ? given : fallback).slice(0, keep);
};

/** Look in the middle; whatever it says, half of what's left can go. */
export const binarySearch: Sim = (s) => {
  const { W, H, c, t } = s;
  const values = numbers(s.items, [4, 11, 18, 25, 32, 41, 53, 67]).sort((a, b) => a - b);
  const last = values.length - 1;
  const looksFor = (goal: number) => {
    const looks: { lo: number; hi: number; mid: number }[] = [];
    for (let lo = 0, hi = last; lo <= hi; ) {
      const mid = (lo + hi) >> 1;
      looks.push({ lo, hi, mid });
      if (mid === goal) break;
      if (mid < goal) lo = mid + 1;
      else hi = mid - 1;
    }
    return looks;
  };
  // Look for one that takes three tries: long enough to see the idea.
  const goal = values.map((_, i) => i).sort((a, b) => Math.abs(looksFor(a).length - 3) - Math.abs(looksFor(b).length - 3) || Math.abs(a - last * 0.6) - Math.abs(b - last * 0.6))[0];
  const looks = looksFor(goal);
  const each = 1.9;
  const total = 0.9 + looks.length * each + 1.6;
  const time = s.scrub !== null ? s.scrub * (total - 0.2) : s.still ? total : t % total;
  const k = Math.min(looks.length - 1, Math.max(0, Math.floor((time - 0.9) / each)));
  const u = time < 0.9 ? 0 : (time - 0.9 - k * each) / each;
  const now = looks[k];
  const found = now.mid === goal && u > 0.4;
  const cut = now.mid === goal ? 0 : smooth((u - 0.5) / 0.4);
  const size = Math.min(92, (W - 60) / values.length);
  const X = (i: number) => W / 2 + (i - last / 2) * size;
  const y = 232;
  const kept = k + 1 < looks.length ? looks[k + 1] : now;
  const gone = (i: number) => (i < now.lo || i > now.hi ? 1 : i < kept.lo || i > kept.hi ? cut : 0);
  const [a, b] = [lerp(now.lo, kept.lo, cut), lerp(now.hi, kept.hi, cut)];
  const from = k ? looks[k - 1].mid : now.mid;
  const eye = time < 0.9 ? now.mid : lerp(from, now.mid, smooth(u / 0.25));
  const says = time < 0.9 ? `Where is ${values[goal]}?` : found ? `Found ${values[goal]} in ${k + 1} ${k ? "looks" : "look"}` : u < 0.42 ? "Look in the middle" : values[now.mid] < values[goal] ? `${values[now.mid]} is too small: drop this half` : `${values[now.mid]} is too big: drop this half`;
  return (
    <>
      <Label x={W / 2} y={62} size={36} color={found ? c.green : c.accent} anchor="middle">
        {says}
      </Label>
      {/* what's still possible */}
      <rect x={n(X(a) - size / 2)} y={y - 66} width={n((b - a + 1) * size)} height={132} rx={18} fill={c.accent} opacity={0.11} />
      <path d={`M${n(X(a) - size / 2 + 6)} ${y + 92}v12H${n(X(b) + size / 2 - 6)}v-12`} fill="none" stroke={c.accent} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
      <Label x={(X(a) + X(b)) / 2} y={y + 136} size={26} color={c.accent} anchor="middle">
        {kept.hi - kept.lo + 1 === 1 && cut > 0.5 ? "only one left" : `could be any of these ${cut > 0.5 ? kept.hi - kept.lo + 1 : now.hi - now.lo + 1}`}
      </Label>
      {values.map((v, i) => {
        const g = gone(i);
        const hit = i === now.mid && time > 0.9 && u > 0.2;
        const right = found && i === goal;
        const color = right ? c.green : hit ? c.orange : c.blue;
        return (
          <g key={i} transform={`translate(${n(X(i))} ${n(y + g * 26)}) scale(${Math.round((right ? 1.12 : 1 - g * 0.14) * 100) / 100})`} opacity={n(1 - g * 0.72)}>
            <rect x={n(-size * 0.43)} y={-46} width={n(size * 0.86)} height={92} rx={13} fill={c.bg} />
            <rect x={n(-size * 0.43)} y={-46} width={n(size * 0.86)} height={92} rx={13} fill={color} fillOpacity={hit || right ? 0.42 : 0.16} stroke={color} strokeWidth={hit || right ? 5 : 3} />
            <Label x={0} y={14} size={Math.min(42, size * 0.5)} color={c.ink} anchor="middle">
              {v}
            </Label>
          </g>
        );
      })}
      {time > 0.5 && (
        <g transform={`translate(${n(X(eye))} ${y - 92})`} stroke={found ? c.green : c.orange} strokeWidth={6} strokeLinecap="round" fill="none">
          <circle cy={-14} r={17} fill={c.bg} />
          <path d="M12 -1L24 13" />
        </g>
      )}
      <Label x={W / 2} y={H - 24} size={26} color={c.ink} anchor="middle" opacity={0.8}>
        each look halves the list: 20 looks are enough for a million
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

const PEOPLE = ["Ann", "Bo", "Cy", "Di", "Ed", "Flo", "Gus"];

/** Whoever came first is served first; everyone else moves up. */
export const queueLine: Sim = (s) => {
  const { W, H, c, t } = s;
  const names = s.items.length >= 3 ? s.items : PEOPLE;
  const each = 1.9;
  const clock = s.still ? 0.2 : t / each;
  const turn = Math.floor(clock);
  const u = clock - turn;
  const [desk, gap, y] = [W * 0.72, Math.min(112, (W * 0.72 - 70) / 5), 232];
  const colors = [c.blue, c.orange, c.purple, c.green, c.red];
  const room = 5;
  return (
    <>
      <path d={`M30 ${y + 62}H${W - 30}`} stroke={c.ink} strokeWidth={4} strokeLinecap="round" opacity={0.4} />
      {/* the desk */}
      <path d={`M${n(desk + 34)} ${y + 62}V${y - 12}H${n(desk + 128)}V${y + 62}Z`} fill={s.dark ? "#334155" : "#e2e8f0"} stroke={c.ink} strokeWidth={4} strokeLinejoin="round" />
      <path d={`M${n(desk + 24)} ${y - 12}H${n(desk + 138)}`} stroke={c.ink} strokeWidth={8} strokeLinecap="round" />
      <Label x={desk + 81} y={y + 34} size={26} color={c.ink} anchor="middle">
        served
      </Label>
      {Array.from({ length: room + 2 }, (_, i) => {
        // i = 0 is leaving, 1 is at the front, the last one is just arriving.
        const id = turn + i;
        const place = i - 1;
        // Everyone waits a moment before moving up, those further back a little longer.
        const go = i === 0 ? 1 : smooth((u - 0.34 - place * 0.075) / 0.26);
        const x = i === 0 ? desk + smooth((u - 0.02) / 0.62) * (W - desk - 44) : desk - (place + 1 - go) * gap;
        const shown = i === 0 ? 1 - smooth((u - 0.5) / 0.16) : place >= room ? go : 1;
        const hop = i > 0 && go > 0 && go < 1 ? Math.abs(Math.sin(go * Math.PI * 2)) * 7 : i === 0 && u < 0.62 ? Math.abs(Math.sin(u * 20)) * 5 : 0;
        const color = i === 0 ? c.green : colors[id % colors.length];
        return (
          <g key={id} transform={`translate(${n(x)} ${n(y - hop)})`} opacity={n(shown)}>
            <circle cy={-46} r={21} fill="#fbbf8f" stroke={c.ink} strokeWidth={3} />
            <path d="M-28 60V8Q-28 -22 0 -22Q28 -22 28 8V60Z" fill={color} stroke={c.ink} strokeWidth={3} strokeLinejoin="round" />
            <circle cx={-7} cy={-48} r={2.6} fill="#1f2937" />
            <circle cx={9} cy={-48} r={2.6} fill="#1f2937" />
            <path d={i === 0 ? "M-6 -40Q1 -32 9 -40" : "M-4 -38H7"} stroke="#1f2937" strokeWidth={2.6} strokeLinecap="round" fill="none" />
            <Label x={0} y={36} size={Math.min(26, 130 / Math.max(4, names[id % names.length].length))} color="#fff" anchor="middle">
              {names[id % names.length]}
            </Label>
            {i === 0 && (
              <g transform="translate(24 -74)">
                <circle r={17} fill={c.green} stroke="#fff" strokeWidth={3} />
                <path d="M-7 0L-2 6L8 -6" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
              </g>
            )}
          </g>
        );
      })}
      <Label x={W / 2} y={58} size={36} color={c.accent} anchor="middle">
        First in, first out
      </Label>
      <Label x={desk - (room - 0.5) * gap} y={y + 102} size={27} color={c.ink}>
        ← join at the back
      </Label>
      <Label x={desk + 6} y={y + 102} size={27} color={c.ink} anchor="middle">
        leave at the front →
      </Label>
      <Label x={W / 2} y={H - 26} size={25} color={c.ink} anchor="middle" opacity={0.75}>
        printers, web servers and call centres all work like this
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

/** What goes on last comes off first. Up, up, up, down, up, down, down, down. */
const MOVES = [1, 1, 1, 1, -1, -1, 1, -1, -1, -1];

export const stackPile: Sim = (s) => {
  const { W, H, c, t } = s;
  const names = s.items.length >= 3 ? s.items : ["open file", "type title", "add photo", "crop photo", "make bold"];
  const each = 1.35;
  const clock = s.scrub !== null ? s.scrub * MOVES.length : s.still ? 3.999 : (t / each) % (MOVES.length + 0.6);
  const [cx, foot, h, w] = [W * 0.36, H - 78, 56, 236];
  // Which plate each move puts on or takes off.
  const lives: { id: number; on: number; off: number; level: number }[] = [];
  const pile: number[] = [];
  MOVES.forEach((m, k) => {
    if (m > 0) {
      pile.push(lives.length);
      lives.push({ id: lives.length, on: k, off: Infinity, level: pile.length - 1 });
    } else lives[pile.pop()!].off = k;
  });
  const k = Math.min(MOVES.length - 1, Math.floor(clock));
  const adding = MOVES[k] > 0;
  const top = lives.filter((p) => p.on <= clock && clock < p.off).length;
  const colors = [c.blue, c.orange, c.purple, c.green, c.red];
  const who = lives.find((p) => (adding ? p.on : p.off) === k);
  return (
    <>
      <path d={`M${n(cx - w / 2 - 22)} ${foot - 5 * h - 6}V${foot + 6}H${n(cx + w / 2 + 22)}V${foot - 5 * h - 6}`} fill="none" stroke={c.ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" opacity={0.55} />
      {lives.map((p) => {
        if (clock < p.on || clock > p.off + 1) return null;
        const rest = foot - (p.level + 0.5) * h;
        const into = clamp01((clock - p.on) / 0.62);
        const out = clamp01((clock - p.off) / 0.75);
        // It drops, lands with a bounce, and later lifts away to the side.
        const drop = into < 0.6 ? (into / 0.6) ** 2 : 1 - 0.07 * Math.sin(((into - 0.6) / 0.4) * Math.PI);
        const y = lerp(34, rest, drop) - smooth(out * 1.7) * (rest - 84);
        const x = cx + easeOutCubic(clamp01((out - 0.5) / 0.5)) * W * 0.26;
        return (
          <g key={p.id} transform={`translate(${n(x)} ${n(y)})`} opacity={n(Math.min(smooth(into / 0.22), 1 - smooth((out - 0.7) / 0.3)))}>
            <rect x={-w / 2} y={n(-h / 2 + 3)} width={w} height={h - 6} rx={12} fill={c.bg} />
            <rect x={-w / 2} y={n(-h / 2 + 3)} width={w} height={h - 6} rx={12} fill={colors[p.id % 5]} fillOpacity={0.3} stroke={colors[p.id % 5]} strokeWidth={4} />
            <Label x={0} y={10} size={29} color={c.ink} anchor="middle">
              {names[p.id % names.length]}
            </Label>
          </g>
        );
      })}
      <Label x={W * 0.36} y={44} size={33} color={c.accent} anchor="middle">
        Last in, first out
      </Label>
      <Label x={W * 0.62} y={170} size={44} color={adding ? c.green : c.red}>
        {adding ? "push" : "pop"}
      </Label>
      <Label x={W * 0.62} y={208} size={27} color={c.ink}>
        {adding ? "put on top:" : "take off the top:"}
      </Label>
      <Label x={W * 0.62} y={242} size={29} color={who ? colors[who.id % 5] : c.ink}>
        {who ? names[who.id % names.length] : ""}
      </Label>
      <Label x={W * 0.62} y={310} size={25} color={c.ink} opacity={0.75}>
        {top} on the pile
      </Label>
      <Label x={W / 2} y={H - 22} size={25} color={c.ink} anchor="middle" opacity={0.75}>
        this is how “undo” knows what you did last
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

/** Go as deep as you can, then come back up and take the next branch. */
export const treeWalk: Sim = (s) => {
  const { W, H, c, t } = s;
  const names = s.items.length >= 3 ? s.items.slice(0, 7) : ["Animals", "Birds", "Mammals", "Owl", "Duck", "Cat", "Whale"];
  const count = names.length;
  const kids = (i: number) => [2 * i + 1, 2 * i + 2].filter((k) => k < count);
  const depth = (i: number) => Math.floor(Math.log2(i + 1));
  const deepest = depth(count - 1);
  const at = (i: number): Pt => {
    const d = depth(i);
    const nth = i + 1 - 2 ** d;
    return [W * 0.5 + ((nth + 0.5) / 2 ** d - 0.5) * (W - 90), 104 + d * (244 / Math.max(1, deepest))];
  };
  // The walk, down and up again, one edge at a time.
  const walk: number[] = [];
  const go = (i: number) => {
    walk.push(i);
    for (const k of kids(i)) {
      go(k);
      walk.push(i);
    }
  };
  go(0);
  const each = 0.72;
  const total = 0.8 + (walk.length - 1) * each;
  const time = s.scrub !== null ? s.scrub * total : s.still ? total : t % (total + 2.4);
  const step = clamp01((time - 0.8) / (total - 0.8)) * (walk.length - 1);
  const k = Math.min(walk.length - 2, Math.floor(step));
  const u = smooth(Math.min(1, (step - k) * 1.25));
  const [a, b] = [at(walk[k]), at(walk[k + 1])];
  const first = new Map<number, number>();
  walk.forEach((id, i) => first.has(id) || first.set(id, i));
  const order = [...first.keys()];
  const reached = (i: number) => step + 0.18 >= first.get(i)!;
  const wide = Math.min(128, (W - 100) / 2 ** deepest - 14);
  return (
    <>
      {names.map((_, i) => kids(i).map((q) => {
        const [p, r] = [at(i), at(q)];
        const used = reached(q);
        return <path key={q} d={`M${n(p[0])} ${n(p[1])}C${n(p[0])} ${n((p[1] + r[1]) / 2)} ${n(r[0])} ${n((p[1] + r[1]) / 2)} ${n(r[0])} ${n(r[1])}`} fill="none" stroke={used ? c.accent : c.ink} strokeWidth={used ? 5.5 : 3.4} strokeLinecap="round" opacity={used ? 0.85 : 0.3} />;
      }))}
      {step < walk.length - 1 && time > 0.4 && (() => {
        // Along the branch, on the same curve it's drawn with.
        const down = b[1] > a[1];
        const [p, r] = down ? [a, b] : [b, a];
        const v = down ? u : 1 - u;
        const my = (p[1] + r[1]) / 2;
        const bez = (p0: number, p1: number, p2: number, p3: number) => (1 - v) ** 3 * p0 + 3 * (1 - v) ** 2 * v * p1 + 3 * (1 - v) * v * v * p2 + v ** 3 * p3;
        return <Spark x={bez(p[0], p[0], r[0], r[0])} y={bez(p[1], my, my, r[1])} r={11} color={c.orange} />;
      })()}
      {names.map((name, i) => {
        const [x, y] = at(i);
        const on = reached(i);
        const pop = on ? 1 + 0.12 * Math.sin(Math.PI * clamp01((step - first.get(i)! + 0.18) / 0.8)) : 1;
        return (
          <g key={i} transform={`translate(${n(x)} ${n(y)}) scale(${Math.round(pop * 100) / 100})`}>
            <rect x={n(-wide / 2)} y={-25} width={n(wide)} height={50} rx={15} fill={c.bg} />
            <rect x={n(-wide / 2)} y={-25} width={n(wide)} height={50} rx={15} fill={on ? c.accent : c.ink} fillOpacity={on ? 0.3 : 0.06} stroke={on ? c.accent : c.ink} strokeWidth={on ? 4 : 2.8} strokeOpacity={on ? 1 : 0.5} />
            <Label x={0} y={9} size={Math.min(28, (wide * 1.9) / Math.max(4, name.length))} color={c.ink} anchor="middle">
              {name}
            </Label>
            {on && (
              <g transform={`translate(${n(-wide / 2 + 2)} -25)`}>
                <circle r={15} fill={c.accent} stroke="#fff" strokeWidth={2.4} />
                <Label x={0} y={8} size={22} color="#fff" anchor="middle">
                  {order.indexOf(i) + 1}
                </Label>
              </g>
            )}
          </g>
        );
      })}
      <Label x={W / 2} y={46} size={31} color={c.accent} anchor="middle">
        {step >= walk.length - 1 ? `All ${count} visited` : b[1] > a[1] ? "Go down…" : "…back up, and try the next branch"}
      </Label>
      <Label x={W / 2} y={H - 22} size={25} color={c.ink} anchor="middle" opacity={0.75}>
        folders, family trees and web pages are all trees like this
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

/** Every comparison bubble sort makes, and the order of the bars before it. */
const bubbles = remember((...values: number[]) => {
  const order = values.map((_, i) => i);
  const steps: { order: number[]; i: number; swap: boolean; sorted: number }[] = [];
  for (let end = order.length - 1; end > 0; end--) {
    let moved = false;
    for (let i = 0; i < end; i++) {
      const swap = values[order[i]] > values[order[i + 1]];
      steps.push({ order: [...order], i, swap, sorted: order.length - 1 - end });
      if (swap) [order[i], order[i + 1], moved] = [order[i + 1], order[i], true];
    }
    if (!moved) break;
  }
  return { steps, final: order };
});

/** Compare neighbours, swap them if they're the wrong way round, and the biggest bubbles to the end. */
export const bubbleSort: Sim = (s) => {
  const { W, H, c, t } = s;
  const values = numbers(s.items, [64, 28, 72, 18, 52, 36], 7);
  const { steps, final } = bubbles(...values);
  const each = 0.72;
  const total = 0.7 + steps.length * each;
  const time = s.scrub !== null ? s.scrub * total : s.still ? total : t % (total + 2.4);
  const k = Math.floor((time - 0.7) / each);
  const done = k >= steps.length;
  const step = k >= 0 && !done ? steps[k] : null;
  const u = step ? (time - 0.7 - k * each) / each : 0;
  const order = step ? step.order : done ? final : values.map((_, i) => i);
  const most = Math.max(...values, 1);
  const wide = Math.min(104, (W - 80) / values.length);
  const foot = H - 74;
  const X = (i: number) => W / 2 + (i - (values.length - 1) / 2) * wide;
  const swap = step?.swap ? smooth((u - 0.28) / 0.62) : 0;
  return (
    <>
      <path d={`M36 ${foot}H${W - 36}`} stroke={c.ink} strokeWidth={4} strokeLinecap="round" opacity={0.4} />
      {values.map((v, id) => {
        const i = order.indexOf(id);
        const mine = step && (i === step.i || i === step.i + 1);
        // While they swap, one passes in front of the other.
        const dir = step && i === step.i ? 1 : -1;
        const x = X(i) + (mine ? dir * swap * wide : 0);
        const lift = mine ? Math.sin(Math.PI * swap) * (dir > 0 ? 26 : -4) : 0;
        const h = 34 + (Math.max(0, v) / most) * 226;
        const settled = done || (step ? i > values.length - 1 - step.sorted : false);
        const color = settled ? c.green : mine ? c.orange : c.accent;
        return (
          <g key={id} transform={`translate(${n(x)} ${n(foot - lift)})`}>
            <rect x={n(-wide * 0.41)} y={n(-h)} width={n(wide * 0.82)} height={n(h)} rx={11} fill={c.bg} />
            <rect x={n(-wide * 0.41)} y={n(-h)} width={n(wide * 0.82)} height={n(h)} rx={11} fill={color} fillOpacity={mine ? 0.72 : 0.5} stroke={color} strokeWidth={3.4} />
            <Label x={0} y={-14} size={Math.min(33, wide * 0.4)} color={c.ink} anchor="middle">
              {v}
            </Label>
          </g>
        );
      })}
      {step && (
        <path d={`M${n(X(step.i))} ${foot + 13}V${foot + 23}H${n(X(step.i + 1))}V${foot + 13}`} fill="none" stroke={c.orange} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
      )}
      <Label x={W / 2} y={52} size={33} color={done ? c.green : step?.swap ? c.orange : c.accent} anchor="middle">
        {done ? "Sorted!" : !step ? "Put these in order" : step.swap ? `${values[order[step.i]]} is bigger than ${values[order[step.i + 1]]}: swap` : `${values[order[step.i]]} and ${values[order[step.i + 1]]} are fine`}
      </Label>
      <Label x={W / 2} y={H - 18} size={25} color={c.ink} anchor="middle" opacity={0.75}>
        {done ? `${steps.length} comparisons` : "the biggest one bubbles to the end each time"}
      </Label>
    </>
  );
};
