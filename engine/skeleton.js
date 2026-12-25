// Bones and skinning. A bone has a pivot; its pose is: where the pivot is now, how much it
// rotated, and how much it got shorter (s) or thicker (g) because it points at the camera.
import { angleDiff, smoothstep } from './math.js';

export class Skeleton {
  constructor(defs) {
    this.bones = {};
    for (const [name, d] of Object.entries(defs)) this.bones[name] = { name, parent: d.parent || null, ax: d.at[0], ay: d.at[1], tip: d.tip || null, soft: d.soft ?? 40, x: d.at[0], y: d.at[1], a: 0, s: 1, g: 1 };
    const list = Object.values(this.bones);
    for (const b of list) {
      if (b.parent && !this.bones[b.parent]) throw new Error(`bone "${b.name}": parent "${b.parent}" does not exist`);
      const child = list.find(c => c.parent === b.name), up = this.bones[b.parent];
      const [tx, ty] = b.tip || (child ? [child.ax, child.ay] : up ? [2 * b.ax - up.ax, 2 * b.ay - up.ay] : [b.ax, b.ay - 100]);
      b.length = Math.hypot(tx - b.ax, ty - b.ay) || 1;
      b.ux = (tx - b.ax) / b.length; b.uy = (ty - b.ay) / b.length;
      b.rest = Math.atan2(b.uy, b.ux);
    }
  }

  get(name) { const b = this.bones[name]; if (!b) throw new Error(`bone "${name}" does not exist`); return b; }

  root(name) { // which part of the body a bone belongs to: 'head', 'body' or 'limb'
    if (this.limbs?.has(name)) return 'limb';
    for (let b = this.get(name); b; b = this.bones[b.parent]) if (b.name === 'head') return 'head';
    return 'body';
  }

  /** Moves a point with one bone. */
  apply(b, x, y, out) {
    let dx = x - b.ax, dy = y - b.ay;
    const t = (dx * b.ux + dy * b.uy) * b.s, n = (dy * b.ux - dx * b.uy) * b.g;
    dx = t * b.ux - n * b.uy; dy = t * b.uy + n * b.ux;
    const c = Math.cos(b.a), s = Math.sin(b.a);
    out.x = b.x + dx * c - dy * s; out.y = b.y + dx * s + dy * c;
    return out;
  }

  /** Puts a limb (three bones + tip) on four joints [[x,y]...]. */
  poseLimb(bones, joints) {
    bones.forEach((b, i) => {
      const [x0, y0] = joints[i], [x1, y1] = joints[i + 1];
      b.x = x0; b.y = y0;
      b.a = angleDiff(Math.atan2(y1 - y0, x1 - x0), b.rest);
      b.s = Math.hypot(x1 - x0, y1 - y0) / b.length;
    });
  }
}

/** A list of rest joints becomes bones of their own: gesture drawings bring their own skeleton. */
export function limbFromJoints(joints, soft = [40, 24], girth = [1, 1, 1]) {
  const defs = {};
  for (let i = 0; i < 3; i++) defs[i] = { at: joints[i], tip: joints[i + 1], parent: i ? String(i - 1) : undefined, soft: soft[i - 1] };
  return new Skeleton(defs).list(girth);
}
Skeleton.prototype.list = function (girth) { return Object.values(this.bones).map((b, i) => Object.assign(b, { g: girth[i] ?? 1, girth: girth[i] ?? 1 })); };

/** Which joint each point follows (j) and how far it already belongs to the next bone (w). */
export function bindPoints(bones, x, y) {
  const n = x.length, joint = new Uint8Array(n), weight = new Float32Array(n);
  if (bones.length < 2) return { joint, weight };
  const planes = bones.slice(1).map((b, i) => {
    const mx = bones[i].ux + b.ux, my = bones[i].uy + b.uy, l = Math.hypot(mx, my) || 1;
    return [b.ax, b.ay, mx / l, my / l, b.soft];
  });
  for (let k = 0; k < n; k++) {
    let near = 0, best = Infinity;
    bones.forEach((b, i) => {
      const dx = x[k] - b.ax, dy = y[k] - b.ay, t = Math.min(Math.max(dx * b.ux + dy * b.uy, 0), b.length);
      const d = Math.hypot(dx - b.ux * t, dy - b.uy * t);
      if (d < best) { best = d; near = i; }
    });
    joint[k] = 1;
    for (let i = planes.length; i >= 1; i--) {
      const [px, py, mx, my, soft] = planes[i - 1], w = smoothstep(-soft, soft, (x[k] - px) * mx + (y[k] - py) * my);
      if (i <= near + 1 && w > 0) { joint[k] = i; weight[k] = w; break; }
    }
  }
  return { joint, weight };
}

/** Bends around the joint by blending the ANGLE, not the positions: the elbow keeps its volume. */
export function skinPoint(bones, joint, weight, x, y, out) {
  const b = bones[joint], a = joint ? bones[joint - 1] : b, w = joint ? weight : 1;
  const dx = x - b.ax, dy = y - b.ay;
  let t = (dx * a.ux + dy * a.uy) * a.s, n = (dy * a.ux - dx * a.uy) * a.g;
  let rx = t * a.ux - n * a.uy, ry = t * a.uy + n * a.ux;
  if (w > 0) {
    t = (dx * b.ux + dy * b.uy) * b.s; n = (dy * b.ux - dx * b.uy) * b.g;
    rx += (t * b.ux - n * b.uy - rx) * w; ry += (t * b.uy + n * b.ux - ry) * w;
  }
  const angle = a.a + angleDiff(b.a, a.a) * w, c = Math.cos(angle), s = Math.sin(angle);
  out.x = b.x + rx * c - ry * s; out.y = b.y + rx * s + ry * c;
  return out;
}
