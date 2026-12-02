"use client";

import { clamp01, easeOutCubic, springOut } from "@/lib/board/anim";

export interface ExtraActorCtx {
  color: string;
  lp: number;
  t: number;
  dark: boolean;
  id: string;
  still: boolean;
}

function stage(lp: number, start: number, end: number): number {
  if (lp <= start) return 0;
  if (lp >= end) return 1;
  return springOut(clamp01((lp - start) / (end - start)));
}

function fade(lp: number, start: number, end: number): number {
  return easeOutCubic(clamp01((lp - start) / Math.max(0.01, end - start)));
}

/** Extra icon-to-actor mappings covering 35+ additional STEM, medical, nature, tech & everyday icons. */
export const EXTRA_RICH_ALIASES: Record<string, string> = {
  bug: "virus",
  syringe: "syringe",
  pill: "pill",
  microscope: "microscope",
  eye: "eye",
  ear: "ear",
  star: "star",
  sparkles: "star",
  telescope: "telescope",
  magnet: "magnet",
  thermometer: "thermometer",
  clock: "clock",
  timer: "clock",
  hourglass: "hourglass",
  scale: "scale",
  database: "database",
  "hard-drive": "database",
  laptop: "laptop",
  monitor: "laptop",
  smartphone: "smartphone",
  code: "code",
  terminal: "code",
  binary: "code",
  lock: "lock",
  "lock-open": "lock-open",
  key: "key",
  network: "network",
  recycle: "recycle",
  droplet: "droplet",
  droplets: "droplet",
  snowflake: "snowflake",
  wind: "wind",
  mountain: "mountain",
  waves: "waves",
  flower: "flower",
  plane: "plane",
  car: "car",
  truck: "car",
  bus: "car",
  ship: "ship",
  sailboat: "ship",
  factory: "factory",
  landmark: "landmark",
  building: "landmark",
  "building-2": "landmark",
  house: "house",
  "chart-line": "chart",
  "trending-up": "chart",
  "chart-column": "chart",
  book: "book",
  "book-open": "book",
  "graduation-cap": "book",
  target: "target",
  trophy: "trophy",
  crown: "trophy",
  medal: "trophy",
  user: "user",
  users: "user",
  "person-standing": "user",
  music: "music",
  apple: "apple",
  fish: "fish",
  bird: "bird",
  cat: "cat",
  "tree-pine": "tree",
  "message-circle": "chat",
  megaphone: "megaphone",
  mic: "megaphone",
  compass: "compass",
  map: "compass",
  "map-pin": "compass",
  search: "search",
  mail: "document",
  file: "document",
  "file-text": "document",
  scroll: "document",
  "notebook-pen": "document",
  camera: "camera",
  film: "camera",
  "shopping-cart": "market",
  store: "market",
  wallet: "market",
  "credit-card": "market",
  bell: "bell",
  "triangle-alert": "bell",
  puzzle: "layers",
  layers: "layers",
  shapes: "layers",
  wrench: "wrench",
  hammer: "wrench",
  plug: "wrench",
  cable: "wrench",
  calculator: "math",
  sigma: "math",
  pi: "math",
  infinity: "math",
  package: "cube",
  box: "cube",
  gift: "cube",
  "circle-help": "question",
  coffee: "fuel",
  utensils: "fuel",
  pizza: "fuel",
  candy: "fuel",
  stethoscope: "stethoscope",
};

export function renderExtraActor(actor: string, ctx: ExtraActorCtx) {
  const { color, lp, t, dark, id, still } = ctx;
  const outline = dark ? "#e2e8f0" : "#1e293b";

  switch (actor) {
    case "virus": {
      const s = stage(lp, 0, 0.55);
      const rot = (t * 16) % 360;
      const pulse = 1 + 0.05 * Math.sin(t * 3.6);
      return (
        <g>
          <defs>
            <radialGradient id={`${id}_v`} cx="36%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#fb7185" />
              <stop offset="65%" stopColor="#e11d48" />
              <stop offset="100%" stopColor="#881337" />
            </radialGradient>
          </defs>
          <circle cx={50} cy={50} r={42 * pulse * s} fill="#f43f5e" opacity={dark ? 0.16 : 0.1} />
          <g transform={`translate(50 50) rotate(${rot.toFixed(1)}) scale(${(s * pulse).toFixed(3)}) translate(-50 -50)`}>
            {Array.from({ length: 10 }, (_, i) => {
              const a = (i * Math.PI * 2) / 10;
              const len = 34 + 2.5 * Math.sin(t * 4.5 + i);
              const x1 = 50 + 22 * Math.cos(a);
              const y1 = 50 + 22 * Math.sin(a);
              const x2 = 50 + len * Math.cos(a);
              const y2 = 50 + len * Math.sin(a);
              return (
                <g key={i}>
                  <line x1={x1.toFixed(1)} y1={y1.toFixed(1)} x2={x2.toFixed(1)} y2={y2.toFixed(1)} stroke="#e11d48" strokeWidth={3.5} strokeLinecap="round" />
                  <circle cx={x2.toFixed(1)} cy={y2.toFixed(1)} r={4.5} fill="#fbbf24" stroke="#9f1239" strokeWidth={1.3} />
                </g>
              );
            })}
            <circle cx={50} cy={50} r={24} fill={`url(#${id}_v)`} stroke="#fda4af" strokeWidth={2} />
            <circle cx={42} cy={43} r={5} fill="#fecdd3" opacity={0.55} />
            <circle cx={58} cy={56} r={3.8} fill="#9f1239" opacity={0.5} />
            <circle cx={45} cy={59} r={3} fill="#fecdd3" opacity={0.4} />
          </g>
        </g>
      );
    }

    case "syringe": {
      const s = stage(lp, 0, 0.55);
      const press = 0.5 + 0.5 * Math.sin(t * 2.4);
      const plunger = press * 11;
      const dropU = (t * 1.15) % 1;
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          <g transform="rotate(-38 50 50)">
            {/* Plunger handle */}
            <line x1={50} y1={14 + plunger} x2={50} y2={32 + plunger} stroke={outline} strokeWidth={3.5} strokeLinecap="round" />
            <rect x={39} y={11 + plunger} width={22} height={5} rx={2.5} fill="#64748b" stroke={outline} strokeWidth={1.6} />
            {/* Glass barrel */}
            <rect x={38} y={30} width={24} height={42} rx={4} fill={dark ? "#1e293b" : "#f8fafc"} stroke={outline} strokeWidth={2.4} />
            {/* Luminous vaccine serum */}
            <rect x={40.5} y={34 + plunger} width={19} height={Math.max(6, 36 - plunger)} rx={2} fill="#38bdf8" opacity={0.88} />
            <rect x={40.5} y={34 + plunger} width={19} height={4} fill="#bae6fd" />
            {/* Measurement ticks */}
            {[40, 49, 58, 66].map((y) => (
              <line key={y} x1={55} y1={y} x2={61} y2={y} stroke={outline} strokeWidth={1.6} opacity={0.65} />
            ))}
            {/* Needle hub + needle */}
            <polygon points="44,72 56,72 52,79 48,79" fill="#94a3b8" stroke={outline} strokeWidth={1.6} />
            <line x1={50} y1={79} x2={50} y2={93} stroke={dark ? "#e2e8f0" : "#475569"} strokeWidth={2.4} strokeLinecap="round" />
          </g>
          {/* Sparkling droplet emitted at tip */}
          <circle cx={(74 + dropU * 10).toFixed(1)} cy={(76 + dropU * 10).toFixed(1)} r={(3.8 * (1 - dropU * 0.4)).toFixed(1)} fill="#38bdf8" opacity={Math.sin(Math.PI * dropU)} />
        </g>
      );
    }

    case "pill": {
      const s = stage(lp, 0, 0.55);
      const bob = Math.sin(t * 2.2) * 3;
      const tilt = -32 + Math.sin(t * 1.6) * 5;
      return (
        <g transform={`translate(0 ${bob.toFixed(1)})`}>
          {[0, 1, 2].map((i) => {
            const u = (t * 0.9 + i * 0.33) % 1;
            const px = 28 + i * 22;
            const py = 46 - u * 30;
            return (
              <g key={i} opacity={Math.sin(Math.PI * u) * s} stroke="#34d399" strokeWidth={2.2} strokeLinecap="round">
                <line x1={px - 3.5} y1={py} x2={px + 3.5} y2={py} />
                <line x1={px} y1={py - 3.5} x2={px} y2={py + 3.5} />
              </g>
            );
          })}
          <g transform={`translate(50 52) rotate(${tilt.toFixed(1)}) scale(${s.toFixed(3)}) translate(-50 -52)`}>
            <rect x={22} y={36} width={56} height={32} rx={16} fill="#f8fafc" stroke={outline} strokeWidth={2.5} />
            <path d="M50,36 L62,36 A16,16 0 0,1 62,68 L50,68 Z" fill="#ef4444" stroke={outline} strokeWidth={2.2} />
            <line x1={50} y1={36} x2={50} y2={68} stroke={outline} strokeWidth={2.2} />
            <path d="M30,43 L44,43" stroke="#cbd5e1" strokeWidth={3} strokeLinecap="round" />
            <path d="M56,43 L68,43" stroke="#fecaca" strokeWidth={3} strokeLinecap="round" opacity={0.8} />
          </g>
        </g>
      );
    }

    case "microscope": {
      const s = stage(lp, 0, 0.55);
      const glow = 0.55 + 0.45 * Math.sin(t * 3.8);
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          {/* Illuminated specimen light cone */}
          <polygon points="34,69 52,69 45,56 41,56" fill="#38bdf8" opacity={0.35 * glow} />
          <circle cx={43} cy={69} r={6 * glow + 2} fill="#38bdf8" opacity={0.25} />
          {/* Base & curved arm */}
          <rect x={22} y={81} width={56} height={8} rx={4} fill="#475569" stroke={outline} strokeWidth={2} />
          <path d="M62,81 C78,76 78,42 57,34" fill="none" stroke="#3b82f6" strokeWidth={7} strokeLinecap="round" />
          <path d="M62,81 C78,76 78,42 57,34" fill="none" stroke={outline} strokeWidth={2} />
          {/* Stage */}
          <rect x={27} y={67} width={34} height={5} rx={2.5} fill="#94a3b8" stroke={outline} strokeWidth={1.8} />
          {/* Optical tube */}
          <g transform="rotate(24 46 38)">
            <rect x={39} y={14} width={14} height={40} rx={4} fill="#e2e8f0" stroke={outline} strokeWidth={2.2} />
            <rect x={37} y={10} width={18} height={6} rx={2.5} fill="#1d4ed8" stroke={outline} strokeWidth={1.8} />
            <rect x={42} y={54} width={8} height={7} rx={2} fill="#38bdf8" stroke={outline} strokeWidth={1.6} />
          </g>
          {/* Focus knob */}
          <circle cx={68} cy={52} r={6} fill="#f59e0b" stroke={outline} strokeWidth={2} />
        </g>
      );
    }

    case "eye": {
      const s = stage(lp, 0, 0.55);
      const lookX = Math.sin(t * 1.4) * 5.5;
      const lookY = Math.cos(t * 1.1) * 2.2;
      // Periodic quick natural blink every 3.6s!
      const blinkCyc = t % 3.6;
      const lidScaleY = blinkCyc > 3.35 ? Math.max(0.08, Math.abs(Math.cos(((blinkCyc - 3.35) / 0.25) * Math.PI))) : 1;
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)} ${(s * lidScaleY).toFixed(3)}) translate(-50 -50)`}>
          <defs>
            <clipPath id={`${id}_ec`}>
              <path d="M10,50 Q50,16 90,50 Q50,84 10,50 Z" />
            </clipPath>
          </defs>
          <path d="M10,50 Q50,16 90,50 Q50,84 10,50 Z" fill="#f8fafc" stroke={outline} strokeWidth={2.8} />
          <g clipPath={`url(#${id}_ec)`}>
            <circle cx={(50 + lookX).toFixed(1)} cy={(50 + lookY).toFixed(1)} r={19} fill="#2563eb" stroke="#1e3a8a" strokeWidth={2} />
            <circle cx={(50 + lookX).toFixed(1)} cy={(50 + lookY).toFixed(1)} r={13} fill="#38bdf8" opacity={0.5} />
            <circle cx={(50 + lookX).toFixed(1)} cy={(50 + lookY).toFixed(1)} r={8.5} fill="#0f172a" />
            <circle cx={(45 + lookX).toFixed(1)} cy={(44 + lookY).toFixed(1)} r={3.6} fill="#ffffff" />
          </g>
          <path d="M10,50 Q50,16 90,50 Q50,84 10,50 Z" fill="none" stroke={outline} strokeWidth={2.8} />
        </g>
      );
    }

    case "ear": {
      const s = stage(lp, 0, 0.55);
      return (
        <g>
          {/* Incoming animated sound wave arcs */}
          {[0, 0.5].map((off, i) => {
            const q = (t * 0.9 + off) % 1;
            const x = 14 + q * 24;
            const r = 10 + (1 - q) * 14;
            return (
              <path
                key={i}
                d={`M${x.toFixed(1)},${(50 - r).toFixed(1)} Q${(x + 8).toFixed(1)},50 ${x.toFixed(1)},${(50 + r).toFixed(1)}`}
                fill="none"
                stroke="#38bdf8"
                strokeWidth={3}
                strokeLinecap="round"
                opacity={Math.sin(Math.PI * q) * 0.85 * s}
              />
            );
          })}
          <g transform={`translate(56 50) scale(${s.toFixed(3)}) translate(-56 -50)`}>
            <path d="M40,34 C40,18 68,14 75,32 C81,47 68,58 62,68 C58,76 47,82 40,74" fill="#fed7aa" stroke="#c2410c" strokeWidth={3} strokeLinecap="round" />
            <path d="M48,38 C50,27 65,26 67,38 C68,46 58,52 55,60" fill="none" stroke="#ea580c" strokeWidth={2.6} strokeLinecap="round" />
          </g>
        </g>
      );
    }

    case "star": {
      const s = stage(lp, 0, 0.55);
      const pulse = 1 + 0.06 * Math.sin(t * 3.4);
      const tilt = Math.sin(t * 1.8) * 6;
      return (
        <g>
          <circle cx={50} cy={50} r={42 * pulse * s} fill="#facc15" opacity={dark ? 0.18 : 0.12} />
          {[0, 1, 2, 3].map((i) => {
            const ang = t * 1.3 + (i * Math.PI) / 2;
            const sx = 50 + 40 * Math.cos(ang);
            const sy = 50 + 40 * Math.sin(ang);
            const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 5 + i * 1.7));
            return <circle key={i} cx={sx.toFixed(1)} cy={sy.toFixed(1)} r={(2.5 + tw * 1.6).toFixed(1)} fill="#fde047" opacity={tw * s} />;
          })}
          <g transform={`translate(50 50) rotate(${tilt.toFixed(1)}) scale(${(s * pulse).toFixed(3)}) translate(-50 -50)`}>
            <polygon
              points="50,12 60,36 86,38 66,55 72,81 50,67 28,81 34,55 14,38 40,36"
              fill="#facc15"
              stroke="#d97706"
              strokeWidth={2.4}
              strokeLinejoin="round"
            />
            <polygon points="50,23 56,40 73,41 60,52 64,68 50,59 36,68 40,52 27,41 44,40" fill="#fef9c3" opacity={0.7} />
          </g>
        </g>
      );
    }

    case "telescope": {
      const s = stage(lp, 0, 0.55);
      const scan = Math.sin(t * 1.3) * 6;
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          {/* Twinkling target star */}
          <circle cx={82} cy={20} r={(3.5 + Math.sin(t * 5) * 1.3).toFixed(1)} fill="#fde047" />
          {/* Tripod legs */}
          <line x1={48} y1={56} x2={30} y2={88} stroke={outline} strokeWidth={3.5} strokeLinecap="round" />
          <line x1={48} y1={56} x2={66} y2={88} stroke={outline} strokeWidth={3.5} strokeLinecap="round" />
          <line x1={48} y1={56} x2={48} y2={86} stroke="#64748b" strokeWidth={2.6} strokeLinecap="round" />
          {/* Scanning optical tube */}
          <g transform={`rotate(${(-26 + scan).toFixed(1)} 48 52)`}>
            <polygon points="20,44 76,36 76,60 20,56" fill="#3b82f6" stroke={outline} strokeWidth={2.2} strokeLinejoin="round" />
            <rect x={73} y={34} width={8} height={28} rx={3} fill="#38bdf8" stroke={outline} strokeWidth={2} />
            <rect x={14} y={45} width={8} height={11} rx={2} fill="#f59e0b" stroke={outline} strokeWidth={1.8} />
          </g>
          <circle cx={48} cy={55} r={5} fill="#f59e0b" stroke={outline} strokeWidth={1.8} />
        </g>
      );
    }

    case "magnet": {
      const s = stage(lp, 0, 0.55);
      const dashOff = -t * 28;
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          {/* Animated magnetic flux arcs between poles */}
          {[14, 24].map((ry, i) => (
            <path
              key={i}
              d={`M30,22 Q50,${22 - ry} 70,22`}
              fill="none"
              stroke="#38bdf8"
              strokeWidth={2.4}
              strokeDasharray="5 5"
              strokeDashoffset={dashOff.toFixed(1)}
              opacity={0.78}
            />
          ))}
          {/* Horseshoe U body */}
          <path d="M26,24 L26,56 A24,24 0 0,0 74,56 L74,24" fill="none" stroke="#ef4444" strokeWidth={14} strokeLinecap="butt" />
          <path d="M50,80 A24,24 0 0,0 74,56 L74,24" fill="none" stroke="#2563eb" strokeWidth={14} strokeLinecap="butt" />
          {/* Metallic pole tips */}
          <rect x={19} y={20} width={14} height={12} rx={2} fill="#e2e8f0" stroke={outline} strokeWidth={2} />
          <rect x={67} y={20} width={14} height={12} rx={2} fill="#e2e8f0" stroke={outline} strokeWidth={2} />
          <text x={26} y={29} textAnchor="middle" fontSize={10} fontWeight={800} fill="#dc2626">N</text>
          <text x={74} y={29} textAnchor="middle" fontSize={10} fontWeight={800} fill="#2563eb">S</text>
        </g>
      );
    }

    case "thermometer": {
      const s = stage(lp, 0, 0.55);
      const level = 32 + Math.sin(t * 2.2) * 14;
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          {/* Heat waves */}
          {[0, 1].map((i) => {
            const u = (t * 1.1 + i * 0.5) % 1;
            return (
              <path
                key={i}
                d={`M${68 + i * 9},${(48 - u * 24).toFixed(1)} q4,-5 0,-10`}
                fill="none"
                stroke="#f97316"
                strokeWidth={2.5}
                strokeLinecap="round"
                opacity={Math.sin(Math.PI * u) * 0.8}
              />
            );
          })}
          {/* Outer glass tube + bulb */}
          <rect x={41} y={14} width={18} height={54} rx={9} fill={dark ? "#1e293b" : "#f8fafc"} stroke={outline} strokeWidth={2.6} />
          <circle cx={50} cy={74} r={15} fill={dark ? "#1e293b" : "#f8fafc"} stroke={outline} strokeWidth={2.6} />
          {/* Live mercury fill */}
          <rect x={46} y={level.toFixed(1)} width={8} height={(74 - level).toFixed(1)} rx={4} fill="#ef4444" />
          <circle cx={50} cy={74} r={10.5} fill="#ef4444" />
          <circle cx={46.5} cy={70.5} r={3} fill="#fecaca" opacity={0.8} />
          {[24, 34, 44, 54].map((y) => (
            <line key={y} x1={59} y1={y} x2={65} y2={y} stroke={outline} strokeWidth={2} strokeLinecap="round" opacity={0.6} />
          ))}
        </g>
      );
    }

    case "clock": {
      const s = stage(lp, 0, 0.55);
      const secDeg = (t * 60) % 360;
      const minDeg = (t * 8 + 45) % 360;
      const hrDeg = (t * 1.2 + 300) % 360;
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          <circle cx={50} cy={50} r={37} fill={dark ? "#1e293b" : "#ffffff"} stroke="#3b82f6" strokeWidth={4} />
          <circle cx={50} cy={50} r={32} fill="none" stroke={outline} strokeWidth={1.2} opacity={0.25} />
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => {
            const a = (i * Math.PI) / 6;
            const r0 = i % 3 === 0 ? 25 : 28;
            return <line key={i} x1={(50 + r0 * Math.cos(a)).toFixed(1)} y1={(50 + r0 * Math.sin(a)).toFixed(1)} x2={(50 + 31 * Math.cos(a)).toFixed(1)} y2={(50 + 31 * Math.sin(a)).toFixed(1)} stroke={outline} strokeWidth={i % 3 === 0 ? 2.6 : 1.5} strokeLinecap="round" />;
          })}
          <line x1={50} y1={50} x2={50} y2={32} stroke={outline} strokeWidth={4} strokeLinecap="round" transform={`rotate(${hrDeg.toFixed(1)} 50 50)`} />
          <line x1={50} y1={50} x2={50} y2={24} stroke="#3b82f6" strokeWidth={3} strokeLinecap="round" transform={`rotate(${minDeg.toFixed(1)} 50 50)`} />
          <line x1={50} y1={54} x2={50} y2={21} stroke="#ef4444" strokeWidth={1.8} strokeLinecap="round" transform={`rotate(${secDeg.toFixed(1)} 50 50)`} />
          <circle cx={50} cy={50} r={3.8} fill="#ef4444" />
        </g>
      );
    }

    case "hourglass": {
      const s = stage(lp, 0, 0.55);
      const q = (t * 0.25) % 1;
      const topH = 22 * (1 - q);
      const botH = 22 * q;
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          <rect x={24} y={12} width={52} height={7} rx={3.5} fill="#b45309" stroke={outline} strokeWidth={2} />
          <rect x={24} y={81} width={52} height={7} rx={3.5} fill="#b45309" stroke={outline} strokeWidth={2} />
          <path d="M30,19 L70,19 Q70,44 50,50 Q70,56 70,81 L30,81 Q30,56 50,50 Q30,44 30,19 Z" fill={dark ? "#1e293b" : "#f8fafc"} stroke={outline} strokeWidth={2.4} />
          {/* Top sand */}
          <polygon points={`${(50 - topH * 0.85).toFixed(1)},${(48 - topH).toFixed(1)} ${(50 + topH * 0.85).toFixed(1)},${(48 - topH).toFixed(1)} 50,48`} fill="#f59e0b" />
          {/* Falling sand stream */}
          <line x1={50} y1={50} x2={50} y2={79} stroke="#fbbf24" strokeWidth={2.4} strokeDasharray="3 3" strokeDashoffset={(-t * 28).toFixed(1)} />
          {/* Bottom sand pile */}
          <polygon points={`33,79 67,79 50,${(79 - botH).toFixed(1)}`} fill="#f59e0b" />
        </g>
      );
    }

    case "scale": {
      const s = stage(lp, 0, 0.55);
      const tip = Math.sin(t * 2) * 11;
      const rad = (tip * Math.PI) / 180;
      const lx = 50 - 30 * Math.cos(rad);
      const ly = 32 - 30 * Math.sin(rad);
      const rx = 50 + 30 * Math.cos(rad);
      const ry = 32 + 30 * Math.sin(rad);
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          <rect x={32} y={81} width={36} height={7} rx={3.5} fill="#d97706" stroke={outline} strokeWidth={2} />
          <line x1={50} y1={24} x2={50} y2={81} stroke="#d97706" strokeWidth={4.5} strokeLinecap="round" />
          <line x1={lx.toFixed(1)} y1={ly.toFixed(1)} x2={rx.toFixed(1)} y2={ry.toFixed(1)} stroke="#f59e0b" strokeWidth={4.5} strokeLinecap="round" />
          <circle cx={50} cy={32} r={5} fill="#fef08a" stroke="#b45309" strokeWidth={2} />
          {/* Left pan */}
          <line x1={lx.toFixed(1)} y1={ly.toFixed(1)} x2={(lx - 10).toFixed(1)} y2={(ly + 24).toFixed(1)} stroke={outline} strokeWidth={1.6} />
          <line x1={lx.toFixed(1)} y1={ly.toFixed(1)} x2={(lx + 10).toFixed(1)} y2={(ly + 24).toFixed(1)} stroke={outline} strokeWidth={1.6} />
          <path d={`M${(lx - 13).toFixed(1)},${(ly + 24).toFixed(1)} Q${lx.toFixed(1)},${(ly + 34).toFixed(1)} ${(lx + 13).toFixed(1)},${(ly + 24).toFixed(1)} Z`} fill="#3b82f6" stroke={outline} strokeWidth={1.8} />
          {/* Right pan */}
          <line x1={rx.toFixed(1)} y1={ry.toFixed(1)} x2={(rx - 10).toFixed(1)} y2={(ry + 24).toFixed(1)} stroke={outline} strokeWidth={1.6} />
          <line x1={rx.toFixed(1)} y1={ry.toFixed(1)} x2={(rx + 10).toFixed(1)} y2={(ry + 24).toFixed(1)} stroke={outline} strokeWidth={1.6} />
          <path d={`M${(rx - 13).toFixed(1)},${(ry + 24).toFixed(1)} Q${rx.toFixed(1)},${(ry + 34).toFixed(1)} ${(rx + 13).toFixed(1)},${(ry + 24).toFixed(1)} Z`} fill="#22c55e" stroke={outline} strokeWidth={1.8} />
        </g>
      );
    }

    case "database": {
      const s = stage(lp, 0, 0.55);
      const activeRow = Math.floor((t * 2.2) % 3);
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          {[66, 48, 30].map((y, idx) => {
            const lit = idx === activeRow;
            return (
              <g key={y}>
                <path d={`M22,${y} L22,${y + 14} A28,9 0 0,0 78,${y + 14} L78,${y} Z`} fill={lit ? "#2563eb" : "#1e3a8a"} stroke="#93c5fd" strokeWidth={2} />
                <ellipse cx={50} cy={y} rx={28} ry={9} fill={lit ? "#60a5fa" : "#3b82f6"} stroke="#bae6fd" strokeWidth={2} />
                <circle cx={67} cy={y + 10} r={2.8} fill={lit ? "#4ade80" : "#94a3b8"} />
              </g>
            );
          })}
        </g>
      );
    }

    case "laptop": {
      const s = stage(lp, 0, 0.55);
      const blink = Math.sin(t * 7) > 0;
      const barW = 20 + Math.sin(t * 2.5) * 10;
      return (
        <g transform={`translate(50 52) scale(${s.toFixed(3)}) translate(-50 -52)`}>
          <rect x={16} y={20} width={68} height={46} rx={6} fill="#0f172a" stroke={outline} strokeWidth={2.5} />
          <rect x={21} y={25} width={58} height={36} rx={3} fill="#1e293b" />
          {/* Live code/data lines */}
          <rect x={26} y={31} width={28} height={4} rx={2} fill="#38bdf8" />
          <rect x={26} y={39} width={barW.toFixed(1)} height={4} rx={2} fill="#4ade80" />
          <rect x={26} y={47} width={38} height={4} rx={2} fill="#c084fc" />
          {blink && <rect x={67} y={46} width={4} height={6} rx={1} fill="#fef08a" />}
          {/* Base deck */}
          <path d="M10,69 L90,69 L84,78 L16,78 Z" fill="#94a3b8" stroke={outline} strokeWidth={2.2} strokeLinejoin="round" />
        </g>
      );
    }

    case "smartphone": {
      const s = stage(lp, 0, 0.55);
      const pop = 1 + 0.14 * Math.max(0, Math.sin(t * 4));
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          <rect x={28} y={12} width={44} height={76} rx={9} fill="#0f172a" stroke={outline} strokeWidth={2.5} />
          <rect x={33} y={20} width={34} height={58} rx={4} fill="#1e3a5f" />
          <rect x={38} y={28} width={24} height={10} rx={3} fill="#38bdf8" opacity={0.85} />
          <rect x={38} y={43} width={18} height={7} rx={3} fill="#34d399" opacity={0.8} />
          <rect x={38} y={54} width={22} height={7} rx={3} fill="#c084fc" opacity={0.8} />
          <circle cx={50} cy={83} r={2.5} fill="#94a3b8" />
          {/* Notification ping */}
          <circle cx={72} cy={18} r={(7 * pop).toFixed(1)} fill="#ef4444" stroke="#ffffff" strokeWidth={1.8} />
        </g>
      );
    }

    case "code": {
      const s = stage(lp, 0, 0.55);
      const blink = Math.sin(t * 7.5) > 0;
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          <rect x={12} y={18} width={76} height={64} rx={10} fill="#0f172a" stroke="#38bdf8" strokeWidth={2.5} />
          <circle cx={23} cy={27} r={3} fill="#ef4444" />
          <circle cx={33} cy={27} r={3} fill="#facc15" />
          <circle cx={43} cy={27} r={3} fill="#22c55e" />
          <line x1={12} y1={35} x2={88} y2={35} stroke="#334155" strokeWidth={1.6} />
          <path d="M32,48 L22,57 L32,66" fill="none" stroke="#38bdf8" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M68,48 L78,57 L68,66" fill="none" stroke="#38bdf8" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
          <line x1={55} y1={45} x2={45} y2={69} stroke="#f59e0b" strokeWidth={4} strokeLinecap="round" />
          {blink && <rect x={58} y={66} width={7} height={3.5} rx={1} fill="#4ade80" />}
        </g>
      );
    }

    case "lock":
    case "lock-open":
    case "key": {
      const s = stage(lp, 0, 0.55);
      const isOpen = actor === "lock-open";
      const glow = 0.55 + 0.45 * Math.sin(t * 3.4);
      if (actor === "key") {
        const wobble = Math.sin(t * 2.5) * 7;
        return (
          <g transform={`translate(50 50) rotate(${(-24 + wobble).toFixed(1)}) scale(${s.toFixed(3)}) translate(-50 -50)`}>
            <circle cx={32} cy={50} r={17} fill="#fbbf24" stroke="#b45309" strokeWidth={2.8} />
            <circle cx={32} cy={50} r={7} fill={dark ? "#111622" : "#faf8f3"} stroke="#b45309" strokeWidth={2} />
            <rect x={47} y={46} width={38} height={8} rx={3} fill="#fbbf24" stroke="#b45309" strokeWidth={2.2} />
            <rect x={67} y={54} width={6} height={11} rx={2} fill="#f59e0b" stroke="#b45309" strokeWidth={1.8} />
            <rect x={77} y={54} width={6} height={8} rx={2} fill="#f59e0b" stroke="#b45309" strokeWidth={1.8} />
          </g>
        );
      }
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          <circle cx={50} cy={56} r={34 * (0.94 + glow * 0.08)} fill={isOpen ? "#22c55e" : "#f59e0b"} opacity={dark ? 0.16 : 0.1} />
          <path
            d={isOpen ? "M34,44 L34,26 A16,16 0 0,1 66,26 L66,32" : "M34,44 L34,28 A16,16 0 0,1 66,28 L66,44"}
            fill="none"
            stroke="#94a3b8"
            strokeWidth={7}
            strokeLinecap="round"
          />
          <rect x={23} y={42} width={54} height={42} rx={9} fill={isOpen ? "#22c55e" : "#f59e0b"} stroke={outline} strokeWidth={2.5} />
          <circle cx={50} cy={59} r={6} fill="#1e293b" />
          <rect x={47.5} y={62} width={5} height={11} rx={2} fill="#1e293b" />
        </g>
      );
    }

    case "network": {
      const s = stage(lp, 0, 0.55);
      const pts: [number, number][] = [[50, 18], [80, 36], [72, 74], [28, 74], [20, 36], [50, 50]];
      const edges: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [0, 5], [2, 5], [4, 5]];
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          {edges.map(([a, b], i) => {
            const u = (t * 1.1 + i * 0.19) % 1;
            const px = pts[a][0] + (pts[b][0] - pts[a][0]) * u;
            const py = pts[a][1] + (pts[b][1] - pts[a][1]) * u;
            return (
              <g key={i}>
                <line x1={pts[a][0]} y1={pts[a][1]} x2={pts[b][0]} y2={pts[b][1]} stroke="#38bdf8" strokeWidth={2.4} opacity={0.55} />
                <circle cx={px.toFixed(1)} cy={py.toFixed(1)} r={3} fill="#fef08a" />
              </g>
            );
          })}
          {pts.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i === 5 ? 9 : 6.5} fill={i === 5 ? "#f59e0b" : "#3b82f6"} stroke="#ffffff" strokeWidth={2} />
          ))}
        </g>
      );
    }

    case "recycle": {
      const s = stage(lp, 0, 0.55);
      const rot = (t * 36) % 360;
      return (
        <g transform={`translate(50 50) rotate(${rot.toFixed(1)}) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          {[0, 120, 240].map((deg) => (
            <g key={deg} transform={`rotate(${deg} 50 50)`}>
              <path d="M36,24 A28,28 0 0,1 71,32" fill="none" stroke="#22c55e" strokeWidth={7} strokeLinecap="round" />
              <polygon points="75,37 62,35 73,23" fill="#16a34a" />
            </g>
          ))}
        </g>
      );
    }

    case "droplet": {
      const s = stage(lp, 0, 0.55);
      const bob = Math.sin(t * 2.8) * 3.5;
      const rip = (t * 0.9) % 1;
      return (
        <g>
          <ellipse cx={50} cy={83} rx={(12 + rip * 26).toFixed(1)} ry={(4 + rip * 7).toFixed(1)} fill="none" stroke="#38bdf8" strokeWidth={2.5 * (1 - rip)} opacity={(1 - rip) * 0.8 * s} />
          <g transform={`translate(50 ${(47 + bob).toFixed(1)}) scale(${s.toFixed(3)}) translate(-50 -47)`}>
            <path d="M50,14 C34,36 24,49 24,60 A26,26 0 0,0 76,60 C76,49 66,36 50,14 Z" fill="#38bdf8" stroke="#0284c7" strokeWidth={2.5} />
            <path d="M36,57 A14,14 0 0,1 45,42" fill="none" stroke="#ffffff" strokeWidth={3.5} strokeLinecap="round" opacity={0.75} />
          </g>
        </g>
      );
    }

    case "snowflake": {
      const s = stage(lp, 0, 0.55);
      const rot = (t * 20) % 360;
      return (
        <g transform={`translate(50 50) rotate(${rot.toFixed(1)}) scale(${s.toFixed(3)}) translate(-50 -50)`} stroke="#38bdf8" strokeLinecap="round">
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <g key={deg} transform={`rotate(${deg} 50 50)`}>
              <line x1={50} y1={50} x2={50} y2={14} strokeWidth={4} />
              <line x1={50} y1={28} x2={41} y2={20} strokeWidth={3} />
              <line x1={50} y1={28} x2={59} y2={20} strokeWidth={3} />
              <line x1={50} y1={39} x2={43} y2={33} strokeWidth={2.5} />
              <line x1={50} y1={39} x2={57} y2={33} strokeWidth={2.5} />
            </g>
          ))}
          <circle cx={50} cy={50} r={6} fill="#e0f2fe" stroke="#0284c7" strokeWidth={2} />
        </g>
      );
    }

    case "wind": {
      const s = stage(lp, 0, 0.55);
      const dashOff = -t * 48;
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`} fill="none" strokeLinecap="round">
          <path d="M12,38 L62,38 C74,38 74,22 62,22 C54,22 52,29 56,33" stroke="#38bdf8" strokeWidth={5} strokeDasharray="18 8" strokeDashoffset={dashOff.toFixed(1)} />
          <path d="M16,54 L76,54 C88,54 88,38 77,38" stroke="#0ea5e9" strokeWidth={5.5} strokeDasharray="24 8" strokeDashoffset={(dashOff * 1.25).toFixed(1)} />
          <path d="M22,70 L66,70 C76,70 76,82 66,82 C59,82 57,76 61,74" stroke="#7dd3fc" strokeWidth={4.5} strokeDasharray="16 8" strokeDashoffset={(dashOff * 0.9).toFixed(1)} />
        </g>
      );
    }

    case "mountain": {
      const s = stage(lp, 0, 0.55);
      const clX = Math.sin(t * 0.9) * 8;
      return (
        <g transform={`translate(50 54) scale(${s.toFixed(3)}) translate(-50 -54)`}>
          <circle cx={72} cy={26} r={11} fill="#facc15" opacity={0.9} />
          <g transform={`translate(${clX.toFixed(1)} 0)`} opacity={0.85}>
            <rect x={16} y={24} width={24} height={9} rx={4.5} fill="#e2e8f0" />
          </g>
          <polygon points="44,82 70,32 92,82" fill="#475569" stroke={outline} strokeWidth={2} strokeLinejoin="round" />
          <polygon points="62,48 70,32 77,48 71,44 66,49" fill="#f8fafc" />
          <polygon points="10,82 42,24 74,82" fill="#64748b" stroke={outline} strokeWidth={2.2} strokeLinejoin="round" />
          <polygon points="31,44 42,24 53,44 46,40 42,46 37,40" fill="#ffffff" />
        </g>
      );
    }

    case "waves": {
      const s = stage(lp, 0, 0.55);
      const sh1 = Math.sin(t * 2.5) * 6;
      const sh2 = Math.cos(t * 2.1) * 6;
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`} fill="none" strokeLinecap="round">
          <path d={`M10,${(34 + sh1 * 0.3).toFixed(1)} Q30,22 50,34 T90,34`} stroke="#7dd3fc" strokeWidth={6} />
          <path d={`M10,${(52 + sh2 * 0.4).toFixed(1)} Q30,40 50,52 T90,52`} stroke="#38bdf8" strokeWidth={7} />
          <path d={`M10,${(70 - sh1 * 0.3).toFixed(1)} Q30,58 50,70 T90,70`} stroke="#0284c7" strokeWidth={8} />
        </g>
      );
    }

    case "flower": {
      const s = stage(lp, 0, 0.55);
      const sway = Math.sin(t * 1.8) * 5;
      return (
        <g transform={`rotate(${sway.toFixed(1)} 50 86) translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          <path d="M50,50 L50,86" stroke="#22c55e" strokeWidth={5} strokeLinecap="round" />
          <path d="M50,72 Q68,66 66,56 Q56,58 50,72 Z" fill="#22c55e" />
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <ellipse key={deg} cx={50} cy={27} rx={9} ry={15} fill="#fb7185" stroke="#e11d48" strokeWidth={1.6} transform={`rotate(${deg} 50 44)`} />
          ))}
          <circle cx={50} cy={44} r={11} fill="#facc15" stroke="#d97706" strokeWidth={2} />
        </g>
      );
    }

    case "plane": {
      const s = stage(lp, 0, 0.55);
      const bob = Math.sin(t * 2.8) * 3.5;
      return (
        <g transform={`translate(0 ${bob.toFixed(1)})`}>
          {/* Streaming contrails */}
          <line x1={8} y1={72} x2={34} y2={58} stroke="#bae6fd" strokeWidth={3.5} strokeDasharray="8 6" strokeDashoffset={(-t * 42).toFixed(1)} strokeLinecap="round" opacity={0.8 * s} />
          <g transform={`translate(52 48) rotate(-28) scale(${s.toFixed(3)}) translate(-52 -48)`}>
            <path d="M18,48 L48,42 L58,18 L66,18 L60,42 L80,44 L86,38 L90,38 L86,48 L90,58 L86,58 L80,52 L60,54 L66,78 L58,78 L48,54 L18,48 Z" fill="#f8fafc" stroke="#2563eb" strokeWidth={2.4} strokeLinejoin="round" />
            <ellipse cx={30} cy={48} rx={5} ry={2.4} fill="#38bdf8" />
          </g>
        </g>
      );
    }

    case "car": {
      const s = stage(lp, 0, 0.55);
      const bump = Math.abs(Math.sin(t * 10)) * 1.4;
      const wheelRot = (t * 260) % 360;
      return (
        <g transform={`translate(50 ${(52 - bump).toFixed(1)}) scale(${s.toFixed(3)}) translate(-50 -52)`}>
          {/* Speed lines */}
          <line x1={6} y1={52} x2={16} y2={52} stroke="#94a3b8" strokeWidth={2.5} strokeLinecap="round" opacity={0.65} />
          <line x1={4} y1={60} x2={14} y2={60} stroke="#94a3b8" strokeWidth={2.5} strokeLinecap="round" opacity={0.45} />
          {/* Car body */}
          <path d="M16,66 L16,52 L28,36 L64,36 L78,50 L86,54 L86,66 Z" fill="#3b82f6" stroke={outline} strokeWidth={2.4} strokeLinejoin="round" />
          <path d="M32,49 L38,40 L60,40 L70,49 Z" fill="#bae6fd" stroke={outline} strokeWidth={1.6} />
          <rect x={80} y={55} width={6} height={5} rx={2} fill="#fef08a" />
          {/* Spinning wheels */}
          {[31, 71].map((wx) => (
            <g key={wx} transform={`translate(${wx} 68) rotate(${wheelRot.toFixed(1)})`}>
              <circle r={10} fill="#1e293b" stroke={outline} strokeWidth={2} />
              <circle r={4.5} fill="#cbd5e1" />
              <line x1={-4} y1={0} x2={4} y2={0} stroke="#475569" strokeWidth={1.6} />
            </g>
          ))}
        </g>
      );
    }

    case "ship": {
      const s = stage(lp, 0, 0.55);
      const rock = Math.sin(t * 2.1) * 5;
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          <g transform={`rotate(${rock.toFixed(1)} 50 66)`}>
            <line x1={48} y1={16} x2={48} y2={64} stroke={outline} strokeWidth={3} strokeLinecap="round" />
            <polygon points="50,18 80,56 50,56" fill="#f8fafc" stroke="#2563eb" strokeWidth={2} strokeLinejoin="round" />
            <polygon points="46,26 24,56 46,56" fill="#38bdf8" stroke="#0284c7" strokeWidth={2} strokeLinejoin="round" />
            <path d="M18,62 L82,62 L72,77 L28,77 Z" fill="#ef4444" stroke={outline} strokeWidth={2.2} strokeLinejoin="round" />
          </g>
          <path d="M10,79 Q30,72 50,79 T90,79" fill="none" stroke="#38bdf8" strokeWidth={5} strokeLinecap="round" />
        </g>
      );
    }

    case "factory": {
      const s = stage(lp, 0, 0.55);
      return (
        <g transform={`translate(50 54) scale(${s.toFixed(3)}) translate(-50 -54)`}>
          {/* Rising animated smoke puffs */}
          {[0, 1, 2].map((i) => {
            const u = (t * 0.75 + i * 0.33) % 1;
            const cx = 74 + u * 12 + Math.sin(u * 4 + i) * 3;
            const cy = 26 - u * 18;
            return <circle key={i} cx={cx.toFixed(1)} cy={cy.toFixed(1)} r={(4 + u * 5).toFixed(1)} fill="#94a3b8" opacity={(1 - u) * 0.7} />;
          })}
          <rect x={68} y={26} width={12} height={36} fill="#64748b" stroke={outline} strokeWidth={2} />
          <path d="M14,84 L14,48 L34,36 L34,48 L54,36 L54,48 L84,48 L84,84 Z" fill="#475569" stroke={outline} strokeWidth={2.4} strokeLinejoin="round" />
          {[24, 42, 60].map((x, i) => (
            <rect key={x} x={x} y={60} width={10} height={12} rx={2} fill="#facc15" opacity={0.65 + 0.35 * Math.sin(t * 3 + i)} />
          ))}
        </g>
      );
    }

    case "landmark":
    case "house": {
      const s = stage(lp, 0, 0.55);
      if (actor === "house") {
        return (
          <g transform={`translate(50 52) scale(${s.toFixed(3)}) translate(-50 -52)`}>
            <polygon points="50,16 14,46 86,46" fill="#ef4444" stroke={outline} strokeWidth={2.4} strokeLinejoin="round" />
            <rect x={22} y={46} width={56} height={38} rx={3} fill="#fef3c7" stroke={outline} strokeWidth={2.4} />
            <rect x={43} y={58} width={14} height={26} rx={2} fill="#b45309" stroke={outline} strokeWidth={1.8} />
            <rect x={28} y={55} width={10} height={10} rx={2} fill="#38bdf8" stroke={outline} strokeWidth={1.6} />
            <rect x={62} y={55} width={10} height={10} rx={2} fill="#38bdf8" stroke={outline} strokeWidth={1.6} />
          </g>
        );
      }
      return (
        <g transform={`translate(50 52) scale(${s.toFixed(3)}) translate(-50 -52)`}>
          <polygon points="50,16 14,36 86,36" fill="#e2e8f0" stroke={outline} strokeWidth={2.4} strokeLinejoin="round" />
          {[24, 40, 56, 72].map((x) => (
            <rect key={x} x={x - 4} y={36} width={8} height={38} fill="#f8fafc" stroke={outline} strokeWidth={2} />
          ))}
          <rect x={14} y={74} width={72} height={9} rx={3} fill="#cbd5e1" stroke={outline} strokeWidth={2.2} />
        </g>
      );
    }

    case "chart": {
      const s = stage(lp, 0, 0.55);
      const pulse = 1 + 0.14 * Math.sin(t * 4.5);
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          <rect x={14} y={16} width={72} height={68} rx={10} fill={dark ? "#1e293b" : "#f8fafc"} stroke={outline} strokeWidth={2.4} />
          <rect x={24} y={58} width={10} height={18} rx={2} fill="#60a5fa" opacity={0.75} />
          <rect x={40} y={46} width={10} height={30} rx={2} fill="#34d399" opacity={0.8} />
          <rect x={56} y={34} width={10} height={42} rx={2} fill="#fbbf24" opacity={0.85} />
          <path d="M22,64 L42,48 L58,52 L76,26" fill="none" stroke="#22c55e" strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={76} cy={26} r={(5 * pulse).toFixed(1)} fill="#22c55e" stroke="#ffffff" strokeWidth={2} />
        </g>
      );
    }

    case "book": {
      const s = stage(lp, 0, 0.55);
      const lift = Math.sin(t * 2.2) * 2.5;
      return (
        <g>
          {[0, 1, 2].map((i) => {
            const u = (t * 0.85 + i * 0.33) % 1;
            const px = 34 + i * 16;
            const py = 34 - u * 22;
            return <circle key={i} cx={px} cy={py.toFixed(1)} r={(3.2 * (1 - u * 0.5)).toFixed(1)} fill="#facc15" opacity={Math.sin(Math.PI * u) * s} />;
          })}
          <g transform={`translate(50 ${(54 + lift).toFixed(1)}) scale(${s.toFixed(3)}) translate(-50 -54)`}>
            <path d="M50,36 Q32,26 14,34 L14,76 Q32,68 50,78 Q68,68 86,76 L86,34 Q68,26 50,36 Z" fill="#f8fafc" stroke="#2563eb" strokeWidth={3} strokeLinejoin="round" />
            <line x1={50} y1={36} x2={50} y2={78} stroke="#2563eb" strokeWidth={2.5} />
            <line x1={22} y1={45} x2={42} y2={48} stroke="#94a3b8" strokeWidth={2.4} strokeLinecap="round" />
            <line x1={22} y1={56} x2={42} y2={59} stroke="#94a3b8" strokeWidth={2.4} strokeLinecap="round" />
            <line x1={58} y1={48} x2={78} y2={45} stroke="#94a3b8" strokeWidth={2.4} strokeLinecap="round" />
            <line x1={58} y1={59} x2={78} y2={56} stroke="#94a3b8" strokeWidth={2.4} strokeLinecap="round" />
          </g>
        </g>
      );
    }

    case "target": {
      const s = stage(lp, 0, 0.55);
      const ringPulse = 1 + 0.08 * Math.sin(t * 4);
      const dartBounce = Math.sin(t * 8) * Math.exp(-((t % 2.4) * 3)) * 3;
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          <circle cx={50} cy={50} r={37} fill="#ef4444" stroke={outline} strokeWidth={2.2} />
          <circle cx={50} cy={50} r={26} fill="#ffffff" />
          <circle cx={50} cy={50} r={15} fill="#ef4444" />
          <circle cx={50} cy={50} r={(6.5 * ringPulse).toFixed(1)} fill="#facc15" />
          {/* Hit dart vibrating in bullseye */}
          <g transform={`rotate(${dartBounce.toFixed(1)} 50 50)`}>
            <line x1={50} y1={50} x2={82} y2={18} stroke={outline} strokeWidth={3.5} strokeLinecap="round" />
            <polygon points="82,18 89,18 82,25" fill="#38bdf8" />
            <polygon points="82,18 82,11 75,18" fill="#38bdf8" />
          </g>
        </g>
      );
    }

    case "trophy": {
      const s = stage(lp, 0, 0.55);
      const glow = 0.5 + 0.5 * Math.sin(t * 3.5);
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          <circle cx={50} cy={42} r={34 * (0.95 + glow * 0.08)} fill="#facc15" opacity={dark ? 0.18 : 0.12} />
          <path d="M28,24 C16,24 16,46 30,48 M72,24 C84,24 84,46 70,48" fill="none" stroke="#d97706" strokeWidth={4.5} strokeLinecap="round" />
          <path d="M28,20 L72,20 L68,48 C66,60 58,64 50,64 C42,64 34,60 32,48 Z" fill="#facc15" stroke="#b45309" strokeWidth={2.4} strokeLinejoin="round" />
          <rect x={45} y={64} width={10} height={13} fill="#d97706" />
          <rect x={32} y={77} width={36} height={9} rx={3} fill="#b45309" stroke={outline} strokeWidth={1.8} />
          <polygon points="50,30 53,38 61,38 55,43 57,51 50,46 43,51 45,43 39,38 47,38" fill="#fef9c3" />
        </g>
      );
    }

    case "user": {
      const s = stage(lp, 0, 0.55);
      const breathe = 1 + 0.03 * Math.sin(t * 2.4);
      return (
        <g transform={`translate(50 54) scale(${(s * breathe).toFixed(3)}) translate(-50 -54)`}>
          <circle cx={50} cy={50} r={40} fill="#3b82f6" opacity={dark ? 0.14 : 0.09} />
          <circle cx={50} cy={32} r={16} fill="#60a5fa" stroke="#1d4ed8" strokeWidth={2.4} />
          <path d="M22,82 C22,60 36,52 50,52 C64,52 78,60 78,82 Z" fill="#2563eb" stroke="#1d4ed8" strokeWidth={2.4} strokeLinejoin="round" />
        </g>
      );
    }

    case "music": {
      const s = stage(lp, 0, 0.55);
      const bounce = Math.abs(Math.sin(t * 4.5)) * 5;
      return (
        <g transform={`translate(50 ${(50 - bounce).toFixed(1)}) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          <path d="M38,68 L38,24 L74,16 L74,58" fill="none" stroke="#8b5cf6" strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M38,34 L74,26" stroke="#a78bfa" strokeWidth={4.5} />
          <ellipse cx={30} cy={68} rx={11} ry={8} fill="#ec4899" stroke={outline} strokeWidth={2} />
          <ellipse cx={66} cy={58} rx={11} ry={8} fill="#8b5cf6" stroke={outline} strokeWidth={2} />
        </g>
      );
    }

    case "apple": {
      const s = stage(lp, 0, 0.55);
      return (
        <g transform={`translate(50 54) scale(${s.toFixed(3)}) translate(-50 -54)`}>
          <path d="M50,30 Q52,18 60,16" fill="none" stroke="#78350f" strokeWidth={4} strokeLinecap="round" />
          <path d="M53,24 Q68,16 70,28 Q60,31 53,24 Z" fill="#22c55e" />
          <path d="M50,33 C36,24 18,34 20,56 C22,74 36,86 50,80 C64,86 78,74 80,56 C82,34 64,24 50,33 Z" fill="#ef4444" stroke="#991b1b" strokeWidth={2.4} />
          <path d="M32,44 Q30,54 35,62" fill="none" stroke="#fecaca" strokeWidth={3.5} strokeLinecap="round" opacity={0.75} />
        </g>
      );
    }

    case "fish": {
      const s = stage(lp, 0, 0.55);
      const wag = Math.sin(t * 7) * 7;
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          {[0, 1].map((i) => {
            const u = (t * 0.95 + i * 0.5) % 1;
            return <circle key={i} cx={(84 + i * 4).toFixed(1)} cy={(44 - u * 28).toFixed(1)} r={3.2} fill="#7dd3fc" opacity={Math.sin(Math.PI * u)} />;
          })}
          <polygon points={`30,50 12,${(34 + wag).toFixed(1)} 12,${(66 + wag).toFixed(1)}`} fill="#fb923c" stroke={outline} strokeWidth={2} strokeLinejoin="round" />
          <path d="M26,50 C36,26 70,26 84,50 C70,74 36,74 26,50 Z" fill="#f97316" stroke={outline} strokeWidth={2.4} />
          <circle cx={68} cy={45} r={4.5} fill="#ffffff" />
          <circle cx={69.5} cy={45} r={2.2} fill="#0f172a" />
        </g>
      );
    }

    case "bird": {
      const s = stage(lp, 0, 0.55);
      const flap = Math.sin(t * 8) * 10;
      return (
        <g transform={`translate(50 52) scale(${s.toFixed(3)}) translate(-50 -52)`}>
          <path d="M20,62 C26,38 50,32 70,40 C78,44 76,62 56,68 C40,72 26,68 20,62 Z" fill="#38bdf8" stroke="#0369a1" strokeWidth={2.4} />
          <path d={`M42,50 Q52,${(24 + flap).toFixed(1)} 62,48`} fill="#0284c7" stroke={outline} strokeWidth={2} />
          <polygon points="74,44 88,48 74,53" fill="#f59e0b" stroke={outline} strokeWidth={1.6} />
          <circle cx={66} cy={45} r={3} fill="#0f172a" />
        </g>
      );
    }

    case "cat": {
      const s = stage(lp, 0, 0.55);
      const blink = t % 4 > 3.82 ? 0.15 : 1;
      return (
        <g transform={`translate(50 52) scale(${s.toFixed(3)}) translate(-50 -52)`}>
          <polygon points="24,42 26,18 44,32" fill="#f59e0b" stroke={outline} strokeWidth={2.2} strokeLinejoin="round" />
          <polygon points="76,42 74,18 56,32" fill="#f59e0b" stroke={outline} strokeWidth={2.2} strokeLinejoin="round" />
          <circle cx={50} cy={54} r={28} fill="#fbbf24" stroke={outline} strokeWidth={2.4} />
          <ellipse cx={39} cy={50} rx={3.5} ry={(4.5 * blink).toFixed(1)} fill="#0f172a" />
          <ellipse cx={61} cy={50} rx={3.5} ry={(4.5 * blink).toFixed(1)} fill="#0f172a" />
          <polygon points="46,58 54,58 50,63" fill="#ec4899" />
          <path d="M44,67 Q50,71 56,67" fill="none" stroke={outline} strokeWidth={2} strokeLinecap="round" />
        </g>
      );
    }

    case "tree": {
      const s = stage(lp, 0, 0.55);
      const sway = Math.sin(t * 1.6) * 2.5;
      return (
        <g transform={`rotate(${sway.toFixed(1)} 50 86) translate(50 52) scale(${s.toFixed(3)}) translate(-50 -52)`}>
          <rect x={44} y={68} width={12} height={18} rx={2} fill="#92400e" stroke={outline} strokeWidth={2} />
          <polygon points="50,14 24,48 76,48" fill="#16a34a" stroke={outline} strokeWidth={2} strokeLinejoin="round" />
          <polygon points="50,30 18,70 82,70" fill="#22c55e" stroke={outline} strokeWidth={2.2} strokeLinejoin="round" />
        </g>
      );
    }

    case "chat": {
      // Glowing speech bubble with live bouncing typing dots & subtle acoustic pulse ring!
      const s = stage(lp, 0, 0.55);
      const waveU = (t * 0.7) % 1;
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          {!still && <circle cx={50} cy={46} r={(32 + waveU * 14).toFixed(1)} fill="none" stroke={color} strokeWidth={2} opacity={0.45 * (1 - waveU)} />}
          <path
            d="M20,46 C20,27 33,18 50,18 C67,18 80,27 80,46 C80,64 67,74 50,74 C44,74 39,73 34,71 L20,80 L25,65 C22,60 20,53 20,46 Z"
            fill={dark ? "#1e293b" : "#eff6ff"}
            stroke={color}
            strokeWidth={3.2}
            strokeLinejoin="round"
          />
          <path d="M31,26 Q50,21 68,26" fill="none" stroke="#ffffff" strokeWidth={2.5} strokeLinecap="round" opacity={dark ? 0.25 : 0.65} />
          {[36, 50, 64].map((dx, i) => {
            const hop = still ? 0 : Math.sin(t * 5.2 - i * 0.9) * 4.2;
            return <circle key={i} cx={dx} cy={(47 + hop).toFixed(1)} r={4.8} fill={i === 1 ? "#f59e0b" : color} />;
          })}
        </g>
      );
    }

    case "megaphone": {
      // Bold acoustic speaker/megaphone launching continuous sound wave arcs!
      const s = stage(lp, 0, 0.55);
      const kick = still ? 1 : 1 + 0.04 * Math.sin(t * 8);
      return (
        <g transform={`translate(46 50) scale(${(s * kick).toFixed(3)}) translate(-46 -50)`}>
          {[0, 0.33, 0.66].map((off, i) => {
            const u = still ? (i + 1) * 0.28 : (t * 0.9 + off) % 1;
            const r = 10 + u * 24;
            return (
              <path
                key={i}
                d={`M${(64 + r * 0.5).toFixed(1)},${(50 - r * 0.85).toFixed(1)} A${r.toFixed(1)},${r.toFixed(1)} 0 0 1 ${(64 + r * 0.5).toFixed(1)},${(50 + r * 0.85).toFixed(1)}`}
                fill="none"
                stroke="#f59e0b"
                strokeWidth={3}
                strokeLinecap="round"
                opacity={0.9 * (1 - u)}
              />
            );
          })}
          <path d="M26,56 L30,74 L39,72 L36,56 Z" fill="#64748b" stroke={outline} strokeWidth={2} strokeLinejoin="round" />
          <polygon points="20,42 36,42 62,24 62,72 36,56 20,56" fill={color} stroke={outline} strokeWidth={2.4} strokeLinejoin="round" />
          <ellipse cx={62} cy={48} rx={5.5} ry={24} fill="#fef08a" stroke={outline} strokeWidth={2} />
        </g>
      );
    }

    case "compass": {
      // Brass compass rose with actively oscillating north-seeking needle!
      const s = stage(lp, 0, 0.55);
      const wobble = still ? -18 : Math.sin(t * 2.1) * 26 + Math.sin(t * 4.8) * 6;
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          <circle cx={50} cy={50} r={36} fill="#f59e0b" opacity={0.18} />
          <circle cx={50} cy={50} r={31} fill={dark ? "#1e293b" : "#fffbeb"} stroke="#d97706" strokeWidth={3.5} />
          <circle cx={50} cy={50} r={25} fill="none" stroke="#d97706" strokeWidth={1.2} strokeDasharray="3 5" opacity={0.6} />
          <g transform={`rotate(${wobble.toFixed(1)} 50 50)`}>
            <polygon points="50,24 56,50 44,50" fill="#ef4444" stroke={outline} strokeWidth={1.5} strokeLinejoin="round" />
            <polygon points="50,76 56,50 44,50" fill="#3b82f6" stroke={outline} strokeWidth={1.5} strokeLinejoin="round" />
          </g>
          <circle cx={50} cy={50} r={5} fill="#fef08a" stroke={outline} strokeWidth={1.8} />
        </g>
      );
    }

    case "search": {
      // Magnifying glass gently sweeping over shimmering discovery motes!
      const s = stage(lp, 0, 0.55);
      const sweepX = still ? 0 : Math.sin(t * 1.9) * 4;
      const sweepY = still ? 0 : Math.cos(t * 1.9) * 3;
      return (
        <g transform={`translate(${(50 + sweepX).toFixed(1)} ${(50 + sweepY).toFixed(1)}) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          <line x1={61} y1={61} x2={82} y2={82} stroke="#475569" strokeWidth={9} strokeLinecap="round" />
          <line x1={61} y1={61} x2={82} y2={82} stroke="#94a3b8" strokeWidth={3} strokeLinecap="round" />
          <circle cx={44} cy={44} r={24} fill={dark ? "#0ea5e9" : "#bae6fd"} fillOpacity={0.28} stroke={color} strokeWidth={4.5} />
          <path d="M32,34 A15,15 0 0 1 48,28" fill="none" stroke="#ffffff" strokeWidth={3.2} strokeLinecap="round" opacity={0.85} />
          <circle cx={44} cy={44} r={4 + Math.sin(t * 4) * 1.2} fill="#f59e0b" opacity={0.85} />
        </g>
      );
    }

    case "document": {
      // Crisp floating document/letter with animated typing lines & golden spark!
      const s = stage(lp, 0, 0.55);
      const scanU = still ? 0.6 : (t * 0.55) % 1;
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          <rect x={24} y={18} width={52} height={64} rx={8} fill={dark ? "#1e293b" : "#ffffff"} stroke={color} strokeWidth={3} />
          <polygon points="58,18 76,36 58,36" fill={color} opacity={0.28} />
          {[36, 48, 60, 70].map((ly, i) => {
            const w = i === 3 ? 22 : 34;
            const active = Math.abs(scanU * 4 - i) < 0.7;
            return <line key={i} x1={33} y1={ly} x2={33 + w} y2={ly} stroke={active ? "#f59e0b" : color} strokeWidth={3.5} strokeLinecap="round" opacity={active ? 1 : 0.45} />;
          })}
        </g>
      );
    }

    case "camera": {
      // Cinema camera with twin spinning film reels & glowing shutter lens!
      const s = stage(lp, 0, 0.55);
      const rot = still ? 0 : (t * 95) % 360;
      return (
        <g transform={`translate(50 54) scale(${s.toFixed(3)}) translate(-50 -54)`}>
          <g transform={`rotate(${rot.toFixed(0)} 36 28)`}>
            <circle cx={36} cy={28} r={12} fill="#334155" stroke={color} strokeWidth={2.5} />
            <circle cx={36} cy={22} r={2.5} fill="#e2e8f0" />
            <circle cx={36} cy={34} r={2.5} fill="#e2e8f0" />
          </g>
          <g transform={`rotate(${(-rot).toFixed(0)} 60 28)`}>
            <circle cx={60} cy={28} r={12} fill="#334155" stroke={color} strokeWidth={2.5} />
            <circle cx={54} cy={28} r={2.5} fill="#e2e8f0" />
            <circle cx={66} cy={28} r={2.5} fill="#e2e8f0" />
          </g>
          <rect x={22} y={40} width={48} height={34} rx={8} fill={color} stroke={outline} strokeWidth={2.4} />
          <polygon points="70,49 86,41 86,73 70,65" fill="#475569" stroke={outline} strokeWidth={2.2} strokeLinejoin="round" />
          <circle cx={46} cy={57} r={9} fill="#0ea5e9" stroke="#ffffff" strokeWidth={2.2} />
          <circle cx={32} cy={48} r={3} fill="#ef4444" opacity={0.5 + 0.5 * Math.sin(t * 5)} />
        </g>
      );
    }

    case "market": {
      // Vibrant economy shopping cart with hopping golden coin & spinning wheels!
      const s = stage(lp, 0, 0.55);
      const coinY = still ? 28 : 26 + Math.abs(Math.sin(t * 3.4)) * 12;
      return (
        <g transform={`translate(50 52) scale(${s.toFixed(3)}) translate(-50 -52)`}>
          <circle cx={54} cy={coinY.toFixed(1)} r={10} fill="#fbbf24" stroke="#b45309" strokeWidth={2.2} />
          <text x={54} y={(coinY + 4).toFixed(1)} fontSize={12} fontWeight={800} fill="#78350f" textAnchor="middle">$</text>
          <path d="M16,32 L26,32 L34,64 L74,64 L82,38 L30,38" fill={dark ? "#1e293b" : "#eff6ff"} stroke={color} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={40} cy={75} r={6} fill="#334155" stroke="#ffffff" strokeWidth={1.8} />
          <circle cx={68} cy={75} r={6} fill="#334155" stroke="#ffffff" strokeWidth={1.8} />
        </g>
      );
    }

    case "bell": {
      // Ringing alert bell swinging smoothly with acoustic motion arcs!
      const s = stage(lp, 0, 0.55);
      const swing = still ? 0 : Math.sin(t * 6.5) * 14;
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          <g transform={`rotate(${swing.toFixed(1)} 50 20)`}>
            <path d="M50,20 C35,20 26,32 26,52 L20,66 L80,66 L74,52 C74,32 65,20 50,20 Z" fill="#f59e0b" stroke={outline} strokeWidth={2.5} strokeLinejoin="round" />
            <circle cx={50} cy={74} r={7} fill="#d97706" stroke={outline} strokeWidth={2} />
          </g>
          {!still && (
            <>
              <path d="M18,32 Q12,44 18,54" fill="none" stroke="#f59e0b" strokeWidth={2.5} strokeLinecap="round" opacity={0.7} />
              <path d="M82,32 Q88,44 82,54" fill="none" stroke="#f59e0b" strokeWidth={2.5} strokeLinecap="round" opacity={0.7} />
            </>
          )}
        </g>
      );
    }

    case "layers": {
      // 3D isometric stacked floating tiles gently levitating!
      const s = stage(lp, 0, 0.55);
      const cols = ["#22c55e", "#3b82f6", "#a855f7"];
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          {[0, 1, 2].map((i) => {
            const y = 66 - i * 16 + (still ? 0 : Math.sin(t * 2.6 - i * 0.9) * 2.5);
            return (
              <polygon
                key={i}
                points={`50,${(y - 12).toFixed(1)} 82,${y.toFixed(1)} 50,${(y + 12).toFixed(1)} 18,${y.toFixed(1)}`}
                fill={cols[i]}
                fillOpacity={0.85}
                stroke="#ffffff"
                strokeWidth={2}
                strokeLinejoin="round"
              />
            );
          })}
        </g>
      );
    }

    case "wrench": {
      // Engineering wrench gently ratcheting around a hexagonal nut!
      const s = stage(lp, 0, 0.55);
      const turn = still ? 0 : Math.sin(t * 3.2) * 16;
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          <g transform={`rotate(${turn.toFixed(1)} 50 50)`}>
            <path d="M36,36 L74,74 C78,78 72,84 68,80 L30,42 C22,42 16,35 18,26 L26,34 L34,26 L26,18 C35,16 42,22 36,36 Z" fill="#64748b" stroke={outline} strokeWidth={2.4} strokeLinejoin="round" />
            <circle cx={69} cy={75} r={3} fill="#e2e8f0" />
          </g>
          <circle cx={28} cy={28} r={5} fill="#f59e0b" opacity={0.85} />
        </g>
      );
    }

    case "math": {
      // Glowing 3Blue1Brown Infinity ribbon with radiant bead racing continuously around the figure-8!
      const s = stage(lp, 0, 0.55);
      const ang = still ? 0.6 : t * 2.4;
      const denom = 1 + Math.sin(ang) * Math.sin(ang);
      const bx = 50 + (32 * Math.cos(ang)) / denom;
      const by = 50 + (26 * Math.sin(ang) * Math.cos(ang)) / denom;
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          <path d="M50,50 C36,24 14,32 14,50 C14,68 36,76 50,50 C64,24 86,32 86,50 C86,68 64,76 50,50 Z" fill="none" stroke={color} strokeWidth={7} opacity={0.22} />
          <path d="M50,50 C36,24 14,32 14,50 C14,68 36,76 50,50 C64,24 86,32 86,50 C86,68 64,76 50,50 Z" fill="none" stroke={color} strokeWidth={4} strokeLinecap="round" />
          <circle cx={bx.toFixed(1)} cy={by.toFixed(1)} r={7} fill="#fde047" stroke="#f59e0b" strokeWidth={2} />
        </g>
      );
    }

    case "cube": {
      // 3D Isometric floating cube / package with glowing lid!
      const s = stage(lp, 0, 0.55);
      const bob = still ? 0 : Math.sin(t * 2.4) * 3.5;
      return (
        <g transform={`translate(50 ${(50 + bob).toFixed(1)}) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          <polygon points="50,18 82,34 50,50 18,34" fill="#fbbf24" stroke={outline} strokeWidth={2.2} strokeLinejoin="round" />
          <polygon points="18,34 50,50 50,82 18,66" fill="#d97706" stroke={outline} strokeWidth={2.2} strokeLinejoin="round" />
          <polygon points="82,34 50,50 50,82 82,66" fill="#f59e0b" stroke={outline} strokeWidth={2.2} strokeLinejoin="round" />
        </g>
      );
    }

    case "question": {
      // Glowing curiosity orb with orbiting spark dots!
      const s = stage(lp, 0, 0.55);
      const pulse = still ? 1 : 1 + 0.05 * Math.sin(t * 3.5);
      return (
        <g transform={`translate(50 50) scale(${(s * pulse).toFixed(3)}) translate(-50 -50)`}>
          <circle cx={50} cy={50} r={34} fill={color} opacity={0.18} />
          <circle cx={50} cy={50} r={27} fill={color} stroke="#ffffff" strokeWidth={2.4} />
          <text x={50} y={63} fontSize={40} fontWeight={800} fill="#ffffff" textAnchor="middle">?</text>
          {!still && (
            <circle cx={(50 + 36 * Math.cos(t * 2.2)).toFixed(1)} cy={(50 + 36 * Math.sin(t * 2.2)).toFixed(1)} r={4.5} fill="#fde047" />
          )}
        </g>
      );
    }

    case "fuel": {
      // Warm steaming cup / metabolic energy vessel with rising animated steam wisps!
      const s = stage(lp, 0, 0.55);
      return (
        <g transform={`translate(50 54) scale(${s.toFixed(3)}) translate(-50 -54)`}>
          {[38, 50, 62].map((sx, i) => {
            const u = still ? 0.5 : (t * 0.7 + i * 0.33) % 1;
            const sy = 36 - u * 18;
            return <circle key={i} cx={(sx + Math.sin(u * 6 + i) * 3).toFixed(1)} cy={sy.toFixed(1)} r={(3 + u * 3).toFixed(1)} fill="#cbd5e1" opacity={0.75 * (1 - u)} />;
          })}
          <path d="M24,42 H70 V68 C70,76 62,80 47,80 C32,80 24,76 24,68 Z" fill="#f97316" stroke={outline} strokeWidth={2.5} strokeLinejoin="round" />
          <path d="M70,48 C82,48 82,66 70,66" fill="none" stroke={outline} strokeWidth={3.5} strokeLinecap="round" />
          <ellipse cx={47} cy={42} rx={23} ry={6} fill="#fed7aa" stroke={outline} strokeWidth={2} />
        </g>
      );
    }

    case "stethoscope": {
      // Medical stethoscope with glowing heartbeat pulse!
      const s = stage(lp, 0, 0.55);
      const beat = still ? 1 : 1 + 0.14 * Math.max(0, Math.sin(t * 5.2));
      return (
        <g transform={`translate(50 50) scale(${s.toFixed(3)}) translate(-50 -50)`}>
          <path d="M28,22 V44 C28,58 52,58 52,44 V22" fill="none" stroke={color} strokeWidth={4.5} strokeLinecap="round" />
          <path d="M40,56 V68 C40,78 72,78 72,64 V54" fill="none" stroke={color} strokeWidth={4.5} strokeLinecap="round" />
          <circle cx={72} cy={50} r={(9 * beat).toFixed(1)} fill="#ef4444" stroke="#ffffff" strokeWidth={2.2} />
        </g>
      );
    }

    default:
      return fade(lp, 0, 1) > 0 ? null : null;
  }
}
