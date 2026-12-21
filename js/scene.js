// Turns a generated map into something to look at: pixel tiles over a sea of lava.
import * as THREE from 'three';
import { topAt } from './world.js';

export const LAVA_LEVEL = -46;
const HAZE = '#54151d';
const MOODS = {
  lava: { haze: HAZE, middle: '#5f1d3c', sunTop: '#ffbc62', sunLow: '#e13831', glow: '#a03f27', below: '#ff7a50', sun: '#ffd9b8' },
  acid: { haze: '#23481a', middle: '#123a2c', sunTop: '#f0ffb0', sunLow: '#6fae2a', glow: '#3f6a22', below: '#8dff4a', sun: '#e6ffc8' },
};

const FLOORS = { // top tile, side tile
  steel: ['rivets', 'panel'],
  concrete: ['concrete', 'rock'],
  ruin: ['cracked', 'brick'],
  wild: ['grass', 'dirt'],
  plates: ['plates', 'rock'],
};
const STEEL_WALL = ['panel', 'panel', 'panel', 'vent', 'neon', 'neon', 'red', 'plates'];
const MAP_COLOURS = { floor: '#3b3849', plate: '#8d86a8', brick: '#6d5580', steel: '#a9a7b8', lava: '#ff5a1f', crate: '#5d5a70', barrel: '#c9303a', pylon: '#35b6ff' };

class FaceBatch {
  positions = []; normals = []; uvs = []; index = [];
  /** corners: four [x,y,z] anticlockwise; uvs: four [u,v] */
  quad(corners, uvs) {
    const [a, b, c, d] = corners.map((p) => new THREE.Vector3(...p));
    const n = new THREE.Vector3().subVectors(c, a).cross(new THREE.Vector3().subVectors(d, b));
    if (n.lengthSq() < 1e-8) return;
    n.normalize();
    const base = this.positions.length / 3;
    corners.forEach((p, i) => { this.positions.push(...p); this.normals.push(n.x, n.y, n.z); this.uvs.push(...uvs[i]); });
    this.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    g.setIndex(this.index);
    return g;
  }
}

/** Sky, light, lava sea and far-off towers: the parts that stay the same on every map. */
export function createBackdrop(scene, tiles) {
  scene.fog = new THREE.Fog(HAZE, 70, 420);
  const light = { haze: { value: new THREE.Color() }, middle: { value: new THREE.Color() }, sunTop: { value: new THREE.Color() }, sunLow: { value: new THREE.Color() }, glow: { value: new THREE.Color() } };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(700, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: light,
      vertexShader: 'varying vec3 dir; void main(){ dir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 haze, middle, sunTop, sunLow, glow; varying vec3 dir;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          vec3 d = normalize(dir);
          float h = max(d.y, 0.);
          vec3 c = mix(haze, middle, smoothstep(0., .22, h));
          c = mix(c, vec3(.012, .006, .028), smoothstep(.15, .7, h));
          // a huge blocky red sun
          vec3 s = normalize(vec3(.62, .3, -.72));
          vec3 r = normalize(cross(s, vec3(0., 1., 0.))), u = cross(r, s);
          vec2 p = floor(vec2(dot(d, r), dot(d, u)) * 90.) / 90.;
          float l = length(p);
          if (dot(d, s) > 0.) {
            if (l < .17) c = mix(sunTop, sunLow, smoothstep(.1, -.16, p.y));
            else c += glow * exp(-(l - .17) * 9.);
          }
          vec2 cell = floor(vec2(atan(d.z, d.x) * 90., d.y * 110.));
          if (h > .15 && l > .2 && hash(cell) > .9965) c += vec3(.55, .45, .6) * smoothstep(.15, .5, h);
          gl_FragColor = vec4(c, 1.);
        }`,
    }),
  );
  scene.add(sky);

  const ambient = new THREE.HemisphereLight('#c9bcff', '#ff7a50', 3.2);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight('#ffd9b8', 3.1);
  sun.position.set(75, 95, -60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 0;
  Object.assign(sun.shadow.camera, { left: -92, right: 92, top: 92, bottom: -92, near: 10, far: 280 });
  sun.shadow.normalBias = 0.12;
  sun.shadow.bias = -0.0006;
  sun.shadow.autoUpdate = false; // the arena never moves, so draw its shadows once
  scene.add(sun);

  const flow = (tile) => { const m = tiles[tile].map.clone(); m.wrapS = m.wrapT = THREE.MirroredRepeatWrapping; m.repeat.set(120, 120); return m; };
  const seas = { lava: flow('lava'), acid: flow('acid') };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: seas.lava }));
  sea.position.y = LAVA_LEVEL;
  scene.add(sea);

  const far = new FaceBatch();
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + Math.random() * 0.1, r = 130 + Math.random() * 190;
    const w = 8 + Math.random() * 20, top = -20 + Math.random() ** 2 * 130;
    blockSides(far, Math.cos(a) * r - w / 2, Math.cos(a) * r + w / 2, LAVA_LEVEL, top, Math.sin(a) * r - w / 2, Math.sin(a) * r + w / 2, 6);
  }
  scene.add(new THREE.Mesh(far.geometry(), tiles.brick));
  return {
    sky, sun,
    /** kind: 'lava' or 'acid'. Changes the light and the sky along with it. */
    setSea(y, kind = 'lava') {
      const mood = MOODS[kind];
      sea.position.y = y;
      sea.material.map = seas[kind];
      for (const name of Object.keys(light)) light[name].value.set(mood[name]);
      scene.fog.color.set(mood.haze); ambient.groundColor.set(mood.below); sun.color.set(mood.sun);
    },
    update(time) { sea.material.map.offset.set(Math.floor(time * 6) / 512, Math.floor(Math.sin(time * 0.3) * 40) / 512); },
  };
}

function blockSides(batch, x0, x1, y0, y1, z0, z1, size) {
  const v = (y1 - y0) / size, ux = (x1 - x0) / size, uz = (z1 - z0) / size;
  const uv = (u) => [[0, 0], [u, 0], [u, v], [0, v]];
  batch.quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], uv(ux));
  batch.quad([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], uv(ux));
  batch.quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], uv(uz));
  batch.quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], uv(uz));
}

/** Which tiles a solid wears: [top, side]. A side can be a list to mix from. */
function dress(s) {
  if (s.kind === 'floor') return FLOORS[s.theme];
  if (s.kind === 'lava') return ['lava', 'rock'];
  if (s.kind === 'crate') return ['crate', 'crate'];
  if (s.kind === 'pylon') return ['rivets', 'panel'];
  const top = { plate: 'striped', brick: 'cracked', steel: 'rivets' }[s.kind];
  if (s.ramp) return ['striped', 'plates'];
  if (s.y0 > 0 && s.y1 - s.y0 <= 1.1) return [top, 'hazard'];
  if (s.y1 <= 1.4 && Math.max(s.x1 - s.x0, s.z1 - s.z0) <= 7) return [top, 'crate'];
  return [top, { plate: 'plates', brick: 'brick', steel: STEEL_WALL }[s.kind]];
}

/** Builds the arena. Returns { group, update(time), dispose() }. */
export function buildArena(map, tiles) {
  const group = new THREE.Group();
  const batches = {};
  const into = (tile) => (batches[tile] ??= new FaceBatch());
  let n = 0;
  const pickTile = (list) => (Array.isArray(list) ? list[Math.floor(Math.abs(Math.sin(++n * 12.9898) * 43758.5453) % 1 * list.length)] : list);

  for (const s of map.solids) {
    if (s.kind === 'barrel' || s.slab) continue;
    const [top, side] = dress(s);
    const { x0, x1, z0, z1, y0 } = s;
    const h = (x, z) => topAt(s, x, z);
    const size = s.kind === 'crate' ? 1.3 : s.kind === 'floor' ? 2.5 : 2;
    const own = s.kind === 'floor' ? [0, 0] : [x0, z0];
    const flat = (x, z) => [(x - own[0]) / size, (z - own[1]) / size];
    into(top).quad([[x0, h(x0, z0), z0], [x0, h(x0, z1), z1], [x1, h(x1, z1), z1], [x1, h(x1, z0), z0]], [flat(x0, z0), flat(x0, z1), flat(x1, z1), flat(x1, z0)]);
    into(s.kind === 'floor' ? 'rock' : top).quad([[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]], [flat(x0, z1), flat(x0, z0), flat(x1, z0), flat(x1, z1)]);

    // Four walls, each from corner a to corner b (left to right, seen from outside).
    for (const [ax, az, bx, bz] of [[x0, z1, x1, z1], [x1, z0, x0, z0], [x1, z1, x1, z0], [x0, z0, x0, z1]]) {
      const width = Math.hypot(bx - ax, bz - az);
      if (s.ramp) {
        const ha = h(ax, az), hb = h(bx, bz);
        into(side).quad([[ax, y0, az], [bx, y0, bz], [bx, hb, bz], [ax, ha, az]], [[0, 0], [width / 2, 0], [width / 2, (hb - y0) / 2], [0, (ha - y0) / 2]]);
        continue;
      }
      const tall = s.y1 - y0;
      const tileSize = s.kind === 'floor' ? tall : side === 'hazard' ? 1.2 : 2;
      const cols = Math.max(1, Math.round(width / tileSize));
      const rows = side === 'hazard' ? tall / tileSize : Math.max(1, Math.round(tall / tileSize));
      const wall = (tile, u0, u1, v0, v1, uvs) => {
        const px = (u) => ax + (bx - ax) * u, pz = (u) => az + (bz - az) * u, py = (v) => y0 + tall * v;
        into(tile).quad([[px(u0), py(v0), pz(u0)], [px(u1), py(v0), pz(u1)], [px(u1), py(v1), pz(u1)], [px(u0), py(v1), pz(u0)]], uvs);
      };
      if (Array.isArray(side)) {
        for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) wall(pickTile(side), c / cols, (c + 1) / cols, r / rows, (r + 1) / rows, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      } else wall(side, 0, 1, 0, 1, [[0, 0], [cols, 0], [cols, rows], [0, rows]]);
    }
  }
  for (const [tile, batch] of Object.entries(batches)) {
    const mesh = new THREE.Mesh(batch.geometry(), tiles[tile]);
    mesh.castShadow = tile !== 'lava'; mesh.receiveShadow = true;
    group.add(mesh);
  }

  const own = []; // things made just for this map, thrown away with it
  const keep = (thing) => { own.push(thing); return thing; };
  const m = new THREE.Matrix4();
  const copies = (geometry, material, places) => {
    if (!places.length) return null;
    const mesh = new THREE.InstancedMesh(geometry, material, places.length);
    places.forEach(([x, y, z], i) => mesh.setMatrixAt(i, m.makeTranslation(x, y, z)));
    mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    own.push(mesh);
    return mesh;
  };
  const glowBlue = keep(new THREE.MeshBasicMaterial({ color: '#4fd0ff' }));
  const dark = keep(new THREE.MeshLambertMaterial({ color: '#5b586e', flatShading: true }));
  const red = keep(new THREE.MeshLambertMaterial({ color: '#d0303a', flatShading: true }));
  const middles = (kind) => map.solids.filter((s) => s.kind === kind).map((s) => [(s.x0 + s.x1) / 2, 0, (s.z0 + s.z1) / 2]);
  copies(keep(new THREE.CylinderGeometry(0.45, 0.45, 1.25, 8).translate(0, 0.625, 0)), dark, middles('barrel'));
  copies(keep(new THREE.CylinderGeometry(0.48, 0.48, 0.4, 8).translate(0, 0.62, 0)), red, middles('barrel'));
  copies(keep(new THREE.BoxGeometry(1.16, 2, 0.26).translate(0, 2.2, 0)), glowBlue, middles('pylon'));
  copies(keep(new THREE.BoxGeometry(0.26, 2, 1.16).translate(0, 2.2, 0)), glowBlue, middles('pylon'));
  copies(keep(new THREE.BoxGeometry(1.6, 0.4, 1.6).translate(0, 0.2, 0)), dark, middles('pylon'));

  // Jump pads: a dark slab with a blue light strip and a rising square.
  const still = map.pads.filter((p) => !p.slab), pads = still.map((p) => [p.x, p.y, p.z]);
  copies(keep(new THREE.CylinderGeometry(1.25, 1.45, 0.2, 8).translate(0, 0.1, 0)), dark, pads);
  copies(keep(new THREE.CylinderGeometry(1.4, 1.4, 0.07, 8).translate(0, 0.13, 0)), glowBlue, pads);
  copies(keep(new THREE.CylinderGeometry(0.55, 0.55, 0.04, 8).translate(0, 0.21, 0)), glowBlue, pads);
  const ringGeometry = keep(new THREE.TorusGeometry(1, 0.06, 4, 8).rotateX(Math.PI / 2));
  const rings = still.map((p, i) => {
    const ring = new THREE.Mesh(ringGeometry, glowBlue);
    ring.position.set(p.x, p.y, p.z);
    ring.userData = { y: p.y, phase: i * 0.37 };
    group.add(ring);
    return ring;
  });

  // Slabs that can be eaten are little arenas of their own, moved up and down as a whole.
  const slabs = (map.slabs ?? []).map((s) => {
    const part = buildArena({ solids: s.solids.map((o) => ({ ...o, slab: null })), pads: s.pads.map((p) => ({ ...p, slab: null })) }, tiles);
    group.add(part.group);
    return { s, part, was: 0 };
  });

  return {
    group,
    /** Returns true when something moved, so its shadow has to be drawn again. */
    update(time) {
      let moved = false;
      for (const b of slabs) {
        b.part.update(time);
        b.part.group.visible = b.s.drop > -40;
        b.part.group.position.y = b.s.drop;
        moved ||= b.was !== b.s.drop; b.was = b.s.drop;
      }
      for (const r of rings) {
        const k = (time * 1.1 + r.userData.phase) % 1;
        r.position.y = r.userData.y + 0.2 + k * 1.5;
        r.scale.setScalar(1 - k * 0.5);
      }
      return moved;
    },
    dispose() {
      for (const b of slabs) b.part.dispose();
      group.removeFromParent();
      group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) o.geometry.dispose(); });
      for (const thing of own) thing.dispose();
    },
  };
}

/** Draws the map from above for the menu. */
export function drawMinimap(canvas, map) {
  const g = canvas.getContext('2d');
  const scale = canvas.width / 124, at = (v) => canvas.width / 2 + v * scale;
  g.clearRect(0, 0, canvas.width, canvas.height);
  for (const s of map.solids.slice().sort((a, b) => a.y1 - b.y1)) {
    g.fillStyle = MAP_COLOURS[s.kind];
    g.fillRect(at(s.x0), at(s.z0), (s.x1 - s.x0) * scale, (s.z1 - s.z0) * scale);
    if (s.kind === 'floor' || s.kind === 'lava') continue;
    g.strokeStyle = '#0b0a10';
    g.strokeRect(at(s.x0), at(s.z0), (s.x1 - s.x0) * scale, (s.z1 - s.z0) * scale);
  }
  g.fillStyle = '#4fd0ff';
  for (const p of map.pads) { g.beginPath(); g.arc(at(p.x), at(p.z), 1.6 * scale, 0, 7); g.fill(); }
}
