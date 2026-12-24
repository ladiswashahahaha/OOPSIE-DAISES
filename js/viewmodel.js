// Your gun and hands on screen: puts the poses from reload.js onto the models.
import * as THREE from 'three';
import { Rack, PIXEL, turnPart } from './gunmodels.js';
import { buildArms, paintArms } from './arms.js';
import { POSES, REST, HINGE, blasterPull, cues } from './reload.js';
import { START } from './guns.js';

const ELBOWS = { left: new THREE.Vector3(-0.3, -0.62, 0.05), right: new THREE.Vector3(0.36, -0.55, 0.3) };
const SCALE = 0.55;
const PUNCH_ELBOW = new THREE.Vector3(-0.34, -0.46, 0.05);

/** The spring of the Jack-in-the-Box, one metre of it. */
function coil() {
  const at = Array.from({ length: 121 }, (_, i) => new THREE.Vector3(Math.cos(i * 0.9) * 0.035, Math.sin(i * 0.9) * 0.035, i / 120));
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(at), 360, 0.007, 4), new THREE.MeshLambertMaterial({ color: '#cfcddc' }));
  m.visible = false; m.frustumCulled = false;
  return m;
}

export class ViewModel {
  constructor(scene, sheet, playSound) {
    this.play = playSound;
    this.hand = new THREE.Group();          // moved by main.js: sway, recoil, swapping
    this.hand.scale.setScalar(SCALE);
    this.rig = new THREE.Group();           // moved here: reloading
    this.onHand = new THREE.Group();        // what is on your left fist
    this.rack = new Rack(sheet, this.rig, this.onHand);
    this.guns = this.rack.guns; // the one in each slot
    this.rack.equip(START);
    this.hand.add(this.rig);
    scene.add(this.hand);
    this.arms = buildArms();
    for (const arm of Object.values(this.arms)) { arm.scale.setScalar(SCALE); scene.add(arm); }
    this.arms.left.add(this.onHand);
    this.mouth = new THREE.Vector3(); this.end = new THREE.Vector3(); this.to = new THREE.Vector3(); this.ahead = new THREE.Vector3(0, 0, 1); this.aside = new THREE.Quaternion();
    this.coil = coil(); this.arms.left.add(this.coil);

    const paint = (color) => new THREE.MeshLambertMaterial({ color });
    const block = (w, h, d, material) => new THREE.Mesh(new THREE.BoxGeometry(w * PIXEL, h * PIXEL, d * PIXEL), material);
    this.bolt = block(4, 2, 2.5, paint('#a9a6b8')); // moves to whichever gun has one
    const shotgun = this.guns[1], tube = block(3, 3, 20, paint('#4a4757')); // what the pump slides along
    tube.position.copy(this.at(1, [0, 55, 11]));
    shotgun.model.add(tube);
    shotgun.parts.pump.scale.x = 1.15;
    this.shells = [0, 1].map((i) => {
      const shell = new THREE.Group(), brass = block(3.2, 3.2, 2, paint('#e0b040'));
      brass.position.z = 4 * PIXEL;
      shell.add(block(3, 3, 6, paint('#c1121f')), brass);
      shell.userData.offset = i;
      return shell;
    });
    this.dropped = null; // the spent magazine, tumbling away on its own
    this.scene = scene; this.turning = 0;
    this.fall = new THREE.Vector3(); this.spin = 0;
    this.progress = null; this.charges = 3; this.pull = 0; this.thump = 0; this.lean = 0;
    this.pivot = new THREE.Vector3(); this.turned = new THREE.Vector3(); this.grip = new THREE.Vector3();
    this.fist = new THREE.Vector3(); this.elbow = new THREE.Vector3();
  }
  /** Where the hand goes to look straight along the top of a gun, just over its highest point. */
  sight(gun, into) { return into.set(0, -((16 - this.guns[gun].top) * PIXEL + 0.012) * SCALE, -0.6); }
  /** A place on a gun's picture, in the gun's own space. */
  at(gun, [side, along, down], into = new THREE.Vector3()) {
    return into.set(side * PIXEL, (16 - down) * PIXEL, (this.guns[gun].right - along) * PIXEL);
  }
  /**
   * reload: 0 to 1, or null when not reloading. rounds: how many are going in.
   * pump: 0 to 1, racking after a shot. charges: air blaster charges, with the part-filled one.
   * drawn: how far a bow is pulled, 0 to 1. empty: nothing left to throw.
   * punch: how your left fist swings, from swingPose, or null. stretch: metres that a glove on a spring is out.
   * spin: how fast the barrels turn, 0 to 1. gone: the front end is off flying.
   */
  update(dt, { gun, reload, rounds, pump, charges, full, punch = null, spin = 0, gone = false, drawn = 0, empty = false, stretch = 0, bare = false, swings = 0 }) {
    const { info, parts, right } = this.guns[gun], { load, hold } = info, pose = reload === null || !POSES[load] ? REST : POSES[load](reload, rounds, info);
    this.guns.forEach((g, i) => { g.model.visible = i === gun; });
    if (reload !== null) {
      const before = this.progress ?? -1;
      for (const [at, sound] of cues(load, rounds)) if (before < at && reload >= at) this.play(sound);
      if (load === 'mag' && before < 0.24 && reload >= 0.24) this.dropNext = true;
    }
    this.progress = reload;

    // Turn the gun around its grip, so it stays in your right hand.
    this.thump *= Math.exp(-14 * dt);
    const { rig } = this;
    // The blaster leans over a little while it recharges, to show its charge lights.
    this.lean += ((gun === 2 && charges < full ? 1 : 0) - this.lean) * (1 - Math.exp(-(gun === 2 ? 12 : 60) * dt));
    rig.rotation.set(pose.turn[0] + this.thump * 0.07, pose.turn[1] + this.lean * 0.14, pose.turn[2] + this.lean * 0.1);
    this.at(gun, info.grip, this.pivot);
    this.turned.copy(this.pivot).applyEuler(rig.rotation);
    rig.position.set(...pose.move).multiplyScalar(PIXEL).add(this.pivot).sub(this.turned);

    let left = pose.left ?? hold;
    const { model } = this.guns[gun], ride = (thing) => { if (thing.parent !== model) model.add(thing); };
    if (load === 'mag') {
      this.shift(parts.mag, pose.mag);
      parts.mag.visible = pose.magShown;
      ride(this.bolt);
      this.at(gun, [info.bolt[0] + 1.5, info.bolt[1] + pose.bolt, info.bolt[2]], this.bolt.position);
    } else if (load !== 'charge') {
      if (parts.pump) {
        const slide = pose.pump - pump * 9;
        this.shift(parts.pump, [0, slide, 0]);
        if (!pose.left) left = [left[0], left[1] + slide, left[2]];
      }
      if (parts.barrel) turnPart(parts.barrel, right, 'x', -pose.tip, ...HINGE);
      for (const shell of this.shells) {
        ride(shell);
        shell.visible = !!pose.shells && shell.userData.offset < pose.shells.count;
        const side = load === 'break' ? 1.6 : 0, i = shell.userData.offset; // side by side, or one behind the other
        if (shell.visible) { const [s, a, d] = pose.shells.at; this.at(gun, [s + (side && (i ? side : -side)), a - (side ? 0 : i * 8), d], shell.position); shell.rotation.x = -pose.tip; }
      }
    }
    this.turning += dt * (3 + spin * 45);
    if (parts.spin) turnPart(parts.spin, right, 'z', this.turning, 47, info.barrel + 0.5);
    if (parts.blade) { turnPart(parts.blade, right, 'x', -this.turning * 1.5, 65.5, 9.5); parts.blade.visible = !gone && (reload === null || reload > 0.56); }
    if (parts.string) this.shift(parts.string, [0, -9 * drawn, 0]); // pulled back with the arrow on it
    if (parts.fruit) parts.fruit.visible = !empty;
    // Charges keep filling while the blaster is away, but only click while you hold it.
    if (gun === 2 && Math.floor(charges) > Math.floor(this.charges)) { this.thump = 1; this.play('charged'); }
    this.charges = charges;
    if (gun === 2) {
      const goal = blasterPull(charges, full), { cells = 3 } = info;
      this.pull += (goal - this.pull) * (1 - Math.exp(-45 * dt));
      this.shift(parts.nozzle, [0, this.pull, 0]);
      parts.nozzle.visible = !gone;
      left = [hold[0], hold[1] + this.pull * 1.6, hold[2]];
      const glow = this.guns[2].glows;
      const lit = full < cells ? (charges / full) * cells : charges;
      for (let i = 0; i < cells; i++) { // one light per charge, or more if there are few; the filling one brightens as it goes
        const fill = Math.max(0, Math.min(1, lit - i));
        glow[`cell${i}`].color.setScalar(fill >= 1 ? 1 + this.thump * 0.8 : 0.1 + fill * 0.35);
      }
      const all = 0.3 + 0.7 * (charges / full) + this.thump * 0.5;
      glow.body?.color.setScalar(all); glow.nozzle?.color.setScalar(all);
    }

    this.hand.updateMatrixWorld(true);
    this.reach(this.arms.left, ELBOWS.left, gun, left);
    this.reach(this.arms.right, ELBOWS.right, gun, info.grip);
    const { left: one, right: two } = this.arms;
    this.hand.visible = !bare; one.visible = !bare; two.visible = !bare;
    if (bare) { // nothing to hold: only the fist that swings, left and right in turn
      if (punch) {
        const side = swings % 2 ? 1 : -1, arm = side > 0 ? two : one, [x, y, z] = punch.at;
        arm.visible = true;
        arm.position.set(side < 0 ? x : -x, y, z);
        arm.lookAt(this.elbow.set(PUNCH_ELBOW.x * -side, PUNCH_ELBOW.y, PUNCH_ELBOW.z));
        arm.rotateY(-(punch.turn ?? 0) * side); arm.rotateZ(-Math.PI * punch.roll * side);
        arm.userData.curl?.(1);
      }
    } else if (punch) { // the left hand lets go of whatever it was doing, swings and comes back to it
      const { left: arm } = this.arms;
      arm.position.lerp(this.fist.set(...punch.at), punch.away);
      arm.lookAt(this.elbow.lerpVectors(ELBOWS.left, PUNCH_ELBOW, punch.away));
      arm.rotateY(punch.turn ?? 0);
      arm.rotateZ(Math.PI * punch.roll);
    }
    this.wield(punch, stretch);
    this.arms.left.userData.curl?.(punch ? pose.curl + (1 - pose.curl) * punch.away : pose.curl);

    if (this.dropNext) {
      this.dropNext = false;
      if (this.dropped) this.scene.remove(this.dropped);
      this.scene.add(this.dropped = parts.mag.clone());
      parts.mag.updateWorldMatrix(true, false);
      parts.mag.matrixWorld.decompose(this.dropped.position, this.dropped.quaternion, this.dropped.scale);
      this.dropped.visible = true;
      this.fall.set(-0.25, -0.5, 0);
    }
    if (this.dropped?.visible) {
      this.fall.y -= 5 * dt;
      this.dropped.position.addScaledVector(this.fall, dt);
      this.dropped.rotateX(-5 * dt);
      if (this.dropped.position.y < -1.2) this.dropped.visible = false;
    }
  }
  /** What is on your left fist. Small and out of the way while that hand holds the gun. */
  wield(punch, stretch) {
    const { fist: { info, model, parts: { glove } } } = this.rack, out = punch?.away ?? 0, { coil, arms: { left } } = this;
    this.onHand.scale.setScalar(0.6 + 0.4 * out);
    this.onHand.rotation.z = info.dash ? -Math.PI * 0.5 : 0.55 * out;
    if (info.worn) model.visible = out > 0.25;
    coil.visible = !!glove && stretch > 0;
    if (!glove) return;
    glove.position.set(0, 0, 0.16 * (1 - out)); // back in its box
    if (!coil.visible) return;
    left.updateMatrixWorld(true);
    const mouth = this.onHand.localToWorld(this.mouth.set(0, 0, -0.14)), end = this.end.copy(mouth).lerp(this.fist.set(0, 0, -stretch - 0.5), Math.min(1, stretch / 2)); // towards your crosshair
    coil.position.copy(left.worldToLocal(mouth.clone()));
    coil.quaternion.copy(left.quaternion).invert().multiply(this.aside.setFromUnitVectors(this.ahead, this.to.subVectors(end, mouth).normalize()));
    coil.scale.set(1, 1, mouth.distanceTo(end) / SCALE);
    model.worldToLocal(end);
    glove.position.set(end.x, end.y - 2 * PIXEL, end.z - 10 * PIXEL);
  }
  /** Your paint job and gun skin, from cosmetics.js. */
  dress({ paint, gun }) { this.rack.paint(gun); paintArms(this.arms, paint); }
  /** Takes up other weapons, by slot. */
  equip(loadout) { if (this.rack.equip(loadout)) { this.pull = 0; if (this.dropped) this.dropped.visible = false; } }
  shift(part, [side, along, down]) { part.position.set(side * PIXEL, -down * PIXEL, -along * PIXEL); }
  reach(arm, elbow, gun, place) {
    this.guns[gun].model.localToWorld(this.at(gun, place, this.grip));
    arm.position.copy(this.grip);
    arm.lookAt(elbow); // a plain object's +z ends up pointing at the elbow
  }
}
