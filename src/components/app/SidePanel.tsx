"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { Icon } from "@/components/ui/Icon";
import { fmt } from "@/lib/player/format";
import { exportStudyNotesMd } from "@/lib/client/exportBoard";
import type { SessionState } from "@/lib/client/session";
import type { Timeline } from "@/lib/board/timeline";
import { segmentAt } from "@/lib/board/state";
import type { LessonPlayer } from "@/lib/player/player";
import { usePlayhead } from "@/lib/player/usePlayback";
import { QuizCard } from "./QuizCard";

export type PanelTab = "chapters" | "ask" | "transcript" | "quiz";

export type ChatMessage =
  | { id: string; role: "user"; text: string; about?: string | null }
  | { id: string; role: "lesson" }
  | { id: string; role: "answer"; status: "thinking" | "done" | "error"; text: string; confidence?: "high" | "medium" | "low"; newLessonTopic?: string | null }
  | { id: string; role: "quiz" }
  | { id: string; role: "note"; text: string; options?: string[] };

const QUICK_PROMPTS = ["Give me an everyday analogy", "Explain that more simply", "Why does this matter?"];

interface SidePanelProps {
  session: SessionState;
  messages: ChatMessage[];
  timeline: Timeline | null;
  player: LessonPlayer;
  pointedAt: { id: string; label: string | null } | null;
  busy: boolean;
  tab: PanelTab;
  onTabChange: (t: PanelTab) => void;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  onSeek: (t: number) => void;
  onAsk: (text: string) => void;
  onClearPointedAt: () => void;
  onNewLesson: (topic: string) => void;
  onRewatch: (chapter: number) => void;
  onRetryChapter: (index: number) => void;
  onInputFocus: () => void;
  draft: string;
  onDraft: (v: string) => void;
  onOpenQuiz?: () => void;
  onQuizCorrect?: () => void;
}

export function SidePanel(p: SidePanelProps) {
  const hasQuiz = p.session.quiz.length > 0;
  const qaCount = p.messages.filter((m) => m.role === "answer").length;

  return (
    <aside className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-black/10 bg-white/85 shadow-sm lg:h-full">
      {/* Unified crisp tab bar: mobile gets dedicated Chapters / Ask / Transcript / Quiz; desktop uses Tutor / Transcript / Quiz */}
      <div className="flex shrink-0 gap-1 border-b border-black/5 p-1.5" role="tablist" aria-label="Lesson panel">
        {/* Mobile-only dedicated Chapters tab */}
        <button
          type="button"
          role="tab"
          aria-selected={p.tab === "chapters"}
          onClick={() => p.onTabChange("chapters")}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition sm:text-sm lg:hidden ${
            p.tab === "chapters" ? "bg-ink text-white shadow-xs" : "text-ink/60 hover:bg-black/5 hover:text-ink"
          }`}
        >
          <Icon name="chapters" className="size-3.5 sm:size-4" />
          <span>Chapters</span>
        </button>

        {/* Ask / Tutor tab */}
        <button
          type="button"
          role="tab"
          aria-selected={p.tab === "ask" || p.tab === "chapters"}
          onClick={() => p.onTabChange("ask")}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition sm:text-sm ${
            p.tab === "ask"
              ? "bg-ink text-white shadow-xs"
              : p.tab === "chapters"
                ? "text-ink/60 hover:bg-black/5 hover:text-ink lg:bg-ink lg:text-white lg:shadow-xs"
                : "text-ink/60 hover:bg-black/5 hover:text-ink"
          }`}
        >
          <Icon name="chat" className="size-3.5 sm:size-4" />
          <span className="lg:hidden">Ask</span>
          <span className="hidden lg:inline">Tutor</span>
          {qaCount > 0 && (
            <span className="rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">{qaCount}</span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={p.tab === "transcript"}
          onClick={() => p.onTabChange("transcript")}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition sm:text-sm ${
            p.tab === "transcript" ? "bg-ink text-white shadow-xs" : "text-ink/60 hover:bg-black/5 hover:text-ink"
          }`}
        >
          <Icon name="book" className="size-3.5 sm:size-4" />
          <span>Transcript</span>
        </button>

        {hasQuiz && (
          <button
            type="button"
            role="tab"
            aria-selected={p.tab === "quiz"}
            onClick={() => p.onTabChange("quiz")}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition sm:text-sm ${
              p.tab === "quiz" ? "bg-accent text-white shadow-xs" : "text-ink/65 hover:bg-black/5 hover:text-ink"
            }`}
          >
            <Icon name="quiz" className="size-3.5 sm:size-4" />
            <span>Quiz</span>
            {p.tab !== "quiz" && <span className="size-1.5 rounded-full bg-accent" aria-hidden />}
          </button>
        )}
      </div>

      {/* Tab content */}
      {p.tab === "transcript" ? (
        <TranscriptTab session={p.session} timeline={p.timeline} player={p.player} onSeek={p.onSeek} />
      ) : p.tab === "quiz" && hasQuiz ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          <QuizCard quiz={p.session.quiz} chapterTitles={p.session.chapters.map((c) => c.title)} onRewatch={p.onRewatch} onCorrect={p.onQuizCorrect} />
          {p.session.suggestions.length > 0 && <SuggestionsBlock suggestions={p.session.suggestions} onNewLesson={p.onNewLesson} className="mt-4" />}
        </div>
      ) : p.tab === "chapters" ? (
        <>
          {/* Mobile: clean Chapters & Overview without clipping. Desktop: full Tutor view */}
          <div className="min-h-0 flex-1 overflow-y-auto p-3 lg:hidden">
            <LessonOverviewCard {...p} />
            {p.session.clarify && (
              <div className="mt-3 rounded-2xl bg-paper p-3 text-sm">
                <p>{p.session.clarify.question} I went with the most likely meaning — or pick one:</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {p.session.clarify.options.map((o) => (
                    <button key={o} type="button" onClick={() => p.onNewLesson(o)} className="rounded-full border border-black/15 bg-white px-2.5 py-1 text-xs font-medium hover:border-accent hover:text-accent">
                      {o}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {p.session.suggestions.length > 0 && <SuggestionsBlock suggestions={p.session.suggestions} onNewLesson={p.onNewLesson} className="mt-3" />}
          </div>
          <div className="hidden min-h-0 flex-1 flex-col lg:flex">
            <TutorTab {...p} mobileOnlyChat={false} />
          </div>
        </>
      ) : (
        <TutorTab {...p} mobileOnlyChat />
      )}
    </aside>
  );
}

type PanelData = Omit<SidePanelProps, "inputRef">;

function TutorTab({ inputRef, mobileOnlyChat, ...p }: SidePanelProps & { mobileOnlyChat: boolean }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const draft = p.draft;
  const setDraft = p.onDraft;
  // Filter messages: on mobile "Ask" tab, keep the thread laser-focused on Q&A (overview lives in Chapters tab!).
  const visibleMessages = mobileOnlyChat ? p.messages.filter((m) => m.id !== "topic" && m.role !== "lesson") : p.messages;
  const qaMessages = p.messages.filter((m) => m.role === "answer" || (m.role === "user" && m.id !== "topic") || m.role === "quiz");
  const lastQa = qaMessages[qaMessages.length - 1];
  const scrollKey = lastQa ? `${lastQa.id}:${lastQa.role === "answer" ? lastQa.status : ""}` : "";

  // Only auto-scroll when the learner has actually asked a question or opened a quiz — never clip the lesson card on load!
  useEffect(() => {
    if (!scrollKey) return;
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [scrollKey]);

  const submit = () => {
    const text = draft.trim();
    if (!text || p.busy) return;
    p.onAsk(text);
    setDraft("");
  };

  return (
    <>
      <div ref={scrollRef} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 sm:p-4">
        {/* On Desktop inside "ask" tab, still show full thread; on Mobile show focused Q&A */}
        {(mobileOnlyChat ? p.messages : visibleMessages).map((m) => {
          const hideOnMobile = mobileOnlyChat && (m.id === "topic" || m.role === "lesson");
          return (
            <div key={m.id} className={hideOnMobile ? "hidden lg:contents" : "contents"}>
              <Message m={m} {...p} />
            </div>
          );
        })}

        {/* Helpful quick starter prompts when no question has been asked yet */}
        {qaMessages.length === 0 && (
          <div className="rounded-2xl border border-dashed border-black/10 bg-paper/70 p-3">
            <p className="text-xs font-medium text-ink/60">Curious about something? Tap a quick prompt or any drawing on the board:</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={p.busy}
                  onClick={() => p.onAsk(q)}
                  className="rounded-full border border-black/10 bg-white px-2.5 py-1 text-xs font-medium text-ink/75 transition hover:border-accent hover:text-accent active:scale-95 disabled:opacity-40"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <form
        className="pb-safe shrink-0 border-t border-black/5 bg-white/90 p-2.5 sm:p-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {p.pointedAt && (
          <div className="mb-2 flex items-center gap-2 text-xs">
            <span className="flex min-w-0 items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 font-medium text-accent">
              <Icon name="pointer" className="size-3.5 shrink-0" />
              <span className="truncate">About: {p.pointedAt.label}</span>
            </span>
            <button type="button" onClick={p.onClearPointedAt} className="text-ink/50 hover:text-ink" aria-label="Stop pointing at this element">
              <Icon name="x" className="size-3.5" />
            </button>
          </div>
        )}
        <div className="flex items-end gap-2 rounded-xl border border-black/15 bg-white p-1.5 pl-3 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20">
          <textarea
            ref={inputRef}
            value={draft}
            rows={1}
            maxLength={400}
            onChange={(e) => setDraft(e.target.value)}
            onFocus={p.onInputFocus}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder={p.busy ? "The tutor is answering…" : "Ask the tutor anything…"}
            aria-label="Ask the tutor a question"
            className="max-h-28 min-h-[2.25rem] flex-1 resize-none bg-transparent py-1.5 text-[15px] outline-none placeholder:text-ink/40"
          />
          <button
            type="submit"
            disabled={!draft.trim() || p.busy}
            aria-label="Send question"
            className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-white transition hover:bg-indigo-700 active:scale-95 disabled:bg-black/10 disabled:text-ink/40"
          >
            <Icon name="arrowUp" className="size-4" />
          </button>
        </div>
        <p className="mt-1.5 hidden px-1 text-[11px] text-ink/45 sm:block">The lesson pauses while you ask. Tip: click any drawing on the board to ask about it.</p>
      </form>
    </>
  );
}

function Message({ m, ...p }: { m: ChatMessage } & PanelData) {
  switch (m.role) {
    case "user":
      return (
        <div className="ml-8 self-end rounded-2xl rounded-br-md bg-ink px-3.5 py-2 text-sm text-white sm:text-[15px]">
          {m.about && <p className="mb-0.5 text-xs text-white/60">About “{m.about}”</p>}
          {m.text}
        </div>
      );
    case "lesson":
      return (
        <div className="flex gap-2">
          <TutorAvatar />
          <div className="min-w-0 flex-1">
            <LessonOverviewCard {...p} />
            {p.session.suggestions.length > 0 && <SuggestionsBlock suggestions={p.session.suggestions} onNewLesson={p.onNewLesson} className="mt-2.5" />}
          </div>
        </div>
      );
    case "answer":
      return (
        <div className="mr-4 flex gap-2 sm:mr-6">
          <TutorAvatar />
          <div className="min-w-0 rounded-2xl rounded-tl-md bg-paper px-3.5 py-2 text-sm sm:text-[15px]">
            {m.status === "thinking" ? (
              <span className="flex items-center gap-1 py-1" aria-label="The tutor is thinking">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="size-1.5 animate-bounce rounded-full bg-ink/50" style={{ animationDelay: `${i * 120}ms` }} />
                ))}
              </span>
            ) : (
              <>
                <p className={m.status === "error" ? "text-red-700" : ""}>{m.text}</p>
                {m.confidence === "low" && (
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-amber-700">
                    <Icon name="alert" className="size-3.5" /> I&apos;m not fully sure about this one — worth double-checking.
                  </p>
                )}
                {m.newLessonTopic && (
                  <button type="button" onClick={() => p.onNewLesson(m.newLessonTopic!)} className="mt-2 flex items-center gap-1.5 text-sm font-medium text-accent hover:underline">
                    <Icon name="sparkles" className="size-4" /> Start a lesson on “{m.newLessonTopic}”
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      );
    case "quiz":
      return p.session.quiz.length ? (
        <div className="flex gap-2">
          <TutorAvatar />
          <div className="min-w-0 flex-1">
            <QuizCard quiz={p.session.quiz} chapterTitles={p.session.chapters.map((c) => c.title)} onRewatch={p.onRewatch} onCorrect={p.onQuizCorrect} />
          </div>
        </div>
      ) : null;
    case "note":
      return (
        <div className="mr-4 flex gap-2 sm:mr-6">
          <TutorAvatar />
          <div className="rounded-2xl rounded-tl-md bg-paper px-3.5 py-2 text-sm sm:text-[15px]">
            <p>{m.text}</p>
            {m.options && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {m.options.map((o) => (
                  <button key={o} type="button" onClick={() => p.onNewLesson(o)} className="rounded-full border border-black/15 bg-white px-2.5 py-1 text-xs font-medium hover:border-accent hover:text-accent">
                    {o}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      );
  }
}

function TutorAvatar() {
  return (
    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-marker text-ink" aria-hidden>
      <Icon name="pen" className="size-3.5" />
    </span>
  );
}

function LessonOverviewCard(p: PanelData) {
  const s = p.session;
  const tl = p.timeline;
  const activeId = usePlayhead(p.player, (t) => tl?.scenes.find((x) => t >= x.start && t < x.end)?.id ?? null);
  const generating = s.source === "live" && (s.scenes.some((x) => x.status === "pending" || x.status === "streaming") || s.voice.ready < s.voice.total);
  return (
    <div className="rounded-2xl bg-paper p-3.5">
      <p className="font-hand text-2xl font-bold leading-tight">{s.title || "Your lesson"}</p>
      {s.summary && <p className="mt-1 text-xs text-ink/70 sm:text-sm">{s.summary}</p>}
      {s.scopeNote && (
        <p className="mt-2 flex gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-xs text-ink/70">
          <Icon name="info" className="mt-px size-3.5 shrink-0" /> {s.scopeNote}
        </p>
      )}
      <ol className="mt-2.5 flex flex-col gap-0.5">
        {s.scenes.map((sc, i) => {
          const ts = tl?.scenes.find((x) => x.id === sc.scene.id);
          const active = !!ts && ts.id === activeId;
          const label = sc.scene.kind === "intro" ? "Introduction" : sc.scene.kind === "recap" ? "Recap" : sc.scene.title;

          // Failed chapter: render as a flex row with a REAL sibling retry button (never nested inside a disabled button!).
          if (sc.status === "failed") {
            return (
              <li key={sc.scene.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-ink/60">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-red-100 text-[10px] font-bold text-red-700">!</span>
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {sc.scene.kind === "chapter" ? (
                  <button
                    type="button"
                    onClick={() => p.onRetryChapter(i - 1)}
                    className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                  >
                    Retry
                  </button>
                ) : (
                  <span className="text-xs text-ink/40">skipped</span>
                )}
              </li>
            );
          }

          const disabled = (sc.status !== "ready" && sc.status !== "streaming") || !ts || (!tl?.complete && ts.start > (tl?.readyUntil ?? 0));
          return (
            <li key={sc.scene.id}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => ts && p.onSeek(ts.start)}
                className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm transition enabled:hover:bg-white sm:py-1.5 ${
                  active ? "bg-white font-semibold shadow-sm ring-1 ring-black/5" : ""
                } disabled:opacity-55`}
              >
                <span className={`grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${active ? "bg-accent text-white" : "bg-black/5 text-ink/60"}`}>
                  {sc.scene.kind === "intro" ? "★" : sc.scene.kind === "recap" ? "✓" : i}
                </span>
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {sc.status === "pending" || sc.status === "streaming" ? (
                  <span className="flex items-center gap-1 text-xs text-ink/50">
                    <Icon name="loader" className="size-3.5 animate-spin" /> writing
                  </span>
                ) : (
                  ts && <span className="font-mono text-xs tabular-nums text-ink/50">{fmt(ts.start)}</span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
      <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-ink/50">
        {s.source === "sample" ? (
          <>
            <Icon name="bulb" className="size-3.5 shrink-0" /> Ready-made lesson: the same AI wrote and spoke it, and its boards were finished by hand.
          </>
        ) : generating ? (
          <>
            <Icon name="loader" className="size-3.5 shrink-0 animate-spin" /> Live AI lesson · voicing {Math.min(s.voice.ready, s.voice.total)}/{s.voice.total} lines
          </>
        ) : (
          <>
            <Icon name="sparkles" className="size-3.5 shrink-0" /> Live AI lesson, generated just now
          </>
        )}
      </p>
      {p.onOpenQuiz && (
        <button
          type="button"
          onClick={p.onOpenQuiz}
          className="mt-2.5 flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-accent shadow-sm ring-1 ring-black/5 transition hover:bg-accent-soft active:scale-95"
        >
          <Icon name="quiz" className="size-3.5" /> Check your understanding (3 questions)
        </button>
      )}
      {s.degraded && (
        <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-amber-700">
          <Icon name="captions" className="size-3.5 shrink-0" /> The AI voice is unavailable right now, so your browser&apos;s voice reads some lines (captions are on).
        </p>
      )}
    </div>
  );
}

function SuggestionsBlock({ suggestions, onNewLesson, className = "" }: { suggestions: string[]; onNewLesson: (topic: string) => void; className?: string }) {
  if (!suggestions.length) return null;
  return (
    <div className={`rounded-2xl border border-black/5 bg-paper/70 p-3 ${className}`}>
      <p className="flex items-center gap-1.5 text-xs font-semibold text-ink/60">
        <Icon name="sparkles" className="size-3.5 text-accent" /> Up next — explore further
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {suggestions.map((topic) => (
          <button
            key={topic}
            type="button"
            onClick={() => onNewLesson(topic)}
            className="flex items-center gap-1 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-medium text-ink/80 transition hover:border-accent hover:text-accent active:scale-95"
          >
            {topic} <Icon name="arrowRight" className="size-3 opacity-60" />
          </button>
        ))}
      </div>
    </div>
  );
}

function TranscriptTab({ session, timeline, player, onSeek }: { session: SessionState; timeline: Timeline | null; player: LessonPlayer; onSeek: (t: number) => void }) {
  const [downloaded, setDownloaded] = useState(false);
  const currentId = usePlayhead(player, (t) => (timeline && segmentAt(timeline, t)?.id) ?? null);
  const activeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [currentId]);
  if (!timeline) return <p className="p-4 text-sm text-ink/50">The transcript appears as the lesson is written.</p>;
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-black/5 pb-2.5">
        <span className="text-xs font-medium text-ink/55">Tap any line to jump there</span>
        <button
          type="button"
          onClick={() => {
            if (exportStudyNotesMd(session, timeline)) {
              setDownloaded(true);
              setTimeout(() => setDownloaded(false), 1800);
            }
          }}
          className="flex shrink-0 items-center gap-1 rounded-full border border-black/10 bg-white px-2.5 py-1 text-xs font-medium text-ink/75 transition hover:border-accent hover:text-accent active:scale-95"
        >
          <Icon name={downloaded ? "check" : "download"} className="size-3.5" />
          <span>{downloaded ? "Saved .md!" : "Study notes"}</span>
        </button>
      </div>
      {timeline.scenes.map((sc) => {
        const segs = timeline.segments.filter((s) => s.sceneId === sc.id);
        return (
          <section key={sc.id} className="mb-4">
            <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink/45">{sc.kind === "intro" ? "Introduction" : sc.title}</h3>
            {sc.pending ? (
              <p className="flex items-center gap-1.5 text-sm text-ink/45">
                <Icon name="loader" className="size-3.5 animate-spin" /> Being written…
              </p>
            ) : (
              segs.map((s) => {
                const active = s.id === currentId;
                const reachable = timeline.complete || s.start < timeline.readyUntil;
                return (
                  <button
                    key={s.id}
                    ref={active ? activeRef : undefined}
                    type="button"
                    disabled={!reachable}
                    onClick={() => onSeek(s.start)}
                    className={`mb-1 block w-full rounded-lg px-2.5 py-2 text-left text-sm leading-relaxed transition enabled:hover:bg-black/5 sm:py-1.5 sm:text-[15px] ${
                      active ? "bg-accent-soft font-medium text-ink" : "text-ink/75"
                    } disabled:opacity-50`}
                  >
                    <span className="mr-2 font-mono text-[11px] text-ink/40">{fmt(s.start)}</span>
                    {s.narration}
                  </button>
                );
              })
            )}
          </section>
        );
      })}
    </div>
  );
}
