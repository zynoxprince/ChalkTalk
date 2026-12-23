"use client";

import { clamp01, easeOutCubic, smooth } from "@/lib/board/anim";
import { pointAlong } from "@/lib/board/path";
import { mulberry32 } from "@/lib/board/random";
import { Arrow, Cluster, dots, keyed, Label, lerp, line, mix, n, remember, Spark, TAU, type Pt, type Sim } from "./kit";

/** Turning the battery up, step by step: [seconds, volts]. */
const VOLTS: [number, number][] = [[0, 3], [4.6, 3], [5.4, 6], [8.6, 6], [9.4, 9], [13.4, 9], [14.4, 3]];

/** The battery pushes, the bulb resists, and what flows is one divided by the other. */
export const circuit: Sim = (s) => {
  const { W, H, c, t } = s;
  const open = s.scrub === null && !s.still && t < 1.1;
  const volts = s.scrub !== null ? s.scrub * 12 : s.still ? 9 : keyed(VOLTS, t);
  const ohms = 6;
  const amps = open ? 0 : volts / ohms;
  const power = amps * volts; // up to 24 W
  const [x0, x1, y0, y1] = [84, W * 0.545, 92, 366];
  const bulb: Pt = [x1, (y0 + y1) / 2 - 6];
  // Electrons leave the minus end, go round through the bulb and come back at the plus end.
  const loop: Pt[] = [[x0, 290], [x0, y1], [x1, y1], [x1, y0], [x0, y0], [x0, 168]];
  const long = loop.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - loop[i][0], p[1] - loop[i][1]), 0);
  // The distance they've drifted is the current added up over time.
  const drift = s.scrub !== null || s.still ? amps * t * 62 : Math.max(0, t - 1.1) * 62 * (volts / ohms);
  const count = Math.floor(long / 34);
  const lever = open ? -26 : s.scrub !== null || s.still ? 0 : -26 * (1 - smooth((t - 1.1) / 0.2));
  const swx = lerp(x0, x1, 0.5);
  const glow = clamp01(power / 16);
  const px = W * 0.7;
  const meter = (i: number, name: string, value: string, what: string, k: number, color: string) => {
    const y = 96 + i * 106;
    return (
      <g>
        <Label x={px} y={y} size={27} color={color}>
          {name}
        </Label>
        <Label x={W - 30} y={y} size={31} color={color} anchor="end">
          {value}
        </Label>
        <rect x={n(px)} y={y + 14} width={n(W - 30 - px)} height={13} rx={6.5} fill={c.ink} opacity={0.12} />
        <rect x={n(px)} y={y + 14} width={n(Math.max(13, (W - 30 - px) * clamp01(k)))} height={13} rx={6.5} fill={color} />
        <Label x={px} y={y + 54} size={23} color={c.ink} opacity={0.75}>
          {what}
        </Label>
      </g>
    );
  };
  return (
    <>
      <path d={line(loop)} fill="none" stroke={s.dark ? "#475569" : "#94a3b8"} strokeWidth={15} strokeLinejoin="round" strokeLinecap="round" />
      <path d={line(loop)} fill="none" stroke={s.dark ? "#1e293b" : "#e2e8f0"} strokeWidth={9} strokeLinejoin="round" strokeLinecap="round" />
      {/* switch */}
      <rect x={n(swx - 34)} y={y0 - 10} width={68} height={20} fill={s.dark ? "#1b2333" : "#fff"} />
      <circle cx={n(swx - 34)} cy={y0} r={7} fill={c.ink} />
      <circle cx={n(swx + 34)} cy={y0} r={7} fill={c.ink} />
      <line x1={n(swx - 34)} y1={y0} x2={n(swx + 34)} y2={y0} stroke={c.ink} strokeWidth={7} strokeLinecap="round" transform={`rotate(${n(lever)} ${n(swx - 34)} ${y0})`} />
      <Label x={swx} y={y0 + 38} size={23} color={c.ink} anchor="middle" opacity={0.75}>
        {open ? "switch open" : "switch closed"}
      </Label>
      {Array.from({ length: count }, (_, i) => {
        const [x, y] = pointAlong(loop, ((i / count) * long + drift) % long / long);
        if (Math.abs(x - swx) < 40 && Math.abs(y - y0) < 4 && open) return null;
        return (
          <g key={i} transform={`translate(${n(x)} ${n(y)})`}>
            <circle r={9} fill={c.blue} stroke="#fff" strokeWidth={1.8} />
            <path d="M-4 0H4" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" />
          </g>
        );
      })}
      {/* battery */}
      <rect x={x0 - 13} y={154} width={26} height={16} rx={4} fill={c.ink} />
      <rect x={x0 - 34} y={168} width={68} height={124} rx={12} fill={s.dark ? "#334155" : "#1f2937"} stroke={c.ink} strokeWidth={3} />
      <path d={`M${x0 - 34} 212V180Q${x0 - 34} 168 ${x0 - 22} 168H${x0 + 22}Q${x0 + 34} 168 ${x0 + 34} 180V212Z`} fill="#f59e0b" />
      <Label x={x0} y={202} size={36} color="#1f2937" anchor="middle">
        +
      </Label>
      <Label x={x0} y={262} size={28} color="#fff" anchor="middle">
        {volts.toFixed(volts < 9.95 && volts % 1 > 0.05 ? 1 : 0)} V
      </Label>
      {/* bulb */}
      <g transform={`translate(${n(bulb[0])} ${n(bulb[1])})`}>
        <circle r={n(46 + 74 * glow)} fill="#fde047" opacity={n(0.1 + glow * 0.22)} />
        <circle r={n(42 + 34 * glow)} fill="#fde047" opacity={n(glow * 0.35)} />
        {glow > 0.06 && Array.from({ length: 10 }, (_, i) => {
          const a = (i * TAU) / 10 + t * 0.15;
          const [r0, r1] = [54, 58 + 34 * glow + 3 * Math.sin(t * 6 + i)];
          return <line key={i} x1={n(r0 * Math.cos(a))} y1={n(r0 * Math.sin(a))} x2={n(r1 * Math.cos(a))} y2={n(r1 * Math.sin(a))} stroke="#f59e0b" strokeWidth={4} strokeLinecap="round" opacity={n(glow)} />;
        })}
        <circle r={42} fill={mix(s.dark ? "#1e293b" : "#f1f5f9", "#fef08a", glow)} stroke={c.ink} strokeWidth={4} />
        <path d="M0 42V22Q-22 12 -8 0Q8 -12 -8 -22Q-14 -30 0 -34V-42" fill="none" stroke={mix(s.dark ? "#94a3b8" : "#64748b", "#ea580c", glow)} strokeWidth={4.6} strokeLinecap="round" strokeLinejoin="round" />
      </g>
      {meter(0, "Voltage", `${volts.toFixed(1)} V`, "the battery’s push", volts / 12, c.orange)}
      {meter(1, "Resistance", `${ohms} Ω`, "what holds it back", 0.5, c.purple)}
      {meter(2, "Current", `${amps.toFixed(1)} A`, "how much flows", amps / 2, c.blue)}
      <Label x={W / 2} y={H - 22} size={28} color={c.ink} anchor="middle">
        {open ? "a gap anywhere stops the flow everywhere" : "current = voltage ÷ resistance"}
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

/** Uranium splits, and throws out neutrons that split more. Left alone it doubles every round; with control rods it's kept at one for one. */
export const chainReaction: Sim = (s) => {
  const { W, H, c, t } = s;
  const each = 1.25;
  const loop = 4 * each + 4.4;
  const round = Math.floor(t / loop);
  const rods = s.scrub !== null ? smooth((s.scrub - 0.3) / 0.4) : s.still ? 0 : round % 2;
  const tame = rods > 0.5;
  const time = s.still ? each * 3.9 : t % loop;
  const columns = [0.1, 0.32, 0.55, 0.78].map((k) => k * W);
  const splits = (g: number) => 0.7 + g * each;
  const at = (g: number, i: number): Pt => [columns[g], 226 + (i - (2 ** g - 1) / 2) * [0, 156, 84, 43][g]];
  const size = [1, 0.9, 0.72, 0.5];
  // With the rods in, one neutron of each pair is swallowed: only the middle line goes on.
  const line1 = [0, 1, 2, 4];
  const alive = (g: number, i: number) => !tame || i === line1[g];
  const colors: [string, string] = [c.red, c.blue];
  const nodes = [0, 1, 2, 3].flatMap((g) => Array.from({ length: 2 ** g }, (_, i) => ({ g, i, p: at(g, i) })));
  const counts = tame ? [1, 1, 1, 1] : [1, 2, 4, 8];
  const done = [0, 1, 2, 3].filter((g) => time >= splits(g)).length;
  return (
    <>
      {rods > 0.01 &&
        [0.21, 0.435, 0.665].map((k) => (
          <rect key={k} x={n(W * k - 11)} y={n(52 - 420 * (1 - rods))} width={22} height={352} rx={7} fill={s.dark ? "#475569" : "#94a3b8"} stroke={c.ink} strokeWidth={2.6} />
        ))}
      {/* neutrons flying on */}
      {nodes.map(({ g, i, p }) => {
        if (!alive(g, i)) return null;
        const u = (time - splits(g)) / each;
        if (u <= 0 || u > 1) return null;
        return [0, 1].map((k) => {
          const child = i * 2 + k;
          const to: Pt = g < 3 ? at(g + 1, child) : [W + 30, p[1] + (k ? 34 : -34)];
          const caught = tame && g < 3 && !alive(g + 1, child);
          const stop = caught ? 0.5 : 1;
          const q = Math.min(u, stop);
          if (tame && g === 3 && u > 0.5) return null;
          const fade = caught ? 1 - clamp01((u - stop) / 0.12) : 1;
          return fade > 0 ? (
            <g key={`${g}${i}${k}`} opacity={n(fade)}>
              <line x1={n(lerp(p[0], to[0], Math.max(0, q - 0.16)))} y1={n(lerp(p[1], to[1], Math.max(0, q - 0.16)))} x2={n(lerp(p[0], to[0], q))} y2={n(lerp(p[1], to[1], q))} stroke={c.orange} strokeWidth={4} strokeLinecap="round" opacity={0.45} />
              <circle cx={n(lerp(p[0], to[0], q))} cy={n(lerp(p[1], to[1], q))} r={7} fill={c.orange} stroke="#fff" strokeWidth={2} />
            </g>
          ) : null;
        });
      })}
      {time < splits(0) && (() => {
        const u = clamp01(time / splits(0));
        return <circle cx={n(lerp(-14, columns[0], u))} cy={n(lerp(250, 226, u))} r={7} fill={c.orange} stroke="#fff" strokeWidth={2} />;
      })()}
      {nodes.map(({ g, i, p }) => {
        const since = alive(g, i) ? time - splits(g) : -1;
        const k = size[g];
        const flash = since >= 0 ? Math.max(0, 1 - since / 0.5) : 0;
        const apart = since >= 0 ? easeOutCubic(clamp01(since / 0.9)) : 0;
        const shiver = since < 0 && since > -0.16 && alive(g, i) ? Math.sin(t * 70) * 2.5 : 0;
        const tilt = (i % 3) * 0.5 - 0.4;
        return (
          <g key={`${g}${i}`} transform={`translate(${n(p[0] + shiver)} ${n(p[1])}) scale(${k})`}>
            {flash > 0 && <circle r={n(30 + 70 * (1 - flash))} fill="#fde047" opacity={n(flash * 0.8)} />}
            {since < 0 ? (
              <Cluster count={26} r={7} colors={colors} edge={s.dark ? "#0f172a" : "#fff"} />
            ) : (
              [-1, 1].map((side) => (
                <g key={side} transform={`translate(${n(side * 34 * apart * Math.sin(tilt + 1.4) * 0.5)} ${n(side * 33 * apart)})`} opacity={n(1 - 0.35 * apart)}>
                  <Cluster count={side < 0 ? 14 : 11} r={7} colors={colors} edge={s.dark ? "#0f172a" : "#fff"} />
                </g>
              ))
            )}
          </g>
        );
      })}
      {counts.map((k, g) => (
        <Label key={g} x={columns[g]} y={38} size={g < done ? 36 : 30} color={g < done ? (tame ? c.green : c.orange) : c.ink} anchor="middle" opacity={g < done ? 1 : 0.25}>
          {k}
        </Label>
      ))}
      <Label x={W - 22} y={36} size={28} color={tame ? c.green : c.orange} anchor="end" opacity={done > 3 ? 1 : 0.2}>
        {tame ? "1, 1, 1…" : "16, 32…"}
      </Label>
      <Label x={W / 2} y={H - 22} size={27} color={tame ? c.green : c.ink} anchor="middle" room={W - 36}>
        {tame ? "control rods swallow the spare neutrons: steady heat, a power station" : done > 3 ? "after 80 doublings, a whole kilogram has split" : "each split sets off two more"}
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

/** The same amount has to get through every part of the pipe, so it speeds up where there's less room, and its pressure drops. */
export const fluidFlow: Sim = (s) => {
  const { W, H, c, t } = s;
  const squeeze = s.scrub !== null ? 0.05 + s.scrub * 0.7 : s.still ? 0.6 : 0.58 + 0.1 * Math.sin(t * 0.5);
  const [cy, wide] = [292, 86];
  const [x0, x1] = [14, W - 14];
  const narrow = (x: number) => {
    const u = clamp01(1 - Math.abs(x - W / 2) / (W * 0.2));
    return wide * (1 - squeeze * smooth(u * 1.35));
  };
  // Where the fluid gets to: equal volumes pass every point in equal times.
  const cells = 140;
  const volume = [0];
  for (let i = 0; i < cells; i++) volume.push(volume[i] + narrow(lerp(x0, x1, (i + 0.5) / cells)));
  const whole = volume[cells];
  const place = (v: number) => {
    let [lo, hi] = [0, cells];
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (volume[m] <= v) lo = m;
      else hi = m;
    }
    return lerp(x0, x1, (lo + (v - volume[lo]) / (volume[hi] - volume[lo])) / cells);
  };
  const flow = whole / 5.6; // it takes this many seconds to pass through
  const speed = (x: number) => wide / narrow(x);
  const [lanes, along] = [9, 26];
  const bins: string[] = ["", "", "", ""];
  for (let j = 0; j < lanes; j++)
    for (let i = 0; i < along; i++) {
      const rnd = mulberry32(i * 31 + j * 577);
      const v = (((i + rnd() * 0.8) / along) * whole + flow * (s.still ? 1 : t)) % whole;
      const x = place(v);
      const y = cy + ((j + 0.5) / lanes - 0.5 + (rnd() - 0.5) * 0.06) * 2 * 0.92 * narrow(x);
      const q = speed(x);
      bins[Math.min(3, Math.floor((q - 1) * 1.9))] += `M${n(x)} ${n(y)}h${n(Math.min(26, 5 * q))}`;
    }
  const edge = (side: number) => line(Array.from({ length: 71 }, (_, i): Pt => {
    const x = lerp(x0, x1, i / 70);
    return [x, cy + side * (narrow(x) + 5)];
  }));
  const gauge = (x: number) => {
    const level = Math.max(0.05, 1 - 0.115 * (speed(x) ** 2 - 1));
    const foot = cy - narrow(x) - 7;
    const top = 62;
    const y = lerp(foot, 82, clamp01(level));
    return (
      <g>
        <rect x={n(x - 14)} y={top} width={28} height={n(foot - top + 6)} fill={s.dark ? "#0f172a" : "#fff"} stroke={c.ink} strokeWidth={3} />
        <rect x={n(x - 11)} y={n(y)} width={22} height={n(foot - y + 6)} fill={c.blue} opacity={0.75} />
        <ellipse cx={n(x)} cy={n(y)} rx={11} ry={3} fill="#bfdbfe" />
      </g>
    );
  };
  const fast = speed(W / 2);
  const tones = [c.blue, mix(c.blue, c.purple, 0.6), mix(c.purple, c.orange, 0.5), c.orange];
  return (
    <>
      <path d={`${edge(-1)}L${x1} ${n(cy + wide)}${edge(1).replace("M", "L").split("L").filter(Boolean).reverse().map((p) => `L${p}`).join("")}Z`} fill={c.blue} opacity={s.dark ? 0.18 : 0.1} />
      {[0.15, 0.5, 0.85].map((k) => (
        <g key={k}>{gauge(W * k)}</g>
      ))}
      {bins.map((d, i) => d && <path key={i} d={d} fill="none" stroke={tones[i]} strokeWidth={7} strokeLinecap="round" />)}
      {[-1, 1].map((side) => (
        <path key={side} d={edge(side)} fill="none" stroke={c.ink} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      <Label x={W * 0.15} y={40} size={25} color={c.blue} anchor="middle">
        high pressure
      </Label>
      <Label x={W * 0.5} y={40} size={25} color={c.orange} anchor="middle">
        low pressure
      </Label>
      <Label x={W * 0.85} y={40} size={25} color={c.blue} anchor="middle">
        high pressure
      </Label>
      <Label x={W * 0.15} y={H - 40} size={27} color={c.blue} anchor="middle">
        wide: slow
      </Label>
      <Label x={W * 0.5} y={H - 40} size={27} color={c.orange} anchor="middle">
        narrow: {fast.toFixed(1)}× as fast
      </Label>
      <Label x={W * 0.85} y={H - 40} size={27} color={c.blue} anchor="middle">
        wide: slow
      </Label>
      <Label x={W / 2} y={H - 12} size={23} color={c.ink} anchor="middle" opacity={0.7}>
        the same amount must get through everywhere
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

const [SPECKS, HOP, SPREAD] = [96, 0.12, 17];
const GAPS = [0.2, 0.5, 0.8];
const GAP = 0.1; // half its height
/** Every speck wanders at random; it can only cross the middle at a gap. */
const wander = remember((w: number, h: number) => {
  const rnd = mulberry32(5);
  const at = Array.from({ length: SPECKS }, (): Pt => [rnd() * (w / 2 - 12), rnd() * h]);
  const go = at.map(() => rnd() * TAU);
  const frames: Pt[][] = [at.map((p): Pt => [...p])];
  for (let k = 0; k < SPREAD / HOP; k++) {
    at.forEach((p, i) => {
      go[i] += (rnd() - 0.5) * 2;
      const step = 20;
      let [x, y] = [p[0] + Math.cos(go[i]) * step, p[1] + Math.sin(go[i]) * step];
      if (x < 0 || x > w) [x, go[i]] = [x < 0 ? -x : 2 * w - x, Math.PI - go[i]];
      if (y < 0 || y > h) [y, go[i]] = [y < 0 ? -y : 2 * h - y, -go[i]];
      if (x > w / 2 !== p[0] > w / 2 && !GAPS.some((g) => Math.abs(y - g * h) < h * GAP)) [x, go[i]] = [w - x, Math.PI - go[i]];
      at[i] = [x, y];
    });
    frames.push(at.map((p): Pt => [...p]));
  }
  return { frames, right: frames.map((f) => f.filter(([x]) => x > w / 2).length) };
});

/** Nothing pushes them across. There are simply more on the crowded side to wander through. */
export const diffusion: Sim = (s) => {
  const { W, H, c, t } = s;
  const [bx, by, bw, bh] = [24, 70, Math.round(W * 0.6), 318];
  const { frames, right } = wander(bw - 28, bh - 28);
  const time = s.scrub !== null ? s.scrub * (SPREAD - 0.2) : s.still ? 8 : Math.min(SPREAD - 0.2, t % (SPREAD + 2.5));
  const k = Math.floor(time / HOP);
  const u = time / HOP - k;
  const jig = s.scrub !== null ? t : 0;
  const at = frames[k].map((p, i): Pt => {
    const q = frames[Math.min(frames.length - 1, k + 1)][i];
    return [bx + 14 + lerp(p[0], q[0], u) + Math.sin(jig * 9 + i) * (jig ? 2 : 0), by + 14 + lerp(p[1], q[1], u) + Math.cos(jig * 8 + i * 2) * (jig ? 2 : 0)];
  });
  const over = right[k];
  const mid = bx + bw / 2;
  const [gx, gw, top, foot] = [bx + bw + 48, W - bx - bw - 48 - 30, 112, 330];
  const Y = (v: number) => lerp(foot, top, v / SPECKS);
  const X = (q: number) => gx + (q / (SPREAD / HOP)) * gw;
  const seen = right.slice(0, k + 1);
  const curve = (f: (v: number) => number) => line(seen.filter((_, i) => i % 2 === 0 || i === k).map((v, i): Pt => [X(Math.min(k, i * 2)), Y(f(v))]));
  const even = Math.abs(over - SPECKS / 2) < SPECKS * 0.07;
  return (
    <>
      <rect x={bx} y={by} width={bw / 2} height={bh} rx={12} fill={c.accent} opacity={n(0.05 + 0.2 * (1 - over / SPECKS))} />
      <rect x={n(mid)} y={by} width={bw / 2} height={bh} rx={12} fill={c.accent} opacity={n(0.05 + (0.2 * over) / SPECKS)} />
      <path d={dots(at)} fill="none" stroke={c.accent} strokeWidth={14} strokeLinecap="round" />
      <path d={dots(at.map(([x, y]): Pt => [x - 2, y - 2]))} fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" opacity={0.6} />
      <rect x={bx} y={by} width={bw} height={bh} rx={12} fill="none" stroke={c.ink} strokeWidth={4} />
      {[0, ...GAPS, 1].slice(0, -1).map((g, i) => {
        const a = by + (i === 0 ? 0 : 14 + g * (bh - 28) + (bh - 28) * GAP + 8);
        const b = by + (i === 3 ? bh : 14 + GAPS[i] * (bh - 28) - (bh - 28) * GAP - 8);
        return <line key={g} x1={n(mid)} y1={n(a)} x2={n(mid)} y2={n(b)} stroke={c.ink} strokeWidth={9} strokeLinecap="round" />;
      })}
      <Label x={bx + bw / 4} y={by - 18} size={34} color={c.accent} anchor="middle">
        {SPECKS - over}
      </Label>
      <Label x={bx + (bw * 3) / 4} y={by - 18} size={34} color={c.orange} anchor="middle">
        {over}
      </Label>
      <Label x={bx + bw / 2} y={by - 20} size={23} color={c.ink} anchor="middle" opacity={0.7}>
        a wall with gaps
      </Label>
      <Label x={gx + gw / 2} y={78} size={24} color={c.ink} anchor="middle" opacity={0.8}>
        how many each side
      </Label>
      <line x1={gx} y1={n(Y(SPECKS / 2))} x2={n(gx + gw)} y2={n(Y(SPECKS / 2))} stroke={c.ink} strokeWidth={2} strokeDasharray="5 8" opacity={0.4} />
      <path d={`M${gx} ${top - 10}V${foot}H${n(gx + gw)}`} fill="none" stroke={c.ink} strokeWidth={3} strokeLinecap="round" opacity={0.6} />
      {k > 0 && (
        <>
          <path d={curve((v) => SPECKS - v)} fill="none" stroke={c.accent} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
          <path d={curve((v) => v)} fill="none" stroke={c.orange} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
        </>
      )}
      <Label x={gx + gw / 2} y={foot + 34} size={25} color={even ? c.green : c.ink} anchor="middle">
        {even ? "even on both sides" : "time →"}
      </Label>
      <Label x={W / 2} y={H - 22} size={27} color={c.ink} anchor="middle" opacity={0.88}>
        {even ? "they still cross, but as many each way" : "no one pushes: they wander, and more start on the left"}
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

const UV = "#a855f7";
const RED = "#ef4444";
/** An electron can only be on certain steps. To change step it takes in or gives off light of exactly the right colour. (Hydrogen.) */
export const atomOrbitals: Sim = (s) => {
  const { W, H, c, t } = s;
  const loop = 10;
  const time = s.scrub !== null ? s.scrub * loop * 0.999 : s.still ? 4.7 : t % loop;
  const shells = [58, 112, 166];
  const [cx, cy] = [W * 0.31, H * 0.485];
  const jump = (at: number) => smooth((time - at) / 0.45);
  // Up from the first shell to the third, then down in two steps.
  const r = shells[0] + (shells[2] - shells[0]) * jump(1.7) - (shells[2] - shells[1]) * jump(4.2) - (shells[1] - shells[0]) * jump(6.8);
  const level = 1 + 2 * jump(1.7) - jump(4.2) - jump(6.8);
  // It circles more slowly further out; the angle is the speed added up over time.
  const angle = -(s.still ? 2.2 : t) * 1.5 - 0.6;
  const e: Pt = [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  const wave = (from: Pt, to: Pt, u: number, color: string, tight: number) => {
    const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const a = (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;
    const d = lerp(-20, len, u);
    return (
      <g transform={`translate(${n(from[0])} ${n(from[1])}) rotate(${n(a)}) translate(${n(d)} 0)`} stroke={color} fill="none" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round">
        <path d={line(Array.from({ length: 31 }, (_, i): Pt => [-62 + i * 2, 11 * Math.sin((i / 30) * TAU * tight) * Math.sin((i / 30) * Math.PI)]))} />
        <path d="M-6 -9L6 0L-6 9" />
      </g>
    );
  };
  const where = (at: number): Pt => {
    const a = -(s.scrub !== null || s.still ? 0 : t - time + at) * 1.5 - 0.6;
    return s.scrub !== null || s.still ? e : [cx + shells[at < 3 ? 0 : at < 5 ? 2 : 1] * Math.cos(a), cy + shells[at < 3 ? 0 : at < 5 ? 2 : 1] * Math.sin(a)];
  };
  const steps = [0, 1.512, 1.89].map((k) => 344 - k * 134); // the true spacing of hydrogen's levels
  const lx = W * 0.65;
  const lw = W - lx - 64;
  const ly = lerp(steps[Math.floor(level) - 1], steps[Math.min(2, Math.ceil(level) - 1)], level % 1);
  const [says, tone] = time < 1.7 ? ["ultraviolet light comes in…", UV] : time < 4.2 ? ["…and lifts the electron two steps", UV] : time < 6.8 ? ["one step down: out comes red light", RED] : time < 9 ? ["back to the bottom: ultraviolet out", UV] : ["it can’t stop between the steps", c.ink];
  return (
    <>
      {shells.map((R, i) => (
        <g key={R}>
          <circle cx={n(cx)} cy={n(cy)} r={R} fill="none" stroke={c.ink} strokeWidth={2.6} strokeDasharray="6 9" strokeLinecap="round" opacity={Math.round(level) === i + 1 ? 0.75 : 0.32} />
          <Label x={cx} y={cy - R + 8} size={24} color={c.ink} anchor="middle" halo={c.bg} opacity={0.8}>
            {i + 1}
          </Label>
        </g>
      ))}
      <circle cx={n(cx)} cy={n(cy)} r={30} fill={c.orange} opacity={0.2} />
      <circle cx={n(cx)} cy={n(cy)} r={18} fill={c.red} stroke="#fff" strokeWidth={3} />
      <path d={`M${n(cx - 7)} ${n(cy)}h14M${n(cx)} ${n(cy - 7)}v14`} stroke="#fff" strokeWidth={4} strokeLinecap="round" />
      {time < 1.72 && wave([24, 56], where(1.7), clamp01(time / 1.7), UV, 5)}
      {time > 4.35 && time < 5.9 && wave(where(4.3), [cx + 60, -40], clamp01((time - 4.35) / 1.5), RED, 2.5)}
      {time > 6.95 && time < 8.4 && wave(where(6.9), [cx - 250, H + 40], clamp01((time - 6.95) / 1.4), UV, 5)}
      <Spark x={e[0]} y={e[1]} r={12} color={c.blue} />
      <Label x={cx} y={H - 20} size={24} color={c.ink} anchor="middle" opacity={0.7}>
        a hydrogen atom
      </Label>
      {/* the ladder of energies */}
      <line x1={n(lx - 34)} y1={40} x2={n(lx - 34)} y2={H - 40} stroke={c.ink} strokeWidth={1.8} opacity={0.18} />
      <Label x={lx + lw / 2} y={48} size={26} color={c.ink} anchor="middle" opacity={0.85}>
        its energy steps
      </Label>
      {steps.map((y, i) => (
        <g key={y}>
          <line x1={n(lx)} y1={n(y)} x2={n(lx + lw)} y2={n(y)} stroke={c.ink} strokeWidth={5} strokeLinecap="round" opacity={Math.abs(level - i - 1) < 0.1 ? 1 : 0.45} />
          <Label x={lx + lw + 16} y={y + 9} size={28} color={c.ink}>
            {i + 1}
          </Label>
        </g>
      ))}
      {time > 1.7 && time < 4 && <Arrow from={[lx + 40, steps[0] - 8]} to={[lx + 40, steps[2] + 6]} color={UV} width={5} head={15} />}
      {time > 4.2 && time < 6.6 && <Arrow from={[lx + 70, steps[2] + 4]} to={[lx + 70, steps[1] - 4]} color={RED} width={5} head={15} />}
      {time > 6.8 && time < 9 && <Arrow from={[lx + 100, steps[1] + 6]} to={[lx + 100, steps[0] - 8]} color={UV} width={5} head={15} />}
      <Spark x={lx + lw * 0.72} y={ly - 13} r={11} color={c.blue} />
      <Label x={W - 24} y={H - 20} size={26} color={tone} anchor="end">
        {says}
      </Label>
    </>
  );
};
