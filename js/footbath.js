// The Toelicker's arena: twelve enormous toes sticking out of a bath, in a ring around the thing that lives in it.
// Every toe is a slab, as in acidwell.js: it can be gulped down, and grows back.
import { SectionBuilder } from './mapgen.js';
import { slab } from './acidwell.js';

export const RING = 27, FLOOD = 4.4; // how high the bath gets when it jumps in. Only the four tallest toes stay dry
export const GRAB = { show: 0.8, reach: 2.7, hold: 3.1, pull: 3.9, end: 5.3 }; // the seconds of being taken along
const TOPS = [[0, 3, 6], [1.5, 6, 3], [0, 3, 6], [1.5, 6, 3]], WIDE = 8.6;

export function buildFootbath() {
  const map = { seed: 'THE FOOT BATH', boss: 'toelicker', sea: 'bath', lavaLevel: -7, bounce: 23, cells: [], solids: [], pads: [], spots: [], spawns: [], slabs: [] };
  const place = (n) => { const a = (n * Math.PI) / 6; return [Math.sin(a) * RING, Math.cos(a) * RING]; };
  const tops = TOPS.flat();
  for (let turn = 0; turn < 4; turn++) for (let k = 0; k < 3; k++) {
    // Turning a piece takes south to west, so the toes are numbered against the clock.
    const b = new SectionBuilder(map, turn, 0, 0), [x, z] = place(-k), n = turn * 3 + k, y = tops[n], next = tops[(n + 1) % 12];
    slab(map, () => {
      b.box(x, z, WIDE, WIDE, y - 2, y, 'toe');
      b.box(x, z, WIDE - 1.2, WIDE - 1.2, -14, y - 2, 'toe');
      // The knuckle, on the side of the bath: something to duck behind.
      const l = Math.hypot(x, z), flat = Math.abs(x) < Math.abs(z), aside = [x - (x / l) * 2.7 + (z / l) * 2.1, z - (z / l) * 2.7 - (x / l) * 2.1];
      b.box(aside[0], aside[1], flat ? 3 : 1.4, flat ? 1.4 : 3, y, y + 3.4, 'toe');
      b.box(x + (x / l) * 3, z + (z / l) * 3, flat ? 5.4 : 1.6, flat ? 1.6 : 5.4, y, y + 0.35, 'nail');
      const [ax, az] = place(-(k + 1)), d = Math.hypot(ax - x, az - z);
      if (next > y) b.pad([x + ((ax - x) / d) * 3.1 + (x / l) * 0.6, y, z + ((az - z) / d) * 3.1 + (z / l) * 0.6], [ax + (ax / l) * 0.9, next, az + (az / l) * 0.9]);
      b.spot(x + (x / l) * 0.7, y, z + (z / l) * 0.7);
    });
    if (k === 0) { const [sx, sz] = b.point(x - 0.9, z + 1); map.spawns.push({ x: sx, y, z: sz, yaw: Math.atan2(sx, sz) }); }
  }
  const middle = new SectionBuilder(map, 0, 0, 0);
  // The edge of the tub, with somebody's soap and bottles on it.
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2, r = 70 + (i % 2) * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
    middle.box(x, z, 17, 17, -20, 5 + (i % 2), 'wall');
    if (i % 4 === 1) { const tall = 12 + (i % 3) * 5; middle.box(x, z, 7, 7, 5, 5 + tall, 'steel'); middle.box(x, z, 3, 3, 5 + tall, 8 + tall, 'column'); }
  }
  return map;
}
