import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Composer, PHRASE_BARS, seededRandom } from '../dist/js/composer.js';
import { ConductorGestures } from '../dist/js/gestures.js';
import { SECTIONS } from '../dist/js/scores.js';

const STEPS_PER_BAR = 8;
const STEPS_PER_PHRASE = PHRASE_BARS * STEPS_PER_BAR;
/** Plays `phrases` phrases and returns every step's events. */
function compose(composer, { phrases = 1, energy = 0.65, lead = null, from = 0 } = {}) {
  const steps = [];
  for (let step = from; step < from + phrases * STEPS_PER_PHRASE; step++) steps.push({ step, events: composer.events(step % STEPS_PER_PHRASE, { energy, lead }) });
  return steps;
}
const melodyOf = (steps, section = 'violins') => steps.flatMap(({ events }) => events.filter(e => e.section === section && e.velocity >= 0.5));

test('every composed event is playable, whatever the conductor does', () => {
  const sections = new Set(SECTIONS.map(s => s.id));
  for (const lead of [null, ...sections]) for (const energy of [0.15, 0.5, 0.9]) for (const contour of [null, 0, 1]) for (const minor of [false, true]) {
    const composer = new Composer(seededRandom(7)); composer.set({ contour, minor });
    for (const { events } of compose(composer, { phrases: 2, energy, lead })) for (const event of events) {
      assert.ok(sections.has(event.section));
      assert.ok(Number.isInteger(event.note) && event.note >= 21 && event.note <= 108, `note ${event.note}`);
      assert.ok(event.duration > 0 && event.velocity > 0 && event.velocity <= 1);
    }
  }
});

test('the same seed composes the same music', () => {
  const a = compose(new Composer(seededRandom(3)), { phrases: 2 });
  const b = compose(new Composer(seededRandom(3)), { phrases: 2 });
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, compose(new Composer(seededRandom(4)), { phrases: 2 }));
});

test('phrases start at home, pause on the dominant halfway, and cadence at the end', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const composer = new Composer(seededRandom(seed)); const chords = [];
    for (let bar = 0; bar < PHRASE_BARS * 3; bar++) { composer.events((bar % PHRASE_BARS) * STEPS_PER_BAR); chords.push(composer.chord); }
    for (let phrase = 0; phrase < 3; phrase++) {
      const [first, , , middle, , , , last] = chords.slice(phrase * PHRASE_BARS, (phrase + 1) * PHRASE_BARS);
      assert.deepEqual([first, middle, last], [0, 4, 4], `seed ${seed}: ${chords.join(' ')}`);
    }
  }
});

test('raising the left hand makes the tune climb', () => {
  const average = contour => {
    const composer = new Composer(seededRandom(11)); composer.set({ contour });
    const notes = melodyOf(compose(composer, { phrases: 3 })).map(e => e.note);
    return notes.reduce((sum, n) => sum + n, 0) / notes.length;
  };
  const low = average(0); const high = average(1);
  assert.ok(high - low > 10, `low ${low.toFixed(1)}, high ${high.toFixed(1)}`);
});

test('louder conducting fills out the orchestra', () => {
  const quiet = compose(new Composer(seededRandom(5)), { phrases: 2, energy: 0.2 }).flatMap(s => s.events);
  const loud = compose(new Composer(seededRandom(5)), { phrases: 2, energy: 0.95 }).flatMap(s => s.events);
  assert.equal(quiet.filter(e => e.section === 'brass' || e.section === 'timpani').length, 0);
  assert.ok(loud.filter(e => e.section === 'brass').length > 0 && loud.filter(e => e.section === 'timpani').length > 0);
  assert.ok(loud.length > quiet.length * 2, `quiet ${quiet.length}, loud ${loud.length}`);
});

test('a cued section takes the tune and the violins accompany it', () => {
  const steps = compose(new Composer(seededRandom(9)), { phrases: 1, lead: 'cellos' });
  const tune = melodyOf(steps, 'cellos');
  assert.ok(tune.length > 12, `cellos played ${tune.length} tune notes`);
  assert.ok(steps.flatMap(s => s.events).filter(e => e.section === 'violins').every(e => e.duration > 3), 'violins should only hold the harmony');
});

test('a minor key takes effect from the next bar', () => {
  const composer = new Composer(seededRandom(2));
  const pitchClasses = steps => new Set(steps.flatMap(s => s.events).map(e => e.note % 12));
  const major = pitchClasses(compose(composer, { phrases: 1 }));
  assert.ok(major.has(6), 'D major includes F sharp');
  composer.events(0); composer.set({ minor: true });
  assert.equal(composer.key, 'D major', 'the current bar finishes in major');
  const minor = pitchClasses(compose(composer, { phrases: 2, from: STEPS_PER_BAR }));
  assert.equal(composer.key, 'D minor');
  assert.ok(!minor.has(6) && !minor.has(11), `D minor has no F sharp or B natural: ${[...minor]}`);
  assert.ok(minor.has(5) && minor.has(1), 'F natural, and C sharp in the dominant chord');
});

const hand = ({ x = 0.5, y = 0.5, fist = false } = {}) => {
  const points = Array.from({ length: 21 }, () => ({ x, y, z: 0 }));
  points[0] = { x, y: y + 0.1, z: 0 };
  [[5, -0.06], [9, -0.02], [13, 0.02], [17, 0.06]].forEach(([index, dx]) => {
    points[index] = { x: x + dx, y: y - 0.01, z: 0 };
    points[index + 1] = { x: x + dx, y: y - 0.06, z: 0 };
    points[index + 2] = { x: x + dx, y: y - 0.12, z: 0 };
    points[index + 3] = { x: x + dx, y: fist ? y + 0.05 : y - 0.18, z: 0 };
  });
  return points;
};
const frame = (right, left) => ({ landmarks: [right, left], handedness: [[{ categoryName: 'Right' }], [{ categoryName: 'Left' }]] });

test('for live music the left hand steers the melody, a left fist asks for minor, and beat size sets the volume', () => {
  const gestures = new ConductorGestures(); gestures.leftRole = 'melody'; let state;
  for (let t = 0; t < 1000; t += 50) state = gestures.process(frame(hand({ x: 0.7 }), hand({ x: 0.3, y: 0.15 })), t);
  assert.ok(state.contour > 0.9, `raised hand gave ${state.contour}`);
  assert.equal(state.dynamics, 0.65, 'height no longer changes the volume');
  assert.equal(state.leftFist, false);
  for (let t = 1000; t < 2000; t += 50) state = gestures.process(frame(hand({ x: 0.7 }), hand({ x: 0.3, y: 0.75, fist: true })), t);
  assert.ok(state.contour < 0.25, `lowered fist gave ${state.contour}`);
  assert.equal(state.leftFist, true);
  const period = 667;
  for (let t = 2000; t < 2000 + period * 6; t += 50) state = gestures.process(frame(hand({ x: 0.7, y: 0.45 + 0.15 * Math.cos((t - 2000) / period * Math.PI * 2) }), hand({ x: 0.3 })), t);
  assert.ok(state.dynamics > 0.7, `big beats gave ${state.dynamics}`);
});

test('easy style: moving more plays louder, resting settles, and height steers the tune', async () => {
  const { FlowGestures } = await import('../dist/js/gestures.js');
  const flow = new FlowGestures(); let state;
  const wave = (amplitude, from, to, y = 0.5) => { for (let t = from; t < to; t += 16) state = flow.process(frame(hand({ x: 0.7, y: y + amplitude * Math.sin(t / 1000 * Math.PI * 2) }), hand({ x: 0.3 })), t); return state; };
  const gentle = wave(0.03, 0, 3000).dynamics;
  const lively = wave(0.2, 3000, 6000).dynamics;
  const resting = wave(0, 6000, 11000).dynamics;
  assert.ok(gentle < 0.75, `gentle ${gentle}`);
  assert.ok(lively > 0.8, `lively ${lively}`);
  assert.ok(resting >= 0.45 && resting < 0.55, `resting ${resting}`);
  assert.ok(wave(0, 11000, 12000, 0.15).height > 0.9 && wave(0, 12000, 13000, 0.8).height < 0.15);
  assert.ok(lively > gentle + 0.2 && gentle > resting + 0.05);
  // With no hands for a while it asks for a pause, once.
  const pauses = []; for (let t = 13000; t < 16000; t += 50) pauses.push(flow.process({ landmarks: [] }, t).pause);
  assert.equal(pauses.filter(Boolean).length, 1);
});

test('easy style: the tune goes straight to where the hand is', () => {
  const settle = direct => {
    const composer = new Composer(seededRandom(21)); composer.set({ contour: 0, direct });
    compose(composer, { phrases: 1 });
    composer.set({ contour: 1 });
    // How high the tune is over the very next bar.
    const notes = melodyOf(compose(composer, { phrases: 1 }).slice(0, STEPS_PER_BAR)).map(e => e.note);
    return notes.reduce((sum, n) => sum + n, 0) / notes.length;
  };
  assert.ok(settle(true) > settle(false) + 3, `direct ${settle(true)}, drifting ${settle(false)}`);
});

test('easy style: a hand that reaches a new note gets that note at once, and only once', () => {
  const composer = new Composer(seededRandom(4)); composer.set({ contour: 0.2, direct: true });
  composer.events(0);
  assert.equal(composer.touch(), null, 'the first position only sets the starting point');
  assert.equal(composer.touch(), null, 'a still hand plays nothing');
  composer.set({ contour: 0.9 });
  const high = composer.touch();
  assert.ok(high && high.section === 'violins' && high.note > 74, JSON.stringify(high));
  assert.equal(composer.touch(), null, 'the same position does not repeat');
  composer.set({ contour: 0.1 });
  assert.ok(composer.touch().note < high.note - 7);
  // Small tremors stay on the same note.
  composer.set({ contour: 0.11 }); assert.equal(composer.touch(), null);
  // Outside easy style nothing is played on demand.
  const strict = new Composer(seededRandom(4)); strict.set({ contour: 0.2 }); strict.touch(); strict.set({ contour: 0.9 });
  assert.equal(strict.touch(), null);
});
