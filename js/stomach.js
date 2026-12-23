// The inside of the Toelicker: a round lump of stomach under a roof of it, in a lake of acid, between the ribs, with everything it ever
// swallowed still lying about. This is where its soul lives.
import { SectionBuilder } from './mapgen.js';

export const FLOOR = 25; // how far the soft ground goes, from the middle

export function buildStomach() {
  const map = { seed: 'SOMEWHERE YOU SHOULD NOT BE', boss: 'sole', sea: 'belly', lavaLevel: -7, bounce: 25, cells: [{ x: 0, z: 0, y: 0 }], solids: [], pads: [], spots: [], spawns: [] };
  const middle = new SectionBuilder(map, 0, 0, 0);
  // The roof: folds that close over you, held up by his spine.
  middle.box(0, 0, 124, 124, 46, 52, 'flesh'); middle.box(0, 0, 5, 84, 42.5, 46, 'bone');
  // One big lump, cut off at the corners.
  middle.box(0, 0, 50, 26, -3, 0, 'flesh');
  middle.box(0, 0, 40, 40, -12, -3, 'flesh');
  for (const s of [-1, 1]) { middle.box(0, s * 17, 40, 8, -3, 0, 'flesh'); middle.box(0, s * 23, 26, 4, -3, 0, 'flesh'); }
  for (let turn = 0; turn < 4; turn++) {
    const b = new SectionBuilder(map, turn, 0, 0);
    // Half a toe it is still working on. Wide enough to stand behind.
    b.box(12, 12, 3.4, 3.4, 0, 4.4, 'toe'); b.box(12, 12, 2.4, 2.4, 4.4, 5, 'nail');
    // A lump outside the ground, up on a gust of something.
    b.box(0, 34, 11, 8, 2, 3.2, 'flesh'); b.box(0, 34, 7, 5, -12, 2, 'flesh'); b.box(0, 37.4, 6, 0.9, 3.2, 5.4, 'bone');
    b.pad([4, 0, 22.5], [2, 3.2, 33]);
    // Ribs, all the way up into the dark.
    for (const x of [-30, -10, 10, 30]) { b.box(x, 47, 4, 4, -14, 12, 'bone'); b.box(x * 0.94, 44, 3.6, 4, 12, 24, 'bone'); b.box(x * 0.84, 39, 3.2, 5, 24, 34, 'bone'); }
    for (const x of [-30, -10, 10, 30]) { b.box(x * 0.74, 33, 2.8, 9, 34, 41, 'bone'); b.box(x * 0.62, 22, 2.4, 15, 41, 45, 'bone'); }
    b.box(0, 56, 124, 12, -20, 46, 'flesh'); b.box(0, 46, 100, 9, 37, 46, 'flesh'); b.box(0, 38, 84, 8, 42, 46, 'flesh');
    for (const [x, z, w, y] of [[16, 27, 4, 39], [-7, 30, 3, 40], [22, 13, 3, 41], [7, 13, 3.4, 40]]) { b.box(x, z, w, w, y, 46, 'flesh'); b.box(x, z, w * 0.5, w * 0.5, y - 3.5, y, 'flesh'); } // what hangs down
    for (const [x, y, z] of [[7, 0, 18], [-7, 0, 18], [0, 3.2, 34], [16, 0, 4]]) b.spot(x, y, z);
    const [sx, sz] = b.point(0, 20);
    map.spawns.push({ x: sx, y: 0, z: sz, yaw: Math.atan2(sx, sz) });
  }
  return map;
}
