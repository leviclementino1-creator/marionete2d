// One arm: hangs from the shoulder and swings; or travels to a gesture.
// THE RULE: the resting drawing and the gesture drawing are dressed on the SAME joints, and the
// swap is a hard cut at the fastest moment. Same place, same length, same thickness: nobody sees it.
import { TAU, angleDiff, bump, clamp, lerp, minJerk, reach, smoothstep, softLimit } from './math.js';
import { Accelerometer, Spring } from './spring.js';
import { limbFromJoints } from './skeleton.js';

const LAG = .14; // elbow and wrist start later than the shoulder (fraction of the movement)

export class Arm {
  constructor(side, bones, def) {
    this.side = side; this.sign = side === 'L' ? -1 : 1; this.bones = bones; this.layers = def.layers;
    this.rest = bones.map(b => ({ angle: b.rest, length: b.length }));
    this.swing = [new Spring(.85, .3), new Spring(1.25, .32), new Spring(1.9, .34)]; // the lighter, the faster
    this.pose = [0, 0, 0];                    // extra angles asked for by set() or by the studio
    this.meter = new Accelerometer();
    this.joints = [[0, 0], [0, 0], [0, 0], [0, 0]];
    this.gesture = null; this.next = null; this.x = 0; this.held = 0; this.leaving = false;
  }

  play(gesture, hold) {
    hold ??= gesture.hold ?? 1.6;
    if (this.gesture && (this.gesture.name !== gesture.name || this.back)) { this.next = [gesture, hold]; this.leaving = true; return; }
    if (!this.gesture) { this.gesture = gesture; this.x = -(gesture.delay || 0) / (gesture.in || .8); }
    this.held = 0; this.leaving = false; this.hold = hold;
  }

  release() { this.next = null; this.leaving = true; }

  /** Is the gesture drawing on stage? */
  get swapped() { return !!this.gesture && this.progress(1) >= (this.gesture.swap ?? .5); }

  /** 0..1 of joint i. On the way back the shoulder also leaves first, and the hand drags. */
  progress(i) {
    const x = clamp(this.x), late = LAG * i / 2;
    return minJerk(this.leaving && this.back ? (x - (LAG - late)) / (1 - LAG) : (x - late) / (1 - LAG));
  }

  /** shoulder = where it is now; carry(x, y) = moves a canvas point with the chest; anchor = with the bone it leans on. */
  step(h, t, shoulder, chestAngle, carry, anchor) {
    const g = this.gesture, s = this.sign, m = this.meter.read(shoulder[0], shoulder[1], h);
    if (g) {
      if (this.x >= 1) { this.x = 1; this.held += h; if (this.held > this.hold) this.leaving = true; if (this.leaving) this.back = true; }
      if (this.x < 1 || this.back) this.x += this.back ? -h / (g.out || .72) * (this.next ? 1.5 : 1) : h / (g.in || .8);
      if (this.back && this.x <= 0) {
        this.gesture = null; this.back = this.leaving = false; this.x = 0;
        if (this.next) { const [a, b] = this.next; this.next = null; this.play(a, b); }
      }
    } else this.leaving = false;

    // hanging: inertia pushes the arm back when the body goes, and floats it when the body falls
    const angles = [], lengths = this.rest.map(r => r.length);
    let sum = 0;
    this.swing.forEach((q, i) => {
      q.aim(.012 * Math.sin(t * .9 + i * .8 + (s > 0 ? 1.3 : 0)));
      const push = (-m.ax * s * .55 + m.ay * .28) / 330 * (1 + i * .25);
      const a = q.step(h, push), free = a > 0 ? softLimit(a, .13) : softLimit(a, .03); // outwards yes, into the body no
      sum += free + this.pose[i];
      angles[i] = this.rest[i].angle + chestAngle * .4 - s * sum;
    });

    if (this.gesture) this.travel(g, t, shoulder, angles, lengths, carry, anchor);
    const J = this.joints; J[0][0] = shoulder[0]; J[0][1] = shoulder[1];
    for (let i = 0; i < 3; i++) { J[i + 1][0] = J[i][0] + Math.cos(angles[i]) * lengths[i]; J[i + 1][1] = J[i][1] + Math.sin(angles[i]) * lengths[i]; }
  }

  travel(g, t, shoulder, angles, lengths, carry, anchor) {
    const s = this.sign, goal = g.joints.map(p => carry(p[0], p[1]));
    if (g.anchor) { // the hand rests on something: it follows that, and the elbow adapts
      const w = anchor(g.anchor, g.joints[2][0], g.joints[2][1]), tip = anchor(g.anchor, g.joints[3][0], g.joints[3][1]);
      const a = g.bones[0], b = g.bones[1];
      goal[1] = reach(shoulder[0], shoulder[1], w[0], w[1], a.length, b.length, g.bend); goal[2] = w; goal[3] = tip;
    }
    goal[0] = [shoulder[0], shoulder[1]];
    const { front = .7, side = .35 } = g.path || {}, back = this.back;
    const loop = g.loop, env = loop && !back ? smoothstep(.86, 1, this.x) * (1 - smoothstep(this.hold - .3, this.hold, this.held)) * (loop.cycles ? 1 - smoothstep(loop.cycles / loop.hz - .15, loop.cycles / loop.hz + .15, this.held) : 1) : 0;
    let sum = 0;
    for (let i = 0; i < 3; i++) {
      const k = this.progress(i), a0 = angles[i], dx = goal[i + 1][0] - goal[i][0], dy = goal[i + 1][1] - goal[i][1];
      const a1 = Math.atan2(dy, dx), l1 = Math.hypot(dx, dy);
      // the arm passes IN FRONT of the body: halfway it points at the camera, so it looks shorter
      // instead of opening sideways like a wing
      const arch = 4 * k * (1 - k), vx = (1 - k) * Math.cos(a0) + k * Math.cos(a1) + arch * side * s, vy = (1 - k) * Math.sin(a0) + k * Math.sin(a1);
      const flat = Math.hypot(vx, vy), seen = flat / Math.hypot(flat, arch * front), least = i === 0 ? .82 : .5;
      let a = Math.atan2(vy, vx);
      if (!back) { // a small step back before going, and one soft overshoot on arrival
        const way = Math.sign(angleDiff(a1, a0)) || 1;
        a += way * ((i ? .05 : -.05) * bump(this.x / .22) * (i ? 0 : 1) + (g.settle ?? .05) * (.5 + i * .5) * bump((this.x - .86 + this.held * 2.2) / .9) * (this.x > .86 ? 1 : 0));
      }
      if (env) { const [amp, lag = 0] = (loop.swing || [])[i] || [0]; sum += amp * Math.sin(TAU * (loop.hz * (this.held - lag))) * env; a += sum * s; }
      angles[i] = a;
      lengths[i] = lerp(lengths[i], l1, k) * Math.sqrt(least * least + (1 - least * least) * seen * seen);
    }
  }
}

/** Prepares a gesture drawing: its four joints become a small skeleton. */
export function prepareGesture(name, side, d, centerX) {
  const joints = d.mirror ? d.joints.map(([x, y]) => [2 * centerX - x, y]) : d.joints, bones = limbFromJoints(joints, d.soft, d.girth);
  const [S, E, W] = joints, bend = Math.sign((E[0] - S[0]) * (W[1] - S[1]) - (E[1] - S[1]) * (W[0] - S[0])) * -1 || 1;
  return { ...d, name, side, joints, bones, bend, mirrorAround: d.mirror ? centerX : null };
}
