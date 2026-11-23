import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { BeatDetector, ConductorGestures, isClosedFist } from '../dist/js/gestures.js';
import { SCORES, SECTIONS, scoreEvents } from '../dist/js/scores.js';

function hand({ y = .5, fist = false } = {}) {
  const points = Array.from({ length: 21 }, () => ({ x: .5, y, z: 0 }));
  points[0] = {x:.5,y:y+.1,z:0};
  [[5,.44],[9,.48],[13,.52],[17,.56]].forEach(([index,x]) => {
    points[index] = {x,y:y-.01,z:0};
    points[index+1] = {x,y:y-.06,z:0};
    points[index+2] = {x,y:y-.12,z:0};
    points[index+3] = {x,y:fist ? y+.05 : y-.18,z:0};
  });
  return points;
}
const result = (right, left) => ({ landmarks:[right,...(left ? [left] : [])], handedness:[[{categoryName:'Right'}],...(left ? [[{categoryName:'Left'}]] : [])] });

test('regular downstrokes establish tempo across slow and fast conducting', () => {
  for (const target of [48,72,108,160,190]) {
    const detector = new BeatDetector(); const beats=[]; const period=60000/target;
    for(let t=0;t<period*12;t+=20) {
      const beat=detector.update(.5+.16*Math.cos(t/period*Math.PI*2),t);
      if(beat) beats.push(beat);
    }
    assert.ok(beats.length>=9 && beats.length<=13, `one beat per stroke at ${target}`);
    const bpm=beats.at(-1).bpm;
    assert.ok(Math.abs(bpm-target)<=5, `expected ${target}, got ${bpm}`);
  }
});
test('small hand tremor does not create a beat', () => {
  const detector=new BeatDetector();
  for(let t=0;t<5000;t+=20) assert.equal(detector.update(.5+Math.sin(t/60)*.015,t),null);
});
test('an initial open-hand downstroke can start the orchestra immediately', () => {
  const detector=new BeatDetector(); const beats=[];
  for(let t=0;t<=300;t+=20) {
    const beat=detector.update(.25+t/1000,t);
    if(beat) beats.push(beat);
  }
  assert.equal(beats.length,1); assert.equal(beats[0].bpm,null);
});
test('tracking discontinuity resets beat history instead of spiking tempo', () => {
  const detector=new BeatDetector();
  for(let t=0;t<3000;t+=20) detector.update(.5+.16*Math.cos(t/500*Math.PI*2),t);
  assert.equal(detector.update(.2,10000),null);
  assert.equal(detector.intervals.length,0);
  assert.equal(detector.lastBeat,null);
});
test('fist is recognized only after a hold and emitted once', () => {
  assert.equal(isClosedFist(hand()),false); assert.equal(isClosedFist(hand({fist:true})),true);
  const gestures=new ConductorGestures();
  assert.equal(gestures.process(result(hand({fist:true})),0).pause,undefined);
  assert.equal(gestures.process(result(hand({fist:true})),300).pause,undefined);
  assert.equal(gestures.process(result(hand({fist:true})),500).pause,'fist');
  assert.equal(gestures.process(result(hand({fist:true})),700).pause,undefined);
  gestures.process(result(hand()),800);
  gestures.process(result(hand({fist:true})),1000);
  assert.equal(gestures.process(result(hand({fist:true})),1500).pause,'fist');
});
test('brief occlusion is tolerated; missing hands pause after a grace period', () => {
  const gestures=new ConductorGestures();
  gestures.process(result(hand()),100);
  assert.equal(gestures.process({landmarks:[]},800).pause,undefined);
  assert.equal(gestures.process({landmarks:[]},1800).pause,'missing');
  assert.equal(gestures.process({landmarks:[]},2000).pause,undefined);
});
test('expression follows the left hand regardless of detection order', () => {
  const gestures=new ConductorGestures(); const right=hand({y:.5}); const left=hand({y:.15});
  let frame;
  for(let t=0;t<1000;t+=50) frame=gestures.process(result(right,left),t);
  assert.ok(frame.dynamics>.8);
  const reversed={landmarks:[hand({y:.85}),right],handedness:[[{categoryName:'Left'}],[{categoryName:'Right'}]]};
  for(let t=1000;t<2500;t+=50) frame=gestures.process(reversed,t);
  assert.ok(frame.dynamics<.3);
});
test('every arrangement contains valid events, reaches every section, and loops precisely', () => {
  const allowed=new Set(SECTIONS.map(s=>s.id));
  for(const [id,score] of Object.entries(SCORES).filter(([,score])=>!score.live)) {
    assert.equal(score.melody.length,score.bars); assert.equal(score.chords.length,score.bars);
    const heard=new Set(); const length=score.bars*score.beats*2;
    for(let step=0;step<length;step++) {
      for(const event of scoreEvents(id,step)) {
        assert.ok(allowed.has(event.section)); heard.add(event.section);
        assert.ok(Number.isFinite(event.note) && event.note>=21 && event.note<=108);
        assert.ok(event.duration>0 && event.velocity>0 && event.velocity<=1);
      }
    }
    assert.equal(heard.size,6);
    assert.deepEqual(scoreEvents(id,0),scoreEvents(id,length));
  }
});

test('scores can write half-beat melody notes and change chord mid-bar', () => {
  const violins = (id, step) => scoreEvents(id, step).filter(e => e.section === 'violins');
  // Can-Can bar 1: two held notes, then four half-beat notes.
  assert.deepEqual([0, 1, 2, 4, 5, 6, 7].map(step => violins('cancan', step).map(e => e.note)), [[62], [], [62], [64], [67], [66], [64]]);
  assert.ok(Math.abs(violins('cancan', 0)[0].duration - 0.94) < 1e-9 && Math.abs(violins('cancan', 5)[0].duration - 0.47) < 1e-9);
  // Twinkle bar 2 moves from F to C: the bass follows the change.
  const bass = step => scoreEvents('twinkle', step).find(e => e.section === 'cellos').note;
  assert.deepEqual([bass(8), bass(12)], [29, 36]);
  // Every option in the picker is a real score, and every score is in the picker.
  const html = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
  const options = [...html.matchAll(/<option value="(\w+)"/g)].map(match => match[1]);
  assert.deepEqual(options.sort(), Object.keys(SCORES).sort());
});
