// Debris, tracers and air blasts. All reused from fixed pools, so firing never stutters.
import * as THREE from 'three';

const BITS = 700, TRACERS = 48, BLASTS = 12, BOOMS = 14, WARNINGS = 24, RETURNED = 24, PUFFS = 640;
const FIRE = ['#ffd86a', '#ff9a24', '#ff5a14', '#c02a0c', '#300a08'].map((c) => new THREE.Color(c)); // from the muzzle to the end of the flame

export class Effects {
  constructor(scene) {
    this.bits = Array.from({ length: BITS }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), spin: new THREE.Euler(), size: 1 }));
    this.bitMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), new THREE.MeshLambertMaterial({ emissive: '#442222' }), BITS);
    this.bitMesh.frustumCulled = false;
    for (let i = 0; i < BITS; i++) this.bitMesh.setColorAt(i, new THREE.Color('#fff'));
    this.nextBit = 0;
    this.tracers = Array.from({ length: TRACERS }, () => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 1), new THREE.MeshBasicMaterial({ color: '#ffc04a', transparent: true }));
      mesh.visible = false; scene.add(mesh);
      return { mesh, life: 0 };
    });
    this.nextTracer = 0;
    this.blasts = Array.from({ length: BLASTS }, () => {
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(1, 0.09, 4, 14), new THREE.MeshBasicMaterial({ color: '#8fe6ff', transparent: true, depthWrite: false }));
      mesh.visible = false; scene.add(mesh);
      return { mesh, life: 0, range: 1, from: new THREE.Vector3(), dir: new THREE.Vector3() };
    });
    this.nextBlast = 0;
    this.booms = Array.from({ length: BOOMS }, () => {
      const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
      mesh.visible = false; scene.add(mesh);
      return { mesh, life: 0, radius: 1 };
    });
    this.nextBoom = 0;
    const edge = new THREE.RingGeometry(0.9, 1, 24).rotateX(-Math.PI / 2), disc = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2);
    this.warnings = Array.from({ length: WARNINGS }, () => {
      const group = new THREE.Group(), fill = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ color: '#ff2a10', transparent: true, opacity: 0.45, depthWrite: false }));
      group.add(new THREE.Mesh(edge, new THREE.MeshBasicMaterial({ color: '#ffd23f' })), fill);
      group.visible = false; scene.add(group);
      return { group, fill, life: 0, time: 1 };
    });
    this.nextWarning = 0;
    // Parried shots: white-hot darts with a streak behind them.
    this.returned = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.3).scale(1, 1, 3.4), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }), RETURNED);
    this.returned.frustumCulled = false; this.returned.count = 0;
    // Fire. It adds light instead of covering things, so you can see what you are burning through it.
    this.puffs = Array.from({ length: PUFFS }, () => ({ age: 1, life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), size: 1, turn: 0 }));
    this.puffMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), PUFFS);
    this.puffMesh.frustumCulled = false; this.puffMesh.count = 0; this.nextPuff = 0;
    this.puffMesh.setColorAt(0, new THREE.Color('#fff'));
    this.dummy = new THREE.Object3D(); this.tail = new THREE.Vector3();
    scene.add(this.bitMesh, this.returned, this.puffMesh);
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
  tracer(from, to, colour = '#ffc04a') {
    const t = this.tracers[this.nextTracer]; this.nextTracer = (this.nextTracer + 1) % TRACERS;
    t.mesh.position.lerpVectors(from, to, 0.5);
    t.mesh.lookAt(to);
    t.mesh.scale.set(1, 1, from.distanceTo(to));
    t.mesh.material.color.set(colour);
    t.mesh.visible = true; t.life = 0.07;
  }
  /** The railgun: a thick beam that hangs in the air for a moment, with sparks wound round it. */
  rail(from, to, colour) {
    const t = this.tracers[this.nextTracer], far = Math.min(90, from.distanceTo(to)), dir = to.clone().sub(from).normalize(), side = new THREE.Vector3(-dir.z, 0, dir.x).normalize(), up = side.clone().cross(dir);
    this.tracer(from, to, '#ffffff'); t.mesh.scale.x = t.mesh.scale.y = 3.2; t.life = 0.2;
    for (let i = 0; i < far * 1.6; i++) {
      const a = i * 0.7, at = from.clone().addScaledVector(dir, i / 1.6).addScaledVector(side, Math.cos(a) * 0.3).addScaledVector(up, Math.sin(a) * 0.3);
      this.burst(at, [colour, '#ffffff'], 1, 0.9, 0.7);
    }
    this.burst(to, [colour, '#ffffff'], 26, 12, 1.3);
  }
  /** Three rings that fly out and widen, showing the reach of an air blast. */
  airBlast(from, dir, range, colour = '#8fe6ff') {
    for (let i = 0; i < 3; i++) {
      const b = this.blasts[this.nextBlast]; this.nextBlast = (this.nextBlast + 1) % BLASTS;
      b.mesh.material.color.set(colour); b.from.copy(from); b.dir.copy(dir); b.range = range * (0.45 + i * 0.275);
      b.mesh.position.copy(from);
      b.mesh.lookAt(b.mesh.position.clone().add(dir));
      b.life = 0.3;
    }
    for (let i = 0; i < 26; i++) {
      const n = this.nextBit;
      this.burst(from, ['#ffffff', colour, '#c8c6d8'], 1, 3, 0.8);
      this.bits[n].v.addScaledVector(dir, 14 + Math.random() * 16);
      this.bits[n].life *= 0.5;
    }
  }
  /** A scythe goes by: a bright arc from left to right. */
  slash(from, dir, range) {
    const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize(), at = (a, r) => from.clone().addScaledVector(dir, Math.cos(a) * r).addScaledVector(side, Math.sin(a) * r).add(new THREE.Vector3(0, a * 0.35, 0));
    for (let i = 0; i < 9; i++) {
      const a = -1.15 + i * 0.255;
      this.tracer(at(a, range * 0.8), at(a + 0.27, range * 0.8), i % 2 ? '#ffffff' : '#d8ff8a');
      this.burst(at(a, range * 0.8), ['#ffffff', '#d8ff8a'], 1, 3, 0.6);
    }
  }
  /** One lick of a flamethrower, from the muzzle to where the fire ends. carry: the speed of whoever holds it. every: seconds between licks. */
  flame(from, end, carry = { vx: 0, vy: 0, vz: 0 }, every = 0.1) {
    for (let i = 0; i < 26; i++) {
      const p = this.puffs[this.nextPuff]; this.nextPuff = (this.nextPuff + 1) % PUFFS;
      p.age = Math.random() * every; // spread out, so it is a stream and not a row of clouds
      p.life = 0.32 + Math.random() * 0.2;
      p.v.subVectors(end, from);
      const reach = p.v.length();
      p.v.add(this.tail.randomDirection().multiplyScalar(reach * 0.26 * Math.sqrt(Math.random()))).multiplyScalar((0.75 + Math.random() * 0.3) / p.life);
      p.v.x += carry.vx; p.v.y += carry.vy; p.v.z += carry.vz;
      p.p.copy(from).addScaledVector(p.v, p.age);
      p.size = (0.12 + 0.045 * reach) * (0.5 + Math.random() * 0.8);
      p.turn = Math.random() * 6;
    }
  }
  /** A crooked line of light through some points. */
  lightning(points) {
    for (let i = 1; i < points.length; i++) {
      const a = new THREE.Vector3(points[i - 1].x, points[i - 1].y, points[i - 1].z), b = new THREE.Vector3(points[i].x, points[i].y, points[i].z), bends = Math.min(7, 2 + Math.floor(a.distanceTo(b) / 4));
      let last = a;
      for (let k = 1; k <= bends; k++) {
        const next = a.clone().lerp(b, k / bends);
        if (k < bends) next.add(new THREE.Vector3().randomDirection().multiplyScalar(0.55));
        this.tracer(last, next, k % 2 ? '#ffffff' : '#c08aff');
        last = next;
      }
      this.burst(b, ['#ffffff', '#b06aff'], 8, 6, 0.8);
    }
  }
  explode(at, radius) {
    const b = this.booms[this.nextBoom]; this.nextBoom = (this.nextBoom + 1) % BOOMS;
    b.mesh.position.copy(at); b.mesh.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    b.radius = radius; b.life = 0.4;
  }
  /** A circle on the ground that fills up until something lands there. */
  warn(at, radius, seconds) {
    const w = this.warnings[this.nextWarning]; this.nextWarning = (this.nextWarning + 1) % WARNINGS;
    w.group.position.set(at.x, at.y + 0.07, at.z); w.group.scale.set(radius, 1, radius);
    w.life = w.time = seconds;
  }
  /** Takes back the warning for something that won't land after all. */
  unwarn(at) { for (const w of this.warnings) if (Math.hypot(w.group.position.x - at.x, w.group.position.z - at.z) < 0.01) w.life = 0; }
  /** Draws the shots in a Returned list. */
  showReturned(list, dt = 0) {
    this.returned.count = Math.min(RETURNED, list.length);
    for (let i = 0; i < this.returned.count; i++) {
      const s = list[i], d = this.dummy;
      d.position.set(s.x, s.y, s.z); d.scale.setScalar(s.big ? 2.2 : 1);
      d.lookAt(s.x + s.dir.x, s.y + s.dir.y, s.z + s.dir.z); d.updateMatrix();
      this.returned.setMatrixAt(i, d.matrix);
      if (dt > 0) this.tracer(this.tail.copy(d.position).addScaledVector(s.dir, -Math.min(5, s.flown)), d.position);
    }
    this.returned.instanceMatrix.needsUpdate = true;
  }
  burnPuffs(dt) {
    let n = 0;
    for (const p of this.puffs) {
      if (p.age >= p.life) continue;
      p.age += dt; p.p.addScaledVector(p.v, dt); p.p.y += dt * 1.2 * (p.age / p.life);
      const k = Math.min(1, p.age / p.life), d = this.dummy, step = k * (FIRE.length - 1), from = Math.min(FIRE.length - 2, Math.floor(step));
      d.position.copy(p.p); d.rotation.set(p.turn + k * 3, p.turn * 2, k * 2); d.scale.setScalar(p.size * (0.15 + 0.85 * k)); d.updateMatrix();
      this.puffMesh.setMatrixAt(n, d.matrix);
      this.puffMesh.setColorAt(n++, this.colour.lerpColors(FIRE[from], FIRE[from + 1], step - from));
    }
    this.puffMesh.count = n;
    this.puffMesh.instanceMatrix.needsUpdate = true; this.puffMesh.instanceColor.needsUpdate = true;
  }
  clearWarnings() { for (const w of this.warnings) w.life = 0; }
  update(dt) {
    for (const b of this.booms) {
      b.life -= dt;
      b.mesh.visible = b.life > 0;
      if (b.life <= 0) continue;
      const k = 1 - b.life / 0.4;
      b.mesh.scale.setScalar(b.radius * (0.35 + 0.65 * Math.sqrt(k)));
      b.mesh.material.color.set(k < 0.2 ? '#ffffff' : k < 0.5 ? '#ffd23f' : '#ff4a1a');
      b.mesh.material.opacity = 0.85 * (1 - k);
    }
    for (const w of this.warnings) {
      w.life -= dt;
      w.group.visible = w.life > 0;
      if (w.life > 0) { const k = 1 - w.life / w.time; w.fill.scale.set(k, 1, k); }
    }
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
    this.burnPuffs(dt);
    for (const t of this.tracers) {
      if (!t.mesh.visible) continue;
      t.life -= dt; t.mesh.material.opacity = Math.min(1, t.life / 0.07); t.mesh.visible = t.life > 0;
    }
    for (const b of this.blasts) {
      b.life -= dt;
      b.mesh.visible = b.life > 0;
      if (b.life <= 0) continue;
      const k = 1 - b.life / 0.3, out = Math.sqrt(k) * b.range;
      b.mesh.position.copy(b.from).addScaledVector(b.dir, 0.8 + out);
      b.mesh.scale.setScalar(0.3 + out * 0.42);
      b.mesh.material.opacity = 0.9 * (1 - k);
    }
  }
}
