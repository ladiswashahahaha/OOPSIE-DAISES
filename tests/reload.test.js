import test from 'node:test';
import assert from 'node:assert/strict';
import { POSES, blasterPull, cues, pushes } from '../js/reload.js';
import { WEAPONS } from '../js/guns.js';

const RELOADING = WEAPONS.filter((w) => POSES[w.load]);
test('everything but the gadgets has a reload', () => assert.ok(WEAPONS.every((w) => (w.slot === 2 ? w.load === 'charge' && !w.reload : POSES[w.load] && w.reload > 0))));

const close = (a, b, slack = 1e-6) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= slack, `${a} is not ${b}`));

test('every reload starts and ends with the gun at rest', () => {
  RELOADING.forEach((gun) => {
    const pose = (t, rounds) => POSES[gun.load](t, rounds, gun);
    for (let rounds = 1; rounds <= Math.min(9, gun.clip); rounds++) for (const t of [0, 1]) {
      const p = pose(t, rounds);
      close(p.turn, [0, 0, 0]); close(p.move, [0, 0, 0]); close(p.left, gun.hold); close(p.mag, [0, 0, 0]);
      assert.equal(p.pump, 0); assert.equal(p.bolt, 0); assert.equal(p.shells, null); assert.ok(!p.tip); assert.ok(p.magShown);
    }
  });
});

test('hands never teleport during a reload', () => {
  RELOADING.forEach((gun) => {
    const pose = (t, rounds) => POSES[gun.load](t, rounds, gun);
    const seconds = gun.reload, step = 1 / 1000 / seconds;
    for (const rounds of [1, 2, 5, gun.clip]) for (let t = step; t <= 1; t += step) {
      const a = pose(t - step, rounds).left, b = pose(t, rounds).left;
      const moved = Math.hypot(...a.map((v, i) => v - b[i]));
      assert.ok(moved < 1, `${gun.name} with ${rounds} rounds jumps ${moved} pixels at ${t}`);
    }
  });
});

test('sounds come in order and finish before you can fire', () => {
  RELOADING.forEach((gun) => {
    for (let rounds = 1; rounds <= gun.clip; rounds++) {
      const times = cues(gun.load, rounds).map(([at]) => at);
      times.forEach((at, i) => assert.ok(at > (times[i - 1] ?? 0) && at < 1));
    }
  });
});

test('the shotgun loads as many shells as were missing', () => {
  for (let rounds = 1; rounds <= 8; rounds++) {
    let loaded = 0, held = 0;
    for (let t = 0; t <= 1; t += 0.001) {
      const now = POSES.shells(t, rounds, WEAPONS.find((w) => w.id === 'shotgun')).shells?.count ?? 0;
      if (held && !now) loaded += held;
      held = now;
    }
    assert.equal(loaded, rounds);
    assert.equal(cues('shells', rounds).filter(([, s]) => s === 'shell').length, pushes(rounds));
  }
});

test('the air blaster nozzle is home when full, and just before each charge returns', () => {
  assert.equal(blasterPull(3, 3), 0);
  assert.equal(blasterPull(1, 3), -7);
  assert.ok(blasterPull(1.999, 3) > -0.2);
});
