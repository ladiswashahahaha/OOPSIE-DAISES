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
  nest: { draw(s) {
    ring(16, (a, i) => { const b = a + 0.75, r = 0.165 + (i % 3) * 0.012, y = 0.015 + (i % 4) * 0.022; s.limb([Math.sin(a) * r, y, Math.cos(a) * r], [Math.sin(b) * (r + 0.02), y + 0.02, Math.cos(b) * (r + 0.02)], [[0, 0.035, 0.035], [1, 0.022, 0.022]], { cell: 'sinew', tint: ['#a87c48', '#8a6238', '#c49a5c'][i % 3] }); });
    s.loft([[-0.02, 0.27, 0.27], [0.03, 0.31, 0.31], [0.05, 0.22, 0.22]], { cell: 'sinew', tint: '#6e4c2a', section: smooth });
    for (const [x, z, k] of [[-0.06, 0.03, 1], [0.045, -0.06, 0.92]]) s.loft([[0.03, 0.05, 0.05], [0.065, 0.1 * k, 0.1 * k], [0.1, 0.085 * k, 0.085 * k], [0.135, 0.03, 0.03]].map(([y, w, d]) => [y, w, d, x, z]), plain('#9fe0e8', { section: smooth }));
    s.loft([[0.04, 0.07, 0.07], [0.09, 0.1, 0.1], [0.14, 0.095, 0.095], [0.175, 0.04, 0.04]].map(([y, w, d]) => [y, w, d, 0.055, 0.055]), cloth('#ffd23f', { section: smooth })); // one hatched
    s.limb([0.075, 0.13, 0.095], [0.1, 0.13, 0.135], [[0, 0.045, 0.035], [1, 0.006, 0.006]], plain('#ff7a1a'));
    for (const [x, z] of [[0.035, 0.105], [0.1, 0.075]]) s.box([0.018, 0.022, 0.018], { cell: 'plain', tint: DARK, at: [x, 0.152, z] });
  } },
  duck: { draw(s) {
    const yellow = plain('#ffd21a', { section: smooth });
    s.loft([[0, 0.2, 0.26], [0.05, 0.27, 0.34], [0.11, 0.25, 0.32], [0.15, 0.14, 0.2]], yellow);
    s.limb([0, 0.09, -0.12], [0, 0.18, -0.21], [[0, 0.14, 0.12], [1, 0.03, 0.02]], yellow);
    s.loft([[0.13, 0.12, 0.12, 0, 0.07], [0.18, 0.19, 0.19, 0, 0.08], [0.25, 0.19, 0.19, 0, 0.08], [0.3, 0.09, 0.09, 0, 0.08]], yellow);
    s.limb([0, 0.205, 0.15], [0, 0.2, 0.24], [[0, 0.11, 0.05], [1, 0.08, 0.02]], plain('#ff7a1a'));
    s.both(() => { s.box([0.02, 0.035, 0.035], { cell: 'plain', tint: DARK, at: [0.08, 0.235, 0.125] }); s.slab(LEAFSHAPE(0.1, 0.17), 0.025, { cell: 'plain', tint: '#f0b810', at: [0.132, 0.09, 0.07], turn: [0, Math.PI / 2, 1.75] }); });
  } },
  cake: { draw(s) {
    const icing = plain('#ff9ac4', { section: smooth }), sponge = cloth('#e8b878', { section: smooth });
    s.loft([[-0.01, 0.46, 0.46], [0.005, 0.46, 0.46]], plain('#e8f0f8', { section: smooth })); // the plate
    s.loft([[0.005, 0.37, 0.37], [0.09, 0.37, 0.37]], sponge); s.loft([[0.075, 0.385, 0.385], [0.105, 0.37, 0.37]], icing);
    s.loft([[0.1, 0.24, 0.24], [0.18, 0.24, 0.24]], sponge); s.loft([[0.165, 0.255, 0.255], [0.195, 0.24, 0.24]], icing);
    ring(9, (a, i) => s.slab(LEAFSHAPE(0.06, 0.05 + (i % 3) * 0.018), 0.014, { cell: 'plain', tint: '#ff9ac4', at: [Math.sin(a) * 0.187, 0.085, Math.cos(a) * 0.187], turn: [Math.PI, a, 0] }));
    ring(5, (a, i) => { const x = Math.sin(a) * 0.075, z = Math.cos(a) * 0.075; s.limb([x, 0.19, z], [x, 0.265, z], [[0, 0.022, 0.022], [1, 0.022, 0.022]], plain(i % 2 ? '#4fd0ff' : CREAM)); s.limb([x, 0.265, z], [x, 0.315, z], [[0, 0.018, 0.018], [0.4, 0.034, 0.034], [1, 0.004, 0.004]], lit('#ffb02a', 1.8)); });
    ring(8, (a) => s.loft([[0.1, 0.035, 0.035], [0.12, 0.045, 0.045], [0.14, 0.02, 0.02]].map(([y, w, d]) => [y, w, d, Math.sin(a + 0.3) * 0.15, Math.cos(a + 0.3) * 0.15]), plain('#e2323c')));
  } },
  glove: { draw(s) {
    s.loft([[-0.01, 0.26, 0.26], [0.03, 0.24, 0.24]], { cell: 'armour', tint: '#8f8ba6', section: smooth });
    let was = [0.05, 0.03, 0];
    for (let i = 1; i <= 24; i++) { const a = i * 0.9, now = [Math.cos(a) * 0.055, 0.03 + i * 0.0085, Math.sin(a) * 0.055 + i * 0.0025]; s.limb(was, now, [[0, 0.02, 0.02], [1, 0.02, 0.02]], plain('#d4d8e8')); was = now; } // a spring
    const red = plain('#e2323c', { section: smooth });
    s.limb([0, 0.225, 0.03], [0, 0.29, 0.06], [[0, 0.14, 0.13], [1, 0.14, 0.13]], cloth(CREAM, { section: smooth }));
    s.limb([0, 0.28, 0.055], [0, 0.47, 0.13], [[0, 0.15, 0.14], [0.35, 0.24, 0.22], [0.75, 0.25, 0.23], [1, 0.14, 0.13]], red);
    s.limb([0.11, 0.31, 0.09], [0.1, 0.42, 0.18], [[0, 0.07, 0.07], [0.5, 0.095, 0.095], [1, 0.05, 0.05]], red);
  } },
  disco: { spin: 1.1, draw(s) {
    s.loft([[-0.01, 0.16, 0.16], [0.02, 0.1, 0.1]], plain('#8f8ba6', { section: smooth })); s.limb([0, 0, 0], [0, 0.07, 0], [[0, 0.025, 0.025], [1, 0.025, 0.025]], plain('#8f8ba6'));
    s.spin([0, 0.215, 0]);
    s.loft([-1, -0.8, -0.4, 0, 0.4, 0.8, 1].map((v) => [v * 0.145, Math.sqrt(1.03 - v * v) * 0.28, Math.sqrt(1.03 - v * v) * 0.28]), plain('#5a6078', { section: smooth }));
    for (let row = 0; row < 6; row++) { // mirrors
      const up = -1.15 + row * 0.46, r = Math.cos(up) * 0.147, n = Math.max(5, Math.round(r * 88));
      ring(n, (a, i) => { const k = (i * 7 + row * 5) % 11; s.box([(r * 5.2) / n, 0.052, 0.012], { cell: 'plain', tint: k === 0 ? '#ff7ad0' : k === 4 ? '#5fe0ff' : k === 7 ? '#ffe45a' : k % 2 ? '#e8eeff' : '#a8b4d0', glow: k === 0 || k === 4 || k === 7 ? 1.1 : k % 2 ? 0.35 : 0, at: [Math.sin(a) * r, Math.sin(up) * 0.147, Math.cos(a) * r], turn: [-up, a, 0] }); });
    }
  } },
  dish: { spin: 0.9, draw(s) {
    s.loft([[-0.02, 0.28, 0.28], [0.03, 0.26, 0.26], [0.05, 0.14, 0.14]], { cell: 'armour', tint: '#6f7488', section: smooth });
    s.limb([0, 0.04, 0], [0, 0.17, 0], [[0, 0.05, 0.05], [1, 0.04, 0.04]], plain('#8f8ba6'));
    s.spin([0, 0.17, 0]);
    s.limb([0, 0.01, -0.03], [0, 0.075, 0.075], [[0, 0.09, 0.09], [0.4, 0.27, 0.27], [1, 0.42, 0.42]], plain('#f0ece4', { section: smooth }));
    s.limb([0, 0.072, 0.07], [0, 0.078, 0.079], [[0, 0.37, 0.37], [1, 0.37, 0.37]], plain('#8a94ac', { section: smooth }));
    s.limb([0, 0.07, 0.07], [0, 0.17, 0.225], [[0, 0.022, 0.022], [1, 0.016, 0.016]], plain('#d83a40'));
    s.limb([0, 0.165, 0.22], [0, 0.185, 0.25], [[0, 0.05, 0.05], [1, 0.03, 0.03]], lit('#ff3b50', 1.6));
  } },
  cloud: { draw(s) {
    const smoke = (tint, glow = 0) => ({ cell: 'scorched', tint, glow, section: smooth });
    s.loft([[-0.02, 0.36, 0.36], [0.02, 0.33, 0.33], [0.05, 0.16, 0.16]], smoke('#b06a48'));
    s.loft([[0.03, 0.15, 0.15], [0.12, 0.1, 0.1], [0.22, 0.13, 0.13]], smoke('#ff9a3a', 0.6));
    s.loft([[0.12, 0.17, 0.17], [0.135, 0.2, 0.2], [0.15, 0.17, 0.17]], smoke('#f0c8a0'));
    s.loft([[0.2, 0.14, 0.14], [0.225, 0.3, 0.3], [0.24, 0.32, 0.32]], smoke('#ff7a2a', 0.9));
    s.loft([[0.235, 0.36, 0.36], [0.28, 0.42, 0.42], [0.33, 0.36, 0.36], [0.38, 0.22, 0.22], [0.4, 0.08, 0.08]], smoke('#e08a5a'));
    ring(8, (a, i) => { const r = 0.155, w = i % 2 ? 0.14 : 0.115; s.loft([[0.23, 0.05, 0.05], [0.265, w, w], [0.3, w, w], [0.34, 0.05, 0.05]].map(([y, p, q]) => [y, p, q, Math.sin(a) * r, Math.cos(a) * r]), smoke(i % 2 ? '#f0a878' : '#c87850')); });
  } },
  cowboy: { draw(s) {
    const felt = cloth('#9a6236', { section: smooth });
    s.loft([[0, 0.5, 0.6], [0.018, 0.48, 0.58], [0.03, 0.3, 0.34]], felt);
    s.both(() => s.slab([[-0.19, 0], [0.19, 0], [0.15, 0.1], [-0.15, 0.1]], 0.02, { cell: 'cloth', tint: '#8a5630', at: [0.235, 0, 0], turn: [0, Math.PI / 2, 0], bevel: 0.03 })); // the brim curls up at the sides
    s.loft([[0.02, 0.28, 0.32], [0.14, 0.26, 0.29], [0.2, 0.2, 0.25]], felt);
    s.both(() => s.limb([0.05, 0.19, -0.1], [0.045, 0.2, 0.1], [[0, 0.09, 0.07], [1, 0.08, 0.06]], felt)); // the dent
    s.loft([[0.03, 0.295, 0.335], [0.065, 0.29, 0.33]], plain('#3a2418', { section: smooth }));
    ring(5, (a) => s.slab([[-0.018, 0], [0.018, 0], [0, 0.055]], 0.016, { cell: 'plain', tint: GOLD, glow: 0.35, at: [0, 0.09, 0.158], turn: [-0.1, 0, a] }));
  } },
  laurel: { draw(s) {
    s.both(() => { for (let i = 0; i < 9; i++) { const a = Math.PI - 0.25 - i * 0.29, x = Math.sin(a) * 0.185, z = Math.cos(a) * 0.185, y = 0.01 + i * 0.008; for (const k of [0, 1]) s.slab(LEAFSHAPE(0.062, 0.125), 0.014, { cell: 'cloth', tint: k ? '#e8b830' : '#ffd860', glow: 0.12, at: [x, y, z], turn: [0, a + (k ? 0.3 : -0.1), k ? 0.75 : 1.45], peak: 0.01 }); } });
    ring(20, (a) => { if (Math.cos(a) > 0.86) return; const b = a + Math.PI / 10; s.limb([Math.sin(a) * 0.18, 0.02, Math.cos(a) * 0.18], [Math.sin(b) * 0.18, 0.02, Math.cos(b) * 0.18], [[0, 0.025, 0.025], [1, 0.025, 0.025]], plain('#b07c18')); });
    s.both(() => s.slab([[-0.015, 0], [0.015, 0], [0.04, -0.17], [0.012, -0.14], [-0.02, -0.18]], 0.012, { cell: 'cloth', tint: '#e2323c', at: [0.03, 0.03, -0.19], turn: [0.35, 0, 0.3] }));
  } },
  trophy: { draw(s) {
    const gold = plain(GOLD, { section: smooth, glow: 0.12 }), light = plain('#ffe48a', { section: smooth, glow: 0.2 });
    s.loft([[-0.01, 0.24, 0.24], [0.06, 0.22, 0.22]], { cell: 'plain', tint: '#3a2430', section: smooth }); s.box([0.13, 0.035, 0.02], { cell: 'plain', tint: '#ffe48a', glow: 0.2, at: [0, 0.027, 0.115] });
    s.loft([[0.06, 0.15, 0.15], [0.08, 0.06, 0.06], [0.13, 0.05, 0.05], [0.16, 0.13, 0.13], [0.22, 0.24, 0.24], [0.34, 0.29, 0.29]], gold);
    s.loft([[0.33, 0.31, 0.31], [0.36, 0.31, 0.31]], light); s.loft([[0.355, 0.25, 0.25], [0.364, 0.25, 0.25]], plain(DARK, { section: smooth }));
    s.both(() => { const arc = [[0.125, 0.32], [0.2, 0.315], [0.215, 0.26], [0.18, 0.205], [0.1, 0.19]]; for (let i = 0; i < 4; i++) s.limb([...arc[i], 0], [...arc[i + 1], 0], [[0, 0.03, 0.03], [1, 0.03, 0.03]], light); });
    daisy(s, [0, 0.265, 0.137], 1.25, [0.1, 0, 0]);
  } },
  volcano: { spin: 0.6, draw(s) {
    const rock = (tint) => ({ cell: 'scorched', tint, section: SECTION.round });
    s.loft([[-0.02, 0.42, 0.42], [0.06, 0.34, 0.34], [0.17, 0.21, 0.21], [0.23, 0.17, 0.17]], rock('#5a4048'));
    s.loft([[0.225, 0.13, 0.13], [0.236, 0.13, 0.13]], lit('#ffc83d', 1.8));
    ring(5, (a, i) => { // lava running down
      const at = (y) => (y > 0.17 ? 0.087 + (0.23 - y) * 0.33 : y > 0.06 ? 0.105 + (0.17 - y) * 0.59 : 0.17 + (0.06 - y) * 0.5) + 0.004, stops = [0.232, 0.17, 0.06 + (i % 2) * 0.03, i % 2 ? 0.05 : 0];
      for (let k = 0; k < 3; k++) { const b = a + 0.12 * k, c = a + 0.12 * (k + 1); s.limb([Math.sin(b) * at(stops[k]), stops[k], Math.cos(b) * at(stops[k])], [Math.sin(c) * at(stops[k + 1]), stops[k + 1], Math.cos(c) * at(stops[k + 1])], [[0, 0.045 - k * 0.006, 0.03], [1, 0.04 - k * 0.006, 0.03]], lit(k ? '#ff5a1a' : '#ff8a2a', 1.4)); }
    });
    s.spin([0, 0.3, 0]);
    for (const [a, y, r, w] of [[0, 0, 0.07, 0.05], [1.9, 0.07, 0.1, 0.035], [3.6, 0.02, 0.11, 0.04], [5, 0.12, 0.05, 0.03]]) s.loft([[-w / 2, w / 2, w / 2], [0, w, w], [w / 2, w / 2, w / 2]].map(([v, p, q]) => [y + v, p, q, Math.sin(a) * r, Math.cos(a) * r]), lit('#ff7a2a', 1.3));
  } },
  planets: { spin: 0.8, draw(s) {
    const ball = (x, y, z, w, how) => s.loft([[-0.5, 0.35], [-0.3, 0.82], [0, 1], [0.3, 0.82], [0.5, 0.35]].map(([v, k]) => [y + v * w, k * w, k * w, x, z]), { section: smooth, ...how });
    s.spin([0, 0.21, 0]);
    ball(0, 0, 0, 0.16, lit('#ffc21a', 1.5)); ring(8, (a) => s.slab([[-0.018, 0], [0.018, 0], [0, 0.045]], 0.014, { cell: 'plain', tint: '#ff8a1a', glow: 1.3, at: [Math.sin(a) * 0.085, Math.cos(a) * 0.085, 0], turn: [0, 0, -a] }));
    for (const [r, a, w, tint, y] of [[0.15, 0.6, 0.05, '#c8643a', 0.01], [0.21, 2.6, 0.075, '#3f8bff', -0.02], [0.29, 4.6, 0.1, '#d8a8ff', 0.02]]) {
      ring(24, (b, i) => { if (i % 2) return; const c = b + Math.PI / 12; s.limb([Math.sin(b) * r, y, Math.cos(b) * r], [Math.sin(c) * r, y, Math.cos(c) * r], [[0, 0.008, 0.008], [1, 0.008, 0.008]], lit('#a8c0ff', 0.5)); }); // its orbit
      ball(Math.sin(a) * r, y, Math.cos(a) * r, w, plain(tint, { section: smooth, glow: 0.25 }));
    }
    const x = Math.sin(4.6) * 0.29, z = Math.cos(4.6) * 0.29;
    s.loft([[0.015, 0.17, 0.17, x, z], [0.025, 0.17, 0.17, x, z]], plain('#ffe0a0', { section: smooth, glow: 0.3 }));
  } },
  gardener: { draw(s) { // with his sunglasses still on it
    const straw = { cell: 'cloth', tint: '#e6c15c', section: smooth };
    s.loft([[-0.005, 0.7, 0.66], [0.018, 0.64, 0.6], [0.03, 0.36, 0.34]], straw); s.loft([[0.02, 0.34, 0.32], [0.12, 0.31, 0.29], [0.165, 0.2, 0.18]], straw); s.loft([[0.028, 0.352, 0.332], [0.07, 0.344, 0.324]], cloth('#2f8fd0', { section: smooth }));
    for (const x of [0.07, -0.07]) s.slab([[-0.052, 0.03], [0.052, 0.03], [0.045, -0.022], [0, -0.036], [-0.045, -0.022]], 0.018, { cell: 'plain', tint: DARK, at: [x, 0.09, 0.168], turn: [-0.15, x * 3, 0] }); s.box([0.036, 0.013, 0.014], { cell: 'plain', tint: DARK, at: [0, 0.1, 0.178] });
    s.loft([[0.16, 0.018, 0.018], [0.25, 0.013, 0.013]], { cell: 'sinew', tint: DEEP }); for (const side of [1, -1]) s.slab(LEAFSHAPE(0.055, 0.11), 0.012, { cell: 'cloth', tint: side > 0 ? LEAF : '#86dd36', at: [0, 0.24, 0], turn: [0.2, 0, -side], peak: 0.006 });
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
const FLAGS = [null, CREAM, GOLD, '#4fd0ff'];
const pennants = (s, own, n) => { s.box([0.014, 0.3, 0.014], { cell: 'cloth', tint: CREAM, at: [0, -0.15, 0] }); for (let i = 0; i < 4; i++) { const k = i % 2 ? 1 : -1; s.slab([[0, 0.045], [0, -0.045], [0.15 * k, 0]], 0.014, { cell: 'cloth', tint: FLAGS[(i + n) % 4] ?? own, at: [0, -0.035 - i * 0.072, 0] }); } };
const link = (s, tint, at, turn) => { for (const [x, y, w, h] of [[-0.024, 0, 0.018, 0.085], [0.024, 0, 0.018, 0.085], [0, 0.036, 0.05, 0.018], [0, -0.036, 0.05, 0.018]]) s.slab([[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]], 0.02, { cell: 'plain', tint, at, turn }); };
const bulb = (s, [x, y, z], i) => s.loft([[-0.022, 0.012, 0.012], [-0.006, 0.032, 0.032], [0.01, 0.03, 0.03], [0.02, 0.014, 0.014]].map(([v, w, d]) => [y + v, w, d, x, z]), lit(['#ffd23f', '#ff5fa8', '#4fd0ff', '#7af05a'][i % 4], 1.7));
const fluff = (s, tint, at, i, k = 1) => { for (let n = 0; n < 4; n++) s.slab(LEAFSHAPE(0.075 * k, 0.125 * k), 0.012, { cell: 'plain', tint, at, turn: [n * 1.57 + i * 0.7, i * 1.1 + n, n * 1.57 + i * 0.5] }); };
const star = (s, at, r, turn) => ring(4, (a) => s.slab([[-r * 0.3, 0], [r * 0.3, 0], [0, r * 1.3]], 0.026, { cell: 'plain', tint: '#fff6c0', glow: 1.6, at, turn: [0, turn, a] }));
/** A length of gut along these points: [x, y, z]. */
const gut = (s, points, r, tint = '#b03a34') => points.slice(1).forEach((to, i) => {
  const from = points[i], fat = (n) => r * (1 + 0.16 * Math.sin((i + n) * 2.6)), over = 0.12, out = to.map((v, n) => v + (v - from[n]) * over); // each piece reaches into the next
  s.limb(from, out, [[0, fat(0) * 2, fat(0) * 2], [0.5, r * 2.25, r * 2.25], [1, fat(1) * 2, fat(1) * 2]], { cell: 'sinew', tint, shade: [0.5, 1.25], glow: 0.08 });
});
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
  intestines: { // it goes where a cape goes, over what is left of a cloth in your colour
    wrap(s, own) {
      wrap(s, wool(own)); gut(s, Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 2, r = 0.128 + 0.012 * Math.sin(i * 2.4); return [Math.sin(a) * r, 0.447 + 0.022 * Math.sin(i * 1.9), Math.cos(a) * r * 0.93]; }), 0.028);
      gut(s, [[0.05, 0.45, 0.115], [0.075, 0.39, 0.145], [0.03, 0.34, 0.15], [-0.02, 0.38, 0.148], [-0.06, 0.45, 0.115]], 0.02, '#c8564a'); // and one slipped round to the front
    },
    tail(s, own) {
      flat(s, [[-0.17, 0.02], [0.07, 0.02], [0.12, -0.28], [-0.22, -0.28]], wool(own));
      for (const [y, sag, r, tint] of [[0, 0.045, 0.03, '#b03a34'], [-0.07, 0.06, 0.032, '#8e2028'], [-0.145, 0.05, 0.03, '#c8564a'], [-0.215, 0.055, 0.032, '#a02c2c']]) gut(s, Array.from({ length: 7 }, (_, i) => { const k = i / 6, w = 0.13 - y * 0.2; return [-0.05 + (k * 2 - 1) * w, y - sag * Math.sin(k * Math.PI) + 0.012 * Math.sin(i * 2.7), -0.022 + 0.01 * Math.cos(i * 2.2)]; }), r, tint);
    },
    end(s, own) {
      flat(s, [[-0.21, 0], [0.11, 0], [0.13, -0.2], [0.06, -0.14], [0, -0.24], [-0.07, -0.15], [-0.14, -0.25], [-0.24, -0.17]], wool(own), 0.016);
      for (const [x, l, r, tint, n] of [[-0.2, 0.3, 0.026, '#8e2028', 0], [-0.12, 0.42, 0.03, '#b03a34', 1], [-0.04, 0.34, 0.026, '#c8564a', 2], [0.04, 0.46, 0.03, '#a02c2c', 3], [0.11, 0.28, 0.024, '#b03a34', 4]]) gut(s, Array.from({ length: 7 }, (_, i) => { const k = i / 6; return [x + 0.035 * Math.sin(i * 1.7 + n * 2), 0.02 - k * l, -0.02 + 0.022 * Math.cos(i * 1.9 + n)]; }), r, tint);
      gut(s, [[-0.12, -0.1, -0.03], [-0.07, -0.17, -0.045], [-0.01, -0.14, -0.045], [0.04, -0.08, -0.03]], 0.024, '#c8564a');
    },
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
  bandana: {
    wrap(s, own) {
      wrap(s, wool(own), 0.012);
      s.slab([[-0.13, 0], [0.13, 0], [0.02, -0.19], [-0.02, -0.19]], 0.02, { cell: 'cloth', tint: own, at: [0, 0.475, 0.115], turn: [-0.12, 0, 0] }); // the big corner is in front
      for (const [x, y] of [[-0.07, -0.03], [0, -0.03], [0.07, -0.03], [-0.035, -0.08], [0.035, -0.08], [0, -0.13]]) s.box([0.022, 0.022, 0.03], { cell: 'plain', tint: CREAM, at: [x, 0.475 + y, 0.115 - y * -0.12], turn: [-0.12, 0, Math.PI / 4] });
    },
    tail(s, own) { s.box([0.075, 0.06, 0.06], { cell: 'cloth', tint: own, at: [0, 0, 0] }); s.both(() => { flat(s, [[-0.025, 0], [0.025, 0], [0.075, -0.32], [0, -0.26], [-0.05, -0.33]], { ...wool(own), at: [0.02, 0, 0], turn: [0, 0, 0.28] }); for (const y of [-0.1, -0.18, -0.25]) s.box([0.024, 0.024, 0.026], { cell: 'plain', tint: CREAM, at: [0.024 - y * 0.29, y, 0], turn: [0, 0, Math.PI / 4] }); }); },
    end() {},
  },
  bunting: {
    wrap(s, own) { wrap(s, wool(own)); ring(9, (a, i) => s.slab([[-0.035, 0], [0.035, 0], [0, -0.075]], 0.012, { cell: 'cloth', tint: FLAGS[i % 4] ?? own, at: [Math.sin(a) * 0.125, 0.455, Math.cos(a) * 0.115], turn: [-0.25, a, 0] })); },
    tail: (s, own) => pennants(s, own, 0), end: (s, own) => pennants(s, own, 1),
  },
  banner: {
    wrap(s, own) { wrap(s, wool(own)); s.loft([[0.445, 0.25, 0.222], [0.458, 0.248, 0.222]], plain(GOLD)); },
    tail(s, own) {
      flat(s, [[-0.11, 0], [0.11, 0], [0.11, -0.28], [-0.11, -0.28]], wool(own));
      for (const x of [-0.103, 0.103]) s.box([0.018, 0.28, 0.026], { cell: 'plain', tint: GOLD, at: [x, -0.14, 0] });
      s.limb([-0.135, 0, 0], [0.135, 0, 0], [[0, 0.03, 0.03], [1, 0.03, 0.03]], plain(GOLD)); daisy(s, [0, -0.17, -0.014], 1.7, [0, Math.PI, 0]);
    },
    end(s, own) {
      flat(s, [[-0.11, 0], [0.11, 0], [0.11, -0.3], [0, -0.2], [-0.11, -0.3]], wool(own), 0.016);
      for (const x of [-1, 1]) { s.box([0.018, 0.29, 0.022], { cell: 'plain', tint: GOLD, at: [x * 0.103, -0.145, 0] }); s.limb([x * 0.11, -0.295, 0], [0, -0.2, 0], [[0, 0.016, 0.024], [1, 0.016, 0.024]], plain(GOLD)); }
    },
  },
  chain: {
    wrap(s, own) { wrap(s, { cell: 'scorched', tint: '#4a4654' }); ring(10, (a, i) => link(s, own, [Math.sin(a) * 0.125, 0.465, Math.cos(a) * 0.115], [i % 2 ? 0 : 1.2, a, Math.PI / 2])); },
    tail(s, own) { for (let i = 0; i < 4; i++) link(s, own, [0, -0.04 - i * 0.07, 0], [0, i % 2 ? Math.PI / 2 : 0, 0]); },
    end(s, own) { link(s, own, [0, -0.02, 0], [0, 0, 0]); const iron = { cell: 'armour', tint: own, section: SECTION.square }; // and the anchor itself
      s.limb([0, -0.05, 0], [0, -0.27, 0], [[0, 0.03, 0.03], [1, 0.04, 0.04]], iron); s.limb([-0.06, -0.085, 0], [0.06, -0.085, 0], [[0, 0.028, 0.028], [1, 0.028, 0.028]], iron);
      s.both(() => { s.limb([0, -0.27, 0], [0.085, -0.225, 0], [[0, 0.04, 0.04], [1, 0.035, 0.035]], iron); s.limb([0.082, -0.232, 0], [0.1, -0.16, 0], [[0, 0.06, 0.04], [1, 0.008, 0.02]], iron); });
    },
  },
  lights: {
    wrap(s, own) { wrap(s, wool(own)); ring(10, (a, i) => bulb(s, [Math.sin(a) * 0.13, 0.455 + (i % 2) * 0.02, Math.cos(a) * 0.12], i)); },
    tail(s, own) { flat(s, TAIL, wool(own)); for (let i = 0; i < 5; i++) bulb(s, [i % 2 ? 0.04 : -0.035, -0.03 - i * 0.055, -0.016], i); },
    end(s, own) { flat(s, END, wool(own), 0.016); for (let i = 0; i < 5; i++) bulb(s, [i % 2 ? 0.045 : -0.035, -0.03 - i * 0.055, -0.016], i + 1); },
  },
  boa: {
    wrap: (s, own) => ring(14, (a, i) => fluff(s, own, [Math.sin(a) * 0.125, 0.455 + (i % 2) * 0.015, Math.cos(a) * 0.115], i)),
    tail(s, own) { for (let i = 0; i < 6; i++) fluff(s, own, [i % 2 ? 0.012 : -0.012, -0.02 - i * 0.052, 0], i); },
    end(s, own) { for (let i = 0; i < 6; i++) fluff(s, own, [i % 2 ? 0.012 : -0.012, -0.02 - i * 0.052, 0], i, 1 - i * 0.07); },
  },
  wings: {
    wrap(s, own) { wrap(s, wool(own)); },
    tail(s, own) {
      s.both(() => { for (const [w, l, z, tint] of [[0.17, 0.42, -1.05, own], [0.15, 0.34, -1.75, own], [0.1, 0.22, -2.4, own]]) {
        s.slab(LEAFSHAPE(w, l), 0.016, { cell: 'cloth', tint, at: [0.02, -0.03, 0], turn: [0, 0.35, z], peak: 0.02 }); s.slab([[-0.008, 0], [0.008, 0], [0.003, l * 0.93], [-0.003, l * 0.93]], 0.05, { cell: 'plain', tint: CREAM, at: [0.02, -0.03, 0], turn: [0, 0.35, z] });
      } });
    },
    end() {},
  },
  comet: {
    wrap(s, own) { wrap(s, wool(own)); ring(6, (a) => star(s, [Math.sin(a) * 0.123, 0.455, Math.cos(a) * 0.113], 0.028, a)); },
    tail(s, own) { flat(s, [[-0.03, 0], [0.03, 0], [0.09, -0.28], [-0.09, -0.28]], wool(own)); for (const [x, y, r] of [[0.01, -0.08, 0.02], [-0.03, -0.16, 0.026], [0.045, -0.22, 0.022]]) star(s, [x, y, 0], r, 0); },
    end(s, own) {
      for (const [x, w, l, k] of [[-0.06, 0.07, 0.36, 0], [0.06, 0.07, 0.32, 0], [0, 0.09, 0.44, 0.25]]) s.slab(LEAFSHAPE(w, l), 0.018, { cell: 'plain', tint: own, glow: 0.35 + k, at: [x, 0.03, 0], turn: [0, 0, Math.PI - x * 1.6] });
      for (const [x, y, r] of [[-0.05, -0.08, 0.026], [0.04, -0.15, 0.03], [-0.01, -0.25, 0.022], [0.07, -0.29, 0.016]]) star(s, [x, y, 0], r, 0);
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
