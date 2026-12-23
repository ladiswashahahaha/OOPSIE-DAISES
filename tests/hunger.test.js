// The Hunger: the secret boss behind a map code.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Hunger, LISTEN, SWALLOW, SWEEP } from '../js/hunger.js';
import { buildLarder } from '../js/larder.js';
import { Nav } from '../js/nav.js';
import { BOSS_EVERY, BOSSES_ABOUT, HARD_BOSSES, SUMMONS, summons } from '../js/waves.js';

const DT = 1 / 120;
function setUp(state, at = { x: 0, y: 0, z: 12 }, stage = 0) {
  const map = buildLarder(), player = { ...at, vx: 0, vy: 0, vz: 0, half: 0.4, height: 1.8, grounded: true, support: null }, log = { hurt: 0, said: [], done: 0 };
  const api = new Proxy({ hurt(n) { log.hurt += n; }, announce(t) { log.said.push(t); }, bossDone() { log.done++; } }, { get: (o, k) => o[k] ?? (() => {}) });
  const boss = new Hunger(1, map, new Nav(map), api, player); boss.stage = stage; boss.yaw = Math.atan2(at.x, at.z); boss.low = 0; boss.enter(state);
  const go = (seconds, move = () => {}) => { for (let t = 0; t < seconds; t += DT) { player.wind = null; move(t); boss.step(DT, player, player); } };
  return { map, player, boss, log, go };
}

test('the code works however you write it, and nothing else does', () => {
  for (const code of ['organs-for-feet', 'Organs for Feet', ' ORGANS_FOR_FEET ', 'organs  for-feet']) assert.ok(summons(code), code);
  for (const code of ['', 'organs', 'organsforfeet2', 'feet-for-organs', null, undefined, 7]) assert.ok(!summons(code), String(code));
  assert.equal(SUMMONS.length <= 40, true, 'it fits in the box');
  assert.ok(![...BOSSES_ABOUT, ...HARD_BOSSES].includes('hunger'), 'he never comes by himself');
  assert.equal(BOSS_EVERY, 10);
});

test('while he listens: keep still and he opens up, move or shoot and he comes for you', () => {
  const still = setUp('listen'); still.go(LISTEN.ends + 0.1);
  assert.equal(still.boss.state, 'lost'); assert.equal(still.log.hurt, 0);
  const before = still.boss.health; still.go(0.5); still.boss.damage(100); assert.ok(before - still.boss.health > 150, 'and then it hurts him more');
  const early = setUp('listen'); early.go(LISTEN.hush - 0.05, () => { early.player.vx = 9; }); early.player.vx = 0; early.go(0.3);
  assert.equal(early.boss.state, 'listen', 'there is time to stop');
  const loud = setUp('listen'); loud.go(LISTEN.hush + 0.1, () => { loud.player.vx = 9; }); assert.equal(loud.boss.state, 'lunge');
  const shot = setUp('listen'); shot.go(LISTEN.hush + 0.5); shot.boss.damage(5); shot.go(0.05); assert.equal(shot.boss.state, 'lunge');
});

test('with friends he hears whoever moves, not whoever he was after', () => {
  const f = setUp('listen'), friend = { ...f.player, x: 14, z: -3, vx: 9 }; f.boss.crowd = [f.player, friend]; f.go(LISTEN.hush + 0.1);
  assert.equal(f.boss.state, 'lunge'); assert.equal(f.boss.heard, friend);
});

test('the arm along the floor can be jumped, and can be punched', () => {
  const low = setUp('sweep', { x: 0, y: 0, z: 10 }); low.go(SWEEP.wind + SWEEP.lash); assert.ok(low.log.hurt > 0);
  const high = setUp('sweep', { x: 0, y: 2, z: 10 }); high.go(SWEEP.wind + SWEEP.lash); assert.equal(high.log.hurt, 0);
  const brave = setUp('sweep', { x: 0, y: 0, z: 10 }); brave.go(SWEEP.wind + SWEEP.lash * 0.4); assert.ok(brave.boss.blow, 'there is something to punch');
});

test('a pillar takes the wind out of his mouth', () => {
  const open = setUp('swallow', { x: 0, y: 0, z: 14 }); open.go(SWALLOW.wind + 1.2); assert.ok(open.player.wind?.z < -3, 'it pulls you in');
  const behind = setUp('swallow', { x: 15.5, y: 0, z: 15.5 }); behind.go(SWALLOW.wind + 1.2); assert.ok(!behind.player.wind);
  const near = setUp('swallow', { x: 0, y: 0, z: 3 }, 0); near.go(SWALLOW.wind + 1); assert.ok(near.log.hurt >= 30);
});

test('the fight has three parts and one end', () => {
  const f = setUp('prowl', { x: 0, y: 0, z: 14 }), seen = new Set();
  f.go(8, () => { seen.add(f.boss.state); if (f.boss.stage === 0) f.boss.health = Math.min(f.boss.health, f.boss.maxHealth * 0.6); });
  assert.ok(seen.has('hungrier')); assert.ok(f.boss.stage >= 1);
  f.boss.health = f.boss.maxHealth * 0.2; f.go(12, () => seen.add(f.boss.state)); assert.ok(seen.has('starving'));
  f.boss.damage(1e6); assert.ok(!f.boss.alive); f.go(8); assert.equal(f.log.done, 1); assert.equal(f.boss.state, 'gone');
});
