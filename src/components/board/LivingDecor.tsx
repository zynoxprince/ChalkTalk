"use client";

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
