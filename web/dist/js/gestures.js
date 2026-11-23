export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
/** Smoothing weight for a step of `dt` ms with time constant `tau` ms, so response is the same at any frame rate. */
const ease = (dt, tau) => 1 - Math.exp(-dt / tau);

/** One beat per deliberate downstroke; jitter and pauses cannot create a tempo spike. */
export class BeatDetector {
  constructor() { this.reset(); }
  reset() {
    this.previous = null;
    this.lastTime = null;
    this.top = 1;
    this.bottom = 0;
    this.armed = false;
    this.lastBeat = null;
    this.intervals = [];
    this.averageSize = null;
    this.period = null; this.lastStroke = null; this.lastWasSub = false;
    this.liftTime = null; this.lifting = false;
    this.previousX = null; this.path = 0; this.peak = 0; this.cycleStart = null;
  }
  /**
   * Feed one vertical position (0 = top, 1 = bottom), and optionally the horizontal one.
   * Returns a beat on each downstroke: `bpm` once two beats give an interval (the very first
   * beat takes it from the preparatory lift), `size` is the stroke's height, `accent` compares
   * that size with recent strokes (above 1 for a bigger-than-usual beat), and `articulation`
   * says how the hand travelled since the last beat (0 = sharp flicks with stops, 1 = flowing).
   * A small extra stroke halfway through a slow beat is returned as `{ sub: true }` instead:
   * the conductor is subdividing, not giving a new beat.
   */
  update(y, now, x = null) {
    if (!Number.isFinite(y) || !Number.isFinite(now)) return null;
    if (this.lastTime === null || now - this.lastTime > 700) {
      this.previous = y; this.top = y; this.bottom = y; this.lastTime = now;
      this.previousX = x; this.path = 0; this.peak = 0; this.cycleStart = null; this.liftTime = null; this.lifting = false;
      // A newly visible open hand can give a first downbeat without a preparatory lift.
      this.armed = true;
      if (this.lastBeat !== null && now - this.lastBeat > 2000) { this.intervals = []; this.lastBeat = null; this.period = null; this.lastWasSub = false; }
      return null;
    }
    const dt = Math.max(0.004, (now - this.lastTime) / 1000);
    const smooth = this.previous + (y - this.previous) * ease(dt * 1000, 18);
    const velocity = (smooth - this.previous) / dt;
    // How the hand travels between beats: its average speed against its peak speed.
    let speed = Math.abs(velocity);
    if (x !== null && Number.isFinite(x)) {
      const smoothX = this.previousX === null ? x : this.previousX + (x - this.previousX) * ease(dt * 1000, 18);
      if (this.previousX !== null) speed = Math.hypot(velocity, (smoothX - this.previousX) / dt);
      this.previousX = smoothX;
    }
    this.path += speed * dt; this.peak = Math.max(this.peak, speed);
    this.lastTime = now;
    this.previous = smooth;
    this.bottom = Math.max(this.bottom, smooth);
    if (this.bottom - smooth > 0.03 && velocity < -0.1) {
      if (!this.lifting) { this.lifting = true; this.liftTime = now; }
      this.armed = true; this.top = smooth;
    }
    if (this.armed) this.top = Math.min(this.top, smooth);
    // A stroke counts once it has dropped 4% of the view at speed: early enough to feel instant, big enough to ignore tremor.
    if (!this.armed || smooth - this.top < 0.04 || velocity < 0.18 || (this.lastStroke !== null && now - this.lastStroke < 280)) return null;
    // The lift before this stroke (from the last low point to the top) is the gesture's size.
    const size = this.bottom - this.top;
    const liftTime = this.lifting ? this.liftTime : null;
    const cycle = this.cycleStart === null ? 0 : (now - this.cycleStart) / 1000;
    const flow = cycle > 0.2 && this.peak > 0 ? this.path / cycle / this.peak : null;
    this.armed = false; this.lifting = false;
    this.bottom = smooth;
    this.path = 0; this.peak = 0; this.cycleStart = now;
    let sinceBeat = this.lastBeat === null ? null : now - this.lastBeat;
    const sinceStroke = this.lastStroke === null ? null : now - this.lastStroke;
    this.lastStroke = now;
    // Subdividing: only in really slow music (under about 70 BPM), a much smaller stroke that arrives
    // well before the next beat is due. Anywhere faster, a quick small stroke means "speed up".
    // (A small stroke is recognised later in its fall than a big one, hence the wide window.)
    if (sinceBeat !== null && this.period >= 850 && !this.lastWasSub && this.averageSize
      && sinceBeat > this.period * 0.3 && sinceBeat < this.period * 0.8 && size < this.averageSize * 0.6) {
      this.lastWasSub = true;
      return { sub: true, time: now, size };
    }
    // A second quick, small stroke straight after a "subdivision" shows the conductor has in fact sped up:
    // take the new, shorter gap as the beat from here on.
    // (After a true subdivision the next stroke is a full-size beat again.)
    if (this.lastWasSub && sinceStroke < this.period * 0.7 && size < this.averageSize * 0.6) { sinceBeat = sinceStroke; this.intervals = []; }
    this.lastWasSub = false;
    let bpm = null;
    // The preparatory beat: the lift before the first downbeat lasts one beat, and so sets the tempo.
    // A stroke is recognised early in its fall, about half a beat after the lift was noticed.
    if (this.lastBeat === null && liftTime !== null && size >= 0.06) {
      const preparation = (now - liftTime) * 1.9;
      if (preparation >= 300 && preparation <= 1500) bpm = clamp(Math.round(60000 / preparation), 40, 200);
    }
    if (this.lastBeat !== null) {
      const interval = sinceBeat;
      if (interval >= 300 && interval <= 1500) {
        // A median of three follows a deliberate tempo change within two beats yet ignores one stray beat.
        this.intervals.push(interval);
        if (this.intervals.length > 3) this.intervals.shift();
        const sorted = [...this.intervals].sort((a, b) => a - b);
        const median = sorted.length % 2 ? sorted[Math.floor(sorted.length / 2)] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
        // One beat at a clearly new speed already moves the tempo halfway; the second confirms it.
        const changed = this.intervals.length > 1 && Math.abs(interval - median) > median * 0.12;
        this.period = changed ? (median + interval) / 2 : median;
        bpm = clamp(Math.round(60000 / this.period), 40, 200);
      } else { this.intervals = []; this.period = null; }
    }
    const articulation = sinceBeat !== null && sinceBeat <= 1500 && flow !== null ? clamp((flow - 0.35) / 0.27, 0, 1) : null;
    const accent = this.averageSize ? clamp((size / this.averageSize) ** 0.6, 0.75, 1.35) : 1;
    this.averageSize = this.averageSize === null ? size : this.averageSize * 0.7 + size * 0.3;
    this.lastBeat = now;
    return { bpm, time: now, size, accent, articulation };
  }
}

const distanceBetween = points => (a, b) => Math.hypot(points[a].x - points[b].x, points[a].y - points[b].y, (points[a].z || 0) - (points[b].z || 0));
const FINGERS = { index: [8, 6, 5], middle: [12, 10, 9], ring: [16, 14, 13], pinky: [20, 18, 17] };

/** Which fingers are curled into the palm, or null when the hand is too small to judge. */
function foldedFingers(points) {
  if (!points || points.length < 21) return null;
  const distance = distanceBetween(points);
  const palm = distance(0, 9);
  if (palm < 0.015) return null;
  const folded = {};
  for (const [name, [tip, , knuckle]] of Object.entries(FINGERS)) folded[name] = distance(tip, 0) < distance(knuckle, 0) * 1.18 && distance(tip, knuckle) < palm * 0.9;
  return folded;
}

export function isClosedFist(points) {
  const folded = foldedFingers(points);
  // The index finger must be curled too, so a pointing hand is never read as a fist.
  return !!folded && folded.index && [folded.middle, folded.ring, folded.pinky].filter(Boolean).length >= 2;
}

/** Index finger extended while at least two of the other fingers are curled. */
export function isPointing(points) {
  const folded = foldedFingers(points);
  if (!folded || folded.index) return false;
  const distance = distanceBetween(points);
  const [tip, joint, knuckle] = FINGERS.index;
  const extended = distance(tip, 0) > distance(joint, 0) * 1.08 && distance(tip, knuckle) > distance(0, 9) * 0.7;
  return extended && [folded.middle, folded.ring, folded.pinky].filter(Boolean).length >= 2;
}

/** Thumb and index fingertips touching while the other fingers stay open: "smaller, softer". */
export function isPinching(points) {
  const folded = foldedFingers(points);
  if (!folded) return false;
  const distance = distanceBetween(points);
  return distance(4, 8) < distance(0, 9) * 0.32 && [folded.middle, folded.ring, folded.pinky].filter(Boolean).length <= 1;
}

/** Splits detected hands into the beating (right) hand and the expressive (left) hand. */
function assignHands(hands) {
  if (hands.length === 1) return [hands[0], null];
  const [a, b] = hands;
  // Frames are mirrored before inference, so the model's labels match the conductor's own hands.
  if (a.label !== b.label && (a.label === 'Right' || b.label === 'Right')) return a.label === 'Right' ? [a, b] : [b, a];
  // Ambiguous labels: in the mirrored view the right hand appears further right.
  return a.points[0].x >= b.points[0].x ? [a, b] : [b, a];
}

/** Centre of the palm, for drawing the hand on stage. */
const palm = hand => ({ x: (hand.points[0].x + hand.points[9].x) / 2, y: (hand.points[0].y + hand.points[9].y) / 2 });

/** Maps a stroke's height to a dynamic level: small beats are soft, big beats are loud. */
export const dynamicsForBeatSize = size => clamp(0.15 + (size - 0.05) / 0.27 * 0.85, 0.15, 1);

export class ConductorGestures {
  /**
   * `leftRole` is what an open left hand's height does: 'volume' for a written piece, or 'melody'
   * for live music, where it steers the tune up and down and the beat size sets the volume.
   *
   * Besides the beat, each frame reports `articulation` (0 staccato to 1 legato, from how the
   * right hand moves), `fermata` (the right hand held up, open and still just after a beat),
   * `point` (left index finger: cue) and `pinch` (left thumb and index together: hush).
   */
  constructor() { this.beats = new BeatDetector(); this.leftRole = 'volume'; this.reset(); }
  reset() {
    this.beats.reset(); this.lastSeen = null; this.closedSince = null;
    this.pauseIssued = false; this.missingIssued = false; this.tempoHand = null; this.expression = 0.65; this.point = null; this.pinch = null; this.contour = 0.5; this.lastFrame = null;
    this.articulation = 0.6; this.rightPalm = null; this.stillSince = null;
  }
  process(result, now) {
    const hands = (result.landmarks || []).map((points, i) => ({ points, label: result.handedness?.[i]?.[0]?.categoryName || 'Unknown' }));
    const dt = this.lastFrame === null ? 33 : clamp(now - this.lastFrame, 1, 200); this.lastFrame = now;
    if (!hands.length) {
      this.closedSince = null; this.point = null; this.pinch = null; this.rightPalm = null; this.stillSince = null;
      if (this.lastSeen !== null && now - this.lastSeen > 1200 && !this.missingIssued) {
        this.missingIssued = true; this.beats.reset(); return { hands: 0, pause: 'missing' };
      }
      return { hands: 0 };
    }
    this.lastSeen = now; this.missingIssued = false;
    const [right, left] = assignHands(hands);
    if (this.tempoHand !== right.label) { this.beats.reset(); this.tempoHand = right.label; this.rightPalm = null; this.stillSince = null; }

    // Left hand: point to cue a section; otherwise its height shapes the volume or the melody.
    const pointing = !!left && isPointing(left.points);
    const leftFist = !!left && !pointing && isClosedFist(left.points);
    const pinching = !!left && !pointing && !leftFist && isPinching(left.points);
    const shapesMelody = this.leftRole === 'melody';
    const track = (key, target) => {
      if (this[key]) { const k = ease(dt, 35); this[key].x += (target.x - this[key].x) * k; this[key].y += (target.y - this[key].y) * k; }
      else this[key] = { x: target.x, y: target.y };
    };
    if (pointing) { this.pinch = null; track('point', left.points[8]); }
    else if (pinching) { this.point = null; track('pinch', { x: (left.points[4].x + left.points[8].x) / 2, y: (left.points[4].y + left.points[8].y) / 2 }); }
    else {
      this.point = null; this.pinch = null;
      if (left) {
        const height = (left.points[0].y + left.points[9].y) / 2;
        if (shapesMelody) this.contour += (clamp((0.85 - height) / 0.65, 0, 1) - this.contour) * ease(dt, 40);
        else this.expression += (clamp(1.15 - height * 1.12, 0.15, 1) - this.expression) * ease(dt, 55);
      }
    }
    const point = this.point ? { ...this.point } : null;
    const pinch = this.pinch ? { ...this.pinch } : null;
    const contour = shapesMelody && left && !pointing && !pinching ? this.contour : null;
    const shared = { hands: hands.length, point, pinch, contour, leftFist };

    const fist = isClosedFist(right.points);
    if (fist) {
      this.closedSince ??= now;
      this.beats.reset();
      this.rightPalm = null; this.stillSince = null;
      if (now - this.closedSince > 300 && !this.pauseIssued) { this.pauseIssued = true; return { ...shared, fist: true, pause: 'fist', dynamics: this.expression }; }
      return { ...shared, fist: true, dynamics: this.expression };
    }
    this.closedSince = null; this.pauseIssued = false;
    const position = palm(right);
    const beat = this.beats.update(position.y, now, position.x);
    // The size of each beat sets the dynamics whenever the left hand is not doing so.
    if (beat && !beat.sub && (!left || shapesMelody)) this.expression += (dynamicsForBeatSize(beat.size) - this.expression) * 0.65;
    if (beat?.articulation != null) this.articulation += (beat.articulation - this.articulation) * 0.5;

    // Fermata: just after a beat, the right hand stops and stays up, open and still.
    let speed = 0;
    if (this.rightPalm) {
      const k = ease(dt, 40);
      const x = this.rightPalm.x + (position.x - this.rightPalm.x) * k; const y = this.rightPalm.y + (position.y - this.rightPalm.y) * k;
      speed = Math.hypot(x - this.rightPalm.x, y - this.rightPalm.y) / (dt / 1000);
      this.rightPalm = { x, y };
    } else this.rightPalm = { ...position };
    if (speed < 0.12 && !beat) this.stillSince ??= now; else this.stillSince = null;
    const lastStroke = this.beats.lastStroke;
    const fermata = this.stillSince !== null && now - this.stillSince >= 320 && position.y < 0.6
      && lastStroke !== null && this.stillSince - lastStroke < 1200;
    return { ...shared, fist: false, beat, dynamics: this.expression, articulation: this.articulation, fermata, right: position, left: left ? palm(left) : null };
  }
}

/**
 * The easy way to play: nothing has to be timed or shaped precisely. Hands only need to move.
 * `height` (0 low to 1 high) follows the right hand, or the only hand in view, and steers the
 * tune; `dynamics` grows with how much the hands are moving and sinks back when they rest.
 */
export class FlowGestures {
  constructor() { this.reset(); }
  reset() { this.positions = {}; this.energy = 0; this.height = 0.5; this.lastMove = null; this.lastSeen = null; this.missingIssued = false; }
  /** Feed the current position of each moving thing (hands, or a pointer), keyed by name. Returns the dynamics. */
  move(points, now) {
    const dt = this.lastMove === null ? 33 : clamp(now - this.lastMove, 1, 250); this.lastMove = now;
    let speed = 0;
    for (const id of Object.keys(this.positions)) if (!(id in points)) delete this.positions[id];
    for (const [id, point] of Object.entries(points)) {
      const last = this.positions[id];
      if (!last) { this.positions[id] = { x: point.x, y: point.y }; continue; }
      const k = ease(dt, 25);
      const x = last.x + (point.x - last.x) * k; const y = last.y + (point.y - last.y) * k;
      speed += Math.hypot(x - last.x, y - last.y) / (dt / 1000);
      this.positions[id] = { x, y };
    }
    // Gentle swaying is soft, lively waving is full; the music swells quickly and settles slowly.
    const target = clamp((speed - 0.03) / 0.45, 0, 1);
    this.energy += (target - this.energy) * ease(dt, target > this.energy ? 130 : 900);
    return this.dynamics;
  }
  /** Never below a clearly audible mezzo-piano: resting hands play softly, not silently. */
  get dynamics() { return clamp(0.48 + 0.52 * this.energy ** 0.75, 0.15, 1); }
  /** Follow a height directly (0 = top of the view, 1 = bottom). */
  lift(y, dt = 33) { this.height += (clamp((0.85 - y) / 0.65, 0, 1) - this.height) * ease(dt, 40); return this.height; }
  process(result, now) {
    const hands = (result.landmarks || []).map((points, i) => ({ points, label: result.handedness?.[i]?.[0]?.categoryName || 'Unknown' }));
    const dt = this.lastMove === null ? 33 : clamp(now - this.lastMove, 1, 250);
    if (!hands.length) {
      this.move({}, now);
      if (this.lastSeen !== null && now - this.lastSeen > 1200 && !this.missingIssued) { this.missingIssued = true; return { hands: 0, pause: 'missing', dynamics: this.dynamics }; }
      return { hands: 0, dynamics: this.dynamics };
    }
    this.lastSeen = now; this.missingIssued = false;
    const [right, left] = assignHands(hands);
    const positions = { right: palm(right), ...(left ? { left: palm(left) } : {}) };
    this.move(positions, now);
    return { hands: hands.length, height: this.lift(positions.right.y, dt), dynamics: this.dynamics, right: positions.right, left: positions.left || null };
  }
}
