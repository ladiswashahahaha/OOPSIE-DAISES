// Petals, tracers and explosions. All reused from fixed pools, so firing never stutters.
import * as THREE from 'three';

const BITS = 500, TRACERS = 48, BLASTS = 8;

export class Effects {
  constructor(scene) {
    this.bits = Array.from({ length: BITS }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), spin: new THREE.Euler(), size: 1 }));
    this.bitMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 6, 5).scale(1, 0.35, 0.65), new THREE.MeshLambertMaterial(), BITS);
    this.bitMesh.frustumCulled = false;
    for (let i = 0; i < BITS; i++) this.bitMesh.setColorAt(i, new THREE.Color('#fff'));
    this.nextBit = 0;
    this.tracers = Array.from({ length: TRACERS }, () => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 1), new THREE.MeshBasicMaterial({ color: '#fff6b0', transparent: true }));
      mesh.visible = false; scene.add(mesh);
      return { mesh, life: 0 };
    });
    this.nextTracer = 0;
    this.blasts = Array.from({ length: BLASTS }, () => {
      const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, depthWrite: false }));
      mesh.visible = false; scene.add(mesh);
      return { mesh, life: 0, radius: 1 };
    });
    this.nextBlast = 0;
    scene.add(this.bitMesh);
    this.colour = new THREE.Color(); this.matrix = new THREE.Matrix4(); this.quat = new THREE.Quaternion(); this.scale = new THREE.Vector3();
  }
  burst(at, colours, count, speed, size = 1) {
    for (let i = 0; i < count; i++) {
      const n = this.nextBit; this.nextBit = (n + 1) % BITS;
      const b = this.bits[n];
      b.life = 0.5 + Math.random() * 0.6;
      b.p.set(at.x, at.y, at.z);
      b.v.randomDirection().multiplyScalar(speed * (0.4 + Math.random() * 0.8)); b.v.y += speed * 0.4;
      b.spin.set(Math.random() * 6, Math.random() * 6, 0);
      b.size = size * (0.7 + Math.random() * 0.7);
      this.bitMesh.setColorAt(n, this.colour.set(colours[i % colours.length]));
    }
    this.bitMesh.instanceColor.needsUpdate = true;
  }
  tracer(from, to) {
    const t = this.tracers[this.nextTracer]; this.nextTracer = (this.nextTracer + 1) % TRACERS;
    t.mesh.position.lerpVectors(from, to, 0.5);
    t.mesh.lookAt(to);
    t.mesh.scale.set(1, 1, from.distanceTo(to));
    t.mesh.visible = true; t.life = 0.07;
  }
  blast(at, radius) {
    const b = this.blasts[this.nextBlast]; this.nextBlast = (this.nextBlast + 1) % BLASTS;
    b.mesh.position.copy(at); b.mesh.visible = true; b.life = 0.28; b.radius = radius;
    this.burst(at, ['#ff6b9d', '#ffd23f', '#ffffff', '#ff8c42'], 45, 12, 1.8);
  }
  update(dt) {
    this.bits.forEach((b, i) => {
      if (b.life > 0) {
        b.life -= dt;
        b.v.y -= 14 * dt; b.v.multiplyScalar(1 - 1.8 * dt);
        b.p.addScaledVector(b.v, dt);
        b.spin.x += dt * 7; b.spin.y += dt * 5;
      }
      this.scale.setScalar(b.life > 0 ? b.size * Math.min(1, b.life * 4) : 0);
      this.bitMesh.setMatrixAt(i, this.matrix.compose(b.p, this.quat.setFromEuler(b.spin), this.scale));
    });
    this.bitMesh.instanceMatrix.needsUpdate = true;
    for (const t of this.tracers) {
      if (!t.mesh.visible) continue;
      t.life -= dt; t.mesh.material.opacity = Math.max(0, t.life / 0.07); t.mesh.visible = t.life > 0;
    }
    for (const b of this.blasts) {
      if (!b.mesh.visible) continue;
      b.life -= dt;
      const k = 1 - Math.max(0, b.life / 0.28);
      b.mesh.scale.setScalar(b.radius * (0.25 + 0.75 * Math.sqrt(k)));
      b.mesh.material.opacity = 0.75 * (1 - k); b.mesh.visible = b.life > 0;
    }
  }
}
