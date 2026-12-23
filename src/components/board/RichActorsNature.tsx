"use client";

import { clamp01, easeOutCubic, smooth, springOut } from "@/lib/board/anim";

/** Living things, forces of nature and a few helpers: icon names and the living illustration each one gets. */
export const NATURE_ALIASES: Record<string, string> = {
  bot: "robot",
  cell: "cell",
  bacteria: "bacteria",
  molecule: "molecule",
  volcano: "volcano",
  lungs: "lungs",
  bee: "bee",
  butterfly: "butterfly",
  cow: "cow",
  turtle: "turtle",
  dinosaur: "dinosaur",
  balloon: "balloon",
  ball: "ball",
  candle: "candle",
  kettle: "kettle",
  bed: "bed",
  umbrella: "umbrella",
  pyramid: "pyramid",
};

interface Ctx {
  lp: number;
  t: number;
  dark: boolean;
}

const n = (v: number) => Math.round(v * 10) / 10;
const INK = "#1f2937";
const grow = (lp: number, from: number, to: number) => springOut(clamp01((lp - from) / (to - from)));
const lids = (t: number, shift = 0) => ((t + shift) % 3.4 < 0.13 ? 0.12 : 1);
const about = (x: number, y: number, k: number, ky = k) => `translate(${x} ${y}) scale(${Math.round(k * 1000) / 1000} ${Math.round(ky * 1000) / 1000}) translate(${-x} ${-y})`;
const turn = (deg: number, x: number, y: number) => `rotate(${n(deg)} ${x} ${y})`;
/** A closed soft outline whose radius ripples as time goes by. */
const blob = (cx: number, cy: number, rx: number, ry: number, t: number, wave: number) => {
  const pts = Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI) / 6;
    const k = 1 + wave * Math.sin(a * 3 + t * 1.6) + wave * 0.6 * Math.sin(a * 2 - t * 1.1);
    return [cx + rx * k * Math.cos(a), cy + ry * k * Math.sin(a)];
  });
  const mid = (i: number) => [(pts[i % 12][0] + pts[(i + 1) % 12][0]) / 2, (pts[i % 12][1] + pts[(i + 1) % 12][1]) / 2];
  return `M${n(mid(11)[0])} ${n(mid(11)[1])}${pts.map((p, i) => `Q${n(p[0])} ${n(p[1])} ${n(mid(i)[0])} ${n(mid(i)[1])}`).join("")}Z`;
};

/** Draws in a box of 100 × 100. Everything follows from the time, so a paused board is exactly that. */
export function renderNature(actor: string, { lp, t, dark }: Ctx) {
  const line = dark ? "#f8fafc" : INK;
  const s = grow(lp, 0, 0.55);
  const solid = { stroke: INK, strokeWidth: 2.6, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  switch (actor) {
    case "robot": {
      const look = Math.sin(t * 0.9) * 3;
      const blink = lids(t, 1);
      return (
        <g transform={`translate(0 ${n(Math.sin(t * 2) * 1.4)}) ${about(50, 60, s)}`} {...solid}>
          <path d="M50 24V11" strokeWidth={3} stroke={line} />
          <circle cx={50} cy={9} r={5} fill={Math.sin(t * 4) > 0 ? "#f87171" : "#fecaca"} />
          <path d="M12 46H20V64H12Q8 64 8 60V50Q8 46 12 46ZM88 46H80V64H88Q92 64 92 60V50Q92 46 88 46Z" fill="#64748b" />
          <rect x={18} y={24} width={64} height={58} rx={14} fill="#93c5fd" />
          <rect x={26} y={34} width={48} height={24} rx={11} fill="#0f172a" />
          <g fill="#5eead4" stroke="none" transform={`translate(${n(look)} 46) scale(1 ${blink})`}>
            <circle cx={38} r={5.2} />
            <circle cx={62} r={5.2} />
          </g>
          {[0, 1, 2, 3, 4].map((k) => <path key={k} d={`M${36 + k * 7} ${n(70 - 1 - 3.5 * Math.abs(Math.sin(t * 7 + k * 1.4)))}V${n(70 + 1 + 3.5 * Math.abs(Math.sin(t * 7 + k * 1.4)))}`} stroke="#1d4ed8" strokeWidth={3.4} />)}
          <path d="M36 82V90H64V82" fill="#64748b" />
        </g>
      );
    }
    case "cell":
      return (
        <g transform={about(50, 50, s)} {...solid}>
          <path d={blob(50, 50, 43, 40, t, 0.022)} fill="#a7f3d0" />
          <path d={blob(50, 50, 38, 35, t, 0.022)} fill="none" stroke="#10b981" strokeWidth={1.8} />
          <g transform={`translate(${n(Math.sin(t * 0.8) * 2)} ${n(Math.cos(t * 0.7) * 1.6)})`}>
            <circle cx={56} cy={47} r={15.5} fill="#a78bfa" />
            <circle cx={60} cy={44} r={5.4} fill="#6d28d9" stroke="none" />
          </g>
          {[[28, 36, -30], [32, 68, 24], [70, 73, -12]].map(([x, y, a], k) => (
            <g key={k} transform={`translate(${n(x + Math.sin(t * 0.9 + k * 2) * 2)} ${n(y + Math.cos(t * 0.8 + k) * 2)}) rotate(${n(a + Math.sin(t + k) * 8)})`}>
              <ellipse rx={9} ry={5.4} fill="#fb923c" strokeWidth={2} />
              <path d="M-5 -2l2.5 4l2.5 -4l2.5 4l2.5 -4" fill="none" stroke="#9a3412" strokeWidth={1.6} />
            </g>
          ))}
          {[[44, 24], [22, 54], [50, 77], [76, 30], [80, 56]].map(([x, y], k) => <circle key={k} cx={n(x + Math.sin(t * 1.3 + k * 1.7) * 1.8)} cy={n(y + Math.cos(t * 1.1 + k) * 1.8)} r={2.5} fill="#059669" stroke="none" />)}
        </g>
      );
    case "bacteria": {
      const wag = (x0: number, y: number, len: number, k: number) => Array.from({ length: 9 }, (_, i) => `${i ? "L" : "M"}${n(x0 - (len * i) / 8)} ${n(y + Math.sin(i * 0.95 - t * 7 + k) * (1 + i * 0.75))}`).join("");
      return (
        <g transform={`translate(${n(Math.sin(t * 1.1) * 3)} ${n(Math.cos(t * 1.5) * 2)}) ${turn(-22 + Math.sin(t * 1.2) * 5, 50, 50)} ${about(55, 50, s)}`} {...solid}>
          <path d={`${wag(32, 45, 28, 0)}${wag(32, 55, 28, 1.6)}`} fill="none" stroke={dark ? "#86efac" : "#15803d"} strokeWidth={3} />
          {[0, 1, 2, 3, 4].map((k) => <path key={k} d={`M${38 + k * 11} 34l${n(Math.sin(t * 6 + k) * 2)} -9M${38 + k * 11} 66l${n(Math.sin(t * 6 + k + 2) * 2)} 9`} stroke={dark ? "#86efac" : "#15803d"} strokeWidth={2.6} />)}
          <rect x={28} y={32} width={62} height={36} rx={18} fill="#4ade80" />
          <path d="M44 50Q48 42 54 49T64 48T73 52Q70 59 63 55T52 57Q46 57 44 50Z" fill="none" stroke="#166534" strokeWidth={2.6} />
          <circle cx={79} cy={44} r={2.2} fill="#166534" stroke="none" />
          <circle cx={80} cy={56} r={2.2} fill="#166534" stroke="none" />
          <path d="M38 40Q44 36 54 36.5" fill="none" stroke="#fff" strokeWidth={3} opacity={0.6} />
        </g>
      );
    }
    case "molecule": {
      // Water: the two bonds stretch and the angle between them opens and closes.
      const spread = ((104.5 + Math.sin(t * 3.1) * 7) * Math.PI) / 360;
      const h = [-1, 1].map((side, k) => {
        const r = 36 + Math.sin(t * 4.3 + k * 1.9) * 2.4;
        return [50 + side * r * Math.sin(spread), 40 + r * Math.cos(spread)];
      });
      return (
        <g transform={`${turn(Math.sin(t * 0.9) * 9, 50, 50)} ${about(50, 50, s)}`} {...solid}>
          {h.map(([x, y], k) => <path key={k} d={`M50 40L${n(x)} ${n(y)}`} stroke={line} strokeWidth={6} />)}
          {h.map(([x, y], k) => (
            <g key={k}>
              <circle cx={n(x)} cy={n(y)} r={13} fill="#f1f5f9" />
              <text x={n(x)} y={n(y + 5)} textAnchor="middle" fontSize={14} fontWeight={800} fill="#475569" stroke="none">H</text>
            </g>
          ))}
          <circle cx={50} cy={40} r={22} fill="#ef4444" />
          <path d="M36 34Q39 25 48 23" fill="none" stroke="#fff" strokeWidth={3.4} opacity={0.65} />
          <text x={50} y={48} textAnchor="middle" fontSize={22} fontWeight={800} fill="#fff" stroke="none">O</text>
        </g>
      );
    }
    case "volcano":
      return (
        <g {...solid}>
          {[0, 1, 2].map((k) => {
            const u = (t * 0.35 + k / 3) % 1;
            return <circle key={k} cx={n(50 + Math.sin(k * 2 + u * 3) * 7 + u * 9)} cy={n(30 - 25 * u)} r={n(5 + 8 * u)} fill={dark ? "#94a3b8" : "#cbd5e1"} stroke="none" opacity={n(0.75 * Math.sin(Math.PI * Math.min(1, u * 1.1 + 0.05)) * lp)} />;
          })}
          {Array.from({ length: 7 }, (_, k) => {
            const u = (t * 0.8 + k * 0.143) % 1;
            const vx = ((k * 37) % 13) - 6;
            return <circle key={k} cx={n(50 + vx * 5.4 * u)} cy={n(35 - 78 * u + 92 * u * u)} r={n(3.8 - 1.8 * u)} fill={k % 2 ? "#f97316" : "#facc15"} stroke="none" opacity={n((u > 0.9 ? (1 - u) * 10 : 1) * grow(lp, 0.6, 1))} />;
          })}
          <g transform={about(50, 92, s)}>
            <path d="M4 92Q22 80 36 36H64Q78 80 96 92Z" fill="#78716c" />
            <path d="M64 36Q78 80 96 92H66Q60 70 58 36Z" fill="#57534e" stroke="none" />
            <path d={`M36 36H64Q66 ${n(48 + Math.sin(t * 2) * 1.5)} 60 50T57 ${n(69 + Math.sin(t * 1.6) * 2)}Q53 72 51 58T44 ${n(63 + Math.sin(t * 1.3) * 2)}Q38 62 40 50T36 36Z`} fill="#f97316" />
            <ellipse cx={50} cy={36} rx={14} ry={4} fill="#fde047" strokeWidth={2.2} />
          </g>
        </g>
      );
    case "lungs": {
      const breath = 1 + 0.055 * Math.sin(t * 1.9);
      const lobe = (side: number) => (
        <g key={side} transform={side < 0 ? undefined : "translate(100 0) scale(-1 1)"}>
          <path d="M44 38C38 22 28 24 20 40C10 60 6 78 14 87C22 94 34 88 41 80C46 73 46 54 44 38Z" fill="#fb7185" />
          <path d="M44 46Q34 50 30 60M36 52Q28 52 24 58M30 60L22 72M30 60L34 74" fill="none" stroke="#fff1f2" strokeWidth={3} opacity={0.85} />
        </g>
      );
      const u = (t * 0.55) % 1;
      const inward = Math.cos(t * 1.9) > 0;
      return (
        <g transform={about(50, 50, s)} {...solid}>
          <g transform={about(50, 58, breath)}>{[-1, 1].map(lobe)}</g>
          <path d="M50 10V36M50 34Q50 42 42 46M50 34Q50 42 58 46" fill="none" stroke={INK} strokeWidth={10.5} />
          <path d="M50 10V36M50 34Q50 42 42 46M50 34Q50 42 58 46" fill="none" stroke="#fda4af" strokeWidth={5.8} />
          {[0, 0.5].map((k) => {
            const v = (u + k) % 1;
            return <circle key={k} cx={50} cy={n(inward ? 6 + 28 * v : 34 - 28 * v)} r={2.4} fill="#0ea5e9" stroke="none" opacity={n(Math.sin(Math.PI * v) * lp)} />;
          })}
        </g>
      );
    }
    case "bee": {
      const beat = 0.55 + 0.45 * Math.abs(Math.sin(t * 19));
      return (
        <g transform={`translate(${n(Math.sin(t * 1.7) * 3)} ${n(Math.sin(t * 3.1) * 3)}) ${about(50, 56, s)}`} {...solid}>
          <g transform={about(48, 40, 1, beat)} fill="#e0f2fe" opacity={0.92}>
            <ellipse cx={38} cy={24} rx={11} ry={18} transform="rotate(-22 38 24)" />
            <ellipse cx={60} cy={24} rx={11} ry={18} transform="rotate(18 60 24)" />
          </g>
          <path d="M14 60L4 63L14 67Z" fill={INK} />
          <ellipse cx={46} cy={62} rx={33} ry={23} fill="#facc15" />
          <path d="M32 42Q24 62 32 82L42 85Q34 62 42 39ZM54 40Q48 62 54 84L64 81Q58 62 64 43Z" fill={INK} stroke="none" />
          <ellipse cx={46} cy={62} rx={33} ry={23} fill="none" />
          <path d={`M72 46Q70 34 ${n(75 + Math.sin(t * 5) * 1.5)} 28M82 46Q84 35 ${n(91 + Math.sin(t * 5 + 1) * 1.5)} 32`} fill="none" stroke={line} />
          <circle cx={78} cy={58} r={15} fill="#facc15" />
          <circle cx={83} cy={54} r={3.6} fill={INK} stroke="none" transform={`translate(0 54) scale(1 ${lids(t)}) translate(0 -54)`} />
          <path d="M80 65Q85 67 88 62" fill="none" strokeWidth={2.4} />
        </g>
      );
    }
    case "butterfly": {
      const open = 0.42 + 0.58 * Math.abs(Math.cos(t * 3.6));
      const wing = (side: number) => (
        <g key={side} transform={`translate(${50 + side * 2} 0) scale(${n(side * open * 100) / 100} 1)`}>
          <path d="M0 46C6 20 30 6 42 16C50 28 40 48 0 52Z" fill="#a78bfa" />
          <path d="M0 52C26 52 38 64 32 78C24 90 6 78 0 58Z" fill="#f472b6" />
          <circle cx={28} cy={27} r={5.5} fill="#fde047" strokeWidth={2} />
          <circle cx={20} cy={68} r={4} fill="#fef9c3" strokeWidth={2} />
        </g>
      );
      return (
        <g transform={`translate(${n(Math.sin(t * 1.3) * 3)} ${n(Math.sin(t * 2.2) * 3)}) ${turn(8, 50, 50)} ${about(50, 50, s)}`} {...solid}>
          {[-1, 1].map(wing)}
          <path d="M49 32Q46 20 38 17M51 32Q54 20 62 17" fill="none" stroke={line} strokeWidth={2.2} />
          <path d="M50 30Q55 32 54 44V70Q53 80 50 82Q47 80 46 70V44Q45 32 50 30Z" fill="#334155" />
        </g>
      );
    }
    case "cow": {
      const chew = Math.sin(t * 5) * (t % 5 < 3.4 ? 1 : 0);
      const ear = (t % 2.7 < 0.4 ? Math.sin((t % 2.7) * 16) * 9 : 0);
      return (
        <g transform={about(50, 55, s)} {...solid}>
          <path d="M30 24Q18 20 20 8Q30 10 36 20ZM70 24Q82 20 80 8Q70 10 64 20Z" fill="#fde68a" />
          <path transform={turn(ear, 26, 34)} d="M27 30Q10 24 4 34Q10 46 27 40Z" fill="#fff" />
          <path transform={turn(-ear, 74, 34)} d="M73 30Q90 24 96 34Q90 46 73 40Z" fill="#374151" />
          <path d="M26 26Q50 12 74 26L71 66H29Z" fill="#fff" />
          <path d="M54 18.5Q66 20 74 26L72.5 48Q58 50 54 38Z" fill="#374151" stroke="none" />
          <path d="M26 26Q50 12 74 26L71 66H29Z" fill="none" />
          <g transform={`translate(0 ${n(chew * 1.2)})`}>
            <path d={`M24 72Q24 58 50 58Q76 58 76 72Q76 90 50 91Q24 90 24 72Z`} fill="#fda4af" />
            <ellipse cx={40} cy={69} rx={3.4} ry={4.4} fill="#9f1239" stroke="none" />
            <ellipse cx={60} cy={69} rx={3.4} ry={4.4} fill="#9f1239" stroke="none" />
            <path d={`M38 81Q${n(50 + chew * 3)} ${n(86 + chew)} 62 81`} fill="none" strokeWidth={2.4} />
          </g>
          <g stroke="none" transform={`translate(0 42) scale(1 ${lids(t, 0.6)})`}>
            <circle cx={38} r={4.2} fill={INK} />
            <circle cx={62} r={4.2} fill="#fff" />
            <circle cx={62} r={2.8} fill={INK} />
          </g>
        </g>
      );
    }
    case "turtle": {
      const walk = t * 2.6;
      const leg = (x: number, k: number) => <path key={x} transform={turn(Math.sin(walk + k) * 16, x, 66)} d={`M${x - 7} 64H${x + 7}V80Q${x} 86 ${x - 7} 80Z`} fill="#65a30d" />;
      return (
        <g transform={`translate(${n(Math.sin(walk) * 1.2)} ${n(Math.abs(Math.sin(walk)) * -1.2)}) ${about(48, 84, s)}`} {...solid}>
          <path d="M12 66L2 72L14 74Z" fill="#65a30d" />
          {leg(26, 0)}
          {leg(58, 2.6)}
          <path d={`M68 62Q74 ${n(42 + Math.sin(walk * 0.5) * 2)} 86 ${n(42 + Math.sin(walk * 0.5) * 2)}Q97 43 96 54Q94 64 82 64L70 72Z`} fill="#84cc16" />
          <circle cx={88} cy={n(50 + Math.sin(walk * 0.5) * 2)} r={2.8} fill={INK} stroke="none" />
          <path d="M86 58.5Q91 59 94 56" fill="none" strokeWidth={2} />
          <path d="M8 68Q8 28 42 28Q76 28 76 68Z" fill="#15803d" />
          <path d="M42 30L54 42L49 58H34L29 42ZM54 42L68 44M49 58L55 68M34 58L28 68M29 42L15 46" fill="#22c55e" stroke="#14532d" strokeWidth={2.4} />
          <path d="M5 68H79" strokeWidth={6} />
          <path d="M6 68H78" stroke="#a3e635" strokeWidth={2.4} />
        </g>
      );
    }
    case "dinosaur": {
      const nod = Math.sin(t * 1.5) * 3;
      const wag = Math.sin(t * 2.2) * 4;
      return (
        <g transform={about(50, 90, s)} {...solid}>
          <path d="M28 66V90H40V72M58 70V90H70V62" fill="#16a34a" />
          <path d={`M2 ${n(76 + wag)}Q18 ${n(76 + wag * 0.4)} 26 60Q34 44 52 44Q62 43 64 30Q${n(64 + nod * 0.3)} ${n(12 + nod * 0.4)} ${n(80 + nod * 0.4)} ${n(9 + nod * 0.5)}Q95 ${n(9 + nod * 0.7)} 96 ${n(19 + nod)}Q96 ${n(28 + nod)} 84 ${n(28 + nod)}Q79 ${n(28 + nod)} 80 40Q82 70 64 76Q36 84 24 74Q12 ${n(80 + wag * 0.5)} 2 ${n(76 + wag)}Z`} fill="#4ade80" />
          {[[33, 49], [44, 43.5], [56, 40]].map(([x, y]) => <path key={x} d={`M${x - 6} ${y + 3}L${x} ${y - 7}L${x + 6} ${y}Z`} fill="#f97316" strokeWidth={2.2} />)}
          <circle cx={n(83 + nod * 0.4)} cy={n(16 + nod * 0.7)} r={2.8} fill={INK} stroke="none" />
          <path d={`M88 ${n(23 + nod)}Q92 ${n(23.5 + nod)} 94 ${n(21 + nod)}`} fill="none" strokeWidth={2} />
          <path d="M44 62h.01M54 66h.01M62 58h.01M36 66h.01" stroke="#15803d" strokeWidth={5} />
        </g>
      );
    }
    case "balloon": {
      const sway = Math.sin(t * 1.4) * 4;
      return (
        <g transform={`translate(${n(sway * 0.6)} ${n(Math.sin(t * 1.1) * 3)}) ${turn(sway * 0.7, 50, 96)}`}>
          <g transform={about(50, 66, s)} {...solid}>
            <path d={`M50 68Q${n(44 - sway)} 78 50 84T50 97`} fill="none" stroke={line} strokeWidth={2.2} />
            <path d="M44 70L50 62L56 70Z" fill="#dc2626" />
            <path d="M50 5C68 5 78 19 78 34C78 50 64 64 50 64C36 64 22 50 22 34C22 19 32 5 50 5Z" fill="#ef4444" />
            <path d="M33 32Q34 18 45 14" fill="none" stroke="#fff" strokeWidth={4.4} opacity={0.65} />
          </g>
        </g>
      );
    }
    case "ball": {
      // Bounces for good: a parabola in the air, a squash on the ground.
      const u = (t * 1.15) % 1;
      const y = 4 * u * (1 - u);
      const squash = Math.max(0, 1 - Math.min(u, 1 - u) / 0.07) * 0.16;
      return (
        <g {...solid}>
          <ellipse cx={50} cy={93} rx={n(25 - 11 * y)} ry={3.4} fill="#000" stroke="none" opacity={n((0.24 - 0.12 * y) * lp * 10) / 10} />
          <g transform={`translate(0 ${n(-30 * y)}) ${about(50, 92, s * (1 + squash), s * (1 - squash))}`}>
            <circle cx={50} cy={64} r={27} fill="#fb923c" />
            <g transform={turn(t * 70, 50, 64)} fill="none" stroke="#7c2d12" strokeWidth={2.6}>
              <path d="M50 37V91M23 64H77M31 45Q45 64 31 83M69 45Q55 64 69 83" />
            </g>
            <circle cx={50} cy={64} r={27} fill="none" />
          </g>
        </g>
      );
    }
    case "candle": {
      const f = Math.sin(t * 9) * 1.6 + Math.sin(t * 5.3) * 1.4;
      const h = 24 + Math.sin(t * 7.1) * 2;
      return (
        <g {...solid}>
          <circle cx={50} cy={28} r={n(24 + Math.sin(t * 6) * 1.5)} fill="#fde047" stroke="none" opacity={n((dark ? 0.24 : 0.3) * lp * 10) / 10} />
          <g transform={about(50, 92, s)}>
            <path d="M34 48Q34 44 40 44H60Q66 44 66 48V90H34Z" fill="#fef3c7" />
            <path d="M34 49Q38 54 40 62Q41 67 44 62Q46 54 52 54Q56 55 57 71Q58 76 61 71Q62 58 66 50" fill="#fffbeb" strokeWidth={2} />
            <path d="M50 44V36" strokeWidth={3} />
            <path d={`M50 40Q39 38 41 28Q43 ${n(20)} ${n(50 + f)} ${n(38 - h)}Q57 20 59 28Q61 38 50 40Z`} fill="#f97316" strokeWidth={2.2} />
            <path d={`M50 38Q44 36 46 30Q48 26 ${n(50 + f * 0.5)} ${n(38 - h * 0.55)}Q53 26 54 30Q56 36 50 38Z`} fill="#fef08a" stroke="none" />
            <path d="M24 90H76Q76 96 70 96H30Q24 96 24 90Z" fill="#b45309" />
          </g>
        </g>
      );
    }
    case "kettle":
      return (
        <g {...solid}>
          {[0, 1, 2].map((k) => {
            const u = (t * 0.75 + k / 3) % 1;
            return <path key={k} d={`M${n(12 - 6 * u + k * 3)} ${n(36 - 22 * u)}q${n(-5 + Math.sin(t * 3 + k) * 2)} -6 0 -11t0 -9`} fill="none" stroke={dark ? "#e2e8f0" : "#94a3b8"} strokeWidth={3.4} opacity={n(Math.sin(Math.PI * u) * 0.9 * lp)} />;
          })}
          <g transform={`translate(${n(Math.sin(t * 31) * 0.5)} 0) ${about(54, 84, s)}`}>
            <path d="M34 38Q36 10 58 10Q80 10 82 38" fill="none" stroke={INK} strokeWidth={8} />
            <path d="M34 38Q36 10 58 10Q80 10 82 38" fill="none" stroke="#64748b" strokeWidth={3.4} />
            <path d="M34 58L14 40L22 38L40 46Z" fill="#38bdf8" />
            <path d="M34 36H82L92 84H24Z" fill="#38bdf8" />
            <path d={`M46 36Q58 ${n(24 - Math.abs(Math.sin(t * 9)) * 2)} 70 36Z`} fill="#7dd3fc" transform={`translate(0 ${n(-Math.abs(Math.sin(t * 9)) * 1.6)})`} />
            <path d="M40 48L36 72" stroke="#e0f2fe" strokeWidth={4} opacity={0.85} />
            <path d="M22 84H94" strokeWidth={5} />
          </g>
        </g>
      );
    case "bed": {
      const breath = Math.sin(t * 1.6);
      return (
        <g {...solid}>
          {[0, 1, 2].map((k) => {
            const u = (t * 0.4 + k / 3) % 1;
            const z = 5 + 6 * u;
            return <path key={k} transform={`translate(${n(36 + 30 * u)} ${n(34 - 28 * u)}) rotate(-8)`} d={`M0 ${n(-z)}H${n(z)}L0 0H${n(z)}`} fill="none" stroke="#6366f1" strokeWidth={2.8} opacity={n(Math.sin(Math.PI * u) * lp)} />;
          })}
          <g transform={about(50, 90, s)}>
            <path d="M8 26V92M92 56V92" stroke="#92400e" strokeWidth={7} />
            <path d="M8 66H92V80H8Z" fill="#b45309" />
            <rect x={12} y={50} width={28} height={16} rx={7} fill="#f8fafc" />
            <circle cx={34} cy={46} r={12} fill="#fbbf8f" />
            <path d="M22 44Q24 32 36 33Q46 35 46 42Q36 38 30 41Q25 42 22 44Z" fill="#7c2d12" strokeWidth={2.2} />
            <path d="M36 47q2.5 2 5 0M38 53q2 1 4 0" fill="none" strokeWidth={2} />
            <path d={`M42 66Q46 ${n(47 - breath * 1.6)} 62 ${n(48 - breath * 2)}Q88 ${n(49 - breath)} 92 66Z`} fill="#818cf8" />
            <path d="M42 66H92" />
          </g>
        </g>
      );
    }
    case "umbrella":
      return (
        <g {...solid}>
          {Array.from({ length: 7 }, (_, k) => {
            const x = 6 + k * 14.6;
            const u = (t * 1.3 + ((k * 5) % 7) / 7) % 1;
            // Rain stops at the canopy.
            const floor = 44 - 30 * Math.sqrt(Math.max(0, 1 - ((x - 50) / 44) ** 2));
            const y = -4 + (floor + 2) * u;
            return <path key={k} d={`M${n(x)} ${n(y)}v7`} stroke="#38bdf8" strokeWidth={3} opacity={n(Math.sin(Math.PI * u) * lp)} />;
          })}
          <g transform={`${turn(Math.sin(t * 1.5) * 2.5, 50, 90)} ${about(50, 50, s)}`}>
            <path d="M50 16V82Q50 92 41 92Q33 92 33 84" fill="none" stroke={line} strokeWidth={4.4} />
            <path d="M6 52Q8 14 50 14Q92 14 94 52Q87 44 79.3 52Q72 44 64.6 52Q57 44 50 52Q43 44 35.4 52Q28 44 20.7 52Q13 44 6 52Z" fill="#a78bfa" />
            <path d="M50 14Q34 24 35.4 52Q43 44 50 52Q57 44 64.6 52Q66 24 50 14Z" fill="#c4b5fd" />
            <path d="M50 14V8" stroke={line} strokeWidth={4} />
          </g>
        </g>
      );
    case "pyramid": {
      const dust = (t * 0.25) % 1;
      return (
        <g {...solid}>
          <circle cx={76} cy={n(26 - 3 * smooth(clamp01(lp)))} r={n(11 + Math.sin(t * 2) * 0.6)} fill="#facc15" stroke="none" opacity={lp} />
          <g transform={about(50, 88, s)}>
            <path d="M46 14L6 86H60Z" fill="#fcd34d" />
            <path d="M46 14L60 86H94Z" fill="#d97706" />
            <path d="M39 27L49.5 30M31 41L52 45M24 55L54.5 60M15 70L57 73M49 30L54 28M52 45L62 42M54.5 60L73 57M57 73L83 70" fill="none" stroke="#92400e" strokeWidth={1.8} opacity={0.65} />
            <path d="M2 86H98" stroke="#b45309" strokeWidth={3.4} />
            {[0, 1, 2].map((k) => <path key={k} d={`M${n(-6 + 100 * ((dust + k / 3) % 1))} ${91 + k * 2.5}h9`} stroke="#d97706" strokeWidth={2} opacity={n(easeOutCubic(Math.sin(Math.PI * ((dust + k / 3) % 1))) * 0.6)} />)}
          </g>
        </g>
      );
    }
    default:
      return null;
  }
}
