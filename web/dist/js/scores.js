export const SECTIONS = [
  { id: 'violins', name: 'Violins', count: 4, color: '#a37d50', pan: -0.65 },
  { id: 'cellos', name: 'Cellos', count: 3, color: '#a7765c', pan: 0.6 },
  { id: 'flutes', name: 'Flutes', count: 3, color: '#7b9b8a', pan: -0.25 },
  { id: 'clarinets', name: 'Clarinets', count: 3, color: '#738d9b', pan: 0.25 },
  { id: 'brass', name: 'Brass', count: 3, color: '#b09850', pan: 0.3 },
  { id: 'timpani', name: 'Timpani', count: 2, color: '#9b7b85', pan: -0.1 },
];

const joyMelody = [
  [66, 66, 67, 69], [69, 67, 66, 64], [62, 62, 64, 66], [66, 64, 64, null],
  [66, 66, 67, 69], [69, 67, 66, 64], [62, 62, 64, 66], [64, 62, 62, null],
  [64, 64, 66, 62], [64, 66, 67, 66], [62, 64, 66, 67], [66, 64, 62, 64],
  [66, 66, 67, 69], [69, 67, 66, 64], [62, 62, 64, 66], [64, 62, 62, null],
];
const D = [50, 54, 57], A = [45, 49, 52], G = [43, 47, 50], Bm = [47, 50, 54], Fm = [42, 45, 49];
const C = [48, 52, 55], F = [41, 45, 48], Am = [45, 48, 52], Em = [40, 43, 47], E = [40, 44, 47];
const _ = null;

// Bars that recur within a piece.
const twinkle = [[72, 72, 79, 79], [81, 81, 79, _], [77, 77, 76, 76], [74, 74, 72, _], [79, 79, 77, 77], [76, 76, 74, _]];
const minuet = [[74, _, 67, 69, 71, 72], [74, 67, 67], [76, _, 72, 74, 76, 78], [79, 67, 67], [72, _, 74, 72, 71, 69], [71, _, 72, 71, 69, 67]];
const lullaby = [[72, _, _, _, 69, 65], [67, _, _, _, 64, 60]];
const green = {
  a: [72, _, 74], b: [76, _, _, 78, 76, _], c: [74, _, 71], d: [67, _, _, 69, 71, _], e: [72, _, 69], f: [69, _, _, 68, 69, _], g: [71, _, 68],
  h: [72, _, _, 71, 69, _], i: [68, _, _, 66, 68, _], end: [69, _, _], top: [79, _, _], fall: [79, _, _, 78, 76, _],
};
const largo = [[64, _, _, 67, 67, _, _, _], [64, _, _, 62, 60, _, _, _], [62, _, 64, _, 62, _, _, 60], [60, _, _, _]];
const cancan = [[62, _, 62, _, 64, 67, 66, 64], [69, _, 69, _, 69, 71, 66, 67], [64, _, 64, _, 64, 67, 66, 64], [62, 74, 73, 71, 69, 67, 66, 64]];

/**
 * Written scores. `melody` has one entry per bar, holding either one note per beat or one per
 * half-beat (twice as many entries); null extends the previous note. `chords` has one triad per
 * bar, or in four-beat pieces a pair of triads that change halfway through the bar.
 */
export const SCORES = {
  // Composed on the spot by composer.js from the conductor's gestures; the bar count is one phrase.
  live: { name: 'Your own music', composer: 'Composed live by you', key: 'D major', beats: 4, bars: 8, tempo: 96, live: true },
  joy: { name: 'Ode to Joy', composer: 'Ludwig van Beethoven', key: 'D major', beats: 4, bars: 16, tempo: 108, melody: joyMelody, chords: [D, A, D, A, D, A, D, D, A, D, G, A, D, A, D, D] },
  canon: { name: 'Canon in D', composer: 'Johann Pachelbel', key: 'D major', beats: 4, bars: 16, tempo: 84,
    chords: [D, A, Bm, Fm, G, D, G, A, D, A, Bm, Fm, G, D, G, A],
    melody: [[78, null, 74, null], [76, null, 73, null], [74, null, 71, null], [73, null, 69, null], [71, null, 67, null], [69, null, 66, null], [71, null, 67, null], [73, null, 69, null], [74, 78, 81, 78], [76, 73, 69, 73], [74, 78, 83, 81], [81, 78, 73, 69], [79, 78, 76, 74], [78, 76, 74, 73], [71, 74, 79, 78], [76, 73, 69, 73]] },
  waltz: { name: 'Midnight Waltz', composer: 'CamMaestro original', key: 'A minor', beats: 3, bars: 16, tempo: 114,
    chords: [[45,48,52],[50,53,57],[43,47,50],[48,52,55],[41,45,48],[50,53,57],[40,44,47],[45,48,52],[45,48,52],[50,53,57],[43,47,50],[48,52,55],[41,45,48],[50,53,57],[40,44,47],[45,48,52]],
    melody: [[76,72,71],[69,74,77],[74,71,67],[72,76,79],[77,76,72],[74,77,81],[80,76,71],[72,69,null],[81,76,72],[77,74,69],[79,74,71],[76,72,67],[77,81,79],[77,74,72],[71,68,64],[69,null,null]] },
  twinkle: { name: 'Twinkle, Twinkle, Little Star', composer: 'Traditional French melody', key: 'C major', beats: 4, bars: 12, tempo: 100,
    chords: [C, [F, C], [F, C], [G, C], [C, F], [C, G], [C, F], [C, G], C, [F, C], [F, C], [G, C]],
    melody: [...twinkle, twinkle[4], twinkle[5], ...twinkle.slice(0, 4)] },
  minuet: { name: 'Minuet in G', composer: 'Christian Petzold', key: 'G major', beats: 3, bars: 16, tempo: 112,
    chords: [G, G, C, G, Am, G, D, D, G, G, C, G, Am, G, D, G],
    melody: [...minuet, [66, _, 67, 69, 71, 67], [69, _, _], ...minuet, [69, _, 71, 69, 67, 66], [67, _, _]] },
  lullaby: { name: 'Lullaby', composer: 'Johannes Brahms', key: 'C major', beats: 3, bars: 16, tempo: 76,
    chords: [C, C, G, G, G, G, G, C, F, C, G, C, F, C, G, C],
    melody: [[67, _, _, 64, 64, _], [67, _, _, _, 64, 67], [72, _, 71, _, _, 69], [69, _, 67, _, 62, 64], [65, _, 62, _, 62, 64], [65, _, _, _, 62, 65], [71, 69, 67, _, 71, _], [72, _, _, _, 60, 60],
      ...lullaby, [65, 67, 69], [67, _, _, _, 60, 60], ...lullaby, [65, 64, 62], [60, _, _, _, 64, 64]] },
  greensleeves: { name: 'Greensleeves', composer: 'Traditional English', key: 'A minor', beats: 3, bars: 32, tempo: 104,
    chords: [Am, Am, G, Em, F, Am, E, E, Am, Am, G, Em, Am, E, Am, Am, C, C, G, Em, F, Am, E, E, C, C, G, Em, Am, E, Am, Am],
    melody: [green.a, green.b, green.c, green.d, green.e, green.f, green.g, [64, _, 69], green.a, green.b, green.c, green.d, green.h, green.i, green.end, green.end,
      green.top, green.fall, green.c, green.d, green.e, green.f, green.g, [64, _, _], green.top, green.fall, green.c, green.d, green.h, green.i, green.end, [69, _, 69]] },
  largo: { name: 'Largo, New World Symphony', composer: 'Antonín Dvořák', key: 'C major', beats: 4, bars: 16, tempo: 60,
    chords: [C, C, G, G, C, C, G, C, Am, [Em, Am], [Am, Em], Am, C, C, G, C],
    melody: [largo[0], largo[1], [62, _, _, 64, 67, _, _, 64], [62, _, _, _], ...largo, [69, _, _, 72, 72, _, _, _], [71, 67, 69, _], [69, 72, 71, 67], [69, _, _, _], ...largo] },
  cancan: { name: 'Can-Can', composer: 'Jacques Offenbach', key: 'D major', beats: 4, bars: 8, tempo: 126,
    chords: [[D, A], D, A, [D, A], [D, A], D, A, D],
    melody: [...cancan, ...cancan.slice(0, 3), [62, 69, 64, 66, 62, _, _, _]] },
};

/** Deterministic half-beat score events. */
export function scoreEvents(scoreId, step) {
  const score = SCORES[scoreId];
  if (!score) throw new Error('Unknown score');
  const perBar = score.beats * 2;
  const bar = Math.floor(step / perBar) % score.bars;
  const half = step % perBar;
  const beat = Math.floor(half / 2);
  const entry = score.chords[bar];
  const split = Array.isArray(entry[0]);
  const chord = split ? entry[half >= score.beats ? 1 : 0] : entry;
  const midBar = score.beats === 4 && half === 4;
  const events = [];
  const add = (section, note, duration, velocity = 1) => events.push({ section, note, duration, velocity });
  const line = score.melody[bar];
  const fine = line.length === perBar;
  if (fine || half % 2 === 0) {
    const slot = fine ? half : beat;
    const melody = line[slot];
    if (melody !== null && melody !== undefined) {
      let length = 1;
      while (slot + length < line.length && line[slot + length] === null) length++;
      if (fine) length /= 2;
      add('violins', melody, length * 0.94, 0.82);
      if (bar % 4 >= 2 || scoreId === 'canon') add('flutes', melody + (melody < 74 ? 12 : 0), length * 0.87, 0.45);
    }
  }
  if (half % 2 === 0) {
    if (beat === 0 || midBar) add('cellos', chord[midBar && !split ? 2 : 0] - 12, score.beats === 3 ? 2.8 : 1.88, 0.76);
    if (beat === 0 || (midBar && split)) chord.forEach(note => add('brass', note + 12, (split ? 2 : score.beats) * 0.85, 0.16));
    if (beat === 0) add('timpani', chord[0] - 12, 0.85, bar % 4 === 0 ? 0.5 : 0.25);
    if (midBar) add('timpani', chord[split ? 0 : 2] - 12, 0.6, 0.18);
  }
  const pattern = score.beats === 3 ? [0, 2, 1, 2, 1, 2] : [0, 1, 2, 1, 0, 2, 1, 2];
  add('clarinets', chord[pattern[half]] + 12, 0.42, half % 2 ? 0.2 : 0.28);
  if (scoreId !== 'canon' && bar % 4 < 2 && half % 4 === 0) add('flutes', chord[(beat + 1) % 3] + 24, 1.65, 0.24);
  return events;
}
