import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { Rig } from '../engine/rig.js';
import { file, novelo, pngSize } from './helpers.js';

const every = r => r.list.flatMap(d => [...d.mesh.out]);

test('the example: every image exists, has the size the JSON says, and every name is known', () => {
  const d = novelo(), images = [];
  for (const l of d.layers) { images.push(l); if (l.turned) images.push(l.turned); }
  for (const g of Object.values(d.gestures)) images.push(...Object.values(g.arms));
  for (const i of images) { assert.ok(existsSync(file(`example/${i.image}`)), i.image); assert.deepEqual(pngSize(`example/${i.image}`), i.size, i.image); }
  assert.doesNotThrow(() => new Rig(d));
  assert.ok(Object.keys(d.gestures).length >= 3);
});

test('a wrong name is refused with a readable message', () => {
  const d = novelo(); d.layers[0].bone = 'tail';
  assert.throws(() => new Rig(d), /bone "tail" does not exist/);
  const e = novelo(); e.eyes.L.iris = 'nothing';
  assert.throws(() => new Rig(e), /layer "nothing" does not exist/);
});

for (const fps of [10, 60]) test(`60 s of life, voice, gestures and hops at ${fps} fps: no NaN, nothing flies away`, () => {
  const r = new Rig(novelo(), {}, 3), names = Object.keys(r.gestures), faces = Object.keys(r.face.expressions);
  let shown = new Set();
  for (let i = 0; i < 60 * fps; i++) {
    const t = i / fps;
    if (i % (fps * 2.5 | 0) === 0) r.gesture(names[(t / 2.5 | 0) % names.length]);
    if (i % (fps * 3) === 0) r.face.express(faces[(t / 3 | 0) % faces.length]);
    if (i % (fps * 7) === 0) r.director.startHop(2);
    r.face.speak(Math.abs(Math.sin(t * 9)) * (t % 4 < 2.5 ? .9 : 0), Math.sin(t));
    r.step(1 / fps);
    for (const l of r.list) shown.add(l.layer.name);
    if (i % 5 === 0) for (const v of every(r)) assert.ok(v > -500 && v < 2500, `${v} at ${t} s`);
  }
  for (const n of names) assert.ok([...shown].some(s => s.startsWith(`gesture:${n}`)), `${n} appeared`);
});

test('when the gesture drawing comes in, it is on top of the arm that leaves', () => {
  const r = new Rig(novelo(), {}, 1);
  r.director.idle.gaze = r.director.idle.weight = false;
  for (let i = 0; i < 120; i++) r.step(1 / 60);
  for (const name of Object.keys(r.gestures)) {
    r.gesture(name);
    const last = {};
    for (let i = 0; i < 400; i++) {
      r.step(1 / 240);
      for (const [side, a] of Object.entries(r.arms)) {
        const now = a.joints.flat();
        if (last[side]) assert.ok(now.every((v, k) => Math.abs(v - last[side][k]) < 16), `${name}: joint jumped`);
        last[side] = [...now];
      }
    }
    r.gesture(null); for (let i = 0; i < 180; i++) r.step(1 / 60);
  }
});

test('feet stay planted until the legs are straight, and the knees never open outwards', () => {
  const r = new Rig(novelo(), {}, 1);
  r.director.idle.gaze = r.director.idle.weight = false;
  const soles = side => { const m = r.byName[`boot.${side}`].mesh; let low = 0; for (let i = 1; i < m.y.length; i++) if (m.y[i] > m.y[low]) low = i; return [m.out[2 * low], m.out[2 * low + 1], m.x[low], m.y[low]]; };
  for (let i = 0; i < 180; i++) r.step(1 / 60);
  r.director.startHop(2);
  let flew = 0;
  for (let i = 0; i < 240; i++) {
    r.step(1 / 60);
    for (const [side, l] of Object.entries(r.legs)) {
      const [x, y, x0, y0] = soles(side), [thigh, shin, foot] = l.bones;
      if (r.p.y.x > -30) assert.ok(Math.hypot(x - x0, y - y0) < 3, `foot ${side} slipped ${Math.hypot(x - x0, y - y0).toFixed(1)} px`);
      flew = Math.max(flew, y0 - y);
      const line = thigh.x + (foot.x - thigh.x) * (shin.y - thigh.y) / (foot.y - thigh.y);
      assert.ok((shin.x - line) * l.sign < 4, 'knee outwards');
    }
  }
  assert.ok(flew > 25, 'and it really leaves the ground');
});

test('the 3/4 drawing comes in when the head turns, dissolves in time, and leaves', () => {
  const r = new Rig(novelo(), {}, 1), t = r.byName.hair_front.turned;
  r.fixed.yaw = 1; for (let i = 0; i < 120; i++) r.step(1 / 60);
  assert.equal(t.k, 1);
  r.fixed.yaw = .48; for (let i = 0; i < 120; i++) r.step(1 / 60);
  assert.ok(t.k === 0 || t.k === 1, 'never rests half dissolved');
  r.fixed.yaw = -1; for (let i = 0; i < 180; i++) r.step(1 / 60);
  assert.equal(t.side, 'L'); assert.equal(t.k, 1);
});
