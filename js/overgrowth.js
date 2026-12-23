// What grows over the maps once you have made the gardener angry: more of it every wave, until you find him. Moss, grass,
// vines and in the end flowers. All of it is flat, short or hangs down a wall, so it never hides anybody, or an edge,
// and it is only a handful of things to draw however much there is. Looks only: nothing here can be touched.
import * as THREE from 'three';
import { topAt } from './world.js';
import { makeRng } from './rng.js';

const MOST = { tufts: 9000, moss: 3200, vines: 2600, ferns: 1500, flowers: 5200 };
const EDGE = 0.7;       // metres of bare ground along every edge, so you can see where it stops
const HIGH = 0.34;      // no grass is taller than this
const FEET = -26;       // nothing grows further down than this
const BARE = new Set(['lava', 'rock', 'barrel', 'pylon', 'crate']);
const GREENS = ['#4f8f2c', '#3d7526', '#6aa838', '#2f6322', '#84b040'], MOSS = ['#3c6b26', '#2f5a22', '#4d7f2e'];
const PETALS = ['#fff4ea', '#ffd23f', '#ff7ab8', '#ff5a4a', '#b98aff', '#ffffff'];

/** Triangles with a colour per corner, all of them seen from both sides. */
function shape(faces) {
  const g = new THREE.BufferGeometry(), p = [], c = [], n = [], colour = new THREE.Color();
  for (const [corners, low, high = low] of faces) for (const i of [0, 1, 2]) { p.push(...corners[i]); colour.set(i === 2 ? high : low); c.push(colour.r, colour.g, colour.b); n.push(0, 1, 0); }
  for (const [name, list] of [['position', p], ['normal', n], ['color', c]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  return g;
}
const tuft = () => shape(Array.from({ length: 9 }, (_, i) => { // blades, from a dark foot to a bright tip
  const a = i * 0.7 + (i % 2) * 0.2, s = Math.sin(a), k = Math.cos(a), out = 0.14 + (i % 3) * 0.13, tall = HIGH * (1 - (i % 3) * 0.2);
  return [[[s * 0.05 - k * 0.06, 0, k * 0.05 + s * 0.06], [s * 0.05 + k * 0.06, 0, k * 0.05 - s * 0.06], [s * out, tall, k * out]], '#5a5a5a', '#ffffff'];
}));
const patch = () => shape(Array.from({ length: 9 }, (_, i) => { const at = (n) => { const a = (n / 9) * Math.PI * 2, r = 0.72 + 0.28 * Math.sin(n * 2.4 + 1); return [Math.sin(a) * r, 0, Math.cos(a) * r]; }; return [[at(i), at((i + 1) % 9), [0, 0.02, 0]], '#c8c8c8', '#ffffff']; }));
/** A metre of vine, hanging down a wall that faces +z. */
function vine() {
  const faces = [], leaf = (x, y, way, big) => faces.push([[[x, y + 0.05, 0.03], [x + way * big, y - big * 0.2, 0.15], [x + way * big * 0.3, y - big * 1.1, 0.07]], '#a8a8a8', '#ffffff']);
  for (let i = 0; i < 4; i++) { const y = -i / 4, x = Math.sin(i * 2.1) * 0.07, x2 = Math.sin(i * 2.1 + 2.1) * 0.07; faces.push([[[x - 0.025, y, 0.03], [x + 0.025, y, 0.03], [x2, y - 0.27, 0.03]], '#6a5a4a']); leaf(x, y - 0.03, i % 2 ? 1 : -1, 0.26); leaf(x, y - 0.14, i % 2 ? -1 : 1, 0.2); }
  return shape(faces);
}
/** Big leaves at the foot of a wall that faces +z. There is only wall behind them. */
const fern = () => shape(Array.from({ length: 7 }, (_, i) => { const a = (i / 6 - 0.5) * 2.7, s = Math.sin(a), k = Math.cos(a), tall = 0.55 + (i % 3) * 0.22, mid = [s * 0.3, tall * 0.75, 0.1 + k * 0.18]; return [[[[-0.04 + s * 0.05, 0, 0.05], [0.04 + s * 0.05, 0, 0.05], [mid[0] - 0.12, mid[1], mid[2]]], '#5a5a5a', '#d8d8d8'], [[[0.04 + s * 0.05, 0, 0.05], [mid[0] + 0.12, mid[1], mid[2]], [mid[0] - 0.12, mid[1], mid[2]]], '#707070', '#c8c8c8'], [[[mid[0] - 0.12, mid[1], mid[2]], [mid[0] + 0.12, mid[1], mid[2]], [s * 0.62, tall * 0.8, 0.12 + k * 0.42]], '#d0d0d0', '#ffffff']]; }).flat());
const flower = () => shape([...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2, s = Math.sin(a), k = Math.cos(a); return [[[s * 0.02 - k * 0.055, 0.02, k * 0.02 + s * 0.055], [s * 0.02 + k * 0.055, 0.02, k * 0.02 - s * 0.055], [s * 0.17, 0.05, k * 0.17]], '#ffffff']; }),
  ...Array.from({ length: 4 }, (_, i) => { const at = (n) => [Math.sin(n * 1.571) * 0.05, 0.045, Math.cos(n * 1.571) * 0.05]; return [[at(i), at(i + 1), [0, 0.07, 0]], '#ffc020']; })]);

/** Whether something solid is there. */
function crowd(solids) {
  const cells = new Map(), key = (x, z) => Math.floor(x / 6) * 4096 + Math.floor(z / 6);
  for (const s of solids) for (let i = Math.floor(s.x0 / 6); i <= Math.floor(s.x1 / 6); i++) for (let k = Math.floor(s.z0 / 6); k <= Math.floor(s.z1 / 6); k++) { const at = i * 4096 + k; if (!cells.has(at)) cells.set(at, []); cells.get(at).push(s); }
  return (x, y, z, not) => (cells.get(key(x, z)) ?? []).find((s) => s !== not && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && y > s.y0 && y < topAt(s, x, z));
}
/** Places for everything on this map, in the order in which it grows. */
export function plant(map) {
  const rng = makeRng(`green ${map.seed}`), inside = crowd(map.solids), rough = (a, b) => a + (b - a) * rng.next(), ground = [], walls = [], feet = [];
  for (const s of map.solids) {
    if (s.slab || s.ramp || BARE.has(s.kind) || s.y1 < FEET) continue;
    const w = s.x1 - s.x0, d = s.z1 - s.z0;
    if (w > EDGE * 2.4 && d > EDGE * 2.4) for (let i = Math.ceil((w - EDGE * 2) * (d - EDGE * 2) * 2.2); i > 0; i--) {
      const x = rough(s.x0 + EDGE, s.x1 - EDGE), z = rough(s.z0 + EDGE, s.z1 - EDGE), y = s.y1;
      if (inside(x, y + 0.3, z, s) || map.pads.some((p) => Math.hypot(p.x - x, p.z - z) < 1.9)) continue;
      const clump = Math.sin(x * 0.31 + 2) * Math.sin(z * 0.27 + x * 0.09) + Math.sin(x * 0.11 - z * 0.13); // it grows in patches first
      ground.push({ x, y, z, room: Math.min(x - s.x0, s.x1 - x, z - s.z0, s.z1 - z), first: rng.next() - clump * 0.35 });
    }
    if (s.y1 - s.y0 < 0.9) continue;
    for (const [n, long, x0, z0, ux, uz, turn] of [[[0, 1], w, s.x0, s.z1, 1, 0, 0], [[0, -1], w, s.x0, s.z0, 1, 0, Math.PI], [[1, 0], d, s.x1, s.z0, 0, 1, Math.PI / 2], [[-1, 0], d, s.x0, s.z0, 0, 1, -Math.PI / 2]]) for (let i = Math.round(long * 1.3); i > 0; i--) {
      const t = rough(0.2, long - 0.2), out = s.kind === 'floor' ? 0.2 : 0.12, x = x0 + ux * t + n[0] * out, z = z0 + uz * t + n[1] * out;
      const under = s.y1 - s.y0 > 1.2 && i % 2 ? inside(x + n[0] * 0.45, s.y0 - 0.1, z + n[1] * 0.45, s) ?? inside(x + n[0] * 0.45, s.y0 + 0.1, z + n[1] * 0.45, s) : null;
      if (under && !under.ramp && !BARE.has(under.kind) && under.y1 < s.y1 - 1 && !inside(x + n[0] * 0.45, under.y1 + 0.3, z + n[1] * 0.45, s)) feet.push({ x, y: under.y1, z, turn, first: rng.next() });
      if (inside(x + n[0] * 0.2, s.y1 - 0.4, z + n[1] * 0.2, s)) continue;
      walls.push({ x, y: s.y1 + 0.02, z, turn, long: Math.min(s.y1 - s.y0, rough(0.7, 1) * rough(1.2, 6)), first: rng.next() });
    }
  }
  const order = (list) => list.sort((a, b) => a.first - b.first);
  return { ground: order(ground), walls: order(walls), feet: order(feet) };
}

export class Overgrowth {
  constructor(scene) {
    const paint = () => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.meshes = Object.fromEntries(Object.entries({ tufts: tuft, moss: patch, vines: vine, ferns: fern, flowers: flower }).map(([name, make]) => {
      const m = new THREE.InstancedMesh(make(), name === 'flowers' ? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }) : paint(), MOST[name]);
      m.count = 0; m.frustumCulled = false; m.receiveShadow = name === 'moss'; m.setColorAt(0, new THREE.Color()); scene.add(m);
      return [name, m];
    }));
    this.meshes.moss.material.polygonOffset = true; this.meshes.moss.material.polygonOffsetFactor = -2;
    this.map = null; this.full = { tufts: 0, moss: 0, vines: 0, ferns: 0, flowers: 0 };
  }
  /** Everything that could ever grow here. Only made for maps where something does. */
  seed(map) {
    this.map = map;
    const { ground, walls, feet } = plant(map), rng = makeRng('leaves'), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), colour = new THREE.Color();
    const put = (name, n, spot, turn, size, tints, tall = 1) => { const mesh = this.meshes[name]; mesh.setMatrixAt(n, m.compose(p.set(spot.x, spot.y, spot.z), q.setFromEuler(e.set(0, turn, 0)), s.set(size, size * tall, size))); mesh.setColorAt(n, colour.set(tints[Math.floor(rng.next() * tints.length)]).multiplyScalar(0.8 + rng.next() * 0.35)); };
    const count = this.full = { tufts: 0, moss: 0, vines: 0, ferns: 0, flowers: 0 };
    ground.forEach((g, i) => {
      if (i % 4 === 0 && count.moss < MOST.moss) put('moss', count.moss++, { ...g, y: g.y + 0.045 + (i % 9) * 0.003 }, rng.next() * 6, Math.min(g.room + 0.05, 0.7 + rng.next() * 1.3), MOSS);
      else if (count.tufts < MOST.tufts) put('tufts', count.tufts++, g, rng.next() * 6, 0.7 + rng.next() * 0.3, GREENS);
      if (i % 2 && count.flowers < MOST.flowers) put('flowers', count.flowers++, { ...g, y: g.y + 0.16 + rng.next() * 0.12 }, rng.next() * 6, 0.9 + rng.next() * 0.9, PETALS);
    });
    walls.slice(0, MOST.vines).forEach((w) => put('vines', count.vines++, w, w.turn, 0.9 + rng.next() * 0.5, GREENS, w.long));
    feet.slice(0, MOST.ferns).forEach((f) => put('ferns', count.ferns++, f, f.turn, 0.8 + rng.next() * 0.6, GREENS));
    for (const mesh of Object.values(this.meshes)) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
  }
  /** grown, flowers: from 0 to 1. */
  update(map, { grown, flowers }) {
    if (grown > 0 && this.map !== map) this.seed(map);
    const k = this.map === map ? grown : 0;
    for (const [name, mesh] of Object.entries(this.meshes)) { mesh.count = Math.round(this.full[name] * (name === 'flowers' ? k * flowers : name === 'moss' ? k ** 0.8 : k)); mesh.visible = mesh.count > 0; }
  }
}
