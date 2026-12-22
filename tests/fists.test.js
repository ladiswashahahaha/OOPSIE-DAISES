import test from 'node:test';
import assert from 'node:assert/strict';
import { FISTS, Knuckles } from '../js/fists.js';
import { Fist, PUNCH, PARRY } from '../js/punch.js';
import { Build } from '../js/upgrades.js';
import { WEAPONS, weapon } from '../js/guns.js';
import { Horde } from '../js/enemies.js';
import { createPlayer } from '../js/player.js';
import { RECIPES } from '../js/sounds.js';

const DT = 1 / 120, eye = { x: 0, y: 1.6, z: 0 }, AHEAD = { x: 0, y: 0, z: -1 };
const floor = { x0: -60, x1: 60, y0: -2, y1: 0, z0: -60, z1: 60, ramp: null, kind: 'floor' };
/** You with this on your fist, and enemies that stand still. */
function ring(id, { health = 1000, take = [] } = {}) {
  const build = new Build(); build.swap(id); for (const u of take) build.take(u);
  const map = { solids: [floor], pads: [], spots: [], spawns: [] }, player = Object.assign(createPlayer({ x: 0, y: 0, z: 0 }), { grounded: true }), log = { hurt: new Map(), shoved: new Map(), punched: 0, spat: [], sounds: [] };
  const horde = new Horde(map, { aimAt() {}, locate: () => null, ground: () => 0, canWalk: () => true, next: {} }, new Proxy({}, { get: () => () => {} }));
  const foes = { get list() { return horde.list; }, centre: (e) => horde.centre(e), hit: (...a) => horde.hit(...a), shielded: (e, d) => horde.blocks(e, d), punted: (e) => e.kind === 'explody' };
  const fist = new Fist(), k = new Knuckles({
    foes: () => foes, solids: () => map.solids, player: () => player, stats: () => build.stats, clear: () => true, burst() {}, boom() {},
    strike(t, n) { log.hurt.set(t, (log.hurt.get(t) ?? 0) + n); t.health -= n; if (t.health <= 0) t.alive = false; },
    shove(t, dir, force) { log.shoved.set(t, { dir, force }); }, sound: (name) => log.sounds.push(name), spit: (g) => log.spat.push(g), punched: () => log.punched++, ready() { fist.time = Infinity; },
  });
  return {
    build, player, log, fist, k, horde, hurt: (e) => log.hurt.get(e) ?? 0,
    add: (kind, x, z, y = 0) => Object.assign(horde.add(kind, { x, y, z }, { health: health / 34, damage: 1, speed: 1 }), { appear: 0, facing: 0 }),
    /** Holds the key for `seconds`, or presses it once. aim: where you look. */
    punch(aim = AHEAD, seconds = 0, parry = () => false) {
      const news = []; fist.press();
      for (let t = 0; t < Math.max(seconds, 0.5); t += DT) {
        if (t < seconds) fist.press();
        const n = fist.step(DT, parry, () => k.land(eye, aim), build.stats.fist);
        if (n) news.push(n);
        if (n === 'swing') k.swing(eye, aim);
        k.step(DT, eye, aim);
      }
      return news;
    },
  };
}

test('every fist has its own name, words, picture and sounds, and none is simply stronger', () => {
  const all = [...WEAPONS, ...FISTS];
  for (const key of ['id', 'name', 'text', 'row']) assert.equal(new Set(all.map((w) => w[key])).size, all.length, key);
  for (const f of FISTS) {
    assert.equal(f.slot, 3); assert.ok(f.sound in RECIPES && f.hit in RECIPES, f.id);
    const share = (f.damage * (f.flurry?.most ?? 1)) / f.every / (PUNCH.damage / PUNCH.every);
    assert.ok(share > 0.45 && share < 1.25, `${f.name} does ${share.toFixed(2)} times the damage of a bare fist`);
  }
});

test('every fist parries just as well as the bare one, and no more often', () => {
  for (const { id } of FISTS) { // with bullets everywhere and the key held down
    const n = ring(id).punch(AHEAD, 9, () => true).filter((what) => what === 'parry').length;
    assert.ok(n >= 4 && n <= Math.ceil(9 / PARRY.every), `${id} ${n}`);
  }
  for (const { id } of FISTS) { // a single punch, with a shot that arrives this much later
    for (const [late, caught] of [[0.01, true], [PARRY.window - 0.02, true], [PARRY.window + 0.05, false]]) {
      const r = ring(id); let t = 0;
      assert.equal(r.punch(AHEAD, 0, () => (t += DT) > late).includes('parry'), caught, `${id} ${late}`);
    }
  }
});
test('holding down a fast fist does not open more chances to parry', () => {
  const r = ring('patty'); let open = 0, swings = 0;
  for (let t = 0; t < 5.5; t += DT) { r.fist.press(); if (r.fist.step(DT, () => false, () => false, r.build.stats.fist) === 'swing') swings++; open += r.fist.opened; }
  assert.ok(swings > 20 && open <= Math.ceil(5.5 / PUNCH.every), `${open} of ${swings}`);
});

test('Thorn Fists works on all of them, and the card shows what changes', () => {
  for (const { id } of FISTS) {
    const plain = ring(id), grown = ring(id, { take: ['arms'] });
    for (const r of [plain, grown]) { r.e = r.add('shooty', 0, -2); r.punch(); }
    assert.ok(Math.abs(grown.hurt(grown.e) / plain.hurt(plain.e) - 1.35) < 0.02, id);
    if (id !== 'fist') { assert.ok(new Build().compareSwap(id).length, id); assert.equal(plain.build.loadout.length, 4); assert.equal(plain.build.stats.guns.length, 3); }
    assert.equal(plain.log.punched, 1, `${id}: one punch, one coin`);
  }
});

test('the scythe dashes, cuts everyone on the way once, and a kill gives the dash back', () => {
  const r = ring('scythe'), a = r.add('shooty', 1, -2.5), b = r.add('shooty', -1, -2.5), behind = r.add('shooty', 0, 3), far = r.add('shooty', 0, -9);
  r.punch();
  assert.ok(r.player.vz <= -weapon.scythe.dash.push + 1); assert.equal(r.hurt(a), weapon.scythe.damage); assert.equal(r.hurt(b), weapon.scythe.damage); assert.equal(r.hurt(behind) + r.hurt(far), 0);
  r.player.grounded = false; const { vz } = r.player; r.k.dashed = true; r.fist.reset(); r.punch(); assert.equal(r.player.vz, vz, 'one dash until you land');
  const k = ring('scythe', { health: 30 }); k.player.grounded = false; k.add('shooty', 0, -2); k.punch(); assert.equal(k.k.dashed, false); k.fist.press(); assert.equal(k.fist.step(DT, () => false, () => false, k.build.stats.fist), 'swing');
});
test('the Thunder Mitt hits everyone close and throws you off the floor', () => {
  const r = ring('thunder'), near = r.add('shooty', 0, -1.5), edge = r.add('shooty', 2, -4.5); r.punch();
  assert.ok(r.hurt(near) > r.hurt(edge) && r.hurt(edge) >= weapon.thunder.damage * 0.5); assert.ok(r.player.vz > 10);
  const up = ring('thunder'); up.punch({ x: 0, y: -1, z: 0 }); assert.ok(up.player.vy > 10);
  const air = ring('thunder'); air.punch({ x: 0, y: 1, z: 0 }); assert.equal(air.player.vy, 0, 'nothing there to push off');
});
test('Patty Cake hits harder with every slap, and starts over after a miss', () => {
  const r = ring('patty', { health: 1e5 }), e = r.add('shooty', 0, -2); r.punch(AHEAD, 3);
  assert.equal(r.k.rhythm, weapon.patty.flurry.most); assert.ok(r.hurt(e) > weapon.patty.damage * 16);
  e.body.z = -30; r.punch(AHEAD, 0.3); assert.equal(r.k.rhythm, 1);
});
test('Chompers swallows whoever it finishes and spits them out once', () => {
  const r = ring('chomper', { health: 30 }); r.add('shooty', 0, -2); r.punch(); assert.ok(r.k.full); r.punch(); r.punch(); r.punch(); assert.equal(r.log.spat.length, 1); assert.equal(r.k.full, false);
  const big = ring('chomper'); big.add('shooty', 0, -2); big.punch(); assert.equal(big.k.full, false);
});
test('the Beanstalk throws both of you up, and hits harder in the air', () => {
  const r = ring('beanstalk'), e = r.add('shooty', 0, -2); e.body.grounded = true; r.punch(); assert.ok(r.log.shoved.get(e).dir.y > 0.95 && r.player.vy >= 11); const once = r.hurt(e);
  r.punch(); e.body.grounded = false; r.punch(); assert.ok(r.hurt(e) >= once * 3);
});
test('the Jack-in-the-Box reaches far, one at a time', () => {
  const r = ring('jack'), a = r.add('shooty', 0.6, -18), b = r.add('shooty', 0, -30), c = r.add('shooty', -8, -15); r.punch(); assert.equal(r.hurt(a), weapon.jack.damage); assert.equal(r.hurt(b) + r.hurt(c), 0);
});
test('no fist keeps you in the air by itself', () => {
  for (const f of FISTS) { if (f.dash) continue; assert.ok((f.push ?? 0) / f.every < 22 * 0.8, f.name); } // the scythe has one dash per jump
});
test('Explody is punted, not beaten, by any of them', () => {
  for (const { id } of FISTS) { const r = ring(id, { health: 30 }), e = r.add('explody', 0, -2); r.punch(); assert.equal(r.hurt(e), 0, id); }
});
