// The Demolisher's arena: a lava lake ringed by platforms, narrow ramps and towers.
// One quarter is drawn by hand and repeated on all four sides.
import { SectionBuilder } from './mapgen.js';

export function buildLavaPit() {
  const map = { seed: 'THE LAVA PIT', boss: 'demolisher', lavaLevel: -5, cells: [], solids: [], pads: [], spots: [], spawns: [], berths: [] };
  const themes = ['plates', 'steel', 'plates', 'concrete'];
  for (let turn = 0; turn < 4; turn++) {
    const b = new SectionBuilder(map, turn, 0, 0, themes[turn]);
    // Side platform, with low cover and a raised walkway behind it.
    b.floor(0, 36, 22, 14);
    b.box(0, 36, 15, 9, -8, -3, 'brick');
    b.box(-6, 34, 1.5, 4, 0, 1.3, 'brick');
    b.box(6, 34, 1.5, 4, 0, 1.3, 'brick');
    b.box(0, 47, 14, 5, 5, 6, 'plate');
    b.pad([0, 0, 40.5], [0, 6, 47]);
    // Corner platform with a tower.
    b.box(36, 36, 14, 14, -1, 3, 'steel');
    b.box(36, 36, 9, 9, -8, -1, 'brick');
    b.box(40.5, 40.5, 5, 5, 3, 9, 'brick');
    b.pad([32, 3, 41], [40, 9, 40.5]);
    // Narrow ramps from the side platform up to both corners.
    b.ramp(20, 38, 18, 3.5, 0, 3, '+x', 'plate');
    b.ramp(-20, 38, 18, 3.5, 0, 3, '-x', 'plate');
    b.box(20, 38, 2.5, 2.5, -8, 0, 'steel');
    b.box(-20, 38, 2.5, 2.5, -8, 0, 'steel');
    // Stepping stones in the lake, for quick players.
    b.box(23, 23, 5, 5, -8, 1, 'plate');
    b.box(14, 27, 3.5, 3.5, -8, 0, 'steel');
    b.box(-14, 27, 3.5, 3.5, -8, 0, 'steel');

    for (const [x, y, z] of [[-8, 0, 38], [8, 0, 38], [0, 0, 33], [33, 3, 33], [38, 3, 33], [4, 6, 47]]) b.spot(x, y, z);
    const [sx, sz] = b.point(0, 37);
    map.spawns.push({ x: sx, y: 0, z: sz, yaw: Math.atan2(sx, sz) });
  }
  // Places in the lake where the Demolisher can surface.
  for (let i = 0; i < 6; i++) map.berths.push({ x: Math.cos((i * Math.PI) / 3) * 8, z: Math.sin((i * Math.PI) / 3) * 8 });
  return map;
}
