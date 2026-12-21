// Joins handcrafted sections into a random arena.
import { makeRng } from './rng.js';
import { SECTIONS, SECTION_SIZE } from './sections.js';
import { launchVelocity } from './world.js';

const GRID = 4;
const HALF = SECTION_SIZE / 2;
const THEMES = ['steel', 'concrete', 'ruin', 'wild', 'plates'];

/** Lets a section draw itself in its own coordinates, then turns and moves it. */
export class SectionBuilder {
  constructor(map, turns, ox, oz, theme = 'steel') {
    Object.assign(this, { map, turns, ox, oz, theme });
  }
  point(x, z) {
    for (let i = 0; i < this.turns; i++) [x, z] = [-z, x];
    return [x + this.ox, z + this.oz];
  }
  box(x, z, w, d, y0, y1, kind, extra) {
    const [cx, cz] = this.point(x, z);
    if (this.turns % 2) [w, d] = [d, w];
    const solid = { x0: cx - w / 2, x1: cx + w / 2, y0, y1, z0: cz - d / 2, z1: cz + d / 2, kind, ramp: null, ...extra };
    this.map.solids.push(solid);
    return solid;
  }
  floor(x, z, w, d) { this.box(x, z, w, d, -3, 0, 'floor', { theme: this.theme }); }
  lava(x, z, w, d, top) { this.box(x, z, w, d, -3, top, 'lava', { hazard: true }); }
  ramp(x, z, w, d, low, high, uphill, kind) {
    let dx = uphill[1] === 'x' ? 1 : 0, dz = 1 - dx;
    if (uphill[0] === '-') { dx = -dx; dz = -dz; }
    for (let i = 0; i < this.turns; i++) [dx, dz] = [-dz, dx];
    this.box(x, z, w, d, 0, high, kind, { ramp: { axis: dx ? 'x' : 'z', sign: dx + dz, low } });
  }
  pad(from, to) {
    const [x, z] = this.point(from[0], from[2]);
    const [tx, tz] = this.point(to[0], to[2]);
    const a = { x, y: from[1], z }, b = { x: tx, y: to[1], z: tz };
    this.map.pads.push({ ...a, radius: 1.3, to: b, velocity: launchVelocity(a, b) });
  }
  spot(x, y, z) {
    const [px, pz] = this.point(x, z);
    this.map.spots.push({ x: px, y, z: pz });
  }
}

function allConnected(cells) {
  const key = (c) => `${c.gx},${c.gz}`;
  const left = new Map(cells.map((c) => [key(c), c]));
  const queue = [cells[0]];
  left.delete(key(cells[0]));
  while (queue.length) {
    const c = queue.pop();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${c.gx + dx},${c.gz + dz}`;
      if (left.has(k)) { queue.push(left.get(k)); left.delete(k); }
    }
  }
  return left.size === 0;
}

export function generateMap(seed) {
  const rng = makeRng(seed);
  let cells = [];
  for (let gz = 0; gz < GRID; gz++) for (let gx = 0; gx < GRID; gx++) cells.push({ gx, gz });

  // Knock out a few squares so the outline differs, without splitting the arena.
  let holes = 1 + rng.int(3);
  for (const cell of rng.shuffle(cells)) {
    if (!holes) break;
    const rest = cells.filter((c) => c !== cell);
    if (allConnected(rest)) { cells = rest; holes--; }
  }

  // Use every section once before any repeats.
  let deck = [];
  const map = { seed, cells, solids: [], pads: [], spots: [], spawns: [] };
  for (const cell of cells) {
    if (!deck.length) deck = rng.shuffle(SECTIONS);
    const section = deck.pop();
    cell.name = section.name;
    cell.turns = rng.int(4);
    cell.x = (cell.gx - (GRID - 1) / 2) * SECTION_SIZE;
    cell.z = (cell.gz - (GRID - 1) / 2) * SECTION_SIZE;
    const b = new SectionBuilder(map, cell.turns, cell.x, cell.z, rng.pick(THEMES));
    section.build(b);
    const [sx, sz] = b.point(0, HALF - 1.2); // always clear ground, see sections.js
    map.spawns.push({ x: sx, y: 0, z: sz, yaw: Math.atan2(sx - cell.x, sz - cell.z) });
  }

  addProps(map, rng);
  return map;
}

const PROPS = {
  crate: { size: 1.3, height: 1.3 },
  barrel: { size: 0.9, height: 1.25 },
  pylon: { size: 1.1, height: 3.8 },
};

function distanceToLine(px, pz, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - a.x - dx * t, pz - a.z - dz * t);
}

/** Scatters crates, barrels and light pylons where they can't block anything important. */
function addProps(map, rng) {
  for (const cell of map.cells) {
    let left = 4;
    for (let tries = 0; tries < 40 && left; tries++) {
      const lx = rng.range(-13, 13), lz = rng.range(-13, 13);
      const kind = rng.pick(['crate', 'crate', 'barrel', 'barrel', 'pylon']);
      const { size, height } = PROPS[kind];
      if (Math.abs(lx) < 5 || Math.abs(lz) < 5) continue; // keep the entrances open
      const x = cell.x + lx, z = cell.z + lz, r = size / 2;
      const inside = (s, gap) => x > s.x0 - gap && x < s.x1 + gap && z > s.z0 - gap && z < s.z1 + gap;
      if (!map.solids.some((s) => s.kind === 'floor' && inside(s, -r - 0.3))) continue;
      if (map.solids.some((s) => s.kind !== 'floor' && inside(s, r + 1.2))) continue;
      if (map.spots.some((s) => Math.hypot(s.x - x, s.z - z) < 2.5)) continue;
      if (map.pads.some((p) => distanceToLine(x, z, p, p.to) < 2.5)) continue;
      map.solids.push({ x0: x - r, x1: x + r, y0: 0, y1: height, z0: z - r, z1: z + r, kind, ramp: null });
      left--;
    }
  }
}
