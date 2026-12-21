// Angry potted daisies to shoot at. They stand in until there are AI opponents.
// Each one has a real body, so the air blaster can throw it around or off the map.
import * as THREE from 'three';
import { raycast } from './world.js';
import { createPlayer, stepPlayer } from './player.js';

const HEALTH = 60;
const HEAD_HEIGHT = 1.75, HEAD_RADIUS = 0.62;

const geo = {
  pot: new THREE.CylinderGeometry(0.42, 0.34, 0.62, 8).translate(0, 0.31, 0),
  rim: new THREE.CylinderGeometry(0.46, 0.46, 0.16, 8).translate(0, 0.42, 0),
  stem: new THREE.CylinderGeometry(0.07, 0.09, 1, 5).translate(0, 1.1, 0),
  petal: new THREE.ConeGeometry(0.2, 0.62, 4).scale(1, 1, 0.45).rotateZ(-Math.PI / 2),
  face: new THREE.IcosahedronGeometry(0.38, 1).scale(1, 1, 0.6),
  eye: new THREE.BoxGeometry(0.13, 0.09, 0.05),
  brow: new THREE.BoxGeometry(0.22, 0.06, 0.06),
  mouth: new THREE.BoxGeometry(0.3, 0.07, 0.05),
  tooth: new THREE.ConeGeometry(0.035, 0.08, 4),
};

function buildDaisy() {
  const mat = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });
  const petalMat = mat('#e9e0d2'), faceMat = mat('#e0a020'), dark = mat('#15101a');
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#ff2a2a' });
  const root = new THREE.Group(), head = new THREE.Group();
  const add = (parent, g, m, x = 0, y = 0, z = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.z = rz; parent.add(o); };
  add(root, geo.pot, mat('#6b687c')); add(root, geo.rim, mat('#d0303a')); add(root, geo.stem, mat('#3d7a34'));
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; add(head, geo.petal, petalMat, Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0, a); }
  add(head, geo.face, faceMat, 0, 0, 0.05);
  add(head, geo.eye, eyeMat, -0.14, 0.05, 0.27); add(head, geo.eye, eyeMat, 0.14, 0.05, 0.27);
  add(head, geo.brow, dark, -0.14, 0.14, 0.27, -0.45); add(head, geo.brow, dark, 0.14, 0.14, 0.27, 0.45);
  add(head, geo.mouth, dark, 0, -0.15, 0.26);
  for (const x of [-0.09, 0, 0.09]) add(head, geo.tooth, petalMat, x, -0.15, 0.29, Math.PI);
  head.position.y = HEAD_HEIGHT;
  root.add(head);
  return { root, head, flash: [petalMat, faceMat] };
}

const idle = { forward: 0, right: 0, jump: false, slide: false, yaw: 0 };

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
      const t = { ...buildDaisy(), alive: false, wait: 0, spot: null, health: 0, flashTime: 0, size: 0, body: null };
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
  /** Moves the bodies. Calls lost(target) for any that end up in lava. */
  step(dt, map, floor, lost) {
    for (const t of this.list) {
      if (!t.alive) continue;
      const b = t.body;
      t.hopWait -= dt;
      const jump = t.hops && t.hopWait <= 0 && b.grounded;
      if (jump) t.hopWait = 1.1 + Math.random();
      if (!jump && b.grounded && !b.vx && !b.vz) continue; // standing still costs nothing
      stepPlayer(b, jump ? { ...idle, jump } : idle, dt, map);
      b.events.length = 0;
      if (b.y < floor || (b.grounded && b.support?.hazard)) lost(t);
    }
  }
  update(dt, time, viewer) {
    for (const t of this.list) {
      if (!t.alive) {
        t.wait -= dt;
        if (t.wait <= 0) this.grow(t, viewer);
        continue;
      }
      const b = t.body;
      t.size = Math.min(1, t.size + dt * 3);
      t.root.position.set(b.x, b.y, b.z);
      t.root.scale.setScalar(t.size);
      t.root.rotation.y = Math.atan2(viewer.x - b.x, viewer.z - b.z);
      t.flashTime = Math.max(0, t.flashTime - dt);
      t.head.rotation.z = Math.sin(time * 2 + t.phase) * 0.12 + (b.grounded ? 0 : Math.sin(time * 18) * 0.35);
      t.head.rotation.x = -t.flashTime * 4;
      for (const m of t.flash) m.emissive.setRGB(t.flashTime * 6, t.flashTime * 3, t.flashTime * 3);
    }
  }
  grow(t, viewer) {
    const free = this.spots.filter((s) => !this.list.some((o) => o.spot === s) && Math.hypot(s.x - viewer.x, s.z - viewer.z) > 9);
    if (!free.length) { t.wait = 1; return; }
    t.spot = free[Math.floor(Math.random() * free.length)];
    t.body = createPlayer(t.spot);
    t.phase = Math.random() * 6;
    t.hops = Math.random() < 0.35;
    t.alive = true; t.health = HEALTH; t.size = 0.05; t.hopWait = Math.random() * 2;
    t.root.visible = true;
  }
  /** Closest daisy along a ray, or null. */
  hit(o, d, maxDist) {
    let best = null;
    for (const t of this.list) {
      if (!t.alive) continue;
      const head = raySphere(o, d, this.centre(t), HEAD_RADIUS);
      const b = t.body;
      const pot = raycast([{ x0: b.x - 0.42, x1: b.x + 0.42, y0: b.y, y1: b.y + 1.2, z0: b.z - 0.42, z1: b.z + 0.42, ramp: null }], o, d, maxDist);
      const dist = Math.min(head ?? Infinity, pot?.t ?? Infinity);
      if (dist < (best?.t ?? maxDist)) best = { t: dist, target: t, crit: dist === head };
    }
    return best;
  }
  centre(t) { return { x: t.body.x, y: t.body.y + HEAD_HEIGHT, z: t.body.z }; }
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
