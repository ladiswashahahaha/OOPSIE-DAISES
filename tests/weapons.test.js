import test from 'node:test';
import assert from 'node:assert/strict';
import { WEAPONS, CAMPAIGN, SPECIALS, GUNS, START, weapon } from '../js/guns.js';
import { ALL, MODS, Build, fits, offerMods, offerWeapons, FIST_CHANCE } from '../js/upgrades.js';
import { Arsenal, NUKE } from '../js/arsenal.js';
import { Picks } from '../js/picks.js';
import { FISTS } from '../js/fists.js';
import { Fallout } from '../js/fallout.js';
import { Gadgets } from '../js/gadgets.js';
import { Horde } from '../js/enemies.js';
import { createPlayer, stepPlayer } from '../js/player.js';
import { GRAVITY } from '../js/world.js';
import { makeRng } from '../js/rng.js';

const DT = 1 / 120, AHEAD = { x: 0, y: 0, z: -1 };
const box = (x0, x1, y0, y1, z0, z1) => ({ x0, x1, y0, y1, z0, z1, ramp: null, kind: 'floor' });
const idle = { forward: 0, right: 0, jump: false, slide: false, yaw: 0 };
const armed = (id, ...mods) => { const b = new Build(); b.swap(id); for (const m of mods) b.take(m); return b; };
const maxed = (id) => { const b = armed(id); for (const u of ALL) if (!u.spare) while (b.take(u.id)); return b; };

/** A player, some enemies that stand still, and a log of what got hurt. */
function range({ build = new Build(), walls = [], health = 1000 } = {}) {
  const solids = [box(-60, 60, -2, 0, -60, 60), ...walls], map = { solids, pads: [], spots: [], spawns: [] }, player = createPlayer({ x: 0, y: 0, z: 0 }), log = { hits: [], sounds: [], swept: 0, nuke: [] };
  const horde = new Horde(map, { aimAt() {}, locate: () => null, ground: () => 0, canWalk: () => true, next: {} }, new Proxy({}, { get: () => () => {} }));
  const foes = {
    horde, get list() { return horde.list; }, centre: (e) => (e.body ? horde.centre(e) : e), hit: (...a) => horde.hit(...a), shielded: (e, d) => horde.blocks(e, d),
    shove(e, dir, force) { e.leap = null; const k = force / e.weight; e.body.vx += dir.x * k; e.body.vy += dir.y * k; e.body.vz += dir.z * k; e.body.grounded = false; }, punted: () => false,
  };
  const strike = (target, damage) => { log.hits.push([target, damage]); target.health -= damage; if (target.health <= 0) target.alive = false; };
  const game = { foes: () => foes, solids: () => solids, player: () => player, yaw: () => 0, eye: () => ({ x: player.x, y: 1.6, z: player.z }), aim: () => AHEAD, floor: () => -20, strike, health: () => log.health ?? 100, warp(e, at) { Object.assign(e.body, at, { grounded: false }); }, place(at, was) { Object.assign(player, at, { grounded: false }); log.placed = was; }, caught: () => { log.caught = (log.caught ?? 0) + 1; }, shove: foes.shove, nudge(e, x, y, z) { e.body.vx += x; e.body.vy += y; e.body.vz += z; }, sound: (n) => log.sounds.push(n), burst() {}, boom() {}, beam() {}, heal() {}, landed() {}, nuke: (at, left) => log.nuke.push(left) };
  const gadgets = game.gadgets = new Gadgets(game), arsenal = new Arsenal(game);
  gadgets.equip(build.stats);
  return {
    build, player, log, horde, arsenal, gadgets, map,
    add: (kind, x, z, y = 0) => Object.assign(horde.add(kind, { x, y, z }, { health: health / 34, damage: 1, speed: 1 }), { appear: 0, facing: 0 }),
    /** think: let the enemies move. */
    run(seconds, { still = false, input = idle } = {}) {
      for (let t = 0; t < seconds; t += DT) {
        arsenal.before(); if (!still) horde.step(DT, player, -20); arsenal.after();
        arsenal.step(DT, false); gadgets.step(DT); stepPlayer(player, input, DT, map); player.events.length = 0;
      }
    },
    shoot(dir = AHEAD) { const g = build.stats.guns.find((w) => w.id === build.loadout.find((id) => !START.includes(id))), from = { x: player.x, y: player.y + 1.2, z: player.z }; if (g.use) return arsenal.use(g, from, dir); if (g.shot) arsenal.launch(g, from, dir, 1); else if (g.reap) return arsenal.reap(g, from, dir, 1); else if (g.chain) return arsenal.bolt(g, from, dir, 1); else arsenal.breathe(g, from, dir, 1); },
    hurt: (e) => log.hits.filter(([t]) => t === e).reduce((sum, [, d]) => sum + d, 0),
  };
}

test('every slot has a pool, and every weapon has its own name, words and picture', () => {
  for (const slot of [0, 1, 2]) assert.ok(WEAPONS.filter((w) => w.slot === slot).length >= 6);
  for (const key of ['id', 'name', 'text', 'row']) assert.equal(new Set(WEAPONS.map((w) => w[key])).size, WEAPONS.length, key);
  assert.deepEqual(GUNS.map((g) => g.slot), [0, 1, 2]);
});

test('the Garden offers one new gun per slot, now and then a fist instead of one, never something you have or just turned down', () => {
  const rng = makeRng('swap'), b = new Build(), seen = new Set();
  let last = [], fists = 0;
  for (let visit = 0; visit < 200; visit++) {
    const list = offerWeapons(b, () => rng.next());
    const odd = list.filter((w) => w.slot === 3); fists += odd.length;
    assert.ok(odd.length < 2 && list.every((w, i) => w.slot === i || w.slot === 3));
    for (const w of list) { assert.ok(!b.loadout.includes(w.id) && !last.includes(w.id), w.name); seen.add(w.id); }
    last = list.map((w) => w.id);
    if (visit % 2) b.swap(rng.pick(list).id);
  }
  assert.equal(seen.size, WEAPONS.filter((w) => !w.needs).length + FISTS.length);
  assert.ok(Math.abs(fists / 200 - FIST_CHANCE) < 0.12);
});

test('winning the campaign puts all its guns in The Garden, and in the choice for Practice', () => {
  const rng = makeRng('won'), b = new Build(), seen = new Set(), won = (kind) => kind === 'campaign';
  let visits = 0;
  for (let i = 0; i < 300; i++) { const got = offerWeapons(b, () => rng.next(), won).filter((w) => w.needs === 'campaign'); visits += got.length > 0; for (const w of got) seen.add(w.id); }
  assert.deepEqual([...seen].sort(), CAMPAIGN.map((w) => w.id).sort());
  assert.ok(visits > 300 * 0.35 && visits < 300 * 0.75, `${visits}`);
  for (let i = 0; i < 300; i++) assert.ok(!offerWeapons(b, () => rng.next()).some((w) => w.needs), 'not before you won it');
  const saved = { getItem: () => JSON.stringify({ loadout: ['railgun', 'capslock', 'blaster', 'fist'] }), setItem() {} };
  assert.deepEqual(new Picks(saved, won).loadout.slice(0, 2), ['railgun', 'capslock']);
  assert.deepEqual(new Picks(saved).loadout.slice(0, 2), ['rifle', 'shotgun']);
});

test('swapping only changes that slot, keeps your mods, and never leaks into another run', () => {
  const before = structuredClone(WEAPONS), b = new Build();
  b.take('seeds'); b.take('bounce'); b.swap('wasps');
  assert.deepEqual(b.loadout, ['wasps', 'shotgun', 'blaster', 'fist']);
  assert.ok(Math.abs(b.stats.guns[0].damage / weapon.wasps.damage - 1.14) < 1e-9);
  assert.equal(b.stats.guns[0].bounce, undefined, 'bouncing does nothing on wasps');
  assert.deepEqual(b.asleep('wasps'), ['Bouncing Beans']);
  b.swap('rifle'); assert.ok(b.stats.guns[0].bounce, 'and comes back with the next gun');
  for (const w of [...WEAPONS, ...SPECIALS, ...CAMPAIGN]) maxed(w.id);
  assert.deepEqual(WEAPONS, before);
  assert.deepEqual(new Build().stats.guns, GUNS);
});

test('every mod on offer does something on the weapon it is for', () => {
  for (const w of [...WEAPONS, ...SPECIALS, ...CAMPAIGN]) {
    for (const id of w.skip ?? []) assert.ok(MODS.some((m) => m.id === id && m.gun === w.slot), `${w.name} skips ${id}`);
    for (const m of MODS.filter((o) => o.gun === w.slot)) {
      const b = armed(w.id), works = fits(m, b.loadout);
      assert.equal(b.compare(m.id).length > 0, works, `${m.name} on ${w.name}`);
      if (works && !m.spare) while (!b.full(m.id)) { assert.ok(b.compare(m.id).length, `${m.name} level ${b.level(m.id) + 1} on ${w.name}`); b.take(m.id); }
    }
    assert.ok(offerMods(armed(w.id), w.slot).every((m) => fits(m, armed(w.id).loadout)));
    assert.ok(offerMods(maxed(w.id), w.slot).length);
  }
});

test('the rules of the three slots hold for every weapon, with every mod on it', () => {
  for (const w of [...WEAPONS, ...SPECIALS, ...CAMPAIGN]) {
    const g = maxed(w.id).stats.guns[w.slot], push = Math.abs(g.push) + (g.ride ?? 0);
    if (w.slot === 0) assert.ok(push / (g.passive ?? g.delay) < 7, `${w.name} only slows a fall a little`);
    if (w.slot === 1) {
      assert.equal(g.push, w.push); assert.equal(g.delay, w.delay);
      const every = g.clip > 2 ? g.delay : (g.clip * g.delay + g.reload) / g.clip;
      assert.ok(push / every < GRAVITY * 0.7, `${w.name} could keep you in the air`);
    }
    if (w.slot === 2) {
      assert.equal(g.damage, undefined, `${w.name} does no damage`);
      assert.ok(g.push / g.air.refillAir < GRAVITY, `${w.name} would let you fly forever`);
      assert.ok(g.air.refillAir >= g.air.refillGround);
    }
  }
});

test('weapons in a slot are different, not better, and secondaries hit harder than primaries', () => {
  const lasting = (g) => { // one target, close by, with reloads
    if (g.spin) { let t = 0, n = 0; while (n < g.clip) { const k = Math.min(1, t / g.spin.time); t += 1 / (1 / g.spin.from + (1 / g.delay - 1 / g.spin.from) * k); n++; } return (g.clip * g.damage) / (t + g.reload); }
    if (g.passive) return (g.damage * g.clip) / g.passive;
    if (g.wheel) return (g.clip * g.damage * 8) / (g.clip * g.delay + g.reload); // about how many bites one wheel gets out of somebody
    let sum = 0;
    for (let n = 0; n < g.clip; n++) sum += g.pellets * g.damage * (g.passes ?? 1) * (1 + (g.stick?.share ?? 0)) * (g.focus ? 1 + (g.focus.most - 1) * Math.min(1, (n * g.delay) / g.focus.time) : 1);
    const time = g.clip * g.delay + g.reload;
    return sum / time + (g.burn ? Math.min(1, g.burn.time / g.delay) * g.burn.dps : 0);
  };
  for (const w of [...WEAPONS, ...SPECIALS, ...CAMPAIGN]) {
    if (w.slot === 2) continue;
    const share = lasting(w) / lasting(GUNS[w.slot]);
    assert.ok(share > 0.6 && share < 1.2, `${w.name} does ${share.toFixed(2)} times the damage of the ${GUNS[w.slot].name}`);
    const burst = (g) => (g.pellets * g.damage * (g.wheel ? 8 : 1) * (g.focus?.most ?? 1)) * (g.auto ? 1 / g.delay : 1); // one shot, or a second of holding it down
    if (w.slot === 1) assert.ok(lasting(w) > lasting(GUNS[0]) * 0.85 && burst(w) >= 95, `${w.name} is too weak for a secondary`);
  }
});

test('wasps find an enemy you did not quite aim at, and leave the ones behind walls', () => {
  const f = range({ build: armed('wasps') }), e = f.add('shooty', 5, -18);
  for (let i = 0; i < 6; i++) f.shoot();
  f.run(1.2, { still: true });
  assert.ok(f.hurt(e) >= 50, `did ${f.hurt(e)}`);
  const g = range({ build: armed('wasps'), walls: [box(-20, 20, 0, 9, -10, -9)] }), hidden = g.add('shooty', 3, -18);
  g.shoot(); g.run(1.2, { still: true });
  assert.equal(g.hurt(hidden), 0);
});

test('a saw cuts everyone in line, comes back off a wall and stops at a shield', () => {
  const f = range({ build: armed('saw'), walls: [box(-20, 20, 0, 9, -21, -20)] }), a = f.add('shooty', 0, -6), b = f.add('shooty', 0.5, -12);
  f.shoot(); f.run(0.8, { still: true });
  assert.ok(f.log.hits.filter(([t]) => t === a || t === b).length >= 3, 'cuts again on the way back');
  f.run(5, { still: true }); assert.equal(f.arsenal.shots.length, 0);
  const g = range({ build: armed('saw') }), shield = g.add('shieldy', 0, -8), behind = g.add('shooty', 0, -12);
  g.shoot(); g.run(0.5, { still: true });
  assert.equal(g.hurt(shield) + g.hurt(behind), 0);
});

test('a pumpkin hurts everyone near it and throws you without hurting you', () => {
  const f = range({ build: armed('pumpkin') }), a = f.add('shooty', 0, -14), b = f.add('shooty', 2, -14);
  f.shoot(); f.run(1.2, { still: true });
  assert.ok(f.hurt(a) > 40 && f.hurt(b) > 30, `${f.hurt(a)} and ${f.hurt(b)}`);
  const g = range({ build: armed('pumpkin') });
  g.shoot({ x: 0, y: -1, z: 0 }); g.run(0.1);
  assert.ok(g.player.vy > 5);
});

test('lightning jumps from enemy to enemy, losing strength, and goes round shields', () => {
  const f = range({ build: armed('lightning') }), list = [0, 6, 12, 18, 24].map((x) => f.add('shieldy', x, -12));
  const path = f.shoot();
  assert.equal(path.length, 5);
  const did = list.map((e) => f.hurt(e));
  assert.ok(did[0] > did[1] && did[1] > did[2] && did[2] > did[3] && did[3] > did[4] && did[4] > 0, did.join());
});

test('the Snapdragon burns what is close and in front, not what is behind or far', () => {
  const f = range({ build: armed('dragon') }), near = f.add('shooty', 1, -6), far = f.add('shooty', 0, -16), behind = f.add('shooty', 0, 5);
  for (let i = 0; i < 10; i++) { f.shoot(); f.run(0.1, { still: true }); }
  const held = f.hurt(near);
  assert.ok(held > 110, `did ${held} in a second`);
  f.run(3.2, { still: true });
  assert.ok(f.hurt(near) > held + 50, 'keeps burning'); assert.equal(f.hurt(far) + f.hurt(behind), 0);
});

test('the Atom Blossom counts down, then wipes out the whole map, even if you are knocked out', () => {
  const f = range({ build: armed('nuke'), health: 300 }), far = [f.add('shieldy', 50, -55), f.add('shooty', -55, 50), f.add('zoomy', 2, 3)];
  f.shoot(); assert.ok(f.arsenal.armed);
  f.run(NUKE.fuse, { still: true });
  assert.equal(f.log.hits.length, 0, 'gives you time');
  f.run(3.5, { still: true });
  assert.deepEqual(f.log.nuke, [3, 2, 1, 0]);
  assert.ok(far.every((e) => !e.alive));
  assert.equal(f.log.hits.length, 3, 'everyone once');
  assert.ok(!f.arsenal.armed); f.run(3, { still: true }); assert.equal(f.arsenal.fields.length, 0);
  const down = range({ build: armed('nuke') }); down.shoot(); // knocked out before it goes off
  for (let t = 0; t < 5; t += DT) down.arsenal.carryOn(DT);
  assert.equal(down.log.nuke.at(-1), 0, 'goes off without you');
  const over = range({ build: armed('nuke') }); over.shoot({ x: 0, y: 1, z: 0 }); over.player.y = 200; over.run(6.5); assert.equal(over.log.nuke.at(-1), 0, 'goes off in the air too');
  assert.ok(weapon.nuke.air.refillGround >= 90 && maxed('nuke').stats.guns[2].air.refillGround > 60, 'takes incredibly long');
});

test('the Grapevine pulls you to a wall, reels in a light enemy and keeps its charge when it misses', () => {
  const f = range({ build: armed('vine'), walls: [box(-5, 5, 0, 20, -31, -30)] });
  assert.ok(f.shoot({ x: 0, y: 0.4, z: -0.9165 }));
  let quick = 0; for (let i = 0; i < 15; i++) { f.run(0.1); quick = Math.max(quick, Math.hypot(f.player.vx, f.player.vz)); }
  assert.ok(quick > 15 && f.player.z < -20, `got to ${f.player.z}`);
  assert.equal(f.arsenal.hook, null);
  const g = range({ build: armed('vine') }), e = g.add('zoomy', 0, -20);
  assert.ok(g.shoot());
  assert.ok(e.body.vz > 5); assert.equal(g.log.hits.length, 0);
  assert.equal(range({ build: armed('vine') }).shoot({ x: 0, y: 1, z: 0 }), false);
});

test('the Hummingbird dash protects you and shoves enemies aside', () => {
  const f = range({ build: armed('hummingbird') }), e = f.add('shooty', 0.5, -3);
  f.shoot(); assert.ok(f.gadgets.guard());
  f.run(0.2, { still: true });
  assert.ok(f.player.vz < -10 && Math.hypot(e.body.vx, e.body.vz) > 5);
  f.run(0.4, { still: true }); assert.ok(!f.gadgets.guard());
});

test('the Black Tulip gathers enemies and lets them go again', () => {
  const f = range({ build: armed('tulip', 'frost') }), a = f.add('shooty', -5, -9), b = f.add('shooty', 5, -9);
  const apart = () => Math.hypot(a.body.x - b.body.x, a.body.z - b.body.z), before = apart();
  f.shoot({ x: 0, y: -0.1, z: -0.995 }); f.run(2.2);
  assert.ok(apart() < before * 0.4, `still ${apart()} apart`);
  assert.equal(f.log.hits.length, 0); assert.ok(a.cold > 0);
  f.run(3); assert.equal(f.arsenal.fields.length, 0);
});

test('a Bounce Shroom throws whatever lands on it, again and again', () => {
  const f = range({ build: armed('shroom') });
  f.shoot({ x: 0, y: -1, z: 0 });
  let ups = 0, high = 0, was = 0;
  for (let i = 0; i < 50; i++) { f.run(0.1); if (f.player.vy > 5 && was <= 5) ups++; was = f.player.vy; high = Math.max(high, f.player.y); }
  assert.ok(ups >= 2 && high > 5, `${ups} bounces, ${high} m`);
  for (let i = 0; i < 4; i++) { f.player.x = i * 3; f.shoot({ x: 0, y: -1, z: 0 }); f.run(0.2); }
  assert.ok(f.arsenal.fields.length <= 2);
});

test('molasses slows enemies and bullets inside it, not you, and wears off', () => {
  const run = (jar) => {
    const f = range({ build: armed('molasses') }), e = f.add('floaty', 0, -8, 0.5);
    if (jar) f.arsenal.grow('jar', f.build.stats.guns[2], { x: 0, y: 1, z: -8 }, { x: 0, y: 1, z: 0 });
    f.horde.shots.push({ x: 0, y: 1, z: -11, vx: 10, vy: 0, vz: 0, look: 'dart', r: 0.1, life: 9, health: 1, damage: 1 });
    const x = f.player.x; f.run(0.3, { input: { ...idle, forward: 1 } });
    return { shot: f.horde.shots[0].x, you: f.player.z, x, f, e };
  };
  const slow = run(true), quick = run(false);
  assert.ok(Math.abs(slow.shot / quick.shot - 0.35) < 0.02, `${slow.shot} against ${quick.shot}`);
  assert.equal(slow.you, quick.you);
  slow.f.run(6); assert.equal(slow.f.arsenal.fields.length, 0);
});

test('in a fight the bomb ends the whole wave, also the ones still on their way, and takes half of a boss', () => {
  const fall = (link) => {
    const told = [], hits = [], horde = { list: [4, 60, 260].map((x, id) => ({ id, kind: 'shieldy', x, alive: true, health: 9000 })), centre: (e) => ({ x: e.x, y: 1, z: 0 }) };
    const boss = { alive: true, state: 'idle', maxHealth: 800, health: 800 };
    const b = {
      kills: 0, queue: ['zoomy', 'splitty'], horde, boss, heart: boss, link, centre: () => ({ x: 30, y: 1, z: 0 }), game: { struck: (t, amount) => hits.push(amount) },
      share: (...a) => told.push(a), kill(e) { e.alive = false; horde.list = horde.list.filter((o) => o !== e); this.kills++; told.push(['by', link?.hand ?? link?.me]); },
    };
    b.fallout = new Fallout(b); b.fallout.drop({ x: 0, y: 0, z: 0 });
    return { b, told, hits, horde };
  };
  const { b, hits, horde } = fall(null);
  assert.equal(b.queue.length, 0);
  b.fallout.step(0.1); assert.deepEqual(horde.list.map((e) => e.x), [60, 260], 'the wave travels');
  horde.list.push({ id: 9, kind: 'zoomy', x: 5, alive: true, health: 1 }); // turns up behind it
  for (let t = 0; t < 3; t += DT) b.fallout.step(DT);
  assert.equal(horde.list.length, 0); assert.equal(b.kills, 6); assert.deepEqual(hits, [400]); assert.equal(b.fallout.fires.length, 0);
  const friend = fall({ me: 0, hand: 2 }); friend.b.link.hand = null;
  for (let t = 0; t < 3; t += DT) friend.b.fallout.step(DT);
  assert.ok(friend.told.filter((a) => a[0] === 'by').every((a) => a[1] === 2), 'counted for whoever threw it');
  const asked = []; fall({ guest: true, scorch: (at) => asked.push(at) }); assert.equal(asked.length, 1, 'a guest leaves it to the host');
});

test('a banana cuts on the way out and back, then lands in your hand', () => {
  const f = range({ build: armed('banana') }), a = f.add('shooty', 0, -8), b = f.add('shooty', 0.5, -15);
  f.shoot(); f.run(2.5, { still: true });
  assert.equal(f.log.hits.filter(([t]) => t === a).length, 2); assert.equal(f.log.hits.filter(([t]) => t === b).length, 2);
  assert.equal(f.log.caught, 1); assert.equal(f.arsenal.shots.length, 0);
  const g = range({ build: armed('banana'), walls: [box(-9, 9, 0, 9, -11, -10)] }), hidden = g.add('shooty', 0, -14);
  g.shoot(); g.run(2.5, { still: true }); assert.equal(g.hurt(hidden), 0); assert.equal(g.log.caught, 1);
});

test('a full pull of the bow goes through a crowd, a quick tap barely hurts one', () => {
  const pull = (drawn) => {
    const f = range({ build: armed('bow') }), list = [-10, -16, -22].map((z) => f.add('shooty', 0, z)), g = f.build.stats.guns[0];
    f.arsenal.launch(g, { x: 0, y: 1.1, z: 0 }, AHEAD, 1, drawn); f.run(1, { still: true });
    return list.map((e) => f.hurt(e));
  };
  const full = pull(1), tap = pull(0.05);
  assert.ok(full.every((n) => n >= 80), full.join()); assert.ok(tap[0] > 5 && tap[0] < 45 && !tap[1] && !tap[2], tap.join());
});

test('burrs hold on, pop together when you reload or wait, and mine the walls', () => {
  const f = range({ build: armed('burrs') }), e = f.add('shooty', 0, -8), friend = f.add('shooty', 2, -8);
  for (let i = 0; i < 6; i++) { f.shoot(); f.run(0.12, { still: true }); }
  const before = f.hurt(e); assert.ok(before > 20 && before < 35); assert.equal(f.hurt(friend), 0);
  assert.ok(f.arsenal.popBurrs()); assert.ok(f.hurt(e) > before * 2.5); assert.ok(f.hurt(friend) > 10);
  assert.ok(!f.arsenal.popBurrs()); f.run(0.1, { still: true }); assert.equal(f.arsenal.fields.length, 0);
  f.shoot(); f.run(2.2, { still: true }); assert.equal(f.arsenal.fields.length, 0, 'on their own too');
  const g = range({ build: armed('burrs'), walls: [box(-9, 9, 0, 9, -11, -10)] }); g.shoot(); g.run(1);
  assert.equal(g.arsenal.fields.length, 1); const late = g.add('shooty', 0, -9); g.run(0.1, { still: true }); assert.ok(g.hurt(late) > 0);
});

test('a melon rolls along the floor, off walls and over shields, stronger every time', () => {
  const f = range({ build: armed('melon') }), list = [-8, -14, -20].map((z) => f.add('shieldy', 0, z));
  f.shoot(); f.run(1.2, { still: true });
  const did = list.map((e) => f.hurt(e)); assert.ok(did[0] > 100 && did[1] > did[0] && did[2] > did[1], did.join());
  const g = range({ build: armed('melon'), walls: [box(-9, 9, 0, 9, -13, -12)] }); g.shoot(); g.run(0.7, { still: true });
  const [m] = g.arsenal.shots; assert.ok(m.vz > 0 && Math.abs(m.y - 0.55) < 0.2, `at ${m.y}`);
  g.run(6, { still: true }); assert.equal(g.arsenal.shots.length, 0);
});

test('a gnome stands guard, shoots what it can see and gives up in the end', () => {
  const f = range({ build: armed('gnome'), walls: [box(-9, 9, 0, 9, -21, -20)] }), hidden = f.add('shooty', 0, -24), e = f.add('shooty', 6, -10);
  f.shoot({ x: 0, y: -0.2, z: -0.98 }); f.run(12, { still: true });
  assert.ok(Math.abs(f.hurt(e) - weapon.gnome.damage) < 1, `did ${f.hurt(e)}`); assert.equal(f.hurt(hidden), 0); assert.equal(f.arsenal.fields.length, 0);
  const many = range({ build: armed('gnome') }); for (let i = 0; i < 5; i++) { many.shoot({ x: 0, y: -0.5, z: -0.866 }); many.run(0.6); } assert.ok(many.arsenal.fields.length <= 4);
});

test('the pigeon goes where you look, round a corner if it has to, and hits harder the longer it flies', () => {
  const f = range({ build: armed('pigeon'), walls: [box(-3, 3, 0, 9, -11, -10)] }), e = f.add('shooty', 0, -20);
  let dir = { x: 0.6, y: 0, z: -0.8 };
  f.arsenal.game.look = () => ({ from: { x: 0, y: 1.2, z: 0 }, dir });
  f.shoot(dir); f.run(0.55, { still: true });
  const [bird] = f.arsenal.shots, d = Math.hypot(e.body.x - bird.x, e.body.z - bird.z); bird.look = () => ({ from: bird, dir: { x: (e.body.x - bird.x) / d, y: 0, z: (e.body.z - bird.z) / d } });
  f.run(1.5, { still: true });
  assert.ok(f.hurt(e) > weapon.pigeon.damage, `did ${f.hurt(e)}`); assert.equal(f.arsenal.shots.length, 0);
});

test('the Switcheroo trades places, and keeps its charge when nobody is there', () => {
  const f = range({ build: armed('swap') }), e = f.add('shieldy', 0, -20);
  assert.ok(f.shoot()); assert.ok(Math.abs(f.player.z + 20) < 0.1 && Math.abs(e.body.z) < 0.1); assert.equal(f.log.hits.length, 0);
  assert.equal(range({ build: armed('swap') }).shoot(), false);
});

test('the Sundial takes you back 3 seconds, with your old health, and shoves whoever was close', () => {
  const f = range({ build: armed('sundial') });
  f.log.health = 90; f.run(1, { still: true }); f.log.health = 20;
  f.run(2.5, { still: true, input: { ...idle, forward: 1 } });
  assert.ok(f.player.z < -8); const e = f.add('shooty', 0, f.player.z - 2);
  assert.ok(f.shoot()); assert.ok(Math.abs(f.player.z) < 0.1); assert.equal(f.log.placed, 90); assert.ok(e.body.vz < -5);
  assert.equal(f.shoot(), false, 'nothing to go back to yet');
});

test('a bubble floats off with enemies and with you, and hurts nobody', () => {
  const f = range({ build: armed('bubble') }), e = f.add('shooty', 0, -9);
  f.shoot({ x: 0, y: -0.1, z: -0.995 }); f.run(2.6);
  assert.ok(e.body.y > 3, `at ${e.body.y}`); assert.equal(f.log.hits.length, 0);
  f.run(2); assert.equal(f.arsenal.fields.length, 0);
  const you = range({ build: armed('bubble') }); you.shoot({ x: 0, y: -1, z: 0 }); you.run(2); assert.ok(you.player.y > 3, `you at ${you.player.y}`);
});
