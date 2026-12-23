// What the regular enemies look like and how their bodies move. Built with sculpt.js.
// Looks only: sizes for hitting them are in enemies.js (KINDS), and each figure fills its own.
import * as THREE from 'three';
import { Glide } from './glide.js';
import { FUSE } from './enemies.js';
import { WINDUP } from './gunners.js';
import { SPECIAL, poseSpecial, HazardView } from './specialmodels.js';
import { Sculpt, SECTION, skin, bend } from './sculpt.js';
import { traceable } from './retro.js';

const IRON = '#8f8ba6', DARK = '#3b3749', FLESH = '#8e1622', BONE = '#d9cfbd';
// Each kind has one loud colour, so you can tell them apart at a glance.
export const LOUD = { zoomy: '#f7b916', shooty: '#a745e8', shieldy: '#c8202c', explody: '#f0521a', floaty: '#2f6df0', spinny: '#0fb89c', splitty: '#f0458f', seeky: '#86c81c', ...SPECIAL.loud };
export const LIT = { zoomy: '#ffd42a', shooty: '#ff3fd0', shieldy: '#ff2618', core: '#7dff3a', explody: '#ff3c08', floaty: '#59b4ff', spinny: '#2dffd8', splitty: '#ff5cb0', seeky: '#c4ff2e', ...SPECIAL.lit };

/**
 * A pair of legs that bend like a hound's: thigh forward, shin back, foot forward again.
 * size: [thigh, shin, foot] lengths. Returns how high the hips must be.
 */
export function houndLegs(s, { hip, size, thick, loud, plate = IRON, lean = [-0.75, 1.4, -1.15] }) {
  const [thigh, shin, foot] = size, angle = [lean[0], lean[0] + lean[1], lean[0] + lean[1] + lean[2]];
  s.both((side, n) => {
    s.joint('thigh' + n, 'hips', [hip[0] * side, hip[1], hip[2]], [lean[0], 0, 0.1 * side]);
    s.loft([[0.05, thick * 0.7, thick * 0.9], [-thigh * 0.3, thick * 0.95, thick * 1.25], [-thigh, thick * 0.5, thick * 0.6]], { cell: 'sinew', tint: FLESH, shade: [0.6, 1] });
    s.loft([[0.07, thick * 0.6, thick * 0.8, thick * 0.25, 0.02], [-thigh * 0.35, thick * 0.95, thick * 1.2, thick * 0.2, 0.05], [-thigh * 0.92, thick * 0.4, thick * 0.5, thick * 0.1, 0.05]], { tint: plate, section: SECTION.keel });
    s.joint('shin' + n, 'thigh' + n, [0, -thigh, 0], [lean[1], 0, 0]);
    s.loft([[thick * 0.3, thick * 0.6, thick * 0.6], [-thick * 0.3, thick * 0.6, thick * 0.6]], { cell: 'ribbed', tint: DARK, section: SECTION.round });
    s.loft([[0, thick * 0.35, thick * 0.4], [-shin * 0.4, thick * 0.5, thick * 0.55], [-shin, thick * 0.25, thick * 0.3]], { cell: 'sinew', tint: FLESH });
    s.loft([[thick * 0.25, thick * 0.3, thick * 0.3, 0, thick * 0.3], [-shin * 0.3, thick * 0.62, thick * 0.5, 0, thick * 0.2], [-shin * 0.9, thick * 0.3, thick * 0.25, 0, thick * 0.1]], { tint: loud, section: SECTION.keel, shade: [0.6, 1] });
    s.joint('foot' + n, 'shin' + n, [0, -shin, 0], [lean[2], 0, 0]);
    s.loft([[thick * 0.2, thick * 0.4, thick * 0.45], [-foot * 0.7, thick * 0.35, thick * 0.4], [-foot + 0.02, thick * 0.5, thick * 0.5]], { cell: 'ribbed', tint: DARK });
    for (const x of [-0.7, 0.7]) s.limb([x * thick * 0.25, -foot + 0.05, 0.02], [x * thick * 0.75, -foot + 0.015, thick * 1.7], [[0, thick * 0.32, thick * 0.34], [0.55, thick * 0.3, thick * 0.26], [1, 0.015, 0.015]], { cell: 'bone', tint: BONE, shade: [0.7, 1] });
    s.limb([0, -foot + 0.05, 0], [0, -foot + 0.03, -thick * 0.9], [[0, thick * 0.3, thick * 0.3], [1, 0.015, 0.015]], { cell: 'bone', tint: BONE });
  });
  s.now = s.joints[0]; // back to the hips
  return thigh * Math.cos(angle[0]) + shin * Math.cos(angle[1]) + foot * Math.cos(angle[2]);
}

const SHAPE = {
  ...SPECIAL.shape,
  // A starved racing hound of a machine: all legs, a blade for a face and an engine in its back.
  zoomy(s) {
    const loud = LOUD.zoomy;
    s.joint('hips', null, [0, 0, -0.06]);
    const hipsAt = houndLegs(s, { hip: [0.13, 0, 0], size: [0.27, 0.28, 0.2], thick: 0.13, loud });
    s.joints[0].at = [0, hipsAt, -0.06];
    s.joint('body', 'hips', [0, 0, 0]);
    s.limb([0, -0.03, -0.08], [0, 0.2, 0.2], [[0, 0.16, 0.14], [0.35, 0.13, 0.13], [0.7, 0.24, 0.24], [1, 0.16, 0.18]], { cell: 'sinew', tint: FLESH });
    s.limb([0, 0.07, 0.0], [0, 0.23, 0.24], [[0, 0.2, 0.2], [0.5, 0.36, 0.28], [1, 0.2, 0.2]], { tint: IRON, section: SECTION.keel });
    for (let i = 0; i < 3; i++) s.limb([0, 0.12 + i * 0.07, -0.08 + i * 0.1], [0, 0.3 + i * 0.06, -0.24 + i * 0.09], [[0, 0.05, 0.12], [1, 0.012, 0.03]], { tint: loud, section: SECTION.edge });
    s.both((side) => { // two exhausts, lit from inside
      s.limb([0.08 * side * side, 0.1, -0.04], [0.15, 0.2, -0.32], [[0, 0.1, 0.1], [0.6, 0.12, 0.12], [1, 0.15, 0.15]], { cell: 'ribbed', tint: DARK, section: SECTION.round });
      s.limb([0.15, 0.2, -0.315], [0.153, 0.204, -0.33], [[0, 0.1, 0.1], [1, 0.09, 0.09]], { cell: 'plain', tint: LIT.zoomy, glow: 1.2, section: SECTION.round });
    });
    s.joint('head', 'body', [0, 0.25, 0.22]);
    s.limb([0, -0.02, -0.1], [0, 0.04, 0.06], [[0, 0.12, 0.12], [1, 0.12, 0.12]], { cell: 'sinew', tint: FLESH });
    s.limb([0, 0.1, -0.12], [0, 0.02, 0.36], [[0, 0.1, 0.12], [0.25, 0.27, 0.2], [0.6, 0.2, 0.15], [1, 0.02, 0.03]], { tint: loud, shade: [0.8, 1.1] });
    s.limb([0, -0.02, 0], [0, -0.06, 0.27], [[0, 0.17, 0.07], [0.6, 0.12, 0.05], [1, 0.03, 0.03]], { tint: DARK, cell: 'scorched' });
    s.both((side) => {
      s.limb([0.12, 0.085, 0.06], [0.058, 0.06, 0.24], [[0, 0.05, 0.045], [0.4, 0.05, 0.05], [1, 0.02, 0.02]], { cell: 'plain', tint: LIT.zoomy, glow: 1.6 });
      s.limb([0.1, 0.13, -0.06], [0.17, 0.27, -0.36], [[0, 0.04, 0.12], [0.5, 0.035, 0.09], [1, 0.01, 0.02]], { tint: IRON, section: SECTION.edge });
      for (let i = 0; i < 4; i++) s.limb([0.068 - i * 0.012, -0.005, 0.07 + i * 0.055], [0.066 - i * 0.012, -0.055, 0.075 + i * 0.055], [[0, 0.025, 0.035], [1, 0.006, 0.006]], { cell: 'bone', tint: BONE });
    });
    s.both((side, n) => { // arms that are only blades
      s.joint('arm' + n, 'body', [0.17 * side, 0.17, 0.12], [0.5, 0, 0.55 * side]);
      s.loft([[0.05, 0.12, 0.14], [-0.03, 0.14, 0.16], [-0.17, 0.05, 0.06]], { tint: loud });
      s.joint('blade' + n, 'arm' + n, [0, -0.17, 0], [-1.7, 0, 0]);
      s.loft([[0.04, 0.07, 0.07], [-0.04, 0.07, 0.07]], { cell: 'ribbed', tint: DARK, section: SECTION.round });
      s.loft([[0, 0.03, 0.07], [-0.12, 0.035, 0.13, 0, -0.02], [-0.3, 0.025, 0.09, 0, -0.03], [-0.46, 0.006, 0.012, 0, 0.04]], { cell: 'bone', tint: BONE, section: SECTION.edge });
    });
  },
  // A gaunt gunner whose whole face is the cannon. Its jaws open before it fires.
  shooty(s) {
    const loud = LOUD.shooty;
    s.joint('hips', null, [0, 0, 0]);
    const hipsAt = houndLegs(s, { hip: [0.14, 0, 0], size: [0.38, 0.4, 0.28], thick: 0.15, loud, lean: [-0.6, 1.1, -0.95] });
    s.joints[0].at = [0, hipsAt, -0.04];
    s.loft([[0.12, 0.24, 0.2], [0, 0.36, 0.27], [-0.1, 0.2, 0.2]], { tint: DARK, cell: 'ribbed' });
    s.joint('body', 'hips', [0, 0.05, 0]);
    s.loft([[0, 0.17, 0.15], [0.14, 0.14, 0.13], [0.3, 0.22, 0.18]], { cell: 'sinew', tint: FLESH });
    s.loft([[0.16, 0.2, 0.2, 0, 0.02], [0.3, 0.46, 0.34, 0, 0.02], [0.44, 0.52, 0.34], [0.5, 0.26, 0.24]], { tint: IRON, section: SECTION.keel });
    s.both((side) => {
      s.slab([[0, -0.1], [0.2, -0.02], [0.2, 0.17], [0.05, 0.3], [-0.02, 0.1]], 0.04, { at: [0.1, 0.47, -0.05], turn: [-0.35, 0.9, 0], tint: loud }); // the high collar
      for (let i = 0; i < 3; i++) s.limb([0.02, 0.24 + i * 0.06, 0.175 + i * 0.012], [0.16 + i * 0.015, 0.27 + i * 0.06, 0.1], [[0, 0.03, 0.03], [1, 0.02, 0.02]], { tint: DARK, cell: 'plain' });
    });
    // Ammunition drum on its back, with the belt running up into its head.
    s.limb([-0.17, 0.34, -0.24], [0.17, 0.34, -0.24], [[0, 0.26, 0.26], [0.06, 0.32, 0.32], [0.94, 0.32, 0.32], [1, 0.26, 0.26]], { tint: DARK, section: SECTION.round, cell: 'armour' });
    s.limb([-0.05, 0.34, -0.24], [0.05, 0.34, -0.24], [[0, 0.335, 0.335], [1, 0.335, 0.335]], { tint: loud, section: SECTION.round, cap: false });
    for (let i = 0; i < 5; i++) { const a = i / 4; s.box([0.05, 0.085, 0.035], { at: [0.2 - a * 0.06, 0.42 + a * 0.22, -0.2 + a * 0.12 - Math.sin(a * 3) * 0.05], turn: [0.7 - a * 0.5, 0.2, -0.2], tint: '#d8a23a', cell: 'plain' }); }
    s.both((side, n) => { // rags
      s.joint('tail' + n, 'hips', [0.1 * side, 0.03, -0.12], [0.18, 0, 0.06 * side]);
      s.slab([[-0.1, 0.02], [0.11, 0.02], [0.14, -0.4], [0.07, -0.34], [0.03, -0.56], [-0.03, -0.42], [-0.08, -0.5]], 0.02, { tint: loud, cell: 'cloth', bevel: 0.02, shade: [0.8, 0.8] });
    });
    s.joint('head', 'body', [0, 0.52, 0.02]);
    s.limb([0, -0.08, 0], [0, 0.1, 0.02], [[0, 0.13, 0.13], [1, 0.12, 0.12]], { cell: 'sinew', tint: FLESH });
    s.limb([0, 0.13, -0.24], [0, 0.11, 0.2], [[0, 0.1, 0.12], [0.25, 0.27, 0.27], [0.75, 0.32, 0.3], [1, 0.26, 0.25]], { tint: loud, shade: [0.65, 1.1] });
    s.limb([0, 0.27, -0.26], [0, 0.29, 0.13], [[0, 0.02, 0.02], [0.6, 0.06, 0.1], [1, 0.03, 0.03]], { tint: IRON, section: SECTION.edge });
    s.limb([0, 0.11, 0.17], [0, 0.11, 0.52], [[0, 0.21, 0.21], [0.3, 0.16, 0.16], [0.75, 0.15, 0.15], [0.76, 0.2, 0.2], [1, 0.19, 0.19]], { tint: DARK, cell: 'ribbed', section: SECTION.round });
    s.limb([0, 0.11, 0.515], [0, 0.11, 0.525], [[0, 0.12, 0.12], [1, 0.12, 0.12]], { tint: LIT.shooty, cell: 'plain', glow: 0.55, section: SECTION.round });
    s.both(() => s.limb([0.145, 0.17, 0.02], [0.125, 0.16, 0.19], [[0, 0.03, 0.05], [1, 0.02, 0.035]], { tint: LIT.shooty, cell: 'plain', glow: 1.5 }));
    for (let i = 0; i < 4; i++) { // four jaws round the barrel
      const a = Math.PI / 4 + (i * Math.PI) / 2, x = Math.sin(a), y = Math.cos(a);
      s.joint('jaw' + i, 'head', [x * 0.13, 0.11 + y * 0.13, 0.17]);
      s.limb([0, 0, -0.02], [-x * 0.015, -y * 0.015, 0.3], [[0, 0.1, 0.1], [0.45, 0.1, 0.09], [1, 0.02, 0.02]], { tint: IRON, section: SECTION.slabbed });
      s.limb([-x * 0.015, -y * 0.015, 0.24], [-x * 0.05, -y * 0.05, 0.35], [[0, 0.05, 0.05], [1, 0.008, 0.008]], { tint: BONE, cell: 'bone' });
    }
    s.joint('charge', 'head', [0, 0.11, 0.56]);
    s.loft([[-0.8, 0.3, 0.3], [-0.45, 1.5, 1.5], [0.45, 1.5, 1.5], [0.8, 0.3, 0.3]], { tint: LIT.shooty, cell: 'plain', glow: 1.7, section: SECTION.round, matrix: new THREE.Matrix4() });
    s.both((side, n) => { // long hanging arms
      s.joint('arm' + n, 'body', [0.26 * side, 0.42, 0], [-0.25, 0, 0.32 * side]);
      s.loft([[0.09, 0.1, 0.14], [0.03, 0.2, 0.22], [-0.1, 0.13, 0.16]], { tint: loud, section: SECTION.keel });
      s.loft([[0, 0.08, 0.08], [-0.33, 0.06, 0.06]], { cell: 'sinew', tint: FLESH });
      s.joint('blade' + n, 'arm' + n, [0, -0.33, 0], [-0.85, 0, -0.2 * side]);
      s.loft([[0.05, 0.08, 0.09], [-0.12, 0.11, 0.11], [-0.33, 0.06, 0.06]], { tint: IRON, section: SECTION.keel });
      for (const x of [-1, 0, 1]) s.limb([x * 0.025, -0.32, 0], [x * 0.055, -0.5, 0.04 - Math.abs(x) * 0.02], [[0, 0.028, 0.03], [0.5, 0.03, 0.035], [1, 0.006, 0.006]], { cell: 'bone', tint: BONE });
    });
  },
  // A walking siege wall. The shield wears a face; everything that matters is on its back.
  shieldy(s) {
    const loud = LOUD.shieldy;
    s.joint('hips', null, [0, 0.92, -0.06]);
    s.loft([[0.14, 0.5, 0.36], [0, 0.66, 0.46], [-0.14, 0.4, 0.34]], { tint: DARK, cell: 'ribbed' });
    s.slab([[-0.17, 0.06], [0.17, 0.06], [0.13, -0.3], [0, -0.42], [-0.13, -0.3]], 0.05, { at: [0, 0, 0.25], tint: loud, cell: 'scorched' });
    s.both((side, n) => {
      s.joint('thigh' + n, 'hips', [0.23 * side, -0.02, 0], [-0.3, 0, 0.1 * side]);
      s.loft([[0.05, 0.22, 0.26], [-0.42, 0.18, 0.2]], { cell: 'sinew', tint: FLESH });
      s.loft([[0.06, 0.24, 0.26, 0.03, 0.05], [-0.2, 0.3, 0.3, 0.03, 0.05], [-0.38, 0.2, 0.2, 0, 0.06]], { tint: IRON, section: SECTION.keel });
      s.joint('shin' + n, 'thigh' + n, [0, -0.43, 0], [0.55, 0, 0]);
      s.loft([[0.12, 0.12, 0.1, 0, 0.13], [0, 0.24, 0.2, 0, 0.1], [-0.1, 0.14, 0.1, 0, 0.1]], { tint: loud, section: SECTION.keel });
      s.loft([[0.02, 0.2, 0.2], [-0.2, 0.28, 0.3], [-0.4, 0.24, 0.26]], { tint: IRON, section: SECTION.keel, cell: 'scorched' });
      s.joint('foot' + n, 'shin' + n, [0, -0.38, 0], [-0.25, 0, 0]);
      s.loft([[0.08, 0.26, 0.28, 0, 0], [-0.04, 0.3, 0.44, 0, 0.06], [-0.13, 0.34, 0.52, 0, 0.08]], { tint: DARK, section: SECTION.keel, cell: 'armour' });
    });
    s.joint('body', 'hips', [0, 0.1, 0]);
    s.loft([[0, 0.44, 0.34], [0.2, 0.5, 0.36]], { cell: 'sinew', tint: FLESH });
    s.loft([[0.1, 0.5, 0.42], [0.42, 0.98, 0.64, 0, -0.03], [0.68, 0.98, 0.6, 0, -0.05], [0.84, 0.5, 0.4, 0, -0.03]], { tint: IRON, cell: 'scorched' });
    // The power cell on its back: the weak spot, so it's the brightest thing on it.
    s.loft([[0.2, 0.3, 0.12, 0, -0.4], [0.28, 0.4, 0.2, 0, -0.4], [0.7, 0.4, 0.2, 0, -0.4], [0.78, 0.3, 0.12, 0, -0.4]], { tint: LIT.core, cell: 'plain', glow: 1.05 });
    for (const y of [0.3, 0.49, 0.68]) s.loft([[y - 0.028, 0.46, 0.27, 0, -0.4], [y + 0.028, 0.46, 0.27, 0, -0.4]], { tint: DARK, cell: 'plain' });
    s.both(() => {
      s.limb([0.27, 0.16, -0.36], [0.27, 0.84, -0.36], [[0, 0.07, 0.12], [0.5, 0.09, 0.22], [1, 0.05, 0.08]], { tint: loud });
      s.limb([0.33, 0.75, -0.3], [0.4, 1.12, -0.42], [[0, 0.13, 0.13], [0.8, 0.1, 0.1], [0.81, 0.14, 0.14], [1, 0.14, 0.14]], { cell: 'ribbed', tint: DARK, section: SECTION.round });
    });
    s.joint('head', 'body', [0, 0.86, 0.06]);
    s.loft([[-0.1, 0.3, 0.3], [0.02, 0.3, 0.3]], { cell: 'sinew', tint: FLESH });
    s.loft([[-0.08, 0.26, 0.3, 0, 0.05], [0.08, 0.4, 0.42, 0, 0.02], [0.27, 0.38, 0.4], [0.4, 0.16, 0.2, 0, -0.03]], { tint: IRON, section: SECTION.keel });
    s.both(() => {
      s.limb([0.012, 0.15, 0.215], [0.165, 0.2, 0.1], [[0, 0.03, 0.06], [1, 0.03, 0.03]], { tint: LIT.shieldy, cell: 'plain', glow: 1.7 });
      s.limb([0.15, 0.24, 0], [0.36, 0.36, 0.02], [[0, 0.12, 0.12], [1, 0.08, 0.08]], { cell: 'bone', tint: BONE, shade: [0.6, 1] });
      s.limb([0.35, 0.35, 0.02], [0.4, 0.62, 0.12], [[0, 0.085, 0.085], [1, 0.01, 0.01]], { cell: 'bone', tint: BONE });
    });
    s.limb([0, 0.02, 0.24], [0, 0.42, 0.1], [[0, 0.03, 0.03], [0.6, 0.05, 0.07], [1, 0.02, 0.1]], { tint: loud, section: SECTION.edge });
    s.both((side, n) => {
      s.joint('arm' + n, 'body', [0.55 * side, 0.6, 0], [-0.7, 0, 0.18 * side]);
      for (let i = 0; i < 3; i++) s.loft([[0.24 - i * 0.12, 0.2 + i * 0.03, 0.26 + i * 0.03, 0.03 + i * 0.03], [0.12 - i * 0.12, 0.36, 0.46 - i * 0.04, 0.05 + i * 0.03]], { tint: i === 1 ? loud : IRON, cell: 'scorched' });
      s.limb([0.12, 0.2, 0], [0.24, 0.42, -0.03], [[0, 0.09, 0.09], [1, 0.01, 0.01]], { cell: 'bone', tint: BONE });
      s.loft([[0, 0.17, 0.17], [-0.36, 0.14, 0.14]], { cell: 'sinew', tint: FLESH });
      s.joint('blade' + n, 'arm' + n, [0, -0.36, 0], [-0.75, 0, -0.35 * side]);
      s.loft([[0.06, 0.18, 0.2], [-0.16, 0.26, 0.26], [-0.34, 0.2, 0.2]], { tint: IRON });
      s.loft([[-0.33, 0.2, 0.2], [-0.48, 0.18, 0.18]], { cell: 'ribbed', tint: DARK });
    });
    s.joint('shield', 'body', [0, 0.02, 0.72]);
    const slope = { bend: 0.16 }; // curved round it, like a riot shield
    s.slab([[-0.56, 0.98], [0, 0.86], [0.56, 0.98], [0.76, 0.76], [0.72, -0.5], [0.42, -0.86], [0, -1], [-0.42, -0.86], [-0.72, -0.5], [-0.76, 0.76]], 0.1, { ...slope, tint: DARK, cell: 'scorched', bevel: 0.06 });
    s.slab([[-0.46, 0.8], [0, 0.72], [0.46, 0.8], [0.62, 0.62], [0.58, -0.44], [0.34, -0.72], [0, -0.84], [-0.34, -0.72], [-0.58, -0.44], [-0.62, 0.62]], 0.1, { ...slope, at: [0, 0, 0.06], tint: loud, cell: 'scorched', bevel: 0.05, peak: 0.07 });
    s.both(() => {
      s.slab([[0.05, -0.04], [0.42, 0.14], [0.46, 0.3], [0.3, 0.27], [0.07, 0.1]], 0.1, { at: [0, 0.2, 0.17], turn: [0, 0.12, 0], tint: IRON });          // brow
      s.slab([[0.09, -0.02], [0.38, 0.1], [0.36, 0.0], [0.2, -0.08]], 0.05, { at: [0, 0.17, 0.17], turn: [0, 0.12, 0], tint: LIT.shieldy, cell: 'plain', glow: 1.7, bevel: 0.05 }); // eye
      s.slab([[0.03, 0.02], [0.4, 0.13], [0.46, -0.1], [0.3, -0.32], [0.03, -0.4]], 0.04, { at: [0, -0.26, 0.155], turn: [0, 0.12, 0], tint: '#120d16', cell: 'ribbed', bevel: 0.03 }); // mouth
      for (let i = 0; i < 4; i++) {
        const x = 0.06 + i * 0.1;
        s.limb([x, -0.22 + i * 0.03, 0.2 - i * 0.012], [x + 0.01, -0.42 + i * 0.045, 0.23 - i * 0.012], [[0, 0.085, 0.06], [1, 0.012, 0.012]], { cell: 'bone', tint: BONE });
        if (i < 3) s.limb([x + 0.05, -0.66 + i * 0.07, 0.19 - i * 0.012], [x + 0.05, -0.49 + i * 0.05, 0.22 - i * 0.012], [[0, 0.08, 0.06], [1, 0.012, 0.012]], { cell: 'bone', tint: BONE });
      }
      s.limb([0.6, 0.8, 0], [0.84, 1.1, 0.08], [[0, 0.16, 0.12], [1, 0.012, 0.012]], { cell: 'bone', tint: BONE, shade: [0.7, 1] });
      for (const y of [0.45, 0.05, -0.35]) s.limb([0.67, y, -0.02], [0.68, y, 0.06], [[0, 0.09, 0.09], [1, 0.06, 0.06]], { tint: IRON, cell: 'plain', section: SECTION.round });
    });
    s.slab([[-0.09, 0.16], [0.09, 0.16], [0.13, -0.12], [0, -0.2], [-0.13, -0.12]], 0.08, { at: [0, 0.08, 0.2], tint: IRON, peak: 0.05 }); // nose
  },
  // A headless runner with its ribs torn open round a reactor that is about to go.
  explody(s) {
    const loud = LOUD.explody;
    s.joint('hips', null, [0, 0, 0]);
    const hipsAt = houndLegs(s, { hip: [0.15, 0, 0], size: [0.27, 0.27, 0.18], thick: 0.16, loud, lean: [-0.65, 1.2, -1] });
    s.joints[0].at = [0, hipsAt, 0];
    s.loft([[0.1, 0.26, 0.24], [0, 0.36, 0.28], [-0.08, 0.22, 0.2]], { tint: DARK, cell: 'ribbed' });
    s.joint('body', 'hips', [0, 0.06, 0]);
    s.loft([[0, 0.2, 0.18, 0, -0.02], [0.14, 0.24, 0.2, 0, -0.06]], { cell: 'sinew', tint: FLESH });
    s.limb([0, 0.06, -0.2], [0, 0.86, -0.18], [[0, 0.2, 0.14], [0.3, 0.42, 0.24], [0.75, 0.56, 0.26], [1, 0.34, 0.24]], { tint: IRON, cell: 'scorched' });
    for (let i = 0; i < 4; i++) s.limb([0, 0.18 + i * 0.17, -0.28], [0, 0.25 + i * 0.17, -0.44], [[0, 0.08, 0.12], [1, 0.015, 0.02]], { cell: 'bone', tint: BONE });
    s.loft([[0.8, 0.62, 0.4, 0, -0.02], [0.88, 0.7, 0.48], [0.95, 0.4, 0.34]], { cell: 'hazard', tint: '#f2b51e' });
    s.loft([[0.94, 0.2, 0.2], [1.02, 0.17, 0.17], [1.03, 0.26, 0.26], [1.08, 0.24, 0.24]], { cell: 'ribbed', tint: DARK, section: SECTION.round });
    s.loft([[1.06, 0.17, 0.17], [1.085, 0.15, 0.15]], { cell: 'plain', tint: LIT.explody, glow: 1.4, section: SECTION.round });
    s.both((side) => s.limb([0.2, 0.9, -0.1], [0.26, 0.2, -0.3], [[0, 0.05, 0.05], [0.5, 0.06, 0.06], [1, 0.04, 0.04]], { cell: 'ribbed', tint: loud, section: SECTION.round }));
    s.joint('core', 'body', [0, 0.47, 0.08]);
    s.loft([[-0.27, 0.16, 0.16], [-0.16, 0.42, 0.4], [0.04, 0.5, 0.46], [0.2, 0.38, 0.36], [0.28, 0.14, 0.14]], { cell: 'plain', tint: LIT.explody, glow: 0.85, shade: [0.45, 1], section: SECTION.round });
    const burnt = { tint: '#1c1016', cell: 'plain', bevel: 0.02 }; // a howling face burnt into it
    s.both(() => {
      s.slab([[0.0, 0.02], [0.05, 0.06], [0.1, 0.045], [0.115, -0.03], [0.05, -0.05], [0.0, -0.03]], 0.05, { ...burnt, at: [0.035, 0.075, 0.2], turn: [-0.15, 0.35, 0] });
      s.slab([[-0.02, 0.1], [0.05, 0.13], [0.07, -0.12], [-0.03, -0.06]], 0.05, { tint: '#3a2830', cell: 'scorched', at: [0.2, 0.02, 0.06], turn: [0, 1.3, 0] });
    });
    s.slab([[-0.05, 0.06], [0.05, 0.06], [0.085, -0.03], [0.05, -0.13], [-0.05, -0.13], [-0.085, -0.03]], 0.06, { ...burnt, at: [0, -0.08, 0.215], turn: [0.12, 0, 0] });
    s.slab([[-0.14, 0.02], [0, 0.07], [0.14, 0.02], [0.09, -0.07], [-0.07, -0.06]], 0.06, { tint: '#3a2830', cell: 'scorched', at: [0, 0.2, 0.13], turn: [-0.85, 0, 0] });
    s.both((side, n) => { // the ribs hinge at the spine, so they can burst open
      s.joint('rib' + n, 'body', [0.17 * side, 0.44, -0.14]);
      for (let i = 0; i < 4; i++) {
        const y = 0.3 - i * 0.19, w = [0.22, 0.3, 0.27, 0.17][i];
        s.limb([0, y, 0], [w, y - 0.03, 0.17], [[0, 0.1, 0.07], [1, 0.1, 0.07]], { tint: IRON });
        s.limb([w, y - 0.03, 0.15], [w - 0.03, y - 0.04, 0.36], [[0, 0.1, 0.075], [1, 0.08, 0.06]], { tint: loud });
        s.limb([w - 0.03, y - 0.04, 0.34], [w - 0.2, y - 0.02 - (1.5 - i) * 0.03, 0.47], [[0, 0.08, 0.06], [1, 0.012, 0.012]], { cell: 'bone', tint: BONE });
      }
    });
    s.both((side, n) => {
      s.joint('arm' + n, 'body', [0.34 * side, 0.82, -0.06], [-0.5, 0, 0.9 * side]);
      s.loft([[0.1, 0.1, 0.12], [0.02, 0.22, 0.24], [-0.1, 0.14, 0.15]], { tint: loud });
      s.loft([[0, 0.09, 0.09], [-0.27, 0.07, 0.07]], { cell: 'sinew', tint: FLESH });
      s.joint('blade' + n, 'arm' + n, [0, -0.27, 0], [-1.2, 0, -0.5 * side]);
      s.loft([[0.04, 0.09, 0.09], [-0.1, 0.12, 0.12], [-0.25, 0.07, 0.07]], { tint: IRON });
      for (const x of [-1, 0, 1]) s.limb([x * 0.03, -0.24, 0], [x * 0.09, -0.4, 0.05], [[0, 0.035, 0.04], [1, 0.008, 0.008]], { cell: 'bone', tint: BONE });
    });
  },
  // A drowned bell with one huge eye. Hangs in the air on nothing, inside a ring of guns.
  floaty(s) {
    const loud = LOUD.floaty;
    s.joint('hips', null, [0, 0.78, 0]);
    s.joint('body', 'hips', [0, 0, 0]);
    s.loft([[-0.32, 0.3, 0.3], [-0.2, 0.62, 0.58], [0.02, 0.76, 0.7], [0.2, 0.66, 0.62], [0.3, 0.4, 0.4]], { cell: 'sinew', tint: FLESH, section: SECTION.round });
    s.loft([[0.08, 0.86, 0.8, 0, -0.03], [0.24, 0.82, 0.76, 0, -0.03], [0.42, 0.5, 0.48, 0, -0.04], [0.5, 0.16, 0.16, 0, -0.05]], { tint: loud });
    s.limb([0, 0.3, 0.3], [0, 0.72, -0.3], [[0, 0.04, 0.06], [0.5, 0.06, 0.2], [1, 0.015, 0.02]], { tint: IRON, section: SECTION.edge });
    s.both(() => {
      s.limb([0.3, 0.12, 0.26], [0.1, -0.34, 0.3], [[0, 0.13, 0.1], [0.6, 0.1, 0.09], [1, 0.02, 0.02]], { tint: IRON, section: SECTION.keel }); // cheek plates
      s.limb([0.36, 0.1, -0.12], [0.24, -0.36, -0.16], [[0, 0.2, 0.12], [0.6, 0.13, 0.1], [1, 0.02, 0.02]], { tint: IRON, section: SECTION.keel });
    });
    s.both((side, n) => {
      s.joint('fin' + n, 'body', [0.36 * side, 0.22, -0.12], [0, 0, 0.35 * side]);
      s.slab([[0, 0.08], [0.34, 0.3], [0.62, 0.24], [0.46, 0.08], [0.5, -0.1], [0.28, -0.04], [0.2, -0.2], [0, -0.1]], 0.035, { turn: [0, 0.35, 0], tint: loud, cell: 'cloth', bevel: 0.03 });
      s.limb([0, 0.06, 0], [0.56, 0.24, -0.2], [[0, 0.07, 0.07], [1, 0.015, 0.015]], { cell: 'bone', tint: BONE });
    });
    s.joint('head', 'body', [0, 0, 0.2]); // the eye
    s.loft([[-0.27, 0.12, 0.1], [-0.17, 0.4, 0.28], [0, 0.5, 0.36], [0.17, 0.4, 0.28], [0.27, 0.12, 0.1]], { cell: 'bone', tint: '#efe6d6', section: SECTION.round });
    s.limb([0, 0, 0.12], [0, 0, 0.2], [[0, 0.3, 0.3], [1, 0.24, 0.24]], { cell: 'plain', tint: LIT.floaty, glow: 0.8, section: SECTION.round });
    s.limb([0, 0, 0.18], [0, 0, 0.225], [[0, 0.07, 0.21], [1, 0.05, 0.17]], { cell: 'plain', tint: '#0a0812', section: SECTION.edge });
    s.joint('lid', 'head', [0, 0.05, 0]);
    s.limb([-0.26, 0.14, 0.05], [0.26, 0.14, 0.05], [[0, 0.1, 0.16], [0.5, 0.17, 0.42], [1, 0.1, 0.16]], { tint: loud, section: SECTION.keel });
    s.joint('charge', 'head', [0, 0, 0.36]);
    s.loft([[-0.8, 0.3, 0.3], [-0.45, 1.5, 1.5], [0.45, 1.5, 1.5], [0.8, 0.3, 0.3]], { tint: LIT.floaty, cell: 'plain', glow: 1.7, section: SECTION.round, matrix: new THREE.Matrix4() });
    s.joint('halo', 'body', [0, 0.02, -0.14]); // eight barrels, one for each bullet of a ring
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, b = ((i + 1) / 8) * Math.PI * 2, R = 0.68, at = (q, k = R) => [Math.sin(q) * k, Math.cos(q) * k, 0];
      s.limb(at(a), at(b), [[0, 0.06, 0.09], [1, 0.06, 0.09]], { tint: DARK, cell: 'ribbed' });
      const [x, y] = at(a);
      s.limb([x, y, -0.1], [x, y, 0.2], [[0, 0.09, 0.09], [0.3, 0.13, 0.13], [0.7, 0.08, 0.08], [0.72, 0.11, 0.11], [1, 0.1, 0.1]], { tint: i % 2 ? IRON : loud, section: SECTION.round });
      s.limb([x, y, 0.195], [x, y, 0.205], [[0, 0.06, 0.06], [1, 0.06, 0.06]], { tint: LIT.floaty, cell: 'plain', glow: 1.3, section: SECTION.round });
    }
    for (let i = 0; i < 5; i++) { // what trails underneath
      const a = (i / 5) * Math.PI * 2 + 0.3, long = 0.2 + (i % 2) * 0.07;
      s.joint('string' + i, 'body', [Math.sin(a) * 0.17, -0.28, Math.cos(a) * 0.15 - 0.03], [0.15 * Math.cos(a), 0, -0.2 * Math.sin(a)]);
      s.loft([[0.05, 0.09, 0.09], [-long, 0.05, 0.05]], { cell: 'sinew', tint: FLESH });
      s.joint('tip' + i, 'string' + i, [0, -long, 0]);
      s.loft([[0.02, 0.06, 0.06], [-0.1, 0.035, 0.05], [-0.26, 0.006, 0.01]], { cell: 'bone', tint: BONE, section: SECTION.edge });
    }
  },
  // A war top on hound's legs. The drum in its chest turns, and so do its three guns.
  spinny(s) {
    const loud = LOUD.spinny;
    s.joint('hips', null, [0, 0, 0]);
    const hipsAt = houndLegs(s, { hip: [0.2, 0, 0], size: [0.34, 0.36, 0.24], thick: 0.17, loud, lean: [-0.7, 1.25, -1.05] });
    s.joints[0].at = [0, hipsAt, 0];
    s.loft([[0.14, 0.24, 0.24], [0.02, 0.44, 0.36], [-0.1, 0.26, 0.24]], { tint: DARK, cell: 'ribbed' });
    s.joint('body', 'hips', [0, 0.1, 0]);
    s.loft([[0, 0.2, 0.2], [0.12, 0.16, 0.16], [0.62, 0.16, 0.16]], { cell: 'sinew', tint: FLESH, section: SECTION.round });
    s.joint('drum', 'body', [0, 0.36, 0]);
    s.loft([[-0.24, 0.3, 0.3], [-0.14, 0.66, 0.66], [-0.08, 0.72, 0.72]], { tint: IRON, section: SECTION.round });
    s.loft([[-0.08, 0.62, 0.62], [0.08, 0.62, 0.62]], { cell: 'ribbed', tint: DARK, section: SECTION.round });
    s.loft([[0.08, 0.72, 0.72], [0.13, 0.7, 0.7], [0.22, 0.32, 0.32]], { tint: loud, section: SECTION.round });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2, b = a + Math.PI / 3, out = (k, y = 0, q = a) => [Math.sin(q) * k, y, Math.cos(q) * k];
      s.limb(out(0.24), out(0.5), [[0, 0.2, 0.2], [0.7, 0.24, 0.24], [1, 0.17, 0.17]], { tint: loud });
      s.limb(out(0.48), out(0.8), [[0, 0.12, 0.12], [0.7, 0.11, 0.11], [0.72, 0.17, 0.17], [1, 0.16, 0.16]], { cell: 'ribbed', tint: DARK, section: SECTION.round });
      s.limb(out(0.795), out(0.81), [[0, 0.1, 0.1], [1, 0.1, 0.1]], { cell: 'plain', tint: LIT.spinny, glow: 1.4, section: SECTION.round });
      s.limb(out(0.32, 0.02, b), out(0.72, -0.1, b + 0.25), [[0, 0.09, 0.16], [0.5, 0.06, 0.14], [1, 0.01, 0.02]], { cell: 'bone', tint: BONE, section: SECTION.edge }); // and a blade between each
    }
    s.joint('head', 'body', [0, 0.64, 0]);
    s.loft([[-0.06, 0.16, 0.16], [0.06, 0.16, 0.16]], { cell: 'sinew', tint: FLESH });
    s.loft([[0.0, 0.3, 0.32], [0.1, 0.44, 0.44], [0.24, 0.4, 0.4], [0.35, 0.24, 0.26, 0, -0.03], [0.4, 0.1, 0.12, 0, -0.05]], { tint: loud, section: SECTION.keel });
    for (const x of [-0.11, 0, 0.11]) s.limb([x, 0.2, x ? 0.06 : 0.12], [x * 1.9, x ? 0.42 : 0.5, -0.42], [[0, 0.03, 0.05], [0.45, 0.04, 0.17], [1, 0.01, 0.02]], { tint: x ? IRON : DARK, section: SECTION.edge }); // swept-back crests
    s.loft([[-0.05, 0.2, 0.2, 0, 0.05], [0.02, 0.3, 0.26, 0, 0.05]], { tint: IRON });
    s.both((side) => { // eyes of two sizes: it has been doing this for a while
      const big = side > 0 ? 1 : 0.7;
      s.limb([0.085, 0.14, 0.13], [0.1, 0.15, 0.21], [[0, 0.15 * big, 0.15 * big], [1, 0.12 * big, 0.12 * big]], { tint: DARK, section: SECTION.round });
      s.limb([0.1, 0.15, 0.2], [0.102, 0.152, 0.22], [[0, 0.095 * big, 0.095 * big], [1, 0.08 * big, 0.08 * big]], { cell: 'plain', tint: LIT.spinny, glow: 1.6, section: SECTION.round });
      s.limb([0.17, 0.2, -0.02], [0.36, 0.34, -0.14], [[0, 0.08, 0.08], [1, 0.01, 0.01]], { cell: 'bone', tint: BONE });
    });
  },
  // Two halves of one enormous skull that disagree. They open down the middle to spit.
  splitty(s) {
    const loud = LOUD.splitty;
    s.joint('hips', null, [0, 0, 0]);
    const hipsAt = houndLegs(s, { hip: [0.27, 0, 0], size: [0.3, 0.3, 0.22], thick: 0.24, loud, lean: [-0.6, 1.1, -0.95] });
    s.joints[0].at = [0, hipsAt, 0];
    s.loft([[0.16, 0.5, 0.4], [0.02, 0.62, 0.46], [-0.12, 0.36, 0.32]], { tint: DARK, cell: 'ribbed' });
    s.joint('body', 'hips', [0, 0.14, 0]);
    s.limb([0, 0, -0.26], [0, 1.0, -0.3], [[0, 0.24, 0.2], [0.5, 0.34, 0.2], [1, 0.16, 0.14]], { cell: 'sinew', tint: FLESH });
    for (let i = 0; i < 5; i++) s.limb([0, 0.12 + i * 0.19, -0.34], [0, 0.2 + i * 0.19, -0.56 + i * 0.02], [[0, 0.1, 0.12], [1, 0.015, 0.02]], { cell: 'bone', tint: BONE });
    s.joint('core', 'body', [0, 0.5, 0.06]);
    s.loft([[-0.24, 0.14, 0.14], [-0.14, 0.4, 0.4], [0.02, 0.48, 0.48], [0.16, 0.38, 0.38], [0.24, 0.14, 0.14]], { cell: 'plain', tint: LIT.splitty, glow: 1, shade: [0.6, 1], section: SECTION.round });
    s.both((side, n) => {
      s.joint('half' + n, 'body', [0.06 * side, 0.5, -0.3]);
      s.loft([[-0.5, 0.2, 0.36, 0.16, 0.3], [-0.3, 0.42, 0.62, 0.26, 0.3], [0.1, 0.5, 0.74, 0.29, 0.28], [0.4, 0.42, 0.66, 0.25, 0.24], [0.62, 0.16, 0.36, 0.13, 0.2]], { tint: loud, cell: 'scorched' });
      s.loft([[0.16, 0.56, 0.4, 0.29, 0.14], [0.36, 0.5, 0.4, 0.27, 0.12], [0.58, 0.24, 0.3, 0.17, 0.1]], { tint: IRON }); // a plate over the top
      s.slab([[0, 0.03], [0.12, 0.09], [0.22, 0.02], [0.17, -0.07], [0.04, -0.07]], 0.05, { at: [0.2, 0.13, 0.66], turn: [-0.1, 0.35, side > 0 ? 0 : 0.35], tint: '#120d16', cell: 'plain' });
      s.limb([0.31, 0.135, 0.63], [0.325, 0.135, 0.69], [[0, 0.09, 0.075], [1, 0.06, 0.05]], { cell: 'plain', tint: LIT.splitty, glow: 1.6 });
      for (let i = 0; i < 6; i++) { // teeth all the way down the split
        const y = 0.42 - i * 0.155, z = 0.6 - Math.abs(i - 2) * 0.035, off = side > 0 ? 0 : 0.07;
        s.limb([0.1, y - off, z], [-0.05, y - off - 0.03, z + 0.05], [[0, 0.11, 0.1], [0.5, 0.07, 0.07], [1, 0.012, 0.012]], { cell: 'bone', tint: BONE });
      }
      s.limb([0.36, 0.44, 0.1], [0.62, 0.74, 0.0], [[0, 0.16, 0.16], [0.6, 0.1, 0.1], [1, 0.012, 0.012]], { cell: 'bone', tint: BONE, shade: [0.6, 1] });
    });
  },
  // A stooped missile rack. One long lens for a head, and it never blinks.
  seeky(s) {
    const loud = LOUD.seeky;
    s.joint('hips', null, [0, 0, 0]);
    const hipsAt = houndLegs(s, { hip: [0.17, 0, 0], size: [0.36, 0.38, 0.26], thick: 0.16, loud, lean: [-0.7, 1.3, -1.1] });
    s.joints[0].at = [0, hipsAt, -0.04];
    s.loft([[0.12, 0.28, 0.24], [0, 0.4, 0.3], [-0.1, 0.22, 0.2]], { tint: DARK, cell: 'ribbed' });
    s.joint('body', 'hips', [0, 0.06, 0]);
    s.limb([0, 0, -0.04], [0, 0.44, 0.1], [[0, 0.22, 0.2], [0.4, 0.18, 0.18], [1, 0.3, 0.26]], { cell: 'sinew', tint: FLESH });
    s.limb([0, 0.16, 0.02], [0, 0.56, 0.1], [[0, 0.24, 0.26], [0.5, 0.52, 0.42], [1, 0.36, 0.3]], { tint: IRON });
    s.limb([0, 0.2, 0.22], [0, 0.44, 0.33], [[0, 0.08, 0.06], [0.6, 0.2, 0.1], [1, 0.1, 0.06]], { tint: loud, section: SECTION.keel });
    s.both(() => s.limb([0.12, 0.46, 0], [0.34, 0.62, -0.06], [[0, 0.14, 0.14], [1, 0.12, 0.12]], { cell: 'ribbed', tint: DARK, section: SECTION.round }));
    s.both((side, n) => {
      s.joint('pod' + n, 'body', [0.42 * side, 0.64, -0.08]);
      s.limb([0, 0.02, -0.34], [0, 0.02, 0.26], [[0, 0.2, 0.24], [0.15, 0.3, 0.38], [0.85, 0.3, 0.38], [1, 0.26, 0.34]], { tint: loud, section: SECTION.slabbed });
      s.limb([0, 0.02, -0.08], [0, 0.02, 0.02], [[0, 0.33, 0.41], [1, 0.33, 0.41]], { cell: 'hazard', tint: '#e8e0c8' });
      for (const y of [-0.075, 0.115]) { // a loaded tube, with a nose already poking out
        s.limb([0, y, 0.2], [0, y, 0.29], [[0, 0.18, 0.18], [1, 0.18, 0.18]], { cell: 'plain', tint: '#17121c', section: SECTION.round });
        s.limb([0, y, 0.28], [0, y, 0.4], [[0, 0.12, 0.12], [0.4, 0.1, 0.1], [1, 0.015, 0.015]], { cell: 'plain', tint: LIT.seeky, glow: 0.9, section: SECTION.round });
      }
      s.slab([[-0.02, 0], [0.2, 0.05], [0.16, 0.26], [0.0, 0.16]], 0.03, { at: [0.12, 0.14, -0.28], turn: [0, 1.2, 0], tint: IRON }); // tail fin
    });
    s.joint('head', 'body', [0, 0.56, 0.16]);
    s.limb([0, -0.06, -0.06], [0, 0.06, 0.04], [[0, 0.14, 0.14], [1, 0.13, 0.13]], { cell: 'sinew', tint: FLESH });
    s.limb([0, 0.1, -0.12], [0, 0.07, 0.24], [[0, 0.14, 0.16], [0.3, 0.28, 0.27], [1, 0.26, 0.25]], { tint: IRON });
    s.limb([0, 0.07, 0.22], [0, 0.06, 0.4], [[0, 0.27, 0.27], [0.5, 0.24, 0.24], [0.52, 0.3, 0.3], [1, 0.28, 0.28]], { cell: 'ribbed', tint: DARK, section: SECTION.round });
    s.limb([0, 0.06, 0.39], [0, 0.06, 0.42], [[0, 0.22, 0.22], [1, 0.17, 0.17]], { cell: 'plain', tint: LIT.seeky, glow: 1.3, section: SECTION.round });
    s.limb([-0.2, 0.2, 0.36], [0.2, 0.2, 0.36], [[0, 0.03, 0.08], [0.5, 0.05, 0.16], [1, 0.03, 0.08]], { tint: loud, section: SECTION.edge }); // a stern brow
    s.limb([0.09, 0.2, -0.05], [0.13, 0.52, -0.16], [[0, 0.03, 0.03], [1, 0.012, 0.012]], { cell: 'plain', tint: DARK });
    s.both((side, n) => {
      s.joint('arm' + n, 'body', [0.25 * side, 0.4, 0.08], [-0.5, 0, 0.3 * side]);
      s.loft([[0.06, 0.09, 0.1], [-0.2, 0.06, 0.06]], { cell: 'sinew', tint: FLESH });
      s.joint('blade' + n, 'arm' + n, [0, -0.2, 0], [-1.1, 0, -0.3 * side]);
      s.loft([[0.04, 0.08, 0.08], [-0.12, 0.1, 0.1], [-0.2, 0.05, 0.05]], { tint: IRON });
      for (const x of [-1, 1]) s.limb([x * 0.02, -0.18, 0], [x * 0.05, -0.32, 0.03], [[0, 0.03, 0.03], [1, 0.006, 0.006]], { cell: 'bone', tint: BONE });
    });
  },
};
// How each one runs. pace: steps; swing: how far the thighs go; bob: metres.
const GAIT = {
  zoomy: { pace: 22, swing: 0.85, bob: 0.05, lean: 0.16 }, shooty: { pace: 11, swing: 0.5, bob: 0.04, lean: 0.1 },
  shieldy: { pace: 7.5, swing: 0.42, bob: 0.05, lean: 0.06 }, explody: { pace: 16, swing: 0.75, bob: 0.06, lean: 0.12 },
  floaty: { pace: 0, swing: 0, bob: 0, lean: 0.25 }, spinny: { pace: 11, swing: 0.5, bob: 0.05, lean: 0.08 },
  splitty: { pace: 8.5, swing: 0.45, bob: 0.06, lean: 0.07 }, seeky: { pace: 11, swing: 0.5, bob: 0.04, lean: 0.12 },
  ...SPECIAL.gait,
};
const RIM = { zoomy: '#8a6a30', shooty: '#7a3aa0', shieldy: '#80405a', explody: '#a04a20', floaty: '#3060b0', spinny: '#20806a', splitty: '#a03a70', seeky: '#5a8020', ...SPECIAL.rim };

const moulds = {};
function mould(kind) {
  if (moulds[kind]) return moulds[kind];
  const s = new Sculpt(kind === 'shieldy' ? 34 : 44);
  SHAPE[kind](s);
  return (moulds[kind] = s.finish());
}
/** A figure of one kind: { root, joints, material, stride }. */
export function buildEnemy(kind, lava = false) {
  const look = { ...mould(kind)(skin({ lava, rim: RIM[kind] })), kind, stride: 0, lean: 0, air: 0, turn: 0, scare: { peek: 0, balk: 0, bolt: 0 } };
  look.root.rotation.order = 'YXZ';
  look.glide = new Glide(Object.values(look.joints), { far: 2 });
  return look;
}

/** Puts a figure in the pose for what its enemy is doing. */
export function poseEnemy(m, e, dt, time) {
  const { joints: j, kind } = m, b = e.body, gait = GAIT[kind];
  const ease = 1 - Math.exp(-14 * dt);
  const speed = Math.hypot(b.vx, b.vz), go = Math.min(1, speed / 5);
  const ahead = b.vx * Math.sin(e.facing) + b.vz * Math.cos(e.facing), aside = b.vx * Math.cos(e.facing) - b.vz * Math.sin(e.facing);
  m.stride += dt * gait.pace * go * (ahead < -1 ? -1 : 1);
  m.air += ((b.grounded ? 0 : 1) - m.air) * ease;
  m.lean += ((speed > 0.5 ? ahead / speed : 0) * go - m.lean) * ease;
  m.turn += (Math.max(-1, Math.min(1, aside / 8)) - m.turn) * ease;
  const breath = Math.sin(time * 2.6 + e.phase), jolt = e.flash * 5;
  const step = Math.sin(m.stride), run = go * (1 - m.air);
  const low = e.act === 'crouch' ? Math.min(1, e.clock / 0.16) : 0;

  j.hips.position.y = j.hips.userData.at[1] + Math.abs(Math.cos(m.stride)) * gait.bob * run - gait.bob * 0.5 * run - low * 0.16;
  if (j.thighL) for (const [n, side] of [['L', 1], ['R', -1]]) {
    const swing = step * side, lift = Math.max(0, Math.cos(m.stride) * side);
    const tuck = n === 'L' ? 1 : 0.45;
    bend(j['thigh' + n], -swing * gait.swing * run - m.air * 0.7 * tuck - low * 0.55, 0, 0);
    bend(j['shin' + n], lift * gait.swing * 1.1 * run + m.air * 0.8 * tuck + low * 0.95, 0, 0);
    bend(j['foot' + n], (swing * 0.4 - lift * 0.5) * gait.swing * run + m.air * 0.5 - low * 0.4, 0, 0);
  }
  bend(j.body, m.lean * gait.lean + breath * 0.015 - jolt * 0.5 + low * 0.3, step * 0.1 * run, step * 0.05 * run - m.turn * 0.22);
  if (j.head) bend(j.head, -m.lean * gait.lean * 0.8 + breath * 0.02 - jolt * 0.4 - low * 0.2, -step * 0.1 * run, m.turn * 0.15);
  m.material.userData.pulse.value = 1 + breath * 0.12;
  let white = Math.min(0.75, e.flash * 7);

  if (kind === 'zoomy') { // blades trail behind when it runs and come forward when it jumps at you
    const strike = e.act === 'pounce' ? 1 : 0;
    for (const [n, side] of [['L', 1], ['R', -1]]) {
      bend(j['arm' + n], 0.5 * run - step * side * 0.25 * run - low * 0.6 - strike * 2.1, 0, side * (low * 0.5 + strike * 0.3));
      bend(j['blade' + n], run * 0.5 + low * 0.5 + strike * 1.1, 0, 0);
    }
    if (low) m.material.userData.pulse.value = 1.8;
  }
  if (kind === 'shooty') {
    const open = e.act === 'aim' ? Math.min(1, e.clock / 0.3) : e.act === 'burst' ? 1 : 0;
    m.open = (m.open ?? 0) + (open - (m.open ?? 0)) * ease;
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; bend(j['jaw' + i], -Math.cos(a) * 0.95 * m.open, Math.sin(a) * 0.95 * m.open, 0); }
    j.charge.scale.setScalar(e.act === 'aim' ? 0.05 + e.clock * 0.3 : e.act === 'burst' ? 0.2 - Math.min(0.1, e.clock) : 0.001);
    if (e.act === 'burst') j.head.rotation.x -= Math.max(0, 0.1 - e.clock) * 2.5;
    for (const [n, side] of [['L', 1], ['R', -1]]) {
      bend(j['arm' + n], step * side * 0.35 * run - m.open * 0.35, 0, side * (m.open * 0.35 + m.air * 0.5));
      bend(j['blade' + n], -m.open * 0.5, 0, 0);
      bend(j['tail' + n], Math.max(0, m.lean) * 0.5 + m.air * 0.6 + Math.sin(time * 6 + side) * 0.07 * (0.4 + go), 0, 0);
    }
  }
  if (kind === 'shieldy') {
    const bash = e.act !== 'bash' ? 0 : e.clock < 0.5 ? -0.25 * (e.clock / 0.5) : Math.max(0, 1.1 - (e.clock - 0.5) * 3);
    j.shield.position.z = j.shield.userData.at[2] + bash;
    j.shield.position.y = j.shield.userData.at[1] + breath * 0.012;
    bend(j.shield, bash < 0 ? bash * 0.5 : bash * 0.12, 0, 0);
    for (const [n, side] of [['L', 1], ['R', -1]]) { bend(j['arm' + n], -bash * 0.8, 0, 0); bend(j['blade' + n], bash * 0.6, 0, 0); }
    if (bash < 0) m.material.userData.pulse.value = 1.7;
    j.body.rotation.x += bash * 0.22;
  }
  if (kind === 'explody') {
    const k = e.act === 'fuse' ? Math.min(1, e.clock / FUSE) : 0;
    j.core.scale.setScalar(1 + k * 0.75 + Math.sin(time * 9 + e.phase) * 0.035);
    j.core.rotation.y = Math.sin(time * 3) * 0.08;
    for (const [n, side] of [['L', 1], ['R', -1]]) {
      bend(j['rib' + n], 0, side * (k * 0.95 + breath * 0.04), 0);
      bend(j['arm' + n], Math.sin(m.stride * 0.5 + side) * 0.5 * run - k * 1.2, 0, side * (0.25 * Math.sin(time * 11 + side) * run + k * 0.7));
    }
    m.material.userData.pulse.value = 1 + Math.sin(time * 9 + e.phase) * 0.25 + k * 0.8;
    if (k) white = Math.max(white, Math.sin(k * k * 40) > 0 ? 0.7 : 0);
  }
  // The gunners: `ready` runs from 0 to 1 while one is about to fire, so you can see it coming.
  const ready = WINDUP[kind] && e.act === 'aim' ? Math.min(1, e.clock / WINDUP[kind]) : 0, firing = WINDUP[kind] && e.act === 'burst';
  if (ready) m.material.userData.pulse.value = 1 + ready * 0.9;
  if (kind === 'floaty') {
    m.open = (m.open ?? 0) + ((ready || firing ? 1 : 0) - (m.open ?? 0)) * ease;
    m.spun = (m.spun ?? 0) + dt * (0.6 + m.open * 5);
    j.hips.position.y += breath * 0.04;
    bend(j.body, m.lean * gait.lean - jolt * 0.5, 0, -m.turn * 0.35);
    bend(j.head, 0.3 * m.open, 0, 0); // looks down at you
    j.halo.rotation.z = m.spun;
    j.halo.scale.setScalar(1 + m.open * 0.18);
    bend(j.lid, -0.75 * m.open + (Math.sin(time * 0.9 + e.phase) > 0.985 ? 0.6 : 0), 0, 0);
    j.charge.scale.setScalar(ready ? 0.03 + ready * 0.16 : 0.001);
    for (const [n, side] of [['L', 1], ['R', -1]]) bend(j['fin' + n], 0, 0, side * (Math.sin(time * 7 + e.phase) * 0.3 + 0.1));
    for (let i = 0; i < 5; i++) {
      const sway = Math.sin(time * 3 + i * 1.3 + e.phase) * 0.16;
      bend(j['string' + i], sway + Math.max(-0.7, Math.min(0.7, ahead * 0.08)), 0, sway * 0.6 - aside * 0.05);
      bend(j['tip' + i], sway * 1.6 + ahead * 0.04, 0, 0);
    }
  }
  if (kind === 'spinny') {
    j.drum.rotation.y = (e.spin ?? time * 0.6) - e.facing; // the guns point where the bullets go
    if (firing) { bend(j.head, 0.05, Math.sin(time * 26) * 0.12, Math.sin(time * 19) * 0.1); j.body.rotation.z += Math.sin(time * 17) * 0.05; }
    j.hips.position.y -= (ready || (firing ? 1 : 0)) * 0.07;
  }
  if (kind === 'splitty') {
    m.open = (m.open ?? 0) + ((firing ? 1.15 - e.clock * 2 : ready * 0.75) - (m.open ?? 0)) * ease;
    const apart = Math.max(0, m.open);
    j.core.scale.setScalar(firing ? 0.25 + e.clock : 0.8 + ready * 0.35 + breath * 0.04);
    for (const [n, side] of [['L', 1], ['R', -1]]) bend(j['half' + n], step * side * 0.04 * run, side * (apart * 0.7 + 0.03 + breath * 0.015), -side * apart * 0.1);
  }
  if (kind === 'seeky') {
    m.open = (m.open ?? 0) + ((ready || firing ? 1 : 0) - (m.open ?? 0)) * ease;
    for (const [n, side] of [['L', 1], ['R', -1]]) {
      const kick = firing && (e.shotsLeft % 2 ? -1 : 1) === side ? Math.max(0, e.volley) * 1.5 : 0;
      bend(j['pod' + n], -0.6 * m.open - kick, side * 0.25 * m.open, 0);
      bend(j['arm' + n], step * side * 0.3 * run, 0, side * m.air * 0.4);
    }
    j.head.rotation.z += Math.sin(time * 1.3 + e.phase) * 0.12 * (1 - m.open); // tilts its head, like a curious bird
  }
  poseSpecial(m, e, { ease, breath, step, run, time, low });
  poseScared(m, e, ease, time);
  m.material.userData.flash.value = white;
}
/** Scared of who is coming (dread.js): a look over the shoulder, shaking on the spot, or running with its arms up. */
function poseScared({ joints: j, scare }, e, ease, time) {
  for (const act of ['peek', 'balk', 'bolt']) scare[act] += ((e.act === act ? 1 : 0) - scare[act]) * ease * (act === 'peek' ? 0.6 : 1);
  const { peek, balk, bolt } = scare, side = e.id % 2 ? 1 : -1;
  if (peek + balk + bolt < 0.01) return;
  const shiver = (Math.sin(time * 47 + e.phase) + Math.sin(time * 31)) * 0.035 * (balk + peek * 0.4 + bolt * 0.3);
  j.hips.position.y -= balk * 0.13 + peek * 0.04;
  j.body.rotation.y += peek * side * (j.head ? 1 : 1.9) + shiver;
  j.body.rotation.x += balk * 0.32 + bolt * 0.12;
  for (const n of j.thighL ? ['L', 'R'] : []) { j['thigh' + n].rotation.x -= balk * 0.5; j['shin' + n].rotation.x += balk * 0.85; j['foot' + n].rotation.x -= balk * 0.35; }
  j.body.rotation.z += shiver;
  if (j.head) { j.head.rotation.y += peek * side * 1.15 + balk * Math.sin(time * 5 + e.phase) * 0.45 - shiver; j.head.rotation.x += balk * 0.25; }
  if (j.shield) return;
  for (const n of ['L', 'R']) if (j['arm' + n]) j['arm' + n].rotation.x -= balk * 1.1 + bolt * (1.9 + Math.sin(time * 22 + (n === 'L' ? 0 : 2)) * 0.35);
}

// ---------- Bullets ----------
/** What colour each shot is. The same colour as whoever fires it, with a pale heart so it reads against anything. */
export const SHOT_COLOURS = { dart: '#ff7a2a', spiral: '#10e0b8', rain: '#3f8cff', seeker: '#9be021', orb: '#ff4fa0', shard: '#ff4fa0', bit: '#ff7ab8', petal: '#ff1f3a', pellet: '#ff1f3a', thorn: '#ff1f3a', batted: '#ffffff', hook: '#e8a040', slug: '#ff2a2a', spark: '#ff6a1a' };
const LONG = { dart: 2.2, seeker: 1.9, shard: 1.4, thorn: 4, pellet: 1.8, batted: 3, hook: 1.5, slug: 7 }; // drawn stretched along their flight
const MOST = 500;
/** Two shapes for every bullet: a pale heart, and a bright shell that only shows around its edge. */
class BulletView {
  constructor(scene) {
    const ball = new THREE.IcosahedronGeometry(1, 1);
    this.heart = new THREE.InstancedMesh(ball, new THREE.MeshBasicMaterial(), MOST);
    this.shell = new THREE.InstancedMesh(ball, new THREE.MeshBasicMaterial({ side: THREE.BackSide }), MOST);
    for (const m of [this.heart, this.shell]) { m.frustumCulled = false; m.count = 0; m.setColorAt(0, new THREE.Color()); scene.add(m); }
    this.dummy = new THREE.Object3D();
    this.colours = Object.fromEntries(Object.entries(SHOT_COLOURS).map(([k, c]) => [k, { shell: new THREE.Color(c), heart: new THREE.Color(c).lerp(new THREE.Color('#ffffff'), 0.72) }]));
  }
  update(shots, time) {
    const n = this.heart.count = this.shell.count = Math.min(MOST, shots.length), d = this.dummy;
    for (let i = 0; i < n; i++) {
      const s = shots[i], c = this.colours[s.look] ?? this.colours.dart, beat = s.health ? 1 + Math.sin(time * 18 + i) * 0.1 : 1;
      d.position.set(s.x, s.y, s.z);
      d.lookAt(s.x + s.vx, s.y + s.vy, s.z + s.vz);
      const size = (s.r ?? 0.3) * beat * (s.look === 'hook' ? 0.35 : 1), long = LONG[s.look] ?? 1;
      d.scale.set(size, size, size * long); d.updateMatrix(); this.shell.setMatrixAt(i, d.matrix);
      d.scale.multiplyScalar(0.68); d.updateMatrix(); this.heart.setMatrixAt(i, d.matrix);
      this.shell.setColorAt(i, c.shell); this.heart.setColorAt(i, c.heart);
    }
    for (const m of [this.heart, this.shell]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }
}

/** Draws a Horde. Figures are kept and reused, so new arrivals never cause a stutter. */
export class HordeView {
  constructor(scene) {
    this.scene = scene;
    this.spare = {}; this.used = new Map();
    this.bullets = new BulletView(scene); this.hazards = new HazardView(scene);
    for (const kind of Object.keys(SHAPE)) mould(kind); // made up front, so the first wave doesn't stutter
  }
  take(e) {
    const key = e.kind + e.lava;
    const look = (this.spare[key] ??= []).pop() ?? traceable(buildEnemy(e.kind, e.lava));
    Object.assign(look, { key, stride: e.phase, lean: 0, air: 0, turn: 0, open: 0, climb: 0, climbed: e.body.stepUp, scare: { peek: 0, balk: 0, bolt: 0 } });
    look.glide.reset();
    this.scene.add(look.root);
    this.used.set(e, look);
    return look;
  }
  /** Shows one of every kind to `ready`, which gets the graphics card to work on them before the first one turns up. */
  prepare(ready) {
    const all = Object.keys(SHAPE).map((kind) => buildEnemy(kind));
    for (const m of all) this.scene.add(traceable(m).root);
    ready();
    for (const m of all) { m.root.removeFromParent(); (this.spare[m.kind + false] ??= []).push(m); }
  }
  clear() { this.update({ list: [], shots: [] }, 0, 0); }
  update(horde, dt, time) {
    for (const [e, look] of this.used) {
      if (horde.list.includes(e)) continue;
      look.root.removeFromParent();
      this.spare[look.key].push(look);
      this.used.delete(e);
    }
    for (const e of horde.list) {
      const m = this.used.get(e) ?? this.take(e), b = e.body;
      const grown = Math.min(1, Math.max(0.02, 1 - e.appear * 2)) * (e.size ?? 1), tall = 2 - grown / (e.size ?? 1);
      m.climb = (m.climb + b.stepUp - m.climbed) * Math.exp(-16 * dt); m.climbed = b.stepUp; // up a ledge in a few pictures, not in one
      m.root.position.set(b.x, b.y - m.climb, b.z);
      m.root.rotation.y = e.facing;
      m.root.scale.set(grown, grown * tall, grown);
      m.glide.restore(); poseEnemy(m, e, dt, time); m.glide.update(dt);
    }
    this.bullets.update(horde.shots, time);
    this.hazards.update(horde, time);
  }
}
