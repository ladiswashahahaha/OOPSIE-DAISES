// Draws what arsenal.js keeps track of: things in the air, mushrooms and clouds on the ground, and the vine.
import * as THREE from 'three';
import { NUKE } from './arsenal.js';
import { Sculpt, SECTION, skin } from './sculpt.js';
import { buildScooter } from './gardenermodel.js';

const ring = (count, make) => { for (let i = 0; i < count; i++) make((i / count) * Math.PI * 2, i); };
const lit = (tint, glow = 1) => ({ cell: 'plain', tint, glow });
// Everything flies towards +z and stands on y = 0.
const SHAPES = {
  wasp(s) {
    s.limb([0, 0, -0.2], [0, 0, 0.12], [[0, 0.03, 0.03], [0.4, 0.13, 0.13], [1, 0.09, 0.09]], { ...lit('#ffc21a', 0.7), section: SECTION.round });
    s.limb([0, 0, -0.08], [0, 0, -0.03], [[0, 0.135, 0.135], [1, 0.14, 0.14]], { cell: 'plain', tint: '#17131d', section: SECTION.round });
    s.both(() => s.slab([[-0.02, 0], [0.02, 0], [0.05, 0.16], [-0.04, 0.18]], 0.01, { ...lit('#bfefff', 0.6), at: [0.02, 0.05, -0.02], turn: [-0.5, 0, -1] }));
  },
  saw(s) { // flat, so you see it coming and going
    ring(12, (a) => s.slab([[-0.08, 0.3], [0.09, 0.3], [0.1, 0.47]], 0.03, { cell: 'armour', tint: '#cfcddc', turn: [-Math.PI / 2, 0, a] }));
    s.limb([0, -0.025, 0], [0, 0.025, 0], [[0, 0.74, 0.74], [1, 0.74, 0.74]], { cell: 'armour', tint: '#a9a6b8', section: SECTION.round });
    s.limb([0, -0.05, 0], [0, 0.05, 0], [[0, 0.24, 0.24], [1, 0.24, 0.24]], { ...lit('#ff3a34', 0.8), section: SECTION.round });
  },
  pumpkin(s) {
    ring(7, (a) => s.limb([Math.sin(a) * 0.1, -0.2, Math.cos(a) * 0.1], [Math.sin(a) * 0.1, 0.2, Math.cos(a) * 0.1], [[0, 0.08, 0.08], [0.3, 0.27, 0.27], [0.7, 0.27, 0.27], [1, 0.08, 0.08]], { cell: 'bone', tint: '#f07a1a', glow: 0.15, section: SECTION.round }));
    s.limb([0, 0.17, 0], [0.04, 0.32, 0], [[0, 0.09, 0.09], [1, 0.05, 0.05]], { cell: 'sinew', tint: '#3d7a34' });
    for (const x of [-0.09, 0.09]) s.slab([[-0.045, -0.03], [0.045, -0.03], [0, 0.05]], 0.05, { ...lit('#ffe14a', 1.8), at: [x, 0.05, 0.22] });
    s.slab([[-0.13, 0], [-0.05, -0.03], [0, 0.01], [0.05, -0.03], [0.13, 0], [0.06, -0.09], [-0.06, -0.09]], 0.05, { ...lit('#ffe14a', 1.8), at: [0, -0.05, 0.22] });
  },
  post(s) { // a fat envelope, sealed with a grenade
    s.slab([[-0.36, -0.24], [0.36, -0.24], [0.36, 0.24], [-0.36, 0.24]], 0.12, { cell: 'bone', tint: '#f4ead0', glow: 0.25 });
    s.slab([[-0.36, 0.24], [0, -0.06], [0.36, 0.24]], 0.17, { cell: 'bone', tint: '#d9c79a', glow: 0.15 });
    s.limb([0, -0.02, -0.17], [0, -0.02, 0.17], [[0, 0.12, 0.12], [1, 0.12, 0.12]], { ...lit('#e2323c', 1.4), section: SECTION.round });
  },
  wheel(s) { // twelve dots in a ring, from dark to bright, as on every slow page there ever was
    ring(12, (a, i) => { const k = i / 11, c = `#${[90 + 165 * k, 120 + 135 * k, 190 + 65 * k].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`; s.limb([Math.sin(a) * 1.25, Math.cos(a) * 1.25, -0.1], [Math.sin(a) * 1.25, Math.cos(a) * 1.25, 0.1], [[0, 0.24, 0.24], [1, 0.24, 0.24]], { ...lit(c, 0.3 + k * 1.5), section: SECTION.round }); });
  },
  tulip(s) {
    ring(6, (a, i) => s.slab([[-0.05, 0], [0.05, 0], [0.13, 0.22], [0, 0.42], [-0.13, 0.22]], 0.03, { cell: 'bone', tint: i % 2 ? '#3a2a58' : '#5c3a93', at: [Math.sin(a) * 0.08, -0.12, Math.cos(a) * 0.08], turn: [0, a, 0], tip: 0.35, peak: 0.02 }));
    s.limb([0, -0.05, 0], [0, 0.16, 0], [[0, 0.14, 0.14], [1, 0.1, 0.1]], { ...lit('#c23cff', 1.8), section: SECTION.round });
  },
  shroom(s) {
    s.loft([[0, 0.34, 0.34], [0.1, 0.24, 0.24], [0.42, 0.26, 0.26]], { cell: 'bone', tint: '#ece6d8', section: SECTION.round });
    s.loft([[0.34, 1.1, 1.1], [0.42, 1.24, 1.24], [0.58, 1, 1], [0.7, 0.5, 0.5], [0.73, 0.1, 0.1]], { cell: 'bone', tint: '#dc3a34', glow: 0.12, section: Array.from({ length: 11 }, (_, i) => [Math.sin((i / 11) * 6.283), Math.cos((i / 11) * 6.283)]) });
    ring(5, (a) => s.limb([Math.sin(a) * 0.36, 0.55, Math.cos(a) * 0.36], [Math.sin(a) * 0.4, 0.62, Math.cos(a) * 0.4], [[0, 0.2, 0.2], [1, 0.14, 0.14]], { ...lit('#fff6e0', 0.5), section: SECTION.round }));
    s.limb([0, 0.68, 0], [0, 0.76, 0], [[0, 0.26, 0.26], [1, 0.18, 0.18]], { ...lit('#fff6e0', 0.5), section: SECTION.round });
  },
  jar(s) {
    s.loft([[-0.2, 0.26, 0.26], [-0.14, 0.36, 0.36], [0.08, 0.36, 0.36], [0.14, 0.24, 0.24]], { ...lit('#e08a1a', 0.8), section: SECTION.round });
    s.loft([[0.14, 0.3, 0.3], [0.22, 0.3, 0.3]], { cell: 'armour', tint: '#8f8ba6', section: SECTION.round });
  },
  nuke(s) { // a fat bomb standing on its nose, with petals for fins
    s.loft([[0, 0.1, 0.1], [0.12, 0.34, 0.34], [0.45, 0.46, 0.46], [0.8, 0.4, 0.4], [1.12, 0.17, 0.17]], { cell: 'armour', tint: '#5f7a3a', section: SECTION.round });
    s.limb([0, 0.42, 0], [0, 0.56, 0], [[0, 0.49, 0.49], [1, 0.48, 0.48]], { ...lit('#ffd23f', 0.6), section: SECTION.round });
    ring(6, (a, i) => s.slab([[-0.06, 0], [0.06, 0], [0.16, 0.28], [0, 0.5], [-0.16, 0.28]], 0.04, { cell: 'bone', tint: i % 2 ? '#fff6e0' : '#e9e0d2', at: [Math.sin(a) * 0.14, 1.02, Math.cos(a) * 0.14], turn: [0, a, 0], tip: 0.3, peak: 0.02 }));
    s.limb([0, 1.08, 0], [0, 1.26, 0], [[0, 0.17, 0.17], [1, 0.11, 0.11]], { ...lit('#ff2a1a', 2), section: SECTION.round });
  },
  banana(s) {
    const bend = [[-0.5, 0.2], [-0.32, 0], [0, -0.1], [0.32, 0], [0.5, 0.2]];
    for (let i = 0; i < 4; i++) s.limb([bend[i][0], 0, bend[i][1]], [bend[i + 1][0], 0, bend[i + 1][1]], [[0, i ? 0.24 : 0.1, i ? 0.24 : 0.1], [1, i < 3 ? 0.24 : 0.1, i < 3 ? 0.24 : 0.1]], { ...lit('#ffd92e', 0.6), section: SECTION.round });
    for (const x of [-1, 1]) s.limb([x * 0.49, 0, 0.19], [x * 0.56, 0, 0.27], [[0, 0.1, 0.1], [1, 0.07, 0.07]], { cell: 'sinew', tint: '#5b3d18' });
  },
  arrow(s) {
    s.limb([0, 0, -0.7], [0, 0, 0.6], [[0, 0.05, 0.05], [1, 0.05, 0.05]], { cell: 'bone', tint: '#cd9a5a' });
    s.limb([0, 0, 0.55], [0, 0, 0.85], [[0, 0.16, 0.16], [1, 0.01, 0.01]], { cell: 'armour', tint: '#dfe6ee', section: SECTION.edge });
    ring(3, (a) => s.slab([[0, -0.7], [0.15, -0.72], [0.15, -0.5], [0, -0.38]], 0.02, { ...lit('#7dff3a', 0.8), turn: [Math.PI / 2, 0, a] }));
  },
  burr(s) {
    s.limb([0, -0.09, 0], [0, 0.09, 0], [[0, 0.1, 0.1], [0.5, 0.22, 0.22], [1, 0.1, 0.1]], { ...lit('#7dbf3a', 0.7), section: SECTION.round });
    ring(6, (a, i) => { const y = (i % 3 - 1) * 0.6, d = [Math.sin(a), y, Math.cos(a)]; s.limb(d.map((v) => v * 0.08), d.map((v) => v * 0.21), [[0, 0.05, 0.05], [1, 0.005, 0.005]], { cell: 'bone', tint: '#cd7b56' }); });
  },
  melon(s) { // a ball round 0,0,0 in dark and light stripes
    ring(12, (a, i) => { const x = Math.sin(a) * 0.3, z = Math.cos(a) * 0.3; s.limb([x, -0.5, z], [x, 0.5, z], [[0, 0.06, 0.06], [0.2, 0.36, 0.36], [0.5, 0.5, 0.5], [0.8, 0.36, 0.36], [1, 0.06, 0.06]], { cell: 'bone', tint: i % 2 ? '#1f5a2c' : '#74bd4a', glow: 0.15, section: SECTION.round }); });
  },
  gnome(s) {
    s.loft([[0, 0.5, 0.44], [0.1, 0.56, 0.5], [0.42, 0.46, 0.42], [0.55, 0.34, 0.32]], { cell: 'bone', tint: '#4d62a4', section: SECTION.round });
    s.loft([[0.17, 0.58, 0.52], [0.24, 0.57, 0.51]], { cell: 'sinew', tint: '#3a2014', section: SECTION.round });
    s.loft([[0.52, 0.34, 0.34], [0.64, 0.4, 0.4], [0.8, 0.36, 0.36]], { cell: 'bone', tint: '#f0b48a', section: SECTION.round });
    s.limb([0, 0.66, 0.16], [0, 0.32, 0.27], [[0, 0.36, 0.14], [0.5, 0.28, 0.14], [1, 0.02, 0.04]], { cell: 'bone', tint: '#f2eee4' });
    s.limb([0, 0.68, 0.18], [0, 0.68, 0.29], [[0, 0.11, 0.11], [1, 0.08, 0.08]], { cell: 'bone', tint: '#dc7a62', section: SECTION.round });
    for (const x of [-0.09, 0.09]) s.limb([x, 0.75, 0.15], [x, 0.75, 0.21], [[0, 0.06, 0.06], [1, 0.05, 0.05]], { ...lit('#ff3a1a', 1.6) });
    s.loft([[0.76, 0.5, 0.5], [0.82, 0.44, 0.44], [1.1, 0.2, 0.2], [1.36, 0.02, 0.02]], { cell: 'bone', tint: '#dc3a34', glow: 0.15, section: SECTION.round });
    s.limb([0.27, 0.4, 0.05], [0.27, 0.46, 0.55], [[0, 0.1, 0.1], [1, 0.08, 0.08]], { cell: 'armour', tint: '#77748a' });
    s.limb([0.27, 0.46, 0.53], [0.27, 0.465, 0.6], [[0, 0.13, 0.13], [1, 0.13, 0.13]], { ...lit('#ffb13d', 1) });
  },
  pigeon(s) {
    s.limb([0, 0, -0.42], [0, 0.03, 0.3], [[0, 0.1, 0.06], [0.45, 0.4, 0.34], [1, 0.2, 0.22]], { cell: 'bone', tint: '#8d8aa0', section: SECTION.round });
    s.limb([0, 0.08, 0.22], [0, 0.16, 0.5], [[0, 0.2, 0.2], [0.6, 0.24, 0.24], [1, 0.12, 0.12]], { ...lit('#2f8f8a', 0.4), section: SECTION.round });
    s.limb([0, 0.14, 0.48], [0, 0.12, 0.66], [[0, 0.09, 0.07], [1, 0.02, 0.02]], { ...lit('#ff9a2a', 0.6) });
    for (const x of [-0.11, 0.11]) s.limb([x * 0.8, 0.19, 0.38], [x, 0.19, 0.4], [[0, 0.07, 0.07], [1, 0.06, 0.06]], lit('#ff3a1a', 1.8));
    s.both((side) => s.slab([[0, -0.2], [0.75, -0.32], [0.95, -0.1], [0.5, 0.2], [0, 0.22]].map(([x, y]) => [x * side, y]), 0.05, { cell: 'bone', tint: '#c8c6d8', at: [0.14 * side, 0.1, 0], turn: [Math.PI / 2, 0, 0.35 * side] }));
    s.slab([[-0.08, 0], [0.08, 0], [0.22, 0.34], [-0.22, 0.34]], 0.04, { cell: 'bone', tint: '#6a677c', at: [0, 0, -0.36], turn: [-Math.PI / 2, 0, 0] });
  },
  gulp(s) { // somebody, chewed
    s.loft([[-0.3, 0.2, 0.2], [-0.15, 0.5, 0.5], [0.1, 0.56, 0.56], [0.28, 0.24, 0.24]], { ...lit('#6fae3c', 0.5), section: SECTION.round });
    ring(5, (a, i) => s.limb([Math.sin(a) * 0.2, (i % 3 - 1) * 0.14, Math.cos(a) * 0.2], [Math.sin(a) * 0.36, (i % 3 - 1) * 0.26, Math.cos(a) * 0.36], [[0, 0.14, 0.14], [1, 0.08, 0.08]], { cell: 'bone', tint: i % 2 ? '#c1121f' : '#e9e0d2' }));
  },
  claw(s) {
    s.limb([0, 0, -0.15], [0, 0, 0.08], [[0, 0.08, 0.08], [1, 0.12, 0.12]], { cell: 'armour', tint: '#8f8ba6' });
    ring(3, (a) => s.limb([Math.sin(a) * 0.05, Math.cos(a) * 0.05, 0.05], [Math.sin(a) * 0.17, Math.cos(a) * 0.17, 0.26], [[0, 0.06, 0.06], [0.5, 0.05, 0.05], [1, 0.01, 0.01]], { cell: 'bone', tint: '#ece6d8', section: SECTION.edge }));
  },
};
const COUNT = { post: 6, wheel: 6, wasp: 32, saw: 8, pumpkin: 6, tulip: 8, shroom: 9, jar: 8, claw: 1, nuke: 5, banana: 12, arrow: 16, burr: 90, melon: 8, gnome: 12, pigeon: 8, gulp: 4, scoot: 3 };
const LINKS = 26; // leaves along the vine

export class ArsenalView {
  constructor(scene) {
    this.scene = scene; this.kits = {}; this.time = 0;
    const cloud = new THREE.IcosahedronGeometry(1, 1);
    this.clouds = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(cloud, new THREE.MeshBasicMaterial({ color: '#e08a1a', transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; scene.add(m); return m; });
    this.bubbles = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), new THREE.MeshPhongMaterial({ color: '#bfefff', emissive: '#5a4a90', specular: '#ffffff', shininess: 90, transparent: true, opacity: 0.26, depthWrite: false })); m.visible = false; scene.add(m); return m; });
    const hoop = new THREE.TorusGeometry(1, 0.03, 4, 24);
    this.hoops = Array.from({ length: 24 }, () => { const m = new THREE.Mesh(hoop, new THREE.MeshBasicMaterial({ color: '#c23cff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; scene.add(m); return m; });
    this.vine = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.07, 1), new THREE.MeshLambertMaterial({ color: '#5fae2e', emissive: '#1c3a12' }), LINKS);
    this.vine.frustumCulled = false; this.vine.count = 0; scene.add(this.vine);
    this.dummy = new THREE.Object3D(); this.to = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0); this.n = new THREE.Vector3();
  }
  /** A pool of one kind of thing. Made the first time it is needed. */
  kit(kind) {
    if (this.kits[kind]) return this.kits[kind];
    if (kind === 'scoot') return (this.kits[kind] = Array.from({ length: COUNT[kind] }, () => { const root = new THREE.Group(), { root: it } = buildScooter(); it.scale.setScalar(2.2); it.position.y = -0.9; root.add(it); root.visible = false; this.scene.add(root); return root; }));
    const s = new Sculpt(56); s.joint('all', null, [0, 0, 0]); SHAPES[kind](s);
    const make = s.finish(), paint = skin({ rim: '#6a6488' });
    return (this.kits[kind] = Array.from({ length: COUNT[kind] }, () => { const { root } = make(paint); root.visible = false; this.scene.add(root); return root; }));
  }
  /** Gets everything for these weapons ready, so the first shot doesn't stutter. */
  prepare(guns) { for (const g of guns) { const kind = g.shot ?? { hook: 'claw', blast: null, dash: null, ride: 'scoot' }[g.use] ?? (g.air && !['hook', 'blast', 'dash', 'swap', 'rewind', 'bubble', 'ride'].includes(g.use) ? g.use : null); if (kind) this.kit(kind); } }

  /** muzzle: where the vine leaves the gun. */
  update(dt, arsenal, muzzle) {
    this.time += dt;
    const { time } = this, used = {};
    const next = (kind) => { const n = used[kind] = (used[kind] ?? -1) + 1, g = this.kit(kind)[n]; if (g) g.visible = true; return g; };
    let bubbles = 0;
    const blow = (at, r, k) => { const m = this.bubbles[bubbles++]; if (!m) return; const w = Math.sin(time * 5) * 0.05; m.visible = true; m.position.set(at.x, at.y, at.z); m.scale.set(r * (1 + w), r * (1 - w), r * (1 + w)); m.material.opacity = 0.26 * k; };
    for (const s of arsenal.shots) {
      if (s.kind === 'bubble') { blow(s, 0.35 + s.age, 1); continue; }
      const g = next(s.kind);
      if (!g) continue;
      g.position.set(s.x, s.y, s.z); g.scale.setScalar(s.kind === 'shroom' ? 0.5 : 1);
      if (s.kind === 'wheel') { g.lookAt(s.x + s.dir.x, s.y + s.dir.y, s.z + s.dir.z); g.rotateZ(Math.floor(s.age * 14) * -Math.PI / 6); g.scale.setScalar(Math.min(1, 0.3 + s.age * 4) * Math.min(1, (s.g.wheel.life - s.age) * 4)); }
      else if (s.kind === 'saw') g.rotation.set(0, time * 40, 0.12);
      else if (s.kind === 'banana') { g.rotation.set(0.25, -s.age * 24, 0.15); g.scale.setScalar(1.35); }
      else {
        g.lookAt(s.x + s.dir.x, s.y + s.dir.y, s.z + s.dir.z);
        if (s.kind === 'melon') g.rotateX(s.roll ?? 0); else if (!['wasp', 'arrow', 'pigeon'].includes(s.kind)) g.rotateX(s.age * 7);
      }
    }
    let clouds = 0, hoops = 0;
    for (const f of arsenal.fields) {
      const open = Math.min(1, f.age / 0.18), end = Math.min(1, f.left / 0.3);
      if (f.kind === 'jar') {
        const m = this.clouds[clouds++];
        if (!m) continue;
        m.visible = true; m.position.set(f.x, f.y, f.z); m.rotation.y = time * 0.4;
        m.scale.setScalar(f.radius * (0.2 + 0.8 * Math.sqrt(open)) * (0.97 + 0.03 * Math.sin(time * 4))); m.material.opacity = 0.26 * end;
        continue;
      }
      if (f.kind === 'bubble') { blow(f, f.radius * (0.2 + 0.8 * open), Math.min(1, end + 0.3)); continue; }
      if (f.kind === 'prickle') {
        const g = next('burr'); if (!g) continue;
        g.position.set(f.x, f.y, f.z); g.lookAt(f.x + f.dir.x, f.y + f.dir.y, f.z + f.dir.z);
        g.scale.setScalar(1 + (f.on && f.left < 0.6 ? 0.35 * Math.abs(Math.sin(f.left * 16)) : 0)); // trembles just before it pops
        continue;
      }
      if (f.kind === 'gnome') {
        const g = next('gnome'); if (!g) continue;
        g.position.set(f.x, f.y, f.z); g.rotation.set(-0.25 * (f.kick ?? 0), Math.atan2(f.look.x, f.look.z), Math.sin(time * 6 + f.x) * 0.05); g.scale.setScalar(1.25 * open * end);
        continue;
      }
      if (f.kind === 'nuke' && f.age >= NUKE.fuse) continue; // nuke.js has it from here
      const g = next(f.kind);
      if (!g) continue;
      g.position.set(f.x, f.y, f.z);
      if (f.kind === 'nuke') { // swells with every tick, once a second, and a ring runs out from it
        const tick = f.age % 1, m = this.hoops[hoops++];
        g.rotation.set(0, f.age * 1.5, 0); g.scale.setScalar(1.7 * open * (1 + 0.16 * (1 - tick) ** 3));
        if (m) { m.visible = true; m.position.set(f.x, f.y + 0.2, f.z); m.rotation.set(Math.PI / 2, 0, 0); m.scale.setScalar(0.5 + tick * 14); m.material.color.set('#ff3a1a'); m.material.opacity = 1 - tick; }
        continue;
      }
      if (f.kind === 'shroom') { // squashes flat when something lands on it, and springs back
        const since = f.age - (f.squash ?? -9), wobble = since < 0.5 ? Math.cos(since * 26) * (1 - since * 2) * 0.45 : 0;
        g.quaternion.setFromUnitVectors(this.up, this.n.set(f.normal.x, f.normal.y, f.normal.z));
        g.scale.set(1.35 * (1 + wobble * 0.5), 1.35 * (1 - wobble), 1.35 * (1 + wobble * 0.5)).multiplyScalar(open * end);
      } else {
        g.rotation.set(0, time * 5, 0); g.scale.setScalar(2.2 * open * end * (1 + Math.sin(time * 18) * 0.06));
        for (let i = 0; i < 3; i++) { // rings falling inwards
          const m = this.hoops[hoops++]; if (!m) break;
          const k = (time * 1.5 + i / 3) % 1;
          m.visible = true; m.material.color.set('#c23cff'); m.position.set(f.x, f.y, f.z); m.rotation.set(Math.PI / 2 + (i - 1) * 0.5, (i - 1) * 0.5, 0);
          m.scale.setScalar(Math.max(0.05, f.radius * (1 - k) * open)); m.material.opacity = k * 0.8 * end;
        }
      }
    }
    const { hook } = arsenal;
    this.vine.count = 0;
    if (hook) {
      const g = next('claw'), far = this.to.set(hook.at.x, hook.at.y, hook.at.z).distanceTo(muzzle), d = this.dummy;
      g.position.copy(this.to); g.lookAt(this.n.copy(this.to).multiplyScalar(2).sub(muzzle));
      this.vine.count = LINKS;
      for (let i = 0; i < LINKS; i++) {
        d.position.lerpVectors(muzzle, this.to, (i + 0.5) / LINKS);
        const sway = Math.sin((i / LINKS) * Math.PI) * 0.12;
        d.position.y += Math.sin(i * 1.3 + time * 20) * sway; d.position.x += Math.cos(i * 1.7 + time * 17) * sway;
        const wide = Math.min(1, 0.15 + (i / LINKS) * Math.min(1, far / 12) * 2.5); // thin close to your eyes
        d.lookAt(this.to); d.scale.set((i % 3 ? 1 : 2.6) * wide, (i % 3 ? 1 : 0.6) * wide, (far / LINKS) * (i % 3 ? 1.1 : 0.7)); d.updateMatrix();
        this.vine.setMatrixAt(i, d.matrix);
      }
      this.vine.instanceMatrix.needsUpdate = true;
    }
    for (const [kind, list] of Object.entries(this.kits)) for (let i = (used[kind] ?? -1) + 1; i < list.length; i++) list[i].visible = false;
    for (let i = clouds; i < this.clouds.length; i++) this.clouds[i].visible = false;
    for (let i = bubbles; i < this.bubbles.length; i++) this.bubbles[i].visible = false;
    for (let i = hoops; i < this.hoops.length; i++) this.hoops[i].visible = false;
  }
}
