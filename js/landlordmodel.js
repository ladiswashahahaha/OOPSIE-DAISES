// What the Landlord looks like: a crooked town house in a top hat, with a furnace in its belly, on four iron legs.
// Built with sculpt.js, in the units of landlord.js. Looks only: what can be shot and what hurts is there.
import * as THREE from 'three';
import { BALL, EYE, HIP, VENT } from './landlord.js';
import { curve } from './bossmodel.js';
import { Glide } from './glide.js';
import { BossView } from './bossview.js';
import { Sculpt, SECTION, skin } from './sculpt.js';

const BRICK = '#7d4a4c', IRON = '#6f6880', DARK = '#3a3344', SLATE = '#4a5468', BRASS = '#d09a34', TOOTH = '#d8cbb0', LAMP = '#ffc24a', FLESH = '#8e1622', WEAK = '#7dff3a';
const DENSITY = 9, LONG = 10;
const brick = { tint: BRICK, cell: 'scorched' }, iron = { tint: IRON, cell: 'armour' }, dark = { tint: DARK, cell: 'armour' }, slate = { tint: SLATE, cell: 'ribbed' }, brass = { tint: BRASS, cell: 'armour' };
const hose = { tint: DARK, cell: 'ribbed', section: SECTION.round }, fang = { tint: TOOTH, cell: 'bone', shade: [0.7, 1.1] }, lamp = { tint: LAMP, cell: 'plain', glow: 1.25 };
const CIRCLE = Array.from({ length: 12 }, (_, i) => [Math.sin((i / 12) * Math.PI * 2), Math.cos((i / 12) * Math.PI * 2)]);

function sculptHouse() {
  const s = new Sculpt(DENSITY);
  s.joint('house', null, [0, 0, 0]);
  // The belly: a boiler slung between the hips.
  s.loft([[-2.6, 4, 4], [-1.8, 7, 6.4], [0, 10.4, 9], [1.2, 11.4, 10]], dark);
  s.loft([[-2.72, 3.2, 3.2], [-2.5, 3.6, 3.6]], { tint: '#ff7a24', cell: 'scorched', glow: 1.4 });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; s.limb([Math.sin(a) * 5.4, 0.6, Math.cos(a) * 4.8], [Math.sin(a) * 2, -3, Math.cos(a) * 2], [[0, 0.7, 0.9], [0.6, 0.6, 0.8], [1, 0.15, 0.2]], fang); }
  // Ground floor, then an upper floor that leans out over it, then the roof.
  s.loft([[1, 11, 9.8], [2, 12.6, 11.2], [6.6, 11.6, 10.4], [7.4, 11.8, 10.6]], { ...brick, shade: [0.65, 1] });
  s.loft([[7.2, 13.6, 12.4], [8, 13.8, 12.6], [12.4, 12.6, 11.4], [12.9, 13, 11.8]], { ...brick, shade: [0.8, 1.05] });
  s.loft([[6.9, 13.9, 12.7], [7.5, 14.3, 13.1]], brass);
  s.loft([[12.6, 15.4, 14.2], [13.3, 15.2, 14], [16, 9.4, 8.6], [17.4, 7.4, 6.8]], { ...slate, shade: [0.85, 1.1] });
  // The hat.
  s.loft([[17, 11, 10.4], [17.35, 11.6, 11], [17.8, 11, 10.4]], dark);
  s.loft([[17.6, 6.6, 6.2], [20, 6, 5.6], [23.4, 6.9, 6.5], [23.8, 6.5, 6.1]], { ...dark, cell: 'scorched', shade: [0.8, 1.2] });
  s.loft([[18, 6.9, 6.5], [19.3, 6.6, 6.2]], { tint: FLESH, cell: 'cloth' });
  s.loft([[23.75, 4.9, 4.5], [23.95, 4.8, 4.4]], { tint: '#ff7a24', cell: 'scorched', glow: 1.2 });
  s.box([1.5, 1.7, 0.5], { ...brass, at: [1.4, 18.7, 3.25], turn: [0, 0, 0.15] });
  s.both((side) => {
    // Corner posts of iron, bolted on when the walls began to give.
    for (const z of [5, -5]) { s.limb([5.6, 1.4, z], [6.3, 12.6, z * 1.06], [[0, 1.5, 1.5], [0.5, 1.1, 1.1], [1, 1.5, 1.5]], iron); s.limb([6.6, 12.8, z * 1.1], [8.4, 16.8, z * 1.5], [[0, 1.3, 1.3], [0.5, 0.8, 0.8], [1, 0.08, 0.08]], fang); }
    // Dormers: two raised eyebrows with a light in each.
    s.limb([4.6, 13, 5], [4.4, 14.6, 5], [[0, 3.4, 4.4], [0.7, 3.2, 4], [1, 0.4, 3.2]], { ...slate, section: SECTION.square });
    s.slab([[-0.9, -0.7], [0.9, -0.7], [0.7, 0.7], [-0.5, 0.45]], 0.25, { ...lamp, at: [4.5, 13.7, 7.15], bevel: 0.02 });
    s.limb([4.4, 14.4, 6.6], [5.6, 18, 7.6], [[0, 0.7, 0.9], [1, 0.08, 0.08]], fang);
    // Windows at the sides and next to the door, some of them boarded up.
    for (const [z, y, on] of [[-3, 10, 1], [0, 10.2, 1], [3, 10, 0], [-2.4, 4.4, 0], [2.2, 4.4, 1]]) {
      s.slab([[-1.1, -1.4], [1.1, -1.4], [1.1, 1.5], [-1.1, 1.5]], 0.3, { ...dark, at: [y > 7 ? 6.65 : 6.05, y, z], turn: [0, Math.PI / 2, 0] });
      if (on) s.slab([[-0.75, -1.05], [0.75, -1.05], [0.75, 1.15], [-0.75, 1.15]], 0.3, { ...lamp, at: [y > 7 ? 6.8 : 6.2, y, z], turn: [0, Math.PI / 2, 0], bevel: 0.02 });
      else for (const t of [0.5, -0.4]) s.box([0.35, 0.5, 2.8], { tint: '#8a6a48', cell: 'bone', at: [y > 7 ? 6.9 : 6.3, y + t, z], turn: [t * 0.8, 0, 0] });
    }
    s.slab([[-0.7, -0.9], [0.7, -0.9], [0.55, 0.9], [-0.7, 1.1]], 0.3, { ...lamp, at: [5, 10.2, 6.25], bevel: 0.02 });
    s.slab([[-0.6, -1], [0.6, -1], [0.6, 1.1], [-0.6, 1.1]], 0.3, { ...lamp, at: [4.6, 4.6, 5.55], bevel: 0.02 });
    // Gutters and pipes that pump more than rain.
    curve(s, [[6.9, 12.4, 5.8, 0.7], [7.4, 9, 5.9, 0.75], [6.3, 5.4, 5.6, 0.7], [5.4, 0.4, 4.9, 0.8]], hose);
    curve(s, [[3.4, 1.4, -5.4, 1.3], [5, 5, -6.6, 1.2], [3.6, 11, -6.8, 1.2], [4.6, 15, -5.6, 1.6], [4.9, 19 - side, -5.6, 1.5]], hose);
    curve(s, [[2.2, 0.2, 4.6, 1.1], [3.8, -1.2, 4.2, 1.3], [5.4, 1, 3.2, 1.4]], { tint: FLESH, cell: 'sinew' });
    // Railings on the balcony, like a row of lower teeth under the eye.
    for (let i = 0; i < 3; i++) s.limb([3.2 + i * 1.2, 7.4, 6.5], [3.3 + i * 1.3, 9 - i * 0.2, 7], [[0, 0.4, 0.4], [1, 0.06, 0.06]], fang);
    s.limb([1, 12, 6.2], [6.4, 13.4, 5.6], [[0, 1.5, 1.7], [0.6, 1.3, 1.5], [1, 0.6, 0.8]], iron); // half of a frown
  });
  // The big round window it looks out of.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, b = a + Math.PI / 6;
    s.limb([Math.sin(a) * 2.75, EYE.y + Math.cos(a) * 2.75, 6.5], [Math.sin(b) * 2.75, EYE.y + Math.cos(b) * 2.75, 6.5], [[-0.06, 0.8, 1.5], [1.06, 0.8, 1.5]], i % 3 ? brass : iron);
  }
  s.limb([0, EYE.y, 5.6], [0, EYE.y, 6.35], [[0, 5, 5], [1, 5, 5]], { tint: '#160d12', cell: 'plain', section: CIRCLE });
  s.joint('eye', 'house', [0, EYE.y, 6.4]);
  s.limb([0, 0, 0], [0, 0, 0.5], [[0, 4.2, 4.2], [0.6, 4, 4], [1, 2.6, 2.6]], { tint: LAMP, cell: 'scorched', glow: 1.5, section: CIRCLE });
  s.joint('pupil', 'eye', [0, 0, 0.45]);
  s.limb([0, 0, 0], [0, 0, 0.3], [[0, 1.5, 1.9], [1, 0.9, 1.4]], { tint: '#1a0a08', cell: 'plain', section: CIRCLE });
  for (const t of [0, Math.PI / 2]) s.box([0.22, 4.4, 0.2], { ...dark, at: [0, 0, 0.3], turn: [0, 0, t] }); // the cross of the window frame turns with the pupil
  // The front door: a throat with a portcullis above and a drawbridge for a jaw.
  s.joint('throat', 'house', [0, 3.6, 5]);
  s.box([5, 4, 1], { tint: '#ff7a24', cell: 'scorched', glow: 1.1 });
  for (const x of [-2.9, 2.9]) s.box([0.9, 4.8, 1.8], { ...iron, at: [x, 0, 0.5] });
  s.box([6.8, 1, 2], { ...brass, at: [0, 2.4, 0.6] });
  for (let i = 0; i < 7; i++) s.limb([-2.1 + i * 0.7, 2.1, 0.9], [-2.1 + i * 0.7, 0.4 - (i % 2) * 0.7, 1.1], [[0, 0.5, 0.45], [0.6, 0.4, 0.36], [1, 0.06, 0.06]], fang);
  s.joint('jaw', 'house', [0, 1.7, 5.7]);
  s.slab([[-2.6, 0], [2.6, 0], [2.4, 3.6], [-2.4, 3.6]], 0.6, { tint: '#6a4630', cell: 'ribbed', at: [0, 0, 0.1] });
  for (const y of [0.7, 2.8]) s.box([5.3, 0.45, 0.4], { ...iron, at: [0, y, 0.45] });
  s.box([0.5, 0.5, 0.5], { ...brass, at: [1.5, 1.8, 0.7] });
  for (let i = 0; i < 6; i++) s.limb([-2 + i * 0.8, 3.5, 0.1], [-2 + i * 0.8, 4.7 + (i % 2) * 0.5, -0.2], [[0, 0.5, 0.45], [1, 0.06, 0.06]], fang);
  return s.finish();
}
/** Half a leg along +z, LONG units long, starting at 0. */
function sculptLeg(lower) {
  const s = new Sculpt(DENSITY), z = (k) => LONG * k;
  s.joint('leg', null, [0, 0, 0]);
  const w = lower ? 1.5 : 2.1;
  s.limb([0, 0, 0], [0, 0, z(1)], [[0, w * 0.7, w * 0.7], [0.5, w * 0.9, w * 0.9], [1, w * 0.6, w * 0.6]], { tint: FLESH, cell: 'sinew', section: SECTION.round });
  s.both(() => s.limb([w * 0.5, 0, z(0.04)], [w * 0.42, 0, z(0.94)], [[0, 0.7, 0.7], [0.5, 0.7, 0.7], [0.51, 0.4, 0.4], [1, 0.4, 0.4]], { ...iron, section: SECTION.round }));
  if (lower) {
    s.limb([0, 0.3, z(0.12)], [0, 0.35, z(0.98)], [[0, 1.5, 1.4], [0.25, 2.5, 2.2], [0.8, 1.7, 1.5], [1, 2.2, 2]], { ...dark, section: SECTION.keel, shade: [1.1, 0.8] });
    for (let i = 0; i < 3; i++) s.limb([0, 1, z(0.25 + i * 0.2)], [0, 2.7 - i * 0.4, z(0.18 + i * 0.2)], [[0, 0.7, 1.3], [1, 0.06, 0.06]], fang);
  } else {
    s.limb([0, 0.2, z(-0.02)], [0, 0.4, z(0.8)], [[0, 3.4, 3], [0.3, 3.2, 3], [1, 1.9, 1.8]], brick);
    s.limb([0, 0.3, z(0.76)], [0, 0.4, z(0.86)], [[0, 2.3, 2.2], [1, 2.3, 2.2]], brass);
  }
  return s.finish();
}
function sculptJoints() {
  const s = new Sculpt(DENSITY);
  s.joint('knee', null, [0, 0, 0]);
  s.both(() => { s.limb([0.7, 0, 0], [1.7, 0, 0], [[0, 2.6, 2.6], [0.6, 2.9, 2.9], [1, 1.8, 1.8]], { ...iron, section: CIRCLE }); s.limb([1.6, 0, 0], [2.7, 0.3, 0], [[0, 1, 1], [1, 0.08, 0.08]], fang); });
  s.limb([-0.8, 0, 0], [0.8, 0, 0], [[0, 2.7, 2.7], [1, 2.7, 2.7]], { tint: FLESH, cell: 'sinew', section: CIRCLE });
  s.joint('core', null, [0, 0, 0]);
  s.limb([-0.45, 0, 0], [0.45, 0, 0], [[0, 3.1, 3.1], [1, 3.1, 3.1]], { tint: WEAK, cell: 'scorched', glow: 1.3, section: CIRCLE });
  s.joint('foot', null, [0, 0, 0]);
  s.loft([[3, 1.8, 1.8], [2, 3, 3], [0.9, 3.8, 3.8], [0, 4.2, 4.2]], { ...dark, section: SECTION.slabbed });
  s.loft([[1.9, 3.3, 3.3], [1.4, 3.6, 3.6]], brass);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; s.limb([Math.sin(a) * 1.4, 1, Math.cos(a) * 1.4], [Math.sin(a) * 3.5, 0.05, Math.cos(a) * 3.5], [[0, 1.4, 1.5], [0.6, 1, 0.9], [1, 0.1, 0.1]], fang); }
  return s.finish();
}
function sculptBall() {
  const s = new Sculpt(DENSITY);
  s.joint('ball', null, [0, 0, 0]);
  const rings = Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI, r = Math.max(0.15, Math.sin(a)) * BALL * 1.9; return [-Math.cos(a) * BALL * 0.95, r, r]; });
  s.loft(rings, { ...dark, cell: 'scorched', section: CIRCLE });
  for (let i = 0; i < 14; i++) { const y = 1 - ((i + 0.5) / 14) * 2, r = Math.sqrt(1 - y * y), a = i * 2.4, d = [Math.cos(a) * r, y, Math.sin(a) * r]; s.limb(d.map((v) => v * BALL * 0.8), d.map((v) => v * BALL * 1.35), [[0, 0.9, 0.9], [1, 0.06, 0.06]], fang); }
  return s.finish();
}
/** What the last tenants left behind. */
function sculptChair() {
  const s = new Sculpt(DENSITY);
  s.joint('chair', null, [0, 0, 0]);
  s.box([1.7, 0.5, 1.6], { tint: FLESH, cell: 'cloth' }); s.box([1.7, 1.8, 0.45], { tint: FLESH, cell: 'cloth', at: [0, 1, -0.65] });
  s.both(() => { s.box([0.4, 0.9, 1.6], { tint: '#6a4630', cell: 'ribbed', at: [0.95, 0.35, 0] }); for (const z of [-0.6, 0.6]) s.box([0.25, 0.9, 0.25], { tint: '#6a4630', cell: 'bone', at: [0.7, -0.6, z] }); });
  return s.finish();
}

export class LandlordView extends BossView {
  constructor(scene) {
    const thrown = skin({ rim: '#ffb648' }), chair = sculptChair();
    super(scene, { ring: '#ffb13d', bolt: '#c8501e', core: '#fff2c0' }, () => chair(thrown).root);
    this.metal = skin({ rim: '#b8803a' });
    const house = sculptHouse()(this.metal), upper = sculptLeg(false), lower = sculptLeg(true), joints = sculptJoints();
    this.joints = house.joints; this.house = house.root; this.root.add(this.house);
    this.legs = [0, 1, 2, 3].map(() => {
      const own = skin({ rim: '#b8803a' }), j = joints(own).joints, leg = { own, upper: upper(own).root, lower: lower(own).root, knee: j.knee, core: j.core, foot: j.foot };
      this.root.add(leg.upper, leg.lower, leg.knee, leg.core, leg.foot);
      return leg;
    });
    this.ball = sculptBall()(this.metal).root; this.root.add(this.ball);
    const link = new THREE.TorusGeometry(0.42, 0.14, 4, 6), chainMat = new THREE.MeshLambertMaterial({ color: '#6f6880', flatShading: true });
    this.chain = Array.from({ length: 26 }, () => { const o = new THREE.Mesh(link, chainMat); this.root.add(o); return o; });
    this.root.traverse((o) => { o.frustumCulled = false; });
    [this.fire] = this.pool(1, () => { const g = new THREE.Group(), tube = new THREE.CylinderGeometry(0.55, 1, 1, 14, 1, true).translate(0, 0.5, 0); for (const [c, o] of [['#ffd23f', 0.75], ['#ff5a1a', 0.45]]) g.add(new THREE.Mesh(tube, this.flat(c, o))); return g; });
    this.v = new THREE.Vector3(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3();
  }
  stretch(part, from, to) { part.position.copy(from); part.lookAt(to); part.scale.set(1, 1, from.distanceTo(to) / LONG); }
  update(boss, dt, time) {
    this.air(boss, time);
    this.root.visible = !!boss && boss.state !== 'gone';
    const v = boss?.vent;
    this.fire.visible = !!v?.live;
    if (this.fire.visible) {
      const tall = Math.max(3, boss.h - v.y);
      this.fire.position.set(v.x, v.y, v.z);
      this.fire.children.forEach((o, i) => { const w = VENT.radius * (i ? 0.95 : 0.62) * (1 + Math.sin(time * 37 + i * 2) * 0.06); o.scale.set(w, tall, w); o.rotation.y = time * (i ? 5 : -8); });
    }
    this.steps ??= this.legs.map(() => { const at = [new THREE.Object3D(), new THREE.Object3D()]; return { at, glide: new Glide(at, { time: 0.25, far: 30 }) }; }); // where each knee and foot is drawn
    if (!this.root.visible) { for (const s of this.steps) s.glide.reset(); for (const l of this.legs) l.rolls?.reset(); return; }
    const { joints: j } = this, sway = ['intro', 'gone'].includes(boss.state) && boss.clock < 2.4 ? 0 : 1;
    this.house.position.set(boss.x, boss.h + Math.sin(time * 1.6) * 0.2 * sway, boss.z);
    this.house.rotation.set(boss.lean, boss.yaw, Math.sin(time * 1.1) * 0.025 * sway, 'YXZ');
    j.jaw.rotation.x = boss.mouth * 1.35;
    j.pupil.position.set(Math.sin(time * 0.9) * 0.35, Math.sin(time * 0.6) * 0.25 - 0.3, 0.45); j.pupil.scale.setScalar(boss.enraged ? 0.55 : 1);
    j.eye.scale.set(1, Math.max(0.05, boss.lit), 1);
    this.metal.userData.flash.value = Math.min(0.4, boss.flash * 4);
    const pulse = 1 + Math.sin(time * 2.4) * 0.12 + (boss.enraged ? 0.5 + 0.5 * Math.sin(time * 12) : 0);
    this.metal.userData.pulse.value = boss.lit * pulse;
    boss.feet.forEach((f, i) => {
      const leg = this.legs[i], k = boss.knee(f), { at, glide } = this.steps[i], hip = this.a.set(k.hip.x, k.hip.y - 1, k.hip.z);
      glide.restore(); at[0].position.set(k.x, k.y, k.z); at[1].position.set(f.x, f.y, f.z); glide.update(dt);
      const knee = this.b.copy(at[0].position), foot = this.v.copy(at[1].position); foot.y += 2.2;
      leg.rolls ??= new Glide([leg.upper, leg.lower], { time: 0.4, move: false }); leg.rolls.restore();
      this.stretch(leg.upper, hip, knee); this.stretch(leg.lower, knee, foot); leg.rolls.update(dt); // an upright leg turns over instead of flipping
      leg.knee.position.copy(knee); leg.knee.quaternion.copy(leg.lower.quaternion);
      leg.core.position.copy(knee); leg.core.quaternion.copy(leg.lower.quaternion); leg.core.visible = f.health > 0 && !boss.braced; leg.core.scale.setScalar(1 + Math.sin(time * 5 + i) * 0.05);
      leg.foot.position.copy(at[1].position); leg.foot.rotation.y = Math.atan2(foot.x - boss.x, foot.z - boss.z);
      leg.own.userData.flash.value = Math.max(Math.min(0.3, boss.flash * 3), f.flash * 5); leg.own.userData.pulse.value = boss.lit * pulse;
    });
    const b = boss.ball;
    this.ball.visible = !!b;
    if (b) { this.ball.position.set(b.x, b.y, b.z); this.ball.rotation.set(0, b.angle, time * 2); }
    const from = this.a.set(boss.x, boss.h - 2, boss.z), long = b ? from.distanceTo(this.b.set(b.x, b.y, b.z)) : 0, apart = Math.max(1.1, long / this.chain.length);
    // Counted from the ball, so links come out of the house one by one and never shuffle along.
    this.chain.forEach((o, i) => { const k = 1 - ((i + 0.5) * apart) / long; o.visible = !!b && k > 0; if (!o.visible) return; o.position.lerpVectors(from, this.b, k); o.position.y -= Math.sin(k * Math.PI) * long * 0.06; o.lookAt(this.b); o.rotateY(Math.PI / 2); o.rotateX((i % 2) * Math.PI / 2); o.scale.setScalar(Math.max(1, apart / 0.95)); });
  }
}
