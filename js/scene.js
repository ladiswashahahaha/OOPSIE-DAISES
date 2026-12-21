// Turns a generated map into something to look at.
import * as THREE from 'three';
import { topAt } from './world.js';

const COLOURS = {
  grass: ['#8fdc62', '#b9825a'],
  yellow: ['#ffe07a', '#f2b632'],
  pink: ['#ffa3c4', '#ee6796'],
  blue: ['#9adcf5', '#4aa5d8'],
  jam: ['#ff3355', '#c4183c'],
};
const SKY_TOP = '#3fa9f5', SKY_LOW = '#d8f3ff';

/** Collects coloured four-sided faces into one mesh, which is quick to draw. */
class FaceBatch {
  positions = []; normals = []; colours = []; uvs = []; index = [];
  quad(a, b, c, d, colour) {
    const e1 = new THREE.Vector3().subVectors(c, a), e2 = new THREE.Vector3().subVectors(d, b);
    const n = e1.cross(e2);
    if (n.lengthSq() < 1e-8) return;
    n.normalize();
    const base = this.positions.length / 3;
    for (const v of [a, b, c, d]) {
      this.positions.push(v.x, v.y, v.z);
      this.normals.push(n.x, n.y, n.z);
      this.colours.push(colour.r, colour.g, colour.b);
      if (Math.abs(n.y) > 0.5) this.uvs.push(v.x / 2, v.z / 2);
      else if (Math.abs(n.x) > 0.5) this.uvs.push(v.z / 2, v.y / 2);
      else this.uvs.push(v.x / 2, v.y / 2);
    }
    this.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    g.setIndex(this.index);
    return g;
  }
}

function gridTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(40,20,80,.045)'; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64);
  g.strokeStyle = 'rgba(40,20,80,.13)'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Sky, sun and clouds: the parts that stay the same on every map. */
export function createBackdrop(scene) {
  scene.background = new THREE.Color(SKY_LOW);
  scene.fog = new THREE.Fog(SKY_LOW, 90, 330);
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(400, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(SKY_TOP) }, low: { value: new THREE.Color(SKY_LOW) } },
      vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 low; varying float h; void main(){ gl_FragColor = vec4(mix(low, top, smoothstep(0., .6, h)), 1.);\n#include <colorspace_fragment>\n}',
    }),
  );
  scene.add(sky);

  scene.add(new THREE.HemisphereLight('#e8f6ff', '#c9a5b8', 2.1));
  const sun = new THREE.DirectionalLight('#fff3d6', 2.3);
  sun.position.set(70, 110, 45);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -92, right: 92, top: 92, bottom: -92, near: 10, far: 260 });
  sun.shadow.normalBias = 0.08;
  sun.shadow.bias = -0.0004;
  sun.shadow.autoUpdate = false; // the arena never moves, so draw its shadows once
  scene.add(sun);

  const puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshLambertMaterial({ color: '#fff', emissive: '#9fb6d0', emissiveIntensity: 0.45 }), 240);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < 60; i++) {
    const a = Math.random() * Math.PI * 2, r = 20 + Math.random() * 220;
    const high = i % 4 === 0;
    const y = high ? 50 + Math.random() * 40 : -32 - Math.random() * 14;
    const far = high ? r + 60 : r;
    for (let j = 0; j < 4; j++) {
      const s = 5 + Math.random() * 7;
      m.compose(new THREE.Vector3(Math.cos(a) * far + j * 7 - 10, y + Math.random() * 3, Math.sin(a) * far + Math.random() * 8), q, new THREE.Vector3(s * 1.4, s * 0.7, s));
      puffs.setMatrixAt(i * 4 + j, m);
    }
  }
  puffs.frustumCulled = false;
  scene.add(puffs);
  return { sky, sun };
}

/** Builds the arena. Returns { group, update(time), dispose() }. */
export function buildArena(map) {
  const group = new THREE.Group();
  const batch = new FaceBatch();
  const jam = new FaceBatch();
  const edges = [];
  for (const s of map.solids) {
    const into = s.kind === 'jam' ? jam : batch;
    const [top, side] = COLOURS[s.kind].map((c) => new THREE.Color(c));
    const v = (x, y, z) => new THREE.Vector3(x, y, z);
    const t = (x, z) => v(x, topAt(s, x, z), z), u = (x, z) => v(x, s.y0, z);
    const { x0, x1, z0, z1 } = s;
    into.quad(t(x0, z0), t(x0, z1), t(x1, z1), t(x1, z0), top);
    into.quad(u(x0, z1), u(x0, z0), u(x1, z0), u(x1, z1), side);
    into.quad(u(x0, z1), u(x1, z1), t(x1, z1), t(x0, z1), side);
    into.quad(u(x1, z0), u(x0, z0), t(x0, z0), t(x1, z0), side);
    into.quad(u(x1, z1), u(x1, z0), t(x1, z0), t(x1, z1), side);
    into.quad(u(x0, z0), u(x0, z1), t(x0, z1), t(x0, z0), side);
    if (s.kind !== 'grass' && s.kind !== 'jam') {
      const loop = [t(x0, z0), t(x1, z0), t(x1, z1), t(x0, z1)];
      loop.forEach((p, i) => edges.push(p, loop[(i + 1) % 4]));
      for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) edges.push(u(x, z), t(x, z));
    }
  }
  const grid = gridTexture();
  const solid = new THREE.Mesh(batch.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, map: grid }));
  solid.castShadow = solid.receiveShadow = true;
  group.add(solid);
  const jamMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ff2040', emissiveIntensity: 0.5 });
  if (jam.index.length) group.add(new THREE.Mesh(jam.geometry(), jamMaterial));
  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(edges), new THREE.LineBasicMaterial({ color: '#4b3a72' })));

  // Jump pads: a disc with a bobbing ring.
  const discGeo = new THREE.CylinderGeometry(1.3, 1.45, 0.16, 28), ringGeo = new THREE.TorusGeometry(0.95, 0.09, 8, 28).rotateX(Math.PI / 2);
  const discMat = new THREE.MeshLambertMaterial({ color: '#7b3ff2' }), ringMat = new THREE.MeshBasicMaterial({ color: '#7dffea' });
  const rings = map.pads.map((p, i) => {
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.set(p.x, p.y + 0.08, p.z);
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.copy(disc.position);
    ring.userData = { y: p.y, phase: i * 1.7 };
    group.add(disc, ring);
    return ring;
  });

  // Little daisies in the grass (just decoration).
  const petal = new THREE.CircleGeometry(0.16, 7).rotateX(-Math.PI / 2), heart = new THREE.CircleGeometry(0.07, 6).rotateX(-Math.PI / 2);
  const petals = new THREE.InstancedMesh(petal, new THREE.MeshLambertMaterial({ color: '#fff' }), map.flowers.length);
  const hearts = new THREE.InstancedMesh(heart, new THREE.MeshLambertMaterial({ color: '#ffc21a' }), map.flowers.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), tint = new THREE.Color();
  map.flowers.forEach((f, i) => {
    q.setFromAxisAngle(up, f.turn);
    const size = new THREE.Vector3(f.size, f.size, f.size);
    petals.setMatrixAt(i, m.compose(new THREE.Vector3(f.x, 0.03, f.z), q, size));
    hearts.setMatrixAt(i, m.compose(new THREE.Vector3(f.x, 0.05, f.z), q, size));
    petals.setColorAt(i, tint.set(f.hue < 0.6 ? '#ffffff' : f.hue < 0.8 ? '#ffc1da' : '#d9c8ff'));
  });
  petals.frustumCulled = hearts.frustumCulled = false;
  group.add(petals, hearts);

  return {
    group,
    update(time) {
      for (const r of rings) {
        const k = (time * 0.9 + r.userData.phase) % 1;
        r.position.y = r.userData.y + 0.2 + k * 1.2;
        r.scale.setScalar(1 - k * 0.45);
      }
      jamMaterial.emissiveIntensity = 0.5 + Math.sin(time * 3) * 0.15;
    },
    dispose() {
      group.removeFromParent();
      group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); if (o.isInstancedMesh) o.dispose(); });
      grid.dispose();
    },
  };
}

/** Draws the map from above for the menu. */
export function drawMinimap(canvas, map) {
  const g = canvas.getContext('2d');
  const scale = canvas.width / 124, at = (v) => canvas.width / 2 + v * scale;
  g.clearRect(0, 0, canvas.width, canvas.height);
  for (const s of map.solids.slice().sort((a, b) => a.y1 - b.y1)) {
    g.fillStyle = COLOURS[s.kind][0];
    g.fillRect(at(s.x0), at(s.z0), (s.x1 - s.x0) * scale, (s.z1 - s.z0) * scale);
    if (s.kind === 'grass' || s.kind === 'jam') continue;
    g.strokeStyle = 'rgba(43,33,69,.5)';
    g.strokeRect(at(s.x0), at(s.z0), (s.x1 - s.x0) * scale, (s.z1 - s.z0) * scale);
  }
  g.fillStyle = '#7b3ff2';
  for (const p of map.pads) { g.beginPath(); g.arc(at(p.x), at(p.z), 1.5 * scale, 0, 7); g.fill(); }
}
