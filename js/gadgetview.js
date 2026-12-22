// Draws the special equipment: what floats around you, and the rings when something goes off.
import * as THREE from 'three';
import { buildGear } from './parts.js';
import { floatSpot, petalFade } from './gadgets.js';

const BOOMS = { // colour, how it spreads, and whether it hugs the ground
  sonic: { colours: ['#ffffff', '#4f8dff', '#1c3fd0'], rings: 3 },
  quake: { colours: ['#ffe9b0', '#ff7a2a', '#8a5a34'], rings: 2, flat: true },
  needles: { colours: ['#ffffff', '#e9d9a8', '#5fae2e'], rings: 1, flat: true },
  pop: { colours: ['#ffffff', '#ff5fa8', '#a01860'], rings: 1 },
  pumpkin: { colours: ['#ffffff', '#ffb13d', '#f07a1a'], rings: 3 },
};
const POOL = 16, LAST = 0.45;

export class GadgetView {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group);
    const many = (id, n) => Array.from({ length: n }, () => { const g = buildGear(id); g.visible = false; this.group.add(g); return g; });
    this.bottles = many('perfume', 3); this.bees = many('bee', 3); this.petals = many('petals', 1);
    this.petals[0].userData.material.transparent = true;
    const ring = new THREE.TorusGeometry(1, 0.035, 5, 28);
    this.rings = Array.from({ length: POOL }, () => {
      const mesh = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      mesh.visible = false; scene.add(mesh);
      return { mesh, life: 0, wait: 0, radius: 1, colours: null };
    });
    this.next = 0; this.eyes = new THREE.Vector3();
  }
  /** Rings that rush outwards. look: a name from BOOMS. */
  boom(at, radius, look) {
    const { colours, rings, flat } = BOOMS[look];
    for (let i = 0; i < rings; i++) {
      const r = this.rings[this.next]; this.next = (this.next + 1) % POOL;
      Object.assign(r, { life: LAST, wait: i * 0.07, radius: radius * (1 - i * 0.16), colours });
      r.mesh.position.set(at.x, at.y, at.z);
      if (flat) r.mesh.rotation.set(Math.PI / 2, 0, 0); else r.mesh.rotation.set(Math.PI / 2 + (i - 1) * 0.55, (i - 1) * 0.6, 0);
    }
  }
  /** has: { time, bottles: [how full], stings: [one per bee], petals: 0 to 1 }. at: the player's feet. pitch: how far the player looks up (or down, below 0). */
  update(dt, has, at, yaw, near = 1, pitch = 0) {
    const { time } = has;
    const put = (g, kind, n, size) => { const s = floatSpot(kind, n, time, at, yaw, near); g.position.set(s.x, s.y, s.z); g.scale.setScalar(size); };
    this.bottles.forEach((g, i) => {
      const full = has.bottles[i];
      g.visible = full !== undefined && full > 0.08;
      if (!g.visible) return;
      put(g, 'bottle', i, full >= 1 ? 0.85 : 0.3 + full * 0.35); // grows back small, then snaps to full size
      g.rotation.y = time * 1.4 + i;
      g.userData.material.userData.pulse.value = full >= 1 ? 1.2 + Math.sin(time * 5) * 0.5 : 0.2;
    });
    this.bees.forEach((g, i) => {
      g.visible = i < has.stings.length;
      if (!g.visible) return;
      put(g, 'bee', i, 0.65);
      g.rotation.set(0, yaw + Math.PI + Math.sin(time * 1.7 + i) * 0.4, Math.sin(time * 40 + i) * 0.12);
    });
    const [p] = this.petals;
    p.visible = has.petals > 0.08;
    if (p.visible) { p.position.set(at.x, at.y + 0.35, at.z); p.rotation.set(-Math.PI / 2, 0, time * 1.6); p.scale.setScalar((has.petals >= 1 ? 5 : 1 + has.petals * 2.5) * (near < 1 ? 0.7 : 1)); p.userData.material.opacity = petalFade(pitch); }
    for (const r of this.rings) {
      if (r.life <= 0) { r.mesh.visible = false; continue; }
      if ((r.wait -= dt) > 0) continue;
      r.life -= dt;
      const k = 1 - Math.max(0, r.life) / LAST;
      r.mesh.visible = r.life > 0;
      r.mesh.scale.setScalar(r.radius * (0.15 + 0.85 * (1 - (1 - k) ** 3)));
      r.mesh.material.color.set(r.colours[k < 0.2 ? 0 : k < 0.6 ? 1 : 2]);
      r.mesh.material.opacity = 1 - k * k;
    }
  }
  clear() { for (const r of this.rings) r.life = 0; this.update(0, { time: 0, bottles: [], stings: [], petals: 0 }, { x: 0, y: 0, z: 0 }, 0); }
}
