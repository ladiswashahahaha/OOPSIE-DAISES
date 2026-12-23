// What the Landlord and the Overseer have in common to look at: shockwaves, bullets, thrown lumps, lightning and beams.
import * as THREE from 'three';

const BOLTS = 320;

export class BossView {
  /** look: { ring, bolt, core }: the colours of what it leaves in the world. blob: the geometry of what it throws, and its material. */
  constructor(scene, { ring, bolt, core }, blob) {
    this.root = new THREE.Group(); this.root.visible = false; scene.add(this.root);
    const pool = (n, make) => Array.from({ length: n }, () => { const o = make(); o.visible = false; o.frustumCulled = false; scene.add(o); return o; });
    const flat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1, side: THREE.DoubleSide, fog: opacity < 1 });
    this.flat = flat;
    const hoop = new THREE.CylinderGeometry(1, 1.02, 1, 48, 1, true).translate(0, 0.5, 0), ringMat = flat(ring, 0.75), lipMat = flat(core);
    this.rings = pool(14, () => { const g = new THREE.Group(); const lip = new THREE.Mesh(hoop, lipMat); lip.scale.y = 0.16; g.add(new THREE.Mesh(hoop, ringMat), lip); for (const o of g.children) o.frustumCulled = false; return g; });
    const shell = new THREE.IcosahedronGeometry(0.5, 0);
    this.bolts = new THREE.InstancedMesh(shell, flat(bolt), BOLTS); this.cores = new THREE.InstancedMesh(shell, new THREE.MeshBasicMaterial({ color: core, fog: false, depthTest: true }), BOLTS);
    for (const m of [this.bolts, this.cores]) { m.count = 0; m.frustumCulled = false; scene.add(m); }
    this.bolts.material.side = THREE.BackSide; // a dark-edged glow behind a bright middle
    this.blobs = blob ? pool(24, blob) : [];
    const column = new THREE.CylinderGeometry(1, 1, 60, 6, 1, true).translate(0, 30, 0), strikeMat = flat(core), haloMat = flat(ring, 0.4);
    this.strikes = pool(24, () => { const g = new THREE.Group(); g.add(new THREE.Mesh(column, strikeMat), new THREE.Mesh(column, haloMat)); for (const o of g.children) o.frustumCulled = false; return g; });
    this.tube = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
    this.beamMats = [flat(core), flat(bolt, 0.4)];
    for (const m of [...this.beamMats, strikeMat, haloMat]) m.side = THREE.FrontSide; // standing in one must not blind you
    this.pool = pool; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(); this.e = new THREE.Euler();
  }
  /** A beam that starts at its own middle and points along +z. */
  beam() { const g = new THREE.Group(); g.add(new THREE.Mesh(this.tube, this.beamMats[0]), new THREE.Mesh(this.tube, this.beamMats[1])); for (const o of g.children) o.frustumCulled = false; return g; }
  aim(beam, from, dir, length, width, live, time) {
    beam.visible = true;
    beam.position.set(from.x, from.y, from.z); beam.lookAt(from.x + dir.x, from.y + dir.y, from.z + dir.z);
    const w = live ? width * (1 + Math.sin(time * 45) * 0.1) : 0.05 + 0.03 * Math.sin(time * 30);
    beam.children[0].scale.set(w * 0.7, w * 0.7, length); beam.children[1].scale.set(w * 1.35, w * 1.35, length);
  }
  /** A boss that was dead already is all bones and cold light. */
  bleach(on) {
    this.skins ??= (() => { const all = new Set(); this.root.traverse((o) => { if (o.material?.userData.bleach) all.add(o.material); }); return all; })();
    for (const m of this.skins) m.userData.bleach.value = on ? 1 : 0;
  }
  air(boss, time) {
    if (boss) this.bleach(boss.borrowed);
    if (boss?.borrowed) boss = null; // whoever raised it has all it throws
    this.rings.forEach((o, i) => { const w = boss?.waves[i]; o.visible = !!w; if (w) { o.position.set(w.x, w.y, w.z); o.scale.set(w.r, 1.1, w.r); } });
    this.blobs.forEach((o, i) => { const b = boss?.blobs[i]; o.visible = !!b; if (b) { o.position.set(b.x, b.y, b.z); o.rotation.set(time * 4 + i, time * 3, i); } });
    this.strikes.forEach((o, i) => {
      const s = boss?.strikes[i], late = s ? s.t - s.time : -1;
      o.visible = !!s && (late >= 0 || s.t > s.time - 0.25);
      if (!o.visible) return;
      const w = late < 0 ? 0.06 : s.radius * 0.55 * Math.max(0, 1 - late / 0.3);
      o.position.set(s.x, s.y, s.z); o.rotation.y = i + Math.floor(time * 30); o.children[0].scale.set(w * 0.6, 1, w * 0.6); o.children[1].scale.set(w * 1.6, 1, w * 1.6);
    });
    const shots = boss?.bolts ?? [], n = this.bolts.count = this.cores.count = Math.min(BOLTS, shots.length);
    this.q.setFromEuler(this.e.set(time * 5, time * 7, 0));
    for (let i = 0; i < n; i++) {
      this.p.set(shots[i].x, shots[i].y, shots[i].z);
      this.bolts.setMatrixAt(i, this.m.compose(this.p, this.q, this.s.setScalar(1.45))); this.cores.setMatrixAt(i, this.m.compose(this.p, this.q, this.s.setScalar(0.95)));
    }
    if (n) this.bolts.instanceMatrix.needsUpdate = this.cores.instanceMatrix.needsUpdate = true; // nothing to send when nothing flies
  }
}
