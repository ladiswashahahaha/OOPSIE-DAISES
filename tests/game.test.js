import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMap, SectionBuilder } from '../js/mapgen.js';
import { SECTIONS } from '../js/sections.js';
import { raycast, topAt } from '../js/world.js';
import { createPlayer, stepPlayer, TUNING } from '../js/player.js';
import { makeRng } from '../js/rng.js';

const DT = 1 / 120;
const idle = { forward: 0, right: 0, jump: false, slide: false, yaw: 0 };
const flat = { solids: [{ x0: -500, x1: 500, y0: -3, y1: 0, z0: -500, z1: 500, ramp: null }], pads: [] };
const run = (p, input, map, seconds) => { for (let t = 0; t < seconds; t += DT) stepPlayer(p, input, DT, map); };

const buildSection = (section, turns) => {
  const map = { solids: [], pads: [], spots: [] };
  section.build(new SectionBuilder(map, turns, 0, 0));
  return map;
};
const surfaceAt = (map, x, z) => {
  const tops = [];
  for (const s of map.solids) {
    if (s.hazard || x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue;
    const y = topAt(s, x, z);
    const blocked = map.solids.some((o) => o !== s && x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1 &&
      topAt(o, x, z) > y + 0.01 && o.y0 < y + 1.8);
    if (!blocked) tops.push(y);
  }
  return tops;
};
// Every place you can get to on foot, by short jumps, or by jump pad.
const reachable = (map) => {
  const nodes = [];
  for (let x = -14.5; x < 15; x++) for (let z = -14.5; z < 15; z++) for (const y of surfaceAt(map, x, z)) nodes.push({ x, y, z });
  const near = (p, r) => nodes.filter((n) => !n.seen && Math.hypot(n.x - p.x, n.z - p.z) <= r);
  const queue = near({ x: 0.5, z: 14.5 }, 0.1).filter((n) => n.y === 0);
  queue.forEach((n) => { n.seen = true; });
  const visit = (n) => { n.seen = true; queue.push(n); };
  while (queue.length) {
    const c = queue.pop();
    near(c, 3.6).filter((n) => n.y <= c.y + 1.31).forEach(visit);
    for (const pad of map.pads) {
      if (Math.hypot(pad.x - c.x, pad.z - c.z) < 1.3 && Math.abs(pad.y - c.y) < 0.1) {
        near(pad.to, 1).filter((n) => Math.abs(n.y - pad.to.y) < 0.1).forEach(visit);
      }
    }
  }
  return nodes.filter((n) => n.seen);
};

for (const section of SECTIONS) {
  test(`section "${section.name}" fits next to any other`, () => {
    for (let turns = 0; turns < 4; turns++) {
      const map = buildSection(section, turns);
      const seen = reachable(map);
      for (let i = -3.5; i <= 3.5; i++) for (const [x, z] of [[i, 14.5], [i, -14.5], [14.5, i], [-14.5, i]]) {
        assert.ok(seen.some((n) => n.x === x && n.z === z && n.y === 0), `entrance closed at ${x},${z}`);
      }
      for (const s of map.spots) {
        assert.ok(surfaceAt(map, s.x, s.z).some((y) => Math.abs(y - s.y) < 0.01), `spot ${JSON.stringify(s)} is not on a surface`);
        assert.ok(seen.some((n) => Math.hypot(n.x - s.x, n.z - s.z) < 1.1 && Math.abs(n.y - s.y) < 0.6), `spot ${JSON.stringify(s)} unreachable`);
      }
    }
  });

  test(`jump pads in "${section.name}" land where they aim`, () => {
    for (let turns = 0; turns < 4; turns++) {
      const map = buildSection(section, turns);
      for (const pad of map.pads) {
        const p = createPlayer(pad);
        p.grounded = false;
        stepPlayer(p, idle, DT, map);
        for (let i = 0; i < 600 && !p.grounded; i++) stepPlayer(p, idle, DT, map);
        assert.ok(p.grounded && Math.hypot(p.x - pad.to.x, p.z - pad.to.z) < 1 && Math.abs(p.y - pad.to.y) < 0.1,
          `aimed at ${JSON.stringify(pad.to)}, landed ${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`);
      }
    }
  });
}

test('the same seed gives the same map and different seeds differ', () => {
  assert.deepEqual(generateMap('goose'), generateMap('goose'));
  assert.notDeepEqual(generateMap('goose').cells, generateMap('waffle').cells);
});

test('sliding is faster than running, and hopping keeps the speed', () => {
  const p = createPlayer({ x: 0, y: 0, z: 0 });
  run(p, { ...idle, forward: 1 }, flat, 1);
  assert.ok(Math.abs(Math.hypot(p.vx, p.vz) - TUNING.runSpeed) < 0.1);
  run(p, { ...idle, forward: 1, slide: true }, flat, 0.1);
  const slide = Math.hypot(p.vx, p.vz);
  assert.ok(slide > 13);
  run(p, { ...idle, forward: 1, jump: true }, flat, 2);
  assert.ok(Math.hypot(p.vx, p.vz) > slide - 1);
});

test('random play never gets stuck inside anything', () => {
  for (let i = 0; i < 25; i++) {
    const map = generateMap(`fuzz-${i}`);
    const rng = makeRng(`moves-${i}`);
    let p = createPlayer(rng.pick(map.spawns));
    let input = idle;
    for (let n = 0; n < 6000; n++) {
      if (n % 40 === 0) input = { forward: rng.pick([1, 1, 1, 0, -1]), right: rng.pick([-1, 0, 1]), jump: rng.next() < 0.4, slide: rng.next() < 0.4, yaw: rng.range(0, 6.28) };
      stepPlayer(p, input, DT, map);
      p.events.length = 0;
      assert.ok(Number.isFinite(p.x + p.y + p.z + p.vx + p.vy + p.vz));
      const stuck = map.solids.find((s) => p.x > s.x0 + 0.01 && p.x < s.x1 - 0.01 && p.z > s.z0 + 0.01 && p.z < s.z1 - 0.01 &&
        topAt(s, p.x, p.z) > p.y + 0.02 && s.y0 < p.y + p.height - 0.02);
      assert.ok(!stuck, `seed ${i} step ${n}: at ${p.x},${p.y},${p.z} inside ${JSON.stringify(stuck)}`);
      if (p.y < -14) p = createPlayer(rng.pick(map.spawns));
    }
  }
});

test('shots hit walls and ramps', () => {
  const box = { x0: 5, x1: 6, y0: 0, y1: 2, z0: -1, z1: 1, ramp: null };
  const ramp = { x0: 0, x1: 4, y0: 0, y1: 4, z0: -1, z1: 1, ramp: { axis: 'x', sign: 1, low: 0 } };
  assert.equal(raycast([box], { x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }).t, 5);
  assert.equal(raycast([box], { x: 0, y: 3, z: 0 }, { x: 1, y: 0, z: 0 }), null);
  assert.ok(Math.abs(raycast([ramp], { x: 1, y: 5, z: 0 }, { x: 0, y: -1, z: 0 }).t - 4) < 1e-6);
});
