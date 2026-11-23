/** How far each conducted beat pulls the music onto the gesture (1 = snap exactly). */
const SNAP = 0.85;
/** Minimum seconds between consecutive steps, so a hurried gesture cannot pile notes together. */
const MIN_GAP = 0.06;
/**
 * While following, a beat is committed to the audio graph only this far ahead, so a conductor
 * who arrives early can still pull it in. Off-beats use the scheduler's full look-ahead.
 */
const FOLLOW_LOOKAHEAD = 0.05;

/**
 * The orchestra's musical timeline. Steps are half-beats; even steps fall on a beat.
 *
 * Free-running, the clock ticks at `period`. While following a conductor it may play at most
 * one beat past the latest gesture: every conducted beat pulls the music onto the gesture's
 * timing, and when the gestures stop the orchestra holds until the next one arrives.
 * All times are in seconds on the audio clock.
 */
export class BeatClock {
  constructor(length = 32, period = 0.5) {
    this.length = length; this.period = period; this.step = 0;
    this.start(0, false);
  }

  /** Begin from the current step (rounded up to a beat) at audio time `now`. */
  start(now, following = this.following) {
    this.following = following;
    if (this.step % 2) this.step = (this.step + 1) % this.length;
    this.beat = 0;
    this.gate = following ? 0 : Infinity;
    this.lastBeatTime = -Infinity; this.lastStepTime = -Infinity; this.lastConductTime = -Infinity;
    this.nextBeatTime = now + 0.045;
  }

  /** Following: the current beat may finish, then the music waits for a gesture. */
  setFollowing(following) {
    this.following = following;
    this.gate = following ? this.beat + 1 : Infinity;
  }

  setPeriod(period, now) {
    this.period = period;
    // Free-running, re-time the upcoming beat so tempo changes are heard straight away.
    // While following, the conductor's next gesture places it instead.
    if (!this.following && Number.isFinite(this.lastBeatTime)) {
      this.nextBeatTime = Math.max(this.lastBeatTime + period, this.lastStepTime + MIN_GAP, now);
    }
  }

  /** Remove and return the steps that begin before `horizon`, in order. */
  advance(now, horizon) {
    const beatHorizon = this.following ? Math.min(horizon, now + FOLLOW_LOOKAHEAD) : horizon;
    const steps = [];
    for (;;) {
      let time;
      if (this.step % 2 === 0) {
        if (this.beat >= this.gate) break;
        // Recover after timers were throttled instead of rushing through missed beats.
        if (this.nextBeatTime < now - 0.2) this.nextBeatTime = now + 0.03;
        time = Math.max(this.nextBeatTime, this.lastStepTime + MIN_GAP);
        if (time >= beatHorizon) break;
        this.lastBeatTime = time; this.beat++; this.nextBeatTime = time + this.period;
      } else {
        // The off-beat sits halfway to the (possibly re-timed) next beat.
        time = Math.max((this.lastBeatTime + this.nextBeatTime) / 2, this.lastStepTime + MIN_GAP / 2, now);
        if (time >= horizon) break;
      }
      steps.push({ step: this.step, time });
      this.lastStepTime = time;
      this.step = (this.step + 1) % this.length;
    }
    return steps;
  }

  /**
   * A conductor's beat at audio time `time`. It is matched to whichever music beat is nearer:
   * the upcoming one moves onto the gesture, or, when the music already played this beat,
   * the next one is re-timed from the gesture. Returns the matched beat index.
   */
  conduct(time, now) {
    const upcoming = this.beat;
    let matched; let target;
    if (time - this.lastBeatTime >= this.nextBeatTime - time) {
      matched = upcoming;
      target = this.nextBeatTime + (time - this.nextBeatTime) * SNAP;
    } else {
      matched = upcoming - 1;
      target = this.nextBeatTime + (time + this.period - this.nextBeatTime) * SNAP;
    }
    this.nextBeatTime = Math.max(target, now + 0.01, this.lastStepTime + MIN_GAP);
    this.gate = matched + 2;
    this.lastConductTime = time;
    return matched;
  }

  /**
   * A subdivision at audio time `time`: the conductor shows the half-beat, usually while
   * slowing down. The next beat is placed as far after it as it came after the last gesture.
   */
  subdivide(time, now) {
    const half = time - this.lastConductTime;
    if (!this.following || !(half > 0.1 && half < this.period)) return false;
    this.nextBeatTime = Math.max(time + half, now + 0.01, this.lastStepTime + MIN_GAP);
    return true;
  }

  /** Fermata or cutoff: no further beat plays until the next gesture. */
  hold() { if (this.following) this.gate = Math.min(this.gate, this.beat); }

  /** True once the music has played every beat it was given and is waiting for a gesture. */
  waiting(now) {
    return this.beat >= this.gate && now > this.nextBeatTime + Math.min(0.25, this.period * 0.4);
  }
}
