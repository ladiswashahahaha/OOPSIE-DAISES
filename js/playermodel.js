// The player's own character: a slim white machine with a daisy for a face.
// It takes any body from player.js, so online players and AI teammates can wear it too.
import * as THREE from 'three';
import { Glide } from './glide.js';
import { Sculpt, SECTION, skin, bend, reach } from './sculpt.js';
import { PIXEL, Rack } from './gunmodels.js';
import { START } from './guns.js';
import { ITEMS, cleanStyle } from './cosmetics.js';
import { hatOf, scarfOf, spinOf } from './costumes.js';

export const PLAYER = { white: '#ece6d8', under: '#3a3648', glove: '#4b4760', gold: '#f0b020', red: '#c41826', eye: '#ffc21a' };
/** The Oopsie, and the old bodies lying about in its world: the same machine, long after. */
export const ROTTEN = { white: '#c9c2c6', under: '#1d1a24', glove: '#17141c', gold: '#15121a', red: '#c41826', eye: '#ff1f3a', petal: '#5d5564' };
export const DEAD = { white: '#8e8a94', under: '#33303c', glove: '#33303c', gold: '#5c5862', red: '#6e2a30', eye: '#1c1a22' };
/** The player's colours with a paint job from cosmetics.js on. */
export const painted = (paint) => ({ ...PLAYER, ...ITEMS.paint[paint].colours });
const ARM = [0.29, 0.29];

const moulds = new Map();
/** The body in these colours, ready to be copied. The scarf and hat are made in costumes.js. */
function bodyOf(colours) {
  const key = Object.values(colours).join();
  if (!moulds.has(key)) moulds.set(key, shape(colours));
  return moulds.get(key);
}
function shape({ white, under, glove, gold, eye, petal = white }) {
  const s = new Sculpt(44);
  const suit = { cell: 'ribbed', tint: under }, plate = { cell: 'bone', tint: white, section: SECTION.keel }, trim = { cell: 'plain', tint: gold };
  s.joint('hips', null, [0, 0.93, 0]);
  s.loft([[0.12, 0.2, 0.16], [0.02, 0.27, 0.2], [-0.1, 0.17, 0.17]], suit);
  s.loft([[0.085, 0.27, 0.215], [0.045, 0.29, 0.23]], trim);
  s.slab([[-0.07, 0.05], [0.07, 0.05], [0.055, -0.08], [0, -0.17], [-0.055, -0.08]], 0.035, { ...plate, section: undefined, at: [0, 0, 0.115], peak: 0.015 });
  s.both(() => {
    s.slab([[-0.06, 0.05], [0.06, 0.04], [0.075, -0.1], [0, -0.2], [-0.06, -0.12]], 0.03, { cell: 'bone', tint: white, at: [0.145, 0, 0], turn: [0, Math.PI / 2, 0.2], peak: 0.015 });
  });
  s.both((side, n) => {
    s.joint('thigh' + n, 'hips', [0.095 * side, -0.04, 0], [0, 0, 0.05 * side]);
    s.loft([[0.04, 0.13, 0.15], [-0.2, 0.12, 0.14], [-0.43, 0.085, 0.09]], { cell: 'sinew', tint: under });
    s.loft([[-0.06, 0.09, 0.09, 0.015, 0.035], [-0.2, 0.14, 0.13, 0.012, 0.03], [-0.37, 0.09, 0.08, 0, 0.03]], plate);
    s.joint('shin' + n, 'thigh' + n, [0, -0.43, 0]);
    s.loft([[0.05, 0.05, 0.05, 0, 0.055], [0, 0.1, 0.09, 0, 0.05], [-0.06, 0.05, 0.05, 0, 0.05]], { ...trim, section: SECTION.keel });
    s.loft([[0, 0.085, 0.09], [-0.14, 0.1, 0.115, 0, -0.015], [-0.38, 0.055, 0.06]], { cell: 'sinew', tint: under });
    s.loft([[-0.05, 0.08, 0.06, 0, 0.035], [-0.16, 0.115, 0.12, 0, 0.02], [-0.3, 0.095, 0.11, 0, 0.012], [-0.385, 0.13, 0.15, 0, 0.005]], plate);
    s.joint('foot' + n, 'shin' + n, [0, -0.39, 0]);
    s.loft([[0.04, 0.07, 0.08], [-0.03, 0.09, 0.12]], suit);
    s.limb([0, -0.035, -0.07], [0, -0.05, 0.2], [[0, 0.07, 0.06], [0.35, 0.1, 0.075], [0.75, 0.095, 0.05], [1, 0.03, 0.02]], { ...plate, section: SECTION.slabbed });
  });
  s.joint('body', 'hips', [0, 0.08, 0]);
  s.loft([[0, 0.17, 0.14], [0.13, 0.16, 0.13], [0.24, 0.22, 0.16]], { cell: 'sinew', tint: under });
  s.loft([[0.15, 0.17, 0.17, 0, 0.012], [0.27, 0.31, 0.24, 0, 0.012], [0.38, 0.35, 0.23], [0.45, 0.2, 0.15, 0, -0.01]], plate);
  s.loft([[0.255, 0.318, 0.246, 0, 0.012], [0.275, 0.325, 0.25, 0, 0.012]], { ...trim, section: SECTION.keel });
  s.box([0.15, 0.24, 0.09], { at: [0, 0.3, -0.14], tint: under, cell: 'armour' });
  s.both(() => s.limb([0.045, 0.2, -0.17], [0.075, 0.42, -0.19], [[0, 0.05, 0.05], [0.8, 0.06, 0.06], [1, 0.04, 0.04]], { ...trim, section: SECTION.round }));
  s.limb([0, 0.42, 0], [0, 0.52, 0.01], [[0, 0.1, 0.1], [1, 0.085, 0.085]], suit);
  s.joint('wrap', 'body', [0, 0, 0]); // the scarf: round the neck, and two pieces behind
  s.joint('scarf', 'body', [0.05, 0.47, -0.1], [0.35, 0, 0]);
  s.joint('scarfEnd', 'scarf', [0, -0.27, 0], [0.15, 0, 0]);

  s.joint('head', 'body', [0, 0.6, 0.02]);
  s.limb([0, 0.02, -0.12], [0, 0.02, 0.09], [[0, 0.1, 0.1], [0.4, 0.19, 0.2], [0.8, 0.2, 0.21], [1, 0.15, 0.16]], { cell: 'armour', tint: under });
  for (let i = 0; i < 11; i++) { // petals, swept back; the bottom ones are shorter so they clear the scarf
    const a = (i / 11) * Math.PI * 2, long = 0.13 + 0.055 * (0.5 + 0.5 * Math.cos(a));
    s.slab([[-0.018, 0], [0.018, 0], [0.043, long * 0.55], [0.028, long * 0.9], [0, long], [-0.028, long * 0.9], [-0.043, long * 0.55]], 0.02, {
      cell: 'bone', tint: i % 2 ? petal : new THREE.Color(petal).multiplyScalar(0.8), at: [Math.sin(a) * 0.08, 0.02 + Math.cos(a) * 0.085, 0.045 - (i % 2) * 0.014], turn: [0, 0, -a], tip: -0.5, peak: 0.01, bevel: 0.1, shade: [0.85, 1],
    });
  }
  s.limb([0, 0.02, 0.07], [0, 0.02, 0.125], [[0, 0.17, 0.17], [0.6, 0.165, 0.165], [1, 0.1, 0.1]], { ...trim, section: SECTION.round });
  s.limb([0, 0.02, 0.12], [0, 0.02, 0.135], [[0, 0.115, 0.115], [1, 0.095, 0.095]], { cell: 'plain', tint: '#17131d', section: SECTION.round });
  s.box([0.075, 0.022, 0.01], { at: [0, 0.022, 0.138], cell: 'plain', tint: eye, glow: 1.8 }); // one narrowed eye
  s.box([0.022, 0.05, 0.01], { at: [0, 0.022, 0.1375], cell: 'plain', tint: eye, glow: 1.8 });

  s.joint('hat', 'head', [0, 0.13, -0.03], [-0.14, 0, 0]);
  s.joint('spin', 'hat', [0, 0, 0]);
  s.both((side, n) => {
    s.joint('arm' + n, 'body', [0.2 * side, 0.385, 0]);
    s.loft([[0.03, 0.09, 0.1], [-0.29, 0.07, 0.075]], { cell: 'sinew', tint: under });
    s.loft([[0.075, 0.07, 0.09, 0.02], [0.03, 0.15, 0.17, 0.02], [-0.07, 0.12, 0.14, 0.025], [-0.12, 0.07, 0.09, 0.025]], plate);
    s.loft([[0.0, 0.158, 0.178, 0.022], [0.02, 0.158, 0.178, 0.022]], { ...trim, section: SECTION.keel });
    s.joint('fore' + n, 'arm' + n, [0, -ARM[0], 0]);
    s.loft([[0.03, 0.075, 0.075], [-0.25, 0.055, 0.055]], { cell: 'sinew', tint: under });
    s.loft([[-0.02, 0.07, 0.07], [-0.1, 0.105, 0.11], [-0.22, 0.09, 0.095], [-0.235, 0.12, 0.125]], plate);
    s.loft([[-0.225, 0.06, 0.07], [-0.29, 0.075, 0.09], [-0.34, 0.05, 0.065]], { cell: 'cloth', tint: glove });
  });
  s.joint('gun', 'body', [-0.12, 0.3, 0.3], [0, Math.PI, 0]);
  return s.finish();
}

const GUN_SIZE = 0.85, FIST_SIZE = 1;
const at = new THREE.Vector3(), pole = new THREE.Vector3(), loose = new THREE.Quaternion(), angle = new THREE.Euler();

export class PlayerFigure {
  /** gunSheet: null for empty hands, for good. colours: PLAYER, or one of its sad relatives. */
  constructor(gunSheet, colours = PLAYER, paint = skin({ rim: '#6a6488' })) {
    Object.assign(this, bodyOf(colours)(paint));
    this.costume = [];
    this.hang(scarfOf('poppy', colours.red));
    this.root.rotation.order = 'YXZ';
    if (gunSheet) {
      this.fist = new THREE.Group(); // what is on the left hand
      this.fist.position.set(0, -0.29, 0); this.fist.rotation.set(-Math.PI / 2, 0, Math.PI); this.fist.scale.setScalar(FIST_SIZE);
      this.joints.foreL.add(this.fist);
      this.back = new THREE.Group(); // where it hangs while you don't need it, if it is that kind
      this.back.position.set(-0.02, 0.3, -0.2); this.back.rotation.set(0, Math.PI / 2, 0.9, 'YXZ'); this.back.scale.setScalar(FIST_SIZE);
      this.joints.body.add(this.back);
      this.rack = new Rack(gunSheet, this.joints.gun, this.fist);
      this.guns = this.rack.guns;
      this.rack.equip(START);
    }
    this.joints.gun.scale.setScalar(GUN_SIZE);
    this.hit = new THREE.Vector3();
    this.glide = new Glide(['armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR', 'hips'].map((n) => this.joints[n]), { time: 0.1, far: 1 });
    this.stride = 0; this.air = 0; this.low = 0; this.go = 0; this.ahead = 0; this.aside = 0; this.flap = 0;
  }
  /** Adds a hat or a scarf. */
  hang(make) {
    for (const [name, piece] of Object.entries(make(this.material).joints)) {
      if (!piece.isMesh) continue;
      if (name === 'spin') { this.joints.spin.position.copy(piece.position); piece.position.set(0, 0, 0); }
      this.joints[name].add(piece); this.costume.push(piece);
    }
  }
  /** Puts on what someone picked in the Wardrobe: see cosmetics.js. own: the colour of their scarf, for telling friends apart. petal: the colour of their petals, for telling teams apart. */
  dress(style, own = PLAYER.red, petal) {
    const { hat, scarf, paint, gun } = cleanStyle(style), key = [hat, scarf, paint, own, petal].join();
    this.rack?.paint(gun);
    if (this.dressed === key) return;
    this.dressed = key;
    const { joints } = bodyOf({ ...painted(paint), ...(petal && { petal }) })(this.material);
    for (const [name, j] of Object.entries(joints)) if (j.isMesh) this.joints[name].geometry = j.geometry;
    for (const piece of this.costume) piece.removeFromParent();
    this.costume = []; this.spin = spinOf(hat);
    this.hang(hatOf(hat)); this.hang(scarfOf(scarf, own));
  }
  /**
   * body: from player.js. how: { yaw, pitch, gun, down: 0 to 1 as it collapses, armed: 0 for empty hands, punch: 1 to 0 as the left fist goes out and comes back, sit: on the ground, legs over the edge, riding: on the scooter }
   */
  update(body, { yaw = 0, pitch = 0, gun = 0, down = 0, armed = 1, punch = 0, sit = 0, riding = false }, dt, time) {
    this.glide.restore();
    this.pose(body, { yaw, pitch, gun, down, armed, punch, sit }, dt, time);
    if (!riding) this.glide.update(dt); // scooterview.js isn't done with it yet
  }
  pose(body, { yaw, pitch, gun, down, armed, punch, sit }, dt, time) {
    const j = this.joints, ease = 1 - Math.exp(-12 * dt), to = (from, goal) => from + (goal - from) * ease;
    const speed = Math.hypot(body.vx, body.vz);
    this.root.position.set(body.x, body.y, body.z);
    this.root.rotation.y = yaw + Math.PI; // yaw 0 looks along -z; the figure is built facing +z
    this.air = to(this.air, body.grounded ? 0 : 1);
    this.low = to(this.low, body.height < 1.5 ? 1 : 0);
    this.slide = to(this.slide ?? 0, body.sliding ? 1 : 0);
    this.go = to(this.go, Math.min(1, speed / 6));
    this.ahead = to(this.ahead, speed > 0.5 ? (-body.vx * Math.sin(yaw) - body.vz * Math.cos(yaw)) / speed : 0);
    this.aside = to(this.aside, speed > 0.5 ? (body.vx * Math.cos(yaw) - body.vz * Math.sin(yaw)) / speed : 0);
    this.stride += dt * Math.min(16, 4 + speed) * this.go * (this.ahead < -0.3 ? -1 : 1);
    const crouch = this.low * (1 - this.slide), run = this.go * (1 - this.air) * (1 - this.slide);
    const breath = Math.sin(time * 2.2), step = Math.sin(this.stride);

    j.hips.position.y = 0.93 + Math.abs(Math.cos(this.stride)) * 0.05 * run - 0.025 * run + breath * 0.004 - crouch * 0.4 - this.slide * 0.52 - down * 0.78 - sit * 0.74;
    j.hips.rotation.set(run * 0.12 * this.ahead - this.slide * 0.55 + down * 0.1 - down * 1.45, -this.aside * 0.5 * run, 0);
    for (const [n, side] of [['L', 1], ['R', -1]]) {
      const swing = step * side, lift = Math.max(0, Math.cos(this.stride) * side), one = n === 'L' ? 1 : 0;
      bend(j['thigh' + n], (-swing * 0.8 - 0.15) * run - this.air * (one ? 0.95 : 0.1) - crouch * 1.35 - this.slide * (one ? 1.15 : 0.55) - 0.06 * (one ? 1 : -1) - down * (one ? 0.5 : 0.05) - sit * 1.5, 0, this.slide * 0.1 * side + down * 0.2 * side);
      bend(j['shin' + n], (lift * 1.25 + 0.2) * run + this.air * (one ? 1.35 : 0.55) + crouch * 1.95 + this.slide * (one ? 0.35 : 1.35) + down * (one ? 0.9 : 0.15) + sit * (one ? 1.25 : 1.05), 0, 0);
      bend(j['foot' + n], (swing * 0.35 - 0.05) * run + this.air * 0.5 - crouch * 0.5 + this.slide * 0.35 + down * 0.4, 0, 0);
    }
    const upright = -j.hips.rotation.x * (1 - down);
    bend(j.body, upright * 0.8 - pitch * 0.35 + breath * 0.012 + down * 0.25, this.aside * 0.5 * run + 0.18, 0);
    bend(j.head, upright * 0.2 - pitch * 0.55 - down * 0.5, -0.18, down * 0.35);
    this.flap = to(this.flap, Math.min(1.6, speed * 0.09 + Math.max(0, -body.vy) * 0.08));
    if (this.spin) j.spin.rotation.y += dt * this.spin * (1 + speed * 0.15) * (1 - down);
    const wave = Math.sin(time * (3 + this.flap * 7));
    bend(j.scarf, this.flap * 0.75 + wave * 0.05, 0, wave * 0.08);
    bend(j.scarfEnd, this.flap * 0.25 + Math.sin(time * (3 + this.flap * 7) - 1.2) * (0.08 + this.flap * 0.18), 0, 0);

    this.material.userData.pulse && (this.material.userData.pulse.value = down ? Math.max(0, 1 - down * 1.4) : 1 + breath * 0.1);
    if (!this.guns) return;
    // Both hands on the gun, wherever it points.
    const g = this.guns[gun];
    this.guns.forEach((other, i) => { other.model.visible = i === gun && armed > 0.5; });
    const hold = new THREE.Vector3(-0.13, 0.22 + pitch * 0.06, 0.25);
    const place = ([side, along, below]) => at.set(side * PIXEL, (16 - below) * PIXEL, (g.right - along) * PIXEL);
    j.gun.rotation.set(pitch * 0.12 - down * 0.5, Math.PI - 0.18, down * 0.8);
    place(g.info.grip).multiplyScalar(GUN_SIZE).applyEuler(j.gun.rotation);
    j.gun.position.copy(hold).sub(at);
    j.gun.updateMatrix();
    reach(j.armR, j.foreR, [ARM[0], 0.3], place(g.info.grip).applyMatrix4(j.gun.matrix), pole.set(-0.75, -1, -0.5));
    reach(j.armL, j.foreL, [ARM[0], 0.3], place(g.info.hold).applyMatrix4(j.gun.matrix), pole.set(0.7, -1, -0.1));
    const out = punch > 0 ? Math.sin(Math.min(1, (1 - punch) * 2.4) * Math.PI * 0.5) * Math.min(1, punch * 2.2) : 0;
    if (out > 0) reach(j.armL, j.foreL, [ARM[0], 0.3], this.hit.copy(at).lerp(pole.set(-0.02, 0.36 + pitch * 0.4, 0.72), out), pole.set(0.9, -0.6, -0.1));
    const { model, info } = this.rack.fist, home = info.worn && out < 0.1 ? this.back : this.fist;
    if (model.parent !== home) home.add(model);
    if (armed < 1) for (const [n, side] of [['L', 1], ['R', -1]]) { // arms hang a little away from the body
      j['arm' + n].quaternion.slerp(loose.setFromEuler(angle.set(0.08 + breath * 0.02, 0, (0.42 + breath * 0.015) * side)), 1 - armed);
      j['fore' + n].quaternion.slerp(loose.setFromEuler(angle.set(-0.5, 0, -0.12 * side)), 1 - armed);
    }
  }
}
