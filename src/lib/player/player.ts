import type { Timeline } from "@/lib/board/timeline";
import { SteadyClock } from "./clock";
import type { Narrator } from "./narrator";

/**
 * Lesson playback state machine. The board never runs on timers: it reads
 * `time()` every frame, and time comes from the audio hardware clock (evened out
 * between its coarse ticks, see clock.ts), so pause, seek, speed changes, restart
 * and background tabs can't drift out of sync.
 *
 *   idle ─play→ playing ⇄ paused
 *                 │  ↑
 *                 ↓  │ (audio for the next part arrives)
 *              buffering
 *                 │
 *               ended ─play→ playing (from 0)
 */

export type PlayerState = "idle" | "playing" | "paused" | "buffering" | "ended";

export const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2] as const;

export interface PlayerSnapshot {
  state: PlayerState;
  time: number;
  duration: number;
  readyUntil: number;
  rate: number;
  muted: boolean;
}

/** Everything about playback except the moving time, so the interface can render it without re-rendering every frame. */
export interface PlayerStatus {
  state: PlayerState;
  duration: number;
  readyUntil: number;
  rate: number;
  muted: boolean;
  /** Where playback stands while it isn't moving (idle, paused, buffering, ended); null while playing. */
  parkedAt: number | null;
}

/** The slice of the Web Audio API the player needs (also implemented by tests). */
export interface AudioOut {
  readonly currentTime: number;
  readonly state: string;
  readonly outputLatency?: number;
  readonly baseLatency?: number;
  createBufferSource(): AudioBufferSourceNode;
  createGain?(): GainNode;
  readonly destination: AudioNode;
}

export interface PlayerOptions {
  ctx: AudioOut | null;
  /** Wall clock in seconds, used when no audio context is running. */
  now?: () => number;
  /** Speaks lines that have no audio (e.g. the browser's own voice). */
  narrator?: Narrator | null;
}

interface Scheduled {
  node: AudioBufferSourceNode;
  start: number;
}

export class LessonPlayer {
  private tl: Timeline | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private scheduled = new Map<string, Scheduled>();
  private _state: PlayerState = "idle";
  private anchorT = 0;
  private anchorClock = 0;
  private listeners = new Set<() => void>();
  private snapshot: PlayerSnapshot = { state: "idle", time: 0, duration: 0, readyUntil: 0, rate: 1, muted: false };
  private status: PlayerStatus = { state: "idle", duration: 0, readyUntil: 0, rate: 1, muted: false, parkedAt: 0 };
  private steady = new SteadyClock();
  private ctx: AudioOut | null;
  private gain: GainNode | null = null;
  private wall: () => number;
  private usingAudioClock = false;
  private volume = 1;
  private _muted = false;
  private _rate = 1;
  private narrator: Narrator | null;
  /** Segment the fallback narrator was asked to speak (null = none since the last jump). */
  private spoken: string | null = null;
  private holdSince = 0;

  constructor(opts: PlayerOptions) {
    this.ctx = opts.ctx;
    this.wall = opts.now ?? (() => performance.now() / 1000);
    this.narrator = opts.narrator ?? null;
  }

  /* ------------------------------ clock ------------------------------ */

  private clock(): number {
    return this.usingAudioClock && this.ctx ? this.ctx.currentTime : this.wall();
  }

  private latency(): number {
    if (!this.usingAudioClock || !this.ctx) return 0;
    const l = this.ctx.outputLatency || this.ctx.baseLatency || 0;
    return Math.min(0.35, Math.max(0, l));
  }

  private outputNode(): AudioNode | null {
    if (!this.ctx) return null;
    if (!this.gain && typeof this.ctx.createGain === "function") {
      try {
        this.gain = this.ctx.createGain();
        this.gain.gain.value = this._muted ? 0 : this.volume;
        this.gain.connect(this.ctx.destination);
      } catch {
        this.gain = null;
      }
    }
    return this.gain ?? this.ctx.destination;
  }

  private applyGain() {
    if (this.gain) this.gain.gain.value = this._muted ? 0 : this.volume;
  }

  get state(): PlayerState {
    return this._state;
  }

  get duration(): number {
    return this.tl?.duration ?? 0;
  }

  get playbackRate(): number {
    return this._rate;
  }

  get muted(): boolean {
    return this._muted;
  }

  /**
   * Lesson time the listener is hearing (audio output lags the clock by its
   * latency), at `at`: now, or the timestamp of the frame being drawn.
   */
  time(at?: number): number {
    if (this._state !== "playing") return this.anchorT;
    const now = this.wall();
    const clock = this.usingAudioClock && this.ctx ? this.steady.read(this.ctx.currentTime, now, at) : (at ?? now);
    const t = this.anchorT + (clock - this.anchorClock - this.latency()) * this._rate;
    return Math.max(this.anchorT, Math.min(t, this.duration));
  }

  /** Lesson time being sent to the audio output right now (used for scheduling). */
  private emitTime(): number {
    return this.anchorT + (this.clock() - this.anchorClock) * this._rate;
  }

  /* ---------------------------- inputs ------------------------------- */

  setTimeline(tl: Timeline) {
    const prev = this.tl;
    this.tl = tl;
    if (this._state === "playing" && prev) {
      // Earlier segments may have changed length: move any future audio.
      const now = this.emitTime();
      for (const seg of tl.segments) {
        const s = this.scheduled.get(seg.id);
        if (s && s.start !== seg.start && seg.start > now + 0.05) {
          this.stopSource(seg.id);
          this.scheduleSegment(seg.id, now);
        } else if (!s && this.buffers.has(seg.id) && seg.end > now) {
          this.scheduleSegment(seg.id, now);
        }
      }
    }
    if (this._state === "buffering" && this.canPlayFrom(this.anchorT)) this.startClock();
    this.update();
  }

  setAudio(segmentId: string, buffer: AudioBuffer) {
    this.buffers.set(segmentId, buffer);
    if (this._state === "playing") {
      const seg = this.tl?.segments.find((s) => s.id === segmentId);
      const now = this.emitTime();
      if (seg && seg.end > now && !this.scheduled.has(segmentId)) this.scheduleSegment(segmentId, now);
    }
  }

  setVolume(v: number) {
    this.volume = Math.min(1, Math.max(0, v));
    if (this.volume > 0 && this._muted) this._muted = false;
    this.applyGain();
    this.update();
  }

  setMuted(muted: boolean) {
    if (this._muted === muted) return;
    this._muted = muted;
    this.applyGain();
    if (muted && this.spoken) {
      this.narrator?.cancel();
      this.spoken = null;
      this.holdSince = 0;
    }
    this.update();
  }

  toggleMute() {
    this.setMuted(!this._muted);
  }

  /** Sets playback speed (e.g. 0.75, 1, 1.25, 1.5, 2) without losing audio/visual sync. */
  setPlaybackRate(rate: number) {
    const next = Math.min(2.5, Math.max(0.5, rate));
    if (Math.abs(next - this._rate) < 1e-4) return;
    const wasPlaying = this._state === "playing";
    if (wasPlaying) {
      this.anchorT = this.time();
      this.stopAll();
    }
    this._rate = next;
    if (wasPlaying) {
      this.startClock();
    } else {
      this.update();
    }
  }

  /* ---------------------------- controls ----------------------------- */

  play() {
    if (!this.tl) return;
    if (this._state === "playing") return;
    if (this._state === "ended" || this.anchorT >= this.duration - 0.05) this.anchorT = 0;
    if (!this.canPlayFrom(this.anchorT)) {
      this._state = "buffering";
      this.update();
      return;
    }
    this.startClock();
  }

  pause() {
    if (this._state === "playing" || this._state === "buffering") {
      this.anchorT = this.time();
      this.stopAll();
      this._state = "paused";
      this.update();
    }
  }

  toggle() {
    if (this._state === "playing" || this._state === "buffering") this.pause();
    else this.play();
  }

  /** Jumps to t. Positions beyond what's generated so far are clamped to the ready edge. */
  seek(t: number) {
    if (!this.tl) return;
    const limit = this.tl.complete ? this.duration : Math.max(0, this.tl.readyUntil - 0.05);
    const target = Math.max(0, Math.min(t, limit));
    const wasPlaying = this._state === "playing" || this._state === "buffering";
    this.stopAll();
    this.anchorT = target;
    if (wasPlaying) {
      this.startClock();
    } else {
      // Moved somewhere, and standing still there.
      if (this._state === "ended" || this._state === "idle") this._state = "paused";
      this.update();
    }
  }

  restart() {
    this.seek(0);
    if (this._state !== "playing") this.play();
  }

  /**
   * Call every animation frame while playing: detects buffering and the end.
   * `frame` is the frame's own timestamp in seconds; frames are evenly spaced
   * even when the code drawing them runs a little early or late.
   */
  tick(frame?: number) {
    if (!this.tl) return;
    if (this._state === "playing") this.narrate();
    if (this._state === "playing") {
      const t = this.time(frame);
      if (t >= this.duration - 0.01 && this.tl.complete) {
        this.anchorT = this.duration;
        this.stopAll();
        this._state = "ended";
      } else if (!this.tl.complete && t >= this.tl.readyUntil - 0.02) {
        this.anchorT = Math.max(0, this.tl.readyUntil - 0.02);
        this.stopAll();
        this._state = "buffering";
      }
    }
    this.update(frame);
  }

  dispose() {
    this.stopAll();
    try {
      this.gain?.disconnect();
    } catch {
      /* ignore */
    }
    this.gain = null;
    this.listeners.clear();
  }

  /**
   * Lines without audio are read by the fallback narrator. Each starts in
   * sync with its segment, and the clock holds at the segment's end until the
   * line finishes, so drawings never run ahead of the voice.
   */
  private narrate() {
    if (!this.narrator || !this.tl || this._muted || this.volume === 0) return;
    const t = this.time();
    const segs = this.tl.segments;
    const spoken = this.spoken ? segs.find((s) => s.id === this.spoken) : null;
    if (spoken && t >= spoken.end - 0.02 && this.narrator.isSpeaking(spoken.id)) {
      const now = this.wall();
      if (!this.holdSince) this.holdSince = now;
      if (now - this.holdSince < 8) {
        this.anchorT = spoken.end - 0.02;
        this.anchorClock = this.clock();
        return;
      }
      this.narrator.cancel();
    }
    this.holdSince = 0;
    const seg = segs.find((s) => s.start <= t && t < s.end);
    if (seg && seg.status === "silent" && this.spoken !== seg.id) {
      let from = 0;
      seg.words.forEach((w, i) => {
        if (w.start <= t - 0.15) from = i;
      });
      if (t - seg.start < 0.4) from = 0;
      this.narrator.speak(seg.id, seg.words.slice(from).map((w) => w.text).join(" "), this._rate);
      this.spoken = seg.id;
    }
  }

  /* --------------------------- subscription -------------------------- */

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  getSnapshot = (): PlayerSnapshot => this.snapshot;

  /** The same object until something other than the moving time changes. */
  getStatus = (): PlayerStatus => this.status;

  private update(frame?: number) {
    const next: PlayerSnapshot = {
      state: this._state,
      time: this.time(frame),
      duration: this.duration,
      readyUntil: this.tl?.readyUntil ?? 0,
      rate: this._rate,
      muted: this._muted,
    };
    const s = this.snapshot;
    if (
      s.state !== next.state ||
      s.time !== next.time ||
      s.duration !== next.duration ||
      s.readyUntil !== next.readyUntil ||
      s.rate !== next.rate ||
      s.muted !== next.muted
    ) {
      this.snapshot = next;
      const { time, ...rest } = next;
      const parkedAt = next.state === "playing" ? null : time;
      const was = this.status;
      if (
        was.state !== rest.state ||
        was.duration !== rest.duration ||
        was.readyUntil !== rest.readyUntil ||
        was.rate !== rest.rate ||
        was.muted !== rest.muted ||
        was.parkedAt !== parkedAt
      ) {
        this.status = { ...rest, parkedAt };
      }
      this.listeners.forEach((l) => l());
    }
  }

  /* ---------------------------- internals ---------------------------- */

  private canPlayFrom(t: number) {
    if (!this.tl) return false;
    return this.tl.complete || this.tl.readyUntil - t > 0.25;
  }

  private startClock() {
    this.usingAudioClock = !!this.ctx && this.ctx.state === "running";
    this.steady.reset();
    this.anchorClock = this.clock();
    this._state = "playing";
    this.stopAll();
    const t = this.anchorT;
    for (const seg of this.tl?.segments ?? []) if (seg.end > t) this.scheduleSegment(seg.id, t);
    this.update();
  }

  private scheduleSegment(id: string, now: number) {
    if (!this.ctx || !this.usingAudioClock || !this.tl) return;
    if (!this.gain && (this._muted || this.volume === 0) && typeof this.ctx.createGain !== "function") return;
    const seg = this.tl.segments.find((s) => s.id === id);
    const buffer = this.buffers.get(id);
    if (!seg || !buffer || seg.status !== "ready") return;
    const offset = Math.max(0, now - seg.start);
    if (offset >= buffer.duration) return;
    const when = this.ctx.currentTime + Math.max(0, (seg.start - now) / this._rate);
    try {
      const node = this.ctx.createBufferSource();
      node.buffer = buffer;
      if (node.playbackRate) node.playbackRate.value = this._rate;
      const dest = this.outputNode();
      if (!dest) return;
      node.connect(dest);
      node.start(when, offset);
      this.scheduled.set(id, { node, start: seg.start });
    } catch {
      /* a failed source shouldn't stop the lesson */
    }
  }

  private stopSource(id: string) {
    const s = this.scheduled.get(id);
    if (!s) return;
    try {
      s.node.stop();
      s.node.disconnect();
    } catch {
      /* already stopped */
    }
    this.scheduled.delete(id);
  }

  private stopAll() {
    for (const id of [...this.scheduled.keys()]) this.stopSource(id);
    if (this.spoken) {
      this.narrator?.cancel();
      this.spoken = null;
      this.holdSince = 0;
    }
  }
}
