// What the breaks between waves look like: Honest Morel and his stall, the machine, the golden daisies,
// the rings and the piñata. What happens there is in events.js. Everything is made the first time it is needed.
import * as THREE from 'three';
import { Sculpt, SECTION, skin, reach } from './sculpt.js';
import { buildDaisy } from './targets.js';
import { buildGun, PIXEL } from './gunmodels.js';
import { onStall, PINATA, RULES, STALL } from './events.js';

const ring = (n) => Array.from({ length: n }, (_, i) => [Math.sin((i / n) * Math.PI * 2), Math.cos((i / n) * Math.PI * 2)]);
const COAT = '#8a7350', DARK = '#3b2f28', STEM = '#d9cba6', CAP = '#a8763c', PIT = '#4a2f18', INK = '#17131d', STEEL = '#8f8ba6', GOLD = '#f0b020';
const PAPER = ['#ff5fa8', '#ffc21a', '#4fd0ff', '#86dd36', '#f4efe4'];
const ARM = [0.36, 0.36], SHOULDER = [0.3, 1.12, 0];

/** Honest Morel: a mushroom in a long coat. */
function morel() {
  const s = new Sculpt(44), coat = { cell: 'cloth', tint: COAT }, eight = ring(8);
  s.joint('body', null, [0, 0, 0]);
  s.both((side) => s.limb([0.13 * side, 0, 0.06], [0.13 * side, 0.1, -0.02], [[0, 0.17, 0.32], [1, 0.12, 0.2]], { cell: 'bone', tint: INK })); // his good shoes
  s.loft([[0.06, 0.74, 0.62], [0.55, 0.6, 0.48], [0.8, 0.52, 0.4], [1.12, 0.66, 0.44], [1.24, 0.42, 0.34]], { ...coat, shade: [0.65, 1] });
  s.loft([[0.76, 0.56, 0.44], [0.84, 0.56, 0.44]], { cell: 'plain', tint: DARK }); // belt
  s.box([0.12, 0.1, 0.04], { cell: 'plain', tint: GOLD, at: [0, 0.8, 0.23] });
  s.both((side) => {
    s.slab([[0.01, 0], [0.12, 0], [0.24, 0.34], [0.1, 0.4], [0.02, 0.2]], 0.04, { ...coat, tint: '#a58c64', at: [0, 0.84, 0.215], turn: [-0.06, 0, 0] }); // lapels
    for (const y of [0.35, 0.55]) s.limb([0.07, y, 0.27 - y * 0.08], [0.07, y, 0.3 - y * 0.08], [[0, 0.05, 0.05], [1, 0.04, 0.04]], { cell: 'plain', tint: DARK });
    s.slab([[-0.1, 0], [0.1, 0], [0.13, 0.2], [-0.07, 0.24]], 0.04, { ...coat, tint: '#a58c64', at: [0.17, 1.13, 0.09], turn: [0.25, 0.75, 0] }); // the collar is up, of course
  });
  s.joint('head', 'body', [0, 1.24, 0]);
  s.loft([[-0.1, 0.3, 0.28], [0.1, 0.36, 0.34], [0.32, 0.42, 0.4]], { cell: 'bone', tint: STEM, section: eight, shade: [0.6, 1] });
  s.slab([[-0.17, 0], [0.17, 0], [0.19, 0.12], [-0.19, 0.12]], 0.05, { cell: 'plain', tint: INK, at: [0, 0.13, 0.17] }); // dark glasses
  s.both(() => s.box([0.075, 0.025, 0.02], { cell: 'plain', tint: '#ffd84a', glow: 1.6, at: [0.085, 0.2, 0.2], turn: [0, 0, 0.22] }));
  s.limb([0.02, 0.05, 0.18], [0.13, 0.03, 0.31], [[0, 0.025, 0.025], [1, 0.03, 0.03]], { cell: 'plain', tint: DARK }); // a toothpick
  // The cap: tall, wrinkled and full of holes.
  s.joint('cap', 'head', [0, 0.27, 0], [-0.08, 0, 0.09]);
  const width = (t) => 0.86 * Math.sqrt(Math.max(0, 1 - t ** 2.2)) * (0.84 + 0.16 * Math.min(1, t * 5));
  s.loft([0, 0.08, 0.25, 0.45, 0.65, 0.82, 0.94, 1].map((t) => [t * 0.92, Math.max(0.1, width(t)), Math.max(0.1, width(t) * 0.94)]), { cell: 'ribbed', tint: CAP, section: ring(9) });
  for (let row = 0; row < 5; row++) for (let i = 0; i < 7 - (row > 2); i++) {
    const t = 0.12 + row * 0.165, a = ((i + (row % 2) / 2) / (7 - (row > 2))) * Math.PI * 2, r = width(t) / 2 - 0.012, k = 1 - row * 0.12;
    s.slab([[-0.075 * k, 0], [0, -0.085 * k], [0.075 * k, 0], [0.05 * k, 0.09 * k], [-0.05 * k, 0.09 * k]], 0.045, { cell: 'scorched', tint: PIT, at: [Math.sin(a) * r, t * 0.92, Math.cos(a) * r * 0.94], turn: [0, a, 0], tip: -0.15 - t * 0.7 });
  }
  s.both((side, n) => {
    s.joint('arm' + n, 'body', [SHOULDER[0] * side, SHOULDER[1], SHOULDER[2]]);
    s.loft([[0.05, 0.17, 0.18], [-ARM[0], 0.16, 0.16]], coat);
    s.joint('fore' + n, 'arm' + n, [0, -ARM[0], 0]);
    s.loft([[0.03, 0.16, 0.16], [-0.26, 0.19, 0.19]], coat);
    s.loft([[-0.24, 0.1, 0.1], [-0.33, 0.13, 0.11], [-0.42, 0.07, 0.08]], { cell: 'bone', tint: STEM });
  });
  return s.finish()(skin({ rim: '#7a6a50', clear: 0 }));
}
/** A stump with a cushion on it. */
function plinth() {
  const s = new Sculpt(40), nine = ring(9);
  s.joint('it', null, [0, 0, 0]);
  s.loft([[0, 0.92, 0.9], [0.12, 0.7, 0.7], [0.7, 0.62, 0.62], [0.8, 0.72, 0.72]], { cell: 'sinew', tint: '#6a4a30', section: nine, shade: [0.6, 1] });
  s.loft([[0.8, 0.7, 0.7], [0.88, 0.84, 0.84], [0.95, 0.7, 0.7]], { cell: 'cloth', tint: '#a5121c', section: ring(8) });
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.78; s.limb([Math.sin(a) * 0.38, 0.88, Math.cos(a) * 0.38], [Math.sin(a) * 0.46, 0.74, Math.cos(a) * 0.46], [[0, 0.06, 0.06], [1, 0.09, 0.09]], { cell: 'plain', tint: GOLD }); }
  return s.finish()(skin({ rim: '#7a5a40', clear: 0 }));
}
function bell() {
  const s = new Sculpt(40), eight = ring(8);
  s.joint('post', null, [0, 0, 0]);
  s.loft([[0, 0.5, 0.5], [0.12, 0.3, 0.3]], { cell: 'armour', tint: '#4b485c', section: eight });
  s.limb([-0.05, 0.1, 0], [-0.05, 1.75, 0], [[0, 0.1, 0.1], [1, 0.08, 0.08]], { cell: 'sinew', tint: '#6a4a30' });
  s.limb([-0.12, 1.72, 0], [0.42, 1.78, 0], [[0, 0.1, 0.1], [1, 0.07, 0.07]], { cell: 'sinew', tint: '#6a4a30' });
  s.joint('bell', 'post', [0.32, 1.72, 0]);
  s.loft([[-0.42, 0.46, 0.46], [-0.36, 0.4, 0.4], [-0.16, 0.27, 0.27], [-0.05, 0.16, 0.16]], { cell: 'armour', tint: GOLD, section: eight });
  s.limb([0, -0.38, 0], [0, -0.5, 0], [[0, 0.07, 0.07], [1, 0.1, 0.1]], { cell: 'plain', tint: INK });
  return s.finish()(skin({ rim: '#8a7a50', clear: 0 }));
}
/** The machine: a glass belly full of sweets, a lever, and rather a lot of teeth. */
function machine() {
  const s = new Sculpt(40), ten = ring(10), red = { cell: 'armour', tint: '#c92a34', section: ten };
  s.joint('it', null, [0, 0, 0]);
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 1.047; s.limb([Math.sin(a) * 0.36, 0.3, Math.cos(a) * 0.36], [Math.sin(a) * 0.58, 0, Math.cos(a) * 0.58], [[0, 0.14, 0.14], [0.7, 0.11, 0.11], [1, 0.2, 0.2]], { cell: 'plain', tint: GOLD }); }
  s.loft([[0.2, 0.8, 0.78], [0.32, 1.08, 1.04], [0.95, 0.96, 0.92], [1.06, 1.1, 1.06], [1.16, 1.02, 0.98]], { ...red, shade: [0.6, 1] });
  s.loft([[1.94, 0.86, 0.86], [2.04, 0.92, 0.92], [2.16, 0.6, 0.6], [2.24, 0.2, 0.2]], red);
  s.limb([0, 2.2, 0], [0, 2.42, 0], [[0, 0.07, 0.07], [0.5, 0.16, 0.16], [1, 0.05, 0.05]], { cell: 'plain', tint: '#ffe27a', glow: 1.5, section: SECTION.round });
  for (let i = 0; i < 46; i++) { // sweets
    const a = i * 2.4, r = 0.36 * Math.sqrt(((i * 7) % 46) / 46), y = 1.23 + Math.floor(i / 9) * 0.115;
    s.limb([Math.sin(a) * r, y - 0.065, Math.cos(a) * r], [Math.sin(a) * r, y + 0.065, Math.cos(a) * r], [[0, 0.07, 0.07], [0.5, 0.15, 0.15], [1, 0.07, 0.07]], { cell: 'plain', tint: PAPER[i % 5], glow: 0.25, section: ring(6) });
  }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.63; s.limb([Math.sin(a) * 0.47, 1.14, Math.cos(a) * 0.47], [Math.sin(a) * 0.42, 1.98, Math.cos(a) * 0.42], [[0, 0.06, 0.06], [1, 0.05, 0.05]], { cell: 'plain', tint: GOLD }); }
  s.both(() => s.slab([[-0.1, -0.03], [0.09, -0.07], [0.1, 0.03], [-0.06, 0.09]], 0.04, { cell: 'plain', tint: '#ffe27a', glow: 1.4, at: [0.21, 0.9, 0.46], turn: [0, 0.3, -0.2] })); // it is looking at you
  s.slab([[-0.33, 0], [0.33, 0], [0.38, 0.2], [0.3, 0.3], [-0.3, 0.3], [-0.38, 0.2]], 0.05, { cell: 'scorched', tint: '#1a0a10', at: [0, 0.46, 0.48] });
  for (let i = 0; i < 6; i++) s.slab([[-0.045, 0], [0.045, 0], [0.004, 0.12], [-0.004, 0.12]], 0.05, { cell: 'bone', tint: '#f4efe4', at: [-0.25 + i * 0.1, 0.47, 0.52] });
  s.joint('jaw', 'it', [0, 0.76, 0.52]);
  for (let i = 0; i < 6; i++) s.slab([[-0.05, 0], [0.05, 0], [0.004, -0.14], [-0.004, -0.14]], 0.05, { cell: 'bone', tint: '#f4efe4', at: [-0.3 + i * 0.12, 0, 0] });
  s.joint('lever', 'it', [0.54, 1, 0]);
  s.limb([-0.08, 0, 0], [0.1, 0, 0], [[0, 0.2, 0.2], [1, 0.16, 0.16]], { cell: 'armour', tint: STEEL, section: ring(8) });
  s.limb([0.09, 0, 0], [0.13, 0.55, 0], [[0, 0.06, 0.06], [1, 0.05, 0.05]], { cell: 'plain', tint: STEEL });
  s.limb([0.13, 0.5, 0], [0.13, 0.7, 0], [[0, 0.08, 0.08], [0.5, 0.2, 0.2], [1, 0.08, 0.08]], { cell: 'plain', tint: GOLD, section: ring(8) });
  return s.finish()(skin({ rim: '#a04a50', clear: 0 }));
}
/** A paper Demolisher, stuffed with sweets. Its middle is at 0, 0, 0. */
function pinata() {
  const s = new Sculpt(26), eleven = ring(11), strip = (i) => ({ cell: 'cloth', tint: PAPER[i % 5], section: eleven });
  s.joint('it', null, [0, 0, 0]);
  const bulge = [[-0.95, 0.9], [-0.72, 1.55], [-0.42, 2], [-0.1, 2.2], [0.22, 2.12], [0.52, 1.8], [0.8, 1.3], [1, 0.7]];
  for (let i = 0; i < bulge.length - 1; i++) { const [a, w] = bulge[i], [b, v] = bulge[i + 1]; s.loft([[a - 0.05, w * 1.1, w * 1.02], [b, v * 0.98, v * 0.9]], strip(i)); } // each strip hangs over the next
  s.both((side) => {
    s.limb([0.35, 0.75, 0], [0.95, 1.05, 0.1], [[0, 0.45, 0.42], [0.6, 0.3, 0.28], [1, 0.2, 0.2]], strip(1));
    s.limb([0.93, 1.02, 0.1], [0.98, 1.5, 0.22], [[0, 0.22, 0.22], [1, 0.03, 0.03]], strip(4)); // horns
    s.limb([0.95, 0.1, 0.1], [1.45, -0.2, 0.3], [[0, 0.42, 0.42], [1, 0.36, 0.36]], strip(2));
    s.limb([1.35, -0.12, 0.28], [1.62, -0.42, 0.42], [[0, 0.5, 0.5], [0.5, 0.72, 0.68], [1, 0.42, 0.42]], strip(0)); // fists
    s.limb([0.45, -0.8, 0], [0.5, -1.3, 0.05], [[0, 0.5, 0.5], [0.6, 0.46, 0.46], [1, 0.62, 0.66]], strip(3));
    s.slab([[-0.16, -0.02], [0.14, -0.14], [0.17, 0.05], [-0.1, 0.17]], 0.1, { cell: 'plain', tint: '#17131d', at: [0.36, 0.33, 0.99], turn: [-0.15, 0.3, 0] });
    s.slab([[-0.05, -0.03], [0.05, -0.05], [0.05, 0.04], [-0.03, 0.06]], 0.06, { cell: 'plain', tint: '#ffffff', glow: 0.8, at: [0.37, 0.34, 1.05], turn: [-0.15, 0.3, 0] });
  });
  s.slab([[-0.36, 0.05], [0, -0.09], [0.36, 0.05], [0.3, 0.16], [0, 0.05], [-0.3, 0.16]], 0.1, { cell: 'plain', tint: '#17131d', at: [0, -0.14, 1.08] }); // very happy to be here
  for (const x of [-0.16, 0.05]) s.slab([[0, 0], [0.12, 0], [0.11, -0.13], [0.01, -0.13]], 0.1, { cell: 'bone', tint: '#f4efe4', at: [x, -0.08, 1.12] });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; s.limb([Math.sin(a) * 0.36, -0.95, Math.cos(a) * 0.33], [Math.sin(a) * 0.5, -1.75 - (i % 3) * 0.2, Math.cos(a) * 0.46], [[0, 0.1, 0.03], [1, 0.07, 0.02]], { cell: 'cloth', tint: PAPER[i % 5], section: SECTION.square }); }
  s.limb([0, 0.95, 0], [0, 1.25, 0], [[0, 0.24, 0.24], [1, 0.1, 0.1]], { cell: 'plain', tint: GOLD });
  return s.finish()(skin({ rim: '#b06a9a', clear: 0 }));
}

export class EventView {
  constructor(scene, sheet) { Object.assign(this, { scene, sheet, made: {}, shown: null, guns: [] }); this.hand = new THREE.Vector3(); this.pole = new THREE.Vector3(); }
  /** Makes something once, and puts it away until it is needed. */
  get(name, make) {
    return (this.made[name] ??= (() => { const thing = make(); thing.root.visible = false; thing.root.traverse((o) => { o.castShadow = false; }); this.scene.add(thing.root); return thing; })());
  }
  hide() {
    for (const t of Object.values(this.made)) t.root.visible = false;
    for (const g of this.guns) this.scene.remove(g.model);
    this.guns = [];
  }
  put(thing, at, place = [0, 0, 0], turn = 0) { const p = onStall(at, place); thing.root.position.set(p.x, p.y, p.z); thing.root.rotation.y = at[3] + turn; thing.root.visible = true; return thing; }

  update(events, dt, time) {
    if (!events.on) { if (this.shown) { this.hide(); this.shown = null; } return; }
    if (this.shown !== events.data) { this.hide(); this.shown = events.data; this.grown = 0; }
    this.grown = Math.min(1, this.grown + dt * 1.6);
    this[events.kind](events, dt, time);
  }
  shop(events, dt, time) {
    const { data: { at, stock }, sold } = events, k = this.pop();
    this.put(this.get('podium', plinth), at, STALL.morel).root.scale.set(1.2, 0.55 * k, 1.2);
    const him = this.put(this.get('morel', morel), at, [STALL.morel[0], 0.52 * k, STALL.morel[2]]), j = him.joints, talk = events.lineLeft > 1 ? 1 : 0, near = events.near;
    him.root.scale.set(1.3, 1.3 * k, 1.3);
    const lean = near?.what === 'gun' ? STALL.guns[near.n][0] * 0.16 : 0;
    this.look = (this.look ?? 0) + (lean - (this.look ?? 0)) * (1 - Math.exp(-7 * dt));
    j.body.rotation.set(0.04 + Math.sin(time * 1.7) * 0.015, this.look, 0);
    j.head.rotation.set(Math.abs(Math.sin(time * 13)) * 0.07 * talk, this.look * 1.4 + Math.sin(time * 0.6) * 0.18 * (1 - talk), Math.sin(time * 1.3) * 0.04);
    for (const [side, n] of [[1, 'L'], [-1, 'R']]) { // rubs his hands, or shows you what you are looking at
      const show = near?.what === 'gun' && Math.sign(STALL.guns[near.n][0] || 1) === side;
      if (show) this.hand.set(0.72 * side, 1.02 + Math.sin(time * 3) * 0.03, 0.42); else this.hand.set(0.05 * side + Math.sin(time * 5) * 0.03, 0.98 + Math.cos(time * 5) * 0.03 * side, 0.47);
      const held = this[n] ??= this.hand.clone();
      held.lerp(this.hand, 1 - Math.exp(-9 * dt));
      reach(j['arm' + n], j['fore' + n], ARM, held, this.pole.set(side, -0.9, -0.3));
    }
    if (!this.guns.length) this.guns = stock.map((id) => { const g = buildGun(this.sheet, id); this.scene.add(g.model); return g; });
    STALL.guns.forEach((place, n) => {
      const p = this.put(this.get('plinth' + n, plinth), at, place, n * 2);
      p.root.scale.setScalar(k);
      const g = this.guns[n], here = onStall(at, [place[0], 1.38 + Math.sin(time * 1.8 + n) * 0.05, place[2]]), turn = time * 0.7 + n * 2, big = 1.35 * k * (near?.n === n && near.what === 'gun' ? 1.18 : 1), middle = (g.right * PIXEL * big) / 2;
      g.model.visible = n !== sold; g.model.scale.setScalar(big); g.model.rotation.y = turn;
      g.model.position.set(here.x - Math.sin(turn) * middle, here.y, here.z - Math.cos(turn) * middle); // turns about its middle
    });
    this.ring(events, at, STALL.bell, time, k);
  }
  /** The bell, a little restless. */
  ring(events, at, place, time, k) { const b = this.put(this.get('bell', bell), at, place); b.root.scale.setScalar(k); b.joints.bell.rotation.z = Math.sin(time * 11) * (events.done ? 0.4 : 0.03); }
  /** Grows with a bit of a bounce. */
  pop() { const t = this.grown; return Math.max(0.01, t < 0.7 ? (t / 0.7) * 1.12 : 1.12 - ((t - 0.7) / 0.3) * 0.12); }
  machine(events, dt, time) {
    const { at } = events.data, m = this.put(this.get('machine', machine), at, STALL.machine), k = this.pop(), rattle = events.shake * 2, j = m.joints;
    m.root.scale.setScalar(1.12 * k);
    m.root.rotation.z = Math.sin(time * 47) * 0.05 * rattle;
    j.lever.rotation.x = Math.sin(Math.min(1, events.shake * 2) * Math.PI) * 1.5;
    j.jaw.position.y = 0.76 + (events.done && !events.won.length ? 0 : 0.03 * Math.sin(time * 2)) - 0.07 * rattle;
    if (events.prize && !this.guns.length) { const g = buildGun(this.sheet, events.prize); this.scene.add(g.model); this.guns = [g]; }
    if (this.guns[0]) { const g = this.guns[0], here = onStall(at, [0, 1.15, 1]), turn = time, middle = g.right * PIXEL * 0.7; g.model.visible = !!events.prize; g.model.scale.setScalar(1.4); g.model.rotation.y = turn; g.model.position.set(here.x - Math.sin(turn) * middle, here.y, here.z - Math.cos(turn) * middle); }
    this.ring(events, at, STALL.machineBell, time, k);
  }
  daisies(events, dt, time) {
    for (const t of events.targets) {
      const d = this.get('daisy' + t.i, () => {
        const made = buildDaisy(), gold = new THREE.MeshLambertMaterial({ color: '#ffc21a', emissive: '#8a5200', flatShading: true });
        made.root.traverse((o) => { if (o.isMesh && made.flash.includes(o.material)) o.material = gold; });
        made.root.add(Object.assign(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 26, 6, 1, true).translate(0, 15, 0), new THREE.MeshBasicMaterial({ color: '#ffc21a', transparent: true, opacity: 0.32, depthWrite: false, fog: false })), { name: 'beam' })); // seen from afar
        return made;
      });
      if (t.alive && !d.root.visible) d.size = 0;
      d.root.visible = t.alive;
      if (!t.alive) continue;
      d.size = Math.min(1, (d.size ?? 0) + dt * 4);
      d.root.position.set(t.body.x, t.body.y, t.body.z); d.root.scale.setScalar(Math.max(0.01, d.size) * 1.25);
      d.root.rotation.y = time * 2 + t.i; d.head.rotation.z = Math.sin(time * 5 + t.i) * 0.2;
    }
  }
  rings(events, dt, time) {
    events.data.rings.forEach(([x, y, z, turn], i) => {
      const r = this.get('ring' + i, () => { const root = new THREE.Group(), hoop = new THREE.Mesh(new THREE.TorusGeometry(RULES.ringSize - 0.25, 0.16, 5, 12), new THREE.MeshBasicMaterial({ transparent: true, fog: false })); root.add(hoop); return { root, hoop }; });
      const ahead = i - events.passed;
      r.root.visible = ahead >= 0 && ahead < 3;
      if (!r.root.visible) return;
      r.root.position.set(x, y, z); r.root.rotation.y = turn; r.hoop.rotation.z = time * (ahead ? 0.4 : 1.6);
      r.hoop.scale.setScalar(ahead ? 0.85 : 1 + Math.sin(time * 7) * 0.05);
      r.hoop.material.color.set(ahead ? '#4fd0ff' : '#ffc21a'); r.hoop.material.opacity = [1, 0.55, 0.25][ahead];
    });
  }
  pinata(events, dt, time) {
    const { at } = events.data, t = events.targets[0], c = t.centre(), p = this.get('pinata', pinata), top = this.pole.set(at[0], at[1] + PINATA.high, at[2]);
    p.root.visible = true; p.root.position.set(c.x, c.y, c.z); p.root.scale.setScalar(this.pop() * (1 + t.flash * 0.7));
    p.root.quaternion.setFromUnitVectors(UP, this.hand.copy(top).sub(p.root.position).normalize()); // hangs from its rope
    p.root.rotateY(at[3] + Math.sin(time * 0.9) * 0.7);
    p.material.userData.flash.value = t.flash * 3;
    const rope = this.get('rope', () => { const root = new THREE.Group(); root.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 5).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ color: '#c9a86a' }))); return { root }; });
    const far = top.distanceTo(p.root.position) - 1.2;
    rope.root.visible = true; rope.root.quaternion.copy(p.root.quaternion); rope.root.scale.set(1, far + 40, 1);
    rope.root.position.copy(p.root.position).addScaledVector(this.hand, 1.2);
  }
}
const UP = new THREE.Vector3(0, 1, 0);
