// What riding the scooter looks like: someone on it, flipping, and the trail behind them. For you and for friends.
import * as THREE from 'three';
import { buildScooter } from './gardenermodel.js';
import { reach } from './sculpt.js';

const SIZE = 1.45, DECK = 0.19, MIDDLE = 0.95;  // MIDDLE: how high up you turn around in a flip
const LONG = 46, EVERY = 0.022;                 // the trail: how many pieces, and seconds between them
const ARM = [0.29, 0.3];

export class RideView {
  constructor(scene, figure) {
    this.figure = figure; this.scooter = buildScooter();
    this.scooter.root.scale.setScalar(SIZE); this.scooter.root.visible = false;
    figure.root.add(this.scooter.root);
    const g = this.shape = new THREE.BufferGeometry(), index = [];
    this.places = new Float32Array(LONG * 6); this.colours = new Float32Array(LONG * 8);
    for (let i = 0; i < LONG - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.places, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.colours, 4)); g.setIndex(index);
    this.trail = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    this.trail.frustumCulled = false; this.trail.visible = false; this.scene = scene; scene.add(this.trail);
    this.points = []; this.wait = 0; this.roll = 0;
    this.up = new THREE.Vector3(); this.at = new THREE.Vector3(); this.pole = new THREE.Vector3(); this.colour = new THREE.Color();
  }
  /** After figure.update. pose: from Scooter, or null when not riding. wild: 0 to 1. busy: the left hand has something else to do. */
  update(dt, time, body, pose, wild = 0, busy = false) {
    const { figure, scooter } = this;
    scooter.root.visible = !!pose;
    if (pose) { this.sit(dt, body, pose, busy); figure.glide.update(dt); } else if (this.riding) figure.root.rotation.set(0, figure.root.rotation.y, 0);
    this.riding = !!pose;
    this.draw(dt, time, body, !!pose, wild);
  }
  sit(dt, body, [flip, spin, whip, lean, squat], busy) {
    const { root, joints: j } = this.figure, { scooter } = this, a = 0.36 + 0.5 * squat;
    root.rotation.set(flip, root.rotation.y + spin, -lean);
    this.up.set(0, MIDDLE, 0).applyEuler(root.rotation);
    root.position.set(body.x - this.up.x, body.y + DECK + MIDDLE - this.up.y, body.z - this.up.z);
    j.hips.position.y = 0.82 * Math.cos(a) + 0.11; j.hips.rotation.set(0.12 + squat * 0.25, 0, 0);
    for (const [n, side] of [['L', 1], ['R', -1]]) { // one foot in front of the other
      j[`thigh${n}`].rotation.set(-a - side * 0.17 - j.hips.rotation.x, 0, 0); j[`shin${n}`].rotation.set(2 * a, 0, 0); j[`foot${n}`].rotation.set(-a + side * 0.17, 0, 0);
    }
    this.roll += (Math.hypot(body.vx, body.vz) * dt) / (0.085 * SIZE);
    scooter.root.rotation.y = whip; scooter.root.position.set(0, -DECK, 0.12); // the deck turns around under your feet
    for (const w of ['front', 'rear']) scooter.joints[w].rotation.x = this.roll;
    if (busy || Math.abs(whip) > 0.8) return;
    root.updateMatrixWorld(true);
    j.body.worldToLocal(scooter.root.localToWorld(this.at.set(0.15, 0.75, 0.17)));
    reach(j.armL, j.foreL, ARM, this.at, this.pole.set(0.9, -0.5, -0.4));
  }
  draw(dt, time, body, on, wild) {
    const { points, places, colours } = this;
    if ((this.wait -= dt) <= 0) {
      this.wait = EVERY;
      if (on) points.unshift({ x: body.x, y: body.y + 0.15, z: body.z, hue: time * 0.5, high: 0.12 + wild * 0.45 }); else points.pop();
      const far = points.length > 1 && Math.hypot(points[0].x - points[1].x, points[0].z - points[1].z, points[0].y - points[1].y) > 9; // somewhere else entirely
      if (far) points.length = 1;
      points.length = Math.min(points.length, LONG);
    }
    this.trail.visible = points.length > 1;
    if (!this.trail.visible) return;
    for (let i = 0; i < LONG; i++) {
      const p = i === 0 && on ? { ...points[0], x: body.x, y: body.y + 0.15, z: body.z } : points[Math.min(i, points.length - 1)], fade = Math.max(0, 1 - i / Math.max(2, points.length - 1));
      places.set([p.x, p.y - 0.06, p.z, p.x, p.y + p.high * fade, p.z], i * 6);
      this.colour.setHSL(wild > 0.05 ? p.hue % 1 : 0.26, 0.95, 0.6); // a rainbow, once there is a combo
      for (const k of [0, 4]) colours.set([this.colour.r, this.colour.g, this.colour.b, fade * (0.35 + 0.45 * wild)], i * 8 + k);
    }
    this.shape.attributes.position.needsUpdate = this.shape.attributes.color.needsUpdate = true;
  }
  remove() { this.scene.remove(this.trail); this.shape.dispose(); this.scooter.root.removeFromParent(); }
}
