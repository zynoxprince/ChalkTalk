"use client";

import type { TimedSegment } from "@/lib/board/timeline";

interface CaptionsProps {
  segment: TimedSegment | null;
  wordIndex: number;
  /** "inline" sits cleanly below the board; "overlay" floats over the board in fullscreen/theater mode. */
  variant?: "inline" | "overlay";
  className?: string;
}

/** The sentence being spoken, with smooth karaoke word emphasis as each word lands. */
export function Captions({ segment, wordIndex, variant = "inline", className = "" }: CaptionsProps) {
  if (variant === "overlay") {
    if (!segment) return null;
    return (
      <div className={`pointer-events-none px-3 text-center ${className}`} aria-live="off">
        <p className="mx-auto inline-block max-w-3xl rounded-xl bg-black/75 px-3.5 py-1.5 text-sm leading-snug text-white shadow-lg backdrop-blur-sm sm:text-base">
          {segment.words.map((w, i) => (
            <span
              key={i}
              className={`transition-colors duration-100 ${
                i === wordIndex ? "font-semibold text-amber-300" : i < wordIndex ? "text-white" : "text-white/50"
              }`}
            >
              {w.text}{" "}
            </span>
          ))}
        </p>
      </div>
    );
  }

  return (
    <div className={`min-h-[2.75rem] sm:min-h-[3.25rem] text-center text-[13.5px] leading-snug sm:text-[15.5px] sm:leading-relaxed ${className}`} aria-live="off">
      {segment ? (
        <p className="mx-auto max-w-3xl text-balance">
          {segment.words.map((w, i) => (
            <span
              key={i}
              className={`inline transition-colors duration-100 ${
                i === wordIndex
                  ? "rounded bg-marker/45 px-0.5 font-medium text-ink"
                  : i < wordIndex
                    ? "text-ink"
                    : "text-ink/35"
              }`}
            >
              {w.text}{" "}
            </span>
          ))}
        </p>
      ) : (
        <p className="text-ink/25">&nbsp;</p>
      )}
    </div>
  );
}
