// What moves in the Reaper's graveyard: dead trees, a candle on every grave, fog along the ground, and the ones below trying to get out.
// Looks only. Nothing here can be touched.
import * as THREE from 'three';
import { Sculpt, bend, skin } from './sculpt.js';

const REACHING = 14, MIST = 5;

/** Where it stood it died. n: which one, so no two are the same. */
function sculptTree(n) {
  const s = new Sculpt(12), odd = (i) => { const v = Math.sin((i + n * 17) * 57.3) * 931.7; return v - Math.floor(v); }, bark = { tint: '#4a4058', cell: 'sinew', shade: [0.5, 1.1] };
  s.joint('tree', null, [0, 0, 0]);
  let i = 0;
  const grow = (from, way, long, wide, left) => {
    const to = [from[0] + way[0] * long, from[1] + way[1] * long, from[2] + way[2] * long];
    s.limb(from, to, [[-0.03, wide, wide], [0.5, wide * 0.72, wide * 0.8], [1.02, left ? wide * 0.66 : 0.03, left ? wide * 0.66 : 0.03]], bark);
    if (!left) return;
    for (let k = 0; k < (left > 2 ? 3 : 2); k++) { const a = odd(i++) * 6.28, up = 0.15 + odd(i++) * 0.6, x = way[0] * 0.5 + Math.sin(a) * 0.85, y = up, z = way[2] * 0.5 + Math.cos(a) * 0.85, l = Math.hypot(x, y, z); grow(to, [x / l, y / l, z / l], long * (0.55 + odd(i++) * 0.25), wide * 0.6, left - 1); }
  };
  grow([0, -0.2, 0], [0.12, 0.99, 0.05], 3.4, 0.8, 3);
  for (let k = 0; k < 5; k++) { const a = k * 1.26; s.limb([0, 0.5, 0], [Math.sin(a) * 1.2, -0.1, Math.cos(a) * 1.2], [[0, 0.5, 0.5], [1, 0.05, 0.05]], bark); }
  return s.finish();
}
/** An arm out of the ground. */
function sculptArm() {
  const s = new Sculpt(16), bone = { tint: '#b8a888', cell: 'bone', shade: [0.5, 1.1] };
  s.joint('arm', null, [0, 0, 0]);
  s.limb([0.05, -0.8, 0], [0.04, 0.75, 0], [[0, 0.13, 0.13], [0.5, 0.08, 0.08], [1, 0.12, 0.12]], bone); s.limb([-0.06, -0.8, 0], [-0.04, 0.75, 0], [[0, 0.11, 0.11], [0.5, 0.07, 0.07], [1, 0.1, 0.1]], bone);
  s.joint('hand', 'arm', [0, 0.75, 0]);
  s.box([0.26, 0.24, 0.12], { ...bone, at: [0, 0.1, 0] });
  for (let i = 0; i < 5; i++) { const x = -0.12 + i * 0.06; s.joint('finger' + i, 'hand', [x, 0.2, 0], [0, 0, -x * 2.6]); s.limb([0, 0, 0], [0, 0.22, 0.03], [[0, 0.07, 0.07], [1, 0.055, 0.055]], bone); s.limb([0, 0.22, 0.03], [0, 0.42, 0.12], [[0, 0.06, 0.06], [1, 0.012, 0.012]], bone); }
  return s.finish();
}
/** Soft blotches that fit together at the edges. */
function blotches() {
  const n = 64, data = new Uint8Array(n * n * 4), wave = (x, y, a, b, c) => Math.sin(((x * a + y * b) / n) * Math.PI * 2 + c);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = 0.5 + 0.2 * (wave(x, y, 1, 2, 0) + wave(x, y, 3, -1, 2) + wave(x, y, -2, 3, 4) * 0.7 + wave(x, y, 5, 4, 1) * 0.5), i = (y * n + x) * 4; data.fill(255, i, i + 3); data[i + 3] = Math.max(0, Math.min(255, Math.floor(v * 6) * 42)); }
  const t = new THREE.DataTexture(data, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.needsUpdate = true;
  return t;
}

export class Haunts {
  constructor(scene) { this.scene = scene; this.root = null; }
  build(map) {
    const root = this.root = new THREE.Group(), dead = skin({ rim: '#5a78a8' }), arm = sculptArm(), trees = [0, 1, 2].map(sculptTree);
    map.trees.forEach(({ x, z }, i) => { const { root: t } = trees[i % 3](dead); t.position.set(x, 0, z); t.rotation.y = i * 1.9; t.scale.setScalar(1 + (i % 4) * 0.14); root.add(t); });
    this.arms = Array.from({ length: REACHING }, (_, i) => { const g = map.graves[(i * 5) % map.graves.length], a = arm(dead); a.root.position.set(g.x, 0, g.z); a.root.rotation.y = i * 2.3; a.root.scale.setScalar(1.7); root.add(a.root); return a; });
    const n = map.graves.length, m = new THREE.Matrix4();
    const wax = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.12, 0.4, 6).translate(0, 0.2, 0), new THREE.MeshLambertMaterial({ color: '#c8b48c' }), n);
    this.flames = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.12).scale(0.8, 1.8, 0.8), new THREE.MeshBasicMaterial({ color: '#ff5a2a', fog: false }), n);
    map.graves.forEach(({ candle: c }, i) => wax.setMatrixAt(i, m.makeTranslation(c.x, 0, c.z)));
    this.graves = map.graves; this.m = m; wax.frustumCulled = this.flames.frustumCulled = false; root.add(wax, this.flames);
    const soft = blotches();
    this.mist = Array.from({ length: MIST }, (_, i) => { const map2 = soft.clone(); map2.needsUpdate = true; const o = new THREE.Mesh(new THREE.PlaneGeometry(86, 86).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: map2, color: '#5f7f9c', transparent: true, opacity: 0.17, depthWrite: false })); o.position.y = 0.28 + i * 0.22; root.add(o); return o; });
    this.scene.add(root);
  }
  update(map, boss, time) {
    const here = map.boss === 'reaper';
    if (here && !this.root) this.build(map);
    if (!this.root) return;
    this.root.visible = here;
    if (!here) return;
    const gloom = boss?.gloom ?? 0.25, lit = Math.max(0, 1 - gloom * gloom * 1.1), wild = boss?.state === 'raise' || gloom > 0.7 ? 1 : 0;
    this.graves.forEach(({ candle: c }, i) => { const k = lit * (0.85 + 0.25 * Math.sin(time * 13 + i * 5) * Math.sin(time * 7.3 + i)); this.m.makeScale(k, k * 1.1, k).setPosition(c.x, 0.56, c.z); this.flames.setMatrixAt(i, this.m); });
    this.flames.instanceMatrix.needsUpdate = true;
    this.arms.forEach(({ root, joints: j }, i) => {
      const up = wild ? 1 : Math.max(0, Math.sin(time * 0.35 + i * 1.7)), grip = 0.5 + 0.5 * Math.sin(time * (2 + wild * 5) + i * 2);
      root.visible = up > 0.02; root.position.y = -1.6 + up * 1.75; root.rotation.x = Math.sin(time * 1.3 + i) * 0.2; root.rotation.z = Math.sin(time * 1.7 + i * 3) * 0.2;
      bend(j.hand, Math.sin(time * 2.1 + i) * 0.4); for (let n = 0; n < 5; n++) bend(j['finger' + n], grip * 1.2);
    });
    this.mist.forEach((o, i) => { o.material.map.offset.set(time * 0.006 * (i % 2 ? 1 : -1) + i * 0.3, time * 0.004 * (i - 2) + i * 0.17); o.material.color.set('#5f7f9c').multiplyScalar(1 - gloom * 0.7); });
  }
}
