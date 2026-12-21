// The Devourer's arena: islands floating around a spire in a well of acid.
// Islands are made of slabs. A slab can be eaten, and grows back up out of the acid later.
// No graphics in here: scene.js draws each slab as its own piece and follows its `drop`.
import { SectionBuilder } from './mapgen.js';

const SIDES = [0, 4, 1, 5];    // height of the wide island on each side
const CORNERS = [8, 2, 7, 3];  // and of the island in the corner next to it
const HUB = 2, LEDGE = 11;
export const SPIRE = { half: 7, top: 18 };
const SUNK = -45;              // how far down an eaten slab waits, out of everyone's way
const AWAY = 10, RISE = 1.7;   // seconds an eaten slab stays gone, and takes to come back

export function buildAcidWell() {
  const map = { seed: 'THE ACID WELL', boss: 'devourer', sea: 'acid', lavaLevel: -9, cells: [], solids: [], pads: [], spots: [], spawns: [], slabs: [] };
  const themes = ['steel', 'concrete', 'plates', 'ruin'];

  const hub = new SectionBuilder(map, 0, 0, 0);
  hub.box(0, 0, 14, 14, -14, HUB, 'steel');
  hub.box(0, 0, 8, 8, HUB, SPIRE.top - 1, 'steel');
  hub.box(0, 0, 12, 12, LEDGE - 1, LEDGE, 'plate');
  hub.box(0, 0, 10, 10, SPIRE.top - 1, SPIRE.top, 'plate');

  for (let turn = 0; turn < 4; turn++) {
    const b = new SectionBuilder(map, turn, 0, 0, themes[turn]);
    const y = SIDES[turn], corner = CORNERS[turn], nextCorner = CORNERS[(turn + 1) % 4];
    const island = (x, z, w, d, top) => {
      b.box(x, z, w, d, top - 3, top, 'floor', { theme: themes[turn] });
      b.box(x, z, w * 0.7, d * 0.7, top - 6, top - 3, 'brick');
      b.box(x, z, w * 0.36, d * 0.36, top - 9, top - 6, 'brick');
    };
    /** A sloping bridge along x; low is the height at the island end nearest the middle. */
    const bridge = (x, z, w, from, to) => {
      const sign = Math.sign(x) * Math.sign(to - from);
      let dx = sign, dz = 0;
      for (let i = 0; i < turn; i++) [dx, dz] = [-dz, dx];
      b.box(x, z, w, 3.5, Math.min(from, to) - 0.7, Math.max(from, to), 'plate', { ramp: { axis: dx ? 'x' : 'z', sign: dx + dz, low: Math.min(from, to) } });
    };

    // The wide island is two slabs, so there is usually half of it left to stand on.
    for (const s of [1, -1]) {
      slab(map, () => {
        island(3.5 * s, 32.5, 7, 11, y);
        b.box(5 * s, 35.5, 2.6, 1.2, y, y + 1.3, 'brick');
        const height = s > 0 ? corner : nextCorner; // the corner on this side
        if (height < 6) bridge(13 * s, 29, 12, y, height);
        else b.pad([5 * s, y, 32], [24 * s, height, 25]);
        b.spot(3.5 * s, y, 32.5);
      });
    }
    slab(map, () => {
      island(25, 25, 12, 12, corner);
      b.box(28, 28, 3, 3, corner, corner + 1.4, 'brick');
      if (corner > 6) b.pad([21.5, corner, 21.5], [3.5, SPIRE.top, 3.5]); // the short way up the spire
      b.spot(24, corner, 26);
    });
    // Out from the foot of the spire, and up to its ledge.
    b.pad([4.6, HUB, 5.6], [2.5, y, 31]);
    b.spot(0, HUB, 5.8);
    if (turn !== 0) slab(map, () => { // a post to hop across on; side 0 has the stairs instead
      b.box(0, 17.5, 4, 4, -14, (y + HUB) / 2, 'steel');
      b.pad([0, (y + HUB) / 2, 17.5], turn === 2 ? [0, LEDGE, 5] : [-3.5, HUB, 5.8]);
    });
  }

  // The stairs. They don't last long.
  const b = new SectionBuilder(map, 0, 0, 0);
  map.stairs = slab(map, () => { for (let i = 0; i < 6; i++) b.box(0, 8.7 + i * 3.05 + 1.5, 5, 3.05, -1.2 + (5 - i) * 0.33, 0.33 * (6 - i), 'plate'); });

  // The wall of the well.
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2, r = 76 + (i % 3) * 5, w = 13 + (i % 4) * 3;
    hub.box(Math.cos(a) * r, Math.sin(a) * r, w, w, -20, 4 + ((i * 7) % 5) * 5, 'brick');
  }
  map.spawns.push({ x: 0, y: 0, z: 34.5, yaw: 0 }); // facing the stairs
  return map;
}

/** Everything `build` adds becomes one slab. */
function slab(map, build) {
  const solids = map.solids.length, pads = map.pads.length;
  build();
  const own = map.solids.slice(solids), floor = own[0];
  const s = {
    solids: own, pads: map.pads.slice(pads), gone: false, wait: 0, drop: 0, forever: false,
    x: (floor.x0 + floor.x1) / 2, z: (floor.z0 + floor.z1) / 2, y: floor.y1, w: floor.x1 - floor.x0, d: floor.z1 - floor.z0,
  };
  s.rest = own.map((o) => ({ y0: o.y0, y1: o.y1, low: o.ramp?.low }));
  s.padRest = s.pads.map((p) => p.y);
  for (const o of [...own, ...s.pads]) o.slab = s;
  map.slabs.push(s);
  return s;
}
function move(s, drop) {
  s.drop = drop;
  s.solids.forEach((o, i) => { const r = s.rest[i]; o.y0 = r.y0 + drop; o.y1 = r.y1 + drop; if (o.ramp) o.ramp.low = r.low + drop; });
  s.pads.forEach((p, i) => { p.y = s.padRest[i] + drop; });
}
export function eatSlab(s, forever = false) {
  if (s.gone) return;
  Object.assign(s, { gone: true, wait: AWAY, forever });
  move(s, SUNK);
}
/** Brings eaten slabs back in time. They lift the player if they come up underneath. */
export function stepSlabs(map, dt, player) {
  for (const s of map.slabs) {
    if (!s.gone || s.forever) continue;
    s.wait -= dt;
    if (s.wait > 0) continue;
    const k = Math.min(1, -s.wait / RISE);
    move(s, -24 * (1 - k) ** 2);
    const o = s.solids[0];
    if (player && player.x > o.x0 - 0.4 && player.x < o.x1 + 0.4 && player.z > o.z0 - 0.4 && player.z < o.z1 + 0.4 && player.y < o.y1 && player.y > o.y1 - 6) {
      Object.assign(player, { y: o.y1, vy: Math.max(0, player.vy), grounded: true, jumped: false, support: o });
    }
    if (k === 1) { s.gone = false; move(s, 0); }
  }
}
/** The slab under a point on its surface, or undefined. */
export const slabAt = (map, p) => map.slabs.find((s) => !s.gone && s.solids.some((o) => p.x > o.x0 - 0.5 && p.x < o.x1 + 0.5 && p.z > o.z0 - 0.5 && p.z < o.z1 + 0.5 && Math.abs(p.y - o.y1) < 3));
