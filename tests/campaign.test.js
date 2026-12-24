// The campaign: can you really get from the start of every level to its exit, and does the story engine keep count?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../js/levels.js';
import { Nav } from '../js/nav.js';
import { KINDS } from '../js/enemies.js';
import { CAMPAIGN, weapon } from '../js/guns.js';
import { Record, Tale, along, gunsBefore, nextOf, pathOf, pointOn, rating } from '../js/campaign.js';
import { raycast, topAt } from '../js/world.js';
import { stamperAt, under } from '../js/works.js';
import { createPlayer, stepPlayer } from '../js/player.js';

const list = (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const walked = LEVELS.flatMap((l) => l.stages.map((s, i) => ({ l, s, i }))).filter(({ s }) => !s.boss);
const maps = new Map(walked.map(({ l, s }) => [l.id, { map: s.build(), beats: s.beats }]));
const navs = {}, navOf = (id) => (navs[id] ??= new Nav(maps.get(id).map));

/** What there is to stand on under a place. */
const floorUnder = (map, x, y, z) => { const hit = raycast(map.solids.filter((s) => s.kind !== 'veil'), { x, y: y + 0.6, z }, { x: 0, y: -1, z: 0 }, 4); return hit ? y + 0.6 - hit.t : -Infinity; };
const inside = (map, x, y, z) => map.solids.some((s) => x > s.x0 - 0.35 && x < s.x1 + 0.35 && z > s.z0 - 0.35 && z < s.z1 + 0.35 && y + 1.7 > s.y0 && y + 0.55 < topAt(s, x, z));
/** Everywhere a player can walk, jump or fly by pad to from here, without an air blaster. */
function reachable(nav, from) {
  const out = new Map();
  for (const n of nav.nodes) for (const l of n.into) { if (!out.has(l.from.id)) out.set(l.from.id, []); if (l.kind !== 'leap' || l.to.y - l.from.y <= 1.25) out.get(l.from.id).push(l.to); }
  const seen = new Set([from.id]), queue = [from];
  while (queue.length) for (const n of out.get(queue.pop().id) ?? []) if (!seen.has(n.id)) { seen.add(n.id); queue.push(n); }
  return seen;
}
const placesOf = (b) => [...(b.reach ? [b.reach] : []), ...(b.gun ? [b.at] : []), ...(b.hold ? [b.hold] : []), ...(b.press ?? []), ...(b.flee ?? [])];

test('there are eight levels, and every gun of the campaign lies in one of them', () => {
  assert.equal(LEVELS.length, 8);
  assert.deepEqual(gunsBefore(LEVELS, 9), CAMPAIGN.map((g) => g.id));
  assert.deepEqual(gunsBefore(LEVELS, 1), []);
  assert.deepEqual(gunsBefore(LEVELS, 3), ['backspace', 'replyall']);
  assert.deepEqual(LEVELS.flatMap((l) => l.stages.filter((s) => s.boss).map((s) => s.boss)), ['devourer', 'demolisher', 'landlord', 'overseer', 'oopsie']);
});

/** Collects everything that is wrong, so one run shows the lot. */
const checks = () => { const wrong = []; return { expect: (fine, what) => { if (!fine) wrong.push(what); }, done: () => assert.deepEqual(wrong, []) }; };
test('every place you have to be is on solid ground, with room to stand', () => {
  const { expect, done } = checks();
  for (const [id, { map, beats }] of maps) {
    const spots = [...map.spawns.map((s) => [s.x, s.y, s.z]), ...beats.flatMap((b) => [...placesOf(b), ...(b.spots ?? [])])];
    for (const [x, y, z] of spots) {
      const near = [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].some(([dx, dz]) => Math.abs(floorUnder(map, x + dx, y, z + dz) - y) < 1.3 && !inside(map, x + dx, floorUnder(map, x + dx, y, z + dz), z + dz));
      expect(near, `${id}: nothing to stand on at ${x}, ${y}, ${z} (floor ${floorUnder(map, x, y, z)}, blocked ${inside(map, x, y, z)})`);
    }
    for (const b of beats) for (const [x, y, z] of b.spots ?? []) expect(Math.abs(floorUnder(map, x, y, z) - y) < 0.3 && !inside(map, x, y, z), `${id}: an enemy can't arrive at ${x}, ${y}, ${z}: floor ${floorUnder(map, x, y, z)}, blocked ${inside(map, x, y, z)}`);
  }
  done();
});

test('you can get from every place to the next one', () => {
  const { expect, done } = checks();
  for (const [id, { map, beats }] of maps) {
    const nav = navOf(id);
    let at = map.spawns[0], from = nav.locate(at.x, at.y, at.z, 3);
    expect(from, `${id}: start`);
    for (const b of beats) {
      for (const [x, y, z] of placesOf(b)) {
        const goal = nav.locate(x, y, z, 2);
        expect(goal && Math.hypot(goal.x - x, goal.z - z) < 3.2 && Math.abs(goal.y - y) < 1.5, `${id}: ${b.goal}: nowhere to stand near ${x}, ${y}, ${z}`);
        if (b.hint !== 'air') expect(reachable(nav, from).has(goal.id), `${id}: ${b.goal}: no way from ${from.x.toFixed(1)}, ${from.y}, ${from.z.toFixed(1)} to ${x}, ${y}, ${z}`);
        from = goal;
      }
      for (const [x, y, z] of b.spots ?? []) expect(nav.locate(x, y, z, 2), `${id}: spot`);
    }
  }
  done();
});

test('enemies can get from where they arrive to you, also with nothing but their legs', () => {
  const { expect, done } = checks();
  for (const [id, { beats }] of maps) for (const b of beats) {
    if (!b.spots) continue;
    const nav = navOf(id), [x, y, z] = b.hold ?? b.press?.[0] ?? b.spots[0], goal = nav.locate(x, y, z, 2);
    nav.aimAt(goal);
    for (const [sx, sy, sz] of b.spots) { const n = nav.locate(sx, sy, sz, 2); expect(nav.dist[n.id] < Infinity, `${id}: ${b.goal}: stuck at ${sx}, ${sy}, ${sz}`); }
  }
  done();
});

test('friends can be reached, and so can the exit', () => {
  const { expect, done } = checks();
  for (const [id, { map, beats }] of maps) {
    const nav = navOf(id), start = map.spawns[0], seen = reachable(nav, nav.locate(start.x, start.y, start.z, 3));
    const after = beats.filter((b) => b.reach).map((b) => reachable(nav, nav.locate(...b.reach, 2)));
    for (const f of map.friends) expect(nav.nodes.some((n) => (seen.has(n.id) || after.some((s) => s.has(n.id))) && Math.hypot(n.x - f.x, n.z - f.z) < 2.9 && Math.abs(n.y - f.y) < 1), `${id}: nobody can get to ${f.says.slice(0, 20)}`);
    expect(beats.at(-1).exit, `${id} has an exit`);
  }
  done();
});

test('doors shut behind you, never in front of you, and all of them open again', () => {
  const { expect, done } = checks();
  for (const [id, { map, beats }] of maps) {
    const shut = new Set(map.closed ?? []);
    beats.forEach((b, i) => {
      for (const d of list(b.shut)) {
        const door = map.doors[d], before = beats[i - 1];
        expect(door, `${id}: ${d}`);
        expect(before?.reach && before.reach[2] + (before.r ?? 4) <= door.z0 + 0.01, `${id}: ${d} could shut on you`);
        shut.add(d);
      }
      for (const d of list(b.open)) expect(shut.has(d), `${id}: ${d} was open already`);
      for (const d of [...list(b.open), ...list(b.shut)]) shut.delete(d);
    });
    for (const d of map.closed ?? []) expect(!shut.has(d), `${id}: ${d} never opens`);
  }
  done();
});

test('the fights only use enemies that exist, and the levels get busier', () => {
  for (const [id, { beats }] of maps) for (const b of beats) for (const kind of [...(b.fight ?? []).flat(), ...(b.foes ?? [])]) assert.ok(KINDS[kind.replace('!', '')], `${id}: ${kind}`);
  const count = (id) => maps.get(id).beats.flatMap((b) => (b.fight ?? []).flat()).length;
  assert.ok(count('update') > count('chair'));
});

/** A battle and a game that only remember what they were told. */
function stage(levels, player = { x: 0, y: 0, z: 0, grounded: true }) {
  const did = [], horde = { list: [], add(kind, at, spec, lava, big) { const e = { kind, big, body: { ...at }, alive: true }; horde.list.push(e); return e; } };
  const battle = { horde, footing: { x: 0, y: 0, z: 0 }, spec: {}, kills: 0, arrive() { horde.list = []; did.push('arrive'); }, arriveAt() {}, freshArena: (kind) => ({ boss: kind, solids: [], spawns: [{ x: 0, y: 0, z: 0 }] }), meetBoss(kind) { did.push(`boss ${kind}`); }, api: { dismiss() { horde.list = []; } } };
  const say = (name) => (...a) => did.push([name, ...a].join(' '));
  const game = { player: () => player, enter: (map) => { battle.arrive(map); }, stand(at) { Object.assign(player, { x: at.x, y: at.y, z: at.z }); }, play: say('play'), title: say('title'), give: say('give'), fresh() {}, burst() {}, shake() {}, hurt: say('hurt'), over: (run) => did.push(run) };
  const tale = new Tale(battle, game, levels);
  return { tale, battle, horde, did, player, run(seconds) { for (let t = 0; t < seconds; t += 1 / 60) tale.step(1 / 60); } };
}
const room = (beats, more = {}) => ({ build: () => ({ solids: [{ x0: -50, x1: 50, y0: -1, y1: 0, z0: -50, z1: 50 }], spawns: [{ x: 0, y: 0, z: 0, yaw: 0 }], doors: { d: { x0: 0, x1: 1, y0: 0, y1: 1, z0: 0, z1: 1 } }, closed: ['d'], friends: [{ x: 20, y: 0, z: 0, says: 'A: hi' }], ...more }), beats });
const spots = [[15, 0, 0], [-15, 0, 0], [0, 0, 15]];

test('a level goes from beat to beat: walk, fight, pick up, leave', () => {
  const t = stage([{ name: 'x', line: '', par: 10, stages: [room([{ reach: [5, 0, 0], r: 2, open: 'd', save: true, say: ['A: one', 'A: two'] }, { fight: [['zoomy', 'zoomy'], ['shieldy!']], spots }, { gun: 'backspace', at: [0, 0, 5] }, { reach: [0, 0, 9], r: 2, exit: true }])] }]);
  t.tale.begin(1);
  assert.ok(t.tale.unarmed); assert.equal(t.tale.map.solids.length, 2, 'the door is shut'); assert.equal(t.tale.text, 'A: one'); assert.equal(t.tale.friends, 1);
  t.run(1); assert.equal(t.tale.beat, 0);
  t.player.x = 5; t.run(0.1); assert.equal(t.tale.beat, 1); assert.equal(t.tale.map.solids.length, 1, 'and open');
  t.run(3); assert.equal(t.horde.list.length, 2); t.horde.list = [];
  t.run(3); assert.equal(t.horde.list.length, 1); assert.ok(t.horde.list[0].big); assert.equal(t.horde.list[0].kind, 'shieldy'); t.horde.list = [];
  t.run(1); assert.equal(t.tale.beat, 2); assert.deepEqual(t.tale.marks, [[0, 0, 5]]);
  Object.assign(t.player, { x: 0, z: 5 }); t.run(0.1); assert.ok(t.did.includes('give backspace')); assert.ok(!t.tale.unarmed);
  t.player.z = 9; t.run(0.1); assert.ok(t.tale.over); assert.equal(t.did.at(-1).deaths, 0);
});

test('when you fall you go back to the checkpoint, with the doors and guns of that moment', () => {
  const t = stage([{ name: 'x', line: '', par: 10, stages: [room([{ reach: [5, 0, 0], r: 2, open: 'd' }, { reach: [9, 0, 0], r: 2, save: true }, { gun: 'backspace', at: [0, 0, 0] }, { fight: [['zoomy']], spots, shut: 'd', open: 'd' }, { reach: [0, 0, 30], exit: true }])] }]);
  t.tale.begin(1); t.player.x = 5; t.run(0.1); t.player.x = 9; t.battle.footing.x = 9; t.run(0.1); t.player.x = 0; t.run(1);
  assert.equal(t.tale.beat, 3); assert.equal(t.tale.shut.size, 1);
  t.tale.retry();
  assert.equal(t.tale.beat, 2); assert.equal(t.tale.deaths, 1); assert.equal(t.tale.shut.size, 0); assert.equal(t.player.x, 9); assert.ok(t.tale.unarmed);
});

test('punching sets friends free and presses buttons, each only once', () => {
  const t = stage([{ name: 'x', line: '', par: 10, stages: [room([{ press: [[2, 0, 0], [-9, 0, 0]], goal: 'Press' }, { reach: [0, 0, 30], exit: true }])] }]);
  t.tale.begin(1);
  assert.equal(t.tale.goal, 'Press 0/2'); assert.ok(t.tale.touch()); assert.ok(!t.tale.touch()); assert.equal(t.tale.progress, 0.5);
  t.player.x = 19; assert.equal(t.tale.near.what, 'free'); assert.ok(t.tale.touch()); assert.equal(t.tale.freed.size, 1); assert.ok(!t.tale.near);
  t.player.x = -9; assert.ok(t.tale.touch()); t.run(0.1); assert.equal(t.tale.beat, 1);
});

test('a bar that gets stuck at 99% still gets there', () => {
  const t = stage([{ name: 'x', line: '', par: 10, stages: [room([{ hold: [0, 0, 0], r: 3, time: 10, stuck: true, foes: ['zoomy'], most: 2, spots }, { reach: [0, 0, 30], exit: true }])] }]);
  t.tale.begin(1); t.run(8); assert.ok(t.tale.progress >= 0.99 && t.tale.progress < 1); assert.equal(t.horde.list.length, 2);
  t.player.x = 40; t.run(5); assert.equal(t.tale.beat, 0, 'only while you are there'); t.player.x = 0; t.run(3); assert.equal(t.tale.beat, 1); assert.equal(t.horde.list.length, 0);
});

test('what is behind you catches you if you stop, and never cuts a corner', () => {
  const path = [[0, 0, 0], [40, 0, 0], [40, 0, 10], [0, 0, 10]], t = stage([{ name: 'x', line: '', par: 10, stages: [room([{ flee: path, speed: 8 }, { reach: [0, 0, 30], exit: true }])] }]);
  t.tale.begin(1); t.run(1); assert.ok(!t.did.some((d) => String(d).startsWith('hurt'))); t.run(2); assert.ok(t.did.some((d) => String(d).startsWith('hurt')));
  const p = pathOf(path); assert.equal(along(p, { x: 10, z: 0 }, 0), 10); assert.equal(along(p, { x: 10, z: 9 }, 10), 10); assert.equal(along(p, { x: 30, z: 10 }, 50), 60);
  assert.deepEqual([pointOn(p, 45).x, pointOn(p, 45).z], [40, 5]);
});

test('a boss has a stage of its own, and starts over when it beats you', () => {
  const t = stage([{ name: 'x', line: '', par: 10, stages: [{ boss: 'devourer', after: 'A: ok' }] }]);
  t.tale.begin(1); assert.ok(t.did.includes('boss devourer')); t.tale.retry(); assert.equal(t.did.filter((d) => d === 'boss devourer').length, 2);
  t.tale.bossDown(); t.run(1); assert.ok(!t.tale.over); t.run(4); assert.ok(t.tale.over);
});

test('what you did is remembered, also when it says something silly', () => {
  const kept = {}, store = { getItem: (k) => kept[k] ?? null, setItem(k, v) { kept[k] = v; } };
  const r = new Record(store); assert.equal(r.open, 1);
  assert.ok(r.finish(1, { seconds: 90, freed: 2, deaths: 1 }, 8)); assert.ok(!r.finish(1, { seconds: 95, freed: 3, deaths: 0 }, 8));
  const again = new Record(store); assert.equal(again.open, 2); assert.deepEqual(again.best[1], { seconds: 90, freed: 3, deaths: 0 }); assert.ok(!again.done);
  again.finish(8, { seconds: 1, freed: 0, deaths: 0 }, 8); assert.ok(new Record(store).done);
  assert.equal(new Record({ getItem: () => '{"open":99,"best":3}' }).open, 8); assert.equal(new Record({ getItem() { throw new Error('no'); } }).open, 1);
  assert.equal(rating({ seconds: 10, deaths: 0, freed: 5, friends: 5 }, 100), 'Unreasonably helpful'); assert.equal(rating({ seconds: 999, deaths: 9, freed: 0, friends: 5 }, 100), 'Was this helpful? No.');
});

test('the same key goes through all guns of that slot', () => {
  assert.equal(nextOf(['backspace', 'stapler', 'replyall'], 'backspace', 0), 'stapler'); assert.equal(nextOf(['backspace', 'stapler'], 'stapler', 0), 'backspace');
  assert.equal(nextOf(['backspace'], 'backspace', 0), 'backspace'); assert.equal(nextOf([], 'backspace', 0), null);
  for (const g of CAMPAIGN) assert.equal(weapon[g.id].name, g.name);
});

test('a retry goes on where you were beaten: the same group, and most of the bar', () => {
  const t = stage([{ name: 'x', line: '', par: 10, stages: [room([{ fight: [['zoomy'], ['shooty', 'shooty']], spots }, { hold: [0, 0, 0], r: 3, time: 10 }, { reach: [0, 0, 30], exit: true }])] }]);
  t.tale.begin(1); t.run(1); assert.equal(t.tale.group, 0); t.horde.list.length = 0; t.run(2.5); assert.equal(t.tale.group, 1);
  t.horde.list.length = 0; t.tale.retry(); t.run(1); assert.equal(t.tale.group, 1, 'not from the first group again');
  t.run(1); t.horde.list.length = 0; t.run(0.1); assert.equal(t.tale.beat, 1); assert.equal(t.tale.saved.beat, 1, 'winning a fight is a checkpoint');
  t.run(5); const was = t.tale.held; t.tale.retry(); assert.ok(Math.abs(t.tale.held - was * 0.7) < 0.01);
});

test('bosses hit softer in here, where there is no garden to get stronger in', () => {
  const t = stage([{ name: 'x', line: '', par: 10, stages: [room([{ reach: [0, 0, 30], exit: true }]), { boss: 'devourer' }] }]);
  t.tale.begin(1); assert.equal(t.tale.mercy, 1); t.tale.enterStage(1); const first = t.tale.mercy; assert.ok(first < 1);
  t.tale.retry(); assert.ok(t.tale.mercy < first, 'and softer with every try'); for (let i = 0; i < 20; i++) t.tale.retry(); assert.ok(t.tale.mercy >= first / 2);
});

test('every level is indoors: a hall around every place you have to be, and a roof that no jump pad throws you into', () => {
  const { expect, done } = checks();
  for (const [id, { map, beats }] of maps) {
    expect(map.hall?.rooms.length, `${id} has no hall`);
    const room = (x, y, z) => map.hall.rooms.find((r) => x > r.x0 && x < r.x1 && z > r.z0 - 1.5 && z < r.z1 + 1.5 && y > r.y0 && y < r.y1);
    for (const b of beats) if (!(id === 'wayout' && b.exit)) for (const [x, y, z] of [...placesOf(b), ...(b.spots ?? [])]) expect(room(x, y, z), `${id}: ${b.goal}: outside at ${x}, ${y}, ${z}`);
    for (const p of map.pads) { const up = Math.max(p.y, p.to.y) + 6; expect(room(p.x, up, p.z) && room(p.to.x, up, p.to.z), `${id}: no headroom over the pad at ${p.x}, ${p.z}`); }
  }
  done();
});

test('a belt takes you along, and whoever jumps off it keeps the speed', () => {
  const map = { solids: [{ x0: -50, x1: 50, y0: -2, y1: 0, z0: -50, z1: 50, ramp: null, kind: 'floor' }], pads: [], belts: [{ x0: -3, x1: 3, z0: -20, z1: 20, y: 0, dx: 0, dz: -5 }] }, p = createPlayer({ x: 0, y: 0, z: 10 }), keys = { forward: 0, right: 0, jump: false, slide: false, yaw: 0 };
  for (let t = 0; t < 1; t += 1 / 120) stepPlayer(p, keys, 1 / 120, map);
  assert.ok(Math.abs(p.z - 5) < 0.6, `went to ${p.z}`);
  stepPlayer(p, { ...keys, jump: true }, 1 / 120, map); assert.ok(p.vz < -4, `${p.vz}`);
  const off = createPlayer({ x: 8, y: 0, z: 10 }); for (let t = 0; t < 1; t += 1 / 120) stepPlayer(off, keys, 1 / 120, map); assert.ok(Math.abs(off.z - 10) < 0.01);
});

test('a stamper lights up for long enough to walk away before it comes down', () => {
  for (const [id, { map }] of maps) for (const s of map.stampers ?? []) {
    let before = null, warned = 0;
    for (let t = 0; t < s.every * 2; t += 1 / 60) { const { part } = stamperAt(s, t); if (part === 'warn') warned += 1 / 60; if (part === 'fall' && before !== 'fall') { if (t > s.every) assert.ok(warned > 0.8, `${id}: ${warned}`); warned = 0; } before = part; }
    assert.ok(!map.spawns.some((o) => under(s, o)), id);
  }
});
