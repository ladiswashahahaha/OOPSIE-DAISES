// What the Demolisher looks like: scorched plates bolted over a body of glowing lava.
import * as THREE from 'three';
import { BODY, SCALE, DEPTH, BEAM } from './demolisher.js';

/** A box whose texture repeats to keep the pixels the same size everywhere. */
function block(w, h, d, tile = 3, stretch = 1) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const sizes = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) { const [a, b] = sizes[Math.floor(i / 4)]; uv.setXY(i, (uv.getX(i) * a) / tile, (uv.getY(i) * b) / tile); }
  return g.scale(1, 1, 1 / stretch);
}

export class DemolisherView {
  constructor(scene, tiles) {
    this.root = new THREE.Group();
    this.root.visible = false;
    scene.add(this.root);
    const metal = (tile, color) => { const m = new THREE.MeshLambertMaterial({ map: tiles[tile].map, color }); return m; };
    this.metals = { plate: metal('plates', '#c0b0c4'), rivets: metal('rivets', '#a89cb4'), rib: metal('panel', '#c4b8cc'), dark: metal('vent', '#988ca0'), hazard: metal('hazard', '#d8c8b0') };
    this.lava = new THREE.MeshBasicMaterial({ map: tiles.lava.map });
    this.eyeMat = new THREE.MeshBasicMaterial({ color: '#ffd23f' });
    this.throat = new THREE.MeshBasicMaterial({ color: '#ff8a1f' });
    const M = this.metals;
    const add = (parent, size, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const o = new THREE.Mesh(block(...size), mat);
      o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
      parent.add(o);
      return o;
    };
    const both = (size, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { for (const s of [-1, 1]) add(this.torso, size, mat, x * s, y, z, rx, ry * s, rz * s); };

    // Torso: a lava core that shows between the plates.
    const t = this.torso = new THREE.Group(); this.root.add(t);
    add(t, [14, 24, 9], this.lava, 0, 4, 0);
    add(t, [18, 7, 9.4], this.lava, 0, 13.6, 0);
    both([6.4, 5.4, 3], M.plate, 3.6, 13.6, 4.6, -0.1, 0.12, 0.05);
    both([5.6, 3.6, 2.6], M.rivets, 3.3, 8.4, 4.6, 0, 0.1);
    both([5.2, 3.2, 2.4], M.rib, 3.1, 4.3, 4.6, 0, 0.1);
    both([5.2, 5, 2.4], M.plate, 3.1, -0.7, 4.6, 0, 0.1);
    both([3, 9, 8], M.rib, 7.4, 8.2, 0, 0, 0, -0.08);
    both([3, 10, 8], M.plate, 7.2, -2, 0);
    add(t, [16, 9, 2.4], M.plate, 0, 13, -4.8); add(t, [14, 18, 2], M.rib, 0, -1, -4.6);
    this.core = add(t, [2.6, 2.6, 1], this.throat, 0, 11, 5.6, 0, 0, Math.PI / 4);
    add(t, [4.4, 1, 1.6], M.hazard, 0, 17.4, 5); add(t, [12, 2.4, 8], M.rivets, 0, 17.6, 0);

    // Shoulders with chimneys, which double as mortars.
    for (const s of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(12 * s, 15, 0); g.rotation.z = -0.12 * s; t.add(g);
      add(g, [7.4, 6.4, 8.4], this.lava, 0, 0, 0);
      add(g, [8.6, 3, 9.6], M.plate, 0.2 * s, 2.6, 0); add(g, [8.4, 2.4, 9.4], M.rivets, 0.2 * s, -0.5, 0);
      add(g, [8, 1, 9.8], M.hazard, 0.2 * s, -2.6, 0);
      for (const z of [-2.4, 1.6]) { add(g, [2.4, 5, 2.4], M.rib, 0.6 * s, 6, z); add(g, [1.8, 0.5, 1.8], this.throat, 0.6 * s, 8.4, z); }
      add(g, [1.6, 4, 1.6], M.dark, 4.6 * s, 3.4, -2, 0, 0, -0.6 * s); add(g, [1.6, 3, 1.6], M.dark, 4.6 * s, 2.6, 2.4, 0, 0, -0.8 * s);
    }

    // Head.
    const h = this.head = new THREE.Group(); h.position.set(0, 21, 2.4); t.add(h);
    add(h, [3.6, 4, 3.6], M.dark, 0, -3, -0.6);
    add(h, [6, 5, 5.4], this.lava, 0, 0.6, 0);
    add(h, [7, 2.2, 6.4], M.plate, 0, 3, 0); add(h, [7.4, 1, 2], M.rivets, 0, 1.9, 2.7, 0.35);
    for (const s of [-1, 1]) {
      add(h, [1.2, 5.4, 5.6], M.rib, 3.4 * s, 0.4, 0);
      add(h, [2, 1.2, 2.2], M.rivets, 1.9 * s, -0.5, 2.5, 0, 0.15 * s);
      add(h, [1.7, 0.75, 0.6], this.eyeMat, 1.55 * s, 0.75, 2.8, 0, 0, 0.22 * s);
      add(h, [1.1, 4.4, 1.3], M.dark, 3.6 * s, 4.6, -0.6, 0, 0, -0.45 * s); // horns
      add(h, [0.8, 2.6, 1], M.dark, 5 * s, 7.2, -0.6, 0, 0, 0.1 * s);
    }
    // A hatch on top of the head: a molten shaft under two doors that swing open.
    add(h, [2.6, 0.3, 2.6], this.throat, 0, 4.15, 0);
    this.doors = [-1, 1].map((s) => {
      const door = new THREE.Group(); door.position.set(1.6 * s, 4.3, 0); h.add(door);
      add(door, [1.6, 0.5, 3.4], M.hazard, -0.8 * s, 0.1, 0);
      return door;
    });
    add(h, [4, 1.8, 0.5], this.throat, 0, -1.9, 2.5);
    this.jaw = new THREE.Group(); this.jaw.position.set(0, -1.4, -0.6); h.add(this.jaw);
    add(this.jaw, [6, 1.6, 5.4], M.plate, 0, -1.2, 1.3);
    for (let i = -2; i <= 2; i++) { add(this.jaw, [0.6, 1, 0.5], M.rivets, i * 1.05, 0, 3.7); add(h, [0.6, 0.9, 0.5], M.rivets, i * 1.05, -1.35, 3.1); }

    // Arms: stretchy pistons between shoulder, elbow and fist, wherever those are.
    this.arms = [-1, 1].map(() => {
      const part = (w, mat, cuffs) => {
        const g = new THREE.Group(); this.root.add(g);
        const tube = (x, y, z, ww, hh, long, mat2) => { // drawn 16 m long, then squashed to 1, so stretching looks right
          const o = new THREE.Mesh(block(ww, hh, long * 16, 3, 16), mat2); o.position.set(x, y, z); g.add(o);
        };
        tube(0, 0, 0, w * 0.7, w * 0.7, 1, this.lava);
        for (const [x, y, ww, hh] of [[0, w * 0.42, w, w * 0.3], [0, -w * 0.42, w, w * 0.3], [w * 0.42, 0, w * 0.3, w * 0.44], [-w * 0.42, 0, w * 0.3, w * 0.44]]) {
          for (const z of cuffs) tube(x, y, z, ww, hh, 0.27, mat);
        }
        return g;
      };
      const upper = part(3.4, M.rib, [-0.33, 0, 0.33]), lower = part(4, M.plate, [-0.33, 0, 0.33]);
      const elbow = new THREE.Mesh(new THREE.IcosahedronGeometry(2.4, 1), M.rivets); this.root.add(elbow);
      const fist = new THREE.Group(); this.root.add(fist);
      add(fist, [4.8, 4, 4.2], this.lava, 0, 0, 0);
      add(fist, [5.6, 1.6, 5], M.plate, 0, 1.8, 0); add(fist, [5.4, 4.6, 1.4], M.rivets, 0, 0, -2);
      for (let i = 0; i < 4; i++) { add(fist, [1.15, 2, 1.6], M.rib, -1.95 + i * 1.3, 0.6, 2.3); add(fist, [1.15, 1.6, 3], M.dark, -1.95 + i * 1.3, -1.5, 1); }
      add(fist, [5.8, 0.6, 1.2], M.hazard, 0, 2.5, 1.4);
      return { upper, lower, elbow, fist };
    });
    for (const o of [this.torso, ...this.arms.flatMap((a) => [a.elbow, a.fist])]) o.scale.setScalar(SCALE);
    this.root.traverse((o) => { o.frustumCulled = false; });

    const ringMat = new THREE.MeshBasicMaterial({ map: tiles.lava.map.clone(), side: THREE.DoubleSide });
    ringMat.map.repeat.set(24, 0.5);
    this.rings = Array.from({ length: 10 }, () => {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.03, 1, 48, 1, true).translate(0, 0.5, 0), ringMat);
      ring.visible = false; ring.frustumCulled = false; scene.add(ring);
      return ring;
    });
    this.blobs = Array.from({ length: 40 }, () => {
      const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 1), this.lava);
      blob.visible = false; scene.add(blob);
      return blob;
    });
    const tube = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
    this.beamMap = tiles.lava.map.clone(); this.beamMap.repeat.set(3, 12);
    this.beam = new THREE.Group(); this.beam.visible = false; scene.add(this.beam);
    this.beamCore = new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ map: this.beamMap, color: '#fff0b0', side: THREE.DoubleSide }));
    this.beamGlow = new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ color: '#ff6a1f', transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }));
    this.beam.add(this.beamCore, this.beamGlow);
    // The warning: a flashing exclamation mark over its head and a thin line where the beam will go.
    this.alert = new THREE.Group(); this.alert.visible = false; scene.add(this.alert);
    const alertMat = this.alertMat = new THREE.MeshBasicMaterial({ color: '#ffd23f', fog: false });
    add(this.alert, [1.7, 5, 1.7], alertMat, 0, 5.4, 0); add(this.alert, [1.7, 1.5, 1.7], alertMat, 0, 1.2, 0);
    add(this.alert, [0.25, 60, 0.25], alertMat, 0, 38, 0);
    for (const o of [this.beamCore, this.beamGlow, ...this.alert.children]) o.frustumCulled = false;
    this.v = new THREE.Vector3(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3();
  }

  stretch(part, from, to) {
    part.position.lerpVectors(from, to, 0.5);
    part.lookAt(to);
    part.scale.set(SCALE, SCALE, Math.max(0.1, from.distanceTo(to)));
  }
  update(boss, dt, time) {
    this.root.visible = !!boss && boss.up > 0.01;
    this.rings.forEach((ring, i) => {
      const w = boss?.waves[i];
      ring.visible = !!w;
      if (w) { ring.position.set(w.x, w.y, w.z); ring.scale.set(w.r, 1.15, w.r); }
    });
    this.blobs.forEach((blob, i) => {
      const b = boss?.blobs[i];
      blob.visible = !!b;
      if (b) { blob.position.set(b.x, b.y, b.z); blob.rotation.set(time * 5 + i, time * 4, 0); }
    });
    const beam = boss?.beam, warning = !!beam && boss.clock < BEAM.warn;
    this.alert.visible = warning;
    if (warning) {
      this.alert.position.set(beam.from.x, beam.from.y + 2, beam.from.z);
      this.alert.rotation.y = time * 3;
      this.alertMat.color.set(Math.sin(time * 25) > 0 ? '#ffd23f' : '#ff2a10');
    }
    this.beam.visible = !!beam?.live;
    if (this.beam.visible) {
      const { from, dir, length } = beam, wobble = 1 + Math.sin(time * 40) * 0.08;
      this.beam.position.set(from.x, from.y - 0.5, from.z);
      this.beam.lookAt(from.x + dir.x, from.y - 0.5 + dir.y, from.z + dir.z);
      this.beamCore.scale.set(BEAM.width * wobble, BEAM.width * wobble, length);
      this.beamGlow.scale.set(BEAM.width * 1.5 / wobble, BEAM.width * 1.5 / wobble, length);
      this.beamMap.offset.y = -Math.floor(time * 60) / 16;
    }
    if (!this.root.visible) return;
    this.doors.forEach((door, i) => { door.rotation.z = (i ? -1 : 1) * boss.hatch * 1.9; });

    const base = boss.lava - (1 - boss.up) * DEPTH, breathe = Math.sin(time * 1.4) * 0.25;
    this.torso.position.set(boss.x, base + breathe, boss.z);
    this.torso.rotation.set(0, boss.yaw, 0);
    this.head.rotation.set((0.22 - boss.mouth * 0.35) * (1 - boss.hatch) + Math.sin(time * 1.1) * 0.03, Math.sin(time * 0.7) * 0.08, 0);
    this.jaw.rotation.x = boss.mouth * 0.75;
    boss.fists.forEach((f, i) => {
      const arm = this.arms[i], s = f.side;
      const shoulder = boss.place({ x: BODY.shoulder.x * s, y: BODY.shoulder.y + breathe, z: BODY.shoulder.z });
      const from = this.a.set(shoulder.x, shoulder.y, shoulder.z), to = this.b.set(f.x, f.y, f.z);
      const elbow = this.v;
      if (boss.arm?.fist === f && boss.arm.elbow) elbow.copy(boss.arm.elbow);
      else { // bend outwards and up
        const reach = from.distanceTo(to), bend = Math.max(2, 17 - reach * 0.28);
        elbow.lerpVectors(from, to, 0.5);
        elbow.x += Math.cos(boss.yaw) * s * bend; elbow.z -= Math.sin(boss.yaw) * s * bend; elbow.y += bend * 0.4;
      }
      this.stretch(arm.upper, from, elbow); this.stretch(arm.lower, elbow, to);
      arm.elbow.position.copy(elbow);
      arm.fist.position.copy(to);
      arm.fist.lookAt(to.multiplyScalar(2).sub(elbow));
    });
    const rage = boss.enraged ? 0.5 + 0.5 * Math.sin(time * 12) : 0;
    this.lava.color.setRGB(1 + rage * 1.2 + boss.flash * 4, 1 + rage * 0.5 + boss.flash * 4, 1 + boss.flash * 4);
    this.eyeMat.color.set(boss.enraged ? '#ffffff' : '#ffd23f');
    for (const m of Object.values(this.metals)) m.emissive.setRGB(boss.flash * 2.2 + rage * 0.12, boss.flash * 1.6, boss.flash * 1.4);
  }
}
