"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/Icon";
import { THEME_ORDER } from "@/lib/board/themes";
import { addRecentTopic, setTheme, useRecentTopics, useTheme } from "@/lib/client/remembered";
import type { LessonSession } from "@/lib/client/session";
import type { SampleInfo, SavedLesson } from "@/lib/lesson/saved";
import type { Level } from "@/lib/lesson/vocabulary";
import { createAudioContext, unlockAudio } from "@/lib/player/audio";
import { Landing } from "./Landing";

type Engine = typeof import("./lesson");

let loading: Promise<Engine> | null = null;
/** Fetches the lesson screen, once. After a failure the next call tries again. */
const loadEngine = () =>
  (loading ??= import("./lesson").catch((err) => {
    loading = null;
    throw err;
  }));

/** Shows the landing page again, if a link straight to a lesson had hidden it (see layout.tsx). */
const uncover = () => delete document.documentElement.dataset.opening;

const never = () => () => {};
const topicInUrl = () => new URLSearchParams(window.location.search).get("topic") ?? "";

/** Top-level client app: the landing page, or a lesson. */
export function ChalkTalkApp({ samples }: { samples: SampleInfo[] }) {
  const [lesson, setLesson] = useState<{ engine: Engine; session: LessonSession } | null>(null);
  /** On our way into a lesson whose code hasn't arrived yet. */
  const [opening, setOpening] = useState<"wait" | "failed" | null>(null);
  const theme = useTheme();
  const recent = useRecentTopics();
  // A shared link (/?topic=…) fills in the topic.
  const initialTopic = useSyncExternalStore(never, topicInUrl, () => "");
  const ctx = useRef<AudioContext | null>(null);
  const current = useRef<LessonSession | null>(null);
  const turn = useRef(0);

  const cycleTheme = () => setTheme(THEME_ORDER[(THEME_ORDER.indexOf(theme) + 1) % THEME_ORDER.length]);

  const audio = () => (ctx.current ??= createAudioContext());

  const close = () => {
    turn.current++;
    current.current?.dispose();
    current.current = null;
    setLesson(null);
    setOpening(null);
  };

  /** Leaves whatever is open for a new lesson. Usually its code is here already; if not, the wait is short. */
  const open = async (make: (engine: Engine) => LessonSession): Promise<LessonSession | null> => {
    close();
    const mine = turn.current;
    setOpening("wait");
    try {
      const engine = await loadEngine();
      if (mine !== turn.current) return null; // something else was opened meanwhile
      const session = make(engine);
      current.current = session;
      setLesson({ engine, session });
      return session;
    } catch {
      if (mine === turn.current) setOpening("failed");
      return null;
    }
  };

  /** Must be called from a click: unlocks audio, then generates a live lesson. */
  const startLive = async (topic: string, level: Level) => {
    const c = audio();
    void unlockAudio(c);
    addRecentTopic(topic);
    window.history.pushState(null, "", `/?topic=${encodeURIComponent(topic)}&level=${level}`);
    const session = await open(({ LessonSession }) => new LessonSession({ topic, level, ctx: c, autoplay: true }));
    void session?.startLive();
  };

  const openSample = async (slug: string, autoplay: boolean) => {
    const c = audio();
    if (autoplay) void unlockAudio(c);
    const info = samples.find((x) => x.slug === slug);
    window.history.pushState(null, "", `/?sample=${encodeURIComponent(slug)}`);
    const saved = fetch(`/samples/${encodeURIComponent(slug)}.json`).then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json() as Promise<SavedLesson>;
    });
    saved.catch(() => {}); // handled below, once there's a screen to say so on
    const session = await open(({ LessonSession }) => new LessonSession({ topic: info?.topic ?? slug, level: info?.level ?? "beginner", ctx: c, source: "sample", autoplay }));
    if (!session) return;
    try {
      await session.loadSaved(await saved);
    } catch {
      session.fail("This sample lesson could not be loaded.");
    }
  };

  const home = () => {
    close();
    window.history.pushState(null, "", "/");
  };

  // /?sample=slug opens a sample. It starts on the first tap, since browsers block sound until then.
  const arrive = useEffectEvent(() => {
    const slug = new URLSearchParams(window.location.search).get("sample");
    if (slug && samples.some((s) => s.slug === slug)) void openSample(slug, false);
    else uncover(); // no such sample: here's the landing page after all
  });
  const arrived = useRef(false);
  useEffect(() => {
    if (arrived.current) return;
    arrived.current = true;
    arrive();
    // With the landing page up and quiet, fetch the lesson screen so that the first click is instant.
    const fetchEngine = () => void loadEngine().catch(() => {});
    if ("requestIdleCallback" in window) window.requestIdleCallback(fetchEngine, { timeout: 3000 });
    else setTimeout(fetchEngine, 800);
  }, []);

  // The page was kept blank on its way to a lesson. Now that there's something else to show, it needn't be.
  const away = !!(lesson || opening);
  useLayoutEffect(() => {
    if (away) uncover();
  }, [away]);

  const goBack = useEffectEvent(() => {
    const query = new URLSearchParams(window.location.search);
    if (!query.get("sample") && !query.get("topic")) close();
  });
  useEffect(() => {
    const onPop = () => goBack();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  if (lesson) {
    const { engine, session } = lesson;
    return <engine.LessonView key={session.id} session={session} theme={theme} onSelectTheme={setTheme} onCycleTheme={cycleTheme} onHome={home} onNewLesson={(t) => void startLive(t, session.state.level)} />;
  }
  if (opening) {
    return (
      <main className="grid min-h-dvh place-items-center px-6 text-center">
        {opening === "wait" ? (
          <p className="animate-pulse font-hand text-3xl font-bold text-ink/60" role="status">
            Getting the chalk out…
          </p>
        ) : (
          <div role="alert">
            <p className="font-hand text-3xl font-bold">The board didn’t arrive.</p>
            <p className="mt-1 text-sm text-ink/60">Check your connection and try again.</p>
            <button type="button" onClick={() => window.location.reload()} className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 active:scale-95">
              <Icon name="refresh" className="size-4" /> Try again
            </button>
          </div>
        )}
      </main>
    );
  }
  return (
    <Landing
      key={initialTopic}
      initialTopic={initialTopic}
      samples={samples}
      recent={recent}
      theme={theme}
      onSelectTheme={setTheme}
      onCycleTheme={cycleTheme}
      onStart={(topic, level) => void startLive(topic, level)}
      onSample={(slug) => void openSample(slug, true)}
    />
  );
}
