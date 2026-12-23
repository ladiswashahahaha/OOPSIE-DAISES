// What the Demolisher looks like: an iron skull and a furnace for a ribcage, wrapped in layered
// armour, on arms that end in working hands. Built with sculpt.js, in the units of BODY in
// demolisher.js. Looks only: what can be shot and what hurts is there, and the big shapes here fill it.
import * as THREE from 'three';
import { Glide } from './glide.js';
import { BODY, SCALE, DEPTH, BEAM } from './demolisher.js';
import { Sculpt, SECTION, skin, bend } from './sculpt.js';

const IRON = '#7d768c', DARK = '#4a4356', STEEL = '#b4aec2', RUST = '#8a4632', TOOTH = '#d8cbb0', HOT = '#ff9a2a';
const DENSITY = 8;  // texture pixels per unit; he is big, so his pixels are too
const LONG = 16;    // arm parts are drawn this long, then stretched to fit
const plate = { tint: IRON, cell: 'scorched' }, frame = { tint: DARK, cell: 'armour' }, hose = { tint: DARK, cell: 'ribbed', section: SECTION.round };
const steel = { tint: STEEL, cell: 'armour' }, fang = { tint: TOOTH, cell: 'bone', shade: [0.7, 1.1] }, hot = { tint: HOT, cell: 'plain', glow: 1.3 };

/** A limb through several points: [[x, y, z, thickness], ...]. */
export function curve(s, points, how, flat = 1) {
  for (let i = 1; i < points.length; i++) {
    const [ax, ay, az, a] = points[i - 1], [bx, by, bz, b] = points[i];
    s.limb([ax, ay, az], [bx, by, bz], [[-0.04, a, a * flat], [1.04, b, b * flat]], how);
  }
}

function sculptTorso() {
  const s = new Sculpt(DENSITY);
  s.joint('torso', null, [0, 0, 0]);
  // The hull at his back, narrow at the waist and hunched over at the top.
  s.loft([[-18, 13, 8, 0, -1.5], [-6, 11, 7, 0, -2], [2, 13, 8, 0, -2.6], [9, 18, 8.6, 0, -3], [15, 20, 9, 0, -2.6], [18.6, 14, 8, 0, -1.6], [20.2, 7, 5, 0, -1]], { ...frame, section: SECTION.slabbed, shade: [0.7, 1] });
  for (let i = 0; i < 6; i++) { // spine
    const y = -3 + i * 4, z = -6.6 - Math.sin(i * 0.6) * 0.8;
    s.limb([0, y, z + 1], [0, y + 2.4, z - 3.4], [[0, 2, 3.4], [0.5, 1.5, 2.4], [1, 0.15, 0.3]], { ...steel, section: SECTION.edge });
    s.limb([0, y - 1, z + 0.6], [0, y + 1, z + 0.6], [[0, 4.2, 2], [0.5, 5, 2.6], [1, 4.2, 2]], plate);
  }
  s.both(() => {
    // Ribs: thick, bent round the furnace, with the fire showing between them.
    for (let i = 0; i < 5; i++) {
      const y = 11.6 - i * 2.9, w = 8.4 - i * 0.75, deep = 6.6 - i * 0.45;
      curve(s, [[w - 0.6, y + 1.2, -2, 1.7], [w, y + 0.5, 2, 1.9], [w * 0.68, y - 0.5, deep - 0.6, 1.75], [w * 0.2, y - 1.3, deep, 1.15]], i % 2 ? steel : plate, 0.8);
      s.limb([w * 0.2 + 0.2, y - 1.3, deep], [w * 0.2 - 0.5, y - 2.4, deep + 1.1], [[0, 0.9, 0.9], [1, 0.08, 0.08]], fang);
    }
    // Breastplates that sweep up into the shoulders.
    s.slab([[0.5, -2.6], [4.4, -3.4], [8.6, -0.8], [10.2, 2.4], [7, 3.6], [1.4, 2.6]], 1.6, { ...plate, at: [0, 14.4, 5.2], turn: [-0.28, 0.34, 0], peak: 0.7, bevel: 0.12 });
    s.slab([[0.9, 0.2], [7.4, 1.5], [8.6, 0.6], [4.6, -1.2], [1, -1.5]], 0.7, { tint: RUST, cell: 'scorched', at: [0, 14.8, 6.5], turn: [-0.28, 0.34, 0], bevel: 0.14 });
    // Waist: cables and two pistons that vanish into the lava.
    curve(s, [[2.2, 0, 3.6, 1.3], [3.2, -5, 4.2, 1.5], [2.4, -12, 3.4, 1.5], [3, -18, 3, 1.5]], hose);
    curve(s, [[4.6, 0.5, 2.6, 1], [5.2, -6, 2.8, 1.1], [4.4, -18, 2.6, 1.1]], { tint: RUST, cell: 'ribbed', section: SECTION.round });
    s.limb([7, 4, 0.5], [6.6, -4, 0.4], [[0, 2.2, 2.2], [0.8, 2.4, 2.4], [1, 2.8, 2.8]], frame);
    s.limb([6.6, -4, 0.4], [6.4, -18, 0.4], [[0, 1.3, 1.3], [1, 1.3, 1.3]], { ...steel, section: SECTION.round });
    // A rack of chimneys on his back, tallest in the middle, like the pipes of an organ.
    for (let i = 0; i < 3; i++) {
      const x = 2.6 + i * 2.6, top = 25.5 - i * 2.7, z = -6.4 + i * 0.5;
      s.limb([x * 0.85, 13, z + 0.8], [x, top, z - 1.4], [[0, 2.2, 2.2], [0.72, 2, 2], [0.73, 2.6, 2.6], [0.8, 2.6, 2.6], [0.81, 1.9, 1.9], [0.93, 2.1, 2.1], [1, 2.6, 2.6]], hose);
      s.limb([x, top - 0.05, z - 1.41], [x, top + 0.08, z - 1.43], [[0, 1.8, 1.8], [1, 1.7, 1.7]], { ...hot, section: SECTION.round });
    }
    // The high collar he glares out of.
    for (let i = 0; i < 3; i++) s.slab([[-1.5, -1.4], [1.5, -1.4], [1.7, 1.6], [0.3, 4.4 - i * 0.5], [-1.3, 1.9]], 0.8, { ...(i % 2 ? steel : plate), at: [3 + i * 1.7, 18.2 - i * 0.6, 2.6 - i * 2.3], turn: [-0.15, 0.5 + i * 0.45, -0.35 - i * 0.1], peak: 0.3 });
  });
  // Breastbone, and the round furnace door over his heart.
  s.limb([0, 9.2, 5.9], [0, -2, 4.4], [[0, 1.9, 1.6], [0.6, 1.5, 1.4], [1, 2.4, 1.8]], frame);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.39, b = a + Math.PI / 4;
    s.limb([Math.sin(a) * 2.7, 11 + Math.cos(a) * 2.7, 6.4], [Math.sin(b) * 2.7, 11 + Math.cos(b) * 2.7, 6.4], [[-0.05, 1.1, 1.5], [1.05, 1.1, 1.5]], i % 2 ? steel : { ...steel, tint: RUST });
    if (i % 2) s.limb([Math.sin(a) * 2.6, 11 + Math.cos(a) * 2.6, 7.1], [Math.sin(a) * 0.5, 11 + Math.cos(a) * 0.5, 7.7], [[0, 0.85, 0.6], [1, 0.3, 0.3]], fang);
  }
  s.joint('heart', 'torso', [0, 11, 5.4]);
  s.limb([0, 0, 0], [0, 0, 1.3], [[0, 4.8, 4.8], [0.6, 4.4, 4.4], [1, 2, 2]], { tint: HOT, cell: 'scorched', glow: 1.5, section: SECTION.round });

  // Shoulders: three overlapping shells, spikes, and the two mortars that throw magma.
  s.both((side, n) => {
    s.joint('shoulder' + n, 'torso', [12 * side, 15, 0], [0, 0, -0.1 * side]);
    s.loft([[-3.4, 5, 5], [-1, 7.6, 7.6], [2, 7, 7]], { tint: HOT, cell: 'scorched', glow: 0.7, section: SECTION.round });
    for (let i = 0; i < 3; i++) {
      const y = 3.4 - i * 2.3, w = 7 + i * 1.15, d = 8.4 + i * 0.5, x = 0.3 + i * 0.75;
      s.loft([[y + 1.7 - i * 0.2, w * 0.55, d * 0.55, x - 0.3], [y + 0.7, w * 0.92, d * 0.95, x], [y - 1.1, w + 0.9, d + 0.9, x + 0.35]], { ...(i === 1 ? { tint: RUST, cell: 'scorched' } : plate), shade: [0.75, 1.1] });
    }
    for (const [z, long] of [[-3.2, 3.6], [0, 5.2], [3.2, 3.6]]) s.limb([3.6, 1.4, z], [4.2 + long, 2.6 + long * 0.55, z * 1.35], [[0, 1.9, 1.9], [0.4, 1.4, 1.4], [1, 0.1, 0.1]], fang);
    for (const z of [-1.9, 1.9]) {
      s.limb([-0.6, 3.6, z], [-0.2, 8.2, z * 1.15], [[0, 3, 3], [0.55, 2.6, 2.6], [0.56, 3.3, 3.3], [0.75, 3.3, 3.3], [0.76, 2.5, 2.5], [1, 3, 3]], hose);
      s.limb([-0.2, 8.15, z * 1.15], [-0.2, 8.32, z * 1.15], [[0, 2.1, 2.1], [1, 2, 2]], { ...hot, section: SECTION.round });
    }
    curve(s, [[-3.4, 1, 3.6, 1.1], [-5, -1.4, 5, 1.1], [-7.4, -2.6, 4.6, 1.1]], hose);
  });

  // The head: a horned iron skull.
  s.joint('head', 'torso', [0, 21, 2.4]);
  curve(s, [[0, -5.4, -2.6, 4.4], [0, -2, -1.2, 3.8]], { tint: RUST, cell: 'sinew' });
  s.both(() => curve(s, [[1.8, -5, 0, 1.1], [2.5, -3, 0.6, 1.1], [1.9, -0.6, -0.6, 1.1]], hose));
  s.loft([[-1.8, 4.4, 4.4, 0, -0.6], [0.4, 6.7, 6.2, 0, -0.4], [2.4, 7, 6.4, 0, -0.5], [3.6, 5.6, 5.2, 0, -0.5], [4.1, 3.9, 3.9, 0, -0.1]], { ...plate, shade: [0.75, 1.1] });
  s.slab([[-0.75, 1.9], [0.75, 1.9], [0.55, -0.6], [0, -1.7], [-0.55, -0.6]], 1, { ...steel, at: [0, 2.5, 2.9], turn: [-0.3, 0, 0], peak: 0.5 }); // a ridge down the forehead
  s.slab([[-0.75, -0.75], [0.75, -0.75], [0.28, 0.75], [-0.28, 0.75]], 0.5, { tint: '#120c14', cell: 'plain', at: [0, -0.75, 3.35], turn: [-0.1, 0, 0], bevel: 0.05 }); // where a nose was
  s.both(() => {
    s.slab([[0.25, -0.9], [2.9, 0.5], [3.7, 1.7], [2.2, 1.9], [0.25, 0.5]], 1.7, { ...plate, tint: STEEL, at: [0, 1.75, 3.2], turn: [0.25, 0.42, 0], peak: 0.45 });  // brow
    s.slab([[0.35, -0.75], [2.9, -0.15], [2.8, 1.2], [0.5, 0.4]], 0.6, { tint: '#0c070c', cell: 'plain', at: [0, 0.75, 3], turn: [0, 0.42, 0], bevel: 0.05 });       // socket
    s.limb([3.5, 0.2, 1], [1.1, -1, 3.7], [[0, 1.5, 1.7], [0.6, 1.5, 1.4], [1, 0.8, 0.7]], steel);                                                             // cheekbone
    curve(s, [[3.3, 1.8, -0.8, 2], [3.7, -0.6, -0.6, 1.8], [3.1, -2, -0.4, 1.8]], frame);
    // Horns: forged in rings, up and round to a point in front.
    curve(s, [[2.7, 2.6, -0.8, 2.3], [5.2, 3.9, -1.6, 1.9], [6.9, 6.4, -1.4, 1.5], [7, 9, 0, 1], [6, 11, 1.8, 0.12]], { tint: '#6a6070', cell: 'ribbed', section: SECTION.round });
    curve(s, [[2.9, 1.2, -2.4, 1.5], [5, 1.4, -4, 1.1], [6.6, 3, -5, 0.1]], { tint: '#6a6070', cell: 'ribbed', section: SECTION.round });
    s.limb([4, 3.25, -1.2], [4.5, 3.55, -1.36], [[0, 2.4, 2.4], [1, 2.4, 2.4]], { tint: RUST, cell: 'plain', section: SECTION.round });
    for (let i = 0; i < 4; i++) s.limb([0.42 + i * 0.72, -1.15 + i * 0.04, 3.45 - i * i * 0.13], [0.46 + i * 0.7, -2.6 + (i % 2) * 0.35 - (i === 2 ? 0.7 : 0), 3.75 - i * i * 0.13], [[0, 0.72, 0.6], [0.5, 0.6, 0.5], [1, 0.08, 0.08]], fang);
    s.box([0.5, 1, 3.8], { ...steel, at: [1.75, 4.15, 0] }); // the hatch's rim
  });
  for (const z of [-1.75, 1.75]) s.box([4, 1, 0.5], { ...steel, at: [0, 4.15, z] });
  s.joint('shaft', 'head', [0, 4.2, 0]);
  s.box([3, 0.25, 3], { ...hot });
  s.joint('throat', 'head', [0, -1.7, 1.2]);
  s.loft([[-0.9, 4.2, 3.4], [0.9, 4.8, 4.2]], { tint: HOT, cell: 'scorched', glow: 1.4 });
  s.joint('eyes', 'head', [0, 0.75, 3.1]);
  s.both(() => s.slab([[0.55, -0.38], [2.35, 0.15], [2.55, 0.75], [0.75, 0.2]], 0.5, { tint: '#fff', cell: 'plain', glow: 1, at: [0, 0, 0.16], turn: [0, 0.42, 0], bevel: 0.08 }));
  s.both((side, n) => { // two jagged doors over the shaft
    s.joint('door' + n, 'head', [1.6 * side, 4.45, 0]);
    s.slab([[0.1, -1.8], [0.1, 1.8], [-1.3, 1.6], [-1.75, 0.9], [-1.4, 0.2], [-1.75, -0.6], [-1.3, -1.6]], 0.55, { tint: '#e0a020', cell: 'hazard', tip: -Math.PI / 2, peak: 0.15, bevel: 0.06 });
  });
  s.joint('jaw', 'head', [0, -1.4, -0.6]);
  s.both(() => {
    curve(s, [[3.2, 0.6, 0, 1.7], [2.9, -1.5, 1.6, 1.8], [1.5, -2.1, 4.3, 1.7]], plate);
    s.limb([3.6, 0.3, 0.3], [2.4, -1.7, 3.3], [[0, 0.7, 0.7], [0.55, 0.7, 0.7], [0.56, 0.4, 0.4], [1, 0.4, 0.4]], { ...steel, section: SECTION.round }); // the piston that works it
    for (let i = 0; i < 3; i++) s.limb([0.5 + i * 0.75, -1.5 + i * 0.1, 4.6 - i * i * 0.25], [0.5 + i * 0.8, -0.05 + (i === 2 ? 0.9 : 0), 4.75 - i * i * 0.2], [[0, 0.75, 0.65], [0.5, 0.6, 0.5], [1, 0.08, 0.08]], fang);
  });
  s.loft([[-3.3, 2.2, 1.4, 0, 4.2], [-2.6, 3.8, 2, 0, 4.2], [-1.3, 3.6, 1.6, 0, 4.4]], { tint: RUST, cell: 'scorched' });
  s.limb([0, -2.9, 4.6], [0, -4.6, 5.3], [[0, 1.3, 1.3], [1, 0.1, 0.1]], fang);
  return s.finish();
}

/** One of the two halves of an arm, along +z, LONG units long and centred. wide: at its near and far end. */
function sculptArm(near, far, heavy) {
  const s = new Sculpt(DENSITY), h = LONG / 2, z = (k) => -h + LONG * k, along = (k0, k1, rings, how) => s.limb([0, 0, z(k0)], [0, 0, z(k1)], rings, how);
  s.joint('arm', null, [0, 0, 0]);
  along(0, 1, [[0, near * 0.62, near * 0.62], [0.5, near * 0.7, near * 0.7], [1, far * 0.62, far * 0.62]], { tint: RUST, cell: 'sinew', section: SECTION.round });
  s.both(() => {
    s.limb([near * 0.38, -near * 0.1, z(0.02)], [far * 0.38, -far * 0.1, z(0.98)], [[0, 0.8, 0.8], [0.45, 0.8, 0.8], [0.46, 0.45, 0.45], [1, 0.45, 0.45]], { ...steel, section: SECTION.round });
    s.limb([near * 0.2, -near * 0.38, z(0.05)], [far * 0.2, -far * 0.36, z(0.95)], [[0, 0.6, 0.6], [0.5, 0.75, 0.75], [1, 0.6, 0.6]], hose);
  });
  const cuffs = heavy ? [[0.06, 0.34, 0.86, 1], [0.38, 0.66, 0.94, 1.03], [0.7, 0.98, 0.98, 1.08]] : [[0.1, 0.42, 0.9, 1.05], [0.56, 0.88, 0.9, 1.05]];
  cuffs.forEach(([a, b, wa, wb], i) => {
    const w = near + (far - near) * ((a + b) / 2);
    along(a, b, [[0, w * wa * 0.86, w * wa * 0.86], [0.2, w * wa, w * wa], [0.8, w * wb, w * wb], [1, w * wb * 0.88, w * wb * 0.88]], i % 2 ? { tint: RUST, cell: 'scorched' } : plate);
    along(b - 0.012, b + 0.03, [[0, w * 0.74, w * 0.74], [1, w * 0.74, w * 0.74]], { tint: HOT, cell: 'scorched', glow: 1.1, section: SECTION.round });
  });
  return s.finish();
}

/** A hand, knuckles towards +z, palm down. Fingers f0 to f3 and the thumb t each bend twice. */
function sculptHands() {
  const s = new Sculpt(DENSITY);
  s.both((side, n) => {
    s.joint('hand' + n, null, [0, 0, 0]);
    s.limb([0, 0, -2.9], [0, 0, 2], [[0, 3.2, 3], [0.3, 4.6, 3.8], [0.8, 5.5, 3.6], [1, 5.2, 2.8]], frame);
    s.limb([0, 0, -3.1], [0, 0, -1.7], [[0, 4, 4], [0.5, 4.5, 4.5], [1, 4.1, 4.1]], steel);
    s.slab([[-2.5, -2.2], [2.5, -2.2], [3, 0.6], [2.5, 2], [-2.5, 2], [-3, 0.6]], 1.3, { ...plate, at: [0, 1.75, 0], tip: Math.PI / 2, turn: [Math.PI, 0, 0], peak: 0.4 });
    s.slab([[-2.2, -1.9], [2.2, -1.9], [2.6, 1.6], [-2.6, 1.6]], 0.8, { ...frame, at: [0, -1.8, 0], tip: Math.PI / 2 });
    for (let i = 0; i < 4; i++) s.limb([-2.05 + i * 1.37, 1.6, 1.1], [-2.05 + i * 1.37, 2, 2.6], [[0, 1.2, 1.3], [0.7, 1.2, 1.3], [1, 0.6, 0.6]], steel); // knuckles
    for (let i = 0; i < 4; i++) {
      const x = -2.05 + i * 1.37, long = [1.75, 2, 1.95, 1.6][i];
      s.joint(`f${i}a${n}`, 'hand' + n, [x * side, 0.6, 2.2]);
      s.limb([-0.6, 0, 0], [0.6, 0, 0], [[0, 1.7, 1.7], [1, 1.7, 1.7]], { tint: HOT, cell: 'scorched', glow: 0.9, section: SECTION.round });
      s.limb([0, 0, -0.2], [0, 0, long], [[0, 1.2, 1.5], [0.5, 1.3, 1.6], [1, 1.1, 1.3]], i % 2 ? plate : { ...plate, tint: RUST });
      s.joint(`f${i}b${n}`, `f${i}a${n}`, [0, 0, long]);
      s.limb([-0.65, 0, 0], [0.65, 0, 0], [[0, 1.3, 1.3], [1, 1.3, 1.3]], { ...steel, section: SECTION.round });
      s.limb([0, 0, 0], [0, -0.15, long * 1.05], [[0, 1.05, 1.2], [1, 0.9, 1]], frame);
      s.limb([0, 0, long * 0.95], [0, -0.55, long * 1.05 + 1.3], [[0, 1, 1.05], [1, 0.12, 0.12]], fang);
    }
    s.joint('t0' + n, 'hand' + n, [-2.6 * side, -0.4, -0.8], [0, -0.75 * side, 0]);
    s.limb([0, 0, -0.3], [0, 0, 2], [[0, 1.6, 1.8], [1, 1.2, 1.4]], plate);
    s.joint('t1' + n, 't0' + n, [0, 0, 2]);
    s.limb([0, 0, -0.1], [0, 0, 1.3], [[0, 1.2, 1.3], [1, 1, 1.05]], frame);
    s.limb([0, 0, 1.2], [0.3, -0.3, 2.5], [[0, 1, 1], [1, 0.12, 0.12]], fang);
  });
  return s.finish();
}

const PIECES = {};
/** Every copy of him (the fight and the Index) shares the same shapes. */
const pieces = () => PIECES.torso ? PIECES : Object.assign(PIECES, { torso: sculptTorso(), hands: sculptHands(), upper: squash(sculptArm(3.5, 3.5, false)), lower: squash(sculptArm(3.2, 4, true)), elbow: sculptElbow() });
/** An arm part, made one unit long so that its scale is its length. */
function squash(make) { return (material) => { const { joints: { arm } } = make(material); if (!arm.geometry.userData.squashed) { arm.geometry.scale(1, 1, 1 / LONG); arm.geometry.userData.squashed = true; } return arm; }; }
function sculptElbow() {
  const s = new Sculpt(DENSITY);
  s.joint('elbow', null, [0, 0, 0]);
  s.limb([-2.3, 0, 0], [2.3, 0, 0], [[0, 2.6, 2.6], [0.12, 3.4, 3.4], [0.3, 3.4, 3.4], [0.31, 4, 4], [0.69, 4, 4], [0.7, 3.4, 3.4], [0.88, 3.4, 3.4], [1, 2.6, 2.6]], { ...steel, section: SECTION.round });
  s.limb([0, 0, -1], [0, -0.2, -4.6], [[0, 2.4, 2.4], [0.4, 1.7, 1.7], [1, 0.12, 0.12]], fang);
  const make = s.finish();
  return (material) => make(material).joints.elbow;
}

export class DemolisherView {
  constructor(scene, tiles) {
    this.root = new THREE.Group();
    this.root.visible = false;
    scene.add(this.root);
    this.lava = new THREE.MeshBasicMaterial({ map: tiles.lava.map });
    this.metal = skin({ lava: true, crack: '#ff6a14', burnt: 0.45, whole: 0.82, rim: '#b8481c' });
    this.eyeMat = new THREE.MeshBasicMaterial({ color: '#ffd23f', fog: false });
    const { torso, hands, upper, lower, elbow } = pieces();
    const body = torso(this.metal);
    this.joints = body.joints;
    this.torso = body.root; this.head = this.joints.head; this.jaw = this.joints.jaw;
    this.joints.eyes.material = this.eyeMat;
    this.root.add(this.torso);
    // The fire inside him, seen between the ribs.
    const fire = (g, u, v, x, y, z) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v); const o = new THREE.Mesh(g, this.lava); o.position.set(x, y, z); this.torso.add(o); };
    fire(new THREE.CylinderGeometry(6.6, 4.2, 15, 10).scale(1, 1, 0.72), 9, 4, 0, 5.6, 0.6);
    fire(new THREE.CylinderGeometry(3.4, 4, 18, 8).scale(1, 1, 0.8), 6, 4, 0, -10, 0.4);

    // Arms: pistons between shoulder, elbow and hand, wherever those are.
    const pair = hands(this.metal);
    this.arms = ['R', 'L'].map((n) => { // the same order as boss.fists
      const arm = { n, joints: pair.joints, upper: upper(this.metal), lower: lower(this.metal), elbow: elbow(this.metal), fist: pair.joints['hand' + n], curl: 0.6 };
      this.root.add(arm.upper, arm.lower, arm.elbow, arm.fist);
      return arm;
    });
    for (const o of [this.torso, ...this.arms.flatMap((a) => [a.elbow, a.fist])]) o.scale.setScalar(SCALE);
    this.root.traverse((o) => { o.frustumCulled = false; });

    const ringMat = new THREE.MeshBasicMaterial({ map: tiles.lava.map.clone(), side: THREE.DoubleSide });
    ringMat.map.repeat.set(24, 0.5);
    this.rings = Array.from({ length: 10 }, () => {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.03, 1, 48, 1, true).translate(0, 0.5, 0), ringMat);
      ring.visible = false; ring.frustumCulled = false; scene.add(ring);
      return ring;
    });
    this.blobs = Array.from({ length: 40 }, () => {
      const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 1), this.lava);
      blob.visible = false; scene.add(blob);
      return blob;
    });
    const tube = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
    this.beamMap = tiles.lava.map.clone(); this.beamMap.repeat.set(3, 12);
    this.beam = new THREE.Group(); this.beam.visible = false; scene.add(this.beam);
    this.beamCore = new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ map: this.beamMap, color: '#fff0b0', side: THREE.DoubleSide }));
    this.beamGlow = new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ color: '#ff6a1f', transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }));
    this.beam.add(this.beamCore, this.beamGlow);
    // The warning: a flashing exclamation mark over its head and a thin line where the beam will go.
    this.alert = new THREE.Group(); this.alert.visible = false; scene.add(this.alert);
    const alertMat = this.alertMat = new THREE.MeshBasicMaterial({ color: '#ffd23f', fog: false });
    for (const [size, y] of [[[1.7, 5, 1.7], 5.4], [[1.7, 1.5, 1.7], 1.2], [[0.25, 60, 0.25], 38]]) {
      const o = new THREE.Mesh(new THREE.BoxGeometry(...size), alertMat); o.position.y = y; this.alert.add(o);
    }
    for (const o of [this.beamCore, this.beamGlow, ...this.alert.children]) o.frustumCulled = false;
    this.v = new THREE.Vector3(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3();
  }

  stretch(part, from, to) {
    part.position.lerpVectors(from, to, 0.5);
    part.lookAt(to);
    part.scale.set(SCALE, SCALE, Math.max(0.1, from.distanceTo(to)));
  }
  update(boss, dt, time) {
    this.root.visible = !!boss && boss.up > 0.01;
    this.rings.forEach((ring, i) => {
      const w = boss?.waves[i];
      ring.visible = !!w;
      if (w) { ring.position.set(w.x, w.y, w.z); ring.scale.set(w.r, 1.15, w.r); }
    });
    this.blobs.forEach((blob, i) => {
      const b = boss?.blobs[i];
      blob.visible = !!b;
      if (b) { blob.position.set(b.x, b.y, b.z); blob.rotation.set(time * 5 + i, time * 4, 0); }
    });
    const beam = boss?.beam, warning = !!beam && boss.clock < BEAM.warn;
    this.alert.visible = warning;
    if (warning) {
      this.alert.position.set(beam.from.x, beam.from.y + 2, beam.from.z);
      this.alert.rotation.y = time * 3;
      this.alertMat.color.set(Math.sin(time * 25) > 0 ? '#ffd23f' : '#ff2a10');
    }
    this.beam.visible = !!beam?.live;
    if (this.beam.visible) {
      const { from, dir, length } = beam, wobble = 1 + Math.sin(time * 40) * 0.08;
      this.beam.position.set(from.x, from.y - 0.5, from.z);
      this.beam.lookAt(from.x + dir.x, from.y - 0.5 + dir.y, from.z + dir.z);
      this.beamCore.scale.set(BEAM.width * wobble, BEAM.width * wobble, length);
      this.beamGlow.scale.set(BEAM.width * 1.5 / wobble, BEAM.width * 1.5 / wobble, length);
      this.beamMap.offset.y = -Math.floor(time * 60) / 16;
    }
    if (!this.root.visible) { for (const arm of this.arms) arm.glide?.reset(); return; }
    const { joints } = this;
    joints.doorL.rotation.z = -boss.hatch * 1.9; joints.doorR.rotation.z = boss.hatch * 1.9;

    const base = boss.lava - (1 - boss.up) * DEPTH, breathe = Math.sin(time * 1.4) * 0.25;
    this.torso.position.set(boss.x, base + breathe, boss.z);
    this.torso.rotation.set(0, boss.yaw, 0);
    this.head.rotation.set((0.22 - boss.mouth * 0.35) * (1 - boss.hatch) + Math.sin(time * 1.1) * 0.03, Math.sin(time * 0.7) * 0.08, 0);
    this.jaw.rotation.x = boss.mouth * 0.75;
    // Shoulders heave as he breathes and rise when he roars.
    for (const [n, side] of [['L', 1], ['R', -1]]) bend(joints['shoulder' + n], 0, 0, side * (Math.sin(time * 1.4 - 0.6) * 0.025 + boss.mouth * 0.09));
    joints.heart.scale.setScalar(1 + Math.max(0, Math.sin(this.beat = (this.beat ?? 0) + dt * (boss.enraged ? 9 : 3.4))) ** 4 * 0.12);
    boss.fists.forEach((f, i) => {
      const arm = this.arms[i], s = f.side;
      const shoulder = boss.place({ x: BODY.shoulder.x * s, y: BODY.shoulder.y + breathe, z: BODY.shoulder.z });
      const from = this.a.set(shoulder.x, shoulder.y, shoulder.z), to = this.b.set(f.x, f.y, f.z);
      const elbow = this.v;
      if (boss.arm?.fist === f && boss.arm.elbow) elbow.copy(boss.arm.elbow);
      else { // bend outwards and up
        const reach = from.distanceTo(to), bend = Math.max(2, 17 - reach * 0.28);
        elbow.lerpVectors(from, to, 0.5);
        elbow.x += Math.cos(boss.yaw) * s * bend; elbow.z -= Math.sin(boss.yaw) * s * bend; elbow.y += bend * 0.4;
      }
      arm.at ??= new THREE.Object3D(); arm.glide ??= new Glide([arm.at], { time: 0.25, far: 40 }); // for when it starts or stops leaning on that elbow
      arm.glide.restore(); arm.at.position.copy(elbow); arm.glide.update(dt); elbow.copy(arm.at.position);
      this.stretch(arm.upper, from, elbow); this.stretch(arm.lower, elbow, to);
      arm.elbow.position.copy(elbow);
      arm.elbow.quaternion.copy(arm.lower.quaternion);
      this.grip(arm, boss, f, dt, time);
      arm.fist.position.copy(to);
      arm.fist.lookAt(to.multiplyScalar(2).sub(elbow));
    });
    const rage = boss.enraged ? 0.5 + 0.5 * Math.sin(time * 12) : 0;
    this.lava.color.setRGB(1 + rage * 1.2 + boss.flash * 4, 1 + rage * 0.5 + boss.flash * 4, 1 + boss.flash * 4);
    this.eyeMat.color.set(boss.enraged ? '#ffffff' : '#ffd23f');
    this.metal.userData.flash.value = Math.min(0.45, boss.flash * 4.5);
    this.metal.userData.pulse.value = 1 + Math.sin(time * 2.2) * 0.12 + rage * 0.7 + boss.mouth * 0.3;
  }
  /** Open hands when he reaches or roars, a tight fist for a blow. */
  grip(arm, boss, f, dt, time) {
    const { joints: j, n } = arm, side = f.side;
    const blow = boss.fist === f || (boss.state === 'slam' && !boss.fist) || boss.arm?.fist === f;
    const wide = ['scream', 'rage', 'barrage', 'dying'].includes(boss.state) || (boss.state === 'intro' && boss.clock > 5.3);
    arm.curl += ((blow ? 1 : wide ? 0.12 : 0.5) - arm.curl) * (1 - Math.exp(-9 * dt));
    for (let i = 0; i < 4; i++) {
      const k = Math.max(0, Math.min(1, arm.curl + (blow ? 0 : Math.sin(time * 1.7 - i * 0.7 + side) * 0.08)));
      bend(j[`f${i}a${n}`], -0.25 + k * 1.45, (1 - k) * (i - 1.5) * 0.16 * side, 0);
      bend(j[`f${i}b${n}`], 0.15 + k * 1.75, 0, 0);
    }
    bend(j['t0' + n], arm.curl * 0.5, arm.curl * 1 * side, 0);
    bend(j['t1' + n], 0, arm.curl * 0.8 * side, 0);
  }
}
