"use client";

import { clamp01, smooth } from "@/lib/board/anim";
import { mulberry32 } from "@/lib/board/random";
import { Arrow, dots, Label, lerp, line, n, remember, TAU, type Pt, type Sim } from "./kit";

/** Air only shakes to and fro; what travels is the squeeze. */
export const soundWaves: Sim = (s) => {
  const { W, H, c, t, freq } = s;
  const [x0, x1, top, bottom] = [116, W - 96, 84, 288];
  const long = 210 / freq; // one wave
  const k = TAU / long;
  const omega = 4.4 * freq;
  const time = s.still ? 0.9 : t;
  const swing = Math.min(17, long * 0.115);
  const shift = (x: number) => swing * Math.sin(k * (x - x0) - omega * time) * smooth((x - x0) / 40 + 0.4);
  const cols = Math.round((x1 - x0) / 15);
  const rows = 10;
  const air: Pt[] = [];
  let marked: Pt = [0, 0];
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const rnd = mulberry32(i * 71 + j * 977 + 5);
      const x = x0 + ((i + 0.5) / cols) * (x1 - x0) + (rnd() - 0.5) * 12;
      const y = lerp(top, bottom, (j + 0.5) / rows) + (rnd() - 0.5) * 13;
      if (i === Math.round(cols * 0.42) && j === 5) marked = [x, y];
      else air.push([x + shift(x), y]);
    }
  const push = shift(x0 + 30) * 0.9;
  const mid = (top + bottom) / 2;
  const base = 376;
  // Air is squeezed where neighbours have moved towards each other.
  const pressure = Array.from({ length: 121 }, (_, i): Pt => {
    const x = lerp(x0, x1, i / 120);
    return [x, base + 36 * Math.cos(k * (x - x0) - omega * time)];
  });
  const drum = Math.cos(k * (x1 - x0) - omega * time) * 4;
  return (
    <>
      {/* loudspeaker */}
      <rect x={24} y={mid - 88} width={56} height={176} rx={10} fill={s.dark ? "#334155" : "#475569"} stroke={c.ink} strokeWidth={3} />
      <circle cx={52} cy={mid - 58} r={11} fill={c.bg} opacity={0.35} />
      <path d={`M72 ${mid - 24}L${n(98 + push)} ${mid - 60}V${mid + 60}L72 ${mid + 24}Z`} fill={c.accent} stroke={c.ink} strokeWidth={3} strokeLinejoin="round" />
      <path d={dots(air)} fill="none" stroke={c.accent} strokeWidth={8} strokeLinecap="round" opacity={0.75} />
      {/* one bit of air */}
      <path d={`M${n(marked[0] - swing)} ${n(marked[1] + 19)}H${n(marked[0] + swing)}`} stroke={c.orange} strokeWidth={4} strokeLinecap="round" />
      <circle cx={n(marked[0] + shift(marked[0]))} cy={n(marked[1])} r={10} fill={c.orange} stroke="#fff" strokeWidth={2.4} />
      {/* ear */}
      <g transform={`translate(${W - 56} ${mid})`} fill="none" stroke={c.ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round">
        <path d="M-22 -22C-22 -56 28 -58 28 -18C28 8 8 12 6 34C4 54 -20 54 -20 34" fill="#fbbf8f" fillOpacity={0.5} />
        <path d="M-6 -18C-4 -34 14 -32 12 -14C10 0 -2 2 -2 16" />
        <path d={`M${n(-26 + drum)} -10Q${n(-20 + drum * 1.6)} 6 ${n(-26 + drum)} 22`} stroke={c.accent} />
      </g>
      <Label x={x0} y={52} size={27} color={c.orange}>
        each bit of air only shakes to and fro
      </Label>
      {/* pressure */}
      <line x1={x0} y1={base} x2={n(x1)} y2={base} stroke={c.ink} strokeWidth={2} strokeDasharray="5 8" opacity={0.35} />
      <path d={`${line(pressure)}V${base}H${x0}Z`} fill={c.purple} opacity={0.14} />
      <path d={line(pressure)} fill="none" stroke={c.purple} strokeWidth={4.5} strokeLinecap="round" />
      <Label x={x0 - 14} y={base - 14} size={23} color={c.purple} anchor="end">
        air
      </Label>
      <Label x={x0 - 14} y={base + 12} size={23} color={c.purple} anchor="end">
        pressure
      </Label>
      <Arrow from={[W * 0.36, H - 22]} to={[W * 0.36 + 58, H - 22]} color={c.purple} width={4.5} />
      <Label x={W * 0.36 + 74} y={H - 14} size={26} color={c.purple} room={W * 0.64 - 90}>
        {freq > 1.3 ? "shorter waves: a higher note" : freq < 0.8 ? "longer waves: a deeper note" : "the squeeze travels on, 340 metres a second"}
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

const [RIPPLE, SPLIT, SLIT] = [21, 88, 17]; // wavelength, distance between the slits, width of each
/** How bright the screen is this far from the middle: where the two paths differ by whole waves they add up. */
const brightness = (y: number, far: number) => {
  const paths = Math.hypot(far, y + SPLIT / 2) - Math.hypot(far, y - SPLIT / 2);
  const b = (Math.PI * SLIT * (y / Math.hypot(far, y))) / RIPPLE;
  return Math.cos((Math.PI * paths) / RIPPLE) ** 2 * (Math.abs(b) < 1e-6 ? 1 : (Math.sin(b) / b) ** 2);
};
const PHOTONS = 620;
/** Where each photon lands: anywhere, but more often where it's bright. */
const landings = remember((far: number, reach: number) => {
  const rnd = mulberry32(3);
  const out: Pt[] = [];
  while (out.length < PHOTONS) {
    const y = (rnd() * 2 - 1) * reach;
    if (rnd() < brightness(y, far)) out.push([rnd(), y]);
  }
  return out;
});

/** Two ripples cross: in some directions they lift together, in others they cancel. Even single photons build up the stripes. */
export const doubleSlit: Sim = (s) => {
  const { W, H, c, t } = s;
  const [wall, screen, cy, reach] = [Math.round(W * 0.25), Math.round(W * 0.59), 218, 168];
  const far = screen - wall;
  const time = s.still ? 0.4 : t;
  const run = (time * 46) % RIPPLE;
  const share = s.scrub ?? (s.still ? 1 : clamp01(((t % 15) - 0.8) / 10) ** 1.7);
  const hits = landings(far, reach).slice(0, Math.round(share * PHOTONS));
  const strip = 58;
  const rings = Math.ceil((far + 60) / RIPPLE);
  const profile = Array.from({ length: 85 }, (_, i): Pt => {
    const y = lerp(-reach, reach, i / 84);
    return [screen + strip + 14 + 62 * brightness(y, far), cy + y];
  });
  return (
    <>
      <clipPath id={s.id("beyond")}>
        <rect x={wall + 4} y={cy - reach - 12} width={far - 6} height={reach * 2 + 24} />
      </clipPath>
      {/* light on its way */}
      {Array.from({ length: Math.floor((wall - 66) / RIPPLE) }, (_, i) => (
        <line key={i} x1={n(66 + i * RIPPLE + run)} y1={cy - 86} x2={n(66 + i * RIPPLE + run)} y2={cy + 86} stroke={c.accent} strokeWidth={3.4} strokeLinecap="round" opacity={0.62} />
      ))}
      <rect x={18} y={cy - 32} width={46} height={64} rx={10} fill={s.dark ? "#334155" : "#475569"} stroke={c.ink} strokeWidth={3} />
      <rect x={58} y={cy - 13} width={12} height={26} rx={3} fill={c.accent} />
      {/* two ripples */}
      <g clipPath={`url(#${s.id("beyond")})`}>
        {[-2, -1, 0, 1, 2].map((m) => {
          const y = m * RIPPLE * (far / Math.sqrt(Math.max(1, SPLIT * SPLIT - (m * RIPPLE) ** 2)));
          return <polygon key={m} points={`${wall},${cy} ${screen},${n(cy + y - 17)} ${screen},${n(cy + y + 17)}`} fill={c.orange} opacity={0.16} />;
        })}
        {[-1, 1].map((side) =>
          Array.from({ length: rings }, (_, i) => {
            const r = i * RIPPLE + run;
            return <circle key={`${side}${i}`} cx={wall} cy={n(cy + (side * SPLIT) / 2)} r={n(r)} fill="none" stroke={side < 0 ? c.accent : c.purple} strokeWidth={2.6} opacity={n(0.7 * (1 - (r / (rings * RIPPLE)) * 0.7))} />;
          }),
        )}
      </g>
      {/* the wall */}
      {[[cy - reach - 20, cy - SPLIT / 2 - SLIT / 2], [cy - SPLIT / 2 + SLIT / 2, cy + SPLIT / 2 - SLIT / 2], [cy + SPLIT / 2 + SLIT / 2, cy + reach + 20]].map(([a, b]) => (
        <line key={a} x1={wall} y1={n(a + 4)} x2={wall} y2={n(b - 4)} stroke={c.ink} strokeWidth={9} strokeLinecap="round" />
      ))}
      {/* the screen */}
      <rect x={screen} y={cy - reach - 12} width={strip} height={reach * 2 + 24} rx={8} fill="#0b1224" stroke={c.ink} strokeWidth={3} />
      <path d={dots(hits.map(([u, y]) => [screen + 6 + u * (strip - 12), cy + y]))} fill="none" stroke="#fde68a" strokeWidth={3.6} strokeLinecap="round" />
      <path d={line(profile)} fill="none" stroke={c.orange} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" opacity={n(0.25 + 0.75 * share)} />
      <Label x={wall} y={30} size={24} color={c.ink} anchor="middle">
        two slits
      </Label>
      <Label x={(wall + screen) / 2 + 6} y={30} size={24} color={c.accent} anchor="middle">
        ripples cross
      </Label>
      <Label x={screen + strip / 2} y={30} size={24} color={c.ink} anchor="middle">
        screen
      </Label>
      <Label x={screen + strip + 88} y={cy + 8} size={24} color={c.orange} room={W - (screen + strip + 88) - 12}>
        in step: bright
      </Label>
      <Label x={screen + strip + 40} y={cy - 0.5 * RIPPLE * (far / SPLIT) + 5} size={24} color={c.ink} opacity={0.8}>
        they cancel: dark
      </Label>
      <Label x={W / 2} y={H - 22} size={26} color={c.ink} anchor="middle" opacity={0.85}>
        {hits.length < 40 ? "light arrives one speck at a time, anywhere it likes…" : hits.length < 260 ? "…but slowly the specks line up in stripes" : "even one at a time, light behaves like a wave"}
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

/** Each wave starts from where the siren was. Driving after its own waves, it squeezes the ones in front. */
export const doppler: Sim = (s) => {
  const { W, H, c, t } = s;
  const sound = 150;
  const pass = 6;
  const v = (s.scrub !== null ? s.scrub * 0.86 : 0.5) * sound;
  const [road, every] = [236, 0.34];
  const time = s.still ? pass * 0.5 : t % pass;
  const middle = W / 2;
  const at = (q: number) => middle + (q - pass / 2) * v;
  const x = at(time);
  const shown = s.still ? 1 : smooth(time / 0.35) * (1 - smooth((time - pass + 0.35) / 0.35));
  const [behind, ahead] = [(sound + v) * every, (sound - v) * every];
  const first = Math.floor(time / every);
  const heard = (x0: number, w: number, long: number, color: string) => (
    <path d={line(Array.from({ length: 221 }, (_, i): Pt => [x0 + (i / 220) * w, 384 + 22 * Math.sin(((i / 220) * w * TAU) / long - (time * TAU * sound) / long)]))} fill="none" stroke={color} strokeWidth={4.5} strokeLinecap="round" />
  );
  const person = (px: number, color: string, dir: number) => (
    <g transform={`translate(${px} ${road - 4})`}>
      <circle cy={-66} r={17} fill="#fbbf8f" stroke={c.ink} strokeWidth={3} />
      <path d="M-19 4V-22Q-19 -44 0 -44Q19 -44 19 -22V4Z" fill={color} stroke={c.ink} strokeWidth={3} strokeLinejoin="round" />
      <path d={`M${dir * 12} -68q${dir * 11} -4 ${dir * 7} 7`} stroke={c.ink} strokeWidth={3} fill="none" strokeLinecap="round" />
    </g>
  );
  const flash = Math.floor(t * 5) % 2;
  return (
    <>
      <clipPath id={s.id("air")}>
        <rect x={6} y={6} width={W - 12} height={318} rx={14} />
      </clipPath>
      <g clipPath={`url(#${s.id("air")})`} opacity={n(shown)}>
        {Array.from({ length: 16 }, (_, i) => {
          const born = (first - i) * every;
          const r = (time - born) * sound;
          const [px, fade] = [at(born), clamp01(1.05 - r / (16 * every * sound))];
          if (r < 4) return null;
          return (
            <g key={first - i} fill="none" strokeWidth={3.4} opacity={n(fade)}>
              <path d={`M${n(px)} ${n(road - 44 - r)}A${n(r)} ${n(r)} 0 0 1 ${n(px)} ${n(road - 44 + r)}`} stroke={c.blue} />
              <path d={`M${n(px)} ${n(road - 44 - r)}A${n(r)} ${n(r)} 0 0 0 ${n(px)} ${n(road - 44 + r)}`} stroke={c.red} />
            </g>
          );
        })}
      </g>
      <rect x={6} y={road} width={W - 12} height={34} fill={s.dark ? "#334155" : "#64748b"} />
      <path d={`M20 ${road + 17}H${W - 20}`} stroke="#f8fafc" strokeWidth={3.4} strokeDasharray="22 20" opacity={0.7} />
      {person(48, c.red, 1)}
      {person(W - 48, c.blue, -1)}
      <g transform={`translate(${n(x)} ${road - 6})`} opacity={n(shown)}>
        <path d="M-62 0V-52Q-62 -60 -54 -60H22L52 -34H60Q66 -34 66 -26V0Z" fill="#f8fafc" stroke="#1e293b" strokeWidth={3.4} strokeLinejoin="round" />
        <path d="M24 -52L45 -34H24Z" fill="#93c5fd" stroke="#1e293b" strokeWidth={2.4} strokeLinejoin="round" />
        <path d="M-60 -20H66" stroke="#ef4444" strokeWidth={7} />
        <path d="M-26 -50V-30M-36 -40H-16" stroke="#ef4444" strokeWidth={6} strokeLinecap="round" />
        <rect x={-18} y={-71} width={26} height={11} rx={4} fill={flash ? "#ef4444" : "#3b82f6"} />
        <circle cx={-5} cy={-66} r={22} fill={flash ? "#ef4444" : "#3b82f6"} opacity={0.28} />
        {[-36, 40].map((wx) => (
          <g key={wx} transform={`translate(${wx} 0) rotate(${n((x * 180) / (Math.PI * 13))})`}>
            <circle r={13} fill="#1e293b" />
            <circle r={5} fill="#cbd5e1" />
            <path d="M0 -9V9" stroke="#cbd5e1" strokeWidth={2} />
          </g>
        ))}
        {v > 2 && <Arrow from={[74, -30]} to={[74 + (v / sound) * 66, -30]} color={c.ink} width={5} head={15} />}
      </g>
      {/* what each of them hears */}
      <line x1={middle} y1={332} x2={middle} y2={H - 16} stroke={c.ink} strokeWidth={1.8} opacity={0.2} />
      {heard(32, middle - 72, behind, c.red)}
      {heard(middle + 40, middle - 72, ahead, c.blue)}
      <Label x={32 + (middle - 72) / 2} y={H - 18} size={27} color={c.red} anchor="middle">
        {v < 4 ? "behind: the same note" : "behind: stretched, a lower note"}
      </Label>
      <Label x={middle + 40 + (middle - 72) / 2} y={H - 18} size={27} color={c.blue} anchor="middle">
        {v < 4 ? "ahead: the same note" : "ahead: squeezed, a higher note"}
      </Label>
    </>
  );
};
