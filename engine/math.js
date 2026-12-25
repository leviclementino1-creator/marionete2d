// Small helpers shared by every module. No DOM here.
export const TAU = Math.PI * 2;
export const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-9)); return t * t * (3 - 2 * t); };

/** Starts slow, runs, lands slow: the way a real arm travels (zero speed and acceleration at both ends). */
export const minJerk = t => { t = clamp(t); return t * t * t * (10 - 15 * t + 6 * t * t); };

/** One soft bump: 0 at both ends, 1 at the peak. */
export const bump = t => (t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t) ** 2);

/** Follows v, but never goes past max (approaches it gently instead of hitting a wall). */
export const softLimit = (v, max) => max * Math.tanh(v / max);

/** Shortest way from angle b to angle a. */
export const angleDiff = (a, b) => { const d = (a - b) % TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };

/** Curve through keys [time, value, speed]: position AND speed match at each key, so motion never stalls. */
export function hermite(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t0, a, va] = keys[i - 1], [t1, b, vb] = keys[i];
    if (t > t1) continue;
    const h = t1 - t0, u = (t - t0) / h, w = 1 - u;
    return a * (1 + 2 * u) * w * w + va * h * u * w * w + b * u * u * (3 - 2 * u) - vb * h * u * u * w;
  }
  return keys[keys.length - 1][1];
}

/** Repeatable random numbers: the same seed always gives the same show (tests, contact sheets). */
export function random(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Slow wandering between -1 and 1 that never visibly repeats. */
export const drift = (t, seed = 0) => (Math.sin(t * .73 + seed) + Math.sin(t * 1.21 + seed * 2.3) * .6 + Math.sin(t * .37 + seed * 4.1) * .8) / 2.4;

/** Two-bone reach: where the elbow goes so that a hand at (wx, wy) is attached. bend = +1 or -1. */
export function reach(sx, sy, wx, wy, upper, lower, bend) {
  const dx = wx - sx, dy = wy - sy;
  const d = clamp(Math.hypot(dx, dy), Math.abs(upper - lower) + 1, upper + lower - .5);
  const a = Math.atan2(dy, dx) + bend * Math.acos(clamp((upper * upper + d * d - lower * lower) / (2 * upper * d), -1, 1));
  return [sx + Math.cos(a) * upper, sy + Math.sin(a) * upper];
}
