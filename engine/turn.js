// The head (and, a little, the chest) turns as if it were a soft ball: points that are closer to
// the camera travel more. That is all the "3D" there is, so keep the angles small.
import { lerp, smoothstep } from './math.js';

const BULGE = .9; // how far the middle of the face comes forward, in head radii

/** depth: 0 = skin, + = in front of it (nose, fringe), - = behind (back hair). In head radii. */
export function turnSpec(volume, depth = 0) {
  return {
    cx: volume.center[0], cy: volume.center[1], r: volume.radius, tall: volume.height || volume.radius * 1.25, depth,
    dome: smoothstep(-.6, 0, depth),                       // what is behind the head is flat, not a ball
    follow: lerp(.3, 1, smoothstep(-.6, -.05, depth)),     // and turns only 30%: otherwise the far side collapses
  };
}

/** Moves one rest point. yaw and pitch in radians. out = {x, y}. */
export function turnPoint(s, yaw, pitch, x, y, out) {
  yaw *= s.follow; pitch *= s.follow;
  const dx = x - s.cx, dy = y - s.cy, sy = Math.sin(yaw), sp = Math.sin(pitch);
  const q = Math.abs(dx + .3 * s.r * sy) / s.r, v = Math.abs(dy - .3 * s.r * sp) / s.tall;
  const z = s.r * (BULGE * s.dome * Math.exp(-.8 * q * q * q - .5 * v * v * v) + s.depth);
  out.x = s.cx + dx * Math.cos(yaw) + z * sy;
  out.y = s.cy + dy * Math.cos(pitch) - z * sp;
  return out;
}

/** The rest point that lands on (x, y) at that angle. Lets a 3/4 drawing be authored exactly as it appears. */
export function unturnPoint(s, yaw, pitch, x, y, out) {
  let rx = x, ry = y;
  for (let i = 0; i < 40; i++) {
    turnPoint(s, yaw, pitch, rx, ry, out);
    rx += (x - out.x) * .8; ry += (y - out.y) * .8;
  }
  out.x = rx; out.y = ry;
  return out;
}
