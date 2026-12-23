"use client";

import { captionAt } from "@/lib/board/state";
import type { TimedSegment, Timeline } from "@/lib/board/timeline";
import type { LessonPlayer } from "@/lib/player/player";
import { usePlayhead } from "@/lib/player/usePlayback";

interface CaptionsProps {
  segment: TimedSegment | null;
  wordIndex: number;
  /** "inline" sits cleanly below the board; "overlay" floats over the board in fullscreen/theater mode. */
  variant?: "inline" | "overlay";
  className?: string;
}

/** Captions that follow a playhead; they re-render once per word, not once per frame. */
export function LiveCaptions({ player, timeline, ...rest }: Omit<CaptionsProps, "segment" | "wordIndex"> & { player: LessonPlayer; timeline: Timeline | null }) {
  // One number stands for "this word of this line".
  const at = usePlayhead(player, (t) => {
    const c = timeline && captionAt(timeline, t);
    return c && c.index >= 0 ? c.index * 1000 + c.wordIndex + 1 : -1;
  });
  return <Captions segment={at >= 0 ? (timeline?.segments[Math.floor(at / 1000)] ?? null) : null} wordIndex={at >= 0 ? (at % 1000) - 1 : -1} {...rest} />;
}

/**
 * The sentence being spoken, with each word marked as it lands. The mark only
 * uses colour and shadow: anything that changes a word's width (bold, padding)
 * would make the whole line shuffle sideways on every word.
 */
export function Captions({ segment, wordIndex, variant = "inline", className = "" }: CaptionsProps) {
  if (variant === "overlay") {
    if (!segment) return null;
    return (
      <div className={`pointer-events-none px-3 text-center ${className}`} aria-live="off">
        <p key={segment.id} className="caption-line mx-auto inline-block max-w-3xl rounded-xl bg-black/75 px-3.5 py-1.5 text-sm font-medium leading-snug text-white shadow-lg backdrop-blur-sm sm:text-base">
          {segment.words.map((w, i) => (
            <span key={i} className={`transition-colors duration-150 ${i === wordIndex ? "text-amber-300" : i < wordIndex ? "text-white" : "text-white/50"}`}>
              {w.text}{" "}
            </span>
          ))}
        </p>
      </div>
    );
  }

  return (
    <div className={`min-h-[2.75rem] text-center text-[13.5px] leading-snug sm:min-h-[3.25rem] sm:text-[15.5px] sm:leading-relaxed ${className}`} aria-live="off">
      {segment ? (
        <p key={segment.id} className="caption-line mx-auto max-w-3xl text-balance">
          {segment.words.map((w, i) => (
            <span key={i}>
              <span className={`caption-word ${i === wordIndex ? "is-now text-ink" : i < wordIndex ? "text-ink" : "text-ink/35"}`}>{w.text}</span>{" "}
            </span>
          ))}
        </p>
      ) : (
        <p className="text-ink/25">&nbsp;</p>
      )}
    </div>
  );
}
