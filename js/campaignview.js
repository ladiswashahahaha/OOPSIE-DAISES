// What the campaign adds to a map: doors, screens and signs, the other AIs in their chairs, guns to pick up, things to
// smash, the lift at the end, and the dark that comes after you. campaign.js decides what happens; this shows it.
import * as THREE from 'three';
import { build, GLOW, MATTE, shapeOf, writing } from './officemodels.js';
import { buildGun } from './gunmodels.js';
import { WorksView } from './worksview.js';

const YOLK = '#ffc21a', TICKS = 48, DARKS = 150;
const ease = (k) => k * k * (3 - 2 * k);
const noise = (n) => { const v = Math.sin(n * 78.233) * 43758.5453; return v - Math.floor(v); };

/** A box with tiles on it that keep their size. */
function plated(tiles, name, w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), { uv, normal } = g.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (Math.abs(normal.getX(i)) > 0.5 ? d : w) / 2.5, uv.getY(i) * (Math.abs(normal.getY(i)) > 0.5 ? d : h) / 2.5);
  return new THREE.Mesh(g, tiles[name]);
}

export class CampaignView {
  constructor(scene, tiles, sheet) {
    Object.assign(this, { scene, tiles, sheet });
    this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group);
    this.map = null; this.own = []; this.works = new WorksView(tiles); this.group.add(this.works.root);
    this.red = new THREE.MeshBasicMaterial({ color: '#ff3a2a' }); this.green = new THREE.MeshBasicMaterial({ color: '#86dd36' }); this.yolk = new THREE.MeshBasicMaterial({ color: YOLK });
    this.beam = new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    // The lift: a frame with light in it.
    this.exit = new THREE.Group();
    const post = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); this.exit.add(b); return b; };
    const steel = new THREE.MeshLambertMaterial({ color: '#5b586e' });
    for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) { post(0.3, 3.6, 0.3, x, 1.8, z, steel); post(0.1, 3.4, 0.1, x * 0.88, 1.8, z * 0.88, this.yolk); }
    post(3.4, 0.3, 3.4, 0, 3.7, 0, steel); post(3.1, 0.06, 3.1, 0, 0.05, 0, this.yolk); this.light = post(2.6, 3.5, 2.6, 0, 1.85, 0, this.beam);
    this.group.add(this.exit);
    // Where you have to stay: a ring that fills up.
    this.ticks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.07, 0.16), new THREE.MeshBasicMaterial(), TICKS); this.ticks.frustumCulled = false; this.group.add(this.ticks);
    // The dark: a wall of black blocks with thin hot edges, that swallows whatever is behind you.
    this.dark = new THREE.Group();
    this.lumps = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#08060c', fog: false }), DARKS); this.lumps.frustumCulled = false;
    this.edges = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ff3fa0', fog: false }), DARKS); this.edges.frustumCulled = false;
    const sheet2 = new THREE.Mesh(new THREE.PlaneGeometry(90, 70), new THREE.MeshBasicMaterial({ color: '#050308', side: THREE.DoubleSide, fog: false })); sheet2.position.z = -3.5;
    this.dark.add(this.lumps, this.edges, sheet2); this.group.add(this.dark);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.at = new THREE.Vector3(); this.size = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0); this.tint = new THREE.Color();
  }
  clear() {
    this.works.clear(); this.map = null; this.group.visible = false;
    for (const thing of this.own) { thing.removeFromParent?.(); thing.dispose?.(); thing.texture?.dispose(); }
    this.own = []; this.doors = new Map(); this.friends = []; this.guns = new Map(); this.locks = new Map(); this.trayAt = null;
  }
  put(thing) { this.group.add(thing); this.own.push(thing); return thing; }

  /** A new map: everything that stands still, once. */
  furnish(map) {
    this.clear(); this.map = map; this.group.visible = true;
    this.works.build(map);
    const kinds = {};
    for (const p of map.props ?? []) (kinds[p.kind] ??= []).push(p);
    for (const [kind, places] of Object.entries(kinds)) shapeOf(kind).forEach((shape, lit) => {
      if (!shape) return;
      const mesh = new THREE.InstancedMesh(shape, lit ? GLOW : MATTE, places.length);
      places.forEach((p, i) => mesh.setMatrixAt(i, this.m.makeRotationY(p.yaw + Math.PI).setPosition(p.x, p.y, p.z)));
      mesh.frustumCulled = false; this.group.add(mesh); this.own.push({ removeFromParent: () => mesh.removeFromParent(), dispose: () => mesh.dispose() });
    });
    for (const s of map.signs ?? []) {
      const texture = writing(s.text, s.w, s.h, s.look), paint = s.look === 'big' ? new THREE.MeshBasicMaterial({ map: texture }) : new THREE.MeshLambertMaterial({ map: texture });
      const board = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), paint); board.position.set(s.x + Math.sin(s.yaw) * 0.03, s.y, s.z + Math.cos(s.yaw) * 0.03); board.rotation.y = s.yaw;
      this.put(board); this.own.push({ dispose() { board.geometry.dispose(); paint.dispose(); }, texture });
    }
    for (const [id, d] of Object.entries(map.doors ?? {})) {
      const g = this.put(new THREE.Group()), wide = Math.max(d.x1 - d.x0, d.z1 - d.z0), h = d.y1 - d.y0, turned = d.z1 - d.z0 > d.x1 - d.x0;
      const slab = plated(this.tiles, 'panel', wide, h, 0.5), band = plated(this.tiles, 'hazard', wide, 0.7, 0.56), top = plated(this.tiles, 'hazard', wide, 0.35, 0.56), lamps = [];
      band.position.y = -h / 2 + 0.9; top.position.y = h / 2 - 0.2;
      for (const side of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(wide * 0.72, 0.16, 0.05), this.red); l.position.set(0, 0.5, 0.29 * side); lamps.push(l); }
      g.add(slab, band, top, ...lamps); g.rotation.y = turned ? Math.PI / 2 : 0;
      g.position.set((d.x0 + d.x1) / 2, 0, (d.z0 + d.z1) / 2);
      this.doors.set(id, { g, middle: (d.y0 + d.y1) / 2, h, open: 1, lamps });
    }
    for (const f of map.friends ?? []) {
      const seat = this.put(build('chair')), sad = this.put(build('worker')), glad = this.put(build('free'));
      for (const o of [seat, sad, glad]) { o.position.set(f.x, f.y, f.z); o.rotation.y = f.yaw + Math.PI; }
      this.friends.push({ f, seat, sad, glad, since: 0 });
    }
  }
  /** tale: from campaign.js, or null when you play something else. */
  update(tale, dt, time) {
    if (!tale?.map || tale.over) { if (this.map) this.clear(); return; }
    if (tale.map !== this.map) this.furnish(tale.map);
    const b = tale.now, { m, q } = this;
    this.works.update(time, tale.seconds);
    for (const [id, d] of this.doors) {
      const shut = tale.shut.has(id);
      d.open = Math.max(0, Math.min(1, d.open + (shut ? -dt / 0.22 : dt / 0.7)));
      d.g.position.y = d.middle - ease(d.open) * (d.h + 0.4); d.g.visible = d.open < 1;
      for (const l of d.lamps) l.material = shut ? this.red : this.green;
    }
    this.friends.forEach((o, i) => {
      const free = tale.freed.has(`${tale.stage}:${i}`), near = tale.near;
      o.sad.visible = !free; o.seat.visible = o.glad.visible = free;
      if (!free) { o.sad.rotation.z = near?.what === 'free' && near.n === i ? Math.sin(time * 26) * 0.03 : 0; return; }
      o.since += dt; const hop = Math.abs(Math.sin(time * 5 + i)) * 0.3 * Math.max(0.25, 1 - o.since / 6), out = ease(Math.min(1, o.since / 0.5));
      o.glad.position.set(o.f.x + Math.sin(o.f.yaw + Math.PI) * out, o.f.y + hop, o.f.z + Math.cos(o.f.yaw + Math.PI) * out); o.glad.rotation.y = o.f.yaw + Math.PI + Math.sin(time * 2 + i) * 0.4;
    });
    // The gun you are about to get, also from far away.
    const guns = tale.here.beats?.filter((x, i) => x.gun && i >= tale.beat) ?? [];
    for (const g of guns) if (!this.guns.has(g.gun)) {
      const root = this.put(new THREE.Group()), tray = build('tray'), it = buildGun(this.sheet, g.gun), hold = new THREE.Group();
      it.model.scale.setScalar(2.4); it.model.position.z = -it.right * 0.0125 * 1.2; hold.add(it.model); hold.position.y = 1.15; root.add(tray, hold); root.position.set(...g.at); this.guns.set(g.gun, { root, hold });
    }
    for (const [id, { root, hold }] of this.guns) { root.visible = guns.some((g) => g.gun === id); hold.rotation.y = time * 1.6; hold.position.y = 1.15 + Math.sin(time * 2.4) * 0.1; }
    // What to smash.
    const presses = b?.press ?? [];
    if (this.pressing !== b) { for (const l of this.locks.values()) { if (l.beat === b) continue; l.whole.visible = false; } this.pressing = b; }
    presses.forEach((at, i) => {
      const key = `${tale.stage}:${tale.beat}:${i}`; let l = this.locks.get(key);
      if (!l) { l = { beat: b, whole: this.put(build('lock')), broken: this.put(build('smashed')) }; l.whole.position.set(...at); l.broken.position.set(...at); this.locks.set(key, l); }
      const done = tale.pressed.has(i); l.whole.visible = !done; l.broken.visible = done;
      const k = 1 + Math.max(0, Math.sin(time * 6)) * 0.05; l.whole.scale.set(k, 2 - k, k);
    });
    // The way out.
    const last = tale.here.beats?.at(-1); this.exit.visible = !!last?.exit;
    if (last?.exit) { this.exit.position.set(...last.reach); this.beam.opacity = b === last ? 0.24 + Math.sin(time * 4) * 0.07 : 0.05; }
    // Staying put.
    this.ticks.visible = !!b?.hold;
    if (b?.hold) {
      const [x, y, z] = b.hold, k = tale.progress;
      for (let i = 0; i < TICKS; i++) {
        const a = (i / TICKS) * Math.PI * 2; q.setFromAxisAngle(this.up, a);
        this.ticks.setMatrixAt(i, m.compose(this.at.set(x + Math.sin(a) * b.r, y + 0.06, z + Math.cos(a) * b.r), q, this.size.set(b.r / 5, 1, 1)));
        this.ticks.setColorAt(i, this.tint.set(i / TICKS < k ? '#86dd36' : '#ffc21a'));
      }
      this.ticks.instanceMatrix.needsUpdate = true; this.ticks.instanceColor.needsUpdate = true;
    }
    this.chase(tale.wall, time);
  }
  chase(wall, time) {
    this.dark.visible = !!wall;
    if (!wall) return;
    this.dark.position.set(wall.x, wall.y, wall.z); this.dark.rotation.y = Math.atan2(wall.dx, wall.dz);
    const { m, q } = this, beat = Math.floor(time * 7);
    q.identity();
    for (let i = 0; i < DARKS; i++) {
      const s = 2 + noise(i) * 5, reach = noise(i * 3 + beat) * 1.6 * (i % 4 === 0), x = (noise(i + 0.5) - 0.5) * 46, y = -8 + noise(i * 1.7) * 30, z = -2.4 - noise(i * 2.3) * 2 + reach;
      this.lumps.setMatrixAt(i, m.compose(this.at.set(x, y, z), q, this.size.set(s, s * (0.6 + noise(i * 5)), 3)));
      this.edges.setMatrixAt(i, m.compose(this.at.set(x, y + s * 0.28, z + 1.52), q, this.size.set(i % 5 ? 0 : s * noise(i + beat * 0.13), 0.09, 0.05)));
    }
    this.lumps.instanceMatrix.needsUpdate = this.edges.instanceMatrix.needsUpdate = true;
  }
}
