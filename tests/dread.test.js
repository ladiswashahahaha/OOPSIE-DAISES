// How scared the enemies get once the gardener has gone away angry, and that it never spoils a wave.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DREAD, SCARED, dreadOf } from '../js/dread.js';
import { generateMap } from '../js/mapgen.js';
import { Nav } from '../js/nav.js';
import { Horde } from '../js/enemies.js';
import { packEnemy, unpackEnemy } from '../js/wire.js';
import { createPlayer } from '../js/player.js';
import { GRUDGE_WAVE } from '../js/waves.js';

const DT = 1 / 120, one = { health: 1, damage: 1, speed: 1 };
const ALL = ['zoomy', 'shooty', 'shieldy', 'explody', 'floaty', 'spinny', 'splitty', 'seeky', 'stompy', 'yoinky', 'snipey', 'healy'];
const route = (wave, more) => ({ grudge: true, wave, left: 20, map: {}, ...more });
/** Lets a horde loose on a player who stands still. each: called every step. */
function loose(name, scared, seconds, each = () => {}, kinds = ALL) {
  const map = generateMap(name), log = { lost: 0, hurt: 0, moved: 0 };
  const api = new Proxy({ lost(e) { e.alive = false; log.lost++; }, killed(e) { e.alive = false; }, hurt(n) { log.hurt += n; }, relocate() { log.moved++; } }, { get: (o, k) => o[k] ?? (() => {}) });
  const nav = new Nav(map), horde = new Horde(map, nav, api), player = createPlayer(map.spawns[0]);
  const spots = map.spots.filter((s) => Math.hypot(s.x - player.x, s.z - player.z) > 12);
  kinds.forEach((kind, i) => horde.add(kind, spots[i % spots.length], one));
  for (let t = 0; t < seconds; t += DT) { horde.dread = scared; horde.step(DT, player, map.floor ?? -40); each(horde, t, player, nav); }
  return { horde, log, map };
}

test('they are only scared on the way to him, and more every wave', () => {
  assert.equal(dreadOf(route(5, { grudge: false })), 0);
  assert.equal(dreadOf(route(GRUDGE_WAVE)), 0, 'he is here');
  assert.equal(dreadOf(route(12, { map: { dream: true } })), 0);
  assert.ok(dreadOf(route(3)) > 0);
  for (let w = 3; w < GRUDGE_WAVE - 1; w++) assert.ok(dreadOf(route(w + 1)) > dreadOf(route(w)));
  assert.ok(dreadOf(route(29)) > 0.9);
  assert.equal(dreadOf(route(29, { left: DREAD.last })), 0, 'the last ones fight');
});

test('nobody is scared when nothing is coming', () => {
  loose('calm-1', 0, 12, (h) => assert.ok(!h.list.some((e) => SCARED.has(e.act))));
});

test('they look behind them and freeze, and later on some run, but never many at once and never for long', () => {
  const seen = { early: new Set(), late: new Set() }, share = { early: 0, late: 0 };
  for (const [when, d] of [['early', 0.2], ['late', 1]]) for (let i = 0; i < 4; i++) {
    let sum = 0, steps = 0;
    const since = new Map();
    loose(`scared-${i}`, d, 40, (h, t) => {
      const busy = h.list.filter((e) => SCARED.has(e.act));
      for (const e of busy) seen[when].add(e.act);
      assert.ok(busy.length <= Math.max(1, Math.ceil(ALL.length * DREAD.crowd[1])));
      for (const e of h.list) { if (!SCARED.has(e.act)) since.delete(e); else { if (!since.has(e)) since.set(e, t); assert.ok(t - since.get(e) < 4, `${e.kind} hides`); } assert.ok((e.ran ?? 0) <= DREAD.runs); }
      sum += busy.length / (h.list.length || 1); steps++;
    });
    share[when] += sum / steps / 4;
  }
  assert.deepEqual([...seen.early].sort(), ['balk', 'peek']);
  assert.deepEqual([...seen.late].sort(), ['balk', 'bolt', 'peek']);
  assert.ok(share.late > share.early * 1.5, `${share.early} ${share.late}`);
  assert.ok(share.late < 0.3, `most of them fight: ${share.late}`);
});

test('running away takes them further off, and never over an edge', () => {
  let gained = 0, runs = 0, lost = 0;
  for (let i = 0; i < 6; i++) {
    const from = new Map(), kinds = ALL.filter((k) => k !== 'floaty');
    const { log } = loose(`bolt-${i}`, 1, 15, (h, t, p) => {
      for (const e of h.list) {
        if (e.act === 'chase' && !e.leap && e.body.grounded && e.appear <= 0 && !e.ran) { e.act = 'bolt'; e.clock = 0; e.scare = 2; e.ran = 1; from.set(e, Math.hypot(e.body.x - p.x, e.body.z - p.z)); }
        else if (from.has(e) && e.act !== 'bolt') { runs++; gained += Math.hypot(e.body.x - p.x, e.body.z - p.z) - from.get(e); from.delete(e); }
      }
    }, kinds);
    lost += log.lost;
  }
  assert.ok(runs > 30, `${runs}`); assert.ok(gained / runs > 2, `${gained / runs}`); assert.equal(lost, 0);
});

test('a hit wakes them up, and the fear stops when it has to', () => {
  const { horde } = loose('wake-1', 0, 1, undefined, ['shooty', 'seeky']), [a, b] = horde.list, p = createPlayer({ x: 0, y: 0, z: 0 });
  Object.assign(a, { act: 'balk', clock: 0, scare: 1, flash: 0.1 }); horde.dread = 1; assert.equal(horde.scared(a, DT, p), false); assert.equal(a.act, 'chase');
  Object.assign(b, { act: 'bolt', clock: 0, scare: 2 }); horde.dread = 0; assert.equal(horde.scared(b, DT, p), false); assert.equal(b.act, 'chase');
});

test('a Shieldy that looks behind it is open for a moment', () => {
  const { horde } = loose('shield-1', 0, 0.1, undefined, ['shieldy']), [e] = horde.list, shot = { x: -Math.sin(e.facing), y: 0, z: -Math.cos(e.facing) };
  Object.assign(e, { act: 'balk', clock: 0.5 }); assert.ok(horde.blocks(e, shot));
  e.act = 'peek'; assert.ok(!horde.blocks(e, shot));
});

test('friends see it too', () => {
  const { horde } = loose('wire-1', 0, 0.1, undefined, ['zoomy']), [e] = horde.list, copy = { ...e, body: { ...e.body } };
  for (const act of SCARED) { e.act = act; unpackEnemy(copy, packEnemy(e), null, 0); assert.equal(copy.act, act); }
});
