// What lies around in the nightmare: the shiny thing in the middle, wilted daisies, and the machines
// that grew here before you and broke. The dead map itself is drawn by scene.js.
import * as THREE from 'three';
import { PlayerFigure, DEAD } from './playermodel.js';
import { skin } from './sculpt.js';
import { buildDaisy } from './targets.js';

const BODIES = 5, DAISIES = 13;

export class NightmareView {
  constructor(scene) { this.scene = scene; this.group = null; this.laid = null; }
  build() {
    const g = this.group = new THREE.Group();
    this.scene.add(g);
    this.bodies = Array.from({ length: BODIES }, () => { const f = new PlayerFigure(null, DEAD, skin({ rim: '#3a3846' })); g.add(f.root); return f; });
    this.daisies = Array.from({ length: DAISIES }, () => {
      const { root, head } = buildDaisy();
      root.traverse((o) => { if (o.material?.color) { o.material = o.material.clone(); o.material.color.multiplyScalar(o.material.isMeshBasicMaterial ? 0.08 : 0.4); } });
      g.add(root);
      return { root, head };
    });
    // One living daisy: the only thing here that still has its colours.
    this.shiny = new THREE.Group(); g.add(this.shiny);
    const gold = new THREE.MeshBasicMaterial({ color: '#ffd84a' }), white = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide });
    this.flower = new THREE.Group(); this.shiny.add(this.flower);
    this.flower.add(new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6).scale(1, 1, 0.6), gold));
    const petal = new THREE.CircleGeometry(0.2, 6).scale(0.62, 1.15, 1).translate(0, 0.32, 0);
    for (let i = 0; i < 9; i++) { const p = new THREE.Mesh(petal, white); p.rotation.z = (i / 9) * Math.PI * 2; p.rotation.x = 0.15; this.flower.add(p); }
    const glow = (width, tall, strength) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(width, width, tall, 16, 1, true).translate(0, tall / 2, 0), new THREE.ShaderMaterial({ // soft at the edges and fading as it goes up
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, uniforms: { k: { value: strength } },
        vertexShader: 'varying float soft; void main(){ vec3 n = normalize(normalMatrix * normal); vec4 v = modelViewMatrix * vec4(position, 1.); soft = pow(abs(dot(normalize(n.xz), normalize(v.xz))), 2.) * (1. - uv.y); gl_Position = projectionMatrix * v; }',
        fragmentShader: 'uniform float k; varying float soft; void main(){ gl_FragColor = vec4(vec3(1., .74, .16) * soft * k, 1.); }',
      }));
      m.userData.strength = strength;
      this.shiny.add(m);
      return m;
    };
    this.beams = [glow(1.1, 70, 0.45), glow(0.3, 70, 0.7)];
    this.lamp = new THREE.PointLight('#ffd890', 60, 16, 1.6); this.lamp.position.y = 1.6; this.shiny.add(this.lamp);
  }
  clear() { if (this.group) this.group.visible = false; this.laid = null; }
  update(dream, dt, time) {
    if (!dream.graves.length) { if (this.laid) this.clear(); return; }
    if (!this.group) this.build();
    this.group.visible = true;
    if (this.laid !== dream.graves) {
      this.laid = dream.graves;
      const lay = (list, from, put) => list.forEach((it, i) => { const s = dream.graves[from + i], root = it.root; root.visible = !!s; if (s) put(it, s); });
      lay(this.bodies, 0, (f, s) => { for (let i = 0; i < 30; i++) f.update({ x: s.x, y: s.y, z: s.z, vx: 0, vy: 0, vz: 0, grounded: true, sliding: false, height: 1.8 }, { yaw: s.turn, down: 1 }, 0.1, 0); f.joints.armR.rotation.set(0.5, 0, -1.3); f.joints.armL.rotation.set(-0.3, 0, 1.5); f.joints.foreR.rotation.set(-0.5, 0, 0); f.joints.foreL.rotation.set(-0.9, 0, 0); });
      lay(this.daisies, BODIES, ({ root, head }, s) => { root.position.set(s.x, s.y, s.z); root.rotation.set(0, s.turn, 0.12 * Math.sin(s.turn * 3)); head.rotation.set(1.25, 0, 0.3 * Math.sin(s.turn)); head.position.y = Math.min(head.position.y, 1.12); head.position.z = 0.3; });
    }
    const { shiny } = dream;
    this.shiny.visible = !!shiny;
    if (!shiny) return;
    this.shiny.position.set(shiny.x, shiny.y, shiny.z);
    this.flower.position.y = 1.35 + Math.sin(time * 1.8) * 0.1; this.flower.rotation.set(-0.15, time * 0.9, 0);
    this.beams.forEach((b, i) => { b.material.uniforms.k.value = b.userData.strength * (0.8 + 0.2 * Math.sin(time * (2 + i))); });
  }
}
