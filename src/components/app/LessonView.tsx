"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { BoardStage, type StageMode } from "./BoardStage";
import { ExploreBar } from "./ExploreBar";
import { SidePanel, type ChatMessage, type PanelTab } from "./SidePanel";
import { Logo } from "./Logo";
import { LiveCaptions } from "@/components/player/Captions";
import { Controls, nextRate } from "@/components/player/Controls";
import { fmt } from "@/lib/player/format";
import { Icon } from "@/components/ui/Icon";
import { DEFAULT_EXPLORE, detectExploreCapabilities, NO_EXPLORE, type ExploreOverrides } from "@/lib/board/explore";
import { frameAt, sceneIndexAt } from "@/lib/board/state";
import { BOARD_THEMES, THEME_ORDER, type BoardTheme } from "@/lib/board/themes";
import type { TimedElement, Timeline } from "@/lib/board/timeline";
import { exportBoardPng } from "@/lib/client/exportBoard";
import { playAnswer, postJson, type AnswerPlayback, type LessonSession, type SessionState } from "@/lib/client/session";
import type { AnswerMode, Scene } from "@/lib/lesson/schema";
import { PLAYBACK_RATES } from "@/lib/player/player";
import { detectSfxCues, MotionSfx } from "@/lib/player/sfx";
import { usePlayerClock, usePlayerStatus, usePlayhead } from "@/lib/player/usePlayback";

interface AnswerResponse {
  reply: string;
  mode: AnswerMode;
  confidence: "high" | "medium" | "low";
  scene: Scene | null;
  newLessonTopic: string | null;
}

interface ActiveAnswer {
  playback: AnswerPlayback;
  resumeAt: number;
  question: string;
  fresh: boolean;
}

function useSessionState(session: LessonSession): SessionState {
  return useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
}

export function LessonView({
  session,
  theme,
  onSelectTheme,
  onCycleTheme,
  onHome,
  onNewLesson,
}: {
  session: LessonSession;
  theme: BoardTheme;
  onSelectTheme?: (next: BoardTheme) => void;
  onCycleTheme: () => void;
  onHome: () => void;
  onNewLesson: (topic: string) => void;
}) {
  const s = useSessionState(session);
  // Nothing here may follow the moving time: the board, captions, seek bar and panel subscribe to that themselves.
  const main = usePlayerStatus(session.player);
  usePlayerClock(session.player);
  const [captions, setCaptions] = useState(true);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [panelTab, setPanelTab] = useState<PanelTab>("chapters");
  const [pointedAt, setPointedAt] = useState<{ id: string; label: string | null } | null>(null);
  const [answer, setAnswer] = useState<ActiveAnswer | null>(null);
  const [answerTl, setAnswerTl] = useState<Timeline | null>(null);
  const [busy, setBusy] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [exploreRunning, setExploreRunning] = useState(true);
  const [exploreSession, setExploreSession] = useState(0);
  const [explore, setExplore] = useState<ExploreOverrides>(DEFAULT_EXPLORE);
  const [copiedLink, setCopiedLink] = useState(false);
  const [savedPng, setSavedPng] = useState(false);
  const ans = usePlayerStatus(answer?.playback.player ?? null);
  usePlayerClock(answer?.playback.player ?? null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const boardSvgRef = useRef<SVGSVGElement | null>(null);
  const answerRef = useRef<ActiveAnswer | null>(null);
  const history = useRef<{ q: string; a: string }[]>([]);
  const counter = useRef(0);
  const sfxRef = useRef<MotionSfx | null>(null);

  // Subtle procedural motion sounds, as the playhead crosses events on the board.
  const soundPlayer = answer && answerTl ? answer.playback.player : session.player;
  const soundTimeline = answer && answerTl ? answerTl : s.timeline;
  useEffect(() => {
    const sfx = (sfxRef.current ??= new MotionSfx(() => session.audioContext));
    if (!sfxEnabled || !soundTimeline) return;
    let from = soundPlayer.getSnapshot().time;
    return soundPlayer.subscribe(() => {
      const { time, state, muted } = soundPlayer.getSnapshot();
      const prev = from;
      from = time;
      if (state !== "playing" || muted) return;
      for (const cue of detectSfxCues(soundTimeline, prev, time)) sfx.play(cue);
    });
  }, [session, soundPlayer, soundTimeline, sfxEnabled]);

  // Always dispose any playing answer audio & in-flight TTS fetches on unmount.
  useEffect(() => {
    answerRef.current = answer;
  }, [answer]);
  useEffect(
    () => () => {
      answerRef.current?.playback.dispose();
    },
    [],
  );

  // Sync native fullscreen exit (e.g. pressing Escape in native fullscreen).
  useEffect(() => {
    const onFs = () => {
      if (!document.fullscreenElement) setFullscreen(false);
    };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const tl = s.timeline;
  const answering = !!answer && !!answerTl;
  const activeTl = answering ? answerTl : tl;
  // What could be explored on the board as it stands; only offered while the lesson is parked.
  const parkedAt = main.parkedAt;
  const exploreCapabilities = useMemo(
    () => (tl && parkedAt !== null && !answering ? detectExploreCapabilities(frameAt(tl, parkedAt).items.map((it) => it.el)) : NO_EXPLORE),
    [tl, parkedAt, answering],
  );
  const exploring = exploreOpen && !answering && main.state !== "playing";
  const exploreMode = useMemo(
    () => (exploring ? { overrides: explore, running: exploreRunning, session: exploreSession } : null),
    [exploring, explore, exploreRunning, exploreSession],
  );
  const sceneTitle = usePlayhead(session.player, (t) => tl?.scenes[sceneIndexAt(tl, t)]?.title ?? "");

  const resetExplore = () => {
    setExplore(DEFAULT_EXPLORE);
    setExploreSession((n) => n + 1);
  };

  const openExplore = () => {
    if (!tl || answering) return;
    session.player.pause();
    if (!detectExploreCapabilities(frameAt(tl, session.player.time()).items.map((it) => it.el)).available) return;
    resetExplore();
    setExploreOpen(true);
    setExploreRunning(true);
  };

  const closeExplore = () => {
    setExploreOpen(false);
    resetExplore();
  };

  const handleSavePng = async () => {
    const ok = await exportBoardPng(boardSvgRef.current, s.title || s.topic, BOARD_THEMES[theme]);
    if (ok) {
      setSavedPng(true);
      setTimeout(() => setSavedPng(false), 1800);
    }
  };

  const handleShareLink = async () => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("topic", s.topic);
    url.searchParams.set("level", s.level);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  };

  const stageAnswer = useMemo(() => (answer && answerTl ? { timeline: answerTl, player: answer.playback.player, askedAt: answer.resumeAt } : null), [answer, answerTl]);
  const mode: StageMode =
    s.phase === "planning"
      ? { kind: "planning", topic: s.topic }
      : answering
        ? { kind: "answer", question: answer!.question, done: ans.state === "ended", freshBoard: answer!.fresh }
        : { kind: "lesson" };

  const chapters = (tl?.scenes ?? []).map((sc) => ({ title: sc.kind === "intro" ? "Introduction" : sc.title, start: sc.start, pending: sc.pending }));

  /* ------------------------------ actions ------------------------------ */

  const endAnswer = (resume: boolean) => {
    if (!answer) return;
    answer.playback.dispose();
    setAnswer(null);
    setAnswerTl(null);
    if (resume) withAudio(() => session.player.play());
  };

  const ask = async (text: string) => {
    const t = session.player.time();
    session.player.pause();
    if (fullscreen) exitFullscreen();
    if (answer) endAnswer(false);
    setPanelTab("ask");
    const id = `answer-${++counter.current}`;
    const about = pointedAt?.label ?? null;
    setMessages((m) => [...m, { id: `${id}-q`, role: "user", text, about }, { id, role: "answer", status: "thinking", text: "" }]);
    setBusy(true);
    const frameNow = tl ? frameAt(tl, t) : null;
    const spoken = (tl?.segments ?? []).filter((g) => g.start <= t).map((g) => g.narration).join(" ");
    const board = session
      .boardAt(t)
      .filter((e) => e.kind !== "title")
      .slice(0, 50)
      .map((e) => ({ id: e.id, kind: e.kind, label: e.label ? e.label.slice(0, 110) : null }));
    try {
      const res = await postJson<AnswerResponse>("/api/ask", {
        topic: s.topic,
        level: s.level,
        title: s.title,
        chapterTitle: frameNow?.scene?.title ?? s.title,
        time: fmt(t),
        recentNarration: spoken.split(/\s+/).slice(-90).join(" "),
        board,
        pointedAt: pointedAt ? { id: pointedAt.id, label: pointedAt.label?.slice(0, 110) ?? null } : null,
        history: history.current.slice(-4),
        question: text,
        answerId: id,
      });
      history.current.push({ q: text, a: res.reply.slice(0, 700) });
      setMessages((m) => m.map((x) => (x.id === id ? { id, role: "answer", status: "done", text: res.reply, confidence: res.confidence, newLessonTopic: res.newLessonTopic } : x)));
      if (res.scene && res.scene.segments.length) {
        const fresh = res.mode === "new_board";
        const playback = playAnswer(res.scene, fresh ? [] : session.boardAt(t), session.audioContext, setAnswerTl, session.fallbackNarrator, {
          rate: session.player.playbackRate,
          muted: session.player.muted,
        });
        setAnswer({ playback, resumeAt: t, question: text, fresh });
        setAnswerTl(playback.timeline);
        playback.player.play();
      }
    } catch (e) {
      setMessages((m) => m.map((x) => (x.id === id ? { id, role: "answer", status: "error", text: (e as Error).message } : x)));
    } finally {
      setBusy(false);
      setPointedAt(null);
    }
  };

  const [draft, setDraft] = useState("");
  const openAskComposer = () => {
    session.player.pause();
    if (fullscreen) exitFullscreen();
    setPanelTab("ask");
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const askAbout = (el: TimedElement) => {
    session.player.pause();
    if (fullscreen) exitFullscreen();
    setPointedAt({ id: el.id, label: el.label });
    setDraft(`Can you explain “${el.label}” in more detail?`);
    setPanelTab("ask");
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const openQuiz = () => {
    if (fullscreen) exitFullscreen();
    setPanelTab("quiz");
  };

  const rewatch = (chapter: number) => {
    const sc = tl?.scenes.find((x) => x.id === `c${chapter}`);
    if (!sc) return;
    endAnswer(false);
    setPanelTab("chapters");
    session.player.seek(sc.start);
    withAudio(() => session.player.play());
  };

  const exitFullscreen = () => {
    setFullscreen(false);
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  };

  const toggleFullscreen = () => {
    if (fullscreen) {
      exitFullscreen();
    } else {
      setFullscreen(true);
      const el = stageRef.current;
      if (el && typeof el.requestFullscreen === "function") {
        el.requestFullscreen().catch(() => {
          // iOS Safari fallback: CSS fixed theater overlay is already active via `fullscreen = true`.
        });
      }
    }
  };

  const controls = answering ? answer!.playback.player : session.player;
  const snap = answering ? ans : main;
  /** Browsers only allow sound after a gesture: unlock audio, then act. */
  const withAudio = (fn: () => void) => {
    session.unlock().finally(fn);
  };

  const setRateBoth = (next: number) => {
    session.player.setPlaybackRate(next);
    answer?.playback.player.setPlaybackRate(next);
  };

  const toggleMuteBoth = () => {
    const nextMuted = !controls.muted;
    session.player.setMuted(nextMuted);
    answer?.playback.player.setMuted(nextMuted);
  };

  /* --------------------------- keyboard shortcuts ------------------------ */

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const el = e.target as HTMLElement | null;
    const typing = el && (el.tagName === "TEXTAREA" || el.tagName === "INPUT" || el.isContentEditable);
    if (e.key === "Escape") {
      if (helpOpen) setHelpOpen(false);
      else if (exploreOpen) closeExplore();
      else if (fullscreen) exitFullscreen();
      else if (answering) endAnswer(true);
      else if (typing) el?.blur();
      return;
    }
    if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "h" || e.key === "H") {
      e.preventDefault();
      setHelpOpen((v) => !v);
      return;
    }
    if (e.key === " " || e.key === "k") {
      if (el && (el.tagName === "BUTTON" || el.getAttribute("role") === "slider")) return;
      e.preventDefault();
      if (exploreOpen) closeExplore();
      withAudio(() => controls.toggle());
    } else if (e.key === "e") {
      if (exploreOpen) closeExplore();
      else openExplore();
    } else if (e.key === "ArrowRight" || e.key === "l") {
      if (el?.getAttribute("role") === "slider") return;
      controls.seek(controls.time() + 5);
    } else if (e.key === "ArrowLeft" || e.key === "j") {
      if (el?.getAttribute("role") === "slider") return;
      controls.seek(controls.time() - 5);
    } else if (e.key === "c") {
      setCaptions((c) => !c);
    } else if (e.key === "s") {
      setSfxEnabled((v) => !v);
    } else if (e.key === "m") {
      toggleMuteBoth();
    } else if (e.key === "f") {
      toggleFullscreen();
    } else if (e.key === "t") {
      onCycleTheme();
    } else if (e.key === ">" || e.key === ".") {
      const idx = PLAYBACK_RATES.findIndex((r) => Math.abs(r - controls.playbackRate) < 0.01);
      setRateBoth(PLAYBACK_RATES[Math.min(PLAYBACK_RATES.length - 1, Math.max(0, idx) + 1)]);
    } else if (e.key === "<" || e.key === ",") {
      const idx = PLAYBACK_RATES.findIndex((r) => Math.abs(r - controls.playbackRate) < 0.01);
      setRateBoth(PLAYBACK_RATES[Math.max(0, (idx < 0 ? 1 : idx) - 1)]);
    } else if (e.key === "/" || e.key === "?") {
      e.preventDefault();
      openAskComposer();
    } else if (e.key === "r") {
      withAudio(() => controls.restart());
    }
  });
  useEffect(() => {
    const h = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  /* -------------------------------- view -------------------------------- */

  const thread: ChatMessage[] = [
    { id: "topic", role: "user", text: s.topic },
    { id: "lesson", role: "lesson" },
    ...(s.clarify ? [{ id: "clarify", role: "note" as const, text: `${s.clarify.question} I went with the most likely meaning — or pick one:`, options: s.clarify.options }] : []),
    ...messages,
  ];

  const themePalette = BOARD_THEMES[theme] ?? BOARD_THEMES.paper;
  const themeLabel = themePalette.label;

  return (
    <div className="mx-auto flex h-dvh w-full max-w-[1520px] flex-col gap-2 overflow-hidden px-2.5 pb-2 pt-2 sm:gap-3 sm:p-4 lg:gap-4 [@media(max-height:520px)]:h-auto [@media(max-height:520px)]:min-h-dvh [@media(max-height:520px)]:overflow-visible">
      <header className="flex shrink-0 items-center gap-2 sm:gap-3">
        <button type="button" onClick={onHome} className="shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-accent" aria-label="ChalkTalk home">
          <Logo />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-ink/80 sm:text-base">{s.title || s.topic}</p>
        </div>
        {/* Segmented theme switcher on sm+ so Chalkboard & Studio Dark Mode are immediately discoverable */}
        <div className="hidden shrink-0 items-center rounded-full border border-black/10 bg-white/90 p-0.5 sm:flex" role="group" aria-label="Board theme">
          {THEME_ORDER.map((id) => {
            const p = BOARD_THEMES[id];
            const active = theme === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => (onSelectTheme ? onSelectTheme(id) : onCycleTheme())}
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
        {/* Compact cycling pill on narrow phones */}
        <button
          type="button"
          onClick={onCycleTheme}
          title={`Switch board theme (${THEME_ORDER.join(" / ")})`}
          aria-label={`Board theme: ${themeLabel}. Tap to switch`}
          className="flex shrink-0 items-center gap-1 rounded-full border border-black/10 bg-white px-2.5 py-1.5 text-xs font-medium text-ink/75 transition hover:bg-black/5 active:scale-95 sm:hidden"
        >
          <span className="size-2.5 rounded-full border border-black/20" style={{ backgroundColor: themePalette.bg }} />
          <span>{themeLabel}</span>
        </button>
        <span className={`hidden shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium md:flex ${s.source === "sample" ? "bg-amber-100 text-amber-800" : "bg-green-100 text-green-800"}`}>
          <span className={`size-1.5 rounded-full ${s.source === "sample" ? "bg-amber-500" : "bg-green-500"}`} />
          {s.source === "sample" ? "Sample" : "Live AI"}
        </span>
        {/* Save Board PNG Snapshot & Share Link (desktop/tablet header — zero phone clutter) */}
        <button
          type="button"
          onClick={handleSavePng}
          disabled={!tl}
          title="Save this board as a picture (PNG)"
          aria-label="Save board snapshot as PNG"
          className="hidden shrink-0 items-center gap-1 rounded-full border border-black/10 bg-white px-2.5 py-1.5 text-xs font-medium text-ink/75 transition hover:bg-black/5 active:scale-95 disabled:opacity-40 md:flex"
        >
          <Icon name={savedPng ? "check" : "download"} className="size-3.5" />
          <span className="hidden xl:inline">{savedPng ? "Saved!" : "PNG"}</span>
        </button>
        <button
          type="button"
          onClick={handleShareLink}
          title="Copy shareable lesson link"
          aria-label="Copy shareable lesson link"
          className="hidden shrink-0 items-center gap-1 rounded-full border border-black/10 bg-white px-2.5 py-1.5 text-xs font-medium text-ink/75 transition hover:bg-black/5 active:scale-95 md:flex"
        >
          <Icon name={copiedLink ? "check" : "share"} className="size-3.5" />
          <span className="hidden xl:inline">{copiedLink ? "Copied!" : "Share"}</span>
        </button>
        <button
          type="button"
          onClick={onHome}
          aria-label="New lesson"
          className="flex shrink-0 items-center gap-1.5 rounded-full border border-black/10 bg-white p-1.5 text-sm font-medium transition hover:bg-black/5 active:scale-95 sm:px-3 sm:py-1.5"
        >
          <Icon name="plus" className="size-4" /> <span className="hidden sm:inline">New lesson</span>
        </button>
      </header>

      {s.phase === "error" ? (
        <ErrorCard state={s} onHome={onHome} onRetry={() => onNewLesson(s.topic)} />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-2 sm:gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-4">
          {/* Player Stage: fixed/pinned upper stage on phones, left studio column on desktop, or edge-to-edge theater in fullscreen */}
          <section
            ref={stageRef}
            className={
              fullscreen
                ? "fixed inset-0 z-50 flex flex-col justify-between bg-[#0c1018] p-2 sm:p-4"
                : "flex shrink-0 flex-col gap-1.5 sm:gap-2 lg:min-h-0 lg:overflow-hidden"
            }
            aria-label="Lesson"
          >
            {fullscreen && (
              <div className="mb-1 flex shrink-0 items-center justify-between gap-2 px-1 text-white/90">
                <div className="flex min-w-0 items-center gap-2">
                  <p className="truncate text-sm font-semibold">{s.title || s.topic}</p>
                  {sceneTitle && sceneTitle !== (s.title || s.topic) && (
                    <span className="hidden truncate rounded-full bg-white/10 px-2.5 py-0.5 text-xs text-white/75 sm:inline">{sceneTitle}</span>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <div className="hidden items-center rounded-full bg-white/10 p-0.5 sm:flex" role="group" aria-label="Fullscreen board theme">
                    {THEME_ORDER.map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => (onSelectTheme ? onSelectTheme(id) : onCycleTheme())}
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition ${theme === id ? "bg-white text-ink" : "text-white/75 hover:text-white"}`}
                      >
                        {BOARD_THEMES[id].label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={exitFullscreen}
                    className="flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white backdrop-blur transition hover:bg-white/25"
                  >
                    <Icon name="minimize" className="size-3.5" /> Exit
                  </button>
                </div>
              </div>
            )}

            <div className={fullscreen ? "relative flex min-h-0 flex-1 items-center justify-center" : "lg:flex lg:min-h-0 lg:flex-1 lg:flex-col"}>
              <BoardStage
                mode={mode}
                timeline={tl}
                player={session.player}
                state={main.state}
                parkedAt={parkedAt}
                answer={stageAnswer}
                focusedId={pointedAt?.id ?? null}
                theme={theme}
                fullscreen={fullscreen}
                explore={exploreMode}
                exploreCapabilities={exploreCapabilities}
                onToggleExplore={openExplore}
                svgRef={boardSvgRef}
                suggestions={s.suggestions}
                onAsk={askAbout}
                onPlay={() => {
                  if (exploreOpen) closeExplore();
                  withAudio(() => session.player.play());
                }}
                onToggle={() => {
                  if (exploreOpen) closeExplore();
                  withAudio(() => controls.toggle());
                }}
                onSeekRelative={(delta) => {
                  if (exploreOpen) closeExplore();
                  controls.seek(controls.time() + delta);
                }}
                onReplay={() => {
                  if (exploreOpen) closeExplore();
                  withAudio(() => session.player.restart());
                }}
                onQuiz={s.quiz.length ? openQuiz : undefined}
                onNewLesson={onNewLesson}
                onBackToLesson={() => endAnswer(true)}
                hasQuiz={s.quiz.length > 0}
              />
            </div>

            {exploring && exploreCapabilities.available && (
              <ExploreBar
                capabilities={exploreCapabilities}
                value={explore}
                running={exploreRunning}
                darkSurface={fullscreen}
                onChange={setExplore}
                onToggleRunning={() => setExploreRunning((r) => !r)}
                onReset={resetExplore}
                onClose={closeExplore}
              />
            )}

            {captions && (
              <LiveCaptions
                player={controls}
                timeline={activeTl}
                variant={fullscreen ? "overlay" : "inline"}
                className={fullscreen ? "mt-1.5 shrink-0" : "px-1 sm:px-2"}
              />
            )}

            <div
              className={
                fullscreen
                  ? "mt-2 shrink-0 rounded-2xl border border-white/15 bg-black/65 px-3 py-2 backdrop-blur-md"
                  : "rounded-2xl border border-black/10 bg-white/90 px-2.5 py-1.5 shadow-sm sm:px-3.5 sm:py-2"
              }
            >
              <Controls
                player={controls}
                state={snap.state}
                duration={answering ? (answerTl?.duration ?? 0) : (tl?.duration ?? 0)}
                readyUntil={answering ? (answerTl?.readyUntil ?? 0) : (tl?.readyUntil ?? 0)}
                complete={answering ? !!answerTl?.complete : !!tl?.complete}
                chapters={answering ? [] : chapters}
                captions={captions}
                sfx={sfxEnabled}
                rate={snap.rate}
                muted={snap.muted}
                theme={theme}
                fullscreen={fullscreen}
                darkSurface={fullscreen}
                disabled={s.phase === "planning"}
                onToggle={() => {
                  if (exploreOpen) closeExplore();
                  withAudio(() => controls.toggle());
                }}
                onRestart={() => {
                  if (exploreOpen) closeExplore();
                  withAudio(() => controls.restart());
                }}
                onSeek={(t) => {
                  if (exploreOpen) closeExplore();
                  controls.seek(t);
                }}
                onCaptions={() => setCaptions((c) => !c)}
                onToggleSfx={() => setSfxEnabled((v) => !v)}
                onCycleRate={() => setRateBoth(nextRate(snap.rate))}
                onToggleMute={toggleMuteBoth}
                onCycleTheme={onCycleTheme}
                onToggleFullscreen={toggleFullscreen}
                onAsk={openAskComposer}
                askLabel="Raise hand"
              />
            </div>

            {!fullscreen && (
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="hidden items-center gap-1 px-2 text-left text-xs text-ink/45 transition hover:text-ink/80 lg:inline-flex"
                title="View all keyboard shortcuts (H)"
              >
                <span>
                  Shortcuts: <kbd className="font-mono">Space</kbd> play · <kbd className="font-mono">←</kbd>/<kbd className="font-mono">→</kbd> 5s · <kbd className="font-mono">E</kbd> explore · <kbd className="font-mono">F</kbd> fullscreen · <kbd className="font-mono">T</kbd> theme · <kbd className="font-mono">/</kbd> ask · <kbd className="font-mono">H</kbd> all shortcuts
                </span>
              </button>
            )}
          </section>

          <SidePanel
            session={s}
            messages={thread}
            timeline={tl}
            player={session.player}
            pointedAt={pointedAt}
            busy={busy}
            tab={panelTab}
            onTabChange={setPanelTab}
            inputRef={inputRef}
            draft={draft}
            onDraft={setDraft}
            onSeek={(t) => {
              if (answering) endAnswer(false);
              session.player.seek(t);
            }}
            onAsk={ask}
            onClearPointedAt={() => setPointedAt(null)}
            onNewLesson={onNewLesson}
            onRewatch={rewatch}
            onRetryChapter={(i) => session.retryChapter(i)}
            onInputFocus={() => session.player.pause()}
            onOpenQuiz={s.quiz.length ? openQuiz : undefined}
            onQuizCorrect={() => {
              if (sfxEnabled && !main.muted) sfxRef.current?.chime();
            }}
          />
        </div>
      )}

      {helpOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Keyboard shortcuts"
          onClick={() => setHelpOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-black/10 bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-hand text-2xl font-bold text-ink">Keyboard Shortcuts</h2>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                aria-label="Close shortcuts"
                className="grid size-8 place-items-center rounded-full text-ink/55 transition hover:bg-black/5 hover:text-ink"
              >
                <Icon name="x" className="size-4" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              {[
                ["Space / K", "Play or pause"],
                ["← / → (J / L)", "Seek ±5 seconds"],
                ["< / >", "Change speed"],
                ["E", "Explore Sandbox"],
                ["F", "Fullscreen theater"],
                ["T", "Switch board theme"],
                ["C", "Toggle captions"],
                ["M", "Mute narration"],
                ["S", "Toggle motion SFX"],
                ["/", "Ask tutor"],
                ["R", "Restart lesson"],
                ["H / Esc", "Toggle / close help"],
              ].map(([key, desc]) => (
                <div key={key} className="flex items-center justify-between gap-2 rounded-lg bg-black/[0.03] px-2.5 py-1.5">
                  <span className="text-ink/75">{desc}</span>
                  <kbd className="shrink-0 rounded border border-black/15 bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-ink">{key}</kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ErrorCard({ state, onHome, onRetry }: { state: SessionState; onHome: () => void; onRetry: () => void }) {
  const refused = !!state.refusal;
  return (
    <div className="grid flex-1 place-items-center p-4">
      <div className="max-w-md rounded-2xl border border-black/10 bg-white p-6 text-center shadow-sm">
        <p className="font-hand text-3xl font-bold">{refused ? "Let's pick another topic" : "That didn't work"}</p>
        <p className="mt-2 text-sm text-ink/70">{state.error}</p>
        <div className="mt-5 flex justify-center gap-2">
          {!refused && (
            <button type="button" onClick={onRetry} className="flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
              <Icon name="refresh" className="size-4" /> Try again
            </button>
          )}
          <button type="button" onClick={onHome} className="rounded-full border border-black/15 px-4 py-2 text-sm font-semibold hover:bg-black/5">
            Choose a topic
          </button>
        </div>
      </div>
    </div>
  );
}
