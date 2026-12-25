// What the puppet does when nobody tells it what to do: breathe, look around, shift the weight,
// nod while talking. And the hop, which has its own score. Units are -1..1 (1 = the limit in the JSON).
import { clamp, drift, hermite, random, softLimit } from './math.js';
import { Spring } from './spring.js';

/** The score of n hops: [time, height (down is +), speed]. Exactly a thrown ball while in the air. */
export function hopKeys(n, { crouch = 60, height = 70, air = .3 }) {
  const v = 4 * height / air, keys = [[0, 0, 0], [.17, crouch, 0]];
  let t = .30;
  for (let i = 0; i < n; i++) {
    keys.push([t, 0, -v], [t + air / 2, -height, 0], [t + air, 0, v]);
    t += air;
    if (i < n - 1) { keys.push([t + .11, crouch * .9, 0]); t += .24; }
  }
  keys.push([t + .13, crouch * .75, 0], [t + .40, -crouch * .06, 0], [t + .62, 0, 0]); // soft landing
  return keys;
}

export class Director {
  constructor(def, seed = 1) {
    this.idle = { breath: .27, weight: true, gaze: true, ...(def.idle || {}) };
    this.hopDef = def.hop || {}; this.rand = random(seed + 7);
    this.t = 0; this.gaze = [0, 0]; this.jitter = [0, 0]; this.head = [0, 0]; this.pending = null; this.headTilt = 0;
    this.nextLook = .8; this.nextJitter = .6; this.nextWeight = 2; this.weight = 0;
    this.look = null;                       // lookAt() puts [x, y] here and wins over the wandering
    this.quiet = 9; this.talking = false; this.average = 0; this.nextAccent = 0; this.away = 0;
    this.body = new Spring(1, .95); this.hop = null; this.y = 0;
  }

  startHop(n) { if (this.hop) return false; this.hop = { t: 0, keys: hopKeys(Math.max(1, n | 0), this.hopDef) }; return true; }

  between(a, b) { return a + this.rand() * (b - a); }

  /** level = voice loudness; yaw = where the head already is. Returns the goals of this step. */
  step(h, level, face, yaw, pitch) {
    this.t += h;
    this.listen(h, level, face);
    const g = this.wander(h);
    // small looks are only eyes; big looks bring the head, a moment later
    const size = Math.hypot(g[0], g[1]), share = size < .25 ? .15 : Math.min(.9, .15 + (size - .25) * 1.4);
    if (!this.pending || this.pending.x !== g[0] || this.pending.y !== g[1]) this.pending = { x: g[0], y: g[1], at: this.t + .12 + this.rand() * .08, tilt: this.talking ? this.between(-.35, .35) : this.between(-.2, .2) };
    if (this.t >= this.pending.at) { this.head = [g[0] * share, g[1] * share]; this.headTilt = this.pending.tilt + g[0] * .25; }
    // the chest follows only when the head stays turned
    this.away = Math.abs(yaw) > .3 ? this.away + h : 0;
    this.body.aim(yaw * (this.away > 1.1 ? .8 : .3)).step(h);
    if (this.hop) {
      this.hop.t += h; this.y = hermite(this.hop.keys, this.hop.t);
      if (this.hop.t > this.hop.keys[this.hop.keys.length - 1][0]) { this.hop = null; this.y = 0; }
    }
    const t = this.t, w = this.weight, calm = this.hop ? 0 : 1;
    return {
      yaw: this.head[0] + drift(t, 3) * .05, pitch: this.head[1] + drift(t * .9, 5) * .06,
      roll: this.headTilt + w * .22 + drift(t * .8, 1) * .1,
      eyeX: clamp((g[0] - yaw) * 1.6 + this.jitter[0], -1, 1), eyeY: clamp((g[1] - pitch) * 1.6 + this.jitter[1], -1, 1),
      sway: w * calm, lean: w * .45 * calm + drift(t, 9) * .08, tilt: -w * calm, bodyYaw: this.body.x,
      breath: (1 - Math.cos(t * Math.PI * 2 * this.idle.breath)) / 2, y: this.y,
    };
  }

  /** Finds phrases and strong syllables in the loudness, so that the nod lands on the word. */
  listen(h, level, face) {
    this.average += (level - this.average) * Math.min(1, h * 2);
    if (level > .08) { if (this.quiet > .3) this.nextLook = Math.min(this.nextLook, .1); this.quiet = 0; } else this.quiet += h;
    this.talking = this.quiet < .6; this.nod = 0; this.nextAccent -= h;
    if (this.nextAccent < 0 && level > Math.max(.34, this.average * 1.25)) {
      this.nextAccent = this.between(.42, .95);          // irregular on purpose: a fixed beat looks like a metronome
      if (this.rand() < .6) { this.nod = -1.5; face.accent = 1; }
    }
  }

  wander(h) {
    if ((this.nextWeight -= h) < 0) {
      this.nextWeight = this.talking ? this.between(2, 5) : this.between(3, 6);
      this.weight = this.idle.weight ? -Math.sign(this.weight || this.rand() - .5) * this.between(.45, 1) : 0;
    }
    if ((this.nextJitter -= h) < 0) { this.nextJitter = this.between(.4, 1.2); this.jitter = [this.between(-.06, .06), this.between(-.04, .04)]; }
    if (this.look) return this.look;
    if (!this.idle.gaze) return [0, 0];
    if ((this.nextLook -= h) < 0) {
      const p = this.rand(), side = this.rand() < .5 ? -1 : 1;
      this.nextLook = this.between(1, 4);
      if (p < (this.talking ? .72 : .5)) this.gaze = [this.between(-.08, .08), this.between(-.05, .08)];   // the camera
      else if (this.talking) this.gaze = [side * this.between(.25, .5), this.between(.2, .5)];              // thinking: up and to the side
      else this.gaze = [side * this.between(.25, .85), this.between(-.35, .3)];
    }
    return this.gaze;
  }
}

/** The spine gives a little under acceleration: hips first, then chest, then head. */
export class Spine {
  constructor() { this.chest = new Spring(3.6, .5); this.head = new Spring(3, .5); }
  step(h, chestAccel, headAccel) {
    return [softLimit(this.chest.step(h, -chestAccel * .7), 12), softLimit(this.head.step(h, -headAccel * .45), 10)];
  }
}
