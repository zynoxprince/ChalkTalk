"use client";

import { useState } from "react";
import Link from "next/link";
import { GitHubMark, Icon } from "@/components/ui/Icon";
import { fmt } from "@/lib/player/format";
import { BOARD_THEMES, THEME_ORDER, type BoardTheme } from "@/lib/board/themes";
import { LEVELS, type Level } from "@/lib/lesson/vocabulary";
import type { SampleInfo } from "@/lib/lesson/saved";
import { LandingPreview } from "./LandingPreview";
import { Logo } from "./Logo";

const IDEAS = [
  "How do large language models work?",
  "What is the double-slit experiment?",
  "How does the human heart pump blood?",
  "How does the greenhouse effect warm Earth?",
  "How does blockchain work?",
  "What is the speed of gravity?",
];

const LEVEL_LABEL: Record<Level, { label: string; hint: string }> = {
  beginner: { label: "Beginner", hint: "Plain words and everyday analogies" },
  intermediate: { label: "Intermediate", hint: "High-school level, with real terms" },
  advanced: { label: "Advanced", hint: "Precise, with the underlying mechanism" },
};

export const REPO_URL = "https://github.com/zynoxprince/ChalkTalk";

interface LandingProps {
  initialTopic?: string;
  samples: SampleInfo[];
  recent?: string[];
  theme?: BoardTheme;
  onSelectTheme?: (next: BoardTheme) => void;
  onCycleTheme?: () => void;
  onStart: (topic: string, level: Level) => void;
  onSample: (slug: string) => void;
}

export function Landing({ initialTopic = "", samples, recent = [], theme = "paper", onSelectTheme, onCycleTheme, onStart, onSample }: LandingProps) {
  const [topic, setTopic] = useState(initialTopic);
  const [level, setLevel] = useState<Level>("beginner");
  const trimmed = topic.trim();
  const submit = () => trimmed.length >= 2 && onStart(trimmed, level);
  const themeLabel = (BOARD_THEMES[theme] ?? BOARD_THEMES.paper).label;

  return (
    <div className="landing flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-4 py-3.5 sm:px-6 sm:py-4">
        <Logo />
        <div className="flex items-center gap-1.5 sm:gap-2">
          {(onSelectTheme || onCycleTheme) && (
            <>
              <div className="hidden items-center rounded-full border border-black/10 bg-white/90 p-0.5 sm:flex" role="group" aria-label="Board theme">
                {THEME_ORDER.map((id) => {
                  const p = BOARD_THEMES[id];
                  const active = theme === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => (onSelectTheme ? onSelectTheme(id) : onCycleTheme?.())}
                      aria-pressed={active}
                      className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition ${
                        active ? "bg-ink text-white shadow-xs" : "text-ink/65 hover:text-ink"
                      }`}
                    >
                      <span className="size-2.5 rounded-full border border-black/20" style={{ backgroundColor: p.bg }} />
                      {p.label}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={onCycleTheme}
                title={`Default board style: ${themeLabel}`}
                className="flex items-center gap-1.5 rounded-full border border-black/10 bg-white/80 px-3 py-1.5 text-xs font-medium text-ink/75 transition hover:bg-white hover:text-ink active:scale-95 sm:hidden"
              >
                <span className="size-2.5 rounded-full border border-black/20" style={{ backgroundColor: (BOARD_THEMES[theme] ?? BOARD_THEMES.paper).bg }} />
                <span>{themeLabel}</span>
              </button>
            </>
          )}
          <Link
            href="/playground?mode=lab"
            className="flex items-center gap-1 rounded-full border border-accent/20 bg-accent-soft/60 px-2.5 py-1.5 text-xs font-medium text-accent transition hover:bg-accent-soft sm:gap-1.5 sm:px-3 sm:text-sm"
          >
            <Icon name="sliders" className="size-3.5 sm:size-4" />
            <span className="sm:hidden">Lab</span>
            <span className="hidden sm:inline">Sim Lab</span>
          </Link>
          <Link
            href="/playground"
            className="hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-ink/70 transition hover:bg-black/5 hover:text-ink md:flex"
          >
            <Icon name="pen" className="size-4" /> Studio
          </Link>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 rounded-full px-2.5 py-1.5 text-sm font-medium text-ink/70 transition hover:bg-black/5 hover:text-ink sm:px-3"
            aria-label="Source on GitHub"
          >
            <GitHubMark className="size-4" /> <span className="hidden sm:inline">GitHub</span>
          </a>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center px-4 pb-14 pt-4 sm:px-6 sm:pb-16 sm:pt-10">
        <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-accent/20 bg-accent-soft/80 px-3 py-1 text-xs font-semibold text-accent">
          <Icon name="sparkles" className="size-3.5" /> Interactive Animated Whiteboard Tutor
        </span>

        <h1 className="text-balance text-center text-[2.15rem] font-semibold leading-[1.12] tracking-tight sm:text-6xl">
          Learn anything on a <span className="marker-underline whitespace-nowrap font-hand text-[2.65rem] font-bold sm:text-7xl">whiteboard</span>.
        </h1>
        <p className="mt-3 max-w-xl text-balance text-center text-sm text-ink/65 sm:mt-4 sm:text-lg">
          Type a topic. Watch a live, animated two-minute lesson drawn and narrated just for you. Pause anytime to point and ask.
        </p>

        <form
          className="mt-6 w-full sm:mt-8"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div className="flex items-center gap-1.5 rounded-2xl border border-black/15 bg-white p-1.5 pl-3 shadow-[0_8px_30px_-12px_rgb(0_0_0/0.25)] transition focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15 sm:gap-2 sm:p-2 sm:pl-4">
            <Icon name="sparkles" className="size-4 shrink-0 text-accent sm:size-5" />
            <input
              name="topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              maxLength={160}
              placeholder="What do you want to understand?"
              aria-label="Topic to learn"
              className="min-w-0 flex-1 bg-transparent py-2 text-[15px] outline-none placeholder:text-ink/40 sm:text-lg"
            />
            <button
              type="submit"
              disabled={trimmed.length < 2}
              className="flex shrink-0 items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 active:scale-95 disabled:bg-black/10 disabled:text-ink/40 sm:px-5 sm:text-base"
            >
              <span className="sm:hidden">Go</span>
              <span className="hidden sm:inline">Teach me</span>
              <Icon name="arrowRight" className="size-4" />
            </button>
          </div>

          <fieldset className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
            <legend className="sr-only">Level</legend>
            {LEVELS.map((l) => (
              <label
                key={l}
                title={LEVEL_LABEL[l].hint}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent sm:text-sm ${
                  level === l ? "bg-ink text-white shadow-xs" : "text-ink/60 hover:bg-black/5"
                }`}
              >
                <input type="radio" name="level" value={l} checked={level === l} onChange={() => setLevel(l)} className="sr-only" />
                {LEVEL_LABEL[l].label}
              </label>
            ))}
            <span className="ml-1 hidden text-xs text-ink/45 sm:inline">{LEVEL_LABEL[level].hint}</span>
          </fieldset>
        </form>

        {/* Horizontal smooth-scroll chip rail on phones, clean centered wrap on sm+ */}
        <div className="no-scrollbar mt-4 flex w-full gap-2 overflow-x-auto pb-1 sm:mt-5 sm:flex-wrap sm:justify-center sm:overflow-visible">
          {IDEAS.map((idea) => (
            <button
              key={idea}
              type="button"
              onClick={() => onStart(idea, level)}
              className="shrink-0 rounded-full border border-black/10 bg-white/80 px-3 py-1.5 text-xs text-ink/75 transition hover:border-accent hover:text-accent active:scale-95 sm:text-sm"
            >
              {idea}
            </button>
          ))}
        </div>

        {recent.length > 0 && (
          <div className="mt-4 flex w-full flex-wrap items-center justify-center gap-1.5 text-xs text-ink/55">
            <span className="flex items-center gap-1 font-medium">
              <Icon name="clock" className="size-3.5" /> Recent:
            </span>
            {recent.slice(0, 4).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onStart(r, level)}
                className="rounded-full bg-black/5 px-2.5 py-1 text-xs font-medium text-ink/75 transition hover:bg-accent-soft hover:text-accent"
              >
                {r}
              </button>
            ))}
          </div>
        )}

        {samples.length > 0 && (
          <section className="mt-10 w-full sm:mt-14" aria-labelledby="samples-heading">
            <h2 id="samples-heading" className="mb-3 flex items-center gap-2 text-xs font-semibold text-ink/60 sm:text-sm">
              <Icon name="play" className="size-4 shrink-0 text-accent" /> Watch a ready-made lesson — starts instantly
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-2 sm:gap-3">
              {samples.map((s) => (
                <button
                  key={s.slug}
                  type="button"
                  onClick={() => onSample(s.slug)}
                  className="group flex items-start gap-3 rounded-2xl border border-black/10 bg-white p-3.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-md active:scale-[0.99] sm:p-4"
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-paper text-2xl transition group-hover:scale-105" aria-hidden>
                    {s.emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-hand text-[1.4rem] font-bold leading-tight group-hover:text-accent sm:text-2xl">{s.title}</span>
                    <span className="mt-0.5 line-clamp-2 block text-xs text-ink/60 sm:text-sm">{s.summary}</span>
                    <span className="mt-1.5 flex items-center gap-2 text-xs text-ink/45">
                      <Icon name="clock" className="size-3.5" /> {fmt(s.duration)} · {LEVEL_LABEL[s.level].label}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        <LandingPreview theme={theme} onStart={(t) => onStart(t, level)} />

        <section className="mt-10 grid w-full gap-2.5 sm:mt-14 sm:grid-cols-3 sm:gap-3" aria-label="How it works">
          {[
            { icon: "sparkles" as const, title: "Ask for any topic", body: "The AI plans a lively two-minute lesson at your level, in three chapters." },
            { icon: "pen" as const, title: "Watch it come alive", body: "Sketches, waves, gauges, motions, and camera pans sync smoothly to the voice." },
            { icon: "hand" as const, title: "Raise your hand", body: "Pause anytime, tap anything on the board, and the tutor draws your answer." },
          ].map((step, i) => (
            <div key={step.title} className="rounded-2xl border border-black/5 bg-white/65 p-3.5 sm:p-4">
              <span className="flex items-center gap-2 text-sm font-semibold">
                <span className="grid size-7 place-items-center rounded-full bg-marker text-ink">
                  <Icon name={step.icon} className="size-4" />
                </span>
                {i + 1}. {step.title}
              </span>
              <p className="mt-1.5 text-xs text-ink/60 sm:mt-2 sm:text-sm">{step.body}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="pb-safe border-t border-black/5 px-4 py-5 text-center text-xs text-ink/45">
        Open source (MIT) · Lessons and answers are generated live by AI and can contain mistakes ·{" "}
        <Link href="/playground" className="underline hover:text-ink">
          Animation studio
        </Link>{" "}
        ·{" "}
        <a href={REPO_URL} target="_blank" rel="noreferrer" className="underline hover:text-ink">
          GitHub
        </a>
      </footer>
    </div>
  );
}
