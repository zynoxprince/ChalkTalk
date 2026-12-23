"use client";

import { clamp01, easeOutCubic, smooth } from "@/lib/board/anim";
import { mulberry32, reflect } from "@/lib/board/random";
import { dots, Label, lerp, line, mix, n, remember, Spark, TAU, type Pt, type Sim } from "./kit";

const step = (x: number) => 1 / (1 + Math.exp(-x));

/** The voltage across a nerve cell's membrane (mV) in the milliseconds after a spike arrives. */
const millivolts = (ms: number) => -70 + 128 * step((ms - 1.4) / 0.13) - 138 * step((ms - 2.15) / 0.16) + 10 * smooth((ms - 2.9) / 1.9);

const DENDRITES: Pt[][] = [
  [[64, 90], [44, 66], [38, 38]],
  [[56, 96], [34, 84], [16, 70]],
  [[50, 122], [30, 124], [12, 120]],
  [[56, 148], [36, 162], [18, 172]],
  [[66, 156], [52, 184], [50, 210]],
];

/** Sodium lets the voltage shoot up, potassium brings it down again, and each stretch of the nerve sets off the next. */
export const neuronSpike: Sim = (s) => {
  const { W, H, c, t } = s;
  const [x0, x1, y, half] = [134, W - 118, 122, 25];
  const pace = (x1 - x0) / 8.2; // how far the spike gets in a millisecond
  const ms = s.scrub !== null ? lerp(-1.5, 12.8, s.scrub) : s.still ? 5.2 : ((t * 1.9) % 15.2) - 1.9;
  const at = (x: number) => millivolts(ms - (x - x0) / pace);
  const heat = (mv: number) => mix(c.blue, c.orange, (mv + 78) / 112);
  const [front, back] = [x0 + pace * (ms - 1.5), x0 + pace * (ms - 2.4)];
  const within = (x: number) => clamp01((x - x0) / 30 + 1) * clamp01((x1 - x) / 30 + 1);
  const end = heat(at(x1));
  const sent = ms - 8.2 - 1.4; // since the spike reached the far end

  // The voltage measured half way along.
  const probe = lerp(x0, x1, 0.5);
  const local = ms - (probe - x0) / pace;
  const [gx, gy, gw, gh] = [116, 254, W * 0.44, 158];
  const plotX = (q: number) => gx + (gw * (q + 0.8)) / 6.6;
  const plotY = (mv: number) => gy + (gh * (48 - mv)) / 136;
  const seen = Math.min(5.8, local);
  const trace: Pt[] = [];
  for (let q = -0.8; q <= seen; q += 0.08) trace.push([plotX(q), plotY(millivolts(q))]);
  const [title, what, tone] =
    local < 0.95 ? ["Resting", "negative inside", c.blue] : local < 1.8 ? ["Firing!", "sodium rushes in", c.orange] : local < 2.95 ? ["Resetting", "potassium flows out", c.purple] : local < 5 ? ["Recovering", "can’t fire again yet", c.blue] : ["Resting", "ready for the next", c.blue];
  const tx = gx + gw + 40;
  return (
    <>
      <linearGradient id={s.id("axon")} gradientUnits="userSpaceOnUse" x1={x0} x2={n(x1)} y1={0} y2={0}>
        {Array.from({ length: 33 }, (_, i) => (
          <stop key={i} offset={n((i / 32) * 100) / 100} stopColor={heat(at(lerp(x0, x1, i / 32)))} />
        ))}
      </linearGradient>
      {/* cell body and its branches */}
      <g fill="none" stroke={c.purple} strokeLinecap="round" strokeLinejoin="round" opacity={0.75}>
        {DENDRITES.map((d, i) => (
          <path key={i} d={`${line(d)}M${d[1].join(" ")}l${i < 2 ? "-6 -22" : i > 2 ? "-8 20" : "-14 -14"}`} strokeWidth={8} />
        ))}
      </g>
      <circle cx={90} cy={y} r={46} fill={c.bg} />
      <circle cx={90} cy={y} r={46} fill={mix(c.purple, c.orange, clamp01(1 - Math.abs(ms) / 1.2))} fillOpacity={0.3} stroke={c.purple} strokeWidth={4} />
      <circle cx={84} cy={y} r={17} fill={c.purple} opacity={0.65} />
      {ms < 0.2 && DENDRITES.map((d, i) => {
        const u = clamp01((ms + 1.9 - i * 0.13) / 1.5);
        const [a, b] = u < 0.5 ? [d[2], d[1]] : [d[1], d[0]];
        const k = (u * 2) % 1;
        return u > 0 && u < 1 ? <Spark key={i} x={lerp(a[0], b[0], k)} y={lerp(a[1], b[1], k)} r={6} color={c.orange} /> : null;
      })}
      {/* far end */}
      <g fill="none" stroke={end} strokeWidth={15} strokeLinecap="round">
        <path d={`M${n(x1)} ${y}Q${n(x1 + 28)} ${y} ${n(x1 + 52)} 62M${n(x1)} ${y}H${n(x1 + 62)}M${n(x1)} ${y}Q${n(x1 + 28)} ${y} ${n(x1 + 52)} 182`} opacity={0.55} />
      </g>
      {[[x1 + 56, 58], [x1 + 70, y], [x1 + 56, 186]].map(([bx, by], i) => (
        <g key={i}>
          <circle cx={n(bx)} cy={by} r={17} fill={c.bg} />
          <circle cx={n(bx)} cy={by} r={17} fill={end} fillOpacity={0.4} stroke={end} strokeWidth={4} />
          {sent > 0 && sent < 2.6 && [-0.7, -0.25, 0.2, 0.65].map((a, k) => {
            const u = clamp01(sent / 2.4 - k * 0.05);
            return <circle key={k} cx={n(bx + 18 + 26 * easeOutCubic(u) * Math.cos(a))} cy={n(by + 34 * easeOutCubic(u) * Math.sin(a))} r={4} fill={c.green} opacity={n(1 - u)} />;
          })}
        </g>
      ))}
      {/* the nerve fibre */}
      <rect x={x0 - 6} y={y - half} width={n(x1 - x0 + 10)} height={half * 2} rx={8} fill={c.bg} />
      <rect x={x0 - 6} y={y - half} width={n(x1 - x0 + 10)} height={half * 2} fill={`url(#${s.id("axon")})`} opacity={0.32} />
      <path d={`M${x0 - 4} ${y - half}H${n(x1 + 4)}M${x0 - 4} ${y + half}H${n(x1 + 4)}`} stroke={`url(#${s.id("axon")})`} strokeWidth={6} strokeLinecap="round" />
      {Array.from({ length: 15 }, (_, i) => {
        const x = lerp(x0 + 18, x1 - 14, i / 14);
        const plus = at(x) > -25;
        const sign = (up: boolean) => (up ? "M-6 0H6M0 -6V6" : "M-6 0H6");
        return (
          <g key={i} strokeWidth={3} strokeLinecap="round" fill="none">
            <path d={sign(plus)} transform={`translate(${n(x)} ${y})`} stroke={plus ? c.orange : c.blue} />
            <path d={sign(!plus)} transform={`translate(${n(x)} ${y - half - 15})`} stroke={c.ink} opacity={0.35} />
            <path d={sign(!plus)} transform={`translate(${n(x)} ${y + half + 15})`} stroke={c.ink} opacity={0.35} />
          </g>
        );
      })}
      {[...Array(12).keys()].map((i) => {
        const goesIn = i < 6;
        const x = (goesIn ? front : back) + ((i % 6) - 2.5) * 8;
        const u = (t * 1.7 + i * 0.37) % 1;
        const side = i % 2 ? 1 : -1;
        const show = within(x) * Math.sin(Math.PI * u);
        if (show < 0.05) return null;
        return <circle key={i} cx={n(x)} cy={n(y + side * lerp(half + 34, 5, goesIn ? smooth(u) : 1 - smooth(u)))} r={6} fill={goesIn ? c.orange : c.purple} stroke="#fff" strokeWidth={1.4} opacity={n(show)} />;
      })}
      <Label x={front + 8} y={42} size={26} color={c.orange} opacity={n(within(front))} halo={c.bg}>
        sodium in
      </Label>
      <Label x={back + 4} y={42} size={26} color={c.purple} anchor="end" opacity={n(within(back) * clamp01((back - x0 - 90) / 60))} halo={c.bg}>
        potassium out
      </Label>
      {/* the measurement */}
      <path d={`M${n(probe)} ${y + half + 4}V${y + half + 30}`} stroke={c.ink} strokeWidth={3.4} strokeLinecap="round" />
      <circle cx={n(probe)} cy={y + half + 2} r={5} fill={c.ink} />
      <Label x={probe} y={y + half + 56} size={23} color={c.ink} anchor="middle" opacity={0.7}>
        measured here
      </Label>
      <path d={`M${gx} ${gy - 8}V${gy + gh}H${n(gx + gw)}`} fill="none" stroke={c.ink} strokeWidth={3} strokeLinecap="round" opacity={0.6} />
      <line x1={gx} y1={n(plotY(-55))} x2={n(gx + gw)} y2={n(plotY(-55))} stroke={c.red} strokeWidth={2} strokeDasharray="6 7" opacity={0.7} />
      <Label x={gx + gw} y={plotY(-55) - 9} size={22} color={c.red} anchor="end">
        tipping point
      </Label>
      <Label x={gx - 12} y={plotY(40) + 8} size={23} color={c.ink} anchor="end">
        +40 mV
      </Label>
      <Label x={gx - 12} y={plotY(-70) + 10} size={23} color={c.ink} anchor="end">
        −70 mV
      </Label>
      {trace.length > 1 && (
        <>
          <path d={line(trace)} fill="none" stroke={c.accent} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
          {local < 5.8 && <Spark x={trace[trace.length - 1][0]} y={trace[trace.length - 1][1]} r={7} color={c.accent} />}
        </>
      )}
      <Label x={tx} y={318} size={42} color={tone}>
        {title}
      </Label>
      <Label x={tx} y={356} size={27} color={c.ink}>
        {what}
      </Label>
      <Label x={W - 24} y={H - 22} size={22} color={c.ink} anchor="end" opacity={0.6}>
        slowed down about 500 times
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

interface Beetle {
  cell: number;
  /** 0 = pale, 1 = as dark as the bark. */
  shade: number;
  /** The cell it hatched in, if it's new. */
  from: number | null;
  /** Its turn among this generation's meals, if it gets eaten. */
  eaten: number | null;
}
const [ACROSS, DOWN, MEALS, GENERATIONS] = [6, 4, 13, 7];
const [PALE, DARK, BARK] = ["#f2d6a2", "#3d2716", "#6b4527"];

/** Several generations, worked out in advance: birds take the beetles they can see, and the young take after the survivors. */
const lineage = remember((seed: number) => {
  const rnd = mulberry32(seed);
  const visible = (b: Beetle) => 0.02 + (1 - b.shade) ** 2.6;
  let herd: Beetle[] = Array.from({ length: ACROSS * DOWN }, (_, cell) => ({ cell, shade: rnd() < 0.17 ? 0.68 + rnd() * 0.2 : 0.04 + rnd() * 0.24, from: null, eaten: null }));
  const all: Beetle[][] = [];
  for (let g = 0; g < GENERATIONS; g++) {
    for (let meal = 0; meal < MEALS; meal++) {
      const left = herd.filter((b) => b.eaten === null);
      let aim = rnd() * left.reduce((sum, b) => sum + visible(b), 0);
      (left.find((b) => (aim -= visible(b)) <= 0) ?? left[0]).eaten = meal;
    }
    all.push(herd);
    const alive = herd.filter((b) => b.eaten === null);
    herd = herd.map((b) => {
      if (b.eaten === null) return { ...b, from: null };
      const parent = alive[Math.floor(rnd() * alive.length)];
      return { cell: b.cell, shade: clamp01(parent.shade + (rnd() + rnd() - 1) * 0.18), from: parent.cell, eaten: null };
    });
  }
  return all;
});

/** Nothing decides to change: the pale beetles get eaten more often, so fewer pale ones have young. */
export const naturalSelection: Sim = (s) => {
  const { W, H, c, t } = s;
  const all = lineage(10);
  const each = 3.6;
  const clock = s.scrub !== null ? s.scrub * (GENERATIONS - 0.001) : s.still ? 2.1 : (t / each) % GENERATIONS;
  const g = Math.floor(clock);
  const u = clock - g;
  const herd = all[g];
  const [bx, by, bw, bh] = [20, 20, W * 0.63, H - 40];
  const cell = (i: number): Pt => {
    const rnd = mulberry32(i * 61 + 7);
    return [bx + ((i % ACROSS) + 0.5 + (rnd() - 0.5) * 0.36) * (bw / ACROSS), by + 14 + (Math.floor(i / ACROSS) + 0.5 + (rnd() - 0.5) * 0.3) * ((bh - 20) / DOWN)];
  };
  const caught = (b: Beetle) => 0.3 + (b.eaten! / MEALS) * 0.6; // when in the generation
  const place = (b: Beetle): { p: Pt; turn: number; size: number; walking: number } => {
    const home = cell(b.cell);
    const w = t * 0.6 + b.cell * 1.9;
    const p: Pt = [home[0] + Math.sin(w) * 7, home[1] + Math.cos(w * 0.8) * 6];
    const turn = b.cell * 73 + Math.sin(w * 0.9) * 24;
    if (b.from === null || u > 0.26) return { p, turn, size: 1, walking: 0.3 };
    const k = smooth(u / 0.26);
    const o = cell(b.from);
    return { p: [lerp(o[0], p[0], k), lerp(o[1], p[1], k)], turn: lerp((Math.atan2(p[1] - o[1], p[0] - o[0]) * 180) / Math.PI + 90, turn, smooth((k - 0.8) / 0.2)), size: 0.45 + 0.55 * k, walking: 1 };
  };
  const share = (list: Beetle[]) => list.filter((b) => b.shade > 0.5).length / list.length;
  const px = bx + bw + 30;
  const pw = W - px - 26;
  const [top, foot] = [128, 330];
  const barW = pw / GENERATIONS;
  return (
    <>
      <clipPath id={s.id("bark")}>
        <rect x={bx} y={by} width={n(bw)} height={bh} rx={14} />
      </clipPath>
      <g clipPath={`url(#${s.id("bark")})`}>
        <rect x={bx} y={by} width={n(bw)} height={bh} fill={BARK} />
        <g fill="none" stroke="#4a2e18" strokeWidth={5} strokeLinecap="round" opacity={0.75}>
          {Array.from({ length: 13 }, (_, i) => {
            const x = bx + ((i + 0.5) / 13) * bw;
            const k = Math.sin(i * 2.3) * 16;
            return <path key={i} d={`M${n(x)} ${by}C${n(x + k)} ${by + 120} ${n(x - k)} ${by + 260} ${n(x + k * 0.6)} ${by + bh}`} strokeDasharray={`${70 + ((i * 37) % 60)} ${16 + ((i * 13) % 20)}`} />;
          })}
        </g>
        <g fill="none" stroke="#8b5e3a" strokeWidth={3} strokeLinecap="round" opacity={0.6}>
          {Array.from({ length: 12 }, (_, i) => {
            const x = bx + ((i + 1) / 13) * bw;
            const k = Math.cos(i * 1.7) * 14;
            return <path key={i} d={`M${n(x)} ${by}C${n(x - k)} ${by + 150} ${n(x + k)} ${by + 250} ${n(x)} ${by + bh}`} strokeDasharray={`${40 + ((i * 29) % 50)} ${24 + ((i * 17) % 30)}`} />;
          })}
        </g>
        {herd.map((b) => {
          if (b.eaten !== null && u > caught(b)) return null;
          const { p, turn, size, walking } = place(b);
          const body = mix(PALE, DARK, b.shade);
          const leg = Math.sin(t * 16 * walking + b.cell) * 9 * walking;
          return (
            <g key={b.cell} transform={`translate(${n(p[0])} ${n(p[1])}) rotate(${n(turn)}) scale(${n(size * 10) / 10})`}>
              <path d={`M-9 -6l-9 ${n(-4 + leg * 0.4)}M9 -6l9 ${n(-4 - leg * 0.4)}M-11 2l-9 ${n(1 - leg * 0.4)}M11 2l9 ${n(1 + leg * 0.4)}M-9 10l-8 ${n(6 + leg * 0.4)}M9 10l8 ${n(6 - leg * 0.4)}M-3 -18l-6 -8M3 -18l6 -8`} stroke={mix(body, "#1c120a", 0.55)} strokeWidth={2.4} strokeLinecap="round" fill="none" />
              <circle cy={-15} r={6.5} fill={mix(body, "#1c120a", 0.4)} />
              <ellipse rx={12} ry={16} fill={body} stroke={mix(body, "#1c120a", 0.45)} strokeWidth={2} />
              <path d="M0 -15V15" stroke={mix(body, "#1c120a", 0.45)} strokeWidth={2} />
              <ellipse cx={-5} cy={-6} rx={2.6} ry={5} fill="#fff" opacity={0.28} />
            </g>
          );
        })}
        {herd.map((b) => {
          if (b.eaten === null) return null;
          // A bird swoops in, snaps it up and climbs away.
          const q = ((u - caught(b)) * each) / 0.55;
          if (q < -1 || q > 1 || s.still) return null;
          const { p } = place(b);
          const from = b.eaten % 2 ? 1 : -1;
          const x = p[0] - from * q * (190 + 60 * Math.abs(q));
          const y = p[1] - 10 - Math.abs(q) ** 1.6 * 250;
          const wing = Math.sin(t * 24 + b.cell);
          return (
            <g key={b.cell} transform={`translate(${n(x)} ${n(y)}) scale(${-from} 1) rotate(${n(q * -28)})`}>
              {q > 0 && <ellipse cx={34} cy={6} rx={9} ry={6} fill={mix(PALE, DARK, b.shade)} />}
              <path d="M-34 -4L-12 -7Q2 -16 16 -9L22 -5Q8 12 -12 6Z" fill="#38bdf8" stroke="#0c4a6e" strokeWidth={2} strokeLinejoin="round" />
              <path d={`M-8 -6Q-20 ${n(-22 - 22 * wing)} -30 ${n(-26 - 30 * wing)}Q-4 ${n(-20 - 18 * wing)} 8 -7Z`} fill="#7dd3fc" stroke="#0c4a6e" strokeWidth={2} strokeLinejoin="round" />
              <circle cx={18} cy={-8} r={8} fill="#38bdf8" stroke="#0c4a6e" strokeWidth={2} />
              <path d="M25 -10L37 -4L25 -3Z" fill="#fbbf24" stroke="#0c4a6e" strokeWidth={1.4} strokeLinejoin="round" />
              <circle cx={20} cy={-10} r={1.9} fill="#0c1a2b" />
            </g>
          );
        })}
      </g>
      <Label x={px + pw / 2} y={62} size={36} color={c.accent} anchor="middle">
        Generation {g + 1}
      </Label>
      <Label x={px + pw / 2} y={96} size={25} color={c.ink} anchor="middle" opacity={0.75}>
        dark beetles
      </Label>
      <line x1={n(px)} y1={foot} x2={n(px + pw)} y2={foot} stroke={c.ink} strokeWidth={3} strokeLinecap="round" opacity={0.6} />
      {all.slice(0, g + 1).map((list, i) => {
        const grown = i < g ? 1 : s.scrub !== null || s.still ? 1 : smooth(u / 0.2);
        const h = Math.max(4, (foot - top - 26) * share(list) * grown);
        return (
          <g key={i} opacity={i === g ? 1 : 0.6}>
            <rect x={n(px + i * barW + 4)} y={n(foot - h)} width={n(barW - 8)} height={n(h)} rx={5} fill={s.dark ? "#a97c50" : "#7c5230"} />
            {i === g && (
              <Label x={px + (i + 0.5) * barW} y={foot - h - 10} size={25} color={c.ink} anchor={i === 0 ? "start" : i > 4 ? "end" : "middle"}>
                {Math.round(share(list) * 100)}%
              </Label>
            )}
          </g>
        );
      })}
      <Label x={px + pw / 2} y={374} size={25} color={c.ink} anchor="middle">
        {u < 0.28 && g > 0 ? "the young take after" : "birds spot the pale"}
      </Label>
      <Label x={px + pw / 2} y={404} size={25} color={c.ink} anchor="middle">
        {u < 0.28 && g > 0 ? "those that survived" : "ones on dark bark"}
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

const [PEOPLE, TICK, ILL, RUN] = [80, 0.1, 3.4, 13];

/** Someone walking about a room, turning round at the walls. */
function walker(i: number, w: number, h: number, speed: number) {
  const rnd = mulberry32(i * 733 + 29);
  const [x, y, a, v] = [rnd() * w, rnd() * h, rnd() * TAU, speed * (0.7 + rnd() * 0.6)];
  return (time: number): Pt => [reflect(x + Math.cos(a) * v * time, w), reflect(y + Math.sin(a) * v * time, h)];
}

/** Who catches it when, and how many are ill at each moment, if everyone keeps apart this much (0..20). */
const outbreak = remember((w: number, h: number, apart: number) => {
  const rnd = mulberry32(8);
  const k = apart / 20;
  const speed = lerp(80, 8, k);
  const close = lerp(23, 13, k) ** 2;
  const people = Array.from({ length: PEOPLE }, (_, i) => walker(i, w, h, speed));
  const caught = people.map((_, i) => (i < 2 ? 0 : Infinity));
  const ill: number[] = [];
  for (let step = 0; step <= RUN / TICK; step++) {
    const now = step * TICK;
    const at = people.map((p) => p(now));
    const sick = at.filter((_, i) => caught[i] <= now && now < caught[i] + ILL);
    ill.push(sick.length);
    at.forEach(([x, y], i) => {
      if (caught[i] === Infinity && sick.some((o) => (o[0] - x) ** 2 + (o[1] - y) ** 2 < close && rnd() < 0.14)) caught[i] = now + TICK;
    });
  }
  return { people, caught, ill };
});

const PERSON = "m-5 -7.5a5 5 0 1 0 10 0a5 5 0 1 0 -10 0zm-3.5 16.5q0 -10.5 8.5 -10.5q8.5 0 8.5 10.5z";
/** A crowd as one shape. */
const crowd = (at: Pt[]) => at.map(([x, y]) => `M${n(x)} ${n(y)}${PERSON}`).join("");

/** The fewer people each ill person meets, the lower and later the peak. */
export const epidemic: Sim = (s) => {
  const { W, H, c, t } = s;
  const round = Math.floor(t / (RUN + 1.5));
  const apart = s.scrub !== null ? Math.round(s.scrub * 20) : round % 2 ? 15 : 0;
  const now = s.still ? 4.4 : Math.min(RUN - 0.01, s.scrub !== null ? t % (RUN + 1.5) : t - round * (RUN + 1.5));
  const [bx, by, bw, bh] = [22, 22, Math.round(W * 0.52), H - 44];
  const { people, caught, ill } = outbreak(bw - 32, bh - 36, apart);
  const free = apart ? outbreak(bw - 32, bh - 36, 0).ill : null;
  const groups: Record<"healthy" | "ill" | "better", Pt[]> = { healthy: [], ill: [], better: [] };
  const fresh: [number, number, number][] = []; // those who have only just caught it
  people.forEach((p, i) => {
    const [x, y] = p(now);
    const since = now - caught[i];
    const at: Pt = [bx + 16 + x, by + 18 + y];
    groups[since < 0 ? "healthy" : since < ILL ? "ill" : "better"].push(at);
    if (since >= 0 && since < 0.5) fresh.push([...at, since]);
  });
  const better = "#94a3b8";
  const [gx, gw, top, foot] = [bx + bw + 34, W - bx - bw - 34 - 28, 116, 318];
  const X = (time: number) => gx + (time / RUN) * gw;
  const Y = (k: number) => foot - (k / PEOPLE) * (foot - top) * 1.2;
  const curve = (list: number[], until: number): Pt[] => list.filter((_, i) => i * TICK <= until).map((k, i) => [X(i * TICK), Y(k)]);
  const drawn = curve(ill, now);
  const beds = PEOPLE * 0.3;
  const over = groups.ill.length > beds;
  return (
    <>
      <rect x={bx} y={by} width={bw} height={bh} rx={14} fill={c.ink} fillOpacity={0.04} stroke={c.ink} strokeOpacity={0.3} strokeWidth={2} />
      <path d={dots(groups.ill)} fill="none" stroke={c.red} strokeWidth={n(26 + 7 * Math.sin(t * 4))} strokeLinecap="round" opacity={0.2} />
      {!s.still && fresh.map(([x, y, since], i) => <circle key={i} cx={n(x)} cy={n(y)} r={n(10 + since * 40)} fill="none" stroke={c.red} strokeWidth={2.5} opacity={n(1 - since * 2)} />)}
      <path d={crowd(groups.better)} fill={better} opacity={0.75} />
      <path d={crowd(groups.healthy)} fill={c.blue} />
      <path d={crowd(groups.ill)} fill={c.red} />
      <Label x={gx + gw / 2} y={56} size={31} color={c.accent} anchor="middle">
        {apart > 2 ? "Keeping apart" : "Meeting as usual"}
      </Label>
      <Label x={gx + gw / 2} y={86} size={23} color={c.ink} anchor="middle" opacity={0.7}>
        people ill at once
      </Label>
      {free && <path d={line(curve(free, RUN))} fill="none" stroke={c.ink} strokeWidth={2.6} strokeDasharray="4 8" strokeLinecap="round" opacity={0.42} />}
      {drawn.length > 1 && (
        <>
          <path d={`${line(drawn)}L${n(drawn[drawn.length - 1][0])} ${foot}L${gx} ${foot}Z`} fill={c.red} opacity={0.24} />
          <path d={line(drawn)} fill="none" stroke={c.red} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
          <circle cx={n(drawn[drawn.length - 1][0])} cy={n(drawn[drawn.length - 1][1])} r={7} fill={c.red} stroke="#fff" strokeWidth={2} />
        </>
      )}
      <line x1={gx} y1={n(Y(beds))} x2={n(gx + gw)} y2={n(Y(beds))} stroke={over ? c.red : c.green} strokeWidth={2.6} strokeDasharray="9 7" />
      <Label x={gx + gw} y={Y(beds) - 9} size={22} color={over ? c.red : c.green} anchor="end" halo={c.bg}>
        hospital beds
      </Label>
      <path d={`M${gx} ${top - 14}V${foot}H${n(gx + gw)}`} fill="none" stroke={c.ink} strokeWidth={3} strokeLinecap="round" opacity={0.6} />
      {(
        [
          ["healthy", c.blue, groups.healthy.length],
          ["ill", c.red, groups.ill.length],
          ["recovered", better, groups.better.length],
        ] as const
      ).map(([name, color, count], i) => (
        <g key={name} transform={`translate(${n(gx + 10)} ${354 + i * 32})`}>
          <path d={crowd([[0, 0]])} fill={color} />
          <Label x={22} y={9} size={25} color={c.ink}>
            {name}
          </Label>
          <Label x={gw - 10} y={9} size={27} color={color} anchor="end">
            {count}
          </Label>
        </g>
      ))}
    </>
  );
};

/* ------------------------------------------------------------------ */

const VIRUSES: Pt[] = [[0.42, 0.27], [0.62, 0.5], [0.4, 0.74], [0.82, 0.29], [0.84, 0.72]];
const LOOP = 15;

/** Antibodies fit one kind of virus only. Covered in them it can't get into a cell, and a scavenger cell clears it away. */
export const immune: Sim = (s) => {
  const { W, H, c, t } = s;
  const time = s.still ? 5.2 : t % LOOP;
  const source: Pt = [96, 190];
  const floor = H - 62;
  const at = (i: number): Pt => [W * VIRUSES[i][0] + Math.sin(t * 0.7 + i * 2) * 16, 34 + floor * VIRUSES[i][1] * 0.95 + Math.cos(t * 0.9 + i * 1.4) * 13];
  const spin = (i: number) => t * 0.35 * (i % 2 ? 1 : -1) + i;
  const arrives = (i: number, j: number) => 1.7 + (i * 4 + j) * 0.2;
  const meal = (i: number) => 7.6 + i * 1.15;
  const order = [0, 2, 1, 3, 4];
  // The scavenger's round: in from the lower left, from one to the next, and out.
  const stops: { t: number; p: Pt }[] = [{ t: 6.2, p: [W * 0.26, H + 90] }, ...order.map((v, i) => ({ t: meal(i), p: at(v) })), { t: meal(4) + 1.6, p: [W + 100, H * 0.4] }];
  const leg = stops.findIndex((q) => q.t > time);
  const eater: Pt | null = leg > 0 ? (() => {
    const [a, b] = [stops[leg - 1], stops[leg]];
    const k = smooth((time - a.t) / (b.t - a.t));
    return [lerp(a.p[0], b.p[0], k), lerp(a.p[1], b.p[1], k)];
  })() : null;
  const blob = (r: number) => line(Array.from({ length: 36 }, (_, i): Pt => {
    const a = (i / 36) * TAU;
    const q = r * (1 + 0.09 * Math.sin(3 * a + t * 2.1) + 0.06 * Math.sin(5 * a - t * 2.7));
    return [q * Math.cos(a), q * Math.sin(a)];
  }), true);
  const covered = time > arrives(4, 3) + 0.4;
  const message = time < 1.6 ? ["A virus gets in", c.red] : !covered ? ["Antibodies lock on to its spikes", c.purple] : time < 7.4 ? ["Now it can’t get into a cell", c.blue] : time < 13.4 ? ["A scavenger cell clears it away", c.green] : ["All clear: and the body remembers", c.green];
  const bw = (W - 40) / 9;
  return (
    <g clipPath={`url(#${s.id("frame")})`}>
      <clipPath id={s.id("frame")}>
        <rect x={2} y={2} width={W - 4} height={H - 4} rx={16} />
      </clipPath>
      {/* the body's own cells */}
      {Array.from({ length: 9 }, (_, i) => (
        <g key={i}>
          <rect x={n(20 + i * bw + 2)} y={floor + 6} width={n(bw - 4)} height={46} rx={14} fill="#fb923c" fillOpacity={0.3} stroke="#fb923c" strokeWidth={2.4} />
          <ellipse cx={n(20 + (i + 0.5) * bw)} cy={floor + 29} rx={11} ry={9} fill="#fb923c" opacity={0.75} />
        </g>
      ))}
      {/* the factory: a white blood cell */}
      <path d={blob(56)} transform={`translate(${source.join(" ")})`} fill={c.purple} fillOpacity={0.26} stroke={c.purple} strokeWidth={4} strokeLinejoin="round" />
      <circle cx={source[0] - 8} cy={source[1] + 4} r={25} fill={c.purple} opacity={0.6} />
      <Label x={source[0]} y={source[1] + 94} size={27} color={c.purple} anchor="middle">
        B cell
      </Label>
      <Label x={source[0]} y={source[1] + 121} size={23} color={c.ink} anchor="middle" opacity={0.75}>
        makes antibodies
      </Label>
      {VIRUSES.map((_, i) => {
        const turn = order.indexOf(i);
        const gone = clamp01((time - meal(turn) + 0.12) / 0.42);
        const enters = smooth(time / (0.9 + i * 0.12));
        if (gone >= 1) return null;
        const [hx, hy] = at(i);
        const [x, y] = [lerp(W + 60, hx, enters), hy];
        const stuck = [0, 1, 2, 3].filter((j) => time >= arrives(i, j)).length;
        const color = mix("#ef4444", "#94a3b8", stuck / 4);
        const a0 = spin(i);
        const struggle = stuck && stuck < 4 ? Math.sin(t * 30) * 1.6 : 0;
        return (
          <g key={i} transform={`translate(${n(x + struggle)} ${n(y)}) scale(${n((1 - gone * 0.7) * 10) / 10})`} opacity={n(1 - gone * 0.5)}>
            <g transform={`rotate(${n((a0 * 180) / Math.PI)})`}>
              {Array.from({ length: 12 }, (_, k) => {
                const a = (k * TAU) / 12;
                return (
                  <g key={k}>
                    <line x1={n(24 * Math.cos(a))} y1={n(24 * Math.sin(a))} x2={n(33 * Math.cos(a))} y2={n(33 * Math.sin(a))} stroke={color} strokeWidth={4} strokeLinecap="round" />
                    <circle cx={n(35 * Math.cos(a))} cy={n(35 * Math.sin(a))} r={4.4} fill={color} />
                  </g>
                );
              })}
              <circle r={25} fill={color} stroke={mix(color, "#450a0a", 0.4)} strokeWidth={2.6} />
              <path d="M-10 -5q5 -9 10 0t10 0M-10 7q5 -9 10 0t10 0" fill="none" stroke="#fff" strokeWidth={2.8} strokeLinecap="round" opacity={0.6} />
            </g>
          </g>
        );
      })}
      {/* antibodies */}
      {VIRUSES.map((_, i) =>
        [0, 1, 2, 3].map((j) => {
          const turn = order.indexOf(i);
          const gone = clamp01((time - meal(turn) + 0.12) / 0.42);
          const u = clamp01((time - arrives(i, j) + 1.3) / 1.3);
          if (u <= 0 || gone >= 1) return null;
          const [vx, vy] = at(i);
          const a = spin(i) + (j * TAU) / 4;
          const seat: Pt = [vx + 41 * Math.cos(a), vy + 41 * Math.sin(a)];
          const k = smooth(u);
          const start: Pt = [source[0] + 40, source[1] + (j - 1.5) * 16];
          const bend = (j % 2 ? 1 : -1) * 60 * Math.sin(Math.PI * k);
          const [x, y] = [lerp(start[0], seat[0], k), lerp(start[1], seat[1], k) + bend];
          // It arrives arms first.
          const facing = u < 1 ? (Math.atan2(vy - y, vx - x) * 180) / Math.PI + 90 : (a * 180) / Math.PI - 90;
          return (
            <path key={`${i}${j}`} d="M0 17V3L-9 -8M0 3L9 -8" transform={`translate(${n(x)} ${n(y)}) rotate(${n(facing)}) scale(${n((1 - gone) * 10) / 10})`} fill="none" stroke={c.purple} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
          );
        }),
      )}
      {eater && (
        <g transform={`translate(${n(eater[0])} ${n(eater[1])})`}>
          <path d={blob(60)} fill={c.green} fillOpacity={0.42} stroke={c.green} strokeWidth={4.5} strokeLinejoin="round" />
          <circle cx={-14} cy={10} r={19} fill={c.green} opacity={0.6} />
          {order.slice(0, Math.max(0, stops.filter((q, k) => k > 0 && k < 6 && q.t < time).length)).map((v, i) => (
            <circle key={v} cx={n(18 * Math.cos(i * 1.9 + t))} cy={n(22 * Math.sin(i * 1.9 + t))} r={7} fill="#94a3b8" opacity={n(clamp01(1 - (time - meal(i) - 0.6) / 2.4))} />
          ))}
        </g>
      )}
      <rect x={n(W * 0.55 - 220)} y={18} width={440} height={42} rx={12} fill={c.bg} opacity={0.8} />
      <Label x={W * 0.55} y={49} size={30} color={message[1]} anchor="middle">
        {message[0]}
      </Label>
    </g>
  );
};
