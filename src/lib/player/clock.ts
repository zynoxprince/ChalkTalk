/**
 * A steady display clock, disciplined by the audio clock.
 *
 * `AudioContext.currentTime` is exact on average but coarse: it only moves when
 * the browser hands the sound card another buffer. In Chrome with "playback"
 * latency that's every 23 ms, so at 60 fps more than a quarter of the frames
 * would see no time pass at all and the rest would jump too far: motion judders
 * however fast the board renders. The display clock is perfectly even but drifts
 * away from what's being heard.
 *
 * This takes the pace from the display clock and the position from the audio
 * clock. The reading is freshest right after the audio clock ticks, so the
 * offset between the two follows the upper edge of that staircase.
 */

/** Seconds to catch up with a fresher (higher) reading. */
const ATTACK = 0.08;
/** Letting go is slow, because the two clocks only drift apart by a few milliseconds a minute... */
const RELEASE = 30;
/** ...unless the audio clock stalled, so its old lead no longer counts. */
const STALLED_RELEASE = 0.25;
/** The most this may run ahead of the audio clock's reading; further than that, the audio has stalled. */
const MAX_LEAD = 0.12;

export class SteadyClock {
  private offset = 0;
  private last = 0;
  private locked = false;
  private stalled = false;

  /** Forget the lock, e.g. after the audio clock was suspended. */
  reset() {
    this.locked = false;
    this.stalled = false;
  }

  /**
   * The audio time at `at` (a moment on the display clock, e.g. this frame's
   * timestamp), given the audio clock's reading taken at `now`.
   */
  read(audio: number, now: number, at = now): number {
    const measured = audio - now;
    const lag = this.offset - measured;
    if (!this.locked || lag < -MAX_LEAD) {
      this.offset = measured;
      this.locked = true;
      this.stalled = false;
    } else {
      const dt = Math.min(0.1, Math.max(0, now - this.last));
      if (lag > MAX_LEAD) this.stalled = true;
      else if (lag <= 0) this.stalled = false;
      const settle = lag < 0 ? ATTACK : this.stalled ? STALLED_RELEASE : RELEASE;
      this.offset = Math.min(this.offset - lag * (1 - Math.exp(-dt / settle)), measured + MAX_LEAD);
    }
    this.last = now;
    return at + this.offset;
  }
}
