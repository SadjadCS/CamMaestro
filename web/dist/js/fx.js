import { SECTIONS } from './scores.js';
import { playersOf } from './orchestra.js';

const HAND_COLORS = { right: [243, 223, 168], left: [176, 228, 196] };
/** How long a hand's path stays drawn on the stage. */
const TRAIL_MS = 2600;
const hexToRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const SECTION_COLORS = Object.fromEntries(SECTIONS.map(s => [s.id, hexToRgb(s.color).map(c => Math.min(255, c + 70))]));

/**
 * A light layer over the stage that makes the conducting visible: each hand leaves a glowing
 * ribbon, every beat sends out a ring from the hand that gave it, and notes rise as sparks
 * from the musicians who play them. It only animates while there is something to show.
 */
export class StageFX {
  constructor(scene) {
    this.scene = scene;
    this.canvas = document.createElement('canvas'); this.canvas.className = 'stage-fx'; this.canvas.setAttribute('aria-hidden', 'true');
    scene.append(this.canvas);
    this.context = this.canvas.getContext('2d');
    this.trails = { right: [], left: [] }; this.rings = []; this.sparks = []; this.frameId = null; this.trace = true;
    this.calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    new ResizeObserver(() => this.resize()).observe(scene);
    this.resize();
  }
  resize() {
    const rect = this.scene.getBoundingClientRect(); this.ratio = Math.min(2, window.devicePixelRatio || 1);
    this.width = rect.width; this.height = rect.height;
    this.canvas.width = Math.round(rect.width * this.ratio); this.canvas.height = Math.round(rect.height * this.ratio);
    // The stage drawing is 1000×568 and letterboxed inside the scene.
    this.stageScale = Math.min(rect.width / 1000, rect.height / 568);
    this.stageLeft = (rect.width - 1000 * this.stageScale) / 2; this.stageTop = (rect.height - 568 * this.stageScale) / 2;
  }
  /** A hand (or the mouse) at x, y in 0–1 across the stage. */
  hand(id, x, y) {
    if (!this.trace) return;
    const now = performance.now(); const trail = this.trails[id];
    trail.push({ x: x * this.width, y: y * this.height, time: now });
    if (trail.length > 240) trail.shift();
    this.wake();
  }
  /** A conducted beat at x, y (0–1); `strength` runs from about 0.2 (soft) to 1.3 (accented). */
  beat(x, y, strength = 1) {
    if (this.calm) return;
    this.rings.push({ x: x * this.width, y: y * this.height, time: performance.now(), strength });
    this.wake();
  }
  /** A note from one of a section's musicians; louder notes throw brighter sparks. */
  note(section, level) {
    if (this.calm || this.sparks.length > 90 || document.hidden) return;
    const players = playersOf(section); const [px, py] = players[Math.floor(Math.random() * players.length)];
    this.sparks.push({
      x: this.stageLeft + (px + (Math.random() - .5) * 26) * this.stageScale, y: this.stageTop + (py - 62) * this.stageScale,
      drift: (Math.random() - .5) * 26, rise: 46 + Math.random() * 40 + level * 50, size: 1.4 + level * 3.2,
      color: SECTION_COLORS[section], time: performance.now(), life: 900 + Math.random() * 700, level,
    });
    this.wake();
  }
  /** Shows or hides the path each hand draws across the stage. */
  setTrace(on) { this.trace = !!on; if (!on) this.clear(); this.wake(); }
  clear() { this.trails.right.length = this.trails.left.length = 0; }
  wake() { this.frameId ??= requestAnimationFrame(this.draw); }
  draw = () => {
    this.frameId = null;
    const ctx = this.context; const now = performance.now(); let alive = false;
    ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    for (const [id, trail] of Object.entries(this.trails)) {
      while (trail.length && now - trail[0].time > TRAIL_MS) trail.shift();
      if (!trail.length) continue;
      alive = true;
      const [r, g, b] = HAND_COLORS[id];
      // The ribbon tapers and fades toward its tail; a wide soft pass under a thin bright one makes it glow.
      for (let i = 1; i < trail.length; i++) {
        // The newest part is brightest; the rest lingers as a fine line so the whole gesture can be read.
        const fresh = (1 - (now - trail[i].time) / TRAIL_MS) ** 1.6;
        ctx.beginPath(); ctx.moveTo(trail[i - 1].x, trail[i - 1].y); ctx.lineTo(trail[i].x, trail[i].y);
        ctx.strokeStyle = `rgba(${r},${g},${b},${fresh * .16})`; ctx.lineWidth = 3 + fresh * 15; ctx.stroke();
        ctx.strokeStyle = `rgba(${r},${g},${b},${fresh * .8})`; ctx.lineWidth = .6 + fresh * 2.6; ctx.stroke();
      }
      const head = trail.at(-1); const presence = Math.max(0, 1 - (now - head.time) / 500);
      const glow = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, 26);
      glow.addColorStop(0, `rgba(${r},${g},${b},${.75 * presence})`); glow.addColorStop(.25, `rgba(${r},${g},${b},${.3 * presence})`); glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(head.x, head.y, 26, 0, Math.PI * 2); ctx.fill();
    }

    this.rings = this.rings.filter(ring => now - ring.time < 750);
    for (const ring of this.rings) {
      alive = true;
      const age = (now - ring.time) / 750; const eased = 1 - (1 - age) ** 3;
      ctx.beginPath(); ctx.arc(ring.x, ring.y, 10 + eased * (40 + ring.strength * 70), 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(247,226,170,${(1 - age) ** 2 * Math.min(.85, .3 + ring.strength * .45)})`; ctx.lineWidth = 1 + (1 - age) * 2.5 * ring.strength; ctx.stroke();
    }

    this.sparks = this.sparks.filter(spark => now - spark.time < spark.life);
    for (const spark of this.sparks) {
      alive = true;
      const age = (now - spark.time) / spark.life; const [r, g, b] = spark.color;
      const x = spark.x + spark.drift * age + Math.sin(age * 5 + spark.rise) * 4; const y = spark.y - spark.rise * (1 - (1 - age) ** 2);
      const alpha = Math.min(1, age * 8) * (1 - age) ** 1.5 * (.35 + spark.level * .65);
      ctx.fillStyle = `rgba(${r},${g},${b},${alpha * .22})`; ctx.beginPath(); ctx.arc(x, y, spark.size * 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`; ctx.beginPath(); ctx.arc(x, y, spark.size * (1 - age * .5), 0, Math.PI * 2); ctx.fill();
    }
    if (alive) this.wake();
  };
}
