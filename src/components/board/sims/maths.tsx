"use client";

import { clamp01, smooth } from "@/lib/board/anim";
import { mulberry32 } from "@/lib/board/random";
import { Arrow, keyed, Label, lerp, line, mix, n, remember, setting, TAU, type Pt, type Sim } from "./kit";


/** Interest is paid on the interest too, so the same percentage adds more every year. */
export const compoundGrowth: Sim = (s) => {
  const { W, H, c, t } = s;
  const years = Math.min(60, Math.max(5, setting(s.items, /(\d+)\s*(?:years?|yrs?)\b/i) ?? 40));
  const given = setting(s.items, /([\d.]+)\s*%/);
  const rate = s.scrub !== null ? 0.01 + Math.round(s.scrub * 11) / 100 : Math.min(0.25, Math.max(0.005, (given ?? 7) / 100));
  const coin = s.items.join(" ").match(/[$€£₹¥]/)?.[0] ?? "$";
  const money = (v: number) => `${coin}${Math.round(v).toLocaleString("en-US")}`;
  const run = 10;
  // It runs on a little past the last year, until that bar has grown to its full height too.
  const end = years + 0.6;
  const clock = s.still || s.scrub !== null ? end : Math.min(end, ((t % (run + 5)) / run) ** 1.15 * end);
  const saved = Math.max(1, setting(s.items, /[$€£₹¥]\s*([\d.]+)/) ?? 100);
  const at = (y: number) => saved * (1 + rate) ** y;
  const plain = (y: number) => saved * (1 + rate * y);
  const [x0, x1, foot, top] = [44, W * 0.68, H - 58, 74];
  // The scale leaves room for what's still to come, and grows with the slider.
  const most = Math.max(at(years), saved * 2.5);
  const barW = (x1 - x0) / (years + 1);
  const Y = (v: number) => foot - (v / most) * (foot - top);
  const year = Math.min(years, Math.floor(clock + 0.001));
  const now = at(year);
  const doubles = Math.log(2) / Math.log(1 + rate);
  const px = W * 0.735;
  const rows = [
    ["you put in", saved, c.blue],
    ["interest", plain(year) - saved, c.green],
    ["interest on interest", now - plain(year), c.orange],
  ] as const;
  return (
    <>
      <path d={`M${x0 - 10} ${top - 26}V${foot}H${n(x1 + 8)}`} fill="none" stroke={c.ink} strokeWidth={3} strokeLinecap="round" opacity={0.55} />
      {Array.from({ length: years + 1 }, (_, y) => {
        const up = smooth((clock - y + 1) / 1.6);
        if (up <= 0) return null;
        const x = x0 + y * barW;
        const layer = (a: number, b: number, color: string) => {
          const h = Math.max(0, Y(a) - Y(b)) * up;
          return h > 0.3 ? <rect x={n(x + 1)} y={n(foot - (foot - Y(b)) * up)} width={n(Math.max(2, barW - 2.4))} height={n(h + 0.4)} rx={1.5} fill={color} /> : null;
        };
        return (
          <g key={y}>
            {layer(plain(y), at(y), c.orange)}
            {layer(saved, plain(y), c.green)}
            {layer(0, saved, c.blue)}
          </g>
        );
      })}
      {/* each time it doubles */}
      {Array.from({ length: 6 }, (_, k) => (k + 1) * doubles)
        .filter((y) => y <= years && y > 3)
        .map((y, k) => {
          const show = clamp01((clock - y) * 1.5);
          const x = x0 + (y + 0.5) * barW;
          const v = saved * 2 ** (k + 1);
          return show > 0 ? (
            <g key={k} opacity={n(show)}>
              <circle cx={n(x)} cy={n(Y(v))} r={7} fill={c.accent} stroke="#fff" strokeWidth={2.4} />
              <Label x={x - 12} y={Y(v) - 13 - (k === 0 ? 6 : 0)} size={26} color={c.accent} anchor="end" halo={c.bg}>
                ×{2 ** (k + 1)}
              </Label>
            </g>
          ) : null;
        })}
      {Array.from({ length: years + 1 }, (_, y) => y).filter((y) => y % (years > 25 ? 10 : years > 10 ? 5 : 1) === 0).map((y) => (
        <Label key={y} x={x0 + (y + 0.5) * barW} y={foot + 32} size={23} color={c.ink} anchor="middle" opacity={0.75}>
          {y === 0 ? "now" : y}
        </Label>
      ))}
      <Label x={x0 + 4} y={42} size={28} color={c.accent}>
        {+(rate * 100).toFixed(1)}% a year: it doubles every {doubles.toFixed(0)} years
      </Label>
      <Label x={px} y={110} size={23} color={c.ink} opacity={0.75}>
        after {year} {year === 1 ? "year" : "years"}
      </Label>
      <Label x={px} y={160} size={50} color={c.accent}>
        {money(now)}
      </Label>
      {rows.map(([name, value, color], i) => (
        <g key={name} transform={`translate(${n(px)} ${212 + i * 66})`}>
          <rect y={-17} width={20} height={20} rx={5} fill={color} />
          <Label x={30} y={0} size={24} color={c.ink} room={W - px - 42}>
            {name}
          </Label>
          <Label x={30} y={30} size={29} color={color}>
            {money(value)}
          </Label>
        </g>
      ))}
    </>
  );
};

/* ------------------------------------------------------------------ */

const CIRCLES = [1, 2, 3, 5, 9];

/** Any repeating shape is a sum of plain circles turning at different speeds. Here: 4/π · (sin x + sin 3x / 3 + sin 5x / 5 + …). */
export const fourier: Sim = (s) => {
  const { W, H, c, t } = s;
  const each = 4.2;
  const count = s.scrub !== null ? 1 + Math.round(s.scrub * 11) : s.still ? 5 : CIRCLES[Math.floor(t / each) % CIRCLES.length];
  // A new circle grows into place instead of appearing.
  const fresh = s.scrub !== null || s.still ? 1 : smooth((t % each) / 0.9);
  const before = s.scrub !== null || s.still ? count : t < each ? 0 : CIRCLES[(Math.floor(t / each) + CIRCLES.length - 1) % CIRCLES.length];
  const weight = (k: number) => (k < before ? (k < count ? 1 : 1 - fresh) : k < count ? fresh : 0);
  const speed = 1.55;
  const angle = (s.still ? 2.35 : t) * speed;
  const [cx, cy] = [W * 0.21, H * 0.47];
  const size = Math.min(84, (cx - 10) / 1.72); // with all its circles stretched out it reaches this far
  const wide = 9;
  const sum = (a: number) => {
    let y = 0;
    for (let k = 0; k < 12; k++) if (weight(k)) y += (weight(k) * Math.sin((2 * k + 1) * a)) / (2 * k + 1);
    return ((4 / Math.PI) * y) * size;
  };
  // The chain of circles, each riding on the rim of the one before.
  const rings: { x: number; y: number; r: number }[] = [];
  let [x, y] = [cx, cy];
  for (let k = 0; k < 12; k++) {
    if (!weight(k)) continue;
    const r = ((4 / Math.PI) * size * weight(k)) / (2 * k + 1);
    rings.push({ x, y, r });
    x += r * Math.cos((2 * k + 1) * angle);
    y -= r * Math.sin((2 * k + 1) * angle);
  }
  const gx = W * 0.46;
  const gw = W - gx - 26;
  const wave = Array.from({ length: 181 }, (_, i): Pt => [gx + (i / 180) * gw, cy - sum(angle - (i / 180) * wide)]);
  // The square wave it's heading for.
  const square: Pt[] = [];
  for (let k = Math.floor((angle - wide) / Math.PI); k <= Math.floor(angle / Math.PI); k++) {
    const level = cy - (k % 2 === 0 ? size : -size);
    for (const a of [k * Math.PI, (k + 1) * Math.PI]) square.push([gx + clamp01((angle - a) / wide) * gw, level]);
  }
  const colors = [c.blue, c.purple, c.orange, c.green, c.red];
  return (
    <>
      <line x1={n(gx)} y1={n(cy)} x2={W - 20} y2={n(cy)} stroke={c.ink} strokeWidth={2} opacity={0.3} />
      <path d={line(square)} fill="none" stroke={c.ink} strokeWidth={3} strokeDasharray="5 9" strokeLinecap="round" opacity={0.36} />
      {rings.map((r, i) => (
        <g key={i} fill="none" stroke={colors[i % colors.length]}>
          <circle cx={n(r.x)} cy={n(r.y)} r={n(r.r)} strokeWidth={i ? 2.4 : 3.2} opacity={0.6} fill={colors[i % colors.length]} fillOpacity={0.05} />
        </g>
      ))}
      <path d={line([...rings.map((r): Pt => [r.x, r.y]), [x, y]])} fill="none" stroke={c.ink} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" opacity={0.75} />
      <line x1={n(x)} y1={n(y)} x2={n(gx)} y2={n(y)} stroke={c.accent} strokeWidth={2.6} strokeDasharray="4 7" />
      <path d={line(wave)} fill="none" stroke={c.accent} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={n(x)} cy={n(y)} r={8} fill={c.accent} stroke="#fff" strokeWidth={2.4} />
      <circle cx={n(gx)} cy={n(y)} r={9} fill={c.accent} stroke="#fff" strokeWidth={2.4} />
      <Label x={cx} y={48} size={32} color={c.accent} anchor="middle">
        {count === 1 ? "1 circle" : `${count} circles`}
      </Label>
      <Label x={gx + gw / 2} y={48} size={28} color={c.ink} anchor="middle" opacity={0.85}>
        {count === 1 ? "one circle draws a plain wave" : count < 5 ? "faster, smaller circles bend it" : "…and it turns into a square wave"}
      </Label>
      <Label x={W / 2} y={H - 24} size={25} color={c.ink} anchor="middle" opacity={0.75}>
        each circle turns 1, 3, 5, 7… times as fast as the first
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

/** Four copies of a triangle in one big square. What they leave free is c² one way, and a² + b² the other way. */
export const pythagoras: Sim = (s) => {
  const { W, H, c, t } = s;
  const cycle = 13;
  const q = t % cycle;
  // Out: one piece after another. Then hold, and back.
  const k = s.scrub !== null ? s.scrub : s.still ? 1 : q < 2.2 ? 0 : q < 5.6 ? (q - 2.2) / 3.4 : q < 10.6 ? 1 : 1 - smooth((q - 10.6) / 1.6);
  const [a, b] = [112, 196];
  const side = a + b;
  const [x0, y0] = [Math.min(W * 0.55, W - side - 24), (H - side) / 2 - 12];
  const first = smooth(k / 0.5);
  const then = smooth((k - 0.45) / 0.55);
  const before = 1 - smooth(k / 0.3);
  const after = smooth((k - 0.8) / 0.2);
  // Right-angled corner, then the ends of the two short sides; and how far each slides.
  const pieces: { at: Pt[]; move: Pt }[] = [
    { at: [[0, 0], [a, 0], [0, b]], move: [0, 0] },
    { at: [[side, side], [side, a], [b, side]], move: [-b * first, -a * first] },
    { at: [[side, 0], [a, 0], [side, a]], move: [0, b * then] },
    { at: [[0, side], [b, side], [0, b]], move: [a * then, 0] },
  ];
  const tilted: Pt[] = [[a, 0], [side, a], [b, side], [0, b]];
  const put = (pts: Pt[]) => pts.map(([x, y]) => `${n(x0 + x)},${n(y0 + y)}`).join(" ");
  const [tx, ty] = [W * 0.13, 262];
  const zoom = Math.min(0.92, (x0 - 74 - tx) / b);
  // An arrow in the middle of the gap between the triangle and the square.
  const [mid, half] = [(tx + b * zoom + x0) / 2, Math.min(31, (x0 - tx - b * zoom) / 2 - 14)];
  return (
    <>
      {/* one triangle, with its sides named */}
      <polygon points={`${n(tx)},${ty} ${n(tx + b * zoom)},${ty} ${n(tx)},${n(ty - a * zoom)}`} fill={c.accent} fillOpacity={0.32} stroke={c.accent} strokeWidth={4.5} strokeLinejoin="round" />
      <path d={`M${n(tx)} ${ty - 17}h17v17`} fill="none" stroke={c.accent} strokeWidth={3} />
      <Label x={tx - 24} y={ty - (a * zoom) / 2 + 12} size={40} color={c.blue} anchor="middle">
        a
      </Label>
      <Label x={tx + (b * zoom) / 2} y={ty + 40} size={40} color={c.green} anchor="middle">
        b
      </Label>
      <Label x={tx + (b * zoom) / 2 + 16} y={ty - (a * zoom) / 2 - 12} size={40} color={c.orange} anchor="middle">
        c
      </Label>
      <Label x={tx + 86} y={100} size={27} color={c.ink} anchor="middle">
        four of these
      </Label>
      <Label x={tx + 86} y={130} size={27} color={c.ink} anchor="middle">
        in one square
      </Label>
      <Arrow from={[mid - half, H * 0.45]} to={[mid + half, H * 0.45]} color={c.ink} width={5} head={17} opacity={0.5} />

      <rect x={n(x0)} y={n(y0)} width={side} height={side} fill={c.ink} fillOpacity={0.04} />
      <polygon points={put(tilted)} fill={c.orange} opacity={n(before * 0.42)} />
      <rect x={n(x0 + a)} y={n(y0)} width={b} height={b} fill={c.green} opacity={n(after * 0.42)} />
      <rect x={n(x0)} y={n(y0 + b)} width={a} height={a} fill={c.blue} opacity={n(after * 0.42)} />
      {pieces.map((p, i) => (
        <polygon key={i} points={put(p.at.map(([x, y]): Pt => [x + p.move[0], y + p.move[1]]))} fill={mix(c.bg, c.accent, s.dark ? 0.45 : 0.4)} stroke={c.accent} strokeWidth={4} strokeLinejoin="round" />
      ))}
      <rect x={n(x0)} y={n(y0)} width={side} height={side} fill="none" stroke={c.ink} strokeWidth={5} strokeLinejoin="round" />
      <Label x={x0 + side / 2} y={y0 + side / 2 + 20} size={60} color={c.orange} anchor="middle" opacity={n(before)}>
        c²
      </Label>
      <Label x={x0 + a + b / 2} y={y0 + b / 2 + 20} size={60} color={c.green} anchor="middle" opacity={n(after)}>
        b²
      </Label>
      <Label x={x0 + a / 2} y={y0 + b + a / 2 + 16} size={46} color={c.blue} anchor="middle" opacity={n(after)}>
        a²
      </Label>
      <Label x={W * 0.05} y={H - 74} size={28} color={c.ink} opacity={0.85}>
        {before > 0.5 ? "the space left over is c²" : after > 0.5 ? "the same space is now a² + b²" : "slide the triangles…"}
      </Label>
      <text x={n(W * 0.05)} y={H - 30} fontSize={44} fontWeight={700} className="board-text" opacity={n(lerp(0.12, 1, after))}>
        <tspan fill={c.blue}>a²</tspan>
        <tspan fill={c.ink}> + </tspan>
        <tspan fill={c.green}>b²</tspan>
        <tspan fill={c.ink}> = </tspan>
        <tspan fill={c.orange}>c²</tspan>
      </text>
    </>
  );
};

/* ------------------------------------------------------------------ */

const PEGS = 10;
const BALLS = 220;
/** Left or right at every peg, decided by a coin toss: where each ball turns and which slot it ends in. */
const tosses = remember((seed: number) => {
  const rnd = mulberry32(seed);
  return Array.from({ length: BALLS }, () => {
    let slot = 0;
    return Array.from({ length: PEGS }, () => (slot += rnd() < 0.5 ? 1 : 0));
  });
});
const choose = (m: number, k: number): number => (k === 0 ? 1 : (choose(m, k - 1) * (m - k + 1)) / k);

/** There's one way to always go left but hundreds of ways to end up in the middle. */
export const bellCurve: Sim = (s) => {
  const { W, H, c, t } = s;
  const paths = tosses(12);
  const fall = 2.1; // seconds from the top to the slots
  const pace = 22; // balls a second, once it gets going
  const release = (i: number) => (i < 5 ? i * 0.7 : 3.5 + (i - 5) / pace);
  const all = release(BALLS - 1) + fall;
  const time = s.scrub !== null ? 1e6 : s.still ? 1e6 : t % (all + 4);
  const dropped = s.scrub !== null ? Math.round(s.scrub * BALLS) : BALLS;
  const gap = Math.min(43, (W * 0.62) / (PEGS + 1));
  const [cx, top, rowH] = [W * 0.36, 58, 19];
  const slotX = (k: number) => cx + (k - PEGS / 2) * gap;
  const pegY = (r: number) => top + 14 + r * rowH;
  const mouth = pegY(PEGS) + 2;
  const foot = H - 34;
  const landed = Array<number>(PEGS + 1).fill(0);
  const flying: { i: number; x: number; y: number }[] = [];
  for (let i = 0; i < dropped; i++) {
    const u = (time - release(i)) / fall;
    if (u <= 0) break;
    const path = paths[i];
    if (u >= 1) {
      landed[path[PEGS - 1]]++;
      continue;
    }
    // It hops from peg to peg, and falls freely into its slot.
    const down = u * (PEGS + 1.6);
    const r = Math.min(PEGS, Math.floor(down));
    const k = r < PEGS ? down - r : clamp01((down - PEGS) / 0.6);
    const at = (j: number) => cx + ((j ? path[j - 1] : 0) - j / 2) * gap;
    const x = r < PEGS ? lerp(at(r), at(r + 1), k) : at(PEGS);
    const y = r < PEGS ? pegY(r) - 10 + rowH * (k * k * 1.5 - k * 0.5) : lerp(pegY(PEGS) - 10, foot - 16, k * k);
    flying.push({ i, x, y });
  }
  const total = landed.reduce((a, b) => a + b, 0);
  const tallest = (choose(PEGS, PEGS / 2) / 2 ** PEGS) * Math.max(60, dropped);
  const unit = (foot - mouth - 30) / (tallest * 1.18);
  // The smooth bell the slots are heading for.
  const spread = Math.sqrt(PEGS) / 2;
  const bell = Array.from({ length: 61 }, (_, i): Pt => {
    const k = -0.6 + (i / 60) * (PEGS + 1.2);
    return [slotX(k), foot - total * unit * (Math.exp(-((k - PEGS / 2) ** 2) / (2 * spread * spread)) / (spread * Math.sqrt(TAU)))];
  });
  const px = W * 0.735;
  return (
    <>
      <path d={`M${n(cx - 46)} 16L${n(cx - 13)} 48V60M${n(cx + 46)} 16L${n(cx + 13)} 48V60`} fill="none" stroke={c.ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      {Array.from({ length: PEGS }, (_, r) => Array.from({ length: r + 1 }, (_, k) => <circle key={`${r} ${k}`} cx={n(cx + (k - r / 2) * gap)} cy={n(pegY(r) + 3)} r={4.4} fill={c.ink} opacity={0.55} />))}
      {landed.map((count, k) => (
        <g key={k}>
          <rect x={n(slotX(k) - gap / 2 + 3)} y={n(foot - count * unit)} width={n(gap - 6)} height={n(count * unit)} rx={5} fill={mix(c.orange, c.blue, 1 - Math.abs(k - PEGS / 2) / (PEGS / 2))} opacity={0.85} />
          <line x1={n(slotX(k) - gap / 2)} y1={mouth + 14} x2={n(slotX(k) - gap / 2)} y2={foot} stroke={c.ink} strokeWidth={2.4} strokeLinecap="round" opacity={0.3} />
        </g>
      ))}
      <path d={`M${n(slotX(PEGS) + gap / 2)} ${mouth + 14}V${foot}H${n(slotX(0) - gap / 2)}`} fill="none" stroke={c.ink} strokeWidth={3} strokeLinecap="round" opacity={0.5} />
      {total > 24 && <path d={line(bell)} fill="none" stroke={c.red} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" opacity={n(clamp01((total - 24) / 40))} />}
      {flying.map((b) => (
        <circle key={b.i} cx={n(b.x)} cy={n(b.y)} r={8} fill={c.orange} stroke={s.dark ? "rgba(255,255,255,0.6)" : "#fff"} strokeWidth={1.8} />
      ))}
      <Label x={px} y={86} size={46} color={c.accent}>
        {total}
      </Label>
      <Label x={px + (total > 99 ? 82 : 58)} y={86} size={26} color={c.ink}>
        balls
      </Label>
      <Label x={px} y={146} size={26} color={c.ink} room={W - px - 14}>
        at every peg:
      </Label>
      <Label x={px} y={176} size={26} color={c.ink} room={W - px - 14}>
        left or right, by luck
      </Label>
      <Label x={px} y={236} size={26} color={c.blue} room={W - px - 14}>
        middle: {choose(PEGS, PEGS / 2)} ways there
      </Label>
      <Label x={px} y={268} size={26} color={c.orange} room={W - px - 14}>
        far edge: just 1 way
      </Label>
      <Label x={px} y={332} size={27} color={c.red} room={W - px - 14} opacity={n(clamp01((total - 24) / 40))}>
        so luck adds up
      </Label>
      <Label x={px} y={362} size={27} color={c.red} room={W - px - 14} opacity={n(clamp01((total - 24) / 40))}>
        to a bell curve
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

/** A hot week, then a wet one: [seconds, how many more people want an ice cream]. */
const WEATHER: [number, number][] = [[0, 0], [2.4, 0], [4.4, 1], [8.2, 1], [10.6, -1], [14.2, -1], [16.4, 0]];

/** Sellers offer more when the price is high; buyers want more when it's low. The price settles where the two agree. */
export const supplyDemand: Sim = (s) => {
  const { W, H, c, t } = s;
  const want = s.scrub !== null ? s.scrub * 2 - 1 : s.still ? 0.8 : keyed(WEATHER, t);
  const shift = want * 0.24;
  const [x0, x1, top, foot] = [64, W * 0.64, 58, H - 86];
  const X = (q: number) => lerp(x0, x1, q);
  const Y = (p: number) => lerp(foot, top, p);
  const supply = (q: number) => 0.1 + 0.8 * q;
  const demand = (q: number, d: number) => 0.9 + d - 0.8 * q;
  const at = (d: number): Pt => [0.5 + d / 1.6, 0.5 + d / 2];
  const [q, p] = at(shift);
  const [q0, p0] = at(0);
  const cut = (d: number): Pt[] => {
    // Only the part that fits on the axes.
    const [a, b] = [Math.max(0.03, (d + 0.9 - 0.98) / 0.8), Math.min(0.97, (d + 0.9 - 0.03) / 0.8)];
    return [[X(a), Y(demand(a, d))], [X(b), Y(demand(b, d))]];
  };
  const now = cut(shift);
  const price = 1 + p * 4;
  const sold = Math.round(q * 20);
  const moved = Math.abs(want) > 0.08;
  const px = W * 0.7;
  const pw = W - px - 26;
  const cone = (x: number, y: number, i: number) => (
    <g key={i} transform={`translate(${n(x)} ${n(y)})`} stroke="#1f2937" strokeWidth={2} strokeLinejoin="round">
      <path d="M-9 2L0 25L9 2Z" fill="#fbbf24" />
      <circle cy={-5} r={11} fill={["#f9a8d4", "#a7f3d0", "#fef3c7"][i % 3]} />
    </g>
  );
  return (
    <>
      <path d={`M${x0} ${top - 22}V${foot}H${n(x1 + 14)}`} fill="none" stroke={c.ink} strokeWidth={3.4} strokeLinecap="round" opacity={0.6} />
      <Label x={x0 + 10} y={top - 18} size={26} color={c.ink} opacity={0.8}>
        price
      </Label>
      <Label x={x1 + 8} y={foot + 34} size={26} color={c.ink} anchor="end" opacity={0.8}>
        how many are sold →
      </Label>
      {moved && <path d={line(cut(0))} stroke={c.blue} strokeWidth={3.4} strokeDasharray="6 10" strokeLinecap="round" opacity={0.42} />}
      <path d={line([[X(0.03), Y(supply(0.03))], [X(0.97), Y(supply(0.97))]])} stroke={c.green} strokeWidth={6.5} strokeLinecap="round" />
      <path d={line(now)} stroke={c.blue} strokeWidth={6.5} strokeLinecap="round" />
      {moved && Math.abs(shift) > 0.05 && [0.26, 0.74].map((k) => {
        const y = demand(k, 0);
        return <Arrow key={k} from={[X(k) + Math.sign(shift) * 12, Y(y)]} to={[X(k) + (shift / 0.8) * (x1 - x0) - Math.sign(shift) * 12, Y(y)]} color={c.blue} width={4} head={13} opacity={0.75} />;
      })}
      <path d={`M${x0} ${n(Y(p))}H${n(X(q))}V${foot}`} fill="none" stroke={c.orange} strokeWidth={3.4} strokeDasharray="7 8" />
      {moved && <circle cx={n(X(q0))} cy={n(Y(p0))} r={7} fill={c.orange} opacity={0.35} />}
      <circle cx={n(X(q))} cy={n(Y(p))} r={n(19 + 2 * Math.sin(t * 4))} fill={c.orange} opacity={0.26} />
      <circle cx={n(X(q))} cy={n(Y(p))} r={11} fill={c.orange} stroke="#fff" strokeWidth={3} />
      <Label x={X(0.95)} y={Y(supply(0.95)) - 18} size={29} color={c.green} anchor="end">
        sellers
      </Label>
      <Label x={now[1][0] + (shift > 0.1 ? -10 : 8)} y={now[1][1] + (shift > 0.1 ? 34 : -10)} size={29} color={c.blue} anchor={shift > 0.1 ? "end" : "start"}>
        buyers
      </Label>
      {/* the ice cream stand */}
      <Label x={px + pw / 2} y={62} size={26} color={want > 0.15 ? c.orange : want < -0.15 ? c.blue : c.ink} anchor="middle">
        {want > 0.15 ? "A heatwave!" : want < -0.15 ? "A rainy week" : "An ordinary week"}
      </Label>
      <Label x={px + pw / 2} y={128} size={54} color={c.orange} anchor="middle">
        ${price.toFixed(2)}
      </Label>
      <Label x={px + pw / 2} y={158} size={24} color={c.ink} anchor="middle" opacity={0.75}>
        for an ice cream
      </Label>
      {Array.from({ length: sold }, (_, i) => cone(px + 14 + (i % 5) * ((pw - 28) / 4), 204 + Math.floor(i / 5) * 50, i))}
      <Label x={W / 2} y={H - 14} size={26} color={c.ink} anchor="middle" opacity={0.85}>
        {want > 0.15 ? "more people want one: the price goes up, and more get made" : want < -0.15 ? "fewer want one: the price drops, and fewer get made" : "the price settles where both sides agree"}
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

interface Warp {
  name: string;
  says: string;
  turn: number;
  lean: number;
  wide: number;
  tall: number;
}
const WARPS: Warp[] = [
  { name: "Leave it", says: "nothing moves", turn: 0, lean: 0, wide: 1, tall: 1 },
  { name: "Turn", says: "everything keeps its shape", turn: 50, lean: 0, wide: 1, tall: 1 },
  { name: "Lean", says: "squares become slanted", turn: 0, lean: 0.9, wide: 1, tall: 1 },
  { name: "Stretch", says: "twice as wide, half as tall", turn: 0, lean: 0, wide: 2, tall: 0.5 },
  { name: "All at once", says: "turn, lean and stretch", turn: 26, lean: 0.4, wide: 1.5, tall: 0.9 },
];

/** Two arrows say it all: where a matrix sends them decides where every point goes. */
export const gridWarp: Sim = (s) => {
  const { W, H, c, t } = s;
  const each = 3;
  const clock = s.scrub !== null ? s.scrub * (WARPS.length - 1) : s.still ? 4.9 : (t / each) % WARPS.length;
  const k = Math.min(WARPS.length - 1, Math.floor(clock));
  const u = s.scrub !== null ? clock - k : smooth((clock - k) / 0.55);
  // While running, each step ends on its own shape; by hand, the slider moves from one to the next.
  const from = s.scrub !== null ? WARPS[k] : WARPS[(k + WARPS.length - 1) % WARPS.length];
  const to = s.scrub !== null ? WARPS[Math.min(WARPS.length - 1, k + 1)] : WARPS[k];
  const w = { turn: lerp(from.turn, to.turn, u), lean: lerp(from.lean, to.lean, u), wide: lerp(from.wide, to.wide, u), tall: lerp(from.tall, to.tall, u) };
  const shown = s.scrub !== null && u < 0.5 ? from : to;
  const [cos, sin] = [Math.cos((w.turn * Math.PI) / 180), Math.sin((w.turn * Math.PI) / 180)];
  // Turn · lean · stretch: the columns are where the two arrows land.
  const [a, c1] = [cos * w.wide, sin * w.wide];
  const [b, d] = [(cos * w.lean - sin) * w.tall, (sin * w.lean + cos) * w.tall];
  const unit = 50;
  const [ox, oy] = [W * 0.33, 236];
  const put = (x: number, y: number): Pt => [ox + (a * x + b * y) * unit, oy - (c1 * x + d * y) * unit];
  const grid = (at: (x: number, y: number) => Pt) => Array.from({ length: 17 }, (_, i) => i - 8).map((i) => line([at(i, -8), at(i, 8)]) + line([at(-8, i), at(8, i)])).join("");
  const poly = (pts: Pt[]) => line(pts.map(([x, y]) => put(x, y)), true);
  const num = (v: number) => (Math.abs(v) < 0.05 ? "0" : v.toFixed(1).replace(".0", "").replace("-", "−"));
  const [i1, j1] = [put(1, 0), put(0, 1)];
  const px = W * 0.7;
  const mid = px + (W - px - 24) / 2;
  const area = a * d - b * c1;
  return (
    <>
      <clipPath id={s.id("plane")}>
        <rect x={14} y={14} width={n(W * 0.66 - 14)} height={H - 28} rx={14} />
      </clipPath>
      <g clipPath={`url(#${s.id("plane")})`}>
        <path d={grid((x, y) => [ox + x * unit, oy - y * unit])} stroke={c.ink} strokeWidth={1.6} opacity={0.13} />
        <path d={grid(put)} stroke={c.blue} strokeWidth={2.4} opacity={0.55} />
        <path d={line([put(-8, 0), put(8, 0)]) + line([put(0, -8), put(0, 8)])} stroke={c.ink} strokeWidth={4} opacity={0.6} />
        {/* a little house, to see what happens to shapes */}
        <path d={poly([[1, 1], [3, 1], [3, 2.4], [2, 3.2], [1, 2.4]])} fill={c.purple} fillOpacity={0.3} stroke={c.purple} strokeWidth={4} strokeLinejoin="round" />
        <path d={poly([[1.65, 1], [2.15, 1], [2.15, 1.75], [1.65, 1.75]])} fill={c.purple} fillOpacity={0.6} />
        <path d={poly([[0, 0], [1, 0], [1, 1], [0, 1]])} fill={c.orange} fillOpacity={0.34} />
        <Arrow from={[ox, oy]} to={i1} color={c.green} width={8} head={20} />
        <Arrow from={[ox, oy]} to={j1} color={c.red} width={8} head={20} />
        <circle cx={n(ox)} cy={oy} r={7} fill={c.ink} />
      </g>
      <Label x={mid} y={74} size={42} color={c.accent} anchor="middle">
        {shown.name}
      </Label>
      <Label x={mid} y={108} size={24} color={c.ink} anchor="middle" opacity={0.8} room={2 * (W - 12 - mid)}>
        {shown.says}
      </Label>
      <path d={`M${n(mid - 66)} 150H${n(mid - 82)}V262H${n(mid - 66)}M${n(mid + 66)} 150H${n(mid + 82)}V262H${n(mid + 66)}`} fill="none" stroke={c.ink} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />
      {(
        [
          [-38, 194, a, c.green],
          [-38, 246, c1, c.green],
          [38, 194, b, c.red],
          [38, 246, d, c.red],
        ] as const
      ).map(([x, y, v, color]) => (
        <Label key={`${x}${y}`} x={mid + x} y={y} size={38} color={color} anchor="middle">
          {num(v)}
        </Label>
      ))}
      <Label x={mid - 38} y={294} size={24} color={c.green} anchor="middle">
        green
      </Label>
      <Label x={mid + 38} y={294} size={24} color={c.red} anchor="middle">
        red
      </Label>
      <Label x={mid} y={322} size={24} color={c.ink} anchor="middle" opacity={0.75}>
        arrow lands here
      </Label>
      <Label x={mid} y={382} size={27} color={c.orange} anchor="middle">
        areas × {num(area)}
      </Label>
      <Label x={mid} y={414} size={23} color={c.ink} anchor="middle" opacity={0.75}>
        (the determinant)
      </Label>
    </>
  );
};
