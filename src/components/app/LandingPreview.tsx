"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlgoView, SimExtraView } from "@/components/board/SimulationsExtra";
import { Icon } from "@/components/ui/Icon";
import type { Part } from "@/lib/board/layout";
import { BOARD_THEMES, type BoardTheme } from "@/lib/board/themes";

interface ShowcaseItem {
  id: string;
  label: string;
  topic: string;
  subtitle: string;
  part: Extract<Part, { type: "sim" | "algo" }>;
}

const BOX = { x: 40, y: 26, w: 720, h: 368 };

const SHOWCASE: ShowcaseItem[] = [
  {
    id: "attention",
    label: "Self-Attention",
    topic: "How do large language models work?",
    subtitle: "Watch Transformer attention arcs dynamically weight every word in context.",
    part: {
      type: "algo",
      ...BOX,
      mode: "attention",
      items: ["The", "cat", "sat", "on", "the", "mat"],
      color: "#7c3aed",
      tint: "#ddd6fe",
      wash: "#f5f3ff",
      a: 0,
      b: 1,
    },
  },
  {
    id: "blackhole_lensing",
    label: "Black Hole",
    topic: "How do black holes bend light?",
    subtitle: "See parallel starlight beams curve around an event horizon & photon sphere.",
    part: {
      type: "sim",
      ...BOX,
      mode: "blackhole_lensing",
      color: "#ea580c",
      tint: "#fed7aa",
      wash: "#fff7ed",
      a: 0,
      b: 1,
    },
  },
  {
    id: "double_slit",
    label: "Double-Slit",
    topic: "What is the double-slit experiment?",
    subtitle: "Overlapping quantum wavefronts build bright interference fringes live.",
    part: {
      type: "sim",
      ...BOX,
      mode: "double_slit",
      color: "#2563eb",
      tint: "#bfdbfe",
      wash: "#eff6ff",
      a: 0,
      b: 1,
    },
  },
  {
    id: "rocket_staging",
    label: "Rocket Orbit",
    topic: "How do rockets reach orbit?",
    subtitle: "Stage 1 liftoff, booster separation, and satellite orbital deployment.",
    part: {
      type: "sim",
      ...BOX,
      mode: "rocket_staging",
      color: "#2563eb",
      tint: "#bfdbfe",
      wash: "#eff6ff",
      a: 0,
      b: 1,
    },
  },
  {
    id: "mitosis",
    label: "Cell Mitosis",
    topic: "How do cells divide in mitosis?",
    subtitle: "Chromosomes align, spindle fibers pull apart, and two cells emerge.",
    part: {
      type: "sim",
      ...BOX,
      mode: "mitosis",
      color: "#15803d",
      tint: "#bbf7d0",
      wash: "#f0fdf4",
      a: 0,
      b: 1,
    },
  },
  {
    id: "heart_pump",
    label: "Heart & ECG",
    topic: "How does the human heart pump blood?",
    subtitle: "4 beating cardiac chambers pumping blood in sync with a live P-QRS-T ECG.",
    part: {
      type: "sim",
      ...BOX,
      mode: "heart_pump",
      color: "#dc2626",
      tint: "#fecaca",
      wash: "#fef2f2",
      a: 0,
      b: 1,
    },
  },
];

/**
 * Interactive 60fps zero-filter SVG preview showcase on the Landing page.
 * Automatically pauses when scrolled off-screen or when reduced motion is enabled.
 */
export function LandingPreview({ theme, onStart }: { theme: BoardTheme; onStart: (topic: string) => void }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [t, setT] = useState(1.4);
  const [visible, setVisible] = useState(true);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.1 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      setT((prev) => prev + dt);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [visible]);

  const item = SHOWCASE[activeIdx] ?? SHOWCASE[0];
  const palette = BOARD_THEMES[theme] ?? BOARD_THEMES.slate;

  return (
    <section ref={wrapRef} className="mt-9 w-full sm:mt-12" aria-labelledby="live-engine-heading">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <h2 id="live-engine-heading" className="flex items-center gap-2 text-xs font-semibold text-ink/60 sm:text-sm">
          <span className="size-2 animate-pulse rounded-full bg-emerald-500" aria-hidden />
          Live 60fps Visual Engine — built into every lesson
        </h2>
        <Link
          href={`/playground?mode=lab&preset=${item.id}`}
          className="flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
        >
          Explore all 29 in Sim Lab <Icon name="arrowRight" className="size-3.5" />
        </Link>
      </div>

      <div className="overflow-hidden rounded-2xl border border-black/10 bg-white shadow-[0_10px_30px_-16px_rgb(0_0_0/0.22)]">
        {/* Top selectable simulation tabs */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-b border-black/5 bg-paper/60 px-3 py-2">
          {SHOWCASE.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setActiveIdx(i);
                setT(0.4);
              }}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition active:scale-95 ${
                i === activeIdx ? "bg-ink text-white shadow-xs" : "bg-white text-ink/70 ring-1 ring-black/10 hover:text-ink"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Live 60fps pure-SVG preview board matching the user's chosen theme! */}
        <div style={{ backgroundColor: palette.bg }} className="relative aspect-[16/8.4] w-full overflow-hidden">
          <svg viewBox="0 0 800 420" className="block h-full w-full" role="img" aria-label={`Live animation preview: ${item.label}`}>
            <defs>
              <pattern id="lp-dots" width="32" height="32" patternUnits="userSpaceOnUse">
                <circle cx="16" cy="16" r="1.2" fill={palette.dot} />
              </pattern>
            </defs>
            <rect width={800} height={420} fill={palette.bg} />
            <rect width={800} height={420} fill="url(#lp-dots)" />
            {item.part.type === "algo" ? (
              <AlgoView part={item.part} lp={1} since={t} palette={palette} still={false} />
            ) : (
              <SimExtraView part={item.part} lp={1} since={t} palette={palette} still={false} />
            )}
          </svg>
        </div>

        {/* Action footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-3.5 py-2.5 sm:px-4">
          <p className="min-w-0 flex-1 text-xs text-ink/70 sm:text-sm">{item.subtitle}</p>
          <button
            type="button"
            onClick={() => onStart(item.topic)}
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 active:scale-95"
          >
            <Icon name="sparkles" className="size-3.5" />
            <span>Teach me this</span>
          </button>
        </div>
      </div>
    </section>
  );
}
