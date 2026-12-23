"use client";

import { clamp01, smooth } from "@/lib/board/anim";
import { mulberry32 } from "@/lib/board/random";
import { Arrow, Label, line, mix, n, Spark, TAU, type Pt, type Sim } from "./kit";

const DEG = Math.PI / 180;
const SUN = "#fbbf24";
const NIGHT = "#0b1224";

function Sun({ x, y, r, t }: { x: number; y: number; r: number; t: number }) {
  return (
    <g>
      <circle cx={n(x)} cy={n(y)} r={n(r * 1.75)} fill={SUN} opacity={0.14} />
      <circle cx={n(x)} cy={n(y)} r={n(r * (1.36 + 0.05 * Math.sin(t * 2)))} fill={SUN} opacity={0.26} />
      <g transform={`rotate(${n(t * 9)} ${n(x)} ${n(y)})`} stroke="#f59e0b" strokeWidth={n(r * 0.11)} strokeLinecap="round">
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i * TAU) / 12;
          const out = r * (i % 2 ? 1.42 : 1.6);
          return <line key={i} x1={n(x + r * 1.18 * Math.cos(a))} y1={n(y + r * 1.18 * Math.sin(a))} x2={n(x + out * Math.cos(a))} y2={n(y + out * Math.sin(a))} />;
        })}
      </g>
      <circle cx={n(x)} cy={n(y)} r={n(r)} fill={SUN} stroke="#f59e0b" strokeWidth={2.5} />
      <circle cx={n(x - r * 0.3)} cy={n(y - r * 0.32)} r={n(r * 0.3)} fill="#fef3c7" opacity={0.75} />
    </g>
  );
}

/**
 * The unlit part of a ball of radius r at the origin. (dx, dy) points to the
 * light on screen; `facing` is how much of the light comes from the viewer's
 * side (1 = all of it, so the ball looks fully lit).
 */
function darkSide(r: number, dx: number, dy: number, facing: number): { d: string; turn: number } {
  const k = n(r * Math.min(1, Math.abs(facing)));
  return { d: `M0 ${-r}A${r} ${r} 0 0 0 0 ${r}A${k} ${r} 0 0 ${facing > 0 ? 1 : 0} 0 ${-r}Z`, turn: n((Math.atan2(dy, dx) * 180) / Math.PI) };
}

/* ------------------------------------------------------------------ */

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const TILT = 23.44;

/** Earth's axis keeps pointing the same way as it goes round, so each half of the year a different hemisphere leans towards the sun. */
export const seasons: Sim = (s) => {
  const { W, H, c, t } = s;
  const year = s.scrub !== null ? Math.min(0.999, s.scrub) : s.still ? 0.47 : (t / 20 + 0.3) % 1;
  // Midwinter (21 December) on the right; anticlockwise, as seen from above the north pole.
  const angle = (year - 0.972) * TAU;
  const [cx, cy, rx, ry] = [W * 0.335, H * 0.5, W * 0.255, H * 0.315];
  const place = (a: number): Pt => [cx + rx * Math.cos(a), cy - ry * Math.sin(a)];
  const [ex, ey] = place(angle);
  const slope = ry / rx; // how steeply we look down on the orbit
  const near = 1 - 0.14 * Math.sin(angle);
  const R = 31 * near;
  const shade = darkSide(R, -Math.cos(angle), Math.sin(angle) * slope, Math.sin(angle) * Math.sqrt(1 - slope * slope));

  const month = Math.floor(year * 12);
  const season = ["Winter", "Winter", "Spring", "Spring", "Spring", "Summer", "Summer", "Summer", "Autumn", "Autumn", "Autumn", "Winter"][month];
  const tone = { Winter: c.blue, Spring: c.green, Summer: c.orange, Autumn: c.red }[season]!;
  // Noon and day length at 45° north.
  const declination = -TILT * Math.cos(angle);
  const height = 45 + declination;
  const hours = (24 / Math.PI) * Math.acos(-Math.tan(45 * DEG) * Math.tan(declination * DEG));

  const px = W * 0.68;
  const pw = W - px - 24;
  const ground = 322;
  const beam = 44;
  const patch = beam / Math.sin(height * DEG);
  const mid = px + pw * 0.56;
  const back = 170 / Math.tan(height * DEG);

  const earth = (
    <g transform={`translate(${n(ex)} ${n(ey)})`}>
      <g transform={`rotate(${TILT})`}>
        <line y1={n(-R * 1.6)} y2={n(R * 1.6)} stroke={c.ink} strokeWidth={3} strokeLinecap="round" />
        <circle r={n(R)} fill="#2f80ed" />
        <clipPath id={s.id("earth")}>
          <circle r={n(R)} />
        </clipPath>
        <g clipPath={`url(#${s.id("earth")})`} fill="#4ade80">
          {[0, 1, 2, 3].map((i) => {
            const u = ((t * 0.16 + i / 4) % 1) * 2 - 0.5;
            return <ellipse key={i} cx={n((u - 0.5) * R * 2.4)} cy={n([-0.35, 0.3, -0.1, 0.45][i] * R)} rx={n(R * 0.42)} ry={n(R * [0.3, 0.26, 0.2, 0.2][i])} />;
          })}
          <ellipse cy={n(-R * 1.02)} rx={n(R * 0.6)} ry={n(R * 0.3)} fill="#f8fafc" />
        </g>
        <line x1={n(-R)} x2={n(R)} stroke="#fff" strokeWidth={1.6} strokeDasharray="4 4" opacity={0.8} />
      </g>
      <path d={shade.d} transform={`rotate(${shade.turn})`} fill={NIGHT} opacity={0.62} />
      <circle r={n(R)} fill="none" stroke={c.ink} strokeWidth={1.6} opacity={0.5} />
    </g>
  );

  return (
    <>
      <ellipse cx={n(cx)} cy={n(cy)} rx={n(rx)} ry={n(ry)} fill="none" stroke={c.ink} strokeWidth={2.2} strokeDasharray="7 8" opacity={0.36} />
      {[
        [0, "December", 0, 58],
        [Math.PI / 2, "March", 0, -30],
        [Math.PI, "June", 0, 58],
        [(3 * Math.PI) / 2, "September", 0, 48],
      ].map(([a, name, dx, dy]) => {
        const [x, y] = place(a as number);
        // Markers make way for Earth as it comes by.
        const away = clamp01((0.8 - Math.cos(angle - (a as number))) / 0.16);
        return (
          <g key={name} opacity={n(away)}>
            <g transform={`translate(${n(x)} ${n(y)}) rotate(${TILT})`} opacity={0.42} stroke={c.ink} fill="none" strokeWidth={2}>
              <circle r={14} />
              <line y1={-23} y2={23} />
            </g>
            <Label x={x + (dx as number)} y={y + (dy as number) + ((dy as number) > 0 ? 8 : -8)} size={23} color={c.ink} opacity={0.6} anchor="middle">
              {name}
            </Label>
          </g>
        );
      })}
      {/* sunlight on its way */}
      {[-0.55, 0, 0.55].map((k) => {
        const far = Math.hypot(ex - cx, ey - cy);
        const [ux, uy] = [(ex - cx) / far, (ey - cy) / far];
        const [ox, oy] = [-uy * R * k, ux * R * k];
        return <line key={k} x1={n(cx + ux * 62 + ox)} y1={n(cy + uy * 62 + oy)} x2={n(ex - ux * R * 1.12 + ox)} y2={n(ey - uy * R * 1.12 + oy)} stroke="#f59e0b" strokeWidth={3} strokeDasharray="9 9" strokeDashoffset={n(-t * 34)} strokeLinecap="round" opacity={0.75} />;
      })}
      {Math.sin(angle) > 0 && earth}
      <Sun x={cx} y={cy} r={36} t={t} />
      {Math.sin(angle) <= 0 && earth}

      {/* what it means on the ground */}
      <line x1={n(px - 14)} y1={34} x2={n(px - 14)} y2={H - 34} stroke={c.ink} strokeWidth={1.6} opacity={0.16} />
      <Label x={px + pw / 2} y={62} size={40} color={tone} anchor="middle">
        {season}
      </Label>
      <Label x={px + pw / 2} y={92} size={23} color={c.ink} anchor="middle" opacity={0.7}>
        in the north · {MONTHS[month]}
      </Label>
      <clipPath id={s.id("sky")}>
        <rect x={n(px)} y={108} width={n(pw)} height={ground - 108} rx={12} />
      </clipPath>
      <g clipPath={`url(#${s.id("sky")})`}>
        <rect x={n(px)} y={108} width={n(pw)} height={ground - 108} fill={c.blue} opacity={s.dark ? 0.16 : 0.08} />
        <polygon points={`${n(mid - patch / 2)},${ground} ${n(mid + patch / 2)},${ground} ${n(mid + patch / 2 - back * 1.5)},${ground - 255} ${n(mid - patch / 2 - back * 1.5)},${ground - 255}`} fill={SUN} opacity={0.34} />
        {[-0.5, 0, 0.5].map((k) => (
          <Arrow key={k} from={[mid + k * patch * 0.94 - back, ground - 170]} to={[mid + k * patch * 0.94, ground - 4]} color="#f59e0b" width={3.4} head={11} />
        ))}
      </g>
      <line x1={n(px)} y1={ground} x2={n(px + pw)} y2={ground} stroke={c.ink} strokeWidth={3.2} strokeLinecap="round" />
      <line x1={n(mid - patch / 2)} y1={ground + 6} x2={n(mid + patch / 2)} y2={ground + 6} stroke="#f59e0b" strokeWidth={7} strokeLinecap="round" />
      <Label x={px + pw / 2} y={ground + 38} size={24} color={c.ink} anchor="middle">
        noon sun {Math.round(height)}° high
      </Label>
      <rect x={n(px)} y={ground + 60} width={n(pw)} height={20} rx={10} fill={NIGHT} opacity={s.dark ? 0.85 : 0.72} />
      <rect x={n(px + (pw * (1 - hours / 24)) / 2)} y={ground + 60} width={n((pw * hours) / 24)} height={20} rx={10} fill={SUN} />
      <Label x={px + pw / 2} y={ground + 108} size={24} color={c.ink} anchor="middle">
        {Math.round(hours)} hours of daylight
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

const PHASES = ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"];
const MOONLIGHT = "#f4efdf";

/** The lit part of the moon as seen from the northern half of Earth. `age` runs 0..1 from one new moon to the next. */
function litMoon(r: number, age: number): string {
  const waxing = age < 0.5;
  const k = Math.cos(age * TAU);
  const rx = n(r * Math.abs(k));
  // The edge between day and night bulges one way for a crescent and the other for a gibbous moon.
  const crescent = k > 0;
  return `M0 ${-r}A${r} ${r} 0 0 ${waxing ? 1 : 0} 0 ${r}A${rx} ${r} 0 0 ${waxing === crescent ? 0 : 1} 0 ${-r}Z`;
}

/** Half of the moon is always lit; how much of that half we see depends on where it is on its way round us. */
export const moonPhases: Sim = (s) => {
  const { W, H, c, t } = s;
  const age = s.scrub !== null ? Math.min(0.999, s.scrub) : s.still ? 0.3 : (t / 16 + 0.06) % 1;
  const [cx, cy, r] = [W * 0.36, H * 0.52, 150];
  // The sun is far away on the left; the moon starts between it and us and goes round anticlockwise.
  const at = (a: number): Pt => [cx + r * Math.cos(Math.PI + a * TAU), cy - r * Math.sin(Math.PI + a * TAU)];
  const [mx, my] = at(age);
  const phase = PHASES[Math.floor(((age + 1 / 16) % 1) * 8)];
  const px = W * 0.67;
  const pw = W - px - 26;
  const [vx, vy] = [px + pw / 2, 190];
  const R = Math.min(88, pw * 0.36);
  const halfLit = (x: number, y: number, rad: number, opacity: number) => (
    <g transform={`translate(${n(x)} ${n(y)})`} opacity={opacity}>
      <circle r={rad} fill={s.dark ? "#33405c" : "#475569"} />
      <path d={`M0 ${-rad}A${rad} ${rad} 0 0 0 0 ${rad}Z`} fill={MOONLIGHT} />
      <circle r={rad} fill="none" stroke={c.ink} strokeWidth={1.6} opacity={0.55} />
    </g>
  );
  return (
    <>
      {[0, 1, 2, 3, 4].map((i) => {
        const y = 92 + i * 74;
        const run = (t * 0.55 + i * 0.27) % 1;
        return (
          <g key={i}>
            <Arrow from={[26, y]} to={[W * 0.115, y]} color="#f59e0b" width={4} />
            <circle cx={n(26 + (W * 0.115 - 26) * run)} cy={y} r={4.5} fill={SUN} opacity={Math.sin(Math.PI * run)} />
          </g>
        );
      })}
      <Label x={26} y={56} size={26} color={s.dark ? SUN : "#b45309"}>
        Sunlight
      </Label>
      <circle cx={n(cx)} cy={n(cy)} r={r} fill="none" stroke={c.ink} strokeWidth={2} strokeDasharray="6 8" opacity={0.34} />
      {Array.from({ length: 8 }, (_, i) => {
        const [x, y] = at(i / 8);
        return <g key={i}>{halfLit(x, y, 11, Math.hypot(x - mx, y - my) < 40 ? 0 : 0.34)}</g>;
      })}
      <line x1={n(cx)} y1={n(cy)} x2={n(mx)} y2={n(my)} stroke={c.accent} strokeWidth={2.6} strokeDasharray="5 7" opacity={0.75} />
      <g transform={`translate(${n(cx)} ${n(cy)})`}>
        <circle r={31} fill="#2f80ed" />
        <path d="M-20 -14q10 -10 20 -4t8 12t-14 6t-14 -14ZM4 10q10 -4 16 2t-6 12t-10 -14Z" fill="#4ade80" />
        <path d="M0 -31A31 31 0 0 1 0 31Z" fill={NIGHT} opacity={0.5} />
        <circle r={31} fill="none" stroke={c.ink} strokeWidth={1.6} opacity={0.5} />
      </g>
      <Label x={cx} y={cy + 62} size={24} color={c.ink} anchor="middle" halo={c.bg}>
        Earth
      </Label>
      {halfLit(mx, my, 20, 1)}

      <rect x={n(px)} y={34} width={n(pw)} height={312} rx={18} fill={NIGHT} />
      {Array.from({ length: 22 }, (_, i) => {
        const rnd = mulberry32(i * 97 + 5);
        const [a, b] = [px + 12 + rnd() * (pw - 24), 46 + rnd() * 288];
        if (Math.hypot(a - vx, b - vy) < R + 12) return null;
        return <circle key={i} cx={n(a)} cy={n(b)} r={n(1 + rnd() * 1.4)} fill="#e2e8f0" opacity={n(0.4 + 0.4 * Math.sin(t * 1.6 + i * 2))} />;
      })}
      <g transform={`translate(${n(vx)} ${n(vy)})`}>
        <circle r={n(R)} fill="#222b42" />
        <clipPath id={s.id("lit")}>
          <path d={litMoon(R, age)} />
        </clipPath>
        <g clipPath={`url(#${s.id("lit")})`}>
          <circle r={n(R)} fill={MOONLIGHT} />
          {[[-0.32, -0.3, 0.2], [0.22, -0.12, 0.26], [-0.1, 0.34, 0.17], [0.42, 0.4, 0.13], [-0.52, 0.16, 0.12], [0.1, -0.6, 0.12]].map(([a, b, k]) => (
            <circle key={a} cx={n(a * R)} cy={n(b * R)} r={n(k * R)} fill="#d8d0b8" />
          ))}
        </g>
      </g>
      <Label x={vx} y={324} size={23} color="#cbd5e1" anchor="middle">
        seen from the ground
      </Label>
      <Label x={vx} y={388} size={34} color={c.accent} anchor="middle">
        {phase}
      </Label>
      <Label x={vx} y={420} size={24} color={c.ink} anchor="middle" opacity={0.75}>
        day {Math.floor(age * 29.5) + 1} of 29
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

/** The shadow cones come from the lines that graze both the sun and the moon. */
export const eclipse: Sim = (s) => {
  const { W, H, c, t } = s;
  // It lingers around the moment that matters.
  const run = s.scrub !== null ? s.scrub * 2 - 1 : s.still ? 0.03 : ((t / 11 + 0.12) % 1) * 2 - 1;
  const off = Math.sign(run) * Math.abs(run) ** 1.7 * 104;
  const yc = H * 0.46;
  const [xs, Rs] = [W * 0.105, 66];
  const [xm, ym, Rm] = [W * 0.47, yc + off, 21];
  const [xe, Re] = [W * 0.655, 44];
  const D = Math.hypot(xm - xs, ym - yc);
  const phi = Math.atan2(ym - yc, xm - xs);
  const at = (x: number, y: number, r: number, a: number): Pt => [x + r * Math.cos(a), y + r * Math.sin(a)];
  // Full shadow: narrows to a point behind the moon.
  const inner = Math.PI / 2 - Math.asin((Rs - Rm) / D);
  const tip = at(xm, ym, (D * Rm) / (Rs - Rm), phi);
  const umbra = [at(xm, ym, Rm, phi + inner), tip, at(xm, ym, Rm, phi - inner)];
  // Part shadow: widens.
  const outer = Math.PI / 2 - Math.asin((Rs + Rm) / D);
  const cross = at(xm, ym, (D * Rm) / (Rs + Rm), phi + Math.PI);
  const reach = (p: Pt): Pt => {
    const k = 460 / Math.hypot(p[0] - cross[0], p[1] - cross[1]);
    return [p[0] + (p[0] - cross[0]) * k, p[1] + (p[1] - cross[1]) * k];
  };
  const [p1, p2] = [at(xm, ym, Rm, phi + Math.PI - outer), at(xm, ym, Rm, phi + Math.PI + outer)];
  const penumbra = [p1, reach(p1), reach(p2), p2];

  // What someone standing on the near side of Earth sees.
  const eye: Pt = [xe - Re, yc];
  const seen = { sun: Rs / Math.hypot(xs - eye[0], yc - eye[1]), moon: Rm / Math.hypot(xm - eye[0], ym - eye[1]) };
  const apart = Math.atan2(ym - eye[1], eye[0] - xm);
  const px = W * 0.79;
  const pw = W - px - 22;
  const [vx, vy] = [px + pw / 2, 176];
  const r = Math.min(46, pw * 0.3);
  const scale = r / seen.sun;
  const gap = Math.abs(apart);
  const covered = clamp01((seen.sun + seen.moon - gap) / (2 * seen.sun));
  const total = gap < seen.moon - seen.sun;
  const word = total ? "Total eclipse" : covered > 0 ? "Partly covered" : "No eclipse";
  const sky = mix("#7cc4f5", "#0b1224", total ? 1 : covered * 0.75);
  return (
    <>
      <clipPath id={s.id("box")}>
        <rect width={n(px - 14)} height={H} rx={18} />
      </clipPath>
      <g clipPath={`url(#${s.id("box")})`}>
        <polygon points={[[xs, yc - Rs], [xm, ym - Rm], [xm, ym + Rm], [xs, yc + Rs]].map((p) => p.map(n).join(",")).join(" ")} fill={SUN} opacity={0.16} />
        <path d={line(penumbra, true)} fill={c.ink} opacity={s.dark ? 0.1 : 0.13} />
        <path d={line(umbra, true)} fill={s.dark ? "#000" : NIGHT} opacity={s.dark ? 0.75 : 0.6} />
        <Sun x={xs} y={yc} r={Rs * 0.92} t={t} />
        <line x1={n(xm)} y1={36} x2={n(xm)} y2={H - 84} stroke={c.ink} strokeWidth={2} strokeDasharray="5 8" opacity={0.3} />
        <g transform={`translate(${n(xe)} ${n(yc)})`}>
          <circle r={Re} fill="#2f80ed" />
          <path d="M-30 -20q14 -14 28 -6t10 18t-20 8t-18 -20ZM2 14q14 -6 24 2t-8 18t-16 -20Z" fill="#4ade80" />
          <path d={`M0 ${-Re}A${Re} ${Re} 0 0 1 0 ${Re}Z`} fill={NIGHT} opacity={0.52} />
          <circle r={Re} fill="none" stroke={c.ink} strokeWidth={1.8} opacity={0.5} />
        </g>
        {covered > 0.6 && <ellipse cx={n(eye[0] + 5)} cy={n(yc + off * 0.42)} rx={5} ry={9} fill={NIGHT} opacity={0.85} />}
        <circle cx={n(xm)} cy={n(ym)} r={Rm} fill={s.dark ? "#94a3b8" : "#64748b"} stroke={c.ink} strokeWidth={1.6} />
        <path d={`M${n(xm)} ${n(ym - Rm)}A${Rm} ${Rm} 0 0 0 ${n(xm)} ${n(ym + Rm)}Z`} fill={MOONLIGHT} />
      </g>
      <Label x={xs} y={yc + Rs + 74} size={26} color={s.dark ? SUN : "#b45309"} anchor="middle">
        Sun
      </Label>
      <Label x={xm} y={H - 52} size={26} color={c.ink} anchor="middle">
        Moon
      </Label>
      <Label x={xe} y={yc + Re + 40} size={26} color={c.blue} anchor="middle" halo={c.bg}>
        Earth
      </Label>
      <Label x={W * 0.31} y={H - 22} size={22} color={c.ink} anchor="middle" opacity={0.7}>
        (sizes and distances not to scale)
      </Label>
      <rect x={n(px)} y={64} width={n(pw)} height={224} rx={16} fill={sky} />
      <clipPath id={s.id("sky")}>
        <rect x={n(px)} y={64} width={n(pw)} height={224} rx={16} />
      </clipPath>
      <g clipPath={`url(#${s.id("sky")})`}>
        {total &&
          Array.from({ length: 18 }, (_, i) => {
            const a = (i * TAU) / 18 + 0.05 * Math.sin(t + i);
            const len = r * (1.5 + 0.35 * Math.sin(i * 2.4 + t * 0.8));
            return <line key={i} x1={n(vx + r * Math.cos(a))} y1={n(vy + r * Math.sin(a))} x2={n(vx + len * Math.cos(a))} y2={n(vy + len * Math.sin(a))} stroke="#fef9c3" strokeWidth={5} strokeLinecap="round" opacity={0.5} />;
          })}
        <circle cx={n(vx)} cy={n(vy)} r={n(r * 1.3)} fill={SUN} opacity={total ? 0.35 : 0.25} />
        <circle cx={n(vx)} cy={n(vy)} r={n(r)} fill="#fde047" />
        <circle cx={n(vx)} cy={n(vy + apart * scale)} r={n(seen.moon * scale)} fill={mix("#5fa9da", "#0b1224", clamp01(covered * 1.6))} />
      </g>
      <Label x={vx} y={48} size={23} color={c.ink} anchor="middle" opacity={0.75}>
        what you see
      </Label>
      <Label x={vx} y={328} size={29} color={total ? c.accent : c.ink} anchor="middle">
        {word}
      </Label>
    </>
  );
};

/* ------------------------------------------------------------------ */

/** Light goes at the same speed for everyone. In a clock that flies past, it has further to go between ticks, so the clock runs slow. */
export const lightClock: Sim = (s) => {
  const { W, H, c, t } = s;
  const speed = s.scrub !== null ? s.scrub * 0.95 : 0.8;
  const slower = 1 / Math.sqrt(1 - speed * speed);
  const [top, bottom] = [112, 330];
  const gap = bottom - top - 24;
  const light = 330; // units per second, in both clocks
  const T = s.still ? 2.1 : t % 14;
  const tick = (2 * gap) / light;

  /** Where the light is in its up-and-down trip, and how many trips it has made. */
  const bounce = (time: number, period: number) => {
    const u = (time / period) % 1;
    return { y: bottom - 12 - gap * (u < 0.5 ? u * 2 : 2 - u * 2), turn: u < 0.5 ? 0 : 0.5, ticks: Math.floor(time / period), u };
  };
  const rest = bounce(T, tick);
  const moving = bounce(T, tick * slower);

  const x0 = W * 0.15;
  const [from, to] = [W * 0.36, W * 0.94];
  const span = to - from;
  const v = speed * light;
  const x1 = v > 1 ? from + ((v * T) % span) : W * 0.6;
  // Its zigzag so far on this pass.
  const trail: Pt[] = [];
  if (v > 1) {
    const began = T - (x1 - from) / v;
    const half = (tick * slower) / 2;
    trail.push([from, bounce(Math.max(0, began), tick * slower).y]);
    for (let k = Math.ceil(began / half); k * half < T; k++) trail.push([from + (k * half - began) * v, k % 2 ? top + 12 : bottom - 12]);
    trail.push([x1, moving.y]);
  }
  const clock = (x: number, y: number, color: string) => (
    <g>
      <rect x={n(x - 40)} y={top - 14} width={80} height={bottom - top + 28} rx={12} fill={color} fillOpacity={s.dark ? 0.1 : 0.06} stroke={color} strokeWidth={2.2} strokeOpacity={0.55} />
      <rect x={n(x - 32)} y={top - 4} width={64} height={11} rx={4} fill={color} />
      <rect x={n(x - 32)} y={bottom - 7} width={64} height={11} rx={4} fill={color} />
      <Spark x={x} y={y} r={8.5} color="#f59e0b" core="#fffbeb" glow={0.32} />
    </g>
  );
  const count = (x: number, k: number, u: number, color: string) => (
    <Label x={x} y={bottom + 60} size={36} color={color} anchor="middle" opacity={n(0.75 + 0.25 * (1 - smooth(u * 4)))}>
      {k} {k === 1 ? "tick" : "ticks"}
    </Label>
  );
  return (
    <>
      <Label x={x0} y={62} size={29} color={c.blue} anchor="middle">
        At rest
      </Label>
      <line x1={n(x0)} y1={top + 12} x2={n(x0)} y2={bottom - 12} stroke="#f59e0b" strokeWidth={3} strokeDasharray="5 8" opacity={0.55} />
      {clock(x0, rest.y, c.blue)}
      {count(x0, rest.ticks, rest.u, c.blue)}
      <line x1={n(W * 0.27)} y1={52} x2={n(W * 0.27)} y2={H - 40} stroke={c.ink} strokeWidth={1.6} opacity={0.18} />
      <Label x={W * 0.63} y={62} size={29} color={c.accent} anchor="middle">
        {speed < 0.02 ? "Not moving yet" : `Flying past at ${Math.round(speed * 100)}% of light speed`}
      </Label>
      {trail.length > 1 && <path d={line(trail)} fill="none" stroke="#f59e0b" strokeWidth={3} strokeDasharray="5 8" strokeLinejoin="round" opacity={0.6} />}
      {clock(x1, moving.y, c.accent)}
      {speed > 0.02 && <Arrow from={[x1 + 46, (top + bottom) / 2]} to={[x1 + 46 + 52 * speed, (top + bottom) / 2]} color={c.accent} width={4.5} />}
      {count(W * 0.63, moving.ticks, moving.u, c.accent)}
      <Label x={W * 0.63} y={H - 26} size={25} color={c.ink} anchor="middle" opacity={0.8}>
        {speed < 0.02 ? "both tick together" : `longer path, same speed of light: ${slower.toFixed(1)}× slower`}
      </Label>
    </>
  );
};
