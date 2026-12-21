// Handcrafted arena pieces. The map generator picks some and joins them into an arena.
//
// An arena is a 3 x 3 grid: a centrepiece, four sides and up to four corners. Opposite
// pieces are always the same, turned half way round, so both halves of a map are equal.
//
// Each piece is a floating island of about 35 x 35 metres, centred on 0,0. x is east, z is
// south, y is up from the island's own ground: the generator hangs islands at different
// heights. Everything is drawn as if the piece sits at the south (sides) or south-east (corners) of the arena:
//   centres join a neighbour on all four edges
//   sides   join the centre at z -17.5 and corners at x -17.5 and x +17.5
//   corners join sides at x -17.5 and z -17.5
// THE ONE RULE: the middle 15 m of every joining edge is ground at height 0, and all of
// them connect. Sides also need clear ground at 0,-10 and corners at -12.5,-12.5, where players
// start. Floors look best on a 2.5 m grid, the size of a floor tile.
//
// b.floor(x, z, width, depth)                         ground slab with its top at 0
// b.box(x, z, width, depth, bottom, top, material)    block or platform
// b.ramp(x, z, width, depth, low, high, uphill, material, bottom)   uphill is '+x' '-x' '+z' '-z'
// b.pad([x, y, z], [x, y, z])                         jump pad that throws you to a spot
// b.spot(x, y, z)                                     a place where an enemy can appear
// b.fall(x, z, width, facing)                         lava pouring off an edge, facing 'x' or 'z'
// b.lamp(x, z, y)  b.cargo(x, z, y)                   light pylon, stack of crates and a barrel
//
// Materials: wall (buildings), slab (decks and roofs), column, spire (the landmark: only centres
// have one, and it alone glows), turret (smaller towers), low (cover),
// stairs (a ramp drawn as steps), ramp (smooth, good for sliding).

export const SECTION_SIZE = 35;
export const GAP = 10; // between two islands, crossed by a connector

const BOTH = [1, -1];
const CORNERS = [[1, 1], [-1, 1], [-1, -1], [1, -1]];

export const CENTRES = [
  {
    name: 'Ziggurat',
    build(b) {
      b.floor(0, 0, 35, 25); b.floor(0, 15, 25, 5); b.floor(0, -15, 25, 5);
      b.box(0, 0, 20, 20, 0, 2.5, 'wall');
      b.box(0, 0, 12.5, 12.5, 2.5, 5, 'wall');
      b.ramp(0, 12.5, 7.5, 5, 0, 2.5, '-z', 'stairs'); b.ramp(0, -12.5, 7.5, 5, 0, 2.5, '+z', 'stairs');
      b.ramp(12.5, 0, 5, 7.5, 0, 2.5, '-x', 'stairs'); b.ramp(-12.5, 0, 5, 7.5, 0, 2.5, '+x', 'stairs');
      b.ramp(8.125, 0, 3.75, 5, 2.5, 5, '-x', 'stairs', 2.5); b.ramp(-8.125, 0, 3.75, 5, 2.5, 5, '+x', 'stairs', 2.5);
      for (const [x, z] of CORNERS) {
        b.box(5 * x, 5 * z, 1.5, 1.5, 5, 12, 'column');
        b.lamp(8.75 * x, 8.75 * z, 2.5);
      }
      b.box(0, 0, 13, 13, 12, 13.5, 'slab');
      b.box(0, 0, 4, 4, 13.5, 36, 'spire');
      for (const s of BOTH) {
        b.pad([14 * s, 0, 11 * s], [4.6 * s, 13.5, 4.6 * s]);
        b.spot(5 * s, 13.5, -5 * s); b.spot(8 * s, 2.5, -6 * s); b.spot(11 * s, 0, -11 * s);
      }
      b.spot(0, 5, 0);
    },
  },
  {
    name: 'Crucible',
    build(b) {
      for (const s of BOTH) { b.floor(0, 13.75 * s, 35, 7.5); b.floor(13.75 * s, 0, 7.5, 20); }
      b.lava(0, 0, 20, 20, -1.5);
      b.box(0, 0, 10, 10, -3, 2.5, 'wall');
      b.ramp(0, 7.5, 5, 5, 0, 2.5, '-z', 'stairs', -3); b.ramp(0, -7.5, 5, 5, 0, 2.5, '+z', 'stairs', -3);
      for (const s of BOTH) {
        b.box(7.5 * s, 0, 3, 3, -3, 1.2, 'column');
        // The gantry: a walkway round the pool, with arms to the hanging core.
        b.box(0, 12 * s, 28, 4, 8, 9, 'slab'); b.box(12 * s, 0, 4, 20, 8, 9, 'slab');
        b.box(6.5 * s, 0, 7, 3, 8, 9, 'slab');
        b.box(0, 13.5 * s, 25, 1.2, 16.5, 17.7, 'slab'); b.box(13.5 * s, 0, 1.2, 25.8, 16.5, 17.7, 'slab');
        b.box(8, 0, 9.8, 1.2, 16.5, 17.7, 'slab'); b.box(-8, 0, 9.8, 1.2, 16.5, 17.7, 'slab');
        b.pad([16, 0, 8 * s], [12, 9, 5 * s]); b.pad([-16, 0, 8 * s], [-12, 9, 5 * s]);
        b.spot(12 * s, 9, 0); b.spot(3 * s, 9, 12 * s); b.spot(11.5 * s, 0, -15.5 * s);
      }
      for (const [x, z] of CORNERS) b.box(13.5 * x, 13.5 * z, 2, 2, 0, 18.5, 'column');
      b.box(0, 0, 6, 6, 7, 33, 'spire');
      b.spot(3.5, 2.5, -3.5); b.spot(-3.5, 2.5, 3.5);
    },
  },
  {
    name: 'Spire',
    build(b) {
      for (const s of BOTH) { b.floor(0, 15 * s, 35, 5); b.floor(15 * s, 0, 5, 25); }
      b.box(0, 0, 25, 25, -7, -4, 'floor');
      b.ramp(0, 10, 7.5, 5, -4, 0, '+z', 'stairs', -4); b.ramp(0, -10, 7.5, 5, -4, 0, '-z', 'stairs', -4);
      b.box(0, 0, 6, 6, -4, 38, 'spire');
      for (let i = 0; i < 8; i++) { // ledges winding up around the spire
        const a = ((i - 1) * Math.PI) / 4, top = -2.8 + 1.2 * i;
        b.box(Math.round(Math.cos(a)) * 5.25, Math.round(Math.sin(a)) * 5.25, 4.5, 4.5, top - 0.7, top, 'slab');
      }
      for (const s of BOTH) {
        b.pad([10.3 * s, -4, 5 * s], [15 * s, 0, 5 * s]);
        b.lamp(16 * s, 16 * s); b.lamp(-16 * s, 16 * s);
        b.spot(9.5 * s, -4, -9 * s); b.spot(9.5 * s, -4, 9 * s); b.spot(15 * s, 0, 11 * s);
      }
      b.pad([-10.5, -4, 6.5], [-5.5, 3.2, 0.6]);
      b.spot(0, 5.6, -5);
    },
  },
  {
    name: 'Cathedral',
    build(b) {
      b.floor(0, 0, 35, 35);
      for (const [x, z] of CORNERS) {
        b.box(12.5 * x, 12.5 * z, 10, 10, 0, 4, 'wall');
        b.box(6.5 * x, 6.5 * z, 2.5, 2.5, 0, 15, 'column');
        b.spot(12 * x, 4, 14 * z);
      }
      for (const s of BOTH) {
        b.ramp(10 * s, 4.75 * s, 5, 5.5, 0, 4, s > 0 ? '+z' : '-z', 'stairs');
        b.box(15.5 * s, 0, 3, 15, 3, 4, 'slab');
        b.box(0, 6.5 * s, 10.5, 2.5, 13, 15, 'slab'); b.box(6.5 * s, 0, 2.5, 10.5, 13, 15, 'slab');
        b.pad([13 * s, 4, -10 * s], [5.5 * s, 16.5, -5.5 * s]);
        b.spot(5 * s, 16.5, 5 * s);
      }
      b.box(0, 0, 16, 16, 15, 16.5, 'slab');
      b.box(0, 0, 5, 5, 16.5, 40, 'spire');
      b.box(0, 0, 5, 5, 0, 1.2, 'low');
      b.spot(0, 1.2, 0); b.spot(0, 0, 13); b.spot(0, 0, -13);
    },
  },
  {
    name: 'Keep',
    build(b) {
      b.floor(0, 0, 35, 35);
      b.box(0, 0, 15, 15, 4, 5, 'slab');
      for (const [x, z] of CORNERS) {
        b.box(6 * x, 6 * z, 2, 2, 0, 4, 'column');
        b.box(14 * x, 14 * z, 5, 5, 0, 9, 'wall');
        b.pad([14 * x, 0, 7 * z], [14 * x, 9, 13 * z]);
        b.spot(14 * x, 9, 14.5 * z);
      }
      for (const s of BOTH) {
        b.ramp(-1.25 * s, 9.5 * s, 12.5, 4, 0, 5, s > 0 ? '+x' : '-x', 'stairs');
        b.box(7.25 * s, 9.5 * s, 4.5, 4, 0, 5, 'wall');
        b.lamp(6 * s, -6 * s, 5);
        b.spot(5 * s, 5, 2 * s); b.spot(9.5 * s, 0, -3 * s);
      }
      b.box(0, 0, 3.5, 3.5, 5, 33, 'spire');
      b.box(0, 0, 3.5, 3.5, 0, 4, 'column');
    },
  },
];

export const SIDES = [
  {
    name: 'Battlement',
    build(b) {
      b.floor(0, -1.25, 35, 32.5);
      b.box(0, 11.25, 30, 7.5, 0, 6, 'wall');
      b.box(0, 5.5, 10, 4, 0, 6, 'wall');
      b.box(0, 12.5, 10, 5, 6, 12, 'wall');
      b.box(0, 13.5, 3, 3, 12, 19, 'turret');
      for (const s of BOTH) {
        b.ramp(10 * s, 5.5, 10, 4, 0, 6, s > 0 ? '-x' : '+x', 'stairs');
        for (const x of [7.5, 10.5, 13.5]) b.box(x * s, 14.5, 1.6, 1, 6, 7.2, 'low');
        b.pad([11.5 * s, 6, 10.5], [3.4 * s, 12, 12]);
        b.box(9 * s, -7, 5, 1.25, 0, 1.3, 'low');
        b.lamp(6.2 * s, 2.6);
        b.spot(8 * s, 6, 11); b.spot(12 * s, 0, -10);
      }
      b.spot(0, 6, 7); b.spot(0, 0, -4);
    },
  },
  {
    name: 'Lava river',
    build(b) {
      b.floor(0, -5, 35, 25);
      b.lava(0, 11.25, 35, 7.5, -1.5);
      b.fall(17.5, 11.25, 7.5, '+x'); b.fall(-17.5, 11.25, 7.5, '-x');
      b.box(0, 20, 27.5, 10, -3, 3, 'floor');
      b.box(0, 11.25, 4, 4, -3, 1.3, 'column');
      for (const s of BOTH) {
        b.ramp(8.75 * s, 11.25, 5, 7.5, 0, 3, '+z', 'stairs', -3);
        for (const z of [17, 23]) b.box(4 * s, z, 1.5, 1.5, 3, 9, 'column');
        b.pad([11.5 * s, 3, 20.5], [3.7 * s, 10.5, 20.5]);
        b.cargo(12.5 * s, -12);
        b.lamp(12.5 * s, 16.5, 3);
        b.box(6 * s, -4, 5, 1.25, 0, 1.3, 'low');
        b.spot(9 * s, 3, 23.5); b.spot(9 * s, 0, -8); b.spot(9 * s, 0, 4);
      }
      b.box(0, 20, 11, 9, 9, 10.5, 'slab');
      b.box(0, 20, 3.5, 3.5, 10.5, 19, 'turret');
      b.spot(0, 3, 20); b.spot(4, 10.5, 17);
    },
  },
  {
    name: 'Twin towers',
    build(b) {
      b.floor(0, 2.5, 35, 40);
      for (const s of BOTH) {
        b.box(11.25 * s, 17.5, 10, 10, 0, 8, 'wall');
        b.box(11.25 * s, 10, 10, 5, 0, 4, 'wall');
        b.ramp(11.25 * s, 3.75, 5, 7.5, 0, 4, '+z', 'stairs');
        b.box(13.5 * s, 19.5, 4, 4, 8, 18, 'turret');
        b.pad([8.2 * s, 4, 10], [9 * s, 8, 16]);
        b.lamp(4.5 * s, 12);
        b.spot(8.5 * s, 8, 20); b.spot(14 * s, 4, 10); b.spot(12 * s, 0, -11);
      }
      b.box(0, 17.5, 12.5, 4, 7, 8, 'slab');
      b.box(0, -4, 6, 1.25, 0, 1.3, 'low');
      b.cargo(0, 20);
      b.spot(0, 8, 17.5); b.spot(0, 0, 5);
    },
  },
  {
    name: 'Terraces',
    build(b) {
      b.floor(0, -3.75, 35, 27.5);
      b.box(0, 8.75, 25, 17.5, -3, 2, 'wall');
      b.box(0, 12.5, 25, 10, 2, 4, 'wall');
      b.box(0, 15, 25, 5, 4, 6.5, 'wall');
      b.ramp(0, -2.5, 10, 5, 0, 2, '+z', 'stairs');
      b.ramp(0, 5.5, 10, 4, 2, 4, '+z', 'stairs', 2);
      b.ramp(0, 10.5, 10, 4, 4, 6.5, '+z', 'stairs', 4);
      b.box(0, 16, 23, 2, 12, 13.5, 'slab');
      for (const s of BOTH) {
        for (const x of [4, 10]) b.box(x * s, 16, 1.25, 1.25, 6.5, 12, 'column');
        b.lamp(6.2 * s, -3.2); b.lamp(11 * s, 3, 2);
        b.box(11 * s, -8, 1.25, 5, 0, 1.3, 'low');
        b.pad([15 * s, 0, 8], [10.5 * s, 4, 9.5]);
        b.spot(8 * s, 2, 5); b.spot(8 * s, 4, 10); b.spot(7 * s, 6.5, 15); b.spot(7 * s, 0, -12);
      }
    },
  },
  {
    name: 'Chasm',
    split: true, // cracked right through
    build(b) {
      b.floor(0, -11.25, 35, 12.5);
      for (const s of BOTH) {
        b.floor(10.625 * s, 1.25, 13.75, 12.5);
        b.box(11.25 * s, 13.75, 10, 7.5, -3, 1.2, 'wall');
        b.box(6 * s, -3, 2, 2, 0, s > 0 ? 12 : 8, 'column');
        b.box(12.5 * s, 5, 2, 2, 0, s > 0 ? 6 : 11, 'column');
        b.pad([9.5 * s, 0, 5.8], [1.9 * s, 7, 13]);
        b.spot(10 * s, 1.2, 14); b.spot(10 * s, 0, 0);
      }
      b.box(6, 0.5, 2.5, 9, 12, 13.5, 'slab');
      b.box(6, 4, 2, 2, 0, 12, 'column');
      b.box(0, 1.25, 4, 4, -3, 0.6, 'column');
      b.box(0, 14.5, 6, 6, -3, 7, 'wall');
      b.box(0, 15.8, 2.6, 2.6, 7, 16, 'turret');
      b.cargo(13, -13); b.lamp(-13, -13);
      b.spot(0, 0, -11);
    },
  },
  {
    name: 'Great hall',
    build(b) {
      b.floor(0, -1.25, 35, 32.5);
      b.box(0, 5, 25, 15, 9, 10.5, 'slab');
      b.box(0, 12, 25, 6, 3.7, 4.5, 'slab');
      for (const s of BOTH) {
        b.box(11.5 * s, -1.5, 2, 2, 0, 9, 'column'); b.box(11.5 * s, 11.5, 2, 2, 0, 9, 'column');
        b.box(3.5 * s, 14, 1.6, 1.6, 0, 3.7, 'column');
        b.ramp(7 * s, 6, 4, 6, 0, 4.5, '+z', 'stairs');
        b.box(7.5 * s, 9, 4, 4, 10.5, 18, 'turret');
        b.pad([15.7 * s, 0, -4], [10.5 * s, 10.5, 0.5]);
        b.cargo(14.5 * s, 11);
        b.box(6 * s, -8, 4, 1.25, 0, 1.3, 'low');
        b.spot(3 * s, 10.5, 2); b.spot(9.5 * s, 4.5, 13); b.spot(12 * s, 0, -12);
      }
      b.lamp(0, 7);
      b.spot(0, 0, 0);
    },
  },
];

export const CORNER_PIECES = [
  {
    name: 'Bastion',
    build(b) {
      b.floor(0, 0, 35, 35);
      b.box(6.25, 6.25, 22.5, 22.5, 0, 5, 'wall');
      b.ramp(0, -8.75, 7.5, 7.5, 0, 5, '+z', 'stairs'); b.ramp(-8.75, 0, 7.5, 7.5, 0, 5, '+x', 'stairs');
      b.box(12.5, 12.5, 10, 10, 5, 13, 'wall');
      b.box(14.5, 14.5, 4, 4, 13, 19, 'turret');
      b.pad([-1.5, 5, 12], [9.5, 13, 11]); b.pad([12, 5, -1.5], [11, 13, 9.5]);
      b.box(9.5, -4.4, 5, 1.2, 5, 6.2, 'low'); b.box(-4.4, 9.5, 1.2, 5, 5, 6.2, 'low');
      b.lamp(5.2, -11); b.lamp(-11, 5.2); b.lamp(4.5, 4.5, 5);
      b.cargo(12, -12); b.cargo(-12, 12);
      b.spot(3, 5, 0); b.spot(0, 5, 16); b.spot(16, 5, 2); b.spot(9, 13, 15); b.spot(-10, 0, -10);
    },
  },
  {
    name: 'Cauldron',
    build(b) {
      b.floor(0, -10, 35, 15); b.floor(-10, 7.5, 15, 20);
      b.lava(5, 5, 15, 15, -1.5);
      b.box(15, 7.5, 5, 20, -3, 3, 'floor'); b.box(5, 15, 15, 5, -3, 3, 'floor');
      b.ramp(15, -5, 5, 5, 0, 3, '+z', 'stairs'); b.ramp(-5, 15, 5, 5, 0, 3, '+x', 'stairs');
      b.box(5, 5, 6, 6, -3, 6, 'wall');
      b.box(15, 15, 4, 4, 3, 17, 'turret');
      b.pad([-5.5, 0, -5.5], [3.5, 6, 3.5]); b.pad([15, 3, 7], [7, 6, 5]);
      b.lamp(-3.5, 1.5); b.lamp(1.5, -3.5);
      b.cargo(8, -13); b.cargo(-13, 8);
      b.spot(5, 6, 6); b.spot(15, 3, 3); b.spot(3, 3, 15); b.spot(-10, 0, -4); b.spot(4, 0, -9);
    },
  },
  {
    name: 'Winding tower',
    build(b) {
      b.floor(-1.25, -1.25, 32.5, 32.5);
      b.box(5, 5, 10, 10, 0, 12, 'wall');
      b.ramp(5, -2, 10, 4, 0, 4, '+x', 'stairs'); b.box(12, -2, 4, 4, 0, 4, 'wall');
      b.ramp(12, 5, 4, 10, 4, 8, '+z', 'stairs'); b.box(12, 12, 4, 4, 0, 8, 'wall');
      b.ramp(7, 12, 6, 4, 8, 12, '-x', 'stairs'); b.box(2, 12, 4, 4, 0, 12, 'wall');
      b.box(6, 6, 3.5, 3.5, 12, 18, 'turret');
      b.pad([-9, 0, 9], [2, 12, 2.5]);
      b.box(-8, -4, 1.25, 5, 0, 1.3, 'low'); b.box(-2, -10, 5, 1.25, 0, 1.3, 'low');
      b.lamp(-3, -5.5); b.cargo(10, -12); b.cargo(-13, 13);
      b.spot(2, 12, 7); b.spot(12, 4, -2); b.spot(12, 8, 12); b.spot(-10, 0, 0); b.spot(3, 0, -10);
    },
  },
  {
    name: 'Cloister',
    build(b) {
      b.floor(0, 0, 35, 35);
      b.box(13.75, 6.25, 7.5, 22.5, 0, 4, 'wall'); b.box(2.5, 13.75, 15, 7.5, 0, 4, 'wall');
      b.ramp(13.75, -8.75, 7.5, 7.5, 0, 4, '+z', 'stairs'); b.ramp(-8.75, 13.75, 7.5, 7.5, 0, 4, '+x', 'stairs');
      for (const v of [-3.5, 2, 7.5]) { b.box(11, v, 1.25, 1.25, 4, 9, 'column'); b.box(v, 11, 1.25, 1.25, 4, 9, 'column'); }
      b.box(11, 2.75, 2, 14.5, 9, 10.2, 'slab'); b.box(2, 11, 13, 2, 9, 10.2, 'slab');
      b.box(14.5, 14.5, 6, 6, 4, 13, 'wall');
      b.box(0, 0, 7.5, 7.5, 0, 1.2, 'low'); b.box(0, 0, 2.5, 2.5, 1.2, 15, 'turret');
      b.pad([4.75, 0, 7.8], [4.75, 4, 14.5]); b.pad([7.8, 0, 4.75], [14.5, 4, 4.75]);
      b.pad([15.5, 4, 6.5], [14, 13, 13.5]);
      b.lamp(-8, -8); b.cargo(8, -13);
      b.spot(14.5, 4, -3); b.spot(-3, 4, 15); b.spot(16, 13, 16); b.spot(-10, 0, 3); b.spot(3, 0, -10); b.spot(-6, 0, 8);
    },
  },
  {
    name: 'Broken isles',
    split: true,
    build(b) {
      b.floor(-5, -5, 25, 25);
      b.box(15, -3.75, 10, 20, -3, 2, 'floor'); b.box(-3.75, 15, 20, 10, -3, 2, 'floor');
      b.box(15, 15, 10, 10, -3, 4, 'floor');
      b.box(16.5, 16.5, 5, 5, 4, 12, 'wall'); b.box(17.3, 17.3, 2.4, 2.4, 12, 21, 'turret');
      b.pad([4.5, 0, -7], [13.5, 2, -7]); b.pad([-7, 0, 4.5], [-7, 2, 13.5]);
      b.pad([18, 2, 1.5], [18, 4, 11.8]); b.pad([1.5, 2, 18], [11.8, 4, 18]);
      b.pad([11.5, 4, 11.5], [15.2, 12, 15.2]);
      b.box(3, 3, 2.5, 2.5, 0, 9, 'column');
      b.lamp(11.5, -11, 2); b.lamp(-11, 11.5, 2);
      b.box(-8, -3, 1.25, 5, 0, 1.3, 'low'); b.box(-3, -8, 5, 1.25, 0, 1.3, 'low');
      b.spot(15.5, 2, -9); b.spot(-9, 2, 15.5); b.spot(11.5, 4, 14); b.spot(-3, 0, -3); b.spot(-12, 0, 0);
    },
  },
];

// What crosses the gap between two islands. You cross it along z. `rise` is how much higher
// the far (+z) island is; the ground here is that of the lower one.
const span = (b, x, width, rise, kind = 'ramp') => {
  if (rise) b.ramp(x, 0, width, GAP, 0, Math.abs(rise), rise > 0 ? '+z' : '-z', kind, -2.5);
  else b.box(x, 0, width, GAP, -2.5, 0, 'floor');
};
export const CONNECTORS = [
  {
    name: 'Grand stairs',
    build(b, rise) {
      span(b, 0, 10, rise, 'stairs'); span(b, 7.5, 5, rise); span(b, -7.5, 5, rise); // smooth sides to slide down
    },
  },
  {
    name: 'Causeway',
    build(b, rise) {
      span(b, 0, 10, rise);
      const middle = Math.abs(rise) / 2;
      for (const s of BOTH) { b.box(5.75 * s, 0, 1.5, 3, middle - 5, middle + 0.4, 'column'); b.lamp(5.75 * s, 0, middle + 0.4); }
    },
  },
  { name: 'Twin bridges', build(b, rise) { span(b, 5, 5, rise); span(b, -5, 5, rise, 'stairs'); } },
  {
    name: 'Gate',
    build(b, rise) {
      span(b, 0, 10, rise, 'stairs');
      const up = Math.abs(rise);
      for (const s of BOTH) {
        b.box(6.25 * s, 0, 2.5, 3, up / 2 - 6, up + 7, 'column');
        b.box(4.3 * s, 0, 1.4, 2, up + 5.6, up + 7, 'slab');
      }
      b.box(0, 0, 17, 3.6, up + 7, up + 9, 'slab');
    },
  },
];
