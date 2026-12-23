// What the Overseer looks like: an eye the size of a house in an iron socket, with armoured lids, a broken halo and
// a tail of nerves. Built with sculpt.js, in the units of overseer.js. Looks only: what can be shot and what hurts is there.
import * as THREE from 'three';
import { Glide } from './glide.js';
import { GAZE, R } from './overseer.js';
import { curve } from './bossmodel.js';
import { BossView } from './bossview.js';
import { Sculpt, SECTION, bend, skin } from './sculpt.js';

const TAU = Math.PI * 2;
const IRON = '#77708e', DARK = '#3a3450', BRASS = '#d09a34', WHITE = '#e6d9d2', FLESH = '#8e1622', TOOTH = '#d8cbb0', IRIS = '#ff3f8e', HOT = '#ffd0ea';
const DENSITY = 10;
const iron = { tint: IRON, cell: 'armour' }, dark = { tint: DARK, cell: 'armour' }, brass = { tint: BRASS, cell: 'armour' }, fang = { tint: TOOTH, cell: 'bone', shade: [0.7, 1.1] };
const ROUND = Array.from({ length: 16 }, (_, i) => [Math.sin((i / 16) * TAU), Math.cos((i / 16) * TAU)]);
/** A ball, or part of one, along +z. from and to: -1 (back) to 1 (front). */
const ball = (s, r, from, to, how, steps = 8) => s.limb([0, 0, 0], [0, 0, 1], Array.from({ length: steps + 1 }, (_, i) => { const z = from + (to - from) * (i / steps), w = 2 * r * Math.sqrt(Math.max(0.0001, 1 - z * z)); return [z * r, w, w]; }), { section: ROUND, ...how });
/** A curved shield over the front of the ball, between two angles above the line of sight. */
function lid(s, r, thick, from, to, how) {
  const arc = Array.from({ length: 9 }, (_, i) => from + (to - from) * (i / 8)), at = (a, k) => [Math.sin(a) * k, -Math.cos(a) * k];
  const section = [...arc.map((a) => at(a, 1)), ...arc.slice().reverse().map((a) => at(a, 1 - thick))];
  const rings = Array.from({ length: 11 }, (_, i) => { const a = -1.42 + (2.84 * i) / 10; return [Math.sin(a) * r, 2 * r * Math.cos(a), 2 * r * Math.cos(a)]; });
  s.loft(rings, { ...how, section, matrix: new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1)) });
}

function sculptEye() {
  const s = new Sculpt(DENSITY);
  s.joint('ball', null, [0, 0, 0]);
  ball(s, R * 0.93, -0.98, 0.86, { tint: WHITE, cell: 'bone', shade: [0.5, 1.1] }, 9);
  for (let i = 0; i < 11; i++) { // veins that crawl in from the edge
    const a = (i / 11) * TAU + (i % 3) * 0.2, on = (z, t) => { const r = R * 0.945, w = Math.sqrt(1 - z * z); return [Math.sin(a + t) * w * r, Math.cos(a + t) * w * r, z * r]; };
    curve(s, [[...on(0.05, 0), 0.42], [...on(0.35, 0.09), 0.34], [...on(0.55, -0.05), 0.24], [...on(0.74, 0.08), 0.08]], { tint: FLESH, cell: 'sinew', section: SECTION.edge });
  }
  s.joint('iris', 'ball', [0, 0, 0]);
  ball(s, R * 0.965, 0.79, 0.86, { tint: '#3a0a20', cell: 'plain' }, 1);
  ball(s, R * 0.975, 0.835, 0.93, { tint: IRIS, cell: 'sinew', glow: 0.9 }, 2);
  ball(s, R * 0.985, 0.915, 0.97, { tint: HOT, cell: 'sinew', glow: 1.3 }, 1);
  s.joint('pupil', 'iris', [0, 0, R * 0.95]);
  s.limb([0, 0, -0.1], [0, 0, 0.35], [[0, 1.7, 4.2], [0.6, 1.4, 3.8], [1, 0.4, 2.2]], { tint: '#08040c', cell: 'plain', section: SECTION.edge });

  // The socket: a cage of iron round the back, with everything it needs plugged in.
  s.joint('socket', null, [0, 0, 0]);
  ball(s, R * 1.04, -0.97, -0.12, { ...dark, shade: [0.7, 1] }, 5);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2, x = Math.sin(a), y = Math.cos(a);
    curve(s, [[x * 1.6, y * 1.6, -5.4, 1.4], [x * 4.1, y * 4.1, -3.2, 1.6], [x * 5, y * 5, -0.6, 1.5], [x * 4.95, y * 4.95, 0.7, 1]], i % 2 ? iron : brass, 0.9);
    s.limb([x * 4.9, y * 4.9, -1], [x * 7, y * 7, -2.6], [[0, 1.2, 1.4], [0.5, 0.7, 0.9], [1, 0.08, 0.08]], fang);
  }
  s.both(() => { // the hinges of its lids
    s.limb([4.4, 0, 0], [5.8, 0, 0], [[0, 2.8, 2.8], [0.6, 2.8, 2.8], [1, 1.8, 1.8]], { ...brass, section: ROUND });
    s.limb([5.7, 0, 0], [6, 0, 0], [[0, 1.2, 1.2], [1, 1, 1]], { tint: IRIS, cell: 'plain', glow: 1.2, section: ROUND });
  });
  // A tail of nerves and cables, in three pieces that trail behind each other.
  for (let n = 0; n < 3; n++) {
    s.joint('tail' + n, n ? 'tail' + (n - 1) : 'socket', n ? [0, 0, -4.2] : [0, 0, -4.6]);
    const w = 1.5 - n * 0.45;
    s.limb([0, 0, 0.4], [0, 0, -4.4], [[0, w * 1.5, w * 1.5], [0.5, w, w], [1, w * 0.7, w * 0.7]], { tint: FLESH, cell: 'sinew', section: SECTION.round });
    for (let i = 0; i < 4 - n; i++) { const a = (i / (4 - n)) * TAU + n; curve(s, [[Math.sin(a) * w, Math.cos(a) * w, 0.3, 0.5], [Math.sin(a) * w * 1.7, Math.cos(a) * w * 1.7, -2, 0.55], [Math.sin(a + 0.5) * w * 0.9, Math.cos(a + 0.5) * w * 0.9, -4.3, 0.4]], { tint: DARK, cell: 'ribbed', section: SECTION.round }); }
    if (n === 2) for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; s.limb([0, 0, -4], [Math.sin(a) * 1.8, Math.cos(a) * 1.8, -7.4], [[0, 0.5, 0.5], [1, 0.05, 0.05]], { tint: FLESH, cell: 'sinew' }); }
  }
  // Lids: overlapping plates, with lashes like a gate.
  for (const [name, up] of [['upper', 1], ['lower', -1]]) {
    s.joint(name, null, [0, 0, 0]);
    lid(s, R * 1.13, 0.07, up * -0.02, up * 0.62, iron);
    lid(s, R * 1.17, 0.07, up * 0.5, up * 1.16, { ...dark, cell: 'scorched' });
    lid(s, R * 1.13, 0.07, up * 1.05, up * 1.72, iron);
    lid(s, R * 1.16, 0.05, up * -0.03, up * 0.1, brass);
    for (let i = 0; i < 9; i++) { const a = -1.1 + (2.2 * i) / 8, r = R * 1.12; s.limb([Math.sin(a) * r, up * 0.25, Math.cos(a) * r], [Math.sin(a) * r * 1.16, up * (1.5 - Math.abs(a) * 0.4) * (up > 0 ? 1 : 0.8), Math.cos(a) * r * 1.3], [[0, 0.5, 0.6], [1, 0.05, 0.05]], fang); }
  }
  return s.finish();
}
/** A halo in pieces. It never stops turning. */
function sculptHalo() {
  const s = new Sculpt(DENSITY);
  s.joint('halo', null, [0, 0, 0]);
  const n = 22;
  for (let i = 0; i < n; i++) {
    if ([4, 11, 12, 18].includes(i)) continue; // where it broke
    const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, r = 8.4, x = Math.sin((a + b) / 2), y = Math.cos((a + b) / 2);
    s.limb([Math.sin(a) * r, Math.cos(a) * r, 0], [Math.sin(b) * r, Math.cos(b) * r, 0], [[-0.02, 1.2, 0.7], [1.02, 1.2, 0.7]], i % 4 ? dark : brass);
    if (i % 2) s.limb([x * 8.6, y * 8.6, 0], [x * (i % 4 === 1 ? 12 : 10.4), y * (i % 4 === 1 ? 12 : 10.4), 0], [[0, 1, 0.6], [0.4, 0.8, 0.5], [1, 0.06, 0.06]], i % 4 === 1 ? brass : fang);
    if (i % 5 === 0) s.limb([x * 8.2, y * 8.2, 0.2], [x * 8.2, y * 8.2, 0.6], [[0, 0.7, 0.7], [1, 0.5, 0.5]], { tint: IRIS, cell: 'plain', glow: 1.3 });
  }
  return s.finish();
}
function sculptLens() {
  const s = new Sculpt(14);
  s.joint('lens', null, [0, 0, 0]);
  s.limb([0, 0, -1.3], [0, 0, 0.9], [[0, 0.6, 0.6], [0.3, 1.6, 1.6], [0.75, 1.9, 1.9], [1, 2.3, 2.3]], { ...dark, section: ROUND });
  s.limb([0, 0, 0.8], [0, 0, 1.15], [[0, 2.5, 2.5], [1, 2.3, 2.3]], { ...brass, section: ROUND });
  s.limb([0, 0, 1.1], [0, 0, 1.45], [[0, 1.8, 1.8], [1, 0.9, 0.9]], { tint: '#7dff3a', cell: 'plain', glow: 1.2, section: ROUND });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; s.limb([Math.sin(a), Math.cos(a), 0], [Math.sin(a) * 2.5, Math.cos(a) * 2.5, -1.6], [[0, 0.4, 1.1], [1, 0.05, 0.1]], fang); }
  return s.finish();
}

export class OverseerView extends BossView {
  constructor(scene) {
    super(scene, { ring: '#b98aff', bolt: '#ff3f9e', core: '#fff0fa' });
    this.metal = skin({ rim: '#a06aff' }); this.dim = skin({ rim: '#a06aff' });
    const eye = sculptEye()(this.metal);
    this.eye = eye.root; this.joints = eye.joints; this.halo = sculptHalo()(this.dim).root; this.root.add(this.eye, this.halo);
    const lens = sculptLens();
    this.lenses = Array.from({ length: 6 }, () => { const own = skin({ rim: '#a06aff' }), { root } = lens(own); this.root.add(root); return { own, root, closing: new Glide([root], { time: 0.4, far: 30 }) }; }); // closing: the others close up when one breaks
    this.root.traverse((o) => { o.frustumCulled = false; });
    this.beams = this.pool(6, () => this.beam());
    this.to = new THREE.Vector3();
  }
  update(boss, dt, time) {
    this.air(boss, time);
    this.root.visible = !!boss && !boss.hidden && boss.state !== 'gone';
    this.wheel = (this.wheel ?? 0) + dt * (boss?.enraged ? 1.3 : 0.45); this.glide ??= new Glide([this.joints.upper, this.joints.lower]);
    const spokes = boss?.spokes ?? [];
    this.beams.forEach((b, i) => {
      const s = spokes[i];
      if (s) { const y = s.high > 0.5 ? 1.6 : 0.6; this.aim(b, { x: 0, y, z: 0 }, { x: Math.sin(s.angle), y: 0, z: Math.cos(s.angle) }, s.length ?? 60, 0.42, s.live, time); }
      else if (i === 5 && boss?.gaze) { const l = boss.facing; this.aim(b, { x: boss.x + l.x * R, y: boss.y + l.y * R, z: boss.z + l.z * R }, l, Math.max(0.1, (boss.gaze.length ?? 0) - R), GAZE.width, boss.gaze.live, time); }
      else b.visible = false;
    });
    if (!this.root.visible) { this.glide.reset(); return; }
    this.glide.restore();
    const { joints: j } = this, l = boss.facing, wild = boss.state === 'blind' || boss.state === 'dying';
    this.eye.position.set(boss.x, boss.y, boss.z);
    this.eye.lookAt(boss.x + l.x, boss.y + l.y, boss.z + l.z);
    const blink = boss.lid * (Math.sin(time * 0.9) > 0.985 && !boss.gaze ? 0.3 : 1), wide = blink * (boss.gaze ? 1.15 : 1);
    bend(j.upper, -wide * 0.92 - 0.02, 0, 0); bend(j.lower, wide * 0.78 + 0.02, 0, 0); this.glide.update(dt);
    j.pupil.scale.set(wild ? 2.4 : boss.gaze ? 0.45 : boss.enraged ? 0.6 : 1, wild ? 1.05 : 1, 1);
    j.iris.rotation.z = Math.sin(time * 0.7) * 0.15;
    for (let n = 0; n < 3; n++) bend(j['tail' + n], 0.22 + Math.sin(time * 1.7 - n) * 0.2, Math.sin(time * 1.2 - n * 0.9) * 0.28, 0);
    this.halo.position.copy(this.eye.position).addScaledVector(this.to.set(l.x, l.y, l.z), -2.6); this.halo.quaternion.copy(this.eye.quaternion); this.halo.rotateZ(this.wheel); this.halo.scale.setScalar(0.35 + 0.65 * Math.min(1.4, boss.spread));
    this.metal.userData.flash.value = Math.min(0.4, boss.flash * 4);
    this.metal.userData.pulse.value = 1 + Math.sin(time * 3) * 0.12 + (boss.gaze ? 0.8 : 0) + (boss.enraged ? 0.4 + 0.4 * Math.sin(time * 13) : 0);
    boss.lenses.forEach((n, i) => {
      const { own, root, closing } = this.lenses[i];
      root.visible = n.health > 0 && boss.spread > 0.05;
      if (!root.visible) { closing.reset(); return; }
      closing.restore(); root.position.set(n.x, n.y, n.z); root.lookAt(n.x * 2 - boss.x + l.x * 9, n.y * 2 - boss.y + l.y * 9, n.z * 2 - boss.z + l.z * 9); root.rotateZ(time + i); closing.update(dt);
      own.userData.flash.value = n.flash * 6;
    });
  }
}
