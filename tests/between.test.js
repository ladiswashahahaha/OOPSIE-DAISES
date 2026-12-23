import test from 'node:test';
import assert from 'node:assert/strict';
import { Between } from '../js/between.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} should be ${b}`);
/** Remembers the things, lets `step` move them, and gives back what `read` sees when drawn k of the way. */
function drawn(things, step, k, read) { const b = new Between(); b.keep(things); step(); return b.show(k, read); }

test('things are drawn between their last two steps, and are back afterwards', () => {
  const foe = { x: 1, y: 2, z: 3, body: { x: 1, y: 2, z: 3 }, state: 'walk' };
  const [x, bodyX] = drawn([foe], () => { foe.x = 2; foe.body.x = 1.4; }, 0.25, () => [foe.x, foe.body.x]);
  near(x, 1.25); near(bodyX, 1.1);
  assert.deepEqual([foe.x, foe.body.x], [2, 1.4]);
});
test('they are back even when drawing goes wrong', () => {
  const foe = { x: 0 };
  assert.throws(() => drawn([foe], () => { foe.x = 1; }, 0.5, () => { throw new Error('no'); }));
  assert.equal(foe.x, 1);
});
test('whoever is put somewhere else does not slide there', () => {
  const foe = { x: 0, y: 0, z: 0 };
  assert.deepEqual(drawn([foe], () => { foe.x = 30; foe.z = 0.1; }, 0.5, () => [foe.x, foe.z]), [30, 0.1]);
});
test('the next move starts fresh, but places still glide', () => {
  const boss = { x: 0, state: 'idle', clock: 0.9, tilt: 0.5 };
  const [x, clock, tilt] = drawn([boss], () => Object.assign(boss, { x: 1, state: 'slam', clock: 0, tilt: 0 }), 0.5, () => [boss.x, boss.clock, boss.tilt]);
  near(x, 0.5); assert.equal(clock, 0); assert.equal(tilt, 0);
});
test('counts, full circles and clocks that start again are left alone', () => {
  const it = { sent: 1, yaw: 3.1, clock: 0.5 };
  assert.deepEqual(drawn([it], () => Object.assign(it, { sent: 2, yaw: -3.1, clock: 0.1 }), 0.5, () => [it.sent, it.yaw, it.clock]), [2, -3.1, 0.1]);
});
test('things in a row are followed one by one, also when the row changes', () => {
  const a = { x: 0 }, b = { x: 10 }, arsenal = { shots: [a, b] };
  const seen = drawn([arsenal], () => { a.x = 1; b.x = 11; arsenal.shots = [b, { x: 50 }]; }, 0.5, () => arsenal.shots.map((s) => s.x));
  assert.deepEqual(seen, [10.5, 50]);
});
test('can follow only a few numbers of something', () => {
  const it = { now: 0, other: 0 };
  assert.deepEqual(drawn([[it, ['now']]], () => { it.now = 0.5; it.other = 0.5; }, 0.5, () => [it.now, it.other]), [0.25, 0.5]);
});
test('after clear, everything is drawn where it is', () => {
  const it = { x: 0 }, b = new Between(); b.keep([it]); it.x = 1; b.clear();
  assert.equal(b.show(0.5, () => it.x), 1);
});
