// Handcrafted arena sections. The map generator picks, rotates and joins them.
//
// Each section is 30 x 30 metres, centred on 0,0. x is east, z is south, y is up.
// THE ONE RULE: every section must have ground at height 0 in the middle 8 m of all
// four sides, and those four entrances must connect. That is why any section can sit
// next to any other, at any rotation, without making a broken map.
//
// b.floor(x, z, width, depth)                         ground slab with its top at 0
// b.box(x, z, width, depth, bottom, top, colour)      block or platform
// b.ramp(x, z, width, depth, low, high, uphill, colour)   uphill is '+x' '-x' '+z' '-z'
// b.pad([x, y, z], [x, y, z])                         jump pad that throws you to a spot
// b.spot(x, y, z)                                     a place where a target can appear

export const SECTION_SIZE = 30;

const ring = (b) => {
  b.floor(0, 11.5, 30, 7);
  b.floor(0, -11.5, 30, 7);
  b.floor(11.5, 0, 7, 16);
  b.floor(-11.5, 0, 7, 16);
};

export const SECTIONS = [
  {
    name: 'Meadow',
    build(b) {
      b.floor(0, 0, 30, 30);
      b.box(-7, -7, 6, 1.5, 0, 1.3, 'pink');
      b.box(8, 8, 1.5, 6, 0, 1.3, 'pink');
      b.box(-9, 8, 4, 4, 0, 2.5, 'blue');
      b.box(-5.7, 8, 2.6, 4, 0, 1.25, 'yellow');
      b.box(9, -8, 4, 4, 0, 1.25, 'yellow');
      b.spot(0, 0, 0); b.spot(-9, 2.5, 8); b.spot(9, 1.25, -8); b.spot(-7, 0, -10);
    },
  },
  {
    name: 'Tower',
    build(b) {
      b.floor(0, 0, 30, 30);
      b.box(0, 0, 8, 8, 0, 8, 'blue');
      b.ramp(-3, 6, 14, 4, 0, 4, '+x', 'yellow');
      b.box(6, 6, 4, 4, 0, 4, 'pink');
      b.ramp(6, 1, 4, 6, 4, 8, '-z', 'yellow');
      b.box(6, -5, 4, 6, 0, 8, 'pink');
      b.pad([-9, 0, -8], [-1, 8, -1]);
      b.spot(2, 8, 2); b.spot(6, 4, 6); b.spot(-10, 0, 10); b.spot(11, 0, -10);
    },
  },
  {
    name: 'Sky bridge',
    build(b) {
      b.floor(0, 0, 30, 30);
      b.box(-10, -9, 7, 7, 0, 6, 'blue');
      b.box(10, -9, 7, 7, 0, 6, 'pink');
      b.box(0, -9, 13, 3.5, 5.4, 6, 'yellow');
      b.ramp(-10, 1, 5, 13, 0, 6, '-z', 'yellow');
      b.pad([10, 0, 1], [10, 6, -8]);
      b.box(0, 7, 7, 1.5, 0, 1.3, 'pink');
      b.box(10, 9, 3, 3, 0, 1.3, 'blue');
      b.spot(0, 6, -9); b.spot(11, 6, -10); b.spot(0, 0, 10); b.spot(0, 0, -4);
    },
  },
  {
    name: 'Crossroads',
    build(b) {
      b.floor(0, 0, 30, 8);
      b.floor(0, -9.5, 8, 11);
      b.floor(0, 9.5, 8, 11);
      b.box(10, 10, 7, 7, -1.5, 1, 'pink');
      b.box(-10, 10, 7, 7, -2, 0, 'yellow');
      b.box(-10, -10, 7, 7, -1.5, 1, 'pink');
      b.box(10, -10, 7, 7, 2, 4.5, 'blue');
      b.pad([1.5, 0, -10], [10, 4.5, -10]);
      b.box(-2.5, 0, 1.5, 4, 0, 1.3, 'yellow');
      b.spot(10, 1, 10); b.spot(-10, 0, 10); b.spot(-10, 1, -10); b.spot(11, 4.5, -11);
    },
  },
  {
    name: 'Doughnut',
    build(b) {
      ring(b);
      b.box(0, 0, 6, 6, 1.5, 2.5, 'pink');
      b.box(5.5, 0, 2.4, 2.4, 0.5, 1.3, 'yellow');
      b.box(-5.5, 0, 2.4, 2.4, 0.5, 1.3, 'yellow');
      b.pad([0, 0, 11], [0, 2.5, 0]);
      b.pad([0, 0, -11], [0, 2.5, 0]);
      b.box(-10, 10, 4, 1.5, 0, 1.3, 'blue');
      b.box(10, -10, 4, 1.5, 0, 1.3, 'blue');
      b.spot(1.5, 2.5, 1.5); b.spot(11, 0, 9); b.spot(-11, 0, -9);
    },
  },
  {
    name: 'Hot jam pool',
    build(b) {
      ring(b);
      b.jam(0, 0, 16, 16, -1);
      b.box(0, 0, 5, 5, -3, 1.2, 'yellow');
      for (const [x, z] of [[5, 5], [-5, 5], [5, -5], [-5, -5]]) b.box(x, z, 2.6, 2.6, -3, 0, 'blue');
      b.box(11, 9, 1.5, 5, 0, 1.3, 'pink');
      b.box(-11, -9, 1.5, 5, 0, 1.3, 'pink');
      b.spot(0, 1.2, 0); b.spot(11, 0, -9); b.spot(-11, 0, 9);
    },
  },
  {
    name: 'Ski jump',
    build(b) {
      b.floor(0, 0, 30, 30);
      b.box(-11.5, -9, 7, 9, 0, 6, 'blue');
      b.ramp(-1, -9, 14, 7, 0, 6, '-x', 'yellow');
      b.ramp(11, -9, 5, 7, 0, 1.8, '+x', 'pink');
      b.pad([-11, 0, 3], [-11.5, 6, -8]);
      b.box(6, 8, 6, 1.5, 0, 1.3, 'pink');
      b.box(-6, 9, 3, 3, 0, 1.3, 'blue');
      b.spot(-12, 6, -11); b.spot(0, 0, 6); b.spot(10, 0, 10); b.spot(-12, 0, 11);
    },
  },
  {
    name: 'Pyramid',
    build(b) {
      b.floor(0, 0, 30, 30);
      b.box(0, 0, 20, 20, 0, 1.3, 'yellow');
      b.box(0, 0, 14, 14, 1.3, 2.6, 'pink');
      b.box(0, 0, 8, 8, 2.6, 3.9, 'blue');
      b.ramp(0, 9, 4, 10, 0, 3.9, '-z', 'yellow');
      b.ramp(0, -9, 4, 10, 0, 3.9, '+z', 'yellow');
      b.spot(0, 3.9, 0); b.spot(8.5, 1.3, 8.5); b.spot(-8.5, 1.3, -8.5); b.spot(12.5, 0, -12.5);
    },
  },
  {
    name: 'Cloud stairs',
    build(b) {
      b.floor(0, 0, 30, 30);
      const colours = ['yellow', 'pink', 'blue'];
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 4;
        const top = 1.2 * (i + 1);
        b.box(Math.cos(a) * 8.5, Math.sin(a) * 8.5, 5, 5, top - 0.6, top, colours[i % 3]);
      }
      b.box(0, 0, 6, 6, 7.7, 8.4, 'blue');
      b.pad([6, 0, -6], [0, 8.4, 0]);
      b.spot(1.5, 8.4, 1.5); b.spot(-8.5, 6, 0); b.spot(12, 0, 11); b.spot(-11.5, 0, -11.5);
    },
  },
  {
    name: 'Fort',
    build(b) {
      b.floor(0, 0, 30, 30);
      for (const sx of [1, -1]) for (const sz of [1, -1]) {
        b.box(9.5 * sx, 12 * sz, 9, 2.5, 0, 3, 'blue');
        b.box(12.75 * sx, 8 * sz, 2.5, 6, 0, 3, 'blue');
      }
      b.ramp(6, 9.5, 8, 2.5, 0, 3, '+x', 'yellow');
      b.ramp(-6, -9.5, 8, 2.5, 0, 3, '-x', 'yellow');
      b.pad([-7, 0, 6], [-9.5, 3, 12]);
      b.pad([7, 0, -6], [9.5, 3, -12]);
      b.box(0, 0, 5, 5, 0, 1.3, 'pink');
      b.spot(0, 1.3, 0); b.spot(-12.5, 3, 8); b.spot(12.5, 3, -8); b.spot(9, 0, 5);
    },
  },
  {
    name: 'Pad garden',
    build(b) {
      b.floor(0, 0, 30, 30);
      b.box(8, 8, 6, 6, 0, 3, 'yellow');
      b.box(8, -8, 6, 6, 0, 5, 'pink');
      b.box(-8, -8, 6, 6, 0, 7, 'blue');
      b.box(-8, 8, 6, 6, 0, 9, 'pink');
      b.pad([0, 0, 9], [8, 3, 8.5]);
      b.pad([8, 3, 6], [8, 5, -8.5]);
      b.pad([6, 5, -8], [-8.5, 7, -8]);
      b.pad([-8, 7, -6], [-8, 9, 8.5]);
      b.spot(-9, 9, 9); b.spot(9, 5, -9.5); b.spot(-9.5, 7, -9); b.spot(0, 0, 0);
    },
  },
  {
    name: 'Plateaus',
    build(b) {
      b.floor(0, 0, 30, 30);
      b.box(-9.5, -9.5, 11, 11, 0, 3, 'blue');
      b.box(9.5, 9.5, 11, 11, 0, 3, 'pink');
      b.ramp(0, -9.5, 8, 5, 0, 3, '-x', 'yellow');
      b.ramp(0, 9.5, 8, 5, 0, 3, '+x', 'yellow');
      b.box(-11, -7, 1.5, 4, 3, 4.3, 'yellow');
      b.box(11, 7, 1.5, 4, 3, 4.3, 'yellow');
      b.box(9, -8, 4, 4, 0, 1.3, 'blue');
      b.pad([-9, 0, 5], [-8.5, 3, -7]);
      b.spot(-8, 3, -12); b.spot(8, 3, 12); b.spot(9, 1.3, -8); b.spot(-9, 0, 10);
    },
  },
];
