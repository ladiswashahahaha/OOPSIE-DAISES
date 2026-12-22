import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMap, SectionBuilder } from '../js/mapgen.js';
import { CENTRES, SIDES, CORNER_PIECES, CONNECTORS } from '../js/sections.js';
import { Nav } from '../js/nav.js';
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

const SECTIONS = [...CENTRES, ...SIDES, ...CORNER_PIECES];
const buildSection = (section, turns) => {
  const map = { solids: [], pads: [], spots: [] };
  section.build(new SectionBuilder(map, turns, 0, 0));
  return map;
};
for (const section of SECTIONS) {
  test(`"${section.name}" joins its neighbours, and every spot on it can be reached and left`, () => {
    const doors = CENTRES.includes(section) ? [[0, 1], [0, -1], [1, 0], [-1, 0]] : SIDES.includes(section) ? [[0, -1], [1, 0], [-1, 0]] : [[0, -1], [-1, 0]];
    const starts = SIDES.includes(section) ? [[0, -10]] : CORNER_PIECES.includes(section) ? [[-12.5, -12.5]] : [];
    for (let turns = 0; turns < 4; turns++) {
      const map = buildSection(section, turns), nav = new Nav(map), turned = new SectionBuilder(map, turns, 0, 0);
      const places = map.spots.map((s) => [s.x, s.y, s.z]);
      for (const [dx, dz] of doors) for (const t of [-6.5, -3, 0, 3, 6.5]) {
        const [x, z] = turned.point(dx * 16.7 + dz * t, dz * 16.7 + dx * t);
        places.push([x, 0, z]);
      }
      for (const s of starts) { const [x, z] = turned.point(...s); places.push([x, 0, z]); }
      const nodes = places.map(([x, y, z]) => {
        const n = nav.locate(x, y, z);
        assert.ok(n && Math.abs(n.y - y) < 0.6 && Math.hypot(n.x - x, n.z - z) < 1.6, `nowhere to stand at ${x},${y},${z}`);
        return n;
      });
      for (const goal of nodes) {
        nav.aimAt(goal);
        nodes.forEach((n, i) => assert.ok(nav.dist[n.id] < Infinity, `no way from ${places[i]} to ${goal.x},${goal.y},${goal.z}`));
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

test('every bridge can be walked both ways, level or sloped', () => {
  for (const bridge of CONNECTORS) for (const rise of [0, 5, -5]) for (const way of [1, -1]) {
    const map = { solids: [{ x0: -20, x1: 20, y0: -3, y1: Math.max(0, -rise), z0: -30, z1: -5, kind: 'floor', ramp: null }, { x0: -20, x1: 20, y0: -3, y1: Math.max(0, rise), z0: 5, z1: 30, kind: 'floor', ramp: null }], pads: [], spots: [] };
    bridge.build(new SectionBuilder(map, 0, 0, 0), rise);
    const p = createPlayer({ x: 4, y: way > 0 ? Math.max(0, -rise) : Math.max(0, rise), z: -9 * way });
    run(p, { ...idle, forward: 1, yaw: way > 0 ? Math.PI : 0 }, map, 2.5);
    assert.ok(p.z * way > 8 && Math.abs(p.y - (way > 0 ? Math.max(0, rise) : Math.max(0, -rise))) < 0.1, `${bridge.name}, rise ${rise}: ended at ${p.y},${p.z}`);
  }
});

test('maps are never flat, and every start looks at the landmark', () => {
  for (let i = 0; i < 40; i++) {
    const map = generateMap(`depth-${i}`), heights = map.cells.map((c) => c.y);
    assert.ok(Math.max(...heights) - Math.min(...heights) >= 5);
    const peak = map.solids.reduce((a, b) => (b.y1 > a.y1 ? b : a));
    assert.ok(peak.kind === 'spire' && Math.abs(peak.x0 + peak.x1) < 0.1 && Math.abs(peak.z0 + peak.z1) < 0.1);
    for (const s of map.spawns) {
      const d = Math.hypot(s.x, s.z);
      assert.ok((-Math.sin(s.yaw) * -s.x - Math.cos(s.yaw) * -s.z) / d > 0.99);
      const wall = raycast(map.solids, { x: s.x, y: s.y + 1.6, z: s.z }, { x: -Math.sin(s.yaw), y: 0, z: -Math.cos(s.yaw) }, 4);
      assert.ok(!wall, `${map.seed}: a start faces a wall`);
    }
  }
});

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
      if (p.y < -58) p = createPlayer(rng.pick(map.spawns));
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

test('a jump pad lands you in the same place whatever keys you hold and however fast you arrive', () => {
  for (let i = 0; i < 6; i++) {
    const map = generateMap(`pads-${i}`);
    for (const pad of map.pads) for (const speed of [0, 9, 25]) for (const [forward, right] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) for (const yaw of [0, 2]) {
      const p = createPlayer(pad), hold = { ...idle, forward, right, yaw };
      const startX = p.vx = Math.sin(yaw) * speed, startZ = p.vz = Math.cos(yaw) * speed;
      stepPlayer(p, hold, DT, map);
      const along = (startX * (pad.to.x - pad.x) + startZ * (pad.to.z - pad.z)) / Math.hypot(pad.to.x - pad.x, pad.to.z - pad.z);
      if (speed && along < -0.5 * speed) { assert.equal(p.flight, null, 'threw you back the way you came'); continue; }
      if (!p.flight) { assert.ok(along < -0.2 * speed); continue; }
      for (let n = 0; n < 600 && !p.grounded && p.flight?.to === pad.to; n++) stepPlayer(p, hold, DT, map);
      if (p.flight) { assert.notEqual(p.flight.to, pad.to); continue; } // steered onto the next pad, on purpose
      assert.ok(p.grounded && Math.hypot(p.x - pad.to.x, p.z - pad.to.z) < 1.8 && Math.abs(p.y - pad.to.y) < 0.1, `${map.seed}: aimed at ${JSON.stringify(pad.to)}, landed ${p.x},${p.y},${p.z}`);
      if (speed === 25 && (forward || right)) assert.ok(Math.hypot(p.vx, p.vz) > 20, 'lost the speed it came with');
    }
  }
});

test('a strong gun blast breaks out of a jump pad flight, rifle kicks do not', () => {
  const map = { ...flat, pads: [{ x: 0, y: 0, z: 0, radius: 1.3, to: { x: 0, y: 0, z: -8 }, velocity: { x: 0, y: 12, z: -7 } }] };
  const p = createPlayer({ x: 0, y: 0, z: 0 });
  stepPlayer(p, idle, DT, map);
  pushPlayer(p, GUNS[0].push, 0, 0);
  assert.ok(p.flight);
  pushPlayer(p, GUNS[1].push, 0, 0);
  assert.equal(p.flight, null);
  stepPlayer(p, idle, DT, map);
  assert.ok(p.vx > 10);
});
