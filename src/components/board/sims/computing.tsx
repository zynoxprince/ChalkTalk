"use client";

import { clamp01, smooth } from "@/lib/board/anim";
import { Arrow, Label, lerp, line, mix, n, type Pt, type Sim } from "./kit";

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
  // Three step sizes in turn, unless it was asked to get it right.
  const which = s.scrub !== null ? -1 : s.items.some((i) => /right|good/i.test(i)) ? 0 : Math.floor(t / run) % RATES.length;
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

      <Label x={gx + gw / 2} y={44} size={31} color={kind === RATES[0] ? c.green : c.red} anchor="middle">
        {kind.name}
      </Label>
      <Label x={gx + gw / 2} y={74} size={23} color={c.ink} anchor="middle" opacity={0.75} room={2 * (W - 12 - gx - gw / 2)}>
        {kind.says}
      </Label>
      <Label x={gx + gw / 2} y={122} size={24} color={c.ink} anchor="middle" opacity={0.8}>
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

const SMALL = new Set("a an the on in at to of and or but so is was are were be been it its he she they them his her this that because as for with by from".split(" "));
const STANDS_FOR = new Set("it its he she they them him her this that".split(" "));
const BEFORE_NOUN = new Set("a an the my your his her its our their".split(" "));

/** Roughly how much each earlier word matters to word i, adding up to 1. A pronoun looks for the thing it stands for. */
function attentionOf(words: string[], i: number): number[] {
  const plain = words.map((w) => w.toLowerCase().replace(/[^a-z0-9']/g, ""));
  const noun = (j: number) => !SMALL.has(plain[j]) && (j === 0 || BEFORE_NOUN.has(plain[j - 1]));
  const nouns = plain.map((_, j) => j).filter((j) => j < i && noun(j));
  const meant = nouns.length ? nouns[STANDS_FOR.has(plain[i]) ? 0 : nouns.length - 1] : plain.findIndex((w, j) => j < i && !SMALL.has(w));
  const score = words.map((_, j) => (j > i ? 0 : 0.35 + (j === i ? 0.7 : 0.5 / (i - j)) + (SMALL.has(plain[j]) ? 0 : 0.7) + (j === meant ? (STANDS_FOR.has(plain[i]) ? 4.6 : SMALL.has(plain[i]) ? 0.8 : 2.6) : 0)));
  const sum = score.reduce((a, b) => a + b, 0);
  return score.map((v) => v / sum);
}

/** A language model reads each word by looking back at the ones before it, and at some much more than others. */
export const attention: Sim = (s) => {
  const { W, H, c, t } = s;
  const words = s.items.length >= 3 ? s.items : ["The", "cat", "slept", "because", "it", "was", "tired"];
  // Start with the word that has something to look up.
  const star = Math.max(2, words.findIndex((w, i) => i > 1 && STANDS_FOR.has(w.toLowerCase())));
  const turns = words.map((_, i) => i).filter((i) => i > 1);
  const each = 3.1;
  const k = s.still ? 0 : Math.floor(t / each);
  const i = turns[(turns.indexOf(star) + k) % turns.length];
  const u = s.still ? 0.6 : (t / each) % 1;
  const weights = attentionOf(words, i);
  const show = smooth(u / 0.24) * (1 - smooth((u - 0.93) / 0.07));
  // Words take the room they need.
  const size = Math.min(32, (W - 60) / (words.join("").length * 0.5 + words.length * 1.25));
  const wide = words.map((w) => w.length * size * 0.5 + size * 1.05);
  const gap = Math.min(18, (W - 50 - wide.reduce((a, b) => a + b, 0)) / Math.max(1, words.length - 1));
  let left = (W - wide.reduce((a, b) => a + b, 0) - gap * (words.length - 1)) / 2;
  const X = wide.map((w) => {
    const x = left + w / 2;
    left += w + gap;
    return x;
  });
  const y = 282;
  const most = weights.reduce((best, w, j) => (j !== i && w > weights[best === i ? j : best] ? j : best), i === 0 ? 0 : i - 1);
  return (
    <>
      {weights.map((w, j) => {
        if (j >= i) return null;
        const high = 46 + Math.min(150, Math.abs(X[i] - X[j]) * 0.42);
        const from: Pt = [X[i], y - 34];
        const to: Pt = [X[j], y - 34];
        const top = y - 34 - high * 1.3;
        const d = `M${n(from[0])} ${from[1]}C${n(from[0])} ${n(top)} ${n(to[0])} ${n(top)} ${n(to[0])} ${to[1]}`;
        const strong = j === most;
        const bez = (q: number): Pt => {
          const [a, b, e, f] = [(1 - q) ** 3, 3 * (1 - q) ** 2 * q, 3 * (1 - q) * q * q, q ** 3];
          return [(a + b) * to[0] + (e + f) * from[0], (a + f) * to[1] + (b + e) * top];
        };
        const p = bez((t * 0.7 + j * 0.31) % 1);
        return (
          <g key={`${i} ${j}`} fill="none" strokeLinecap="round">
            <path d={d} stroke={strong ? c.accent : c.blue} strokeWidth={n(2 + w * 24)} opacity={strong ? 0.85 : 0.4} pathLength={1} strokeDasharray="1 1" strokeDashoffset={Math.round((1 - show) * 1000) / 1000} />
            {show > 0.95 && w > 0.06 && <circle cx={n(p[0])} cy={n(p[1])} r={n(4 + w * 7)} fill="#fff" stroke={strong ? c.accent : c.blue} strokeWidth={3} />}
          </g>
        );
      })}
      {words.map((w, j) => {
        const asking = j === i;
        const color = asking ? c.orange : j === most ? c.accent : c.blue;
        const near = asking ? show : j < i ? show * Math.min(1, weights[j] * 2.6) : 0;
        const bar = j <= i ? weights[j] * 118 * show : 0;
        return (
          <g key={j}>
            <rect x={n(X[j] - wide[j] / 2)} y={y - 30} width={n(wide[j])} height={60} rx={14} fill={c.bg} />
            <rect x={n(X[j] - wide[j] / 2)} y={y - 30} width={n(wide[j])} height={60} rx={14} fill={color} fillOpacity={n(0.08 + near * 0.34)} stroke={color} strokeWidth={asking ? 5 : 3} opacity={j > i ? 0.35 : 1} />
            <Label x={X[j]} y={y + size * 0.32} size={size} color={c.ink} anchor="middle" opacity={j > i ? 0.4 : 1}>
              {w}
            </Label>
            {j <= i && !asking && (
              <>
                <rect x={n(X[j] - 13)} y={y + 40} width={26} height={n(Math.max(2, bar))} rx={5} fill={color} opacity={0.75} />
                <Label x={X[j]} y={y + 64 + bar} size={23} color={color} anchor="middle" opacity={show}>
                  {Math.round(weights[j] * 100)}%
                </Label>
              </>
            )}
          </g>
        );
      })}
      <Label x={W / 2} y={46} size={30} color={c.ink} anchor="middle">
        <tspan fill={c.orange}>“{words[i]}”</tspan> looks back, mostly at <tspan fill={c.accent}>“{words[most]}”</tspan>
      </Label>
      <Label x={W / 2} y={H - 20} size={25} color={c.ink} anchor="middle" opacity={0.75}>
        {STANDS_FOR.has(words[i].toLowerCase()) ? `that’s how it knows what “${words[i]}” means` : "each word takes its meaning from the words before it"}
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

const NOISE = "x7#Qp!9&zK%4@vR2";
const PLAIN = "HELLO";

/** Anyone may have Ben's open padlock. Once it's shut, only Ben's own key opens it, so whoever carries it can't read it. */
export const encryption: Sim = (s) => {
  const { W, H, c, t } = s;
  const loop = 11;
  const time = s.scrub !== null ? s.scrub * 9.5 : s.still ? 5.6 : t % loop;
  const [ann, ben, y] = [W * 0.11, W * 0.89, 196];
  const u = (from: number, long: number) => smooth((time - from) / long);
  const lockX = lerp(ben - 74, W * 0.27, u(0.5, 1.7));
  const boxX = lerp(W * 0.27, W * 0.7, u(3.5, 2.8));
  const shut = u(2.5, 0.35);
  const opened = u(7.1, 0.4);
  const scrambled = clamp01((time - 2.7) / 0.7) - clamp01((time - 7.3) / 0.7);
  const text = [...PLAIN].map((ch, i) => (scrambled * PLAIN.length > i + 0.5 ? NOISE[(i * 5 + (scrambled < 1 ? Math.floor(t * 14) : 0)) % NOISE.length] : ch)).join("");
  const travelling = time > 3.5 && time < 6.3;
  const spying = clamp01(1 - Math.abs(boxX - W / 2) / (W * 0.13)) * (time > 3.4 && time < 6.6 ? 1 : 0);
  const person = (x: number, name: string, color: string, happy: boolean) => (
    <g transform={`translate(${n(x)} ${y})`}>
      <circle cy={-46} r={31} fill="#fbbf8f" stroke={c.ink} strokeWidth={3.4} />
      <circle cx={-10} cy={-49} r={3.4} fill="#1f2937" />
      <circle cx={11} cy={-49} r={3.4} fill="#1f2937" />
      <path d={happy ? "M-11 -36Q1 -22 12 -36" : "M-8 -33H9"} stroke="#1f2937" strokeWidth={3.4} fill="none" strokeLinecap="round" />
      <path d="M-46 84V30Q-46 -10 0 -10Q46 -10 46 30V84Z" fill={color} stroke={c.ink} strokeWidth={3.4} strokeLinejoin="round" />
      <Label x={0} y={52} size={30} color="#fff" anchor="middle">
        {name}
      </Label>
    </g>
  );
  const padlock = (x: number, py: number, closed: number, k = 1) => (
    <g transform={`translate(${n(x)} ${n(py)}) scale(${k})`}>
      <path d="M-14 -4V-20A14 14 0 0 1 14 -20V-4" fill="none" stroke={s.dark ? "#cbd5e1" : "#64748b"} strokeWidth={7} strokeLinecap="round" transform={`translate(0 ${n(-11 * (1 - closed))}) rotate(${n(-24 * (1 - closed))} -14 -4)`} />
      <rect x={-23} y={-7} width={46} height={37} rx={8} fill="#f59e0b" stroke={c.ink} strokeWidth={3} />
      <circle cy={8} r={5} fill="#1f2937" />
      <path d="M0 8V18" stroke="#1f2937" strokeWidth={5} strokeLinecap="round" />
    </g>
  );
  const keyX = lerp(ben - 62, W * 0.7 + 2, u(6.3, 0.6));
  const says =
    time < 2.3 ? ["Ben hands out open padlocks. Anyone may have one.", c.orange] : time < 3.5 ? ["Ann locks her message with it", c.orange] : time < 6.3 ? ["On the way, it’s nonsense to everyone", c.red] : time < 7.6 ? ["Only Ben has the key", c.green] : ["Hello, Ben!", c.green];
  return (
    <>
      <path d={`M${n(ann + 56)} ${y + 20}H${n(ben - 56)}`} stroke={c.ink} strokeWidth={4} strokeDasharray="3 13" strokeLinecap="round" opacity={0.4} />
      {person(ann, "Ann", c.blue, true)}
      {person(ben, "Ben", c.green, time > 7.6)}
      {/* someone listening in */}
      <g transform={`translate(${W / 2} ${n(y + 150 - spying * 10)})`}>
        <path d="M-52 70Q-52 14 0 14Q52 14 52 70Z" fill={s.dark ? "#475569" : "#334155"} stroke={c.ink} strokeWidth={3.4} />
        <circle cy={-6} r={27} fill="#fbbf8f" stroke={c.ink} strokeWidth={3.4} />
        <path d="M-42 -20H42M-26 -22Q-24 -48 0 -46Q24 -48 26 -22Z" fill={s.dark ? "#1e293b" : "#1f2937"} stroke={c.ink} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
        <rect x={-22} y={-14} width={19} height={12} rx={5} fill="#1f2937" />
        <rect x={3} y={-14} width={19} height={12} rx={5} fill="#1f2937" />
        <path d={spying > 0.3 ? "M-7 9Q1 2 9 9" : "M-7 7H8"} stroke="#1f2937" strokeWidth={3} fill="none" strokeLinecap="round" />
        {spying > 0.05 &&
          [-1, 0, 1].map((k) => (
            <Label key={k} x={k * 44} y={-62 + Math.abs(k) * 12} size={34} color={c.red} anchor="middle" opacity={n(spying)}>
              ?
            </Label>
          ))}
      </g>
      {/* the message */}
      {time > 1.2 && (
        <g transform={`translate(${n(time < 2.2 ? lerp(ann + 40, W * 0.27, u(1.2, 0.9)) : boxX)} ${n(y + 20 + (travelling ? Math.sin(t * 5) * 3 : 0))}) scale(${Math.round(u(1.2, 0.5) * 100) / 100})`}>
          <rect x={-66} y={-37} width={132} height={74} rx={12} fill={c.bg} />
          <rect x={-66} y={-37} width={132} height={74} rx={12} fill={mix(c.blue, c.red, clamp01(scrambled))} fillOpacity={0.2} stroke={mix(c.blue, c.red, clamp01(scrambled))} strokeWidth={4} />
          <Label x={0} y={12} size={35} color={c.ink} anchor="middle">
            {text}
          </Label>
        </g>
      )}
      {time < 7.9 && padlock(time < 2.3 ? lockX : boxX, y - 26 + (time < 2.3 ? -26 * (1 - u(1.9, 0.4)) : 0), shut * (1 - opened), 1)}
      {/* the only key */}
      {time < 8.2 && (
        <g transform={`translate(${n(keyX)} ${n(lerp(y + 118, y - 12, u(6.3, 0.6)))}) rotate(${n(u(6.95, 0.3) * 80)})`} opacity={n(1 - u(7.7, 0.4))}>
          <path d="M0 0H-36M-36 0V10M-26 0V8" stroke={c.green} strokeWidth={7} strokeLinecap="round" fill="none" transform="translate(6 0)" />
          <circle cx={17} r={12} fill={c.bg} stroke={c.green} strokeWidth={7} />
        </g>
      )}
      <Label x={W / 2} y={52} size={31} color={says[1]} anchor="middle">
        {says[0]}
      </Label>
      <Label x={ben} y={y + 150} size={23} color={c.green} anchor="middle" opacity={n(1 - u(6.3, 0.3))}>
        his own key
      </Label>
      <Label x={W / 2} y={H - 12} size={24} color={c.ink} anchor="middle" opacity={0.75}>
        your browser does this for every page with a lock
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

/** A small real hash (FNV-1a): change one character and the whole result changes. */
function fingerprint(text: string): string {
  let h = 0x811c9dc5;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  return (h ^ (h >>> 13)).toString(16).padStart(8, "0").slice(-4);
}
const DEALS = ["Ann → Bo", "Bo → Cy", "Cy → Di", "Di → Ann"];
const SUMS = [20, 50, 15, 40];

/** Each block carries the fingerprint of the one before. Touch an old one and every link after it shows. */
export const blockchain: Sim = (s) => {
  const { W, H, c, t } = s;
  const loop = 11;
  const time = s.still ? 8 : t % loop;
  const typing = s.scrub !== null ? s.scrub : clamp01((time - 4) / 1.2);
  const sum = s.scrub !== null ? SUMS[1] + Math.round(s.scrub * 90) * 10 : typing <= 0 ? SUMS[1] : typing < 0.5 ? 5 : typing < 0.75 ? 95 : 950;
  const forged = sum !== SUMS[1];
  const original: string[] = [];
  SUMS.forEach((v, i) => original.push(fingerprint(`${i}|${DEALS[i]}|${v}|${original[i - 1] ?? "0000"}`)));
  // What the blocks say now: the later ones still carry the old fingerprint.
  const hashes = SUMS.map((v, i) => fingerprint(`${i}|${DEALS[i]}|${i === 1 ? sum : v}|${original[i - 1] ?? "0000"}`));
  const spread = s.scrub !== null ? (forged ? 3 : 0) : clamp01((time - 5.3) / 1.6) * 3; // how far the alarm has got
  const gap = 34;
  const w = (W - 44 - gap * 3) / 4;
  const [y, h] = [104, 226];
  const X = (i: number) => 22 + i * (w + gap);
  const arrive = (i: number) => (s.scrub !== null || s.still ? 1 : smooth((time - 0.1 - i * 0.55) / 0.5));
  return (
    <>
      {[0, 1, 2].map((i) => {
        const show = arrive(i + 1);
        const broken = i === 1 && forged && spread > 0.2;
        const weak = i > 1 && forged && spread > 1.6;
        const [a, b] = [X(i) + w, X(i + 1)];
        const color = broken || weak ? c.red : c.green;
        return (
          <g key={i} opacity={n(show)} stroke={color} strokeWidth={7} strokeLinecap="round" fill="none">
            {broken ? (
              <>
                <path d={`M${n(a + 1)} ${y + 150}l11 -8M${n(b - 1)} ${y + 150}l-11 8`} />
                <path d={`M${n((a + b) / 2 - 6)} ${y + 118}l-4 -11M${n((a + b) / 2 + 5)} ${y + 118}l4 -11`} strokeWidth={4} />
              </>
            ) : (
              <path d={`M${n(a + 1)} ${y + 150}H${n(b - 1)}`} strokeDasharray={weak ? "3 12" : undefined} />
            )}
          </g>
        );
      })}
      {SUMS.map((v, i) => {
        const show = arrive(i);
        const bad = forged && (i === 1 || (i > 1 && spread > (i - 1.5) * 1.5));
        const color = bad ? c.red : c.green;
        const shake = i === 1 && s.scrub === null && !s.still && typing > 0 && typing < 1 ? Math.sin(t * 40) * 2.5 : 0;
        const wrongPrev = i === 2 && forged && spread > 0.2;
        return (
          <g key={i} transform={`translate(${n(X(i) + shake)} ${n(y + (1 - show) * 30)})`} opacity={n(show)}>
            <rect width={n(w)} height={h} rx={16} fill={c.bg} />
            <rect width={n(w)} height={h} rx={16} fill={color} fillOpacity={0.12} stroke={color} strokeWidth={4} />
            <Label x={w / 2} y={34} size={26} color={color} anchor="middle">
              block {i + 1}
            </Label>
            <path d={`M14 48H${n(w - 14)}`} stroke={color} strokeWidth={2} opacity={0.5} />
            <Label x={w / 2} y={80} size={25} color={c.ink} anchor="middle">
              {DEALS[i]}
            </Label>
            <Label x={w / 2} y={116} size={34} color={i === 1 && forged ? c.red : c.ink} anchor="middle">
              ${i === 1 ? sum : v}
            </Label>
            <Label x={14} y={158} size={22} color={c.ink} opacity={0.7}>
              before
            </Label>
            <Label x={w - 14} y={158} size={24} color={wrongPrev ? c.red : c.blue} anchor="end">
              {i ? original[i - 1] : "0000"}
            </Label>
            <rect x={8} y={176} width={n(w - 16)} height={40} rx={9} fill={color} fillOpacity={0.2} />
            <Label x={14} y={204} size={22} color={c.ink} opacity={0.7} room={w * 0.4}>
              its own
            </Label>
            <Label x={w - 14} y={204} size={24} color={color} anchor="end">
              {hashes[i]}
            </Label>
          </g>
        );
      })}
      <Label x={W / 2} y={60} size={31} color={forged ? c.red : c.green} anchor="middle">
        {!forged ? "Every block carries the fingerprint of the one before" : spread < 0.3 ? "Someone changes an old payment…" : "The fingerprint no longer matches: everyone can tell"}
      </Label>
      <Label x={W / 2} y={H - 58} size={26} color={c.ink} anchor="middle">
        {forged && spread > 0.3 ? `block 3 expects ${original[1]}, but block 2 is now ${hashes[1]}` : "a fingerprint changes completely if anything in the block changes"}
      </Label>
      <Label x={W / 2} y={H - 24} size={24} color={c.ink} anchor="middle" opacity={0.7} room={W - 48}>
        to hide it, you’d have to redo every block after it, faster than everyone else
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

const SURE = [0.34, 0.58, 0.8, 0.94];

/** Guess, see how wrong it was, pass the blame back, adjust. Then again, a few million times. */
export const backprop: Sim = (s) => {
  const { W, H, c, t } = s;
  const each = 4.2;
  const all = SURE.length;
  const clock = s.scrub !== null ? s.scrub * (all - 0.001) : s.still ? 1.75 : (t / each) % all;
  const round = Math.floor(clock);
  const u = clock - round;
  const phase = u < 0.32 ? 0 : u < 0.52 ? 1 : u < 0.88 ? 2 : 3;
  const forward = clamp01(u / 0.3);
  const back = clamp01((u - 0.52) / 0.36);
  // The connections change as the blame passes them.
  const learned = (round + smooth(back)) / all;
  const layers = [3, 4, 2];
  const xs = [W * 0.25, W * 0.45, W * 0.65];
  const at = (l: number, i: number): Pt => [xs[l], 214 + (i - (layers[l] - 1) / 2) * [92, 76, 122][l]];
  const weight = (l: number, a: number, b: number) => {
    const start = Math.sin(a * 7.3 + b * 3.1 + l * 5.7) * 0.9;
    const goal = l ? (b === 0 ? 1 : -1) * (a < 2 ? 1 : -0.7) : (a < 2 ? 1 : -1) * (b < 2 ? 1 : -0.8);
    return lerp(start, goal, learned);
  };
  const sure = lerp(round ? SURE[round - 1] : 0.5, SURE[round], smooth((u - 0.22) / 0.12));
  const wrong = 1 - SURE[round];
  const bx = W * 0.65 + 40;
  const bw = W - bx - 26;
  const head = ["1. Make a guess", `2. It’s a cat, so that was ${Math.round(wrong * 100)}% wrong`, "3. Pass the blame back, and adjust", "…and try again"][phase];
  const tone = [c.blue, c.red, c.purple, c.green][phase];
  return (
    <>
      {/* the picture it's looking at */}
      <rect x={22} y={150} width={n(W * 0.25 - 76)} height={128} rx={12} fill={c.bg} stroke={c.ink} strokeWidth={3.4} />
      <g transform={`translate(${n(22 + (W * 0.25 - 76) / 2)} 220)`}>
        <path d="M-38 -10L-36 -46L-14 -30H14L36 -46L38 -10Q38 36 0 36Q-38 36 -38 -10Z" fill="#fb923c" stroke="#1f2937" strokeWidth={3.4} strokeLinejoin="round" />
        <circle cx={-15} cy={-4} r={5} fill="#1f2937" />
        <circle cx={15} cy={-4} r={5} fill="#1f2937" />
        <path d="M-4 8H4L0 13ZM0 13Q-6 21 -12 16M0 13Q6 21 12 16M-22 10L-46 6M-22 15L-45 18M22 10L46 6M22 15L45 18" fill="none" stroke="#1f2937" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
      </g>
      {[0, 1, 2].map((i) => (
        <line key={i} x1={n(W * 0.25 - 50)} y1={214} x2={n(at(0, i)[0] - 20)} y2={n(at(0, i)[1])} stroke={c.ink} strokeWidth={2.4} strokeDasharray="3 8" strokeLinecap="round" opacity={0.4} />
      ))}
      {[0, 1].map((l) =>
        Array.from({ length: layers[l] }, (_, a) =>
          Array.from({ length: layers[l + 1] }, (_, b) => {
            const [p, q] = [at(l, a), at(l + 1, b)];
            const w = weight(l, a, b);
            // Signals run forward through the layers one after the other; the blame runs back.
            const f = forward * 2 - l;
            const r = back * 2 - (1 - l);
            const color = w > 0 ? c.blue : c.orange;
            return (
              <g key={`${l}${a}${b}`}>
                <line x1={n(p[0])} y1={n(p[1])} x2={n(q[0])} y2={n(q[1])} stroke={phase === 2 && r > 0 && r < 1 ? c.purple : color} strokeWidth={n(1.2 + Math.abs(w) * 5.4)} strokeLinecap="round" opacity={n(0.3 + Math.abs(w) * 0.35)} />
                {phase === 0 && f > 0 && f < 1 && <circle cx={n(lerp(p[0], q[0], smooth(f)))} cy={n(lerp(p[1], q[1], smooth(f)))} r={5.5} fill="#fff" stroke={c.blue} strokeWidth={3} />}
                {phase === 2 && r > 0 && r < 1 && <circle cx={n(lerp(q[0], p[0], smooth(r)))} cy={n(lerp(q[1], p[1], smooth(r)))} r={5.5} fill="#fff" stroke={c.purple} strokeWidth={3} />}
              </g>
            );
          }),
        ),
      )}
      {layers.map((count, l) =>
        Array.from({ length: count }, (_, i) => {
          const [x, y] = at(l, i);
          const lit = phase === 0 ? clamp01(1 - Math.abs(forward * 2 - l) * 2.2) : phase === 2 ? clamp01(1 - Math.abs(back * 2 - (2 - l)) * 2.2) : l === 2 && phase === 1 ? 0.6 + 0.4 * Math.sin(t * 9) : 0;
          return (
            <g key={`${l}${i}`} transform={`translate(${n(x)} ${n(y)})`}>
              {lit > 0.05 && <circle r={n(22 + lit * 12)} fill={tone} opacity={n(lit * 0.3)} />}
              <circle r={20} fill={c.bg} stroke={lit > 0.3 ? tone : c.ink} strokeWidth={4} />
              <circle r={8} fill={lit > 0.3 ? tone : c.ink} opacity={lit > 0.3 ? 1 : 0.35} />
            </g>
          );
        }),
      )}
      {(["cat", "dog"] as const).map((name, i) => {
        const y = at(2, i)[1];
        const v = i ? 1 - sure : sure;
        const color = i ? c.orange : c.blue;
        return (
          <g key={name}>
            <Label x={bx} y={y - 12} size={30} color={color}>
              {name}
            </Label>
            <Label x={bx + bw} y={y - 12} size={30} color={color} anchor="end">
              {Math.round(v * 100)}%
            </Label>
            <rect x={n(bx)} y={n(y)} width={n(bw)} height={16} rx={8} fill={c.ink} opacity={0.12} />
            <rect x={n(bx)} y={n(y)} width={n(Math.max(16, bw * v))} height={16} rx={8} fill={color} />
          </g>
        );
      })}
      <Label x={W / 2} y={52} size={33} color={tone} anchor="middle">
        {head}
      </Label>
      {/* getting better */}
      <Label x={W * 0.25 - 20} y={H - 32} size={25} color={c.ink} anchor="end" opacity={0.8} room={W * 0.25 - 34}>
        error each time:
      </Label>
      {SURE.map((v, i) => {
        const on = i < round || (i === round && u > 0.34);
        const x = lerp(W * 0.31, W * 0.86, i / (all - 1));
        return (
          <g key={v} opacity={on ? 1 : 0.22}>
            <rect x={n(x - 38)} y={n(H - 22 - 70 * (1 - v))} width={76} height={n(70 * (1 - v))} rx={5} fill={c.red} opacity={i === round ? 0.9 : 0.5} />
            <Label x={x} y={H - 30 - 70 * (1 - v)} size={24} color={c.red} anchor="middle">
              {Math.round((1 - v) * 100)}%
            </Label>
          </g>
        );
      })}
    </>
  );
};
