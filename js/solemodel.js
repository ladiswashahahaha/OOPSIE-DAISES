// What the Toelicker's soul looks like: a ghost of a foot, standing on its heel, with the Toelicker's own face on its
// sole and its toes for hair. Built with sculpt.js, in the units of sole.js. Looks only: what can be shot and what
// hurts is there.
import * as THREE from 'three';
import { Glide } from './glide.js';
import { EYES } from './sole.js';
import { BossView } from './bossview.js';
import { Sculpt, SECTION, bend, skin } from './sculpt.js';

const TAU = Math.PI * 2;
export const GHOST = '#eafbd8';
const DEEP = '#a9d4a0', NAIL = '#f4ffe0', LIGHT = '#e4ff9a', BROW = '#5f8a4a', DARK = '#0d1a10';
const ROUND = Array.from({ length: 12 }, (_, i) => [Math.sin((i / 12) * TAU), Math.cos((i / 12) * TAU)]);
const pale = { tint: GHOST, cell: 'plain', shade: [0.75, 1.1], glow: 0.1 }, deep = { tint: DEEP, cell: 'plain', glow: 0.1 }, light = { tint: LIGHT, cell: 'plain', glow: 0.9 }, dark = { tint: DARK, cell: 'plain' };
const orb = (s, w, h, d, how, from = -0.98, to = 0.98) => s.loft(Array.from({ length: 7 }, (_, i) => { const t = from + ((to - from) * i) / 6, r = Math.sqrt(Math.max(0.002, 1 - t * t)); return [t * h, 2 * w * r, 2 * d * r]; }), { section: ROUND, ...how });

function sculptFoot() {
  const s = new Sculpt(10);
  s.joint('foot', null, [0, 0, 0]);
  s.loft([[0, 2.2, 2.2, 0, -0.2], [0.8, 4, 3.4, 0, -0.1], [2.4, 4.2, 3.3], [4.2, 3.7, 2.8, 0.25], [6.4, 4.4, 2.7, 0.1], [8.4, 5.6, 2.7], [9.5, 5.6, 2.2], [10.1, 4.6, 1.5]], { ...pale, section: ROUND });
  // Everything past the ankle is smoke.
  s.limb([0, 1.8, -0.6], [0, 4.2, -3.6], [[0, 3.6, 3.2], [0.6, 3.2, 2.9], [1, 2.7, 2.4]], { ...pale, section: ROUND });
  for (let n = 0; n < 6; n++) { const a = (n / 6) * TAU; s.joint('wisp' + n, 'foot', [Math.sin(a) * 0.9, 4.1 + Math.cos(a) * 0.9, -3.4], [0.35, 0, 0]); s.limb([0, 0, 0.3], [Math.sin(a) * 0.4, Math.cos(a) * 0.5, -2.4 - (n % 3)], [[0, 1.5, 1.2], [0.5, 1, 0.8], [1, 0.05, 0.05]], n % 2 ? pale : deep); }
  for (let i = 0; i < 4; i++) s.limb([-1.4 + i * 0.95, 8.6, -1.1], [-0.9 + i * 0.6, 5, -1.3], [[0, 0.3, 0.3], [1, 0.12, 0.12]], deep); // tendons
  const toes = [[2.05, 1.9, 1.75], [0.62, 1.35, 1.75], [-0.55, 1.2, 1.5], [-1.55, 1.1, 1.25], [-2.45, 1, 1]];
  toes.forEach(([x, w, h], i) => {
    s.joint('toe' + i, 'foot', [x, 10 - i * i * 0.05, 0.1]);
    s.loft([[-0.5, w * 0.85, w * 0.8], [h * 0.35, w * 0.85, w * 0.8], [h * 0.75, w * 1.05, w * 0.98, 0, 0.1], [h * 1.08, w * 0.75, w * 0.7, 0, 0.1], [h * 1.2, w * 0.2, w * 0.2, 0, 0.1]], { ...pale, section: ROUND });
    s.slab([[-w * 0.3, -w * 0.3], [w * 0.3, -w * 0.3], [w * 0.34, w * 0.34], [-w * 0.34, w * 0.34]], 0.2, { tint: NAIL, cell: 'bone', at: [0, h * 0.85, -w * 0.42], turn: [0.15, Math.PI, 0] });
  });
  // The face. You know this face.
  s.joint('face', 'foot', [0, 0, 0]);
  s.limb([-1.75, 3.9, 1.1], [1.75, 3.9, 1.1], [[0, 0.5, 0.5], [0.15, 1.7, 1], [0.5, 2.2, 1.1], [0.85, 1.7, 1], [1, 0.5, 0.5]], dark);
  for (let i = 0; i < 7; i++) { const x = -1.32 + i * 0.44; s.slab([[-0.2, -0.5], [0.2, -0.5 - (i % 2) * 0.12], [0.21, 0.4], [-0.21, 0.4]], 0.24, { tint: NAIL, cell: 'bone', glow: 0.35, at: [x, 4.5 - Math.abs(x) * 0.12, 1.62 - Math.abs(x) * 0.1] }); }
  for (let i = 0; i < 6; i++) { const x = -1.1 + i * 0.44; s.slab([[-0.18, -0.35], [0.18, -0.35], [0.17, 0.3 + (i % 2) * 0.14], [-0.17, 0.3 + (i % 2) * 0.14]], 0.24, { tint: NAIL, cell: 'bone', glow: 0.35, at: [x, 3.15 + Math.abs(x) * 0.12, 1.62 - Math.abs(x) * 0.1] }); }
  s.both((side, n) => {
    s.joint('eye' + n, 'face', [side * 1.05, EYES.y - 0.1, 1.15]);
    orb(s, 0.95, 1, 0.75, light);
    s.joint('pupil' + n, 'eye' + n, [0, -0.15, 0.7]);
    s.limb([0, 0, 0], [0, 0, 0.12], [[0, 0.6, 0.7], [1, 0.45, 0.55]], { ...dark, section: ROUND });
    s.joint('lid' + n, 'eye' + n, [0, 0, 0]);
    orb(s, 1.04, 1.09, 0.85, deep, 0.02);
  });
  s.joint('brow', 'face', [0, EYES.y + 0.85, 1.75]);
  for (let i = 0; i < 11; i++) { const x = -2 + i * 0.4, dip = 0.6 * (1 - Math.abs(x) / 2); s.limb([x, 0.45 - dip, -0.15], [x * 1.1, -0.25 - dip, 0.45 - Math.abs(x) * 0.12], [[0, 0.55, 0.8], [0.6, 0.5, 0.65], [1, 0.1, 0.15]], { tint: BROW, cell: 'sinew', section: SECTION.edge }); }
  return s.finish();
}

export class SoleView extends BossView {
  constructor(scene) {
    super(scene, { ring: '#c8ff8a', bolt: '#6fae3a', core: '#f8ffe0' });
    const mould = sculptFoot(), make = () => { const paint = skin({ rim: '#e0ff9a' }), { root, joints } = mould(paint); this.root.add(root); return { paint, root, joints }; };
    this.feet = [make(), make()];
    this.feet[1].joints.face.visible = false; // the other one has nothing to say
    this.root.traverse((o) => { o.frustumCulled = false; });
  }
  pose({ root, joints: j, paint }, f, boss, time, mirror) {
    const { squash = 0 } = f, late = time + (mirror ? 1.3 : 0);
    root.position.set(f.x, f.y + 1.5 * f.tilt, f.z); root.rotation.set((f.tilt * Math.PI) / 2, f.yaw, Math.sin(late * 2.2) * 0.04, 'YXZ');
    root.scale.set((1 - squash * 0.6) * (mirror ? -1 : 1), 1 + squash, 1 - squash * 0.6);
    for (let i = 0; i < 5; i++) bend(j['toe' + i], (boss.toes ? 0.5 + Math.sin(late * 13 - i * 1.1) * 0.45 : 0.12 + Math.sin(late * 2.5 - i * 0.7) * 0.14), 0, 0);
    for (let n = 0; n < 6; n++) bend(j['wisp' + n], Math.sin(late * 3 + n * 1.4) * 0.3, Math.sin(late * 2.2 + n) * 0.3, 0);
    paint.userData.solid.value = 0.9 * (mirror ? boss.other.on * 0.8 : boss.fade); paint.userData.flash.value = Math.min(0.3, boss.flash * 3);
    paint.userData.pulse.value = 1 + (boss.blow && !mirror ? 1.6 : 0) + Math.sin(time * 4) * 0.12; // it lights up when you can punch it
  }
  update(boss, dt, time) {
    this.air(boss, time);
    this.root.visible = !!boss && boss.state !== 'gone';
    this.glides ??= this.feet.map((f) => new Glide(Object.values(f.joints), { time: 0.16 }));
    if (!this.root.visible) { for (const g of this.glides) g.reset(); for (const f of this.feet) f.slide?.reset(); return; }
    for (const g of this.glides) g.restore();
    for (const f of this.feet) (f.slide ??= new Glide([f.root], { time: 0.3, far: 40 })).restore(); // a kick out of the ring slides back in
    const [a, b] = this.feet, { joints: j } = a;
    this.pose(a, boss, boss, time, false);
    b.root.visible = boss.other.on > 0.02; if (b.root.visible) this.pose(b, boss.other, boss, time, true);
    const daze = ['dazed', 'dying'].includes(boss.state);
    j.brow.position.y = j.brow.userData.at[1] - (boss.enraged ? 0.25 : 0) + (daze ? 0.4 : 0);
    for (const [n, side] of [['L', 1], ['R', -1]]) {
      bend(j['lid' + n], boss.lids < 0.1 || Math.sin(time * 0.9) > 0.985 ? 1.3 : daze ? -0.5 : -0.12);
      const spin = daze ? time * 9 * side : Math.sin(time * 0.8) * 0.4;
      j['pupil' + n].position.set(daze ? Math.cos(spin) * 0.3 : Math.sin(spin) * 0.2 - side * 0.08, daze ? Math.sin(spin) * 0.3 : -0.2, 0.7);
    }
    for (const g of this.glides) g.update(dt);
    for (const f of this.feet) if (f.root.visible) f.slide.update(dt); else f.slide.reset();
  }
}
