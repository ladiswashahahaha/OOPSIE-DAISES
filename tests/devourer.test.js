import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAcidWell, eatSlab, stepSlabs, slabAt } from '../js/acidwell.js';
import { Nav } from '../js/nav.js';
import { Devourer, INHALE } from '../js/devourer.js';
import { waveSpec } from '../js/waves.js';
import { createPlayer, stepPlayer, pushPlayer } from '../js/player.js';

const DT = 1 / 120;
const idle = { forward: 0, right: 0, jump: false, slide: false, yaw: 0 };
/** Input that runs in a direction on the map. */
const run = (dx, dz) => ({ ...idle, forward: 1, yaw: Math.atan2(-dx, -dz) });

function setUp(at, level = 2) {
  const map = buildAcidWell(), nav = new Nav(map), player = createPlayer(at ?? map.spawns[0]);
  const log = { hurt: 0, hits: 0, done: 0, eaten: 0, falls: 0, choked: 0 };
  const api = new Proxy({
    hurt(amount, from, { shove = 0 }) {
      log.hurt += amount; log.hits++;
      const dx = player.x - from.x, dz = player.z - from.z, l = Math.hypot(dx, dz) || 1;
      if (shove) pushPlayer(player, (dx / l) * shove, 5, (dz / l) * shove);
    },
    explosion(p, r, by, how) { if (Math.hypot(p.x - player.x, p.y - player.y, p.z - player.z) < r) { log.hurt += how.damage; log.hits++; } },
    crumble() { log.eaten++; }, choked() { log.choked++; }, bossDone() { log.done++; },
  }, { get: (o, k) => o[k] ?? (() => {}) });
  const boss = new Devourer(level, map, nav, api, player), footing = { x: player.x, y: player.y, z: player.z };
  const go = (seconds, move = () => idle, each = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      each(t);
      stepPlayer(player, move(t), DT, map);
      player.events.length = 0;
      if (player.y < map.lavaLevel + 0.3) { player.y = map.lavaLevel + 0.3; player.vy = 17; player.grounded = false; player.jumped = true; log.falls++; }
      if (player.grounded) Object.assign(footing, { x: player.x, y: player.y, z: player.z });
      boss.step(DT, player, footing);
      assert.ok([boss.head, ...boss.head.segments].every((s) => Number.isFinite(s.x + s.y + s.z)));
      assert.ok(map.slabs.filter((s) => s.gone && !s.forever).length <= 5);
    }
  };
  /** Skips to an attack, with nothing left over from before. */
  const ready = (then) => { eatSlab(map.stairs, true); boss.enter('dive'); boss.moves = 1; then(); };
  return { map, nav, player, boss, footing, log, go, ready };
}

test('the bosses take turns', () => {
  assert.deepEqual([10, 20, 30, 40].map((n) => waveSpec(n).bossKind), ['demolisher', 'devourer', 'demolisher', 'devourer']);
  assert.equal(waveSpec(15).bossKind, null);
});
test('every jump pad in the acid well lands on something', () => {
  const map = buildAcidWell();
  eatSlab(map.stairs, true);
  for (const p of map.pads) {
    const player = createPlayer({ x: p.x, y: p.y + 0.05, z: p.z });
    Object.assign(player, { grounded: false });
    let left = false;
    for (let t = 0; t < 5 && !(left && player.grounded); t += DT) { stepPlayer(player, idle, DT, map); left ||= player.events.includes('pad'); player.events.length = 0; }
    assert.ok(player.grounded && Math.hypot(player.x - p.to.x, player.z - p.to.z) < 3 && Math.abs(player.y - p.to.y) < 1, `${JSON.stringify(p.to)}: ended at ${player.x.toFixed(1)}, ${player.y.toFixed(1)}, ${player.z.toFixed(1)}`);
  }
});
test('an eaten slab disappears, comes back, and lifts whoever is in its way', () => {
  const map = buildAcidWell(), slab = map.slabs[0], before = JSON.stringify(slab.rest), y = slab.solids[0].y1;
  eatSlab(slab);
  assert.equal(slabAt(map, { x: slab.x, y, z: slab.z }), undefined);
  const player = createPlayer({ x: slab.x, y: map.lavaLevel + 1, z: slab.z });
  Object.assign(player, { grounded: false });
  for (let t = 0; t < 14; t += DT) {
    if (player.y < map.lavaLevel + 0.3) { player.y = map.lavaLevel + 0.3; player.vy = 17; }
    stepSlabs(map, DT, player); stepPlayer(player, idle, DT, map);
  }
  assert.ok(!slab.gone && slab.solids[0].y1 === y && before === JSON.stringify(slab.rest));
  assert.ok(player.grounded && player.y >= y - 0.01);
});
test('it eats the stairs before the fight starts, without hurting anyone', () => {
  const a = setUp();
  a.go(7);
  assert.ok(a.map.stairs.gone);
  assert.equal(a.log.hurt, 0);
});
test('standing still is punished, wherever you stand', () => {
  for (const at of [{ x: 0, y: 0, z: 34 }, { x: 25, y: 8, z: 23 }, { x: 0, y: 2, z: 5.8 }, { x: 0, y: 11, z: 5 }, { x: 0, y: 18, z: 0 }]) {
    let hurt = 0;
    for (let i = 0; i < 3; i++) { const a = setUp(at); a.go(7.5); const before = a.log.hurt; a.go(30, () => idle, () => { a.player.vx *= 0.98; a.player.vz *= 0.98; }); hurt += a.log.hurt - before; }
    assert.ok(hurt / 3 > 100, `${JSON.stringify(at)}: only ${Math.round(hurt / 3)} damage in 30 seconds`);
  }
});
test('running off in time escapes the breach, staying does not', () => {
  const at = { x: 3.5, y: 0, z: 29 };
  const attempt = (move) => { const a = setUp(at); a.ready(() => { a.boss.plan(a.boss.head, 'breach', a.player, a.footing); a.boss.enter('hunt'); }); a.go(1.7, move); return a.log; };
  const stay = attempt(() => idle), leave = attempt(() => run(-1, 0.25));
  assert.ok(stay.hurt > 30 && stay.eaten >= 1);
  assert.equal(leave.hits, 0);
});
test('stepping aside escapes the charge, staying does not', () => {
  const attempt = (move) => { const a = setUp({ x: 0, y: 0, z: 29 }); a.ready(() => { a.boss.plan(a.boss.head, 'charge', a.player, a.footing); a.boss.enter('hunt'); }); a.go(3.2, move(a)); return a.log.hits; };
  for (let i = 0; i < 10; i++) {
    assert.ok(attempt(() => () => idle) > 0);
    assert.equal(attempt((a) => () => { // off to the side of the line, the way that has more floor
      const { from, to, at } = a.boss.head.job, dx = to.x - from.x, dz = to.z - from.z, l = Math.hypot(dx, dz), s = -dx > 0 ? -1 : 1;
      const off = Math.abs((a.player.x - at.x) * dz - (a.player.z - at.z) * dx) / l;
      return off < 7 ? run((-dz / l) * s, (dx / l) * s) : idle;
    }), 0);
  }
});
test('the inhale drags you in, but you can run from it or choke it', () => {
  const start = () => { const a = setUp({ x: 0, y: 0, z: 36 }); a.ready(() => { a.boss.after = 'inhale'; a.boss.rearUp(a.boss.head, a.footing); a.boss.enter('rear'); }); a.go(7, undefined, () => { if (a.boss.state === 'rear') Object.assign(a.player, { x: 0, y: 0, z: 36, vx: 0, vz: 0 }); }); return a; };
  let caught = 0;
  for (let i = 0; i < 8; i++) if (start().log.hurt > 0 ) caught++;
  assert.ok(caught >= 6, `only caught ${caught} of 8`);

  const b = setUp({ x: 0, y: 0, z: 36 });
  b.ready(() => { b.boss.after = 'inhale'; b.boss.rearUp(b.boss.head, b.footing); b.boss.enter('rear'); });
  let z = 0;
  b.go(8, () => { if (b.boss.state === 'inhale') z ||= b.player.z; return b.player.z > 29 ? run(0, -1) : idle; });
  assert.equal(b.log.hits, 0);

  const c = setUp({ x: 0, y: 0, z: 36 });
  c.ready(() => { c.boss.after = 'inhale'; c.boss.rearUp(c.boss.head, c.footing); c.boss.enter('rear'); });
  c.go(6, undefined, () => {
    const h = c.boss.head, p = c.player, dx = h.x - p.x, dy = h.y - p.y - 1.6, dz = h.z - p.z, l = Math.hypot(dx, dy, dz);
    if (c.boss.state === 'inhale' && l < INHALE.choke) c.boss.airBlast({ x: p.x, y: p.y + 1.6, z: p.z }, { x: dx / l, y: dy / l, z: dz / l });
  });
  assert.equal(c.log.choked, 1);
  assert.equal(c.log.hurt, 0);
});
test('touching its body costs a lot of health', () => {
  const a = setUp();
  a.go(7.3);
  const s = a.boss.head.segments[0], before = a.log.hurt;
  Object.assign(a.player, { x: s.x + 2, y: s.y, z: s.z });
  a.boss.touch(a.player);
  assert.ok(a.log.hurt - before >= 28);
  assert.ok(Math.hypot(a.player.vx, a.player.vz) > 15);
});
/** How long none of it shows above the acid, at most. The start doesn't count, and nor does what is left once it is dead. */
function watch(a) {
  let hidden = 0, longest = 0;
  return {
    look() {
      const shown = a.boss.worms.some((w) => w.y > a.map.lavaLevel || w.segments.some((s) => !s.gone && s.y > a.map.lavaLevel));
      hidden = shown || ['intro', 'gone'].includes(a.boss.state) ? 0 : hidden + DT; longest = Math.max(longest, hidden);
    },
    get longest() { return longest; },
  };
}
test('armour comes off, it splits in two, uses every attack, and dies once', () => {
  const seen = new Set(), jobs = new Set();
  for (let i = 0; i < 5; i++) { // its attacks are picked at random, so one fight may well skip one
    const a = setUp(), eyes = watch(a);
    let twin = false;
    a.go(110, () => idle, () => {
      seen.add(a.boss.state);
      if (a.boss.head.job) jobs.add(a.boss.head.job.kind);
      twin ||= !!a.boss.twin;
      eyes.look();
      // Like a player, only able to hit what shows.
      const parts = [a.boss.head, ...a.boss.head.segments].filter((s) => s.y > a.map.lavaLevel), part = parts.find((s) => s.plating > 0) ?? parts[0];
      if (part && a.boss.state !== 'intro') a.boss.damage(120 * DT, part);
    });
    assert.ok(twin);
    assert.equal(a.log.done, 1);
    assert.ok(eyes.longest < 3, `out of sight for ${eyes.longest.toFixed(1)} seconds`);
    assert.equal(a.player.wind, null);
  }
  for (const s of ['intro', 'dive', 'rear', 'hunt', 'coil', 'inhale', 'spew', 'split', 'dying', 'gone']) assert.ok(seen.has(s), `never did ${s}`);
  assert.ok(jobs.has('breach') && jobs.has('charge'));
});
test('after chasing someone far out of the arena it is back at once', () => {
  for (const dies of [false, true]) {
    const a = setUp(), eyes = watch(a), { boss, player } = a;
    a.ready(() => { Object.assign(boss.head, { x: 400, y: boss.deep, z: 30 }); boss.head.trail.forEach((p, i) => Object.assign(p, { x: 400 + (139 - i), y: boss.deep, z: 30 })); boss.climb(boss.head); boss.enter('coil'); });
    if (dies) boss.damage(1e9, boss.head);
    a.go(dies ? 4 : 5, () => idle, () => { Object.assign(player, { x: 0, y: 0, z: 34, vx: 0, vy: 0, vz: 0 }); eyes.look(); });
    assert.ok(eyes.longest < 3.6, `gone for ${eyes.longest.toFixed(1)} seconds`);
  }
});
