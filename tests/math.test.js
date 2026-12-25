import test from 'node:test';
import assert from 'node:assert/strict';
import { angleDiff, bump, hermite, minJerk, random, reach, smoothstep, softLimit } from '../engine/math.js';
import { hopKeys } from '../engine/director.js';

const speed = (f, t, h = 1e-4) => (f(t + h) - f(t - h)) / (2 * h);

test('minJerk starts and lands stopped, never goes back', () => {
  assert.equal(minJerk(0), 0); assert.equal(minJerk(1), 1); assert.equal(minJerk(.5), .5);
  assert.ok(speed(minJerk, .001) < .01 && speed(minJerk, .999) < .01);
  for (let i = 1, last = 0; i <= 100; i++) { const v = minJerk(i / 100); assert.ok(v >= last); last = v; }
});

test('curves stay inside their limits', () => {
  assert.equal(smoothstep(2, 4, 1), 0); assert.equal(smoothstep(2, 4, 5), 1);
  assert.equal(bump(0), 0); assert.equal(bump(1), 0); assert.ok(Math.abs(bump(.5) - 1) < 1e-9);
  assert.ok(Math.abs(softLimit(1e6, .3)) <= .3); assert.ok(Math.abs(softLimit(.01, .3) - .01) < 1e-4);
  assert.ok(Math.abs(angleDiff(3.1, -3.1) + .0832) < .001, 'takes the short way around');
});

test('the hop is a thrown ball in the air and has no jerk at the joints', () => {
  const k = hopKeys(2, { crouch: 60, height: 70, air: .3 }), y = t => hermite(k, t);
  assert.ok(Math.abs(y(.45) + 70) < 1e-6, 'top of the first jump');
  for (const [t] of k.slice(1, -1)) assert.ok(Math.abs(speed(y, t - .002) - speed(y, t + .002)) < 60, `speed is continuous at ${t}`);
  const g = t => (y(t + .01) - 2 * y(t) + y(t - .01)) / 1e-4;
  assert.ok(Math.abs(g(.35) - g(.42)) < 20, 'constant gravity');
  assert.equal(y(99), 0, 'ends where it began');
});

test('reach keeps the bones at their length', () => {
  const [x, y] = reach(0, 0, 60, 80, 70, 65, 1);
  assert.ok(Math.abs(Math.hypot(x, y) - 70) < 1e-9 && Math.abs(Math.hypot(60 - x, 80 - y) - 65) < 1e-9);
});

test('the same seed gives the same numbers', () => {
  const a = random(9), b = random(9);
  for (let i = 0; i < 50; i++) { const v = a(); assert.equal(v, b()); assert.ok(v >= 0 && v < 1); }
});
