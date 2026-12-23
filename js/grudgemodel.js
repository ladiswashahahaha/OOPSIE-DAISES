// What the gardener looks like when he has had enough: himself, as big as a house, with eyes that don't blink and more
// thorns every time he counts. Looks only: what can be shot and what hurts is in grudge.js.
import * as THREE from 'three';
import { Glide } from './glide.js';
import { BALL, HOSE, RIDE, SEAT, SWING, TALL } from './grudge.js';
import { BossView } from './bossview.js';
import { GardenerFigure, buildHat, buildScooter } from './gardenermodel.js';
import { Fury, SPOUT, picture } from './fury.js';
import { drawEye } from './snap.js';
import { Sculpt, SECTION, bend, skin } from './sculpt.js';

const TAU = Math.PI * 2, THORNS = 260, EYES = 9;
const CLUB = 12;       // how big his scooter is when he swings it
const HANDLE = [0, 0.73, 0.17];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), mix = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k);

const eyeball = () => picture(48, 40, (dot) => { drawEye(16, 1, (u, v, colour) => dot(24 + u, 20 + v, colour)); for (const [u, v] of [[20, 16], [21, 16], [20, 17], [21, 17]]) dot(u, v, '#e8e6ea'); });
/** What a plant that likes nobody looks like: it comes up out of the ground in one go. */
function sculptThorn() {
  const s = new Sculpt(12), green = { cell: 'sinew', tint: '#3d7526', shade: [0.6, 1.2] }, sharp = { cell: 'bone', tint: '#e8d8a0' };
  s.joint('thorn', null, [0, 0, 0]);
  for (const [a, out, tall, w] of [[0, 0, 1, 0.34], [0.6, 0.55, 0.72, 0.24], [2.7, 0.6, 0.62, 0.24], [4.6, 0.5, 0.78, 0.24]]) {
    const x = Math.sin(a) * out, z = Math.cos(a) * out;
    s.limb([x * 0.5, -0.1, z * 0.5], [x, tall * 0.62, z], [[0, w, w], [1, w * 0.62, w * 0.62]], green); s.limb([x, tall * 0.6, z], [x * 1.25, tall, z * 1.25], [[0, w * 0.6, w * 0.6], [1, 0.01, 0.01]], sharp);
    for (let i = 0; i < 3; i++) { const b = i * 2.2 + a, y = tall * (0.18 + i * 0.17); s.limb([x * 0.7, y, z * 0.7], [x * 0.7 + Math.sin(b) * w * 1.1, y + 0.08, z * 0.7 + Math.cos(b) * w * 1.1], [[0, 0.09, 0.09], [1, 0.01, 0.01]], sharp); }
  }
  return s.finish();
}
function sculptFig() {
  const s = new Sculpt(12); s.joint('fig', null, [0, 0, 0]);
  s.loft([[-1.1, 0.5, 0.5], [-0.6, 1.7, 1.7], [0, 1.9, 1.9], [0.7, 1, 1], [1.2, 0.3, 0.3]], { cell: 'sinew', tint: '#7a3a78', section: SECTION.round }); s.limb([0, 1.1, 0], [0.2, 1.7, 0], [[0, 0.24, 0.24], [1, 0.14, 0.14]], { cell: 'sinew', tint: '#3d7526' });
  return s.finish();
}
/** Taller than a sunflower ought to be. Its head is a joint, so it can look at somebody. */
function sculptSunflower() {
  const s = new Sculpt(16), stem = { cell: 'sinew', tint: '#4d7426' };
  s.joint('stalk', null, [0, 0, 0]);
  s.limb([0, -0.1, 0], [0.12, 0.5, 0.05], [[0, 0.16, 0.16], [1, 0.13, 0.13]], stem); s.limb([0.12, 0.49, 0.05], [0, 1, 0], [[0, 0.13, 0.13], [1, 0.1, 0.1]], stem);
  for (const [y, side] of [[0.3, 1], [0.48, -1], [0.66, 1]]) s.slab([[-0.03, 0], [0.03, 0], [0.13, 0.2], [0, 0.55], [-0.13, 0.2]], 0.02, { cell: 'cloth', tint: '#3d7526', at: [0, y, 0], turn: [0.4, side, side * -1.1] });
  s.joint('head', 'stalk', [0, 1, 0]);
  s.limb([0, 0, -0.04], [0, 0, 0.08], [[0, 0.46, 0.46], [1, 0.42, 0.42]], { cell: 'ribbed', tint: '#2a1810', section: SECTION.round });
  for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU; s.limb([Math.sin(a) * 0.18, Math.cos(a) * 0.18, 0], [Math.sin(a) * 0.5, Math.cos(a) * 0.5, 0.05 + (i % 3) * 0.03], [[0, 0.12, 0.03], [0.5, 0.15, 0.03], [1, 0.01, 0.01]], { cell: 'cloth', tint: i % 2 ? '#c98d20' : '#e0ac2a' }); }
  return s.finish();
}

export class GrudgeView extends BossView {
  constructor(scene) {
    const paint = skin({ rim: '#7a5a40' }), fig = sculptFig();
    super(scene, { ring: '#7fe05a', bolt: '#c8306a', core: '#fff0c8' }, () => fig(paint).root);
    this.scene = scene; this.him = new GardenerFigure(); this.fury = new Fury(); this.root.add(this.him.root, this.fury.root);
    this.scooter = buildScooter(); this.club = new THREE.Group(); this.root.add(this.club); this.club.add(this.scooter.root); this.scooter.root.traverse((o) => { o.frustumCulled = false; });
    this.root.traverse((o) => { o.frustumCulled = false; });
    const hat = buildHat(); this.hats = this.pool(4, () => { const { root } = hat(paint); root.scale.setScalar(6); return root; });
    // Thorns, and the ground telling you where they will be. As one mesh each, because there can be a whole field of them.
    const thorn = sculptThorn()(paint).root, piece = []; thorn.traverse((o) => { if (o.isMesh) piece.push(o); });
    const many = (g, m) => { const o = new THREE.InstancedMesh(g, m, THORNS); o.count = 0; o.frustumCulled = false; scene.add(o); return o; };
    this.thorns = many(piece[0].geometry, piece[0].material);
    this.spots = many(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff2a10', transparent: true, opacity: 0.4, depthWrite: false }));
    this.rims = many(new THREE.RingGeometry(0.93, 1, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd23f' }));
    // Water out of the can, paddle ball, and where the scooter is going.
    [this.water] = this.pool(1, () => { const b = this.beam(); b.children[0].material = this.flat('#e8fbff'); b.children[1].material = this.flat('#2f8fd0', 0.45); for (const o of b.children) o.material.side = THREE.FrontSide; return b; });
    [this.ball] = this.pool(1, () => { const g = new THREE.Group(), round = new THREE.IcosahedronGeometry(1, 1); g.add(new THREE.Mesh(round, this.flat('#ffb648')), new THREE.Mesh(round, new THREE.MeshBasicMaterial({ color: '#d0303a', side: THREE.BackSide, fog: false }))); g.children[1].scale.setScalar(1.22); for (const o of g.children) o.frustumCulled = false; return g; });
    this.paddle = new THREE.Group(); { const s = new Sculpt(40); s.joint('paddle', null, [0, 0, 0]); s.limb([0, 0, 0], [0, 0.16, 0], [[0, 0.03, 0.03], [1, 0.035, 0.03]], { cell: 'ribbed', tint: '#17131d' }); s.limb([0, 0.3, -0.012], [0, 0.3, 0.012], [[0, 0.3, 0.3], [1, 0.3, 0.3]], { cell: 'plain', tint: '#d0303a', section: SECTION.round }); this.paddle.add(s.finish()(paint).root); } this.fury.joints.handL.add(this.paddle); this.paddle.position.set(0, -0.6, 0.25); this.paddle.rotation.set(Math.PI, 0, 0); this.paddle.scale.setScalar(8);
    const strip = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5); this.laneMats = [this.flat('#ff2a10', 0.3), this.flat('#ffd23f', 0.6)];
    [this.lane] = this.pool(1, () => new THREE.Mesh(strip, this.laneMats[0]));
    // The others in the dark. There is nobody behind those eyes.
    const seen = eyeball(), night = new THREE.MeshBasicMaterial({ color: '#020203', fog: false }), eye = new THREE.PlaneGeometry(1.2, 1), hood = new THREE.IcosahedronGeometry(1, 1).scale(1.5, 1.7, 1);
    this.eyes = this.pool(EYES, () => { const g = new THREE.Group(), add = (geo, m, x, y, z, k) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.setScalar(k); o.frustumCulled = false; g.add(o); }; add(hood, night, 0, 1.5, -0.7, 1); for (const s of [1, -1]) { add(eye, seen, s * 0.58, 1.75, 0.35, 0.95); } return g; });
    this.v = new THREE.Vector3(); this.flowers = null;
  }
  /** His sunflowers. They have always turned towards the light. Now they turn towards him. */
  scenery(map, boss, time) {
    const here = map.boss === 'gardener';
    if (here && !this.flowers) {
      const grow = sculptSunflower(), paint = skin({ rim: '#5a4a30' }); this.beds = new THREE.Group(); this.scene.add(this.beds);
      this.flowers = map.plants.map((p) => { const f = grow(paint); f.root.position.set(p.x, p.y, p.z); f.root.scale.set(2, p.tall, 2); f.joints.head.scale.set(1, 2 / p.tall, 1); this.beds.add(f.root); return f; });
      const s = new Sculpt(14); s.joint('shade', null, [0, 0, 0]); s.limb([0, -0.2, 0], [0.3, 4, 0], [[0, 0.12, 0.12], [1, 0.1, 0.1]], { cell: 'plain', tint: '#e8e0d0' }); // a corner that is meant to be a beach
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, b = a + TAU / 16; s.limb([0.3, 4.05, 0], [0.3 + Math.sin(b) * 2.3, 3.2, Math.cos(b) * 2.3], [[0, 0.1, 0.06], [1, 1.75, 0.06]], { cell: 'cloth', tint: i % 2 ? '#f4efe4' : '#2f8fd0' }); }
      const { root } = s.finish()(paint); root.position.set(SEAT.x + 2.7, 0, SEAT.z + 3.4); this.beds.add(root);
    }
    if (!this.flowers) return;
    this.beds.visible = here;
    if (!here) return;
    const low = boss?.evening > 0, x = boss && !low ? boss.x : 62, z = boss && !low ? boss.z : -72;
    this.flowers.forEach(({ root, joints: j }, i) => { const p = root.position, a = Math.atan2(x - p.x, z - p.z); root.rotation.z = Math.sin(time * 0.8 + i) * 0.03; bend(j.head, 0.15 + Math.sin(time * 1.1 + i * 2) * 0.05, a, 0); });
  }
  ground(boss, time) {
    const strikes = boss?.strikes ?? [], n = Math.min(THORNS, strikes.length); let up = 0, told = 0;
    for (const o of this.strikes) o.visible = false;
    for (let i = 0; i < n; i++) {
      const s = strikes[i], late = s.t - s.time, turn = this.e.set(0, i * 1.7 + s.x, 0);
      if (late < 0) { const k = clamp(s.t / s.time, 0.05, 1); this.q.identity(); this.p.set(s.x, s.y + 0.09, s.z); this.rims.setMatrixAt(told, this.m.compose(this.p, this.q, this.s.set(s.radius, 1, s.radius))); this.p.y -= 0.02; this.spots.setMatrixAt(told++, this.m.compose(this.p, this.q, this.s.set(s.radius * k, 1, s.radius * k))); }
      if (late < -0.04) continue;
      const tall = late < 0.05 ? (late + 0.04) / 0.09 : 1 - clamp((late - 0.12) / 0.18, 0, 1);
      this.q.setFromEuler(turn); this.p.set(s.x, s.y - 0.1, s.z); this.thorns.setMatrixAt(up++, this.m.compose(this.p, this.q, this.s.set(s.radius * 0.8, Math.max(0.01, tall) * (2.6 + s.radius * 0.5), s.radius * 0.8)));
    }
    this.thorns.count = up; this.spots.count = this.rims.count = told;
    for (const m of [this.thorns, this.spots, this.rims]) m.instanceMatrix.needsUpdate = true;
  }
  update(boss, dt, time) {
    this.air(boss, time); this.ground(boss, time);
    const shown = !!boss && boss.state !== 'gone';
    this.root.visible = shown && !boss.hidden;
    this.hats.forEach((o, i) => { const h = shown && boss.hats[i]; o.visible = !!h; if (h) { o.position.set(h.x, h.y, h.z); o.rotation.set(0.15, time * 22, 0.1); } });
    const { ball: b = {}, lane: l = {} } = boss ?? {}; this.ball.visible = shown && b.on > 0.5; if (this.ball.visible) { this.ball.position.set(b.x, b.y, b.z); this.ball.scale.setScalar(BALL.r * (1 + Math.sin(time * 30) * 0.08)); this.ball.rotation.set(time * 9, time * 7, 0); }
    this.lane.visible = shown && (l.on === 1 || l.on === 2);
    if (this.lane.visible) { this.lane.material = this.laneMats[l.on - 1]; this.lane.position.set(l.x, 0.12, l.z); this.lane.rotation.y = Math.atan2(l.dx, l.dz); this.lane.scale.set(RIDE.r * 1.7, 1, Math.max(0.1, l.far)); }
    this.eyes.forEach((o, i) => { const e = shown && boss.looks[i], on = !!e && e.on >= 0.9 && e.on < 2.9; o.visible = on; if (on) { o.position.set(e.x, e.y, e.z); o.rotation.y = Math.atan2(e.dx, e.dz); o.scale.setScalar(e.on > 1.2 ? 1.75 : 1.35); } });
    this.water.visible = false;
    this.ridden ??= new Glide([this.scooter.root], { time: 0.2, grow: true, far: 30 }); // from his back into his hands
    this.steps ??= new Glide([this.fury.root, this.club], { time: 0.2, far: 5 }); // onto the scooter and off it
    if (!this.root.visible) { this.ridden.reset(); this.steps.reset(); this.fury.fresh = true; return; }
    this.ridden.restore(); this.steps.restore();
    // Two of him: the one you know, and the one you asked for. They change places while they are the same size.
    const { him, fury } = this, { state, clock, size } = boss, mad = boss.eyes > 0.5, scale = TALL * size, riding = state === 'ride' && l.on > 0, t = clock - boss.sent * SWING.every, swinging = state === 'swing'; him.root.visible = !mad; fury.root.visible = mad;
    if (!mad) {
      him.root.position.set(boss.x, boss.y, boss.z); him.root.rotation.set(boss.lean ?? 0, boss.yaw, 0, 'YXZ'); him.root.scale.setScalar(scale); this.club.visible = false; fury.fresh = true;
      him.pose(time, { pour: state === 'intro' && clock < 1.7 ? 1 : 0, sit: boss.sits ? 1 : 0, give: !boss.alive && boss.sits ? 1 : 0, talk: boss.saying ? 1 : 0 }); return;
    }
    fury.root.position.set(boss.x, boss.y + (riding ? 0.13 * 0.9 * scale : 0), boss.z); fury.root.rotation.set(boss.lean ?? 0, boss.yaw, 0, 'YXZ'); fury.root.scale.setScalar(size);
    fury.walking = ['stalk', 'hose', 'hat', 'bloom', 'weeds', 'figs', 'paddle'].includes(state) || (swinging && t < SWING.back);
    // The scooter: under him, in his hands, or on his back.
    const { club } = this, { root } = this.scooter; club.visible = true; club.position.copy(fury.root.position);
    if (riding) { club.position.y = boss.y; club.rotation.set(0, boss.yaw, 0, 'YXZ'); root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.scale.setScalar(scale * 0.9); const spin = l.on === 3 ? time * -30 : 0; this.scooter.joints.front.rotation.x = this.scooter.joints.rear.rotation.x = spin; } else if (swinging) {
      const k = clamp(t / SWING.back, 0, 1), hit = clamp((t - SWING.back) / SWING.lash, 0, 1), rest = clamp((t - SWING.back - SWING.lash) / 0.25, 0, 1), high = boss.high > 0.5, way = boss.sent % 4 < 2 ? 1 : -1;
      club.position.y += (high ? 5.2 : 2.6) * size; club.rotation.set(high ? mix(-ease(k) * 2.3, 0.45, hit) : 0.14, boss.yaw + (high ? 0 : way * mix(mix(0.4, 1.5, ease(k)), -1.4, ease(hit)) * (1 - rest * 0.4)), 0, 'YXZ');
      const s = CLUB * size; root.scale.setScalar(s); root.rotation.set(-Math.PI / 2, 0, 0); root.position.set(0, HANDLE[2] * s, 2.7 * size + HANDLE[1] * s); // held by the handlebar, the rest of it points away from him
    } else { club.rotation.set(0, boss.yaw, 0, 'YXZ'); root.scale.setScalar(scale * 0.95); root.position.set(1.4 * size, 1.9 * size, -3 * size); root.rotation.set(-0.15, 0.2, 0.75); }
    this.ridden.update(dt); this.steps.update(dt);
    club.updateMatrixWorld(true); this.bar ??= [new THREE.Vector3(), new THREE.Vector3()]; this.bar.forEach((v, i) => root.localToWorld(v.set((i ? -1 : 1) * 0.12, HANDLE[1], HANDLE[2])));
    const grown = boss.stage > 1 ? (state === 'counts' && boss.stage === 2 ? ease(clamp(clock / 1.2, 0, 1)) : 1) : 0, flash = fury.material.userData.flash; flash.value = Math.min(0.14, Math.max(0, boss.flash) * 1.5);
    this.paddle.visible = state === 'paddle';
    fury.update(boss, dt, time, { riding, bar: riding || swinging ? this.bar : null, turn: swinging ? Math.sin(club.rotation.y - boss.yaw) : 0, grown });
    if (boss.jet.on > 0.3 && state === 'hose') {
      fury.root.updateMatrixWorld(true); const from = fury.joints.can.localToWorld(this.v.copy(SPOUT)), to = boss.jet, dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, long = Math.hypot(dx, dy, dz) || 1;
      this.aim(this.water, from, { x: dx / long, y: dy / long, z: dz / long }, long, HOSE.r * 0.62, boss.jet.on > 0.8, time);
    }
  }
}
