import { OrchestraAudio } from './audio.js';
import { SCORES, SECTIONS } from './scores.js';
import { renderOrchestra, renderMixer, sectionAt } from './orchestra.js';
import { HandTracking, cameraErrorMessage } from './tracking.js';
import { ConductorGestures, FlowGestures, BeatDetector, clamp } from './gestures.js';
import { StageFX } from './fx.js';

const $ = id => document.getElementById(id);
const scene = $('stage-scene');
const engine = new OrchestraAudio(onBeat);
const gestures = new ConductorGestures();
const mouseBeats = new BeatDetector();
const flow = new FlowGestures();
/** 'easy': the orchestra keeps time and the hands shape it. 'conductor': the hands lead every beat. */
let style = 'easy'; let flowWaiting = false; let slowCameraWarned = false; let cameraStarted = 0;
try { if (localStorage.getItem('conducting-style') === 'conductor') style = 'conductor'; } catch { /* Storage unavailable: keep the default. */ }
const easy = () => style === 'easy';
const tracker = new HandTracking($('webcam'), $('hand-overlay'), onHands, cameraFailed);
let mode = 'idle'; let cameraPending = false; let cameraGeneration = 0; let actionGeneration = 0; let starting = false;
let lastStatusUpdate = 0; let toastTimer; let mouseMoveTime = 0;
let cue = null; let pointingSince = null; let lastPointed = 0; let pinchingSince = null; let pinchTarget = null; let fermataGiven = false; let wasHolding = false; let awaitingFirstBeat = false;
const meterLevels = Object.fromEntries(SECTIONS.map(section => [section.id, 0]));
const meterElements = {};

renderOrchestra(scene);
const fx = new StageFX(scene);
renderMixer($('ensemble-grid'), toggleSection);
for (const section of SECTIONS) meterElements[section.id] = [...document.querySelectorAll(`.instrument-card[data-section="${section.id}"] .instrument-meter i`)];
for (const [index, bar] of [...$('expression-bars').children].entries()) bar.style.height = `${4 + index * .7}px`;
setTempo(SCORES[engine.scoreId].tempo); setDynamics(.65); updatePiece(); resetBeatDisplay();
queueMicrotask(updateModeUI);

function notify(message) { $('toast').textContent = message; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3300); }
function message(text, error = false) { $('session-message').textContent = text; $('session-message').hidden = !text; $('session-message').classList.toggle('error', error); }

function setTempo(bpm) {
  engine.setTempo(bpm); const value = Math.round(engine.tempo);
  $('tempo-value').value = String(value); $('tempo-slider').value = String(value);
  $('tempo-word').textContent = value < 66 ? 'Largo' : value < 82 ? 'Andante' : value < 112 ? 'Moderato' : value < 156 ? 'Allegro' : 'Presto';
  scene.style.setProperty('--beat-duration', `${60 / value}s`);
}
function setDynamics(value) {
  engine.setDynamics(value); $('dynamics-slider').value = String(Math.round(engine.dynamics * 100));
  const levels = [[.3,'pp','Soft & delicate'],[.45,'p','Gentle & light'],[.60,'mp','Easy & flowing'],[.76,'mf','Warm & full'],[.9,'f','Bold & bright'],[1.1,'ff','Grand & glorious']];
  const [, symbol, label] = levels.find(([max]) => engine.dynamics < max);
  $('dynamics-value').value = symbol; $('dynamics-word').textContent = label;
  [...$('expression-bars').children].forEach((bar,i) => bar.classList.toggle('lit', i < Math.round(engine.dynamics * 12)));
  scene.querySelector('.spotlights').style.opacity = String(.5 + engine.dynamics * .5);
}
function updateTransport() {
  // While the orchestra holds for the conductor's next beat, the musicians hold still too.
  const sounding = engine.playing && !engine.holding;
  $('stage-card').classList.toggle('playing', sounding);
  $('stage-card').classList.toggle('holding', engine.playing && !sounding);
  $('live-light').classList.toggle('playing', sounding);
  $('play-button').classList.toggle('is-playing', engine.playing);
  $('play-button').setAttribute('aria-label', engine.playing ? 'Pause the orchestra' : 'Start the orchestra');
  $('play-button').querySelector('use').setAttribute('href', engine.playing ? '#i-pause' : '#i-play');
}
async function play() {
  if (starting || engine.playing) return;
  starting = true; const generation = ++actionGeneration;
  try {
    await engine.prepare();
    if (generation !== actionGeneration) return;
    await engine.start();
    if (generation !== actionGeneration) { engine.pause(); return; }
    awaitingFirstBeat = engine.following;
    $('stage-state').textContent = easy() && mode !== 'idle' ? 'Playing · shape it with your hands' : mode === 'camera' ? 'Ready · give a downbeat to begin' : mode === 'mouse' ? 'Ready · sweep down to begin' : 'The orchestra is playing';
    updateTransport();
  } catch (error) { message(error.message, true); }
  finally { starting = false; }
}
function pause(reason = 'Paused · ready when you are') { actionGeneration++; engine.pause(); $('stage-card').classList.remove('fermata'); $('stage-state').textContent = reason; updateTransport(); }
/** A downstroke from the hands or the mouse: the orchestra plays this beat now. */
async function conduct(beat) {
  // A subdivision only re-times the coming beat.
  if (beat.sub) { if (engine.conductSub(beat)) $('stage-state').textContent = 'Subdividing · broadening the beat'; return; }
  if (beat.bpm) setTempo(beat.bpm);
  if (!engine.playing) {
    await play();
    if (!engine.playing) return;
  }
  if (!engine.conductBeat(beat)) return;
  awaitingFirstBeat = false; wasHolding = false; fermataGiven = false; updateTransport(); $('stage-card').classList.remove('fermata');
  $('stage-state').textContent = mode === 'mouse' ? 'Following your mouse' : 'Following your lead';
}
/** Pointing with the left hand cues the section under the finger; it lets go shortly after. */
function updateCue(point, now) {
  if (point) {
    pointingSince ??= now; lastPointed = now;
    if (now - pointingSince >= 90) setCue(sectionAt(point.x, point.y, cue));
  } else {
    pointingSince = null;
    if (cue && now - lastPointed > 600) setCue(null);
  }
}
function setCue(id) {
  if (id === cue) return;
  // Cueing a hushed section brings it back.
  if (id) setHush(id, false);
  cue = id; engine.setCue(id);
  scene.classList.toggle('has-cue', !!id);
  scene.querySelectorAll('.musician').forEach(player => player.classList.toggle('cued', player.dataset.section === id));
  document.querySelectorAll('.instrument-card').forEach(card => card.classList.toggle('cued', card.dataset.section === id));
}
/** Pinching the left thumb and index finger toward a section asks it to play softer, until it is cued again. */
function updateHush(pinch, now) {
  if (!pinch) { pinchingSince = null; pinchTarget = null; return; }
  pinchingSince ??= now;
  pinchTarget = sectionAt(pinch.x, pinch.y, pinchTarget);
  if (now - pinchingSince >= 250 && pinchTarget !== cue) setHush(pinchTarget, true);
}
function setHush(id, hushed) {
  if (engine.hushed.has(id) === hushed) return;
  engine.setHush(id, hushed);
  scene.querySelectorAll(`.musician[data-section="${id}"]`).forEach(player => player.classList.toggle('hushed', hushed));
  document.querySelector(`.instrument-card[data-section="${id}"]`)?.classList.toggle('hushed', hushed);
  if (hushed) notify(`The ${sectionName(id)} play softer. Point at them to bring them back.`);
}
function clearHush() { for (const id of [...engine.hushed]) setHush(id, false); }
/** Fermata: the sounding notes are held until the next beat or a cutoff. */
function holdFermata() {
  // One fermata per beat: after a cutoff, the hand reopening must not start another.
  if (awaitingFirstBeat || fermataGiven || !engine.holdFermata()) return;
  fermataGiven = true;
  $('stage-state').textContent = mode === 'mouse' ? 'Fermata · release to cut off, or beat to go on' : 'Fermata · close your hand to cut off, or beat to go on';
  $('stage-card').classList.add('fermata');
}
function cutoff() {
  if (!engine.fermata || !engine.cutoff()) return;
  $('stage-state').textContent = 'Cut off · give a downbeat to go on';
  $('stage-card').classList.remove('fermata');
}
function setArticulation(value) {
  engine.setArticulation(value);
  $('articulation-word').textContent = engine.articulation < .3 ? 'staccato' : engine.articulation > .8 ? 'legato' : '';
}
const sectionName = id => SECTIONS.find(section => section.id === id).name.toLowerCase();
/** Labels the piece and sets what the left hand does: the volume for a written piece, the melody for live music. */
function updatePiece() {
  const score = SCORES[engine.scoreId]; const live = !!score.live;
  $('piece-name').textContent = score.name;
  $('piece-detail').textContent = `${score.composer} · ${live ? engine.composer.key : score.key}`;
  $('score-select').value = engine.scoreId;
  document.body.classList.toggle('live-piece', live);
  gestures.leftRole = live ? 'melody' : 'volume';
}
const isLive = () => !!SCORES[engine.scoreId].live;
function resetBeatDisplay() {
  const score = SCORES[engine.scoreId];
  $('beat-dots').innerHTML = '<i></i>'.repeat(score.beats);
  $('measure-label').textContent = `BAR 01 / ${score.bars}`;
  $('score-progress-fill').style.width = '0%';
}
function onBeat(step, events) {
  const score = SCORES[engine.scoreId]; const beat = Math.floor(step / 2) % score.beats;
  const bar = Math.floor(step / (score.beats * 2));
  if (step % 2 === 0) [...$('beat-dots').children].forEach((dot,i) => dot.classList.toggle('active', i === beat));
  $('measure-label').textContent = `BAR ${String(bar + 1).padStart(2,'0')} / ${score.bars}`;
  $('score-progress-fill').style.width = `${(step + 1) / (score.bars * score.beats * 2) * 100}%`;
  if (score.live && step % (score.beats * 2) === 0) $('piece-detail').textContent = `${score.composer} · ${engine.composer.key}`;
  for (const event of events) if (engine.sectionEnabled[event.section]) {
    meterLevels[event.section] = Math.max(meterLevels[event.section], event.velocity * engine.dynamics);
    if (!engine.muted) fx.note(event.section, clamp(event.velocity * engine.dynamics * 1.4, 0, 1));
  }
}
function toggleSection(id) {
  const enabled = !engine.sectionEnabled[id]; engine.setSection(id, enabled);
  const button = document.querySelector(`.instrument-card[data-section="${id}"]`);
  button.classList.toggle('muted', !enabled); button.setAttribute('aria-pressed', String(!enabled));
  button.setAttribute('aria-label', `${enabled ? 'Mute' : 'Unmute'} ${SECTIONS.find(s=>s.id===id).name.toLowerCase()}`);
  scene.querySelectorAll(`.musician[data-section="${id}"]`).forEach(player => player.classList.toggle('section-muted', !enabled));
  if (!enabled) meterLevels[id] = 0;
}
function updateModeUI() {
  const camera = mode === 'camera';
  // Conductor style: the orchestra follows each downstroke. Easy style, or no input: it keeps time itself.
  engine.setFollowing((camera || mode === 'mouse') && !easy());
  engine.composer.set({ contour: null, minor: false, direct: easy() });
  document.body.classList.toggle('easy-style', easy());
  for (const id of ['easy', 'conductor']) $(`style-${id}`).setAttribute('aria-pressed', String(style === id));
  if (!camera) { setCue(null); pointingSince = null; pinchingSince = null; pinchTarget = null; clearHush(); }
  if (easy()) setArticulation(.85); else if (!camera && mode !== 'mouse') setArticulation(.6);
  $('stage-card').classList.toggle('mouse-mode', mode === 'mouse');
  $('camera-preview').classList.toggle('camera-active', camera && !cameraPending);
  $('camera-placeholder').hidden = camera && !cameraPending;
  $('tracking-label').hidden = !camera || cameraPending;
  $('camera-status').textContent = cameraPending ? 'Setting up…' : camera ? 'Camera on' : mode === 'mouse' ? 'Mouse mode' : 'Camera off';
  $('camera-status').classList.toggle('active', camera || mode === 'mouse');
  $('camera-button').querySelector('span').textContent = cameraPending ? 'Cancel camera setup' : camera ? 'Turn camera off' : 'Enable camera & conduct';
  $('demo-button').querySelector('span').textContent = mode === 'mouse' ? 'Mouse mode · stop conducting' : 'Or try with your mouse';
}
async function enableCamera() {
  if (mode === 'camera' || cameraPending) { stopCamera(); pause('Camera off · take your time'); message(''); return; }
  pause('Preparing your podium…'); mouseBeats.reset(); gestures.reset(); flow.reset(); flowWaiting = true;
  const attempt = ++cameraGeneration;
  mode = 'camera'; cameraPending = true; updateModeUI();
  try {
    await engine.prepare();
    if (attempt !== cameraGeneration || mode !== 'camera' || !cameraPending) return;
    const started = await tracker.start(status => { if (attempt === cameraGeneration) message(status); });
    if (!started || attempt !== cameraGeneration || mode !== 'camera') return;
    cameraPending = false; cameraStarted = performance.now(); updateModeUI();
    message(easy() ? 'The music is playing. Hold a hand up to the camera: raise it and the tune climbs; move more and the orchestra grows; rest and it settles.' : 'Show your hands, then sweep down to begin. Each right-hand downstroke plays a beat. Your left hand shapes the volume, or points to cue a section.');
    $('stage-state').textContent = easy() ? 'Starting the music…' : 'Ready for your first downbeat';
  } catch (error) { if (attempt === cameraGeneration && mode === 'camera') cameraFailed(error); }
}
function stopCamera() { cameraGeneration++; tracker.stop(); gestures.reset(); flow.reset(); cameraPending = false; if (mode === 'camera') mode = 'idle'; updateModeUI(); }
function cameraFailed(error) {
  stopCamera(); mode = 'idle'; updateModeUI(); pause('Your orchestra is ready');
  message(cameraErrorMessage(error), true);
}
async function startMouse() {
  if (mode === 'mouse') { mode = 'idle'; pause(); updateModeUI(); message(''); return; }
  stopCamera(); mode = 'mouse'; mouseBeats.reset(); flow.reset(); updateModeUI();
  message(easy() ? `Move over the orchestra: ${isLive() ? 'a higher cursor lifts the tune, and ' : ''}the more you move, the bigger it sounds. Touch works too.` : `Move over the orchestra: each downstroke plays the next beat, and a higher cursor plays louder${isLive() ? ' and lifts the tune' : ''}. Touch works too.`);
  await play();
}
/** Easy style: a hand that reaches a new note hears it at once. */
function touchNote() {
  const event = engine.touch();
  if (!event) return;
  meterLevels[event.section] = Math.max(meterLevels[event.section], event.velocity * engine.dynamics);
  if (!engine.muted) fx.note(event.section, clamp(event.velocity * engine.dynamics * 1.4, 0, 1));
}
/** Tracking speed, and a one-time hint when the camera itself is the slow part. */
function trackingSpeed() {
  const fps = Math.round(tracker.fps);
  if (fps < 20 && !slowCameraWarned && performance.now() - cameraStarted > 6000) {
    slowCameraWarned = true;
    notify(`Your camera is only giving about ${fps} pictures a second, which makes everything lag. More light on your hands usually fixes it.`);
  }
  return `${fps} fps`;
}
/** Easy style: the orchestra plays by itself; height steers the tune and movement sets how big it sounds. */
function onHandsEasy(result, now) {
  const state = flow.process(result, now);
  setDynamics(state.dynamics);
  if (state.right) fx.hand('right', state.right.x, state.right.y);
  if (state.left) fx.hand('left', state.left.x, state.left.y);
  if (state.hands && isLive()) { engine.composer.set({ contour: state.height }); touchNote(); }
  // The music starts as soon as the camera is ready and keeps playing softly while no hands are in view.
  if (flowWaiting && !engine.playing && !starting) { flowWaiting = false; void play().then(() => { if (engine.playing) $('stage-state').textContent = 'Playing · shape it with your hands'; }); }
  if (now - lastStatusUpdate > 200) {
    $('tracking-text').textContent = !state.hands ? 'No hands seen yet · hold one up to the camera' : `${state.hands === 2 ? 'Both hands' : 'One hand'} · ${state.dynamics < .58 ? 'calm' : state.dynamics < .8 ? 'flowing' : 'soaring'} · ${trackingSpeed()}`;
    lastStatusUpdate = now;
  }
}
function setStyle(next) {
  if (next === style) return;
  style = next;
  try { localStorage.setItem('conducting-style', style); } catch { /* Not saved; still applies now. */ }
  const active = mode === 'camera' || mode === 'mouse';
  if (active) pause(easy() ? 'Easy style · just move' : 'Conductor style · give a downbeat');
  gestures.reset(); flow.reset(); mouseBeats.reset(); setCue(null); clearHush(); flowWaiting = true;
  updateModeUI();
  if (mode === 'mouse') void play();
}
function onHands(result, now) {
  if (mode !== 'camera') return;
  if (easy()) return onHandsEasy(result, now);
  const state = gestures.process(result, now);
  if (state.dynamics !== undefined && !state.fist) setDynamics(state.dynamics);
  updateCue(state.point, now);
  updateHush(state.pinch, now);
  if (state.articulation !== undefined) setArticulation(state.articulation);
  // A still, raised right hand holds the note; closing it cuts the sound off.
  if (state.fermata) holdFermata();
  if (state.fist) cutoff();
  // Draw the hands on stage, and ring the beat where it was given.
  if (state.right) fx.hand('right', state.right.x, state.right.y);
  if (state.left) fx.hand('left', state.left.x, state.left.y);
  if (state.beat && !state.beat.sub && state.right) fx.beat(state.right.x, state.right.y, state.beat.accent * (.3 + engine.dynamics));
  // Live music: the left hand's height steers the tune (held while pointing) and a left fist turns it minor.
  if (isLive() && state.hands) engine.composer.set({ minor: state.leftFist, ...(state.point ? {} : { contour: state.contour }) });
  if (state.pause === 'fist' && !engine.holding) pause('A moment of silence');
  if (state.pause === 'missing') pause('Hands out of view · waiting for you');
  if (state.beat) void conduct(state.beat);
  if (now - lastStatusUpdate > 200) {
    const hands = state.hands === 2 ? 'Both hands' : 'One hand';
    $('tracking-text').textContent = state.fist ? 'Fist held · open & give a beat to resume'
      : !state.hands ? 'Bring your hands into view'
      : cue ? `${hands} · ${isLive() && cue !== 'timpani' ? `the ${sectionName(cue)} take the tune` : `cueing the ${sectionName(cue)}`}`
      : state.pinch && pinchTarget ? `${hands} · softer, ${sectionName(pinchTarget)}`
      : engine.fermata ? `${hands} · holding the note`
      : isLive() && state.leftFist ? `${hands} · turning to a minor key`
      : `${hands} · ${engine.playing && !engine.holding ? 'you’re conducting' : 'give a downbeat'} · ${trackingSpeed()}`;
    lastStatusUpdate = now;
  }
}

$('camera-button').addEventListener('click', enableCamera);
$('demo-button').addEventListener('click', startMouse);
$('style-easy').addEventListener('click', () => setStyle('easy'));
$('style-conductor').addEventListener('click', () => setStyle('conductor'));
$('play-button').addEventListener('click', () => engine.playing || starting ? pause() : play());
$('restart-button').addEventListener('click', async () => {
  const resume = engine.playing; pause(); engine.restart(); mouseBeats.reset(); gestures.beats.reset(); resetBeatDisplay();
  if (resume) await play(); else $('stage-state').textContent = 'Back to the beginning';
  notify('Back to the beginning. Your next cue awaits.');
});
$('score-select').addEventListener('change', async event => {
  const resume = engine.playing; pause(); engine.setScore(event.target.value); const score = SCORES[engine.scoreId];
  updatePiece(); setTempo(score.tempo); resetBeatDisplay(); mouseBeats.reset(); gestures.beats.reset(); clearHush();
  $('stage-state').textContent = 'A new piece, a fresh start'; if (resume) await play();
});
$('tempo-slider').addEventListener('input', event => setTempo(event.target.value));
$('dynamics-slider').addEventListener('input', event => setDynamics(Number(event.target.value) / 100));
$('mute-button').addEventListener('click', () => {
  engine.setMuted(!engine.muted); $('mute-button').setAttribute('aria-pressed', String(engine.muted));
  $('mute-button').setAttribute('aria-label', engine.muted ? 'Unmute sound' : 'Mute sound');
  $('mute-button').querySelector('use').setAttribute('href', engine.muted ? '#i-muted' : '#i-volume');
  notify(engine.muted ? 'Sound muted. The orchestra is still following you.' : 'Sound on. Let the music in.');
});
scene.addEventListener('pointermove', event => {
  if (mode !== 'mouse') return;
  const rect = scene.getBoundingClientRect(); const x = event.clientX - rect.left; const y = event.clientY - rect.top;
  const baton = scene.querySelector('.mouse-baton'); baton.style.left = `${x}px`; baton.style.top = `${y}px`;
  const now = performance.now(); if (now - mouseMoveTime < 8) return; mouseMoveTime = now;
  const normalized = clamp(y / rect.height, 0, 1);
  if (easy()) {
    setDynamics(flow.move({ pointer: { x: x / rect.width, y: normalized } }, now));
    if (isLive()) { engine.composer.set({ contour: flow.lift(normalized, 16) }); touchNote(); }
    fx.hand('right', x / rect.width, normalized);
    return;
  }
  setDynamics(clamp(1 - normalized * .9, .15, 1));
  if (isLive()) engine.composer.set({ contour: 1 - normalized });
  fx.hand('right', x / rect.width, normalized);
  const beat = mouseBeats.update(normalized, now, x / rect.width);
  if (beat?.articulation != null) setArticulation(engine.articulation + (beat.articulation - engine.articulation) * .5);
  if (beat) { if (!beat.sub) fx.beat(x / rect.width, normalized, beat.accent * (.3 + engine.dynamics)); void conduct(beat); }
});
// Mouse mode: press and hold for a fermata, let go to cut off.
scene.addEventListener('pointerdown', event => { if (mode === 'mouse' && !easy() && event.pointerType === 'mouse' && event.button === 0) holdFermata(); });
window.addEventListener('pointerup', event => { if (mode === 'mouse' && event.pointerType === 'mouse') cutoff(); });
scene.addEventListener('pointerleave', () => mouseBeats.reset());
scene.addEventListener('pointerdown', event => { if (mode === 'mouse' && event.pointerType === 'touch') scene.setPointerCapture(event.pointerId); });
$('guide-button').addEventListener('click', () => $('guide-dialog').showModal());
$('close-guide').addEventListener('click', () => $('guide-dialog').close());
$('guide-done').addEventListener('click', () => $('guide-dialog').close());
$('guide-dialog').addEventListener('click', event => { if (event.target === $('guide-dialog')) { const r = event.target.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) event.target.close(); } });
let traceOn = true;
try { traceOn = localStorage.getItem('hand-trace') !== 'off'; } catch { /* Storage unavailable: trace stays on. */ }
function setTrace(on) {
  traceOn = on; fx.setTrace(on);
  $('trace-button').setAttribute('aria-pressed', String(on));
  $('trace-button').setAttribute('aria-label', on ? 'Hide the trace of your hands on the stage' : 'Show the trace of your hands on the stage');
}
setTrace(traceOn);
$('trace-button').addEventListener('click', () => {
  setTrace(!traceOn);
  try { localStorage.setItem('hand-trace', traceOn ? 'on' : 'off'); } catch { /* Not saved; still applies now. */ }
  notify(traceOn ? 'Hand trace on: your hands draw on the stage.' : 'Hand trace off.');
});
$('fullscreen-button').addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if ($('stage-card').requestFullscreen) await $('stage-card').requestFullscreen();
    else notify('Fullscreen is unavailable in this browser. You can zoom the page instead.');
  } catch { notify('Fullscreen is unavailable here. Try opening this page in its own browser tab.'); }
});
document.addEventListener('fullscreenchange', () => $('fullscreen-button').setAttribute('aria-label', document.fullscreenElement ? 'Exit full screen' : 'Expand the concert hall'));
document.addEventListener('keydown', event => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || $('guide-dialog').open || event.target.closest('input,select,textarea,button,a,[contenteditable]')) return;
  if (event.code === 'Space') { event.preventDefault(); engine.playing || starting ? pause() : void play(); }
  if (event.key.toLowerCase() === 'm') $('mute-button').click();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    const usedCamera = mode === 'camera';
    if (usedCamera) stopCamera();
    pause('Paused while you were away');
    if (usedCamera) message('Your camera was turned off while this tab was hidden. Enable it again when you’re ready.');
  }
});
window.addEventListener('pagehide', () => { actionGeneration++; tracker.stop(); engine.pause(); });

setInterval(() => {
  // A resting mouse sends no events, so the music settles here.
  if (mode === 'mouse' && easy() && flow.lastMove !== null && performance.now() - flow.lastMove > 90) setDynamics(flow.move(flow.positions, performance.now()));
  const holding = engine.holding;
  if (holding !== wasHolding) {
    wasHolding = holding; updateTransport();
    if (holding && !awaitingFirstBeat && !engine.fermata && !/^Cut off/.test($('stage-state').textContent)) $('stage-state').textContent = 'Holding · waiting for your next beat';
  }
  for (const section of SECTIONS) {
    meterLevels[section.id] *= engine.playing ? .87 : .6;
    const level = engine.sectionEnabled[section.id] && !engine.muted ? meterLevels[section.id] : 0;
    meterElements[section.id].forEach((bar,i) => { bar.style.height = `${3 + Math.abs(Math.sin(i * 1.3 + performance.now() / 130)) * level * 19}px`; });
  }
}, 100);
