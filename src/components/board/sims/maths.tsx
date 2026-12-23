"use client";

import { clamp01, smooth } from "@/lib/board/anim";
import { mulberry32 } from "@/lib/board/random";
import { Arrow, Label, lerp, line, mix, n, remember, TAU, type Pt, type Sim } from "./kit";

const money = (v: number) => `$${Math.round(v).toLocaleString("en-US")}`;

/** Interest is paid on the interest too, so the same percentage adds more every year. */
export const compoundGrowth: Sim = (s) => {
  const { W, H, c, t } = s;
  const years = 40;
  const rate = s.scrub !== null ? 0.01 + Math.round(s.scrub * 11) / 100 : 0.07;
  const run = 10;
  const clock = s.still ? years : s.scrub !== null ? years : Math.min(years, ((t % (run + 5)) / run) ** 1.15 * years);
  const saved = 100;
  const at = (y: number) => saved * (1 + rate) ** y;
  const plain = (y: number) => saved * (1 + rate * y);
  const [x0, x1, foot, top] = [44, W * 0.68, H - 58, 74];
  // The scale leaves room for what's still to come, and grows with the slider.
  const most = Math.max(at(years), 700);
  const barW = (x1 - x0) / (years + 1);
  const Y = (v: number) => foot - (v / most) * (foot - top);
  const year = Math.floor(clock + 0.001);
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
      {[0, 10, 20, 30, 40].map((y) => (
        <Label key={y} x={x0 + (y + 0.5) * barW} y={foot + 32} size={23} color={c.ink} anchor="middle" opacity={0.75}>
          {y === 0 ? "now" : y}
        </Label>
      ))}
      <Label x={x0 + 4} y={42} size={28} color={c.accent}>
        {Math.round(rate * 100)}% a year: it doubles every {doubles.toFixed(0)} years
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
          <Label x={30} y={0} size={24} color={c.ink}>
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
  const size = 84;
  const [cx, cy] = [W * 0.21, H * 0.47];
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
  const [x0, y0] = [W * 0.55, (H - side) / 2 - 12];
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
  const [tx, ty, zoom] = [W * 0.13, 262, 0.92];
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
      <Arrow from={[W * 0.4, H * 0.45]} to={[W * 0.4 + 62, H * 0.45]} color={c.ink} width={5} head={17} opacity={0.5} />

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
      <Label x={px} y={146} size={26} color={c.ink}>
        at every peg:
      </Label>
      <Label x={px} y={176} size={26} color={c.ink}>
        left or right, by luck
      </Label>
      <Label x={px} y={236} size={26} color={c.blue}>
        middle: {choose(PEGS, PEGS / 2)} ways there
      </Label>
      <Label x={px} y={268} size={26} color={c.orange}>
        far edge: just 1 way
      </Label>
      <Label x={px} y={332} size={27} color={c.red} opacity={n(clamp01((total - 24) / 40))}>
        so luck adds up
      </Label>
      <Label x={px} y={362} size={27} color={c.red} opacity={n(clamp01((total - 24) / 40))}>
        to a bell curve
      </Label>
    </>
  );
};
