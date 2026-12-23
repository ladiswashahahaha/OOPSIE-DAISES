// What the Reaper looks like: a starved thing in a torn robe, a hood with two eyes in it, and everybody he ever came for still inside.
// Built with sculpt.js, in the units of reaper.js. Looks only: what can be shot and what hurts is there.
import * as THREE from 'three';
import { FINGER, HEAD, LINE, SCYTHE } from './reaper.js';
import { curve } from './bossmodel.js';
import { BossView } from './bossview.js';
import { Haunts } from './haunts.js';
import { Sculpt, SECTION, bend, reach, skin } from './sculpt.js';

const TAU = Math.PI * 2;
const ROBE = '#474166', INNER = '#211c33', BONE = '#c9b998', IRON = '#77748f', BRASS = '#d09a34', COLD = '#8fe8ff', PAPER = '#b99a78', FLESH = '#8e1622';
const cloth = { tint: ROBE, cell: 'cloth', shade: [0.6, 1.1] }, deep = { tint: INNER, cell: 'cloth' }, bone = { tint: BONE, cell: 'bone', shade: [0.75, 1.1] }, iron = { tint: IRON, cell: 'armour' }, brass = { tint: BRASS, cell: 'armour' }, cold = { tint: COLD, cell: 'plain', glow: 1.3 }, hollow = { tint: '#050308', cell: 'plain' }, tooth = { tint: '#e6d6b0', cell: 'bone' };
const RING = Array.from({ length: 10 }, (_, i) => [Math.sin((i / 10) * TAU), Math.cos((i / 10) * TAU)]);
const ARM = [2.05, 2.35], HEMS = 14, PAGES = 5;
const FACES = [[0.85, 2.4, 0.95, 0.9], [-0.9, 1.8, 1.05, 1.1], [2.2, 3, 0.75, 1], [-2.3, 2.2, 1, 1.1], [3.1, 4.2, 0.95, 1.2], [1.5, 1.5, 1.15, 0.9]]; // who is pushing at the inside of the robe: which way, how high, how far out, how big

function sculptReaper() {
  const s = new Sculpt(16);
  s.joint('robe', null, [0, 0, 0]);
  // Starved: hardly any waist, a hump for shoulders, and the front hanging open.
  s.loft([[0.9, 2.5, 2.3], [2, 1.9, 1.7], [3.2, 1.45, 1.15], [4.3, 2, 1.35, 0, -0.1], [5.2, 2.7, 1.7, 0, -0.25], [5.9, 1.9, 1.4, 0, -0.35], [6.2, 0.7, 0.7, 0, -0.3]], { ...cloth, section: RING });
  s.loft([[0.85, 2.1, 1.9], [1, 2.2, 2]], { ...cold, glow: 0.35 }); // something cold where his legs should be
  for (let i = 0; i < 7; i++) s.limb([0, 2.7 + i * 0.36, 0.62 - i * 0.02], [0, 2.95 + i * 0.36, 0.62 - i * 0.02], [[0, 0.42, 0.3], [0.6, 0.3, 0.36], [1, 0.2, 0.2]], bone); // his spine: there is nothing in front of it
  s.both((side) => {
    s.limb([0.4, 5.9, -0.3], [2.2, 5.1, -0.2], [[0, 1.4, 1.4], [0.6, 1.3, 1.5], [1, 0.6, 0.8]], cloth);
    s.limb([1.7, 5.5, -0.5], [2.9, 7.7, -1.5], [[0, 0.5, 0.6], [0.5, 0.32, 0.4], [1, 0.03, 0.03]], bone);
    s.limb([1.1, 5.9, -0.8], [1.5, 7.5, -2], [[0, 0.4, 0.5], [1, 0.03, 0.03]], bone);
    s.limb([2.1, 5, -0.4], [3.5, 6, -1.3], [[0, 0.4, 0.45], [1, 0.03, 0.03]], bone);
    for (let i = 0; i < 6; i++) curve(s, [[0.1, 4.95 - i * 0.36, 0.6, 0.2], [0.75 - i * 0.05, 5.02 - i * 0.36, 1, 0.19], [1.12 - i * 0.09, 4.8 - i * 0.36, 0.72, 0.15], [0.62 - i * 0.05, 4.52 - i * 0.36, 1.22, 0.05]], bone); // ribs, open like a hand
    s.limb([0.95, 5.6, 0.75], [0.7, 1.5, 1.25], [[0, 0.7, 0.24], [0.6, 0.55, 0.2], [1, 0.1, 0.06]], deep); // the robe, torn open
  });
  curve(s, [[0.5, 5.6, 0.9, 0.09], [0.95, 4, 1.35, 0.09], [0.8, 2.6, 1.35, 0.09]], brass); // his watch
  s.limb([0.8, 2.4, 1.25], [0.8, 2.4, 1.42], [[0, 0.62, 0.62], [1, 0.58, 0.58]], { ...brass, section: RING }); s.limb([0.8, 2.4, 1.41], [0.8, 2.4, 1.46], [[0, 0.42, 0.42], [1, 0.42, 0.42]], { ...cold, section: RING });
  // The ones he already has. They are still trying to get out.
  FACES.forEach(([a, y, r, w], n) => {
    s.joint('soul' + n, 'robe', [Math.sin(a) * r, y, Math.cos(a) * r - 0.1], [0.15, a, 0]);
    s.loft([[-0.5 * w, 0.3 * w, 0.34 * w], [-0.1 * w, 0.62 * w, 0.6 * w], [0.35 * w, 0.68 * w, 0.62 * w], [0.6 * w, 0.3 * w, 0.3 * w]], { tint: '#6f6a92', cell: 'cloth', section: RING, shade: [0.8, 1.1] });
    s.both(() => s.limb([0.17 * w, 0.2 * w, 0.2 * w], [0.17 * w, 0.17 * w, 0.36 * w], [[0, 0.2 * w, 0.24 * w], [1, 0.16 * w, 0.18 * w]], hollow));
    s.limb([0, -0.24 * w, 0.2 * w], [0, -0.26 * w, 0.36 * w], [[0, 0.24 * w, 0.46 * w], [1, 0.2 * w, 0.4 * w]], hollow);
  });
  // The hem, in long tatters that move on their own.
  for (let n = 0; n < HEMS; n++) {
    const a = (n / HEMS) * TAU, x = Math.sin(a), z = Math.cos(a), long = 1.5 + ((n * 5) % 4) * 0.45;
    s.joint('hem' + n, 'robe', [x * 1.08, 1.5, z * 1], [0, a, 0]);
    s.limb([0, 0.3, 0], [0, -long, 0.35], [[0, 0.85, 0.24], [0.5, 0.55, 0.16], [0.8, 0.3, 0.1], [1, 0.03, 0.03]], n % 2 ? cloth : deep);
  }
  // A neck that is too long, and comes out too far forward.
  s.joint('neck', 'robe', [0, 5.7, 0.1]);
  for (let i = 0; i < 5; i++) s.limb([0, i * 0.2 - 0.1, i * 0.1 - 0.1], [0, i * 0.2 + 0.08, i * 0.1], [[0, 0.42, 0.4], [0.5, 0.3, 0.52], [1, 0.36, 0.36]], bone);
  s.joint('head', 'neck', [0, 0.9, 0.35]);
  // A long skull: high forehead, cheeks sucked in, hardly any nose left.
  s.loft([[-0.42, 0.62, 0.5, 0, 0.36], [-0.1, 0.86, 0.95, 0, 0.18], [0.2, 1.22, 1.2, 0, 0.06], [0.62, 1.3, 1.5], [1.1, 1.24, 1.6, 0, -0.06], [1.45, 0.86, 1.15, 0, -0.1], [1.6, 0.3, 0.4, 0, -0.1]], { ...bone, section: RING });
  s.limb([0, 0.06, 0.7], [0, 0.4, 0.66], [[0, 0.34, 0.14], [1, 0.05, 0.12]], hollow);
  s.both(() => {
    s.limb([0.34, 0.5, 0.42], [0.35, 0.48, 0.8], [[0, 0.62, 0.66], [1, 0.56, 0.6]], { ...hollow, section: RING });
    s.limb([0.06, 0.62, 0.84], [0.72, 0.9, 0.5], [[0, 0.16, 0.2], [0.5, 0.2, 0.26], [1, 0.1, 0.12]], bone); // a frown that goes down to the bone
    s.limb([0.6, 0.18, 0.4], [0.3, -0.02, 0.76], [[0, 0.2, 0.2], [1, 0.12, 0.12]], bone);
  });
  for (let i = 0; i < 8; i++) { const x = -0.28 + i * 0.08; s.limb([x, -0.3, 0.68 - Math.abs(x) * 0.6], [x * 1.05, -0.62 - (i % 3) * 0.1, 0.72 - Math.abs(x) * 0.6], [[0, 0.09, 0.09], [1, 0.02, 0.02]], tooth); }
  for (const [x, y, t] of [[0.2, 1.25, 0.3], [0.32, 1, 0.5], [0.25, 0.86, 0.66]]) s.box([0.05, 0.28, 0.06], { ...hollow, at: [x, y, 0.72 - (y - 0.8) * 0.35], turn: [-0.4, 0, t] }); // a crack
  s.joint('eyes', 'head', [0, 0.48, 0.83]);
  s.both(() => s.limb([0.33, 0, -0.02], [0.33, 0, 0.04], [[0, 0.11, 0.12], [1, 0.07, 0.08]], { ...cold, glow: 3, section: RING }));
  // The jaw comes down much further than it should.
  s.joint('jaw', 'head', [0, -0.12, 0.02]);
  s.both(() => { s.limb([0.42, 0.1, 0], [0.3, -0.42, 0.42], [[0, 0.16, 0.3], [1, 0.14, 0.24]], bone); s.limb([0.3, -0.42, 0.4], [0, -0.5, 0.74], [[0, 0.16, 0.26], [1, 0.14, 0.24]], bone); });
  for (let i = 0; i < 7; i++) { const x = -0.24 + i * 0.08; s.limb([x, -0.4, 0.7 - Math.abs(x) * 0.8], [x, -0.1 + (i % 2) * 0.08, 0.72 - Math.abs(x) * 0.8], [[0, 0.09, 0.09], [1, 0.02, 0.02]], tooth); }
  s.joint('throat', 'head', [0, -0.3, 0.3]); // strings of something, only there when it hangs open
  for (const x of [-0.3, -0.12, 0.1, 0.28]) s.limb([x, 0.1, Math.abs(x) * -0.4 + 0.2], [x * 0.9, -1, Math.abs(x) * -0.4 + 0.1], [[0, 0.1, 0.06], [0.5, 0.03, 0.03], [1, 0.1, 0.06]], { tint: FLESH, cell: 'sinew' });
  s.joint('hood', 'head', [0, 0, 0]);
  for (let i = 0; i < 9; i++) { // a deep hood: most of the time all you see in there is his eyes
    const a = -2.3 + (4.6 * i) / 8, b = a + 0.6, on = (t, r, z) => [Math.sin(t) * r, 0.5 + Math.cos(t) * r * 1.3, z + Math.cos(t) * 0.34];
    if (i < 8) { s.limb(on(a + 0.29, 1.1, -0.95), on(a + 0.29, 1.16, 1.12), [[0, 0.8, 0.3], [0.6, 0.84, 0.3], [1, 0.7, 0.14]], cloth); s.limb(on(a, 1.15, 1.08), on(b, 1.15, 1.08), [[0, 0.2, 0.28], [1, 0.2, 0.28]], deep); }
  }
  s.limb([0, 1.1, -0.8], [0, 0.2, -2.6], [[0, 2.1, 1.7], [0.5, 1.1, 1], [1, 0.05, 0.05]], cloth);
  for (const [x, l] of [[-0.95, 1.5], [0.98, 1.9], [-0.6, 0.9]]) s.limb([x, -0.35, 0.9], [x * 1.1, -0.35 - l, 0.75], [[0, 0.4, 0.1], [0.6, 0.24, 0.07], [1, 0.02, 0.02]], deep);
  s.joint('crown', 'head', [0, 0.9, 0]); // what was under the hood all along
  s.both(() => { for (const [x, y, z, x2, y2, z2] of [[0.4, 0.4, -0.1, 1.5, 1.7, -0.7], [1.1, 1.2, -0.45, 2.5, 2, -0.3], [1.5, 1.7, -0.7, 1.5, 3.1, -1.2], [1.95, 1.7, -0.36, 2.5, 3, -0.6]]) s.limb([x, y, z], [x2, y2, z2], [[0, 0.34, 0.34], [0.6, 0.22, 0.22], [1, 0.05, 0.05]], bone); });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, long = 0.9 + ((i * 3) % 4) * 0.4; s.limb([Math.sin(a) * 0.5, 0.2, Math.cos(a) * 0.5 - 0.4], [Math.sin(a) * 0.95, -long, Math.cos(a) * 0.5 - 0.8], [[0, 0.2, 0.08], [1, 0.02, 0.02]], { tint: '#8d8aa0', cell: 'sinew' }); } // hair, what is left of it
  for (const [n, side] of [['L', 1], ['R', -1]]) {
    s.joint('arm' + n, 'robe', [side * 1.8, 5.2, 0]);
    s.limb([0, 0.2, 0], [0, -ARM[0], 0], [[0, 0.8, 0.9], [0.6, 0.62, 0.75], [1, 0.8, 0.95]], cloth);
    s.joint('fore' + n, 'arm' + n, [0, -ARM[0], 0]);
    s.limb([0, 0.15, 0], [0, -0.7, 0], [[0, 0.7, 0.85], [1, 1, 1.2]], { ...cloth, shade: [0.8, 1] });
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; s.limb([Math.sin(a) * 0.4, -0.5, Math.cos(a) * 0.5], [Math.sin(a) * 0.55, -1.4 - (i % 2) * 0.6, Math.cos(a) * 0.6], [[0, 0.5, 0.16], [0.6, 0.3, 0.1], [1, 0.02, 0.02]], deep); }
    s.limb([0.12, -0.2, 0], [0.07, -ARM[1], 0], [[0, 0.24, 0.24], [0.5, 0.14, 0.14], [1, 0.22, 0.22]], bone); s.limb([-0.12, -0.2, 0], [-0.07, -ARM[1], 0], [[0, 0.2, 0.2], [0.5, 0.12, 0.12], [1, 0.2, 0.2]], bone);
    s.joint('hand' + n, 'fore' + n, [0, -ARM[1], 0]);
    s.box([0.46, 0.5, 0.24], { ...bone, at: [0, -0.2, 0] });
    for (let i = 0; i < 5; i++) { // fingers with one joint too many
      const x = -0.22 + i * 0.11, long = [0.75, 1, 1.15, 1, 0.6][i];
      s.limb([x, -0.4, 0], [x * 1.5, -0.4 - long * 0.5, 0.14], [[0, 0.14, 0.15], [0.5, 0.09, 0.1], [1, 0.13, 0.13]], bone); s.limb([x * 1.5, -0.4 - long * 0.5, 0.14], [x * 1.9, -0.4 - long, 0.1], [[0, 0.12, 0.12], [1, 0.09, 0.09]], bone); s.limb([x * 1.9, -0.4 - long, 0.1], [x * 2, -0.75 - long, -0.06], [[0, 0.11, 0.11], [1, 0.01, 0.01]], tooth);
    }
  }
  // Two more arms. He keeps those to himself until it gets serious.
  for (const [n, side] of [['X', 1], ['Y', -1]]) {
    s.joint('arm' + n, 'robe', [side * 1.2, 5.3, -0.7]);
    s.limb([0, 0.1, 0], [0, -ARM[0], 0], [[0, 0.4, 0.4], [0.5, 0.24, 0.24], [1, 0.38, 0.38]], bone);
    s.joint('fore' + n, 'arm' + n, [0, -ARM[0], 0]);
    s.limb([0, 0, 0], [0, -ARM[1], 0], [[0, 0.32, 0.32], [0.5, 0.18, 0.18], [1, 0.28, 0.28]], bone);
    s.joint('hand' + n, 'fore' + n, [0, -ARM[1], 0]);
    for (let i = 0; i < 4; i++) { const x = -0.3 + i * 0.2; s.limb([x * 0.5, -0.05, 0], [x * 1.6, -0.75, 0.25], [[0, 0.17, 0.17], [1, 0.12, 0.12]], bone); s.limb([x * 1.6, -0.75, 0.25], [x * 1.9, -1.6, 0], [[0, 0.13, 0.13], [1, 0.01, 0.01]], tooth); }
  }
  // The list. You can guess what it is written on.
  s.joint('list', 'handR', [0, -0.4, 0.2]);
  s.limb([-0.6, 0, 0], [0.6, 0, 0], [[0, 0.24, 0.24], [0.1, 0.14, 0.14], [0.9, 0.14, 0.14], [1, 0.24, 0.24]], bone);
  for (let i = 0; i < PAGES; i++) {
    s.joint('page' + i, i ? 'page' + (i - 1) : 'list', [0, i ? -0.86 : 0, 0]);
    s.box([1 - (i === PAGES - 1 ? 0.2 : 0), 0.88, 0.05], { tint: PAPER, cell: 'sinew', at: [0, -0.44, 0] });
    for (let k = 0; k < 3; k++) s.box([0.5 + ((k + i) % 3) * 0.13, 0.05, 0.07], { tint: (k + i) % 4 === 2 ? '#c41826' : '#2a2030', cell: 'plain', at: [-0.05, -0.16 - k * 0.25, 0] });
  }
  return s.finish();
}
/** From the middle of the handle, which runs along y. The blade points along +x. */
function sculptScythe() {
  const s = new Sculpt(14);
  s.joint('scythe', null, [0, 0, 0]);
  curve(s, [[0.1, -3.6, 0, 0.26], [-0.1, -1.2, 0, 0.3], [0.1, 1.4, 0, 0.3], [0, 3.8, 0, 0.36]], { tint: '#5a4230', cell: 'ribbed', section: SECTION.round });
  s.limb([-0.6, 3.7, 0], [0.7, 3.8, 0], [[0, 0.7, 0.6], [0.5, 1, 0.8], [1, 0.8, 0.5]], brass);
  const edge = [[0.4, 3.9, 1.15], [1.8, 4.2, 1.1], [3.2, 3.9, 0.95], [4.5, 3, 0.65], [5.4, 1.7, 0.1]];
  for (let i = 0; i < 4; i++) {
    const [x, y, w] = edge[i], [x2, y2, w2] = edge[i + 1];
    s.limb([x, y, 0], [x2, y2, 0], [[-0.04, w, 0.3], [1.04, w2, 0.22]], { ...iron, section: SECTION.edge });
    s.limb([x + 0.05, y - w * 0.42, 0], [x2 + 0.02, y2 - w2 * 0.42, 0], [[-0.04, 0.26, 0.14], [1.04, 0.2, 0.08]], { ...cold, section: SECTION.edge });
  }
  s.limb([-0.5, 3.8, 0], [-1.5, 4.5, 0], [[0, 0.5, 0.4], [1, 0.04, 0.04]], bone);
  s.limb([0.1, -3.5, 0], [0.2, -4.3, 0], [[0, 0.36, 0.36], [1, 0.04, 0.04]], brass);
  return s.finish();
}

/** Somebody's headstone, thrown. */
function sculptStone() {
  const s = new Sculpt(14);
  s.joint('stone', null, [0, 0, 0]);
  s.slab([[-0.8, -1], [0.8, -1], [0.8, 0.6], [0.45, 1.05], [-0.45, 1.05], [-0.8, 0.6]], 0.45, iron); s.box([0.8, 0.12, 0.1], { ...cold, at: [0, 0.35, 0.27] }); s.box([0.5, 0.12, 0.1], { ...cold, at: [0, 0, 0.27] });
  return s.finish();
}

export class ReaperView extends BossView {
  constructor(scene) {
    const grey = skin({ rim: '#5a9ac8' }), stone = sculptStone();
    super(scene, { ring: '#5ec8e8', bolt: '#3f8fd0', core: '#eafcff' }, () => stone(grey).root);
    this.metal = skin({ rim: '#8ab8ee' }); this.blade = skin({ rim: '#8fe8ff' });
    const { root, joints } = sculptReaper()(this.metal), scythe = sculptScythe();
    this.body = root; this.joints = joints; this.root.add(root);
    this.scythe = scythe(this.blade).root; this.root.add(this.scythe);
    this.root.traverse((o) => { o.frustumCulled = false; });
    this.haunts = new Haunts(scene);
    this.thrown = this.pool(5, () => scythe(this.blade).root);
    this.beams = this.pool(2, () => this.beam());
    // A cut: a slice of a ring, flat above the ground.
    const arc = new THREE.RingGeometry(0.35, 1, 24, 1, -SCYTHE.wide, SCYTHE.wide * 2).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2);
    [this.cut] = this.pool(1, () => new THREE.Mesh(arc, this.flat('#dff8ff', 0.75)));
    // A deadline: two sheets with a doorway between them.
    const sheet = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), light = this.flat('#ff2a4a', 0.42), rim = this.flat('#ffd0d8');
    this.lines = this.pool(6, () => { const g = new THREE.Group(); for (let i = 0; i < 2; i++) g.add(new THREE.Mesh(sheet, light), new THREE.Mesh(sheet, rim), new THREE.Mesh(sheet, rim)); for (const o of g.children) o.frustumCulled = false; return g; });
    this.v = new THREE.Vector3(); this.pole = new THREE.Vector3(); this.q2 = new THREE.Quaternion();
  }
  /** Bends one arm so its hand gets to a spot on his body. */
  arm(n, x, y, z, out) { reach(this.joints['arm' + n], this.joints['fore' + n], ARM, this.v.set(x, y, z), this.pole.set(out, -0.6, -0.6).normalize()); }
  /** Everything that moves in his graveyard, whether he is there yet or not. */
  scenery(map, boss, time) { this.haunts.update(map, boss, time); }
  update(boss, dt, time) {
    this.air(boss, time);
    const shown = !!boss && boss.state !== 'gone', out = shown && boss.blades.length > 0;
    this.root.visible = shown && !boss.hidden;
    this.thrown.forEach((o, i) => { const b = shown && boss.blades[i]; o.visible = !!b; if (b) { o.position.set(b.x, b.y, b.z); o.scale.setScalar(0.62); o.rotation.set(-Math.PI / 2, 0, time * 19 + i * 2, 'YXZ'); } });
    this.beams.forEach((o, i) => { const b = shown && boss.beams[i]; if (b?.on >= 0.9) this.aim(o, b, { x: b.dx, y: b.dy, z: b.dz }, Math.max(0.1, b.length), FINGER.width, b.on > 1.5, time); else o.visible = false; });
    this.lines.forEach((o, i) => {
      const l = shown && boss.lines[i];
      o.visible = !!l;
      if (!l) return;
      const x = l.x > 0.5, far = 60;
      o.position.set(x ? l.at : 0, -8, x ? 0 : l.at); o.rotation.y = x ? -Math.PI / 2 : 0; // now its own x runs along the line
      for (let side = 0; side < 2; side++) {
        const [a, edge, top] = o.children.slice(side * 3, side * 3 + 3), s = side ? 1 : -1, from = l.gap + (s * LINE.gap) / 2, to = s * far;
        a.position.set((from + to) / 2, 0, 0); a.scale.set(Math.abs(to - from), LINE.tall + 8, 1);
        edge.position.set(from, 0, 0.02); edge.scale.set(0.35, LINE.tall + 8, 1);
        top.position.set((from + to) / 2, 8.05, 0.03); top.scale.set(Math.abs(to - from), 0.25, 1);
      }
    });
    const cutting = shown && boss.lash > 0.5;
    this.cut.visible = cutting;
    if (cutting) { this.cut.position.set(boss.x, boss.y + (boss.high > 0.5 ? 1.9 : 0.55), boss.z); this.cut.rotation.y = boss.yaw; this.cut.scale.setScalar(SCYTHE.reach * boss.size); }
    if (!this.root.visible) return;
    const { joints: j } = this, { state, clock, size } = boss, float = Math.sin(time * 2.1) * 0.15, open = boss.stage === 2;
    this.body.position.set(boss.x, boss.y + float * size, boss.z); this.body.rotation.set(boss.lean, boss.yaw, Math.sin(time * 1.3) * 0.03, 'YXZ'); this.body.scale.setScalar(size);
    j.hood.visible = !open; j.crown.visible = open; j.armX.visible = j.armY.visible = open;
    FACES.forEach(([, , , w], n) => { const push = Math.max(0, Math.sin(time * (0.9 + n * 0.13) + n * 2.1)); j['soul' + n].scale.set(1, 1 + push * 0.12, 0.35 + push * 0.85); bend(j['soul' + n], Math.sin(time * 2.7 + n) * 0.12 * push, Math.sin(time * 1.9 + n * 3) * 0.25 * push, Math.sin(time * 2.2 + n) * 0.2 * push); });
    for (let n = 0; n < HEMS; n++) bend(j['hem' + n], 0.25 + Math.sin(time * 3 + n * 1.7) * 0.22 + boss.lean * 0.6, 0, Math.sin(time * 2.3 + n) * 0.1);
    // His head moves in jerks, as if pictures were missing. In his entrance it comes round first, and the rest of him follows.
    const beat = Math.floor(time * 12), odd = (n) => { const v = Math.sin((beat + n) * 91.7) * 4375.5; return v - Math.floor(v); }, jerk = odd(0) < (boss.enraged ? 0.3 : 0.14);
    const round = state === 'intro' ? boss.neck : 0, still = state === 'intro' && clock < 4.4, wild = state === 'dazed' || state === 'dying';
    const cock = still ? 0.55 * Math.min(1, Math.max(0, (clock - 3.1) / 0.12)) : Math.sin(Math.floor(time * 0.6) * 2.4) * 0.32; // it leans over, and stays like that
    bend(j.neck, wild ? 0 : 0.18 + (state === 'glide' ? 0.1 : 0), 0, 0);
    bend(j.head, state === 'intro' && clock < 2.1 ? 0.45 : wild ? Math.sin(time * 14) * 0.3 : -0.12, round + (jerk && !still ? (odd(1) - 0.5) * 0.7 : 0), wild ? Math.sin(time * 9) * 0.5 : cock + (jerk ? (odd(2) - 0.5) * 0.8 : 0));
    const gape = boss.face > 1.5 ? 0.75 + Math.sin(time * 23) * 0.12 + (state === 'intro' || boss.stage === 2 ? 0.3 : 0) : jerk ? 0.3 : 0.05;
    bend(j.jaw, gape); j.throat.visible = gape > 0.4; j.throat.scale.y = Math.max(0.1, gape);
    j.eyes.scale.setScalar(boss.face < 0.5 ? 0.01 : boss.face > 2.5 ? 0.45 : (boss.enraged ? 1.6 : 1) * (state === 'reap' || state === 'point' ? 1.45 : 1));
    // Arms and scythe. The left hand holds it; the right one has the list, and points.
    let lx = 2.5, ly = 3.7, lz = 1.9, tilt = 0.25, roll = 0.1, spin = -0.5, rx = -2.3 + Math.sin(time * 1.1) * 0.3, ry = 3.7, rz = 2.4;
    if (state === 'reap') {
      const t = clock - boss.sent * SCYTHE.every, back = Math.min(1, Math.max(0, t / SCYTHE.back)), cut = Math.min(1, Math.max(0, (t - SCYTHE.back) / SCYTHE.lash)), rest = Math.max(0, (t - SCYTHE.back - SCYTHE.lash) / 0.24), side = boss.sent % 2 ? -1 : 1, high = boss.high > 0.5;
      const swing = side * (1.9 * back - 3.8 * cut) * (1 - Math.min(1, rest) * 0.6);
      lx = Math.sin(swing) * 2.4; lz = 1 + Math.cos(swing) * 1.6; ly = (high ? 5.4 : 2.7); tilt = Math.PI / 2 * back; roll = 0; spin = swing - Math.PI / 2; rx = lx - 0.9; ry = ly; rz = lz - 0.2;
    } else if (state === 'point') { rx = -1.4; ry = 5.2; rz = 4.3; } else if (state === 'drop') { ly = 6; lz = 2.2; tilt = 1.2; } else if (state === 'dazed') { lx = 2.8; ly = 2.6; lz = 0.2; tilt = 1.4; ry = 6.4; } else if (['rites', 'souls', 'deadline', 'overtime', 'serious', 'raise', 'dark'].includes(state)) { ry = 7.6 + Math.sin(time * 6) * 0.2; rx = -3; rz = 1.2; if (state === 'serious') { lx = 3.4; ly = 7.4; lz = 1; } } else if (state === 'intro' && clock < 4.4) { rx = -0.6; ry = 4.9; rz = 1.8; }
    this.arm('L', lx, ly, lz, 1); this.arm('R', rx, ry, rz, -1);
    if (open) for (const [n, side] of [['X', 1], ['Y', -1]]) { const a = Math.floor(time * 9 + side) * 1.7; this.arm(n, side * (3.4 + Math.sin(a) * 0.35), 7.2 + Math.sin(a * 1.3) * 0.5 - (boss.lash > 0.5 ? 2.5 : 0), 2 + Math.cos(a) * 0.4 + (boss.lash > 0.5 ? 1.6 : 0), side); bend(j['hand' + n], -0.5 + Math.sin(a * 2.1) * 0.3); } // they never keep still
    j.list.visible = state !== 'reap' && state !== 'point';
    j.handR.getWorldQuaternion(this.q2).invert(); j.list.quaternion.copy(this.q2).multiply(this.body.quaternion); // the list hangs straight, whatever the hand does
    for (let i = 0; i < PAGES; i++) bend(j['page' + i], Math.sin(time * 2.6 - i) * 0.14, 0, 0);
    this.scythe.visible = !out;
    this.scythe.position.set(lx, ly, lz).applyQuaternion(this.body.quaternion).multiplyScalar(size).add(this.body.position);
    this.scythe.quaternion.copy(this.body.quaternion).multiply(this.q.setFromEuler(this.e.set(tilt, spin, roll, 'YXZ'))); this.scythe.scale.setScalar(size);
    this.metal.userData.flash.value = Math.min(0.4, boss.flash * 4);
    this.metal.userData.pulse.value = 1 + Math.sin(time * 3) * 0.12 + boss.gloom * 0.6 + (boss.enraged ? 0.5 + 0.4 * Math.sin(time * 13) : 0);
    this.blade.userData.pulse.value = boss.blow || boss.lash > 0.5 ? 3 : 1; // it lights up when you can punch it
  }
}
