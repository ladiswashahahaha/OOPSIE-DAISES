import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMap } from '../js/mapgen.js';
import { buildLavaPit } from '../js/lavapit.js';
import { Nav } from '../js/nav.js';
import { Horde, KINDS } from '../js/enemies.js';
import { SHOTS } from '../js/gunners.js';
import { Demolisher } from '../js/demolisher.js';
import { peak } from '../js/boss.js';
import { STOMP } from '../js/specials.js';
import { BOSS_EVERY, CROWD, THEMES_FROM, WILD, wildness, waveSpec, waveEnemies, waveTheme, waveTrack } from '../js/waves.js';
import { createPlayer, stepPlayer } from '../js/player.js';
import { makeRng } from '../js/rng.js';

const DT = 1 / 120;
const idle = { forward: 0, right: 0, jump: false, slide: false, yaw: 0 };
const one = { health: 1, damage: 1, speed: 1 };

/** A map with a player standing on it and an api that writes down what happens. */
function arena(map, at = map.spawns[0]) {
  const log = { hurt: 0, hits: [], lost: 0, relocated: 0, blasts: 0, spat: 0, done: 0, minions: 0 };
  const nav = new Nav(map), player = createPlayer(at);
  const api = new Proxy({
    hurt(amount, from, how) { log.hurt += amount; log.hits.push(how); },
    killed(e) { e.alive = false; log.blasts++; },
    lost(e) { e.alive = false; log.lost++; },
    relocate() { log.relocated++; },
    minionsLeft: () => log.minions,  spit() { log.spat++; }, bossDone() { log.done++; },
    explosion(p, radius, by, how) { if (how.damage && Math.hypot(p.x - player.x, p.y - player.y, p.z - player.z) < radius) log.hurt += how.damage; },
  }, { get: (o, k) => o[k] ?? (() => {}) });
  const horde = new Horde(map, nav, api);
  api.ring = (at, damage) => horde.rings.push({ ...at, r: 0, damage });
  return { map, nav, player, api, log, horde };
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

for (const kind of Object.keys(KINDS).filter((k) => KINDS[k].damage)) { // Healy never hurts anyone itself
  test(`${KINDS[kind].name} reaches and hurts a player who stands still`, () => {
    let reached = 0, tries = 0, lost = 0;
    for (let i = 0; i < 8; i++) {
      const map = generateMap(`hunt-${i}`), rng = makeRng(`hunt-${i}`);
      const a = arena(map, rng.pick(map.spots));
      for (const s of rng.shuffle(map.spots).filter((p) => Math.hypot(p.x - a.player.x, p.z - a.player.z) > 15).slice(0, 4)) a.horde.add(kind, s, one);
      const start = a.horde.list.length;
      tries += start;
      const near = new Set(); // everyone in reach or sight during the last 10 seconds; they dodge in and out of view
      for (let t = 0; t < 45; t += DT) {
        a.horde.step(DT, a.player, -58);
        if (t > 35) for (const e of a.horde.list) if (e.sees || Math.hypot(e.body.x - a.player.x, e.body.z - a.player.z) < 5) near.add(e);
      }
      reached += kind === 'explody' ? a.log.blasts : near.size;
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
test('early waves are as they were, and late ones climb a little faster', () => {
  const s = waveSpec(15);
  assert.deepEqual([s.budget, s.maxAlive, s.haste].map((v) => +v.toFixed(3)), [31, 15, 1]);
  assert.equal(waveSpec(11).bigs, 0);
  const old = 1 + 29 * 0.05, now = waveSpec(30).health;
  assert.ok(now > old * 1.02 && now < old * 1.1, `wave 30: ${now} against ${old}`);
});
test('after wave 30 it goes crazy, faster and faster, and nothing before that changes', () => {
  const calm = waveSpec(WILD), at = (n) => waveSpec(n);
  assert.deepEqual([calm.burning, calm.pack, calm.zip, wildness(WILD)], [0, 0, 1, 0]);
  assert.deepEqual([calm.maxAlive, calm.haste, calm.speed, calm.budget].map((v) => +v.toFixed(3)), [22, 1.15, 1.348, 62.5]);
  assert.ok(at(40).budget > calm.budget * 1.6 && at(50).budget > at(40).budget * 1.5);
  assert.ok(at(50).health / at(40).health > at(30).health / at(20).health, 'it keeps accelerating');
  for (let n = WILD + 1; n < 90; n++) {
    for (const players of [1, 4]) assert.ok(at(n, players).maxAlive <= CROWD);
    if (n % BOSS_EVERY) assert.ok(waveTheme(n), `wave ${n} has no theme`);
  }
  assert.ok(waveTheme(41).name.includes(' + '));
  for (const who of ['old', 'new']) { assert.deepEqual(peak(3, who), { health: 1, power: 1, tempo: 0 }); assert.ok(peak(5, who).health > peak(4, who).health && peak(4, who).health > 1); }
});
test('a burning one bursts a moment after it dies, and sliding takes you under it', () => {
  const run = (input) => {
    let hits = 0;
    const a = arena(open), e = a.horde.add('zoomy', { x: 0, y: 0, z: 5 }, waveSpec(40), true);
    a.api.hurt = () => hits++;
    assert.ok(e.bursts && !a.horde.add('zoomy', { x: 0, y: 0, z: 50 }, waveSpec(40)).bursts && !a.horde.add('zoomy', { x: 0, y: 0, z: 50 }, waveSpec(20), true).bursts);
    a.horde.list.length = 0; a.horde.ember(e);
    a.horde.stepEmbers(DT); assert.equal(a.horde.shots.length, 0, 'there is a warning first');
    let most = 0;
    for (let t = 0; t < 2; t += DT) { stepPlayer(a.player, input, DT, open); a.player.x = a.player.z = 0; a.horde.stepEmbers(DT); a.horde.stepShots(DT, a.player); most = Math.max(most, a.horde.shots.length); }
    assert.equal(a.horde.embers.length, 0); assert.ok(most >= 8);
    return hits;
  };
  let still = 0;
  for (let i = 0; i < 30; i++) { still += run(idle); assert.equal(run({ ...idle, slide: true }), 0); }
  assert.ok(still > 3, `only ${still} hits`);
});
test('some later waves are about one thing, and no wave drowns in medics or snipers', () => {
  const seen = new Set();
  for (let n = 1; n < 70; n++) for (let i = 0; i < 20; i++) {
    const theme = waveTheme(n), list = waveEnemies(n, Math.random, 1, theme), of = (k) => list.filter((x) => x === k).length;
    if (theme) { seen.add(theme.name); assert.ok(n >= THEMES_FROM && n % BOSS_EVERY); assert.ok(list.every((k) => theme.of[k])); }
    assert.ok(of('healy') <= 9 && of('snipey') <= 16, `wave ${n}: ${of('healy')} healy, ${of('snipey')} snipey`);
    assert.ok(list.length >= 3);
  }
  assert.ok(seen.size >= 6);
});

// ---------- Bullets ----------
const open = { solids: [{ x0: -60, x1: 60, y0: -2, y1: 0, z0: -60, z1: 60, ramp: null, kind: 'floor' }], pads: [], spots: [], spawns: [{ x: 0, y: 0, z: 0 }] };
/** One enemy that is about to attack, on an empty floor, with a player who moves by `move`. */
const duel = (kind, from, seconds, move = () => idle, each = () => {}, hurt = () => {}) => {
  const player = createPlayer({ x: 0, y: 0, z: 0 }), log = { hits: 0, most: 0, looks: new Set() };
  const api = new Proxy({ hurt(...a) { log.hits++; hurt(...a); }, ring: (at, damage) => horde.rings.push({ ...at, r: 0, damage }) }, { get: (o, k) => o[k] ?? (() => {}) });
  const nav = { aimAt() {}, locate: (x, y, z) => (kind === 'stompy' ? { x, y: 0, z } : null), ground: () => 0, canWalk: () => true, next: {} };
  const horde = new Horde(open, nav, api), e = horde.add(kind, from, one);
  Object.assign(e, { appear: 0, wait: 0, sees: true, facing: Math.atan2(-from.x, -from.z) });
  let attacks = 0, was = '';
  for (let t = 0; t < seconds; t += DT) {
    if (e.act === 'aim' && was !== 'aim') attacks++;
    was = e.act;
    if (attacks > 1) { e.act = 'chase'; e.wait = 9; } // one attack is enough to judge
    stepPlayer(player, move(player, t, horde), DT, open);
    horde.step(DT, player, -58);
    each(horde, player, t);
    log.most = Math.max(log.most, horde.shots.length);
    for (const s of horde.shots) { log.looks.add(s.look); assert.ok(Number.isFinite(s.x + s.y + s.z)); }
  }
  return { log, horde, player, e };
};
const aside = () => ({ ...idle, right: 1 });
test('every gunner fills the air with bullets', () => {
  const least = { floaty: 20, spinny: 60, splitty: 25, seeky: 4 };
  for (const [kind, count] of Object.entries(least)) {
    const { log } = duel(kind, { x: 0, y: kind === 'floaty' ? 7 : 0, z: 16 }, 8, kind === 'splitty' ? aside : undefined);
    assert.ok(log.most >= count, `${kind}: only ${log.most} at once`);
  }
});
test("sliding takes you under Spinny's bullets, and standing up doesn't", () => {
  let low = 0, high = 0;
  const from = { x: 0, y: 0, z: 14 };
  for (let i = 0; i < 6; i++) {
    high += duel('spinny', from, 7).log.hits;
    low += duel('spinny', from, 7, () => ({ ...idle, slide: true })).log.hits;
  }
  assert.ok(high > 5, `only ${high} hits standing`);
  assert.equal(low, 0);
});
test('Floaty misses anyone who keeps moving, and stays in the air', () => {
  let still = 0, moving = 0;
  for (let i = 0; i < 6; i++) {
    still += duel('floaty', { x: 0, y: 7, z: 14 }, 6).log.hits;
    const { log, e } = duel('floaty', { x: 0, y: 7, z: 14 }, 6, (p, t) => ({ ...idle, right: Math.floor(t / 1.5) % 2 ? -1 : 1 }));
    moving += log.hits;
    assert.ok(e.body.y > 4, `at ${e.body.y}`);
  }
  assert.ok(still >= 12, `only ${still} hits standing still`);
  assert.ok(moving < still / 2, `${moving} hits moving, ${still} standing`);
});
test("you can jump over Stompy's shockwave", () => {
  const run = (jump) => duel('stompy', { x: 0, y: 0, z: 9 }, 4, (p, t, horde) => ({ ...idle, jump: jump && horde.rings.some((w) => Math.abs(Math.hypot(w.x - p.x, w.z - p.z) - w.r) < STOMP.speed * 0.25) }), (horde, p) => { if (horde.list[0].act === 'stomp') { p.x = 7; p.z = 0; } });
  assert.ok(run(false).log.hits >= 1);
  assert.equal(run(true).log.hits, 0);
});
test("Yoinky's hook asks for a pull, and a sidestep beats it", () => {
  const hows = [];
  const still = duel('yoinky', { x: 0, y: 0, z: 18 }, 3, undefined, () => {}, (amount, from, how) => hows.push(how));
  assert.ok(still.log.looks.has('hook') && hows.some((h) => h.shove < 0));
  let turned = 1, was = 0;
  const dodge = duel('yoinky', { x: 0, y: 0, z: 18 }, 3, (p, t, horde) => { const n = horde.shots.length; if (n > was) turned = -turned; was = n; return { ...idle, right: turned }; });
  assert.equal(dodge.log.hits, 0);
});
test('Snipey hits whoever stands still, and misses whoever moves once the laser stops', () => {
  assert.ok(duel('snipey', { x: 0, y: 0, z: 40 }, 3.2).log.hits >= 1);
  let hits = 0;
  for (let i = 0; i < 5; i++) hits += duel('snipey', { x: 0, y: 0, z: 40 }, 3, (p, t, horde) => ({ ...idle, right: horde.list[0].locked ? 1 : 0 })).log.hits;
  assert.equal(hits, 0);
});
test('nobody dies while a Healy keeps them alive', () => {
  const a = arena(open), healy = a.horde.add('healy', { x: 0, y: 0, z: 30 }, one), friend = a.horde.add('shieldy', { x: 4, y: 0, z: 30 }, one);
  healy.appear = friend.appear = 0; friend.health = 50;
  Object.assign(a.nav, { locate: () => null, ground: () => 0, canWalk: () => true });
  for (let t = 0; t < 1; t += DT) a.horde.lead(DT, [{ id: 0, way: 0, body: a.player }], -58);
  assert.ok(a.horde.guarded(friend) && !a.horde.guarded(healy));
  assert.ok(friend.health > 52, `healed to ${friend.health}`);
  healy.alive = false;
  assert.ok(!a.horde.guarded(friend));
});
test('a big one is bigger and tougher, and never a Healy or a Sneaky', () => {
  const h = arena(open).horde, at = { x: 0, y: 0, z: 0 }, big = h.add('zoomy', at, one, false, true), small = h.add('zoomy', at, one);
  assert.ok(big.size > 1 && big.health > small.health * 2);
  for (const k of ['healy', 'sneaky']) assert.equal(h.add(k, at, one, false, true).size, 1);
});
test('homing shots find you, but a late sidestep beats them', () => {
  let still = 0, dodged = 0;
  for (let i = 0; i < 6; i++) {
    still += duel('seeky', { x: 0, y: 0, z: 20 }, 8).log.hits;
    dodged += duel('seeky', { x: 0, y: 0, z: 20 }, 8, (p, t, horde) => {
      const near = horde.shots.some((s) => Math.hypot(s.x - p.x, s.y - p.y - 0.9, s.z - p.z) < 4);
      return { ...idle, right: near ? 1 : 0 };
    }).log.hits;
  }
  assert.ok(still >= 18, `only ${still} of 24 found a player standing still`);
  assert.ok(dodged <= still / 3, `${dodged} hits dodging, ${still} standing`);
});
test('an orb that misses bursts twice, unless it is shot down first', () => {
  const whole = duel('splitty', { x: 0, y: 0, z: 18 }, 6, aside);
  assert.deepEqual([...duel('splitty', { x: 0, y: 0, z: 12 }, 4).log.looks], ['orb'], 'head on it stays whole, so it can be parried');
  assert.deepEqual([...whole.log.looks].sort(), ['bit', 'orb', 'shard']);
  const shot = duel('splitty', { x: 0, y: 0, z: 18 }, 6, aside, (horde) => {
    const orb = horde.shots.find((s) => s.look === 'orb');
    if (!orb) return;
    const hit = horde.hit({ x: orb.x, y: orb.y, z: orb.z - 3 }, { x: 0, y: 0, z: 1 }, 50, true);
    assert.equal(hit.target, orb);
    orb.health = 0;
  });
  assert.deepEqual([...shot.log.looks], ['orb']);
  assert.ok(SHOTS.orb.health <= 26, 'two rifle bullets are enough');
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

/** Puts the boss straight into its beam attack with the player hanging in the air over its head. */
const hover = (seconds, move) => {
  const a = arena(buildLavaPit()), boss = new Demolisher(1, a.map, a.nav, a.api, a.player), p = a.player;
  Object.assign(boss, { up: 1 }); boss.enter('erupt');
  const footing = { x: 0, y: 0, z: 36 };
  Object.assign(p, { x: boss.x, y: 32, z: boss.z, grounded: false });
  for (let t = 0; t < seconds; t += DT) { move(p, t, boss); boss.step(DT, p, footing); }
  return { ...a, boss };
};
test('the lava beam gives a warning, then burns anyone who stays over his head', () => {
  assert.equal(hover(1.1, () => {}).log.hurt, 0);
  assert.ok(hover(3, () => {}).log.hurt > 60);
});
test('moving away sideways during the warning escapes the lava beam', () => {
  const { log } = hover(4.2, (p, t, b) => { // off to one side at running speed, then around him
    const r = Math.min(20, 9.5 * t), turn = Math.max(0, t - 2.1) * (15 / 20);
    p.vx = p.vz = 0; p.x = b.x + Math.cos(turn) * r; p.z = b.z + Math.sin(turn) * r;
  });
  assert.equal(log.hits.length, 0);
});
test('hovering over his head makes the beam much more likely', () => {
  const share = (up) => {
    let beams = 0;
    for (let i = 0; i < 400; i++) {
      const a = arena.pit ??= arena(buildLavaPit()), boss = new Demolisher(1, a.map, a.nav, a.api, a.player);
      Object.assign(boss, { up: 1 }); boss.enter('idle'); boss.clock = 1;
      Object.assign(a.player, up ? { x: boss.x, y: 35, z: boss.z } : { x: 0, y: 0, z: 36 });
      boss.step(DT, a.player, { x: 0, y: 0, z: 36 });
      if (boss.state === 'erupt') beams++;
    }
    return beams / 400;
  };
  assert.ok(share(true) > 0.7);
  assert.ok(share(false) > 0.05 && share(false) < 0.3);
});
test('magma keeps coming while his enemies are alive, and stops when they are gone', () => {
  const a = arena(buildLavaPit()), boss = new Demolisher(1, a.map, a.nav, a.api, a.player), footing = { x: 0, y: 0, z: 36 };
  a.log.minions = 3; boss.up = 0; boss.enter('hidden');
  let thrown = 0, before = 0;
  for (let t = 0; t < 10; t += DT) { boss.step(DT, a.player, footing); thrown += Math.max(0, boss.blobs.length - before); before = boss.blobs.length; }
  assert.equal(boss.state, 'hidden');
  assert.ok(thrown >= 10, `only ${thrown}`);
  a.log.minions = 0;
  boss.step(DT, a.player, footing);
  assert.equal(boss.state, 'rise');
});

test('ramming the Demolisher costs a lot of health and throws you clear', () => {
  for (const from of [{ x: 0, y: 9, z: 24 }, { x: 24, y: 12, z: 0 }, { x: 0, y: 34, z: 0 }]) {
    const a = arena(buildLavaPit()), boss = new Demolisher(1, a.map, a.nav, a.api, a.player), p = a.player;
    boss.up = 1; boss.enter('idle');
    Object.assign(p, { x: boss.x + from.x, y: from.y, z: boss.z + from.z, grounded: false });
    const dx = boss.x - p.x, dz = boss.z - p.z, len = Math.hypot(dx, dz) || 1;
    Object.assign(p, { vx: (dx / len) * (len > 1 ? 30 : 0), vz: (dz / len) * (len > 1 ? 30 : 0), vy: 0 });
    let t = 0;
    for (; t < 3 && !a.log.hits.length; t += DT) { stepPlayer(p, idle, DT, a.map); boss.bump(DT, p); }
    assert.equal(a.log.hurt, 40);
    for (let u = 0; u < 0.8; u += DT) { stepPlayer(p, idle, DT, a.map); boss.bump(DT, p); }
    assert.equal(a.log.hits.length, 1, 'one touch is one hit');
    assert.ok(Math.hypot(p.x - boss.x, p.z - boss.z) > 13, 'thrown clear');
  }
});

test('the row under the wave number shows how far the next Garden and boss are', () => {
  const at = waveTrack(13);
  assert.equal(at.length, BOSS_EVERY);
  assert.deepEqual(at.slice(0, 4), ['past', 'garden past', 'now', 'garden']);
  assert.equal(at[9], 'boss');
  assert.equal(waveTrack(20)[9], 'boss now');
  assert.equal(waveTrack(21)[0], 'now'); // starts over after a boss
});
