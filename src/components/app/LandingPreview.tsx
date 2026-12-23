"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LiveSim } from "@/components/board/sims";
import { Icon } from "@/components/ui/Icon";
import { INK } from "@/lib/board/constants";
import { ALGOS, simInfo, SIMS, type AlgoMode, type SimMode } from "@/lib/board/sims";
import { useReducedMotion } from "@/lib/client/reducedMotion";
import { BOARD_THEMES, type BoardTheme, type ThemePalette } from "@/lib/board/themes";

/** A taste of what lessons are made of. */
const SHOWCASE: { id: SimMode | AlgoMode; says: string }[] = [
  { id: "heart_pump", says: "Two pumps side by side, in step with the monitor." },
  { id: "engine", says: "Suck, squeeze, bang, blow: four strokes, one of them with power." },
  { id: "attention", says: "How a language model works out what “it” means." },
  { id: "blackhole_lensing", says: "Real light paths, worked out from general relativity." },
  { id: "natural_selection", says: "Birds eat the beetles they can see. Watch what’s left." },
  { id: "pathfinding", says: "How a map finds the shortest way: look everywhere at once." },
  { id: "rocket_staging", says: "Throw away every part that’s empty, and reach orbit." },
  { id: "water_cycle", says: "Follow one drop from the sea to the clouds and back." },
  { id: "double_slit", says: "Specks of light, one at a time, still make a wave’s stripes." },
  { id: "compound_growth", says: "Interest on interest, and why it runs away." },
];

const COUNT = SIMS.length + ALGOS.length;
const BOX = { x: 14, y: 14, w: 772, h: 412 };

/** The only part that redraws every frame. It rests while it's out of sight or motion is unwelcome. */
function Stage({ id, palette }: { id: SimMode | AlgoMode; palette: ThemePalette }) {
  const [t, setT] = useState(0.8);
  const box = useRef<HTMLDivElement>(null);
  const info = simInfo(id)!;
  const still = useReducedMotion();

  useEffect(() => {
    const el = box.current;
    if (!el || still) return;
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      // The first frame after a pause only sets the clock.
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      setT((prev) => prev + dt);
      raf = requestAnimationFrame(tick);
    };
    const seen = new IntersectionObserver(
      ([entry]) => {
        cancelAnimationFrame(raf);
        last = 0;
        if (entry.isIntersecting) raf = requestAnimationFrame(tick);
      },
      { threshold: 0.1 },
    );
    seen.observe(el);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [still]);

  const algo = ALGOS.some((s) => s.id === id);
  const part = { ...BOX, color: INK[info.color], tint: "", wash: "", items: [], a: 0, b: 1 };
  return (
    <div ref={box} style={{ backgroundColor: palette.bg }} className="relative aspect-[800/440] w-full overflow-hidden">
      <svg viewBox="0 0 800 440" className="block h-full w-full" role="img" aria-label={`Live animation: ${info.label}`}>
        <LiveSim part={algo ? { ...part, type: "algo", mode: id as AlgoMode } : { ...part, type: "sim", mode: id as SimMode }} lp={1} since={t} palette={palette} still={still} uid="preview" />
      </svg>
    </div>
  );
}

/** A live simulation to play with on the landing page, with the lesson it leads to. */
export function LandingPreview({ theme, onStart }: { theme: BoardTheme; onStart: (topic: string) => void }) {
  const [active, setActive] = useState(0);
  const { id, says } = SHOWCASE[active];
  const info = simInfo(id)!;
  return (
    <section className="mt-9 w-full sm:mt-12" aria-labelledby="live-engine-heading">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <h2 id="live-engine-heading" className="flex items-center gap-2 text-xs font-semibold text-ink/60 sm:text-sm">
          <span className="size-2 animate-pulse rounded-full bg-emerald-500" aria-hidden />
          Lessons are built from living drawings like these
        </h2>
        <Link href={`/playground?mode=lab&preset=${id}`} className="flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
          Try all {COUNT} in the Sim Lab <Icon name="arrowRight" className="size-3.5" />
        </Link>
      </div>

      <div className="overflow-hidden rounded-2xl border border-black/10 bg-white shadow-[0_10px_30px_-16px_rgb(0_0_0/0.22)]">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-b border-black/5 bg-paper/60 px-3 py-2">
          {SHOWCASE.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={i === active}
              onClick={() => setActive(i)}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition active:scale-95 ${
                i === active ? "bg-ink text-white shadow-xs" : "bg-white text-ink/70 ring-1 ring-black/10 hover:text-ink"
              }`}
            >
              {simInfo(s.id)!.label}
            </button>
          ))}
        </div>
        <Stage key={id} id={id} palette={BOARD_THEMES[theme] ?? BOARD_THEMES.slate} />
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-3.5 py-2.5 sm:px-4">
          <p className="min-w-0 flex-1 text-xs text-ink/70 sm:text-sm">{says}</p>
          <button
            type="button"
            onClick={() => onStart(info.topic)}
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
