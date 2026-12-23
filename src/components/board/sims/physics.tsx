"use client";

import { clamp01, smooth } from "@/lib/board/anim";
import { mulberry32, reflect } from "@/lib/board/random";
import { Arrow, keyed, Label, lerp, line, mix, n, setting, Spark, TAU, type Pt, type Sim } from "./kit";

/** A steel tone that works on every board. */
const steel = (dark: boolean) => (dark ? { light: "#94a3b8", mid: "#64748b", deep: "#334155" } : { light: "#e2e8f0", mid: "#94a3b8", deep: "#475569" });

const STROKES = [
  { name: "Intake", what: ["fuel and air", "are drawn in"] },
  { name: "Compression", what: ["the piston", "squeezes the mix"] },
  { name: "Power", what: ["a spark fires it:", "hot gas pushes down"] },
  { name: "Exhaust", what: ["burnt gas", "is pushed out"] },
] as const;

/** Two turns of the crank make four strokes. The piston follows the real crank geometry. */
export const engine: Sim = (s) => {
  const { W, H, c, t } = s;
  const m = steel(s.dark);
  const turn = s.scrub !== null ? Math.min(3.999, s.scrub * 4) : s.still ? 2.3 : (t / 1.7) % 4; // in strokes
  const stroke = Math.floor(turn);
  const u = turn - stroke;
  const theta = turn * Math.PI;
  const smoke = s.dark ? m.light : m.deep;
  const tone = [c.blue, c.purple, c.orange, smoke][stroke];
  const [xc, yc, r, rod, bore] = [W * 0.32, 352, 54, 146, 132];
  const pin: Pt = [xc + r * Math.sin(theta), yc - r * Math.cos(theta)];
  const wrist = yc - r * Math.cos(theta) - Math.sqrt(rod * rod - (r * Math.sin(theta)) ** 2);
  const crown = wrist - 34;
  const head = 110;
  const [left, right] = [xc - bore / 2, xc + bore / 2];
  const lift = (on: boolean) => (on ? 17 * Math.sin(Math.PI * clamp01(u * 1.02)) ** 0.6 : 0);
  const [inlet, outlet] = [lift(stroke === 0), lift(stroke === 3)];
  const space = crown - head;
  // The gas: how much there is, how hot, and how it moves.
  const amount = stroke === 0 ? 0.15 + 0.85 * u : stroke === 3 ? 1 - 0.85 * u : 1;
  const heat = stroke === 2 ? 1 - u * 0.45 : 0;
  const gas = stroke === 2 ? mix("#fde047", c.orange, u) : stroke === 3 ? m.mid : mix(c.blue, c.purple, stroke === 1 ? u : 0);
  const flash = stroke === 2 ? Math.max(0, 1 - u * 3.2) : 0;
  const valve = (x: number, open: number, color: string) => (
    <g transform={`translate(${n(x)} ${n(head + open)})`}>
      <rect x={-3} y={-62} width={6} height={60} fill={m.mid} />
      <path d="M-20 0Q-6 -4 -3 -14H3Q6 -4 20 0V5H-20Z" fill={open > 1 ? color : m.deep} stroke={c.ink} strokeWidth={1.4} />
      <path d={`M-9 -56l18 -5l-18 -5l18 -5`} transform={`translate(0 ${n(2 - open * 0.5)})`} fill="none" stroke={m.light} strokeWidth={3} />
    </g>
  );
  const flow = (path: string, on: boolean, color: string) => on && <path d={path} fill="none" stroke={color} strokeWidth={7} strokeLinecap="round" strokeDasharray="2 17" strokeDashoffset={n(-t * 90)} opacity={0.9} />;
  const px = W * 0.6;
  return (
    <>
      {/* ducts */}
      <path d={`M${n(left - 66)} 64H${n(xc - 34)}V${head}`} fill="none" stroke={m.light} strokeWidth={34} strokeLinejoin="round" opacity={s.dark ? 0.3 : 0.9} />
      <path d={`M${n(right + 66)} 64H${n(xc + 34)}V${head}`} fill="none" stroke={m.light} strokeWidth={34} strokeLinejoin="round" opacity={s.dark ? 0.3 : 0.9} />
      {flow(`M${n(left - 74)} 64H${n(xc - 34)}V${head - 6}`, stroke === 0, c.blue)}
      {flow(`M${n(xc + 34)} ${head - 6}V64H${n(right + 78)}`, stroke === 3, c.ink)}
      {/* crankcase and cylinder */}
      <circle cx={n(xc)} cy={yc} r={86} fill={s.dark ? "#1e293b" : "#f1f5f9"} stroke={m.deep} strokeWidth={5} />
      <rect x={n(left - 13)} y={head - 4} width={bore + 26} height={186} rx={6} fill={m.mid} opacity={s.dark ? 0.75 : 1} />
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i} fill={m.mid} opacity={s.dark ? 0.6 : 0.9}>
          <rect x={n(left - 30)} y={head + 14 + i * 26} width={19} height={9} rx={2} />
          <rect x={n(right + 11)} y={head + 14 + i * 26} width={19} height={9} rx={2} />
        </g>
      ))}
      <rect x={n(left)} y={head} width={bore} height={200} fill={s.dark ? "#0f172a" : "#ffffff"} />
      {/* gas */}
      <clipPath id={s.id("chamber")}>
        <rect x={n(left)} y={head} width={bore} height={n(Math.max(1, space))} />
      </clipPath>
      <g clipPath={`url(#${s.id("chamber")})`}>
        <rect x={n(left)} y={head} width={bore} height={n(Math.max(1, space))} fill={gas} opacity={n(0.16 + 0.34 * heat + (stroke === 1 ? 0.22 * u : 0))} />
        {flash > 0 && <circle cx={n(xc)} cy={head + 8} r={n(20 + 190 * (1 - flash))} fill="#fde047" opacity={n(flash * 0.85)} />}
        {Array.from({ length: 26 }, (_, i) => {
          if (i / 26 > amount) return null;
          const rnd = mulberry32(i * 911 + 3);
          const [a, b, w1, w2] = [rnd(), rnd(), 2 + rnd() * 3, 2 + rnd() * 3];
          const wild = 1 + heat * 2.4;
          const gx = left + 9 + reflect((a + Math.sin(t * w1 * wild + i) * 0.13) * (bore - 18), bore - 18);
          const gy = head + 6 + reflect((b + Math.cos(t * w2 * wild + i * 2) * 0.13) * Math.max(4, space - 12), Math.max(4, space - 12));
          return <circle key={i} cx={n(gx)} cy={n(gy)} r={4.6} fill={gas} stroke={s.dark ? "none" : "#fff"} strokeWidth={0.8} />;
        })}
      </g>
      {valve(xc - 34, inlet, c.blue)}
      {valve(xc + 34, outlet, c.red)}
      {/* spark plug */}
      <rect x={n(xc - 5)} y={62} width={10} height={38} rx={3} fill="#f8fafc" stroke={m.deep} strokeWidth={1.6} />
      <path d={`M${n(xc)} 100V${head + 4}`} stroke={m.deep} strokeWidth={4} />
      {flash > 0.35 && <path d={`M${n(xc)} ${head + 3}l-9 11l8 -1l-5 13l14 -16l-8 1l6 -8Z`} fill="#fffbeb" stroke="#f59e0b" strokeWidth={1.6} />}
      {/* crank, rod and piston */}
      <g transform={`rotate(${n((theta * 180) / Math.PI)} ${n(xc)} ${yc})`}>
        <path d={`M${n(xc - 15)} ${yc - r}H${n(xc + 15)}L${n(xc + 24)} ${yc + 8}A52 52 0 0 1 ${n(xc + 40)} ${yc + 40}Q${n(xc)} ${yc + 74} ${n(xc - 40)} ${yc + 40}A52 52 0 0 1 ${n(xc - 24)} ${yc + 8}Z`} fill={m.mid} stroke={m.deep} strokeWidth={2.4} strokeLinejoin="round" />
      </g>
      <line x1={n(pin[0])} y1={n(pin[1])} x2={n(xc)} y2={n(wrist)} stroke={m.deep} strokeWidth={21} strokeLinecap="round" />
      <line x1={n(pin[0])} y1={n(pin[1])} x2={n(xc)} y2={n(wrist)} stroke={m.light} strokeWidth={14} strokeLinecap="round" />
      <rect x={n(left + 3)} y={n(crown)} width={bore - 6} height={60} rx={7} fill={m.light} stroke={m.deep} strokeWidth={2.6} />
      {[10, 20].map((y) => (
        <line key={y} x1={n(left + 3)} y1={n(crown + y)} x2={n(right - 3)} y2={n(crown + y)} stroke={m.deep} strokeWidth={3} />
      ))}
      <circle cx={n(xc)} cy={n(wrist)} r={8} fill={m.deep} />
      <circle cx={n(pin[0])} cy={n(pin[1])} r={10} fill={m.deep} stroke={m.light} strokeWidth={3} />
      <circle cx={n(xc)} cy={yc} r={11} fill={c.orange} stroke={m.deep} strokeWidth={3} />
      {stroke === 2 && <Arrow from={[xc, crown + 28]} to={[xc, crown + 28 + 30 * (1 - u) + 14]} color={c.red} width={6} head={14} />}

      {/* what's happening */}
      <Label x={px} y={92} size={44} color={tone}>
        {STROKES[stroke].name}
      </Label>
      {STROKES[stroke].what.map((l, i) => (
        <Label key={l} x={px} y={130 + i * 30} size={28} color={c.ink}>
          {l}
        </Label>
      ))}
      {STROKES.map((k, i) => {
        const on = i === stroke;
        const col = [c.blue, c.purple, c.orange, smoke][i];
        const y = 224 + i * 48;
        return (
          <g key={k.name} opacity={on ? 1 : 0.42}>
            <circle cx={n(px + 17)} cy={y} r={17} fill={on ? col : "none"} stroke={col} strokeWidth={2.6} />
            <Label x={px + 17} y={y + 8} size={23} color={on ? "#fff" : col} anchor="middle">
              {i + 1}
            </Label>
            <Label x={px + 46} y={y + 9} size={27} color={on ? col : c.ink}>
              {k.name}
            </Label>
          </g>
        );
      })}
      {["only the power stroke", "drives the car"].map((l, i) => (
        <Label key={l} x={px} y={H - 46 + i * 26} size={24} color={c.ink} opacity={0.65} room={W - px - 14}>
          {l}
        </Label>
      ))}
    </>
  );
};

/* ------------------------------------------------------------------ */

/** Three rays that are easy to follow show where the image forms: 1/f = 1/object + 1/image. */
export const lens: Sim = (s) => {
  const { W, H, c, t } = s;
  const axis = 226;
  const x0 = W * 0.47;
  const f = Math.min(112, (x0 - 46) / 3.1); // even the furthest object stays in the frame
  const tall = 82;
  const away = f * (s.scrub !== null ? 0.5 + s.scrub * 2.6 : s.still ? 2.3 : 2.35 - 0.75 * Math.cos(t * 0.42 + 0.6));
  const image = Math.abs(away - f) < 1 ? 1e5 : (f * away) / (away - f);
  const real = image > 0;
  const size = image / away;
  const tip: Pt = [x0 - away, axis - tall];
  const imageTip: Pt = [x0 + image, axis + tall * size];
  const edge = W - 14;
  // Where each ray meets the lens, and which way it goes from there: all of them pass through the image.
  const meets = [axis - tall, axis, axis + (tall * f) / (away - f)];
  const colors = [c.orange, c.green, c.purple];
  const rays = meets.map((y, i) => {
    const toward: Pt = [imageTip[0] - x0, imageTip[1] - y];
    const k = (edge - x0) / toward[0];
    // Behind the lens rays keep heading for (or away from) the image.
    const end: Pt = [edge, y + toward[1] * k];
    return { from: tip, at: [x0, y] as Pt, end, color: colors[i] };
  });
  const shownRays = rays.filter((r) => Math.abs(r.at[1] - axis) < 132);
  const arrow = (x: number, h: number, color: string, faint: boolean) => (
    <g opacity={faint ? 0.6 : 1}>
      <Arrow from={[x, axis]} to={[x, axis - h]} color={color} width={7} head={20} dashed={faint} />
    </g>
  );
  const inView = image < edge - x0 - 8 && image > -x0 + 20;
  const use = !real ? "a magnifying glass" : size < 0.97 ? "a camera" : size > 1.03 ? "a projector" : "a photocopier";
  const how = !real ? "upright and bigger, but only seen through the lens" : `upside down and ${size < 0.97 ? "smaller" : size > 1.03 ? "bigger" : "the same size"}`;
  return (
    <>
      <clipPath id={s.id("view")}>
        <rect x={8} y={20} width={W - 16} height={H - 110} rx={12} />
      </clipPath>
      <line x1={20} y1={axis} x2={W - 20} y2={axis} stroke={c.ink} strokeWidth={2} opacity={0.4} />
      {[-2, -1, 1, 2].map((k) => (
        <g key={k} opacity={Math.abs(k) === 1 ? 1 : 0.5}>
          <circle cx={n(x0 + k * f)} cy={axis} r={5.5} fill={c.red} />
          <Label x={x0 + k * f} y={axis + 34} size={24} color={c.red} anchor="middle" halo={c.bg}>
            {Math.abs(k) === 1 ? "F" : "2F"}
          </Label>
        </g>
      ))}
      <g clipPath={`url(#${s.id("view")})`}>
        {shownRays.map((r, i) => (
          <g key={i} fill="none" stroke={r.color} strokeWidth={3.2} strokeLinecap="round">
            <path d={line([r.from, r.at, r.end])} opacity={0.85} />
            {!real && <path d={line([r.at, imageTip])} strokeDasharray="7 8" opacity={0.5} />}
          </g>
        ))}
        {!s.still &&
          shownRays.map((r, i) => {
            const legs = [Math.hypot(r.at[0] - r.from[0], r.at[1] - r.from[1]), Math.hypot(r.end[0] - r.at[0], r.end[1] - r.at[1])];
            const d = ((t * 210 + i * 60) % (legs[0] + legs[1] + 60)) - 10;
            if (d < 0 || d > legs[0] + legs[1]) return null;
            const [a, b, k] = d < legs[0] ? [r.from, r.at, d / legs[0]] : [r.at, r.end, (d - legs[0]) / legs[1]];
            return <Spark key={i} x={lerp(a[0], b[0], k)} y={lerp(a[1], b[1], k)} r={5.5} color={r.color} />;
          })}
        {inView && arrow(x0 + image, -tall * size, c.blue, !real)}
      </g>
      <path d={`M${n(x0)} ${axis - 138}Q${n(x0 + 46)} ${axis} ${n(x0)} ${axis + 138}Q${n(x0 - 46)} ${axis} ${n(x0)} ${axis - 138}Z`} fill="#60a5fa" fillOpacity={s.dark ? 0.3 : 0.26} stroke={c.blue} strokeWidth={3} />
      <path d={`M${n(x0 - 9)} ${axis - 92}Q${n(x0 - 22)} ${axis - 20} ${n(x0 - 12)} ${axis + 40}`} fill="none" stroke="#fff" strokeWidth={5} strokeLinecap="round" opacity={0.6} />
      {arrow(x0 - away, tall, c.ink, false)}
      <Label x={x0 - away} y={axis - tall - 16} size={26} color={c.ink} anchor="middle" halo={c.bg}>
        object
      </Label>
      {inView && (
        <Label x={Math.min(W - 50, x0 + image)} y={real ? Math.min(H - 108, axis + tall * size + 34) : Math.max(44, axis - tall * -size - 16)} size={26} color={c.blue} anchor="middle" halo={c.bg}>
          image
        </Label>
      )}
      <Label x={W / 2} y={H - 58} size={29} color={c.blue} anchor="middle">
        {inView || !real ? how : "the image is a long way off"}
      </Label>
      <Label x={W / 2} y={H - 24} size={25} color={c.ink} anchor="middle" opacity={0.75}>
        that’s how {use} works
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

/** Electric and magnetic fields at right angles to each other and to the way the light goes, drawn in perspective. */
export const emWave: Sim = (s) => {
  const { W, H, c, t, freq } = s;
  const [x0, y0, x1, y1] = [54, H * 0.6, W - 74, H * 0.45];
  const waves = 2.3 * freq;
  const amp = 122;
  const depth: Pt = [-0.52, 0.5]; // towards the viewer
  const at = (u: number): Pt => [lerp(x0, x1, u), lerp(y0, y1, u)];
  const value = (u: number) => Math.sin(u * waves * TAU - t * 3.1) * smooth(Math.min(1, u * 9)) * smooth(Math.min(1, (1 - u) * 9));
  const count = 84;
  const us = Array.from({ length: count + 1 }, (_, i) => i / count);
  const E = us.map((u): Pt => [at(u)[0], at(u)[1] - amp * value(u)]);
  const B = us.map((u): Pt => [at(u)[0] + depth[0] * amp * 0.86 * value(u), at(u)[1] + depth[1] * amp * 0.86 * value(u)]);
  const spokes = (pts: Pt[], color: string, behind: boolean) =>
    us
      .filter((_, i) => i % 3 === 0)
      .map((u, k) => {
        const v = value(u);
        if (Math.abs(v) < 0.06 || v > 0 === behind) return null;
        const a = at(u);
        const b = pts[k * 3];
        return <line key={k} x1={n(a[0])} y1={n(a[1])} x2={n(b[0])} y2={n(b[1])} stroke={color} strokeWidth={2.6} opacity={0.55} />;
      });
  const one = 1 / waves;
  const [wa, wb] = [at(0.3), at(Math.min(0.94, 0.3 + one))];
  return (
    <>
      <Label x={W * 0.26} y={52} size={29} color={c.orange} anchor="middle">
        electric field
      </Label>
      <Label x={W * 0.2} y={H - 26} size={29} color={c.blue} anchor="middle">
        magnetic field
      </Label>
      <path d={`${line(B)}L${at(1).map(n).join(" ")}L${at(0).map(n).join(" ")}Z`} fill={c.blue} opacity={0.1} />
      {spokes(B, c.blue, true)}
      <path d={line(B)} fill="none" stroke={c.blue} strokeWidth={4.5} strokeLinecap="round" />
      <Arrow from={[x0 - 22, y0 + 4]} to={[x1 + 46, y1 - 8]} color={c.ink} width={3.4} head={17} />
      {spokes(B, c.blue, false)}
      <path d={`${line(E)}L${at(1).map(n).join(" ")}L${at(0).map(n).join(" ")}Z`} fill={c.orange} opacity={0.1} />
      {spokes(E, c.orange, true)}
      {spokes(E, c.orange, false)}
      <path d={line(E)} fill="none" stroke={c.orange} strokeWidth={5} strokeLinecap="round" />
      {!s.still &&
        [0, 1].map((k) => {
          const u = ((t * 3.1) / (waves * TAU) + k / Math.max(1, Math.round(waves))) % 1;
          const p = at(u);
          return <g key={k} opacity={n(Math.sin(Math.PI * u))}><Spark x={p[0]} y={p[1]} r={7} color="#f59e0b" core="#fffbeb" /></g>;
        })}
      <g stroke={c.accent} strokeWidth={3} strokeLinecap="round" fill="none">
        <path d={`M${n(wa[0])} 82v14M${n(wb[0])} 82v14M${n(wa[0])} 89H${n(wb[0])}`} />
      </g>
      <Label x={(wa[0] + wb[0]) / 2 + (freq > 1.3 ? 90 : 0)} y={76} size={25} color={c.accent} anchor="middle">
        one wavelength
      </Label>
      <Label x={W - 26} y={H - 60} size={27} color={c.ink} anchor="end">
        300,000 km every second
      </Label>
      <Label x={W - 26} y={H - 26} size={25} color={c.ink} anchor="end" opacity={0.75}>
        {freq > 1.3 ? "shorter waves: bluer light" : freq < 0.8 ? "longer waves: redder light" : "the two fields keep each other going"}
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

const AIMS = [30, 45, 60, 75];

/** Sideways and up-and-down motion don't affect each other: one is steady, the other is pulled down by gravity. */
export const projectile: Sim = (s) => {
  const { W, H, c, t } = s;
  const ground = H - 74;
  const x0 = 84;
  const g = 250;
  const v = Math.sqrt(Math.min(W - x0 - 74, 2 * (ground - 34)) * g); // so that 45° just fits across, and straight up just fits in
  const cycle = 4.9;
  const round = s.scrub !== null ? 0 : Math.floor(t / cycle);
  const given = setting(s.items, /(\d+)\s*(?:°|deg)/i);
  const aim = s.scrub !== null ? 15 + s.scrub * 68 : given ? Math.min(83, Math.max(12, given)) : s.still ? 45 : AIMS[(round + 1) % AIMS.length];
  const a = (aim * Math.PI) / 180;
  const [vx, vy] = [v * Math.cos(a), v * Math.sin(a)];
  const flight = (2 * vy) / g;
  const pause = 1.1;
  const time = s.still ? flight * 0.68 : s.scrub !== null ? t % (flight + pause) : t % cycle;
  const now = Math.min(flight, time);
  const at = (q: number): Pt => [x0 + vx * q, ground - vy * q + 0.5 * g * q * q];
  const arc = (deg: number) => {
    const b = (deg * Math.PI) / 180;
    const end = (2 * v * Math.sin(b)) / g;
    return Array.from({ length: 41 }, (_, i): Pt => {
      const q = (i / 40) * end;
      return [x0 + v * Math.cos(b) * q, ground - v * Math.sin(b) * q + 0.5 * g * q * q];
    });
  };
  const [bx, by] = at(now);
  const falling = vy - g * now;
  const k = 0.3;
  const beats = Math.floor(now / 0.24);
  const landed = time >= flight;
  return (
    <>
      <rect x={10} y={ground} width={W - 20} height={H - ground - 10} rx={10} fill={c.green} opacity={s.dark ? 0.2 : 0.13} />
      <line x1={10} y1={ground} x2={W - 10} y2={ground} stroke={c.green} strokeWidth={4} strokeLinecap="round" />
      {s.scrub === null && !given &&
        AIMS.map((d, i) => {
          const tried = round >= AIMS.length || ((round + 1) % AIMS.length > i && round > 0) || (i !== (round + 1) % AIMS.length && round > i);
          return d !== aim && tried ? <path key={d} d={line(arc(d))} fill="none" stroke={c.ink} strokeWidth={2} strokeDasharray="3 9" opacity={0.3} /> : null;
        })}
      <path d={line(Array.from({ length: 41 }, (_, i) => at((i / 40) * now)))} fill="none" stroke={c.accent} strokeWidth={3.4} strokeLinecap="round" opacity={0.55} />
      {Array.from({ length: beats + 1 }, (_, i) => {
        const [x, y] = at(i * 0.24);
        return (
          <g key={i}>
            <circle cx={n(x)} cy={n(y)} r={7} fill={c.accent} opacity={0.26} />
            <line x1={n(x)} y1={ground + 7} x2={n(x)} y2={ground + 17} stroke={c.blue} strokeWidth={3} strokeLinecap="round" />
          </g>
        );
      })}
      {/* cannon */}
      <g transform={`rotate(${n(-aim)} ${x0} ${ground - 12})`}>
        <rect x={x0 - 26} y={ground - 28} width={78} height={32} rx={8} fill={s.dark ? "#64748b" : "#334155"} />
        <rect x={x0 + 40} y={ground - 32} width={13} height={40} rx={4} fill={s.dark ? "#94a3b8" : "#1e293b"} />
      </g>
      <circle cx={x0} cy={ground - 9} r={21} fill={s.dark ? "#475569" : "#64748b"} stroke={c.ink} strokeWidth={3} />
      <circle cx={x0} cy={ground - 9} r={6} fill={c.bg} />
      <path d={`M${x0 + 92} ${ground}A92 92 0 0 0 ${n(x0 + 92 * Math.cos(a))} ${n(ground - 92 * Math.sin(a))}`} fill="none" stroke={c.ink} strokeWidth={2.4} strokeDasharray="4 6" opacity={0.6} />
      <Label x={x0 + 122 * Math.cos(a / 2)} y={ground - 122 * Math.sin(a / 2) + 8} size={28} color={c.ink} anchor="middle" halo={c.bg}>
        {Math.round(aim)}°
      </Label>
      {/* speeds */}
      {!landed && (
        <>
          <Arrow from={[bx, by]} to={[bx + vx * k, by]} color={c.blue} width={5} />
          <Arrow from={[bx, by]} to={[bx, by - falling * k]} color={c.orange} width={5} />
          <path d={line([[bx + vx * k, by], [bx + vx * k, by - falling * k], [bx, by - falling * k]])} fill="none" stroke={c.ink} strokeWidth={1.6} strokeDasharray="4 5" opacity={0.4} />
        </>
      )}
      <circle cx={n(bx)} cy={n(by - (landed ? 8 : 0))} r={13} fill={c.accent} stroke="#fff" strokeWidth={2.6} />
      <Label x={W - 24} y={48} size={26} color={c.blue} anchor="end">
        sideways speed: never changes
      </Label>
      <Label x={W - 24} y={80} size={26} color={c.orange} anchor="end">
        up and down: gravity changes it
      </Label>
      <Label x={W / 2} y={H - 24} size={25} color={landed ? c.accent : c.ink} anchor="middle" opacity={landed ? 1 : 0.75}>
        {landed ? `${Math.round(aim)}° goes ${Math.round(100 * Math.sin(2 * a))}% as far as 45°` : "equal steps along the ground, however high it goes"}
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

const STATES = [
  { name: "Solid", what: ["held in place,", "only trembling"], water: "ice: below 0 °C" },
  { name: "Liquid", what: ["close together,", "sliding around"], water: "water: 0 to 100 °C" },
  { name: "Gas", what: ["free and fast,", "far apart"], water: "steam: above 100 °C" },
];
/** Warming up and cooling down again: [seconds, temperature 0..1]. It lingers in each state. */
const WARMING: [number, number][] = [[0, 0.1], [3.5, 0.26], [5.5, 0.44], [8.5, 0.58], [10.8, 0.82], [14, 0.96], [16.5, 0.6], [18.5, 0.42], [20.5, 0.1]];

/** The same particles throughout: only how fast they move changes. */
export const statesOfMatter: Sim = (s) => {
  const { W, H, c, t } = s;
  const temp = s.scrub ?? (s.still ? 0.5 : keyed(WARMING, t));
  const [bx, by, bw, bh] = [34, 40, W * 0.56, 318];
  const r = 12.5;
  const cols = 8;
  const rows = 6;
  const state = temp < 0.34 ? 0 : temp < 0.68 ? 1 : 2;
  const tone = [c.blue, c.purple, c.red][state];
  const floor = by + bh - r - 4;
  const px = bx + bw + 76;
  const flame = clamp01((temp - 0.12) * 1.3);

  /** Where particle i of the liquid is: most go round the outside of their half, the rest shuffle inside it. */
  const half = (cols * rows) / 2;
  const width = (bw - 6 * r) / 2; // of a whirl, between centres
  const whirl = (i: number): Pt => {
    const side = i % 2; // left, right
    const k = Math.floor(i / 2);
    const outside = 18;
    const speed = 9 + temp * 26;
    const jig = 2.2 + temp * 2;
    const wobble: Pt = [Math.sin(t * 5.1 + i * 2.4) * jig, Math.cos(t * 4.6 + i * 1.7) * jig];
    let x: number;
    let y: number;
    if (k < outside) {
      const [w, h] = [width, 4.2 * r];
      const around = 2 * (w + h);
      let d = ((k / outside) * around + t * speed) % around;
      if (d < w) [x, y] = [d, 0];
      else if ((d -= w) < h) [x, y] = [w, d];
      else if ((d -= h) < w) [x, y] = [w - d, h];
      else [x, y] = [0, h - (d - w)];
    } else {
      const spread = width - 4.6 * r;
      [x, y] = [2.3 * r + ((k - outside + 0.5) / (half - outside)) * spread + Math.sin(t * 0.7 + side * 2) * 7, 2.1 * r];
    }
    return [bx + 2 * r - 4 + (side ? width + 2.3 * r + (width - x) : x) + wobble[0], floor - y + wobble[1] * 0.6 + (y > 3 * r ? Math.sin(t * 1.6 + x / 40) * 3 : 0)];
  };
  return (
    <>
      <path d={`M${bx} ${by}V${by + bh}H${n(bx + bw)}V${by}`} fill={tone} fillOpacity={0.05} stroke={c.ink} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
      <path d={`M${bx - 8} ${by}H${n(bx + bw + 8)}`} stroke={c.ink} strokeWidth={5} strokeLinecap="round" opacity={0.8} />
      {Array.from({ length: cols * rows }, (_, i) => {
        const rnd = mulberry32(i * 503 + 11);
        const [p1, p2, p3, p4, p5] = [rnd(), rnd(), rnd(), rnd(), rnd()];
        const row = Math.floor(i / cols);
        const col = i % cols;
        // Solid: a neat stack, trembling more as it warms.
        const shake = 0.6 + temp * 9;
        const sx = bx + bw / 2 + (col - (cols - 1) / 2 + (row % 2 ? 0.25 : -0.25)) * r * 2.15 + Math.sin(t * (17 + p1 * 9) + p2 * 9) * shake * 0.5;
        const sy = floor - row * r * 1.9 + Math.cos(t * (16 + p2 * 9) + p1 * 9) * shake * 0.5;
        // Liquid: shoulder to shoulder along the bottom, sliding round in two slow whirls.
        const [lx, ly] = whirl(i);
        // Gas: straight lines, bouncing off the walls.
        const fast = 190 + p1 * 190;
        const dir = p2 * TAU;
        const gx = bx + r + 4 + reflect(p3 * bw + Math.cos(dir) * fast * t, bw - r * 2 - 8);
        const gy = by + r + 4 + reflect(p4 * bh + Math.sin(dir) * fast * t, bh - r * 2 - 8);
        // They don't all change at once: the top layer goes first.
        const early = (1 - row / rows) * 0.06 + p5 * 0.05;
        const melted = smooth((temp - 0.28 - early * 0.8) / 0.09);
        const boiled = smooth((temp - 0.59 - early) / 0.1);
        const x = lerp(lerp(sx, lx, melted), gx, boiled);
        const y = lerp(lerp(sy, ly, melted), gy, boiled);
        const col2 = mix(c.blue, c.red, clamp01(temp * 0.75 + boiled * 0.3));
        return (
          <g key={i}>
            <circle cx={n(x)} cy={n(y)} r={r} fill={col2} stroke={s.dark ? "rgba(255,255,255,0.4)" : "#fff"} strokeWidth={1.6} />
            <circle cx={n(x - 4)} cy={n(y - 4)} r={3.4} fill="#fff" opacity={0.6} />
          </g>
        );
      })}
      {/* heat from below */}
      {Array.from({ length: 7 }, (_, i) => {
        const x = bx + ((i + 0.5) / 7) * bw;
        const h = (20 + 16 * Math.sin(t * 9 + i * 2.1) ** 2) * flame + 4;
        return (
          <g key={i} opacity={n(0.3 + flame * 0.7)}>
            <path d={`M${n(x - 11)} ${H - 34}Q${n(x - 12)} ${n(H - 34 - h * 0.5)} ${n(x)} ${n(H - 34 - h - 12)}Q${n(x + 12)} ${n(H - 34 - h * 0.5)} ${n(x + 11)} ${H - 34}Z`} fill="#f97316" />
            <path d={`M${n(x - 5)} ${H - 34}Q${n(x - 5)} ${n(H - 34 - h * 0.4)} ${n(x)} ${n(H - 34 - h * 0.7 - 4)}Q${n(x + 5)} ${n(H - 34 - h * 0.4)} ${n(x + 5)} ${H - 34}Z`} fill="#fde047" />
          </g>
        );
      })}
      <line x1={bx} y1={H - 28} x2={n(bx + bw)} y2={H - 28} stroke={c.ink} strokeWidth={5} strokeLinecap="round" opacity={0.7} />
      {/* thermometer */}
      <rect x={n(px - 46)} y={48} width={22} height={262} rx={11} fill={s.dark ? "#0f172a" : "#fff"} stroke={c.ink} strokeWidth={3} />
      <circle cx={n(px - 35)} cy={322} r={21} fill={c.red} stroke={c.ink} strokeWidth={3} />
      <rect x={n(px - 40)} y={n(300 - 238 * temp)} width={10} height={n(238 * temp + 12)} rx={5} fill={c.red} />
      {[0.34, 0.68].map((k) => (
        <line key={k} x1={n(px - 24)} y1={n(300 - 238 * k)} x2={n(px - 12)} y2={n(300 - 238 * k)} stroke={c.ink} strokeWidth={3} />
      ))}
      <Label x={px} y={104} size={48} color={tone}>
        {STATES[state].name}
      </Label>
      {STATES[state].what.map((l, i) => (
        <Label key={l} x={px} y={150 + i * 32} size={28} color={c.ink} room={W - px - 14}>
          {l}
        </Label>
      ))}
      <Label x={px} y={246} size={25} color={c.ink} opacity={0.7} room={W - px - 14}>
        {STATES[state].water}
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

/** Each pendulum is a little shorter, so in a minute it makes exactly one more swing than its neighbour: they fall out of step and back in. */
export const pendulumWave: Sim = (s) => {
  const { W, H, c, t, freq } = s;
  const count = 15;
  const cycle = 60;
  const fewest = 34; // swings a minute
  const time = (s.still ? 6 : t + 0.4) * freq;
  const longest = 318;
  const reach = 84; // all are let go from the same distance to the side
  const colors = [c.blue, c.purple, c.red, c.orange, c.green];
  const [x0, beam] = [W * 0.21, 44];
  const [left, right, mid] = [W * 0.45, W - 40, H * 0.46];
  const bobs = Array.from({ length: count }, (_, k) => {
    const back = k / (count - 1);
    const swings = fewest + k;
    const length = longest * (fewest / swings) ** 2; // the time of a swing grows with the square root of the length
    const off = reach * Math.cos((TAU * swings * time) / cycle);
    const f = back * 3.999;
    return { back, off, x: x0 + off, y: beam + Math.sqrt(length * length - off * off), above: [lerp(left, right, back), mid + off] as Pt, color: mix(colors[Math.floor(f)], colors[Math.floor(f) + 1], f % 1) };
  });
  const bob = (x: number, y: number, r: number, color: string) => (
    <>
      <circle cx={n(x)} cy={n(y)} r={n(r)} fill={color} stroke={s.dark ? "rgba(255,255,255,0.65)" : "#fff"} strokeWidth={2} />
      <circle cx={n(x - r * 0.32)} cy={n(y - r * 0.32)} r={n(r * 0.27)} fill="#fff" opacity={0.7} />
    </>
  );
  // A smooth curve through the bobs, seen from above.
  const curve = bobs.map(({ above: [x, y] }, i) => {
    if (!i) return `M${n(x)} ${n(y)}`;
    const [px, py] = bobs[i - 1].above;
    const at = (j: number) => bobs[Math.min(count - 1, Math.max(0, j))].above;
    const third = (x - px) / 3;
    return `C${n(px + third)} ${n(py + (at(i)[1] - at(i - 2)[1]) / 6)} ${n(x - third)} ${n(y - (at(i + 1)[1] - at(i - 1)[1]) / 6)} ${n(x)} ${n(y)}`;
  });
  const phase = time % cycle;
  return (
    <>
      {[...bobs].reverse().map((b) => (
        <line key={b.back} x1={n(x0)} y1={beam} x2={n(b.x)} y2={n(b.y)} stroke={c.ink} strokeWidth={1.7} opacity={0.3} />
      ))}
      <rect x={n(x0 - 74)} y={beam - 13} width={148} height={17} rx={8} fill={c.ink} />
      {[...bobs].reverse().map((b) => (
        <g key={b.back}>{bob(b.x, b.y, 15 - b.back * 3.5, b.color)}</g>
      ))}
      <Label x={x0} y={H - 24} size={26} color={c.ink} anchor="middle">
        from the end
      </Label>
      <line x1={n(W * 0.385)} y1={40} x2={n(W * 0.385)} y2={H - 40} stroke={c.ink} strokeWidth={1.6} opacity={0.18} />
      <rect x={n(left - 16)} y={n(mid - 5)} width={n(right - left + 32)} height={10} rx={5} fill={c.ink} opacity={0.3} />
      {bobs.map((b) => (
        <line key={b.back} x1={n(b.above[0])} y1={n(mid)} x2={n(b.above[0])} y2={n(b.above[1])} stroke={c.ink} strokeWidth={1.7} opacity={0.3} />
      ))}
      <path d={curve.join("")} fill="none" stroke={c.accent} strokeWidth={4} strokeLinecap="round" opacity={0.45} />
      {bobs.map((b) => (
        <g key={b.back}>{bob(b.above[0], b.above[1], 13, b.color)}</g>
      ))}
      <Label x={left - 12} y={mid + reach + 62} size={25} color={c.ink} opacity={0.75}>
        longest: slowest
      </Label>
      <Label x={right + 12} y={mid + reach + 62} size={25} color={c.ink} anchor="end" opacity={0.75}>
        shortest: quickest
      </Label>
      <Label x={(left + right) / 2} y={62} size={28} color={c.accent} anchor="middle">
        {phase < 2 || phase > cycle - 1.5 ? "all in step" : phase > 28.6 && phase < 31.4 ? "every other one in step" : "they drift apart into a wave"}
      </Label>
      <Label x={(left + right) / 2} y={H - 24} size={26} color={c.ink} anchor="middle">
        from above
      </Label>
    </>
  );
};
