// What it looks like when the Atom Blossom goes off: a wall of light over the whole map, and a mushroom cloud.
// What it hurts is in arsenal.js.
import * as THREE from 'three';
import { NUKE } from './arsenal.js';

const LIFE = 7.5, STEM = 150, CAP = 330, SKIRT = 90, PUFFS = STEM + CAP + SKIRT, MOST = 2; // MOST: clouds at the same time
const HEAT = ['#fffbe0', '#ffd23f', '#ff7a1c', '#b5341c', '#5a3142', '#3a2c40'].map((c) => new THREE.Color(c)); // from white hot to cold smoke
const ease = (t) => 1 - (1 - Math.max(0, Math.min(1, t))) ** 3;

export class NukeView {
  constructor(scene) {
    this.scene = scene; this.next = 0; this.dummy = new THREE.Object3D(); this.colour = new THREE.Color(); this.clouds = [];
  }
  /** Builds everything, so that setting one off doesn't stutter. */
  prepare() {
    if (this.clouds.length) return;
    const wall = new THREE.CylinderGeometry(1, 1, 1, 48, 1, true).translate(0, 0.5, 0), puff = new THREE.IcosahedronGeometry(1, 0);
    puff.setAttribute('color', new THREE.BufferAttribute(new Float32Array(180).map((_, i) => 0.55 + 0.45 * Math.abs(Math.sin(Math.floor(i / 9) * 2.4))), 3)); // every face its own shade, so it doesn't look flat
    for (let n = 0; n < MOST; n++) {
      const smoke = new THREE.InstancedMesh(puff, new THREE.MeshBasicMaterial({ fog: false, vertexColors: true }), PUFFS);
      smoke.setColorAt(0, HEAT[0]); smoke.frustumCulled = false; smoke.visible = false;
      const glow = (colour) => new THREE.Mesh(wall, new THREE.MeshBasicMaterial({ color: colour, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
      const waves = [glow('#ffb13d'), glow('#ff5a1f')];
      this.scene.add(smoke, ...waves); for (const w of waves) w.visible = false;
      const bits = Array.from({ length: PUFFS }, () => ({ a: Math.random() * Math.PI * 2, b: Math.random() * Math.PI * 2, r: Math.sqrt(Math.random()), s: 0.6 + Math.random() * 0.8 }));
      this.clouds.push({ smoke, waves, bits, age: Infinity, at: new THREE.Vector3() });
    }
  }
  go(at) {
    this.prepare();
    const c = this.clouds[this.next]; this.next = (this.next + 1) % MOST;
    c.age = 0; c.at.set(at.x, at.y, at.z);
  }
  clear() { for (const c of this.clouds) c.age = Infinity; this.update(0); }
  update(dt) {
    for (const c of this.clouds) {
      c.age += dt;
      const { age } = c, on = age < LIFE;
      c.smoke.visible = on;
      c.waves.forEach((w, i) => { // the front that does the damage, and a slower one behind it
        const far = age * NUKE.speed * (1 - i * 0.35), k = far / NUKE.reach;
        w.visible = on && k < 1;
        if (!w.visible) return;
        w.position.copy(c.at); w.position.y -= 6;
        w.scale.set(Math.max(1, far), 14 + far * 0.12, Math.max(1, far)); w.material.opacity = 0.55 * (1 - k) * (1 - i * 0.4);
      });
      if (on) this.billow(c);
    }
  }
  billow({ smoke, bits, age, at }) {
    const d = this.dummy, up = ease(age / 3.4), high = 4 + 40 * up + age * 0.8, wide = 5 + 13 * up, end = Math.min(1, (LIFE - age) / 2.2), start = Math.min(1, age / 0.25);
    for (let i = 0; i < PUFFS; i++) {
      const p = bits[i], roll = p.b + age * (2.4 - 1.4 * up); // the cap turns inside out as it climbs
      let size, cold;
      if (i < CAP) {
        const tube = wide * 0.5 * (0.55 + 0.45 * p.r), out = wide * 0.62 + Math.cos(roll) * tube;
        d.position.set(Math.cos(p.a) * out, high + Math.sin(roll) * tube * 0.75, Math.sin(p.a) * out);
        size = wide * 0.15 * p.s; cold = 0.12 + age / 5.5 + Math.sin(roll) * 0.2 + (p.r - 0.6) * 0.15; // hotter underneath
      } else if (i < CAP + STEM) {
        const y = (i - CAP) / STEM, out = (2.2 + 2.6 * (1 - y) ** 2 + 1.4 * y) * p.r * (0.6 + 0.4 * up);
        d.position.set(Math.cos(p.a + age) * out, y * high, Math.sin(p.a + age) * out);
        size = (0.8 + 0.9 * up) * p.s; cold = 0.15 + age / 5 - y * 0.12 + (p.r - 0.6) * 0.3;
      } else {
        const out = (4 + 24 * ease(age / 2.6)) * (0.6 + 0.4 * p.r);
        d.position.set(Math.cos(p.a) * out, 0.5 + p.s * 1.2, Math.sin(p.a) * out);
        size = 1.4 * p.s * (1 - 0.4 * up); cold = 0.3 + age / 3.5 + (p.r - 0.6) * 0.3;
      }
      const h = Math.max(0, Math.min(0.999, cold)) * (HEAT.length - 1), n = Math.floor(h);
      d.position.add(at); d.rotation.set(p.a + age * 0.6, p.b, age * 0.4); d.scale.setScalar(Math.max(0.001, size * start * end)); d.updateMatrix();
      smoke.setMatrixAt(i, d.matrix); smoke.setColorAt(i, this.colour.lerpColors(HEAT[n], HEAT[n + 1], h - n));
    }
    smoke.instanceMatrix.needsUpdate = true; smoke.instanceColor.needsUpdate = true;
  }
}
