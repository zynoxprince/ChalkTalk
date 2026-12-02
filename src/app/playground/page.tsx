"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Board } from "@/components/board/Board";
import { ExploreBar } from "@/components/app/ExploreBar";
import { Captions } from "@/components/player/Captions";
import { Controls, nextRate } from "@/components/player/Controls";
import { Logo } from "@/components/app/Logo";
import { Icon } from "@/components/ui/Icon";
import { DEFAULT_EXPLORE, detectExploreCapabilities, type ExploreOverrides } from "@/lib/board/explore";
import { exportBoardPng } from "@/lib/client/exportBoard";
import { FIXTURE_SCENES } from "@/lib/lesson/fixture";
import type { Action, Scene } from "@/lib/lesson/schema";
import type { SavedLesson } from "@/lib/lesson/saved";
import { compileTimeline, estimateDuration, type AudioInfo } from "@/lib/board/timeline";
import { frameAt } from "@/lib/board/state";
import { BOARD_THEMES, THEME_ORDER, type BoardTheme } from "@/lib/board/themes";
import { LessonPlayer } from "@/lib/player/player";
import { usePlayback } from "@/lib/player/usePlayback";

const noopSubscribe = () => () => {};

function labAction(partial: Partial<Action> & { id: string; kind: Action["kind"] }): Action {
  return {
    id: partial.id,
    kind: partial.kind,
    cue: partial.cue ?? "explore",
    text: partial.text ?? null,
    items: partial.items ?? null,
    icon: partial.icon ?? null,
    at: partial.at ?? { col: 1, row: 0, w: 10, h: 6 },
    from: partial.from ?? null,
    to: partial.to ?? null,
    target: partial.target ?? null,
    color: partial.color ?? "blue",
    expr: partial.expr ?? null,
  };
}

type LabCategory = "All" | "AI & CS" | "Physics" | "Space" | "Biology" | "Econ & Earth";
const LAB_CATEGORIES: LabCategory[] = ["All", "AI & CS", "Physics", "Space", "Biology", "Econ & Earth"];

interface LabPreset {
  id: string;
  label: string;
  category: Exclude<LabCategory, "All">;
  title: string;
  topic: string;
  action: Action;
}

const LAB_PRESETS: LabPreset[] = [
  { id: "attention", label: "LLM Self-Attention", category: "AI & CS", title: "Transformer Self-Attention", topic: "how do large language models work", action: labAction({ id: "l1", kind: "algo", expr: "attention", items: ["The", "cat", "sat", "on", "the", "mat"], color: "purple" }) },
  { id: "heart_pump", label: "Heart & ECG", category: "Biology", title: "Four-Chamber Heart & ECG", topic: "how does the human heart pump blood", action: labAction({ id: "l27", kind: "sim", expr: "heart_pump", color: "red" }) },
  { id: "greenhouse", label: "Greenhouse Effect", category: "Econ & Earth", title: "Greenhouse Effect & Infrared Heat", topic: "how does the greenhouse effect warm Earth", action: labAction({ id: "l28", kind: "sim", expr: "greenhouse", color: "orange" }) },
  { id: "blockchain", label: "Blockchain Ledger", category: "AI & CS", title: "Cryptographic Blockchain Tamper Proof", topic: "how does blockchain work", action: labAction({ id: "l29", kind: "sim", expr: "blockchain", color: "green" }) },
  { id: "encryption", label: "End-to-End Crypto", category: "AI & CS", title: "Public-Key Encryption Pipeline", topic: "how does encryption protect messages", action: labAction({ id: "l23", kind: "sim", expr: "encryption", color: "purple" }) },
  { id: "rocket_staging", label: "Rocket Staging", category: "Space", title: "Multi-Stage Orbital Rocket Launch", topic: "how do rockets reach orbit", action: labAction({ id: "l24", kind: "sim", expr: "rocket_staging", color: "blue" }) },
  { id: "mitosis", label: "Cell Mitosis", category: "Biology", title: "Cell Division (Mitosis)", topic: "how do cells divide in mitosis", action: labAction({ id: "l25", kind: "sim", expr: "mitosis", color: "green" }) },
  { id: "atom_orbitals", label: "Quantum Orbitals", category: "Physics", title: "Quantum Photon Jumps", topic: "how do electrons orbit atoms", action: labAction({ id: "l26", kind: "sim", expr: "atom_orbitals", color: "purple" }) },
  { id: "neural_backprop", label: "Neural Backprop", category: "AI & CS", title: "Neural Backpropagation", topic: "how do neural networks learn with backpropagation", action: labAction({ id: "l2", kind: "sim", expr: "neural_backprop", color: "purple" }) },
  { id: "double_slit", label: "Double-Slit Quantum", category: "Physics", title: "Quantum Double-Slit Interference", topic: "how does the double slit experiment work", action: labAction({ id: "l3", kind: "sim", expr: "double_slit", color: "blue" }) },
  { id: "sound_longitudinal", label: "Sound Compression", category: "Physics", title: "Longitudinal Sound Waves", topic: "how do sound waves travel through air", action: labAction({ id: "l4", kind: "sim", expr: "sound_longitudinal", color: "blue" }) },
  { id: "blackhole_lensing", label: "Gravitational Lensing", category: "Space", title: "Black Hole Gravitational Lensing", topic: "how do black holes bend light", action: labAction({ id: "l5", kind: "sim", expr: "blackhole_lensing", color: "orange" }) },
  { id: "solar", label: "Kepler Solar System", category: "Space", title: "Keplerian Orbital System", topic: "what is the speed of gravity", action: labAction({ id: "l6", kind: "solar", items: ["Sun", "Mercury", "Venus", "Earth", "Mars"], expr: "disappear", color: "orange" }) },
  { id: "dna_replication", label: "DNA Replication", category: "Biology", title: "DNA Helicase Replication Fork", topic: "how does DNA replicate", action: labAction({ id: "l7", kind: "sim", expr: "dna_replication", color: "green" }) },
  { id: "photosynthesis", label: "Photosynthesis", category: "Biology", title: "Chloroplast Photosynthesis", topic: "how does photosynthesis work", action: labAction({ id: "l8", kind: "sim", expr: "photosynthesis", color: "green" }) },
  { id: "immune", label: "Immune Defense", category: "Biology", title: "Antibodies vs Viruses", topic: "how does the immune system fight viruses", action: labAction({ id: "l9", kind: "sim", expr: "immune", color: "green" }) },
  { id: "supply_demand", label: "Supply & Demand", category: "Econ & Earth", title: "Market Equilibrium Shift", topic: "how do supply and demand set prices", action: labAction({ id: "l10", kind: "sim", expr: "supply_demand", color: "green" }) },
  { id: "tectonics", label: "Plate Tectonics", category: "Econ & Earth", title: "Oceanic Subduction & Magma", topic: "what causes earthquakes and volcanoes", action: labAction({ id: "l11", kind: "sim", expr: "tectonics", color: "red" }) },
  { id: "concentric", label: "Earth Cutaway", category: "Econ & Earth", title: "Earth Concentric Layers", topic: "what are the layers of the Earth", action: labAction({ id: "l12", kind: "diagram", expr: "concentric", items: ["Inner Core", "Outer Core", "Mantle", "Crust", "Atmosphere"], color: "orange" }) },
  { id: "stack", label: "3D AI Stack", category: "AI & CS", title: "3D Isometric Architecture Stack", topic: "how is modern AI software stack layered", action: labAction({ id: "l13", kind: "diagram", expr: "stack", items: ["User App", "LLM Agents", "Weights & Attention", "GPU Kernels", "Silicon"], color: "blue" }) },
  { id: "sort", label: "Live Sorting", category: "AI & CS", title: "Step-by-Step Bubble Sort", topic: "how do sorting algorithms work", action: labAction({ id: "l14", kind: "algo", expr: "sort", items: ["64", "28", "72", "18", "52", "36"], color: "blue" }) },
  { id: "search", label: "Binary Search", category: "AI & CS", title: "Binary Search Narrowing", topic: "how does binary search work", action: labAction({ id: "l15", kind: "algo", expr: "search", items: ["4", "11", "18", "25", "32", "41", "53", "67"], color: "green" }) },
  { id: "grid_warp", label: "Matrix Warp", category: "Physics", title: "2D Linear Transformation", topic: "how do matrices transform space", action: labAction({ id: "l16", kind: "sim", expr: "grid_warp", color: "blue" }) },
  { id: "doppler", label: "Doppler Shift", category: "Physics", title: "Doppler Wave Compression", topic: "how does the Doppler effect work", action: labAction({ id: "l17", kind: "sim", expr: "doppler", color: "orange" }) },
  { id: "pendulum_wave", label: "Pendulum Wave", category: "Physics", title: "Harmonic Pendulum Wave", topic: "why do pendulums create harmonic waves", action: labAction({ id: "l18", kind: "sim", expr: "pendulum_wave", color: "purple" }) },
  { id: "gravity_well", label: "Gravity Well", category: "Space", title: "3D Spacetime Gravity Funnel", topic: "how does general relativity curve spacetime", action: labAction({ id: "l19", kind: "sim", expr: "gravity_well", color: "purple" }) },
  { id: "prism", label: "Prism Dispersion", category: "Physics", title: "Spectral Light Refraction", topic: "why does a prism split white light into a rainbow", action: labAction({ id: "l20", kind: "field", expr: "prism", color: "blue" }) },
  { id: "tangent", label: "Calculus Tangent", category: "Physics", title: "Sliding Derivative Tangent", topic: "what is a derivative in calculus", action: labAction({ id: "l21", kind: "plot", text: "y = x²", expr: "x^2; -2..2 tangent", color: "blue" }) },
  { id: "spectrum", label: "EM Spectrum", category: "Physics", title: "Electromagnetic Spectrum", topic: "what is the electromagnetic spectrum", action: labAction({ id: "l22", kind: "spectrum", items: ["Radio", "Infrared", "Visible", "UV", "X-Ray", "Gamma"], expr: "Visible", color: "purple" }) },
];

/**
 * ChalkTalk 5.3 Animation Studio & Interactive Simulation Lab.
 * Switch between full choreographed Movie Studio playback and the Interactive Lab
 * to directly manipulate 29 live simulations at 60fps!
 */
export default function Playground() {
  const [studioMode, setStudioMode] = useState<"movie" | "lab">("movie");
  const [labCat, setLabCat] = useState<LabCategory>("All");
  const [labId, setLabId] = useState<string>(LAB_PRESETS[0].id);
  const [labFullscreen, setLabFullscreen] = useState(false);
  const [scenes, setScenes] = useState<Scene[]>(FIXTURE_SCENES);
  const [theme, setTheme] = useState<BoardTheme>("slate");
  const [explore, setExplore] = useState<ExploreOverrides>(DEFAULT_EXPLORE);
  const [exploreRunning, setExploreRunning] = useState(true);
  const [savedPng, setSavedPng] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const visiblePresets = useMemo(
    () => (labCat === "All" ? LAB_PRESETS : LAB_PRESETS.filter((p) => p.category === labCat)),
    [labCat],
  );
  const activePreset = useMemo(() => LAB_PRESETS.find((p) => p.id === labId) ?? LAB_PRESETS[0], [labId]);

  const activeScenes: Scene[] = useMemo(() => {
    if (studioMode === "movie") return scenes;
    return [
      {
        id: `lab-${activePreset.id}`,
        kind: "chapter",
        title: activePreset.title,
        segments: [
          {
            id: `lab-seg-${activePreset.id}`,
            sig: "",
            narration: `Explore ${activePreset.title} interactively in real time.`,
            actions: [activePreset.action],
          },
        ],
      },
    ];
  }, [studioMode, scenes, activePreset]);

  const timeline = useMemo(() => {
    const audio = new Map<string, AudioInfo>();
    for (const s of activeScenes) {
      for (const g of s.segments) audio.set(g.id, { duration: Math.max(8, estimateDuration(g.narration)), ok: false });
    }
    return compileTimeline(activeScenes.map((scene) => ({ scene })), audio, { complete: true });
  }, [activeScenes]);

  // ?sample=<slug> loads /samples/<slug>.json; ?mode=lab opens Interactive Lab directly.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "lab") {
      requestAnimationFrame(() => setStudioMode("lab"));
    }
    const presetParam = params.get("preset");
    if (presetParam && LAB_PRESETS.some((p) => p.id === presetParam)) {
      requestAnimationFrame(() => {
        setStudioMode("lab");
        setLabId(presetParam);
      });
    }
    const themeParam = params.get("theme") as BoardTheme | null;
    if (themeParam && THEME_ORDER.includes(themeParam)) {
      requestAnimationFrame(() => setTheme(themeParam));
    }
    const slug = params.get("sample");
    if (!slug) return;
    fetch(`/samples/${encodeURIComponent(slug)}.json`)
      .then((r) => r.json())
      .then((l: SavedLesson) => setScenes(l.scenes))
      .catch(() => {});
  }, []);

  const [player] = useState(() => new LessonPlayer({ ctx: null }));
  const [captions, setCaptions] = useState(true);
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const [frozen, setFrozen] = useState<number | null>(() => {
    if (typeof window === "undefined") return null;
    const t = parseFloat(new URLSearchParams(window.location.search).get("t") ?? "");
    return Number.isNaN(t) ? null : t;
  });

  useEffect(() => {
    player.setTimeline(timeline);
    if (studioMode === "lab") {
      player.pause();
      player.seek(6.2);
    } else if (frozen !== null) {
      player.seek(frozen);
    }
    // Re-run only when the lesson/preset changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player, timeline, studioMode]);

  // Live 60fps clock for Interactive Lab mode!
  useEffect(() => {
    if (studioMode !== "lab" || !exploreRunning) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      setExplore((cur) => ({ ...cur, liveOffset: cur.liveOffset + dt }));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [studioMode, exploreRunning]);

  const snap = usePlayback(player);
  const time = studioMode === "lab" ? 6.2 : (frozen ?? snap.time);
  const frame = frameAt(timeline, time);
  const exploreCapabilities = useMemo(() => detectExploreCapabilities(frame.items.map((it) => it.el)), [frame]);

  // Keyboard support in Lab mode (Escape exits fullscreen, F toggles fullscreen, Left/Right step through presets).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA")) return;
      if (e.key === "Escape" && labFullscreen) setLabFullscreen(false);
      else if (e.key === "f" && studioMode === "lab" && !e.metaKey && !e.ctrlKey) setLabFullscreen((v) => !v);
      else if (studioMode === "lab" && (e.key === "ArrowRight" || e.key === "ArrowLeft") && visiblePresets.length > 1) {
        const idx = visiblePresets.findIndex((p) => p.id === activePreset.id);
        const step = e.key === "ArrowRight" ? 1 : -1;
        const next = visiblePresets[(Math.max(0, idx) + step + visiblePresets.length) % visiblePresets.length];
        if (next) {
          setLabId(next.id);
          setExplore(DEFAULT_EXPLORE);
          setExploreRunning(true);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [labFullscreen, studioMode, visiblePresets, activePreset.id]);

  if (!mounted) return null;

  const chapters = timeline.scenes.map((s) => ({ title: s.title, start: s.start }));
  const warnings = timeline.scenes.flatMap((s) => s.warnings);
  const cycleTheme = () => setTheme((prev) => THEME_ORDER[(THEME_ORDER.indexOf(prev) + 1) % THEME_ORDER.length]);

  const handleSavePng = async () => {
    const ok = await exportBoardPng(svgRef.current, frame.scene?.title ?? "chalktalk-studio", BOARD_THEMES[theme]?.bg);
    if (ok) {
      setSavedPng(true);
      setTimeout(() => setSavedPng(false), 1800);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-3 p-3 sm:gap-4 sm:p-6" data-scene-ends={JSON.stringify(timeline.scenes.map((s) => +(s.contentEnd + 0.2).toFixed(2)))}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <Link href="/" className="rounded-lg">
            <Logo />
          </Link>
          <div className="flex items-center rounded-full border border-black/10 bg-white p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setLabFullscreen(false);
                setStudioMode("movie");
              }}
              className={`rounded-full px-3 py-1 transition ${studioMode === "movie" ? "bg-accent text-white shadow-xs" : "text-ink/70 hover:text-ink"}`}
            >
              Movie Studio
            </button>
            <button
              type="button"
              onClick={() => {
                setStudioMode("lab");
                setExplore(DEFAULT_EXPLORE);
                setExploreRunning(true);
              }}
              className={`flex items-center gap-1 rounded-full px-3 py-1 transition ${studioMode === "lab" ? "bg-accent text-white shadow-xs" : "text-ink/70 hover:text-ink"}`}
            >
              <Icon name="sliders" className="size-3.5" /> Interactive Lab
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {THEME_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setTheme(id)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                theme === id ? "bg-ink text-white" : "border border-black/10 bg-white text-ink/70 hover:bg-black/5"
              }`}
            >
              {BOARD_THEMES[id].label}
            </button>
          ))}
          {studioMode === "lab" && (
            <>
              <button
                type="button"
                onClick={() => setLabFullscreen((v) => !v)}
                aria-label={labFullscreen ? "Exit fullscreen lab" : "Fullscreen lab"}
                className="flex items-center gap-1 rounded-full border border-black/10 bg-white px-3 py-1 text-xs font-medium text-ink/75 transition hover:bg-black/5"
              >
                <Icon name={labFullscreen ? "minimize" : "maximize"} className="size-3.5" />
                <span className="hidden sm:inline">Fullscreen</span>
              </button>
              <Link
                href={`/?topic=${encodeURIComponent(activePreset.topic)}&level=beginner`}
                className="flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
              >
                Teach me this →
              </Link>
            </>
          )}
          <button
            type="button"
            onClick={handleSavePng}
            className="flex items-center gap-1 rounded-full border border-black/10 bg-white px-3 py-1 text-xs font-medium text-ink/75 transition hover:bg-black/5"
          >
            <Icon name={savedPng ? "check" : "download"} className="size-3.5" />
            {savedPng ? "Saved!" : "PNG"}
          </button>
        </div>
      </header>

      {studioMode === "movie" ? (
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
          {timeline.scenes.map((sc) => {
            const active = frame.scene?.id === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => {
                  setFrozen(null);
                  player.seek(sc.start);
                  if (player.state !== "playing") player.play();
                }}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                  active ? "bg-accent text-white shadow-xs" : "border border-black/10 bg-white/80 text-ink/70 hover:border-accent hover:text-accent"
                }`}
              >
                {sc.title}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {/* Category Filter Bar */}
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5" role="tablist" aria-label="Simulation categories">
            {LAB_CATEGORIES.map((cat) => {
              const count = cat === "All" ? LAB_PRESETS.length : LAB_PRESETS.filter((p) => p.category === cat).length;
              const active = labCat === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setLabCat(cat);
                    const nextList = cat === "All" ? LAB_PRESETS : LAB_PRESETS.filter((p) => p.category === cat);
                    if (nextList.length && !nextList.some((p) => p.id === labId)) {
                      setLabId(nextList[0].id);
                      setExplore(DEFAULT_EXPLORE);
                      setExploreRunning(true);
                    }
                  }}
                  className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                    active ? "bg-ink text-white" : "bg-black/5 text-ink/65 hover:bg-black/10 hover:text-ink"
                  }`}
                >
                  <span>{cat}</span>
                  <span className={`rounded-full px-1.5 text-[10px] ${active ? "bg-white/20 text-white" : "bg-black/10 text-ink/60"}`}>{count}</span>
                </button>
              );
            })}
          </div>
          {/* Filtered Preset Rail */}
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            {visiblePresets.map((pr) => {
              const active = pr.id === activePreset.id;
              return (
                <button
                  key={pr.id}
                  type="button"
                  onClick={() => {
                    setLabId(pr.id);
                    setExplore(DEFAULT_EXPLORE);
                    setExploreRunning(true);
                  }}
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                    active ? "bg-accent text-white shadow-xs" : "border border-black/10 bg-white/85 text-ink/75 hover:border-accent hover:text-accent"
                  }`}
                >
                  {pr.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div
        className={
          studioMode === "lab" && labFullscreen
            ? "fixed inset-0 z-50 flex flex-col justify-between gap-2 bg-[#0c1018] p-3 sm:p-5"
            : "flex flex-col gap-3"
        }
      >
        {studioMode === "lab" && labFullscreen && (
          <div className="flex items-center justify-between gap-2 text-white">
            <div className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 rounded-full bg-indigo-500/25 px-2.5 py-0.5 text-xs font-semibold text-indigo-200">{activePreset.category}</span>
              <p className="truncate text-sm font-semibold">{activePreset.title}</p>
              <span className="hidden shrink-0 text-xs text-white/50 sm:inline">
                {Math.max(1, visiblePresets.findIndex((p) => p.id === activePreset.id) + 1)} / {visiblePresets.length}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <div className="flex items-center rounded-full bg-white/10 p-0.5">
                <button
                  type="button"
                  aria-label="Previous simulation"
                  onClick={() => {
                    const idx = visiblePresets.findIndex((p) => p.id === activePreset.id);
                    const prev = visiblePresets[(Math.max(0, idx) - 1 + visiblePresets.length) % visiblePresets.length];
                    if (prev) {
                      setLabId(prev.id);
                      setExplore(DEFAULT_EXPLORE);
                      setExploreRunning(true);
                    }
                  }}
                  className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-white/80 hover:bg-white/15 hover:text-white"
                >
                  ‹ Prev
                </button>
                <button
                  type="button"
                  aria-label="Next simulation"
                  onClick={() => {
                    const idx = visiblePresets.findIndex((p) => p.id === activePreset.id);
                    const next = visiblePresets[(Math.max(0, idx) + 1) % visiblePresets.length];
                    if (next) {
                      setLabId(next.id);
                      setExplore(DEFAULT_EXPLORE);
                      setExploreRunning(true);
                    }
                  }}
                  className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-white/80 hover:bg-white/15 hover:text-white"
                >
                  Next ›
                </button>
              </div>
              <Link
                href={`/?topic=${encodeURIComponent(activePreset.topic)}&level=beginner`}
                className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-600"
              >
                Teach me this →
              </Link>
              <button
                type="button"
                onClick={() => setLabFullscreen(false)}
                className="flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white hover:bg-white/25"
              >
                <Icon name="minimize" className="size-3.5" /> Exit
              </button>
            </div>
          </div>
        )}

        <div
          style={{ backgroundColor: BOARD_THEMES[theme].bg }}
          className={
            studioMode === "lab" && labFullscreen
              ? "mx-auto flex min-h-0 flex-1 w-full max-w-[1440px] items-center justify-center overflow-hidden rounded-2xl border border-white/10 shadow-2xl"
              : "overflow-hidden rounded-2xl border border-black/10 shadow-sm"
          }
        >
          <Board
            timeline={timeline}
            time={time}
            precomputedFrame={frame}
            theme={theme}
            camera={studioMode === "movie"}
            explore={studioMode === "lab" ? explore : undefined}
            svgRef={svgRef}
            interactive
            onAsk={(el) => alert(`Ask about: ${el.label}`)}
            className={studioMode === "lab" && labFullscreen ? "block max-h-full w-full aspect-video" : "block aspect-video w-full"}
          />
        </div>

        {studioMode === "lab" && (
          <ExploreBar
            capabilities={exploreCapabilities}
            value={explore}
            running={exploreRunning}
            darkSurface={labFullscreen}
            onChange={setExplore}
            onToggleRunning={() => setExploreRunning((r) => !r)}
            onReset={() => setExplore(DEFAULT_EXPLORE)}
            onClose={() => {
              setLabFullscreen(false);
              setStudioMode("movie");
            }}
          />
        )}
      </div>

      {studioMode === "movie" && captions && <Captions segment={frame.segment} wordIndex={frame.wordIndex} />}
      {studioMode === "movie" && (
        <div className="rounded-2xl border border-black/10 bg-white/90 px-3 py-2 shadow-sm">
          <Controls
            state={snap.state}
            time={time}
            duration={timeline.duration}
            readyUntil={timeline.readyUntil}
            complete={timeline.complete}
            chapters={chapters}
            captions={captions}
            rate={snap.rate}
            theme={theme}
            onToggle={() => {
              setFrozen(null);
              player.toggle();
            }}
            onRestart={() => {
              setFrozen(null);
              player.restart();
            }}
            onSeek={(t) => {
              setFrozen(null);
              player.seek(t);
            }}
            onCaptions={() => setCaptions((c) => !c)}
            onCycleRate={() => player.setPlaybackRate(nextRate(snap.rate))}
            onCycleTheme={cycleTheme}
          />
        </div>
      )}
      {warnings.length > 0 && (
        <pre className="rounded-xl bg-red-50 p-3 text-xs text-red-700">
          <Icon name="alert" className="mr-1 inline size-3.5" />
          {warnings.join("\n")}
        </pre>
      )}
    </main>
  );
}
