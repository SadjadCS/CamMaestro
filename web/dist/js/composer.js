import { clamp } from './gestures.js';

/** D4: the home note of the live piece. */
const TONIC = 62;
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };
/** The melody's range in scale steps above the tonic: D4 up to D6. */
const LOWEST = 0;
const HIGHEST = 14;
const BEATS = 4;
export const PHRASE_BARS = 8;

/** Functional harmony: where each chord (a scale degree, 0 = home) tends to go next, with weights. */
const NEXT_CHORD = {
  0: [[3, 3], [4, 2.5], [5, 2], [1, 1.5], [2, 0.5]],
  1: [[4, 4], [3, 1]],
  2: [[5, 3], [3, 2]],
  3: [[4, 3], [0, 2], [1, 1.5]],
  4: [[0, 4], [5, 2]],
  5: [[3, 3], [1, 2], [4, 1.5]],
};
/** A cadence bar: two long notes that settle on the harmony. */
const CADENCE = [{ type: 'land' }, { type: 'hold' }, { type: 'land' }, { type: 'hold' }];
const ARPEGGIO = [0, 1, 2, 1, 0, 2, 1, 2];
const LEAD_VELOCITY = { violins: 0.82, flutes: 0.6, clarinets: 0.72, cellos: 0.85, brass: 0.6 };
/** Puts the tune in a comfortable register for whichever section plays it. */
const voiced = (section, pitch) => section === 'flutes' ? pitch + (pitch < 74 ? 12 : 0) : section === 'cellos' || section === 'brass' ? pitch - 12 : pitch;

/** Small seeded generator so a composition can be replayed exactly in tests. */
export function seededRandom(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Composes music on the spot, half a beat at a time, in place of a written score.
 *
 * Each eight-bar phrase follows functional harmony, pauses on the dominant halfway and comes
 * home at the end. The melody is built from short motifs that repeat and develop while being
 * steered by the conductor's `contour` (0 = low, 1 = high; null lets it wander). `energy`
 * (the current dynamics) decides how full the texture is, `lead` hands the tune to a section,
 * and `minor` darkens the key from the next bar.
 */
export class Composer {
  constructor(random = Math.random) {
    this.random = random; this.contour = null; this.wantMinor = false; this.direct = false;
    this.reset();
  }
  reset() {
    this.minor = this.wantMinor; this.bar = -1; this.chord = 0; this.degree = 7; this.drift = 7; this.cell = null; this.touched = null;
  }
  /** `direct` makes the tune go where the hand is at once, instead of drifting toward it. */
  set({ contour, minor, direct } = {}) {
    if (direct !== undefined) this.direct = !!direct;
    if (contour !== undefined) this.contour = contour === null ? null : clamp(contour, 0, 1);
    if (minor !== undefined) this.wantMinor = !!minor;
  }
  /** The key currently sounding. */
  get key() { return `D ${this.minor ? 'minor' : 'major'}`; }

  /** Events for one half-beat step, in the same shape as a written score's. */
  events(step, { energy = 0.65, lead = null } = {}) {
    const half = step % (BEATS * 2);
    const beat = Math.floor(half / 2);
    const bar = Math.floor(step / (BEATS * 2)) % PHRASE_BARS;
    if (half === 0 || bar !== this.bar) this.startBar(bar, energy);
    const events = [];
    const add = (section, note, duration, velocity) => events.push({ section, note, duration, velocity });
    const melodist = lead && lead !== 'timpani' ? lead : 'violins';
    const [root, third, fifth] = [0, 2, 4].map(offset => TONIC - 12 + this.semitone(this.chord + offset));
    const bass = root - 12;

    // Melody: one motif slot per beat, plus passing notes on the off-beat when the music is energetic.
    if (half % 2 === 0) {
      const slot = this.cell[beat];
      if (slot.type !== 'hold' && slot.type !== 'rest') {
        let length = 1;
        while (beat + length < BEATS && this.cell[beat + length].type === 'hold') length++;
        const pitch = this.melodyNote(slot);
        add(melodist, voiced(melodist, pitch), length * 0.92, LEAD_VELOCITY[melodist]);
        if (melodist !== 'flutes' && energy >= 0.6) add('flutes', voiced('flutes', pitch), length * 0.88, 0.32);
      }
    } else if (energy >= 0.68 && beat + 1 < BEATS && !['hold', 'rest'].includes(this.cell[beat + 1].type) && this.random() < 0.4) {
      const toward = Math.sign(this.target() - this.degree) || (this.random() < 0.5 ? -1 : 1);
      add(melodist, voiced(melodist, this.pitchOf(clamp(this.degree + toward, LOWEST, HIGHEST))), 0.42, LEAD_VELOCITY[melodist] * 0.7);
    }

    // Bass line: whole notes when quiet, a walking line when loud.
    if (melodist !== 'cellos' && half % 2 === 0) {
      if (energy < 0.4) { if (beat === 0) add('cellos', bass, 3.7, 0.62); }
      else if (energy < 0.75) { if (beat % 2 === 0) add('cellos', beat === 0 ? bass : fifth - 12, 1.85, 0.72); }
      else add('cellos', [bass, fifth - 12, bass + 12, fifth - 12][beat], 0.9, 0.76);
    }
    // Clarinets: a held chord when quiet, a flowing arpeggio otherwise.
    if (melodist !== 'clarinets') {
      if (energy < 0.4) { if (half === 0) { add('clarinets', third + 12, 3.7, 0.2); add('clarinets', fifth + 12, 3.7, 0.18); } }
      else add('clarinets', [root, third, fifth][ARPEGGIO[half]] + 12, 0.42, half % 2 ? 0.2 : 0.28);
    }
    // When another section has the tune, the violins hold the harmony underneath it.
    if (melodist !== 'violins' && half === 0) { add('violins', third + 12, 3.7, 0.3); add('violins', fifth + 12, 3.7, 0.26); }
    // Brass join as the music grows, and punctuate the half-bar when it is loud.
    if (melodist !== 'brass') {
      if (energy >= 0.45 && half === 0) for (const note of [root, third, fifth]) add('brass', note + 12, 3.4, 0.16);
      if (energy >= 0.8 && half === 4) for (const note of [root, third, fifth]) add('brass', note + 12, 0.5, 0.13);
    }
    // Timpani mark the bars, push into each new phrase, or drive every beat when cued.
    if (lead === 'timpani') {
      if (half % 2 === 0) add('timpani', beat % 2 ? fifth - 12 : bass, 0.7, 0.5);
      else if (energy >= 0.7) add('timpani', bass, 0.4, 0.28);
    } else if (energy >= 0.5) {
      if (half === 0) add('timpani', bass, 0.85, bar % 4 === 0 ? 0.5 : 0.28);
      if (half === 4 && energy >= 0.8) add('timpani', fifth - 12, 0.6, 0.2);
      if (half === 6 && bar === PHRASE_BARS - 1) add('timpani', fifth - 12, 0.6, 0.32);
    }
    return events;
  }

  startBar(bar, energy) {
    this.bar = bar;
    this.minor = this.wantMinor;
    this.chord = this.nextChord(bar);
    // Motifs are stated at the start of each half-phrase, repeated with small variations, then cadence.
    if (bar % 4 === 3) this.cell = CADENCE;
    else if (bar % 4 === 0 || !this.cell || this.cell === CADENCE) this.cell = this.newCell(energy);
    else if (this.random() < 0.3) {
      this.cell = [...this.cell];
      this.cell[1 + Math.floor(this.random() * (BEATS - 1))] = this.newCell(energy)[1 + Math.floor(this.random() * (BEATS - 1))];
    }
    // Without a guiding hand, the tune wanders slowly around the middle of its range.
    this.drift = clamp(this.drift + (this.random() - 0.5) * 3 + (7 - this.drift) * 0.2, 3, 11);
  }

  nextChord(bar) {
    let degree;
    if (bar === 0) degree = 0;
    else if (bar === 3 || bar === PHRASE_BARS - 1) degree = 4;
    else if (bar === PHRASE_BARS - 2) degree = this.random() < 0.5 ? 1 : 3;
    else degree = this.pick(NEXT_CHORD[this.chord]);
    // ii is diminished in a minor key; iv does the same job.
    return this.minor && degree === 1 ? 3 : degree;
  }

  newCell(energy) {
    const cell = [{ type: 'land' }];
    for (let beat = 1; beat < BEATS; beat++) {
      const type = this.pick([['step', 4], ['leap', 1.2], ['repeat', 0.6], ['land', 1.5], ['hold', energy < 0.4 ? 4 : energy < 0.7 ? 1.5 : 0.5], ['rest', beat === BEATS - 1 ? 0.6 : 0.15]]);
      cell.push({ type, dir: this.random() < 0.5 ? -1 : 1 });
    }
    return cell;
  }

  /**
   * Easy style: when the hand has moved to a new note, returns that note to be played at once
   * (and the tune carries on from there); otherwise null. `lead` is the section holding the tune.
   */
  touch(lead = null) {
    if (!this.direct || this.contour === null) return null;
    const degree = Math.round(this.target());
    if (this.touched === null) { this.touched = degree; return null; }
    if (degree === this.touched) return null;
    this.touched = degree;
    if (degree === this.degree) return null;
    this.degree = degree;
    const section = lead && lead !== 'timpani' ? lead : 'violins';
    return { section, note: voiced(section, this.pitchOf(degree)), duration: 0.7, velocity: LEAD_VELOCITY[section] * 0.8 };
  }

  /** Moves the melody for one motif slot and returns its pitch. */
  melodyNote(slot) {
    const target = this.target();
    if (slot.type === 'land') {
      // Strong beats settle on a chord tone, leaning toward where the conductor is pointing the tune.
      const bias = clamp((target - this.degree) * 0.6, -4, 4);
      const tones = [0, 2, 4].map(offset => (this.chord + offset) % 7);
      let best = this.degree; let bestScore = Infinity;
      for (let degree = LOWEST; degree <= HIGHEST; degree++) {
        if (!tones.includes(degree % 7)) continue;
        // Re-striking the same note is discouraged so the line keeps moving.
        const aim = this.direct && this.contour !== null ? target : this.degree + bias;
        const score = Math.abs(degree - aim) + this.random() * 0.8 + (degree === this.degree ? 1.2 : 0);
        if (score < bestScore) { best = degree; bestScore = score; }
      }
      this.degree = best;
    } else if (slot.type === 'step' || slot.type === 'leap') {
      const near = this.direct && this.contour !== null ? 1 : 3;
      const direction = Math.abs(target - this.degree) >= near ? Math.sign(target - this.degree) : slot.dir;
      this.degree = clamp(this.degree + direction * (slot.type === 'step' ? 1 : 2), LOWEST, HIGHEST);
    }
    return this.pitchOf(this.degree);
  }

  /** Where the tune is heading, in scale steps. It stays inside the range so the melody can still move around it. */
  target() { return this.contour === null ? this.drift : LOWEST + 2 + this.contour * (HIGHEST - LOWEST - 5); }

  /** Semitones above the tonic for a scale degree; a minor key raises its leading tone over the dominant. */
  semitone(degree) {
    const scale = this.minor ? SCALES.minor : SCALES.major;
    const step = ((degree % 7) + 7) % 7;
    const leadingTone = this.minor && this.chord === 4 && step === 6 ? 1 : 0;
    return scale[step] + 12 * Math.floor(degree / 7) + leadingTone;
  }
  pitchOf(degree) { return TONIC + this.semitone(degree); }

  pick(options) {
    let roll = this.random() * options.reduce((sum, [, weight]) => sum + weight, 0);
    for (const [value, weight] of options) { roll -= weight; if (roll < 0) return value; }
    return options.at(-1)[0];
  }
}
