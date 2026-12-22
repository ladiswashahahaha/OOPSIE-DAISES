// What the upgrades look like: parts that grow on your character, bits bolted to the guns and
// the gadgets themselves. Made with sculpt.js, so they match everything else.
import * as THREE from 'three';
import { Sculpt, SECTION, skin } from './sculpt.js';
import { PIXEL } from './gunmodels.js';
import { PLAYER } from './playermodel.js';
import { START, weapon } from './guns.js';
import { GROWTHS } from './upgrades.js';

const { white, gold, red, under } = PLAYER;
const LEAF = '#5fae2e', DEEP = '#2f6b24', BARK = '#8a5a34', DARKBARK = '#5b3820', STEEL = '#9a97ac', PINK = '#ff5fa8', ICE = '#bfefff', COBALT = '#2a6bf2';
const plate = { cell: 'bone', tint: white, section: SECTION.keel }, bark = { cell: 'scorched', tint: BARK, section: SECTION.keel }, wood = { cell: 'sinew', tint: DARKBARK };
const metal = { cell: 'armour', tint: STEEL }, trim = { cell: 'plain', tint: gold }, lit = (tint, glow = 1.2) => ({ cell: 'plain', tint, glow });
const LEAFSHAPE = (w, l) => [[-w * 0.15, 0], [w * 0.15, 0], [w * 0.5, l * 0.35], [w * 0.38, l * 0.72], [0, l], [-w * 0.38, l * 0.72], [-w * 0.5, l * 0.35]];
const leaf = (s, w, l, how) => s.slab(LEAFSHAPE(w, l), 0.02, { cell: 'cloth', tint: LEAF, peak: w * 0.12, bevel: 0.12, shade: [0.75, 1.1], ...how });
const thorn = (s, from, to, thick, how) => s.limb(from, to, [[0, thick, thick], [0.5, thick * 0.6, thick * 0.6], [1, 0.006, 0.006]], { cell: 'bone', tint: '#e9d9a8', section: SECTION.edge, ...how });
const ring = (s, count, make) => { for (let i = 0; i < count; i++) make((i / count) * Math.PI * 2, i); };

// ---------- On your character ----------
// One entry per level: { joint: draw }. A joint ending in * is done for both sides.
// Every joint hangs down along -y and faces +z; for the left one, outwards is +x.
const GROWTH = {
  head: [
    { head(s) { ring(s, 11, (a) => s.slab([[-0.02, 0], [0.02, 0], [0.05, 0.13], [0.03, 0.2], [0, 0.225], [-0.03, 0.2], [-0.05, 0.13]], 0.02, { cell: 'bone', tint: gold, at: [Math.sin(a + 0.28) * 0.08, 0.02 + Math.cos(a + 0.28) * 0.085, 0.005], turn: [0, 0, -a - 0.28], tip: -0.35, peak: 0.01, shade: [0.7, 1] })); } },
    { head(s) { for (const side of [1, -1]) { s.limb([0.05 * side, 0.1, -0.06], [0.13 * side, 0.34, -0.16], [[0, 0.03, 0.03], [1, 0.018, 0.018]], wood); leaf(s, 0.13, 0.26, { at: [0.13 * side, 0.33, -0.16], turn: [-0.5, 0, -0.75 * side] }); } } },
    { head(s) { ring(s, 9, (a) => s.slab([[-0.02, 0], [0.02, 0], [0.055, 0.17], [0, 0.3], [-0.055, 0.17]], 0.02, { cell: 'bone', tint: PINK, at: [Math.sin(a) * 0.09, 0.02 + Math.cos(a) * 0.09, -0.045], turn: [0, 0, -a], tip: -0.12, peak: 0.012, glow: 0.25 })); } },
  ],
  shoulders: [
    { 'arm*'(s) { s.loft([[0.13, 0.08, 0.1, 0.05], [0.07, 0.21, 0.23, 0.05], [-0.05, 0.19, 0.21, 0.06], [-0.1, 0.13, 0.15, 0.07]], bark); } },
    { 'arm*'(s) { s.loft([[0.03, 0.18, 0.2, 0.09], [-0.05, 0.23, 0.25, 0.08], [-0.17, 0.16, 0.19, 0.09]], { ...bark, tint: DARKBARK }); leaf(s, 0.12, 0.17, { at: [0.09, 0.12, 0.02], turn: [0.2, 0.3, -0.9] }); } },
    { 'arm*'(s) { for (const [x, z, l] of [[0.1, 0.05, 0.17], [0.12, -0.05, 0.2], [0.05, 0, 0.22]]) thorn(s, [x, 0.08, z], [x + l * 0.65, 0.08 + l * 0.8, z * 1.6], 0.055); } },
    {
      'thigh*'(s) { s.slab([[-0.09, 0.06], [0.09, 0.06], [0.1, -0.13], [0, -0.26], [-0.1, -0.13]], 0.05, { ...bark, section: undefined, at: [0.085, 0, 0.01], turn: [0, Math.PI / 2, 0.16], peak: 0.03 }); },
      'arm*'(s) { s.loft([[0.055, 0.225, 0.245, 0.055], [0.075, 0.225, 0.245, 0.055]], { ...lit(LEAF, 0.9), section: SECTION.keel }); },
    },
  ],
  torso: [
    { body(s) { s.loft([[0.2, 0.2, 0.09, 0, 0.1], [0.3, 0.33, 0.13, 0, 0.09], [0.4, 0.28, 0.1, 0, 0.085]], { ...plate, tint: LEAF }); s.loft([[0.17, 0.33, 0.26], [0.2, 0.34, 0.27]], { ...trim, section: SECTION.keel }); } },
    { body(s) { for (const y of [0.05, 0.12]) s.loft([[y - 0.03, 0.2, 0.17, 0, 0.01], [y, 0.25, 0.21, 0, 0.01], [y + 0.03, 0.2, 0.17, 0, 0.01]], { ...plate, tint: DEEP }); s.both(() => s.slab([[-0.06, 0.1], [0.06, 0.08], [0.05, -0.1], [-0.03, -0.12]], 0.05, { ...metal, at: [0.175, 0.29, 0.02], turn: [0, Math.PI / 2, 0], peak: 0.02 })); } },
    { body(s) { s.limb([0, 0.31, 0.12], [0, 0.31, 0.18], [[0, 0.17, 0.17], [1, 0.13, 0.13]], { ...metal, section: SECTION.round }); s.limb([0, 0.31, 0.17], [0, 0.31, 0.19], [[0, 0.1, 0.1], [1, 0.07, 0.07]], { ...lit('#ff7a2a', 1.5), section: SECTION.round }); } },
    { body(s) { s.both(() => { s.limb([0.05, 0.33, 0.15], [0.16, 0.42, 0.08], [[0, 0.03, 0.03], [1, 0.03, 0.03]], lit('#ff7a2a')); s.limb([0.05, 0.28, 0.15], [0.12, 0.1, 0.12], [[0, 0.03, 0.03], [1, 0.02, 0.02]], lit('#ff7a2a')); }); s.both(() => s.limb([0.1, 0.4, -0.02], [0.2, 0.62, -0.1], [[0, 0.09, 0.05], [0.6, 0.08, 0.05], [1, 0.02, 0.02]], { ...plate, tint: DEEP })); } },
  ],
  back: [1, 1.35].map((size, i) => ({
    body(s) {
      if (!i) s.box([0.16, 0.12, 0.07], { ...metal, at: [0, 0.36, -0.2] });
      s.both(() => {
        const y = i ? 0.3 : 0.38, rise = i ? 1.75 : 0.95; // the second pair hangs below the first
        s.limb([0.05, y, -0.2], [0.14, y + 0.04 - i * 0.05, -0.27], [[0, 0.04, 0.04], [1, 0.03, 0.03]], wood);
        leaf(s, 0.25 * size, 0.62 * size, { at: [0.12, y + 0.02 - i * 0.04, -0.27], turn: [-0.25, 0.45, -rise], tint: i ? DEEP : LEAF });
        s.slab([[-0.008, 0.03], [0.008, 0.03], [0.004, 0.55 * size], [-0.004, 0.55 * size]], 0.05 * size, { ...lit('#c8ff5a', 0.8), at: [0.12, y + 0.02 - i * 0.04, -0.27], turn: [-0.25, 0.45, -rise] });
      });
    },
  })),
  arms: [
    { 'fore*'(s) { s.loft([[-0.03, 0.09, 0.09], [-0.09, 0.15, 0.16], [-0.2, 0.13, 0.14], [-0.25, 0.16, 0.17]], { ...plate, tint: DEEP }); s.loft([[-0.235, 0.165, 0.175], [-0.25, 0.165, 0.175]], { ...trim, section: SECTION.keel }); } },
    { 'fore*'(s) { for (const [y, l] of [[-0.09, 0.13], [-0.15, 0.115], [-0.21, 0.1]]) { thorn(s, [0.05, y, 0], [0.06 + l, y + 0.07, 0.01], 0.045); thorn(s, [0.01, y, -0.06], [0.01, y + 0.07, -0.06 - l], 0.04); } } },
    { 'fore*'(s) { s.loft([[-0.26, 0.1, 0.12], [-0.31, 0.13, 0.145], [-0.36, 0.1, 0.12]], { ...metal, section: SECTION.slabbed }); for (const z of [-0.04, 0, 0.04]) thorn(s, [0.03, -0.33, z], [0.06, -0.45, z * 1.3], 0.04); } },
    { 'fore*'(s) { s.loft([[-0.12, 0.155, 0.165], [-0.135, 0.165, 0.175], [-0.15, 0.155, 0.165]], { ...lit(red, 1.4), section: SECTION.keel }); }, 'arm*'(s) { thorn(s, [0.02, -0.27, -0.03], [0.06, -0.24, -0.22], 0.07); s.loft([[-0.22, 0.095, 0.1], [-0.28, 0.12, 0.13], [-0.32, 0.08, 0.09]], { ...plate, tint: DEEP }); } },
  ],
  legs: [
    { 'thigh*'(s) { s.loft([[-0.04, 0.11, 0.11, 0.03, 0.04], [-0.18, 0.18, 0.18, 0.02, 0.03], [-0.36, 0.11, 0.11, 0, 0.035]], { ...plate, tint: LEAF }); } },
    { 'thigh*'(s) { s.limb([0.1, -0.05, -0.02], [0.095, -0.24, -0.02], [[0, 0.06, 0.06], [1, 0.06, 0.06]], { ...metal, section: SECTION.round }); s.limb([0.095, -0.2, -0.02], [0.075, -0.45, -0.02], [[0, 0.03, 0.03], [1, 0.03, 0.03]], { ...trim, section: SECTION.round }); } },
    { 'shin*'(s) { for (const x of [-0.03, 0.035]) { s.limb([x, -0.08, -0.05], [x, -0.24, -0.13], [[0, 0.05, 0.05], [0.7, 0.06, 0.06], [1, 0.05, 0.05]], { ...metal, section: SECTION.round }); s.limb([x, -0.235, -0.128], [x, -0.25, -0.136], [[0, 0.04, 0.04], [1, 0.03, 0.03]], { ...lit('#ff7a2a', 1.6), section: SECTION.round }); } } },
    { 'thigh*'(s) { s.limb([0.035, -0.06, 0.125], [0.02, -0.34, 0.1], [[0, 0.025, 0.02], [1, 0.02, 0.02]], lit('#c8ff5a')); }, 'shin*'(s) { s.loft([[0.09, 0.06, 0.05, 0, 0.07], [0.02, 0.13, 0.11, 0, 0.05], [-0.08, 0.06, 0.05, 0, 0.06]], { ...plate, tint: LEAF }); s.limb([0.05, -0.1, 0.06], [0.03, -0.32, 0.05], [[0, 0.02, 0.02], [1, 0.015, 0.015]], lit('#c8ff5a')); } },
  ],
  feet: [
    { 'foot*'(s) { for (const y of [0.02, -0.012, -0.044]) s.loft([[y - 0.009, 0.13, 0.13, 0, -0.045], [y + 0.009, 0.13, 0.13, 0, -0.045]], { ...trim, section: SECTION.round }); for (const x of [-0.045, 0, 0.045]) thorn(s, [x, -0.035, 0.12], [x * 1.9, -0.055, 0.27], 0.05, { tint: BARK }); } },
    { 'foot*'(s) { s.limb([0, 0, -0.06], [0, -0.03, -0.24], [[0, 0.07, 0.07], [0.7, 0.05, 0.05], [1, 0.01, 0.01]], { ...bark, section: SECTION.round }); s.loft([[0.12, 0.13, 0.14], [0.05, 0.16, 0.18, 0, 0.01], [-0.01, 0.13, 0.15, 0, 0.01]], { ...bark }); } },
    { 'foot*'(s) { s.limb([0, -0.05, -0.05], [0, -0.055, 0.16], [[0, 0.12, 0.02], [1, 0.12, 0.02]], lit('#4fd0ff', 1.6)); s.loft([[0.09, 0.15, 0.17, 0, 0.005], [0.105, 0.15, 0.17, 0, 0.005]], { ...lit('#4fd0ff'), section: SECTION.keel }); } },
  ],
};
// The second growths: one look each.
const BLOOMS = {
  nightbloom: { head(s) { ring(s, 8, (a, i) => s.slab([[-0.02, 0], [0.02, 0], [0.05, 0.1], [0, 0.24], [-0.05, 0.1]], 0.02, { cell: 'cloth', tint: i % 2 ? '#3a2a6a' : '#5a3fa0', at: [Math.sin(a) * 0.1, 0.02 + Math.cos(a) * 0.1, 0.03], turn: [0, 0, -a], tip: 0.35, peak: 0.012 })); for (const [x, y] of [[0.17, 0.2], [-0.2, 0.12], [0.04, 0.29]]) s.box([0.022, 0.022, 0.022], { ...lit('#d8d0ff', 1.8), at: [x, y, 0.06], turn: [0, 0, 0.78] }); } },
  keeneye: { head(s) { s.limb([0.055, 0.045, 0.1], [0.055, 0.045, 0.2], [[0, 0.13, 0.13], [0.7, 0.12, 0.12], [1, 0.14, 0.14]], { ...metal, section: SECTION.round }); s.limb([0.055, 0.045, 0.195], [0.055, 0.045, 0.208], [[0, 0.1, 0.1], [1, 0.09, 0.09]], { ...lit('#ff2e2e', 1.6), section: SECTION.round }); s.limb([0.1, 0.05, 0.12], [0.17, 0.06, -0.06], [[0, 0.03, 0.03], [1, 0.03, 0.03]], { cell: 'scorched', tint: DARKBARK }); } },
  glasspetals: { 'arm*'(s) { for (const [x, z, l, t] of [[0.07, 0.07, 0.24, -0.7], [0.1, -0.02, 0.3, -0.95], [0.05, -0.1, 0.22, -0.6]]) s.slab(LEAFSHAPE(0.12, l), 0.025, { ...lit(ICE, 0.55), at: [x, 0.06, z], turn: [z * 2, 0, t], peak: 0.02 }); } },
  stump: { 'arm*'(s) { s.limb([0.02, -0.02, 0], [0.06, 0.17, 0], [[0, 0.24, 0.26], [0.8, 0.26, 0.28], [1, 0.25, 0.27]], { cell: 'scorched', tint: DARKBARK, section: SECTION.round }); s.limb([0.06, 0.165, 0], [0.063, 0.18, 0], [[0, 0.21, 0.23], [1, 0.2, 0.22]], { cell: 'ribbed', tint: '#d8a868', section: SECTION.round }); leaf(s, 0.08, 0.12, { at: [0.15, 0.13, 0.05], turn: [0, 0, -0.8] }); } },
  ragesap: { body(s) { for (const [x, y, l] of [[0, 0.2, 0.2], [0.1, 0.28, 0.16], [-0.1, 0.28, 0.16], [0.05, 0.1, 0.12], [-0.06, 0.12, 0.14]]) s.limb([x, y + l / 2, 0.135], [x * 0.7, y - l / 2, 0.145], [[0, 0.018, 0.02], [0.7, 0.045, 0.04], [1, 0.012, 0.012]], { ...lit('#ff2414', 1.5), section: SECTION.round }); s.both(() => thorn(s, [0.12, 0.4, 0.1], [0.2, 0.5, 0.2], 0.05, { tint: '#8a0a14' })); } },
  stomach: { body(s) { s.limb([0, 0.1, 0.06], [0, 0.08, 0.2], [[0, 0.24, 0.2], [0.6, 0.25, 0.21], [1, 0.12, 0.1]], { cell: 'cloth', tint: '#e58aa0', section: SECTION.round }); s.limb([0.02, 0.2, 0.12], [0.09, 0.32, 0.12], [[0, 0.07, 0.07], [1, 0.045, 0.045]], { cell: 'cloth', tint: '#c85a78', section: SECTION.round }); s.limb([0, 0.08, 0.195], [0, 0.08, 0.215], [[0, 0.03, 0.03], [1, 0.02, 0.02]], { cell: 'plain', tint: '#7a2a40', section: SECTION.round }); } },
  glider: { body(s) { s.limb([0, 0.3, -0.18], [0, 0.72, -0.34], [[0, 0.025, 0.025], [1, 0.02, 0.02]], { cell: 'sinew', tint: LEAF }); ring(s, 9, (a) => s.limb([0, 0.7, -0.34], [Math.sin(a) * 0.24, 0.88, -0.34 + Math.cos(a) * 0.24], [[0, 0.012, 0.012], [0.8, 0.014, 0.014], [1, 0.05, 0.05]], { cell: 'bone', tint: '#ffffff', glow: 0.25 })); s.limb([0, 0.24, -0.17], [0, 0.34, -0.2], [[0, 0.03, 0.03], [0.5, 0.09, 0.08], [1, 0.03, 0.03]], { cell: 'scorched', tint: BARK, section: SECTION.round }); } },
  tailwind: { body(s) { s.both(() => { s.limb([0.1, 0.36, -0.2], [0.13, 0.08, -0.24], [[0, 0.09, 0.09], [0.6, 0.12, 0.12], [1, 0.1, 0.1]], { cell: 'armour', tint: white, section: SECTION.round }); s.limb([0.13, 0.085, -0.24], [0.135, 0.05, -0.245], [[0, 0.08, 0.08], [1, 0.05, 0.05]], { ...lit('#8fe6ff', 1.5), section: SECTION.round }); s.slab([[0, 0.12], [0.16, 0.03], [0.13, -0.08], [0, -0.04]], 0.02, { ...plate, section: undefined, tint: '#8fc8ff', at: [0.16, 0.2, -0.24] }); }); } },
  glove: { foreL(s) { s.loft([[-0.2, 0.13, 0.14], [-0.24, 0.17, 0.18], [-0.26, 0.15, 0.16]], { ...trim, section: SECTION.keel }); s.loft([[-0.26, 0.15, 0.17], [-0.33, 0.19, 0.21], [-0.41, 0.17, 0.19], [-0.43, 0.1, 0.12]], { cell: 'plain', tint: gold, glow: 0.35, section: SECTION.round }); s.limb([-0.05, -0.3, 0.08], [-0.02, -0.38, 0.13], [[0, 0.06, 0.06], [1, 0.05, 0.05]], { cell: 'plain', tint: gold, glow: 0.35, section: SECTION.round }); } },
  lunge: { foreL(s) { let from = [0, -0.02, 0]; for (let i = 1; i <= 14; i++) { const a = i * 1.05, to = [Math.sin(a) * 0.085, -0.02 - i * 0.02, Math.cos(a) * 0.09]; if (i > 1) s.limb(from, to, [[0, 0.028, 0.028], [1, 0.028, 0.028]], { cell: 'sinew', tint: LEAF }); from = to; } for (const a of [0, 2.1, 4.2]) s.limb([Math.sin(a) * 0.07, -0.33, Math.cos(a) * 0.07], [Math.sin(a) * 0.12, -0.45, Math.cos(a) * 0.12], [[0, 0.035, 0.035], [0.6, 0.03, 0.03], [1, 0.004, 0.004]], { ...metal }); } },
  skater: { 'shin*'(s) { s.loft([[-0.02, 0.13, 0.13, 0, 0.01], [-0.16, 0.16, 0.16, 0, 0], [-0.3, 0.13, 0.13, 0, 0]], { ...lit(ICE, 0.35), section: SECTION.keel }); for (const y of [-0.08, -0.17, -0.26]) s.loft([[y - 0.012, 0.165, 0.165], [y + 0.012, 0.165, 0.165]], { cell: 'cloth', tint: red, section: SECTION.round }); } },
  hopper: { 'thigh*'(s) { s.limb([0.07, 0.02, -0.02], [0.085, -0.22, -0.1], [[0, 0.09, 0.12], [0.5, 0.1, 0.13], [1, 0.05, 0.06]], { cell: 'scorched', tint: LEAF, section: SECTION.keel }); }, 'shin*'(s) { s.limb([0.055, 0.06, -0.09], [0.045, -0.34, -0.03], [[0, 0.045, 0.05], [1, 0.025, 0.03]], { cell: 'scorched', tint: DEEP }); for (const y of [-0.06, -0.15, -0.24]) thorn(s, [0.05, y, -0.05], [0.055, y - 0.02, -0.14], 0.022); } },
  diveroots: { 'foot*'(s) { for (const [x, z] of [[0.055, 0.12], [-0.055, 0.12], [0.06, -0.05], [-0.06, -0.05]]) s.limb([x, -0.01, z], [x * 1.3, -0.075, z * 1.1], [[0, 0.06, 0.06], [1, 0.006, 0.006]], metal); s.loft([[0.03, 0.16, 0.3, 0, 0.045], [-0.03, 0.19, 0.33, 0, 0.05]], { cell: 'hazard', tint: gold, section: SECTION.slabbed }); } },
  wallroots: { 'foot*'(s) { for (const [x, z, a] of [[0.07, 0.14, 0.5], [0.08, 0.04, 0.9], [0.07, -0.06, 1.4]]) { s.limb([x, 0.03, z], [x + 0.09, 0.05, z + 0.05 * Math.cos(a)], [[0, 0.04, 0.04], [1, 0.03, 0.03]], { cell: 'sinew', tint: BARK }); s.limb([x + 0.09, 0.05, z + 0.05 * Math.cos(a)], [x + 0.13, -0.03, z + 0.08 * Math.cos(a)], [[0, 0.03, 0.03], [1, 0.006, 0.006]], { cell: 'sinew', tint: DARKBARK }); } s.loft([[0.1, 0.14, 0.16, 0, 0], [0.13, 0.15, 0.17, 0, 0]], { cell: 'cloth', tint: LEAF, section: SECTION.round }); } },
};
for (const [id, look] of Object.entries(BLOOMS)) GROWTH[id] = [look];
// Where to point at each body part: joint, and the place on it.
export const SPOTS = {
  head: ['head', [0, 0.16, 0.05]], shoulders: ['armR', [-0.08, 0.04, 0.02]], torso: ['body', [0, 0.2, 0.12]], back: ['body', [0, 0.42, -0.24]],
  arms: ['foreL', [0, -0.12, 0]], legs: ['thighR', [0, -0.24, 0.06]], feet: ['footL', [0, 0, 0.06]], compost: ['hips', [0, 0, 0.1]],
};

for (const { id, on } of GROWTHS) SPOTS[id] = SPOTS[on];

// ---------- The gadgets ----------
// Each fits in a ball of about 20 cm around 0,0,0.
const GEAR = {
  perfume(s) { // a fat blue bottle with a windswept stopper
    s.loft([[-0.15, 0.17, 0.11], [-0.12, 0.23, 0.14], [0.02, 0.22, 0.13], [0.07, 0.1, 0.08]], { cell: 'plain', tint: COBALT, glow: 0.35 });
    s.slab([[-0.075, -0.045], [0.075, -0.045], [0.075, 0.03], [-0.075, 0.03]], 0.02, { ...trim, at: [0, -0.055, 0.072] });
    s.slab([[-0.05, 0], [-0.01, 0.028], [-0.015, 0.008], [0.05, 0.012], [0.008, -0.03], [0.014, -0.008]], 0.012, { cell: 'plain', tint: '#ffffff', glow: 0.5, at: [0, -0.062, 0.085] }); // a gust of wind
    s.limb([0, 0.065, 0], [0, 0.11, 0], [[0, 0.09, 0.09], [1, 0.08, 0.08]], { ...trim, section: SECTION.round });
    for (const [x, y, z, l] of [[0, 0.2, -0.15, 0.085], [0.05, 0.15, -0.17, 0.07], [-0.05, 0.15, -0.17, 0.07], [0, 0.115, -0.18, 0.06]]) s.limb([x * 0.4, 0.13, 0.01], [x, y, z], [[0, l, l], [0.5, l * 0.75, l * 0.75], [1, 0.01, 0.01]], { cell: 'bone', tint: COBALT, section: SECTION.round });
    s.limb([0.1, -0.02, 0], [0.17, 0.02, 0], [[0, 0.03, 0.03], [1, 0.03, 0.03]], trim);
    s.limb([0.16, 0.02, 0], [0.25, 0.05, 0], [[0, 0.05, 0.05], [0.5, 0.095, 0.095], [1, 0.03, 0.03]], { cell: 'cloth', tint: red, section: SECTION.round }); // the squeeze bulb
  },
  whatsapp(s) { // a flat green bottle in the shape of a speech bubble, with a white bubble for a label
    s.loft([[-0.17, 0.2, 0.1], [-0.13, 0.29, 0.13], [0.03, 0.29, 0.13], [0.075, 0.2, 0.1]], { cell: 'plain', tint: '#1fa855', glow: 0.35 });
    s.slab([[-0.02, 0], [0.09, 0.02], [0.1, -0.1]], 0.05, { cell: 'plain', tint: '#1fa855', glow: 0.35, at: [0.04, -0.14, 0] }); // the bubble's tail
    s.slab([[-0.09, -0.05], [0.09, -0.05], [0.09, 0.05], [-0.09, 0.05]], 0.016, { cell: 'plain', tint: '#ffffff', glow: 0.35, at: [0, -0.045, 0.07] });
    for (const x of [-0.05, 0, 0.05]) s.box([0.026, 0.026, 0.014], { cell: 'plain', tint: '#17131d', at: [x, -0.045, 0.084] }); // someone is typing
    s.limb([0, 0.07, 0], [0, 0.115, 0], [[0, 0.09, 0.09], [1, 0.08, 0.08]], { ...trim, section: SECTION.round });
    s.loft([[0.115, 0.13, 0.1], [0.19, 0.11, 0.08]], { cell: 'plain', tint: '#ece6d8' }); // the cap you press
    s.limb([0, 0.155, 0.03], [0, 0.155, 0.065], [[0, 0.03, 0.03], [1, 0.02, 0.02]], metal);
  },
  bee(s) {
    s.limb([0, 0, -0.16], [0, 0.01, 0.1], [[0, 0.05, 0.05], [0.3, 0.14, 0.14], [0.75, 0.15, 0.15], [1, 0.1, 0.1]], { cell: 'plain', tint: '#ffc21a', section: SECTION.round });
    for (const z of [-0.09, -0.02]) s.limb([0, 0.002, z], [0, 0.004, z + 0.03], [[0, 0.156, 0.156], [1, 0.16, 0.16]], { cell: 'plain', tint: '#17131d', section: SECTION.round });
    s.limb([0, 0, -0.15], [0, -0.02, -0.25], [[0, 0.04, 0.04], [1, 0.006, 0.006]], metal);
    s.limb([0, 0.01, 0.08], [0, 0.005, 0.17], [[0, 0.1, 0.1], [0.6, 0.11, 0.1], [1, 0.05, 0.05]], { cell: 'armour', tint: under });
    s.both(() => { s.limb([0.035, 0.025, 0.14], [0.045, 0.03, 0.168], [[0, 0.045, 0.045], [1, 0.03, 0.03]], lit('#ff3c08', 1.8)); s.slab(LEAFSHAPE(0.09, 0.22), 0.01, { cell: 'plain', tint: ICE, glow: 0.4, at: [0.03, 0.07, -0.01], turn: [-0.5, 0, -1.05] }); });
  },
  petals(s) { ring(s, 3, (a, i) => s.slab(LEAFSHAPE(0.17, 0.22), 0.03, { cell: 'bone', tint: i ? white : '#ffe9b0', at: [Math.sin(a) * 0.045, Math.cos(a) * 0.045, 0], turn: [0, 0, -a], peak: 0.02 })); s.limb([0, 0, 0], [0, 0, 0.04], [[0, 0.09, 0.09], [1, 0.06, 0.06]], { ...lit(gold, 0.9), section: SECTION.round }); },
  cactus(s) {
    s.loft([[-0.2, 0.13, 0.13], [-0.09, 0.18, 0.18]], { cell: 'scorched', tint: '#b5552e', section: SECTION.round });
    s.loft([[-0.1, 0.12, 0.12], [0.06, 0.16, 0.16], [0.16, 0.08, 0.08]], { cell: 'ribbed', tint: LEAF, section: SECTION.round });
    ring(s, 7, (a, i) => { const y = -0.02 + (i % 3) * 0.06; thorn(s, [Math.sin(a) * 0.06, y, Math.cos(a) * 0.06], [Math.sin(a) * 0.17, y + 0.04, Math.cos(a) * 0.17], 0.025, { tint: white }); });
    s.limb([0, 0.15, 0], [0, 0.2, 0], [[0, 0.07, 0.07], [1, 0.03, 0.03]], lit(PINK, 0.6));
  },
  nectar(s) { s.loft([[-0.17, 0.14, 0.14], [-0.14, 0.18, 0.18], [-0.11, 0.18, 0.18]], { ...metal, section: SECTION.round }); s.loft([[-0.11, 0.15, 0.15], [0.09, 0.15, 0.15]], { ...lit('#ffa51f', 0.9), section: SECTION.round }); s.loft([[0.09, 0.18, 0.18], [0.13, 0.16, 0.16], [0.18, 0.06, 0.06]], { ...metal, section: SECTION.round }); s.box([0.03, 0.09, 0.02], { cell: 'plain', tint: '#fff', glow: 0.6, at: [0, 0, 0.078] }); s.box([0.09, 0.03, 0.02], { cell: 'plain', tint: '#fff', glow: 0.6, at: [0, 0, 0.078] }); },
  stomp(s) { ring(s, 4, (a, i) => s.limb([Math.sin(a) * 0.09, 0.1, Math.cos(a) * 0.09], [Math.sin(a) * 0.09, -0.16, Math.cos(a) * 0.09], [[0, 0.06, 0.06], [0.45, 0.11, 0.11], [1, 0.01, 0.01]], { cell: 'scorched', tint: i % 2 ? BARK : DARKBARK, section: SECTION.round })); s.limb([0, 0.02, 0], [0, 0.07, 0], [[0, 0.29, 0.29], [1, 0.29, 0.29]], { ...trim, section: SECTION.round }); s.limb([0, 0.07, 0], [0, 0.16, 0], [[0, 0.1, 0.1], [1, 0.04, 0.04]], lit('#ff7a2a')); },
  mower(s) { s.limb([-0.17, 0, 0], [0.17, 0, 0], [[0, 0.07, 0.07], [1, 0.07, 0.07]], { cell: 'ribbed', tint: under, section: SECTION.round }); ring(s, 5, (a) => s.slab([[-0.16, 0], [0.16, 0], [0.13, 0.12], [-0.19, 0.12]], 0.012, { ...metal, at: [0, Math.cos(a) * 0.03, Math.sin(a) * 0.03], turn: [a, 0, 0] })); for (const x of [-0.18, 0.18]) s.limb([x - 0.015, 0, 0], [x + 0.015, 0, 0], [[0, 0.24, 0.24], [1, 0.24, 0.24]], { cell: 'armour', tint: red, section: SECTION.round }); },
  dynamo(s) { s.limb([0, 0, -0.06], [0, 0, 0.05], [[0, 0.3, 0.3], [1, 0.3, 0.3]], { ...metal, section: SECTION.round }); s.limb([0, 0, 0.05], [0, 0, 0.065], [[0, 0.24, 0.24], [1, 0.23, 0.23]], { cell: 'plain', tint: '#17131d', section: SECTION.round }); s.slab([[-0.02, -0.03], [0.02, -0.03], [0.006, 0.1], [-0.006, 0.1]], 0.012, { ...lit('#ff2e2e', 1.5), at: [0, 0, 0.075], turn: [0, 0, -0.8] }); ring(s, 7, (a, i) => { if (i !== 3 && i !== 4) s.box([0.016, 0.03, 0.01], { ...lit('#4fd0ff'), at: [Math.sin(a) * 0.095, Math.cos(a) * 0.095, 0.07], turn: [0, 0, -a] }); }); },
  spring(s) { s.limb([0, -0.2, 0], [0, -0.02, 0], [[0, 0.03, 0.03], [1, 0.035, 0.035]], { cell: 'sinew', tint: DEEP }); leaf(s, 0.09, 0.15, { at: [0.01, -0.16, 0], turn: [0, 0, -1] }); leaf(s, 0.09, 0.15, { at: [-0.01, -0.13, 0], turn: [0, 0, 1] }); s.limb([0, -0.03, 0], [0, 0.2, 0], [[0, 0.07, 0.07], [0.35, 0.17, 0.17], [1, 0.02, 0.02]], { ...lit(PINK, 0.8), section: SECTION.round }); ring(s, 4, (a) => leaf(s, 0.09, 0.14, { at: [Math.sin(a) * 0.04, -0.03, Math.cos(a) * 0.04], turn: [0, a, 0], tip: 0.35 })); },
  fireflies(s) { // a jar with a cloth lid, and five lights inside
    s.loft([[-0.18, 0.15, 0.15], [-0.15, 0.19, 0.19], [0.06, 0.19, 0.19], [0.1, 0.14, 0.14]], { cell: 'plain', tint: '#3d5a4a', glow: 0.25, section: SECTION.round });
    s.loft([[0.09, 0.17, 0.17], [0.14, 0.18, 0.18], [0.17, 0.1, 0.1]], { cell: 'cloth', tint: red, section: SECTION.round });
    s.limb([0, 0.095, 0], [0, 0.115, 0], [[0, 0.2, 0.2], [1, 0.2, 0.2]], { ...trim, section: SECTION.round });
    ring(s, 5, (a, i) => { const y = -0.12 + ((i * 2) % 5) * 0.04, x = Math.sin(a) * 0.092, z = Math.cos(a) * 0.092; s.limb([x, y, z], [x, y + 0.05, z], [[0, 0.055, 0.055], [1, 0.055, 0.055]], { ...lit('#d8ff5a', 1.8), section: SECTION.round }); });
  },
  clover(s) { // four hearts on a stalk
    s.limb([0.02, -0.2, 0], [0, 0, 0], [[0, 0.022, 0.022], [1, 0.03, 0.03]], { cell: 'sinew', tint: DEEP });
    ring(s, 4, (a) => s.slab([[0, 0], [0.085, 0.07], [0.09, 0.14], [0.045, 0.17], [0, 0.135], [-0.045, 0.17], [-0.09, 0.14], [-0.085, 0.07]], 0.03, { cell: 'cloth', tint: '#4fc43a', glow: 0.2, at: [0, 0, 0], turn: [0, 0, -a - 0.4], peak: 0.02, shade: [0.65, 1.15] }));
    s.limb([0, 0, 0], [0, 0, 0.03], [[0, 0.05, 0.05], [1, 0.03, 0.03]], { ...lit('#d8ff8a', 0.8), section: SECTION.round });
  },
  garland(s) { // a ring of daisies
    ring(s, 6, (a, i) => { const x = Math.sin(a) * 0.14, y = Math.cos(a) * 0.14; ring(s, 6, (b) => s.slab(LEAFSHAPE(0.045, 0.062), 0.014, { cell: 'bone', tint: i % 3 === 1 ? PINK : white, at: [x + Math.sin(b) * 0.012, y + Math.cos(b) * 0.012, 0.01], turn: [0, 0, -b] })); s.limb([x, y, 0.005], [x, y, 0.035], [[0, 0.045, 0.045], [1, 0.03, 0.03]], { ...lit(gold, 0.6), section: SECTION.round }); const c = a + Math.PI / 6; s.limb([x, y, -0.005], [Math.sin(c + Math.PI / 6) * 0.14, Math.cos(c + Math.PI / 6) * 0.14, -0.005], [[0, 0.022, 0.022], [1, 0.022, 0.022]], { cell: 'sinew', tint: DEEP }); });
  },
  penny(s) { // a fat gold coin with a daisy on it
    s.limb([0, 0, -0.025], [0, 0, 0.025], [[0, 0.36, 0.36], [0.2, 0.4, 0.4], [0.8, 0.4, 0.4], [1, 0.36, 0.36]], { cell: 'plain', tint: gold, glow: 0.45, section: Array.from({ length: 10 }, (_, i) => [Math.sin(i * Math.PI / 5), Math.cos(i * Math.PI / 5)]) });
    for (const side of [1, -1]) { ring(s, 7, (a) => s.slab(LEAFSHAPE(0.06, 0.1), 0.014, { cell: 'plain', tint: '#fff0a8', glow: 0.5, at: [Math.sin(a) * 0.03, Math.cos(a) * 0.03, 0.03 * side], turn: [0, 0, -a] })); s.limb([0, 0, 0.026 * side], [0, 0, 0.045 * side], [[0, 0.07, 0.07], [1, 0.05, 0.05]], { cell: 'plain', tint: '#a86a10', section: SECTION.round }); }
  },
  corpse(s) { // the big stinking flower: a frilly bowl and a spike
    s.loft([[-0.2, 0.05, 0.05], [-0.1, 0.12, 0.12], [0, 0.26, 0.26], [0.04, 0.33, 0.33]], { cell: 'cloth', tint: '#6a8a2a', section: SECTION.round });
    ring(s, 9, (a, i) => s.slab(LEAFSHAPE(0.13, 0.12 + (i % 2) * 0.03), 0.02, { cell: 'cloth', tint: '#8a1f4a', at: [Math.sin(a) * 0.13, 0.03, Math.cos(a) * 0.13], turn: [0, a, 0], tip: 0.75, shade: [0.7, 1.1] }));
    s.limb([0, -0.05, 0], [0.01, 0.22, 0], [[0, 0.09, 0.09], [0.6, 0.07, 0.07], [1, 0.02, 0.02]], { ...lit('#d8c040', 0.35), section: SECTION.round });
    for (const [x, y, z] of [[0.13, 0.17, 0.04], [-0.12, 0.2, 0], [0.05, 0.25, -0.08]]) s.box([0.022, 0.022, 0.022], { ...lit('#b8e02a', 1.2), at: [x, y, z] }); // flies
  },
  cloud(s) { // with a face like Monday morning
    for (const [x, y, z, d] of [[0, 0.02, 0, 0.22], [-0.11, -0.02, 0, 0.17], [0.12, -0.01, 0, 0.18], [0.05, 0.08, -0.01, 0.16], [-0.06, 0.06, 0.01, 0.15]]) s.limb([x, y - d / 2, z], [x, y + d / 2, z], [[0, d * 0.55, d * 0.5], [0.3, d, d * 0.85], [0.7, d, d * 0.85], [1, d * 0.5, d * 0.45]], { cell: 'cloth', tint: '#7d86a8', section: SECTION.round });
    for (const x of [-0.045, 0.055]) { s.box([0.035, 0.035, 0.02], { cell: 'plain', tint: '#17131d', at: [x, 0.02, 0.1] }); s.box([0.06, 0.016, 0.02], { cell: 'plain', tint: '#17131d', at: [x, 0.055, 0.1], turn: [0, 0, x < 0 ? -0.5 : 0.5] }); }
    s.box([0.05, 0.014, 0.02], { cell: 'plain', tint: '#17131d', at: [0.005, -0.03, 0.1] });
    s.slab([[0.01, 0], [0.05, 0], [0.025, -0.06], [0.055, -0.06], [-0.02, -0.16], [0, -0.085], [-0.03, -0.085]], 0.02, { ...lit('#ffe25a', 1.6), at: [0, -0.09, 0.02] });
  },
  skates(s) { // a roller skate with fire coming out of the heel
    s.slab([[-0.1, -0.06], [0.13, -0.06], [0.14, 0], [0.04, 0.03], [0.02, 0.16], [-0.1, 0.16]], 0.1, { cell: 'cloth', tint: red, at: [0, 0, 0], peak: 0.01 });
    s.box([0.26, 0.025, 0.09], { ...metal, at: [0.015, -0.08, 0] });
    for (const x of [-0.07, 0.1]) for (const z of [-0.045, 0.045]) s.limb([x, -0.125, z - 0.018], [x, -0.125, z + 0.018], [[0, 0.075, 0.075], [1, 0.075, 0.075]], { ...trim, section: SECTION.round });
    for (const [y, l] of [[-0.07, 0.13], [-0.03, 0.1], [0.01, 0.07]]) s.limb([-0.1, y, 0], [-0.1 - l, y + 0.03, 0], [[0, 0.055, 0.055], [1, 0.006, 0.006]], lit('#ff7a2a', 1.6));
    for (const y of [0.05, 0.09, 0.13]) s.box([0.05, 0.012, 0.115], { cell: 'plain', tint: white, at: [0.02, y, 0] });
  },
  pinwheel(s) { // a toy windmill
    s.limb([0, -0.22, 0], [0, 0.06, 0], [[0, 0.022, 0.022], [1, 0.022, 0.022]], { cell: 'scorched', tint: '#d8a868' });
    ring(s, 4, (a, i) => { s.slab([[0, 0], [0.13, 0.02], [0.05, 0.15], [0, 0.15]], 0.016, { cell: 'cloth', tint: [red, '#8fe6ff', gold, LEAF][i], at: [0, 0.06, 0.02], turn: [0, 0, -a], tip: 0.15 }); });
    s.limb([0, 0.06, 0], [0, 0.06, 0.05], [[0, 0.045, 0.045], [1, 0.03, 0.03]], { ...lit('#ffffff', 0.6), section: SECTION.round });
  },
  grease(s) { s.loft([[-0.16, 0.2, 0.2], [0.05, 0.2, 0.2]], { cell: 'hazard', tint: gold, section: SECTION.round }); s.loft([[0.05, 0.2, 0.2], [0.11, 0.06, 0.06]], { ...metal, section: SECTION.round }); s.limb([0, 0.1, 0], [0.1, 0.22, 0], [[0, 0.04, 0.04], [1, 0.015, 0.015]], metal); },
};
// The ones that don't float are worn: joint, place, turn, size.
const WORN = {
  cactus: ['body', [-0.13, 0.55, -0.05], [0, 0, 0.35], 0.5], nectar: ['hips', [0.17, -0.02, -0.02], [0, Math.PI / 2, 0], 0.6], stomp: ['shinR', [-0.09, -0.22, 0], [0, 0, 0], 0.55],
  mower: ['footL', [0, -0.03, 0.24], [0, 0, 0], 0.42], dynamo: ['hips', [0, 0.02, 0.13], [0, 0, 0], 0.5], spring: ['hips', [-0.17, 0.02, 0.02], [0, 0, 0.2], 0.6], grease: ['hips', [0, 0.02, -0.16], [0, Math.PI, 0], 0.45],
  fireflies: ['hips', [-0.15, 0, -0.12], [0, -2.3, 0.1], 0.6],
  clover: ['body', [0.13, 0.42, 0.13], [-0.1, 0.2, -0.2], 0.5], garland: ['body', [0, 0.42, 0.1], [-0.5, 0, 0], 0.95], penny: ['hips', [0.1, 0, 0.13], [0, 0.4, 0], 0.32],
  corpse: ['body', [0.13, 0.56, -0.07], [0, 0, -0.35], 0.6], skates: ['footR', [0, -0.02, -0.02], [0, -Math.PI / 2, 0], 0.8], pinwheel: ['body', [-0.12, 0.62, -0.2], [0, Math.PI, 0.25], 0.95],
};

// ---------- On the guns ----------
// In pixels of the gun's picture: x is sideways, y is up from the middle of the picture, -z is forward.
// `at(along, down)` turns a place in the picture into y and z. part: moves along with that piece of the gun.
const BOLTED = {
  seeds: { gun: 0, levels: [
    (s, at) => s.limb([0, ...at(58, 13.5)], [0, ...at(82, 13)], [[0, 2.5, 3.5], [0.6, 1.8, 3], [1, 0.1, 0.1]], { cell: 'bone', tint: '#f3e6bd', section: SECTION.edge }),
    (s, at) => { for (const x of [3.6, -3.6]) s.box([1, 5, 14], { ...trim, at: [x, ...at(31, 10)] }); },
    (s, at) => { for (const x of [2, -2]) s.limb([x, ...at(60, 9)], [x * 2.6, ...at(77, 7)], [[0, 2, 2], [1, 0.1, 0.1]], { cell: 'bone', tint: '#f3e6bd' }); },
    (s, at) => { for (const x of [3.9, -3.9]) s.box([1, 1.6, 18], { ...lit('#ff2e2e', 1.5), at: [x, ...at(50, 10)] }); },
  ] },
  barrel: { gun: 0, levels: [0, 1, 2].map((l) => (s, at) => { for (const x of [3.3, -3.3]) s.box([1.2, 4, 2.4], { ...lit('#ff6a1a', 1.7), at: [x, ...at(45 + l * 5, 10)] }); if (l === 2) s.limb([0, ...at(63, 10)], [0, ...at(71, 10)], [[0, 5, 5], [1, 5, 5]], { ...lit('#ff6a1a', 0.7), section: SECTION.round }); }) },
  drum: { gun: 0, part: 'mag', levels: [0, 1, 2].map((l) => (s, at) => { const x = l === 0 ? 0 : l === 1 ? 5.4 : -5.4, r = l ? 13 : 16; s.limb([x - 3, ...at(40, 27)], [x + 3, ...at(40, 27)], [[0, r, r], [1, r, r]], { cell: 'armour', tint: l ? DEEP : LEAF, section: SECTION.round }); s.limb([x - 3.6, ...at(40, 27)], [x + 3.6, ...at(40, 27)], [[0, 5, 5], [1, 5, 5]], { ...trim, section: SECTION.round }); }) },
  bounce: { gun: 0, levels: [0, 1].map((l) => (s, at) => { for (const a of [59, 62, 65]) s.limb([0, ...at(a + l * 8, 10)], [0, ...at(a + 1.4 + l * 8, 10)], [[0, 7, 7], [1, 7, 7]], { ...lit('#7dff3a', 0.9), section: SECTION.round }); }) },
  popper: { gun: 0, levels: [(s, at) => { s.limb([0, ...at(43, 17)], [0, ...at(59, 17)], [[0, 5, 5], [1, 5, 5]], { cell: 'armour', tint: under, section: SECTION.round }); s.limb([0, ...at(58, 17)], [0, ...at(63, 17)], [[0, 4.4, 4.4], [1, 1.4, 1.4]], { ...lit(PINK, 1), section: SECTION.round }); }, (s, at) => { for (const x of [4.6, -4.6]) s.limb([x, ...at(44, 15.5)], [x, ...at(56, 15.5)], [[0, 3.4, 3.4], [0.8, 3.4, 3.4], [1, 1, 1]], { ...lit(PINK, 0.7), section: SECTION.round }); }] },
  laststraw: { gun: 0, levels: [0, 1].map((l) => (s, at) => { const x = l ? -4.6 : 4.6; for (let i = 0; i < 3; i++) s.limb([x, ...at(20 + i * 4, 12)], [x * 1.25, ...at(17 + i * 4, 4 - i)], [[0, 1.6, 1.6], [1, 1.2, 1.2]], { cell: 'sinew', tint: '#ffd45a' }); s.box([1.6, 2.4, 13], { cell: 'cloth', tint: red, at: [x, ...at(24, 11)] }); }) },
  slipload: { gun: 0, levels: [0, 1].map((l) => (s, at) => { const x = l ? -4.4 : 4.4; for (const along of [30, 40]) s.limb([x - 0.8, ...at(along, 15)], [x + 0.8, ...at(along, 15)], [[0, 6, 6], [1, 6, 6]], { ...trim, section: SECTION.round }); s.box([1.2, 2, 15], { ...metal, at: [x, ...at(35, 13)] }); }) },
  bouquet: { gun: 1, levels: [0, 1, 2].map((l) => (s, at) => {
    if (l < 2) for (const x of [3.6, -3.6]) s.limb([x, ...at(43, 6.5 + l * 5)], [x, ...at(74, 6.5 + l * 5)], [[0, 3.2, 3.2], [1, 3.2, 3.2]], { cell: 'armour', tint: l ? '#6d6a7e' : STEEL, section: SECTION.round });
    else ring(s, 8, (a) => s.slab([[-1.4, 0], [1.4, 0], [2.8, 6], [0, 10], [-2.8, 6]], 0.8, { cell: 'bone', tint: PINK, glow: 0.2, at: [Math.sin(a) * 4.5, at(72, 7)[0] + Math.cos(a) * 4.5, at(72, 7)[1]], turn: [0, 0, -a], tip: -0.7 }));
  }) },
  quickhands: { gun: 1, levels: [0, 1, 2].map((l) => (s, at) => { for (let i = 0; i < 4; i++) { const x = l === 1 ? 4.4 : -4.4, along = l === 2 ? 5 + i * 3.4 : 28.5 + i * 3.3, down = l === 2 ? 14 : 7.5; s.limb([x, ...at(along, down + 3)], [x, ...at(along, down - 2)], [[0, 2.6, 2.6], [1, 2.6, 2.6]], { cell: 'plain', tint: '#d3222f', section: SECTION.round }); s.limb([x, ...at(along, down - 2)], [x, ...at(along, down - 3.4)], [[0, 2.8, 2.8], [1, 2.8, 2.8]], { ...trim, section: SECTION.round }); } }) },
  pepper: { gun: 1, levels: [(s, at) => { s.limb([0, ...at(64, 17)], [0, ...at(73, 13)], [[0, 5.5, 5.5], [0.5, 5, 5], [1, 1, 1]], { ...lit('#ff4a1a', 1), section: SECTION.round }); s.limb([0, ...at(62, 17)], [0, ...at(65, 17)], [[0, 2, 2], [1, 5, 5]], { cell: 'plain', tint: LEAF }); }, (s, at) => { for (const x of [2.8, -2.8]) s.box([0.9, 1.5, 26], { ...lit('#ff4a1a', 1.5), at: [x, ...at(58, 4.6)] }); }, (s, at) => { for (const x of [3.4, -3.4]) s.limb([x, ...at(66, 9)], [x * 1.5, ...at(80, 7)], [[0, 3, 3], [1, 0.4, 0.4]], { ...lit('#ffb13d', 1.4), section: SECTION.round }); }] },
  choke: { gun: 1, levels: [0, 1].map((l) => (s, at) => { s.limb([0, ...at(73 + l * 7, 6.5)], [0, ...at(80 + l * 7, 6.5)], [[0, 6, 6], [1, 5.6, 5.6]], { cell: 'armour', tint: DEEP, section: SECTION.round }); s.limb([0, ...at(78 + l * 7, 6.5)], [0, ...at(79.5 + l * 7, 6.5)], [[0, 7, 7], [1, 7, 7]], { ...trim, section: SECTION.round }); }) },
  tube: { gun: 1, levels: [(s, at) => { s.limb([0, ...at(64, 12)], [0, ...at(79, 12)], [[0, 5, 5], [0.9, 5, 5], [1, 3, 3]], { cell: 'armour', tint: LEAF, section: SECTION.round }); }, (s, at) => { for (const x of [4.6, -4.6]) s.limb([x, ...at(36, 13)], [x, ...at(48, 13)], [[0, 4, 4], [1, 4, 4]], { cell: 'armour', tint: LEAF, section: SECTION.round }); }] },
  quickdraw: { gun: 1, levels: [0, 1].map((l) => (s, at) => { const x = l ? -4 : 4; s.slab([[0, 0], [9, 3], [7, 5.5], [10, 8], [0, 7]], 0.8, { cell: 'bone', tint: '#8fe6ff', glow: 0.3, at: [x, ...at(16, 10)], turn: [0, Math.PI / 2, 0] }); s.limb([x - 0.5, ...at(16, 7)], [x + 0.5, ...at(16, 7)], [[0, 4, 4], [1, 4, 4]], { ...trim, section: SECTION.round }); }) },
  closetalker: { gun: 1, levels: [(s, at) => { for (const x of [2, -2]) { s.box([3, 4, 1.4], { cell: 'plain', tint: '#ffffff', at: [x, ...at(74, 3)] }); s.box([1.2, 2, 1.8], { cell: 'plain', tint: '#17131d', at: [x * 0.8, ...at(74.4, 3.4)] }); } }, (s, at) => { for (let i = 0; i < 5; i++) { const x = -4 + i * 2; s.limb([x, ...at(73, 10)], [x, ...at(75, 13.5)], [[0, 1.8, 1.8], [1, 0.1, 0.1]], { cell: 'bone', tint: '#f3e6bd' }); } }] },
  mulcher: { gun: 1, levels: [0, 1].map((l) => (s, at) => { const x = l ? -5 : 5; s.limb([x - 1.4, ...at(46, 10)], [x + 1.4, ...at(46, 10)], [[0, 9, 9], [1, 9, 9]], { cell: 'armour', tint: DEEP, section: SECTION.round }); ring(s, 5, (a) => { const [y, z] = at(46, 10); s.limb([x, y + Math.sin(a) * 3.6, z + Math.cos(a) * 3.6], [x, y + Math.sin(a + 0.35) * 7, z + Math.cos(a + 0.35) * 7], [[0, 1.8, 1.8], [1, 0.2, 0.2]], metal); }); }) },
  secondwind: { gun: 2, levels: [0, 1].map((l) => (s, at) => { for (const x of l ? [6.5, -6.5] : [3, -3]) s.slab([[0, 0], [2.4, 3], [1.6, 11], [-1.6, 11], [-2.4, 3]], 0.7, { cell: 'cloth', tint: l ? '#8fe6ff' : white, glow: 0.2, at: [x, ...at(16, l ? 8 : 5)], turn: [1.9, x * 0.05, 0] }); }) },
  mint: { gun: 2, levels: [(s, at) => { for (const [x, along, t] of [[3.5, 32, -0.7], [-3.5, 35, 0.7], [0, 29, 0]]) s.slab(LEAFSHAPE(6, 9), 0.8, { cell: 'cloth', tint: '#5fe0a0', glow: 0.25, at: [x, ...at(along, 3)], turn: [0.3, 0, t], peak: 0.8 }); }] },
  tank: { gun: 2, levels: [0, 1].map((l) => (s, at) => { const x = l ? -8 : 8; s.limb([x, ...at(18, 9)], [x, ...at(36, 9)], [[0, 4, 4], [0.15, 7.5, 7.5], [0.85, 7.5, 7.5], [1, 4, 4]], { cell: 'armour', tint: white, section: SECTION.round }); s.limb([x, ...at(25, 9)], [x, ...at(29, 9)], [[0, 7.9, 7.9], [1, 7.9, 7.9]], { ...lit('#4fd0ff', 1.3), section: SECTION.round }); }) },
  coil: { gun: 2, levels: [0, 1, 2].map((l) => (s, at) => s.limb([0, ...at(37 + l * 4.4, 11)], [0, ...at(39 + l * 4.4, 11)], [[0, 17, 18], [1, 17, 18]], { ...lit('#4fd0ff', 1), section: SECTION.slabbed })) },
  bell: { gun: 2, part: 'nozzle', levels: [0, 1, 2].map((l) => (s, at) => ring(s, 7, (a) => { const b = a + l * 0.45, r = 7.5 + l * 0.6; s.slab([[-2.6, 0], [2.6, 0], [4.6, 8 + l], [0, 13 + l * 2], [-4.6, 8 + l]], 1, { cell: 'bone', tint: [gold, '#ff9a3a', PINK][l], at: [Math.sin(b) * r, at(63 - l * 2, 10)[0] + Math.cos(b) * r, at(63 - l * 2, 10)[1]], turn: [0, 0, -b], tip: -0.95 + l * 0.12, peak: 0.6 }); })) },
  frost: { gun: 2, levels: [0, 1].map((l) => (s, at) => { for (const [x, along, h] of [[0, 50, 11], [3, 46, 8], [-3, 47, 7], [2, 54, 6]]) { const y = l ? 19 : 3.5, up = l ? h * 0.8 : -h; s.limb([x, ...at(along, y)], [x * 1.7, ...at(along - 3, y + up)], [[0, 4, 4], [0.6, 2.6, 2.6], [1, 0.1, 0.1]], { ...lit(ICE, 0.7), section: SECTION.edge }); } }) },
  pollen: { gun: 2, levels: [0, 1].map((l) => (s, at) => { for (const [x, along] of [[6.5, 46], [6.5, 52], [6.5, 40]]) s.limb([l ? -x : x, ...at(along, 16)], [l ? -x - 3 : x + 3, ...at(along, 17)], [[0, 3, 3], [0.5, 6, 6], [1, 3, 3]], { ...lit('#ffd42a', 0.8), section: SECTION.round }); }) },
  gust: { gun: 2, levels: [(s, at) => { const [y, z] = at(24, -4); ring(s, 5, (a) => s.slab([[-1.2, 0], [1.2, 0], [3, 7], [-1, 8]], 0.6, { ...metal, at: [0, y, z], turn: [0, 0, -a], tip: 0.25 })); s.limb([0, y, z - 1.5], [0, y, z + 1.5], [[0, 3.6, 3.6], [1, 3.6, 3.6]], { ...lit('#4fd0ff'), section: SECTION.round }); s.limb([0, ...at(24, 2)], [0, y, z], [[0, 2, 2], [1, 2, 2]], metal); }] },
};

// ---------- Putting them on ----------
/** Makes one mesh per { key: draw }, all with the same paint. */
function mould(density, pieces) {
  const s = new Sculpt(density);
  for (const [name, draw, flip] of pieces) { s.joint(name, null, [0, 0, 0]); s.flip = flip ? -1 : 1; draw(s); s.flip = 1; }
  return s.finish();
}
let growth = null, bolted = null;
const gear = {};

/** One gadget, ready to add to a scene. */
export function buildGear(id) {
  const { root, material } = (gear[id] ??= mould(60, [['all', GEAR[id]]]))(skin({ rim: '#6a6488', clear: 0 }));
  root.userData.material = material;
  return root;
}
export const FLOATS = new Set(['perfume', 'whatsapp', 'bee', 'petals', 'cloud']);

/** Everything that can grow on one PlayerFigure. set(levels) shows what has been picked. */
export class Outfit {
  constructor(figure, clear = 1) {
    this.figure = figure;
    this.pieces = {}; this.paint = {}; // pieces[id][level - 1]: the meshes of that level
    if (!growth) {
      growth = {};
      for (const [id, levels] of Object.entries(GROWTH)) growth[id] = mould(44, levels.flatMap((joints, l) => Object.entries(joints).flatMap(([joint, draw]) =>
        joint.endsWith('*') ? [[`${l} ${joint.slice(0, -1)}L`, draw, false], [`${l} ${joint.slice(0, -1)}R`, draw, true]] : [[`${l} ${joint}`, draw, false]])));
    }
    for (const [id, make] of Object.entries(growth)) {
      const { joints } = make(this.paint[id] = skin({ rim: '#6a6488', clear }));
      this.pieces[id] = GROWTH[id].map(() => []);
      for (const [name, mesh] of Object.entries(joints)) { const [l, joint] = name.split(' '); figure.joints[joint].add(mesh); this.pieces[id][l].push(mesh); }
    }
    for (const [id, [joint, at, turn, size]] of Object.entries(WORN)) {
      const g = buildGear(id);
      g.position.set(...at); g.rotation.set(...turn); g.scale.setScalar(size);
      const holder = new THREE.Group(); // so it can be made to pop without losing its size
      holder.add(g); figure.joints[joint].add(holder);
      this.pieces[id] = [[holder]]; this.paint[id] = g.userData.material;
    }
    this.guns = new Bolts(figure.guns, clear);
    this.set({});
  }
  set(levels, loadout = null) {
    if (loadout) this.figure.rack.equip(loadout);
    for (const [id, list] of Object.entries(this.pieces)) list.forEach((meshes, l) => { for (const m of meshes) { m.visible = (levels[id] ?? 0) > l; m.scale.setScalar(1); } });
    this.guns.set(levels);
  }
  /** The newest pieces of an upgrade at this level, for making them pop. */
  latest(id, level) { const list = this.pieces[id] ?? this.guns.pieces[id]; return list?.[Math.min(level, list.length) - 1] ?? []; }
  flash(id, k) { const m = this.paint[id] ?? this.guns.paint[id]; if (m) m.userData.flash.value = k; }
}

// Drawn on the first three guns. On another one these keep their distance to the muzzle, and the rest to the grip.
const AT_MUZZLE = new Set(['seeds', 'bounce', 'choke', 'pepper', 'bell', 'tube', 'closetalker']);
const DRAWN = [72, 75, 65]; // how far along the muzzle is on those three
/** Everything that can be bolted to the guns someone carries (Rack.guns). */
export class Bolts {
  constructor(guns, clear = 0) {
    this.guns = guns; this.pieces = {}; this.paint = {};
    const place = (gun) => (along, down) => [16 - down, DRAWN[gun] - along];
    if (!bolted) { bolted = {}; for (const [id, { gun, levels }] of Object.entries(BOLTED)) bolted[id] = mould(1, levels.map((draw, l) => [String(l), (s) => draw(s, place(gun))])); }
    for (const [id, { gun, part, levels }] of Object.entries(BOLTED)) {
      const { joints } = bolted[id](this.paint[id] = skin({ rim: '#4a4460', clear }));
      this.pieces[id] = levels.map((_, l) => {
        const holder = new THREE.Group(), mesh = joints[l];
        mesh.scale.setScalar(PIXEL);
        holder.add(mesh);
        Object.assign(holder.userData, { gun, part, muzzle: AT_MUZZLE.has(id) });
        return [holder];
      });
    }
    this.set({});
  }
  /** Shows what has been picked, on whatever guns are in the slots now. */
  set(levels) {
    for (const [id, list] of Object.entries(this.pieces)) list.forEach(([m], l) => {
      const { gun: slot, part, muzzle } = m.userData, g = this.guns[slot], home = g.parts[part] ?? g.model;
      if (m.parent !== home) home.add(m);
      const drawn = weapon[START[slot]];
      if (part === 'mag') m.position.set(0, (drawn.mag[2] - g.info.mag[2]) * PIXEL, (g.right - DRAWN[slot] + drawn.mag[1] - g.info.mag[1]) * PIXEL);
      else m.position.set(0, muzzle ? (drawn.barrel - g.info.barrel) * PIXEL : 0, muzzle ? 0 : (g.right - DRAWN[slot]) * PIXEL);
      m.visible = (levels[id] ?? 0) > l && !g.info.skip?.includes(id);
      m.scale.setScalar(1);
    });
  }
}

/** Thorns and plates for the hands you see behind your own gun. */
export function dressHands(arms) {
  const draw = [
    (s) => { for (const a of [0.5, -0.5, 1.5, -1.5]) s.slab([[-3.4, -22], [3.4, -22], [4.6, -5], [0, 4], [-4.6, -5]], 2, { cell: 'bone', tint: DEEP, peak: 1, at: [Math.sin(a) * 8.4, Math.cos(a) * 8.4, 17], turn: [0, 0, -a], tip: -Math.PI / 2 + 0.08 }); },
    (s) => { for (const [a, z] of [[0, 20], [0.8, 27], [-0.8, 27], [0, 35]]) s.limb([Math.sin(a) * 7, Math.cos(a) * 7, z], [Math.sin(a) * 17, Math.cos(a) * 17, z + 6], [[0, 4, 4], [1, 0.2, 0.2]], { cell: 'bone', tint: '#e9d9a8', section: SECTION.edge }); },
    (s) => { for (const [a, z] of [[0.4, 13], [-0.4, 13], [1.4, 18], [-1.4, 18]]) s.limb([Math.sin(a) * 7, Math.cos(a) * 7, z], [Math.sin(a) * 14, Math.cos(a) * 14, z - 7], [[0, 3.4, 3.4], [1, 0.2, 0.2]], { cell: 'bone', tint: '#e9d9a8', section: SECTION.edge }); },
    (s) => s.limb([0, 0, 13], [0, 0, 15.5], [[0, 17, 17], [1, 17, 17]], { ...lit(red, 1.4), section: SECTION.round }),
  ];
  const paint = skin({ rim: '#4a4460', clear: 0 }), make = mould(1, draw.map((d, l) => [String(l), d])), sets = [];
  for (const [arm, x, y] of [[arms.left, -1, -4.4], [arms.right, 2.6, -0.5]]) {
    const { joints } = make(paint), group = new THREE.Group();
    group.scale.setScalar(PIXEL); group.position.set(x * PIXEL, y * PIXEL, 0);
    group.add(...Object.values(joints));
    arm.add(group);
    sets.push(joints);
  }
  const set = (level) => { for (const joints of sets) for (const [l, mesh] of Object.entries(joints)) mesh.visible = level > l; };
  set(0);
  return set;
}
