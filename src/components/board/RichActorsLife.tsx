"use client";

import { clamp01, easeOutCubic, smooth, springOut } from "@/lib/board/anim";

/** People, animals, plants and everyday things: icon names and the living illustration each one gets. */
export const LIFE_ALIASES: Record<string, string> = {
  users: "people",
  rabbit: "rabbit",
  dog: "dog",
  sprout: "sprout",
  "tree-deciduous": "tree",
  wheat: "wheat",
  egg: "egg",
  bone: "bone",
  "train-front": "train",
  bike: "bike",
  school: "school",
  pencil: "pencil",
  calendar: "calendar",
  flag: "flag",
  castle: "castle",
  dumbbell: "dumbbell",
  "glass-water": "water",
  cookie: "cookie",
};

interface Ctx {
  lp: number;
  t: number;
  dark: boolean;
}

const n = (v: number) => Math.round(v * 10) / 10;
const INK = "#1f2937";
/** A part's entrance: how big it is, given when it starts and ends. */
const grow = (lp: number, from: number, to: number) => springOut(clamp01((lp - from) / (to - from)));
/** Eyes that shut for a moment every few seconds. */
const lids = (t: number, shift = 0) => ((t + shift) % 3.4 < 0.13 ? 0.12 : 1);
const about = (x: number, y: number, k: number) => `translate(${x} ${y}) scale(${Math.round(k * 1000) / 1000}) translate(${-x} ${-y})`;

/** Draws in a box of 100 × 100. Everything follows from the time, so a paused board is exactly that. */
export function renderLifeActor(actor: string, { lp, t, dark }: Ctx) {
  const line = dark ? "#f8fafc" : INK;
  const s = grow(lp, 0, 0.55);
  switch (actor) {
    case "people": {
      const someone = (x: number, y: number, k: number, shirt: string, hair: string, i: number) => {
        const show = grow(lp, i * 0.18, i * 0.18 + 0.5);
        return (
          <g key={i} transform={`translate(${x} ${n(y + Math.sin(t * 2.2 + i * 2) * 1.2)}) scale(${Math.round(k * show * 100) / 100})`} stroke={INK} strokeWidth={2.4} strokeLinejoin="round">
            <path d="M-21 34V22Q-21 4 0 4Q21 4 21 22V34Z" fill={shirt} />
            <circle cy={-10} r={14} fill="#fbbf8f" />
            <path d="M-14 -11Q-14 -27 1 -26Q15 -25 14 -10Q7 -19 -4 -18Q-12 -17 -14 -11Z" fill={hair} />
            <g stroke="none" fill={INK} transform={`translate(0 -8) scale(1 ${lids(t, i * 1.3)})`}>
              <circle cx={-5} r={2} />
              <circle cx={6} r={2} />
            </g>
            <path d="M-4 -2Q1 2 6 -2" fill="none" strokeWidth={2} strokeLinecap="round" />
          </g>
        );
      };
      return (
        <g>
          {someone(24, 58, 0.86, "#a78bfa", "#7c2d12", 1)}
          {someone(76, 58, 0.86, "#34d399", "#1f2937", 2)}
          {someone(50, 62, 1.08, "#60a5fa", "#92400e", 0)}
        </g>
      );
    }
    case "rabbit": {
      const hop = Math.max(0, Math.sin(t * 2.1)) ** 2 * 7;
      const ear = Math.sin(t * 3.1) * 3 + (t % 3 < 0.3 ? 8 * Math.sin((t % 3) * 21) : 0);
      return (
        <g>
          <ellipse cx={48} cy={88} rx={n(28 - hop)} ry={4} fill="#000" opacity={0.12} />
          <g transform={`translate(0 ${n(-hop)}) ${about(50, 86, s)}`} stroke={INK} strokeWidth={2.4} strokeLinejoin="round">
            <circle cx={19} cy={68} r={8} fill="#fff" />
            <path d="M20 84Q14 54 42 50Q62 48 66 66Q68 80 60 85Z" fill="#d6cfc7" />
            <ellipse cx={36} cy={72} rx={15} ry={13} fill="#c7beb4" stroke="none" opacity={0.7} />
            <path d="M24 86H46M54 86H70" strokeWidth={6} strokeLinecap="round" />
            <g transform={`rotate(${n(-ear)} 62 36)`}>
              <path d="M58 36Q46 4 55 4Q65 6 66 34Z" fill="#d6cfc7" />
              <path d="M60 30Q53 12 56 10Q61 12 63 29Z" fill="#f9a8b4" stroke="none" />
            </g>
            <g transform={`rotate(${n(ear * 0.6)} 72 36)`}>
              <path d="M66 36Q66 2 76 4Q84 8 76 38Z" fill="#d6cfc7" />
            </g>
            <circle cx={69} cy={48} r={17} fill="#e3ddd6" />
            <circle cx={75} cy={44} r={2.8} fill={INK} stroke="none" transform={`translate(0 ${n(44 * (1 - lids(t)))}) scale(1 ${lids(t)})`} />
            <ellipse cx={86} cy={n(50 + Math.sin(t * 9) * 0.7)} rx={3} ry={2.3} fill="#f472b6" stroke="none" />
            <path d="M82 55L94 53M82 58L93 60" strokeWidth={1.4} strokeLinecap="round" opacity={0.6} />
          </g>
        </g>
      );
    }
    case "dog": {
      const wag = Math.sin(t * 9) * 20;
      const pant = 1 + 0.14 * Math.sin(t * 7);
      return (
        <g transform={about(50, 88, s)} stroke={INK} strokeWidth={2.4} strokeLinejoin="round">
          <path d="M22 74Q8 66 10 50" fill="none" stroke="#c98b4a" strokeWidth={8} strokeLinecap="round" transform={`rotate(${n(wag)} 24 76)`} />
          <path d="M20 88Q18 56 42 52H60Q70 70 68 88Z" fill="#d99a55" />
          <path d="M58 88V66M46 88Q44 74 34 72" fill="none" strokeWidth={2} />
          <path d="M54 88H72M22 88H46" strokeWidth={6} strokeLinecap="round" />
          <path d="M42 56Q56 66 70 56L68 62Q56 70 44 62Z" fill="#ef4444" />
          <circle cx={57} cy={68} r={4} fill="#facc15" strokeWidth={1.8} />
          <path d="M36 34Q36 14 57 14Q80 14 80 36Q82 56 58 58Q36 56 36 34Z" fill="#e2a864" />
          <path d="M40 20Q26 20 27 44Q34 48 42 36ZM74 20Q89 22 87 46Q80 48 75 36Z" fill="#9a5f2c" />
          <ellipse cx={59} cy={44} rx={13} ry={10} fill="#f7e3c8" />
          <path d="M53 40Q59 36 65 40Q63 46 59 46Q55 46 53 40Z" fill={INK} />
          <path d={`M56 50Q60 ${n(50 + 11 * pant)} 64 50Z`} fill="#fb7185" strokeWidth={1.8} />
          <g fill={INK} stroke="none" transform={`translate(0 ${n(30 * (1 - lids(t, 1)))}) scale(1 ${lids(t, 1)})`}>
            <circle cx={49} cy={30} r={3.2} />
            <circle cx={69} cy={30} r={3.2} />
          </g>
        </g>
      );
    }
    case "sprout": {
      // It comes up out of the ground as it's drawn, then leans with the breeze.
      const up = easeOutCubic(clamp01((lp - 0.15) / 0.55));
      const open = grow(lp, 0.5, 1);
      const sway = Math.sin(t * 1.7) * 4;
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <g transform={`rotate(${n(sway)} 50 80)`}>
            <path d="M50 82Q47 58 50 34" fill="none" stroke="#16a34a" strokeWidth={6} pathLength={1} strokeDasharray="1 1" strokeDashoffset={n((1 - up) * 100) / 100} />
            <g transform={about(50, 40, open)}>
              <path d="M50 40Q26 40 18 18Q44 14 50 40Z" fill="#4ade80" stroke="#15803d" strokeWidth={2.6} />
              <path d="M50 38Q56 12 84 12Q80 38 50 38Z" fill="#22c55e" stroke="#15803d" strokeWidth={2.6} />
              <path d="M48 37Q36 30 27 23M53 35Q64 26 75 19" fill="none" stroke="#15803d" strokeWidth={1.8} />
            </g>
          </g>
          <path d="M12 88Q24 72 50 76Q78 72 88 88Z" fill={dark ? "#7c4a24" : "#92602f"} stroke={INK} strokeWidth={2.4} transform={about(50, 88, s)} />
          <circle cx={30} cy={83} r={2} fill="#d6a470" />
          <circle cx={66} cy={81} r={2} fill="#d6a470" />
        </g>
      );
    }
    case "tree": {
      const sway = Math.sin(t * 1.1) * 1.8;
      const crown = grow(lp, 0.25, 0.9);
      const fall = (t * 0.22) % 1;
      return (
        <g strokeLinejoin="round">
          <ellipse cx={50} cy={92} rx={26} ry={4} fill="#000" opacity={0.12} />
          <path d="M43 92Q46 74 43 54H57Q54 74 58 92Z" fill="#8b5a2b" stroke={INK} strokeWidth={2.4} transform={about(50, 92, s)} />
          <g transform={`rotate(${n(sway)} 50 80) ${about(50, 58, crown)}`}>
            <path d="M24 60Q8 54 14 38Q12 22 30 22Q38 6 56 12Q76 8 80 26Q94 34 86 50Q82 64 66 60Q50 72 24 60Z" fill="#22a35a" stroke="#14532d" strokeWidth={2.8} />
            <path d="M26 42Q28 30 40 30M56 24Q68 20 72 32M44 50Q54 54 64 48" fill="none" stroke="#4ade80" strokeWidth={4} strokeLinecap="round" opacity={0.8} />
          </g>
          {lp >= 1 && <path d="M0 -5Q6 0 0 5Q-6 0 0 -5Z" transform={`translate(${n(70 + 12 * Math.sin(fall * 9))} ${n(58 + fall * 32)}) rotate(${n(fall * 320)})`} fill="#84cc16" opacity={n(Math.sin(Math.PI * fall))} />}
        </g>
      );
    }
    case "wheat":
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          {[-1, 1, 0].map((side, i) => {
            const show = grow(lp, i * 0.15, i * 0.15 + 0.6);
            const sway = Math.sin(t * 1.5 + i * 0.7) * 4 + side * 15;
            return (
              <g key={side} transform={`rotate(${n(sway)} 50 94) ${about(50, 94, show)}`}>
                <path d="M50 94V30" stroke="#ca8a04" strokeWidth={4} />
                {[0, 1, 2, 3, 4].map((k) => (
                  <g key={k} fill="#facc15" stroke="#a16207" strokeWidth={1.8}>
                    <path d={`M50 ${52 - k * 8}Q38 ${50 - k * 8} 38 ${40 - k * 8}Q48 ${40 - k * 8} 50 ${52 - k * 8}Z`} />
                    <path d={`M50 ${52 - k * 8}Q62 ${50 - k * 8} 62 ${40 - k * 8}Q52 ${40 - k * 8} 50 ${52 - k * 8}Z`} />
                  </g>
                ))}
                <path d="M50 20Q45 12 50 4Q55 12 50 20Z" fill="#facc15" stroke="#a16207" strokeWidth={1.8} />
              </g>
            );
          })}
        </g>
      );
    case "egg": {
      // Now and then it rocks, cracks, and somebody looks out.
      const q = t % 7;
      const rock = q > 2 && q < 3.6 ? Math.sin(q * 26) * 5 * (1 - (q - 2) / 1.6) : 0;
      const out = smooth((q - 3.5) / 0.4) * (1 - smooth((q - 6.2) / 0.5));
      return (
        <g transform={`rotate(${n(rock)} 50 88) ${about(50, 88, s)}`} stroke={INK} strokeWidth={2.4} strokeLinejoin="round">
          {out > 0.01 && (
            <g transform={`translate(50 ${n(52 - 17 * out)})`}>
              <circle r={17} fill="#fde047" />
              <circle cx={-6} cy={-3} r={2.4} fill={INK} stroke="none" />
              <circle cx={7} cy={-3} r={2.4} fill={INK} stroke="none" />
              <path d="M-4 3H5L0.5 9Z" fill="#fb923c" strokeWidth={1.8} />
            </g>
          )}
          <path d="M22 54L32 47L40 55L50 46L60 55L68 47L78 54Q80 88 50 88Q20 88 22 54Z" fill="#fef7ea" />
          <path d="M22 54L32 47L40 55L50 46L60 55L68 47L78 54Q74 14 50 12Q26 14 22 54Z" fill="#fef7ea" transform={`translate(0 ${n(-22 * out)}) rotate(${n(-10 * out)} 50 40)`} />
          <ellipse cx={39} cy={n(34 - 22 * out)} rx={4} ry={8} fill="#fff" stroke="none" opacity={0.9} />
        </g>
      );
    }
    case "bone":
      return (
        <g transform={`rotate(${n(-34 + Math.sin(t * 1.9) * 7)} 50 50) ${about(50, 50, s)}`}>
          <path d="M26 41H74Q72 30 81 29Q91 30 89 41Q98 44 95 52Q92 61 82 58Q78 62 74 59H26Q28 70 19 71Q9 70 11 59Q2 56 5 48Q8 39 18 42Q22 38 26 41Z" fill="#fdf6e3" stroke={INK} strokeWidth={2.8} strokeLinejoin="round" />
          <path d="M30 47H66" stroke="#e7d8b5" strokeWidth={4} strokeLinecap="round" />
        </g>
      );
    case "train": {
      const run = (t * 1.6) % 1;
      const jog = Math.sin(t * 16) * 0.6;
      return (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path d="M36 66L18 98M64 66L82 98" stroke="#94a3b8" strokeWidth={3.4} />
          {[0, 1, 2, 3].map((k) => {
            const u = (k + run) / 4;
            const y = 66 + 32 * u * u;
            const w = 16 + 24 * u * u;
            return <path key={k} d={`M${n(50 - w)} ${n(y)}H${n(50 + w)}`} stroke="#8b5a2b" strokeWidth={n(2 + 3 * u)} opacity={n(clamp01(u * 5))} />;
          })}
          <g transform={`translate(0 ${n(jog)}) ${about(50, 76, s)}`} stroke={INK} strokeWidth={2.6}>
            <path d="M24 74V26Q24 8 50 8Q76 8 76 26V74Q76 80 68 80H32Q24 80 24 74Z" fill="#ef4444" />
            <path d="M31 40V26Q31 17 50 17Q69 17 69 26V40Z" fill="#bae6fd" />
            <path d="M50 17V40" strokeWidth={2} />
            <path d="M24 50H76" stroke="#fff" strokeWidth={5} />
            {[34, 66].map((x) => (
              <g key={x}>
                <circle cx={x} cy={64} r={11} fill="#fef08a" stroke="none" opacity={n(0.3 + 0.12 * Math.sin(t * 5))} />
                <circle cx={x} cy={64} r={6} fill="#fef9c3" />
              </g>
            ))}
          </g>
        </g>
      );
    }
    case "bike": {
      const turn = t * 190;
      const wheel = (x: number) => (
        <g transform={`translate(${x} 68) rotate(${n(turn)})`}>
          <circle r={19} fill="none" stroke={line} strokeWidth={4} />
          {[0, 45, 90, 135].map((a) => (
            <path key={a} d="M-19 0H19" transform={`rotate(${a})`} stroke={line} strokeWidth={1.2} opacity={0.6} />
          ))}
          <circle r={3} fill={line} />
        </g>
      );
      const a = (turn * Math.PI) / 230;
      return (
        <g transform={`translate(0 ${n(Math.sin(t * 8) * 0.8)}) ${about(50, 70, s)}`} strokeLinecap="round" strokeLinejoin="round" fill="none">
          {wheel(23)}
          {wheel(77)}
          <path d="M23 68L38 42H66L48 68ZM38 42L48 68M66 42L77 68M66 42L63 31" stroke="#3b82f6" strokeWidth={4.6} />
          <path d="M63 31H72Q76 31 75 36M31 38H44" stroke={line} strokeWidth={5} />
          <path d={`M${n(48 - 9 * Math.cos(a))} ${n(68 - 9 * Math.sin(a))}L${n(48 + 9 * Math.cos(a))} ${n(68 + 9 * Math.sin(a))}`} stroke="#f97316" strokeWidth={4} />
          <circle cx={48} cy={68} r={5} fill="#f97316" />
        </g>
      );
    }
    case "school": {
      const wave = (k: number) => n(Math.sin(t * 5 + k) * 2);
      return (
        <g transform={about(50, 90, s)} stroke={INK} strokeWidth={2.4} strokeLinejoin="round">
          <path d="M50 26V6" strokeWidth={2.6} strokeLinecap="round" />
          <path d={`M51 6Q58 ${4 + wave(0)} 64 7Q70 ${9 + wave(1)} 74 7V17Q68 ${20 + wave(1)} 62 17Q56 ${14 + wave(0)} 51 17Z`} fill="#22c55e" />
          <path d="M8 90V52H92V90Z" fill="#fca5a5" />
          <path d="M32 90V44L50 26L68 44V90Z" fill="#f87171" />
          <path d="M28 47L50 24L72 47" fill="none" stroke="#7f1d1d" strokeWidth={5} strokeLinecap="round" />
          <circle cx={50} cy={50} r={8} fill="#fff" />
          <path d={`M50 50V45M50 50L${n(50 + 5 * Math.cos(t * 0.6))} ${n(50 + 5 * Math.sin(t * 0.6))}`} strokeWidth={1.8} strokeLinecap="round" />
          <path d="M43 90V72Q43 66 50 66Q57 66 57 72V90Z" fill="#7c2d12" />
          {[14, 76].map((x) => (
            <g key={x} fill="#fef9c3" strokeWidth={1.8}>
              <rect x={x} y={60} width={11} height={13} />
              <path d={`M${x + 5.5} 60V73`} />
            </g>
          ))}
        </g>
      );
    }
    case "pencil": {
      // It keeps writing the same line, and starts over.
      const u = (t * 0.32) % 1;
      const w = smooth(clamp01(u / 0.8));
      const at = (k: number) => [10 + 40 * k, 86 + Math.sin(k * 16) * 5];
      const [x, y] = at(w);
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path d={Array.from({ length: 33 }, (_, i) => at((i / 32) * w)).map(([px, py], i) => `${i ? "L" : "M"}${n(px)} ${n(py)}`).join("")} fill="none" stroke="#6366f1" strokeWidth={3.6} opacity={n(lp * (1 - smooth((u - 0.88) / 0.12)))} />
          <g transform={`translate(${n(x)} ${n(y)}) rotate(38) scale(${Math.round(s * 100) / 100})`} stroke={INK} strokeWidth={2.4}>
            <path d="M0 0L-7 -15H7Z" fill="#fde9c8" />
            <path d="M0 0L-2.6 -5.5H2.6Z" fill={INK} />
            <path d="M-7 -15V-58H7V-15Z" fill="#facc15" />
            <path d="M0 -15V-58" strokeWidth={1.4} opacity={0.5} />
            <path d="M-7 -58V-65H7V-58Z" fill="#cbd5e1" />
            <path d="M-7 -65V-70Q-7 -75 0 -75Q7 -75 7 -70V-65Z" fill="#fb7185" />
          </g>
        </g>
      );
    }
    case "calendar": {
      const day = Math.floor(t / 1.5);
      const turn = smooth(clamp01(((t / 1.5) % 1) / 0.35));
      const page = (d: number) => (
        <text x={50} y={74} fontSize={32} fontWeight={800} textAnchor="middle" fill={INK} className="board-text">
          {(d % 30) + 1}
        </text>
      );
      return (
        <g transform={about(50, 54, s)} stroke={INK} strokeWidth={2.4} strokeLinejoin="round">
          <rect x={14} y={18} width={72} height={72} rx={9} fill="#fff" />
          <g stroke="none">{page(day + 1)}</g>
          {/* yesterday's page swings up and away */}
          <g transform={`translate(0 40) scale(1 ${Math.round(Math.max(0.02, 1 - turn) * 100) / 100}) translate(0 -40)`} opacity={turn < 1 ? 1 : 0}>
            <path d="M15.5 40H84.5V81Q84.5 88.5 77 88.5H23Q15.5 88.5 15.5 81Z" fill="#f8fafc" stroke="none" />
            <g stroke="none">{page(day)}</g>
          </g>
          <path d="M14 40V27Q14 18 23 18H77Q86 18 86 27V40Z" fill="#ef4444" />
          <path d="M32 24V10M68 24V10" strokeWidth={5} strokeLinecap="round" />
        </g>
      );
    }
    case "flag": {
      const pts = Array.from({ length: 13 }, (_, i) => ({ x: 26 + i * 4.8, y: Math.sin(t * 5 - i * 0.55) * (i / 12) * 5 }));
      const show = grow(lp, 0.3, 0.9);
      return (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path d="M24 94V8" stroke="#94a3b8" strokeWidth={6} transform={about(24, 94, s)} />
          <circle cx={24} cy={8} r={4.5} fill="#facc15" stroke={INK} strokeWidth={2} opacity={s} />
          <path d={`${pts.map((p, i) => `${i ? "L" : "M"}${n(p.x)} ${n(14 + p.y)}`).join("")}${[...pts].reverse().map((p) => `L${n(p.x)} ${n(52 + p.y)}`).join("")}Z`} fill="#ef4444" stroke={INK} strokeWidth={2.4} transform={`translate(26 0) scale(${Math.round(show * 100) / 100} 1) translate(-26 0)`} />
          <path d={pts.slice(1, -1).map((p, i) => `${i ? "L" : "M"}${n(p.x)} ${n(33 + p.y)}`).join("")} fill="none" stroke="#fff" strokeWidth={6} opacity={n(0.9 * show)} />
        </g>
      );
    }
    case "castle": {
      const pennant = (x: number, y: number, k: number) => (
        <g key={x}>
          <path d={`M${x} ${y}V${y - 16}`} strokeWidth={2.4} strokeLinecap="round" />
          <path d={`M${x} ${y - 16}Q${x + 7} ${n(y - 17 + Math.sin(t * 6 + k) * 2)} ${x + 14} ${n(y - 11 + Math.sin(t * 6 + k + 1) * 2)}L${x} ${y - 7}Z`} fill="#ef4444" strokeWidth={1.8} />
        </g>
      );
      return (
        <g transform={about(50, 92, s)} stroke={INK} strokeWidth={2.4} strokeLinejoin="round">
          {pennant(20, 30, 0)}
          {pennant(80, 30, 2)}
          {pennant(50, 22, 1)}
          <path d="M36 92V22H41V28H47V22H53V28H59V22H64V92Z" fill="#cbd5e1" />
          <path d="M8 92V30H13V36H18V30H23V36H28V30H33V92ZM67 92V30H72V36H77V30H82V36H87V30H92V92Z" fill="#94a3b8" />
          <path d="M41 92V72Q41 62 50 62Q59 62 59 72V92Z" fill="#78350f" />
          {[20, 80].map((x) => (
            <path key={x} d={`M${x - 3} 60V51Q${x} 47 ${x + 3} 51V60Z`} fill="#fde047" strokeWidth={1.8} />
          ))}
          <path d="M47 50V42Q50 38 53 42V50Z" fill="#fde047" strokeWidth={1.8} />
        </g>
      );
    }
    case "dumbbell": {
      const lift = smooth(0.5 + 0.5 * Math.sin(t * 2.4)) * 16;
      return (
        <g>
          <ellipse cx={50} cy={90} rx={n(36 - lift * 0.5)} ry={4} fill="#000" opacity={0.12} />
          <g transform={`translate(0 ${n(12 - lift)}) rotate(${n(Math.sin(t * 2.4 + 0.6) * 5)} 50 50) ${about(50, 50, s)}`} stroke={INK} strokeWidth={2.6} strokeLinejoin="round">
            <rect x={26} y={45} width={48} height={10} rx={4} fill="#cbd5e1" />
            <rect x={16} y={28} width={14} height={44} rx={5} fill="#3b82f6" />
            <rect x={6} y={36} width={10} height={28} rx={4} fill="#1d4ed8" />
            <rect x={70} y={28} width={14} height={44} rx={5} fill="#3b82f6" />
            <rect x={84} y={36} width={10} height={28} rx={4} fill="#1d4ed8" />
          </g>
        </g>
      );
    }
    case "water": {
      const tip = Math.sin(t * 2.4) * 3;
      const full = easeOutCubic(clamp01((lp - 0.3) / 0.7));
      const top = 84 - 50 * full;
      return (
        <g transform={about(50, 90, s)} strokeLinejoin="round">
          <path d={`M${n(26 + (top - 12) * 0.09)} ${n(top + tip)}Q50 ${n(top - tip)} ${n(74 - (top - 12) * 0.09)} ${n(top - tip)}L67 88H33Z`} fill="#38bdf8" opacity={0.75} />
          {[0, 1, 2, 3].map((k) => {
            const u = (t * 0.5 + k * 0.27) % 1;
            return <circle key={k} cx={n(40 + k * 7 + Math.sin(u * 8 + k) * 2)} cy={n(84 - u * 44 * full)} r={n(1.4 + k * 0.4)} fill="#fff" opacity={n(0.8 * Math.sin(Math.PI * u) * full)} />;
          })}
          <path d="M24 12L32 86Q33 90 38 90H62Q67 90 68 86L76 12" fill="#e0f2fe" fillOpacity={0.22} stroke={line} strokeWidth={3} strokeLinecap="round" />
          <path d="M33 22L37 62" stroke="#fff" strokeWidth={4} strokeLinecap="round" opacity={0.6} />
        </g>
      );
    }
    default: // cookie
      return (
        <g transform={`rotate(${n(Math.sin(t * 1.6) * 8)} 50 50) ${about(50, 50, s)}`} strokeLinejoin="round">
          <path d="M84 40Q88 50 85 60Q76 88 48 88Q14 86 13 50Q14 14 50 12Q56 12 60 14Q58 26 70 28Q70 40 84 40Z" fill="#e0a458" stroke="#7c4a1e" strokeWidth={3} />
          {[[34, 34], [54, 44], [32, 58], [52, 68], [70, 58]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={n(5 * grow(lp, 0.35 + i * 0.08, 0.7 + i * 0.06))} fill="#5b3413" />
          ))}
          {[[74, 16], [84, 24], [80, 10]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={n(y + Math.sin(t * 3 + i * 2) * 2)} r={2.6} fill="#e0a458" stroke="#7c4a1e" strokeWidth={1.4} opacity={clamp01(lp * 3 - 2)} />
          ))}
        </g>
      );
  }
}
