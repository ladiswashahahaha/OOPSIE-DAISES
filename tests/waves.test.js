import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMap } from '../js/mapgen.js';
import { buildLavaPit } from '../js/lavapit.js';
import { Nav } from '../js/nav.js';
import { Horde, KINDS } from '../js/enemies.js';
import { Demolisher } from '../js/demolisher.js';
import { waveSpec, waveEnemies } from '../js/waves.js';
import { createPlayer, stepPlayer } from '../js/player.js';
import { makeRng } from '../js/rng.js';

const DT = 1 / 120;
const idle = { forward: 0, right: 0, jump: false, slide: false, yaw: 0 };
const one = { health: 1, damage: 1, speed: 1 };

/** A map with a player standing on it and an api that writes down what happens. */
function arena(map, at = map.spawns[0]) {
  const log = { hurt: 0, hits: [], lost: 0, relocated: 0, blasts: 0, spat: 0, done: 0 };
  const nav = new Nav(map), player = createPlayer(at);
  const api = new Proxy({
    hurt(amount, from, how) { log.hurt += amount; log.hits.push(how); },
    killed(e) { e.alive = false; log.blasts++; },
    lost(e) { e.alive = false; log.lost++; },
    relocate() { log.relocated++; },
    minionsLeft: () => 0, spit() { log.spat++; }, bossDone() { log.done++; },
    explosion(p, radius, by, how) { if (how.damage && Math.hypot(p.x - player.x, p.y - player.y, p.z - player.z) < radius) log.hurt += how.damage; },
  }, { get: (o, k) => o[k] ?? (() => {}) });
  return { map, nav, player, api, log, horde: new Horde(map, nav, api) };
}

test('enemies can walk, leap or bounce from any spot on a map to any other', () => {
  for (const map of [buildLavaPit(), ...Array.from({ length: 12 }, (_, i) => generateMap(`way-${i}`))]) {
    const nav = new Nav(map), places = [...map.spots, ...map.spawns];
    const nodes = places.map((s) => nav.locate(s.x, s.y, s.z));
    assert.ok(nodes.every(Boolean));
    for (const goal of nodes) {
      nav.aimAt(goal);
      nodes.forEach((n, i) => assert.ok(nav.dist[n.id] < Infinity, `${map.seed}: no way from ${JSON.stringify(places[i])}`));
    }
  }
});

for (const kind of Object.keys(KINDS)) {
  test(`${KINDS[kind].name} reaches and hurts a player who stands still`, () => {
    let reached = 0, tries = 0, lost = 0;
    for (let i = 0; i < 8; i++) {
      const map = generateMap(`hunt-${i}`), rng = makeRng(`hunt-${i}`);
      const a = arena(map, rng.pick(map.spots));
      for (const s of rng.shuffle(map.spots).filter((p) => Math.hypot(p.x - a.player.x, p.z - a.player.z) > 15).slice(0, 4)) a.horde.add(kind, s, one);
      const start = a.horde.list.length;
      tries += start;
      for (let t = 0; t < 45; t += DT) a.horde.step(DT, a.player, -44);
      const near = a.horde.list.filter((e) => e.sees || Math.hypot(e.body.x - a.player.x, e.body.z - a.player.z) < 5).length;
      reached += kind === 'explody' ? a.log.blasts : near;
      lost += a.log.lost;
      if (kind !== 'explody') assert.ok(a.log.hurt > 0, `map ${i}: never hurt the player`);
    }
    assert.ok(reached / tries > 0.85, `${kind}: only ${reached} of ${tries} got there (${lost} fell)`);
    assert.ok(lost / tries < 0.1, `${lost} of ${tries} fell off`);
  });
}

test("Shieldy's shield stops shots from the front only", () => {
  const a = arena(generateMap('shield'));
  const e = a.horde.add('shieldy', { x: 0, y: 0, z: 0 }, one);
  e.facing = 0; // towards +z
  const front = a.horde.hit({ x: 0, y: 1, z: 10 }, { x: 0, y: 0, z: -1 }, 50), back = a.horde.hit({ x: 0, y: 1, z: -10 }, { x: 0, y: 0, z: 1 }, 50);
  assert.ok(front.blocked);
  assert.ok(!back.blocked && back.crit);
});

test('waves keep getting harder, with a boss every tenth', () => {
  for (let n = 1; n < 60; n++) {
    const now = waveSpec(n), next = waveSpec(n + 1);
    assert.ok(next.budget > now.budget && next.health > now.health && next.damage > now.damage && next.maxAlive >= now.maxAlive);
    assert.equal(now.boss, n % 10 === 0);
    assert.ok(waveEnemies(n).length >= 3);
  }
  assert.ok(waveEnemies(1).every((k) => k === 'zoomy'));
  assert.equal(waveEnemies(5)[0], 'shieldy');
});

const fight = (level, seconds, move, each = () => {}) => {
  const a = arena(buildLavaPit()), boss = new Demolisher(level, a.map, a.nav, a.api, a.player), seen = new Set();
  const footing = { x: a.player.x, y: 0, z: a.player.z };
  for (let t = 0; t < seconds; t += DT) {
    each(boss, t, a);
    stepPlayer(a.player, move(boss, a), DT, a.map);
    if (a.player.grounded) Object.assign(footing, { x: a.player.x, y: a.player.y, z: a.player.z });
    boss.step(DT, a.player, footing);
    seen.add(boss.state);
    assert.ok(Number.isFinite(boss.x + boss.up + boss.fists[0].x + boss.fists[0].y));
  }
  return { ...a, boss, seen };
};
test('the Demolisher uses every attack and punishes standing still', () => {
  const { log, seen, boss } = fight(1, 120, () => idle, (b, t) => { if (t > 10) b.damage(30 * DT * (b.exposed ? 1 : 0)); });
  for (const s of ['intro', 'slam', 'sweep', 'barrage', 'scream', 'sink', 'hidden', 'rise']) assert.ok(seen.has(s), `never did ${s}`);
  assert.ok(log.hurt > 400, `only ${log.hurt} damage`);
  assert.ok(log.spat >= 5);
  assert.ok(boss.alive);
});
test('jumping clears the shockwave and the arm sweep', () => {
  // Jump just before a wave or the arm arrives, and stay put otherwise.
  const { log } = fight(1, 90, (b, { player }) => {
    const wave = b.waves.some((w) => { const d = Math.hypot(w.x - player.x, w.z - player.z) - w.r; return d > 0 && d < 4.5; });
    let arm = false;
    if (b.arm?.live) { const d = Math.atan2(player.x - b.x, player.z - b.z) - b.arm.angle; arm = Math.abs(d) < 0.42; }
    return { ...idle, jump: wave || arm };
  });
  assert.equal(log.hits.length, 0);
});
test('the Demolisher gets angry, dies and hands the arena back', () => {
  const { log, seen, boss } = fight(2, 150, () => idle, (b) => { if (b.exposed) b.damage(130 * DT); });
  assert.ok(seen.has('rage') && seen.has('dying'));
  assert.ok(!boss.alive);
  assert.equal(log.done, 1);
});
