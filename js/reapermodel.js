// What the Reaper looks like: a robe with nobody's legs in it, a skull with reading glasses, and a list that never ends.
// Built with sculpt.js, in the units of reaper.js. Looks only: what can be shot and what hurts is there.
import * as THREE from 'three';
import { FINGER, HEAD, LINE, SCYTHE } from './reaper.js';
import { curve } from './bossmodel.js';
import { BossView } from './bossview.js';
import { Sculpt, SECTION, bend, reach, skin } from './sculpt.js';

const TAU = Math.PI * 2;
const ROBE = '#5c5586', INNER = '#2a2442', BONE = '#d8cbb0', IRON = '#77748f', BRASS = '#d09a34', COLD = '#8fe8ff', PAPER = '#efe6cf', FLESH = '#8e1622';
const cloth = { tint: ROBE, cell: 'cloth', shade: [0.6, 1.1] }, deep = { tint: INNER, cell: 'cloth' }, bone = { tint: BONE, cell: 'bone', shade: [0.75, 1.1] }, iron = { tint: IRON, cell: 'armour' }, brass = { tint: BRASS, cell: 'armour' }, cold = { tint: COLD, cell: 'plain', glow: 1.3 };
const RING = Array.from({ length: 10 }, (_, i) => [Math.sin((i / 10) * TAU), Math.cos((i / 10) * TAU)]);
const ARM = [1.75, 1.9];

function sculptReaper() {
  const s = new Sculpt(16);
  s.joint('robe', null, [0, 0, 0]);
  s.loft([[1.1, 2.9, 2.7], [2, 2.6, 2.3], [3.4, 2.2, 1.7], [4.6, 2.5, 1.6], [5.3, 2.9, 1.5], [5.8, 1.6, 1.2]], { ...cloth, section: RING });
  s.loft([[1.05, 2.5, 2.3], [1.2, 2.6, 2.4]], { ...cold, glow: 0.7 }); // something cold where his legs should be
  s.loft([[3.2, 2.5, 2], [3.6, 2.45, 1.95]], { tint: '#5a4230', cell: 'ribbed', section: RING }); s.box([0.6, 0.6, 0.3], { ...brass, at: [0, 3.4, 1] });
  s.both((side) => {
    // The mantle, and what sticks through it.
    s.limb([0.5, 5.7, 0], [2.3, 4.9, -0.1], [[0, 1.5, 1.5], [0.6, 1.5, 1.7], [1, 0.7, 1]], cloth);
    s.limb([1.6, 5.5, -0.3], [2.6, 7.2, -0.9], [[0, 0.5, 0.6], [0.5, 0.35, 0.45], [1, 0.04, 0.04]], bone);
    s.limb([1.1, 5.7, -0.5], [1.6, 6.9, -1.2], [[0, 0.4, 0.5], [1, 0.04, 0.04]], bone);
    for (let i = 0; i < 4; i++) curve(s, [[0.15, 4.9 - i * 0.34, 0.86, 0.2], [0.75, 4.95 - i * 0.34, 0.8, 0.2], [1.1, 4.75 - i * 0.34, 0.4, 0.12]], bone); // ribs
    curve(s, [[0.5, 5.6, 0.7, 0.12], [0.55, 4.4, 1.05, 0.12], [0.6, 2.9, 1.2, 0.12]], brass); // the chain of his watch
  });
  s.limb([0.6, 2.7, 1.15], [0.6, 2.7, 1.4], [[0, 0.75, 0.75], [1, 0.7, 0.7]], { ...brass, section: RING }); s.limb([0.6, 2.7, 1.38], [0.6, 2.7, 1.44], [[0, 0.5, 0.5], [1, 0.5, 0.5]], { ...cold, section: RING });
  // The hem, in tatters that move on their own.
  for (let n = 0; n < 9; n++) {
    const a = (n / 9) * TAU, x = Math.sin(a), z = Math.cos(a), long = 1.5 + (n % 3) * 0.5;
    s.joint('hem' + n, 'robe', [x * 1.25, 1.5, z * 1.15], [0, a, 0]);
    s.limb([0, 0.3, 0], [0, -long, 0.25], [[0, 1.15, 0.3], [0.55, 0.85, 0.2], [1, 0.08, 0.06]], n % 2 ? cloth : deep);
  }
  s.joint('neck', 'robe', [0, 5.7, 0.1]);
  s.limb([0, -0.2, 0], [0, 0.7, 0.25], [[0, 0.5, 0.5], [1, 0.4, 0.4]], { tint: FLESH, cell: 'sinew' });
  s.joint('head', 'neck', [0, 0.9, 0.35]);
  s.loft([[-0.35, 0.8, 0.95], [0.05, 1.25, 1.35], [0.6, 1.45, 1.6], [1.05, 1.1, 1.3], [1.25, 0.4, 0.6]], bone);
  s.box([0.7, 0.35, 0.25], { ...bone, at: [0, -0.3, 0.5] });
  s.limb([0, 0.18, 0.72], [0, 0.42, 0.62], [[0, 0.3, 0.12], [1, 0.05, 0.1]], { tint: '#0a0810', cell: 'plain' });
  s.both(() => {
    s.limb([0.36, 0.52, 0.5], [0.36, 0.52, 0.82], [[0, 0.52, 0.48], [1, 0.46, 0.42]], { tint: '#0a0810', cell: 'plain', section: RING });
    // Reading glasses. It is a lot of small print.
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, b = ((i + 1) / 8) * TAU, at = (t) => [0.37 + Math.sin(t) * 0.31, 0.5 + Math.cos(t) * 0.29, 0.92]; s.limb(at(a), at(b), [[-0.1, 0.09, 0.09], [1.1, 0.09, 0.09]], brass); }
    s.limb([0.68, 0.52, 0.9], [0.74, 0.62, 0], [[0, 0.07, 0.07], [1, 0.07, 0.07]], brass);
  });
  s.limb([-0.08, 0.5, 0.92], [0.08, 0.5, 0.92], [[0, 0.08, 0.08], [1, 0.08, 0.08]], brass);
  s.joint('eyes', 'head', [0, 0.5, 0.84]);
  s.both(() => s.limb([0.36, 0, -0.02], [0.36, 0, 0.04], [[0, 0.24, 0.24], [1, 0.16, 0.16]], { ...cold, glow: 1.6, section: RING }));
  s.joint('jaw', 'head', [0, -0.25, 0.1]);
  s.limb([0, -0.12, 0], [0, -0.22, 0.65], [[0, 0.85, 0.3], [1, 0.6, 0.28]], bone);
  for (let i = 0; i < 6; i++) { const x = -0.25 + i * 0.1; s.box([0.07, 0.2, 0.07], { ...bone, at: [x, -0.02, 0.68 - Math.abs(x) * 0.3] }); }
  s.joint('hood', 'head', [0, 0, 0]);
  for (let i = 0; i < 9; i++) { // an arch of cloth round the face, open in front
    const a = -2.1 + (4.2 * i) / 8, b = a + 0.56, on = (t, r, z) => [Math.sin(t) * r, 0.45 + Math.cos(t) * r * 1.15, z];
    if (i < 8) { s.limb(on(a + 0.26, 1.08, -0.9), on(a + 0.26, 1.18, 1.05), [[0, 0.75, 0.3], [0.6, 0.8, 0.32], [1, 0.66, 0.16]], cloth); s.limb(on(a, 1.17, 1), on(b, 1.17, 1), [[0, 0.22, 0.3], [1, 0.22, 0.3]], deep); }
  }
  s.limb([0, 0.9, -0.8], [0, 0.3, -2.3], [[0, 2.1, 1.7], [0.5, 1.2, 1.1], [1, 0.1, 0.1]], cloth);
  s.joint('crown', 'head', [0, 0.9, 0]); // what was under the hood all along
  for (let i = 0; i < 7; i++) { const a = -1.5 + i * 0.5, x = Math.sin(a), z = Math.cos(a); s.limb([x * 0.6, 0, z * 0.5 - 0.1], [x * 1.1, 1.1 + (i % 2) * 0.5, z * 0.8 - 0.5], [[0, 0.4, 0.4], [0.5, 0.3, 0.3], [1, 0.03, 0.03]], i % 2 ? bone : { ...cold, glow: 0.9 }); }
  for (const [n, side] of [['L', 1], ['R', -1]]) {
    s.joint('arm' + n, 'robe', [side * 1.9, 5, 0.1]);
    s.limb([0, 0.2, 0], [0, -ARM[0], 0], [[0, 1, 1], [0.6, 1.05, 1.1], [1, 1.25, 1.35]], cloth);
    s.joint('fore' + n, 'arm' + n, [0, -ARM[0], 0]);
    s.limb([0, 0.1, 0], [0, -0.75, 0], [[0, 1.1, 1.2], [1, 1.35, 1.5]], { ...cloth, shade: [0.8, 1] });
    s.limb([0.1, -0.4, 0], [0.08, -ARM[1], 0], [[0, 0.26, 0.26], [1, 0.22, 0.22]], bone); s.limb([-0.1, -0.4, 0], [-0.08, -ARM[1], 0], [[0, 0.2, 0.2], [1, 0.2, 0.2]], bone);
    s.joint('hand' + n, 'fore' + n, [0, -ARM[1], 0]);
    s.box([0.5, 0.4, 0.3], { ...bone, at: [0, -0.15, 0] });
    for (let i = 0; i < 4; i++) s.limb([-0.2 + i * 0.13, -0.3, 0], [-0.22 + i * 0.15, -0.95 - (i === 1 ? 0.25 : 0), 0.1], [[0, 0.13, 0.15], [0.5, 0.12, 0.13], [1, 0.05, 0.05]], bone);
  }
  // The list.
  s.joint('list', 'handR', [0, -0.4, 0.2]);
  s.limb([-0.6, 0, 0], [0.6, 0, 0], [[0, 0.3, 0.3], [1, 0.3, 0.3]], { tint: '#8a6a48', cell: 'bone', section: RING });
  for (let i = 0; i < 3; i++) {
    s.joint('page' + i, i ? 'page' + (i - 1) : 'list', [0, i ? -1.1 : 0, 0]);
    s.box([1, 1.12, 0.05], { tint: PAPER, cell: 'plain', at: [0, -0.56, 0] });
    for (let k = 0; k < 4; k++) s.box([0.55 + ((k + i) % 3) * 0.12, 0.05, 0.07], { tint: k === 2 && i === 1 ? '#c41826' : '#3a3344', cell: 'plain', at: [-0.05, -0.2 - k * 0.25, 0] });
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
    this.metal = skin({ rim: '#5a9ac8' }); this.blade = skin({ rim: '#8fe8ff' });
    const { root, joints } = sculptReaper()(this.metal), scythe = sculptScythe();
    this.body = root; this.joints = joints; this.root.add(root);
    this.scythe = scythe(this.blade).root; this.root.add(this.scythe);
    this.root.traverse((o) => { o.frustumCulled = false; });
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
    j.hood.visible = !open; j.crown.visible = open;
    for (let n = 0; n < 9; n++) bend(j['hem' + n], 0.25 + Math.sin(time * 3 + n * 1.7) * 0.22 + boss.lean * 0.6, 0, Math.sin(time * 2.3 + n) * 0.1);
    bend(j.head, state === 'intro' && clock < 2.3 ? 0.45 : boss.face > 2.5 ? Math.sin(time * 14) * 0.15 : 0, 0, state === 'dazed' || state === 'dying' ? Math.sin(time * 9) * 0.4 : 0);
    bend(j.jaw, boss.face > 1.5 ? 0.35 + Math.sin(time * 17) * 0.12 : 0.04);
    j.eyes.scale.setScalar(boss.face < 0.5 ? 0.01 : boss.face > 2.5 ? 0.45 : boss.enraged ? 1.5 : 1);
    // Arms and scythe. The left hand holds it; the right one has the list, and points.
    let lx = 2.1, ly = 4, lz = 1.7, tilt = 0.25, roll = 0.1, spin = -0.5, rx = -1.9, ry = 4.1, rz = 1.9;
    if (state === 'reap') {
      const t = clock - boss.sent * SCYTHE.every, back = Math.min(1, Math.max(0, t / SCYTHE.back)), cut = Math.min(1, Math.max(0, (t - SCYTHE.back) / SCYTHE.lash)), rest = Math.max(0, (t - SCYTHE.back - SCYTHE.lash) / 0.24), side = boss.sent % 2 ? -1 : 1, high = boss.high > 0.5;
      const swing = side * (1.9 * back - 3.8 * cut) * (1 - Math.min(1, rest) * 0.6);
      lx = Math.sin(swing) * 2.4; lz = 1 + Math.cos(swing) * 1.6; ly = (high ? 5.4 : 2.7); tilt = Math.PI / 2 * back; roll = 0; spin = swing - Math.PI / 2; rx = lx - 0.9; ry = ly; rz = lz - 0.2;
    } else if (state === 'point') { rx = -1.5; ry = 5; rz = 3.4; } else if (state === 'drop') { ly = 6; lz = 2.2; tilt = 1.2; } else if (state === 'dazed') { lx = 2.8; ly = 2.6; lz = 0.2; tilt = 1.4; ry = 6.4; } else if (['rites', 'souls', 'deadline', 'overtime', 'serious', 'raise'].includes(state)) { ry = 6.6 + Math.sin(time * 6) * 0.2; rx = -2.4; rz = 1.2; } else if (state === 'intro' && clock < 4.4) { rx = -0.6; ry = 4.9; rz = 1.8; }
    this.arm('L', lx, ly, lz, 1); this.arm('R', rx, ry, rz, -1);
    j.list.visible = state !== 'reap' && state !== 'point';
    j.handR.getWorldQuaternion(this.q2).invert(); j.list.quaternion.copy(this.q2).multiply(this.body.quaternion); // the list hangs straight, whatever the hand does
    for (let i = 0; i < 3; i++) bend(j['page' + i], Math.sin(time * 2.6 - i) * 0.14, 0, 0);
    this.scythe.visible = !out;
    this.scythe.position.set(lx, ly, lz).applyQuaternion(this.body.quaternion).multiplyScalar(size).add(this.body.position);
    this.scythe.quaternion.copy(this.body.quaternion).multiply(this.q.setFromEuler(this.e.set(tilt, spin, roll, 'YXZ'))); this.scythe.scale.setScalar(size);
    this.metal.userData.flash.value = Math.min(0.4, boss.flash * 4);
    this.metal.userData.pulse.value = 1 + Math.sin(time * 3) * 0.12 + (boss.enraged ? 0.5 + 0.4 * Math.sin(time * 13) : 0);
    this.blade.userData.pulse.value = boss.blow || boss.lash > 0.5 ? 3 : 1; // it lights up when you can punch it
  }
}
