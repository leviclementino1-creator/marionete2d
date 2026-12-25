// Blink, gaze, eyelids, eyebrows, mouth shapes and expressions.
import { clamp, lerp, random, smoothstep } from './math.js';
import { Spring } from './spring.js';

const CLOSE = .075, SHUT = .05, OPEN = .15; // a blink closes twice as fast as it opens
const LID_SHUT_AT = .86;                    // the lids meet near the bottom of the eye, not in the middle

export class Face {
  constructor(def, seed = 1) {
    this.def = def;
    this.rand = random(seed);
    this.expressions = { neutral: {}, ...(def.expressions || {}) };
    this.name = 'neutral'; this.now = this.expressions.neutral; this.age = 99;
    this.eyesDrawing = 'open';
    this.blinkAt = 1.2; this.blinkT = -1; this.shut = 0; this.manualBlink = null;
    this.brow = new Spring(4, .7); this.tilt = new Spring(4, .7); this.squint = new Spring(5, .9);
    this.wide = new Spring(5, .8, 1); this.pupil = new Spring(5, .8, 1);
    this.level = 0; this.target = 0; this.tone = .5; this.heard = 1e9;
    this.mouthName = def.mouth?.rest; this.mouthAge = 0; this.group = 'rest'; this.accent = 0;
    this.shown = {}; // opacity of the layers that expressions turn on (blush, tears...)
    for (const e of Object.values(this.expressions)) for (const k of Object.keys(e.show || {})) this.shown[k] = 0;
  }

  express(name) {
    if (!this.expressions[name]) return false;
    if (name === this.name) return true;
    this.name = name; this.now = this.expressions[name]; this.age = 0;
    // a new eye drawing is swapped while the eyes are shut: nobody sees the jump
    if ((this.now.eyes || 'open') !== this.eyesDrawing && this.blinkT < 0) this.blinkT = 0;
    return true;
  }

  /** level 0..1 = how loud. tone 0..1 = dark sound ("oh") to bright sound ("ee"). */
  speak(level, tone = .5) { if (Number.isFinite(level)) { this.target = clamp(level); this.heard = 0; } if (Number.isFinite(tone)) this.tone = clamp(tone); }

  /** An expression arrives strong and then relaxes: a face frozen at 100% looks like a mask. */
  get strength() { return .65 + .45 * Math.exp(-Math.max(0, this.age - .35) * 1.6); }

  step(h) {
    this.age += h; this.heard += h; this.mouthAge += h;
    const e = this.now, k = this.strength;
    this.brow.aim((e.brow?.y || 0) * k - 4 * this.accent).step(h);
    this.tilt.aim((e.brow?.tilt || 0) * k).step(h);
    this.squint.aim((e.smile || 0) * k).step(h);
    this.wide.aim(e.open ?? 1).step(h);
    this.pupil.aim(e.pupil ?? 1).step(h);
    this.accent *= Math.exp(-h * 6);
    for (const name in this.shown) this.shown[name] += ((e.show?.[name] || 0) - this.shown[name]) * Math.min(1, h * 7);
    // blink
    if (this.blinkT < 0 && (this.blinkAt -= h) < 0) this.blinkT = 0;
    if (this.blinkT >= 0) {
      const t = this.blinkT += h;
      this.shut = t < CLOSE ? smoothstep(0, 1, t / CLOSE) : t < CLOSE + SHUT ? 1 : 1 - smoothstep(0, 1, (t - CLOSE - SHUT) / OPEN);
      if (t >= CLOSE) this.eyesDrawing = e.eyes || 'open';
      if (t > CLOSE + SHUT + OPEN) { this.blinkT = -1; this.shut = 0; this.blinkAt = this.rand() < .18 ? .08 : 1.8 + this.rand() * 3.6; } // sometimes twice in a row
    }
    // mouth: opens fast, closes a little slower; no news from the voice for a while = silence
    const goal = this.heard > .4 ? 0 : this.target;
    this.level += (goal - this.level) * Math.min(1, h * (goal > this.level ? 38 : 26));
    if (!Number.isFinite(this.level)) this.level = 0;
    this.pickMouth();
  }

  pickMouth() {
    const m = this.def.mouth;
    if (!m) return;
    const l = this.level, rest = this.now.mouth || m.rest;
    const group = l < .06 ? 'rest' : l < .22 ? 'small' : l < .55 ? 'mid' : 'big';
    if (group === 'rest') { if (this.group !== 'rest' || this.mouthName !== rest) { this.mouthName = rest; this.group = 'rest'; this.mouthAge = 0; } return; }
    // a new shape when the loudness changes group, or after a syllable; never every frame
    if (group === this.group ? this.mouthAge < .17 : this.mouthAge < .06) return;
    const list = m[group] || m.mid || [rest], pick = this.tone < .38 ? 0 : this.tone > .62 ? list.length - 1 : (this.rand() * list.length) | 0;
    this.mouthName = list[pick]; this.group = group; this.mouthAge = 0;
  }

  /** How much the open mouth is stretched right now: the same drawing breathes with the volume. */
  get mouthScale() { return this.group === 'rest' ? 1 : clamp(.66 + this.level * .55, .66, 1.1); }

  /** Eyelids, in canvas pixels, for the column x of an eye. edge(x) = [top, bottom] of the white. */
  lids(edge, x) {
    const [top, bottom] = edge(x), shut = this.manualBlink ?? this.shut, smile = this.squint.x;
    const open = clamp((1 - shut) * lerp(1, clamp(this.wide.x, .2, 1.15), .9), 0, 1.1);
    const low = bottom - (bottom - top) * clamp(.09 * smile, -.02, .16);
    return [lerp(lerp(top, bottom, LID_SHUT_AT), top, open), low, top, bottom];
  }

  get closed() { return (this.manualBlink ?? this.shut) > .8; }
}

