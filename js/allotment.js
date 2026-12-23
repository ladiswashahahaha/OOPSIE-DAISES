// The gardener's own garden, at night: a square of soil with pots as big as houses, rows of something he planted, and
// a corner that is meant to be a beach. Nobody has been let in here before.
import { SectionBuilder } from './mapgen.js';

export const HALF = 33;       // of the ground
export const POTS = [[13, 13, 5.2, 4.6], [-14, 12, 4.4, 3.2]]; // x, z, how wide, how high: two of them in every quarter

export function buildAllotment() {
  const map = { seed: 'HIS GARDEN', boss: 'gardener', sea: 'pond', lavaLevel: -12, bounce: 26, cells: [], solids: [], pads: [], spots: [], spawns: [], pots: [], plants: [], beach: null };
  const middle = new SectionBuilder(map, 0, 0, 0);
  middle.box(0, 0, 20, 20, -3, 0, 'soil');
  middle.box(0, 0, 52, 52, -8, -3, 'rock'); middle.box(0, 0, 38, 38, -14, -8, 'rock');
  for (let turn = 0; turn < 4; turn++) {
    const b = new SectionBuilder(map, turn, 0, 0);
    // The ground, a quarter at a time: soil, with a path of planks along it.
    b.box(11.5, 21.5, HALF * 2 - 23, HALF * 2 - 43, -3, 0, 'soil');
    for (const [x, z, w, y] of POTS) {
      b.box(x, z, w, w, 0, y - 0.7, 'pot'); b.box(x, z, w + 0.9, w + 0.9, y - 0.7, y, 'pot');
      const [px, pz] = b.point(x, z); map.pots.push({ x: px, z: pz, w, y });
      b.spot(x, y, z);
    }
    b.pad([7.5, 0, 16], [12.4, 4.6, 13.4]);
    // A raised bed with planks round it. Low enough to jump on.
    b.box(3, 26, 13, 4.4, 0, 1.1, 'plank'); b.box(3, 26, 12, 3.4, 1.1, 1.25, 'soil');
    for (let i = 0; i < 5; i++) { const [x, z] = b.point(-2 + i * 2.5, 26 + (i % 2 ? 0.8 : -0.8)); map.plants.push({ x, y: 1.25, z, tall: 3.2 + ((i * 7) % 5) * 0.5, lean: i }); }
    // A shelf outside, with the empties on it.
    b.box(0, 41, 14, 8, 1.4, 2.4, 'plank'); b.box(0, 41, 8, 5, -6, 1.4, 'rock');
    b.box(-4.6, 42.6, 2.6, 2.6, 2.4, 5, 'pot'); b.box(4.8, 42.8, 2, 2, 2.4, 4.2, 'pot');
    b.pad([-6, 0, 30.4], [0, 2.4, 39.5]);
    b.box(HALF - 1, HALF - 1, 2, 2, 0, 15, 'column'); // what is left of the greenhouse
    for (const [x, y, z] of [[4, 0, 19], [20, 0, 6], [24, 0, 24], [0, 2.4, 41]]) b.spot(x, y, z);
    const [sx, sz] = b.point(-3, 21);
    map.spawns.push({ x: sx, y: 0, z: sz, yaw: Math.atan2(sx, sz) });
  }
  // The other gardens, further out. They are all very quiet.
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + 0.1; if (Math.abs(a - 5.42) < 0.3) continue; // that is where the sun goes down
    const r = 74 + (i % 3) * 12, w = 9 + (i % 4) * 3, x = Math.cos(a) * r, z = Math.sin(a) * r, y = -9 + ((i * 5) % 7) * 3;
    middle.box(x, z, w, w, y - 4, y, 'rock'); middle.box(x, z, w * 0.55, w * 0.55, y, y + 7 + (i % 5) * 3, 'pot'); middle.box(x, z, w * 0.68, w * 0.68, y + 7 + (i % 5) * 3, y + 9 + (i % 5) * 3, 'pot');
  }
  return map;
}
