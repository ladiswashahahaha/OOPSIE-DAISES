// The Overseer's arena: a round of stone terraces hanging in a storm, open to the sky, with pillars to hide behind.
import { SectionBuilder } from './mapgen.js';

// bounce: how fast the storm throws you back up, enough to reach the terraces again.
export function buildObservatory() {
  const map = { seed: 'THE OBSERVATORY', boss: 'overseer', sea: 'storm', lavaLevel: -12, bounce: 24.5, cells: [{ x: 0, z: 0, y: 0 }], solids: [], pads: [], spots: [], spawns: [] };
  const themes = ['plates', 'concrete', 'plates', 'steel'];
  const middle = new SectionBuilder(map, 0, 0, 0);
  middle.floor(0, 0, 18, 18);
  middle.box(0, 0, 13, 13, -7, -3, 'rock'); middle.box(0, 0, 7, 7, -11, -7, 'rock');
  for (let turn = 0; turn < 4; turn++) {
    const b = new SectionBuilder(map, turn, 0, 0, themes[turn]), high = turn % 2 ? 6 : 4;
    // A bridge out from the middle to a wide terrace.
    b.box(0, 13, 5, 8, -0.8, 0, 'plate');
    b.floor(0, 25, 34, 16);
    b.box(0, 26, 24, 10, -7, -3, 'rock'); b.box(3, 26, 12, 6, -12, -7, 'rock');
    // Pillars, close enough together to run from one to the next.
    b.box(-9.5, 23, 2.6, 2.6, 0, 11, 'column');
    b.box(9.5, 27, 2.6, 2.6, 0, 9, 'column');
    b.box(0, 30.5, 5, 1.2, 0, 1.2, 'low');
    // The step to the next terrace, and a lookout above it.
    b.box(23.5, 23.5, 13, 13, high - 3, high, 'floor', { theme: themes[turn] });
    b.box(23.5, 23.5, 9, 9, high - 8, high - 3, 'rock');
    b.pad([14, 0, 30], [21, high, 26]);
    b.pad([-13, 0, 21], [-21.5, turn % 2 ? 4 : 6, 21]);
    b.box(26, 26, 2.4, 2.4, high, high + 7, 'column');
    // Out over the edge, for whoever dares.
    b.box(0, 40, 9, 7, 2, 3, 'plate'); b.box(0, 40, 4, 4, -5, 2, 'rock');
    b.pad([0, 0, 28.3], [0, 3, 40]); b.pad([0, 3, 42], [0, 0, 24]);
    for (const [x, y, z] of [[-13, 0, 28], [5, 0, 23], [13, 0, 22], [22, high, 24], [0, 3, 39.5]]) b.spot(x, y, z);
    const [sx, sz] = b.point(2, 27.5);
    map.spawns.push({ x: sx, y: 0, z: sz, yaw: Math.atan2(sx, sz) });
  }
  // Broken arches, hanging in the storm all around.
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2, r = 72 + (i % 3) * 9, x = Math.cos(a) * r, z = Math.sin(a) * r, y = -6 + ((i * 5) % 7) * 3, w = 7 + (i % 3) * 2;
    middle.box(x, z, w, w, y - 5, y, 'rock'); middle.box(x, z, w * 0.55, w * 0.55, y - 10, y - 5, 'rock');
    middle.box(x, z, 3, 3, y, y + 9 + (i % 4) * 3, i % 3 ? 'column' : 'turret');
  }
  return map;
}
