// Joins handcrafted pieces into a random arena: a centrepiece, sides and corners. Opposite
// pieces match, which keeps a map fair and makes it look planned rather than thrown together.
import { makeRng } from './rng.js';
import { CENTRES, SIDES, CORNER_PIECES, CONNECTORS, SECTION_SIZE, GAP } from './sections.js';
import { launchVelocity } from './world.js';

const PITCH = SECTION_SIZE + GAP; // from the middle of one piece to the next

// How high the islands hang, so a map is never a flat plane. Neighbours differ by 5 m at most,
// which is as steep as a bridge can be. sides and corners: one height for each opposite pair.
const SHAPES = [
  { name: 'Summit', centre: 5, sides: [0, 0], corners: [5, -5] },
  { name: 'Crater', centre: -5, sides: [0, 0], corners: [5, -5] },
  { name: 'Saddle', centre: 0, sides: [5, -5], corners: [0, 0] },
  { name: 'Spiral', centre: 5, sides: [0, 5], corners: [0, 5] },
];

/** Lets a section draw itself in its own coordinates, then turns and moves it. */
export class SectionBuilder {
  constructor(map, turns, ox, oz, theme = 'steel', oy = 0) {
    Object.assign(this, { map, turns, ox, oz, theme, oy }); // oy: height of this island's ground
  }
  point(x, z) {
    for (let i = 0; i < this.turns; i++) [x, z] = [-z, x];
    return [x + this.ox, z + this.oz];
  }
  box(x, z, w, d, y0, y1, kind, extra) {
    const [cx, cz] = this.point(x, z);
    if (this.turns % 2) [w, d] = [d, w];
    const solid = { x0: cx - w / 2, x1: cx + w / 2, y0: y0 + this.oy, y1: y1 + this.oy, z0: cz - d / 2, z1: cz + d / 2, kind, ramp: null, ...extra };
    this.map.solids.push(solid);
    return solid;
  }
  floor(x, z, w, d) { this.box(x, z, w, d, -3, 0, 'floor', { theme: this.theme }); }
  lava(x, z, w, d, top) { this.box(x, z, w, d, -3, top, 'lava', { hazard: true }); }
  ramp(x, z, w, d, low, high, uphill, kind, bottom = 0) {
    let dx = uphill[1] === 'x' ? 1 : 0, dz = 1 - dx;
    if (uphill[0] === '-') { dx = -dx; dz = -dz; }
    for (let i = 0; i < this.turns; i++) [dx, dz] = [-dz, dx];
    this.box(x, z, w, d, bottom, high, kind, { ramp: { axis: dx ? 'x' : 'z', sign: dx + dz, low: low + this.oy } });
  }
  pad(from, to) {
    const [x, z] = this.point(from[0], from[2]);
    const [tx, tz] = this.point(to[0], to[2]);
    const a = { x, y: from[1] + this.oy, z }, b = { x: tx, y: to[1] + this.oy, z: tz };
    this.map.pads.push({ ...a, radius: 1.3, to: b, velocity: launchVelocity(a, b) });
  }
  spot(x, y, z) {
    const [px, pz] = this.point(x, z);
    this.map.spots.push({ x: px, y: y + this.oy, z: pz });
  }
  fall(x, z, width, facing) {
    const [px, pz] = this.point(x, z);
    let dx = facing[1] === 'x' ? 1 : 0, dz = 1 - dx;
    if (facing[0] === '-') { dx = -dx; dz = -dz; }
    for (let i = 0; i < this.turns; i++) [dx, dz] = [-dz, dx];
    (this.map.falls ??= []).push({ x: px, z: pz, y: this.oy - 1.5, width, dx, dz });
  }
  lamp(x, z, y = 0) { this.box(x, z, 1.1, 1.1, y, y + 3.8, 'pylon'); }
  cargo(x, z, y = 0) {
    this.box(x, z, 1.3, 1.3, y, y + 1.3, 'crate'); this.box(x + 1.4, z, 1.3, 1.3, y, y + 1.3, 'crate');
    this.box(x + 0.6, z, 1.3, 1.3, y + 1.3, y + 2.6, 'crate'); this.box(x + 0.3, z + 1.5, 0.9, 0.9, y, y + 1.25, 'barrel');
  }
}

/** Gives an island its rock: layers that shrink towards a point far below, and a ragged rim. */
function addRock(map, cell, solids, rng) {
  const { x, z, y } = cell;
  const slabs = solids.filter((s) => s.y0 <= y - 3 && Math.min(s.x1 - s.x0, s.z1 - s.z0) >= 5);
  const big = cell.gx === 0 && cell.gz === 0 ? 1.35 : 1;
  const tilt = [rng.range(-3, 3), rng.range(-3, 3)]; // no island hangs perfectly straight
  let from = 0;
  [[0.95, 4], [0.8, 5], [0.6, 6], [0.4, 7], [0.2, 8]].forEach(([size, thick], layer) => {
    const deep = from + thick * big * rng.range(0.8, 1.2);
    for (const s of slabs) {
      // Broken-up islands shrink piece by piece, so the cracks stay open all the way down.
      const mx = cell.split ? (s.x0 + s.x1) / 2 : x, mz = cell.split ? (s.z0 + s.z1) / 2 : z;
      const ox = mx + tilt[0] * layer * 0.4, oz = mz + tilt[1] * layer * 0.4;
      const rock = {
        x0: ox + (s.x0 - mx) * size, x1: ox + (s.x1 - mx) * size, z0: oz + (s.z0 - mz) * size, z1: oz + (s.z1 - mz) * size,
        y0: y - 3 - deep, y1: layer ? y - 3 - from : s.y0, kind: 'rock', ramp: null,
      };
      if (rock.y0 >= rock.y1) continue;
      // You can touch the top layers. The rest is far below any place you can stand.
      (layer < 2 ? map.solids : map.scenery).push(rock);
    }
    from = deep;
  });
  // The rim: rocks sticking out below ground level, so the outline isn't a square.
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let t = -15; t <= 15; t += 5) {
    if (rng.next() < 0.45) continue;
    if (Math.abs(t) <= 10 && Math.abs(cell.gx + dx) <= 1 && Math.abs(cell.gz + dz) <= 1) continue; // a bridge lands here
    const reach = [22.5, 20, 17.5, 15].map((r) => r + 2.5).find((r) => slabs.some((s) => {
      const px = x + dx * (r - 0.5) - dz * t, pz = z + dz * (r - 0.5) + dx * t;
      return px > s.x0 && px < s.x1 && pz > s.z0 && pz < s.z1 && s.kind === 'floor';
    }));
    if (!reach) continue;
    const out = rng.range(1, 3.2), half = rng.range(2, 3.6), at = t + rng.range(-1, 1);
    const a = [x + dx * (reach - 1) - dz * (at - half), z + dz * (reach - 1) + dx * (at - half)];
    const c = [x + dx * (reach + out) - dz * (at + half), z + dz * (reach + out) + dx * (at + half)];
    const top = y - rng.range(0.6, 2.6);
    map.solids.push({ x0: Math.min(a[0], c[0]), x1: Math.max(a[0], c[0]), z0: Math.min(a[1], c[1]), z1: Math.max(a[1], c[1]), y0: top - rng.range(3, 7), y1: top, kind: 'rock', ramp: null });
  }
}

export function generateMap(seed) {
  const rng = makeRng(seed);
  const shape = rng.pick(SHAPES);
  const map = { seed, shape: shape.name, cells: [], solids: [], scenery: [], pads: [], falls: [], spots: [], spawns: [] };
  const height = (gx, gz) => (!gx && !gz ? shape.centre : gx && gz ? shape.corners[gx === gz ? 0 : 1] : shape.sides[gx ? 1 : 0]);
  const place = (piece, gx, gz, turns, start) => {
    const cell = { gx, gz, x: gx * PITCH, z: gz * PITCH, y: height(gx, gz), turns, name: piece.name, split: !!piece.split };
    const before = map.solids.length;
    const b = new SectionBuilder(map, turns, cell.x, cell.z, 'steel', cell.y);
    piece.build(b);
    map.cells.push(cell);
    addRock(map, cell, map.solids.slice(before), rng);
    if (!start) return;
    const [sx, sz] = b.point(...start); // players start looking at the centrepiece
    map.spawns.push({ x: sx, y: cell.y, z: sz, yaw: Math.atan2(sx, sz) });
  };
  /** Bridges two neighbouring islands. a and b are grid places, b on the piece's own +z side. */
  const join = (piece, a, b, turns) => {
    const ya = height(...a), yb = height(...b);
    piece.build(new SectionBuilder(map, turns, ((a[0] + b[0]) / 2) * PITCH, ((a[1] + b[1]) / 2) * PITCH, 'steel', Math.min(ya, yb)), yb - ya);
  };

  place(rng.pick(CENTRES), 0, 0, rng.int(2));
  const sides = rng.shuffle(SIDES), corners = rng.shuffle(CORNER_PIECES), links = rng.shuffle(CONNECTORS);
  // Sometimes one pair of corners is left out, so the outline differs from map to map.
  const without = rng.next() < 0.3 ? rng.int(2) : -1;
  for (const half of [0, 2]) for (const k of [0, 1]) {
    // Turning a piece takes south to west, and south-east to south-west.
    const turns = half + k;
    const side = [[0, 1], [-1, 0], [0, -1], [1, 0]][turns];
    place(sides[k], ...side, turns, [0, -10]);
    join(links[k], [0, 0], side, turns);
    if (k === without) continue;
    const [cx, cz] = [[1, 1], [-1, 1], [-1, -1], [1, -1]][turns];
    place(corners[k], cx, cz, turns, [-12.5, -12.5]);
    // Along x (from east to west), then along z (from north to south).
    join(links[k + 2], cx > 0 ? [cx, cz] : [0, cz], cx > 0 ? [0, cz] : [cx, cz], 1);
    join(links[(k + 3) % 4], cz > 0 ? [cx, 0] : [cx, cz], cz > 0 ? [cx, cz] : [cx, 0], 0);
  }
  return map;
}
