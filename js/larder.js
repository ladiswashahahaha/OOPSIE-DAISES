// The Hunger's arena: a cellar with no windows and one door, which isn't there any more. Everything it was going to eat
// later still hangs from the ceiling.
import { SectionBuilder } from './mapgen.js';

export const HALF = 27;  // from the middle to a wall
export const ROOF = 25;
export const PILLARS = [[12, 12], [12, -12], [-12, -12], [-12, 12]];

export function buildLarder() {
  const map = { seed: 'THE LARDER', boss: 'hunger', sea: 'larder', lavaLevel: -14, bounce: 26, cells: [{ x: 0, z: 0, y: 0 }], solids: [], pads: [], spots: [], spawns: [], hooks: [], bulbs: [] };
  const themes = ['ruin', 'concrete', 'ruin', 'plates'], middle = new SectionBuilder(map, 0, 0, 0);
  middle.floor(0, 0, 12, 12);
  middle.box(0, 0, HALF * 2 + 12, HALF * 2 + 12, ROOF, ROOF + 4, 'rock');
  middle.box(0, 0, HALF * 2 + 10, HALF * 2 + 10, -8, -3, 'rock');
  for (const at of [-14, 0, 14]) { middle.box(at, 0, 1.4, HALF * 2, ROOF - 1.6, ROOF, 'steel'); middle.box(0, at, HALF * 2, 1, ROOF - 0.8, ROOF, 'steel'); }
  map.bulbs.push({ x: 0, y: 9.5, z: 0 });
  for (let turn = 0; turn < 4; turn++) {
    const b = new SectionBuilder(map, turn, 0, 0, themes[turn]);
    b.box((HALF - 6) / 2 , (HALF + 6) / 2 , HALF + 6, HALF - 6, -3, 0, 'floor', { theme: themes[turn] });
    b.box(2.5, HALF + 2.5, HALF * 2 + 5, 5, -3, ROOF, 'wall');
    // Pillars, wide enough to be out of his reach behind.
    b.box(12, 12, 3, 3, 0, ROOF, 'column'); b.box(12, 12, 3.8, 3.8, 0, 0.7, 'plate');
    // Tables. Somebody was going to do the cutting here.
    b.box(-1.5, 15.5, 6, 2.4, 0, 1.05, 'low'); b.box(20.5, 4, 2.4, 6, 0, 1.05, 'low');
    // A shelf on the wall, for the jars.
    b.box(3, HALF - 2.4, 17, 4.8, 5, 5.7, 'plate'); for (const x of [-5, 11]) b.box(x, HALF - 0.8, 1, 1.6, 0, 5, 'column');
    b.box(9.4, HALF - 1.2, 2.2, 1.8, 5.7, 7.6, 'crate');
    b.pad([-9, 0, HALF - 4.5], [-1.5, 5.7, HALF - 2.6]);
    for (const [x, z, y, full] of [[6, 7.5, 9, 1], [-6.5, 11, 12, 0], [18, 17.5, 8, 1], [3.5, 19, 11, 1], [-16, 20.5, 9.5, 1], [22.5, 9.5, 13, 0]]) { const [hx, hz] = b.point(x, z); map.hooks.push({ x: hx, z: hz, y, full: !!full }); }
    const [lx, lz] = b.point(16, 20); map.bulbs.push({ x: lx, y: 8, z: lz });
    for (const [x, y, z] of [[6, 0, 20], [-14, 0, 14], [18, 0, 8], [3, 5.7, HALF - 3]]) b.spot(x, y, z);
    const [sx, sz] = b.point(5.5, 21.5); map.spawns.push({ x: sx, y: 0, z: sz, yaw: Math.atan2(sx, sz) });
  }
  return map;
}
