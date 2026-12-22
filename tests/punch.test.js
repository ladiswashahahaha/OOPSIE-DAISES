import test from 'node:test';
import assert from 'node:assert/strict';
import { Fist, Returned, punchHits, swingPose, PUNCH, PARRY } from '../js/punch.js';
import { Horde, KINDS } from '../js/enemies.js';
import { Demolisher } from '../js/demolisher.js';
import { buildLavaPit } from '../js/lavapit.js';
import { generateMap } from '../js/mapgen.js';
import { Nav } from '../js/nav.js';
import { createPlayer } from '../js/player.js';

const DT = 1 / 120, one = { health: 1, damage: 1, speed: 1 };
const eye = { x: 0, y: 101.6, z: 0 }, ahead = { x: 0, y: 0, z: -1 }; // high above the map, so nothing is in the way
const setup = () => {
  const map = generateMap('fist'), log = { hurt: 0 };
  const api = new Proxy({ hurt() { log.hurt++; } }, { get: (o, k) => o[k] ?? (() => {}) });
  return { map, log, horde: new Horde(map, new Nav(map), api), player: createPlayer({ x: 0, y: 100, z: 0 }), sent: new Returned() };
};
const shotAt = (z, speed = 27) => ({ x: 0, y: 101, z, vx: 0, vy: 0, vz: speed, life: 4, damage: 8 });

test('one press is one punch, held off until the last one is over', () => {
  const fist = new Fist(), news = [];
  let landed = 0;
  for (let t = 0; t < 2; t += DT) { fist.press(); const n = fist.step(DT, () => false, () => { landed++; return true; }); if (n) news.push(n); }
  assert.equal(landed, Math.ceil(2 / PUNCH.every));
  assert.deepEqual(news.slice(0, 2), ['swing', 'hit']);
});

test('the punch flows: no jumps, and the hand is back on the gun before the next one', () => {
  let last = swingPose(0), most = 0;
  assert.equal(last.away, 0);
  for (let t = 1 / 480; t < PUNCH.every; t += 1 / 480) {
    const now = swingPose(t);
    if (!now) { assert.ok(last.away < 0.01 && Math.abs(last.lean) < 0.01); last = null; break; }
    most = Math.max(most, Math.hypot(...now.at.map((v, i) => v - last.at[i])), Math.abs(now.away - last.away) / 5);
    last = now;
  }
  assert.equal(last, null);
  assert.ok(most < 0.03, `moved ${most} in one 480th of a second`);
  assert.ok(swingPose(PUNCH.lands).away > 0.99);
  assert.equal(swingPose(Infinity), null);
});

/** Fires one shot at the player, who punches when it is this many seconds away. */
const duel = (early) => {
  const { map, log, horde, player, sent } = setup(), fist = new Fist();
  const shooter = horde.add('shooty', { x: 0, y: 100, z: -30 }, one);
  horde.shots.push(shotAt(-27));
  let parries = 0, struck = null, pressed = false;
  for (let t = 0; t < 2; t += DT) {
    if (!pressed && t >= 1 - early) { pressed = true; fist.press(); }
    if (fist.step(DT, () => sent.catch([[horde, 'shots'], [null, 'bolts']], horde, map.solids, eye, ahead).length > 0, () => false) === 'parry') parries++;
    sent.step(DT, horde, map.solids, (shot, hit) => { struck = hit?.target; });
    horde.stepShots(DT, player);
  }
  return { log, parries, struck, shooter };
};
test('a punch in time sends the shot back into the enemy that fired it', () => {
  for (const early of [0.05, 0.12, 0.2, 0.3]) {
    const { log, parries, struck, shooter } = duel(early);
    assert.equal(parries, 1, `${early} s early`);
    assert.equal(log.hurt, 0);
    assert.equal(struck, shooter);
  }
});
test('a punch far too early, or too late, does not', () => {
  for (const early of [0.6, -0.1]) { const { log, parries } = duel(early); assert.equal(parries, 0); assert.equal(log.hurt, 1); }
});
test('a whole burst is caught by one punch with one pause', () => {
  const { map, log, horde, player, sent } = setup(), fist = new Fist(), news = [];
  for (let i = 0; i < 4; i++) horde.shots.push(shotAt(-5 - i * 3));
  fist.press();
  for (let t = 0; t < 1; t += DT) { news.push(fist.step(DT, () => sent.catch([[horde, 'shots']], horde, map.solids, eye, ahead).length > 0, () => false)); horde.stepShots(DT, player); }
  assert.equal(log.hurt, 0);
  assert.equal(news.filter((n) => n === 'parry').length, 1);
  assert.equal(sent.list.length, 4);
});
test('shots behind you are not parried', () => {
  const { map, horde, sent } = setup();
  horde.shots.push(shotAt(3, -27));
  assert.equal(sent.catch([[horde, 'shots']], horde, map.solids, eye, ahead).length, 0);
  assert.equal(horde.shots.length, 1);
});
test('a returned shot follows an enemy that dodges', () => {
  const { map, horde, sent } = setup(), e = horde.add('zoomy', { x: 0, y: 100.8, z: -40 }, one);
  horde.shots.push(shotAt(-2));
  sent.catch([[horde, 'shots']], horde, map.solids, eye, ahead);
  let struck = null;
  for (let t = 0; t < 1 && !struck; t += DT) { e.body.x += 15 * DT; sent.step(DT, horde, map.solids, (s, hit) => { struck = hit?.target; }); }
  assert.equal(struck, e);
});

test('a punch hits what is near and in front, and drops a fresh Zoomy or Shooty', () => {
  const { map, horde } = setup();
  const near = horde.add('shooty', { x: 0.5, y: 100, z: -2 }, one), beside = horde.add('zoomy', { x: -1, y: 100, z: -2 }, one);
  horde.add('shooty', { x: 0, y: 100, z: 2 }, one); horde.add('shooty', { x: 0, y: 100, z: -8 }, one);
  assert.deepEqual(new Set(punchHits(horde, map.solids, eye, ahead).map((h) => h.target)), new Set([near, beside]));
  assert.ok(PUNCH.damage > KINDS.shooty.health && PUNCH.damage > KINDS.zoomy.health);
});

test("the Demolisher's lobbed magma can be sent back into him", () => {
  const map = buildLavaPit(), api = new Proxy({}, { get: () => () => {} }), player = createPlayer(map.spawns[0]);
  const boss = new Demolisher(1, map, new Nav(map), api, player), sent = new Returned();
  Object.assign(boss, { up: 1 }); boss.enter('idle');
  const foes = { list: [], centre: () => null, hit: (...a) => boss.hit(...a) }, at = { x: player.x, y: player.y + 1.6, z: player.z };
  const to = { x: boss.x - at.x, y: 12 - at.y, z: boss.z - at.z }, l = Math.hypot(to.x, to.y, to.z), aim = { x: to.x / l, y: to.y / l, z: to.z / l };
  boss.blobs.push({ x: at.x + aim.x * 3, y: at.y + aim.y * 3, z: at.z + aim.z * 3, t: 0.9 });
  assert.equal(sent.catch([[boss, 'blobs']], foes, map.solids, at, aim).length, 1);
  assert.equal(boss.blobs.length, 0);
  let struck = null;
  for (let t = 0; t < 2 && !struck; t += DT) sent.step(DT, foes, map.solids, (s, hit) => { struck = hit?.target; });
  assert.equal(struck, boss);
});

test('after a parry the next one has to wait, and a punch in between still hits', () => {
  const fist = new Fist(), parries = [];
  let hits = 0;
  for (let t = 0; t < 6; t += DT) { // someone who never stops punching, with shots coming in all the time
    fist.press();
    const was = fist.parried;
    if (fist.step(DT, () => true, () => { hits++; return true; }) === 'parry') { assert.ok(!was); parries.push(t); }
    assert.ok(fist.ready >= 0 && fist.ready <= 1);
  }
  assert.ok(parries.length >= 3);
  parries.slice(1).forEach((t, i) => assert.ok(t - parries[i] >= PARRY.every - DT, `${t - parries[i]} s apart`));
  assert.ok(hits >= 3, `${hits} plain punches`);
  fist.reset();
  assert.equal(fist.ready, 1);
});
