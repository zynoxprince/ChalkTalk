import { describe, expect, it } from "vitest";
import { FIXTURE_SCENES } from "@/lib/lesson/fixture";
import { compileTimeline, type AudioInfo } from "@/lib/board/timeline";
import { SteadyClock } from "@/lib/player/clock";
import { LessonPlayer, type AudioOut } from "@/lib/player/player";
import { detectSfxCues } from "@/lib/player/sfx";

class FakeNode {
  buffer: AudioBuffer | null = null;
  playbackRate = { value: 1 };
  started: { when: number; offset: number } | null = null;
  stopped = false;
  connect() {}
  disconnect() {}
  start(when: number, offset: number) {
    this.started = { when, offset };
  }
  stop() {
    this.stopped = true;
  }
}

class FakeGain {
  gain = { value: 1 };
  connected = false;
  disconnected = false;
  connect() {
    this.connected = true;
  }
  disconnect() {
    this.disconnected = true;
  }
}

class FakeCtx implements AudioOut {
  currentTime = 100;
  state = "running";
  outputLatency = 0;
  baseLatency = 0;
  destination = {} as AudioNode;
  nodes: FakeNode[] = [];
  gains: FakeGain[] = [];
  createBufferSource() {
    const n = new FakeNode();
    this.nodes.push(n);
    return n as unknown as AudioBufferSourceNode;
  }
  createGain() {
    const g = new FakeGain();
    this.gains.push(g);
    return g as unknown as GainNode;
  }
}

const SEG = 5;
const fakeBuffer = (d = SEG) => ({ duration: d }) as AudioBuffer;

function setup(opts: { readyCount?: number; complete?: boolean } = {}) {
  const ctx = new FakeCtx();
  const segIds = FIXTURE_SCENES.flatMap((s) => s.segments.map((g) => g.id));
  const audio = new Map<string, AudioInfo>();
  segIds.slice(0, opts.readyCount ?? segIds.length).forEach((id) => audio.set(id, { duration: SEG, ok: true }));
  const tl = compileTimeline(FIXTURE_SCENES.map((scene) => ({ scene })), audio, { complete: opts.complete ?? true });
  const player = new LessonPlayer({ ctx });
  player.setTimeline(tl);
  for (const id of audio.keys()) player.setAudio(id, fakeBuffer());
  return { ctx, tl, player, segIds, audio };
}

describe("LessonPlayer", () => {
  it("follows the audio clock, freezes on pause and resumes where it stopped", () => {
    const { ctx, player } = setup();
    player.play();
    expect(player.state).toBe("playing");
    ctx.currentTime += 3;
    expect(player.time()).toBeCloseTo(3);
    player.pause();
    ctx.currentTime += 10;
    expect(player.time()).toBeCloseTo(3);
    player.play();
    ctx.currentTime += 1.5;
    expect(player.time()).toBeCloseTo(4.5);
  });

  it("schedules each segment's audio at its offset", () => {
    const { ctx, tl, player } = setup();
    player.seek(tl.segments[1].start + 1);
    player.play();
    const live = ctx.nodes.filter((n) => n.started && !n.stopped);
    const current = live.find((n) => n.started!.when === ctx.currentTime && n.started!.offset > 0)!;
    expect(current.started!.offset).toBeCloseTo(1);
    const next = live.find((n) => n.started!.when > ctx.currentTime)!;
    expect(next.started!.when - ctx.currentTime).toBeCloseTo(tl.segments[2].start - (tl.segments[1].start + 1));
  });

  it("seeks while playing by restarting audio from the new position", () => {
    const { ctx, tl, player } = setup();
    player.play();
    ctx.currentTime += 2;
    const before = ctx.nodes.length;
    player.seek(tl.segments[3].start + 0.5);
    expect(player.state).toBe("playing");
    expect(ctx.nodes.slice(0, before).every((n) => n.stopped || !n.started)).toBe(true);
    expect(player.time()).toBeCloseTo(tl.segments[3].start + 0.5);
  });

  it("seeks while paused without starting playback", () => {
    const { tl, player } = setup();
    player.seek(12);
    expect(player.state).not.toBe("playing");
    expect(player.time()).toBeCloseTo(Math.min(12, tl.duration));
  });

  it("waits for missing audio, then resumes on its own", () => {
    const { ctx, tl, player, segIds, audio } = setup({ readyCount: 3, complete: false });
    player.play();
    ctx.currentTime += tl.readyUntil + 1;
    player.tick();
    expect(player.state).toBe("buffering");
    const held = player.time();
    expect(held).toBeLessThanOrEqual(tl.readyUntil);

    // The next segment's audio arrives.
    audio.set(segIds[3], { duration: SEG, ok: true });
    const tl2 = compileTimeline(FIXTURE_SCENES.map((scene) => ({ scene })), audio, { complete: false });
    player.setAudio(segIds[3], fakeBuffer());
    player.setTimeline(tl2);
    expect(player.state).toBe("playing");
    expect(player.time()).toBeCloseTo(held);
  });

  it("never seeks past what has been generated", () => {
    const { tl, player } = setup({ readyCount: 2, complete: false });
    player.seek(tl.duration);
    expect(player.time()).toBeLessThanOrEqual(tl.readyUntil);
  });

  it("ends at the end and restarts from zero on play", () => {
    const { ctx, tl, player } = setup();
    player.play();
    ctx.currentTime += tl.duration + 5;
    player.tick();
    expect(player.state).toBe("ended");
    expect(player.time()).toBeCloseTo(tl.duration);
    player.play();
    expect(player.state).toBe("playing");
    expect(player.time()).toBeCloseTo(0);
  });

  it("delays the visual clock by the audio output latency", () => {
    const { ctx, player } = setup();
    ctx.outputLatency = 0.2;
    player.play();
    ctx.currentTime += 2;
    expect(player.time()).toBeCloseTo(1.8);
  });

  it("falls back to the wall clock when audio can't run", () => {
    let wall = 50;
    const ctx = new FakeCtx();
    ctx.state = "suspended";
    const audio = new Map<string, AudioInfo>();
    FIXTURE_SCENES.forEach((s) => s.segments.forEach((g) => audio.set(g.id, { duration: SEG, ok: false })));
    const tl = compileTimeline(FIXTURE_SCENES.map((scene) => ({ scene })), audio, { complete: true });
    const player = new LessonPlayer({ ctx, now: () => wall });
    player.setTimeline(tl);
    player.play();
    wall += 4;
    expect(player.time()).toBeCloseTo(4);
    expect(ctx.nodes.length).toBe(0);
  });

  it("changes playback speed smoothly without losing audio/visual sync", () => {
    const { ctx, tl, player } = setup();
    player.play();
    ctx.currentTime += 2;
    expect(player.time()).toBeCloseTo(2);
    player.setPlaybackRate(1.5);
    expect(player.playbackRate).toBe(1.5);
    const live = ctx.nodes.filter((n) => n.started && !n.stopped);
    expect(live.length).toBeGreaterThan(0);
    expect(live.every((n) => n.playbackRate.value === 1.5)).toBe(true);
    // Future segment scheduling divides wait time by playback rate.
    const nextSeg = tl.segments.find((s) => s.start > 2)!;
    const nextNode = live.find((n) => n.started!.when > ctx.currentTime)!;
    expect(nextNode.started!.when - ctx.currentTime).toBeCloseTo((nextSeg.start - 2) / 1.5);
    ctx.currentTime += 2;
    expect(player.time()).toBeCloseTo(5);
  });

  it("mutes and unmutes immediately via GainNode mid-playback", () => {
    const { ctx, player } = setup();
    player.play();
    expect(ctx.gains[0].gain.value).toBe(1);
    player.toggleMute();
    expect(player.muted).toBe(true);
    expect(ctx.gains[0].gain.value).toBe(0);
    player.toggleMute();
    expect(player.muted).toBe(false);
    expect(ctx.gains[0].gain.value).toBe(1);
  });
});

describe("fallback narrator", () => {
  class FakeNarrator {
    said: { id: string; text: string }[] = [];
    talking: string | null = null;
    speak(id: string, text: string) {
      this.said.push({ id, text });
      this.talking = id;
    }
    isSpeaking(id: string) {
      return this.talking === id;
    }
    cancel() {
      this.talking = null;
    }
  }

  function silentSetup() {
    let wall = 0;
    const audio = new Map<string, AudioInfo>();
    FIXTURE_SCENES.forEach((s) => s.segments.forEach((g) => audio.set(g.id, { duration: 4, ok: false })));
    const tl = compileTimeline(FIXTURE_SCENES.map((scene) => ({ scene })), audio, { complete: true });
    const narrator = new FakeNarrator();
    const player = new LessonPlayer({ ctx: null, now: () => wall, narrator });
    player.setTimeline(tl);
    return { tl, player, narrator, advance: (s: number) => (wall += s) };
  }

  it("reads each voiceless line when its segment starts", () => {
    const { tl, player, narrator, advance } = silentSetup();
    player.play();
    advance(tl.segments[0].start + 0.1);
    player.tick();
    expect(narrator.said[0]).toEqual({ id: tl.segments[0].id, text: tl.segments[0].narration });
  });

  it("holds the board at the end of a line until the voice finishes", () => {
    const { tl, player, narrator, advance } = silentSetup();
    const seg = tl.segments[0];
    player.play();
    advance(seg.start + 0.1);
    player.tick();
    advance(seg.end - seg.start + 1.5); // the voice is slower than estimated
    player.tick();
    expect(player.time()).toBeLessThanOrEqual(seg.end);
    narrator.talking = null; // line finished
    player.tick();
    advance(0.5);
    player.tick();
    expect(player.time()).toBeGreaterThan(seg.end);
  });

  it("stops talking on pause and resumes mid-line from the current word", () => {
    const { tl, player, narrator, advance } = silentSetup();
    const seg = tl.segments[1];
    player.seek(seg.start + (seg.end - seg.start) * 0.6);
    player.play();
    player.tick();
    const resumed = narrator.said.at(-1)!;
    expect(resumed.id).toBe(seg.id);
    expect(resumed.text.length).toBeLessThan(seg.narration.length);
    expect(seg.narration.endsWith(resumed.text)).toBe(true);
    player.pause();
    expect(narrator.talking).toBeNull();
    advance(1);
  });
});

describe("procedural motion SFX detector", () => {
  it("emits cues on hero pops, impacts, chimes, whooshes and stays silent on large seeks", () => {
    const audio = new Map<string, AudioInfo>();
    for (const s of FIXTURE_SCENES) for (const g of s.segments) audio.set(g.id, { duration: 4, ok: true });
    const tl = compileTimeline(FIXTURE_SCENES.map((scene) => ({ scene })), audio, { complete: true });

    // Large seek (> 0.4s) produces zero cues so scrubbing stays quiet.
    expect(detectSfxCues(tl, 0, 5)).toEqual([]);
    // Backward scrub produces zero cues.
    expect(detectSfxCues(tl, 5, 4.9)).toEqual([]);

    // Step across the full timeline in 0.05s playback ticks and verify rich SFX cues fire.
    const seen = new Set<string>();
    for (let t = 0; t < tl.duration; t += 0.05) {
      for (const cue of detectSfxCues(tl, t, t + 0.05)) seen.add(cue);
    }
    expect(seen.has("pop")).toBe(true);
    expect(seen.has("whoosh")).toBe(true);
    expect(seen.has("impact")).toBe(true);
  });
});

describe("steady display clock", () => {
  /** Plays `seconds` of frames against an audio clock that only ticks every `quantum`, like real browsers do. */
  function run(opts: { quantum: number; fps: number; seconds?: number; jitter?: number; stall?: [number, number] }) {
    const { quantum, fps, seconds = 4, jitter = 0, stall } = opts;
    const clock = new SteadyClock();
    const drift = 1.00005; // sound cards and displays never agree exactly
    const audioAt = (wall: number) => {
      const lost = stall ? Math.min(Math.max(0, wall - stall[0]), stall[1] - stall[0]) : 0;
      return 100 + Math.floor(((wall - lost) * drift) / quantum) * quantum;
    };
    const out: { frame: number; shown: number; heard: number; raw: number }[] = [];
    for (let i = 0; i < seconds * fps; i++) {
      const frame = 7 + i / fps;
      // Code runs some milliseconds after the frame's own timestamp.
      const now = frame + (jitter ? ((i * 7919) % 11) / 11 : 0.2) * (jitter || 0.004);
      out.push({ frame, shown: clock.read(audioAt(now), now, frame), heard: 100 + frame * drift, raw: audioAt(now) });
    }
    return out;
  }
  const steps = (xs: number[]) => xs.slice(1).map((x, i) => x - xs[i]);

  it("moves evenly every frame although the audio clock ticks in coarse steps", () => {
    for (const [quantum, fps] of [[1024 / 44100, 60], [1024 / 44100, 120], [0.01, 60], [128 / 48000, 60], [0.04, 60]]) {
      const settled = run({ quantum, fps }).filter((r) => r.frame > 7.5);
      const even = steps(settled.map((r) => r.shown));
      for (const d of even) expect(Math.abs(d - 1 / fps)).toBeLessThan(0.0012);
      // ...and it's right, not just smooth.
      for (const r of settled) expect(Math.abs(r.shown - r.heard)).toBeLessThan(0.012);
    }
    // The raw clock freezes for whole frames, which is what this fixes.
    const raw = steps(run({ quantum: 1024 / 44100, fps: 60 }).map((r) => r.raw));
    expect(raw.filter((d) => d === 0).length / raw.length).toBeGreaterThan(0.2);
  });

  it("stays even when frames are handled late", () => {
    const settled = run({ quantum: 1024 / 44100, fps: 60, jitter: 0.009 }).filter((r) => r.frame > 7.5);
    for (const d of steps(settled.map((r) => r.shown))) expect(Math.abs(d - 1 / 60)).toBeLessThan(0.0015);
  });

  it("never runs away or jumps back when the audio clock stalls", () => {
    const rows = run({ quantum: 1024 / 44100, fps: 60, seconds: 6, stall: [8.5, 9.5] });
    for (const r of rows) expect(r.shown - r.raw).toBeLessThanOrEqual(0.121);
    for (const d of steps(rows.map((r) => r.shown))) expect(d).toBeGreaterThanOrEqual(-1e-9);
    const end = rows.at(-1)!;
    expect(Math.abs(end.shown - end.raw)).toBeLessThan(0.05);
  });

  it("jumps straight to a clock that's far ahead", () => {
    const clock = new SteadyClock();
    clock.read(10, 1);
    expect(clock.read(13, 1.016)).toBeCloseTo(13);
  });

  it("keeps one status object while only the time moves, so the interface doesn't re-render", () => {
    const { ctx, player } = setup();
    player.play();
    const status = player.getStatus();
    expect(status).toMatchObject({ state: "playing", parkedAt: null });
    let notified = 0;
    player.subscribe(() => notified++);
    for (let i = 0; i < 20; i++) {
      ctx.currentTime += 0.2;
      player.tick();
    }
    expect(notified).toBe(20);
    expect(player.getStatus()).toBe(status);
    player.pause();
    expect(player.getStatus()).toMatchObject({ state: "paused" });
    expect(player.getStatus().parkedAt).toBeCloseTo(4);
  });
});
