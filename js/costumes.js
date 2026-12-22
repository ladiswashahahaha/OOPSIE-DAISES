// What the hats and scarves in js/cosmetics.js look like. Made with sculpt.js, so they match everything else.
// A hat sits at 0,0,0 on top of the head, y up and +z forward, about 0.3 wide; the daisy's petals stick out from under it like hair.
import { Sculpt, SECTION } from './sculpt.js';

const GOLD = '#f0b020', DARK = '#17131d', LEAF = '#5fae2e', DEEP = '#2f6b24', PINK = '#ff5fa8', BONE = '#e9d9a8', CREAM = '#f4efe4';
const round = SECTION.round, plain = (tint, how) => ({ cell: 'plain', tint, section: round, ...how }), cloth = (tint, how) => ({ cell: 'cloth', tint, section: round, ...how }), lit = (tint, glow = 1.2) => plain(tint, { glow });
const smooth = Array.from({ length: 12 }, (_, i) => [Math.sin((i / 12) * Math.PI * 2), Math.cos((i / 12) * Math.PI * 2)]); // rounder than round
const ring = (count, make) => { for (let i = 0; i < count; i++) make((i / count) * Math.PI * 2, i); };
const LEAFSHAPE = (w, l) => [[-w * 0.15, 0], [w * 0.15, 0], [w * 0.5, l * 0.35], [w * 0.38, l * 0.72], [0, l], [-w * 0.38, l * 0.72], [-w * 0.5, l * 0.35]];
const daisy = (s, at, size, turn = [0, 0, 0], tint = CREAM) => {
  ring(7, (a) => s.slab(LEAFSHAPE(0.045 * size, 0.075 * size), 0.012, { cell: 'bone', tint, at, turn: [turn[0], turn[1], turn[2] - a] }));
  const [x, y, z] = at, out = 0.018 * size;
  s.limb([x, y, z], [x + Math.sin(turn[1]) * out, y - Math.sin(turn[0]) * out, z + Math.cos(turn[1]) * Math.cos(turn[0]) * out], [[0, 0.05 * size, 0.05 * size], [1, 0.035 * size, 0.035 * size]], lit(GOLD, 0.4));
};

// spin: how fast the part made after s.spin() turns, in radians per second.
const HATS = {
  none: { draw() {} },
  pot: { draw(s) {
    const clay = { cell: 'scorched', tint: '#c8643a', section: smooth };
    s.loft([[-0.02, 0.36, 0.36], [0.045, 0.37, 0.37]], clay);
    s.loft([[0.045, 0.32, 0.32], [0.23, 0.23, 0.23]], { ...clay, tint: '#b5552e' });
    s.loft([[0.225, 0.07, 0.07], [0.235, 0.07, 0.07]], plain(DARK)); // the hole in the bottom, which is the top now
    s.limb([0, 0.22, 0], [0.02, 0.34, 0], [[0, 0.02, 0.02], [1, 0.016, 0.016]], { cell: 'sinew', tint: DEEP });
    for (const side of [1, -1]) s.slab(LEAFSHAPE(0.07, 0.12), 0.015, { cell: 'cloth', tint: LEAF, at: [0.02, 0.32, 0], turn: [0.1, 0, -0.95 * side], peak: 0.01 });
  } },
  straw: { draw(s) {
    const straw = { cell: 'ribbed', tint: '#e8c46a', section: smooth };
    s.loft([[-0.005, 0.66, 0.66], [0.015, 0.62, 0.62], [0.03, 0.32, 0.32]], straw);
    s.loft([[0.02, 0.31, 0.31], [0.11, 0.29, 0.29], [0.165, 0.2, 0.2]], straw);
    s.loft([[0.03, 0.325, 0.325], [0.07, 0.315, 0.315]], cloth('#4a86d8', { section: smooth }));
    daisy(s, [0.1, 0.055, 0.135], 1.3, [0, 0.6, 0]);
  } },
  cone: { draw(s) {
    const orange = plain('#ff6a1a', { section: smooth }), white = plain('#fff8ea', { section: smooth, glow: 0.15 }), at = (y) => 0.29 - y * 0.62;
    s.slab([[-0.2, -0.2], [0.2, -0.2], [0.2, 0.2], [-0.2, 0.2]], 0.03, { cell: 'plain', tint: '#e8560c', at: [0, 0.01, 0], turn: [-Math.PI / 2, 0, 0], bevel: 0.05 });
    for (const [a, b, how] of [[0.02, 0.13, orange], [0.13, 0.21, white], [0.21, 0.29, orange], [0.29, 0.34, white], [0.34, 0.4, orange]]) s.loft([[a, at(a), at(a)], [b, at(b), at(b)]], how);
  } },
  party: { draw(s) {
    const at = (y) => 0.27 * (1 - y / 0.42);
    [PINK, '#ffd23f', '#4fd0ff', PINK, '#ffd23f'].forEach((tint, i) => s.loft([[i * 0.075, at(i * 0.075), at(i * 0.075)], [(i + 1) * 0.075, at((i + 1) * 0.075), at((i + 1) * 0.075)]], plain(tint, { section: smooth })));
    ring(8, (a) => s.slab(LEAFSHAPE(0.04, 0.13), 0.012, { cell: 'cloth', tint: '#ffffff', at: [0, 0.37, 0], turn: [0, a, 0], tip: 1.1 }));
    s.loft([[-0.01, 0.29, 0.29], [0.015, 0.29, 0.29]], cloth('#ffffff', { section: smooth }));
  } },
  propeller: { spin: 9, draw(s) {
    ring(6, (a, i) => { // six wedges in three colours
      const wedge = Array.from({ length: 4 }, (_, k) => [Math.sin(a + (k / 3) * (Math.PI / 3)), Math.cos(a + (k / 3) * (Math.PI / 3))]);
      s.loft([[-0.01, 0.33, 0.33], [0.07, 0.31, 0.31], [0.13, 0.22, 0.22], [0.155, 0.08, 0.08]], { cell: 'cloth', tint: ['#e2323c', '#ffc21a', '#3f7bff'][i % 3], section: [[0, 0], ...wedge] });
    });
    s.slab([[-0.13, 0], [0.13, 0], [0.1, 0.12], [0, 0.15], [-0.1, 0.12]], 0.02, { cell: 'cloth', tint: '#3f7bff', at: [0, 0.005, 0.12], turn: [Math.PI / 2 + 0.12, 0, 0], bevel: 0.04 });
    s.limb([0, 0.15, 0], [0, 0.22, 0], [[0, 0.03, 0.03], [1, 0.025, 0.025]], plain('#8f8ba6'));
    s.spin([0, 0.22, 0]);
    for (const side of [1, -1]) s.slab([[0, -0.015], [0.07, -0.045], [0.2, -0.035], [0.2, 0.035], [0.07, 0.045], [0, 0.015]].map(([x, y]) => [x * side, y]), 0.014, { cell: 'plain', tint: '#ffc21a', turn: [-Math.PI / 2 + 0.3 * side, 0, 0] });
    s.limb([0, -0.015, 0], [0, 0.03, 0], [[0, 0.05, 0.05], [1, 0.025, 0.025]], plain('#e2323c'));
  } },
  beehive: { spin: 1.7, draw(s) {
    [[0, 0.34], [0.07, 0.37], [0.14, 0.34], [0.21, 0.27], [0.28, 0.17]].forEach(([y, w], i) => s.loft([[y - 0.01, w * 0.88, w * 0.88], [y + 0.035, w, w], [y + 0.075, w * 0.86, w * 0.86]], { cell: 'ribbed', tint: i % 2 ? '#f0b840' : '#e0a030', section: smooth }));
    s.limb([0, 0.075, 0.155], [0, 0.075, 0.19], [[0, 0.09, 0.09], [1, 0.08, 0.08]], plain(DARK));
    s.spin([0, 0.18, 0]);
    for (const [a, y] of [[0, 0.05], [2.2, -0.04], [4.3, 0.12]]) { // residents
      const x = Math.sin(a) * 0.27, z = Math.cos(a) * 0.27, dx = Math.cos(a) * 0.03, dz = -Math.sin(a) * 0.03;
      s.limb([x - dx, y, z - dz], [x + dx, y, z + dz], [[0, 0.02, 0.02], [0.5, 0.045, 0.045], [1, 0.03, 0.03]], lit('#ffc21a', 0.5));
      s.box([0.012, 0.047, 0.047], { cell: 'plain', tint: DARK, at: [x, y, z], turn: [0, a, 0] });
      s.box([0.05, 0.006, 0.07], { cell: 'plain', tint: '#d8f4ff', glow: 0.4, at: [x, y + 0.028, z], turn: [0, a + Math.PI / 2, 0] });
    }
  } },
  tophat: { draw(s) {
    const felt = cloth('#2c2538', { section: smooth });
    s.loft([[-0.005, 0.46, 0.5], [0.02, 0.45, 0.49]], felt);
    s.loft([[0.02, 0.29, 0.3], [0.2, 0.29, 0.3], [0.33, 0.33, 0.34]], felt);
    s.loft([[0.02, 0.305, 0.315], [0.075, 0.305, 0.315]], plain('#e2323c', { section: smooth }));
    daisy(s, [0.1, 0.06, 0.13], 1.2, [0, 0.65, 0]);
  } },
  horns: { draw(s) {
    s.both(() => {
      s.limb([0.09, -0.04, 0], [0.24, 0.04, 0.01], [[0, 0.12, 0.12], [1, 0.1, 0.1]], { cell: 'scorched', tint: '#4a3a40' });
      s.limb([0.23, 0.03, 0.01], [0.33, 0.2, 0.05], [[0, 0.105, 0.105], [1, 0.07, 0.07]], { cell: 'scorched', tint: '#5a444a' });
      s.limb([0.325, 0.185, 0.045], [0.28, 0.4, 0.14], [[0, 0.075, 0.075], [0.5, 0.05, 0.05], [1, 0.008, 0.008]], { ...lit('#ff7a2a', 1), section: SECTION.keel });
      s.limb([0.2, 0.02, 0.01], [0.225, 0.035, 0.01], [[0, 0.115, 0.115], [1, 0.115, 0.115]], lit('#ff7a2a', 1.4));
    });
    s.loft([[-0.04, 0.27, 0.25], [0.03, 0.22, 0.2], [0.05, 0.1, 0.1]], { cell: 'scorched', tint: '#4a3a40' });
  } },
  teeth: { draw(s) {
    s.loft([[-0.03, 0.37, 0.37], [0.05, 0.39, 0.39], [0.09, 0.33, 0.33]], { cell: 'sinew', tint: '#7a4a9a', section: smooth });
    s.loft([[0.08, 0.27, 0.27], [0.095, 0.27, 0.27]], lit('#9dff3a', 0.9));
    ring(9, (a) => s.limb([Math.sin(a) * 0.165, 0.06, Math.cos(a) * 0.165], [Math.sin(a) * 0.1, 0.27, Math.cos(a) * 0.1], [[0, 0.075, 0.06], [0.5, 0.05, 0.04], [1, 0.006, 0.006]], { cell: 'bone', tint: BONE, section: SECTION.edge }));
  } },
  crown: { draw(s) {
    s.loft([[-0.01, 0.33, 0.33], [0.07, 0.35, 0.35]], { cell: 'plain', tint: GOLD, section: smooth });
    s.loft([[-0.02, 0.35, 0.35], [0.005, 0.355, 0.355]], { cell: 'plain', tint: '#fff0b0', section: smooth });
    ring(8, (a, i) => {
      const x = Math.sin(a), z = Math.cos(a);
      if (i % 2) s.limb([x * 0.165, 0.05, z * 0.165], [x * 0.2, 0.2, z * 0.2], [[0, 0.05, 0.05], [1, 0.006, 0.006]], { cell: 'bone', tint: BONE, section: SECTION.edge });
      else { s.slab(LEAFSHAPE(0.11, 0.24), 0.02, { cell: 'bone', tint: GOLD, at: [x * 0.165, 0.04, z * 0.165], turn: [0, a, 0], tip: 0.18, peak: 0.012, glow: 0.15 }); s.limb([x * 0.17, 0.035, z * 0.17], [x * 0.195, 0.035, z * 0.195], [[0, 0.05, 0.05], [1, 0.03, 0.03]], lit(i % 4 ? '#4fd0ff' : '#ff3b50', 1)); }
    });
  } },
  halo: { spin: 0.5, draw(s) {
    s.spin([0, 0.3, -0.02]);
    ring(14, (a, i) => { // two pieces are missing, and one has slipped
      if (i === 3 || i === 9) return;
      const b = a + (Math.PI * 2) / 14 - 0.04, drop = i === 4 ? 0.05 : 0, r = 0.2;
      s.limb([Math.sin(a) * r, -drop, Math.cos(a) * r], [Math.sin(b) * r, -drop * 1.8, Math.cos(b) * r], [[0, 0.035, 0.045], [1, 0.035, 0.045]], { ...lit(i % 5 ? '#f4efff' : '#ff1f3a', 1.3), section: SECTION.square });
    });
  } },
};

// ---------- Scarves ----------
// Three pieces: `wrap` goes round the neck (in the space of the body), `tail` and `end` hang down behind (-y) and wave.
const TAIL = [[-0.045, 0], [0.045, 0], [0.055, -0.28], [-0.05, -0.28]], END = [[-0.05, 0], [0.055, 0], [0.075, -0.3], [0.03, -0.24], [-0.01, -0.34], [-0.06, -0.26]];
const wrap = (s, how, grow = 0) => s.loft([[0.43, 0.24 + grow, 0.21 + grow], [0.475, 0.23 + grow, 0.21 + grow], [0.51, 0.15 + grow, 0.15 + grow]], how);
const flat = (s, shape, how, thick = 0.018) => s.slab(shape, thick, { bevel: 0.02, ...how });
const band = (s, y, w, h, how, x = 0.002) => s.box([w, h, 0.026], { cell: 'cloth', at: [x, y, 0], ...how });
const wool = (tint) => ({ cell: 'cloth', tint });
const SCARVES = {
  poppy: { wrap: (s, own) => wrap(s, wool(own)), tail: (s, own) => flat(s, TAIL, wool(own)), end: (s, own) => flat(s, END, wool(own), 0.016) },
  stripes: {
    wrap(s, own) { wrap(s, wool(own)); s.loft([[0.448, 0.247, 0.219], [0.466, 0.243, 0.219]], wool(CREAM)); },
    tail(s, own) { flat(s, TAIL, wool(own)); for (const y of [-0.05, -0.14, -0.23]) band(s, y, 0.108, 0.04, { tint: CREAM }); },
    end(s, own) { flat(s, END, wool(own), 0.016); for (const y of [-0.04, -0.13, -0.21]) band(s, y, 0.122, 0.04, { tint: CREAM }, 0.004); },
  },
  hazard: {
    wrap: (s, own) => wrap(s, { cell: 'hazard', tint: own }),
    tail: (s, own) => flat(s, TAIL, { cell: 'hazard', tint: own }), end: (s, own) => flat(s, END, { cell: 'hazard', tint: own }, 0.016),
  },
  finish: {
    wrap: (s, own) => wrap(s, wool(own)),
    tail(s, own) { flat(s, TAIL, wool(own)); for (let r = 0; r < 6; r++) for (let c = 0; c < 2; c++) s.box([0.056, 0.047, 0.024], { cell: 'plain', tint: (r + c) % 2 ? CREAM : DARK, at: [-0.028 + c * 0.056, -0.025 - r * 0.047, 0] }); },
    end(s, own) { flat(s, END, wool(own), 0.016); for (let r = 0; r < 5; r++) for (let c = 0; c < 2; c++) s.box([0.06, 0.05, 0.022], { cell: 'plain', tint: (r + c) % 2 ? DARK : CREAM, at: [-0.028 + c * 0.06, -0.025 - r * 0.05, 0] }); },
  },
  garland: {
    wrap(s, own) {
      wrap(s, wool(own));
      ring(11, (a, i) => { const x = Math.sin(a) * 0.115, z = Math.cos(a) * 0.105; if (i % 2) daisy(s, [x * 1.08, 0.455, z * 1.08], 0.85, [0, a, 0], i % 4 === 1 ? CREAM : PINK); else s.slab(LEAFSHAPE(0.07, 0.11), 0.012, { cell: 'cloth', tint: i % 4 ? DEEP : LEAF, at: [x, 0.46, z], turn: [0, a, 0], tip: 2.2 }); });
    },
    tail(s, own) { flat(s, [[-0.03, 0], [0.03, 0], [0.03, -0.28], [-0.03, -0.28]], wool(own)); for (const [y, k] of [[-0.06, 1], [-0.13, -1], [-0.2, 1]]) s.slab(LEAFSHAPE(0.06, 0.1), 0.02, { cell: 'cloth', tint: k > 0 ? LEAF : DEEP, at: [0.02 * k, y, 0], turn: [0, 0, -1.9 * k] }); },
    end(s, own) { flat(s, [[-0.03, 0], [0.03, 0], [0.045, -0.3], [0, -0.25], [-0.045, -0.3]], wool(own), 0.016); daisy(s, [0, -0.1, -0.012], 1, [0, Math.PI, 0]); },
  },
  knit: {
    wrap(s, own) { wrap(s, { cell: 'ribbed', tint: own }, 0.05); s.loft([[0.45, 0.305, 0.275], [0.475, 0.3, 0.275]], { cell: 'ribbed', tint: CREAM }); },
    tail(s, own) { flat(s, TAIL.map(([x, y]) => [x * 1.35, y]), { cell: 'ribbed', tint: own }, 0.04); s.box([0.142, 0.07, 0.044], { cell: 'ribbed', tint: CREAM, at: [0.002, -0.17, 0] }); },
    end(s, own) { flat(s, [[-0.07, 0], [0.074, 0], [0.074, -0.22], [-0.07, -0.22]], { cell: 'ribbed', tint: own }, 0.04); s.box([0.15, 0.06, 0.044], { cell: 'ribbed', tint: CREAM, at: [0.002, -0.1, 0] }); for (const x of [-0.045, 0.048]) s.loft([[-0.31, 0.03, 0.03], [-0.285, 0.075, 0.075], [-0.25, 0.075, 0.075], [-0.225, 0.03, 0.03]].map(([y, w, d]) => [y, w, d, x]), cloth(CREAM)); },
  },
  cape: {
    wrap(s, own) { wrap(s, wool(own)); for (const x of [-0.1, 0.1]) s.limb([x, 0.43, 0.07], [x * 1.1, 0.43, 0.095], [[0, 0.05, 0.05], [1, 0.035, 0.035]], plain(GOLD)); },
    tail: (s, own) => flat(s, [[-0.17, 0.02], [0.07, 0.02], [0.13, -0.28], [-0.23, -0.28]], wool(own), 0.02),
    end: (s, own) => flat(s, [[-0.23, 0], [0.13, 0], [0.18, -0.36], [0.1, -0.3], [0.02, -0.38], [-0.06, -0.31], [-0.14, -0.39], [-0.2, -0.3], [-0.28, -0.35]], wool(own), 0.018),
  },
  ember: {
    wrap(s, own) { wrap(s, wool(own)); },
    tail(s, own) { flat(s, TAIL, wool(own)); },
    end(s, own) {
      flat(s, [[-0.05, 0], [0.055, 0], [0.07, -0.2], [-0.055, -0.18]], wool(own), 0.016);
      for (const [x, w, y, l, tint, glow] of [[0.045, 0.05, -0.17, 0.2, '#ff5a1a', 1.2], [-0.03, 0.055, -0.15, 0.24, '#ff5a1a', 1.2], [0.01, 0.05, -0.16, 0.15, '#ffc83d', 1.6], [-0.045, 0.03, -0.14, 0.12, '#ffc83d', 1.6]]) s.slab(LEAFSHAPE(w, l), 0.022, { cell: 'plain', tint, glow, at: [x, y, 0], turn: [0, 0, Math.PI] });
      s.box([0.122, 0.014, 0.022], { cell: 'plain', tint: '#ffc83d', glow: 1.6, at: [0.006, -0.155, 0] });
    },
  },
};

const made = new Map();
const once = (key, make) => { if (!made.has(key)) made.set(key, make()); return made.get(key); };
/** Both give { joints: { name: Mesh } } for a material; the figure hangs them on its own joints of the same name. */
export const hatOf = (id) => once(id, () => {
  const s = new Sculpt(60);
  s.spin = (at) => s.joint('spin', null, at);
  s.joint('hat', null, [0, 0, 0]);
  HATS[id].draw(s);
  return s.finish();
});
export const spinOf = (id) => HATS[id].spin ?? 0;
export const scarfOf = (id, own) => once(`${id} ${own}`, () => {
  const s = new Sculpt(44), { wrap: a, tail, end } = SCARVES[id];
  for (const [name, draw] of [['wrap', a], ['scarf', tail], ['scarfEnd', end]]) { s.joint(name, null, [0, 0, 0]); draw(s, own); }
  return s.finish();
});
