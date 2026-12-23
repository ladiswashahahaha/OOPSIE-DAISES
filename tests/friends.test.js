import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMap } from '../js/mapgen.js';
import { buildLavaPit } from '../js/lavapit.js';
import { buildAcidWell } from '../js/acidwell.js';
import { Nav } from '../js/nav.js';
import { Horde } from '../js/enemies.js';
import { Demolisher } from '../js/demolisher.js';
import { Devourer } from '../js/devourer.js';
import { Landlord } from '../js/landlord.js';
import { Overseer } from '../js/overseer.js';
import { Toelicker } from '../js/toelicker.js';
import { Sole } from '../js/sole.js';
import { Hunger } from '../js/hunger.js';
import { buildLarder } from '../js/larder.js';
import { Reaper } from '../js/reaper.js';
import { Grudge } from '../js/grudge.js';
import { buildAllotment } from '../js/allotment.js';
import { buildFootbath } from '../js/footbath.js';
import { buildStomach } from '../js/stomach.js';
import { buildGraveyard } from '../js/graveyard.js';
import { buildBackyard } from '../js/backyard.js';
import { buildObservatory } from '../js/observatory.js';
import { Oopsie } from '../js/oopsie.js';
import { createPlayer } from '../js/player.js';
import { waveSpec, waveEnemies } from '../js/waves.js';
import { blend, kindOf, packEnemy, packShot, plain, unpackEnemy, unpackShot } from '../js/wire.js';
import { Lead } from '../js/lead.js';
import { Member } from '../js/coop.js';
import { tidyCode } from '../js/net.js';

const DT = 1 / 120, one = { health: 1, damage: 1, speed: 1 };
const quiet = (extra = {}) => new Proxy(extra, { get: (o, k) => o[k] ?? (() => {}) });
const sent = (v) => JSON.parse(JSON.stringify(v)); // what is left after a trip over the wire
const team = (map) => [0, 1].map((n) => { const body = createPlayer(map.spawns[n]); return { id: n, way: n, body, footing: { ...body } }; });

test('more friends means more and tougher enemies, and alone nothing changed', () => {
  for (const n of [1, 4, 9, 23]) {
    assert.deepEqual(waveSpec(n), waveSpec(n, 1));
    assert.ok(waveEnemies(n, () => 0.5, 2).length > waveEnemies(n, () => 0.5).length);
    assert.ok(waveSpec(n, 4).health > waveSpec(n, 2).health && waveSpec(n, 2).health > waveSpec(n).health);
  }
  assert.equal(waveSpec(10).bossHealth, 1);
  assert.ok(waveSpec(10, 2).bossHealth > 1);
});

test('enemies split up over two players, and each finds its own way', () => {
  const map = generateMap('sunny-goose-1'), nav = new Nav(map), players = team(map), horde = new Horde(map, nav, quiet());
  for (const p of players) { const spots = map.spots.slice().sort((a, b) => Math.hypot(a.x - p.body.x, a.z - p.body.z) - Math.hypot(b.x - p.body.x, b.z - p.body.z)); for (const s of spots.slice(1, 3)) horde.add('zoomy', s, one); }
  for (let t = 0; t < 1; t += DT) horde.lead(DT, players, -40);
  assert.deepEqual([...new Set(horde.list.map((e) => e.prey.id))].sort(), [0, 1]);
  assert.notDeepEqual(nav.way(0).dist, nav.way(1).dist);
});

test('an enemy looks the same after a trip over the wire, and slides between two moments', () => {
  const map = generateMap('sunny-goose-1'), horde = new Horde(map, new Nav(map), quiet()), e = horde.add('spinny', map.spots[0], one), copy = new Horde(map, new Nav(map), quiet());
  horde.add('shieldy', map.spots[1], one);
  Object.assign(e, { facing: 3, act: 'chase', appear: 0 });
  const a = sent(packEnemy(e)); e.body.x += 1; e.facing = -3; const b = sent(packEnemy(e)); // past the half turn
  assert.equal(kindOf(a), 'spinny');
  const o = copy.add(kindOf(a), { x: 0, y: 0, z: 0 }, one);
  unpackEnemy(o, a, b, 0.5);
  assert.ok(Math.abs(o.body.x - (e.body.x - 0.5)) < 0.01);
  assert.ok(Math.abs(o.facing) > 3, 'turns the short way round');
  const big = horde.add('snipey', map.spots[2], one, false, true);
  for (const act of ['stomp', 'mend', 'flee']) {
    Object.assign(big, { act, extra: 0.25 });
    const row = sent(packEnemy(big)), twin = copy.add(kindOf(row), big.body, one, !!(row[2] & 1), !!(row[2] & 2));
    unpackEnemy(twin, row, row, 1);
    assert.deepEqual([twin.act, twin.extra, twin.size, twin.lava], [act, 0.25, big.size, false]);
  }
});

test('a bullet flies the same on both computers', () => {
  const map = generateMap('sunny-goose-1'), horde = new Horde(map, new Nav(map), quiet()), players = team(map);
  for (const look of ['dart', 'orb', 'seeker', 'hook', 'slug', 'spark']) {
    horde.fire({ id: 3, damage: 7, prey: players[1] }, look, { x: 0, y: 30, z: 0 }, { x: 0, y: 0, z: 1 });
    const s = horde.shots.at(-1); s.id = 5;
    const c = unpackShot(sent(packShot(s)), (id) => players.find((p) => p.id === id));
    for (const k of ['x', 'vx', 'vz', 'damage', 'look', 'r', 'health', 'split', 'seek', 'shove', 'by']) assert.deepEqual(c[k], s[k], `${look} ${k}`);
    assert.ok(c.prey === players[1]);
  }
});

for (const [name, Fight, arena] of [['Demolisher', Demolisher, buildLavaPit], ['Devourer', Devourer, buildAcidWell], ['The Landlord', Landlord, buildBackyard], ['The Overseer', Overseer, buildObservatory], ['The Toelicker', Toelicker, buildFootbath], ['The Sole', Sole, buildStomach], ['The Reaper', Reaper, buildGraveyard], ['The Hunger', Hunger, buildLarder], ['The Gardener', Grudge, buildAllotment], ['The Oopsie', Oopsie, buildLavaPit]]) {
  test(`${name}: a friend's copy keeps up with the real one`, () => {
    const map = arena(), map2 = arena(), p = createPlayer(map.spawns[0]), real = new Fight(1, map, new Nav(map), quiet({ minionsLeft: () => 0 }), p), copy = new Fight(1, map2, new Nav(map2), quiet({ minionsLeft: () => 0 }), p);
    const states = new Set();
    let last = sent(real.pack());
    for (let t = 0; t < 40; t += DT) {
      real.think(DT, p, p); real.carry?.(DT, p); real.harm(DT, p, p);
      if (Math.round(t / DT) % 6) continue;
      const now = sent(real.pack());
      copy.unpack(blend(last, now, 1)); copy.unpack(now); copy.carry?.(DT, p); copy.harm(DT, p, p); copy.bump(DT, p);
      last = now; states.add(real.state);
      assert.equal(copy.state, real.state);
      assert.ok(Math.abs(copy.health - real.health) < 1);
    }
    assert.ok(states.size > 3, [...states].join());
    const target = real.worms?.[0] ?? real.feet?.[2] ?? real.lenses?.[3] ?? real;
    assert.ok(real.part(real.nameOf(target)) === target, 'the name of a part finds that part again');
    if (!real.worms) assert.ok(real.part(real.nameOf(real)) === real, 'and so does the boss as a whole');
    for (const mark of ['look', 'body', 'event']) assert.equal(mark in real, false, `battle.js would take a boss with .${mark} for something else, and a friend's hits would be lost`);
  });
}

test('the host only believes sensible messages', () => {
  const hits = [], shown = [], enemy = { id: 3, alive: true, body: {} };
  const battle = { on: true, horde: { list: [enemy], shots: [] }, damage: (e, n) => hits.push(n), acts: { boom: (...a) => shown.push(a), enter: () => assert.fail('only the host moves everyone') }, each: (f) => f() };
  const lead = new Lead(battle, { you: {}, members: new Map(), clock: () => 0 }, {});
  for (const n of ['a lot', NaN, null, Infinity, -5]) lead.receive(1, { k: 'hurt', id: 3, n });
  assert.ok(hits.every((n) => n === 0));
  lead.receive(1, { k: 'hurt', id: 99, n: 5 }); assert.equal(hits.length, 5);
  lead.receive(1, { k: 'show', n: 'enter', a: ['demolisher'] });
  lead.receive(1, { k: 'show', n: 'constructor', a: [] });
  lead.receive(1, { k: 'show', n: 'boom', a: [{ x: 0, y: 0, z: 0 }, 5, { damage: 9999 }] });
  assert.equal(shown[0].length, 2, 'a friend\'s explosion never hurts you');
});

test('names, codes and places from others are cleaned up', () => {
  assert.equal(tidyCode(' ab-c 2e '), 'ABC2E');
  const m = new Member(2, '<img src=x>'); assert.ok(!/[<>=]/.test(m.name));
  m.take({ x: 'nowhere', y: null, z: 4, s: 'king', g: 99 });
  assert.equal(m.body.x, 0); assert.equal(m.state, 'late'); assert.equal(m.gun, 2);
  assert.deepEqual(plain({ x: 1.23456, y: 2, z: 3, extra: () => {} }), { x: 1.23, y: 2, z: 3 });
});

test('what a friend picks in The Garden goes onto their character, one thing at a time', async () => {
  const { Build } = await import('../js/upgrades.js');
  const { news } = await import('../js/news.js');
  const a = new Build(), b = new Build();
  assert.deepEqual(news(a, b), []);
  b.take('head'); b.swap('thorn'); b.take('perfume');
  assert.deepEqual(news(a, b).map((n) => [n.kind, n.id]), [['swap', 'thorn'], ['body', 'head'], ['equipment', 'perfume']]);
  assert.deepEqual(news(b, a).map((n) => n.id), ['rifle'], 'something used up just goes away');
});

test('when The Oopsie bats a friend\'s shot back, it goes to that friend', () => {
  const body = createPlayer({ x: 5, y: 0, z: 5 }), at = [], battle = { on: true, horde: { list: [] }, boss: { bat: (p) => at.push(p) } };
  const lead = new Lead(battle, { you: {}, members: new Map([[2, { body }]]), clock: () => 0 }, {});
  lead.receive(2, { k: 'bat' }); lead.receive(7, { k: 'bat' }); // nobody we know
  assert.deepEqual(at, [body]);
});

test('a boss that starts on its next move does not jump back into the middle of the last one', () => {
  const last = { state: 'dying', clock: 5.4, x: 0 }, now = { state: 'grab', clock: 0.1, x: 2 };
  assert.deepEqual(blend(last, now, 0.5), { state: 'dying', clock: 5.4, x: 1 });
  assert.equal(blend(last, { ...now, state: 'dying', clock: 5.6 }, 0.5).clock, 5.5);
});
