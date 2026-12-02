"use client";

import { Icon } from "@/components/ui/Icon";
import { DEFAULT_EXPLORE, type ExploreCapabilities, type ExploreOverrides } from "@/lib/board/explore";

interface ExploreBarProps {
  capabilities: ExploreCapabilities;
  value: ExploreOverrides;
  running: boolean;
  darkSurface?: boolean;
  onChange: (next: ExploreOverrides) => void;
  onToggleRunning: () => void;
  onReset: () => void;
  onClose: () => void;
}

/**
 * Bret-Victor style "Pause-to-Explore" direct-manipulation sandbox bar.
 * Lets learners scrub curve tangents, shift supply/demand equilibrium, tweak wave frequency,
 * vanish stars, or slow down physics simulations live at 60fps while the narrator waits!
 */
export function ExploreBar({
  capabilities,
  value,
  running,
  darkSurface = false,
  onChange,
  onToggleRunning,
  onReset,
  onClose,
}: ExploreBarProps) {
  const pillCls = darkSurface
    ? "border-white/15 bg-black/75 text-white shadow-lg backdrop-blur-md"
    : "border-accent/25 bg-white/95 text-ink shadow-md backdrop-blur-md";
  const mutedCls = darkSurface ? "text-white/65" : "text-ink/60";
  const btnCls = darkSurface
    ? "bg-white/10 text-white hover:bg-white/20"
    : "bg-black/5 text-ink hover:bg-black/10";

  return (
    <div
      className={`flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-2xl border px-2.5 py-1.5 text-[11px] sm:gap-x-3 sm:px-3 sm:py-2 sm:text-xs ${pillCls}`}
      role="region"
      aria-label="Interactive simulation controls"
    >
      {/* Active interactive lab badge */}
      <div className="flex max-w-[120px] items-center gap-1 font-semibold sm:max-w-none sm:gap-1.5">
        <span className={`size-2 shrink-0 rounded-full ${running ? "animate-pulse bg-emerald-500" : "bg-amber-500"}`} aria-hidden />
        <Icon name="sliders" className="hidden size-3.5 shrink-0 text-accent sm:inline" />
        <span className="truncate">{capabilities.label}</span>
      </div>

      {/* Live simulation play/pause while lesson audio stays paused */}
      <button
        type="button"
        onClick={onToggleRunning}
        className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-semibold transition active:scale-95 sm:px-2.5 sm:py-1 ${
          running ? "bg-emerald-600 text-white hover:bg-emerald-700" : btnCls
        }`}
        aria-label={running ? "Pause live simulation" : "Run live simulation"}
      >
        <Icon name={running ? "pause" : "play"} className="size-3" />
        <span>{running ? "Live" : "Frozen"}</span>
      </button>

      {/* Speed slider */}
      <label className="flex shrink-0 items-center gap-1 sm:gap-1.5">
        <span className={`hidden font-medium sm:inline ${mutedCls}`}>Speed</span>
        <input
          type="range"
          min={0.25}
          max={3}
          step={0.25}
          value={value.speedMul}
          onChange={(e) => onChange({ ...value, speedMul: Number(e.target.value) })}
          aria-label="Simulation speed"
          className="h-1.5 w-14 cursor-pointer accent-accent sm:w-20"
        />
        <span className="w-7 font-mono text-[10px] font-semibold tabular-nums sm:w-8 sm:text-[11px]">{value.speedMul.toFixed(2).replace(/\.00$/, "")}×</span>
      </label>

      {/* Frequency slider (for waves, Doppler, sound, pendulums, ripples) */}
      {capabilities.hasFrequency && (
        <label className="flex items-center gap-1.5">
          <span className={`font-medium ${mutedCls}`}>Freq</span>
          <input
            type="range"
            min={0.5}
            max={2.5}
            step={0.1}
            value={value.freqMul}
            onChange={(e) => onChange({ ...value, freqMul: Number(e.target.value) })}
            aria-label="Wave frequency"
            className="h-1.5 w-16 cursor-pointer accent-accent sm:w-20"
          />
          <span className="w-7 font-mono text-[11px] font-semibold tabular-nums">{value.freqMul.toFixed(1)}×</span>
        </label>
      )}

      {/* Direct parameter scrub slider (tangent x, spectrum position, demand shift, DNA fork, double slit) */}
      {capabilities.scrubLabel && (
        <div className="flex items-center gap-1.5">
          <label className="flex items-center gap-1.5">
            <span className={`font-medium ${mutedCls}`}>{capabilities.scrubLabel}</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={value.scrub ?? 0.5}
              onChange={(e) => onChange({ ...value, scrub: Number(e.target.value) })}
              aria-label={capabilities.scrubLabel}
              className="h-1.5 w-20 cursor-pointer accent-accent sm:w-24"
            />
          </label>
          {value.scrub !== null && (
            <button
              type="button"
              onClick={() => onChange({ ...value, scrub: null })}
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${btnCls}`}
              title="Return to automatic animation"
            >
              Auto
            </button>
          )}
        </div>
      )}

      {/* Interactive star-vanish button for Solar systems */}
      {capabilities.hasSolarVanish && (
        <button
          type="button"
          onClick={() => onChange({ ...value, vanishNow: !value.vanishNow })}
          className={`rounded-full px-2.5 py-1 font-semibold transition active:scale-95 ${
            value.vanishNow ? "bg-purple-600 text-white hover:bg-purple-700" : btnCls
          }`}
        >
          {value.vanishNow ? "Restore Star" : "Vanish Star!"}
        </button>
      )}

      <div className="ml-auto flex items-center gap-1">
        {(value.speedMul !== DEFAULT_EXPLORE.speedMul ||
          value.freqMul !== DEFAULT_EXPLORE.freqMul ||
          value.scrub !== null ||
          value.vanishNow) && (
          <button type="button" onClick={onReset} className={`rounded-full px-2 py-1 text-[11px] font-medium ${btnCls}`}>
            Reset
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close explore controls"
          className={`grid size-6 place-items-center rounded-full transition ${btnCls}`}
        >
          <Icon name="x" className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
