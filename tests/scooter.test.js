import test from 'node:test';
import assert from 'node:assert/strict';
import { Scooter, RIDE, TRICKS, trickFor } from '../js/scooter.js';
import { createPlayer, stepPlayer } from '../js/player.js';
import { weapon, WEAPONS } from '../js/guns.js';
import { Build, offerWeapons, UNLOCKED_CHANCE } from '../js/upgrades.js';
import { RECIPES } from '../js/sounds.js';
import { makeRng } from '../js/rng.js';

const DT = 1 / 120;
const block = (x0, x1, y0, y1, z0, z1) => ({ x0, x1, y0, y1, z0, z1, ramp: null, kind: 'floor' });
/** You on the scooter at 0,0,0, looking along -z. */
function ride({ solids = [block(-400, 400, -2, 0, -4000, 400)], pads = [] } = {}) {
  const map = { solids, pads }, player = Object.assign(createPlayer({ x: 0, y: 0, z: 0 }), { grounded: true, support: solids[0] }), log = { hits: [], shoved: [], sounds: new Set(), shouts: [], off: [], grace: 0, loaded: 0, healed: 0, tossed: [] };
  const foes = { list: [], boss: null, centre: (e) => ({ x: e.body.x, y: e.body.y + 1, z: e.body.z }), hit: (o, d, far) => (foes.boss && o.z - foes.boss.z < far ? { target: foes.boss, t: 1 } : null) };
  const store = new Map(), s = new Scooter({
    player: () => player, foes: () => foes, solids: () => solids, touch() {}, burst() {}, landed() {}, grace: (n) => { log.grace = n; },
    strike(e, damage) { log.hits.push([e, damage]); if (e.health !== undefined && (e.health -= damage) <= 0) e.alive = false; }, shove: (e, dir, force) => log.shoved.push([dir, force]),
    sound: (name) => log.sounds.add(name), shout: (text) => log.shouts.push(text), off: (crashed) => log.off.push(crashed),
    reload: (share) => { log.loaded += share; }, heal: (n) => { log.healed += n; }, toss: (damage, blast) => log.tossed.push({ damage, blast }),
  }, { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) });
  s.mount(weapon.scooter);
  const go = (seconds, how = {}) => {
    for (let t = 0; t < seconds; t += DT) {
      const input = { forward: 1, right: 0, jump: false, slide: false, yaw: 0, ...how };
      stepPlayer(player, s.on ? s.before(input, DT) : input, DT, map); player.events.length = 0;
      if (s.on) s.after(DT);
    }
  };
  return { s, player, foes, log, go, store, foe: (x, z, health = 50) => { const e = { alive: true, health, body: { x, y: 0, z } }; foes.list.push(e); return e; } };
}
const pace = (p) => Math.hypot(p.vx, p.vz);

test('it gets fast by itself and never stops getting faster', () => {
  const r = ride(); r.go(2); const early = pace(r.player);
  assert.ok(early > RIDE.base * 0.95, `${early}`);
  r.go(6); assert.ok(pace(r.player) > early + 8);
  r.go(1.5, { forward: -1 }); assert.ok(pace(r.player) < 5, 'and it has brakes');
});
test('it goes where you look', () => {
  const r = ride(); r.go(1.5); r.go(1, { yaw: Math.PI / 2 });
  assert.ok(r.player.vx < -20 && Math.abs(r.player.vz) < 2);
});
test('every direction is another trick, one press is one trick, and landing it makes you faster', () => {
  const names = new Set([-1, 0, 1].flatMap((f) => [-1, 0, 1].map((x) => trickFor(f, x).name)));
  assert.ok(names.size >= 6);
  const r = ride(); r.go(1.2); r.go(0.6); r.go(0.1, { jump: true }); const before = pace(r.player);
  r.go(0.6, { slide: true }); // held, not pressed again
  assert.deepEqual(r.s.names.map((n) => n.name), ['FRONTFLIP']);
  assert.ok(pace(r.player) > before + 1); assert.equal(r.s.trick, null); assert.ok(r.log.sounds.has('scootTrick'));
});
test('landing halfway through a trick throws you off and loses the combo', () => {
  const r = ride(); r.go(1); r.s.add('TEST', 100, 0); r.s.add('OTHER', 100, 0);
  r.player.y = 1.2; r.player.grounded = false; r.player.vy = -4;
  r.go(0.5, { slide: true });
  assert.deepEqual(r.log.off, [true]); assert.equal(r.s.on, false); assert.equal(r.s.score, 0); assert.match(r.log.shouts.at(-1), /WIPEOUT! -400/);
});
test('points add up, times the number of things, and are banked when you stop', () => {
  const r = ride(); r.go(0.5);
  r.s.add('A', 100, 0); r.s.add('B', 100, 0); assert.equal(r.s.total, 400);
  r.s.add('A', 100, 0); assert.ok(r.s.points < 280, 'the same thing again is worth less');
  for (let i = 0; i < 9; i++) r.s.add('A', 100, 0); assert.equal(r.s.steps, 5, 'and at some point nobody is impressed');
  const { total } = r.s; r.go(RIDE.window + 0.3);
  assert.equal(r.s.score, total); assert.equal(r.s.steps, 0); assert.equal(r.s.best, total); assert.equal(Number(r.store.get('oopsie-scooter')), total);
});
test('it runs people over, each one once, and a combo makes it hit harder', () => {
  const r = ride(); r.go(1.5); const e = r.foe(0, r.player.z - 12, 1000), aside = r.foe(5, r.player.z - 12);
  r.go(0.6); assert.equal(r.log.hits.filter(([t]) => t === e).length, 1); assert.ok(aside.alive); assert.ok(r.log.grace > 0 && r.log.shoved[0][0].y > 0.3);
  const plain = r.log.hits[0][1]; for (let i = 0; i < 30; i++) r.s.add(`T${i}`, 1, 0);
  r.foe(0, r.player.z - 12, 1000); r.go(0.6); const wild = r.log.hits[1][1];
  assert.ok(wild > plain * 2.4 && wild < plain * 3.5, `${plain} ${wild}`); assert.equal(r.s.wild, 1);
  r.foe(0, r.player.z - 12, 5); r.go(0.6); assert.ok(r.s.seen.has('ROADKILL'));
});
test('a boss is hurt and bounces you back', () => {
  const r = ride(); r.go(1.5); r.foes.boss = { z: r.player.z - 6 }; r.go(0.25);
  assert.equal(r.log.hits.length, 1); assert.ok(r.player.vy > 0 && r.s.on);
});
test('a wall sends you up and over it', () => {
  const r = ride({ solids: [block(-400, 400, -2, 0, -400, 40), block(-50, 50, 0, 7, -40, -25)] }); let high = 0;
  for (let i = 0; i < 60; i++) { r.go(0.05); high = Math.max(high, r.player.y); }
  assert.ok(high > 7 && r.player.z < -30, `${high} ${r.player.z}`); assert.ok(r.s.score > 0 || r.s.steps);
});
test('holding slide along an edge grinds it, and anywhere else you drift', () => {
  const r = ride({ solids: [block(-10, 1.2, -2, 0, -400, 40)] }); r.go(1);
  r.go(1, { slide: true }); assert.ok(r.s.grind && Math.abs(r.player.x - 1.15) < 0.1 && r.player.grounded); const { points } = r.s;
  r.go(0.5, { slide: true }); assert.ok(r.s.points > points + 150);
  r.go(0.1); assert.equal(r.s.grind, null);
  const wide = ride(); wide.go(1); wide.go(0.3, { slide: true }); assert.ok(!wide.s.grind && wide.s.drift > 0.2);
});
test('the battery runs out, but doing things keeps it going', () => {
  const r = ride({ solids: [block(-400, 400, -2, 0, -9000, 400)] }); r.go(RIDE.time + 0.5); assert.deepEqual(r.log.off, [false]);
  const b = ride(); b.go(5); const { fuel } = b.s; b.s.add('X', 1, 0.09); assert.ok(b.s.fuel > fuel + 0.08); assert.ok(b.s.hop() > 0.5);
});
test('it only shows up in The Garden once the gardener is beaten, and then often enough', () => {
  const rng = makeRng('scoot'), b = new Build(); let n = 0;
  for (let i = 0; i < 300; i++) assert.ok(!offerWeapons(b, () => rng.next()).some((w) => w.needs));
  for (let i = 0; i < 300; i++) { b.passed = []; n += offerWeapons(b, () => rng.next(), (k) => k === 'gardener').some((w) => w.id === 'scooter'); }
  assert.ok(n > 300 * UNLOCKED_CHANCE * 0.6 && n < 300 * UNLOCKED_CHANCE * 1.2, `${n}`);
  assert.equal(WEAPONS.filter((w) => w.needs).length, 1);
  assert.ok(!offerWeapons(new Build(), () => rng.next(), (k) => k === 'gardener').some((w) => w.needs === 'campaign'));
});
test('every sound it makes exists', () => { for (const s of ['On', 'Hum', 'Trick', 'Land', 'Grind', 'Drift', 'Ram', 'Horn', 'Bank', 'Crash']) assert.ok(`scoot${s}` in RECIPES, s); assert.ok(TRICKS.whip); });
test('standing against a wall never holds you there for long', () => {
  const r = ride({ solids: [block(-400, 400, -2, 0, -400, 40), block(-50, 50, 0, 5, -40, -0.5)] }); r.player.vx = r.player.vz = 0;
  r.go(2.5); assert.ok(r.player.z < -5, `${r.player.z}`);
});
test('tricks reload your guns, harder ones more, and the same one over and over less', () => {
  const pull = (n) => { const r = ride(); for (let i = 0; i < n; i++) { r.s.trick = { ...TRICKS.front, at: 1 }; r.s.finish(); } return r.log.loaded; };
  assert.ok(pull(1) > 0.2 && pull(1) < 0.3); assert.ok(pull(2) < 1.9 * pull(1));
  const r = ride(); r.s.trick = { ...TRICKS.mistL, at: 1 }; r.s.finish(); assert.ok(r.log.loaded > 0.35);
  const lazy = ride(); lazy.go(3); assert.equal(lazy.log.loaded, 0, 'just sitting on it gets you nothing');
});
test('running people over heals a little, but only if it kills them', () => {
  const r = ride(); r.go(1.5); r.foe(0, r.player.z - 12, 1000); r.go(0.6); assert.equal(r.log.healed, 0);
  r.foe(0, r.player.z - 12, 5); r.go(0.6); assert.equal(r.log.healed, RIDE.heal.kill);
});
test('get off in the middle of a combo and it flies on: the longer the combo, the bigger the bang', () => {
  const off = (n, throws = true) => { const r = ride(); r.go(0.5); for (let i = 0; i < n; i++) r.s.add(`T${i}`, 10, 0); const left = r.s.hop(throws); assert.equal(r.s.on, false); return { ...r.log.tossed[0], left }; };
  assert.equal(off(2).damage, undefined, 'not for free'); assert.equal(off(10, false).damage, undefined, 'only on purpose');
  assert.ok(off(3).damage < 150 && off(12).damage > 350 && off(12).blast > off(3).blast);
  assert.equal(off(40).damage, off(26).damage); assert.ok(off(3).left < off(2).left - 0.15, 'and it costs battery');
});
test('it steers into someone who is almost in the way, and nobody else', () => {
  const r = ride(); r.go(1.5); const near = r.foe(2.8, r.player.z - 14, 1000), far = r.foe(-9, r.player.z - 14, 1000);
  r.go(0.8); assert.deepEqual(r.log.hits.map(([e]) => e), [near]); assert.ok(far.alive);
});
test('getting on in mid air saves you from a fall, once until you land', () => {
  const r = ride(); r.go(0.1); r.s.hop(); r.s.stand();
  Object.assign(r.player, { grounded: false, support: null, y: 20, vy: -20 }); r.s.mount(weapon.scooter); assert.ok(r.player.vy > 8);
  r.s.hop(); r.player.vy = -20; r.s.mount(weapon.scooter); assert.equal(r.player.vy, -20);
  r.s.hop(); r.s.stand(); r.player.vy = -20; r.s.mount(weapon.scooter); assert.ok(r.player.vy > 8);
});
