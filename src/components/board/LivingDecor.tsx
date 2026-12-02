"use client";

import { BOARD_H, BOARD_W } from "@/lib/board/constants";
import type { Rect } from "@/lib/board/layout";
import { resolveThemeColor, type ThemePalette } from "@/lib/board/themes";
import type { TimedScene } from "@/lib/board/timeline";

export type BackdropMood = "cosmic" | "physics" | "bio" | "tech" | "chemistry" | "earth" | "finance" | "studio";

/** Infers a rich atmospheric backdrop mood from a scene's title & elements. */
export function inferBackdropMood(scene: TimedScene | null): BackdropMood {
  if (!scene) return "studio";
  const text = `${scene.title} ${scene.elements.map((e) => `${e.label ?? ""} ${e.iconName ?? ""}`).join(" ")}`.toLowerCase();
  if (/\b(gravity|spacetime|space|sun|earth|moon|planet|orbit|black hole|galaxy|star|cosmic|universe|solar|eclipse|rocket|booster|staging|satellite|relativity|astronom|light year|speed of light)\b/.test(text)) {
    return "cosmic";
  }
  if (/\b(molecule|chem|acid|base|bond|reaction|element|periodic|carbon|oxygen|hydrogen|compound|catalyst|flask|ph|ion|polymer|solution)\b/.test(text)) {
    return "chemistry";
  }
  if (/\b(wave|sound|energy|atom|orbital|bohr|electric|magnet|circuit|heat|gas|quantum|force|photon|frequency|radio|laser|voltage|friction|pendulum|kinetic|therm|pressure|doppler|prism|spectrum|matrix|calculus|linear)\b/.test(text)) {
    return "physics";
  }
  if (/\b(leaf|plant|photosynthesis|chloroplast|cell|mitosis|chromosome|cytokinesis|dna|heart|cardiac|ecg|heartbeat|blood|brain|vaccine|immune|biology|nature|tree|flower|ecosystem|evolution|muscle|lung|virus|bacteria|antibod|syringe|germ)\b/.test(text)) {
    return "bio";
  }
  if (/\b(neural|network|ai|code|computer|cpu|data|algorithm|server|internet|binary|crypto|encrypt|cipher|https|blockchain|ledger|bitcoin|hash|machine|software|database|wifi|silicon|chip|gradient|weight|transformer|attention|sort|search)\b/.test(text)) {
    return "tech";
  }
  if (/\b(weather|climate|greenhouse|warming|co2|carbon dioxide|ocean|volcano|tectonic|earthquake|mountain|river|wind|rain|storm|atmosphere|season|glacier|cloud|geology|crust|mantle)\b/.test(text)) {
    return "earth";
  }
  if (/\b(inflation|money|market|economy|supply|demand|interest|bank|stock|trade|tax|gdp|currency|price|invest|compound|debt|finance)\b/.test(text)) {
    return "finance";
  }
  return "studio";
}

function hash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Lightweight, zero-filter 2.5D parallax atmospheric backdrop behind the
 * whiteboard elements. Pure function of time t and camera view so seeking &
 * scrubbing stay exact while panning/zooming creates lush cinema depth.
 */
export function SceneBackdrop({
  scene,
  t,
  palette,
  still,
  view,
}: {
  scene: TimedScene | null;
  t: number;
  palette: ThemePalette;
  still: boolean;
  view?: Rect;
}) {
  const mood = inferBackdropMood(scene);
  const time = still ? 0 : t;
  const blue = resolveThemeColor("#2563eb", palette) ?? "#2563eb";
  const orange = resolveThemeColor("#ea580c", palette) ?? "#ea580c";
  const green = resolveThemeColor("#15803d", palette) ?? "#15803d";
  const purple = resolveThemeColor("#7c3aed", palette) ?? "#7c3aed";
  const red = resolveThemeColor("#dc2626", palette) ?? "#dc2626";
  const ink = resolveThemeColor("#1f2937", palette) ?? "#1f2937";
  const d = palette.dark;

  // 2.5D cinema parallax shift: background lags behind virtual camera pans!
  const camDx = !still && view ? view.x + view.w / 2 - BOARD_W / 2 : 0;
  const camDy = !still && view ? view.y + view.h / 2 - BOARD_H / 2 : 0;
  const farTf = camDx || camDy ? `translate(${(camDx * 0.42).toFixed(1)} ${(camDy * 0.42).toFixed(1)})` : undefined;
  const midTf = camDx || camDy ? `translate(${(camDx * 0.22).toFixed(1)} ${(camDy * 0.22).toFixed(1)})` : undefined;

  switch (mood) {
    case "cosmic": {
      // Soft nebula washes + twinkling multi-depth starfield + gently undulating spacetime coordinate curves.
      const stars = Array.from({ length: 34 }, (_, i) => {
        const x = 40 + hash(i * 3 + 1) * (BOARD_W - 80);
        const y = 120 + hash(i * 3 + 2) * (BOARD_H - 160);
        const r = 1.5 + hash(i * 3 + 3) * 2.5;
        const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(time * (1.8 + hash(i) * 2.5) + i * 2.1));
        const col = i % 5 === 0 ? orange : i % 3 === 0 ? blue : i % 7 === 0 ? purple : ink;
        return { x, y, r, tw, col };
      });
      const gridLines = [0, 1, 2, 3].map((row) => {
        const baseY = 230 + row * 185;
        let path = "";
        for (let k = 0; k <= 24; k++) {
          const x = (k / 24) * BOARD_W;
          const dist = Math.hypot((x - BOARD_W * 0.5) / 520, (baseY - BOARD_H * 0.56) / 360);
          const wave = Math.sin(dist * 6.5 - time * 2.1) * Math.exp(-dist * 0.55) * 18;
          path += `${k ? "L" : "M"}${x.toFixed(1)} ${(baseY + wave).toFixed(1)} `;
        }
        return path;
      });
      return (
        <g style={{ pointerEvents: "none" }} aria-hidden>
          {/* Far parallax nebula blooms */}
          <g transform={farTf}>
            <ellipse cx={360} cy={310} rx={380} ry={220} fill={purple} opacity={d ? 0.085 : 0.025} />
            <ellipse cx={1260} cy={620} rx={420} ry={240} fill={blue} opacity={d ? 0.095 : 0.03} />
            <ellipse cx={840} cy={450} rx={260} ry={170} fill={orange} opacity={d ? 0.045 : 0.018} />
          </g>
          <g transform={midTf}>
            {gridLines.map((path, i) => (
              <path key={`g${i}`} d={path} fill="none" stroke={blue} strokeWidth={1.6} opacity={d ? 0.11 : 0.055} />
            ))}
            {stars.map((s, i) => (
              <g key={`s${i}`} opacity={s.tw * (d ? 0.55 : 0.25)}>
                <circle cx={s.x.toFixed(1)} cy={s.y.toFixed(1)} r={s.r.toFixed(1)} fill={s.col} />
                {i % 4 === 0 && (
                  <path
                    d={`M${(s.x - s.r * 2.6).toFixed(1)} ${s.y.toFixed(1)} L${(s.x + s.r * 2.6).toFixed(1)} ${s.y.toFixed(1)} M${s.x.toFixed(1)} ${(s.y - s.r * 2.6).toFixed(1)} L${s.x.toFixed(1)} ${(s.y + s.r * 2.6).toFixed(1)}`}
                    stroke={s.col}
                    strokeWidth={1.2}
                  />
                )}
              </g>
            ))}
          </g>
        </g>
      );
    }
    case "physics": {
      const ribbons = [0, 1, 2].map((i) => {
        const y0 = 260 + i * 210;
        let path = "";
        for (let k = 0; k <= 28; k++) {
          const u = k / 28;
          const x = u * BOARD_W;
          const y = y0 + Math.sin(u * Math.PI * 4 - time * (1.5 + i * 0.4) + i * 1.6) * (20 + i * 6);
          path += `${k ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)} `;
        }
        return { path, col: i === 1 ? orange : blue };
      });
      return (
        <g style={{ pointerEvents: "none" }} aria-hidden>
          <g transform={farTf}>
            <ellipse cx={420} cy={520} rx={360} ry={210} fill={blue} opacity={d ? 0.08 : 0.025} />
            <ellipse cx={1200} cy={340} rx={340} ry={200} fill={purple} opacity={d ? 0.075 : 0.022} />
          </g>
          <g transform={midTf}>
            {ribbons.map((r, i) => (
              <path key={i} d={r.path} fill="none" stroke={r.col} strokeWidth={2} strokeDasharray="10 14" opacity={d ? 0.12 : 0.06} />
            ))}
            {Array.from({ length: 16 }, (_, i) => {
              const x = ((hash(i * 7 + 1) * BOARD_W + time * (18 + hash(i) * 20)) % BOARD_W + BOARD_W) % BOARD_W;
              const y = 150 + hash(i * 7 + 2) * (BOARD_H - 210) + Math.sin(time * 1.8 + i) * 14;
              return <circle key={`m${i}`} cx={x.toFixed(1)} cy={y.toFixed(1)} r={(2.5 + hash(i) * 2.5).toFixed(1)} fill={i % 2 ? orange : purple} opacity={d ? 0.28 : 0.14} />;
            })}
          </g>
        </g>
      );
    }
    case "bio": {
      return (
        <g style={{ pointerEvents: "none" }} aria-hidden>
          <g transform={farTf}>
            <ellipse cx={340} cy={620} rx={380} ry={240} fill={green} opacity={d ? 0.085 : 0.028} />
            <ellipse cx={1240} cy={300} rx={340} ry={210} fill={blue} opacity={d ? 0.075 : 0.024} />
          </g>
          <g transform={midTf}>
            {Array.from({ length: 18 }, (_, i) => {
              const baseX = 70 + hash(i * 5 + 1) * (BOARD_W - 140);
              const x = baseX + Math.sin(time * 0.9 + i * 1.4) * 22;
              const rawY = hash(i * 5 + 2) * (BOARD_H - 120) - time * (12 + hash(i) * 14);
              const y = 130 + ((rawY % (BOARD_H - 150)) + (BOARD_H - 150)) % (BOARD_H - 150);
              const r = 7 + hash(i * 5 + 3) * 18;
              const col = i % 4 === 0 ? red : i % 3 === 0 ? blue : green;
              return (
                <g key={i} opacity={d ? 0.16 : 0.085}>
                  <circle cx={x.toFixed(1)} cy={y.toFixed(1)} r={r.toFixed(1)} fill="none" stroke={col} strokeWidth={1.6} />
                  {i % 3 === 0 && <circle cx={x.toFixed(1)} cy={y.toFixed(1)} r={(r * 0.35).toFixed(1)} fill={col} opacity={0.4} />}
                </g>
              );
            })}
          </g>
        </g>
      );
    }
    case "chemistry": {
      // Drifting hexagonal benzene rings & molecular bond glints!
      const hex = (cx: number, cy: number, r: number) =>
        Array.from({ length: 6 }, (_, k) => {
          const a = (k * Math.PI) / 3 + Math.PI / 6;
          return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
        }).join(" ");
      return (
        <g style={{ pointerEvents: "none" }} aria-hidden>
          <g transform={farTf}>
            <ellipse cx={450} cy={380} rx={360} ry={220} fill={green} opacity={d ? 0.08 : 0.025} />
            <ellipse cx={1180} cy={580} rx={360} ry={210} fill={purple} opacity={d ? 0.08 : 0.025} />
          </g>
          <g transform={midTf}>
            {Array.from({ length: 9 }, (_, i) => {
              const cx = 140 + hash(i * 6 + 1) * (BOARD_W - 280) + Math.sin(time * 0.7 + i) * 16;
              const cy = 180 + hash(i * 6 + 2) * (BOARD_H - 260) + Math.cos(time * 0.6 + i * 1.3) * 14;
              const r = 24 + hash(i * 6 + 3) * 24;
              const rot = (time * (8 + (i % 3) * 4) * (i % 2 ? 1 : -1)) % 360;
              return (
                <polygon
                  key={i}
                  points={hex(cx, cy, r)}
                  fill="none"
                  stroke={i % 2 ? green : blue}
                  strokeWidth={1.8}
                  opacity={d ? 0.16 : 0.08}
                  transform={`rotate(${rot.toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)})`}
                />
              );
            })}
          </g>
        </g>
      );
    }
    case "tech": {
      return (
        <g style={{ pointerEvents: "none" }} aria-hidden>
          <g transform={farTf}>
            <ellipse cx={380} cy={450} rx={380} ry={240} fill={blue} opacity={d ? 0.09 : 0.028} />
            <ellipse cx={1240} cy={480} rx={380} ry={240} fill={purple} opacity={d ? 0.085 : 0.026} />
          </g>
          <g transform={midTf}>
            {[0, 1, 2, 3].map((i) => {
              const y = 200 + i * 180;
              const x = (((time * (120 + i * 35) + i * 380) % (BOARD_W + 200)) - 100);
              const col = i % 2 === 0 ? blue : purple;
              return (
                <g key={i} opacity={d ? 0.22 : 0.1}>
                  <line x1={x - 90} y1={y} x2={x} y2={y} stroke={col} strokeWidth={2.5} strokeLinecap="round" />
                  <circle cx={x} cy={y} r={3.8} fill={col} />
                </g>
              );
            })}
            {Array.from({ length: 14 }, (_, i) => {
              const gx = Math.round((120 + hash(i * 4 + 1) * (BOARD_W - 240)) / 40) * 40 + 20;
              const gy = Math.round((160 + hash(i * 4 + 2) * (BOARD_H - 240)) / 40) * 40 + 20;
              const pulse = 0.5 + 0.5 * Math.sin(time * 2.4 + i * 1.7);
              return <circle key={`n${i}`} cx={gx} cy={gy} r={(2 + pulse * 3.5).toFixed(1)} fill={blue} opacity={pulse * (d ? 0.28 : 0.13)} />;
            })}
          </g>
        </g>
      );
    }
    case "earth": {
      // Topographic contour lines & gentle drifting air-stream arcs!
      return (
        <g style={{ pointerEvents: "none" }} aria-hidden>
          <g transform={farTf}>
            <ellipse cx={800} cy={760} rx={680} ry={220} fill={blue} opacity={d ? 0.08 : 0.028} />
            <ellipse cx={300} cy={300} rx={320} ry={180} fill={green} opacity={d ? 0.07 : 0.022} />
          </g>
          <g transform={midTf}>
            {[0, 1, 2, 3].map((i) => {
              const y = 240 + i * 165;
              const shift = Math.sin(time * 0.9 + i) * 28;
              return (
                <path
                  key={i}
                  d={`M-40,${y} Q${420 + shift},${y - 44} 820,${y} T1640,${y}`}
                  fill="none"
                  stroke={i % 2 ? green : blue}
                  strokeWidth={2}
                  opacity={d ? 0.13 : 0.065}
                />
              );
            })}
          </g>
        </g>
      );
    }
    case "finance": {
      // Subtle geometric trend bands & warm sunlit shimmer
      return (
        <g style={{ pointerEvents: "none" }} aria-hidden>
          <g transform={farTf}>
            <ellipse cx={1220} cy={300} rx={380} ry={220} fill={orange} opacity={d ? 0.08 : 0.026} />
            <ellipse cx={380} cy={620} rx={380} ry={220} fill={green} opacity={d ? 0.075 : 0.024} />
          </g>
          <g transform={midTf}>
            <path
              d={`M0,740 L320,${660 + Math.sin(time) * 10} L640,${690 - Math.cos(time) * 10} L980,${520 + Math.sin(time * 1.2) * 12} L1320,${420 + Math.cos(time) * 8} L1600,320`}
              fill="none"
              stroke={green}
              strokeWidth={2.5}
              strokeDasharray="10 10"
              opacity={d ? 0.16 : 0.08}
            />
          </g>
        </g>
      );
    }
    default: {
      return (
        <g style={{ pointerEvents: "none" }} aria-hidden>
          <g transform={farTf}>
            <ellipse cx={380} cy={340} rx={340} ry={200} fill={blue} opacity={d ? 0.065 : 0.022} />
            <ellipse cx={1240} cy={600} rx={360} ry={210} fill={orange} opacity={d ? 0.06 : 0.02} />
          </g>
          <g transform={midTf}>
            {Array.from({ length: 14 }, (_, i) => {
              const x = 90 + hash(i * 9 + 1) * (BOARD_W - 180) + Math.sin(time * 0.65 + i) * 18;
              const y = 150 + hash(i * 9 + 2) * (BOARD_H - 210) + Math.cos(time * 0.55 + i * 1.3) * 14;
              const r = 3 + hash(i * 9 + 3) * 5;
              return <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r={r.toFixed(1)} fill={i % 2 ? orange : blue} opacity={d ? 0.16 : 0.07} />;
            })}
          </g>
        </g>
      );
    }
  }
}

/**
 * Automatic living idle transform for icons based on what they depict.
 * Returns { dy, scale, rot } — applied only when no explicit AI motion overrides it.
 */
export function semanticIconIdle(iconName: string | undefined, age: number, still: boolean): { dy: number; scale: number; rot: number } {
  if (!iconName || still || age <= 0) return { dy: 0, scale: 1, rot: 0 };
  const ramp = Math.min(1, age / 0.7);
  switch (iconName) {
    case "heart":
    case "heart-pulse":
    case "activity": {
      // Realistic double-beat lub-dub heartbeat rhythm (~1.1s period)
      const p = (age % 1.15) / 1.15;
      const beat1 = Math.exp(-(((p - 0.14) / 0.055) ** 2)) * 0.11;
      const beat2 = Math.exp(-(((p - 0.3) / 0.05) ** 2)) * 0.07;
      return { dy: 0, scale: 1 + (beat1 + beat2) * ramp, rot: 0 };
    }
    case "cog":
    case "settings":
    case "refresh-cw":
    case "repeat":
      return { dy: 0, scale: 1, rot: (age * 38) % 360 };
    case "sun":
      return { dy: 0, scale: 1 + 0.04 * Math.sin(age * 2.8) * ramp, rot: (age * 10) % 360 };
    case "flame":
    case "zap":
    case "cloud-lightning":
      return { dy: -2.5 * Math.sin(age * 9.5) * ramp, scale: 1 + 0.045 * Math.sin(age * 11.2 + 0.8) * ramp, rot: 2.2 * Math.sin(age * 8.1) * ramp };
    case "rocket":
    case "plane":
      return { dy: -5 * Math.sin(age * 3.4) * ramp, scale: 1, rot: 2.5 * Math.sin(age * 2.2) * ramp };
    case "bell":
    case "clock":
    case "timer":
    case "hourglass":
      return { dy: 0, scale: 1, rot: 4.5 * Math.sin(age * 3.8) * ramp };
    case "leaf":
    case "sprout":
    case "flower":
    case "tree-deciduous":
    case "wind":
      return { dy: -3 * Math.sin(age * 1.9) * ramp, scale: 1, rot: 3.2 * Math.sin(age * 1.6 + 0.4) * ramp };
    default:
      // Gentle living breath + subtle buoyant hover so no icon feels dead.
      return { dy: -3.2 * Math.sin(age * 1.7) * ramp, scale: 1 + 0.02 * Math.sin(age * 2.1 + 0.6) * ramp, rot: 0 };
  }
}

/**
 * Automatic living procedural SVG effects layered around/behind drawn icons:
 * sunbeams, orbiting earth moon, whizzing atom electrons, radar/wifi waves,
 * neural sparks, rising flames, rocket exhaust, twinkling stars, and more.
 */
export function SemanticIconFX({
  iconName,
  cx,
  cy,
  size,
  color,
  age,
  still,
  dark,
}: {
  iconName: string | undefined;
  cx: number;
  cy: number;
  size: number;
  color: string;
  age: number;
  still: boolean;
  dark: boolean;
}) {
  if (!iconName || still || age <= 0) return null;
  const fade = Math.min(1, age / 0.55);
  const r = size * 0.58;

  switch (iconName) {
    case "sun": {
      // Rotating radiant corona rays + breathing warm halo
      const rot = (age * 18) % 360;
      const pulse = 1 + 0.08 * Math.sin(age * 3.2);
      return (
        <g opacity={fade} style={{ pointerEvents: "none" }} aria-hidden>
          <circle cx={cx} cy={cy} r={(r * 1.25 * pulse).toFixed(1)} fill={color} opacity={dark ? 0.14 : 0.08} />
          <g transform={`rotate(${rot.toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)})`} stroke={color} strokeWidth={3} strokeLinecap="round" opacity={dark ? 0.55 : 0.35}>
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
              const ang = (i * Math.PI) / 4;
              const r0 = r * 1.06;
              const r1 = r * (1.28 + 0.08 * Math.sin(age * 4 + i));
              return (
                <line
                  key={i}
                  x1={(cx + r0 * Math.cos(ang)).toFixed(1)}
                  y1={(cy + r0 * Math.sin(ang)).toFixed(1)}
                  x2={(cx + r1 * Math.cos(ang)).toFixed(1)}
                  y2={(cy + r1 * Math.sin(ang)).toFixed(1)}
                />
              );
            })}
          </g>
        </g>
      );
    }
    case "earth":
    case "globe": {
      // Glowing atmosphere + tiny satellite/moonlet continuously orbiting!
      const ang = age * 1.4;
      const ox = cx + r * 1.24 * Math.cos(ang);
      const oy = cy + r * 0.52 * Math.sin(ang);
      return (
        <g opacity={fade} style={{ pointerEvents: "none" }} aria-hidden>
          <circle cx={cx} cy={cy} r={(r * 1.12).toFixed(1)} fill="none" stroke={color} strokeWidth={2} strokeDasharray="6 8" opacity={0.28} />
          <ellipse cx={cx} cy={cy} rx={(r * 1.24).toFixed(1)} ry={(r * 0.52).toFixed(1)} fill="none" stroke={color} strokeWidth={1.6} opacity={0.22} />
          <circle cx={ox.toFixed(1)} cy={oy.toFixed(1)} r={5.5} fill={color} opacity={0.85} />
          <circle cx={ox.toFixed(1)} cy={oy.toFixed(1)} r={10} fill={color} opacity={0.18} />
        </g>
      );
    }
    case "atom":
    case "orbit": {
      // Two live whizzing orbital electrons!
      return (
        <g opacity={fade} style={{ pointerEvents: "none" }} aria-hidden>
          {[0, 1].map((i) => {
            const ang = age * (2.8 + i * 0.9) + i * 2.2;
            const tilt = i === 0 ? -28 : 28;
            const lx = r * 1.18 * Math.cos(ang);
            const ly = r * 0.45 * Math.sin(ang);
            return (
              <g key={i} transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${tilt})`}>
                <ellipse rx={(r * 1.18).toFixed(1)} ry={(r * 0.45).toFixed(1)} fill="none" stroke={color} strokeWidth={1.5} opacity={0.22} />
                <circle cx={lx.toFixed(1)} cy={ly.toFixed(1)} r={5} fill={color} opacity={0.9} />
                <circle cx={lx.toFixed(1)} cy={ly.toFixed(1)} r={10} fill={color} opacity={0.2} />
              </g>
            );
          })}
        </g>
      );
    }
    case "heart":
    case "heart-pulse":
    case "activity": {
      // Rhythmic expanding heartbeat ring
      const q = (age % 1.15) / 1.15;
      return (
        <g opacity={fade} style={{ pointerEvents: "none" }} aria-hidden>
          <circle cx={cx} cy={cy} r={(r * (0.95 + 0.5 * q)).toFixed(1)} fill="none" stroke={color} strokeWidth={2.5 * (1 - q)} opacity={0.55 * (1 - q)} />
        </g>
      );
    }
    case "wifi":
    case "radio":
    case "satellite":
    case "megaphone":
    case "bell": {
      // Continuously broadcasting concentric signal rings
      return (
        <g opacity={fade} style={{ pointerEvents: "none" }} aria-hidden>
          {[0, 0.5].map((off, i) => {
            const q = (age * 0.7 + off) % 1;
            return (
              <circle
                key={i}
                cx={cx}
                cy={cy}
                r={(r * (0.9 + 0.65 * q)).toFixed(1)}
                fill="none"
                stroke={color}
                strokeWidth={2.5 * (1 - q)}
                strokeDasharray="10 8"
                opacity={0.52 * (1 - q)}
              />
            );
          })}
        </g>
      );
    }
    case "flame":
    case "zap":
    case "cloud-lightning": {
      // Rising crackling sparks
      return (
        <g opacity={fade} style={{ pointerEvents: "none" }} aria-hidden>
          {[0, 1, 2, 3].map((i) => {
            const q = (age * 1.1 + i * 0.25) % 1;
            const sx = cx + Math.sin(i * 2.4 + q * 5) * r * 0.7;
            const sy = cy + r * 0.2 - q * r * 1.25;
            return <circle key={i} cx={sx.toFixed(1)} cy={sy.toFixed(1)} r={(4.5 * (1 - q * 0.6)).toFixed(1)} fill={color} opacity={0.75 * Math.sin(Math.PI * q)} />;
          })}
        </g>
      );
    }
    case "brain":
    case "cpu":
    case "network":
    case "server":
    case "database": {
      // Firing neural / data impulses around halo
      return (
        <g opacity={fade} style={{ pointerEvents: "none" }} aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => {
            const ang = (i * Math.PI * 2) / 5 + 0.3;
            const pulse = Math.max(0, Math.sin(age * 4.5 - i * 1.2));
            const px = cx + r * 1.12 * Math.cos(ang);
            const py = cy + r * 1.12 * Math.sin(ang);
            return (
              <g key={i} opacity={0.2 + 0.75 * pulse}>
                <circle cx={px.toFixed(1)} cy={py.toFixed(1)} r={(3 + pulse * 3.5).toFixed(1)} fill={color} />
              </g>
            );
          })}
        </g>
      );
    }
    case "rocket": {
      // Flickering exhaust trail below rocket
      return (
        <g opacity={fade} style={{ pointerEvents: "none" }} aria-hidden>
          {[0, 1, 2].map((i) => {
            const q = (age * 2.4 + i * 0.33) % 1;
            const px = cx + (i - 1) * 8 * q;
            const py = cy + r * 0.8 + q * r * 0.75;
            return <circle key={i} cx={px.toFixed(1)} cy={py.toFixed(1)} r={(6 * (1 - q * 0.65)).toFixed(1)} fill={color} opacity={0.6 * (1 - q)} />;
          })}
        </g>
      );
    }
    case "lightbulb":
    case "star":
    case "sparkles":
    case "trophy":
    case "crown": {
      // Twinkling burst rays around glowing icons
      return (
        <g opacity={fade} stroke={color} strokeWidth={2.5} strokeLinecap="round" style={{ pointerEvents: "none" }} aria-hidden>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const ang = (i * Math.PI) / 3 + 0.15;
            const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(age * 4.2 + i * 1.3));
            const r0 = r * 1.05;
            const r1 = r * (1.16 + 0.16 * tw);
            return (
              <line
                key={i}
                x1={(cx + r0 * Math.cos(ang)).toFixed(1)}
                y1={(cy + r0 * Math.sin(ang)).toFixed(1)}
                x2={(cx + r1 * Math.cos(ang)).toFixed(1)}
                y2={(cy + r1 * Math.sin(ang)).toFixed(1)}
                opacity={0.55 * tw}
              />
            );
          })}
        </g>
      );
    }
    case "cloud":
    case "cloud-rain":
    case "droplet":
    case "droplets": {
      // Gentle falling water droplets / shimmer ripples
      return (
        <g opacity={fade} style={{ pointerEvents: "none" }} aria-hidden>
          {[0, 1, 2].map((i) => {
            const q = (age * 1.05 + i * 0.33) % 1;
            const dx = cx + (i - 1) * r * 0.48;
            const dy = cy + r * 0.55 + q * r * 0.65;
            return <line key={i} x1={dx.toFixed(1)} y1={dy.toFixed(1)} x2={dx.toFixed(1)} y2={(dy + 9).toFixed(1)} stroke={color} strokeWidth={2.8} strokeLinecap="round" opacity={0.55 * Math.sin(Math.PI * q)} />;
          })}
        </g>
      );
    }
    case "leaf":
    case "sprout":
    case "flower":
    case "tree-deciduous": {
      // Soft rising oxygen/pollen glints
      return (
        <g opacity={fade} style={{ pointerEvents: "none" }} aria-hidden>
          {[0, 1, 2].map((i) => {
            const q = (age * 0.65 + i * 0.33) % 1;
            const px = cx + Math.sin(q * 4 + i * 2) * r * 0.7;
            const py = cy + r * 0.25 - q * r * 1.15;
            return <circle key={i} cx={px.toFixed(1)} cy={py.toFixed(1)} r={3.5} fill={color} opacity={0.55 * Math.sin(Math.PI * q)} />;
          })}
        </g>
      );
    }
    default: {
      // Subtle living halo breath so every icon feels softly energized
      const pulse = 1 + 0.06 * Math.sin(age * 2.3);
      return <circle cx={cx} cy={cy} r={(r * 1.12 * pulse).toFixed(1)} fill="none" stroke={color} strokeWidth={1.8} opacity={fade * (dark ? 0.22 : 0.12)} style={{ pointerEvents: "none" }} aria-hidden />;
    }
  }
}
