// What the Devourer looks like: scales of old bone over an iron ribcage, a gut full of acid that glows
// between the ribs, and a horned skull whose jaws open like a flower. Built with sculpt.js.
// Looks only: what can be shot and what hurts is in devourer.js, and the big shapes here fill it.
import * as THREE from 'three';
import { Glide } from './glide.js';
import { HEAD, GIRTH, SPACING } from './devourer.js';
import { Sculpt, SECTION, skin, bend } from './sculpt.js';
import { curve } from './bossmodel.js';

const PETALS = 8;
const TAU = Math.PI * 2, FLAT = -Math.PI / 2;
const DENSITY = 8; // texture pixels per metre
const SHELL = '#d8cda8', OLD = '#a3946c', IRON = '#5a5f66', STEEL = '#a9b0a8', BLOOD = '#8a1f2c', GUM = '#c23a46', TOOTH = '#fff3d6', PETAL = '#fff8e8', ACID = '#a6ff3a', EYE = '#ff2a1a';
const shell = { tint: SHELL, cell: 'bone' }, old = { tint: OLD, cell: 'scorched' }, iron = { tint: IRON, cell: 'armour' }, steel = { tint: STEEL, cell: 'armour' };
const hose = { tint: IRON, cell: 'ribbed', section: SECTION.round }, meat = { tint: BLOOD, cell: 'sinew' }, gum = { tint: GUM, cell: 'sinew' };
const fang = { tint: TOOTH, cell: 'bone', shade: [0.62, 1.15] }, claw = { tint: '#5d5346', cell: 'bone', shade: [0.7, 1.5] }, acid = { tint: ACID, cell: 'scorched', glow: 1.1 }, petal = { tint: PETAL, cell: 'bone', glow: 0.22 };

const tiled = (g, u, v) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v); return g; };
/** A spot on the body: an angle from the top (towards its left), a distance from the middle, and how far forward. */
const on = (angle, r, z = 0) => [Math.sin(angle) * r, Math.cos(angle) * r, z];
/** A plate lying on the body with the bottom of its outline towards the head. lift: how far its back edge stands up. */
const scale = (s, outline, thick, angle, r, z, lift, how) => s.slab(outline, thick, { bend: 0.5 / r, at: on(angle, r, z), turn: [0, 0, -angle], tip: FLAT + lift, ...how });
/** A band bent round the body from one angle to another. */
function hoop(s, r, z, from, to, thick, how, flat = 1, lean = 0) {
  const n = Math.max(2, Math.round(Math.abs(to - from) / 0.5));
  curve(s, Array.from({ length: n + 1 }, (_, i) => { const k = i / n; return [...on(from + (to - from) * k, r, z + lean * k), thick]; }), how, flat);
}
/** The pointed scale its armour is made of, w wide and l long. */
const leaf = (w, l) => [[-w * 0.36, -l * 0.5], [w * 0.36, -l * 0.5], [w * 0.5, -l * 0.1], [w * 0.4, l * 0.24], [0, l * 0.56], [-w * 0.4, l * 0.24], [-w * 0.5, -l * 0.1]];

/** One piece of the body. 'core' always shows; 'shell' can be shot off. kind: what grows on its back. */
function sculptSegment(kind) {
  const s = new Sculpt(DENSITY), G = GIRTH, L = SPACING;
  s.joint('core', null, [0, 0, 0]);
  for (const z of [-L * 0.36, 0, L * 0.36]) { // backbone
    s.limb([0, G * 0.78, z - 0.8], [0, G * 0.78, z + 0.8], [[0, 1.1, 1], [0.3, 1.9, 1.5], [0.7, 1.9, 1.5], [1, 1.1, 1]], old);
    s.limb([0, G * 0.86, z], [0, G * 1.04, z - 0.9], [[0, 0.8, 1], [1, 0.12, 0.12]], fang);
  }
  s.both(() => {
    for (const z of [1.75, 0.35, -1.05, -2.3]) hoop(s, G * 0.82, z, 0.2, 2.35, 0.52, { ...shell, shade: [1, 0.8] }, 0.75, -0.5); // ribs, with the acid behind them
    curve(s, [[...on(1.05, G * 0.76, -L * 0.53), 0.8], [...on(1.25, G * 0.8, 0), 1.15], [...on(1.05, G * 0.76, L * 0.53), 0.8]], meat);
    curve(s, [[...on(0.45, G * 0.74, -L * 0.53), 0.55], [...on(0.5, G * 0.78, 0), 0.55], [...on(0.45, G * 0.74, L * 0.53), 0.55]], hose);
    curve(s, [[...on(2.2, G * 0.72, -L * 0.53), 0.9], [...on(2.15, G * 0.8, 0), 1.2], [...on(2.2, G * 0.72, L * 0.53), 0.9]], meat);
    s.limb([G * 0.62, -G * 0.38, 0], [G * 0.98, -G * 0.42, 0], [[0, 2.4, 2.2], [0.6, 1.9, 1.7], [1, 1.2, 1.2]], iron); // hip
  });
  for (const z of [1.6, 0, -1.6]) s.limb([0, -G * 0.74, z + 0.95], [0, -G * 0.86, z - 0.95], [[0, 2.7, 0.7], [0.7, 3.3, 1], [1, 2.5, 0.6]], { ...hose, tint: OLD }); // belly

  s.joint('shell', 'core', [0, 0, 0]);
  s.both(() => {
    hoop(s, G * 0.93, L * 0.36, 0, 2.2, 0.95, iron, 0.6);
    scale(s, leaf(3.3, 4.7), 0.6, 1.62, G * 1.0, -0.35, 0.17, { ...old, peak: 0.25 });
    scale(s, leaf(2.6, 3.4), 0.5, 2.3, G * 0.98, 0.1, 0.12, { ...iron, peak: 0.2 });
    scale(s, leaf(3.5, 5), 0.7, 0.82, G * 1.05, -0.2, 0.2, { ...shell, peak: 0.35 });
    for (const z of [0.9, -0.2]) s.limb(on(0.86, G * 1.08, z), on(0.86, G * 1.24 + (0.9 - z) * 0.1, z), [[0, 0.55, 0.55], [1, 0.4, 0.4]], { ...steel, section: SECTION.round }); // bolts
    if (kind !== 1) s.limb(on(1.3, G * 1.08, -0.9), on(1.18, G * 1.72, -2.9), [[0, 1.1, 1.3], [0.5, 0.7, 0.9], [1, 0.06, 0.06]], claw);
  });
  scale(s, leaf(3.2, 5.6), 0.85, 0, G * 1.12, -0.25, 0.2, { ...shell, peak: 0.55 });
  if (kind === 0) { // a sickle of a fin
    curve(s, [[0, G * 1.12, 0.6, 1.5], [0, G * 1.5, -0.2, 1.25], [0, G * 1.92, -1.6, 0.9], [0, G * 2.05, -3.4, 0.08]], { ...claw, section: SECTION.edge }, 1.9);
  } else if (kind === 1) { // chimneys, leaking acid
    s.both(() => {
      curve(s, [[0.75, G * 1.02, 0.5, 0.95], [1.05, G * 1.45, -0.3, 0.95], [1.3, G * 1.72, -1.5, 0.85]], hose);
      s.limb([1.27, G * 1.7, -1.35], [1.42, G * 1.84, -2.1], [[0, 1.25, 1.25], [1, 1.45, 1.45]], { ...steel, section: SECTION.round });
      s.limb([1.42, G * 1.84, -2.08], [1.43, G * 1.845, -2.14], [[0, 1, 1], [1, 0.95, 0.95]], { ...acid, section: SECTION.round });
    });
  } else { // a row of quills
    for (const [x, h, z] of [[-0.7, 1.5, -0.4], [0.7, 1.5, -0.4], [0, 1.72, 0.3]]) s.limb([x, G * 1.1, z], [x * 2, G * h, z - 2.3], [[0, 0.9, 1.1], [0.5, 0.6, 0.7], [1, 0.05, 0.05]], claw);
  }
  // Legs: a knee held high, and a scythe under it.
  s.both((side, n) => {
    s.joint('hip' + n, 'core', [G * 0.95 * side, -G * 0.42, 0]);
    s.limb([-0.3, 0, 0], [2.1, 1.15, 0.2], [[0, 1.3, 1.4], [0.35, 1.5, 1.6], [1, 0.8, 0.9]], old);
    s.limb([0, -0.55, 0], [1.9, 0.6, 0.2], [[0, 0.5, 0.5], [0.5, 0.5, 0.5], [0.51, 0.3, 0.3], [1, 0.3, 0.3]], { ...steel, section: SECTION.round });
    s.joint('shin' + n, 'hip' + n, [2.1 * side, 1.15, 0.2]);
    s.limb([0, 0, -0.55], [0, 0, 0.55], [[0, 1.1, 1.1], [1, 1.1, 1.1]], { ...steel, section: SECTION.round });
    curve(s, [[0, 0.2, 0, 0.9], [1.1, -1.3, -0.3, 0.95], [1.2, -3, 0, 0.6], [0.3, -4.7, 0.8, 0.06]], { ...claw, section: SECTION.edge }, 1.7);
  });
  return s.finish();
}

/** The end of its tail: a sting between two hooks. */
function sculptTail() {
  const s = new Sculpt(DENSITY), G = GIRTH;
  s.joint('tail', null, [0, 0, 0]);
  s.limb([0, 0, 0.4], [0, 0.3, -6], [[0, G * 1.5, G * 1.5], [0.25, G * 1.35, G * 1.3], [0.27, G * 1.1, G * 1.05], [0.5, G * 0.95, G * 0.9], [0.52, G * 0.7, G * 0.7], [1, 0.9, 0.9]], meat);
  for (let i = 0; i < 3; i++) for (let k = 0; k < 5; k++) scale(s, leaf(2.9 - i * 0.6, 3.2 - i * 0.4), 0.45, (k / 5) * TAU + i * 0.63, G * (0.84 - i * 0.2), -0.8 - i * 1.7, -0.02, i % 2 ? old : shell);
  curve(s, [[0, 0.3, -5.4, 1.5], [0, 1.2, -7.6, 1.25], [0, 3, -9.2, 0.85], [0, 5.2, -9.5, 0.06]], { ...claw, section: SECTION.edge }, 1.5);
  s.both(() => curve(s, [[0.6, 0.2, -5, 1.1], [2.4, 0, -6.8, 1], [2.6, 0, -8.8, 0.7], [1, 0.1, -10.4, 0.05]], claw));
  return s.finish();
}

/** The head, with 'eyes', two 'mandibles' at its sides and three 'rings' of teeth that turn in its throat. The petals are made apart. */
function sculptHead() {
  const s = new Sculpt(DENSITY), H = HEAD;
  s.joint('skull', null, [0, 0, 0]);
  s.both(() => {
    // The rim the jaws hang from, the neck behind it, and flesh in between.
    hoop(s, H * 0.92, 0.35, 0, Math.PI, 1.05, iron, 1.1);
    hoop(s, H * 0.8, -1.5, 0, Math.PI, 1.5, meat);
    hoop(s, H * 0.72, -3.2, 0, Math.PI, 1.7, hose);
    hoop(s, H * 0.68, -4.6, 0, Math.PI, 1.6, meat);
    // Cheeks: three scales, each tucked under the one above.
    scale(s, leaf(4, 5.8), 0.7, 2.62, H * 0.93, -2, 0.02, { ...iron, peak: 0.3 });
    scale(s, leaf(4.2, 6), 0.75, 1.95, H * 0.98, -2, 0.08, { ...old, peak: 0.35 });
    scale(s, leaf(3.4, 5), 0.7, 1.32, H * 0.99, -2.6, 0.14, { ...shell, peak: 0.35 });
    for (let i = 0; i < 3; i++) s.limb(on(1.72 + i * 0.02, H * 1.05, -1.2 - i * 0.95), on(2.12 + i * 0.02, H * 1.06, -1.5 - i * 0.95), [[0, 0.2, 0.42], [0.5, 0.3, 0.6], [1, 0.2, 0.3]], acid); // gills
    // Brow: a heavy hooded plate, with the eyes in the dark under it.
    curve(s, [[...on(0.42, H * 1.0, 0.75), 1.5], [...on(0.85, H * 1.02, 0.5), 1.7], [...on(1.3, H * 1.02, -0.5), 1.3]], { tint: '#140a10', cell: 'plain' });
    curve(s, [[...on(0.12, H * 1.14, 1.5), 0.9], [...on(0.5, H * 1.19, 1.35), 1.3], [...on(0.86, H * 1.24, 0.6), 1.45], [...on(1.08, H * 1.3, -1.2), 1.1], [...on(1.16, H * 1.42, -3), 0.07]], shell, 0.8);
    curve(s, [[...on(0.6, H * 0.93, 1.35), 0.4], [...on(1.05, H * 0.97, 1.05), 0.55], [...on(1.45, H * 1.02, -0.4), 0.5]], steel);
    // Horns, thick and ringed, back over the neck and up at the ends.
    curve(s, [[...on(0.5, H * 1.02, -1.2), 2.2], [...on(0.62, H * 1.4, -3.2), 1.9], [...on(0.72, H * 1.62, -5.8), 1.4], [...on(0.66, H * 1.98, -8), 0.85], [...on(0.55, H * 2.42, -9), 0.07]], { ...claw, cell: 'ribbed', section: SECTION.round });
    curve(s, [[...on(1.5, H * 1.02, -2.2), 1.5], [...on(1.55, H * 1.36, -4), 1.15], [...on(1.5, H * 1.6, -6.4), 0.06]], { ...claw, cell: 'ribbed', section: SECTION.round });
    curve(s, [[...on(2.5, H * 1.0, -1), 1.1], [...on(2.45, H * 1.28, -2.4), 0.8], [...on(2.4, H * 1.4, -4.4), 0.05]], claw); // barbs on the chin
    curve(s, [[...on(2.1, H * 0.9, -0.2), 0.6], [...on(2.0, H * 1.2, -1.8), 0.6], [...on(1.9, H * 0.86, -4.6), 0.6]], hose);
  });
  // The crest: scales up the middle of the skull, ending in a blade.
  scale(s, leaf(3.4, 4.6), 0.9, 0, H * 1.04, -0.9, 0.12, { ...shell, peak: 0.7 });
  scale(s, leaf(3, 4.2), 0.8, 0, H * 1.0, -3.4, 0.24, { ...old, peak: 0.5 });
  curve(s, [[0, H * 1.12, 0.9, 1.1], [0, H * 1.4, -0.8, 1.2], [0, H * 1.68, -3, 0.9], [0, H * 1.7, -5.6, 0.07]], { ...claw, section: SECTION.edge }, 1.8);

  s.joint('eyes', 'skull', [0, 0, 0]);
  s.both(() => {
    for (const [a, z, w] of [[0.52, 1.55, 1.7], [0.88, 1.4, 1.4], [1.2, 0.75, 1]]) s.limb(on(a - w * 0.12, H * 1.0, z - 0.2), on(a + w * 0.12, H * 1.06, z - 0.35), [[0, 0.3, 0.15], [0.45, w * 0.75, w * 0.75], [1, 0.3, 0.15]], { tint: '#fff', cell: 'plain', glow: 1 });
  });
  // Mandibles: a pair of sickles at the sides that snap shut across the jaws.
  s.both((side, n) => {
    s.joint('mandible' + n, 'skull', [H * 1.02 * side, -H * 0.36, -0.6]);
    s.limb([0, -0.7, 0], [0, 0.7, 0], [[0, 1.5, 1.5], [0.2, 2, 2], [0.8, 2, 2], [1, 1.5, 1.5]], { ...steel, section: SECTION.round });
    curve(s, [[0, 0, 0, 1.5], [1.5, 0.1, 1.7, 1.7], [2.3, 0, 4, 1.2]], shell, 0.8);
    curve(s, [[2.35, 0, 3.7, 1.5], [2.2, 0, 5.8, 1.35], [1.1, 0, 7.8, 0.95], [-0.9, 0, 9.2, 0.06]], { ...claw, section: SECTION.edge }, 0.55);
    for (const [x, z] of [[1.5, 3.4], [1.7, 4.8], [1.5, 6.1]]) s.limb([x + 0.3, 0, z], [x - 0.9, -0.05, z + 0.8], [[0, 0.8, 0.6], [1, 0.05, 0.05]], fang);
    curve(s, [[-0.4, 0.7, -0.6, 0.4], [1.3, 0.95, 0.9, 0.4], [2.1, 0.6, 3, 0.4]], hose);
  });
  // Throat: gears set with teeth that lean inwards.
  [[0.74, 12, 1.9], [0.58, 10, 1.6], [0.42, 7, 1.3]].forEach(([r, count, long], i) => {
    s.joint('ring' + i, 'skull', [0, 0, 0.1 - i * 0.6]);
    hoop(s, H * r, 0, 0, TAU, 0.6, gum, 0.8);
    for (let k = 0; k < count; k++) { const a = (k / count) * TAU; s.limb(on(a, H * r, 0), on(a + 0.12, H * r - long, 0.55), [[0, 0.62, 0.55], [0.5, 0.4, 0.38], [1, 0.04, 0.04]], fang); }
  });
  return s.finish();
}

/** A jaw, lying along +z from its hinge, inside facing down. Shut, eight of them make a drill; open, they are the petals of a daisy. */
function sculptPetal(big) {
  const s = new Sculpt(DENSITY), wide = HEAD * 0.92 * Math.tan((Math.PI / PETALS) * 1.02) * 2, tip = 0.46;
  /** Along the bent middle line: how far from the hinge, how far sideways, how far out. */
  const at = (l, x = 0, y = 0) => { const k = Math.max(0, l - 3); return [x, y - Math.sin(tip) * k, Math.min(l, 3) + Math.cos(tip) * k]; };
  s.joint('petal', null, [0, 0, 0]);
  const blade = (from, to, w0, w1, deep, y, how) => s.limb(at(from, 0, y), at(to, 0, y), [[0, w0, deep], [1, w1, deep * 0.7]], how);
  blade(-0.3, 3, wide, wide * 0.76, 0.6, 0, big ? shell : old);
  blade(2.96, 6.4, wide * 0.76, 0.12, 0.6, 0, big ? shell : old);
  // Armour on the outside, a raised keel, and barbs that make it bite when it drills.
  s.slab([[-wide * 0.42, 0.1], [wide * 0.42, 0.1], [wide * 0.3, 2], [0, 3.4], [-wide * 0.3, 2]], 0.6, { ...iron, at: [0, 0.38, 3.2], tip: FLAT, peak: 0.35 });
  curve(s, [[...at(0, wide * 0.24, 0.55), 0.6], [...at(3, 0.1, 0.75), 0.65], [...at(5.6, -0.1, 0.35), 0.35]], { ...claw, section: SECTION.edge }, 1.5);
  for (const [l, h] of big ? [[1.1, 1.5], [2.5, 1.35], [3.9, 1.05]] : [[1.8, 1.2]]) s.limb(at(l, 0.1, 0.6), at(l - 1.2, 0.25, 0.5 + h), [[0, 0.65, 1], [1, 0.05, 0.05]], claw);
  if (big) s.limb(at(5.7), at(7.5, 0, -0.35), [[0, 0.75, 0.75], [1, 0.05, 0.05]], fang);
  // Inside: a white petal growing out of red gums.
  blade(0, 1.7, wide * 0.92, wide * 0.84, 0.34, -0.34, gum);
  blade(1.2, 3, wide * 0.74, wide * 0.68, 0.24, -0.46, { ...petal, shade: [0.8, 1.05] });
  blade(2.97, 6, wide * 0.68, 0.1, 0.24, -0.46, { ...petal, shade: [1.05, 1.15] });
  curve(s, [[...at(0.4, 0, -0.55), 0.5], [...at(2.8, 0, -0.62), 0.3], [...at(5, 0, -0.6), 0.06]], gum);
  s.both(() => { for (const l of [0.7, 1.9, 3.1, 4.3]) s.limb(at(l, wide * (0.42 - l * 0.065), -0.4), at(l + 0.45, wide * (0.3 - l * 0.05), -1.85 + l * 0.17), [[0, 0.5, 0.6], [0.5, 0.36, 0.42], [1, 0.04, 0.04]], fang); });
  if (big) s.limb(at(0.75, 0, -0.55), at(1.75, 0, -0.55), [[0, 0.2, 0.3], [0.5, 0.75, 0.6], [1, 0.2, 0.3]], { tint: EYE, cell: 'plain', glow: 1.2 }); // it watches you while it eats
  return s.finish();
}

/** The gold in the middle of the flower: a funnel of glowing facets, darker the deeper it goes. */
function sculptGullet() {
  const g = new THREE.CylinderGeometry(HEAD * 0.8, 0.02, 3, 16, 6, true).rotateX(Math.PI / 2).translate(0, 0, -0.9).toNonIndexed(), p = g.attributes.position, colour = new THREE.Color(), out = [];
  for (let i = 0; i < p.count; i += 3) {
    const deep = (0.6 - (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3) / 3;
    colour.set('#ffd23a').lerp(new THREE.Color('#ff5a10'), Math.min(1, deep * 1.1)).multiplyScalar(0.85 + ((i * 7) % 5) * 0.09);
    for (let k = 0; k < 3; k++) out.push(colour.r, colour.g, colour.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(out, 3));
  return g;
}

const PIECES = {};
/** Every copy of it (the fight and the Index) shares the same shapes. */
const pieces = () => PIECES.head ? PIECES : Object.assign(PIECES, { head: sculptHead(), petals: [sculptPetal(true), sculptPetal(false)], tail: sculptTail(), gullet: sculptGullet(), segments: [0, 1, 2].map(sculptSegment) });

export class DevourerView {
  constructor(scene, tiles) {
    this.root = new THREE.Group(); this.root.visible = false; scene.add(this.root);
    // Two of each paint: a piece that has just been hit lights up on its own.
    const set = (lit) => {
      const body = skin({ rim: '#4a4438' });
      body.userData.flash.value = lit ? 0.32 : 0;
      return { body, gut: new THREE.MeshBasicMaterial({ map: tiles.acid.map, color: lit ? '#ffffff' : '#a8d890' }) };
    };
    this.sets = [set(false), set(true)];
    this.throat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.acid = new THREE.MeshBasicMaterial({ map: tiles.acid.map, color: '#f4ffb0', side: THREE.DoubleSide });
    this.eyes = new THREE.MeshBasicMaterial({ color: EYE });
    this.gut = tiled(new THREE.CylinderGeometry(GIRTH * 0.7, GIRTH * 0.7, SPACING * 1.06, 10, 1).rotateX(Math.PI / 2), 5, 2);

    this.heads = [0, 1].map((n) => this.makeHead(n ? 0.86 : 1));
    this.segments = Array.from({ length: 18 }, (_, i) => this.makeSegment(i));
    this.root.traverse((o) => { o.frustumCulled = false; });

    const pool = (n, make) => Array.from({ length: n }, () => { const o = make(); o.visible = false; scene.add(o); return o; });
    const glob = new THREE.IcosahedronGeometry(0.95, 1), bolt = new THREE.IcosahedronGeometry(0.62, 0);
    this.blobs = pool(40, () => new THREE.Mesh(glob, this.acid));
    const boltMat = new THREE.MeshBasicMaterial({ color: '#eaff7a', fog: false });
    this.bolts = new THREE.InstancedMesh(bolt, boltMat, 220); this.bolts.count = 0; this.bolts.frustumCulled = false; scene.add(this.bolts);
    const disc = tiled(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), 2, 2);
    this.puddles = pool(24, () => new THREE.Mesh(disc, this.acid));
    // The line a charge will follow, and the air rushing into its mouth.
    this.lineMat = new THREE.MeshBasicMaterial({ color: '#ff3a1a', transparent: true, opacity: 0.5, depthWrite: false, fog: false });
    this.lines = pool(2, () => new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).rotateX(Math.PI / 2), this.lineMat));
    this.chevrons = pool(2, () => new THREE.Group());
    for (const c of this.chevrons) for (let i = 0; i < 9; i++) c.add(new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.6, 4).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd23f', fog: false })));
    this.streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.07, 1), new THREE.MeshBasicMaterial({ color: '#d8ffb0', transparent: true, opacity: 0.7 }), 90);
    this.streaks.count = 0; this.streaks.frustumCulled = false; scene.add(this.streaks);
    this.gusts = Array.from({ length: 90 }, () => ({ k: Math.random(), a: Math.random() * TAU, b: Math.random(), l: 14 + Math.random() * 26 }));
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(); this.f = new THREE.Vector3(); this.v = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0); this.r = new THREE.Vector3();
    this.basis = new THREE.Matrix4();
  }
  makeSegment(i) {
    const { root: g, joints } = pieces().segments[i % 3](this.sets[0].body);
    g.add(new THREE.Mesh(this.gut, this.sets[0].gut));
    if (i === 17) { const tail = pieces().tail(this.sets[0].body).root; tail.position.z = -SPACING * 0.45; g.add(tail); }
    this.root.add(g);
    return { g, joints, lit: 0 };
  }
  makeHead(size) {
    const { root: g, joints } = pieces().head(this.sets[0].body);
    joints.eyes.material = this.eyes;
    g.add(new THREE.Mesh(pieces().gullet, this.throat));
    const petals = Array.from({ length: PETALS }, (_, i) => {
      const turn = new THREE.Group(), hinge = pieces().petals[i % 2](this.sets[0].body).root;
      turn.rotation.z = ((i + 0.5) / PETALS) * TAU; hinge.position.set(0, HEAD * 0.86, 0.6);
      turn.add(hinge); g.add(turn);
      return hinge;
    });
    g.scale.setScalar(size);
    this.root.add(g);
    return { g, joints, rings: [0, 1, 2].map((i) => joints['ring' + i]), petals, lit: 0, spin: 0 };
  }
  /** Points a group along a direction, keeping its back up (or outwards when it goes straight up). */
  point(g, at, dir, outX, outZ) {
    const f = this.f.set(dir.x, dir.y, dir.z);
    const up = this.up.set(0, 1, 0);
    if (Math.abs(f.y) > 0.75) { const k = (Math.abs(f.y) - 0.75) / 0.25; up.set(outX * k, 1 - k, outZ * k); if (up.lengthSq() < 0.01) up.set(1, 0, 0); }
    const r = this.r.crossVectors(up, f).normalize();
    up.crossVectors(f, r);
    g.quaternion.setFromRotationMatrix(this.basis.makeBasis(r, up, f));
    g.position.set(at.x, at.y, at.z);
  }
  light(thing, on) {
    if (thing.lit === +on) return;
    thing.lit = +on;
    const was = this.sets[+!on], now = this.sets[+on];
    thing.g.traverse((o) => { if (o.material === was.body) o.material = now.body; else if (o.material === was.gut) o.material = now.gut; });
  }

  update(boss, dt, time) {
    this.root.visible = !!boss && boss.up > 0;
    const worms = boss?.worms ?? [], parts = worms.flatMap((w) => w.segments);
    this.blobs.forEach((o, i) => { const b = boss?.blobs[i]; o.visible = !!b; if (b) { o.position.set(b.x, b.y, b.z); o.rotation.set(time * 5 + i, time * 4, 0); } });
    this.puddles.forEach((o, i) => {
      const b = boss?.puddles[i];
      o.visible = !!b;
      if (b) { o.position.set(b.x, b.y + 0.04 + i * 0.002, b.z); o.scale.setScalar(b.r * Math.min(1, b.life * 1.5, (6.15 - b.life) * 6)); }
    });
    const bolts = boss?.bolts ?? [];
    this.bolts.count = Math.min(220, bolts.length);
    for (let i = 0; i < this.bolts.count; i++) this.bolts.setMatrixAt(i, this.m.makeRotationY(time * 9 + i).setPosition(bolts[i].x, bolts[i].y, bolts[i].z));
    this.bolts.instanceMatrix.needsUpdate = true;
    this.warnOfCharges(worms, time);
    this.blow(boss, dt);
    // Straight up there is no telling which side is its back, so there it rolls over instead of flipping.
    this.rolls ??= [...this.heads, ...this.segments].map((o) => new Glide([o.g], { time: 0.5, move: false }));
    if (!this.root.visible) { for (const g of this.rolls) g.reset(); return; }
    for (const g of this.rolls) g.restore();

    this.heads.forEach((h, n) => {
      const w = worms[n];
      h.g.visible = !!w;
      if (!w) return;
      const shiver = w.mouth * 0.05;
      this.point(h.g, w, w.dir, 0, 0);
      h.spin += dt * (1.5 + (w.job ? 9 : 0) + boss.wind * 8);
      h.rings.forEach((r, i) => { r.rotation.z = h.spin * (i % 2 ? -1 : 1) * (1 + i * 0.25); });
      // Closed the petals meet in a point; open they fold right back.
      h.petals.forEach((p, i) => { p.rotation.x = 0.36 - w.mouth * (1.75 + 0.12 * Math.sin(time * 9 + i)) + Math.sin(time * 40 + i * 2) * shiver; });
      // Its mandibles spread as it opens up, and twitch while they wait.
      for (const [n, side] of [['L', 1], ['R', -1]]) bend(h.joints['mandible' + n], 0, side * (-0.12 + w.mouth * 0.85 + Math.sin(time * 2.3 + side) * 0.05 + Math.sin(time * 34 + side) * shiver * 0.6), 0);
      if (w.job && !w.mouth) h.g.rotateZ(h.spin * 0.5); // drilling
      this.light(h, w.flash > boss.time);
    });
    this.segments.forEach((s, i) => {
      const p = parts[i];
      s.g.visible = !!p && !p.gone;
      if (!s.g.visible) return;
      const out = Math.hypot(p.x, p.z) || 1, w = worms.find((o) => o.segments[0] === p);
      // The neck gives way when the head turns sharply, or its armour would come out through the mouth.
      const turn = w ? Math.min(1, 1 - (w.dir.x * p.dir.x + w.dir.y * p.dir.y + w.dir.z * p.dir.z)) : 0, k = turn * 0.5, to = (a, b) => a + (b - a) * k;
      // A loop of its own body that the head pushes through is squeezed thin, so nothing blocks its mouth.
      const tight = Math.min(1, ...worms.map((o) => (o.segments.indexOf(p) < 3 && o.segments.includes(p) ? 1 : Math.max(0.45, Math.hypot(p.x - o.x - o.dir.x * 2, p.y - o.y - o.dir.y * 2, p.z - o.z - o.dir.z * 2) / 8))));
      const at = turn ? { x: to(p.x, w.x - w.dir.x * SPACING), y: to(p.y, w.y - w.dir.y * SPACING), z: to(p.z, w.z - w.dir.z * SPACING) } : p;
      const dir = turn ? this.v.set(to(p.dir.x, w.dir.x), to(p.dir.y, w.dir.y), to(p.dir.z, w.dir.z)).normalize() : p.dir;
      this.point(s.g, at, dir, p.x / out, p.z / out);
      s.joints.shell.visible = p.plating > 0;
      s.g.scale.setScalar((1 + Math.sin(time * 3 - i * 0.7) * 0.025) * (1 - turn * 0.28) * tight);
      for (const [n, side] of [['L', 1], ['R', -1]]) { // legs row in a wave that runs down the body
        const step = time * 11 - i * 0.9 + (side > 0 ? 0 : 0.6), lift = Math.max(0, Math.cos(step));
        bend(s.joints['hip' + n], 0, side * Math.sin(step) * 0.42, side * lift * 0.4);
        bend(s.joints['shin' + n], 0, 0, side * (lift * 0.45 - 0.1));
      }
      this.light(s, p.flash > boss.time);
    });
    this.rolls.forEach((g) => { if (g.parts[0].o.visible) g.update(dt); else g.reset(); });
    const rage = boss.enraged ? 0.5 + 0.5 * Math.sin(time * 11) : 0;
    this.sets[0].gut.map.offset.y = -Math.floor(time * 12) / 32;
    this.sets[0].gut.color.setRGB(0.55 + rage * 0.9, 0.85, 0.45);
    this.eyes.color.set(rage > 0.5 ? '#ffffff' : EYE);
    this.sets[0].body.userData.pulse.value = 1 + Math.sin(time * 2.6) * 0.2 + rage * 0.8;
  }
  /** A flashing red line, with arrows, along the way a charge is going to go. */
  warnOfCharges(worms, time) {
    this.lines.forEach((line, n) => {
      const j = worms[n]?.job, on = j?.kind === 'charge' && !j.bitten, arrows = this.chevrons[n];
      line.visible = arrows.visible = !!on;
      if (!on) return;
      const { from, to } = j, long = Math.hypot(to.x - from.x, to.z - from.z);
      line.position.set((from.x + to.x) / 2, from.y, (from.z + to.z) / 2); line.lookAt(to.x, to.y, to.z);
      const w = 0.35 + 0.25 * Math.sin(time * 26); line.scale.set(w, w, long);
      arrows.children.forEach((c, i) => {
        const k = ((i / 9) + time * 0.9) % 1;
        c.position.set(from.x + (to.x - from.x) * k, from.y, from.z + (to.z - from.z) * k); c.lookAt(to.x, to.y, to.z);
      });
    });
    this.lineMat.color.set(Math.sin(time * 26) > 0 ? '#ff3a1a' : '#ffd23f');
  }
  /** Streaks of air being dragged down its throat. */
  blow(boss, dt) {
    const w = boss?.head, on = boss?.wind > 0;
    this.streaks.count = on ? this.gusts.length : 0;
    if (!on) return;
    const f = this.f.set(w.dir.x, w.dir.y, w.dir.z), r = this.r.crossVectors(this.up.set(0, 1, 0), f).normalize(), u = this.up.crossVectors(f, r);
    this.q.setFromRotationMatrix(this.basis.makeBasis(r, u, f));
    this.gusts.forEach((g, i) => {
      g.k -= dt * (0.7 + (1 - g.k) * 1.6);
      if (g.k <= 0) Object.assign(g, { k: 1, a: Math.random() * TAU, b: Math.random() });
      const out = 1.5 + g.k * (4 + g.b * 12), a = g.a + (1 - g.k) * 2;
      this.p.set(w.x, w.y, w.z).addScaledVector(f, 1 + g.k * g.l).addScaledVector(r, Math.cos(a) * out).addScaledVector(u, Math.sin(a) * out);
      this.streaks.setMatrixAt(i, this.m.compose(this.p, this.q, this.s.set(1, 1, 1 + (1 - g.k) * 4)));
    });
    this.streaks.instanceMatrix.needsUpdate = true;
  }
}
