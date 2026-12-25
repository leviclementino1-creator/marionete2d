// Everything that swings. The clock always runs in small fixed steps: a slow computer
// gets more steps per frame, never a bigger step, and that is why springs cannot explode.
import { TAU, angleDiff, clamp, softLimit } from './math.js';

export const STEP = 1 / 240, LONGEST_FRAME = .1;

/** Splits a frame into small steps and calls tick(h) for each one. */
export function eachStep(dt, tick) {
  dt = Number.isFinite(dt) ? clamp(dt, 0, LONGEST_FRAME) : 0;
  const n = Math.ceil(dt / STEP - 1e-6);
  for (let i = 0; i < n; i++) tick(dt / n);
}

export class Spring {
  /** hz = how fast it reacts. damping: 1 = no bounce, .5 = one or two bounces. */
  constructor(hz = 1, damping = .8, x = 0) { this.hz = hz; this.damping = damping; this.x = this.target = x; this.v = 0; }

  aim(value) { if (Number.isFinite(value)) this.target = value; return this; } // a bad value is ignored, not swallowed
  snap(value = this.target) { this.x = this.target = value; this.v = 0; }

  step(h, push = 0) {
    const w = TAU * this.hz;
    this.v += (w * w * (this.target - this.x) - 2 * this.damping * w * this.v + push) * h;
    this.x += this.v * h;
    if (!Number.isFinite(this.x)) this.snap();
    return this.x;
  }
}

/** Measures the acceleration of a moving point, with a ceiling so a jump cut does not kick the hair. */
export class Accelerometer {
  constructor(limit = 9000) { this.limit = limit; this.ax = this.ay = 0; this.last = null; }
  read(x, y, h) {
    const p = this.last;
    if (!p) this.last = { x, y, vx: 0, vy: 0 };
    else {
      const vx = (x - p.x) / h, vy = (y - p.y) / h;
      this.ax = clamp((vx - p.vx) / h, -this.limit, this.limit);
      this.ay = clamp((vy - p.vy) / h, -this.limit, this.limit);
      Object.assign(p, { x, y, vx, vy });
    }
    return this;
  }
}

/**
 * A lock of hair, a scarf tail, a skirt. Each node is its own spring that chases the place where
 * the lock WOULD be if it were stiff: tight at the root, lazy at the tip. The wave appears by itself.
 */
export class Strand {
  constructor({ path, hz = [3.2, .75], damping = .5, drag = .15, gravity = .6, wind = 1, limit = .9, flare = 0, nodes = 8 }) {
    const n = this.n = nodes, points = resample(path, n);
    this.restX = points.map(p => p[0]); this.restY = points.map(p => p[1]);
    this.length = 0;
    for (let i = 1; i <= n; i++) this.length += Math.hypot(this.restX[i] - this.restX[i - 1], this.restY[i] - this.restY[i - 1]);
    Object.assign(this, { damping, drag, gravity, wind, limit, flare });
    this.hz = points.map((_, i) => hz[0] * (hz[1] / hz[0]) ** (i / n));
    const zeros = () => new Float64Array(n + 1);
    this.x = zeros(); this.y = zeros(); this.vx = zeros(); this.vy = zeros();   // simulated nodes
    this.tx = zeros(); this.ty = zeros();                                       // stiff pose, set by the rig
    this.px = zeros(); this.py = zeros();                                       // stiff pose one step ago
    this.outX = zeros(); this.outY = zeros(); this.bend = zeros();              // what the mesh uses
    this.open = new Spring(2.7, .4);
    this.phase = this.restX[0] * .013;                                          // neighbours sway one after the other
    this.ready = false;
  }

  /** tx/ty already hold the stiff pose; angle = how much the parent is rotated right now. */
  step(h, t, angle = 0) {
    const { n, x, y, vx, vy, tx, ty, px, py } = this;
    if (!this.ready || Math.hypot(tx[0] - px[0], ty[0] - py[0]) > this.length) {
      for (let i = 0; i <= n; i++) { x[i] = px[i] = tx[i]; y[i] = py[i] = ty[i]; vx[i] = vy[i] = 0; }
      this.ready = true;
    }
    const c = Math.cos(-angle), s = Math.sin(-angle), gust = this.wind * this.length * .022;
    for (let i = 0; i <= n; i++) {
      const u = i / n, free = clamp((u - .12) / .88), w = TAU * this.hz[i];
      const TX = (tx[i] - px[i]) / h, TY = (ty[i] - py[i]) / h;
      // gravity: the lock wants to hang straight down even when the head tilts
      const dx = tx[i] - tx[0], dy = ty[i] - ty[0], g = this.gravity * free;
      const goalX = tx[i] + g * (dx * c - dy * s - dx) + gust * u * u * (Math.sin(t * 1.15 + this.phase - u) + .5 * Math.sin(t * 2.45 + this.phase * 1.7 - u * 2));
      const goalY = ty[i] + g * (dx * s + dy * c - dy);
      vx[i] += (w * w * (goalX - x[i]) - 2 * this.damping * w * (vx[i] - (1 - this.drag) * TX)) * h;
      vy[i] += (w * w * (goalY - y[i]) - 2 * this.damping * w * (vy[i] - (1 - this.drag) * TY)) * h;
      x[i] += vx[i] * h; y[i] += vy[i] * h;
      if (!Number.isFinite(x[i] + y[i])) { x[i] = tx[i]; y[i] = ty[i]; vx[i] = vy[i] = 0; }
      px[i] = tx[i]; py[i] = ty[i];
      if (i === 0 && this.flare) this.open.aim(softLimit(TY * .0009, 1)).step(h);
    }
  }

  /** Turns the simulated nodes into a bend that keeps the length: the tip travels on an arc. */
  settle() {
    const { n, x, y, tx, ty, outX, outY, bend } = this;
    outX[0] = tx[0]; outY[0] = ty[0]; bend[0] = 0;
    for (let i = 1; i <= n; i++) {
      const sx = tx[i] - tx[i - 1], sy = ty[i] - ty[i - 1], stiff = Math.atan2(sy, sx), len = Math.hypot(sx, sy);
      const d = softLimit(angleDiff(Math.atan2(y[i] - y[i - 1], x[i] - x[i - 1]), stiff), this.limit) * clamp(i * 1.4 / n + .1);
      outX[i] = outX[i - 1] + Math.cos(stiff + d) * len;
      outY[i] = outY[i - 1] + Math.sin(stiff + d) * len;
      bend[i] = d;
    }
    for (let i = 1; i < n; i++) bend[i] = (bend[i] + bend[i + 1]) / 2;
  }

  /** Position of a rest point along the lock: 0 at the root, n at the tip. */
  locate(x, y) {
    let best = Infinity, at = 0;
    for (let i = 0; i < this.n; i++) {
      const ax = this.restX[i], ay = this.restY[i], dx = this.restX[i + 1] - ax, dy = this.restY[i + 1] - ay;
      const u = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy));
      const d = (x - ax - dx * u) ** 2 + (y - ay - dy * u) ** 2;
      if (d < best) { best = d; at = i + u; }
    }
    return at;
  }
}

/** n+1 points at equal distance along a polyline. */
export function resample(path, n) {
  const at = [0];
  for (let i = 1; i < path.length; i++) at.push(at[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const total = at[at.length - 1], out = [];
  for (let k = 0, i = 0; k <= n; k++) {
    const s = total * k / n;
    while (i < path.length - 2 && at[i + 1] < s) i++;
    const u = (s - at[i]) / (at[i + 1] - at[i] || 1);
    out.push([path[i][0] + (path[i + 1][0] - path[i][0]) * u, path[i][1] + (path[i + 1][1] - path[i][1]) * u]);
  }
  return out;
}
