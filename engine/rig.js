// Puts everything together: goals -> springs -> bones -> strands -> vertices.
// No DOM and no WebGL, so `node --test` can run it.
import { clamp, lerp, smoothstep, softLimit } from './math.js';
import { Accelerometer, Spring, Strand, eachStep } from './spring.js';
import { turnPoint, turnSpec, unturnPoint } from './turn.js';
import { Skeleton, bindPoints, skinPoint } from './skeleton.js';
import { buildMesh, edges } from './mesh.js';
import { Arm, prepareGesture } from './arm.js';
import { Director, Spine } from './director.js';
import { Face } from './face.js';

const RAD = Math.PI / 180;
const SPRINGS = { // [hz, damping] of each control
  yaw: [1.5, 1], pitch: [1.2, .8], roll: [.95, .72], bodyYaw: [1.5, .95], sway: [.58, .8], tilt: [.6, .8], lean: [.6, .8],
  eyeX: [6, .9], eyeY: [6, .9], breath: [6, 1], y: [0, 0],
};
const MOTION = { sway: 30, lean: 2.2, tilt: 2, breath: 5, legStretch: 9, tiptoe: 24, tuck: 12, kneeIn: 12 };

export class Rig {
  /** alphas: {image path: {width, height, data}}; leave it out to use whole rectangles. */
  constructor(def, alphas = {}, seed = 1) {
    this.def = def; this.time = 0;
    this.skeleton = new Skeleton(def.bones);
    this.motion = { ...MOTION, ...(def.motion || {}) };
    this.head = def.turn.head; this.body = def.turn.body;
    this.max = { yaw: (this.head.yaw ?? 20) * RAD, pitch: (this.head.pitch ?? 11) * RAD, roll: (this.head.roll ?? 9) * RAD, bodyYaw: (this.body.yaw ?? 7) * RAD };
    this.p = {}; this.fixed = {};
    for (const [k, [hz, z]] of Object.entries(SPRINGS)) this.p[k] = new Spring(hz, z);
    this.face = new Face(def, seed); this.director = new Director(def, seed); this.spine = new Spine();
    this.meters = { chest: new Accelerometer(), head: new Accelerometer() };
    this.angles = { yaw: 0, pitch: 0, bodyYaw: 0 };

    const S = this.skeleton, limbs = S.limbs = new Set();
    for (const group of [def.arms, def.legs]) for (const l of Object.values(group || {})) l.bones.forEach(b => limbs.add(b));
    this.arms = {}; this.legs = {};
    for (const [side, a] of Object.entries(def.arms || {})) this.arms[side] = new Arm(side, a.bones.map(b => S.get(b)), a);
    for (const [side, l] of Object.entries(def.legs || {})) this.legs[side] = { sign: side === 'L' ? -1 : 1, bones: l.bones.map(b => S.get(b)) };
    this.gestures = {};
    for (const [name, g] of Object.entries(def.gestures || {})) {
      this.gestures[name] = { ...g, sides: Object.fromEntries(Object.entries(g.arms).map(([side, d]) => [side, prepareGesture(name, side, { ...g, ...d }, this.body.center[0])])) };
    }
    this.layers = def.layers.map(l => this.makeLayer(l, alphas));
    for (const g of Object.values(this.gestures)) for (const d of Object.values(g.sides)) this.layers.push(this.makeLayer({ order: 0, depth: 0, ...d, name: `gesture:${d.name}.${d.side}`, bone: null }, alphas, d));
    this.byName = Object.fromEntries(this.layers.map(l => [l.name, l]));
    this.wireFace(alphas);
    this.pose(1 / 240); this.update();
  }

  // ---------------------------------------------------------------- building

  makeLayer(l, alphas, gesture = null) {
    const layer = { name: l.name, image: l.image, order: l.order ?? 0, blend: l.blend || 'normal', mask: l.mask ? [].concat(l.mask) : null, opacity: l.opacity ?? 1, def: l, gesture, visible: !l.hidden, alpha: 1 };
    const bones = gesture ? gesture.bones : [].concat(l.bone || 'chest').map(b => this.skeleton.get(b));
    const where = gesture ? 'limb' : this.skeleton.root(bones[0].name);
    layer.turnName = where === 'head' ? 'head' : where === 'body' && !l.still ? 'body' : null;
    layer.bones = bones;
    layer.spec = layer.turnName ? turnSpec(this[layer.turnName], l.depth || 0) : null;
    const cell = l.mesh || (where === 'head' ? 24 : 28);
    layer.mesh = this.bind(layer, buildMesh({ at: l.at, size: l.size, cell, alpha: alphas[l.image] || null, mirrorAround: gesture?.mirrorAround ?? null }));
    if (gesture && l.front !== undefined) { // a raised hand passes in front of the hair while the shoulder stays behind the scarf
      const m = layer.mesh, forearm = i => m.joint[i] === 2 || m.weight[i] > .5, index = [];
      for (let i = 0; i < m.index.length; i += 3) if (forearm(m.index[i]) && forearm(m.index[i + 1]) && forearm(m.index[i + 2])) index.push(m.index[i], m.index[i + 1], m.index[i + 2]);
      layer.frontMesh = { ...m, index: Uint16Array.from(index) }; // same vertices, only the triangles past the elbow
    }
    if (l.chain) {
      const path = l.chain.path || [[l.at[0] + l.size[0] / 2, l.at[1]], [l.at[0] + l.size[0] / 2, l.at[1] + l.size[1]]];
      const strand = layer.strand = new Strand({ ...l.chain, path });
      layer.nodes = this.bind(layer, { x: strand.restX, y: strand.restY });
      layer.mesh.s = Float32Array.from(layer.mesh.x, (x, i) => strand.locate(x, layer.mesh.y[i]));
    }
    if (l.turned && layer.turnName === 'head') layer.turned = this.makeTurned(layer, l, alphas, cell);
    return layer;
  }

  bind(layer, mesh) { return Object.assign(mesh, bindPoints(layer.bones, mesh.x, mesh.y)); }

  /** A 3/4 drawing is authored as it LOOKS when turned. Here each of its points finds where it lives in
   *  the front pose; from then on both drawings follow the same shape and the dissolve has no ghost. */
  makeTurned(layer, l, alphas, cell) {
    const out = { x: 0, y: 0 }, sides = {}, t = l.turned;
    for (const side of ['L', 'R']) {
      const d = t[side] || (t.image && (t.mirror !== false || (t.drawnFacing || 'R') === side) ? t : null);
      if (!d) continue;
      const drawn = d.drawnFacing || 'R', flip = drawn !== side;
      const mesh = buildMesh({ at: d.at, size: d.size, cell, alpha: alphas[d.image] || null, mirrorAround: flip ? this.head.center[0] : null });
      const yaw = this.max.yaw * (side === 'R' ? 1 : -1);
      for (let i = 0; i < mesh.x.length; i++) { unturnPoint(layer.spec, yaw, 0, mesh.x[i], mesh.y[i], out); mesh.x[i] = out.x; mesh.y[i] = out.y; }
      this.bind(layer, mesh);
      if (layer.strand) mesh.s = Float32Array.from(mesh.x, (x, i) => layer.strand.locate(x, mesh.y[i]));
      sides[side] = { image: d.image, mesh };
    }
    return { sides, enter: t.enter ?? .55, leave: t.leave ?? .42, time: t.time ?? .16, on: false, k: 0, side: 'R' };
  }

  wireFace(alphas) {
    const f = this.def.eyes || {}, need = n => { const l = this.byName[n]; if (!l) throw new Error(`eyes/mouth: layer "${n}" does not exist`); return l; };
    for (const [side, e] of Object.entries(f)) {
      if (side === 'travel') continue;
      const white = need(e.white), edge = edges({ at: white.def.at, size: white.def.size, alpha: alphas[white.image] || null });
      for (const [part, name] of Object.entries(e)) need(name).eye = { part, edge, open: !['closed'].includes(part) };
      this.eyeSides = [...(this.eyeSides || []), e];
    }
    this.travel = f.travel || [13, 9];
    const m = this.def.mouth;
    if (m) {
      const all = new Set([m.rest, ...[m.small, m.mid, m.big].flat().filter(Boolean), ...Object.values(this.face.expressions).map(e => e.mouth).filter(Boolean)]);
      for (const n of all) need(n).mouth = true;
    }
    for (const [side, name] of Object.entries(this.def.brows || {})) need(name).brow = { sign: side === 'L' ? -1 : 1, cx: need(name).def.at[0] + need(name).def.size[0] / 2, cy: need(name).def.at[1] + need(name).def.size[1] / 2 };
    for (const n of Object.keys(this.face.shown)) need(n).overlay = true;
  }

  // ---------------------------------------------------------------- time

  gesture(name, { hold } = {}) {
    if (!name) { for (const a of Object.values(this.arms)) if (a.gesture) a.release(); return true; }
    const g = this.gestures[name];
    if (!g) return false;
    for (const [side, d] of Object.entries(g.sides)) this.arms[side]?.play(d, hold);
    if (g.expression) { this.mood = { back: this.face.name === g.expression ? 'neutral' : this.face.name, name: g.expression }; this.face.express(g.expression); }
    return true;
  }

  step(dt) { eachStep(dt, h => this.tick(h)); this.update(); }

  tick(h) {
    this.time += h;
    const { p, face, director, fixed } = this;
    face.step(h);
    const goal = director.step(h, face.level, face, p.yaw.x, p.pitch.x), mood = face.now, k = face.strength;
    const extra = { yaw: 0, pitch: 0, roll: 0, sway: 0, lean: 0, tilt: 0, bodyYaw: 0, y: 0 };
    let busy = false;
    for (const a of Object.values(this.arms)) {
      const g = a.gesture; if (!g) continue; busy = true;
      const w = a.back ? a.progress(0) : a.progress(0) - .2 * Math.sin(Math.PI * clamp(a.x / .3)) ** 2; // dips the other way first
      for (const n in extra) extra[n] += (g.body?.[n] || 0) * w * (n === 'y' ? 1 : 1);
    }
    if (!busy && this.mood && Object.values(this.arms).every(a => !a.next)) { if (face.name === this.mood.name) face.express(this.mood.back); this.mood = null; }
    for (const n in p) {
      let v = goal[n] + (extra[n] || 0) + (mood.head?.[n] || 0) * k;
      if (n === 'yaw' || n === 'pitch' || n === 'roll' || n === 'bodyYaw') v = softLimit(v, 1.05);
      if (fixed[n] !== undefined) v = fixed[n];
      if (n === 'y') { p.y.v = (v - p.y.x) / h; p.y.x = v; } else p[n].aim(v).step(h);
    }
    if (director.nod) p.pitch.v += director.nod;
    this.pose(h);
    // The two drawings of a turning layer dissolve in TIME, not by angle: a head that rests at
    // half turn would otherwise show both of them, one through the other, for as long as it stays.
    for (const { turned: t } of this.layers) if (t) {
      const amount = Math.abs(p.yaw.x), side = p.yaw.x > 0 ? 'R' : 'L';
      if (!t.k) t.side = side;
      t.on = amount > (t.on ? t.leave : t.enter) && side === t.side && !!t.sides[side];
      t.k = clamp(t.k + (t.on ? h : -h) / t.time);
    }
    for (const l of this.layers) if (l.strand) {
      this.place(l, l.nodes, l.strand.tx, l.strand.ty);
      const b = l.bones[0]; l.strand.step(h, this.time, b.a);
    }
  }

  // ---------------------------------------------------------------- bones

  pose(h) {
    const { p, motion: m, skeleton: S, angles } = this, B = S.bones, o = { x: 0, y: 0 };
    angles.yaw = p.yaw.x * this.max.yaw; angles.pitch = p.pitch.x * this.max.pitch; angles.bodyYaw = p.bodyYaw.x * this.max.bodyYaw;
    const lean = p.lean.x * m.lean * RAD, dy = p.y.x;
    const [chestLag, headLag] = this.spine.step(h, this.meters.chest.read(0, dy, h).ay, this.meters.head.read(0, dy + (this.lag || 0), h).ay);
    this.lag = chestLag;
    const put = (b, parent, a) => { if (parent) { S.apply(parent, b.ax, b.ay, o); b.x = o.x; b.y = o.y; } b.a = a; };
    const hips = B.hips, chest = B.chest, neck = B.neck, head = B.head;
    // moving down, the chest arrives late: the spine gets longer; then it gets shorter when the hips stop
    hips.x = hips.ax + p.sway.x * m.sway; hips.y = hips.ay + dy; hips.a = p.tilt.x * m.tilt * RAD;
    hips.s = 1 + clamp(-chestLag, -14, 14) / hips.length;
    put(chest, hips, lean + hips.a * .25);
    chest.s = 1 + clamp(-headLag, -12, 12) / chest.length + p.breath.x * m.breath / chest.length; chest.g = 1 + p.breath.x * .011;
    if (neck) put(neck, chest, chest.a * .7 + p.roll.x * this.max.roll * .3);
    put(head, neck || chest, chest.a * .35 + p.roll.x * this.max.roll);
    for (const b of Object.values(B)) if (!S.limbs.has(b.name) && ![hips, chest, neck, head].includes(b) && b.parent) put(b, B[b.parent], B[b.parent].a); // accessories

    const carry = (x, y) => { turnPoint(this.shoulderTurn ||= turnSpec({ ...this.body, height: 1e6 }, 0), angles.bodyYaw, 0, x, y, o); const flat = x + (o.x - x) * .35; S.apply(chest, flat, y, o); return [o.x, o.y]; };
    const anchor = (name, x, y) => { S.apply(S.get(name), x, y, o); return [o.x, o.y]; };
    for (const a of Object.values(this.arms)) {
      a.step(h, this.time, carry(a.bones[0].ax, a.bones[0].ay), chest.a, carry, anchor);
      S.poseLimb(a.bones, a.joints);
      if (a.gesture) { S.poseLimb(a.gesture.bones, a.joints); a.gesture.bones.forEach((b, i) => { b.g = lerp(1, b.girth, 1); }); }
    }
    for (const l of Object.values(this.legs)) this.poseLeg(l, dy, hips, o);
  }

  /** The feet own the ground: they only leave it when the legs cannot get any longer. */
  poseLeg(l, dy, hips, o) {
    const [thigh, shin, foot] = l.bones, m = this.motion, S = this.skeleton;
    S.apply(hips, thigh.ax, thigh.ay, o);
    const hx = o.x, hy = o.y, up = Math.max(0, -dy);
    const heel = clamp(up - m.legStretch * .3, 0, m.tiptoe), air = Math.max(0, up - m.legStretch - m.tiptoe);
    const lift = air + m.tuck * smoothstep(0, 22, air), drift = clamp(air / 40) * (hx - thigh.ax);
    const ankleX = foot.ax + drift, ankleY = foot.ay - heel - lift;
    const toeX = foot.ax + foot.ux * foot.length + drift, toeY = foot.ay + foot.uy * foot.length - lift;
    const full = thigh.length + shin.length, bent = clamp(1 - Math.hypot(ankleX - hx, ankleY - hy) / full, 0, .5);
    // seen from the front a bent knee comes towards the camera: both bones look shorter, the knee looks
    // bigger, a little lower and a little INWARDS. Never outwards: that is a frog.
    const r = thigh.length / full + bent * .12, kx = lerp(hx, ankleX, r) - l.sign * m.kneeIn * smoothstep(0, .16, bent), ky = lerp(hy, ankleY, r);
    S.poseLimb(l.bones, [[hx, hy], [kx, ky], [ankleX, ankleY], [toeX, toeY]]);
    thigh.g = 1 + bent * .35; shin.g = 1 + bent * .22;
  }

  // ---------------------------------------------------------------- vertices

  /** Rest points of a mesh -> stiff pose (turn + bones). */
  place(l, m, outX, outY) {
    const o = { x: 0, y: 0 }, a = this.angles, yaw = l.turnName === 'head' ? a.yaw : a.bodyYaw, pitch = l.turnName === 'head' ? a.pitch : 0;
    for (let i = 0; i < m.x.length; i++) {
      if (l.spec) turnPoint(l.spec, yaw, pitch, m.x[i], m.y[i], o); else { o.x = m.x[i]; o.y = m.y[i]; }
      skinPoint(l.bones, m.joint[i], m.weight[i], o.x, o.y, o);
      outX[i] = o.x; outY[i] = o.y;
    }
  }

  deform(l, m) {
    const o = { x: 0, y: 0 }, a = this.angles, out = m.out, head = l.turnName === 'head', s = l.strand;
    const yaw = head ? a.yaw : a.bodyYaw, pitch = head ? a.pitch : 0;
    for (let i = 0; i < m.x.length; i++) {
      o.x = m.x[i]; o.y = m.y[i];
      if (l.eye || l.mouth || l.brow) this.expressPoint(l, o);
      if (l.spec) turnPoint(l.spec, yaw, pitch, o.x, o.y, o);
      skinPoint(l.bones, m.joint[i], m.weight[i], o.x, o.y, o);
      if (s) {
        const f = m.s[i], k = Math.min(f | 0, s.n - 1), u = f - k, b = lerp(s.bend[k], s.bend[k + 1], u);
        const X = lerp(s.tx[k], s.tx[k + 1], u), Y = lerp(s.ty[k], s.ty[k + 1], u), c = Math.cos(b), n = Math.sin(b), grow = 1 + s.flare * s.open.x * (f / s.n) ** 2;
        const dx = (o.x - X) * (s.flare ? grow : 1), dy = o.y - Y;
        o.x = lerp(s.outX[k], s.outX[k + 1], u) + dx * c - dy * n;
        o.y = lerp(s.outY[k], s.outY[k + 1], u) + dx * n + dy * c - (s.flare ? s.open.x * s.flare * 60 * (f / s.n) ** 2 : 0);
      }
      out[2 * i] = o.x; out[2 * i + 1] = o.y;
    }
  }

  /** The face moves in the front pose; the turn comes after. */
  expressPoint(l, o) {
    const f = this.face;
    if (l.eye) {
      const { part, edge } = l.eye;
      if (part === 'iris' || part === 'shine') {
        const k = part === 'iris' ? 1 : .55, c = l.def, cx = c.at[0] + c.size[0] / 2, cy = c.at[1] + c.size[1] / 2, z = part === 'iris' ? f.pupil.x : 1;
        o.x = cx + (o.x - cx) * z + this.p.eyeX.x * this.travel[0] * k; o.y = cy + (o.y - cy) * z - this.p.eyeY.x * this.travel[1] * k;
        return;
      }
      if (part === 'closed' || part === 'happy') return;
      const [up, low, top, bottom] = f.lids(edge, o.x);
      if (part === 'white') o.y = up + (o.y - top) / (bottom - top || 1) * (low - up);
      else o.y += part === 'lower' ? low - bottom : up - top;
    } else if (l.mouth) {
      const top = l.def.at[1]; o.y = top + (o.y - top) * f.mouthScale;
    } else {
      const { sign, cx, cy } = l.brow, a = f.tilt.x * sign, dx = o.x - cx, dy = o.y - cy;
      o.x = cx + dx - dy * a; o.y = cy + dy + dx * a + f.brow.x;
    }
  }

  // ---------------------------------------------------------------- what to paint this frame

  update() {
    const f = this.face, happy = f.eyesDrawing, list = this.list = [], yaw = this.p.yaw.x;
    for (const l of this.layers) {
      let alpha = l.opacity;
      if (l.gesture) { const a = this.arms[l.gesture.side]; if (!(a?.gesture === l.gesture && a.swapped)) continue; }
      if (l.eye) {
        const q = l.eye.part, open = happy === 'open' && !f.closed;
        if (q === 'closed' ? happy !== 'open' || !f.closed : q === 'happy' ? happy !== 'happy' : !open) continue;
      }
      if (l.mouth && l.name !== f.mouthName) continue;
      if (l.overlay) { alpha *= f.shown[l.name]; if (alpha < .01) continue; }
      if (Object.values(this.arms).some(a => a.swapped && a.layers.includes(l.name))) continue;
      if (this.hide?.(l) || !l.visible) continue;
      let order = l.order;
      const w = l.def.whenTurned; // e.g. the ear of the far side goes behind the face
      if (w) { const amount = yaw * (w.side === 'L' ? -1 : 1), on = l.behind ? .25 : .35; l.behind = amount > on; if (l.behind) order = w.order; }
      if (l.strand) l.strand.settle();
      const view = l.turned?.sides[l.turned.side], k = view ? l.turned.k : 0;
      if (k < 1) { this.deform(l, l.mesh); list.push({ layer: l, image: l.image, mesh: l.mesh, order, alpha: alpha * clamp(2 - 2 * k) }); }
      if (l.frontMesh) list.push({ layer: l, image: l.image, mesh: l.frontMesh, order: l.def.front, alpha });
      if (k > 0) { this.deform(l, view.mesh); list.push({ layer: l, image: view.image, mesh: view.mesh, order: order + .001, alpha: alpha * clamp(2 * k) }); } // comes in on top, and only then the old one leaves
    }
    list.sort((a, b) => a.order - b.order);
    return list;
  }

  /** Every number that reaches the screen is a real number? (tests and studio) */
  healthy() { return this.list.every(d => d.mesh.out.every(Number.isFinite)); }
}
