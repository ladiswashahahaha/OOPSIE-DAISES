import test from 'node:test';
import assert from 'node:assert/strict';
import { POSES, REST_LEFT, blasterPull, cues, pushes } from '../js/reload.js';
import { GUNS } from '../js/guns.js';

const close = (a, b, slack = 1e-6) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= slack, `${a} is not ${b}`));

test('every reload starts and ends with the gun at rest', () => {
  POSES.forEach((pose, gun) => {
    for (let rounds = 1; rounds <= GUNS[gun].clip; rounds++) for (const t of [0, 1]) {
      const p = pose(t, rounds);
      close(p.turn, [0, 0, 0]); close(p.move, [0, 0, 0]); close(p.left, REST_LEFT[gun]); close(p.mag, [0, 0, 0]);
      assert.equal(p.pump, 0); assert.equal(p.bolt, 0); assert.equal(p.shells, null); assert.ok(p.magShown);
    }
  });
});

test('hands never teleport during a reload', () => {
  POSES.forEach((pose, gun) => {
    const seconds = GUNS[gun].reload, step = 1 / 1000 / seconds;
    for (const rounds of [1, 2, 5, GUNS[gun].clip]) for (let t = step; t <= 1; t += step) {
      const a = pose(t - step, rounds).left, b = pose(t, rounds).left;
      const moved = Math.hypot(...a.map((v, i) => v - b[i]));
      assert.ok(moved < 1, `gun ${gun} with ${rounds} rounds jumps ${moved} pixels at ${t}`);
    }
  });
});

test('sounds come in order and finish before you can fire', () => {
  POSES.forEach((_, gun) => {
    for (let rounds = 1; rounds <= GUNS[gun].clip; rounds++) {
      const times = cues(gun, rounds).map(([at]) => at);
      times.forEach((at, i) => assert.ok(at > (times[i - 1] ?? 0) && at < 1));
    }
  });
});

test('the shotgun loads as many shells as were missing', () => {
  for (let rounds = 1; rounds <= 8; rounds++) {
    let loaded = 0, held = 0;
    for (let t = 0; t <= 1; t += 0.001) {
      const now = POSES[1](t, rounds).shells?.count ?? 0;
      if (held && !now) loaded += held;
      held = now;
    }
    assert.equal(loaded, rounds);
    assert.equal(cues(1, rounds).filter(([, s]) => s === 'shell').length, pushes(rounds));
  }
});

test('the air blaster nozzle is home when full, and just before each charge returns', () => {
  assert.equal(blasterPull(3, 3), 0);
  assert.equal(blasterPull(1, 3), -7);
  assert.ok(blasterPull(1.999, 3) > -0.2);
});
