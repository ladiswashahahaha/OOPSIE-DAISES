// The Reaper's arena: a small graveyard on a rock in the night, with four crypts and a very long queue.
import { SectionBuilder } from './mapgen.js';

export const HALF = 31; // of the ground

export function buildGraveyard() {
  const map = { seed: 'THE WAITING LIST', boss: 'reaper', sea: 'mist', lavaLevel: -13, bounce: 26, cells: [{ x: 0, z: 0, y: 0 }], solids: [], pads: [], spots: [], spawns: [], graves: [], trees: [] };
  const themes = ['concrete', 'ruin', 'concrete', 'plates'];
  const middle = new SectionBuilder(map, 0, 0, 0);
  middle.floor(0, 0, 14, 14);
  middle.box(0, 0, 46, 46, -8, -3, 'rock'); middle.box(0, 0, 32, 32, -12, -8, 'rock'); middle.box(0, 0, 18, 18, -18, -12, 'rock');
  for (let turn = 0; turn < 4; turn++) {
    const b = new SectionBuilder(map, turn, 0, 0, themes[turn]);
    // The ground, one quarter at a time.
    b.box(12, 19, 38, 24, -3, 0, 'floor', { theme: themes[turn] });
    b.box(HALF - 1.2, HALF - 1.2, 2.4, 2.4, 0, 9, 'column');
    // Pillars, wide enough to stand behind.
    b.box(11, 11, 2.8, 2.8, 0, 12, 'column');
    // Two rows of graves, facing each other.
    for (const [x, z, tall] of [[-10, 16, 1.5], [-6, 16, 1.2], [-2, 16, 1.6], [-10, 24, 1.2], [-6, 24, 1.7], [-2, 24, 1.3]]) {
      b.box(x, z, 1.8, 0.6, 0, tall, 'low');
      b.box(x, z + 1.9, 1.7, 2.8, 0, 0.25, 'plate');
      const [gx, gz] = b.point(x, z + 2.1), [cx, cz] = b.point(x + 1.25, z + 0.2); map.graves.push({ x: gx, z: gz, candle: { x: cx, z: cz } }); // who lies there is in haunts.js
    }
    // A crypt. The roof has the best view, and he knows it.
    b.box(21, 22, 11, 9, 0, 5, 'brick'); b.box(21, 22, 13, 11, 5, 5.8, 'plate');
    for (const z of [17.4, 26.6]) for (const x of [15.6, 26.4]) b.box(x, z, 1, 1, 0, 5, 'column');
    b.box(23, 25.6, 5, 0.8, 5.8, 7.4, 'low');
    b.pad([11, 0, 27], [18, 5.8, 23.5]);
    // Out past the gate.
    b.box(0, 38.5, 12, 9, -1.8, -1, 'plate'); b.box(0, 38, 7, 6, -6, -1.8, 'rock');
    b.box(-6.4, 30, 1.4, 1.4, 0, 6, 'steel'); b.box(6.4, 30, 1.4, 1.4, 0, 6, 'steel');
    b.box(0, 42.6, 12, 0.8, -1, 0.2, 'low');
    for (const [x, y, z] of [[5, 0, 26], [-13, 0, 26], [4, 0, 14], [20, 5.8, 21], [0, -1, 38]]) b.spot(x, y, z);
    for (const [x, z] of [[-14.5, 20], [15, 29], [-4, 29.4]]) { const [tx, tz] = b.point(x, z); map.trees.push({ x: tx, z: tz }); }
    const [sx, sz] = b.point(4, 27);
    map.spawns.push({ x: sx, y: 0, z: sz, yaw: Math.atan2(sx, sz) });
  }
  // Everybody who came before you, on rocks of their own.
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + 0.13, r = 72 + (i % 3) * 11, w = 7 + (i % 4) * 2, x = Math.cos(a) * r, z = Math.sin(a) * r, y = -8 + ((i * 7) % 6) * 4;
    middle.box(x, z, w, w, y - 4, y, 'rock'); middle.box(x, z, w * 0.5, w * 0.5, y - 9, y - 4, 'rock');
    if (i % 2) middle.box(x, z, 4.5, 1.6, y, y + 7 + (i % 3) * 2, 'wall'); else { middle.box(x, z, 1.4, 1.4, y, y + 10, 'column'); middle.box(x, z, 5, 1.4, y + 6, y + 7.4, 'column'); }
  }
  return map;
}
