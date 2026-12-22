// The Landlord's arena: what is left of a street, in a lake of tar. The wide crossing in the middle is where it walks.
import { SectionBuilder } from './mapgen.js';

const ROOFS = [5, 8, 4, 7]; // how high the block in each corner is

export function buildBackyard() {
  const map = { seed: 'THE PREMISES', boss: 'landlord', sea: 'tar', lavaLevel: -5, cells: [{ x: 0, z: 0, y: 0 }], solids: [], pads: [], spots: [], spawns: [] };
  const themes = ['concrete', 'plates', 'steel', 'plates'];
  const middle = new SectionBuilder(map, 0, 0, 0);
  middle.floor(0, 0, 24, 24);
  middle.box(0, 0, 17, 17, -9, -3, 'rock');
  for (let turn = 0; turn < 4; turn++) {
    const b = new SectionBuilder(map, turn, 0, 0, themes[turn]), roof = ROOFS[turn], next = ROOFS[(turn + 1) % 4];
    // The street, with what is left of a few garden walls.
    b.floor(0, 27, 20, 30);
    b.box(0, 28, 14, 22, -9, -3, 'brick');
    b.box(-6.5, 21, 1.2, 5, 0, 1.3, 'low');
    b.box(6.5, 33, 1.2, 5, 0, 1.3, 'low');
    b.box(0, 47, 13, 6, 4, 5, 'plate'); // the gate at the end of it
    b.box(-5, 47, 1.6, 1.6, -9, 4, 'steel'); b.box(5, 47, 1.6, 1.6, -9, 4, 'steel');
    b.pad([0, 0, 39], [0, 5, 47]);
    // A corner block. Low ones have stairs, high ones need a jump pad.
    b.box(29, 29, 15, 15, roof - 4, roof, 'floor', { theme: themes[turn] });
    b.box(29, 29, 11, 11, -9, roof - 4, 'brick');
    b.box(33.5, 33.5, 4, 4, roof, roof + 1.4, 'low');
    if (roof <= 5) b.ramp(15.7, 27, 11.6, 4, 0, roof, '+x', 'plate', -0.8); else b.pad([8, 0, 25], [25.5, roof, 27]);
    if (next <= 5) b.pad([-8, 0, 36], [-26, next, 33]); else b.box(-16, 33, 4, 4, -9, 2.4, 'steel'); // a post to hop across on
    // Two more posts, close in, for quick feet.
    b.box(15.5, 15.5, 4, 4, -9, 1, 'plate');
    for (const [x, y, z] of [[-6, 0, 30], [6, 0, 26], [0, 0, 34], [28, roof, 26], [26, roof, 31], [3, 5, 47]]) b.spot(x, y, z);
    const [sx, sz] = b.point(0, 35);
    map.spawns.push({ x: sx, y: 0, z: sz, yaw: Math.atan2(sx, sz) });
  }
  // The neighbours. Somebody left the lights on.
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + 0.14, r = 78 + (i % 3) * 7, w = 11 + (i % 4) * 2.5, x = Math.cos(a) * r, z = Math.sin(a) * r, tall = 14 + ((i * 7) % 5) * 6;
    middle.box(x, z, w, w, -14, tall - 9, 'wall');
    middle.box(x, z, w * 0.94, w * 0.94, tall - 9, tall, 'wall');
    middle.box(x + (i % 2 ? 2 : -2), z, 2, 2, tall, tall + 5, 'column');
  }
  return map;
}
