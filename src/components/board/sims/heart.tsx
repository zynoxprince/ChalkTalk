"use client";

import { clamp01, smooth } from "@/lib/board/anim";
import { pointAlong } from "@/lib/board/path";
import { Label, line, mix, n, Spark, through, type Pt, type Sim } from "./kit";

/** One heartbeat on the monitor: the atria fire (P), the ventricles fire (QRS), and recharge (T). */
const beat = (p: number) => {
  const bump = (at: number, high: number, wide: number) => high * Math.exp(-(((p - at) / wide) ** 2));
  return bump(0.07, 0.15, 0.028) + bump(0.186, -0.12, 0.01) + bump(0.207, 1, 0.013) + bump(0.231, -0.27, 0.012) + bump(0.43, 0.28, 0.05);
};
/** A squeeze between two moments of the beat: quick to close, easy to let go. */
const squeeze = (p: number, from: number, to: number) => {
  const u = clamp01((p - from) / (to - from));
  return smooth(u / 0.35) * (1 - smooth((u - 0.6) / 0.4));
};

// Seen from the front, so the heart's right side is on the left. In: from the body and the lungs. Out: to the lungs and the body.
const UPPER_VEIN = through([[-84, -196], [-84, -140], [-78, -70]]);
const LOWER_VEIN = through([[-128, 176], [-126, 90], [-118, 10], [-84, -34]]);
const TO_LUNGS = through([[-34, 34], [-24, -30], [-20, -96], [-34, -148], [-34, -196]]);
const FROM_LUNGS = through([[186, -72], [140, -74], [70, -58]]);
const TO_BODY = through([[30, 34], [26, -40], [24, -108], [52, -158], [98, -150], [110, -112]]);
const curve = (pts: Pt[]) => line(pts);

/** Two pumps side by side: the right one sends blood to the lungs, the left one sends it round the body. The top chambers squeeze first, then the bottom ones. */
export const heart: Sim = (s) => {
  const { W, H, c, t, freq } = s;
  const beats = (s.still ? 0.3 : t) * freq; // sixty a minute, times the slider
  const p = s.scrub ?? beats % 1;
  const top = squeeze(p, 0, 0.2);
  const bottom = squeeze(p, 0.19, 0.52);
  const [cx, cy, k] = [W * 0.31, 250, 0.98];
  const flesh = s.dark ? "#8f3f46" : "#f0a19b";
  const wall = s.dark ? "#d08a8a" : "#a13c42";
  const [blue, red] = [s.dark ? "#4f8df5" : "#3b6fd8", s.dark ? "#f0525c" : "#d93340"];
  const tube = (pts: Pt[], wide: number, color: string) => (
    <>
      <path d={curve(pts)} fill="none" stroke={wall} strokeWidth={wide + 8} strokeLinecap="butt" strokeLinejoin="round" />
      <path d={curve(pts)} fill="none" stroke={color} strokeWidth={wide} strokeLinecap="butt" strokeLinejoin="round" />
    </>
  );
  /** Blood moving along a way, only while the valve lets it: from one moment of the beat to another. */
  const flow = (pts: Pt[], from: number, to: number, count: number, color: string, key: string) =>
    Array.from({ length: count }, (_, i) => {
      const u = ((p < from ? p + 1 : p) - from - (i / count) * 0.09) / (to - from - 0.09);
      if (u <= 0 || u >= 1) return null;
      const [x, y] = pointAlong(pts, smooth(u) * 0.86 + (i / count) * 0.14);
      return <circle key={`${key}${i}`} cx={n(x + ((i % 3) - 1) * 7)} cy={n(y + (((i * 2) % 3) - 1) * 4)} r={5.5} fill={mix(color, "#ffffff", 0.45)} stroke={color} strokeWidth={1.6} opacity={n(Math.sin(Math.PI * u) ** 0.5)} />;
    });
  const stream = (pts: Pt[], speed: number, color: string, key: string) =>
    Array.from({ length: 5 }, (_, i) => {
      const u = (beats * speed + i / 5) % 1;
      const [x, y] = pointAlong(pts, u);
      return <circle key={`${key}${i}`} cx={n(x + ((i % 3) - 1) * 5)} cy={n(y)} r={5.5} fill={mix(color, "#ffffff", 0.45)} stroke={color} strokeWidth={1.6} opacity={n(clamp01(u * 5) * clamp01((1 - u) * 5))} />;
    });
  const doorsOpen = p < 0.18 || p > 0.55 ? 1 : 0; // between the chambers
  const gatesOpen = p > 0.23 && p < 0.5 ? 1 : 0; // out of the heart
  const flap = (x: number, y: number, open: number, wide: number, dir: number) => (
    <path d={`M${x - wide} ${y}L${n(x - 2 - open * (wide - 5))} ${n(y + dir * (5 + open * 11))}M${x + wide} ${y}L${n(x + 2 + open * (wide - 5))} ${n(y + dir * (5 + open * 11))}`} stroke="#fff8e7" strokeWidth={5} strokeLinecap="round" />
  );
  const chamber = (d: string, color: string, at: Pt, shut: number) => (
    <path d={d} transform={`translate(${at[0]} ${at[1]}) scale(${Math.round((1 - shut) * 1000) / 1000}) translate(${-at[0]} ${-at[1]})`} fill={color} stroke={wall} strokeWidth={4} strokeLinejoin="round" />
  );
  const swell = 1 - bottom * 0.045 + top * 0.012;

  // The monitor: it writes from left to right and starts again.
  const [gx, gy, gw, gh] = [W * 0.6, 262, W - W * 0.6 - 26, 136];
  const span = 2.6;
  const head = s.scrub !== null ? (1 + p) / span : (beats % span) / span;
  const now = s.scrub !== null ? 1 + p : beats;
  const pen = (from: number, to: number): Pt[] => {
    const pts: Pt[] = [];
    for (let i = Math.ceil(from * 260); i <= to * 260; i++) {
      const u = i / 260;
      const q = now - (head - u) * span;
      if (q >= 0) pts.push([gx + u * gw, gy + gh * 0.72 - beat(((q % 1) + 1) % 1) * gh * 0.56]);
    }
    return pts;
  };
  const fresh = pen(0, head);
  const old = pen(Math.min(1, head + 0.05), 1).map(([x, y], i, all): Pt => {
    const u = head + 0.05 + (i / Math.max(1, all.length - 1)) * (1 - head - 0.05);
    const q = now - (head + 1 - u) * span;
    return [x, q >= 0 ? gy + gh * 0.72 - beat(((q % 1) + 1) % 1) * gh * 0.56 : y];
  });
  const [says, more, tone] =
    p < 0.19 ? ["Top chambers squeeze", "and fill the bottom ones", c.purple] : p < 0.52 ? ["Bottom chambers squeeze", "out to the lungs and body", c.red] : ["Everything relaxes", "and fills up again", c.blue];
  return (
    <>
      <g transform={`translate(${n(cx)} ${cy}) scale(${k})`}>
        {tube(UPPER_VEIN, 30, blue)}
        {tube(LOWER_VEIN, 28, blue)}
        {tube(FROM_LUNGS, 28, red)}
        <g transform={`scale(${Math.round(swell * 1000) / 1000})`}>
          <path d="M-20 -96C-60 -128 -130 -104 -130 -34C-130 44 -64 112 12 152C78 112 130 44 126 -34C124 -104 62 -126 22 -98Z" fill={flesh} stroke={wall} strokeWidth={5} strokeLinejoin="round" />
          {chamber("M-112 -50C-112 -92 -44 -92 -42 -50C-42 -18 -58 -8 -78 -8C-100 -8 -112 -22 -112 -50Z", blue, [-78, -48], top * 0.2)}
          {chamber("M36 -50C38 -90 104 -90 106 -50C106 -22 92 -10 70 -10C50 -10 36 -20 36 -50Z", red, [70, -48], top * 0.2)}
          {chamber("M-104 10C-100 58 -52 98 -4 122C-12 84 -14 44 -12 10Z", blue, [-48, 44], bottom * 0.24)}
          {chamber("M16 10C14 46 12 86 18 118C62 86 92 52 96 10Z", red, [48, 44], bottom * 0.28)}
        </g>
        {tube(TO_LUNGS, 25, blue)}
        {tube(TO_BODY, 27, red)}
        {flap(-74, 0, doorsOpen, 19, 1)}
        {flap(68, 0, doorsOpen, 19, 1)}
        {flap(-29, 2, gatesOpen, 11, -1)}
        {flap(28, 2, gatesOpen, 12, -1)}
        {stream(UPPER_VEIN, 0.7, blue, "a")}
        {stream(LOWER_VEIN, 0.5, blue, "b")}
        {stream(FROM_LUNGS, 0.8, red, "c")}
        {flow([[-78, -48], [-74, 0], [-52, 56]], 0.6, 1.2, 8, blue, "d")}
        {flow([[70, -48], [68, 0], [48, 56]], 0.6, 1.2, 8, red, "e")}
        {flow([[-52, 60], ...TO_LUNGS], 0.21, 0.62, 9, blue, "f")}
        {flow([[48, 60], ...TO_BODY], 0.21, 0.62, 9, red, "g")}
      </g>
      <Label x={cx - 108} y={58} size={24} color={c.blue} anchor="end">
        from body
      </Label>
      <Label x={cx - 42} y={36} size={24} color={c.blue} anchor="middle" halo={c.bg}>
        to lungs
      </Label>
      <Label x={cx + 78} y={70} size={24} color={c.red} halo={c.bg}>
        to body
      </Label>
      <Label x={cx + 128} y={150} size={24} color={c.red}>
        from lungs
      </Label>
      <Label x={cx - 98} y={H - 20} size={24} color={c.blue} halo={c.bg}>
        from body
      </Label>

      <Label x={gx + gw / 2} y={88} size={32} color={tone} anchor="middle" room={gw + 36}>
        {says}
      </Label>
      <Label x={gx + gw / 2} y={122} size={27} color={c.ink} anchor="middle" room={gw + 36}>
        {more}
      </Label>
      <rect x={n(gx - 8)} y={gy - 12} width={n(gw + 16)} height={gh + 14} rx={12} fill="#07130d" stroke={c.ink} strokeWidth={3} strokeOpacity={0.7} />
      <path d={Array.from({ length: 5 }, (_, i) => `M${n(gx)} ${gy + 6 + i * 28}H${n(gx + gw)}`).join("")} stroke="#22c55e" strokeWidth={1} opacity={0.18} />
      {old.length > 1 && <path d={line(old)} fill="none" stroke="#22c55e" strokeWidth={3.4} strokeLinejoin="round" opacity={0.35} />}
      {fresh.length > 1 && (
        <>
          <path d={line(fresh)} fill="none" stroke="#4ade80" strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
          <Spark x={fresh[fresh.length - 1][0]} y={fresh[fresh.length - 1][1]} r={5.5} color="#4ade80" />
        </>
      )}
      <g transform={`translate(${n(gx + 14)} ${H - 32}) scale(${Math.round((1 - bottom * 0.2) * 100) / 100})`}>
        <path d="M0 9C-14 -1 -13 -13 -5 -13Q0 -13 0 -7Q0 -13 5 -13C13 -13 14 -1 0 9Z" fill={c.red} />
      </g>
      <Label x={gx + 34} y={H - 24} size={27} color={c.ink}>
        {Math.round(60 * freq)} beats a minute
      </Label>
    </>
  );
};
