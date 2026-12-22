import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL, BODY, EQUIPMENT, GROWTHS, MODS, Build, offerWeapons, offer } from '../js/upgrades.js';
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
      const [r, s, g] = b.stats.guns, { gadgets: o, traits: t } = b.stats;
      // Many bonuses only count some of the time; this is a guess at how much of it.
      const now = 1 + (o.dynamo?.most ?? 0) * 0.3 + (o.garland?.each ?? 0) * 2 + (o.clover?.chance ?? 0) * 2 + (t.glass ?? 0) + (t.rage ?? 0) * 0.25 + (t.glove ?? 0) * 0.4 + (g.air.wind ?? 0) * 0.4;
      const more = Math.max((r.damage / r.delay / (GUNS[0].damage / GUNS[0].delay)) * (now + (r.last ?? 0) / 3), ((s.damage * s.pellets) / (GUNS[1].damage * GUNS[1].pellets)) * (now + (s.fresh ?? 0) * 0.3));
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
    get list() { return horde.list.filter((e) => e.alive); }, centre: (e) => horde.centre(e), hit: (...a) => horde.hit(...a),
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

// ---------- Second growths ----------
test('a body part holds one second growth, the other one replaces it, and there is always another choice', () => {
  const b = new Build(), rng = makeRng('growths'), random = () => rng.next();
  for (const on of new Set(GROWTHS.map((u) => u.on))) assert.ok(BODY.some((u) => u.id === on) && GROWTHS.filter((u) => u.on === on).length === 2, on);
  assert.ok(b.take('keeneye')); assert.equal(b.rival('nightbloom').id, 'keeneye'); assert.equal(b.rival('stump'), undefined);
  assert.ok(b.take('nightbloom'));
  assert.equal(b.level('keeneye'), 0); assert.equal(b.stats.traits.head, undefined); assert.equal(b.stats.regenRate, 0);
  while (b.take('head')); assert.equal(b.level('nightbloom'), 1, 'the normal upgrade stays out of it'); assert.equal(b.stats.regenRate, 0);
  for (let i = 0; i < 80; i++) { // long after everything else is full
    const three = offer(b, random).body.filter((u) => u.on);
    assert.equal(new Set(three.map((u) => u.on)).size, 3);
    b.take(rng.pick(three).id);
  }
  for (const on of new Set(GROWTHS.map((u) => u.on))) assert.ok(GROWTHS.filter((u) => u.on === on && b.level(u.id)).length <= 1);
});
test('a second growth that makes your guns hit harder always has a price', () => {
  const plain = new Build().stats;
  for (const id of ['glasspetals', 'keeneye', 'ragesap', 'tailwind', 'glove']) {
    const b = new Build(); b.take(id); const { stats: s } = b, { traits: t } = s;
    assert.ok(s.armour > plain.armour || s.maxHealth < plain.maxHealth || s.parryHeal < 1 || t.elsewhere < 1 || t.ground < 0, id);
  }
});
test('every bonus to your guns adds up and none multiplies, so the luckiest run stays sane', () => {
  const f = fight('glasspetals', 'tailwind', 'glove', 'ragesap', 'garland', 'garland', 'garland', 'dynamo', 'dynamo', 'dynamo', 'secondwind', 'secondwind'), { tricks } = f.g;
  f.g.game.health = () => ({ now: 5, max: 80 });
  f.player.grounded = false; for (let i = 0; i < 9; i++) f.g.killed(); tricks.punched(); tricks.used(f.b.stats.guns[2]);
  assert.ok(Math.abs(f.g.boost(40) - (1 + 0.12 + 0.15 + 0.2 + 0.25 + 0.2 + 0.35 + 0.16)) < 1e-9, `${f.g.boost(40)}`);
  f.run(7); f.player.grounded = true; f.g.game.health = () => ({ now: 80, max: 80 });
  assert.ok(Math.abs(f.g.boost(0) - 1.02) < 1e-9, 'and it all wears off');
});
const jumpy = (extra) => Object.assign(createPlayer({ x: 0, y: 30, z: 0 }), { grounded: false, airTime: 1, jumped: true, ...extra });
test('Seed Glider: holding jump sails down slowly, but never holds you up or slows a hop', () => {
  const time = (p, jump, from = 30) => { p.y = from; let t = 0; for (; t < 30 && !p.grounded; t += DT) stepPlayer(p, { ...idle, jump }, DT, open); return t; };
  const fall = time(jumpy({}), true), sail = time(jumpy({ glides: true }), true);
  assert.ok(sail > fall * 3 && sail < 12, `${fall} and ${sail}`);
  assert.ok(Math.abs(time(jumpy({ glides: true }), false) - fall) < 0.05, 'only while you hold jump');
  const hop = (glides) => { const p = Object.assign(createPlayer({ x: 0, y: 0, z: 0 }), { glides }); let n = 0; for (let t = 0; t < 4; t += DT) { stepPlayer(p, { ...idle, jump: true }, DT, open); n += p.events.filter((e) => e === 'jump').length; p.events.length = 0; } return n; };
  assert.equal(hop(true), hop(false));
});
test('Crash Roots dive fast and land with a slam; without them the key does nothing', () => {
  for (const dives of [true, false]) {
    const p = jumpy({ dives }), seen = [];
    let t = 0;
    for (; !p.grounded; t += DT) stepPlayer(p, { ...idle, slide: true, dive: t === 0 }, DT, open), seen.push(...p.events.splice(0));
    assert.equal(seen.includes('slam'), dives); assert.ok(dives ? t < 0.8 : t > 1.4, `${t}`);
  }
  const f = fight('diveroots'), e = f.add('shieldy', 2, 0);
  f.g.tricks.slammed(f.player); assert.equal(f.log.hits.length, 1); assert.ok(e.thrown > 0);
});
test('Wall Roots kick off a wall three times, and only off a wall', () => {
  const room = { ...open, solids: [...open.solids, { x0: 1, x1: 3, y0: 0, y1: 60, z0: -20, z1: 20, ramp: null, kind: 'wall' }] };
  const kicks = (wallJumps, x) => {
    const p = jumpy({ wallJumps, x }); let n = 0;
    for (let t = 0; !p.grounded && t < 20; t += DT) { stepPlayer(p, { ...idle, right: 1, jump: t % 0.3 < 0.05 }, DT, room); const k = p.events.splice(0).filter((e) => e === 'kickOff').length; if (k) assert.ok(p.vx < 0, 'away from the wall'); n += k; }
    return n;
  };
  assert.equal(kicks(3, 0.5), 3); assert.equal(kicks(0, 0.5), 0);
  const far = jumpy({ wallJumps: 3, x: -30 }); stepPlayer(far, { ...idle, jump: true }, DT, room); assert.ok(!far.events.includes('kickOff'));
});
test('Skater Stems keep a slide going, Hopper Stems build speed faster', () => {
  const slide = (id) => { const b = new Build(); if (id) b.take(id); const p = Object.assign(createPlayer({ x: 0, y: 0, z: 50 }), { tuning: b.stats.tuning, vz: -14 }); for (let t = 0; t < 3; t += DT) stepPlayer(p, { ...idle, slide: true }, DT, open); return Math.hypot(p.vx, p.vz); };
  assert.ok(slide('skater') > slide() + 4, `${slide('skater')} and ${slide()}`);
  const hop = (id) => { const b = new Build(); if (id) b.take(id); const p = Object.assign(createPlayer({ x: 0, y: 0, z: 58 }), { tuning: b.stats.tuning }); for (let t = 0; t < 5; t += DT) stepPlayer(p, { ...idle, forward: 1, jump: true }, DT, open); return Math.hypot(p.vx, p.vz); };
  assert.ok(hop('hopper') > hop() + 2, `${hop('hopper')} and ${hop()}`);
});

// ---------- The new items and mods ----------
test('Daisy Chain grows with quick kills and falls apart; Pinwheel charges the gadget and your jumps', () => {
  const f = fight('garland', 'pinwheel'); let charged = 0; f.g.game.charge = (n) => { charged += n; };
  f.player.flapped = 2;
  for (let i = 0; i < 7; i++) f.g.killed();
  assert.equal(f.g.tricks.links, 5); assert.ok(Math.abs(f.g.boost(0) - 1.1) < 1e-9);
  assert.equal(f.player.flapped, 0); assert.ok(Math.abs(charged - 7 * 0.35) < 1e-9);
  f.run(4.1); assert.equal(f.g.tricks.links, 0);
});
test('Lucky Penny: a shot through a coin goes on into the nearest enemy, and through other coins first', () => {
  const f = fight('penny'), near = f.add('shieldy', 4, -8), far = f.add('shieldy', 0, -25), eye = { x: 0, y: 1.6, z: 0 };
  assert.ok(!f.g.tricks.flip(eye, { x: 0, y: 0, z: -1 }), 'no coin yet');
  f.g.killed({ x: 0, y: 1.2, z: -8 }); f.g.killed({ x: 2, y: 1.2, z: -8 });
  assert.equal(f.g.tricks.coins.length, 2);
  assert.ok(!f.g.tricks.flip(eye, { x: 0, y: 0, z: 1 }), 'you have to hit it');
  assert.ok(f.g.tricks.flip(eye, { x: 0, y: 0, z: -1 }));
  assert.deepEqual(f.log.hits, [[near, 140]]); assert.ok(far.alive); assert.equal(f.g.tricks.coins.length, 0);
  f.g.tricks.punched({ x: 0, y: 1, z: -2 }); assert.equal(f.g.tricks.coins.length, 1); f.run(3); assert.equal(f.g.tricks.coins.length, 0);
});
test('Corpse Flower goes off a moment later, and never in your face with an Explody', () => {
  const f = fight('corpse'), e = f.add('shieldy', 2, -10), boom = f.add('explody', 1, -2);
  f.g.killed({ x: 0, y: 1, z: -10 }); assert.equal(f.log.hits.length, 0);
  f.run(0.3); assert.deepEqual(f.log.hits.map(([t]) => t), [e]);
  f.g.killed({ x: 0, y: 1, z: -2 }); f.run(0.3); assert.ok(boom.punted && boom.alive);
});
test('Grumpy Cloud goes after whoever you shot, then the next one, then home', () => {
  const f = fight('cloud'), one = f.add('shieldy', 0, -9), two = f.add('shieldy', 3, -9), gun = f.b.stats.guns[0], { sky } = f.g.tricks;
  f.run(2); assert.equal(f.log.hits.length, 0, 'it waits for you');
  f.g.shot(gun, one, 10, false, f.g.game.foes().centre(one)); f.run(2.5);
  assert.ok(f.log.hits.length >= 2 && f.log.hits.every(([t]) => t === one));
  one.alive = false; f.log.hits.length = 0; f.run(2); assert.ok(f.log.hits.length && f.log.hits.every(([t]) => t === two));
  two.alive = false; f.run(9); assert.equal(sky.mood, 'home');
});
test('Comet Skates burn whoever walks into the trail, for a while', () => {
  const f = fight('skates'); f.player.sliding = true; f.player.grounded = true;
  for (let i = 0; i < 60; i++) { f.player.z -= 0.1; f.g.step(DT); }
  f.player.sliding = false; assert.ok(f.g.tricks.trail.length >= 5);
  const e = f.add('shieldy', 0, -3); f.run(1.2); assert.ok(f.log.hits.length >= 2 && f.log.hits.every(([t]) => t === e));
  f.run(5); assert.equal(f.g.tricks.trail.length, 0); f.log.hits.length = 0; f.run(2); assert.equal(f.log.hits.length, 0);
});
test('Four-Leaf Clover is lucky about as often as it says', () => {
  const f = fight('clover', 'clover', 'clover'); let n = 0;
  for (let i = 0; i < 20000; i++) n += f.g.tricks.luck() === 3;
  assert.ok(n > 1150 && n < 1650, `${n}`); assert.equal(fight().g.tricks.luck(), 1);
});
test('the new weapon mods do what they say', () => {
  const f = fight('laststraw', 'quickdraw', 'closetalker', 'mulcher', 'slipload', 'secondwind'), { tricks } = f.g, [first, second, gadget] = f.b.stats.guns, e = f.add('shieldy', 0, -3), at = (z) => ({ x: 0, y: 1, z });
  assert.equal(tricks.mods(first, 36), 0); assert.ok(Math.abs(tricks.mods(first, 12) - 0.25) < 1e-9);
  assert.equal(tricks.mods(second, 8), 0); tricks.drew(); assert.ok(Math.abs(tricks.mods(second, 8) - 0.2) < 1e-9); f.run(1); assert.equal(tricks.mods(second, 8), 0);
  assert.ok(Math.abs(f.g.shot(second, e, 100, false, at(-3)) - 120) < 1e-6); assert.ok(Math.abs(f.g.shot(second, e, 100, false, at(-30)) - 80) < 1e-6);
  const back = []; f.g.game.load = (...a) => back.push(a);
  f.g.killed(); assert.deepEqual(back, [[1, 1]]); f.g.shot(first, e, 10, false, at(-3)); f.g.killed(); f.run(1); f.g.shot(second, e, 10, false, at(-3)); f.run(1); f.g.killed(); assert.equal(back.length, 1, 'only for its own kills');
  assert.equal(tricks.slid(first), 11); assert.equal(tricks.slid(first), 0, 'not by tapping the key');
  tricks.used(gadget); assert.ok(Math.abs(f.g.boost(0) - 1.08) < 1e-9); f.run(3.1); assert.equal(f.g.boost(0), 1);
});
test('Night Bloom drinks from what you shoot, never from bullets, and Keen Eye wants heads', () => {
  const f = fight('nightbloom'), e = f.add('shieldy', 0, -3), gun = f.b.stats.guns[1], at = { x: 0, y: 1, z: -3 };
  f.g.shot(gun, e, 40, false, at); assert.equal(f.log.healed, 2); f.g.shot(gun, { look: 'orb' }, 40, false, at); assert.equal(f.log.healed, 2);
  f.g.shot(gun, e, 4000, false, at); assert.equal(f.log.healed, 8, 'and only so much at once');
  const k = fight('keeneye'); assert.ok(k.g.shot(gun, e, 100, true, at) > 134 && k.g.shot(gun, e, 100, false, at) < 91);
});
test('fire and the cloud work on every boss, whatever its moves are called', () => {
  const f = fight('cloud'), boss = { alive: true, gone() {}, health: 1e4 }, foes = f.g.game.foes();
  Object.defineProperty(foes, 'heart', { get: () => boss }); const centre = foes.centre; foes.centre = (t) => (t === boss ? { x: 0, y: 5, z: -12 } : centre(t));
  f.g.ignite(boss, { dps: 20, time: 1 }, { x: 0, y: 5, z: -12 }); f.run(1.2); assert.equal(f.log.hits.length, 2);
  f.g.shot(f.b.stats.guns[0], boss, 10, false, foes.centre(boss)); f.run(3); assert.ok(f.log.hits.length >= 4, `${f.log.hits.length}`);
});

test('a new weapon can be looked at in the menu: it has no rival growth', () => { for (const w of offerWeapons(new Build())) assert.ok(!new Build().rival(w.id)); });
