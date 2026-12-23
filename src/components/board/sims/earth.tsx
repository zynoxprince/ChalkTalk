"use client";

import { clamp01, smooth } from "@/lib/board/anim";
import { pointAlong } from "@/lib/board/path";
import { mulberry32 } from "@/lib/board/random";
import { Arrow, keyed, Label, lerp, line, mix, n, through, type Pt, type Sim } from "./kit";

const SUN = "#fbbf24";

function Cloud({ x, y, size, color, edge, opacity = 1 }: { x: number; y: number; size: number; color: string; edge: string; opacity?: number }) {
  return (
    <path
      d="M-52 22Q-74 20 -72 0Q-70 -18 -50 -18Q-44 -42 -18 -40Q-2 -58 22 -44Q46 -46 50 -22Q74 -20 72 2Q70 22 50 22Z"
      transform={`translate(${n(x)} ${n(y)}) scale(${Math.round(size * 100) / 100})`}
      fill={color}
      stroke={edge}
      strokeWidth={3}
      strokeLinejoin="round"
      opacity={n(opacity)}
    />
  );
}

/** The sun lifts water from the sea; it comes back as rain and rivers. One drop is marked, to follow round. */
export const waterCycle: Sim = (s) => {
  const { W, H, c, t } = s;
  const sunny = s.scrub ?? 0.55;
  const sea = 372;
  const shore = W * 0.45;
  const peak: Pt = [W * 0.8, 150];
  // The ground: from the shore over soft hills up to sharp mountains, and out of view.
  const hills: Pt[] = through([[shore - 64, H], [shore - 34, sea + 26], [shore + 26, sea - 12], [W * 0.57, 336], [W * 0.64, 296], [W * 0.7, 232]]);
  const rocks: Pt[] = [[W * 0.7, 232], [W * 0.745, 196], peak, [W * 0.835, 196], [W * 0.87, 224], [W * 0.92, 168], [W * 0.965, 206], [W - 10, 232]];
  const ground: Pt[] = [...hills, ...rocks.slice(1)];
  const groundAt = (x: number) => {
    const i = Math.min(ground.length - 1, Math.max(1, ground.findIndex(([gx]) => gx > x)));
    const [a, b] = [ground[i - 1], ground[i]];
    return lerp(a[1], b[1], clamp01((x - a[0]) / (b[0] - a[0])));
  };
  const river = through([[W * 0.782, 200], [W * 0.752, 238], [W * 0.762, 276], [W * 0.7, 312], [W * 0.63, 332], [W * 0.56, 358], [shore + 24, sea + 2], [shore - 26, sea + 16]], 6);
  const wave = (lift: number, shift: number) => `M12 ${sea + lift}` + Array.from({ length: 13 }, (_, i) => `L${n(12 + ((shore - 6) * i) / 12)} ${n(sea + lift + Math.sin(i * 1.3 + t * 1.6 + shift) * 4)}`).join("");

  // Clouds form over the sea, drift to the mountains and rain themselves out.
  const life = 15;
  const clouds = [0, 1, 2].map((i) => {
    const u = s.still ? [0.12, 0.45, 0.82][i] : (t / life + i / 3 + 0.12) % 1;
    const grown = smooth(u / 0.26) * (1 - smooth((u - 0.9) / 0.1));
    const x = lerp(W * 0.2, W * 0.86, smooth(clamp01((u - 0.1) / 0.72)));
    return { u, x, y: 96 - 14 * Math.sin(u * Math.PI) + (i % 2) * 10, size: grown * (0.62 + sunny * 0.62), wet: smooth((u - 0.5) / 0.14), rain: smooth((u - 0.64) / 0.05) * (1 - smooth((u - 0.88) / 0.05)) };
  });

  // The marked drop: up from the sea, into a cloud, over the hills, down as rain and home by river.
  const trip = s.still ? 0.2 : (t / life + 0.03) % 1;
  let drop: Pt;
  const rainX = W * 0.775;
  const sky = 100;
  if (trip < 0.2) drop = [W * 0.2 + Math.sin(trip * 60) * 9, lerp(sea - 2, sky, smooth(trip / 0.2))];
  else if (trip < 0.58) drop = [lerp(W * 0.2, rainX, smooth((trip - 0.2) / 0.38)), sky - 12 * Math.sin(((trip - 0.2) / 0.38) * Math.PI)];
  else if (trip < 0.66) drop = [rainX, lerp(sky, river[0][1], ((trip - 0.58) / 0.08) ** 1.6)];
  else if (trip < 0.93) {
    drop = pointAlong(river, smooth((trip - 0.66) / 0.27));
  } else drop = [lerp(river[river.length - 1][0], W * 0.2, smooth((trip - 0.93) / 0.07)), sea + 14];
  const stage = trip < 0.2 ? 0 : trip < 0.58 ? 1 : trip < 0.66 ? 2 : 3;
  const says = [
    ["Evaporation", "the sun turns water to vapour", c.orange],
    ["Condensation", "it cools into tiny drops: clouds", c.purple],
    ["Rain and snow", "the drops grow heavy and fall", c.blue],
    ["Rivers run back", "and it all begins again", c.green],
  ] as const;
  const wetness = clamp01(clouds.reduce((sum, k) => sum + k.rain, 0) * 0.5 + 0.35) * (0.5 + sunny);
  return (
    <>
      <clipPath id={s.id("scene")}>
        <rect x={10} y={10} width={W - 20} height={H - 20} rx={14} />
      </clipPath>
      <g clipPath={`url(#${s.id("scene")})`}>
        <rect x={10} y={10} width={W - 20} height={H - 20} fill={c.blue} opacity={s.dark ? 0.1 : 0.07} />
        {/* sun */}
        <circle cx={74} cy={76} r={n(52 + sunny * 26)} fill={SUN} opacity={0.18} />
        <circle cx={74} cy={76} r={34} fill={SUN} stroke="#f59e0b" strokeWidth={2.5} />
        {[0, 1, 2, 3].map((i) => {
          const a = 0.62 + i * 0.24;
          const u = (t * 0.5 + i * 0.27) % 1;
          return <line key={i} x1={n(74 + 50 * Math.cos(a))} y1={n(76 + 50 * Math.sin(a))} x2={n(74 + 210 * Math.cos(a))} y2={n(76 + 210 * Math.sin(a))} stroke="#f59e0b" strokeWidth={3.4} strokeLinecap="round" strokeDasharray="16 18" strokeDashoffset={n(-u * 34 * 3)} opacity={n(0.25 + sunny * 0.6)} />;
        })}
        {/* sea */}
        <path d={`${wave(0, 0)}L${n(shore + 10)} ${H}H12Z`} fill={s.dark ? "#1d4ed8" : "#60a5fa"} />
        <path d={wave(22, 2)} fill="none" stroke="#dbeafe" strokeWidth={3} strokeLinecap="round" opacity={0.5} />
        <path d={wave(46, 4)} fill="none" stroke="#dbeafe" strokeWidth={3} strokeLinecap="round" opacity={0.3} />
        {/* land */}
        <path d={`${line(ground)}V${H}Z`} fill={s.dark ? "#1f5138" : "#b3e5c0"} stroke={c.green} strokeWidth={3} strokeLinejoin="round" />
        <path d={`${line(rocks)}V262Q${n(W * 0.86)} 238 ${n(W * 0.78)} 262Q${n(W * 0.73)} 272 ${n(W * 0.7)} 232Z`} fill={s.dark ? "#475569" : "#cbd5e1"} />
        <path d={`M${n(W * 0.77)} 176L${n(peak[0])} ${peak[1]}L${n(W * 0.822)} 180L${n(W * 0.81)} 174L${n(W * 0.8)} 184L${n(W * 0.787)} 172ZM${n(W * 0.905)} 180L${n(W * 0.92)} 168L${n(W * 0.938)} 184L${n(W * 0.922)} 180Z`} fill="#fff" />
        {/* river */}
        <path d={line(river)} fill="none" stroke={s.dark ? "#1d4ed8" : "#60a5fa"} strokeWidth={n(9 + wetness * 6)} strokeLinecap="round" strokeLinejoin="round" />
        <path d={line(river)} fill="none" stroke="#dbeafe" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="10 20" strokeDashoffset={n(-t * 46)} opacity={0.85} />
        {[[0.6, 304], [0.66, 268], [0.53, 336]].map(([k, y]) => (
          <path key={k} d={`M${n(W * k)} ${y - 4}v-14M${n(W * k - 12)} ${y - 14}L${n(W * k)} ${y - 46}L${n(W * k + 12)} ${y - 14}Z`} fill={s.dark ? "#22c55e" : "#16a34a"} stroke={s.dark ? "#14532d" : "#166534"} strokeWidth={2.4} strokeLinejoin="round" />
        ))}
        {/* vapour */}
        {Array.from({ length: 16 }, (_, i) => {
          const rnd = mulberry32(i * 41 + 3);
          const u = s.still ? rnd() : (t * (0.16 + rnd() * 0.08) + rnd()) % 1;
          if (i > 4 + sunny * 12) return null;
          return <circle key={i} cx={n(56 + rnd() * (shore - 120) + Math.sin(u * 9 + i) * 12)} cy={n(lerp(sea - 6, 128, u))} r={n(4 + 3 * u)} fill={s.dark ? "#93c5fd" : "#3b82f6"} opacity={n(0.7 * Math.sin(Math.PI * u))} />;
        })}
        {/* rain, then the clouds it falls from */}
        {clouds.map((k, i) =>
          k.rain > 0.02
            ? Array.from({ length: 13 }, (_, j) => {
                const x = k.x + (j / 12 - 0.5) * 118 * k.size;
                const foot = groundAt(x);
                const u = (t * 1.5 + ((j * 7) % 13) / 13) % 1;
                const y = lerp(k.y + 26, foot, u);
                return <line key={`${i}${j}`} x1={n(x)} y1={n(y - 15)} x2={n(x - 3)} y2={n(Math.min(foot, y))} stroke={c.blue} strokeWidth={3.4} strokeLinecap="round" opacity={n(k.rain * 0.9)} />;
              })
            : null,
        )}
        {clouds.map((k, i) => k.size > 0.05 && <Cloud key={i} x={k.x} y={k.y} size={k.size} color={mix(s.dark ? "#e2e8f0" : "#ffffff", s.dark ? "#64748b" : "#94a3b8", k.wet)} edge={s.dark ? "#94a3b8" : "#64748b"} />)}
        {/* the drop to follow */}
        <g transform={`translate(${n(drop[0])} ${n(drop[1])})`}>
          <circle r={n(17 + 2 * Math.sin(t * 5))} fill={c.accent} opacity={0.25} />
          <path d="M0 -14Q10 -1 10 4A10 10 0 0 1 -10 4Q-10 -1 0 -14Z" fill={c.accent} stroke="#fff" strokeWidth={2.4} strokeLinejoin="round" />
        </g>
      </g>
      <circle cx={n(W * 0.53)} cy={H - 56} r={19} fill={says[stage][2]} />
      <Label x={W * 0.53} y={H - 47} size={27} color="#fff" anchor="middle">
        {stage + 1}
      </Label>
      <Label x={W * 0.53 + 30} y={H - 46} size={33} color={c.ink}>
        {says[stage][0]}
      </Label>
      <Label x={W * 0.53 - 18} y={H - 18} size={25} color={c.ink} opacity={0.85}>
        {says[stage][1]}
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

/** How hot it ends up: about 3 °C for every doubling of carbon dioxide since 1750. */
const warming = (ppm: number) => 3 * Math.log2(ppm / 280);
/** Carbon dioxide building up and being taken out again: [seconds, 0..1]. */
const BUILDUP: [number, number][] = [[0, 0.06], [2.5, 0.06], [9, 0.95], [13.5, 0.95], [16.5, 0.06]];
const HEAT = "M-24 0" + Array.from({ length: 24 }, (_, i) => `L${n(-24 + (i + 1) * 2)} ${n(Math.sin(((i + 1) / 24) * Math.PI * 5) * 7)}`).join("");

/** Sunlight comes straight in, but the heat the ground sends back is caught by carbon dioxide and sent out again in all directions, half of it down. */
export const greenhouse: Sim = (s) => {
  const { W, H, c, t } = s;
  const level = s.scrub ?? (s.still ? 0.7 : keyed(BUILDUP, t));
  const ppm = Math.round((280 + level * 280) / 5) * 5;
  const warm = warming(ppm);
  const [right, ground, air] = [W - 128, 356, 128];
  const molecules = Array.from({ length: 16 }, (_, i) => {
    const rnd = mulberry32(i * 131 + 9);
    return { x: 150 + ((i * 7) % 16) * ((right - 190) / 15) + rnd() * 10, y: air + 14 + rnd() * 92, on: clamp01((level * 15 + 2 - i) * 1.4) };
  });
  // Heat on its way up. Each ray meets a molecule, or slips through between them.
  const rays = Array.from({ length: 9 }, (_, i) => {
    const period = 3.4;
    const clock = (s.still ? 1.9 : t) / period + i / 9;
    const round = Math.floor(clock);
    const u = clock - round;
    const rnd = mulberry32(round * 97 + i * 13 + 1);
    const luck = rnd();
    const target = molecules[Math.floor(rnd() * molecules.length)];
    const hit = target.on > 0.9 && luck < 0.16 + level * 0.7;
    const x = hit ? target.x : 170 + rnd() * (right - 210);
    const start: Pt = [x + (rnd() - 0.5) * 60, ground - 4];
    if (!hit) {
      const end: Pt = [x + (rnd() - 0.5) * 50, 14];
      return { hit, from: start, to: end, u, flash: null };
    }
    const at: Pt = [target.x, target.y];
    // It's sent out again in some direction: as often down as up.
    const down = rnd() < 0.5 + level * 0.15;
    const out: Pt = down ? [at[0] + (rnd() - 0.5) * 170, ground - 4] : [at[0] + (rnd() - 0.5) * 150, 14];
    return u < 0.44 ? { hit, from: start, to: at, u: u / 0.44, flash: null } : u < 0.54 ? { hit, from: at, to: at, u: 0, flash: at } : { hit, from: at, to: out, u: (u - 0.54) / 0.46, flash: null };
  });
  const tone = warm > 2 ? c.red : warm > 0.8 ? c.orange : c.green;
  const [tx, bulb] = [W - 68, 316];
  const mercury = lerp(26, 188, warm / 3.2);
  return (
    <>
      <linearGradient id={s.id("sky")} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#0b1530" />
        <stop offset="0.3" stopColor="#1e3a6e" />
        <stop offset="1" stopColor={mix("#7cc4f5", "#fdba74", level * 0.75)} />
      </linearGradient>
      <linearGradient id={s.id("haze")} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0.35" stopColor={mix("#93c5fd", "#fb923c", level)} />
        <stop offset="1" stopColor={mix("#93c5fd", "#fb923c", level)} stopOpacity={0} />
      </linearGradient>
      <clipPath id={s.id("scene")}>
        <rect x={12} y={12} width={n(right - 12)} height={H - 24} rx={14} />
      </clipPath>
      <g clipPath={`url(#${s.id("scene")})`}>
        <rect x={12} y={12} width={n(right - 12)} height={H - 24} fill={`url(#${s.id("sky")})`} />
        {Array.from({ length: 12 }, (_, i) => {
          const rnd = mulberry32(i * 57 + 2);
          return <circle key={i} cx={n(130 + rnd() * (right - 150))} cy={n(22 + rnd() * 70)} r={1.8} fill="#fff" opacity={n(0.4 + 0.4 * Math.sin(t * 2 + i))} />;
        })}
        <rect x={12} y={air} width={n(right - 12)} height={190} fill={`url(#${s.id("haze")})`} opacity={n(0.15 + level * 0.3)} />
        <path d={`M12 ${air}H${n(right)}`} stroke="#dbeafe" strokeWidth={2} strokeDasharray="7 9" opacity={0.6} />
        {/* ground */}
        <path d={`M0 ${ground}Q${n(right / 2)} ${ground - 18} ${n(right + 10)} ${ground}V${H}H0Z`} fill={mix("#22a35a", "#c2612c", level * 0.7)} />
        <path d={`M0 ${ground}Q${n(right / 2)} ${ground - 18} ${n(right + 10)} ${ground}`} fill="none" stroke={mix("#86efac", "#fdba74", level)} strokeWidth={5} />
        {[0.34, 0.42, 0.85].map((k, i) => {
          const x = right * k;
          return <path key={k} d={`M${n(x)} ${ground - 8}v-16M${n(x - 13)} ${ground - 22}L${n(x)} ${ground - 58 + i * 5}L${n(x + 13)} ${ground - 22}Z`} fill={mix("#15803d", "#a16207", level * 0.8)} stroke={mix("#14532d", "#713f12", level)} strokeWidth={2.6} strokeLinejoin="round" />;
        })}
        <g transform={`translate(${n(right * 0.64)} ${ground - 10})`}>
          <path d="M-24 0V-26L0 -46L24 -26V0Z" fill="#f8fafc" stroke="#334155" strokeWidth={2.6} strokeLinejoin="round" />
          <path d="M-31 -21L0 -48L31 -21" fill="none" stroke="#dc2626" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
          <rect x={-7} y={-17} width={14} height={17} fill="#94a3b8" />
        </g>
        {/* sunlight, straight through */}
        <circle cx={62} cy={64} r={n(58 + 3 * Math.sin(t * 2))} fill={SUN} opacity={0.25} />
        <circle cx={62} cy={64} r={36} fill={SUN} stroke="#f59e0b" strokeWidth={2.5} />
        {[0, 1, 2, 3].map((i) => {
          const from: Pt = [100 + i * 5, 84 + (3 - i) * 14];
          const to: Pt = [right * (0.13 + i * 0.17), ground - 2 - i * 2];
          return <line key={i} x1={from[0]} y1={from[1]} x2={n(to[0])} y2={to[1]} stroke="#fde047" strokeWidth={5} strokeLinecap="round" strokeDasharray="22 26" strokeDashoffset={n(-t * 150 - i * 17)} opacity={0.9} />;
        })}
        {/* carbon dioxide */}
        {molecules.map((m, i) => {
          if (m.on < 0.02) return null;
          const struck = rays.some((r) => r.flash && r.flash[0] === m.x);
          const shake = struck ? Math.sin(t * 40) * 3 : 0;
          return (
            <g key={i} transform={`translate(${n(m.x)} ${n(m.y + shake)}) rotate(${n((i * 47) % 180 + Math.sin(t * 0.7 + i) * 12)})`} opacity={n(m.on)}>
              {struck && <circle r={22} fill="#fde047" opacity={0.5} />}
              <path d="M-13 0H13" stroke="#e2e8f0" strokeWidth={3} />
              <circle cx={-13} r={7} fill="#ef4444" stroke="#fff" strokeWidth={1.5} />
              <circle cx={13} r={7} fill="#ef4444" stroke="#fff" strokeWidth={1.5} />
              <circle r={8} fill="#334155" stroke="#fff" strokeWidth={1.5} />
            </g>
          );
        })}
        {/* heat */}
        {rays.map((r, i) => {
          if (r.flash) return null;
          const [x, y] = [lerp(r.from[0], r.to[0], r.u), lerp(r.from[1], r.to[1], r.u)];
          const a = (Math.atan2(r.to[1] - r.from[1], r.to[0] - r.from[0]) * 180) / Math.PI;
          const back = r.hit && r.to[1] > r.from[1];
          return (
            <g key={i} transform={`translate(${n(x)} ${n(y)}) rotate(${n(a)})`} opacity={n(clamp01(r.u * 6) * clamp01((1 - r.u) * 7))} stroke={back ? "#fecaca" : "#fca5a5"} strokeWidth={back ? 5.4 : 4.4} strokeLinecap="round" strokeLinejoin="round" fill="none">
              <path d={HEAT} />
              <path d="M22 -8L33 0L22 8" />
            </g>
          );
        })}
        <Label x={n(right / 2)} y={H - 58} size={28} color="#fff" anchor="middle">
          {level < 0.25 ? "most of the heat escapes to space" : level < 0.65 ? "more CO₂ catches more heat" : "heat bounces back and warms the ground"}
        </Label>
        <Label x={n(right / 2)} y={H - 28} size={24} color="#fff" anchor="middle" opacity={0.85}>
          yellow: sunlight coming in · red: heat going out
        </Label>
      </g>
      {/* reading */}
      <Label x={tx} y={52} size={25} color={c.ink} anchor="middle">
        CO₂
      </Label>
      <Label x={tx} y={86} size={32} color={tone} anchor="middle">
        {ppm} ppm
      </Label>
      <rect x={tx - 12} y={112} width={24} height={190} rx={12} fill={s.dark ? "#0f172a" : "#fff"} stroke={c.ink} strokeWidth={3} />
      <circle cx={tx} cy={bulb} r={22} fill={tone} stroke={c.ink} strokeWidth={3} />
      <rect x={tx - 6} y={n(bulb - mercury)} width={12} height={n(mercury)} rx={6} fill={tone} />
      <Label x={tx} y={380} size={36} color={tone} anchor="middle">
        +{warm.toFixed(1)} °C
      </Label>
      <Label x={tx} y={408} size={22} color={c.ink} anchor="middle" opacity={0.75}>
        warmer
      </Label>
      <Label x={tx} y={432} size={22} color={c.ink} anchor="middle" opacity={0.75}>
        in the end
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

/** An ocean plate slides under a continent. It drags, sticks and slips (earthquakes); water from it melts the rock above (volcanoes). */
export const tectonics: Sim = (s) => {
  const { W, H, c, t } = s;
  const time = s.still ? 4.6 : s.scrub !== null ? s.scrub * 14 + t * 0.15 : t;
  const slide = time * 15;
  const slab = through([[-20, 232], [W * 0.2, 233], [W * 0.39, 240], [W * 0.475, 268], [W * 0.55, 324], [W * 0.62, 392], [W * 0.68, 480]], 7);
  const thick = 34;
  const land: Pt[] = [[W * 0.455, 262], [W * 0.475, 218], [W * 0.52, 190], [W * 0.58, 176], [W * 0.63, 146], [W * 0.655, 154], [W * 0.695, 92], [W * 0.708, 76], [W * 0.726, 76], [W * 0.74, 92], [W * 0.785, 152], [W * 0.815, 134], [W * 0.86, 168], [W + 10, 162]];
  const vent: Pt = [W * 0.717, 78];
  const chamber: Pt = [W * 0.714, 236];
  const source: Pt = [W * 0.655, 372];
  // Every few seconds: a slip, then an eruption.
  const [quake, erupt] = [(time + 1.2) % 5.2, (time + 4.4) % 7.5];
  const jolt = quake < 0.7 && !s.still ? Math.sin(time * 75) * 2.6 * (1 - quake / 0.7) : 0;
  const blast = erupt < 3 ? Math.sin(Math.PI * clamp01(erupt / 3)) : 0;
  const [deep, hot] = s.dark ? ["#4a1a12", "#9a3412"] : ["#fdba8c", "#f97316"];
  const loop = (cx: number, cy: number, rx: number, ry: number) =>
    [0, 1, 2, 3].map((i) => {
      const a = -time * 0.42 + (i * Math.PI) / 2;
      const p = (q: number): Pt => [cx + rx * Math.cos(q), cy - ry * Math.sin(q)];
      return <Arrow key={i} from={p(a)} to={p(a - 0.5)} color={s.dark ? "#fdba74" : "#9a3412"} width={5} head={13} opacity={0.65} />;
    });
  return (
    <>
      <linearGradient id={s.id("mantle")} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={deep} />
        <stop offset="1" stopColor={hot} />
      </linearGradient>
      <clipPath id={s.id("scene")}>
        <rect x={10} y={10} width={W - 20} height={H - 20} rx={14} />
      </clipPath>
      <g clipPath={`url(#${s.id("scene")})`}>
        <rect x={10} y={10} width={W - 20} height={250} fill={c.blue} opacity={s.dark ? 0.08 : 0.06} />
        <rect x={10} y={222} width={W - 20} height={H} fill={`url(#${s.id("mantle")})`} />
        {loop(W * 0.24, 356, W * 0.17, 56)}
        {/* sea */}
        <path d={`M10 ${n(160 + 2 * Math.sin(time * 2))}Q${n(W * 0.12)} ${n(154 + 3 * Math.sin(time * 1.7))} ${n(W * 0.25)} 160T${n(W * 0.6)} 160V270H10Z`} fill={s.dark ? "#1d4ed8" : "#7db8fb"} opacity={s.dark ? 0.6 : 0.85} />
        {/* the plate that sinks */}
        <path d={line(slab)} fill="none" stroke={s.dark ? "#cbd5e1" : "#1e293b"} strokeWidth={thick + 7} strokeLinejoin="round" />
        <path d={line(slab)} fill="none" stroke={s.dark ? "#475569" : "#64748b"} strokeWidth={thick} strokeLinejoin="round" />
        <path d={line(slab.map(([x, y]): Pt => [x, y - thick / 2 + 5]))} fill="none" stroke={s.dark ? "#78716c" : "#a8a29e"} strokeWidth={9} strokeLinejoin="round" />
        {Array.from({ length: 17 }, (_, i) => {
          const u = ((i + (slide / 52) % 1) / 17) % 1;
          const [a, b] = [pointAlong(slab, u), pointAlong(slab, Math.min(1, u + 0.01))];
          return <path key={i} d="M-7 -8L4 0L-7 8" transform={`translate(${n(a[0])} ${n(a[1] + 3)}) rotate(${n((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI)})`} fill="none" stroke={s.dark ? "#cbd5e1" : "#e2e8f0"} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" opacity={0.8} />;
        })}
        {/* rock that melts, and rises */}
        {[0, 1, 2, 3, 4].map((i) => {
          const u = (time * 0.17 + i / 5) % 1;
          const [x, y] = [lerp(source[0], chamber[0], u) + Math.sin(u * 9 + i) * 7, lerp(source[1], chamber[1] + 14, u)];
          return <path key={i} d={`M0 -17Q12 -2 12 5A12 12 0 0 1 -12 5Q-12 -2 0 -17Z`} transform={`translate(${n(x)} ${n(y)})`} fill="#fb923c" stroke="#fde047" strokeWidth={2.6} opacity={n(clamp01(u * 5) * clamp01((1 - u) * 6))} />;
        })}
        {/* the continent */}
        <g transform={`translate(${n(jolt)} ${n(jolt * 0.6)})`}>
          <path d={`${line(land)}V268Q${n(W * 0.76)} 296 ${n(W * 0.6)} 300Q${n(W * 0.52)} 296 ${n(W * 0.455)} 262Z`} fill={s.dark ? "#57534e" : "#d6c7ae"} stroke={s.dark ? "#d6d3d1" : "#44403c"} strokeWidth={4} strokeLinejoin="round" />
          <path d={`M${n(W * 0.505)} 196L${n(W * 0.52)} 190L${n(W * 0.58)} 176L${n(W * 0.6)} 164M${n(W * 0.845)} 158L${n(W * 0.86)} 168L${n(W + 10)} 162`} fill="none" stroke={s.dark ? "#4ade80" : "#16a34a"} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
          <path d={`M${n(chamber[0])} ${chamber[1]}L${n(vent[0])} ${vent[1]}`} stroke="#f97316" strokeWidth={n(9 + blast * 5)} strokeLinecap="round" />
          <ellipse cx={n(chamber[0])} cy={chamber[1]} rx={46} ry={19} fill="#f97316" stroke="#fde047" strokeWidth={3} />
          <path d={`M${n(chamber[0])} ${chamber[1] - 8}L${n(vent[0])} ${vent[1]}`} stroke="#fde047" strokeWidth={4} strokeLinecap="round" strokeDasharray="9 13" strokeDashoffset={n(-time * 60)} />
        </g>
        {/* eruption */}
        {Array.from({ length: 6 }, (_, i) => {
          const u = (time * 0.24 + i / 6) % 1;
          return <circle key={i} cx={n(vent[0] + u * 62 + Math.sin(i * 3 + time) * 6)} cy={n(vent[1] - 6 - u * 58)} r={n(9 + u * 20 + blast * 5)} fill={s.dark ? "#a8a29e" : "#78716c"} opacity={n((0.25 + blast * 0.45) * (1 - u))} />;
        })}
        {blast > 0.05 &&
          Array.from({ length: 11 }, (_, i) => {
            const rnd = mulberry32(i * 77 + 1);
            const u = (time * (0.8 + rnd() * 0.4) + rnd()) % 1;
            const [vx, vy] = [(rnd() - 0.5) * 130, 95 + rnd() * 60];
            return <circle key={i} cx={n(vent[0] + vx * u)} cy={n(vent[1] - vy * u + 150 * u * u)} r={n(5.5 - 2 * u)} fill={i % 2 ? "#fde047" : "#f97316"} opacity={n(blast * (1 - u * 0.6))} />;
          })}
        {/* earthquake */}
        {quake < 1.6 && (() => {
          const [x, y] = [W * 0.525, 290];
          return (
            <g transform={`translate(${n(x)} ${y})`} fill="none" stroke={s.dark ? "#fecaca" : "#dc2626"} strokeWidth={4}>
              {[0, 0.35, 0.7].map((d) => {
                const u = clamp01((quake - d * 0.6) / 1.1);
                return u > 0 && u < 1 ? <circle key={d} r={n(10 + u * 84)} opacity={n(1 - u)} /> : null;
              })}
              <path d="M0 -17L5 -5L17 -4L7 4L11 16L0 9L-11 16L-7 4L-17 -4L-5 -5Z" fill="#fde047" strokeWidth={2.6} strokeLinejoin="round" opacity={n(1 - quake / 1.6)} />
            </g>
          );
        })()}
      </g>
      <Label x={W * 0.05} y={142} size={26} color={c.blue}>
        sea
      </Label>
      <Label x={W * 0.08} y={292} size={26} color="#fff" halo={s.dark ? "#1e293b" : "#334155"}>
        ocean plate → a few cm a year
      </Label>
      <Label x={W * 0.845} y={212} size={26} color={s.dark ? "#fff" : "#292524"} anchor="middle">
        continent
      </Label>
      <Label x={W * 0.7} y={H - 58} size={26} color="#fff" halo={s.dark ? "#4a1a12" : "#9a3412"}>
        rock melts
      </Label>
      <Label x={W * 0.7} y={H - 30} size={26} color="#fff" halo={s.dark ? "#4a1a12" : "#9a3412"}>
        and rises
      </Label>
      <Label x={W * 0.28} y={52} size={29} color={quake < 1.8 ? c.red : blast > 0.05 ? c.orange : c.ink} anchor="middle" room={W * 0.56 - 24}>
        {quake < 1.8 ? "it sticks, then slips: an earthquake" : blast > 0.05 ? "melted rock breaks out: a volcano" : "one plate dives under the other"}
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

/** High, then low, then high again: [seconds, 0..1]. */
const SUN_HEIGHT: [number, number][] = [[0, 0.95], [7, 0.95], [9.5, 0.06], [18, 0.06], [20.5, 0.95]];

/** The beam is always the same. Coming in low it's smeared over more ground, so every spot gets less. */
export const sunAngle: Sim = (s) => {
  const { W, H, c, t } = s;
  const k = s.scrub ?? (s.still ? 0.06 : keyed(SUN_HEIGHT, t));
  const height = lerp(21, 68, k); // degrees above the horizon
  const a = (height * Math.PI) / 180;
  const strength = Math.sin(a);
  const [ground, mid, beam] = [344, W * 0.36, 96];
  const patch = beam / strength;
  const far = 268;
  const sun: Pt = [mid - far * Math.cos(a) * 1.04, ground - far * Math.sin(a) * 1.04];
  const hot = mix("#60a5fa", "#f97316", clamp01((strength - 0.3) / 0.62));
  const rays = 7;
  const px = W * 0.72;
  const warmth = lerp(26, 206, clamp01((strength - 0.25) / 0.7));
  const high = k > 0.5;
  return (
    <>
      <clipPath id={s.id("sky")}>
        <rect x={10} y={10} width={n(W * 0.67)} height={ground - 10} rx={14} />
      </clipPath>
      <g clipPath={`url(#${s.id("sky")})`}>
        <rect x={10} y={10} width={n(W * 0.67)} height={ground} fill={c.blue} opacity={s.dark ? 0.12 : 0.07} />
        {/* the path the sun takes */}
        <path d={`M${n(mid - far * 1.04)} ${ground}A${n(far * 1.04)} ${n(far * 1.04)} 0 0 1 ${n(mid)} ${n(ground - far * 1.04)}`} fill="none" stroke={c.ink} strokeWidth={2} strokeDasharray="4 9" strokeLinecap="round" opacity={0.3} />
        <polygon points={`${n(mid - patch / 2)},${ground} ${n(mid + patch / 2)},${ground} ${n(sun[0] + (beam / 2) * Math.sin(a))},${n(sun[1] - (beam / 2) * Math.cos(a))} ${n(sun[0] - (beam / 2) * Math.sin(a))},${n(sun[1] + (beam / 2) * Math.cos(a))}`} fill={SUN} opacity={0.3} />
        {Array.from({ length: rays }, (_, i) => {
          const off = (i / (rays - 1) - 0.5) * beam * 0.88;
          const to: Pt = [mid + off / strength, ground - 3];
          const from: Pt = [sun[0] + off * Math.sin(a), sun[1] - off * Math.cos(a)];
          return <line key={i} x1={n(from[0])} y1={n(from[1])} x2={n(to[0])} y2={n(to[1])} stroke="#f59e0b" strokeWidth={4} strokeLinecap="round" strokeDasharray="15 17" strokeDashoffset={n(-t * 120 - i * 9)} />;
        })}
        <circle cx={n(sun[0])} cy={n(sun[1])} r={62} fill={SUN} opacity={0.2} />
        <circle cx={n(sun[0])} cy={n(sun[1])} r={40} fill={SUN} stroke="#f59e0b" strokeWidth={3} />
      </g>
      {/* the ground, and the patch it lights */}
      <path d={`M10 ${ground}H${n(W * 0.67 + 10)}V${ground + 40}Q${n(W * 0.34)} ${ground + 52} 10 ${ground + 40}Z`} fill={s.dark ? "#1f5138" : "#a7dfb6"} />
      <path d={`M10 ${ground}H${n(W * 0.67 + 10)}`} stroke={c.green} strokeWidth={4} strokeLinecap="round" />
      <rect x={n(mid - patch / 2)} y={ground - 2} width={n(patch)} height={24} rx={8} fill={hot} />
      {/* the same number of sparks of warmth, crowded or spread */}
      {Array.from({ length: 14 }, (_, i) => {
        const rnd = mulberry32(i * 19 + 4);
        const u = (t * (0.7 + rnd() * 0.4) + rnd()) % 1;
        return <circle key={i} cx={n(mid + ((i + 0.5) / 14 - 0.5) * patch * 0.94)} cy={n(ground - 6 - u * 40)} r={5} fill={hot} opacity={n(Math.sin(Math.PI * u) * 0.9)} />;
      })}
      <path d={`M${n(mid - patch / 2)} ${ground + 30}v9H${n(mid + patch / 2)}v-9`} fill="none" stroke={c.ink} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
      <Label x={mid} y={ground + 74} size={27} color={c.ink} anchor="middle">
        {high ? "all on one small patch" : `the same light, ${(patch / beam).toFixed(1)}× the ground`}
      </Label>
      <Label x={W * 0.67 - 8} y={48} size={28} color={high ? c.orange : c.blue} anchor="end">
        sun {Math.round(height)}° up
      </Label>
      {/* how warm it gets */}
      <Label x={px + (W - px) / 2 - 12} y={62} size={40} color={high ? c.orange : c.blue} anchor="middle">
        {high ? "Summer" : "Winter"}
      </Label>
      <rect x={n(px + 58)} y={92} width={26} height={232} rx={13} fill={s.dark ? "#0f172a" : "#fff"} stroke={c.ink} strokeWidth={3} />
      <circle cx={n(px + 71)} cy={336} r={25} fill={hot} stroke={c.ink} strokeWidth={3} />
      <rect x={n(px + 65)} y={n(326 - warmth)} width={12} height={n(warmth)} rx={6} fill={hot} />
      <Label x={px + 104} y={130} size={25} color={c.ink} opacity={high ? 1 : 0.4}>
        hot
      </Label>
      <Label x={px + 104} y={292} size={25} color={c.ink} opacity={high ? 0.4 : 1}>
        cold
      </Label>
      <Label x={px + (W - px) / 2 - 12} y={H - 40} size={26} color={c.ink} anchor="middle">
        every spot gets
      </Label>
      <Label x={px + (W - px) / 2 - 12} y={H - 12} size={26} color={high ? c.orange : c.blue} anchor="middle">
        {high ? "a lot" : "only a little"}
      </Label>
    </>
  );
};
