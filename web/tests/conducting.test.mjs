import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BeatClock } from '../dist/js/beat-clock.js';
import { BeatDetector, ConductorGestures, isClosedFist, isPointing } from '../dist/js/gestures.js';
import { sectionAt } from '../dist/js/orchestra.js';

/**
 * Drives a clock the way the audio engine does: gestures are conducted as they happen and the
 * scheduler looks 120 ms ahead. `during(now)` runs before each tick. Returns every step emitted.
 */
function perform(clock, { until, gestures = [], following = true, during } = {}) {
  clock.start(0, following);
  const emitted = []; let next = 0;
  for (let tick = 0; tick <= Math.round(until * 1000); tick += 5) {
    const now = tick / 1000;
    during?.(now);
    while (next < gestures.length && gestures[next] <= now) { clock.conduct(gestures[next], now); next++; }
    emitted.push(...clock.advance(now, now + 0.12));
  }
  return emitted;
}
const beatTimes = steps => steps.filter(s => s.step % 2 === 0).map(s => s.time);
const nearest = (times, target) => times.reduce((best, time) => Math.abs(time - target) < Math.abs(best - target) ? time : best, Infinity);

test('following: nothing plays until the first downbeat, which sounds straight away', () => {
  const steps = perform(new BeatClock(32, 0.5), { until: 1, gestures: [0.6] });
  assert.ok(steps.length > 0);
  assert.equal(steps[0].step, 0);
  assert.ok(steps[0].time >= 0.6 && steps[0].time < 0.63, `first beat at ${steps[0].time}`);
});

test('when the conductor stops, the orchestra plays one more beat and then holds', () => {
  const clock = new BeatClock(32, 0.5);
  const steps = perform(clock, { until: 5, gestures: [0.5, 1, 1.5] });
  assert.equal(beatTimes(steps).length, 4);
  assert.ok(steps.at(-1).time < 2.3, `still playing at ${steps.at(-1).time}`);
  assert.equal(clock.waiting(5), true);
});

test('the music locks onto the conductor even before the tempo is re-estimated', () => {
  // The clock expects 120 BPM; the conductor beats at 150 BPM.
  const gestures = Array.from({ length: 14 }, (_, i) => 0.5 + i * 0.4);
  const beats = beatTimes(perform(new BeatClock(32, 0.5), { until: 6.5, gestures }));
  for (const gesture of gestures.slice(3)) {
    const error = nearest(beats, gesture) - gesture;
    assert.ok(error >= 0 && error < 0.03, `beat ${error.toFixed(3)} s from gesture at ${gesture}`);
  }
});

test('a slightly late gesture is matched to the beat just played, never doubled up', () => {
  const gestures = [0, 0.5, 1, 1.56, 2.06, 2.56, 3.06];
  const beats = beatTimes(perform(new BeatClock(32, 0.5), { until: 4, gestures }));
  for (let i = 1; i < beats.length; i++) assert.ok(beats[i] - beats[i - 1] > 0.4, `beats ${beats[i - 1]} and ${beats[i]} crowd together`);
});

test('after a hold, the next gesture restarts the music on the spot', () => {
  const clock = new BeatClock(32, 0.5);
  const steps = perform(clock, { until: 3.5, gestures: [0, 0.5, 3] });
  const resumed = beatTimes(steps).find(time => time >= 2.5);
  assert.ok(resumed >= 3 && resumed < 3.03, `resumed at ${resumed}`);
  // It continues through the score rather than starting over.
  assert.equal(steps.find(s => s.time === resumed).step, 6);
});

test('free-running, steps are even and a tempo change is heard on the next beat', () => {
  const clock = new BeatClock(32, 0.5);
  const steps = perform(clock, { until: 3, following: false, during: now => { if (now === 1.3) clock.setPeriod(0.25, now); } });
  const times = steps.map(s => s.time);
  for (let i = 1; i < times.length && times[i] < 1.2; i++) assert.ok(Math.abs(times[i] - times[i - 1] - 0.25) < 1e-9);
  const late = beatTimes(steps).filter(time => time > 2);
  for (let i = 1; i < late.length; i++) assert.ok(Math.abs(late[i] - late[i - 1] - 0.25) < 1e-9);
});

test('each beat reports its size, and a bigger stroke is accented', () => {
  const detector = new BeatDetector(); const period = 667; const beats = [];
  for (let t = 0; t < period * 10; t += 20) {
    const amplitude = t < period * 8 ? 0.08 : 0.18;
    const beat = detector.update(0.5 + amplitude * Math.cos(t / period * Math.PI * 2), t);
    if (beat) beats.push({ ...beat, amplitude });
  }
  const steady = beats.filter(b => b.amplitude === 0.08).slice(2);
  for (const beat of steady) {
    assert.ok(beat.size > 0.12 && beat.size < 0.17, `size ${beat.size}`);
    assert.ok(Math.abs(beat.accent - 1) < 0.08, `accent ${beat.accent}`);
  }
  const big = beats.find(b => b.amplitude === 0.18);
  assert.ok(big.accent > 1.15, `big accent ${big.accent}`);
});

function hand({ x = 0.5, y = 0.5, fist = false, point = false } = {}) {
  const points = Array.from({ length: 21 }, () => ({ x, y, z: 0 }));
  points[0] = { x, y: y + 0.1, z: 0 };
  [[5, -0.06], [9, -0.02], [13, 0.02], [17, 0.06]].forEach(([index, dx]) => {
    const curled = fist || (point && index !== 5);
    points[index] = { x: x + dx, y: y - 0.01, z: 0 };
    points[index + 1] = { x: x + dx, y: y - 0.06, z: 0 };
    points[index + 2] = { x: x + dx, y: y - 0.12, z: 0 };
    points[index + 3] = { x: x + dx, y: curled ? y + 0.05 : y - 0.18, z: 0 };
  });
  return points;
}
const frame = (...hands) => ({ landmarks: hands.map(h => h.points), handedness: hands.map(h => [{ categoryName: h.label }]) });

test('pointing is told apart from an open hand and a fist', () => {
  assert.equal(isPointing(hand({ point: true })), true);
  assert.equal(isClosedFist(hand({ point: true })), false);
  assert.equal(isPointing(hand()), false);
  assert.equal(isPointing(hand({ fist: true })), false);
  assert.equal(isClosedFist(hand({ fist: true })), true);
});

test('with one hand in view, bigger beats play louder', () => {
  const gestures = new ConductorGestures(); const period = 667;
  const levelAfter = (amplitude, from, to) => {
    let level;
    for (let t = from; t < to; t += 50) level = gestures.process(frame({ points: hand({ y: 0.45 + amplitude * Math.cos(t / period * Math.PI * 2) }), label: 'Right' }), t).dynamics;
    return level;
  };
  const soft = levelAfter(0.06, 0, period * 6);
  const loud = levelAfter(0.15, period * 6, period * 12);
  assert.ok(soft < 0.4, `small beats gave ${soft}`);
  assert.ok(loud > soft + 0.3, `big beats gave ${loud} after ${soft}`);
});

test('a pointing left hand reports where it points and leaves the volume alone', () => {
  const gestures = new ConductorGestures(); let state;
  for (let t = 0; t < 600; t += 50) state = gestures.process(frame({ points: hand({ x: 0.7 }), label: 'Right' }, { points: hand({ x: 0.2, y: 0.1, point: true }), label: 'Left' }), t);
  assert.ok(Math.abs(state.point.x - 0.14) < 0.01 && Math.abs(state.point.y + 0.08) < 0.01, JSON.stringify(state.point));
  assert.equal(state.dynamics, 0.65);
  state = gestures.process(frame({ points: hand({ x: 0.7 }), label: 'Right' }, { points: hand({ x: 0.2 }), label: 'Left' }), 650);
  assert.equal(state.point, null);
});

test('identical handedness labels fall back to position in the mirrored view', () => {
  const gestures = new ConductorGestures(); let state;
  const right = { points: hand({ x: 0.7, y: 0.5 }), label: 'Right' };
  const left = { points: hand({ x: 0.3, y: 0.12 }), label: 'Right' };
  for (let t = 0; t < 1000; t += 50) state = gestures.process(frame(left, right), t);
  assert.ok(state.dynamics > 0.8, `the raised hand on the left should set the volume, got ${state.dynamics}`);
});

test('pointing maps across the stage and holds on the current section', () => {
  assert.equal(sectionAt(0.12, 0.7), 'violins');
  assert.equal(sectionAt(0.88, 0.7), 'cellos');
  assert.equal(sectionAt(0.31, 0.38), 'flutes');
  assert.equal(sectionAt(0.71, 0.38), 'clarinets');
  assert.equal(sectionAt(0.5, 0.15), 'brass');
  assert.equal(sectionAt(0.08, 0.15), 'timpani');
  // Halfway between flutes and clarinets, the section already cued keeps the cue.
  assert.equal(sectionAt(0.52, 0.36, 'flutes'), 'flutes');
  assert.equal(sectionAt(0.52, 0.36, 'clarinets'), 'clarinets');
});

test('a cued section steps forward, others make room, and muted sections stay silent', async () => {
  const { OrchestraAudio } = await import('../dist/js/audio.js');
  const engine = new OrchestraAudio();
  assert.equal(engine.channelLevel('violins'), 1);
  engine.setCue('violins');
  assert.ok(engine.channelLevel('violins') > 1.5 && engine.channelLevel('brass') < 0.6);
  engine.setSection('violins', false);
  assert.equal(engine.channelLevel('violins'), 0);
  engine.setCue('not-a-section');
  assert.equal(engine.cue, null);
  assert.equal(engine.channelLevel('brass'), 1);
});

test('conducted beats are ignored unless the orchestra is following', async () => {
  const { OrchestraAudio } = await import('../dist/js/audio.js');
  const engine = new OrchestraAudio();
  engine.playing = true; engine.context = { currentTime: 0 };
  assert.equal(engine.conductBeat({ time: 0 }), false);
  assert.equal(engine.clock.gate, Infinity);
});

/** Feeds a detector a hand that follows `position(t)` (t in ms) and returns every stroke it reports. */
function strokes(position, until, step = 16) {
  const detector = new BeatDetector(); const found = [];
  for (let t = 0; t <= until; t += step) { const stroke = detector.update(position(t), t); if (stroke) found.push(stroke); }
  return found;
}

test('the preparatory lift sets the tempo of the very first beat', () => {
  // The hand rests, then lifts and falls over about one beat at the given tempo.
  const first = bpm => {
    const beat = 60000 / bpm;
    return strokes(t => t < 500 ? 0.6 : t < 500 + beat ? 0.6 - 0.1 * (1 - Math.cos((t - 500) / beat * Math.PI * 2)) : 0.6, 500 + beat * 1.5)[0];
  };
  const slow = first(60); const quick = first(120);
  assert.ok(Math.abs(slow.bpm - 60) < 14, `slow preparation gave ${slow.bpm}`);
  assert.ok(Math.abs(quick.bpm - 120) < 28, `quick preparation gave ${quick.bpm}`);
  // A hand that simply drops gives a beat but claims no tempo.
  assert.equal(strokes(t => 0.3 + Math.min(0.3, t / 1000), 600)[0].bpm, null);
});

test('flowing strokes read as legato and flicked strokes as staccato', () => {
  const period = 700;
  const flowing = strokes(t => 0.5 + 0.1 * Math.cos(t / period * Math.PI * 2), period * 6);
  // A flick: the whole lift and fall happens in the last 30% of the beat; the hand is still before it.
  const flick = t => { const phase = (t % period) / period; return phase < 0.7 ? 0.6 : 0.6 - 0.1 * (1 - Math.cos((phase - 0.7) / 0.3 * Math.PI * 2)); };
  const flicked = strokes(flick, period * 6, 10);
  assert.ok(flowing.at(-1).articulation > 0.85, `flowing gave ${flowing.at(-1).articulation}`);
  assert.ok(flicked.at(-1).articulation < 0.25, `flicked gave ${flicked.at(-1).articulation}`);
});

test('a small stroke halfway through a slow beat is a subdivision, not a beat', () => {
  const period = 1000;
  // Four full beats, then beats with a half-size bounce in between.
  const position = t => {
    const phase = (t % period) / period;
    if (t < period * 4) return 0.5 + 0.12 * Math.cos(phase * Math.PI * 2);
    const bounce = (height, part) => 0.62 - height * (1 - Math.cos(part * 4 * Math.PI)) / 2;
    return phase < 0.5 ? bounce(0.08, phase) : bounce(0.24, phase - 0.5);
  };
  const found = strokes(position, period * 8, 10);
  const subs = found.filter(stroke => stroke.sub); const beats = found.filter(stroke => !stroke.sub);
  assert.ok(subs.length >= 3, `found ${subs.length} subdivisions among ${found.length} strokes`);
  // The tempo still reads as one beat per second.
  assert.ok(Math.abs(beats.at(-1).bpm - 60) <= 4, `tempo read as ${beats.at(-1).bpm}`);
});

test('a subdivision pushes the next beat back instead of letting it arrive early', () => {
  const plain = beatTimes(perform(new BeatClock(32, 0.5), { until: 1.75, gestures: [0, 0.5, 1] }));
  assert.ok(plain.some(time => time > 1.45 && time < 1.55), 'without subdividing, the next beat plays on the old tempo');
  const clock = new BeatClock(32, 0.5);
  const slowed = beatTimes(perform(clock, { until: 2.2, gestures: [0, 0.5, 1], during: now => { if (now === 1.4) clock.subdivide(1.4, now); } }));
  assert.ok(!slowed.some(time => time > 1.05 && time < 1.75), `a beat arrived early: ${slowed}`);
  assert.ok(slowed.some(time => Math.abs(time - 1.8) < 0.02), `the next beat should land at 1.8: ${slowed}`);
});

test('a fermata hold stops the music at once, and the next gesture moves on', () => {
  const clock = new BeatClock(32, 0.5);
  const steps = perform(clock, { until: 4, gestures: [0, 0.5, 3], during: now => { if (now === 0.8) clock.hold(); } });
  const beats = beatTimes(steps);
  assert.equal(beats.filter(time => time < 2.9).length, 2, `no extra beat during the hold: ${beats}`);
  assert.ok(beats.some(time => time >= 3 && time < 3.03), `resumed on the gesture: ${beats}`);
});

test('the right hand held up and still after a beat is a fermata; a moving hand is not', () => {
  const gestures = new ConductorGestures(); const period = 700; let state; let held = 0; let whileBeating = 0;
  const right = y => frame({ points: hand({ x: 0.7, y }), label: 'Right' });
  for (let t = 0; t < period * 5; t += 16) { state = gestures.process(right(0.4 + 0.1 * Math.cos(t / period * Math.PI * 2)), t); if (state.fermata) whileBeating++; }
  assert.equal(whileBeating, 0);
  // The hand rebounds from the last beat and stops high.
  for (let t = period * 5; t < period * 5 + 1500; t += 16) { state = gestures.process(right(0.3), t); if (state.fermata) held++; }
  assert.ok(held > 30, `fermata frames: ${held}`);
  // Low in the view, a resting hand is just a pause in the beating.
  const resting = new ConductorGestures(); let low = 0;
  for (let t = 0; t < period * 5; t += 16) resting.process(right(0.6 + 0.1 * Math.cos(t / period * Math.PI * 2)), t);
  for (let t = period * 5; t < period * 5 + 1500; t += 16) if (resting.process(right(0.75), t).fermata) low++;
  assert.equal(low, 0);
});

test('a left pinch is told apart from pointing and a fist, and hushes without touching the volume', async () => {
  const { isPinching } = await import('../dist/js/gestures.js');
  const pinched = (x, y) => { const points = hand({ x, y }); points[4] = { x: x - 0.05, y: y - 0.1, z: 0 }; points[8] = { x: x - 0.055, y: y - 0.105, z: 0 }; points[7] = { x: x - 0.06, y: y - 0.09, z: 0 }; return points; };
  assert.equal(isPinching(pinched(0.3, 0.4)), true);
  assert.equal(isPinching(hand()), false);
  assert.equal(isPinching(hand({ fist: true })), false);
  assert.equal(isPointing(pinched(0.3, 0.4)), false);
  const gestures = new ConductorGestures(); let state;
  for (let t = 0; t < 500; t += 50) state = gestures.process(frame({ points: hand({ x: 0.7 }), label: 'Right' }, { points: pinched(0.2, 0.3), label: 'Left' }), t);
  assert.ok(state.pinch && state.point === null, JSON.stringify(state.pinch));
  assert.equal(state.dynamics, 0.65);
});

test('a hushed section plays under the others until it is cued', async () => {
  const { OrchestraAudio } = await import('../dist/js/audio.js');
  const engine = new OrchestraAudio();
  engine.setHush('brass', true);
  assert.ok(engine.channelLevel('brass') < 0.4 && engine.channelLevel('violins') === 1);
  engine.setCue('brass');
  assert.ok(engine.channelLevel('brass') > 1.5);
  engine.setCue(null); engine.setHush('brass', false);
  assert.equal(engine.channelLevel('brass'), 1);
});

test('speeding up the hand speeds up the tempo within two beats, even with smaller strokes', () => {
  for (const [from, to, shrink] of [[96, 150, 0.5], [96, 190, 0.4], [70, 130, 0.5], [60, 110, 0.45]]) {
    const detector = new BeatDetector(); let phase = 0; let last = 0; const fast = [];
    for (let t = 0; t < 10000; t += 16) {
      const quick = t >= 5000;
      phase += (t - last) / 60000 * (quick ? to : from); last = t;
      const stroke = detector.update(0.5 + 0.1 * (quick ? shrink : 1) * Math.cos(phase * 2 * Math.PI), t);
      if (stroke && quick) fast.push(stroke);
    }
    assert.ok(fast.filter(stroke => stroke.sub).length <= 1, `${from}→${to}: beats were swallowed as subdivisions`);
    const third = fast.filter(stroke => !stroke.sub)[2];
    assert.ok(Math.abs(third.bpm - to) < to * 0.12, `${from}→${to}: third beat read ${third.bpm}`);
  }
});
