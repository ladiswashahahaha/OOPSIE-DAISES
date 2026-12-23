// What the enemies of specials.js look like and how they move, and what they leave in the air:
// Snipey's laser, Healy's beam, Yoinky's chain and Stompy's shockwave. Built with sculpt.js.
import * as THREE from 'three';
import { houndLegs } from './enemymodels.js';
import { SECTION, bend } from './sculpt.js';
import { raycast } from './world.js';
import { STOMP, HOOK, SNIPE, laser, BONES } from './specials.js';

const IRON = '#8f8ba6', DARK = '#3b3749', FLESH = '#8e1622', BONE = '#d9cfbd';
const loud = { stompy: '#4a40d8', yoinky: '#c47a24', snipey: '#878c48', healy: '#e6ebdf', sneaky: '#4a3672', bony: '#d8c8a4' };
const lit = { stompy: '#9a8cff', yoinky: '#ffb43c', snipey: '#ff2a2a', healy: '#4dffa6', sneaky: '#efe6ff', bony: '#6fe0ff' };
const plain = { cell: 'plain' }, round = { section: SECTION.round };

const shape = {
  // All shoulders and fists over two pile drivers for legs. A bell of iron with a grin.
  stompy(s) {
    const c = loud.stompy;
    s.joint('hips', null, [0, 0, 0]);
    const hipsAt = houndLegs(s, { hip: [0.28, 0, 0], size: [0.32, 0.34, 0.22], thick: 0.27, loud: c, lean: [-0.8, 1.45, -1.2] });
    s.joints[0].at = [0, hipsAt, -0.02];
    s.loft([[0.16, 0.42, 0.36], [0.02, 0.62, 0.46], [-0.12, 0.34, 0.3]], { tint: DARK, cell: 'ribbed' });
    s.joint('body', 'hips', [0, 0.12, 0]);
    s.loft([[0, 0.36, 0.3], [0.2, 0.44, 0.36]], { cell: 'sinew', tint: FLESH });
    s.loft([[0.12, 0.46, 0.42, 0, 0.02], [0.4, 1.02, 0.66, 0, 0.02], [0.62, 1.1, 0.66, 0, -0.04], [0.8, 0.6, 0.44, 0, -0.06]], { tint: IRON, cell: 'scorched' });
    s.slab([[-0.3, 0.2], [0, 0.28], [0.3, 0.2], [0.2, -0.14], [0, -0.26], [-0.2, -0.14]], 0.08, { at: [0, 0.42, 0.34], turn: [-0.12, 0, 0], tint: c, peak: 0.07 });
    s.both(() => {
      for (let i = 0; i < 3; i++) s.limb([0.12 + i * 0.13, 0.68 - i * 0.04, -0.22], [0.16 + i * 0.2, 1.06 - i * 0.12, -0.44], [[0, 0.13, 0.13], [1, 0.012, 0.012]], { cell: 'bone', tint: BONE });
      s.limb([0.2, 0.2, -0.24], [0.24, 0.62, -0.34], [[0, 0.12, 0.12], [0.8, 0.16, 0.16], [1, 0.13, 0.13]], { cell: 'ribbed', tint: DARK, ...round });
      s.limb([0.24, 0.61, -0.338], [0.242, 0.63, -0.342], [[0, 0.1, 0.1], [1, 0.09, 0.09]], { ...plain, tint: lit.stompy, glow: 1.3, ...round });
    });
    s.joint('head', 'body', [0, 0.72, 0.12]);
    s.loft([[-0.06, 0.24, 0.24], [0.06, 0.24, 0.24]], { cell: 'sinew', tint: FLESH });
    s.loft([[0, 0.34, 0.36, 0, 0.02], [0.12, 0.48, 0.46, 0, 0.02], [0.28, 0.4, 0.4], [0.38, 0.16, 0.18, 0, -0.04]], { tint: c, section: SECTION.keel });
    s.limb([-0.2, 0.0, 0.16], [0.2, 0.0, 0.16], [[0, 0.06, 0.12], [0.5, 0.12, 0.26], [1, 0.06, 0.12]], { tint: IRON }); // an underbite
    s.both((side) => {
      s.limb([0.03, 0.17, 0.235], [0.17, 0.2, 0.15], [[0, 0.04, 0.05], [0.6, 0.06, 0.05], [1, 0.02, 0.02]], { ...plain, tint: lit.stompy, glow: 1.6 });
      s.limb([0.12, 0.03, 0.24], [0.14, 0.2, 0.27], [[0, 0.07, 0.07], [1, 0.01, 0.01]], { cell: 'bone', tint: BONE });
      s.limb([0.17, 0.26, 0], [0.38, 0.5, 0.04], [[0, 0.12, 0.12], [0.6, 0.08, 0.08], [1, 0.01, 0.01]], { cell: 'bone', tint: BONE, shade: [0.6, 1] });
    });
    s.both((side, n) => {
      s.joint('arm' + n, 'body', [0.58 * side, 0.58, 0], [-0.15, 0, 0.3 * side]);
      s.loft([[0.2, 0.18, 0.24], [0.06, 0.42, 0.46], [-0.12, 0.3, 0.34]], { tint: c, section: SECTION.keel });
      s.loft([[0, 0.17, 0.17], [-0.38, 0.13, 0.13]], { cell: 'sinew', tint: FLESH });
      s.joint('blade' + n, 'arm' + n, [0, -0.38, 0], [-0.6, 0, -0.25 * side]);
      s.loft([[0.06, 0.18, 0.18], [-0.2, 0.3, 0.3], [-0.36, 0.38, 0.38]], { tint: IRON });
      s.loft([[-0.35, 0.42, 0.42], [-0.6, 0.46, 0.46], [-0.66, 0.34, 0.34]], { tint: DARK, cell: 'hazard' });
    });
  },
  // A dock crane that learned to walk. One arm is a harpoon gun, its chest is the winch.
  yoinky(s) {
    const c = loud.yoinky;
    s.joint('hips', null, [0, 0, 0]);
    const hipsAt = houndLegs(s, { hip: [0.23, 0, 0], size: [0.38, 0.4, 0.26], thick: 0.21, loud: c, lean: [-0.65, 1.2, -1.0] });
    s.joints[0].at = [0, hipsAt, -0.02];
    s.loft([[0.14, 0.34, 0.3], [0, 0.5, 0.38], [-0.12, 0.28, 0.26]], { tint: DARK, cell: 'ribbed' });
    s.joint('body', 'hips', [0, 0.1, 0]);
    s.loft([[0, 0.26, 0.24], [0.22, 0.24, 0.24]], { cell: 'sinew', tint: FLESH });
    s.limb([0, 0.12, -0.14], [0, 0.82, -0.12], [[0, 0.3, 0.2], [0.4, 0.6, 0.3], [0.8, 0.74, 0.34], [1, 0.4, 0.28]], { tint: IRON, cell: 'scorched' });
    for (const x of [-0.27, 0.27]) s.limb([x, 0.42, 0.1], [x * 1.18, 0.42, 0.1], [[0, 0.48, 0.48], [1, 0.42, 0.42]], { tint: c, ...round });
    s.joint('winch', 'body', [0, 0.42, 0.1]);
    s.limb([-0.26, 0, 0], [0.26, 0, 0], [[0, 0.32, 0.32], [1, 0.32, 0.32]], { cell: 'ribbed', tint: '#6a6478', ...round });
    for (let i = 0; i < 3; i++) s.box([0.5, 0.05, 0.36], { turn: [(i * Math.PI) / 3, 0, 0], tint: DARK, cell: 'ribbed' });
    s.joint('head', 'body', [0, 0.84, 0.04]);
    s.loft([[-0.1, 0.18, 0.18], [0.04, 0.18, 0.18]], { cell: 'sinew', tint: FLESH });
    s.limb([0, 0.1, -0.2], [0, 0.08, 0.26], [[0, 0.16, 0.18], [0.35, 0.34, 0.3], [1, 0.26, 0.24]], { tint: c });
    s.limb([0, 0.0, 0.06], [0, -0.06, 0.32], [[0, 0.26, 0.1], [1, 0.18, 0.08]], { tint: IRON });
    for (let i = 0; i < 5; i++) s.limb([-0.09 + i * 0.045, -0.02, 0.29], [-0.09 + i * 0.045, 0.06, 0.3], [[0, 0.035, 0.035], [1, 0.006, 0.006]], { cell: 'bone', tint: BONE });
    s.limb([-0.1, 0.12, 0.262], [0.1, 0.12, 0.262], [[0, 0.02, 0.05], [0.5, 0.04, 0.09], [1, 0.02, 0.05]], { ...plain, tint: lit.yoinky, glow: 1.5 }); // one slit of an eye
    s.limb([0, 0.24, -0.1], [0, 0.42, -0.4], [[0, 0.05, 0.16], [1, 0.02, 0.03]], { tint: IRON, section: SECTION.edge });
    s.joint('armR', 'body', [-0.44, 0.66, 0], [-1.25, 0, -0.12]); // the harpoon gun
    s.loft([[0.16, 0.22, 0.24], [0.02, 0.38, 0.38], [-0.12, 0.28, 0.28]], { tint: c, section: SECTION.keel });
    s.loft([[-0.08, 0.2, 0.2], [-0.5, 0.17, 0.17], [-0.52, 0.28, 0.28], [-0.62, 0.26, 0.26]], { cell: 'ribbed', tint: DARK, ...round });
    s.joint('claw', 'armR', [0, -0.6, 0]);
    s.loft([[0.02, 0.12, 0.12], [-0.14, 0.09, 0.09]], { ...plain, tint: lit.yoinky, glow: 0.7, ...round });
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a); s.limb([x * 0.04, -0.1, z * 0.04], [x * 0.2, -0.24, z * 0.2], [[0, 0.06, 0.06], [1, 0.05, 0.05]], { tint: IRON }); s.limb([x * 0.2, -0.22, z * 0.2], [x * 0.06, -0.44, z * 0.06], [[0, 0.06, 0.06], [1, 0.008, 0.008]], { cell: 'bone', tint: BONE }); }
    s.joint('armL', 'body', [0.44, 0.66, 0], [-0.4, 0, 0.25]); // and a pincer to hold you with
    s.loft([[0.16, 0.2, 0.22], [0.02, 0.34, 0.34], [-0.12, 0.24, 0.24]], { tint: c, section: SECTION.keel });
    s.loft([[0, 0.13, 0.13], [-0.36, 0.1, 0.1]], { cell: 'sinew', tint: FLESH });
    s.joint('bladeL', 'armL', [0, -0.36, 0], [-0.9, 0, -0.2]);
    s.loft([[0.04, 0.16, 0.16], [-0.24, 0.24, 0.24]], { tint: IRON });
    for (const x of [-1, 1]) s.limb([x * 0.07, -0.22, 0], [x * 0.03, -0.6, 0.06], [[0, 0.1, 0.12], [0.5, 0.09, 0.14], [1, 0.012, 0.02]], { cell: 'bone', tint: BONE });
  },
  // A praying insect behind a rifle longer than it is tall. Hooded, patient, one red lens.
  snipey(s) {
    const c = loud.snipey;
    s.joint('hips', null, [0, 0, 0]);
    const hipsAt = houndLegs(s, { hip: [0.14, 0, 0], size: [0.46, 0.5, 0.32], thick: 0.13, loud: c, lean: [-0.75, 1.35, -1.1] });
    s.joints[0].at = [0, hipsAt, -0.04];
    s.loft([[0.12, 0.22, 0.2], [0, 0.32, 0.26], [-0.1, 0.18, 0.18]], { tint: DARK, cell: 'ribbed' });
    s.joint('body', 'hips', [0, 0.06, 0], [0.12, 0, 0]);
    s.loft([[0, 0.14, 0.14], [0.22, 0.12, 0.12], [0.44, 0.2, 0.16]], { cell: 'sinew', tint: FLESH });
    s.loft([[0.24, 0.2, 0.2, 0, 0.02], [0.42, 0.4, 0.3, 0, 0], [0.58, 0.44, 0.28, 0, -0.03], [0.66, 0.2, 0.2, 0, -0.03]], { tint: IRON, section: SECTION.keel });
    // A ragged cape over one shoulder.
    s.slab([[-0.3, 0.06], [0.3, 0.06], [0.34, -0.5], [0.2, -0.42], [0.12, -0.72], [0, -0.5], [-0.14, -0.8], [-0.2, -0.46], [-0.36, -0.6]], 0.03, { at: [0, 0.58, -0.2], turn: [0.16, 0, 0], tint: c, cell: 'cloth', bevel: 0.02 });
    s.both(() => s.limb([0.16, 0.56, 0], [0.36, 0.62, -0.08], [[0, 0.16, 0.18], [0.6, 0.18, 0.22], [1, 0.02, 0.03]], { tint: c, section: SECTION.keel }));
    s.joint('head', 'body', [0, 0.68, 0.04]);
    s.loft([[-0.06, 0.11, 0.11], [0.06, 0.11, 0.11]], { cell: 'sinew', tint: FLESH });
    s.limb([0, 0.14, -0.24], [0, 0.1, 0.2], [[0, 0.04, 0.06], [0.3, 0.25, 0.27], [0.8, 0.3, 0.3], [1, 0.24, 0.24]], { tint: c, cell: 'cloth' }); // the hood
    s.limb([0, 0.09, 0.14], [0, 0.09, 0.21], [[0, 0.2, 0.2], [1, 0.17, 0.17]], { ...plain, tint: '#0f0c14', ...round });
    s.limb([0.02, 0.1, 0.18], [0.02, 0.1, 0.32], [[0, 0.13, 0.13], [0.8, 0.12, 0.12], [1, 0.15, 0.15]], { cell: 'ribbed', tint: DARK, ...round });
    s.limb([0.02, 0.1, 0.315], [0.02, 0.1, 0.33], [[0, 0.11, 0.11], [1, 0.1, 0.1]], { ...plain, tint: lit.snipey, glow: 1.7, ...round });
    s.joint('gun', 'body', [-0.16, 0.5, 0.12]);
    s.limb([0, 0, -0.34], [0, 0.0, 0.3], [[0, 0.09, 0.2], [0.3, 0.08, 0.1], [0.5, 0.12, 0.17], [1, 0.1, 0.13]], { tint: IRON });
    s.limb([0, 0.01, 0.28], [0, 0.01, 1.28], [[0, 0.075, 0.075], [0.86, 0.055, 0.055], [0.87, 0.12, 0.1], [1, 0.12, 0.1]], { cell: 'ribbed', tint: DARK, ...round });
    s.limb([0, 0.12, -0.02], [0, 0.12, 0.3], [[0, 0.09, 0.09], [0.2, 0.065, 0.065], [0.8, 0.065, 0.065], [1, 0.1, 0.1]], { tint: DARK, ...round });
    s.limb([0, 0.12, 0.295], [0, 0.12, 0.31], [[0, 0.08, 0.08], [1, 0.07, 0.07]], { ...plain, tint: lit.snipey, glow: 1.4, ...round });
    s.limb([0, -0.05, 0.04], [0, -0.26, 0.0], [[0, 0.06, 0.12], [1, 0.05, 0.1]], { tint: c });
    s.both((side, n) => {
      s.joint('arm' + n, 'body', [0.25 * side, 0.52, 0], side > 0 ? [-1.05, 0, -0.5] : [-0.5, 0, 0.1]);
      s.loft([[0.05, 0.1, 0.12], [-0.26, 0.055, 0.055]], { cell: 'sinew', tint: FLESH });
      s.joint('blade' + n, 'arm' + n, [0, -0.26, 0], side > 0 ? [-0.5, 0, -0.5] : [-1.4, 0, 0.1]);
      s.loft([[0.04, 0.07, 0.07], [-0.14, 0.09, 0.09], [-0.3, 0.05, 0.05]], { tint: IRON });
    });
  },
  // A nurse's coat on a surgeon's lamp. It means well, only not for you.
  healy(s) {
    const c = loud.healy;
    s.joint('hips', null, [0, 0, 0]);
    const hipsAt = houndLegs(s, { hip: [0.14, 0, 0], size: [0.34, 0.36, 0.24], thick: 0.13, loud: c, lean: [-0.65, 1.2, -1.0] });
    s.joints[0].at = [0, hipsAt, -0.02];
    s.loft([[0.12, 0.24, 0.22], [0, 0.36, 0.3], [-0.08, 0.3, 0.26]], { tint: DARK, cell: 'ribbed' });
    s.both((side, n) => { // coat tails
      s.joint('tail' + n, 'hips', [0.12 * side, 0.06, -0.06], [0.12, 0, 0.1 * side]);
      s.slab([[-0.13, 0.04], [0.13, 0.04], [0.17, -0.36], [0.06, -0.44], [-0.04, -0.36], [-0.14, -0.46]], 0.025, { tint: c, cell: 'cloth', bevel: 0.02 });
    });
    s.joint('body', 'hips', [0, 0.06, 0]);
    s.loft([[0, 0.17, 0.16], [0.2, 0.16, 0.15]], { cell: 'sinew', tint: FLESH });
    s.loft([[0.08, 0.28, 0.26], [0.32, 0.46, 0.34], [0.48, 0.44, 0.3], [0.56, 0.22, 0.2]], { tint: c, cell: 'cloth' });
    for (const [w, h] of [[0.2, 0.065], [0.065, 0.2]]) s.box([w, h, 0.05], { at: [0, 0.34, 0.165], ...plain, tint: lit.healy, glow: 1.1 }); // the green cross
    s.limb([-0.12, 0.12, -0.24], [-0.12, 0.6, -0.24], [[0, 0.12, 0.12], [0.1, 0.18, 0.18], [0.85, 0.18, 0.18], [1, 0.07, 0.07]], { tint: IRON, ...round }); // two tanks
    s.limb([0.12, 0.12, -0.24], [0.12, 0.6, -0.24], [[0, 0.12, 0.12], [0.1, 0.18, 0.18], [0.85, 0.18, 0.18], [1, 0.07, 0.07]], { ...plain, tint: lit.healy, glow: 0.7, ...round });
    s.limb([0.12, 0.28, -0.24], [0.12, 0.44, -0.24], [[0, 0.2, 0.2], [1, 0.2, 0.2]], { tint: IRON, ...round });
    s.joint('head', 'body', [0, 0.58, 0.02]);
    s.loft([[-0.06, 0.12, 0.12], [0.06, 0.12, 0.12]], { cell: 'sinew', tint: FLESH });
    s.loft([[0.0, 0.2, 0.24, 0, 0.03], [0.1, 0.3, 0.32], [0.24, 0.28, 0.3], [0.32, 0.18, 0.2]], { cell: 'bone', tint: '#efe6d6' });
    s.slab([[-0.17, -0.02], [0.17, -0.02], [0.21, 0.13], [0, 0.17], [-0.21, 0.13]], 0.13, { at: [0, 0.32, 0.03], turn: [-0.25, 0, 0], tint: c, cell: 'cloth' }); // a little cap
    for (const [w, h] of [[0.11, 0.035], [0.035, 0.11]]) s.box([w, h, 0.04], { at: [0, 0.4, 0.1], turn: [-0.25, 0, 0], ...plain, tint: lit.healy, glow: 1 });
    s.both(() => s.slab([[-0.05, 0.02], [0.05, 0.035], [0.05, -0.02], [-0.035, -0.03]], 0.03, { at: [0.075, 0.16, 0.16], tint: lit.healy, ...plain, glow: 1.6 }));
    s.slab([[-0.11, 0.05], [0.11, 0.05], [0.08, -0.08], [-0.08, -0.08]], 0.05, { at: [0, 0.05, 0.16], tint: '#9ec9b4', cell: 'cloth' }); // and a mask
    s.both((side, n) => {
      s.joint('arm' + n, 'body', [0.25 * side, 0.46, 0], [-0.5, 0, 0.3 * side]);
      s.loft([[0.06, 0.12, 0.13], [-0.1, 0.11, 0.12], [-0.24, 0.09, 0.09]], { tint: c, cell: 'cloth' });
      s.joint('blade' + n, 'arm' + n, [0, -0.24, 0], [-1.0, 0, -0.1 * side]);
      s.loft([[0.03, 0.06, 0.06], [-0.2, 0.05, 0.05]], { cell: 'sinew', tint: FLESH });
      if (side > 0) { s.loft([[-0.18, 0.1, 0.1], [-0.4, 0.1, 0.1]], { tint: IRON, ...round }); s.loft([[-0.4, 0.15, 0.15], [-0.45, 0.17, 0.17]], { ...plain, tint: lit.healy, glow: 1.3, ...round }); }
      else { s.loft([[-0.18, 0.09, 0.09], [-0.36, 0.09, 0.09]], { ...plain, tint: lit.healy, glow: 0.6, ...round }); s.loft([[-0.36, 0.02, 0.02], [-0.62, 0.008, 0.008]], { tint: IRON }); } // a syringe
    });
  },
  // Rags, knives and a smile. You mostly see the smile.
  sneaky(s) {
    const c = loud.sneaky;
    s.joint('hips', null, [0, 0, 0]);
    const hipsAt = houndLegs(s, { hip: [0.13, 0, 0], size: [0.32, 0.34, 0.24], thick: 0.11, loud: c, plate: DARK, lean: [-0.95, 1.7, -1.35] });
    s.joints[0].at = [0, hipsAt, -0.06];
    s.loft([[0.1, 0.2, 0.18], [0, 0.28, 0.24], [-0.08, 0.16, 0.16]], { tint: DARK, cell: 'ribbed' });
    s.joint('body', 'hips', [0, 0.04, 0], [0.5, 0, 0]);
    s.loft([[0, 0.14, 0.14], [0.3, 0.13, 0.13]], { cell: 'sinew', tint: FLESH });
    s.loft([[0.14, 0.2, 0.2], [0.34, 0.36, 0.28], [0.5, 0.34, 0.24], [0.56, 0.16, 0.16]], { tint: DARK, cell: 'scorched' });
    s.both((side, n) => {
      s.joint('tail' + n, 'body', [0.1 * side, 0.5, -0.12], [-0.35, 0, 0.12 * side]);
      s.slab([[-0.14, 0.04], [0.14, 0.04], [0.16, -0.5], [0.08, -0.42], [0.02, -0.72], [-0.05, -0.48], [-0.12, -0.6]], 0.02, { tint: c, cell: 'cloth', bevel: 0.02 });
    });
    s.joint('head', 'body', [0, 0.56, 0.06], [-0.45, 0, 0]);
    s.limb([0, 0.12, -0.34], [0, 0.08, 0.18], [[0, 0.015, 0.02], [0.4, 0.22, 0.24], [0.8, 0.28, 0.28], [1, 0.22, 0.22]], { tint: c, cell: 'cloth' });
    s.limb([0, 0.07, 0.12], [0, 0.07, 0.19], [[0, 0.21, 0.22], [1, 0.17, 0.18]], { ...plain, tint: '#0c0a12', ...round });
    s.both(() => {
      s.slab([[-0.035, 0.0], [0.04, 0.035], [0.045, 0.0], [0.0, -0.022]], 0.02, { at: [0.055, 0.105, 0.195], ...plain, tint: lit.sneaky, glow: 1.5 });
      for (let i = 0; i < 3; i++) s.slab([[-0.012, 0.012 + i * 0.006], [0.012, 0.016 + i * 0.006], [0, -0.022]], 0.02, { at: [0.013 + i * 0.026, 0.025 + i * i * 0.006, 0.197 - i * 0.006], ...plain, tint: lit.sneaky, glow: 1.1, bevel: 0.02 });
    });
    s.both((side, n) => {
      s.joint('arm' + n, 'body', [0.2 * side, 0.44, 0.02], [-0.5, 0, 0.4 * side]);
      s.loft([[0.06, 0.13, 0.14], [-0.04, 0.12, 0.13], [-0.28, 0.05, 0.05]], { tint: c, cell: 'cloth' });
      s.joint('blade' + n, 'arm' + n, [0, -0.28, 0], [-1.3, 0, -0.2 * side]);
      s.loft([[0.03, 0.06, 0.06], [-0.16, 0.06, 0.06]], { tint: DARK, cell: 'ribbed' });
      s.loft([[-0.14, 0.03, 0.08], [-0.22, 0.03, 0.13, 0, 0.01], [-0.42, 0.022, 0.1, 0, 0.0], [-0.66, 0.005, 0.01, 0, 0.07]], { cell: 'bone', tint: '#e8e4ee', section: SECTION.edge });
    });
  },
  // What is left of somebody who was in a hurry too. Every bone is loose, and it still has its tie on.
  bony(s) {
    const c = loud.bony, bone = { cell: 'bone', tint: c, shade: [0.7, 1.1] }, dark = { cell: 'plain', tint: '#120d16' };
    const joint = (at, w) => s.limb([at[0] - w, at[1], at[2]], [at[0] + w, at[1], at[2]], [[0, w * 1.3, w * 1.3], [0.5, w * 2, w * 2], [1, w * 1.3, w * 1.3]], bone);
    s.joint('hips', null, [0, 0.76, 0]);
    s.both(() => { s.limb([0.02, 0.02, -0.02], [0.17, 0.1, 0], [[0, 0.1, 0.12], [0.6, 0.12, 0.16], [1, 0.05, 0.12]], bone); s.limb([0.05, -0.02, 0.02], [0.13, -0.08, 0.02], [[0, 0.08, 0.1], [1, 0.08, 0.08]], bone); });
    s.both((side, n) => {
      s.joint('thigh' + n, 'hips', [0.12 * side, -0.05, 0], [-0.25, 0, 0.06 * side]);
      s.loft([[0.02, 0.09, 0.09], [-0.1, 0.055, 0.055], [-0.28, 0.055, 0.055], [-0.35, 0.1, 0.1]], bone);
      s.joint('shin' + n, 'thigh' + n, [0, -0.36, 0], [0.45, 0, 0]);
      joint([0, 0, 0], 0.035);
      s.limb([0.02, 0, 0], [0.018, -0.32, 0], [[0, 0.06, 0.06], [0.5, 0.045, 0.05], [1, 0.06, 0.06]], bone); s.limb([-0.03, -0.03, -0.01], [-0.02, -0.3, -0.01], [[0, 0.025, 0.025], [1, 0.025, 0.025]], bone);
      s.joint('foot' + n, 'shin' + n, [0, -0.33, 0], [-0.2, 0, 0]);
      for (const x of [-1, 0, 1]) s.limb([x * 0.015, 0, -0.03], [x * 0.055, -0.055, 0.2 - Math.abs(x) * 0.03], [[0, 0.045, 0.05], [1, 0.03, 0.025]], bone);
    });
    s.joint('body', 'hips', [0, 0.08, 0]);
    for (let i = 0; i < 6; i++) s.loft([[i * 0.095, 0.1, 0.1, 0, -0.05], [i * 0.095 + 0.07, 0.085, 0.085, 0, -0.05]], bone); // the spine
    s.loft([[0.2, 0.13, 0.13, 0, 0.02], [0.32, 0.2, 0.17, 0, 0.02], [0.42, 0.1, 0.1, 0, 0.02]], { cell: 'plain', tint: lit.bony, glow: 0.9, section: SECTION.round }); // cold light where the rest used to be
    s.both(() => {
      for (let i = 0; i < 4; i++) { const y = 0.5 - i * 0.095, w = [0.17, 0.21, 0.2, 0.15][i]; s.limb([0.02, y, -0.08], [w, y - 0.02, -0.03], [[0, 0.04, 0.04], [1, 0.045, 0.045]], bone); s.limb([w, y - 0.02, -0.04], [w * 0.8, y - 0.05, 0.12], [[0, 0.045, 0.045], [1, 0.04, 0.04]], bone); s.limb([w * 0.8, y - 0.05, 0.11], [0.03, y - 0.05, 0.16], [[0, 0.04, 0.04], [1, 0.03, 0.03]], bone); }
      s.limb([0.02, 0.56, 0.08], [0.25, 0.58, -0.02], [[0, 0.04, 0.04], [1, 0.05, 0.05]], bone);
    });
    s.slab([[-0.035, 0.06], [0.035, 0.06], [0.02, 0], [0.06, -0.3], [0, -0.38], [-0.06, -0.3], [-0.02, 0]], 0.025, { at: [0, 0.5, 0.19], turn: [0.08, 0, 0.06], tint: '#b01c2c', cell: 'cloth', bevel: 0.02 }); // the tie
    s.joint('head', 'body', [0, 0.64, 0]);
    s.loft([[-0.08, 0.07, 0.07], [0.04, 0.07, 0.07]], bone);
    s.loft([[0.03, 0.2, 0.22, 0, 0.02], [0.13, 0.33, 0.35, 0, 0.01], [0.27, 0.38, 0.41, 0, -0.01], [0.38, 0.27, 0.3, 0, -0.02], [0.43, 0.1, 0.12, 0, -0.02]], bone);
    s.slab([[-0.025, -0.03], [0.025, -0.03], [0, 0.035]], 0.03, { ...dark, at: [0, 0.12, 0.195] });
    s.both((side) => { s.limb([0.08, 0.2, 0.13], [0.085, 0.2, 0.205], [[0, 0.13, 0.13], [1, 0.12, 0.11]], { ...dark, section: SECTION.round }); s.limb([0.08, 0.2 + side * 0.012, 0.2], [0.08, 0.2 + side * 0.012, 0.215], [[0, 0.055, 0.055], [1, 0.04, 0.04]], { cell: 'plain', tint: lit.bony, glow: 1.6, section: SECTION.round }); });
    s.joint('jaw', 'head', [0, 0.05, 0]);
    s.limb([0, -0.02, 0], [0, -0.05, 0.19], [[0, 0.24, 0.05], [1, 0.16, 0.05]], bone);
    for (let i = 0; i < 5; i++) s.box([0.022, 0.05, 0.02], { ...bone, at: [-0.056 + i * 0.028, -0.005, 0.185 - Math.abs(i - 2) * 0.012] });
    s.both((side, n) => {
      s.joint('arm' + n, 'body', [0.25 * side, 0.55, -0.02], [-0.3, 0, 0.15 * side]);
      joint([0, 0, 0], 0.035); s.loft([[0, 0.05, 0.05], [-0.28, 0.045, 0.045]], bone);
      s.joint('blade' + n, 'arm' + n, [0, -0.29, 0], [-0.9, 0, 0]);
      joint([0, 0, 0], 0.03); s.limb([0.018, 0, 0], [0.015, -0.27, 0], [[0, 0.04, 0.04], [1, 0.04, 0.04]], bone); s.limb([-0.018, 0, 0], [-0.015, -0.27, 0], [[0, 0.03, 0.03], [1, 0.03, 0.03]], bone);
      for (let i = 0; i < 4; i++) s.limb([-0.03 + i * 0.02, -0.27, 0], [-0.06 + i * 0.04, -0.43, 0.03], [[0, 0.022, 0.025], [1, 0.006, 0.006]], bone);
    });
  },
};
export const SPECIAL = {
  shape, loud, lit,
  gait: {
    stompy: { pace: 8.5, swing: 0.5, bob: 0.07, lean: 0.08 }, yoinky: { pace: 9, swing: 0.45, bob: 0.05, lean: 0.07 }, snipey: { pace: 10, swing: 0.5, bob: 0.03, lean: 0.1 },
    healy: { pace: 13, swing: 0.6, bob: 0.05, lean: 0.12 }, sneaky: { pace: 19, swing: 0.8, bob: 0.03, lean: 0.2 }, bony: { pace: 13, swing: 0.75, bob: 0.07, lean: 0.14 },
  },
  rim: { stompy: '#5048a8', yoinky: '#90602a', snipey: '#707440', healy: '#7aa890', sneaky: '#6a50a0', bony: '#4a86a0' },
};

/** The part of the pose that only these five have. */
export function poseSpecial(m, e, { ease, breath, step, run, time, low }) {
  const { joints: j, kind, material: { userData: { pulse, solid } } } = m;
  if (!shape[kind]) return;
  const toward = (key, to, rate = ease) => (m[key] = (m[key] ?? 0) + (to - (m[key] ?? 0)) * rate);
  if (kind === 'stompy') {
    const crouch = toward('open', e.act === 'crouch' ? 1 : 0), fly = toward('fly', e.act === 'stomp' ? 1 : 0);
    if (e.act === 'crouch') pulse.value = 1 + e.clock / STOMP.wind;
    j.hips.position.y -= crouch * 0.14;
    j.body.rotation.x += crouch * 0.3 - fly * 0.25;
    for (const [n, side] of [['L', 1], ['R', -1]]) { bend(j['arm' + n], step * side * 0.35 * run + crouch * 0.7 - fly * 2.6, 0, side * (breath * 0.04 + fly * 0.2)); bend(j['blade' + n], -fly * 0.4, 0, 0); }
  }
  if (kind === 'yoinky') {
    const aim = toward('open', e.act === 'aim' || e.act === 'burst' ? 1 : 0), out = e.act === 'burst' && e.clock < 1.1;
    const bash = e.act !== 'bash' ? 0 : e.clock < 0.5 ? -(e.clock / 0.5) * 0.6 : Math.max(0, 1.6 - (e.clock - 0.5) * 4);
    if (e.act === 'aim') pulse.value = 1 + e.clock / HOOK.wind;
    bend(j.armR, -0.3 * aim + step * 0.15 * run - bash * 0.9, 0, 0);
    bend(j.armL, step * -0.3 * run - bash * 1.3, 0, bash * 0.2); bend(j.bladeL, breath * 0.05, 0, 0);
    j.winch.rotation.x = e.act === 'aim' ? e.clock * 9 : out ? -time * 22 : 0;
    j.claw.scale.setScalar(out ? 0.001 : 1); // it's on its way to you
  }
  if (kind === 'snipey') {
    const aim = toward('open', e.act === 'aim' ? 1 : 0), kick = e.act === 'burst' ? Math.max(0, 1 - e.clock * 3) : 0;
    j.gun.rotation.set(0.35 * (1 - aim) - (e.extra ?? 0) * aim - kick * 0.35 - 0.12, 0.12 * (1 - aim), 0); j.gun.position.z = j.gun.userData.at[2] - kick * 0.16;
    j.hips.position.y -= aim * 0.12;
    if (e.act === 'aim') pulse.value = e.clock > SNIPE.wind - SNIPE.lock ? 2.4 : 1.2;
    bend(j.head, -(e.extra ?? 0) * aim * 0.8, 0, -0.18 * aim);
  }
  if (kind === 'healy') {
    const work = toward('open', e.act === 'mend' ? 1 : 0);
    if (work > 0.5) pulse.value = 1.4 + Math.sin(time * 8) * 0.3;
    bend(j.armL, step * 0.3 * run - work * 0.75, 0, 0); bend(j.bladeL, work * 0.75, 0, 0);
    bend(j.armR, -step * 0.3 * run - work * (0.5 + Math.sin(time * 5) * 0.2), 0, 0);
    j.head.rotation.z += Math.sin(time * 1.7 + e.phase) * 0.1;
    for (const [n, side] of [['L', 1], ['R', -1]]) bend(j['tail' + n], Math.max(0, m.lean) * 0.6 + Math.sin(time * 6 + side) * 0.06, 0, 0);
  }
  if (kind === 'bony') { // everything rattles, and in a pile everything lies about
    const heap = toward('open', e.act === 'heap' && e.clock < BONES.down - 0.35 ? 1 : 0, ease * 1.4), strike = e.act === 'pounce' ? 1 : 0, shake = e.act === 'heap' && e.clock > BONES.down - 0.9 ? Math.sin(time * 50) * 0.12 : 0;
    j.hips.position.y += (0.12 - j.hips.position.y) * heap; j.body.rotation.x += heap * 1.35 + shake; j.body.rotation.z += heap * 0.4;
    j.head.position.set(heap * 0.42, j.head.userData.at[1] - heap * 0.1, heap * 0.12); j.head.rotation.z += heap * 1.9 + Math.sin(time * 15 + e.phase) * 0.06 * run;
    bend(j.jaw, 0.1 + Math.abs(Math.sin(time * 12 + e.phase)) * 0.35 * Math.max(run, low, strike));
    for (const [n, side] of [['L', 1], ['R', -1]]) {
      bend(j['arm' + n], step * side * 0.7 * run - low * 1.1 - strike * 1.7 - heap * 0.6 * side, 0, side * (0.15 * run + low * 0.7 + heap * 1.5)); bend(j['blade' + n], low * -0.6 + strike * 0.6 + heap * 0.7, 0, 0);
      j['thigh' + n].rotation.x -= heap * 1.2; j['thigh' + n].rotation.z += side * heap * 0.9; j['shin' + n].rotation.x += heap * (side > 0 ? 1.4 : 0.2);
    }
    if (low) pulse.value = 1.9;
  }
  if (kind === 'sneaky') {
    const strike = e.act === 'pounce' ? 1 : 0, seen = low > 0 || strike || e.flash > 0 || e.lava || e.act === undefined || e.posing;
    if (e.posing) m.fade = 1; // on its Index card
    solid.value = toward('fade', seen ? 1 : 0.1, seen ? 0.35 : ease * 0.35);
    for (const [n, side] of [['L', 1], ['R', -1]]) {
      bend(j['arm' + n], run * 0.9 - low * 1.5 - strike * 1.7, 0, side * (low * 0.6 - strike * 0.3)); bend(j['blade' + n], run * 0.4 + strike * 1.1, 0, 0);
      bend(j['tail' + n], Math.max(0, m.lean) * 0.8 + Math.sin(time * 7 + side) * 0.08, 0, 0);
    }
    if (low) pulse.value = 1.9;
  }
}

const BEAMS = 64, RINGS = 16;
const RED = new THREE.Color('#ff2020'), HOT = new THREE.Color('#fff0e0'), MINT = new THREE.Color('#4dffa6'), CHAIN = new THREE.Color('#b8a890'), CLAW = new THREE.Color('#efe4cf');
/** Lasers, beams, chains and shockwaves. */
export class HazardView {
  constructor(scene) {
    this.beams = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ fog: false }), BEAMS);
    this.beams.frustumCulled = false; this.beams.count = 0; this.beams.setColorAt(0, RED);
    this.rings = Array.from({ length: RINGS }, () => {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 40, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: '#b0a4ff', side: THREE.DoubleSide, transparent: true, depthWrite: false }));
      ring.visible = false; scene.add(ring);
      return ring;
    });
    this.dummy = new THREE.Object3D();
    scene.add(this.beams);
  }
  line(from, to, thick, colour) {
    if (this.beams.count >= BEAMS) return;
    const d = this.dummy, i = this.beams.count++;
    d.position.set(from.x, from.y, from.z); d.lookAt(to.x, to.y, to.z);
    d.scale.set(thick, thick, Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z)); d.updateMatrix();
    this.beams.setMatrixAt(i, d.matrix); this.beams.setColorAt(i, colour);
  }
  update(horde, time) {
    this.beams.count = 0;
    for (const e of horde.list) {
      if (e.kind === 'snipey' && e.act === 'aim' && e.appear <= 0) {
        const from = horde.eye(e), dir = laser(e), far = raycast(horde.map.solids, from, dir, 90)?.t ?? 90, locked = e.clock > SNIPE.wind - SNIPE.lock;
        const start = { x: from.x + dir.x * 1.1, y: from.y + dir.y * 1.1, z: from.z + dir.z * 1.1 };
        if (far > 1.2) this.line(start, { x: from.x + dir.x * far, y: from.y + dir.y * far, z: from.z + dir.z * far }, locked ? 0.14 : 0.035 + 0.02 * Math.sin(time * 30), locked && Math.sin(time * 70) > 0 ? HOT : RED);
      }
      if (e.kind === 'healy' && e.act === 'mend') {
        const friend = horde.list.find((o) => o.id === e.extra);
        if (!friend) continue;
        const a = horde.centre(e), b = horde.centre(friend); // a lazy, wobbling beam in three pieces
        const at = (k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k + Math.sin(k * Math.PI) * (0.5 + 0.2 * Math.sin(time * 9 + e.phase)), z: a.z + (b.z - a.z) * k });
        for (let i = 0; i < 3; i++) this.line(at(i / 3), at((i + 1) / 3), 0.1 + 0.04 * Math.sin(time * 16 - i * 2), MINT);
      }
    }
    for (const s of horde.shots) if (s.look === 'hook') {
      const owner = horde.list.find((o) => o.id === s.by), flat = Math.hypot(s.vx, s.vz) || 1, x = s.vx / flat, z = s.vz / flat;
      if (owner) this.line(horde.eye(owner), s, 0.07, CHAIN);
      for (let i = 0; i < 3; i++) { // three claws, opening forwards
        const a = time * 14 + (i / 3) * Math.PI * 2, side = Math.cos(a), up = Math.sin(a);
        const knee = { x: s.x + z * side * 0.42, y: s.y + up * 0.42, z: s.z - x * side * 0.42 };
        this.line(s, knee, 0.1, CHAIN);
        this.line(knee, { x: knee.x + x * 0.55 - z * side * 0.2, y: knee.y - up * 0.2, z: knee.z + z * 0.55 + x * side * 0.2 }, 0.08, CLAW);
      }
    }
    this.beams.instanceMatrix.needsUpdate = true; this.beams.instanceColor.needsUpdate = true;
    this.rings.forEach((ring, i) => {
      const w = horde.rings?.[i];
      ring.visible = !!w;
      if (!w) return;
      const left = 1 - w.r / STOMP.reach;
      ring.position.set(w.x, w.y, w.z); ring.scale.set(w.r, STOMP.high * (0.5 + 0.5 * left), w.r);
      ring.material.opacity = 0.25 + 0.6 * left;
      ring.material.color.set(w.burn ? '#ff7a2a' : '#a498ff');
    });
  }
}
