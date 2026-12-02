import { ERASE_TIME, SCENE_GAP } from "@/lib/board/constants";
import type { Timeline } from "@/lib/board/timeline";

/**
 * Zero-asset procedural Web Audio motion SFX synthesizer (Kurzgesagt-style
 * subtle marimba pops, soft air whooshes, glassy chimes, deep impact thumps,
 * and mythic cross-out taps). Uses lowpass filtering + smooth ADSR envelopes
 * at low mix level (~-18dB) so sound design enriches motion without competing
 * with the narrator's voice.
 */

export type SfxKind = "pop" | "whoosh" | "chime" | "impact" | "swell" | "tick";

const PENTATONIC = [1.0, 1.122, 1.26, 1.498, 1.682];

const HERO_POP_KINDS = new Set([
  "icon",
  "number",
  "equation",
  "sim",
  "solar",
  "machine",
  "network",
  "race",
  "spectrum",
  "field",
  "diagram",
  "algo",
  "gauge",
  "wave",
  "plot",
]);

export class MotionSfx {
  private noiseBuf: AudioBuffer | null = null;
  private lastPlayed = new Map<SfxKind, number>();
  private popStep = 0;

  constructor(private readonly getCtx: () => AudioContext | null) {}

  private ready(): AudioContext | null {
    const ctx = this.getCtx();
    if (!ctx || ctx.state !== "running") return null;
    return ctx;
  }

  private allow(kind: SfxKind, cooldownMs: number): boolean {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    const prev = this.lastPlayed.get(kind) ?? -Infinity;
    if (now - prev < cooldownMs) return false;
    this.lastPlayed.set(kind, now);
    return true;
  }

  private getNoise(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuf && this.noiseBuf.sampleRate === ctx.sampleRate) return this.noiseBuf;
    const len = Math.floor(ctx.sampleRate * 0.42);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    // Gentle pink-ish filtered noise for silky air whooshes (less hiss than white noise).
    let b0 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.86 * b0 + 0.14 * w;
      data[i] = b0 * 2.2;
    }
    this.noiseBuf = buf;
    return buf;
  }

  /** Warm woody marimba/bubble pop when a centerpiece drawing lands. */
  pop(vol = 0.12) {
    const ctx = this.ready();
    if (!ctx || !this.allow("pop", 160)) return;
    try {
      const now = ctx.currentTime;
      const ratio = PENTATONIC[this.popStep++ % PENTATONIC.length];
      const baseFreq = 370 * ratio;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(baseFreq * 1.42, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq, now + 0.045);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1100, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 0.14);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    } catch {
      /* ignore audio node errors */
    }
  }

  /** Silky cinema curtain air whoosh between boards. */
  whoosh(vol = 0.14) {
    const ctx = this.ready();
    if (!ctx || !this.allow("whoosh", 500)) return;
    try {
      const now = ctx.currentTime;
      const dur = 0.36;
      const src = ctx.createBufferSource();
      src.buffer = this.getNoise(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.setValueAtTime(1.4, now);
      filter.frequency.setValueAtTime(260, now);
      filter.frequency.exponentialRampToValueAtTime(1450, now + dur * 0.45);
      filter.frequency.exponentialRampToValueAtTime(220, now + dur);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + dur * 0.32);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + dur + 0.02);
    } catch {
      /* ignore */
    }
  }

  /** Harmonic glassy sparkle chime for checks, morph bursts, and quiz wins. */
  chime(vol = 0.09) {
    const ctx = this.ready();
    if (!ctx || !this.allow("chime", 260)) return;
    try {
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const t0 = now + i * 0.045;
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t0);
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(2800, t0);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(vol * (1 - i * 0.18), t0 + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.34);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.36);
      });
    } catch {
      /* ignore */
    }
  }

  /** Deep cushioned resonant thump on collisions and explosions. */
  impact(vol = 0.18) {
    const ctx = this.ready();
    if (!ctx || !this.allow("impact", 220)) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    } catch {
      /* ignore */
    }
  }

  /** Gentle rising shimmer for launches, spotlights, and zoom pops. */
  swell(vol = 0.085) {
    const ctx = this.ready();
    if (!ctx || !this.allow("swell", 300)) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(290, now);
      osc.frequency.exponentialRampToValueAtTime(580, now + 0.22);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1400, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    } catch {
      /* ignore */
    }
  }

  /** Crisp damped low woodblock tap when crossing out a misconception. */
  tick(vol = 0.12) {
    const ctx = this.ready();
    if (!ctx || !this.allow("tick", 200)) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(115, now + 0.07);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    } catch {
      /* ignore */
    }
  }

  play(kind: SfxKind) {
    switch (kind) {
      case "pop":
        return this.pop();
      case "whoosh":
        return this.whoosh();
      case "chime":
        return this.chime();
      case "impact":
        return this.impact();
      case "swell":
        return this.swell();
      case "tick":
        return this.tick();
    }
  }
}

/**
 * Pure event detector: returns which subtle SFX cues occur as playback advances
 * smoothly from `prevT` to `nextT` (skips jumps/seeks > 0.4s to stay silent on scrub).
 */
export function detectSfxCues(tl: Timeline | null, prevT: number, nextT: number): SfxKind[] {
  if (!tl || nextT <= prevT || nextT - prevT > 0.4) return [];
  const cues: SfxKind[] = [];
  const crossed = (t: number) => t > prevT && t <= nextT;

  for (let i = 0; i < tl.scenes.length; i++) {
    const sc = tl.scenes[i];
    if (nextT < sc.start - 0.1 || prevT > sc.end + 0.1) continue;
    const next = tl.scenes[i + 1];
    if (next) {
      const eraseStart = next.start - SCENE_GAP + (SCENE_GAP - ERASE_TIME) / 2;
      if (crossed(eraseStart)) cues.push("whoosh");
    }
    for (const imp of sc.impacts ?? []) {
      if (crossed(imp)) cues.push("impact");
    }
    for (const el of sc.elements) {
      if (el.checkedAt !== undefined && crossed(el.checkedAt)) cues.push("chime");
      if (el.morphArrivalAt !== undefined && crossed(el.morphArrivalAt)) cues.push("chime");
      if (el.crossedOutAt !== undefined && crossed(el.crossedOutAt)) cues.push("tick");
      if (crossed(el.start)) {
        if (el.kind === "spotlight" || el.kind === "launch" || el.kind === "zoom_pop" || el.kind === "flip_card") cues.push("swell");
        else if (HERO_POP_KINDS.has(el.kind)) cues.push("pop");
      }
    }
  }
  return cues;
}
