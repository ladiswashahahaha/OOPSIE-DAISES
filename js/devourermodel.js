// What the Devourer looks like: overlapping armour rings on a glowing gut, blades for legs,
// and a drill for a head that opens like a flower. The petals are its teeth.
import * as THREE from 'three';
import { HEAD, GIRTH, SPACING } from './devourer.js';

const PETALS = 8;
const TAU = Math.PI * 2;

/** Joins [geometry, x, y, z, rx, ry, rz] parts into one flat-shaded shape, so a whole segment is a few draws. */
function join(parts) {
  const position = [], uv = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  for (const [geometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0] of parts) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(new THREE.Euler(rx, ry, rz)), one);
    for (let i = 0; i < g.attributes.position.count; i++) {
      v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m);
      position.push(v.x, v.y, v.z); uv.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i));
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.computeVertexNormals();
  return out;
}
const tiled = (g, u, v) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v); return g; };
/** A ring lying along z: front and back radius, with some thickness. */
function shell(front, back, long, sides = 10, thick = 0.5) {
  const wall = (a, b, l) => tiled(new THREE.CylinderGeometry(a, b, l, sides, 1, true).rotateX(Math.PI / 2), Math.round((TAU * front) / 3), Math.max(1, Math.round(l / 3)));
  const lip = (r, z, turn) => tiled(new THREE.RingGeometry(r - thick, r, sides, 1).rotateZ(Math.PI / 2).rotateY(turn), 2, 2).translate(0, 0, z);
  return [[wall(front, back, long)], [lip(front, long / 2, 0)], [lip(back, -long / 2, Math.PI)]];
}
/** A curved blade, pointing up +y from its root and bending towards -z. */
function blade(length, width, bend) {
  const parts = [];
  let y = 0, z = 0, turn = 0;
  for (let i = 0; i < 3; i++) {
    const w0 = width * (1 - i * 0.3), w1 = i === 2 ? 0.02 : width * (1 - (i + 1) * 0.3), l = length / 3;
    const g = new THREE.CylinderGeometry(w1 * 0.7, w0 * 0.7, l * 1.04, 4).rotateY(Math.PI / 4).scale(0.38, 1, 1);
    parts.push([g, 0, y + Math.cos(turn) * l / 2, z - Math.sin(turn) * l / 2, -turn]);
    y += Math.cos(turn) * l; z -= Math.sin(turn) * l; turn += bend;
  }
  return parts;
}
/** Puts parts around the body: turned about z, starting at the top. */
const around = (parts, angle, radius, tiltX = 0) => join([[join(parts).rotateX(tiltX).translate(0, radius, 0).rotateZ(angle)]]);

export class DevourerView {
  constructor(scene, tiles) {
    this.root = new THREE.Group(); this.root.visible = false; scene.add(this.root);
    const side = THREE.DoubleSide;
    const metal = (tile, color) => new THREE.MeshLambertMaterial({ map: tiles[tile].map, color, side });
    // Two sets: armour that has just been hit lights up on its own.
    const set = (lit) => {
      const M = { plate: metal('plates', '#f2f6e6'), rivets: metal('rivets', '#cfd8c4'), dark: metal('vent', '#a8b0a4'), bone: metal('concrete', '#fffbe0'), hazard: metal('hazard', '#f0f0c8'), flesh: metal('cracked', '#ff3b4a') };
      for (const m of Object.values(M)) m.emissive.set(lit ? '#a8b890' : '#0d1a10'); // never quite lost in the dark
      return { ...M, gut: new THREE.MeshBasicMaterial({ map: tiles.acid.map, color: lit ? '#ffffff' : '#a8d890', side }) };
    };
    this.sets = [set(false), set(true)];
    this.throat = new THREE.MeshBasicMaterial({ map: tiles.acid.map, color: '#f4ffb0', side });
    this.eyes = new THREE.MeshBasicMaterial({ color: '#ff2a1a' });

    // One segment: gut and spine that always show, armour that can be knocked off, two legs.
    const L = SPACING;
    const gut = join([[tiled(new THREE.CylinderGeometry(GIRTH * 0.7, GIRTH * 0.7, L * 1.06, 10, 1, true).rotateX(Math.PI / 2), 5, 2)], [tiled(new THREE.SphereGeometry(GIRTH * 0.8, 8, 6), 5, 3)]]);
    const ribs = join([...shell(GIRTH * 0.84, GIRTH * 0.8, 0.5, 10, 0.7).map((p) => [p[0].translate(0, 0, 1.7)]), ...shell(GIRTH * 0.84, GIRTH * 0.8, 0.5, 10, 0.7).map((p) => [p[0].translate(0, 0, -1.5)]),
      ...Array.from({ length: 5 }, (_, i) => [new THREE.BoxGeometry(0.5, 0.5, L).translate(0, GIRTH * 0.78, 0).rotateZ((i / 5) * TAU)])]);
    const armour = join(shell(GIRTH * 0.98, GIRTH * 1.2, L * 0.62, 10));
    const collar = join(shell(GIRTH * 0.88, GIRTH * 1.0, L * 0.3, 10).map((p) => [p[0].translate(0, 0, L * 0.4)]));
    const spikes = join([0, 0.62, -0.62].map((a) => [around(blade(a ? 2.4 : 3.6, a ? 1.1 : 1.7, 0.5), a, GIRTH * 1.02, -0.5)]));
    const leg = join([[join(blade(4.4, 1, 0.55)).rotateX(-0.5)]]);
    this.parts = { gut, ribs, armour, collar, spikes, leg };

    // Head parts.
    const H = HEAD;
    const skull = join([...shell(H * 0.86, H * 1.02, 2.6, 12).map((p) => [p[0].translate(0, 0, -1.2)]), ...shell(H * 0.98, H * 0.7, 2.2, 12).map((p) => [p[0].translate(0, 0, -3.4)])]);
    const band = join(shell(H * 0.92, H * 0.95, 0.7, 12).map((p) => [p[0].translate(0, 0, 0.4)]));
    const crown = join(Array.from({ length: 5 }, (_, i) => [around(blade(i === 2 ? 5 : 3.8, 1.8, 0.45), (i - 2) * 0.5, H * 0.9, -0.95)]));
    const gullet = join([[tiled(new THREE.CylinderGeometry(H * 0.8, H * 0.32, 4.4, 12, 1, true).rotateX(Math.PI / 2), 6, 2).translate(0, 0, -1.6)], [tiled(new THREE.CircleGeometry(H * 0.34, 10), 2, 2).translate(0, 0, -3.7)]]);
    const teeth = (r, n, l) => join(Array.from({ length: n }, (_, i) => [join([[new THREE.ConeGeometry(0.3, l, 4), 0, -l / 2, 0, 0, 0, Math.PI]]).translate(0, r, 0).rotateZ((i / n) * TAU)]));
    const eye = join([-2, -1, 1, 2].map((i) => [new THREE.BoxGeometry(0.95, 0.42, 0.7).translate(0, H * 0.98, 0.1).rotateZ(i * 0.36)]));
    // A petal: a broad plate with a hooked tip, lying along +z, hinged at its root.
    const half = Math.PI / PETALS * 1.02, wide = (H * 0.92) * Math.tan(half) * 2;
    const plank = (w0, w1, l, thick) => { const g = new THREE.BoxGeometry(1, thick, l), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (p.getZ(i) > 0 ? w1 : w0)); return tiled(g, 1, 2); };
    const outer = join([[plank(wide, wide * 0.74, 3, 0.5), 0, 0, 1.5], [plank(wide * 0.74, 0.1, 3.4, 0.5), 0, -0.75, 4.42, 0.46]]);
    const lining = join([[plank(wide * 0.86, wide * 0.62, 2.9, 0.12), 0, -0.32, 1.6], [plank(wide * 0.62, 0.08, 3, 0.12), 0, -1.05, 4.3, 0.46]]);
    const fang = join([1, 2.2, 3.4].flatMap((z) => [-1, 1].map((s) => [new THREE.ConeGeometry(0.24, 1.1, 4).rotateX(Math.PI), s * (wide * 0.32 - z * 0.13), -0.7 - (z > 3 ? 0.35 : 0), z])));
    const ridge = join([[new THREE.BoxGeometry(0.35, 0.5, 3.2), 0, 0.4, 1.6]]);
    this.headParts = { skull, band, crown, gullet, eye, outer, lining, fang, ridge, rings: [teeth(H * 0.74, 14, 1.7), teeth(H * 0.58, 11, 1.5), teeth(H * 0.42, 8, 1.2)] };

    this.heads = [0, 1].map((n) => this.makeHead(n ? 0.86 : 1));
    this.segments = Array.from({ length: 18 }, () => this.makeSegment());
    this.root.traverse((o) => { o.frustumCulled = false; });

    const pool = (n, make) => Array.from({ length: n }, () => { const o = make(); o.visible = false; scene.add(o); return o; });
    const glob = new THREE.IcosahedronGeometry(0.95, 1), bolt = new THREE.IcosahedronGeometry(0.62, 0);
    this.blobs = pool(40, () => new THREE.Mesh(glob, this.throat));
    const boltMat = new THREE.MeshBasicMaterial({ color: '#eaff7a', fog: false });
    this.bolts = new THREE.InstancedMesh(bolt, boltMat, 220); this.bolts.count = 0; this.bolts.frustumCulled = false; scene.add(this.bolts);
    const disc = tiled(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), 2, 2);
    this.puddles = pool(24, () => new THREE.Mesh(disc, this.throat));
    // The line a charge will follow, and the air rushing into its mouth.
    this.lineMat = new THREE.MeshBasicMaterial({ color: '#ff3a1a', transparent: true, opacity: 0.5, depthWrite: false, fog: false });
    this.lines = pool(2, () => new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).rotateX(Math.PI / 2), this.lineMat));
    this.chevrons = pool(2, () => new THREE.Group());
    for (const c of this.chevrons) for (let i = 0; i < 9; i++) c.add(new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.6, 4).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd23f', fog: false })));
    this.streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.07, 1), new THREE.MeshBasicMaterial({ color: '#d8ffb0', transparent: true, opacity: 0.7 }), 90);
    this.streaks.count = 0; this.streaks.frustumCulled = false; scene.add(this.streaks);
    this.gusts = Array.from({ length: 90 }, () => ({ k: Math.random(), a: Math.random() * TAU, b: Math.random(), l: 14 + Math.random() * 26 }));
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(); this.f = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0); this.r = new THREE.Vector3();
    this.basis = new THREE.Matrix4();
  }
  makeSegment() {
    const g = new THREE.Group(), M = this.sets[0], P = this.parts;
    const add = (geometry, mat, to = g) => { const o = new THREE.Mesh(geometry, M[mat]); o.userData.mat = mat; to.add(o); return o; };
    add(P.gut, 'gut'); add(P.ribs, 'dark');
    const shellGroup = new THREE.Group(); g.add(shellGroup);
    add(P.armour, 'plate', shellGroup); add(P.collar, 'rivets', shellGroup); add(P.spikes, 'bone', shellGroup);
    const legs = [-1, 1].map((s) => { const l = add(P.leg, 'bone'); l.position.set(s * GIRTH * 0.86, -GIRTH * 0.45, 0); return l; });
    this.root.add(g);
    return { g, shell: shellGroup, legs, lit: 0 };
  }
  makeHead(size) {
    const g = new THREE.Group(), M = this.sets[0], P = this.headParts;
    const add = (geometry, mat, to = g) => { const o = new THREE.Mesh(geometry, M[mat] ?? this[mat]); if (M[mat]) o.userData.mat = mat; to.add(o); return o; };
    add(P.skull, 'plate'); add(P.band, 'hazard'); add(P.crown, 'bone'); add(P.gullet, 'throat'); add(P.eye, 'eyes');
    const rings = P.rings.map((r, i) => { const o = add(r, 'bone'); o.position.z = 0.1 - i * 1.15; return o; });
    const petals = Array.from({ length: PETALS }, (_, i) => {
      const turn = new THREE.Group(), hinge = new THREE.Group();
      turn.rotation.z = ((i + 0.5) / PETALS) * TAU; hinge.position.set(0, HEAD * 0.86, 0.6);
      add(P.outer, i % 2 ? 'rivets' : 'plate', hinge); add(P.lining, 'flesh', hinge); add(P.fang, 'bone', hinge); add(P.ridge, 'hazard', hinge);
      turn.add(hinge); g.add(turn);
      return hinge;
    });
    g.scale.setScalar(size);
    this.root.add(g);
    return { g, rings, petals, lit: 0, spin: 0 };
  }
  /** Points a group along a direction, keeping its back up (or outwards when it goes straight up). */
  point(g, at, dir, outX, outZ) {
    const f = this.f.set(dir.x, dir.y, dir.z);
    const up = this.up.set(0, 1, 0);
    if (Math.abs(f.y) > 0.75) { const k = (Math.abs(f.y) - 0.75) / 0.25; up.set(outX * k, 1 - k, outZ * k); if (up.lengthSq() < 0.01) up.set(1, 0, 0); }
    const r = this.r.crossVectors(up, f).normalize();
    up.crossVectors(f, r);
    g.quaternion.setFromRotationMatrix(this.basis.makeBasis(r, up, f));
    g.position.set(at.x, at.y, at.z);
  }
  light(thing, on) {
    if (thing.lit === +on) return;
    thing.lit = +on;
    thing.g.traverse((o) => { if (o.userData.mat) o.material = this.sets[+on][o.userData.mat]; });
  }

  update(boss, dt, time) {
    this.root.visible = !!boss && boss.up > 0;
    const worms = boss?.worms ?? [], parts = worms.flatMap((w) => w.segments);
    this.blobs.forEach((o, i) => { const b = boss?.blobs[i]; o.visible = !!b; if (b) { o.position.set(b.x, b.y, b.z); o.rotation.set(time * 5 + i, time * 4, 0); } });
    this.puddles.forEach((o, i) => {
      const b = boss?.puddles[i];
      o.visible = !!b;
      if (b) { o.position.set(b.x, b.y + 0.04 + i * 0.002, b.z); o.scale.setScalar(b.r * Math.min(1, b.life * 1.5, (6.15 - b.life) * 6)); }
    });
    const bolts = boss?.bolts ?? [];
    this.bolts.count = Math.min(220, bolts.length);
    for (let i = 0; i < this.bolts.count; i++) this.bolts.setMatrixAt(i, this.m.makeRotationY(time * 9 + i).setPosition(bolts[i].x, bolts[i].y, bolts[i].z));
    this.bolts.instanceMatrix.needsUpdate = true;
    this.warnOfCharges(worms, time);
    this.blow(boss, dt);
    if (!this.root.visible) return;

    this.heads.forEach((h, n) => {
      const w = worms[n];
      h.g.visible = !!w;
      if (!w) return;
      const shiver = w.mouth * 0.05;
      this.point(h.g, w, w.dir, 0, 0);
      h.spin += dt * (1.5 + (w.job ? 9 : 0) + boss.wind * 8);
      h.rings.forEach((r, i) => { r.rotation.z = h.spin * (i % 2 ? -1 : 1) * (1 + i * 0.25); });
      // Closed the petals meet in a point; open they fold right back.
      h.petals.forEach((p, i) => { p.rotation.x = 0.36 - w.mouth * (1.75 + 0.12 * Math.sin(time * 9 + i)) + Math.sin(time * 40 + i * 2) * shiver; });
      if (w.job && !w.mouth) h.g.rotateZ(h.spin * 0.5); // drilling
      this.light(h, w.flash > boss.time);
    });
    this.segments.forEach((s, i) => {
      const p = parts[i];
      s.g.visible = !!p && !p.gone;
      if (!s.g.visible) return;
      const out = Math.hypot(p.x, p.z) || 1;
      this.point(s.g, p, p.dir, p.x / out, p.z / out);
      s.shell.visible = p.plating > 0;
      s.g.scale.setScalar(1 + Math.sin(time * 3 - i * 0.7) * 0.025);
      s.legs.forEach((l, k) => { l.rotation.set(-0.2 + Math.sin(time * 11 - i * 0.9 + k * 0.6) * 0.45, 0, (k ? -1 : 1) * 2.0); });
      this.light(s, p.flash > boss.time);
    });
    const rage = boss.enraged ? 0.5 + 0.5 * Math.sin(time * 11) : 0;
    for (const s of this.sets) s.gut.map.offset.y = -Math.floor(time * 12) / 32;
    this.sets[0].gut.color.setRGB(0.55 + rage * 0.9, 0.85, 0.45);
    this.eyes.color.set(rage > 0.5 ? '#ffffff' : '#ff2a1a');
  }
  /** A flashing red line, with arrows, along the way a charge is going to go. */
  warnOfCharges(worms, time) {
    this.lines.forEach((line, n) => {
      const j = worms[n]?.job, on = j?.kind === 'charge' && !j.bitten, arrows = this.chevrons[n];
      line.visible = arrows.visible = !!on;
      if (!on) return;
      const { from, to } = j, long = Math.hypot(to.x - from.x, to.z - from.z);
      line.position.set((from.x + to.x) / 2, from.y, (from.z + to.z) / 2); line.lookAt(to.x, to.y, to.z);
      const w = 0.35 + 0.25 * Math.sin(time * 26); line.scale.set(w, w, long);
      arrows.children.forEach((c, i) => {
        const k = ((i / 9) + time * 0.9) % 1;
        c.position.set(from.x + (to.x - from.x) * k, from.y, from.z + (to.z - from.z) * k); c.lookAt(to.x, to.y, to.z);
      });
    });
    this.lineMat.color.set(Math.sin(time * 26) > 0 ? '#ff3a1a' : '#ffd23f');
  }
  /** Streaks of air being dragged down its throat. */
  blow(boss, dt) {
    const w = boss?.head, on = boss?.wind > 0;
    this.streaks.count = on ? this.gusts.length : 0;
    if (!on) return;
    const f = this.f.set(w.dir.x, w.dir.y, w.dir.z), r = this.r.crossVectors(this.up.set(0, 1, 0), f).normalize(), u = this.up.crossVectors(f, r);
    this.q.setFromRotationMatrix(this.basis.makeBasis(r, u, f));
    this.gusts.forEach((g, i) => {
      g.k -= dt * (0.7 + (1 - g.k) * 1.6);
      if (g.k <= 0) Object.assign(g, { k: 1, a: Math.random() * TAU, b: Math.random() });
      const out = 1.5 + g.k * (4 + g.b * 12), a = g.a + (1 - g.k) * 2;
      this.p.set(w.x, w.y, w.z).addScaledVector(f, 1 + g.k * g.l).addScaledVector(r, Math.cos(a) * out).addScaledVector(u, Math.sin(a) * out);
      this.streaks.setMatrixAt(i, this.m.compose(this.p, this.q, this.s.set(1, 1, 1 + (1 - g.k) * 4)));
    });
    this.streaks.instanceMatrix.needsUpdate = true;
  }
}
