// What the Landlord looks like: a crooked town house with a monocle, a moustache and a top hat that is only resting there.
// It has a boiler for a belly, the red carpet for a tongue, trousers, boots, and two small arms for telling you off.
// Built with sculpt.js, in the units of landlord.js. Looks only: what can be shot and what hurts is there.
import * as THREE from 'three';
import { BALL, EYE, HIP, VENT } from './landlord.js';
import { curve } from './bossmodel.js';
import { Glide } from './glide.js';
import { BossView } from './bossview.js';
import { Sculpt, SECTION, bend, skin } from './sculpt.js';

const BRICK = '#8a4a44', PLASTER = '#c2a67c', TIMBER = '#3f2c2a', IRON = '#6f6880', DARK = '#3a3344', SLATE = '#4f5a78', BRASS = '#d09a34', TOOTH = '#e2d4b4', LAMP = '#ffc24a', FLESH = '#8e1622', WEAK = '#7dff3a', FELT = '#332a3e', CLOTH = '#46507c', SOCK = '#d8c8a8';
const DENSITY = 9, LONG = 10;
const brick = { tint: BRICK, cell: 'scorched' }, plaster = { tint: PLASTER, cell: 'bone' }, timber = { tint: TIMBER, cell: 'ribbed' }, iron = { tint: IRON, cell: 'armour' }, dark = { tint: DARK, cell: 'armour' }, slate = { tint: SLATE, cell: 'armour' }, brass = { tint: BRASS, cell: 'armour' };
const felt = { tint: FELT, cell: 'cloth' }, red = { tint: '#b3202c', cell: 'cloth' }, glove = { tint: '#e8dcc4', cell: 'cloth' }, wood = { tint: '#7a5236', cell: 'ribbed' };
const hose = { tint: DARK, cell: 'ribbed', section: SECTION.round }, fang = { tint: TOOTH, cell: 'bone', shade: [0.75, 1.1] }, lamp = { tint: LAMP, cell: 'plain', glow: 1.25 };
const CIRCLE = Array.from({ length: 12 }, (_, i) => [Math.sin((i / 12) * Math.PI * 2), Math.cos((i / 12) * Math.PI * 2)]);
const ARM = 3.8, FLOOR = 7.2; // half an arm; where the crooked upper floor starts
const LETTERS = { R: '110101110101101', E: '111100110100111', N: '101111111101101', T: '111010010010010' };

/** A window with a frame and a light in it, facing +z, or +x for the walls at the sides. */
function pane(s, x, y, z, w, h, aside = false, boards = false) {
  const turn = [0, aside ? Math.PI / 2 : 0, 0], out = (k) => (aside ? [x + k, y, z] : [x, y, z + k]), box = [[-w, -h], [w, -h], [w * 0.92, h], [-w, h * 1.12]];
  s.slab(box.map(([a, b]) => [a * 1.35, b * 1.25]), 0.35, { ...timber, at: out(0), turn });
  s.slab(box, 0.3, { ...(boards ? { tint: '#160d12', cell: 'plain' } : lamp), at: out(0.15), turn, bevel: 0.02 });
  if (boards) for (const k of [0.45, -0.35]) s.box(aside ? [0.3, 0.45, w * 2.9] : [w * 2.9, 0.45, 0.3], { ...wood, at: [out(0.35)[0], y + k * h, out(0.35)[2]], turn: aside ? [k * 0.5, 0, 0] : [0, 0, k * 0.5] });
  else for (const size of [[w * 2, 0.16], [0.16, h * 2]]) s.box(aside ? [0.12, size[1], size[0]] : [size[0], size[1], 0.12], { ...timber, at: out(0.34) });
}

function sculptHouse() {
  const s = new Sculpt(DENSITY);
  s.joint('house', null, [0, 0, 0]);
  // A pot belly: the boiler, straining at its bands, with a gauge and the burner underneath.
  s.loft([[-3, 3.4, 3.4], [-2.3, 7, 6.6], [-0.9, 10.8, 9.8], [0.6, 12.2, 11], [1.6, 11.8, 10.6]], { ...dark, section: CIRCLE, shade: [0.7, 1.1] });
  for (const [y, w, d] of [[-1.5, 9.6, 8.8], [0.2, 12.3, 11.1]]) s.loft([[y - 0.25, w, d], [y + 0.25, w + 0.4, d + 0.4]], { ...brass, section: CIRCLE });
  s.loft([[-3.5, 3.4, 3.4], [-2.9, 4.2, 4.2]], { ...iron, section: CIRCLE });
  s.loft([[-3.6, 2.9, 2.9], [-3.4, 3, 3]], { tint: '#ff7a24', cell: 'scorched', glow: 1.4, section: CIRCLE });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; s.limb([Math.sin(a) * 1.9, -3.2, Math.cos(a) * 1.9], [Math.sin(a) * 1.5, -4.5, Math.cos(a) * 1.5], [[0, 0.6, 0.7], [1, 0.08, 0.08]], fang); }
  s.limb([0, -0.7, 4.7], [0, -0.9, 5.7], [[0, 2.2, 2.2], [1, 2, 2]], { ...brass, section: CIRCLE });
  s.limb([0, -0.88, 5.6], [0, -0.92, 5.78], [[0, 1.6, 1.6], [1, 1.6, 1.6]], { ...lamp, section: CIRCLE });
  s.box([0.16, 0.9, 0.12], { ...dark, at: [0.2, -0.7, 5.85], turn: [0, 0, -0.7] });
  // Ground floor: bricks, bulging where the mouth is.
  s.loft([[1.1, 11.4, 10], [1.8, 12.8, 11.4], [4.4, 12.4, 11.2], [7.3, 11.4, 10.2]], { ...brick, shade: [0.65, 1.05] });
  s.both((side) => {
    for (const z of [5, -5]) for (let i = 0; i < 4; i++) s.box([1.9 - (i % 2) * 0.5, 1.2, 1.9 - (i % 2) * 0.5], { tint: '#8d8794', cell: 'bone', at: [5.7 - i * 0.12, 2.1 + i * 1.45, z * (1 - i * 0.012)] }); // corner stones
    s.limb([HIP.x - 1.6, HIP.y - 1, HIP.z - 1.2], [HIP.x + 0.7, HIP.y - 1, HIP.z + 0.5], [[0, 3.6, 3.6], [0.7, 3.4, 3.4], [1, 2.6, 2.6]], { ...iron, section: CIRCLE });
    s.limb([HIP.x - 1.6, HIP.y - 1, -HIP.z + 1.2], [HIP.x + 0.7, HIP.y - 1, -HIP.z - 0.5], [[0, 3.6, 3.6], [0.7, 3.4, 3.4], [1, 2.6, 2.6]], { ...iron, section: CIRCLE });
    pane(s, 6.15, 4.6, 1.9, 0.8, 1.1, true); pane(s, 6.15, 4.5, -1.9, 0.8, 1.1, true, true);
    pane(s, 4.55, 4.5, 5.6, 0.62, 1);
    curve(s, [[3.2, 1.2, -5.2, 1.3], [4.6, 4, -6.3, 1.2], [3.6, 7.5, -6.2, 1.2]], hose);
    curve(s, [[2.2, 0.2, 5, 1], [3.8, -1.6, 4.4, 1.2], [5.2, 0.6, 3.4, 1.2]], { tint: FLESH, cell: 'sinew' });
    if (side > 0) curve(s, [[5.9, 7, 5.3, 0.65], [6.4, 4.4, 5.6, 0.65], [5.7, 1, 5, 0.8]], hose);
  });
  // Shutters on the two front windows: they clap when it is upset.
  s.both((side, n) => {
    s.joint('shut' + n, 'house', [5.45 * side, 4.5, 5.85]);
    s.slab([[0, -1.2], [1.25, -1.1], [1.2, 1.35], [0, 1.2]], 0.25, { ...wood, tint: '#3f6a5a' });
    for (const y of [-0.6, 0, 0.6]) s.box([0.9, 0.18, 0.2], { tint: '#2b4a40', cell: 'plain', at: [0.6, y, 0.12] });
  });

  // The front door: a throat with teeth above, a drawbridge for a jaw and the red carpet for a tongue.
  s.joint('throat', 'house', [0, 3.6, 5.2]);
  s.box([5, 4, 1], { tint: '#ff7a24', cell: 'scorched', glow: 0.9 });
  for (const x of [-2.9, 2.9]) s.limb([x, -2.2, 0.5], [x, 2.3, 0.5], [[0, 1.3, 2], [0.12, 0.9, 1.7], [0.88, 0.9, 1.7], [1, 1.3, 2]], { tint: '#8d8794', cell: 'bone' });
  s.box([7, 0.9, 2.2], { tint: '#8d8794', cell: 'bone', at: [0, 2.5, 0.6] });
  [[-2, 1.2], [-1.2, 1.5], [-0.36, 2.3], [0.5, 2.2], [1.35, 1.1], [2.05, 1.5]].forEach(([x, long], i) => s.limb([x, 2.2, 1], [x + 0.05, 2.2 - long, 1.15], [[0, 0.8, 0.5], [0.8, 0.76, 0.45], [1, 0.6, 0.3]], i === 4 ? brass : fang)); // two front teeth and a gold one
  s.joint('jaw', 'house', [0, 1.7, 5.9]);
  s.slab([[-2.6, 0], [2.6, 0], [2.4, 3.4], [-2.4, 3.4]], 0.6, { ...wood, at: [0, 0, 0.1] });
  for (const y of [0.7, 2.6]) s.box([5.3, 0.45, 0.4], { ...iron, at: [0, y, 0.45] });
  s.limb([1.4, 1.8, 0.4], [1.4, 1.8, 0.95], [[0, 0.4, 0.4], [0.5, 0.75, 0.75], [1, 0.5, 0.5]], { ...brass, section: SECTION.round });
  s.box([1.7, 0.5, 0.3], { ...brass, at: [-0.5, 1.7, 0.45] }); // letterbox
  for (const [x, long] of [[-1.9, 1.1], [-0.9, 0.7], [0.1, 1], [1.1, 0.7], [1.9, 1.3]]) s.limb([x, 3.2, 0.1], [x, 3.3 + long, -0.1], [[0, 0.7, 0.5], [0.7, 0.55, 0.4], [1, 0.3, 0.2]], fang);
  s.joint('tongue', 'house', [0, 2.1, 5.4]);
  s.box([2.5, 0.22, 2.7], { ...red, at: [0, 0, 1.35] }); s.both(() => s.box([0.25, 0.26, 2.7], { ...brass, at: [1.12, 0, 1.35] }));
  s.joint('tongue2', 'tongue', [0, 0, 2.65]);
  s.box([2.5, 0.22, 2.5], { ...red, at: [0, 0, 1.25] }); s.both(() => s.box([0.25, 0.26, 2.5], { ...brass, at: [1.12, 0, 1.25] }));
  for (let i = 0; i < 6; i++) s.limb([-1.05 + i * 0.42, 0, 2.45], [-1.1 + i * 0.44, -0.05, 3.1], [[0, 0.22, 0.16], [1, 0.05, 0.05]], brass);
  // A moustache you could sweep a street with.
  s.both((side, n) => {
    s.joint('tache' + n, 'house', [0.1 * side, 6.45, 6.35]);
    curve(s, [[0, 0.1, 0, 0.9], [1.5, -0.5, 0.75, 1.65], [3.3, -0.55, 0.75, 1.4], [4.9, 0.3, 0.25, 0.95], [5.5, 1.5, 0, 0.6], [4.8, 2.25, 0, 0.1]], { tint: '#cfc4b8', cell: 'sinew', shade: [0.7, 1.2] }, 0.8);
    curve(s, [[0.3, -0.35, 0.5, 0.8], [1.9, -1.15, 1, 0.9], [3.4, -1.2, 0.7, 0.1]], { tint: '#a89c98', cell: 'sinew' }, 0.8);
  });

  // Upper floor: timber and plaster, wider than what carries it, and not quite straight.
  s.joint('upper', 'house', [0, FLOOR, 0], [0, 0.05, -0.035]);
  s.loft([[-0.35, 14, 12.6], [0.35, 14.3, 13]], timber);
  s.loft([[0.2, 13.2, 11.9], [3, 13, 11.7], [5.7, 13.8, 12.5]], { ...plaster, shade: [0.65, 1.05] });
  s.loft([[5.4, 14.2, 12.8], [6, 14.6, 13.2]], timber);
  s.both(() => {
    for (const z of [6, -6]) { s.limb([6.5, 0, z], [6.8, 5.7, z * 1.03], [[0, 0.95, 0.95], [1, 0.95, 0.95]], timber); s.limb([3.7, 0.2, z * 0.985], [6.4, 5.5, z * 1.02], [[0, 0.6, 0.5], [1, 0.6, 0.5]], timber); }
    s.limb([3.5, 5.6, 6.05], [3.7, 0.2, 5.95], [[0, 0.6, 0.5], [1, 0.6, 0.5]], timber);
    for (const z of [-3.2, 0, 3.2]) s.limb([6.62, 0.2, z], [6.85, 5.5, z], [[0, 0.5, 0.6], [1, 0.5, 0.6]], timber);
    pane(s, 6.6, 3, 1.6, 0.75, 1.25, true); pane(s, 6.6, 3, -1.6, 0.75, 1.25, true);
    pane(s, 5.2, 2.6, 6, 0.6, 1);
    s.limb([5.6, -0.2, 4.6], [4.6, -2.3, 4.2], [[0, 1, 1], [1, 0.5, 0.5]], timber); // brackets under the overhang
    s.limb([5.6, -0.2, -4.6], [4.6, -2.3, -4.2], [[0, 1, 1], [1, 0.5, 0.5]], timber);
  });
  // The big round window: an eye behind a monocle, chain and all.
  const E = EYE.y - FLOOR;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, b = a + Math.PI / 7;
    s.limb([Math.sin(a) * 2.85, E + Math.cos(a) * 2.85, 6.55], [Math.sin(b) * 2.85, E + Math.cos(b) * 2.85, 6.55], [[-0.06, 0.7, 1.7], [1.06, 0.7, 1.7]], brass);
  }
  s.limb([0, E, 5.6], [0, E, 6.35], [[0, 5.2, 5.2], [1, 5.2, 5.2]], { tint: '#160d12', cell: 'plain', section: CIRCLE });
  curve(s, [[2.9, E - 0.4, 7, 0.32], [4.2, E - 2.4, 7.3, 0.28], [5.6, E - 1.8, 7, 0.28], [6.5, E + 0.4, 6.2, 0.28]], { ...brass, section: SECTION.round });
  s.joint('eye', 'upper', [0, E, 6.4]);
  s.limb([0, 0, 0], [0, 0, 0.5], [[0, 4.6, 4.6], [0.6, 4.4, 4.4], [1, 3, 3]], { tint: LAMP, cell: 'scorched', glow: 1.4, section: CIRCLE });
  s.joint('pupil', 'eye', [0, 0, 0.45]);
  s.limb([0, 0, 0], [0, 0, 0.3], [[0, 1.8, 2.1], [1, 1.2, 1.6]], { tint: '#1a0a08', cell: 'plain', section: CIRCLE });
  s.box([0.4, 0.4, 0.1], { tint: '#fff6d8', cell: 'plain', glow: 1, at: [0.35, 0.45, 0.32] });
  s.joint('lid', 'upper', [0, E + 2.55, 6.98]); // a roller blind, pulled down as far as it is annoyed
  s.slab(CIRCLE.map(([x, y]) => [x * 2.55, y * 2.55 - 2.55]), 0.2, { tint: '#93664c', cell: 'ribbed', bevel: 0.02 });
  s.both((side, n) => { // eyebrows
    s.joint('brow' + n, 'upper', [0.5 * side, E + 3.35, 6.9]);
    curve(s, [[-0.3, 0, 0, 0.9], [1.6, 0.35, 0.35, 1.25], [3.4, 0.3, 0.1, 0.9], [4.4, -0.35, -0.1, 0.2]], { tint: '#cfc4b8', cell: 'sinew', shade: [0.8, 1.2] }, 0.9);
  });
  // The sign outside. It swings.
  s.joint('bracket', 'upper', [-6.8, 0.6, 4.6]);
  s.limb([0.4, 0, 0], [-4.9, 0.4, 0], [[0, 0.5, 0.5], [1, 0.35, 0.35]], iron); s.limb([0.3, -1.6, 0], [-3, 0.2, 0], [[0, 0.35, 0.35], [1, 0.35, 0.35]], iron);
  s.joint('sign', 'bracket', [-2.7, 0.1, 0]);
  s.both(() => s.limb([1.5, 0, 0], [1.5, -0.9, 0], [[0, 0.16, 0.16], [1, 0.16, 0.16]], iron));
  s.slab([[-2.2, -2.9], [2.2, -3.05], [2.2, -0.8], [-2.2, -0.75]], 0.4, { tint: '#efe2c0', cell: 'bone' });
  [...'RENT'].forEach((c, i) => [...LETTERS[c]].forEach((on, k) => { if (+on) s.box([0.29, 0.29, 0.5], { tint: '#b3202c', cell: 'plain', at: [-1.68 + i * 1.03 + (k % 3) * 0.27, -1.25 - Math.floor(k / 3) * 0.3, 0.06] }); }));

  // Roof: rows of slates, dormers for frown lines and a chimney that has seen better days.
  s.joint('roof', 'upper', [0, 5.9, 0], [0, -0.04, 0.05]);
  s.loft([[0, 15.8, 14.4], [0.4, 15.8, 14.4], [3.6, 9.2, 8.4], [4.7, 7.6, 7]], { ...slate, shade: [0.65, 1] });
  s.rng.next();
  for (let row = 0; row < 3; row++) {
    const y = 0.6 + row * 1.15, w = 7.6 - row * 1.12, d = 6.9 - row * 1.02, n = 6 - row;
    for (let i = 0; i < n; i++) {
      const x = -w + (w * 2 * (i + 0.5)) / n, wide = (w * 2) / n, jag = ((i * 7 + row * 3) % 5) * 0.09;
      const tile = [[-wide * 0.47, 1.2], [wide * 0.47, 1.2], [wide * 0.45, -0.3 - jag], [0, -0.75 - jag], [-wide * 0.45, -0.3]];
      const how = { tint: (i + row) % 4 ? SLATE : '#66708c', cell: 'armour', bevel: 0.05 };
      s.slab(tile, 0.3, { ...how, at: [x, y, d + 0.12], turn: [-0.75, 0, 0] }); s.slab(tile, 0.3, { ...how, at: [x, y, -d - 0.12], turn: [0.75, Math.PI, 0], });
    }
  }
  s.both(() => { for (let row = 0; row < 3; row++) s.limb([7.7 - row * 1.12, 0.35 + row * 1.15, -6.4 + row], [7.7 - row * 1.12, 0.35 + row * 1.15, 6.4 - row], [[0, 0.5, 0.9], [1, 0.5, 0.9]], { ...slate, tint: row % 2 ? '#66708c' : SLATE }); });
  s.both(() => {
    s.limb([4.6, 0.6, 5.2], [4.5, 2.7, 5.2], [[0, 3, 3.8], [0.6, 2.8, 3.4], [1, 0.3, 3.6]], { ...slate, section: SECTION.square });
    pane(s, 4.6, 1.2, 6.95, 0.6, 0.55);
    for (const z of [6.6, -6.6]) curve(s, [[7.3, 0.2, z, 0.9], [8.6, 0.7, z * 1.12, 0.75], [9, 2, z * 1.18, 0.08]], brass); // gutters that end in hooks
  });
  s.joint('stack', 'roof', [5, 2, -3.2], [0.06, 0, -0.16]);
  s.limb([0, -1.4, 0], [0, 2.6, 0], [[0, 2.4, 2.4], [1, 2.2, 2.2]], brick); s.limb([0, 2.5, 0], [0, 5.4, 0.1], [[0, 2.2, 2.2], [0.8, 2.1, 2.1], [0.82, 2.8, 2.8], [1, 2.8, 2.8]], brick);
  for (const x of [-0.6, 0.6]) s.limb([x, 5.2, 0.1], [x * 1.2, 6.6, 0.1], [[0, 0.9, 0.9], [1, 1.1, 1.1]], { tint: '#a85a3a', cell: 'plain', section: SECTION.round });
  // Washing day.
  s.joint('wash', 'roof', [0, 0.3, -8]);
  s.limb([-6.6, 0.3, 0], [6.6, 0.3, 0], [[0, 0.14, 0.14], [1, 0.14, 0.14]], { tint: '#d8c8a8', cell: 'plain' }); s.both(() => s.limb([6.4, 0.3, 1.8], [6.5, 0.3, -0.2], [[0, 0.4, 0.4], [1, 0.3, 0.3]], iron));
  s.slab([[-1.7, 0], [1.7, 0], [1.9, -2.1], [0.5, -2.2], [0, -1.2], [-0.5, -2.2], [-1.9, -2.1]], 0.2, { tint: '#f0e6d0', cell: 'cloth', at: [-0.4, 0.2, 0], turn: [0, Math.PI, 0], bevel: 0.02 });
  for (const [x, y] of [[-1.5, -0.8], [0.7, -0.7], [-1.6, -1.6], [0.9, -1.7]]) s.box([0.42, 0.42, 0.3], { tint: '#d8283c', cell: 'plain', at: [x, y + 0.2, -0.05], turn: [0, 0, 0.785] });
  s.both(() => { s.slab([[-0.5, 0], [0.5, 0], [0.5, -1.9], [1.2, -2.3], [1, -2.9], [-0.4, -2.7]], 0.2, { tint: SOCK, cell: 'cloth', at: [4.4, 0.2, 0], bevel: 0.02 }); for (const y of [-0.5, -1.2]) s.box([1.05, 0.3, 0.26], { ...red, at: [4.4, y + 0.2, 0] }); });

  // The hat is only resting there.
  s.joint('hat', 'roof', [0, 4.5, 0], [0, 0.1, -0.12]);
  s.loft([[-0.2, 10.4, 9.6], [0.15, 11.4, 10.6], [0.6, 10.8, 10]], { ...felt, section: CIRCLE });
  s.loft([[0.4, 7, 6.6], [2.4, 6.3, 5.9], [5.6, 7.3, 6.9], [6.1, 7.7, 7.3], [6.35, 7.2, 6.8]], { ...felt, section: CIRCLE, shade: [0.8, 1.35] });
  s.loft([[0.6, 7.2, 6.8], [2, 6.75, 6.35]], { ...red, section: CIRCLE });
  s.slab([[-0.9, -1.1], [0.9, -1.1], [1, 1.1], [-0.9, 1.2]], 0.2, { tint: '#efe2c0', cell: 'bone', at: [1.7, 1.9, 3.15], turn: [-0.05, 0.3, -0.18] }); // an unpaid bill in the band
  for (const y of [0.5, 0, -0.5]) s.box([1.1, 0.16, 0.2], { tint: '#b3202c', cell: 'plain', at: [1.72, 1.9 + y, 3.24], turn: [-0.05, 0.3, -0.18] });
  s.slab([[-1.2, -0.5], [0.2, -0.7], [0.9, 0.3], [-0.7, 0.9]], 0.25, { tint: CLOTH, cell: 'cloth', at: [-2.3, 4.2, 2.65], turn: [0, -0.6, 0.2] }); // a patch

  // Arms out of drainpipe, far too small, in very clean gloves.
  s.both((side, n) => {
    s.joint('arm' + n, 'house', [6.3 * side, 6.2, 3.6], [0, 0, 0.25 * side]);
    s.limb([-0.9, 0, 0], [0.6, 0, 0], [[0, 2, 2], [0.6, 2, 2], [1, 1.2, 1.2]], { ...brass, section: CIRCLE });
    s.limb([0, 0.2, 0], [0, -ARM, 0], [[0, 1, 1], [0.8, 0.9, 0.9], [0.82, 1.3, 1.3], [1, 1.3, 1.3]], hose);
    s.joint('fore' + n, 'arm' + n, [0, -ARM, 0]);
    s.limb([0, 0.3, 0], [0, -ARM * 0.8, 0], [[0, 0.9, 0.9], [1, 0.8, 0.8]], hose);
    s.limb([0, -ARM * 0.62, 0], [0, -ARM * 0.95, 0], [[0, 1.2, 1.2], [0.3, 1.9, 1.9], [1, 1.8, 1.8]], { ...felt, tint: CLOTH, section: CIRCLE });
    s.joint('hand' + n, 'fore' + n, [0, -ARM, 0]);
    s.limb([0, 0.4, 0], [0, -1.7, 0], [[0, 1.2, 1], [0.3, 1.8, 1.2], [1, 2, 1.1]], glove);
    for (let i = 0; i < 3; i++) s.limb([-0.65 + i * 0.62, -1.5, 0.1], [-0.75 + i * 0.66, -2.5, 0.5], [[0, 0.62, 0.7], [1, 0.56, 0.6]], glove), s.limb([-0.75 + i * 0.66, -2.45, 0.45], [-0.7 + i * 0.62, -2.6, 1.3], [[0, 0.56, 0.6], [1, 0.4, 0.4]], glove);
    for (const x of [-0.45, 0.1, 0.65]) s.box([0.14, 1, 0.2], { ...felt, at: [x, -0.8, -0.55] });
    s.limb([-0.8, -0.5, 0.2], [-1.6, -1.3, 0.8], [[0, 0.7, 0.7], [1, 0.45, 0.45]], glove);
    s.joint('point' + n, 'hand' + n, [-0.72 * side, -1.6, 0]); // the finger it wags
    s.limb([0, 0.1, 0], [0, -1.9, 0], [[0, 0.7, 0.75], [1, 0.45, 0.45]], glove);
  });
  // The keys to every home you ever lost.
  s.joint('keys', 'handL', [0.3, -2.1, 0.7]);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, b = a + Math.PI / 4; s.limb([Math.sin(a) * 1.2, -1.1 + Math.cos(a) * 1.2, 0], [Math.sin(b) * 1.2, -1.1 + Math.cos(b) * 1.2, 0], [[-0.05, 0.28, 0.28], [1.05, 0.28, 0.28]], brass); }
  for (const a of [-0.55, 0, 0.6]) { const x = Math.sin(a) * 1.2, y = -1.1 - Math.cos(a) * 1.2; s.limb([x, y, 0], [x * 1.7, y - 2.2, 0], [[0, 0.75, 0.25], [0.25, 0.75, 0.25], [0.3, 0.25, 0.22], [1, 0.25, 0.22]], a ? brass : iron); s.box([0.7, 0.3, 0.2], { ...(a ? brass : iron), at: [x * 1.7 + 0.35, y - 2, 0] }); }
  return s.finish();
}
/** Half a leg along +z, LONG units long, starting at 0. */
function sculptLeg(lower) {
  const s = new Sculpt(DENSITY), z = (k) => LONG * k, along = (a, b, rings, how) => s.limb([0, 0, z(a)], [0, 0, z(b)], rings, how);
  s.joint('leg', null, [0, 0, 0]);
  if (lower) { // a sock over scrap iron
    along(0, 1, [[0, 1, 1], [0.5, 1.2, 1.2], [1, 0.9, 0.9]], hose);
    s.both(() => s.limb([0.75, 0, z(0.04)], [0.62, 0, z(0.6)], [[0, 0.7, 0.7], [0.5, 0.7, 0.7], [0.51, 0.4, 0.4], [1, 0.4, 0.4]], { ...iron, section: SECTION.round }));
    s.limb([0, 0.7, z(0.1)], [0, 0.6, z(0.42)], [[0, 1.4, 0.9], [0.4, 2.1, 1.1], [1, 1.5, 0.7]], { ...dark, section: SECTION.keel });
    for (let i = 0; i < 6; i++) along(0.44 + i * 0.09, 0.535 + i * 0.09, [[0, 2.15 + (i === 0) * 0.3, 2.15 + (i === 0) * 0.3], [1, 2.1 - i * 0.03, 2.1 - i * 0.03]], { tint: i % 2 ? '#b3202c' : SOCK, cell: 'cloth', section: SECTION.round });
    along(0.415, 0.45, [[0, 2.5, 2.5], [1, 2.5, 2.5]], brass); // garter
  } else { // a trouser leg, patched at the back
    along(0, 1, [[0, 1.5, 1.5], [1, 1.3, 1.3]], { tint: FLESH, cell: 'sinew', section: SECTION.round });
    along(-0.03, 0.8, [[0, 3.2, 3], [0.25, 3.7, 3.5], [0.6, 3, 2.9], [0.9, 2.9, 2.8], [1, 3.3, 3.2]], { tint: CLOTH, cell: 'cloth', section: CIRCLE, shade: [0.8, 1.15] });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; s.limb([Math.sin(a) * 1.5, Math.cos(a) * 1.45, z(0.78)], [Math.sin(a) * 1.75, Math.cos(a) * 1.7, z(0.88)], [[0, 1, 0.3], [1, 0.15, 0.1]], { tint: CLOTH, cell: 'cloth' }); }
    s.slab([[-0.9, -0.8], [0.8, -1], [1, 0.8], [-0.7, 1]], 0.3, { tint: '#8a5a3a', cell: 'cloth', at: [0.2, 1.75, z(0.42)], tip: -Math.PI / 2, turn: [0.06, 0.2, 0] });
    s.both(() => s.limb([1.85, 0.1, z(0.02)], [1.45, 0.1, z(0.76)], [[0, 0.14, 0.4], [1, 0.14, 0.4]], { ...brass, cell: 'plain' }));
  }
  return s.finish();
}
function sculptJoints() {
  const s = new Sculpt(DENSITY);
  s.joint('knee', null, [0, 0, 0]);
  s.both(() => { s.limb([0.7, 0, 0], [1.8, 0, 0], [[0, 2.7, 2.7], [0.6, 3, 3], [1, 1.9, 1.9]], { ...iron, section: CIRCLE }); s.limb([1.7, 0, 0], [2.15, 0, 0], [[0, 1.5, 1.5], [1, 1.1, 1.1]], { ...brass, section: SECTION.round }); });
  s.limb([-0.8, 0, 0], [0.8, 0, 0], [[0, 2.7, 2.7], [1, 2.7, 2.7]], { tint: FLESH, cell: 'sinew', section: CIRCLE });
  s.joint('core', null, [0, 0, 0]);
  s.limb([-0.45, 0, 0], [0.45, 0, 0], [[0, 3.1, 3.1], [1, 3.1, 3.1]], { tint: WEAK, cell: 'scorched', glow: 1.3, section: CIRCLE });
  // An enormous boot, resoled with whatever was left over.
  s.joint('foot', null, [0, 0, 0]);
  const hide = { tint: '#5a3a2c', cell: 'cloth', shade: [0.7, 1.2] };
  s.limb([0, 0.35, -2], [0, 0.35, 3.3], [[0, 2.8, 0.8], [0.35, 3, 0.8], [0.75, 3.9, 0.8], [1, 2.4, 0.8]], { tint: '#241a20', cell: 'ribbed' });
  s.limb([0, 1.3, -1.8], [0, 1.1, 3], [[0, 2.3, 1.9], [0.3, 2.6, 2.2], [0.7, 3.5, 1.7], [1, 2, 0.9]], hide);
  s.limb([0, 1.15, 1.7], [0, 1.02, 3.35], [[0, 3.65, 1.75], [0.6, 3.1, 1.4], [1, 1.7, 0.8]], brass);
  s.loft([[0.9, 2.6, 2.8, 0, -0.5], [2.4, 2.5, 2.5, 0, -0.5], [3.3, 2.9, 2.9, 0, -0.4], [3.7, 2.8, 2.8, 0, -0.4]], hide);
  for (let i = 0; i < 3; i++) s.box([1.7, 0.2, 0.35], { tint: SOCK, cell: 'cloth', at: [0, 1.95 + i * 0.5, 1.15 - i * 0.18], turn: [0.6, 0, i % 2 ? 0.25 : -0.25] });
  s.both(() => { s.limb([0.1, 2.5, 1], [1.3, 2.9, 1.5], [[0, 0.3, 0.3], [0.5, 0.8, 0.4], [1, 0.2, 0.2]], { tint: SOCK, cell: 'cloth' }); s.limb([1.1, 0.4, 2.2], [1.5, 0.1, 3.7], [[0, 0.7, 0.6], [1, 0.08, 0.08]], fang); });
  return s.finish();
}
function sculptBall() {
  const s = new Sculpt(DENSITY);
  s.joint('ball', null, [0, 0, 0]);
  const rings = Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI, r = Math.max(0.15, Math.sin(a)) * BALL * 1.9; return [-Math.cos(a) * BALL * 0.95, r, r]; });
  s.loft(rings, { ...dark, cell: 'scorched', section: CIRCLE });
  for (let i = 0; i < 14; i++) { const y = 1 - ((i + 0.5) / 14) * 2, r = Math.sqrt(1 - y * y), a = i * 2.4, d = [Math.cos(a) * r, y, Math.sin(a) * r]; s.limb(d.map((v) => v * BALL * 0.8), d.map((v) => v * BALL * 1.35), [[0, 0.9, 0.9], [1, 0.06, 0.06]], fang); }
  return s.finish();
}
/** What the last tenants left behind. */
function sculptChair() {
  const s = new Sculpt(DENSITY);
  s.joint('chair', null, [0, 0, 0]);
  s.box([1.7, 0.5, 1.6], { tint: FLESH, cell: 'cloth' }); s.box([1.7, 1.8, 0.45], { tint: FLESH, cell: 'cloth', at: [0, 1, -0.65] });
  s.both(() => { s.box([0.4, 0.9, 1.6], { tint: '#6a4630', cell: 'ribbed', at: [0.95, 0.35, 0] }); for (const z of [-0.6, 0.6]) s.box([0.25, 0.9, 0.25], { tint: '#6a4630', cell: 'bone', at: [0.7, -0.6, z] }); });
  return s.finish();
}

/** Something loose: it follows where it should be, late, and swings past it. */
class Spring {
  constructor(stiff, damp) { Object.assign(this, { stiff, damp, x: 0, v: 0 }); }
  to(goal, dt) { for (let n = Math.max(1, Math.ceil(dt * 90)), h = dt / n, i = 0; i < n; i++) { this.v += ((goal - this.x) * this.stiff - this.v * this.damp) * h; this.x += this.v * h; } return this.x; }
}
const hold = (v, most) => Math.max(-most, Math.min(most, v));

// What the arms do. Each arm: [forward, outward, elbow, finger]. Forward and elbow are up when negative; finger 0 points, 1.5 is a fist.
const ARMS = {
  hips: { L: [0.35, 1, -1.5, 1.4], R: [0.35, 1, -1.5, 1.4] },
  folded: { L: [0.2, 0.15, -0.3, 1.4], R: [0.2, 0.15, -0.3, 1.4] },
  point: { L: [0.3, 1, -1.5, 1.4], R: [-1.55, 0.1, -0.1, 0] },
  toss: { L: [-2.5, 0.35, -0.6, 0.8], R: [-0.7, 0.3, -0.5, 0.8] },
  fists: { L: [-2.2, 0.5, -0.9, 1.5], R: [-2.2, 0.5, -0.9, 1.5] },
  up: { L: [-2.7, 0.6, -0.2, 0.3], R: [-2.7, 0.6, -0.2, 0.3] },
  brace: { L: [-0.6, 1.3, -0.3, 0.6], R: [-0.6, 1.3, -0.3, 0.6] },
  twirl: { L: [0.3, 1, -1.5, 1.4], R: [-2.9, 0.4, -0.25, 0] },
  limp: { L: [0.5, 0.3, -0.1, 0.8], R: [0.5, 0.3, -0.1, 0.8] },
};
/** What it is doing, for its arms and its face. mood: how far its eyebrows are down (1 furious, -1 startled). lid: how far the blind is. */
function mannerOf(b) {
  const t = b.clock;
  switch (b.state) {
    case 'intro': return t < 5.4 ? { arms: 'folded', mood: 0, lid: 0.1 } : { arms: 'point', wag: 1, mood: 1, lid: 0.3 };
    case 'stomp': return { arms: 'point', mood: 0.8, lid: 0.35 };
    case 'leap': return t < 0.65 ? { arms: 'brace', mood: 1, lid: 0.45 } : t < 1.7 ? { arms: 'up', mood: -1, lid: 0 } : { arms: 'brace', mood: -0.4, lid: 0.7 };
    case 'swing': return { arms: 'twirl', mood: 0.3, lid: 0.25 };
    case 'notices': return { arms: 'point', wag: 1, mood: 0.7, lid: 0.3 };
    case 'evict': return { arms: 'toss', throws: 1, mood: 0.5, lid: 0.1 };
    case 'trample': return { arms: 'fists', shake: 1, mood: 1, lid: 0.35 };
    case 'rage': return { arms: 'fists', shake: 1, mood: 1.2, lid: 0 };
    case 'kneel': return t < b.down ? { arms: 'up', shake: 1, mood: -1.2, lid: 0 } : { arms: 'brace', mood: 1, lid: 0.4 };
    case 'dying': return t < 2.5 ? { arms: 'up', shake: 1, mood: -1.3, lid: 0 } : { arms: 'limp', mood: -0.5, lid: 0.6 };
    default: return { arms: 'hips', mood: b.enraged ? 0.8 : 0.35, lid: b.enraged ? 0.3 : 0.2 };
  }
}

export class LandlordView extends BossView {
  constructor(scene) {
    const thrown = skin({ rim: '#ffb648' }), chair = sculptChair();
    super(scene, { ring: '#ffb13d', bolt: '#c8501e', core: '#fff2c0' }, () => chair(thrown).root);
    this.metal = skin({ rim: '#b8803a' });
    const house = sculptHouse()(this.metal), upper = sculptLeg(false), lower = sculptLeg(true), joints = sculptJoints();
    this.joints = house.joints; this.house = house.root; this.root.add(this.house);
    this.legs = [0, 1, 2, 3].map(() => {
      const own = skin({ rim: '#b8803a' }), j = joints(own).joints, leg = { own, upper: upper(own).root, lower: lower(own).root, knee: j.knee, core: j.core, foot: j.foot };
      this.root.add(leg.upper, leg.lower, leg.knee, leg.core, leg.foot);
      return leg;
    });
    this.ball = sculptBall()(this.metal).root; this.root.add(this.ball);
    const link = new THREE.TorusGeometry(0.42, 0.14, 4, 6), chainMat = new THREE.MeshLambertMaterial({ color: '#6f6880', flatShading: true });
    this.chain = Array.from({ length: 26 }, () => { const o = new THREE.Mesh(link, chainMat); this.root.add(o); return o; });
    this.root.traverse((o) => { o.frustumCulled = false; });
    [this.fire] = this.pool(1, () => { const g = new THREE.Group(), tube = new THREE.CylinderGeometry(0.55, 1, 1, 14, 1, true).translate(0, 0.5, 0); for (const [c, o] of [['#ffd23f', 0.75], ['#ff5a1a', 0.45]]) g.add(new THREE.Mesh(tube, this.flat(c, o))); return g; });
    const puff = new THREE.IcosahedronGeometry(1, 0), soot = this.flat('#4a4250', 0.8); soot.side = THREE.FrontSide;
    this.puffs = this.pool(9, () => new THREE.Mesh(puff, soot)); this.puffs.forEach((o, i) => { o.userData.k = i / 9; });
    // What is loose on it: the floors on their hinges, the hat, the sign, the washing, its moustache.
    const S = (stiff, damp) => new Spring(stiff, damp);
    this.loose = { bounce: S(150, 9), nod: S(60, 6), roll: S(60, 6), hatUp: S(120, 7), hatNod: S(45, 4), hatRoll: S(45, 4), sign: S(22, 1.4), signNod: S(22, 1.4), wash: S(30, 2.2), mood: S(90, 11), lid: S(140, 16), tache: S(110, 5), keys: S(35, 2.5) };
    this.arms = structuredClone(ARMS.folded); this.was = null;
    this.v = new THREE.Vector3(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3();
  }
  stretch(part, from, to) { part.position.copy(from); part.lookAt(to); part.scale.set(1, 1, from.distanceTo(to) / LONG); }
  /** The house itself: everything on it has a mind of its own. Only looks: the eye never strays far from where it can be hit. */
  live(boss, dt, time, sway) {
    const { joints: j, loose: l, house } = this, was = this.was ?? { x: boss.x, z: boss.z, h: boss.h, yaw: boss.yaw, up: 0, ahead: 0, aside: 0 }, h = Math.max(dt, 1e-3);
    const c = Math.cos(boss.yaw), s = Math.sin(boss.yaw), vx = (boss.x - was.x) / h, vz = (boss.z - was.z) / h;
    const up = hold((boss.h - was.h) / h, 45), ahead = hold(vx * s + vz * c, 30), aside = hold(vx * c - vz * s, 30), turn = hold(Math.atan2(Math.sin(boss.yaw - was.yaw), Math.cos(boss.yaw - was.yaw)) / h, 5);
    const jolt = this.was ? up - was.up : 0; // stopping dead is what throws things about
    if (dt > 0) this.was = { x: boss.x, z: boss.z, h: boss.h, yaw: boss.yaw, up, ahead, aside };
    const { arms, wag, shake, throws, mood, lid } = mannerOf(boss), angry = boss.enraged ? 1 : 0, dead = boss.state === 'dying' && boss.clock > 2.5;
    // Waddles: it tips towards whichever feet carry it.
    const tip = boss.feet.reduce((n, f) => n + (f.step ? -f.side : 0), 0), rock = boss.feet.reduce((n, f) => n + (f.step ? f.front : 0), 0);
    if (dt > 0) { l.bounce.v += hold(jolt * 0.035, 1.6); l.hatUp.v += hold(-jolt * 0.35, 14); l.tache.v += hold(jolt * 0.08, 3); }
    const squash = hold(l.bounce.to(-up * 0.004, dt), 0.16), roll = l.roll.to(tip * 0.055 * sway - aside * 0.006, dt), nod = l.nod.to(ahead * 0.008 + rock * 0.02 * sway, dt);
    house.position.set(boss.x, boss.h + Math.sin(time * 1.6) * 0.2 * sway, boss.z);
    house.rotation.set(boss.lean + nod * 0.5, boss.yaw, roll + Math.sin(time * 1.1) * 0.02 * sway, 'YXZ');
    house.scale.set(1 - squash * 0.5, 1 + squash, 1 - squash * 0.5);
    const breath = Math.sin(time * 2.1 + 1) * 0.012 * sway, shiver = shake ? Math.sin(time * 31) * 0.02 : 0;
    bend(j.upper, -nod * 0.35, hold(-turn * 0.025, 0.08), -roll * 0.6 + shiver); j.upper.scale.y = 1 + breath;
    bend(j.roof, -nod * 0.5, hold(-turn * 0.03, 0.1), -roll * 0.9 - shiver * 1.5);
    // The hat hops when it lands, lags behind when it turns, and is raised to you, politely, before the bill comes.
    const greet = boss.state === 'intro' ? Math.sin(hold(Math.max(0, boss.clock - 5.4) / 1.3, 1) * Math.PI) : 0, lift = Math.max(0, l.hatUp.to(-up * 0.05 + greet * 3.2 + (boss.state === 'rage' ? 1.5 + Math.sin(time * 23) * 0.9 : 0), dt));
    j.hat.position.y = j.hat.userData.at[1] + Math.min(5, lift);
    bend(j.hat, l.hatNod.to(-ahead * 0.012 + greet * 0.35 - boss.lean * 0.4, dt), hold(-turn * 0.1, 0.3), l.hatRoll.to(-roll * 1.6 + (boss.state === 'kneel' ? 0.3 : 0), dt));
    bend(j.stack, shiver, 0, -roll * 0.8 + Math.sin(time * 1.3) * 0.02);
    bend(j.sign, l.signNod.to(-ahead * 0.03 - boss.lean, dt), 0, l.sign.to(hold(-turn * 0.25 - aside * 0.02, 0.8), dt) - roll + Math.sin(time * 1.9) * 0.06);
    bend(j.wash, l.wash.to(hold(ahead * 0.05 - up * 0.02, 1.2), dt) + Math.sin(time * 2.7) * 0.08, 0, 0);
    // Its face.
    const m = l.mood.to(mood, dt), blink = (time * 0.31) % 1 > 0.965 ? 1 : 0, shut = l.lid.to(Math.max(blink, dead ? 0.8 : lid), dt);
    for (const [n, side] of [['L', 1], ['R', -1]]) {
      j['brow' + n].position.y = j['brow' + n].userData.at[1] - m * 0.45 + (side < 0 && !angry ? 0.5 : 0); bend(j['brow' + n], 0, 0, side * (m * 0.32 + Math.sin(time * 1.3 + side) * 0.03));
      bend(j['tache' + n], 0, 0, side * (hold(l.tache.to(boss.mouth * 0.25 - m * 0.06, side > 0 ? dt : 0), 0.7) + Math.sin(time * 5.5) * 0.03 * (1 + boss.mouth * 3)));
      const clap = shake || throws || wag ? Math.abs(Math.sin(time * 9 + side)) * 1.1 : 0.12 + Math.sin(time * 1.7 + side * 2) * 0.1;
      bend(j['shut' + n], 0, -side * (0.25 + clap), 0);
    }
    j.lid.scale.y = Math.max(0.06, Math.min(1, Math.max(shut, 1 - boss.lit)));
    const eyes = boss.ball ? Math.sin(boss.ball.angle - boss.yaw) : boss.raised ? -boss.raised.side * -0.5 : Math.sin(time * 0.9) * 0.4, spin = boss.state === 'kneel' || boss.state === 'dying';
    j.pupil.position.set(spin ? Math.sin(time * 9) * 0.8 : eyes * 0.9, spin ? Math.cos(time * 9) * 0.8 : Math.sin(time * 0.6) * 0.25 - 0.35 - (boss.vent ? 0.7 : 0), 0.45);
    j.pupil.scale.setScalar(angry ? 0.55 : boss.state === 'leap' ? 0.75 : 1);
    j.jaw.rotation.x = boss.mouth * 1.35 + (shake ? Math.abs(Math.sin(time * 17)) * 0.2 : 0);
    const out = Math.max(0.02, boss.mouth);
    j.tongue.visible = boss.mouth > 0.08; j.tongue.scale.z = out; j.tongue.rotation.set(0.25 + Math.sin(time * 13) * 0.08, Math.sin(time * 4) * 0.12, 0); j.tongue2.rotation.set(0.9 * out + Math.sin(time * 13 - 1) * 0.16, 0, 0);
    // And its arms.
    const quick = 1 - Math.exp(-(shake || throws ? 16 : 9) * dt), goal = ARMS[arms];
    for (const [n, side] of [['L', 1], ['R', -1]]) {
      const now = this.arms[n]; goal[n].forEach((v, i) => { now[i] += (v - now[i]) * quick; });
      const beat = shake ? Math.sin(time * 19 + side) * 0.4 : throws ? Math.sin(time * 12 + (side > 0 ? 0 : Math.PI)) * 1.1 : 0, circle = arms === 'twirl' && side < 0 ? time * 9 : null;
      const scold = wag && side < 0 ? Math.sin(time * 14) * 0.35 : 0;
      bend(j['arm' + n], now[0] + beat + up * 0.008, 0, side * (now[1] + Math.sin(time * 1.8 + side) * 0.05));
      bend(j['fore' + n], now[2] - Math.abs(beat) * 0.5 + (circle ? Math.sin(circle) * 0.35 : 0), 0, circle ? Math.cos(circle) * 0.35 : scold);
      bend(j['hand' + n], circle || arms === 'point' ? 0 : 0.2, 0, scold * 0.8); bend(j['point' + n], -now[3], 0, 0);
    }
    bend(j.keys, l.keys.to(hold(-(this.arms.L[0] + this.arms.L[2]) - ahead * 0.03, 2.6), dt), 0, Math.sin(time * 3.1) * 0.2);
    // Smoke, more when it is angry.
    j.stack.getWorldPosition(this.v);
    this.puffs.forEach((o, i) => {
      const d = o.userData; d.k += dt * (angry || boss.vent ? 0.75 : 0.4);
      if (d.k >= 1 || !d.x) { d.k %= 1; Object.assign(d, { x: this.v.x, y: this.v.y + 6.2, z: this.v.z }); }
      o.visible = boss.lit > 0.5 && !boss.borrowed;
      o.position.set(d.x + Math.sin(i * 2.4 + d.k * 3) * d.k * 1.6, d.y + d.k * 8, d.z + Math.cos(i * 1.7) * d.k * 1.6); o.scale.setScalar(Math.sin(Math.min(1, d.k * 1.15) * Math.PI) * (0.9 + d.k * 1.1)); o.rotation.set(i + time, i, 0);
    });
  }
  update(boss, dt, time) {
    this.air(boss, time);
    this.root.visible = !!boss && boss.state !== 'gone';
    const v = boss?.vent;
    this.fire.visible = !!v?.live;
    if (this.fire.visible) {
      const tall = Math.max(3, boss.h - v.y);
      this.fire.position.set(v.x, v.y, v.z);
      this.fire.children.forEach((o, i) => { const w = VENT.radius * (i ? 0.95 : 0.62) * (1 + Math.sin(time * 37 + i * 2) * 0.06); o.scale.set(w, tall, w); o.rotation.y = time * (i ? 5 : -8); });
    }
    this.steps ??= this.legs.map(() => { const at = [new THREE.Object3D(), new THREE.Object3D()]; return { at, glide: new Glide(at, { time: 0.25, far: 30 }) }; }); // where each knee and foot is drawn
    if (!this.root.visible) { this.was = null; for (const o of this.puffs) o.visible = false; for (const s of this.steps) s.glide.reset(); for (const l of this.legs) l.rolls?.reset(); return; }
    const { joints: j } = this, sway = ['intro', 'gone'].includes(boss.state) && boss.clock < 2.4 ? 0 : 1;
    this.live(boss, dt, time, sway);
    j.eye.scale.set(1, Math.max(0.05, boss.lit), 1);
    this.metal.userData.flash.value = Math.min(0.4, boss.flash * 4);
    const pulse = 1 + Math.sin(time * 2.4) * 0.12 + (boss.enraged ? 0.5 + 0.5 * Math.sin(time * 12) : 0);
    this.metal.userData.pulse.value = boss.lit * pulse;
    boss.feet.forEach((f, i) => {
      const leg = this.legs[i], k = boss.knee(f), { at, glide } = this.steps[i], hip = this.a.set(k.hip.x, k.hip.y - 1, k.hip.z);
      glide.restore(); at[0].position.set(k.x, k.y, k.z); at[1].position.set(f.x, f.y, f.z); glide.update(dt);
      const knee = this.b.copy(at[0].position), foot = this.v.copy(at[1].position); foot.y += 2.2;
      leg.rolls ??= new Glide([leg.upper, leg.lower], { time: 0.4, move: false }); leg.rolls.restore();
      this.stretch(leg.upper, hip, knee); this.stretch(leg.lower, knee, foot); leg.rolls.update(dt); // an upright leg turns over instead of flipping
      leg.knee.position.copy(knee); leg.knee.quaternion.copy(leg.lower.quaternion);
      leg.core.position.copy(knee); leg.core.quaternion.copy(leg.lower.quaternion); leg.core.visible = f.health > 0 && !boss.braced; leg.core.scale.setScalar(1 + Math.sin(time * 5 + i) * 0.05);
      leg.foot.position.copy(at[1].position); leg.foot.rotation.set(f.step ? 0.5 * Math.cos(Math.min(1, f.step.t) * Math.PI) : hold((f.y - (boss.raised === f ? 0 : foot.y - 2.2)) * 0.1, 0.5), Math.atan2(foot.x - boss.x, foot.z - boss.z), 0, 'YXZ'); // toes down as it goes up, heel first as it lands
      leg.own.userData.flash.value = Math.max(Math.min(0.3, boss.flash * 3), f.flash * 5); leg.own.userData.pulse.value = boss.lit * pulse;
    });
    const b = boss.ball;
    this.ball.visible = !!b;
    if (b) { this.ball.position.set(b.x, b.y, b.z); this.ball.rotation.set(0, b.angle, time * 2); }
    const from = this.a.set(boss.x, boss.h - 2, boss.z), long = b ? from.distanceTo(this.b.set(b.x, b.y, b.z)) : 0, apart = Math.max(1.1, long / this.chain.length);
    // Counted from the ball, so links come out of the house one by one and never shuffle along.
    this.chain.forEach((o, i) => { const k = 1 - ((i + 0.5) * apart) / long; o.visible = !!b && k > 0; if (!o.visible) return; o.position.lerpVectors(from, this.b, k); o.position.y -= Math.sin(k * Math.PI) * long * 0.06; o.lookAt(this.b); o.rotateY(Math.PI / 2); o.rotateX((i % 2) * Math.PI / 2); o.scale.setScalar(Math.max(1, apart / 0.95)); });
  }
}
