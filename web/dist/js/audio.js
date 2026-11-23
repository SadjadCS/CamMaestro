import { SECTIONS, SCORES, scoreEvents } from './scores.js';
import { clamp } from './gestures.js';
import { BeatClock } from './beat-clock.js';
import { Composer } from './composer.js';

const PROFILES = {
  violins: { harmonics: [0,1,.55,.35,.25,.17,.12,.08,.055,.04], attack:.07, release:.3, gain:.10, cutoff:4900 },
  cellos: { harmonics: [0,1,.6,.42,.25,.16,.08,.05], attack:.08, release:.34, gain:.17, cutoff:2000 },
  flutes: { harmonics: [0,1,.18,.08,.04,.015], attack:.06, release:.2, gain:.17, cutoff:7000 },
  clarinets: { harmonics: [0,1,.04,.4,.02,.15,.01,.06], attack:.025, release:.09, gain:.14, cutoff:4000 },
  brass: { harmonics: [0,1,.6,.35,.2,.1,.07,.04,.02], attack:.11, release:.2, gain:.12, cutoff:2700 },
};
/** Notes speak sooner than a real section would, so the sound lands with the gesture. */
const ATTACK_SCALE = .55;
/** Matches the original mezzo-forte loudness; fortissimo now has headroom above it. */
const MASTER_GAIN = 1.2;
/** Expression spans about 22 dB, from a hushed pianissimo (0.15) to a full fortissimo (1). */
const levelGain = dynamics => 10 ** ((dynamics - 1) * 1.1);
/**
 * A concert-hall impulse: a short pre-delay, a few early reflections, then a three-second tail
 * that grows darker as it fades (each channel differs, which gives the hall its width).
 */
function hallImpulse(context) {
  const rate = context.sampleRate; const length = Math.floor(rate * 3);
  const impulse = context.createBuffer(2, length, rate); const preDelay = Math.floor(rate * .018);
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel); let low = 0;
    for (let i = preDelay; i < length; i++) {
      const t = (i - preDelay) / rate;
      // The low-pass closes over time, so the tail loses its highs the way a real room does.
      low += ((Math.random() * 2 - 1) - low) * Math.max(.06, .7 * Math.exp(-t * 1.6));
      data[i] = low * Math.exp(-t * 2.3);
    }
    for (const [ms, level] of channel ? [[11, .5], [23, .38], [37, .3], [53, .2]] : [[13, .5], [19, .4], [41, .28], [59, .2]]) data[preDelay + Math.floor(rate * ms / 1000)] += level * (ms % 2 ? 1 : -1) * .12;
  }
  return impulse;
}
const stepsIn = id => SCORES[id].bars * SCORES[id].beats * 2;

export class OrchestraAudio {
  constructor(onBeat) {
    this.onBeat = onBeat; this.context = null; this.playing = false;
    this.tempo = SCORES.live.tempo; this.dynamics = .65; this.scoreId = 'live'; this.composer = new Composer();
    this.muted = false; this.sectionEnabled = Object.fromEntries(SECTIONS.map(s => [s.id, true])); this.cue = null; this.hushed = new Set();
    // How notes are played: 0 = short and detached (staccato), 1 = long and joined (legato).
    this.articulation = .6; this.fermata = false; this.fermataVoices = []; this.recent = {};
    // While following, the music only moves forward on the conductor's beats.
    this.clock = new BeatClock(stepsIn(this.scoreId), 60 / this.tempo); this.following = false;
    this.pendingAccent = 1; this.beatAccent = 1;
    this.voices = new Set(); this.uiTimers = new Set(); this.timer = null; this.lastAudibleStep = -1; this.lastTouch = -Infinity;
  }
  async prepare() {
    if (!this.context) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) throw new Error('This browser does not support Web Audio. Try a recent version of Chrome, Safari, or Edge.');
      this.build(new Context({ latencyHint: 'interactive' }));
    }
    if (this.context.state === 'suspended') await this.context.resume();
    if (this.context.state !== 'running') throw new Error('Sound is suspended. Tap play again to enable audio.');
  }
  /**
   * Mixing graph: sections → bus (+ reverb) → compressor → expression → master.
   * Expression sits after the compressor so the compressor can never flatten the dynamics.
   */
  build(context) {
    this.context = context;
    this.lastTouch = -Infinity;
    this.master = context.createGain(); this.master.gain.value = this.muted ? 0 : MASTER_GAIN;
    this.expression = context.createGain(); this.expression.gain.value = levelGain(this.dynamics);
    this.compressor = context.createDynamicsCompressor();
    this.compressor.threshold.value = -16; this.compressor.knee.value = 12; this.compressor.ratio.value = 3;
    this.compressor.attack.value = .008; this.compressor.release.value = .25;
    const bus = context.createGain();
    bus.connect(this.compressor); this.compressor.connect(this.expression); this.expression.connect(this.master); this.master.connect(context.destination);
    this.reverb = context.createConvolver();
    this.reverb.buffer = hallImpulse(context);
    const wet = context.createGain(); wet.gain.value = .27;
    this.reverb.connect(wet); wet.connect(bus);
    this.channels = {}; this.waves = {};
    for (const section of SECTIONS) {
      const gain = context.createGain(); gain.gain.value = this.channelLevel(section.id);
      const pan = context.createStereoPanner(); pan.pan.value = section.pan;
      gain.connect(pan); pan.connect(bus); pan.connect(this.reverb); this.channels[section.id] = gain;
      if (PROFILES[section.id]) { const h = PROFILES[section.id].harmonics; this.waves[section.id] = context.createPeriodicWave(new Float32Array(h.length), new Float32Array(h)); }
    }
  }
  async start() {
    await this.prepare();
    if (this.playing) return;
    this.playing = true; this.pendingAccent = 1;
    this.clock.start(this.context.currentTime, this.following);
    this.schedule(); this.timer = setInterval(() => this.schedule(), 25);
  }
  schedule() {
    if (!this.playing) return;
    const now = this.context.currentTime;
    for (const { step, time } of this.clock.advance(now, now + .12)) {
      // A conducted beat's accent colours that beat (and its off-beat) only.
      if (step % 2 === 0) { this.beatAccent = this.pendingAccent; this.pendingAccent = 1; }
      const events = this.eventsFor(step);
      for (const event of events) {
        this.note(event, time, this.clock.period, this.beatAccent);
        // Remember what each section played last, so a fermata knows which notes to hold.
        if (event.section === 'timpani') continue;
        if (this.recent[event.section]?.step !== step) this.recent[event.section] = { step, time, end: time, events: [] };
        const recent = this.recent[event.section];
        recent.events.push(event); recent.end = Math.max(recent.end, time + event.duration * this.clock.period);
      }
      const timer = setTimeout(() => {
        this.uiTimers.delete(timer);
        if (this.playing) { this.lastAudibleStep = step; this.onBeat?.(step, events); }
      }, Math.max(0, (time - now) * 1000));
      this.uiTimers.add(timer);
    }
  }
  /** The live piece is composed as it plays (a cued section takes the tune); the others are read from their score. */
  eventsFor(step) {
    return SCORES[this.scoreId].live ? this.composer.events(step, { energy: this.dynamics, lead: this.cue }) : scoreEvents(this.scoreId, step);
  }
  /**
   * A beat from the conductor, timed in performance.now() milliseconds. The music moves onto it
   * and may then play one more beat before waiting for the next. Returns false unless following.
   */
  conductBeat({ time = performance.now(), accent = 1 } = {}) {
    if (!this.playing || !this.following) return false;
    const now = this.context.currentTime;
    this.pendingAccent = accent;
    // The beat after a fermata: the held notes let go as the music moves on.
    this.releaseFermata(.09);
    this.clock.conduct(now - Math.max(0, performance.now() - time) / 1000, now);
    this.schedule();
    return true;
  }
  /**
   * Easy style, live piece: if the hand has moved to a new note, it sounds immediately instead of
   * waiting for the next beat. Returns the note played, or null.
   */
  touch() {
    if (!this.playing || this.following || !SCORES[this.scoreId].live) return null;
    const now = this.context.currentTime;
    // At most nine notes a second, so a fast sweep becomes a run rather than a smear.
    if (now - this.lastTouch < .11) return null;
    const event = this.composer.touch(this.cue);
    if (!event) return null;
    this.lastTouch = now;
    this.note(event, now + .004, this.clock.period, 1);
    return event;
  }
  /** A subdivision from the conductor: it re-times the coming beat without playing one. */
  conductSub({ time = performance.now() } = {}) {
    if (!this.playing || !this.following) return false;
    const now = this.context.currentTime;
    const moved = this.clock.subdivide(now - Math.max(0, performance.now() - time) / 1000, now);
    this.schedule();
    return moved;
  }
  /**
   * Fermata: the music stops moving and every section sustains the note it is on, until the
   * next beat or a cutoff. Returns false when there is nothing to hold.
   */
  holdFermata() {
    if (!this.playing || !this.following || this.fermata) return false;
    const now = this.context.currentTime; const since = this.clock.lastBeatTime - .01;
    const sounding = Object.values(this.recent).filter(recent => recent.time >= since || recent.end > now);
    if (!sounding.length) return false;
    this.clock.hold(); this.fermata = true;
    for (const recent of sounding) for (const event of recent.events) this.note(event, now, this.clock.period, 1, true);
    return true;
  }
  releaseFermata(fade = .09) {
    if (!this.fermata) return;
    this.fermata = false;
    const now = this.context.currentTime;
    for (const voice of this.fermataVoices) this.silence(voice, now, fade);
    this.fermataVoices = [];
  }
  /** Cutoff: everything sounding stops at once and the orchestra waits, ready, for the next beat. */
  cutoff() {
    if (!this.playing || !this.following) return false;
    const now = this.context.currentTime;
    this.clock.hold(); this.fermata = false; this.fermataVoices = [];
    for (const voice of this.voices) this.silence(voice, now, .03);
    return true;
  }
  silence(voice, now, fade) {
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setTargetAtTime(.0001, now, fade);
    for (const source of voice.sources) { try { source.stop(now + fade * 6 + .02); } catch { /* Already ended. */ } }
  }
  /** True while following and the orchestra has caught up with the conductor's last beat. */
  get holding() { return this.playing && this.following && this.clock.waiting(this.context.currentTime); }
  /** Soft passages thin out the brass and timpani; loud ones bring them forward. */
  colour(section) {
    const d = this.dynamics;
    if (section === 'brass') return .25 + 1.2 * d * d;
    if (section === 'timpani') return .3 + .9 * d * d;
    return .8 + .3 * d;
  }
  /** Sounds one note. `held` sustains it until it is released (a fermata) instead of for its written length. */
  note({ section, note, duration, velocity: written }, time, secondsPerBeat, accent = 1, held = false) {
    if (held && section === 'timpani') return;
    if (!this.sectionEnabled[section]) return;
    const velocity = written * this.colour(section) * accent;
    const context = this.context;
    const frequency = 440 * Math.pow(2, (note - 69) / 12);
    const gain = context.createGain(); const sources = []; const nodes = [gain];
    let end;
    if (section === 'timpani') {
      const osc = context.createOscillator(); osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency * 1.6, time); osc.frequency.exponentialRampToValueAtTime(frequency, time + .055);
      gain.gain.setValueAtTime(.0001, time); gain.gain.linearRampToValueAtTime(velocity * .43, time + .008); gain.gain.exponentialRampToValueAtTime(.0001, time + .8);
      osc.connect(gain); sources.push(osc); end = time + .85;
      const overtone = context.createOscillator(); const overtoneGain = context.createGain();
      overtone.frequency.value = frequency * 2.4; overtoneGain.gain.value = .2;
      overtone.connect(overtoneGain); overtoneGain.connect(gain); sources.push(overtone); nodes.push(overtoneGain);
    } else {
      const profile = PROFILES[section];
      // Articulation: staccato shortens notes to under half their length, legato lets them overlap.
      // Long held notes are left mostly alone.
      const a = this.articulation;
      const shape = a < .6 ? .45 + a / .6 * .55 : 1 + (a - .6) / .4 * .08;
      const shaped = shape + (1 - shape) * clamp((duration - 1.5) / 1.5, 0, 1);
      const length = held ? Infinity : Math.max(.09, duration * secondsPerBeat * shaped);
      // Loud notes speak quickly; soft ones swell in. A fermata fades in under the note it takes over.
      const attack = held ? .22 : Math.min(profile.attack * (1.35 - .6 * this.dynamics) * (.64 + .6 * a) * ATTACK_SCALE, length * .3);
      const release = profile.release * (a < .6 ? .6 + a / .6 * .4 : 1 + (a - .6) * 1.5);
      end = held ? null : time + length + release;
      const filter = context.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = profile.cutoff * (.45 + this.dynamics * .8); filter.Q.value = .3;
      filter.connect(gain); nodes.push(filter);
      const amplitude = profile.gain * velocity;
      gain.gain.setValueAtTime(.0001, time); gain.gain.linearRampToValueAtTime(amplitude, time + attack);
      gain.gain.setTargetAtTime(amplitude * .82, time + attack, .13);
      if (!held) {
        gain.gain.setValueAtTime(amplitude * .82, time + length);
        gain.gain.exponentialRampToValueAtTime(.0001, end);
      }
      // Several slightly detuned players per string note give the section its shimmer.
      const detunes = section === 'violins' ? [-7, 0, 7] : section === 'cellos' ? [-4, 4] : [0];
      const oscillators = [];
      for (const detune of detunes) {
        const osc = context.createOscillator(); osc.setPeriodicWave(this.waves[section]); osc.frequency.value = frequency; osc.detune.value = detune;
        const voiceGain = context.createGain(); voiceGain.gain.value = 1 / detunes.length;
        osc.connect(voiceGain); voiceGain.connect(filter); sources.push(osc); nodes.push(voiceGain); oscillators.push(osc);
      }
      // Vibrato blooms in after the note has started, as a player's would, and only on notes long enough to sing.
      if (length > .3 && (section === 'violins' || section === 'flutes' || section === 'cellos')) {
        const vibrato = context.createOscillator(); const depth = context.createGain(); depth.gain.value = 0;
        vibrato.frequency.value = section === 'cellos' ? 4.8 : 5.4;
        depth.gain.setValueAtTime(0, time + .1); depth.gain.linearRampToValueAtTime(section === 'flutes' ? 4 : 8, time + .38);
        vibrato.connect(depth); for (const osc of oscillators) depth.connect(osc.detune);
        sources.push(vibrato); nodes.push(depth);
      }
    }
    gain.connect(this.channels[section]);
    const voice = { sources, nodes, gain };
    this.voices.add(voice);
    if (held) this.fermataVoices.push(voice);
    sources[0].onended = () => { sources.forEach(source => source.disconnect()); nodes.forEach(node => node.disconnect()); this.voices.delete(voice); };
    sources.forEach(source => { source.start(time); if (end !== null) source.stop(end + .03); });
  }
  pause() {
    if (!this.playing) return;
    this.playing = false; clearInterval(this.timer); this.timer = null;
    for (const timer of this.uiTimers) clearTimeout(timer);
    this.uiTimers.clear();
    const length = stepsIn(this.scoreId);
    this.clock.step = (this.lastAudibleStep + 1 + length) % length;
    const now = this.context.currentTime;
    this.fermata = false; this.fermataVoices = []; this.recent = {};
    for (const voice of this.voices) this.silence(voice, now, .025);
  }
  restart() { this.pause(); this.clock.step = 0; this.lastAudibleStep = -1; this.composer.reset(); }
  setArticulation(value) { this.articulation = clamp(Number(value), 0, 1); }
  setScore(id) { if (!SCORES[id]) return; this.restart(); this.scoreId = id; this.clock.length = stepsIn(id); this.setTempo(SCORES[id].tempo); }
  setTempo(bpm) { this.tempo = clamp(Number(bpm), 40, 200); this.clock.setPeriod(60 / this.tempo, this.context?.currentTime ?? 0); }
  setFollowing(following) { this.following = following; if (this.playing) this.clock.setFollowing(following); }
  setDynamics(value) { this.dynamics = clamp(Number(value), .15, 1); if (this.context) this.expression.gain.setTargetAtTime(levelGain(this.dynamics), this.context.currentTime, .035); }
  setMuted(muted) { this.muted = muted; if (this.context) this.master.gain.setTargetAtTime(muted ? 0 : MASTER_GAIN, this.context.currentTime, .03); }
  /** A cued section steps forward while the rest of the orchestra makes room. */
  channelLevel(id) {
    if (!this.sectionEnabled[id]) return 0;
    if (id === this.cue) return 1.7;
    return (this.cue ? .55 : 1) * (this.hushed.has(id) ? .35 : 1);
  }
  /** A hushed section plays well under the others until it is released. */
  setHush(id, hushed) { if (!(id in this.sectionEnabled)) return; if (hushed) this.hushed.add(id); else this.hushed.delete(id); this.applyChannels(); }
  applyChannels() { if (this.context) for (const id of Object.keys(this.channels)) this.channels[id].gain.setTargetAtTime(this.channelLevel(id), this.context.currentTime, .06); }
  setSection(id, enabled) { if (!(id in this.sectionEnabled)) return; this.sectionEnabled[id] = enabled; this.applyChannels(); }
  setCue(id) { this.cue = id in this.sectionEnabled ? id : null; this.applyChannels(); }
  async dispose() { this.pause(); if (this.context) await this.context.close(); }
}
