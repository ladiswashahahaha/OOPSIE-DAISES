// The gardener from Tel Aviv: a knee-high machine in a flower pot, with a straw hat, sunglasses,
// flip-flops and a watering can. Also his scooter and the big pots you grow in.
import * as THREE from 'three';
import { Sculpt, SECTION, skin, reach } from './sculpt.js';

const CLAY = '#c8663a', DARK_CLAY = '#8f4426', CREAM = '#ece0c4', STRAW = '#e6c15c', LEAF = '#5fae2e', DEEP = '#2f6b24', SEA = '#2f8fd0', STEEL = '#8f8ba6', INK = '#17131d';
const ARM = [0.16, 0.17], SHOULDER = [0.17, 0.29, 0.02];
const round = SECTION.round, circle = (n) => Array.from({ length: n }, (_, i) => [Math.sin((i / n) * Math.PI * 2), Math.cos((i / n) * Math.PI * 2)]);
const lean = new THREE.Vector3();

/** His straw hat, with the sunglasses parked on it. Sits at 0,0,0. */
function hatOn(s) {
  const dark = { cell: 'plain', tint: INK };
  s.loft([[0, 0.6, 0.56], [0.022, 0.55, 0.51]], { cell: 'cloth', tint: STRAW, section: circle(12) });
  s.loft([[0.02, 0.315, 0.295], [0.11, 0.29, 0.27], [0.15, 0.2, 0.18]], { cell: 'cloth', tint: STRAW, section: circle(10) });
  s.loft([[0.022, 0.325, 0.305], [0.06, 0.318, 0.298]], { cell: 'cloth', tint: SEA, section: circle(10) });
  s.both(() => s.slab([[-0.05, 0.028], [0.05, 0.03], [0.045, -0.02], [0, -0.034], [-0.04, -0.02]], 0.014, { ...dark, at: [0.062, 0.075, 0.152], turn: [-0.15, 0.22, 0] }));
  s.box([0.03, 0.012, 0.012], { ...dark, at: [0, 0.088, 0.16] });
}
export function buildHat() { const s = new Sculpt(60); s.joint('hat', null, [0, 0, 0]); hatOn(s); return s.finish(); }

/** What he looks like when he isn't joking: see grudgemodel.js. Every part is a joint, hidden until it is time for it. */
const ARMS = 7;
export const THORNY = ARMS;
function madness(s) {
  const thorn = (at, to) => s.limb(at, to, [[0, 0.022, 0.022], [1, 0.002, 0.002]], { cell: 'bone', tint: '#e8d8a0' }), stem = { cell: 'sinew', tint: DEEP, shade: [0.7, 1.1] }, white = { cell: 'plain', tint: '#f4f2f4', glow: 0.9, section: circle(12) }, black = { cell: 'plain', tint: '#050407', section: circle(12) };
  s.joint('stare', 'head', [0, 0.145, 0.15]);
  s.both(() => { s.limb([0.068, 0, -0.012], [0.068, 0, 0.008], [[0, 0.118, 0.112], [1, 0.108, 0.102]], white); s.limb([0.066, 0, 0.004], [0.065, 0, 0.0125], [[0, 0.05, 0.05], [1, 0.044, 0.044]], black); });
  s.joint('grin', 'head', [0, 0.062, 0.152]);
  s.slab([[-0.115, 0.012], [0.115, 0.012], [0.07, -0.05], [0, -0.066], [-0.07, -0.05]], 0.016, { cell: 'plain', tint: '#120608' });
  for (let i = 0; i < 9; i++) { const x = -0.092 + i * 0.023; s.limb([x, 0.012, 0.011], [x, -0.022 - (i % 2) * 0.008, 0.013], [[0, 0.02, 0.012], [1, 0.002, 0.002]], { cell: 'bone', tint: CREAM }); if (i > 1 && i < 7) s.limb([x + 0.01, -0.058 + Math.abs(i - 4) * 0.006, 0.011], [x + 0.01, -0.03, 0.013], [[0, 0.018, 0.012], [1, 0.002, 0.002]], { cell: 'bone', tint: CREAM }); }
  // And under that there is only the dark, with another face in it: wrongface.js.
  s.joint('wrong', 'head', [0, 0, 0.05]);
  s.loft([[-0.4, 0.1, 0.12], [-0.3, 0.24, 0.24], [-0.1, 0.36, 0.3], [0.1, 0.42, 0.36], [0.24, 0.38, 0.33], [0.33, 0.18, 0.16]], { cell: 'plain', tint: '#020203', section: circle(14) });
  s.joint('cracks', 'body', [0, 0, 0]);
  for (const [a, y, t] of [[0.4, 0.2, 0.5], [0.62, 0.12, -0.6], [-0.7, 0.17, -0.4], [2.6, 0.16, 0.5], [-2.2, 0.1, 0.2], [1.6, 0.18, -0.3]]) { const r = 0.128 + y * 0.24; s.box([0.012, 0.1, 0.012], { cell: 'plain', tint: '#1a0d0a', at: [Math.sin(a) * r, y, Math.cos(a) * r * 0.92], turn: [0, a, t] }); }
  // Brambles round the pot, and then a whole bush of them behind his back.
  s.joint('brambles', 'body', [0, 0, 0]);
  for (let i = 0; i < 16; i++) { const at = (n) => { const a = n * 0.72, y = 0.03 + n * 0.017, r = 0.15 + y * 0.22; return [Math.sin(a) * r, y, Math.cos(a) * r * 0.94]; }, p = at(i), q = at(i + 1.05); s.limb(p, q, [[0, 0.032, 0.032], [1, 0.032, 0.032]], stem); thorn(p, [p[0] * 1.5, p[1] + 0.03, p[2] * 1.5]); }
  for (let n = 0; n < ARMS; n++) {
    const side = (n / (ARMS - 1)) * 2 - 1, long = 1.15 - Math.abs(side) * 0.3; let prev = 'body', at = [side * 0.1, 0.24, -0.14];
    for (let k = 0; k < 4; k++) {
      s.joint(`bush${n}${k}`, prev, at, k ? [-0.16 + k * 0.2, 0, side * -0.14] : [-0.55, 0, side * -1.25]); const l = 0.2 * long, w = 0.06 - k * 0.012;
      s.limb([0, -0.01, 0], [0, l, 0], [[0, w, w], [1, w * 0.8, w * 0.8]], stem);
      for (let i = 0; i < 3; i++) { const a = i * 2.1 + k, y = l * (0.2 + i * 0.3); thorn([Math.sin(a) * w * 0.4, y, Math.cos(a) * w * 0.4], [Math.sin(a) * 0.075, y + 0.03, Math.cos(a) * 0.075]); }
      prev = `bush${n}${k}`; at = [0, l, 0];
    }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; s.limb([0, 0.2 * long, 0], [Math.sin(a) * 0.075, 0.25 * long, Math.cos(a) * 0.075], [[0, 0.03, 0.02], [0.6, 0.055, 0.02], [1, 0.004, 0.004]], { cell: 'cloth', tint: n % 2 ? '#d02a4a' : '#ff7a2a' }); } s.limb([0, 0.2 * long, 0], [0, 0.235 * long, 0], [[0, 0.05, 0.05], [1, 0.03, 0.03]], { cell: 'plain', tint: '#ffd23f', glow: 0.8 });
  }
}

const moulds = {};
function shape(mad) {
  const s = new Sculpt(mad ? 40 : 60), clay = { cell: 'bone', tint: mad ? '#9c4526' : CLAY, section: circle(9) }, dark = { cell: 'plain', tint: INK };
  s.joint('hips', null, [0, 0.27, 0]);
  s.loft([[-0.02, 0.2, 0.18], [0.03, 0.24, 0.22]], { cell: 'ribbed', tint: '#4b3a30' });
  s.both((side, n) => {
    s.joint('leg' + n, 'hips', [0.08 * side, 0, 0]);
    s.loft([[0.02, 0.075, 0.075], [-0.21, 0.06, 0.06]], { cell: 'sinew', tint: '#4b3a30' });
    s.joint('foot' + n, 'leg' + n, [0, -0.21, 0]);
    s.box([0.13, 0.03, 0.22], { cell: 'plain', tint: SEA, at: [0, -0.043, 0.035] });  // a flip-flop
    s.limb([0, -0.015, -0.03], [0, -0.015, 0.11], [[0, 0.08, 0.05], [0.7, 0.09, 0.045], [1, 0.05, 0.02]], { cell: 'bone', tint: CREAM });
    s.box([0.115, 0.022, 0.03], { cell: 'plain', tint: '#f4efe4', at: [0, 0.008, 0.06] });
  });
  // The pot he lives in.
  s.joint('body', 'hips', [0, 0.01, 0]);
  s.loft([[0, 0.25, 0.23], [0.24, 0.37, 0.34]], clay);
  s.loft([[0.225, 0.42, 0.385], [0.32, 0.43, 0.395]], { ...clay, tint: '#d87a48' });
  s.loft([[0.318, 0.36, 0.33], [0.335, 0.3, 0.28]], { cell: 'scorched', tint: '#2b1a12', section: circle(9) });
  s.slab([[-0.09, 0.1], [0.09, 0.1], [0.1, -0.08], [0, -0.11], [-0.1, -0.08]], 0.02, { cell: 'cloth', tint: LEAF, at: [0, 0.135, 0.155], turn: [-0.2, 0, 0] }); // apron
  s.box([0.09, 0.05, 0.015], { cell: 'cloth', tint: DEEP, at: [0, 0.12, 0.173], turn: [-0.2, 0, 0] });
  s.both((side) => s.slab([[-0.03, 0], [0.03, 0], [0.055, 0.09], [0, 0.17], [-0.055, 0.09]], 0.014, { cell: 'cloth', tint: side > 0 ? LEAF : DEEP, at: [0.11, 0.31, 0.07], turn: [0.5, 0.4, -0.9], peak: 0.01 })); // a collar of leaves

  s.joint('head', 'body', [0, 0.36, 0]);
  s.loft([[-0.03, 0.12, 0.12], [0.02, 0.25, 0.23], [0.12, 0.33, 0.29], [0.21, 0.3, 0.27], [0.26, 0.2, 0.18]], { cell: 'bone', tint: CREAM, section: circle(10) });
  s.slab([[-0.12, -0.05], [0.12, -0.05], [0.135, 0.03], [0.1, 0.075], [-0.1, 0.075], [-0.135, 0.03]], 0.02, { ...dark, at: [0, 0.125, 0.14] }); // his face
  s.joint('eyes', 'head', [0, 0.14, 0.153]);
  s.both(() => s.limb([0.055, 0, -0.005], [0.055, 0, 0.006], [[0, 0.056, 0.072], [1, 0.05, 0.066]], { cell: 'plain', tint: '#ffe9a8', glow: 1.5, section: circle(8) }));
  s.joint('mouth', 'head', [0, 0.085, 0.152]);
  s.box([0.075, 0.016, 0.01], { cell: 'plain', tint: '#ff9d5a', glow: 1.2 });
  // Straw hat, sunglasses parked on it, and what grows out of the top.
  s.joint('hat', 'head', [0, 0.215, -0.005], [-0.12, 0, 0.05]);
  hatOn(s);
  s.joint('plaster', 'head', [0.1, 0.2, 0.128], [-0.5, 0.45, 0.6]); // from the last time you met
  s.both((side) => s.box([0.13, 0.035, 0.012], { cell: 'cloth', tint: '#f2c8a0', turn: [0, 0, side * 0.75] })); s.box([0.04, 0.04, 0.016], { cell: 'cloth', tint: '#fff2e0' });
  s.joint('sprout', 'hat', [0.02, 0.145, 0]);
  s.loft([[0, 0.016, 0.016], [0.09, 0.012, 0.012]], { cell: 'sinew', tint: DEEP });
  s.both((side) => s.slab([[-0.012, 0], [0.012, 0], [0.034, 0.05], [0, 0.11], [-0.034, 0.05]], 0.012, { cell: 'cloth', tint: side > 0 ? LEAF : '#86dd36', at: [0, 0.08, 0], turn: [0.2, 0, -1], peak: 0.006 }));

  s.both((side, n) => {
    s.joint('arm' + n, 'body', [SHOULDER[0] * side, SHOULDER[1], SHOULDER[2]]);
    s.loft([[0.02, 0.06, 0.06], [-ARM[0], 0.045, 0.045]], { cell: 'sinew', tint: '#4b3a30' });
    s.loft([[0.035, 0.05, 0.05], [0.01, 0.085, 0.085], [-0.05, 0.06, 0.06]], { ...clay });
    s.joint('fore' + n, 'arm' + n, [0, -ARM[0], 0]);
    s.loft([[0.02, 0.045, 0.045], [-0.1, 0.04, 0.04]], { cell: 'sinew', tint: '#4b3a30' });
    s.loft([[-0.075, 0.075, 0.075], [-0.13, 0.085, 0.08], [-0.185, 0.05, 0.055]], { cell: 'cloth', tint: '#f0b020' }); // gloves
  });
  // The watering can: the handle is where it hangs from, the spout points ahead.
  s.joint('can', 'body', [0, 0.2, 0.3]);
  s.loft([[-0.21, 0.17, 0.17], [-0.05, 0.14, 0.14]], { cell: 'armour', tint: SEA, section: circle(8) });
  s.loft([[-0.215, 0.18, 0.18], [-0.195, 0.18, 0.18]], { cell: 'plain', tint: '#f4efe4', section: circle(8) });
  s.limb([0, -0.05, -0.07], [0, 0, -0.03], [[0, 0.02, 0.02], [1, 0.022, 0.022]], { cell: 'plain', tint: STEEL });
  s.limb([0, 0, -0.04], [0, 0, 0.05], [[0, 0.024, 0.024], [1, 0.024, 0.024]], { cell: 'plain', tint: STEEL });
  s.limb([0, 0, 0.04], [0, -0.05, 0.07], [[0, 0.022, 0.022], [1, 0.02, 0.02]], { cell: 'plain', tint: STEEL });
  s.limb([0, -0.17, 0.07], [0, -0.03, 0.235], [[0, 0.05, 0.05], [1, 0.03, 0.03]], { cell: 'armour', tint: SEA });
  s.limb([0, -0.035, 0.23], [0, -0.012, 0.26], [[0, 0.035, 0.035], [1, 0.075, 0.075]], { cell: 'plain', tint: STEEL, section: round });
  if (mad) madness(s);
  return s.finish();
}
export const SPOUT = new THREE.Vector3(0, -0.012, 0.265); // on the can

export class GardenerFigure {
  /** mad: with everything in `madness`. */
  constructor(mad = false) {
    this.material = skin({ rim: '#7a5a40', clear: +mad });
    Object.assign(this, (moulds[+mad] ??= shape(mad))(this.material));
    this.joints.plaster.visible = false;
    this.hand = new THREE.Vector3(); this.other = new THREE.Vector3(); this.pole = new THREE.Vector3();
  }
  /** how: { walk: how far he has walked, in steps, go: 0 to 1 how much he walks, pour, wave, talk, hop: 0 to 1, ride: standing on his scooter, duck: hiding behind his own arm, sit: on the ground, give: holding out his watering can } */
  pose(time, { walk = 0, go = 0, pour = 0, wave = 0, talk = 0, hop = 0, ride = 0, duck = 0, sit = 0, give = 0 } = {}) {
    const j = this.joints, step = Math.sin(walk * Math.PI), breath = Math.sin(time * 2.4), chat = talk * Math.abs(Math.sin(time * 17));
    j.hips.position.y = 0.27 + Math.abs(Math.cos(walk * Math.PI)) * 0.03 * go + hop * 0.16;
    j.hips.rotation.set(0.1 * go + 0.08 * ride, 0, step * 0.09 * go);
    j.legL.rotation.x = -step * 0.75 * go - 0.3 * hop; j.legR.rotation.x = step * 0.75 * go + 0.2 * hop;
    if (sit) { j.hips.position.y -= 0.17 * sit; j.legL.rotation.x -= 1.45 * sit; j.legR.rotation.x -= 1.5 * sit; }
    j.footL.rotation.x = Math.max(0, step) * 0.35 * go + hop * 0.5; j.footR.rotation.x = Math.max(0, -step) * 0.35 * go + hop * 0.5;
    j.body.rotation.set(pour * 0.16, 0, breath * 0.012);
    j.head.position.y = 0.36 + breath * 0.004 + chat * 0.012;
    j.head.rotation.set(pour * 0.12 - wave * 0.12 - chat * 0.05, Math.sin(time * 0.7) * 0.14 * (1 - go) * (1 - pour), Math.sin(time * 1.1) * 0.05 + wave * 0.1 + Math.sin(time * 6) * 0.05 * talk);
    j.sprout.rotation.set(Math.sin(time * 3.1) * 0.14 - go * 0.2, 0, Math.sin(time * 2.3) * 0.16 + step * 0.2 * go);
    const blink = (time * 0.31) % 1 < 0.035 ? 0.1 : 1;
    j.eyes.scale.y = wave > 0.6 && !talk ? 0.45 : blink; // smiles with his eyes
    j.mouth.scale.set(1 - chat * 0.35, 1 + chat * 2.6, 1);
    // Right hand on the can, or both on the scooter's handlebar.
    j.can.visible = ride < 0.5;
    this.hand.set(-0.13 + 0.1 * pour, 0.13 + 0.12 * pour + step * 0.015 * go, 0.17 + 0.09 * pour);
    if (ride) this.hand.lerp(lean.set(-0.11, 0.3, 0.25), ride);
    if (give) this.hand.lerp(lean.set(-0.06, 0.3 + breath * 0.01, 0.33), give);
    j.can.position.copy(this.hand); j.can.rotation.set(pour * 0.75 + Math.sin(time * 8) * 0.04 * pour, 0, 0);
    reach(j.armR, j.foreR, ARM, this.hand, this.pole.set(-1, -0.6, -0.5));
    this.other.set(0.25, 0.05 + breath * 0.008, 0.06 - step * 0.09 * go);
    if (pour) this.other.lerp(lean.set(0.1, 0.17, 0.21), pour);
    if (talk) this.other.lerp(lean.set(0.27, 0.22 + Math.sin(time * 9) * 0.05, 0.17 + Math.sin(time * 7) * 0.03), talk * (1 - pour));
    if (wave) this.other.lerp(lean.set(0.3 + Math.sin(time * 11) * 0.07, 0.55, 0.06), wave);
    if (ride) this.other.lerp(lean.set(0.11, 0.3, 0.25), ride);
    if (duck) { this.other.lerp(lean.set(0.03, 0.47, 0.27), duck); j.hips.position.y -= 0.05 * duck; j.body.rotation.x -= 0.2 * duck; j.head.rotation.x += 0.35 * duck; j.head.rotation.z += Math.sin(time * 40) * 0.05 * duck; j.eyes.scale.y *= 1 - 0.8 * duck; }
    reach(j.armL, j.foreL, ARM, this.other, this.pole.set(1, -0.6, -0.5));
  }
}

/** An electric scooter with a few summers in it, pointing towards +z. */
export function buildScooter() {
  const s = new Sculpt(50), grey = { cell: 'armour', tint: '#4b485c' };
  s.joint('all', null, [0, 0, 0]);
  s.box([0.17, 0.05, 0.62], { ...grey, at: [0, 0.1, -0.05] });
  s.box([0.13, 0.01, 0.5], { cell: 'hazard', tint: '#f0b020', at: [0, 0.13, -0.06] });
  s.limb([0, 0.1, 0.24], [0, 0.72, 0.17], [[0, 0.06, 0.06], [1, 0.045, 0.045]], { cell: 'plain', tint: '#86dd36' });
  s.limb([-0.17, 0.73, 0.17], [0.17, 0.73, 0.17], [[0, 0.04, 0.04], [0.28, 0.026, 0.026], [0.72, 0.026, 0.026], [1, 0.04, 0.04]], { cell: 'ribbed', tint: INK });
  s.box([0.07, 0.06, 0.03], { cell: 'plain', tint: '#fff3c0', glow: 1.8, at: [0, 0.62, 0.215] });
  s.box([0.05, 0.03, 0.02], { cell: 'plain', tint: '#ff3b30', glow: 1.4, at: [0, 0.14, -0.37] });
  for (const [name, z] of [['front', 0.29], ['rear', -0.38]]) {
    s.joint(name, 'all', [0, 0.085, z]);
    s.limb([-0.025, 0, 0], [0.025, 0, 0], [[0, 0.17, 0.17], [1, 0.17, 0.17]], { cell: 'ribbed', tint: INK, section: circle(9) });
    s.limb([-0.03, 0, 0], [0.03, 0, 0], [[0, 0.07, 0.07], [1, 0.07, 0.07]], { cell: 'plain', tint: STEEL, section: SECTION.square });
  }
  return s.finish()(skin({ rim: '#6a6488', clear: 0 }));
}

export const POT = { high: 0.52, soil: 0.46 };
/** A pot big enough to grow a daisy with a gun in. colour: the band around it, in its owner's scarf colour. */
export function buildPot(colour) {
  const s = new Sculpt(38), twelve = circle(12), clay = { cell: 'bone', tint: CLAY, section: twelve };
  s.joint('pot', null, [0, 0, 0]);
  s.loft([[0, 0.5, 0.5], [0.37, 0.7, 0.7]], clay);
  s.loft([[0.17, 0.6, 0.6], [0.26, 0.655, 0.655]], { cell: 'cloth', tint: colour, section: twelve });
  s.loft([[0.36, 0.8, 0.8], [POT.high, 0.82, 0.82]], { ...clay, tint: '#d87a48', cap: false });
  s.loft([[POT.soil - 0.02, 0.76, 0.76], [POT.soil, 0.72, 0.72]], { cell: 'scorched', tint: '#3a2418', section: twelve });
  for (let i = 0; i < 12; i++) { // the rim has some thickness
    const a = (i / 12) * Math.PI * 2, b = ((i + 1) / 12) * Math.PI * 2, p = (t, r) => [Math.sin(t) * r, POT.high, Math.cos(t) * r];
    s.limb(p(a, 0.385), p(b, 0.385), [[0, 0.05, 0.05], [1, 0.05, 0.05]], { cell: 'bone', tint: DARK_CLAY, section: SECTION.square });
  }
  s.joint('sprout', 'pot', [0, POT.soil, 0]);
  s.loft([[0, 0.035, 0.035], [0.16, 0.025, 0.025]], { cell: 'sinew', tint: DEEP });
  s.both((side) => s.slab([[-0.02, 0], [0.02, 0], [0.065, 0.09], [0, 0.2], [-0.065, 0.09]], 0.02, { cell: 'cloth', tint: side > 0 ? LEAF : '#86dd36', at: [0, 0.14, 0], turn: [0.15, 0, -0.95], peak: 0.012 }));
  return s.finish()(skin({ rim: '#7a5a40', clear: 0 }));
}
