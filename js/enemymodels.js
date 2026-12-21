// What the regular enemies look like: chunky toys with far too much face.
import * as THREE from 'three';
import { FUSE } from './enemies.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const G = {
  ball: new THREE.IcosahedronGeometry(1, 1),
  cube: box(1, 1, 1),
  tube: new THREE.CylinderGeometry(1, 1, 1, 8),
  cone: new THREE.ConeGeometry(1, 1, 5),
  shot: new THREE.IcosahedronGeometry(0.3, 0),
};
// [normal colour, colour of the lava version]
const SKIN = {
  yellow: ['#f2c230', '#3a2024'], red: ['#d0303a', '#4a1a1c'], purple: ['#8458c8', '#3a2030'], steel: ['#8d8aa0', '#40303a'],
  bomb: ['#c4242e', '#2c1a20'], dark: ['#1a1522', '#120a0c'], white: ['#f4efe4', '#ffcf6a'], shoe: ['#38c4ff', '#ff6a1f'],
};
const GLOW = { eye: ['#14060a', '#ff3a10'], hot: ['#ff4a2a', '#ffb52e'], core: ['#4fd0ff', '#ff8a1f'] };

/** Small helper for building a figure out of stretched shapes. */
function figure(lava) {
  const root = new THREE.Group(), mats = {}, skins = [];
  const mat = (name) => {
    if (mats[name]) return mats[name];
    if (GLOW[name]) return (mats[name] = new THREE.MeshBasicMaterial({ color: GLOW[name][+lava] }));
    const m = new THREE.MeshLambertMaterial({ color: SKIN[name][+lava], flatShading: true });
    m.userData.glow = new THREE.Color(lava && name !== 'dark' && name !== 'white' ? '#6a1c04' : '#000');
    m.emissive.copy(m.userData.glow);
    skins.push(m);
    return (mats[name] = m);
  };
  const add = (parent, shape, skin, [x, y, z], [w, h, d], [rx, ry, rz] = [0, 0, 0]) => {
    const o = new THREE.Mesh(G[shape], mat(skin));
    o.position.set(x, y, z); o.scale.set(w, h, d); o.rotation.set(rx, ry, rz);
    parent.add(o);
    return o;
  };
  const limb = (x, y, skin, foot, length) => { // hangs from its top, so it can swing
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    add(g, 'cube', skin, [0, -length / 2, 0], [0.13, length, 0.13]);
    add(g, 'cube', foot, [0, -length + 0.07, 0.09], [0.22, 0.14, 0.38]);
    root.add(g);
    return g;
  };
  const eyes = (parent, y, z, gap, size) => {
    for (const s of [-1, 1]) {
      add(parent, 'ball', 'white', [gap * s, y, z], [size, size, size * 0.7]);
      add(parent, 'cube', 'eye', [gap * s * 0.85, y - size * 0.1, z + size * 0.62], [size * 0.7, size * 0.7, 0.08]);
    }
  };
  return { root, skins, mat, add, limb, eyes };
}

const BUILD = {
  zoomy(f) {
    const body = new THREE.Group(); body.position.y = 0.8; f.root.add(body);
    f.add(body, 'ball', 'yellow', [0, 0, 0], [0.42, 0.45, 0.4]);
    f.add(body, 'tube', 'red', [0, 0.17, 0], [0.42, 0.1, 0.4]);
    f.add(body, 'cube', 'red', [0.12, 0.2, -0.5], [0.1, 0.08, 0.4], [0.3, 0.2, 0]);
    f.add(body, 'cube', 'red', [-0.1, 0.14, -0.52], [0.1, 0.08, 0.4], [-0.1, -0.2, 0]);
    f.eyes(body, 0.08, 0.32, 0.17, 0.17);
    f.add(body, 'cube', 'dark', [0, -0.2, 0.34], [0.42, 0.13, 0.1]);
    f.add(body, 'cube', 'white', [0, -0.17, 0.38], [0.36, 0.06, 0.06]);
    return { body, legs: [f.limb(-0.17, 0.5, 'dark', 'shoe', 0.5), f.limb(0.17, 0.5, 'dark', 'shoe', 0.5)], pace: 26 };
  },
  shooty(f) {
    const body = new THREE.Group(); body.position.y = 1.15; f.root.add(body);
    f.add(body, 'cube', 'purple', [0, -0.15, 0], [0.62, 0.7, 0.45]);
    f.add(body, 'cube', 'steel', [0, -0.42, 0], [0.7, 0.14, 0.52]);
    f.add(body, 'ball', 'purple', [0, 0.5, 0], [0.4, 0.42, 0.4]);
    f.eyes(body, 0.66, 0.26, 0.17, 0.13);
    f.add(body, 'cube', 'dark', [-0.17, 0.84, 0.3], [0.24, 0.07, 0.1], [0, 0, -0.4]);
    f.add(body, 'cube', 'dark', [0.17, 0.84, 0.3], [0.24, 0.07, 0.1], [0, 0, 0.4]);
    f.add(body, 'tube', 'steel', [0, 0.4, 0.55], [0.15, 0.6, 0.15], [Math.PI / 2, 0, 0]); // its mouth is a gun
    f.add(body, 'tube', 'dark', [0, 0.4, 0.86], [0.2, 0.12, 0.2], [Math.PI / 2, 0, 0]);
    const charge = f.add(body, 'ball', 'hot', [0, 0.4, 0.95], [0.12, 0.12, 0.12]);
    f.add(body, 'tube', 'red', [0, 0.95, 0], [0.24, 0.14, 0.24]);
    f.add(body, 'cube', 'steel', [0, 0, -0.32], [0.4, 0.5, 0.22]);
    return { body, charge, legs: [f.limb(-0.18, 0.7, 'dark', 'purple', 0.7), f.limb(0.18, 0.7, 'dark', 'purple', 0.7)], pace: 13 };
  },
  shieldy(f) {
    const body = new THREE.Group(); body.position.y = 1.35; f.root.add(body);
    f.add(body, 'cube', 'steel', [0, 0, 0], [1.05, 1.15, 0.7]);
    f.add(body, 'ball', 'steel', [-0.65, 0.42, 0], [0.32, 0.3, 0.34]);
    f.add(body, 'ball', 'steel', [0.65, 0.42, 0], [0.32, 0.3, 0.34]);
    f.add(body, 'cube', 'steel', [0, 0.8, 0], [0.56, 0.5, 0.52]);
    f.add(body, 'cube', 'hot', [0, 0.84, 0.27], [0.42, 0.09, 0.04]);
    f.add(body, 'cone', 'red', [0, 1.2, -0.05], [0.14, 0.42, 0.3]);
    f.add(body, 'cube', 'core', [0, 0.12, -0.38], [0.5, 0.6, 0.12]); // the weak spot on its back
    f.add(body, 'cube', 'dark', [0, 0.12, -0.42], [0.1, 0.6, 0.12]);
    const shield = new THREE.Group(); shield.position.set(0, -0.12, 0.72); body.add(shield);
    f.add(shield, 'cube', 'red', [0, 0, 0], [1.5, 1.75, 0.14]);
    f.add(shield, 'cube', 'steel', [0, 0.84, 0.03], [1.6, 0.14, 0.2]); f.add(shield, 'cube', 'steel', [0, -0.84, 0.03], [1.6, 0.14, 0.2]);
    f.add(shield, 'cube', 'steel', [0.76, 0, 0.03], [0.14, 1.8, 0.2]); f.add(shield, 'cube', 'steel', [-0.76, 0, 0.03], [0.14, 1.8, 0.2]);
    f.eyes(shield, 0.25, 0.08, 0.32, 0.23); // the shield has a face of its own, and it isn't happy
    f.add(shield, 'cube', 'dark', [-0.32, 0.55, 0.14], [0.45, 0.12, 0.12], [0, 0, -0.35]);
    f.add(shield, 'cube', 'dark', [0.32, 0.55, 0.14], [0.45, 0.12, 0.12], [0, 0, 0.35]);
    f.add(shield, 'cube', 'dark', [0, -0.4, 0.1], [0.75, 0.13, 0.1]);
    f.add(shield, 'cube', 'dark', [-0.38, -0.47, 0.1], [0.13, 0.2, 0.1]); f.add(shield, 'cube', 'dark', [0.38, -0.47, 0.1], [0.13, 0.2, 0.1]);
    return { body, shield, legs: [f.limb(-0.3, 0.8, 'dark', 'steel', 0.8), f.limb(0.3, 0.8, 'dark', 'steel', 0.8)], pace: 8 };
  },
  explody(f) {
    const body = new THREE.Group(); body.position.y = 1.05; f.root.add(body);
    f.add(body, 'ball', 'bomb', [0, 0, 0], [0.66, 0.66, 0.66]);
    f.add(body, 'tube', 'steel', [0, 0.66, 0], [0.2, 0.2, 0.2]);
    f.add(body, 'cube', 'white', [0.05, 0.88, 0], [0.07, 0.34, 0.07], [0, 0, -0.3]);
    const spark = f.add(body, 'ball', 'hot', [0.11, 1.08, 0], [0.13, 0.13, 0.13]);
    f.add(body, 'ball', 'white', [-0.23, 0.16, 0.5], [0.23, 0.23, 0.17]); f.add(body, 'cube', 'eye', [-0.17, 0.12, 0.66], [0.1, 0.1, 0.08]);
    f.add(body, 'ball', 'white', [0.24, 0.2, 0.5], [0.16, 0.16, 0.14]); f.add(body, 'cube', 'eye', [0.28, 0.24, 0.62], [0.09, 0.09, 0.08]);
    f.add(body, 'cube', 'dark', [0, -0.2, 0.58], [0.6, 0.26, 0.12]);
    for (let i = -2; i <= 2; i++) f.add(body, 'cube', 'white', [i * 0.115, -0.13, 0.65], [0.09, 0.1, 0.05]);
    return { body, spark, legs: [f.limb(-0.25, 0.5, 'dark', 'yellow', 0.5), f.limb(0.25, 0.5, 'dark', 'yellow', 0.5)], pace: 18 };
  },
};

function buildEnemy(kind, lava) {
  const f = figure(lava);
  return { ...BUILD[kind](f), root: f.root, skins: f.skins };
}

/** Draws a Horde. Figures are kept and reused, so new arrivals never cause a stutter. */
export class HordeView {
  constructor(scene) {
    this.scene = scene;
    this.spare = {}; this.used = new Map();
    this.shots = new THREE.InstancedMesh(G.shot, new THREE.MeshBasicMaterial({ color: '#ff7a2a' }), 160);
    this.shots.frustumCulled = false; this.shots.count = 0;
    this.matrix = new THREE.Matrix4();
    scene.add(this.shots);
  }
  take(e) {
    const key = e.kind + e.lava;
    const look = (this.spare[key] ??= []).pop() ?? buildEnemy(e.kind, e.lava);
    look.key = key; look.stride = 0;
    this.scene.add(look.root);
    this.used.set(e, look);
    return look;
  }
  clear() { this.update({ list: [], shots: [] }, 0, 0); }
  update(horde, dt, time) {
    for (const [e, look] of this.used) {
      if (horde.list.includes(e)) continue;
      look.root.removeFromParent();
      this.spare[look.key].push(look);
      this.used.delete(e);
    }
    for (const e of horde.list) {
      const m = this.used.get(e) ?? this.take(e), b = e.body, speed = Math.hypot(b.vx, b.vz);
      const grown = Math.min(1, Math.max(0.02, 1 - e.appear * 2));
      m.root.position.set(b.x, b.y, b.z);
      m.root.rotation.y = e.facing;
      m.root.scale.set(grown, grown * (2 - grown), grown);
      m.stride += dt * m.pace * Math.min(1, speed / 5);
      const swing = b.grounded ? Math.sin(m.stride) * Math.min(0.9, speed / 6) : 0.7;
      m.legs[0].rotation.x = swing; m.legs[1].rotation.x = -swing;
      m.body.rotation.set(Math.min(0.35, speed * 0.02) - e.flash * 3, 0, b.grounded ? Math.sin(m.stride) * 0.08 : Math.sin(time * 14 + e.phase) * 0.25);
      if (e.act === 'crouch') m.body.scale.setScalar(0.8); else m.body.scale.setScalar(1);
      let white = e.flash * 6;
      if (m.shield) m.shield.position.z = 0.72 + (e.act === 'bash' ? (e.clock < 0.5 ? -0.25 * (e.clock / 0.5) : Math.max(0, 1.1 - (e.clock - 0.5) * 3)) : 0);
      if (m.charge) m.charge.scale.setScalar(e.act === 'aim' ? 0.12 + e.clock * 0.35 : e.act === 'burst' ? 0.26 : 0.09);
      if (m.spark) {
        m.spark.scale.setScalar(0.11 + Math.random() * 0.1);
        if (e.act === 'fuse') { const k = e.clock / FUSE; m.body.scale.setScalar(1 + k * 0.45); white = Math.max(white, Math.sin(k * k * 40) > 0 ? 0.8 : 0); }
      }
      for (const s of m.skins) s.emissive.copy(s.userData.glow).addScalar(white);
    }
    this.shots.count = Math.min(160, horde.shots.length);
    for (let i = 0; i < this.shots.count; i++) { const s = horde.shots[i]; this.shots.setMatrixAt(i, this.matrix.makeRotationY(time * 9 + i).setPosition(s.x, s.y, s.z)); }
    this.shots.instanceMatrix.needsUpdate = true;
  }
}
