"use client";

import { clamp01, smooth, springOut } from "@/lib/board/anim";
import { Arrow, Label, lerp, line, mix, n, remember, Spark, type Pt, type Sim } from "./kit";

/* ------------------------------------------------------------------ */

/** How wrong a network is for one setting of a weight, from 0 to 1. It has a small dip on the way to the best one. */
const loss = (w: number) => 0.06 + 0.86 * (w - 0.64) ** 2 * 2.6 + 0.035 * Math.sin(w * 17 + 0.6);
const slope = (w: number) => (loss(w + 0.001) - loss(w - 0.001)) / 0.002;
const RATES = [
  { rate: 0.13, name: "a good step size", says: "each step follows the slope down" },
  { rate: 0.022, name: "steps too small", says: "it gets there, but takes forever" },
  { rate: 0.425, name: "steps too big", says: "it jumps right over the lowest point" },
];
const FIRST = 0.06;
const STEPS = 11;

/** Feel which way is down, take a step that way, and repeat: that's how a network is trained. */
export const gradientDescent: Sim = (s) => {
  const { W, H, c, t } = s;
  const each = 0.95;
  const run = (STEPS + 1.6) * each;
  const which = s.scrub !== null ? -1 : Math.floor(t / run) % RATES.length;
  const rate = s.scrub !== null ? 0.02 + 0.42 * s.scrub ** 1.6 : s.still ? RATES[0].rate : RATES[which].rate;
  const kind = which >= 0 ? RATES[which] : rate < 0.045 ? RATES[1] : rate > 0.34 ? RATES[2] : RATES[0];
  const clock = s.still ? 3.5 : Math.min(STEPS - 0.001, (t % run) / each);
  const done = Math.floor(clock);
  const u = clock - done;
  // Every place it has stood.
  const spots = [FIRST];
  for (let i = 0; i < STEPS; i++) spots.push(Math.min(1.02, Math.max(-0.02, spots[i] - rate * slope(spots[i]))));
  const stride = smooth((u - 0.34) / 0.6);
  const w = lerp(spots[done], spots[done + 1], stride);

  const [x0, x1, top, foot] = [34, W * 0.62, 92, H - 62];
  const X = (v: number) => lerp(x0 + 14, x1 - 14, v);
  const Y = (v: number) => foot - 18 - v * (foot - top - 18);
  const hill = Array.from({ length: 61 }, (_, i): Pt => [X(-0.03 + (i / 60) * 1.06), Y(loss(-0.03 + (i / 60) * 1.06))]);
  // The ball leaps when a step is long.
  const far = Math.abs(spots[done + 1] - spots[done]);
  const straight = lerp(Y(loss(spots[done])), Y(loss(spots[done + 1])), stride);
  const hop = far > 0.2 ? Math.min(straight - 80 * Math.sin(Math.PI * stride) * far, Y(loss(w)) - 1) : Y(loss(w));
  const ball: Pt = [X(w), hop - 17];
  const steep = slope(spots[done]);
  const run2 = 62 / Math.hypot(1, (steep * (Y(0) - Y(1))) / (X(1) - X(0)));
  const rise = (steep * (Y(0) - Y(1)) * run2) / (X(1) - X(0));
  const [sx, sy] = [X(spots[done]), Y(loss(spots[done]))];
  const feel = clamp01(u / 0.14) * (1 - smooth((u - 0.4) / 0.2));

  const [gx, gw, gTop, gFoot] = [W * 0.69, W - W * 0.69 - 30, 150, H - 92];
  const GX = (k: number) => gx + (k / STEPS) * gw;
  const GY = (v: number) => gFoot - clamp01(v) * (gFoot - gTop);
  const history = spots.slice(0, done + 1).map((v, i): Pt => [GX(i), GY(loss(v))]);
  history.push([GX(clock), GY(loss(w))]);
  return (
    <>
      <path d={`${line(hill)}V${foot}H${n(hill[0][0])}Z`} fill={c.blue} opacity={s.dark ? 0.2 : 0.13} />
      <path d={line(hill)} fill="none" stroke={c.blue} strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" />
      <path d={`M${x0} ${top - 26}V${foot}H${n(x1)}`} fill="none" stroke={c.ink} strokeWidth={3} strokeLinecap="round" opacity={0.55} />
      <Label x={x0 + 10} y={top - 34} size={25} color={c.ink} opacity={0.8}>
        how wrong it is
      </Label>
      <Label x={(x0 + x1) / 2} y={H - 26} size={25} color={c.ink} anchor="middle" opacity={0.8}>
        one of the network’s settings →
      </Label>
      {/* the best place */}
      <g transform={`translate(${n(X(0.615))} ${n(Y(loss(0.615)))})`}>
        <path d="M0 0V-44" stroke={c.green} strokeWidth={4} strokeLinecap="round" opacity={0.9} />
        <path d={`M2 -44Q14 ${n(-46 + 3 * Math.sin(t * 4))} 26 -36Q14 ${n(-28 + 3 * Math.sin(t * 4 + 1))} 2 -24Z`} fill={c.green} />
      </g>
      {spots.slice(0, done + 1).map((v, i) => (
        <circle key={i} cx={n(X(v))} cy={n(Y(loss(v)))} r={6} fill={c.orange} opacity={0.45} />
      ))}
      {/* feeling the slope */}
      {feel > 0.02 && Math.abs(steep) > 0.02 && (
        <g opacity={n(feel)}>
          <path d={line([[sx - run2, sy + rise], [sx + run2, sy - rise]])} stroke={c.ink} strokeWidth={3.4} strokeLinecap="round" strokeDasharray="9 7" />
          <Arrow from={[sx, sy - 48]} to={[sx - Math.sign(steep) * (26 + Math.min(60, Math.abs(steep) * 34)), sy - 48]} color={c.orange} width={6} head={15} />
        </g>
      )}
      <circle cx={n(ball[0])} cy={n(ball[1])} r={17} fill={c.orange} stroke={s.dark ? "rgba(255,255,255,0.7)" : "#fff"} strokeWidth={3} />
      <circle cx={n(ball[0] - 5)} cy={n(ball[1] - 5)} r={4.6} fill="#fff" opacity={0.75} />

      <Label x={gx + gw / 2} y={62} size={31} color={kind === RATES[0] ? c.green : c.red} anchor="middle">
        {kind.name}
      </Label>
      <Label x={gx + gw / 2} y={120} size={24} color={c.ink} anchor="middle" opacity={0.8}>
        error after each step
      </Label>
      <path d={`M${n(gx)} ${gTop - 8}V${gFoot}H${n(gx + gw)}`} fill="none" stroke={c.ink} strokeWidth={3} strokeLinecap="round" opacity={0.55} />
      <path d={`${line(history)}V${gFoot}H${n(gx)}Z`} fill={c.accent} opacity={0.16} />
      <path d={line(history)} fill="none" stroke={c.accent} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
      {history.slice(0, -1).map(([x, y], i) => (
        <circle key={i} cx={n(x)} cy={n(y)} r={5} fill={c.accent} />
      ))}
      <Label x={gx + gw / 2} y={gFoot + 36} size={25} color={c.ink} anchor="middle">
        step {done + 1} of {STEPS}
      </Label>
      <Label x={W - 28} y={H - 22} size={24} color={c.ink} anchor="end" opacity={0.75}>
        {kind.says}
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

const NODES: Record<string, Pt> = { a: [0.06, 0.5], b: [0.26, 0.16], c: [0.28, 0.8], d: [0.5, 0.42], e: [0.55, 0.94], f: [0.7, 0.1], g: [0.78, 0.66], z: [0.96, 0.44] };
const CABLES = ["ab", "ac", "ad", "bd", "bf", "cd", "ce", "df", "dg", "eg", "fz", "gz", "fg"];
/** Some cables are slower than others, so packets overtake each other. */
const SLOW = ["ab", "ce", "eg"];
/** The way each packet goes: routers send it wherever the line is free. With the middle one down, they go round. */
const ROUTES = ["abfz", "adgz", "acegz", "adfz", "abfgz", "adgz"];
const DETOURS = ["abfz", "acegz", "abfgz", "acegz", "abfz", "acegz"];
const LETTERS = ["HI", "SA", "M,", "SE", "E", "YOU"];

/** Messages travel in numbered pieces. They may take different roads and arrive out of order: the numbers put them right. */
export const internetPackets: Sim = (s) => {
  const { W, H, c, t } = s;
  const loop = 11;
  const round = Math.floor(t / loop);
  const cut = s.scrub !== null ? s.scrub > 0.5 : round % 2 === 1;
  const time = s.still ? 3.2 : t % loop;
  const [nx, ny, nw, nh] = [W * 0.2, 74, W * 0.6, 272];
  const at = (id: string): Pt => [nx + NODES[id][0] * nw, ny + NODES[id][1] * nh];
  const broken = (id: string) => cut && id.includes("d");
  const trips = LETTERS.map((_, i) => {
    const route = (cut ? DETOURS : ROUTES)[i];
    const leaves = 1 + i * 0.42;
    let clock = leaves + 0.35;
    const hops = [...route].slice(1).map((id, k) => {
      const [a, b] = [at(route[k]), at(id)];
      const took = Math.hypot(b[0] - a[0], b[1] - a[1]) / (nw * (SLOW.includes(route[k] + id) ? 0.25 : 0.48));
      const from = clock;
      clock += took + 0.1; // a moment at each router
      return { a, b, from, to: from + took };
    });
    return { leaves, hops, lands: clock };
  });
  const order = trips.map((p, i) => ({ i, at: p.lands })).sort((a, b) => a.at - b.at).map((p) => p.i);
  const allIn = Math.max(...trips.map((p) => p.lands)) + 0.5;
  const colors = [c.blue, c.orange, c.green, c.purple, c.red, s.dark ? "#22d3ee" : "#0e7490"];
  const slot = (side: "from" | "to", i: number): Pt => [side === "from" ? W * 0.095 : W * 0.905, 116 + i * 36];
  const chip = (i: number, x: number, y: number, k = 1) => (
    <g transform={`translate(${n(x)} ${n(y)}) scale(${Math.round(k * 100) / 100})`}>
      <rect x={-19} y={-15} width={38} height={30} rx={7} fill={colors[i]} stroke={s.dark ? "rgba(255,255,255,0.5)" : "#fff"} strokeWidth={2} />
      <text y={9} fontSize={25} fontWeight={700} fill="#fff" textAnchor="middle" className="board-text">
        {i + 1}
      </text>
    </g>
  );
  const screen = (x: number) => (
    <g>
      <rect x={n(x - 58)} y={88} width={116} height={238} rx={13} fill={c.bg} fillOpacity={0.7} stroke={c.ink} strokeWidth={4} />
      <path d={`M${n(x - 28)} 346H${n(x + 28)}M${n(x)} 328V344`} stroke={c.ink} strokeWidth={6} strokeLinecap="round" />
    </g>
  );
  return (
    <>
      {CABLES.map((id) => {
        const [a, b] = [at(id[0]), at(id[1])];
        const dead = broken(id);
        const busy = trips.some((p, i) => p.hops.some((h) => time >= h.from && time <= h.to && (cut ? DETOURS : ROUTES)[i].includes(id)));
        return <line key={id} x1={n(a[0])} y1={n(a[1])} x2={n(b[0])} y2={n(b[1])} stroke={dead ? c.red : c.ink} strokeWidth={busy ? 4.4 : 3} strokeLinecap="round" strokeDasharray={dead ? "4 13" : undefined} opacity={dead ? 0.55 : busy ? 0.5 : 0.25} />;
      })}
      <path d={`M${n(W * 0.095 + 60)} ${n(at("a")[1])}H${n(at("a")[0])}M${n(at("z")[0])} ${n(at("z")[1])}H${n(W * 0.905 - 60)}`} stroke={c.ink} strokeWidth={3} opacity={0.3} />
      {Object.keys(NODES).map((id) => {
        const [x, y] = at(id);
        const dead = cut && id === "d";
        const here = trips.some((p) => p.hops.some((h) => time >= h.to - 0.05 && time < h.to + 0.14 && h.b[0] === x && h.b[1] === y));
        return (
          <g key={id} transform={`translate(${n(x)} ${n(y)})`}>
            {here && <circle r={30} fill={c.accent} opacity={0.22} />}
            <rect x={-21} y={-15} width={42} height={30} rx={8} fill={c.bg} stroke={dead ? c.red : c.ink} strokeWidth={3.2} />
            <circle cx={-10} r={3.4} fill={dead ? c.red : c.green} opacity={dead ? 1 : 0.5 + 0.5 * Math.sin(t * 9 + x)} />
            <path d="M-1 0H12" stroke={dead ? c.red : c.ink} strokeWidth={3} strokeLinecap="round" opacity={0.7} />
            {dead && <path d="M-14 -14L14 14M14 -14L-14 14" stroke={c.red} strokeWidth={5} strokeLinecap="round" />}
          </g>
        );
      })}
      {screen(W * 0.095)}
      {screen(W * 0.905)}
      {trips.map((p, i) => {
        const home = slot("from", i);
        const goal = slot("to", i);
        const word = (x: number, y: number) => (
          <Label x={x + 27} y={y + 9} size={23} color={c.ink}>
            {LETTERS[i]}
          </Label>
        );
        const seat = (q: Pt): Pt => [q[0] - 26, q[1]];
        if (time < p.leaves) return <g key={i}>{chip(i, ...seat(home))}{word(...seat(home))}</g>;
        if (time < p.hops[0].from) {
          const k = smooth((time - p.leaves) / (p.hops[0].from - p.leaves));
          const [x, y] = [lerp(seat(home)[0], p.hops[0].a[0], k), lerp(home[1], p.hops[0].a[1], k)];
          return <g key={i}>{chip(i, x, y)}</g>;
        }
        if (time < p.lands) {
          const h = p.hops.find((q) => time <= q.to + 0.1) ?? p.hops[p.hops.length - 1];
          const k = smooth(clamp01((time - h.from) / (h.to - h.from)));
          return <g key={i}>{chip(i, lerp(h.a[0], h.b[0], k), lerp(h.a[1], h.b[1], k), 0.94)}</g>;
        }
        const k = smooth((time - p.lands) / 0.4);
        const from = at("z");
        const q: Pt = [lerp(from[0], seat(goal)[0], k), lerp(from[1], goal[1], k)];
        return <g key={i}>{chip(i, ...q)}{k > 0.95 && word(...q)}</g>;
      })}
      <Label x={W * 0.095} y={62} size={26} color={c.ink} anchor="middle">
        you
      </Label>
      <Label x={W * 0.905} y={62} size={26} color={time > allIn ? c.green : c.ink} anchor="middle">
        {time > allIn ? "✓ complete" : "Sam"}
      </Label>
      <Label x={W / 2} y={46} size={29} color={cut ? c.red : c.accent} anchor="middle">
        {cut ? "One router is down: packets go round it" : "Each packet finds its own way"}
      </Label>
      <Label x={W / 2} y={H - 56} size={27} color={c.ink} anchor="middle">
        {time < 1 ? "a message is cut into numbered packets" : time > allIn ? "the numbers put it back in order" : `arrived in this order: ${order.filter((i) => trips[i].lands <= time).map((i) => i + 1).join("  ") || "…"}`}
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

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
      <Label x={x0} y={44} size={29} color={found ? c.orange : c.blue}>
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
  const seat = (i: number): Pt => {
    const k = hashOf(keys[i]);
    const nth = keys.slice(0, i).filter((o) => hashOf(o) === k).length;
    return [bx + 92 + nth * 94, box(k)[1] + bh / 2];
  };
  const travel = (from: Pt, to: Pt): { x: number; y: number; k: number } => {
    if (u < 0.34) {
      const k = smooth(u / 0.34);
      return { x: lerp(from[0], machine[0] - 40, k), y: lerp(from[1], machine[1], k), k: 1 - 0.4 * smooth((k - 0.7) / 0.3) };
    }
    const k = smooth((u - 0.62) / 0.38);
    return { x: lerp(machine[0] + 40, to[0], k), y: lerp(machine[1], to[1], k), k: 0.6 + 0.4 * smooth(k / 0.4) };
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
          return <g key={key}>{card(...seat(i), key, hit ? c.green : c.blue, hit ? 1.1 + 0.04 * Math.sin(t * 7) : 1)}</g>;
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
      <Label x={W * 0.33} y={H - 20} size={25} color={looking && u > 0.94 ? c.green : c.ink} anchor="middle" opacity={0.9}>
        {looking ? (u > 0.94 ? "found at once: no searching" : "the same sum gives the same box") : "a small sum turns each name into a box number"}
      </Label>
    </>
  );
};
