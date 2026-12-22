import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMap } from '../js/mapgen.js';
import { Nav } from '../js/nav.js';
import { createPlayer } from '../js/player.js';
import { EVENTS, Events, findStage, onStall, RULES, STALL, swing } from '../js/events.js';
import { BOOSTS } from '../js/boosts.js';
import { SPECIALS, START, weapon, WEAPONS } from '../js/guns.js';
import { Build } from '../js/upgrades.js';

const DT = 1 / 60, sent = (v) => JSON.parse(JSON.stringify(v)), quiet = () => new Proxy({}, { get: () => () => {} });
/** One computer in a fight. wire: what a guest's messages go into, and a host's go out of. */
function setup(name = 'sunny-goose-1', { link = null, team = 1, random = Math.random } = {}) {
  const map = generateMap(name), player = createPlayer(map.spawns[0]), log = { boosts: [], bites: 0, deals: [], over: 0, shared: [] };
  const eyes = { yaw: 0 };
  const game = { player: () => player, eyes: () => eyes, free: () => true, title() {}, announce() {}, play() {}, boost: (id) => log.boosts.push(id), forget: (id) => { log.boosts = log.boosts.filter((b) => b !== id); }, bitten: () => { log.bites++; }, deal: (id, price) => { if (log.poor) return false; log.deals.push([id, price]); return true; } };
  const battle = { map, nav: new Nav(map), wave: 3, link, effects: quiet(), team: Array.from({ length: team }, (_, id) => ({ id, body: player })), eventOver: () => { log.over++; }, share(what, ...args) { if (what === 'event') { log.shared.push(sent(args)); events.hear(...args); } } };
  const events = new Events(battle, game, random);
  const run = (s) => { for (let t = 0; t < s && events.on; t += DT) events.step(DT); };
  /** Stands in front of something on the stall, looking at it. */
  const go = (place) => { const at = onStall(events.data.at, [place[0], 0, place[2] + 1.4]); Object.assign(player, at); eyes.yaw = events.data.at[3]; };
  return { map, player, battle, events, log, run, go, ready: () => run(RULES.ready + 0.1) };
}

test('events only come after odd waves, from the third, and are never missed twice in a row', () => {
  const { events } = setup(), came = [];
  assert.equal(events.due(1, true), false); assert.equal(events.due(4, false), false);
  for (let i = 0; i < 600; i++) came.push(events.due(3 + i * 2, true));
  const share = came.filter(Boolean).length / came.length;
  assert.ok(share > 0.68 && share < 0.88, `${share}`);
  assert.ok(!came.some((c, i) => i && !c && !came[i - 1]));
});

test('every event comes by before one comes back, with the shop early on', () => {
  for (let k = 0; k < 40; k++) {
    const { events } = k ? { events: new Events({}, {}) } : setup(), kinds = Object.keys(EVENTS), list = Array.from({ length: 15 }, () => events.next());
    assert.ok(list.indexOf('shop') < 2);
    for (let i = 0; i < 15; i += 5) assert.deepEqual(list.slice(i, i + 5).sort(), kinds.slice().sort());
    assert.ok(!list.some((e, i) => i && e === list[i - 1]), list.join());
  }
});

test('every event finds room on every map, and leaves the map as it was', () => {
  for (const name of ['sunny-goose-1', 'way-0', 'way-3', 'way-5', 'way-8']) {
    const s = setup(name), { events, map, battle } = s, before = map.solids.length;
    for (const kind of Object.keys(EVENTS)) {
      events.begin(kind);
      assert.equal(events.kind, kind, `${name} ${kind}`);
      assert.deepEqual(sent(events.data), events.data);
      const { at, rings, spots, stock } = events.data;
      if (at) { const ground = battle.nav.ground(at[0], at[2], at[1]); assert.ok(Math.abs(ground - at[1]) < 0.1, `${name} ${kind} floats`); if (kind !== 'pinata') { assert.ok(map.solids.length > before); assert.ok(Math.hypot(at[0] - s.player.x, at[2] - s.player.z) > 5); } }
      if (rings) assert.equal(rings.length, RULES.rings, name);
      if (spots) assert.equal(spots.length, events.data.goal + events.data.showing - 1);
      if (stock) assert.deepEqual(stock.map((id) => weapon[id].slot), [0, 1, 2]);
      s.run(90);
      assert.equal(events.on, false, `${kind} never ended`);
      assert.equal(map.solids.length, before);
    }
    assert.equal(s.log.over, 5);
    assert.deepEqual(s.log.boosts, [], 'doing nothing wins nothing');
  }
});

test('stalls stand flat and the piñata never swings through a wall, wherever you are', () => {
  for (const name of ['m0', 'm2', 'm5', 'm6']) {
    const map = generateMap(name), nav = new Nav(map);
    for (let k = 0; k < 6; k++) {
      const from = nav.nodes[Math.floor((nav.nodes.length * (k + 0.5)) / 6)], at = findStage(map, nav, from), high = findStage(map, nav, from, { sky: 16, swings: true });
      for (const place of [STALL.morel, STALL.bell, ...STALL.guns]) { const p = onStall(at, place); assert.ok(Math.abs(nav.ground(p.x, p.z, at[1]) - at[1]) < 0.1, `${name} ${k}`); }
      for (let t = 0; t < 22; t += 0.5) { const c = swing(high, t, 1); assert.ok(!map.solids.some((o) => c.x > o.x0 - 1 && c.x < o.x1 + 1 && c.y > o.y0 - 1 && c.y < o.y1 + 1 && c.z > o.z0 - 1 && c.z < o.z1 + 1), `${name} ${k}`); }
    }
  }
});

test('the races can be won, for a boost', () => {
  const d = setup(); d.events.begin('daisies');
  assert.equal(d.events.list.length, 0, 'nothing to hit before the clock starts');
  d.ready();
  while (d.events.on) { const [t] = d.events.list, c = t.centre(); assert.equal(d.events.hit({ ...c, y: c.y + 10 }, { x: 0, y: -1, z: 0 }, 30).target, t); d.events.strike(t, 1); }
  assert.deepEqual(d.log.boosts, ['gold']);
  const r = setup(); r.events.begin('rings'); r.ready();
  for (const [x, y, z] of r.events.data?.rings.slice() ?? []) { Object.assign(r.player, { x, y: y - 0.9, z }); r.events.step(DT); }
  assert.deepEqual(r.log.boosts, ['wind']);
  const p = setup(); p.events.begin('pinata'); p.ready();
  for (let i = 0; i < 200 && p.events.on; i++) p.events.strike(p.events.targets[0], 50);
  assert.deepEqual(p.log.boosts, ['sugar']);
  assert.equal(d.log.over + r.log.over + p.log.over, 3);
});

test('Morel sells you one gun, or none if you are too weak', () => {
  const s = setup(); s.events.begin('shop'); s.ready();
  s.go(STALL.guns[0]); assert.equal(s.events.near.what, 'gun'); assert.equal(s.events.near.n, 0);
  s.log.poor = true; s.events.press(); assert.equal(s.events.sold, null); assert.equal(s.events.done, false);
  s.log.poor = false; s.events.press();
  const id = s.events.data.stock[0];
  assert.deepEqual(s.log.deals, [[id, weapon[id].price]]);
  s.go(STALL.guns[2]); assert.equal(s.events.near, null, 'one each');
  s.run(3); assert.equal(s.events.on, false, 'nobody waits once everybody is done');
  const b = setup(); b.events.begin('shop'); b.ready(); b.go(STALL.bell); assert.equal(b.events.near.what, 'bell'); b.events.press(); b.run(3);
  assert.equal(b.events.on, false); assert.deepEqual(b.log.deals, []);
});

test('the machine gives, and takes it all back when it bites', () => {
  const rolls = [], s = setup(undefined, { random: () => rolls.shift() ?? 0.99 });
  s.events.begin('machine'); s.ready(); s.go(STALL.machine);
  assert.equal(s.events.near.what, 'pull');
  rolls.push(0.9, 0.9, 0.9); s.events.press(); assert.equal(s.log.boosts.length, 1);
  rolls.push(0.9, 0.9, 0.9); s.events.press(); assert.equal(s.log.boosts.length, 2);
  rolls.push(0.1); s.events.press();
  assert.deepEqual(s.log.boosts, []); assert.equal(s.log.bites, 1); assert.ok(s.events.done);
  const j = setup(undefined, { random: () => rolls.shift() ?? 0.99 }); j.events.begin('machine'); j.ready(); j.go(STALL.machine);
  rolls.push(0.9, 0.01, 0); j.events.press(); assert.equal(j.events.near.what, 'take'); j.events.press();
  assert.deepEqual(j.log.deals, [[SPECIALS[0].id, 0]]);
});

test('friends: a guest sees the same, helps, and gets the prize too', () => {
  const host = setup(undefined, { link: { players: 2, me: 0 }, team: 2 }), guest = setup(undefined, { link: { guest: true, players: 2, me: 1, send: (m) => host.events.from(1, sent(m)) }, team: 2 });
  const pass = () => { for (const args of host.log.shared.splice(0)) guest.events.hear(...args); };
  const both = (s) => { for (let t = 0; t < s; t += DT) { host.events.step(DT); guest.events.step(DT); pass(); } };
  host.events.begin('daisies'); pass(); both(RULES.ready + 0.1);
  assert.equal(host.events.data.goal, 15); assert.deepEqual(guest.events.data, host.events.data);
  for (let i = 0; host.events.on && i < 40; i++) { const who = i % 2 ? guest : host; who.events.strike(who.events.list[0], 1); pass(); }
  assert.deepEqual(host.log.boosts, ['gold']); assert.deepEqual(guest.log.boosts, ['gold']); assert.equal(guest.events.on, false);
  host.events.begin('shop'); pass(); both(RULES.ready + 0.1);
  host.events.finished(); both(3); assert.ok(host.events.on, 'waits for the other one');
  guest.events.finished(); both(2); assert.ok(!host.events.on && !guest.events.on);
  host.events.begin('pinata'); pass(); both(4); host.events.strike(host.events.targets[0], 100); host.log.shared.length = 0;
  const late = setup(undefined, { link: { guest: true, players: 3, me: 2, send() {} } }); late.events.join(sent(host.events.pack()));
  assert.equal(late.events.health, host.events.health); assert.ok(Math.abs(late.events.left - host.events.left) < 0.01); assert.equal(late.events.list.length, 1);
});

test('boosts change something and end again, and max health has a floor', () => {
  for (const id of Object.keys(BOOSTS)) {
    const b = new Build(), plain = JSON.stringify(b.stats);
    b.boost(id); assert.notEqual(JSON.stringify(b.stats), plain, id);
    b.forget(); assert.equal(JSON.stringify(b.stats), plain, id);
  }
  const b = new Build(), full = b.stats.maxHealth; b.pay(20); assert.equal(b.stats.maxHealth, full - 20);
});

test('special guns are only for sale: never in The Garden, never what you start with', () => {
  for (const s of SPECIALS) { assert.ok(!WEAPONS.includes(s)); assert.ok(!START.includes(s.id)); assert.ok(weapon[s.from] || s.from === undefined); assert.ok(s.price >= 10 && s.price <= 20); assert.equal(s.tint.length, 3); }
  assert.equal(new Set([...WEAPONS, ...SPECIALS].map((w) => w.id)).size, WEAPONS.length + SPECIALS.length);
});
