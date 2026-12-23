"use client";

import { clamp01, easeOutCubic, smooth } from "@/lib/board/anim";
import { mulberry32 } from "@/lib/board/random";
import { Arrow, Label, lerp, line, mix, n, TAU, through, type Pt, type Sim } from "./kit";

const PHASES: [string, string, string][] = [
  ["Copy", "all its DNA is copied", ""],
  ["Pack", "the DNA packs into X shapes", "prophase"],
  ["Line up", "they line up in the middle", "metaphase"],
  ["Pull apart", "threads pull the copies apart", "anaphase"],
  ["Pinch", "the cell pinches in two", "telophase"],
];

/** One cell becomes two with the same DNA: every chromosome is copied, and each side gets one of each pair of copies. */
export const mitosis: Sim = (s) => {
  const { W, H, c, t } = s;
  const cycle = s.scrub !== null ? s.scrub : s.still ? 0.62 : Math.min(1, (t % 15) / 13);
  const at = (from: number, to: number) => smooth((cycle - from) / (to - from));
  const [packed, lined, pulled, pinched] = [at(0.18, 0.36), at(0.38, 0.52), at(0.58, 0.74), at(0.76, 0.93)];
  const stage = cycle < 0.18 ? 0 : cycle < 0.38 ? 1 : cycle < 0.57 ? 2 : cycle < 0.76 ? 3 : 4;
  const k = Math.min(1, W / 780);
  const [cx, cy] = [W * 0.35, 238];
  const R = lerp(142, 104, pinched);
  const d = 116 * pinched + 16 * pulled * (1 - pinched);
  // The outline: one circle, then two joined by a narrowing neck.
  const neck = R * (1 - pinched) ** 0.7;
  const outline: Pt[] = [];
  for (let i = 0; i <= 60; i++) {
    const x = -(R + d) + (i / 60) * 2 * (R + d);
    const u = Math.abs(x);
    const y = u >= d ? Math.sqrt(Math.max(0, R * R - (u - d) ** 2)) : lerp(neck, R, smooth(u / Math.max(1, d)));
    outline.push([x, -y]);
  }
  const shape = `${line(outline)}${line([...outline].reverse().map(([x, y]): Pt => [x, -y])).replace("M", "L")}Z`;
  const pole = lerp(24, 118, at(0.22, 0.42)) + pulled * 18;
  const colors = [c.blue, c.orange, c.blue, c.orange];
  const long = [25, 25, 17, 17];
  const rows = [-84, -26, 27, 74];
  // Loose in the nucleus, then in a row, then one copy to each side.
  const loose: Pt[] = [[-32, -30], [32, -26], [-28, 34], [30, 32]];
  const fibres = at(0.26, 0.42) * (1 - at(0.76, 0.84));
  const jiggle = (i: number, w: number) => Math.sin(t * w + i * 2.1) * 3 * (1 - lined * 0.7);
  const rod = (len: number, bend: number, thick: number, color: string, wild: number, seed: number) => {
    // Tangled while it's unpacked, a neat bent rod once packed.
    const pts = Array.from({ length: 13 }, (_, j): Pt => {
      const u = j / 12 - 0.5;
      return [bend * (1 - 4 * u * u) + Math.sin(j * 1.9 + seed) * 17 * wild, u * 2 * len * (1 + wild * 0.5) + Math.cos(j * 2.3 + seed * 2) * 13 * wild];
    });
    return <path d={line(through(pts, 3))} fill="none" stroke={color} strokeWidth={n(thick)} strokeLinecap="round" strokeLinejoin="round" />;
  };
  const nucleus = 1 - at(0.24, 0.36);
  const renewed = at(0.84, 0.95);
  return (
    <>
      <g transform={`translate(${n(cx)} ${cy}) scale(${Math.round(k * 100) / 100})`}>
        <path d={shape} fill={c.green} fillOpacity={s.dark ? 0.2 : 0.15} stroke={c.green} strokeWidth={6} strokeLinejoin="round" />
        {nucleus > 0.02 && <circle r={82} fill={c.purple} fillOpacity={0.12 * nucleus} stroke={c.purple} strokeWidth={4} strokeDasharray={nucleus < 1 ? `${n(4 + 22 * nucleus)} ${n(4 + 26 * (1 - nucleus))}` : undefined} opacity={n(nucleus)} />}
        {renewed > 0.02 && [-1, 1].map((side) => <circle key={side} cx={n(side * d)} r={58} fill={c.purple} fillOpacity={0.12} stroke={c.purple} strokeWidth={4} opacity={n(renewed)} />)}
        {/* pulling threads */}
        {[-1, 1].map((side) => (
          <g key={side} opacity={n(fibres)}>
            {loose.map((_, i) => {
              const y = lerp(rows[i], rows[i] * 0.72, pulled);
              const x = side * (4 + pulled * 74);
              return <path key={i} d={`M${n(side * pole)} 0Q${n(side * pole * 0.62)} ${n(y * 0.78)} ${n(x)} ${n(y)}`} fill="none" stroke="#f59e0b" strokeWidth={2.6} opacity={0.8} />;
            })}
          </g>
        ))}
        {[-1, 1].map((side) => pinched < 0.7 && <circle key={side} cx={n(side * pole)} r={8} fill="#f59e0b" stroke="#fff" strokeWidth={2} opacity={n(0.35 + 0.65 * packed)} />)}
        {loose.map((home, i) => {
          const [x, y] = [lerp(home[0], 0, lined) + jiggle(i, 1.7), lerp(home[1], rows[i], lined) + jiggle(i + 5, 1.4)];
          const wild = Math.max(1 - packed, at(0.88, 1) * 0.5);
          const thick = lerp(4.5, 11.5, packed) * (1 - 0.45 * at(0.88, 1));
          return [-1, 1].map((side) => {
            const copy = cycle > 0.06 || side < 0 ? 1 : 0;
            const apart = lerp(4, 13, packed) * at(0.06, 0.16) * (1 - pulled);
            const away = pulled * lerp(88, d - 4, pinched);
            // Joined in the middle, so the two copies make an X. Pulled by the middle, the arms trail behind.
            const bend = -side * lerp(9 * packed, -16, Math.min(1, pulled * 2.4) * (1 - at(0.86, 0.95)));
            return copy ? (
              <g key={`${i}${side}`} transform={`translate(${n(x + side * (apart + away))} ${n(lerp(y, y * 0.72, pulled))}) `}>
                {rod(long[i], bend, thick, colors[i], wild, i * 1.7)}
              </g>
            ) : null;
          });
        })}
      </g>
      <Label x={W * 0.69} y={78} size={36} color={c.accent}>
        {PHASES[stage][0]}
      </Label>
      <Label x={W * 0.69} y={110} size={24} color={c.ink} opacity={0.65}>
        {PHASES[stage][2]}
      </Label>
      {PHASES.map(([name], i) => (
        <g key={name} opacity={i === stage ? 1 : 0.42}>
          <circle cx={n(W * 0.69 + 17)} cy={156 + i * 48} r={17} fill={i === stage ? c.accent : "none"} stroke={c.accent} strokeWidth={2.6} />
          <Label x={W * 0.69 + 17} y={164 + i * 48} size={23} color={i === stage ? "#fff" : c.accent} anchor="middle">
            {i + 1}
          </Label>
          <Label x={W * 0.69 + 46} y={165 + i * 48} size={27} color={i === stage ? c.accent : c.ink}>
            {name}
          </Label>
        </g>
      ))}
      <Label x={cx} y={H - 20} size={27} color={c.ink} anchor="middle">
        {cycle > 0.95 ? "two cells, each with a full set" : PHASES[stage][1]}
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

const BASES = "ATGCCGTAAGCTTACGGATCCATGACTTGCAAGTCC";
const PARTNER: Record<string, string> = { A: "T", T: "A", G: "C", C: "G" };

/** The two halves fit only one way (A with T, G with C), so each half is a recipe for the other. */
export const dnaReplication: Sim = (s) => {
  const { W, H, c, t } = s;
  const go = s.scrub !== null ? s.scrub : s.still ? 0.55 : ((t % 13) / 11.5) ** 0.95;
  const [cy, gap] = [214, 31];
  const fork = lerp(64, W + 40, Math.min(1, go));
  const tones: Record<string, string> = { A: c.green, T: c.red, G: c.orange, C: c.blue };
  const [old, made] = [c.purple, s.dark ? "#2dd4bf" : "#0d9488"];
  const [wide, rung] = [42, 54];
  const count = Math.ceil(W / gap) + 1;
  const twist = (x: number) => Math.cos(((x - fork) * TAU) / 236);
  // How far each old strand is from the middle.
  const apart = (x: number) => (x > fork ? wide * twist(x) : lerp(wide, 118, smooth((fork - x) / 150)));
  const strand = (side: number): string => {
    const pts: Pt[] = [];
    for (let x = 12; x <= W - 12; x += 8) pts.push([x, cy + side * apart(x)]);
    return line(pts);
  };
  const behind = fork - 104; // where the missing halves are being added
  const fresh = (side: number): string => {
    const pts: Pt[] = [];
    for (let x = 12; x <= Math.min(W - 12, behind); x += 8) pts.push([x, cy + side * (apart(x) - rung)]);
    return pts.length > 1 ? line(pts) : "";
  };
  const letter = (x: number, y: number, ch: string) => (
    <text x={n(x)} y={n(y + 7)} fontSize={20} fontWeight={700} fill="#fff" textAnchor="middle" className="board-text">
      {ch}
    </text>
  );
  return (
    <>
      <clipPath id={s.id("strip")}>
        <rect x={10} y={10} width={W - 20} height={H - 20} rx={14} />
      </clipPath>
      <g clipPath={`url(#${s.id("strip")})`}>
        {Array.from({ length: count }, (_, i) => {
          const x = 24 + i * gap;
          const base = BASES[i % BASES.length];
          const pair = PARTNER[base];
          if (x > fork) {
            const half = apart(x);
            if (Math.abs(half) < 5) return null;
            return (
              <g key={i} strokeWidth={9} strokeLinecap="butt" opacity={n(0.45 + (0.55 * Math.abs(half)) / wide)}>
                <line x1={n(x)} y1={n(cy - half)} x2={n(x)} y2={cy} stroke={tones[base]} />
                <line x1={n(x)} y1={cy} x2={n(x)} y2={n(cy + half)} stroke={tones[pair]} />
              </g>
            );
          }
          const half = apart(x);
          const due = (behind - x) / gap; // how many places ago its partner arrived
          return (
            <g key={i}>
              {[-1, 1].map((side) => {
                const mine = side < 0 ? base : pair;
                const its = PARTNER[mine];
                const edge = cy + side * half;
                const inner = edge - side * (rung / 2);
                const arrive = easeOutCubic(clamp01((due + 2.6) / 2.6));
                const rnd = mulberry32(i * 17 + side);
                const from: Pt = [x - 40 - rnd() * 60, cy + (rnd() - 0.5) * 50];
                const seat: Pt = [x, edge - side * rung * 0.76];
                return (
                  <g key={side}>
                    <line x1={n(x)} y1={n(edge)} x2={n(x)} y2={n(inner)} stroke={tones[mine]} strokeWidth={20} />
                    {letter(x, edge - side * 15, mine)}
                    {arrive > 0 && (
                      <g transform={`translate(${n(lerp(from[0], seat[0], arrive))} ${n(lerp(from[1], seat[1], arrive))}) rotate(${n((1 - arrive) * 80 * side)})`} opacity={n(clamp01(arrive * 3))}>
                        <rect x={-10} y={-13} width={20} height={26} rx={3} fill={tones[its]} />
                        {letter(0, 0, its)}
                      </g>
                    )}
                  </g>
                );
              })}
            </g>
          );
        })}
        <path d={strand(-1)} fill="none" stroke={old} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
        <path d={strand(1)} fill="none" stroke={old} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
        {[-1, 1].map((side) => {
          const d = fresh(side);
          const y = cy + side * (apart(behind) - rung);
          return (
            <g key={side}>
              {d && <path d={d} fill="none" stroke={made} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />}
              {behind > -10 && <ellipse cx={n(behind + 8)} cy={n(y + side * rung * 0.42)} rx={34} ry={43} fill={made} fillOpacity={0.36} stroke={made} strokeWidth={4} />}
            </g>
          );
        })}
        {/* the unzipper */}
        <g transform={`translate(${n(fork)} ${cy})`}>
          <path d="M-30 -40Q26 -46 38 0Q26 46 -30 40L-8 0Z" fill={c.orange} fillOpacity={0.85} stroke={s.dark ? "#fff" : "#7c2d12"} strokeWidth={3.4} strokeLinejoin="round" transform={`rotate(${n(Math.sin(t * 11) * 4)})`} />
        </g>
      </g>
      <Label x={Math.min(W - 120, Math.max(130, fork + 10))} y={cy - 74} size={26} color={c.orange} anchor="middle" halo={c.bg}>
        unzips
      </Label>
      {behind > 270 && (
        <Label x={behind - 128} y={cy + 9} size={26} color={made} anchor="middle">
          adds the missing half
        </Label>
      )}
      <Label x={W / 2} y={46} size={30} color={c.ink} anchor="middle">
        <tspan fill={c.green}>A</tspan> only fits <tspan fill={c.red}>T</tspan>, and <tspan fill={c.orange}>G</tspan> only fits <tspan fill={c.blue}>C</tspan>
      </Label>
      <Label x={W / 2} y={H - 18} size={26} color={c.ink} anchor="middle">
        each copy keeps <tspan fill={old}>one old strand</tspan> and gets <tspan fill={made}>one new one</tspan>
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

/** Light splits water in the stacks and charges up energy carriers; the wheel uses them to build sugar from air. */
export const photosynthesis: Sim = (s) => {
  const { W, H, c, t } = s;
  const light = s.scrub ?? 0.75;
  const run = (s.still ? 1.6 : t) * light; // everything downstream keeps pace with the light
  const [cx, cy, rx, ry] = [W * 0.52, 226, W * 0.31, 142];
  const [stacks, wheel]: [Pt, Pt] = [[cx - rx * 0.46, cy + 12], [cx + rx * 0.46, cy + 6]];
  const leaf = s.dark ? "#166534" : "#bbf0c8";
  const edge = s.dark ? "#4ade80" : "#15803d";
  const drift = (from: Pt, to: Pt, speed: number, count: number, draw: (x: number, y: number, u: number, i: number) => React.ReactNode, bend = 0) =>
    Array.from({ length: count }, (_, i) => {
      const u = (run * speed + i / count) % 1;
      const [x, y] = [lerp(from[0], to[0], u), lerp(from[1], to[1], u) + bend * Math.sin(Math.PI * u)];
      return (
        <g key={i} opacity={light < 0.03 ? 0 : n(clamp01(u * 6) * clamp01((1 - u) * 6))}>
          {draw(x, y, u, i)}
        </g>
      );
    });
  const atom = (x: number, y: number, r: number, fill: string) => <circle cx={n(x)} cy={n(y)} r={r} fill={fill} stroke="#fff" strokeWidth={1.6} />;
  const sugar = (x: number, y: number, k = 1) => (
    <g transform={`translate(${n(x)} ${n(y)}) scale(${k})`}>
      <path d="M-19 0L-9.5 -16H9.5L19 0L9.5 16H-9.5Z" fill="#fbbf24" stroke="#b45309" strokeWidth={3} strokeLinejoin="round" />
    </g>
  );
  return (
    <>
      {/* sun */}
      <circle cx={52} cy={54} r={n(34 + 34 * light)} fill="#fbbf24" opacity={n(0.08 + 0.16 * light)} />
      <circle cx={52} cy={54} r={29} fill={mix(s.dark ? "#475569" : "#cbd5e1", "#fbbf24", clamp01(light * 1.6))} stroke="#f59e0b" strokeWidth={2.6} />
      {/* chloroplast */}
      <ellipse cx={n(cx)} cy={cy} rx={n(rx)} ry={ry} fill={leaf} fillOpacity={s.dark ? 0.55 : 0.7} stroke={edge} strokeWidth={6} />
      <ellipse cx={n(cx)} cy={cy} rx={n(rx - 11)} ry={ry - 11} fill="none" stroke={edge} strokeWidth={2.4} opacity={0.5} />
      {/* light on its way to the stacks */}
      {[-1, 0, 1].map((k) => {
        const to: Pt = [stacks[0] + k * 46, stacks[1] - 66];
        const from: Pt = [84 + k * 8, 74 - k * 10];
        const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
        return <line key={k} x1={from[0]} y1={from[1]} x2={n(to[0])} y2={n(to[1])} stroke="#f59e0b" strokeWidth={5} strokeLinecap="round" strokeDasharray="17 21" strokeDashoffset={n(-(s.still ? 0 : t) * 120)} opacity={n(clamp01(light * 1.5) * 0.95)} pathLength={n(long)} />;
      })}
      {[-1, 0, 1].map((k) => (
        <g key={k} transform={`translate(${n(stacks[0] + k * 46)} ${n(stacks[1])})`}>
          {[0, 1, 2, 3, 4].map((i) => {
            const glow = light * (0.5 + 0.5 * Math.sin(t * 7 - i * 0.9 + k * 2));
            return <rect key={i} x={-20} y={-56 + i * 22} width={40} height={16} rx={8} fill={mix(s.dark ? "#22c55e" : "#16a34a", "#fde047", glow * 0.7)} stroke={s.dark ? "#052e16" : "#14532d"} strokeWidth={2.6} />;
          })}
        </g>
      ))}
      <path d={`M${n(stacks[0] - 26)} ${n(stacks[1] + 8)}H${n(stacks[0] + 26)}`} stroke={s.dark ? "#22c55e" : "#16a34a"} strokeWidth={5} opacity={0.6} />
      {/* the wheel that builds sugar */}
      <g transform={`translate(${n(wheel[0])} ${n(wheel[1])}) rotate(${n((run * 74) % 360)})`} fill="none" stroke={c.purple} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round">
        {[0, 120, 240].map((a) => (
          <path key={a} d="M0 -47A47 47 0 0 1 39 -26M42 -42L39 -26L23 -30" transform={`rotate(${a})`} />
        ))}
      </g>
      <Label x={wheel[0]} y={wheel[1] + 9} size={24} color={c.purple} anchor="middle">
        builds
      </Label>
      {/* energy goes over charged and comes back empty */}
      {drift([stacks[0] + 72, stacks[1] - 22], [wheel[0] - 58, wheel[1] - 20], 0.62, 3, (x, y) => (
        <path d="M3 -13L-8 3H0L-3 14L9 -3H1Z" transform={`translate(${n(x)} ${n(y)})`} fill="#fde047" stroke="#b45309" strokeWidth={2.4} strokeLinejoin="round" />
      ), -14)}
      {drift([wheel[0] - 58, wheel[1] + 26], [stacks[0] + 72, stacks[1] + 24], 0.62, 3, (x, y) => (
        <path d="M3 -11L-7 3H0L-3 12L8 -3H1Z" transform={`translate(${n(x)} ${n(y)})`} fill="none" stroke={c.ink} strokeWidth={2.4} strokeLinejoin="round" opacity={0.55} />
      ), 14)}
      <Label x={(stacks[0] + wheel[0]) / 2 + 8} y={cy - 50} size={23} color={s.dark ? "#fde047" : "#92400e"} anchor="middle">
        energy
      </Label>
      {/* in: water and carbon dioxide; out: oxygen and sugar */}
      {drift([44, H - 84], [stacks[0] - 60, stacks[1] + 36], 0.34, 4, (x, y) => (
        <>
          {atom(x - 9, y + 7, 6, "#e2e8f0")}
          {atom(x + 9, y + 7, 6, "#e2e8f0")}
          {atom(x, y, 10, "#ef4444")}
        </>
      ))}
      {drift([stacks[0] - 6, stacks[1] - 74], [cx - rx * 0.2, 26], 0.4, 3, (x, y) => (
        <>
          {atom(x - 8, y, 10, "#ef4444")}
          {atom(x + 8, y, 10, "#ef4444")}
        </>
      ))}
      {drift([W - 50, 62], [wheel[0] + 34, wheel[1] - 48], 0.34, 4, (x, y) => (
        <>
          {atom(x - 15, y, 9, "#ef4444")}
          {atom(x + 15, y, 9, "#ef4444")}
          {atom(x, y, 10, "#475569")}
        </>
      ))}
      {drift([wheel[0] + 48, wheel[1] + 40], [W - 48, H - 92], 0.2, 2, (x, y) => sugar(x, y))}
      <Label x={22} y={H - 48} size={26} color={c.blue}>
        water
      </Label>
      <Label x={cx - rx * 0.2 + 26} y={38} size={26} color={c.red}>
        oxygen
      </Label>
      <Label x={W - 20} y={40} size={26} color={c.ink} anchor="end">
        carbon dioxide
      </Label>
      <Label x={W - 22} y={H - 48} size={26} color={s.dark ? "#fbbf24" : "#b45309"} anchor="end">
        sugar
      </Label>
      <Label x={W / 2} y={H - 40} size={28} color={c.ink} anchor="middle">
        6 CO₂ + 6 H₂O + light → sugar + 6 O₂
      </Label>
      <Label x={W / 2} y={H - 12} size={23} color={c.ink} anchor="middle" opacity={0.7}>
        {light < 0.05 ? "no light, no sugar" : light < 0.4 ? "little light, little sugar" : "inside one of the green grains in a leaf"}
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

/** What living things are made of goes round and round. The energy only passes through: it comes from the sun and leaves as warmth. */
export const ecosystem: Sim = (s) => {
  const { W, H, c, t } = s;
  const time = s.still ? 0.4 : t;
  const spots: Pt[] = [[W * 0.24, 300], [W * 0.46, 128], [W * 0.77, 208], [W * 0.56, 366]];
  const soil = s.dark ? "#a97c50" : "#92602f";
  const bend = (a: Pt, b: Pt, k: number): Pt => [(a[0] + b[0]) / 2 + (b[1] - a[1]) * k, (a[1] + b[1]) / 2 - (b[0] - a[0]) * k];
  const along = (a: Pt, m: Pt, b: Pt, u: number): Pt => [(1 - u) ** 2 * a[0] + 2 * (1 - u) * u * m[0] + u * u * b[0], (1 - u) ** 2 * a[1] + 2 * (1 - u) * u * m[1] + u * u * b[1]];
  const links = [0, 1, 2, 3].map((i) => {
    const [a, b] = [spots[i], spots[(i + 1) % 4]];
    const m = bend(a, b, [0.12, 0.14, 0.16, 0.1][i]);
    const cut = [0.24, 0.24, 0.27, 0.24][i];
    return { a, b, m, from: along(a, m, b, cut), to: along(a, m, b, 1 - cut), color: i < 2 ? c.green : i === 2 ? soil : soil };
  });
  const heat = (x: number, y: number, i: number) => {
    const u = (time * 0.42 + i * 0.37) % 1;
    return (
      <path d={line(Array.from({ length: 13 }, (_, k): Pt => [x + 7 * Math.sin(k * 0.9 + time * 5), y - u * 46 - k * 3]))} fill="none" stroke={c.red} strokeWidth={4} strokeLinecap="round" opacity={n(Math.sin(Math.PI * u) * 0.8)} />
    );
  };
  const hop = Math.abs(Math.sin(time * 2.6)) * 7;
  return (
    <>
      <circle cx={58} cy={58} r={n(56 + 3 * Math.sin(time * 2))} fill="#fbbf24" opacity={0.2} />
      <circle cx={58} cy={58} r={34} fill="#fbbf24" stroke="#f59e0b" strokeWidth={3} />
      {[-1, 0, 1].map((k) => (
        <line key={k} x1={84 + k * 12} y1={92 - k * 9} x2={n(spots[0][0] + k * 24 - 14)} y2={spots[0][1] - 76 - k * 4} stroke="#f59e0b" strokeWidth={6} strokeLinecap="round" strokeDasharray="17 20" strokeDashoffset={n(-time * 95)} />
      ))}
      {/* round and round */}
      {links.map((l, i) => (
        <g key={i}>
          <path d={`M${n(l.from[0])} ${n(l.from[1])}Q${n(l.m[0])} ${n(l.m[1])} ${n(l.to[0])} ${n(l.to[1])}`} fill="none" stroke={l.color} strokeWidth={5} strokeLinecap="round" opacity={0.4} />
          <Arrow from={along(l.a, l.m, l.b, 0.7)} to={l.to} color={l.color} width={5} head={17} />
          {[0, 1, 2].map((k) => {
            const u = (time * 0.36 + k / 3) % 1;
            const q = along(l.from, bend(l.from, l.to, [0.08, 0.1, 0.1, 0.07][i]), l.to, u);
            return <circle key={k} cx={n(q[0])} cy={n(q[1])} r={7} fill={l.color} stroke="#fff" strokeWidth={2} opacity={n(clamp01(u * 6) * clamp01((1 - u) * 6))} />;
          })}
        </g>
      ))}
      {/* plants */}
      <g transform={`translate(${n(spots[0][0])} ${spots[0][1]})`} strokeLinecap="round" strokeLinejoin="round">
        {[-34, -14, 10, 32].map((x, i) => {
          const sway = Math.sin(time * 1.6 + i) * 5;
          return (
            <g key={x}>
              <path d={`M${x} 32Q${x} -6 ${n(x + sway)} ${-34 - (i % 2) * 18}`} fill="none" stroke="#16a34a" strokeWidth={6} />
              <path d={`M${x} 8Q${x - 20} 0 ${n(x - 20 + sway * 0.4)} -14Q${x - 2} -12 ${x} 8Z`} fill="#22c55e" stroke="#14532d" strokeWidth={2} />
              {i % 2 === 1 && <circle cx={n(x + sway)} cy={-56} r={11} fill={i === 1 ? "#f472b6" : "#fbbf24"} stroke="#fff" strokeWidth={2.4} />}
            </g>
          );
        })}
      </g>
      {/* rabbit */}
      <g transform={`translate(${n(spots[1][0])} ${n(spots[1][1] - hop)})`} stroke="#1f2937" strokeWidth={3} strokeLinejoin="round">
        <circle cx={-37} cy={10} r={9} fill="#fff" />
        <ellipse cx={-6} cy={8} rx={33} ry={24} fill="#d6d3d1" />
        <path d="M16 -14Q6 -52 18 -54Q27 -50 25 -16M26 -14Q26 -50 37 -48Q44 -42 34 -11" fill="#d6d3d1" />
        <circle cx={27} cy={-4} r={18} fill="#d6d3d1" />
        <circle cx={33} cy={-7} r={2.6} fill="#1f2937" stroke="none" />
        <path d="M-22 31H-4M8 31H22" strokeWidth={6} strokeLinecap="round" />
      </g>
      {/* fox */}
      <g transform={`translate(${n(spots[2][0])} ${spots[2][1]})`} stroke="#1f2937" strokeWidth={3} strokeLinejoin="round">
        <path d={`M36 6Q68 ${n(-6 + 8 * Math.sin(time * 3))} 74 ${n(-34 + 8 * Math.sin(time * 3))}Q86 6 40 26Z`} fill="#f97316" />
        <path d={`M66 ${n(-16 + 8 * Math.sin(time * 3))}L74 ${n(-34 + 8 * Math.sin(time * 3))}Q80 ${n(-20 + 8 * Math.sin(time * 3))} 76 ${n(-10 + 8 * Math.sin(time * 3))}Z`} fill="#fff" />
        <ellipse cx={8} cy={10} rx={40} ry={22} fill="#f97316" />
        <path d="M-18 28V44M-4 31V44M22 30V44M34 26V44" strokeWidth={7} strokeLinecap="round" />
        <path d="M-56 -4L-46 -30L-34 -20H-20L-8 -30L-4 -6Q-14 14 -34 18Q-52 12 -56 -4Z" fill="#f97316" />
        <path d="M-54 0Q-36 6 -34 18Q-52 12 -54 0Z" fill="#fff" />
        <circle cx={-38} cy={-6} r={2.8} fill="#1f2937" stroke="none" />
        <circle cx={-20} cy={-6} r={2.8} fill="#1f2937" stroke="none" />
      </g>
      {/* soil */}
      <g transform={`translate(${n(spots[3][0])} ${spots[3][1]})`} stroke="#1f2937" strokeWidth={3} strokeLinejoin="round">
        <path d="M-66 34Q-40 14 0 18Q42 14 66 34Q40 46 0 46Q-40 46 -66 34Z" fill={soil} />
        <path d="M-20 22V-4H-8V22Z" fill="#fef3c7" />
        <path d="M-40 -2Q-38 -30 -14 -30Q10 -30 12 -2Z" fill="#ef4444" />
        <circle cx={-24} cy={-13} r={4} fill="#fff" stroke="none" />
        <circle cx={-6} cy={-16} r={5} fill="#fff" stroke="none" />
        <path d="M24 22V8H32V22Z" fill="#fef3c7" />
        <path d="M14 9Q16 -8 28 -8Q41 -8 42 9Z" fill="#ef4444" />
      </g>
      {heat(spots[1][0] + 62, spots[1][1] - 6, 0)}
      {heat(spots[2][0] - 72, spots[2][1] - 14, 1)}
      <Label x={spots[0][0]} y={spots[0][1] + 66} size={26} color={c.green} anchor="middle" halo={c.bg}>
        plants
      </Label>
      <Label x={spots[1][0] - 52} y={spots[1][1] - 16} size={26} color={c.ink} anchor="end" halo={c.bg}>
        plant eaters
      </Label>
      <Label x={spots[2][0] + 6} y={spots[2][1] - 52} size={26} color={c.ink} anchor="middle" halo={c.bg}>
        hunters
      </Label>
      <Label x={spots[3][0] + 80} y={spots[3][1] + 30} size={26} color={soil}>
        fungi and soil life
      </Label>
      <Label x={W - 24} y={44} size={26} color={s.dark ? "#fbbf24" : "#b45309"} anchor="end">
        energy passes through once
      </Label>
      <Label x={W - 24} y={76} size={26} color={c.red} anchor="end">
        and leaves as warmth
      </Label>
      <Label x={22} y={H - 18} size={26} color={soil}>
        nutrients go round again
      </Label>
    </>
  );
};
