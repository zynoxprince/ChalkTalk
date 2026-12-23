"use client";

import { clamp01, easeInOutCubic, easeOutCubic, smooth, springOut } from "@/lib/board/anim";

/** Things people make and use: icon names and the living illustration each one gets. */
export const THING_ALIASES: Record<string, string> = {
  bug: "beetle",
  wifi: "wifi",
  radio: "radio",
  server: "server",
  mail: "mail",
  hammer: "hammer",
  plug: "plug",
  cable: "plug",
  truck: "truck",
  bus: "bus",
  banknote: "banknote",
  "piggy-bank": "piggy",
  wallet: "wallet",
  "credit-card": "card",
  store: "store",
  building: "tower",
  "building-2": "tower",
  "graduation-cap": "cap",
  calculator: "calculator",
  sigma: "sigma",
  pi: "pi",
  gift: "gift",
  puzzle: "puzzle",
  shapes: "shapes",
  map: "map",
  "map-pin": "pin",
  crown: "crown",
  medal: "medal",
  "triangle-alert": "warning",
  mic: "mic",
  utensils: "utensils",
  pizza: "pizza",
  candy: "candy",
  "test-tube": "tube",
  scroll: "scroll",
  camera: "photo",
};

interface Ctx {
  lp: number;
  t: number;
  dark: boolean;
}

const n = (v: number) => Math.round(v * 10) / 10;
const INK = "#1f2937";
const grow = (lp: number, from: number, to: number) => springOut(clamp01((lp - from) / (to - from)));
const about = (x: number, y: number, k: number) => `translate(${x} ${y}) scale(${Math.round(k * 1000) / 1000}) translate(${-x} ${-y})`;
const turn = (deg: number, x: number, y: number) => `rotate(${n(deg)} ${x} ${y})`;
/** 0 → 1 → 0 once every `every` seconds: up for `up` of it, held for `hold`. */
const nowAndThen = (t: number, every: number, up: number, hold: number) => {
  const u = t % every;
  return smooth(clamp01(u / up)) * (1 - smooth(clamp01((u - up - hold) / up)));
};
/** A four-pointed glint. */
const glint = (x: number, y: number, r: number, k: number) => (k > 0.04 ? <path key={`${x}${y}`} d={`M${x} ${n(y - r * k)}Q${x} ${y} ${n(x + r * k)} ${y}Q${x} ${y} ${x} ${n(y + r * k)}Q${x} ${y} ${n(x - r * k)} ${y}Q${x} ${y} ${x} ${n(y - r * k)}Z`} fill="#fef08a" stroke="none" /> : null);
const wheel = (x: number, y: number, r: number, a: number) => (
  <g key={x} transform={`translate(${x} ${y}) rotate(${n(a)})`}>
    <circle r={r} fill={INK} />
    <circle r={r * 0.48} fill="#cbd5e1" stroke="none" />
    <path d={`M${-r * 0.4} 0H${r * 0.4}M0 ${-r * 0.4}V${r * 0.4}`} stroke="#64748b" strokeWidth={1.4} />
  </g>
);

/** Draws in a box of 100 × 100. Everything follows from the time, so a paused board is exactly that. */
export function renderThing(actor: string, { lp, t, dark }: Ctx) {
  const line = dark ? "#f8fafc" : INK;
  const s = grow(lp, 0, 0.55);
  const solid = { stroke: INK, strokeWidth: 2.6, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  switch (actor) {
    case "beetle":
      return (
        <g transform={`${turn(-14 + Math.sin(t * 1.3) * 3, 50, 54)} ${about(50, 54, s)}`} {...solid}>
          <g fill="none" stroke={line} strokeWidth={3.4}>
            {[-1, 1].flatMap((side) => [0, 1, 2].map((k) => {
              const step = Math.sin(t * 8 + (k % 2 ? Math.PI : 0) + (side > 0 ? Math.PI : 0)) * 4;
              return <path key={`${side}${k}`} d={`M${50 + side * 20} ${42 + k * 14}L${50 + side * 33} ${n(38 + k * 15 + step * 0.5)}L${50 + side * 39} ${n(46 + k * 16 + step)}`} />;
            }))}
            <path d={`M44 18Q40 8 ${n(33 + Math.sin(t * 3) * 1.5)} 7M56 18Q60 8 ${n(67 - Math.sin(t * 3) * 1.5)} 7`} />
          </g>
          <ellipse cx={50} cy={26} rx={15} ry={12} fill={dark ? "#64748b" : "#111827"} />
          <circle cx={43} cy={21} r={3} fill="#fff" stroke="none" />
          <circle cx={57} cy={21} r={3} fill="#fff" stroke="none" />
          <path d="M50 28C70 28 77 44 77 58C77 76 65 88 50 88C35 88 23 76 23 58C23 44 30 28 50 28Z" fill="#ef4444" />
          <path d="M50 29V87" strokeWidth={2.2} />
          <g fill="#111827" stroke="none">
            {[[37, 44, 5.5], [63, 44, 5.5], [33, 62, 5], [67, 62, 5], [42, 75, 4.5], [58, 75, 4.5]].map(([x, y, r]) => <circle key={`${x}${y}`} cx={x} cy={y} r={r} />)}
          </g>
          <path d="M30 48Q33 37 42 34" fill="none" stroke="#fff" strokeWidth={3} opacity={0.55} />
        </g>
      );
    case "wifi":
      return (
        <g fill="none" strokeLinecap="round" transform={about(50, 78, s)}>
          {[17, 32, 47].map((r, k) => {
            const lit = 0.32 + 0.68 * Math.max(0, Math.sin(t * 3.2 - k * 0.85));
            const d = r * Math.SQRT1_2;
            return <path key={r} d={`M${n(50 - d)} ${n(78 - d)}A${r} ${r} 0 0 1 ${n(50 + d)} ${n(78 - d)}`} stroke="#0ea5e9" strokeWidth={8} opacity={n(lp < 1 ? grow(lp, 0.2 + k * 0.2, 0.5 + k * 0.2) * 0.9 : lit)} />;
          })}
          <circle cx={50} cy={78} r={7.5} fill="#0284c7" />
        </g>
      );
    case "radio":
      return (
        <g transform={about(50, 92, s)} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M50 30L31 92M50 30L69 92M43 52H57M38 69H62M43 52L62 69M57 52L38 69M62 69L31 92M38 69L69 92" stroke={dark ? "#cbd5e1" : "#475569"} strokeWidth={3.2} />
          {[0, 1, 2].map((k) => {
            const u = (t * 0.7 + k / 3) % 1;
            const r = 10 + 34 * u;
            return <path key={k} d={`M${n(50 + r * 0.72)} ${n(26 - r * 0.6)}A${n(r)} ${n(r)} 0 0 1 ${n(50 + r * 0.72)} ${n(26 + r * 0.6)}M${n(50 - r * 0.72)} ${n(26 - r * 0.6)}A${n(r)} ${n(r)} 0 0 0 ${n(50 - r * 0.72)} ${n(26 + r * 0.6)}`} stroke="#f97316" strokeWidth={3.6} opacity={n(Math.sin(Math.PI * u) * lp)} />;
          })}
          <circle cx={50} cy={26} r={6} fill={Math.sin(t * 6) > -0.2 ? "#ef4444" : "#991b1b"} stroke={INK} strokeWidth={2.2} />
        </g>
      );
    case "server":
      return (
        <g transform={about(50, 50, s)} {...solid}>
          <rect x={19} y={7} width={62} height={86} rx={7} fill="#334155" />
          {[0, 1, 2].map((k) => (
            <g key={k} transform={`translate(0 ${k * 26})`}>
              <rect x={26} y={15} width={48} height={20} rx={4} fill="#64748b" strokeWidth={2} />
              <path d="M51 21H67M51 25H67M51 29H67" stroke="#1e293b" strokeWidth={2} />
              {[0, 1].map((j) => <circle key={j} cx={33 + j * 8} cy={25} r={2.8} stroke="none" fill={Math.sin(t * (5 + j * 3.1) + k * 2.1 + j) > -0.1 ? (j ? "#38bdf8" : "#4ade80") : "#1e293b"} />)}
            </g>
          ))}
        </g>
      );
    case "mail": {
      const up = nowAndThen(t, 4.2, 0.6, 1.6);
      return (
        <g transform={about(50, 60, s)} {...solid}>
          <path d="M10 42L50 14L90 42V86H10Z" fill="#93c5fd" />
          <g transform={`translate(0 ${n(14 - 15 * up)})`}>
            <rect x={20} y={20} width={60} height={50} rx={3} fill="#fff" strokeWidth={2.2} />
            <path d="M29 31H61M29 40H71" stroke="#94a3b8" strokeWidth={3} />
          </g>
          <path d="M10 42L50 68L90 42V86H10Z" fill="#60a5fa" />
          <path d="M11 85L42 62M89 85L58 62" strokeWidth={2.2} />
        </g>
      );
    }
    case "hammer": {
      const u = (t % 1.7) / 1.7;
      const lift = 44 * (u < 0.5 ? easeInOutCubic(u / 0.5) : u < 0.62 ? 1 - ((u - 0.5) / 0.12) ** 2 : 0);
      const hit = clamp01((u - 0.62) / 0.16);
      return (
        <g {...solid}>
          <path d="M8 88H60V96H8Z" fill="#d6a56a" />
          <path d="M28 70V88M22 70H34" stroke={dark ? "#e2e8f0" : "#64748b"} strokeWidth={4} />
          {hit > 0 && hit < 1 && <path d={`M${n(16 - 7 * hit)} 72L${n(8 - 7 * hit)} 69M${n(40 + 7 * hit)} 72L${n(48 + 7 * hit)} 69`} stroke="#f59e0b" strokeWidth={3.4} opacity={n(1 - hit)} />}
          <g transform={`${turn(lift, 90, 50)} ${about(60, 50, s)}`}>
            <path d="M36 45H88Q93 45 93 50Q93 55 88 55H36Z" fill="#b45309" />
            <path d="M16 70V61H21V55L18 52V45L21 41Q21 27 36 18Q30 31 40 41V52L37 55V61H42V70Z" fill="#94a3b8" />
            <path d="M23 45V51M21 65H31" stroke="#e2e8f0" strokeWidth={3} />
          </g>
        </g>
      );
    }
    case "plug": {
      const zap = Math.max(0, Math.sin(t * 4.4)) * (t % 2.6 < 1.1 ? 1 : 0);
      return (
        <g transform={about(50, 50, s)} {...solid}>
          <path d={`M50 72V80Q50 92 62 92H${n(76 + Math.sin(t * 1.6) * 3)}Q92 92 90 78`} fill="none" stroke={dark ? "#cbd5e1" : "#475569"} strokeWidth={7} />
          <path d="M37 12V36M63 12V36" stroke={INK} strokeWidth={10.5} />
          <path d="M37 12V36M63 12V36" stroke="#e2e8f0" strokeWidth={6} />
          <path d="M25 34H75V52Q75 72 50 72Q25 72 25 52Z" fill="#f59e0b" />
          <path d="M53 40L43 54H50L47 65L58 50H51Z" fill="#fef9c3" strokeWidth={2} />
          {zap > 0.1 && <path d="M50 8V20M22 14L28 22M78 14L72 22" fill="none" stroke="#facc15" strokeWidth={3.6} opacity={n(zap)} />}
        </g>
      );
    }
    case "truck":
    case "bus": {
      const jog = Math.sin(t * 13) * 0.7;
      const a = t * 260;
      const wind = [38, 52, 64].map((y, k) => {
        const u = (t * 1.5 + k * 0.37) % 1;
        return <path key={y} d={`M${n(9 - 10 * u)} ${y}H${n(3 - 10 * u)}`} stroke={dark ? "#cbd5e1" : "#94a3b8"} strokeWidth={2.6} strokeLinecap="round" opacity={n(Math.sin(Math.PI * u) * lp)} />;
      });
      return (
        <g transform={about(50, 78, s)} {...solid}>
          {actor === "truck" ? (
            <g>
              <g transform={`translate(0 ${n(jog)})`}>
                <rect x={8} y={26} width={52} height={44} rx={3} fill="#fb923c" />
                <path d="M20 34V62M32 34V62M44 34V62" stroke="#c2410c" strokeWidth={2.4} />
                <path d="M62 38H77Q80 38 82 41L92 54V70H62Z" fill="#3b82f6" />
                <path d="M68 44H76L83 54H68Z" fill="#dbeafe" strokeWidth={2} />
                <circle cx={90} cy={62} r={2.6} fill="#fef08a" stroke="none" />
                <path d="M6 70H94" strokeWidth={4} />
              </g>
              {[24, 43, 78].map((x) => wheel(x, 74, 9, a))}
            </g>
          ) : (
            <g>
              <g transform={`translate(0 ${n(jog)})`}>
                <path d="M8 34Q8 26 16 26H84Q93 26 94 36L95 56V72H8Z" fill="#facc15" />
                {[15, 32, 49].map((x) => <rect key={x} x={x} y={34} width={13} height={14} rx={2} fill="#bae6fd" strokeWidth={2} />)}
                <path d="M66 34H76V72H66Z" fill="#e0f2fe" strokeWidth={2} />
                <path d="M81 34H86Q89 34 90 38L91 49H81Z" fill="#bae6fd" strokeWidth={2} />
                <path d="M8 57H65" stroke={INK} strokeWidth={3} />
                <circle cx={92} cy={62} r={2.6} fill="#fff" stroke="none" />
              </g>
              {[26, 80].map((x) => wheel(x, 74, 9.5, a))}
            </g>
          )}
          {wind}
        </g>
      );
    }
    case "banknote": {
      const flap = Math.sin(t * 1.9) * 2.4;
      const note = (dy: number, fill: string) => (
        <g transform={`translate(0 ${dy})`}>
          <path d={`M8 ${n(34 + flap)}Q30 ${n(28 - flap)} 50 ${n(34)}T92 ${n(34 - flap)}V${n(68 - flap)}Q70 ${n(74 + flap)} 50 68T8 ${n(68 + flap)}Z`} fill={fill} />
        </g>
      );
      return (
        <g transform={about(50, 52, s)} {...solid}>
          {note(9, "#16a34a")}
          {note(0, "#4ade80")}
          <path d={`M15 ${n(41 + flap)}Q32 ${n(35 - flap)} 50 40T85 ${n(41 - flap)}V${n(61 - flap)}Q68 ${n(67 + flap)} 50 62T15 ${n(61 + flap)}Z`} fill="none" stroke="#15803d" strokeWidth={1.8} />
          <circle cx={50} cy={51} r={12} fill="#dcfce7" strokeWidth={2} />
          <text x={50} y={58} textAnchor="middle" fontSize={20} fontWeight={800} fill="#166534" stroke="none" fontFamily="Georgia, serif">$</text>
        </g>
      );
    }
    case "piggy": {
      const u = (t % 2.6) / 1.05;
      return (
        <g {...solid}>
          {u < 1 && (
            <g transform={`translate(46 ${n(4 + 34 * u * u)})`} opacity={lp}>
              <circle r={8.5} fill="#facc15" strokeWidth={2.2} />
              <path d="M0 -4V4" strokeWidth={2.2} />
            </g>
          )}
          <g transform={`${about(48, 88, s * (1 + 0.025 * Math.max(0, Math.sin((u - 1) * 7)) * (u > 1 && u < 1.9 ? 1 : 0)))}`}>
            <path d="M28 72V90H38V76M58 76V90H68V72" fill="#ec4899" />
            <path d={`M15 56Q6 ${n(54 + Math.sin(t * 5) * 3)} 9 47Q13 43 14 49`} fill="none" stroke="#ec4899" strokeWidth={3.6} />
            <ellipse cx={47} cy={59} rx={33} ry={23} fill="#f9a8d4" />
            <path d="M60 38L72 27L74 45Z" fill="#ec4899" />
            <ellipse cx={81} cy={60} rx={7.5} ry={10} fill="#f472b6" />
            <path d="M80 56V59M80 63V65" strokeWidth={2.6} />
            <circle cx={68} cy={52} r={2.8} fill={INK} stroke="none" />
            <path d="M38 38.5H55" strokeWidth={4} />
            <path d="M24 52Q28 43 37 42" fill="none" stroke="#fff" strokeWidth={3} opacity={0.6} />
          </g>
        </g>
      );
    }
    case "wallet": {
      const up = 5 * Math.sin(t * 1.7);
      return (
        <g transform={about(50, 60, s)} {...solid}>
          <g transform={`translate(0 ${n(up * 0.7)})`}>
            <rect x={24} y={16} width={52} height={34} rx={3} fill="#4ade80" transform="rotate(-7 50 40)" />
            <circle cx={48} cy={27} r={6} fill="#dcfce7" strokeWidth={2} />
          </g>
          <path d="M10 36H82Q90 36 90 44V80Q90 88 82 88H18Q10 88 10 80Z" fill="#b45309" />
          <path d="M10 36Q10 30 17 30H78V36" fill="#92400e" />
          <path d="M17 81H83" stroke="#fcd34d" strokeWidth={1.8} strokeDasharray="4 4" />
          <path d="M66 52H94V70H66Q59 70 59 61Q59 52 66 52Z" fill="#d97706" />
          <circle cx={69} cy={61} r={4} fill="#fde68a" strokeWidth={2} />
        </g>
      );
    }
    case "card": {
      const u = (t % 3.2) / 1.1;
      return (
        <g transform={`${turn(-7 + Math.sin(t * 1.4) * 2, 50, 50)} ${about(50, 50, s)}`} {...solid}>
          <rect x={9} y={24} width={82} height={52} rx={7} fill="#6366f1" />
          {u < 1 && <path d={`M${n(12 + 62 * u)} 74L${n(26 + 62 * u)} 26H${n(34 + 56 * u)}L${n(20 + 62 * u)} 74Z`} fill="#fff" stroke="none" opacity={n(0.3 * Math.sin(Math.PI * u))} />}
          <path d="M9 40H91" stroke="#312e81" strokeWidth={10} strokeLinecap="butt" />
          <rect x={17} y={52} width={14} height={11} rx={2.5} fill="#fcd34d" strokeWidth={2} />
          <path d="M42 57H52M57 57H67M72 57H82M42 67H66" stroke="#e0e7ff" strokeWidth={3.4} />
        </g>
      );
    }
    case "store":
      return (
        <g transform={about(50, 90, s)} {...solid}>
          <path d="M14 46H86V90H14Z" fill="#fde68a" />
          <rect x={22} y={54} width={30} height={22} rx={2} fill="#bae6fd" />
          <path d="M26 74L36 56" stroke="#fff" strokeWidth={3} opacity={0.8} />
          <path d="M60 90V54H78V90Z" fill="#92400e" />
          <circle cx={74} cy={72} r={2} fill="#fcd34d" stroke="none" />
          <path d="M18 18H82L92 44H8Z" fill="#fff" />
          {[0, 1, 2].map((k) => <path key={k} d={`M${n(18 + k * 25.6)} 18H${n(30.8 + k * 25.6)}L${n(24.8 + k * 33.6)} 44H${n(8 + k * 33.6)}Z`} fill="#ef4444" stroke="none" />)}
          {[0, 1, 2, 3, 4].map((k) => <path key={k} d={`M${n(8 + k * 16.8)} 44q8.4 ${n(15 + Math.sin(t * 3 + k) * 2)} 16.8 0Z`} fill={k % 2 ? "#fff" : "#ef4444"} />)}
          <path d="M18 18H82L92 44H8Z" fill="none" />
        </g>
      );
    case "tower": {
      const lit = (i: number) => Math.sin(i * 12.9 + Math.floor(t * 0.8 + i * 0.37) * 4.1) > -0.25;
      return (
        <g transform={about(50, 92, s)} {...solid}>
          <path d="M8 92V50H32V92Z" fill="#94a3b8" />
          <path d="M70 92V38H92V92Z" fill="#a5b4fc" />
          <path d="M28 92V14H72V92Z" fill="#3b82f6" />
          <path d="M50 14V4" stroke={line} strokeWidth={2.6} />
          <circle cx={50} cy={4} r={2.6} fill={Math.sin(t * 5) > 0 ? "#ef4444" : "#7f1d1d"} stroke="none" />
          <g stroke="none">
            {Array.from({ length: 15 }, (_, i) => <rect key={i} x={34 + (i % 3) * 12} y={21 + Math.floor(i / 3) * 12} width={8} height={7} rx={1} fill={lit(i) ? "#fef08a" : "#1e3a8a"} />)}
            {[0, 1, 2].map((k) => <rect key={k} x={14} y={57 + k * 11} width={10} height={5} fill={lit(k + 20) ? "#fef9c3" : "#475569"} />)}
            {[0, 1, 2, 3].map((k) => <rect key={k} x={77} y={45 + k * 11} width={10} height={5} fill={lit(k + 30) ? "#fef9c3" : "#4338ca"} />)}
          </g>
          <path d="M44 92V82H56V92Z" fill="#e0f2fe" strokeWidth={2} />
          <path d="M3 92H97" stroke={line} strokeWidth={3} />
        </g>
      );
    }
    case "cap": {
      const sway = Math.sin(t * 2.3) * 5;
      return (
        <g transform={`translate(0 ${n(Math.sin(t * 1.8) * 1.4)}) ${about(50, 50, s)}`} {...solid}>
          <path d="M26 50V70Q50 88 74 70V50Z" fill="#4338ca" />
          <path d="M50 20L95 41L50 62L5 41Z" fill="#6366f1" />
          <path d={`M50 41L82 49Q84 58 ${n(82 + sway * 0.6)} 68`} fill="none" stroke="#fbbf24" strokeWidth={3.2} />
          <path d={`M${n(82 + sway * 0.6)} 66l-4 16h8Z`} fill="#fbbf24" strokeWidth={2} transform={turn(-sway, n(82 + sway * 0.6), 66)} />
          <circle cx={50} cy={41} r={3} fill="#fbbf24" strokeWidth={2} />
        </g>
      );
    }
    case "calculator": {
      const step = Math.floor(t * 1.8);
      const pressed = [8, 10, 6, 7, 6, 11][step % 6];
      const shown = "3.141".slice(0, 1 + (step % 6));
      return (
        <g transform={about(50, 50, s)} {...solid}>
          <rect x={20} y={6} width={60} height={88} rx={8} fill="#475569" />
          <rect x={27} y={13} width={46} height={18} rx={3} fill="#bbf7d0" strokeWidth={2} />
          <text x={70} y={27} textAnchor="end" fontSize={13} fontWeight={700} fill="#14532d" stroke="none" fontFamily="ui-monospace, monospace">{shown}</text>
          {Array.from({ length: 12 }, (_, i) => <rect key={i} x={27 + (i % 3) * 16.5} y={n(38 + Math.floor(i / 3) * 13 + (i === pressed ? 1 : 0))} width={13} height={9.5} rx={2.5} fill={i === 11 ? "#fb923c" : i === pressed ? "#93c5fd" : "#e2e8f0"} strokeWidth={1.8} />)}
        </g>
      );
    }
    case "sigma":
    case "pi": {
      const pts = actor === "sigma" ? [[67, 36], [67, 28], [33, 28], [53, 50], [33, 72], [67, 72], [67, 64]] : [[27, 40], [33, 32], [73, 32], [58, 32], [58, 62], [62, 71], [72, 68]];
      const total = pts.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
      let left = ((t * 0.28) % 1) * total;
      let bead = pts[0];
      for (let i = 1; i < pts.length; i++) {
        const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        if (left <= d) {
          bead = [pts[i - 1][0] + ((pts[i][0] - pts[i - 1][0]) * left) / d, pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * left) / d];
          break;
        }
        left -= d;
      }
      return (
        <g transform={`translate(0 ${n(Math.sin(t * 1.7) * 1.5)}) ${about(50, 50, s)}`} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <rect x={12} y={12} width={76} height={76} rx={16} fill={actor === "pi" ? "#fef3c7" : "#e0e7ff"} stroke={actor === "pi" ? "#f59e0b" : "#6366f1"} strokeWidth={3.4} />
          <path d={actor === "sigma" ? "M67 37V28H33L53 50L33 72H67V63" : "M27 41Q28 32 37 32H73M42 33V60Q42 71 33 71M58 33V61Q58 71 71 68"} stroke={actor === "pi" ? "#b45309" : "#4338ca"} strokeWidth={7.5} />
          <circle cx={n(bead[0])} cy={n(bead[1])} r={3.4} fill="#fff" opacity={lp} />
        </g>
      );
    }
    case "gift": {
      const pop = nowAndThen(t, 3.6, 0.35, 0.7);
      return (
        <g transform={about(50, 90, s)} {...solid}>
          {pop > 0.05 && [[24, 26], [50, 16], [77, 27], [36, 14], [65, 13]].map(([x, y], k) => glint(x, n(y + 10 - 10 * pop), 5 + (k % 2) * 2, pop))}
          <path d="M16 46H84V90H16Z" fill="#f472b6" />
          <path d="M43 46H57V90H43Z" fill="#facc15" />
          <g transform={`translate(0 ${n(-9 * pop)}) ${turn(-5 * pop, 14, 46)}`}>
            <path d="M50 33C38 12 20 20 28 30C32 34 44 34 50 33C62 12 80 20 72 30C68 34 56 34 50 33Z" fill="#fde047" />
            <rect x={11} y={33} width={78} height={14} rx={3} fill="#ec4899" />
            <path d="M43 33H57V47H43Z" fill="#facc15" />
          </g>
        </g>
      );
    }
    case "puzzle": {
      const apart = 15 * (1 - nowAndThen(t, 3.8, 0.6, 1.9));
      return (
        <g transform={about(50, 50, s)} {...solid}>
          <path transform={`translate(${n(apart * 0.75)} ${n(-apart * 0.45)}) ${turn(apart * 0.6, 70, 50)}`} d="M50 24H90V76H50V60C54 65 64 62 64 50C64 38 54 35 50 40Z" fill="#fb923c" />
          <path transform={`translate(${n(-apart * 0.15)} 0)`} d="M10 24H50V40C54 35 64 38 64 50C64 62 54 65 50 60V76H10Z" fill="#60a5fa" />
          <path transform={`translate(${n(-apart * 0.15)} 0)`} d="M17 32H34" stroke="#fff" strokeWidth={3} opacity={0.6} />
        </g>
      );
    }
    case "shapes": {
      const bob = (k: number) => n(Math.sin(t * 2.1 + k * 2.1) * 2.6);
      return (
        <g {...solid}>
          <path transform={`translate(0 ${bob(0)}) ${about(50, 32, grow(lp, 0, 0.5))}`} d="M50 8L72 46H28Z" fill="#facc15" />
          <rect transform={`translate(0 ${bob(1)}) ${about(28, 72, grow(lp, 0.2, 0.7))}`} x={9} y={53} width={37} height={37} rx={3} fill="#60a5fa" />
          <circle transform={`translate(0 ${bob(2)}) ${about(73, 72, grow(lp, 0.4, 0.9))}`} cx={73} cy={72} r={20} fill="#f87171" />
        </g>
      );
    }
    case "map": {
      const walk = clamp01((t % 4.5) / 2.6);
      return (
        <g transform={about(50, 50, s)} {...solid}>
          <path d="M8 26L36 14L64 26L92 14V74L64 86L36 74L8 86Z" fill="#bbf7d0" />
          <path d="M36 14L64 26V86L36 74Z" fill="#86efac" stroke="none" />
          <path d="M9 60Q24 48 36 56T64 54T91 38" fill="none" stroke="#38bdf8" strokeWidth={6} />
          <path d="M8 26L36 14L64 26L92 14V74L64 86L36 74L8 86ZM36 14V74M64 26V86" fill="none" />
          <path d="M20 40Q34 28 48 42T74 62" fill="none" stroke="#dc2626" strokeWidth={3.4} pathLength={1} strokeDasharray="1" strokeDashoffset={n((1 - walk) * 100) / 100} opacity={walk > 0.02 ? 1 : 0} />
          <circle cx={20} cy={40} r={3.6} fill="#dc2626" stroke="none" />
          {walk >= 1 && <path d="M70 58L78 66M78 58L70 66" stroke="#dc2626" strokeWidth={4.4} />}
        </g>
      );
    }
    case "pin": {
      const hop = Math.abs(Math.sin(t * 2.2)) * 6;
      const u = (t * 0.7) % 1;
      return (
        <g {...solid}>
          <ellipse cx={50} cy={90} rx={n(8 + 20 * u)} ry={n(2.4 + 5 * u)} fill="none" stroke="#ef4444" strokeWidth={2.4} opacity={n((1 - u) * lp)} />
          <ellipse cx={50} cy={90} rx={n(10 - hop * 0.5)} ry={3} fill="#000" stroke="none" opacity={0.18} />
          <g transform={`translate(0 ${n(-hop)}) ${about(50, 88, s)}`}>
            <path d="M50 88C34 64 24 52 24 36A26 26 0 0 1 76 36C76 52 66 64 50 88Z" fill="#ef4444" />
            <circle cx={50} cy={36} r={10.5} fill="#fff" />
            <path d="M32 34Q33 22 43 17" fill="none" stroke="#fff" strokeWidth={3} opacity={0.6} />
          </g>
        </g>
      );
    }
    case "crown": {
      const shine = (k: number) => Math.max(0, Math.sin(t * 2.4 - k * 1.7)) ** 3;
      return (
        <g transform={`translate(0 ${n(Math.sin(t * 1.8) * 1.4)}) ${about(50, 60, s)}`} {...solid}>
          <path d="M10 34L30 54L50 20L70 54L90 34L82 80H18Z" fill="#facc15" />
          <path d="M18 80H82V88H18Z" fill="#eab308" />
          <g strokeWidth={2.2}>
            <circle cx={10} cy={32} r={5} fill="#f87171" />
            <circle cx={50} cy={17} r={5.5} fill="#60a5fa" />
            <circle cx={90} cy={32} r={5} fill="#f87171" />
            <path d="M50 57l6 8l-6 8l-6 -8Z" fill="#ef4444" />
            <circle cx={31} cy={68} r={3.6} fill="#34d399" />
            <circle cx={69} cy={68} r={3.6} fill="#34d399" />
          </g>
          {glint(28, 44, 8, shine(0))}
          {glint(72, 42, 8, shine(1))}
        </g>
      );
    }
    case "medal":
      return (
        <g transform={turn(Math.sin(t * 2) * 5, 50, 6)}>
          <g transform={about(50, 60, s)} {...solid}>
            <path d="M26 6H42L58 42L46 50Z" fill="#3b82f6" />
            <path d="M74 6H58L42 42L54 50Z" fill="#ef4444" />
            <circle cx={50} cy={66} r={25} fill="#facc15" />
            <circle cx={50} cy={66} r={18.5} fill="#fde68a" stroke="#ca8a04" strokeWidth={2} />
            <path d="M50 53l3.9 8.3l9 1.1l-6.7 6.2l1.8 9l-8 -4.5l-8 4.5l1.8 -9l-6.7 -6.2l9 -1.1Z" fill="#f59e0b" strokeWidth={2} />
          </g>
        </g>
      );
    case "warning": {
      const beat = 1 + 0.035 * Math.max(0, Math.sin(t * 5));
      return (
        <g transform={about(50, 58, s * beat)} {...solid}>
          <path d="M50 10Q55 10 58 15L92 76Q96 86 86 88H14Q4 86 8 76L42 15Q45 10 50 10Z" fill="#facc15" strokeWidth={3.4} />
          <path d="M50 34V60" strokeWidth={8.5} />
          <circle cx={50} cy={74} r={4.8} fill={INK} stroke="none" />
        </g>
      );
    }
    case "mic": {
      const loud = 0.5 + 0.5 * Math.abs(Math.sin(t * 5.3) * Math.sin(t * 2.1 + 0.6));
      return (
        <g transform={about(50, 60, s)} {...solid}>
          {[0, 1].map((k) => <path key={k} d={`M${19 - k * 9} ${30 - k * 6}Q${10 - k * 11} 42 ${19 - k * 9} ${54 + k * 6}M${81 + k * 9} ${30 - k * 6}Q${90 + k * 11} 42 ${81 + k * 9} ${54 + k * 6}`} fill="none" stroke="#f97316" strokeWidth={3.6} opacity={n(clamp01(loud * 1.7 - k * 0.7) * lp)} />)}
          <path d="M28 42V46Q28 68 50 68Q72 68 72 46V42M50 68V86M34 88H66" fill="none" stroke={line} strokeWidth={5} />
          <rect x={36} y={8} width={28} height={50} rx={14} fill="#94a3b8" />
          <path d="M38 22H62M37 31H63M44 10V31M50 8V31M56 10V31" stroke="#475569" strokeWidth={1.8} />
          <path d="M36 36H64V44Q64 58 50 58Q36 58 36 44Z" fill="#ef4444" />
        </g>
      );
    }
    case "utensils": {
      const move = Math.sin(t * 2.2) * 2;
      return (
        <g transform={about(50, 50, s)} {...solid}>
          <circle cx={50} cy={52} r={29} fill="#f8fafc" />
          <circle cx={50} cy={52} r={19} fill="#e2e8f0" stroke="#94a3b8" strokeWidth={1.8} />
          <path d="M34 52Q33 40 44 40Q50 33 58 39Q68 41 66 52Q69 62 58 64Q48 71 41 63Q34 62 34 52Z" fill="#fff" strokeWidth={2} />
          <circle cx={51} cy={51} r={7.5} fill="#facc15" strokeWidth={2} />
          <path d="M48 49Q49 46.5 52 46.5" fill="none" stroke="#fff" strokeWidth={2} />
          <g transform={`translate(0 ${n(move)})`}>
            <path d="M6 16V34Q6 41 12 41Q18 41 18 34V16M12 16V88" fill="none" stroke={INK} strokeWidth={6} />
            <path d="M6 16V34Q6 41 12 41Q18 41 18 34V16M12 16V88" fill="none" stroke="#cbd5e1" strokeWidth={3} />
          </g>
          <path transform={`translate(0 ${n(-move)})`} d="M86 14Q96 26 94 50H88V88H84V14Z" fill="#cbd5e1" strokeWidth={2.2} />
        </g>
      );
    }
    case "pizza": {
      const drip = 5 * (0.5 + 0.5 * Math.sin(t * 1.4));
      return (
        <g transform={`${turn(Math.sin(t * 1.6) * 3, 50, 20)} ${about(50, 40, s)}`} {...solid}>
          <path d={`M14 26L50 94L86 26Z`} fill="#fde047" />
          <path d={`M33 62V${n(68 + drip)}Q36 ${n(73 + drip)} 39 ${n(68 + drip)}V64`} fill="#fde047" strokeWidth={2} />
          <path d="M9 26Q8 12 22 13Q50 4 78 13Q92 12 91 26Q88 33 80 30Q50 22 20 30Q12 33 9 26Z" fill="#d97706" />
          <g fill="#dc2626" strokeWidth={2}>
            <circle cx={36} cy={42} r={7.5} />
            <circle cx={63} cy={41} r={7} />
            <circle cx={50} cy={63} r={7} />
          </g>
          <path d="M48 36l5 3M42 54l-4 4M59 53l4 2" stroke="#16a34a" strokeWidth={3.6} />
        </g>
      );
    }
    case "candy": {
      const wob = Math.sin(t * 2.6) * 7;
      return (
        <g transform={`${turn(-22 + wob, 50, 50)} ${about(50, 50, s)}`} {...solid}>
          <path d="M28 50L6 34Q3 42 8 50Q3 58 6 66Z" fill="#fda4af" />
          <path d="M72 50L94 34Q97 42 92 50Q97 58 94 66Z" fill="#fda4af" />
          <circle cx={50} cy={50} r={25} fill="#fb7185" />
          <g transform={turn(t * 40, 50, 50)} fill="none" stroke="#fff" strokeWidth={5.5}>
            {[0, 120, 240].map((a) => <path key={a} d="M50 50Q56 38 50 28" transform={`rotate(${a} 50 50)`} />)}
          </g>
          <circle cx={50} cy={50} r={25} fill="none" />
          <path d="M33 41Q37 32 45 30" fill="none" stroke="#fff" strokeWidth={3} opacity={0.7} />
        </g>
      );
    }
    case "tube":
      return (
        <g transform={`${turn(24 + Math.sin(t * 1.7) * 3, 50, 50)} ${about(50, 50, s)}`} {...solid}>
          <path d="M36 14V76Q36 92 50 92Q64 92 64 76V14" fill={dark ? "#e0f2fe" : "#f0f9ff"} />
          <path d={`M36 44Q43 ${n(40 + Math.sin(t * 3) * 3)} 50 44T64 44V76Q64 92 50 92Q36 92 36 76Z`} fill="#a78bfa" stroke="none" />
          {[0, 1, 2, 3].map((k) => {
            const u = (t * 0.55 + k * 0.27) % 1;
            return <circle key={k} cx={n(43 + ((k * 7) % 15) + Math.sin(t * 3 + k) * 1.4)} cy={n(86 - 42 * u)} r={n(1.6 + (k % 2) * 1.2)} fill="#ede9fe" stroke="none" opacity={n(Math.sin(Math.PI * u))} />;
          })}
          <path d="M36 14V76Q36 92 50 92Q64 92 64 76V14" fill="none" />
          <rect x={31} y={7} width={38} height={8} rx={4} fill="#cbd5e1" />
          <path d="M42 24V62" stroke="#fff" strokeWidth={3} opacity={0.75} />
        </g>
      );
    case "scroll": {
      const written = easeOutCubic(clamp01((t % 5) / 2.6)) * 4;
      return (
        <g transform={about(50, 50, s)} {...solid}>
          <path d="M22 18H78V82H22Z" fill="#fef3c7" />
          {[0, 1, 2, 3].map((k) => <path key={k} d={`M31 ${33 + k * 11}H${n(31 + (k === 3 ? 24 : 38) * clamp01(written - k))}`} stroke="#92400e" strokeWidth={3} opacity={written > k ? 0.75 : 0} />)}
          <rect x={12} y={9} width={76} height={13} rx={6.5} fill="#fcd34d" />
          <rect x={12} y={78} width={76} height={13} rx={6.5} fill="#fcd34d" />
          <circle cx={14} cy={15.5} r={3} fill="#b45309" stroke="none" />
          <circle cx={86} cy={84.5} r={3} fill="#b45309" stroke="none" />
        </g>
      );
    }
    case "photo": {
      const u = (t % 3) / 0.45;
      const flash = u < 1 ? Math.sin(Math.PI * u) : 0;
      return (
        <g transform={about(50, 54, s)} {...solid}>
          <path d="M34 26L40 14H60L66 26Z" fill="#334155" />
          <rect x={8} y={25} width={84} height={57} rx={9} fill="#64748b" />
          <path d="M8 40H92V68H8Z" fill="#334155" stroke="none" />
          <circle cx={50} cy={54} r={22} fill="#cbd5e1" />
          <circle cx={50} cy={54} r={15} fill="#0ea5e9" />
          <circle cx={50} cy={54} r={n(8 - 3 * flash)} fill="#0c4a6e" stroke="none" />
          <circle cx={44} cy={48} r={3.6} fill="#fff" stroke="none" opacity={0.85} />
          <rect x={70} y={30} width={14} height={8} rx={2} fill={flash > 0.1 ? "#fff" : "#fde68a"} strokeWidth={2} />
          {flash > 0.05 && glint(77, 32, 22, flash)}
        </g>
      );
    }
    default:
      return null;
  }
}
