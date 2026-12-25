import test from 'node:test';
import assert from 'node:assert/strict';
import { Spring, Strand, eachStep } from '../engine/spring.js';
import { turnPoint, turnSpec, unturnPoint } from '../engine/turn.js';

const settle = (fps, hz, damping) => { const s = new Spring(hz, damping); let top = 0; s.aim(1); for (let i = 0; i < fps * 6; i++) { eachStep(1 / fps, h => s.step(h)); top = Math.max(top, s.x); } return [s.x, top]; };

test('a spring arrives at the same place at 10 fps and at 120 fps', () => {
  for (const hz of [.6, 1.5, 4, 8]) for (const damping of [.3, .7, 1]) {
    const [slow, slowTop] = settle(10, hz, damping), [fast, fastTop] = settle(120, hz, damping);
    assert.ok(Math.abs(slow - 1) < .01 && Math.abs(fast - 1) < .01, `${hz} Hz, ${damping}`);
    assert.ok(slowTop < 1.45 && fastTop < 1.45, 'never explodes');
  }
});

test('a frozen tab or a broken number does not break the spring', () => {
  const s = new Spring(8, .5);
  s.aim(1).aim(NaN).aim(undefined); assert.equal(s.target, 1);
  for (const dt of [30, NaN, -1, Infinity, 0]) eachStep(dt, h => s.step(h));
  assert.ok(Number.isFinite(s.x) && Math.abs(s.x) < 3);
  s.v = NaN; s.step(1 / 240); assert.ok(Number.isFinite(s.x));
});

test('a lock of hair is shaken at 10 fps and keeps its length', () => {
  const s = new Strand({ path: [[0, 0], [10, 100], [0, 200]] });
  const length = () => { let l = 0; for (let i = 1; i <= s.n; i++) l += Math.hypot(s.outX[i] - s.outX[i - 1], s.outY[i] - s.outY[i - 1]); return l; };
  let t = 0;
  for (let f = 0; f < 300; f++) {
    const shift = f % 7 < 3 ? 120 : -120;
    eachStep(.1, h => { for (let i = 0; i <= s.n; i++) { s.tx[i] = s.restX[i] + shift; s.ty[i] = s.restY[i]; } s.step(h, t += h, .2); });
    s.settle();
    assert.ok(Math.abs(length() - s.length) < 1, 'does not stretch');
    assert.ok(Math.abs(s.outX[s.n] - s.tx[s.n]) < s.length, 'does not fly away');
  }
});

test('turning a point and undoing it gives the same point back', () => {
  const head = { center: [700, 540], radius: 237 }, o = {};
  for (const depth of [-.6, 0, .1]) for (const yaw of [-.35, .2, .35]) for (const [x, y] of [[700, 540], [560, 480], [900, 640]]) {
    const s = turnSpec(head, depth);
    unturnPoint(s, yaw, 0, x, y, o); turnPoint(s, yaw, 0, o.x, o.y, o);
    assert.ok(Math.hypot(o.x - x, o.y - y) < .5, `${depth} ${yaw} ${x} -> ${o.x}`);
  }
});

test('the turn never folds the drawing over itself', () => {
  const o = {};
  for (const depth of [-.62, -.3, 0, .05, .12]) for (const yaw of [-.35, .35]) {
    const s = turnSpec({ center: [0, 0], radius: 100 }, depth);
    for (let x = -115, last = -Infinity; x <= 115; x += 5) { turnPoint(s, yaw, 0, x, 0, o); assert.ok(o.x > last, `depth ${depth}, x ${x}`); last = o.x; }
  }
});
