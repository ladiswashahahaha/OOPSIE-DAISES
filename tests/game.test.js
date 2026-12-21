import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMap, SectionBuilder } from '../js/mapgen.js';
import { SECTIONS } from '../js/sections.js';
import { raycast, topAt } from '../js/world.js';
import { createPlayer, stepPlayer, pushPlayer, boostPlayer, TUNING } from '../js/player.js';
import { GUNS } from '../js/guns.js';
import { readFileSync } from 'node:fs';
import { stamp } from '../tools/stamp.js';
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
  assert.ok(slide > TUNING.runSpeed + 3);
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
      if (n % 97 === 0) boostPlayer(p, { x: 0.6, y: 0.8, z: 0 }, rng.range(0, 40));
      if (p.y < -44) p = createPlayer(rng.pick(map.spawns));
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

test('speed keeps climbing for as long as you keep hopping', () => {
  const p = createPlayer({ x: 0, y: 0, z: 0 });
  const huge = { solids: [{ ...flat.solids[0], x0: -1e6, x1: 1e6, z0: -1e6, z1: 1e6 }], pads: [] };
  let last = 0;
  for (let i = 0; i < 12; i++) {
    run(p, { ...idle, forward: 1, jump: true }, huge, 5);
    const speed = Math.hypot(p.vx, p.vz);
    assert.ok(speed > last + 4, `stalled at ${speed}`);
    last = speed;
  }
  assert.ok(last > 90);
});

// Hold a gun pointing straight down from high up and see what happens.
const fallWith = (gun, seconds) => {
  const p = createPlayer({ x: 0, y: 500, z: 0 });
  p.grounded = false;
  let wait = 0;
  for (let t = 0; t < seconds; t += DT) {
    wait -= DT;
    if (gun && wait <= 0) { wait = gun.delay; if (gun.air) boostPlayer(p, { x: 0, y: 1, z: 0 }, gun.push); else pushPlayer(p, 0, gun.push, 0); }
    stepPlayer(p, idle, DT, flat);
  }
  return p;
};
test('gun knockback: rifle slows a fall a little, shotgun lifts you but cannot hold you up', () => {
  const [rifle, shotgun] = GUNS;
  const free = 500 - fallWith(null, 2).y, slowed = 500 - fallWith(rifle, 2).y;
  assert.ok(slowed < free * 0.9 && slowed > free * 0.65, `${slowed} of ${free}`);
  assert.ok(fallWith(shotgun, 0.4).y > 502);
  assert.ok(fallWith(shotgun, 4).y < 490);
});

test('three air blasts bring you back from far below the map, but not forever', () => {
  const air = GUNS[2];
  const p = createPlayer({ x: 0, y: 0, z: 0 });
  p.grounded = false;
  const space = { solids: [], pads: [] };
  while (p.y > -22) stepPlayer(p, idle, DT, space);
  let best = -Infinity;
  for (let i = 0; i < 3; i++) { boostPlayer(p, { x: 0, y: 1, z: 0 }, air.push); run(p, idle, space, air.delay); }
  for (let t = 0; t < 2; t += DT) { stepPlayer(p, idle, DT, space); best = Math.max(best, p.y); }
  assert.ok(best > 3, `only reached ${best}`);
  // Out of charges, waiting for each refill loses height.
  p.y = 0; p.vy = air.push;
  run(p, idle, space, air.air.refillAir);
  assert.ok(p.y < 0);
});

test('the version stamp is up to date (if not, run: npm run stamp)', () => {
  const { version, html } = stamp();
  assert.equal(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), html);
  assert.equal(readFileSync(new URL('../version.txt', import.meta.url), 'utf8').trim(), version);
});

test('running over ramps never throws you to the other end', () => {
  for (const section of SECTIONS) for (let turns = 0; turns < 4; turns++) {
    const map = buildSection(section, turns);
    for (const s of map.solids.filter((r) => r.ramp)) for (const off of [-1.2, 0, 1.2]) for (let way = 0; way < 4; way++) {
      const p = createPlayer({ x: (s.x0 + s.x1) / 2 + (s.ramp.axis === 'z' ? off : 0), y: 0, z: (s.z0 + s.z1) / 2 + (s.ramp.axis === 'x' ? off : 0) });
      p.y = topAt(s, p.x, p.z);
      for (let i = 0; i < 240; i++) {
        const { x, z } = p;
        stepPlayer(p, { ...idle, forward: 1, yaw: (way * Math.PI) / 2 }, DT, map);
        assert.ok(Math.hypot(p.x - x, p.z - z) < 0.5, `${section.name}: jumped from ${x.toFixed(1)},${z.toFixed(1)} to ${p.x.toFixed(1)},${p.z.toFixed(1)}`);
      }
    }
  }
});
