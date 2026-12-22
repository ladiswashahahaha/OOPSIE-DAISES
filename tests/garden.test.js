import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL, BODY, EQUIPMENT, MODS, Build, offer } from '../js/upgrades.js';
import { Gadgets, petalFade } from '../js/gadgets.js';
import { GUNS } from '../js/guns.js';
import { waveSpec, BOSS_EVERY, GARDEN_EVERY } from '../js/waves.js';
import { TUNING, createPlayer, stepPlayer } from '../js/player.js';
import { GRAVITY } from '../js/world.js';
import { Horde } from '../js/enemies.js';
import { makeRng } from '../js/rng.js';

const DT = 1 / 120;
const open = { solids: [{ x0: -60, x1: 60, y0: -2, y1: 0, z0: -60, z1: 60, ramp: null, kind: 'floor' }], pads: [], spots: [], spawns: [{ x: 0, y: 0, z: 0 }] };
const idle = { forward: 0, right: 0, jump: false, slide: false, yaw: 0 };
const maxed = () => { const b = new Build(); for (const u of ALL) if (!u.spare) while (b.take(u.id)); return b; };

test('without upgrades nothing about the game changes', () => {
  const { stats } = new Build();
  assert.deepEqual(stats.tuning, TUNING);
  assert.deepEqual(stats.guns, GUNS);
  assert.deepEqual([stats.maxHealth, stats.armour, stats.airJumps, stats.gadgets, stats.punch], [100, 1, 0, {}, { damage: 1, shove: 1, reach: 1 }]);
});

test('every level of every upgrade changes something you can see on the card', () => {
  assert.equal(new Set(ALL.map((u) => u.id)).size, ALL.length);
  for (const u of ALL) {
    const b = new Build();
    for (let l = 0; l < Math.min(u.max, 5); l++) {
      assert.ok(b.compare(u.id).length > 0, `${u.name} level ${l + 1} shows no change`);
      assert.ok(b.take(u.id));
    }
    if (u.max !== Infinity) assert.ok(!b.take(u.id), `${u.name} goes past its last level`);
  }
});

test('upgrades never leak into the normal game or into another run', () => {
  const tuning = { ...TUNING }, guns = structuredClone(GUNS);
  maxed();
  assert.deepEqual(TUNING, tuning);
  assert.deepEqual(GUNS, guns);
  assert.deepEqual(new Build().stats.guns, GUNS);
});

test('the Garden always has something in every category, forever', () => {
  const rng = makeRng('garden'), b = new Build(), random = () => rng.next();
  assert.ok(offer(b, random).equipment.some((u) => u.id === 'perfume'), 'the first visit has the perfume');
  for (let wave = 1; wave < 120; wave++) {
    const o = offer(b, random);
    for (const [kind, list] of Object.entries(o)) {
      assert.ok(list.length > 0, `wave ${wave}: nothing in ${kind}`);
      assert.equal(new Set(list).size, list.length);
      for (const u of list) assert.ok(!b.full(u.id));
      assert.ok(b.take(rng.pick(list).id));
    }
    for (const gun of [0, 1, 2]) assert.ok(o.weapon.some((m) => m.gun === gun), `wave ${wave}: nothing for gun ${gun}`);
  }
});

test('the guns keep their own rules: no hovering with the rifle or the shotgun', () => {
  const { guns } = maxed().stats;
  for (const gun of [0, 1]) assert.ok(guns[gun].push / guns[gun].delay < GRAVITY * 0.7, guns[gun].name);
  assert.ok(guns[0].push / guns[0].delay < 7, 'the rifle only slows a fall a little');
  assert.equal(guns[1].push, GUNS[1].push); assert.equal(guns[1].delay, GUNS[1].delay);
  assert.ok(guns[2].push / guns[2].air.refillAir < GRAVITY, 'blaster charges must not refill fast enough to fly forever');
  assert.equal(guns[2].damage, undefined);
});

test('random picks fall slowly behind the enemies, and never run away from them', () => {
  const rng = makeRng('balance'), power = {};
  for (let run = 0; run < 60; run++) {
    const b = new Build();
    for (let wave = 1; wave <= 30; wave++) {
      if (wave % GARDEN_EVERY === 0) for (const list of Object.values(offer(b, () => rng.next()))) b.take(rng.pick(list).id);
      const [r, s] = b.stats.guns;
      const more = Math.max(r.damage / r.delay / (GUNS[0].damage / GUNS[0].delay), (s.damage * s.pellets) / (GUNS[1].damage * GUNS[1].pellets));
      (power[wave] ??= []).push(more / waveSpec(wave + 1).health);
    }
  }
  // Two waves per Garden visit is a wanted nerf: late waves are meant to outgrow you.
  for (const [wave, list] of Object.entries(power)) {
    const mean = list.reduce((a, v) => a + v, 0) / list.length;
    assert.ok(mean > 0.5 && mean < 1.35, `after wave ${wave} guns are ${mean.toFixed(2)} times as strong against enemies as at the start`);
  }
});

test('the Garden follows every boss', () => assert.equal(BOSS_EVERY % GARDEN_EVERY, 0));

test('the petal ring fades when you look down, and only then', () => {
  assert.equal(petalFade(0), 1); assert.equal(petalFade(1), 1);
  assert.ok(petalFade(-0.25) < 0.7 && petalFade(-0.25) > 0.4);
  for (const pitch of [-0.5, -1, -1.55]) assert.ok(petalFade(pitch) > 0.1 && petalFade(pitch) < 0.25);
});

test('the Firefly Jar is one pick, and changes nothing but what you see', () => {
  const plain = new Build(), b = new Build();
  b.take('fireflies'); b.take('fireflies');
  assert.equal(b.level('fireflies'), 1);
  assert.ok(b.full('fireflies') && b.stats.gadgets.fireflies);
  assert.deepEqual({ ...b.stats, gadgets: {} }, plain.stats);
  for (let i = 0; i < 50; i++) assert.ok(!offer(b).equipment.some((u) => u.id === 'fireflies'));
});

test('Leaf Wings: a fresh press flaps once per level, holding the key does not', () => {
  const flaps = (airJumps, press) => {
    const p = Object.assign(createPlayer({ x: 0, y: 0, z: 0 }), { airJumps });
    let count = 0;
    for (let t = 0; t < 1; t += DT) { stepPlayer(p, { ...idle, jump: press(t) }, DT, open); count += p.events.filter((e) => e === 'flap').length; p.events.length = 0; if (p.grounded && t > 0.2) break; }
    return count;
  };
  const tapping = (t) => t % 0.16 < 0.05;
  assert.equal(flaps(0, tapping), 0);
  assert.equal(flaps(1, tapping), 1);
  assert.equal(flaps(2, tapping), 2);
  assert.equal(flaps(2, () => true), 0);
});
test('Spring Roots and Racing Stems do what they say', () => {
  const top = (b) => { const p = Object.assign(createPlayer({ x: 0, y: 0, z: 0 }), { tuning: b.stats.tuning }); let y = 0; for (let t = 0; t < 0.8; t += DT) { stepPlayer(p, { ...idle, jump: t < 0.05 }, DT, open); y = Math.max(y, p.y); } return y; };
  const pace = (b) => { const p = Object.assign(createPlayer({ x: 0, y: 0, z: 40 }), { tuning: b.stats.tuning }); for (let t = 0; t < 2; t += DT) stepPlayer(p, { ...idle, forward: 1 }, DT, open); return Math.hypot(p.vx, p.vz); };
  const plain = new Build(), better = new Build();
  better.take('feet'); better.take('legs');
  assert.ok(Math.abs(top(better) - 1.8) < 0.1, `jumped ${top(better)}`);
  assert.ok(Math.abs(pace(better) / pace(plain) - 1.07) < 0.01);
});

// ---------- Gadgets ----------
/** A player on an empty floor with some gadgets, and a log of what they hit. */
const fight = (...ids) => {
  const b = new Build(), player = createPlayer({ x: 0, y: 0, z: 0 }), log = { hits: [], healed: 0, booms: [], sounds: [] };
  for (const id of ids) b.take(id);
  const horde = new Horde(open, { aimAt() {}, locate: () => null, ground: () => 0, canWalk: () => true, next: {} }, new Proxy({}, { get: () => () => {} }));
  const foes = {
    get list() { return horde.list; }, centre: (e) => horde.centre(e), hit: (...a) => horde.hit(...a),
    shove(e, dir, force) { e.thrown = force; }, punted(e) { if (e.kind !== 'explody') return false; e.punted = true; return true; },
  };
  const g = new Gadgets({
    foes: () => foes, solids: () => open.solids, player: () => player, yaw: () => 0, eye: () => ({ x: player.x, y: player.y + 1.6, z: player.z }), aim: () => ({ x: 0, y: 0, z: -1 }),
    strike(target, damage) { log.hits.push([target, damage]); target.health -= damage; if (target.health <= 0) target.alive = false; },
    sound: (n) => log.sounds.push(n), burst() {}, boom: (at, r, look) => log.booms.push(look), beam() {}, heal: (n) => { log.healed += n; },
  });
  g.equip(b.stats);
  const add = (kind, x, z) => Object.assign(horde.add(kind, { x, y: 0, z }, { health: 5, damage: 1, speed: 1 }), { appear: 0 });
  return { g, b, player, log, horde, add, run(seconds) { for (let t = 0; t < seconds; t += DT) g.step(DT); } };
};
test('Sonic Perfume waits for someone to come close, then has to refill', () => {
  const f = fight('perfume'), far = f.add('shieldy', 0, -9);
  f.run(1);
  assert.equal(f.log.hits.length, 0);
  far.body.z = -3;
  f.run(1);
  assert.equal(f.log.hits.length, 1);
  assert.ok(far.thrown > 0);
  f.run(6); assert.equal(f.log.hits.length, 1);
  f.run(2); assert.equal(f.log.hits.length, 2);
});
test('WhatsApp Perfume: hurting one member of the chat hurts the others, once', () => {
  const f = fight('whatsapp'), one = f.add('shieldy', 0, -9);
  f.run(1); assert.equal(f.g.chat.size, 0, 'nobody to talk to yet');
  const two = f.add('shieldy', 3, -9), three = f.add('shieldy', -3, -9), late = f.add('shieldy', 0, -20);
  f.run(0.1);
  assert.deepEqual(new Set(f.g.chat.keys()), new Set([one, two, three]), 'the nearest three');
  assert.equal(f.g.bubbles().length, 3);
  // strike() in main.js reports every hit, also the ones that were passed on
  const strike = f.g.game.strike; f.g.game.strike = (t, n) => { f.g.heard(t, n); strike(t, n); };
  f.g.heard(one, 40); f.g.heard(one, 10); f.g.heard(late, 100);
  f.run(1);
  assert.deepEqual(f.log.hits.map(([t]) => t).sort(), [two, three].sort());
  for (const [, n] of f.log.hits) assert.ok(Math.abs(n - 15) < 1e-6, `passed on ${n}`);
  f.run(7); assert.equal(f.g.chat.size, 0, 'everyone leaves in the end');
  f.g.heard(one, 40); f.run(0.5); assert.equal(f.log.hits.length, 2);
  f.run(6); assert.equal(f.g.chat.size, 3, 'and the next one starts once it has refilled');
});
test('the group chat never pops an Explody next to you, and forgets the dead', () => {
  const f = fight('whatsapp'), far = f.add('shieldy', 0, -9), close = f.add('explody', 0, -3);
  f.run(0.1); assert.equal(f.g.chat.size, 2);
  f.g.heard(far, 100); f.run(1);
  assert.equal(f.log.hits.length, 0); assert.ok(close.alive);
  far.alive = false; f.run(0.1); assert.equal(f.g.chat.size, 1);
});
test('gadgets launch an Explody that is next to you instead of popping it in your face', () => {
  for (const id of ['perfume', 'stomp', 'cactus', 'mower']) {
    const f = fight(id), e = f.add('explody', 0, -1.5);
    f.player.sliding = true; f.player.vz = -14;
    if (id === 'stomp') f.g.landed(f.player);
    if (id === 'cactus') f.g.hurt(f.player);
    f.run(0.2);
    assert.ok(e.punted && e.alive && !f.log.hits.length, id);
  }
});
test('the Guard Bee stings what it can see, and leaves a close Explody alone', () => {
  const f = fight('bee'), near = f.add('explody', 0, -4), z = f.add('shieldy', 6, -9);
  f.run(3);
  assert.ok(f.log.hits.length >= 3 && f.log.hits.every(([t]) => t === z), 'stung the wrong one');
  assert.ok(near.alive);
});
test('the Petal Shield takes one hit, covers the rest of that burst and grows back', () => {
  const f = fight('petals');
  assert.ok(f.g.guard()); assert.ok(f.g.guard());
  f.run(1); assert.ok(!f.g.guard());
  f.run(13); assert.ok(f.g.guard());
  assert.ok(!fight().g.guard());
});
test('Lawn Mower cuts each enemy once per slide past it; Quake Seeds hit around you', () => {
  const f = fight('mower', 'stomp'), e = f.add('shieldy', 1, 0);
  f.player.vz = -14; f.run(0.3); assert.equal(f.log.hits.length, 0);
  f.player.sliding = true; f.run(0.3); assert.equal(f.log.hits.length, 1);
  f.g.landed(f.player); assert.equal(f.log.hits.length, 2);
  assert.ok(e.alive);
});
test('fire burns for its time and stops; frost slows and wears off', () => {
  const f = fight(), e = f.add('shieldy', 0, -20), speed = e.speed;
  f.g.ignite(e, { dps: 20, time: 3 }); f.g.chill(e, 2); f.g.mark(e, 0.25);
  assert.equal(e.speed, speed / 2);
  f.g.chill(e, 2); assert.equal(e.speed, speed / 2, 'twice is not slower');
  f.run(6);
  assert.equal(Math.round(f.log.hits.reduce((s, [, d]) => s + d, 0)), 60);
  assert.equal(e.speed, speed); assert.equal(e.marked, 0);
});
test('Nectar heals per kill, the Dynamo needs speed, and Second Spring is used up', () => {
  const f = fight('nectar', 'dynamo', 'spring');
  f.g.killed(); assert.equal(f.log.healed, 5);
  assert.equal(f.g.boost(5), 1); assert.ok(Math.abs(f.g.boost(40) - 1.15) < 1e-9);
  f.b.spend('spring'); assert.ok(!f.b.stats.gadgets.spring && !f.b.full('spring'));
});
