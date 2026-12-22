import test from 'node:test';
import assert from 'node:assert/strict';
import { petalCount, petalLeft, needleAt, SpeedAlarm, TOO_FAST } from '../js/dials.js';

const petals = (health, max) => Array.from({ length: petalCount(max) }, (_, i) => petalLeft(health, max, i)).reduce((a, b) => a + b, 0);

test('the daisy shows how much health is left, whatever the maximum', () => {
  assert.equal(petalCount(100), 10);
  assert.equal(petalCount(150), 15);
  for (const max of [40, 100, 125, 150, 400]) {
    assert.equal(petals(max, max), petalCount(max));
    assert.ok(Math.abs(petals(max / 2, max) - petalCount(max) / 2) < 1e-9);
    assert.equal(petals(0, max), 0);
  }
  assert.ok(petalLeft(1, 100, 0) > 0, 'one health left still shows a bit of petal');
});

test('the needle stops at its pin, however fast you go', () => {
  assert.equal(needleAt(0), 0);
  assert.ok(needleAt(TOO_FAST) < 0.8);
  assert.equal(needleAt(5000), 1);
});

test('the speedometer panics above 120 km/h, says both lines, and calms down', () => {
  const alarm = new SpeedAlarm(), said = new Set();
  alarm.update(119, 0.1); assert.equal(alarm.on, false); assert.equal(alarm.text, '');
  let flashes = 0, was = false;
  for (let t = 0; t < 10; t += 1 / 60) {
    alarm.update(130, 1 / 60); said.add(alarm.text);
    if (alarm.lit && !was) flashes++;
    was = alarm.lit;
  }
  assert.deepEqual([...said].sort(), ['PLEASE SLOW DOWN', 'PLEASE STOP']);
  assert.ok(flashes / 10 < 3, 'never flashes fast enough to be dangerous');
  alarm.update(116, 0.1); assert.equal(alarm.on, true); // no flicker right at the line
  alarm.update(100, 0.1); assert.equal(alarm.on, false);
});
