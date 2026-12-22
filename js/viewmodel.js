// Your gun and hands on screen: puts the poses from reload.js onto the models.
import * as THREE from 'three';
import { buildGunModels, PIXEL } from './gunmodels.js';
import { buildArms } from './arms.js';
import { POSES, REST, REST_LEFT, REST_RIGHT, BLASTER_GRIP, blasterPull, cues } from './reload.js';

const ELBOWS = { left: new THREE.Vector3(-0.3, -0.62, 0.05), right: new THREE.Vector3(0.36, -0.55, 0.3) };
const SCALE = 0.55;
const PUNCH_ELBOW = new THREE.Vector3(-0.34, -0.46, 0.05);

export class ViewModel {
  constructor(scene, sheet, playSound) {
    this.play = playSound;
    this.hand = new THREE.Group();          // moved by main.js: sway, recoil, swapping
    this.hand.scale.setScalar(SCALE);
    this.rig = new THREE.Group();           // moved here: reloading
    this.guns = buildGunModels(sheet);
    this.rig.add(...this.guns.map((g) => g.model));
    this.hand.add(this.rig);
    scene.add(this.hand);
    this.arms = buildArms();
    for (const arm of Object.values(this.arms)) { arm.scale.setScalar(SCALE); scene.add(arm); }

    const paint = (color) => new THREE.MeshLambertMaterial({ color });
    const block = (w, h, d, material) => new THREE.Mesh(new THREE.BoxGeometry(w * PIXEL, h * PIXEL, d * PIXEL), material);
    const [rifle, shotgun] = this.guns;
    this.bolt = block(4, 2, 2.5, paint('#a9a6b8'));
    rifle.model.add(this.bolt);
    const tube = block(3, 3, 20, paint('#4a4757')); // what the pump slides along
    tube.position.copy(this.at(1, [0, 55, 11]));
    shotgun.model.add(tube);
    shotgun.parts.pump.scale.x = 1.15;
    this.shells = [0, 1].map((i) => {
      const shell = new THREE.Group(), brass = block(3.2, 3.2, 2, paint('#e0b040'));
      brass.position.z = 4 * PIXEL;
      shell.add(block(3, 3, 6, paint('#c1121f')), brass);
      shell.userData.offset = i;
      shotgun.model.add(shell);
      return shell;
    });
    // The spent magazine tumbles away on its own.
    this.dropped = rifle.parts.mag.clone();
    this.dropped.visible = false;
    scene.add(this.dropped);
    this.fall = new THREE.Vector3(); this.spin = 0;
    this.progress = null; this.charges = 3; this.pull = 0; this.thump = 0; this.lean = 0;
    this.pivot = new THREE.Vector3(); this.turned = new THREE.Vector3(); this.grip = new THREE.Vector3();
    this.fist = new THREE.Vector3(); this.elbow = new THREE.Vector3();
  }
  /** A place on a gun's picture, in the gun's own space. */
  at(gun, [side, along, down], into = new THREE.Vector3()) {
    return into.set(side * PIXEL, (16 - down) * PIXEL, (this.guns[gun].right - along) * PIXEL);
  }
  /**
   * reload: 0 to 1, or null when not reloading. rounds: how many are going in.
   * pump: 0 to 1, racking after a shot. charges: air blaster charges, with the part-filled one.
   * punch: how your left fist swings, from swingPose, or null.
   */
  update(dt, { gun, reload, rounds, pump, charges, full, punch = null }) {
    const pose = reload === null ? REST : POSES[gun](reload, rounds);
    this.guns.forEach((g, i) => { g.model.visible = i === gun; });
    if (reload !== null) {
      const before = this.progress ?? -1;
      for (const [at, sound] of cues(gun, rounds)) if (before < at && reload >= at) this.play(sound);
      if (gun === 0 && before < 0.24 && reload >= 0.24) this.dropNext = true;
    }
    this.progress = reload;

    // Turn the gun around its grip, so it stays in your right hand.
    this.thump *= Math.exp(-14 * dt);
    const { rig } = this;
    // The blaster leans over a little while it recharges, to show its charge lights.
    this.lean += ((gun === 2 && charges < full ? 1 : 0) - this.lean) * (1 - Math.exp(-(gun === 2 ? 12 : 60) * dt));
    rig.rotation.set(pose.turn[0] + this.thump * 0.07, pose.turn[1] + this.lean * 0.14, pose.turn[2] + this.lean * 0.1);
    this.at(gun, REST_RIGHT[gun], this.pivot);
    this.turned.copy(this.pivot).applyEuler(rig.rotation);
    rig.position.set(...pose.move).multiplyScalar(PIXEL).add(this.pivot).sub(this.turned);

    let left = pose.left ?? REST_LEFT[gun];
    const { parts } = this.guns[gun];
    if (gun === 0) {
      this.shift(parts.mag, pose.mag);
      parts.mag.visible = pose.magShown;
      this.at(0, [-4.5, 45 + pose.bolt, 10], this.bolt.position);
    } else if (gun === 1) {
      const slide = pose.pump - pump * 9;
      this.shift(parts.pump, [0, slide, 0]);
      if (!pose.left) left = [left[0], left[1] + slide, left[2]];
      for (const shell of this.shells) {
        shell.visible = !!pose.shells && shell.userData.offset < pose.shells.count;
        if (shell.visible) { const [s, a, d] = pose.shells.at; this.at(1, [s, a - shell.userData.offset * 8, d], shell.position); }
      }
    }
    // Charges keep filling while the blaster is away, but only click while you hold it.
    if (gun === 2 && Math.floor(charges) > Math.floor(this.charges)) { this.thump = 1; this.play('charged'); }
    this.charges = charges;
    if (gun === 2) {
      const goal = blasterPull(charges, full);
      this.pull += (goal - this.pull) * (1 - Math.exp(-45 * dt));
      this.shift(parts.nozzle, [0, this.pull, 0]);
      left = [BLASTER_GRIP[0], BLASTER_GRIP[1] + this.pull * 1.6, BLASTER_GRIP[2]];
      const glow = this.guns[2].glows;
      for (let i = 0; i < 3; i++) { // one light per charge; the filling one brightens as it goes
        const fill = Math.max(0, Math.min(1, charges - i));
        glow[`cell${i}`].color.setScalar(fill >= 1 ? 1 + this.thump * 0.8 : 0.1 + fill * 0.35);
      }
      const all = 0.3 + 0.7 * (charges / full) + this.thump * 0.5;
      glow.body.color.setScalar(all); glow.nozzle.color.setScalar(all);
    }

    this.hand.updateMatrixWorld(true);
    this.reach(this.arms.left, ELBOWS.left, gun, left);
    this.reach(this.arms.right, ELBOWS.right, gun, REST_RIGHT[gun]);
    if (punch) { // the left hand lets go of whatever it was doing, swings and comes back to it
      const { left: arm } = this.arms;
      arm.position.lerp(this.fist.set(...punch.at), punch.away);
      arm.lookAt(this.elbow.lerpVectors(ELBOWS.left, PUNCH_ELBOW, punch.away));
      arm.rotateZ(Math.PI * punch.roll);
    }
    this.arms.left.userData.curl?.(punch ? pose.curl + (1 - pose.curl) * punch.away : pose.curl);

    if (this.dropNext) {
      this.dropNext = false;
      parts.mag.updateWorldMatrix(true, false);
      parts.mag.matrixWorld.decompose(this.dropped.position, this.dropped.quaternion, this.dropped.scale);
      this.dropped.visible = true;
      this.fall.set(-0.25, -0.5, 0);
    }
    if (this.dropped.visible) {
      this.fall.y -= 5 * dt;
      this.dropped.position.addScaledVector(this.fall, dt);
      this.dropped.rotateX(-5 * dt);
      if (this.dropped.position.y < -1.2) this.dropped.visible = false;
    }
  }
  shift(part, [side, along, down]) { part.position.set(side * PIXEL, -down * PIXEL, -along * PIXEL); }
  reach(arm, elbow, gun, place) {
    this.guns[gun].model.localToWorld(this.at(gun, place, this.grip));
    arm.position.copy(this.grip);
    arm.lookAt(elbow); // a plain object's +z ends up pointing at the elbow
  }
}
