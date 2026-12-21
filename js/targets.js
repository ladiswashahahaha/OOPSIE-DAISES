// Grumpy potted daisies to shoot at. They stand in until there are AI opponents.
import * as THREE from 'three';
import { raycast } from './world.js';

const HEALTH = 60;
const HEAD_HEIGHT = 1.75, HEAD_RADIUS = 0.62;

const geo = {
  pot: new THREE.CylinderGeometry(0.42, 0.3, 0.6, 14).translate(0, 0.3, 0),
  rim: new THREE.CylinderGeometry(0.48, 0.48, 0.14, 14).translate(0, 0.6, 0),
  stem: new THREE.CylinderGeometry(0.07, 0.07, 1, 8).translate(0, 1.1, 0),
  petal: new THREE.SphereGeometry(0.24, 10, 8).scale(1, 0.7, 0.35),
  face: new THREE.SphereGeometry(0.36, 18, 12).scale(1, 1, 0.55),
  eye: new THREE.SphereGeometry(0.065, 8, 8).scale(1, 1.4, 0.5),
  brow: new THREE.BoxGeometry(0.17, 0.045, 0.04),
  mouth: new THREE.TorusGeometry(0.11, 0.025, 6, 12, Math.PI),
};

function buildDaisy() {
  const mat = (color) => new THREE.MeshLambertMaterial({ color });
  const petalMat = mat('#ffffff'), faceMat = mat('#ffc928'), dark = mat('#2b2145');
  const root = new THREE.Group(), head = new THREE.Group();
  const add = (parent, g, m, x = 0, y = 0, z = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.z = rz; parent.add(o); };
  add(root, geo.pot, mat('#e2743b')); add(root, geo.rim, mat('#f08a4b')); add(root, geo.stem, mat('#3fa34d'));
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; add(head, geo.petal, petalMat, Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0, a); }
  add(head, geo.face, faceMat, 0, 0, 0.05);
  add(head, geo.eye, dark, -0.13, 0.07, 0.24); add(head, geo.eye, dark, 0.13, 0.07, 0.24);
  add(head, geo.brow, dark, -0.14, 0.2, 0.23, -0.4); add(head, geo.brow, dark, 0.14, 0.2, 0.23, 0.4);
  add(head, geo.mouth, dark, 0, -0.17, 0.22);
  head.position.y = HEAD_HEIGHT;
  root.add(head);
  return { root, head, flash: [petalMat, faceMat] };
}

function raySphere(o, d, c, r) {
  const x = o.x - c.x, y = o.y - c.y, z = o.z - c.z;
  const b = x * d.x + y * d.y + z * d.z, q = b * b - (x * x + y * y + z * z - r * r);
  if (q < 0) return null;
  const t = -b - Math.sqrt(q);
  return t > 0 ? t : null;
}

export class Targets {
  constructor(scene, count) {
    this.list = Array.from({ length: count }, () => {
      const t = { ...buildDaisy(), alive: false, wait: 0, spot: null, health: 0, flashTime: 0, grow: 0, hop: 0 };
      t.root.visible = false;
      scene.add(t.root);
      return t;
    });
    this.spots = [];
  }
  reset(map) {
    this.spots = map.spots;
    for (const t of this.list) { t.alive = false; t.spot = null; t.wait = 0; t.root.visible = false; }
  }
  update(dt, time, viewer) {
    for (const t of this.list) {
      if (!t.alive) {
        t.wait -= dt;
        if (t.wait <= 0) this.grow(t, viewer);
        continue;
      }
      t.grow = Math.min(1, t.grow + dt * 3);
      t.y = t.spot.y + (t.hops ? Math.abs(Math.sin(time * 2.6 + t.phase)) * 1.1 : 0);
      t.root.position.set(t.spot.x, t.y, t.spot.z);
      t.root.scale.setScalar(t.grow);
      t.root.rotation.y = Math.atan2(viewer.x - t.spot.x, viewer.z - t.spot.z);
      t.flashTime = Math.max(0, t.flashTime - dt);
      t.head.rotation.z = Math.sin(time * 2 + t.phase) * 0.12;
      t.head.rotation.x = -t.flashTime * 4;
      for (const m of t.flash) m.emissive.setRGB(t.flashTime * 5, 0, 0);
    }
  }
  grow(t, viewer) {
    const free = this.spots.filter((s) => !this.list.some((o) => o.spot === s) && Math.hypot(s.x - viewer.x, s.z - viewer.z) > 9);
    if (!free.length) { t.wait = 1; return; }
    t.spot = free[Math.floor(Math.random() * free.length)];
    t.y = t.spot.y;
    t.phase = Math.random() * 6;
    t.hops = Math.random() < 0.35;
    t.alive = true; t.health = HEALTH; t.grow = 0.05;
    t.root.visible = true;
  }
  /** Closest daisy along a ray, or null. */
  hit(o, d, maxDist) {
    let best = null;
    for (const t of this.list) {
      if (!t.alive) continue;
      const head = raySphere(o, d, this.centre(t), HEAD_RADIUS);
      const s = t.spot;
      const pot = raycast([{ x0: s.x - 0.42, x1: s.x + 0.42, y0: t.y, y1: t.y + 1.2, z0: s.z - 0.42, z1: s.z + 0.42, ramp: null }], o, d, maxDist);
      const dist = Math.min(head ?? Infinity, pot?.t ?? Infinity);
      if (dist < (best?.t ?? maxDist)) best = { t: dist, target: t, crit: dist === head };
    }
    return best;
  }
  centre(t) { return { x: t.spot.x, y: t.y + HEAD_HEIGHT, z: t.spot.z }; }
  /** Returns true when this popped it. */
  damage(t, amount) {
    t.health -= amount;
    t.flashTime = 0.12;
    if (t.health > 0) return false;
    t.alive = false; t.spot = null; t.wait = 1.5 + Math.random() * 2;
    t.root.visible = false;
    return true;
  }
}
