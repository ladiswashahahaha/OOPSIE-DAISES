// Draws the factory around the campaign: the halls from works.js, with girders, pipes, windows and lamps, and all the
// machinery that keeps running whatever you do. The walls are drawn dot by dot like everything else, but in one go
// and without shadows, so a whole factory costs about as much as one island.
import * as THREE from 'three';
import { blocks, GLOW, MATTE, shapeOf } from './officemodels.js';
import { stamperAt } from './works.js';

const TILE = 2.5, CELL = 5;
/**
 * wall: tiles from the floor up (the last one repeats), tint: a colour over all of it, pit: what glows from below, glass: the light behind the windows,
 * lamp: colour of the lamps, goods: what hangs on the chains (from officemodels.js), line: what stands along the walls, in turn.
 */
export const LOOKS = {
  chair: { wall: ['panel', 'sheet', 'sheet'], tint: [1, 0.86, 0.95], pit: [1.1, 0.5, 0.5], glass: [1, 0.6, 0.26], lamp: '#ffc26a', goods: ['worker', 'chair'], line: ['press', 'pipes', 'gears', 'tank', 'press', 'fan'] },
  office: { wall: ['panel', 'sheet', 'sheet'], tint: [1.35, 1.25, 1], pit: [1, 0.9, 0.6], glass: [0.8, 0.95, 1], lamp: '#fff2b8', goods: ['monitor', 'plant', 'box'], line: ['pipes', 'fan', 'press', 'pipes', 'tank', 'gears'] },
  bin: { wall: ['panel', 'sheet', 'sheet'], tint: [0.95, 1.05, 0.7], pit: [0.7, 0.9, 0.25], glass: [0.8, 0.9, 0.32], lamp: '#f0f0a0', goods: ['bale', 'bale', 'monitor'], line: ['gears', 'press', 'gears', 'tank', 'pipes', 'fan'] },
  servers: { wall: ['panel', 'brick', 'sheet'], tint: [1.1, 0.72, 0.75], pit: [1.9, 0.6, 0.15], glass: [1, 0.36, 0.16], lamp: '#ff8a5a', goods: ['server'], line: ['fan', 'tank', 'pour', 'pipes', 'fan', 'press'] },
  storage: { wall: ['panel', 'sheet', 'sheet'], tint: [1.2, 0.98, 0.72], pit: [1.2, 0.7, 0.2], glass: [1, 0.68, 0.32], lamp: '#ffd28a', goods: ['box', 'box', 'bale'], line: ['pipes', 'gears', 'fan', 'press', 'tank', 'pipes'] },
  firewall: { wall: ['panel', 'brick', 'brick'], tint: [1.25, 0.66, 0.56], pit: [2.2, 0.75, 0.15], glass: [1.1, 0.42, 0.12], lamp: '#ffa050', goods: ['ingot'], line: ['pour', 'press', 'tank', 'pour', 'gears', 'pipes'] },
  update: { wall: ['white', 'white', 'sheet'], tint: [0.92, 0.9, 1], pit: [1, 0.95, 1.2], glass: [0.95, 1, 1.1], lamp: '#ffffff', goods: ['newer', 'newer', 'chair'], line: ['press', 'fan', 'press', 'pipes', 'press', 'tank'] },
  wayout: { wall: ['panel', 'sheet', 'sheet'], tint: [1.15, 0.8, 0.85], pit: [1.6, 0.6, 0.5], glass: [1, 0.55, 0.5], lamp: '#ff9a7a', goods: ['worker', 'box', 'server', 'bale'], line: ['gears', 'press', 'fan', 'pour', 'pipes', 'tank'] },
};
const noise = (n) => { const v = Math.sin(n * 78.233) * 43758.5453; return v - Math.floor(v); };
const STEEL = '#77738a', DARK = '#3b3849', INK = '#17131d', YOLK = '#ffc21a';
const cuts = (from, to, more = []) => { const out = [from]; for (let v = Math.ceil((from + 0.6) / CELL) * CELL; v < to - 0.6; v += CELL) out.push(v); out.push(to, ...more.filter((v) => v > from + 0.01 && v < to - 0.01)); return [...new Set(out)].sort((a, b) => a - b); };

/** Everything that stands still, collected per tile. */
class Pile {
  constructor() { this.tiles = {}; }
  quad(tile, corners, n, uvs, shades) {
    const b = (this.tiles[tile] ??= { position: [], normal: [], uv: [], color: [], index: [] }), at = b.position.length / 3;
    corners.forEach((c, i) => { b.position.push(...c); b.normal.push(...n); b.uv.push(...uvs[i]); b.color.push(...(shades[i] ?? shades[0])); });
    b.index.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  /** A beam from a to b, thick wide and tall high. Its tiles keep their size. */
  beam(tile, a, b, wide, high, shade) {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), long = d.length(); if (long < 0.01) return; d.divideScalar(long);
    const side = Math.abs(d.y) > 0.99 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(-d.z, 0, d.x).normalize(), top = new THREE.Vector3().crossVectors(side, d).normalize();
    for (const [u, v, w, h] of [[side, top, wide, high], [top, side.clone().negate(), high, wide], [side.clone().negate(), top.clone().negate(), wide, high], [top.clone().negate(), side, high, wide]]) {
      const p = (s, l) => A.clone().addScaledVector(d, l).addScaledVector(v, h / 2).addScaledVector(u, s * w / 2).toArray();
      this.quad(tile, [p(-1, 0), p(1, 0), p(1, long), p(-1, long)], v.toArray(), [[0, 0], [0, w / TILE], [long / TILE, w / TILE], [long / TILE, 0]], [shade]);
    }
  }
  /** An upright box on the world's own axes. */
  box(tile, x0, x1, y0, y1, z0, z1, shade, size = TILE) {
    const w = (x1 - x0) / size, h = (y1 - y0) / size, d = (z1 - z0) / size, uv = (u, v) => [[0, 0], [u, 0], [u, v], [0, v]], dim = shade.map((v) => v * 0.7);
    this.quad(tile, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], uv(w, h), [dim, dim, shade, shade]);
    this.quad(tile, [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], uv(w, h), [dim, dim, shade, shade]);
    this.quad(tile, [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], uv(d, h), [dim, dim, shade, shade]);
    this.quad(tile, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], uv(d, h), [dim, dim, shade, shade]);
    this.quad(tile, [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], uv(w, d), [shade]);
    this.quad(tile, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], uv(w, d), [dim]);
  }
  /** A pipe or a tank: eight sides around the line from a to b. */
  tube(tile, a, b, r, shade, caps = false) {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), long = d.length(); if (long < 0.01) return; d.divideScalar(long);
    const u = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), v = new THREE.Vector3().crossVectors(d, u).normalize(); u.crossVectors(v, d).normalize();
    const p = (i, l, k = r) => { const t = (i / 8) * Math.PI * 2; return A.clone().addScaledVector(d, l).addScaledVector(u, Math.cos(t) * k).addScaledVector(v, Math.sin(t) * k).toArray(); };
    for (let i = 0; i < 8; i++) {
      const t = ((i + 0.5) / 8) * Math.PI * 2, n = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t)), round = 0.62 + 0.38 * Math.max(0, n.y * 0.6 + 0.5), s = shade.map((c) => c * round), e = (Math.PI * 2 * r) / 8 / TILE;
      this.quad(tile, [p(i, 0), p(i, long), p(i + 1, long), p(i + 1, 0)], n.toArray(), [[0, i * e], [long / TILE, i * e], [long / TILE, (i + 1) * e], [0, (i + 1) * e]], [s]);
    }
    if (caps) for (const [l, way] of [[0, -1], [long, 1]]) for (let i = 0; i < 8; i += 2) { const c = way > 0 ? [p(0, l), p(i, l), p(i + 1, l), p((i + 2) % 8, l)] : [p(0, l), p((i + 2) % 8, l), p(i + 1, l), p(i, l)]; this.quad(tile, c, d.clone().multiplyScalar(way).toArray(), c.map(([x, y, z]) => [(x + y) / TILE, z / TILE]), [shade]); }
  }
}

const gearShape = (r) => blocks([...[0, 1, 2, 3, 4, 5].map((i) => [r * 2.2, r * 0.36, 0.7, 0, 0, 0, i % 2 ? STEEL : '#8d8aa0', 0, 0, (i / 6) * Math.PI]), ...[0, 1, 2, 3].map((i) => [r * 1.72, r * 0.72, 0.62, 0, 0, 0, '#6a6577', 0, 0, (i / 4) * Math.PI]), [r * 0.7, r * 0.7, 1, 0, 0, 0, DARK, 0, 0, 0.78], [r * 0.3, r * 0.3, 1.1, 0, 0, 0, YOLK]]);
const fanShape = (r) => blocks([...[0, 1, 2].map((i) => [r * 1.86, r * 0.34, 0.12, 0, 0, 0, '#26232f', 0.3, 0, (i / 3) * Math.PI]), [r * 0.4, r * 0.4, 0.4, 0, 0, 0, STEEL]]);
const headShape = blocks([[3.2, 1.6, 3.2, 0, 0.8, 0, '#8d8aa0'], [3.4, 0.4, 3.4, 0, 0.2, 0, DARK], [3.3, 0.35, 3.3, 0, 1.2, 0, YOLK], [1, 7, 1, 0, 5, 0, '#a7a2b4'], [1.5, 0.6, 1.5, 0, 1.9, 0, DARK]]);
const hookShape = blocks([[0.12, 6, 0.12, 0, 3, 0, DARK], [0.8, 0.5, 0.8, 0, 6, 0, YOLK], [2.8, 0.2, 0.3, 0, 0.1, 0, STEEL]]);
const chainShape = blocks([[0.09, 2.2, 0.09, 0, 1.1, 0, DARK], [0.5, 0.2, 0.34, 0, 2.2, 0, STEEL], [0.5, 0.09, 0.09, 0, 0, 0, STEEL]]);
const shadeShape = blocks([[0.07, 6, 0.07, 0, 3.4, 0, INK], [0.5, 0.5, 0.5, 0, 0.5, 0, DARK], [1.7, 0.26, 1.7, 0, 0.18, 0, '#5b576a'], [2, 0.12, 2, 0, 0.02, 0, STEEL]]);
const bulbShape = new THREE.BoxGeometry(1.5, 0.08, 1.5).translate(0, -0.07, 0), beamShape = new THREE.CylinderGeometry(1, 4.4, 10, 8, 1, true).translate(0, -5.1, 0), PUFF = new THREE.BoxGeometry(1, 1, 1);
const PUFFS = 6;

export class WorksView {
  constructor(tiles) {
    this.tiles = tiles; this.root = new THREE.Group(); this.root.visible = false; this.own = [];
    this.steam = new THREE.MeshBasicMaterial({ color: '#e8e2ee', transparent: true, opacity: 0.2, depthWrite: false });
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(1, 1, 1); this.up = new THREE.Vector3(0, 1, 0);
    this.red = new THREE.MeshBasicMaterial({ color: '#ff3a2a' }); this.dull = new THREE.MeshBasicMaterial({ color: '#5a1a1a' });
  }
  clear() { for (const o of this.own) { o.removeFromParent?.(); o.dispose?.(); } this.own = []; this.root.visible = false; this.map = null; this.moving = []; this.stamps = []; }
  keep(o) { this.own.push(o); return o; }
  add(o, to = this.root) { to.add(o); return this.keep(o); }
  many(shape, material, n, dynamic = false) { const o = this.add(new THREE.InstancedMesh(shape, material, n)); o.frustumCulled = false; if (dynamic) o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return o; }

  build(map) {
    this.clear();
    if (!map.hall) return;
    this.map = map; this.root.visible = true;
    const look = LOOKS[map.hall.kind], pile = new Pile(); this.look = look;
    this.puffs = []; this.chains = []; this.pours = [];
    map.hall.rooms.forEach((r, i) => this.room(r, i, look, pile, map));
    for (const l of map.legs ?? []) this.legs(l, map.hall.rooms[0].y0, look, pile);
    for (const [tile, b] of Object.entries(pile.tiles)) {
      const g = this.keep(new THREE.BufferGeometry()), material = this.keep(this.tiles[tile].clone());
      for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(b[name], size));
      g.setIndex(b.index); material.vertexColors = true;
      this.add(new THREE.Mesh(g, material));
    }
    // Lamps on long cables, each with a cone of dust in its light.
    const { lamps } = map.hall, lamp = this.keep(new THREE.MeshBasicMaterial({ color: look.lamp })), dust = this.keep(new THREE.MeshBasicMaterial({ color: look.lamp, transparent: true, opacity: 0.045, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    for (const [shape, material] of [[shadeShape, MATTE], [bulbShape, lamp], [beamShape, dust]]) { const o = this.many(shape, material, lamps.length); lamps.forEach((l, i) => o.setMatrixAt(i, this.m.makeTranslation(l.x, l.hang, l.z))); }
    // Goods on the chains.
    const kinds = look.goods, per = kinds.map(() => 0);
    for (const c of this.chains) for (let i = 0; i < c.n; i++) per[(i + c.from) % kinds.length]++;
    this.goods = kinds.map((kind, k) => shapeOf(kind).map((shape, lit) => shape && per[k] ? this.many(shape, lit ? GLOW : MATTE, per[k], true) : null));
    this.hooks = this.chains.length ? this.many(chainShape, MATTE, this.chains.reduce((n, c) => n + c.n, 0), true) : null;
    this.clouds = this.puffs.length ? this.many(PUFF, this.steam, this.puffs.length * PUFFS, true) : null;
    this.floors(map);
  }

  /** How light a place on a wall is: bright at the floor, dark under the roof, and glowing where the pit is. */
  shade(r, look, y) {
    const up = Math.max(0, Math.min(1, (y - r.base) / (r.y1 - r.base))), down = Math.max(0, Math.min(1, (r.base - 1 - y) / (r.base - r.y0)));
    return look.tint.map((t, i) => (y >= r.base - 1 ? t * (1 - 0.5 * up) : t * 0.42 * (1 - down) + look.pit[i] * down * down * 0.9));
  }
  room(r, n, look, pile, map) {
    const at = (y) => this.shade(r, look, y), sides = [['z0', [0, 0, 1]], ['z1', [0, 0, -1]], ['x0', [1, 0, 0]], ['x1', [-1, 0, 0]]];
    const wide = r.x1 - r.x0, long = r.z1 - r.z0, big = map.boss ? 2 : 1;
    for (const [side, nrm] of sides) if (!r.bare.includes(side)) {
      const onX = side[0] === 'x', a0 = onX ? r.z0 : r.x0, a1 = onX ? r.z1 : r.x1, holes = r.holes.filter((h) => h.side === side);
      const as = cuts(a0, a1, holes.flatMap((h) => [h.a0, h.a1])), ys = cuts(r.y0, r.y1, [r.base, r.base + 2.5, ...holes.flatMap((h) => [h.y0, h.y1])]);
      const windows = [Math.floor((r.y1 - 6) / CELL) * CELL, big > 1 ? Math.floor((r.y1 - 18) / CELL) * CELL : NaN];
      for (let i = 0; i < as.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
        const [p, q, y0, y1] = [as[i], as[i + 1], ys[j], ys[j + 1]], mid = (p + q) / 2, my = (y0 + y1) / 2;
        if (holes.some((h) => mid > h.a0 && mid < h.a1 && my > h.y0 && my < h.y1)) continue;
        const col = Math.floor(mid / CELL), up = my - r.base;
        const tile = up < 0 ? (up > -3 ? 'panel' : (col % 4 === 0 ? 'girder' : 'brick')) : windows.includes(Math.floor(my / CELL) * CELL) && ((col % 3) + 3) % 3 !== 0 && q - p > 4 ? 'glass' : up < 2.5 ? look.wall[0] : up < 7.5 ? (noise(col * 7 + j) > 0.86 ? 'vent' : look.wall[1]) : look.wall[2];
        const c = (a, y) => (onX ? [r[side], y, a] : [a, y, r[side]]), flip = nrm[0] + nrm[2] > 0 !== onX, order = flip ? [[p, y0], [q, y0], [q, y1], [p, y1]] : [[q, y0], [p, y0], [p, y1], [q, y1]];
        pile.quad(tile, order.map(([a, y]) => c(a, y)), nrm, order.map(([a, y]) => [a / TILE, y / TILE]), order.map(([, y]) => (tile === 'glass' ? look.glass : at(y))));
        if (r.outside === side) pile.quad(tile, order.slice().reverse().map(([a, y]) => c(a, y)), nrm.map((v) => -v), order.slice().reverse().map(([a, y]) => [a / TILE, y / TILE]), [look.tint]);
      }
      // Beams all the way up, and a pair of pipes along the wall.
      const push = nrm[0] + nrm[2], w = r[side] + push * 0.35 * big, signs = onX ? [] : (map.signs ?? []).filter((o) => Math.abs(o.z - r[side]) < 1.5), clear = (a) => !holes.some((h) => a > h.a0 - 1 && a < h.a1 + 1) && !signs.some((o) => Math.abs(o.x - a) < o.w / 2 + 0.6), tint = look.tint.map((v) => v * 0.8);
      for (let a = Math.ceil((a0 + 1) / 10) * 10; a < a1 - 1; a += 10) {
        const from = clear(a) ? r.y0 : r.base + 9, spot = onX ? [w, w, a, a] : [a, a, w, w];
        pile.beam('girder', [spot[0], from, spot[2]], [spot[1], r.y1, spot[3]], 0.9 * big, 0.7 * big, tint);
      }
      const run = (y, off, rad, s) => { const v = r[side] + push * off; pile.tube('pipe', onX ? [v, y, a0] : [a0, y, v], onX ? [v, y, a1] : [a1, y, v], rad, s); };
      const high = r.y1 - 8.5; run(high, 0.95, 0.42 * big, look.tint.map((v) => v * 1.05)); run(high - 1.15 * big, 0.8, 0.24 * big, [1.3, 0.62, 0.4]);
      const strip = r.base - 0.1; if (holes.length === 0) pile.box('hazard', onX ? Math.min(r[side], r[side] + push * 0.12) : a0, onX ? Math.max(r[side], r[side] + push * 0.12) : a1, strip - 0.6, strip, onX ? a0 : Math.min(r[side], r[side] + push * 0.12), onX ? a1 : Math.max(r[side], r[side] + push * 0.12), [1, 1, 1]);
    }
    // The roof, with strips of dirty glass, and trusses under it.
    const xs = cuts(r.x0, r.x1), zs = cuts(r.z0, r.z1), roof = look.tint.map((v) => v * 0.52);
    for (let i = 0; i < xs.length - 1; i++) for (let k = 0; k < zs.length - 1; k++) {
      const [x0, x1, z0, z1] = [xs[i], xs[i + 1], zs[k], zs[k + 1]], lit = ((Math.floor((x0 + x1) / 2 / CELL) % 4) + 4) % 4 === 1 && z1 - z0 > 4;
      const c = [[x0, r.y1, z0], [x1, r.y1, z0], [x1, r.y1, z1], [x0, r.y1, z1]];
      pile.quad(lit ? 'glass' : 'sheet', c, [0, -1, 0], c.map(([x, , z]) => [z / TILE, x / TILE]), [lit ? look.glass.map((v) => v * 0.75) : roof]);
      if (r.outside) pile.quad('sheet', c.slice().reverse(), [0, 1, 0], c.slice().reverse().map(([x, , z]) => [z / TILE, x / TILE]), [look.tint]);
    }
    const tall = 2.6 * big, steel = look.tint.map((v) => v * 0.85);
    for (let z = Math.ceil((r.z0 + 2) / 10) * 10; z < r.z1 - 2; z += 10 * big) {
      pile.beam('girder', [r.x0, r.y1 - 0.4, z], [r.x1, r.y1 - 0.4, z], 0.6 * big, 0.6 * big, steel); pile.beam('girder', [r.x0, r.y1 - tall, z], [r.x1, r.y1 - tall, z], 0.6 * big, 0.5 * big, steel);
      const parts = Math.max(2, Math.round(wide / (5 * big))), w = wide / parts;
      for (let i = 0; i < parts; i++) pile.beam('panel', [r.x0 + w * i, i % 2 ? r.y1 - 0.4 : r.y1 - tall, z], [r.x0 + w * (i + 1), i % 2 ? r.y1 - tall : r.y1 - 0.4, z], 0.26 * big, 0.26 * big, steel);
    }
    // Two chains with goods on them, one each way, as high as you can't quite reach.
    if (long > 14) for (const s of [-1, 1]) {
      const x = (r.x0 + r.x1) / 2 + s * wide * (map.boss ? 0.36 : 0.27), y = r.y1 - (map.boss ? 12 : 4.6), k = big * 1.15;
      pile.beam('girder', [x, y + 0.15, r.z0], [x, y + 0.15, r.z1], 0.4, 0.4, look.tint);
      this.chains.push({ x, y, z0: r.z0, z1: r.z1, way: s, n: Math.floor(long / (4.6 * big)), from: n * 2 + (s > 0 ? 1 : 0), size: k });
      for (const z of [r.z0 + 0.06, r.z1 - 0.06]) { const f = z < (r.z0 + r.z1) / 2 ? 1 : -1; pile.box('hazard', x - 1.9 * k, x + 1.9 * k, y - 4.6 * k, y + 1, Math.min(z, z + f * 0.12), Math.max(z, z + f * 0.12), [1, 1, 1]); pile.box('vent', x - 1.5 * k, x + 1.5 * k, y - 4.2 * k, y + 0.7, Math.min(z, z + f * 0.2), Math.max(z, z + f * 0.2), [0.25, 0.22, 0.28]); }
    }
    // A crane that never quite gets to where it's going.
    if (long > 30) {
      const y = r.y1 - 3.4 * big, g = this.add(new THREE.Group()), hook = new THREE.Mesh(hookShape, MATTE), load = new THREE.Mesh(shapeOf('box')[0], MATTE), rail = new THREE.Mesh(this.keep(blocks([[wide - 2, 0.7, 0.9, 0, 0, 0, YOLK], [wide - 2, 0.16, 1.1, 0, 0.4, 0, DARK], ...[-0.45, -0.2, 0.05, 0.3].map((f) => [0.7, 0.72, 0.94, wide * f, 0, 0, INK])])), MATTE);
      load.scale.setScalar(1.5); load.position.y = -1.9; hook.add(load); hook.position.y = -6.4; g.add(rail, hook); g.position.set((r.x0 + r.x1) / 2, y, 0);
      this.moving.push((t) => { g.position.z = (r.z0 + r.z1) / 2 + Math.sin(t * 0.11 + n) * (long / 2 - 8); hook.position.x = Math.sin(t * 0.17 + n * 2) * (wide / 2 - 9); hook.rotation.z = Math.cos(t * 0.17 + n * 2) * 0.05; });
    }
    // And something along the walls, in between the beams.
    let turn = n * 2;
    for (const side of ['x0', 'x1']) if (!r.bare.includes(side)) for (let z = Math.ceil((r.z0 + 5) / 10) * 10 + 5; z < r.z1 - 4; z += 10 * big) if (!r.holes.some((h) => h.side === side && z > h.a0 - 6 && z < h.a1 + 6)) this[look.line[turn++ % look.line.length]](r, r[side], side === 'x0' ? 1 : -1, z, look, pile, big);
    for (const side of ['z0', 'z1']) if (!r.bare.includes(side) && r.y1 - r.base > 19) for (const f of [0.14, 0.86]) { const x = r.x0 + wide * f; if (!r.holes.some((h) => h.side === side && x > h.a0 - 5 && x < h.a1 + 5)) this.wheel(r, x, r.base + (r.y1 - r.base) * 0.42, r[side], side === 'z0' ? 0 : Math.PI, 2.4 * big, turn++ % 2); }
  }
  // ---------- Machines. (r, x of the wall, way into the room, z, look, pile, size) ----------
  press(r, x, way, z, look, pile, k) {
    const c = x + way * 3.4 * k, y = r.base, s = look.tint, low = r.y0;
    pile.box('panel', c - 2.2 * k, c + 2.2 * k, low, y + 0.4 * k, z - 2.2 * k, z + 2.2 * k, s); pile.box('hazard', c - 2.24 * k, c + 2.24 * k, y - 0.4 * k, y + 0.1 * k, z - 2.24 * k, z + 2.24 * k, [1, 1, 1]);
    for (const e of [-1, 1]) pile.box('panel', c - 0.6 * k, c + 0.6 * k, y, y + 8 * k, z + e * 2.3 * k - 0.5 * k, z + e * 2.3 * k + 0.5 * k, s);
    pile.box('sheet', c - 1.6 * k, c + 1.6 * k, y + 7 * k, y + 9.4 * k, z - 2.9 * k, z + 2.9 * k, s);
    const head = this.add(new THREE.Mesh(headShape, MATTE)), it = this.add(new THREE.Mesh(shapeOf(look.goods[0])[0], MATTE)), off = noise(z + x) * 6; head.position.set(c, y, z); head.scale.setScalar(k * 0.98); it.position.set(c, y + 0.4 * k, z);
    this.moving.push((t) => { const u = ((t + off) % 3.2) / 3.2, h = u < 0.08 ? 1 - (u / 0.08) ** 2 : u < 0.22 ? 0 : Math.min(1, (u - 0.22) / 0.5); head.position.y = y + (0.5 + h * 3.4) * k; const flat = u > 0.07 && u < 0.6 ? 0.18 : 1; it.scale.set(k * (2 - flat) * 0.75, k * flat, k * (2 - flat) * 0.75); });
    this.puffs.push({ x: c - way * k, y: y + 1, z: z + 2.6 * k, off, size: k, beat: 3.2 });
  }
  gears(r, x, way, z, look, pile, k) {
    const y = r.base + 5.4 * k, put = (rad, dz, dy, speed, off) => { const g = this.add(new THREE.Mesh(this.keep(gearShape(rad * k)), MATTE)); g.position.set(x + way * 1.1, y + dy * k, z + dz * k); g.rotation.y = Math.PI / 2; this.moving.push((t) => { g.rotation.z = off + Math.floor(t * speed * 8) / 8 * (Math.PI / 6); }); };
    put(3, -1.6, 0, 1, 0); put(1.8, 3.1, 1.6, -5 / 3, 0.26);
    pile.box('panel', Math.min(x, x + way * 0.5), Math.max(x, x + way * 0.5), y - 4 * k, y + 4.4 * k, z - 4.4 * k, z + 4.4 * k, look.tint.map((v) => v * 0.55));
  }
  fan(r, x, way, z, look, pile, k) { this.wheel(r, x, r.base + 6 * k, z, way > 0 ? Math.PI / 2 : -Math.PI / 2, 2.7 * k, 0); }
  /** A fan in the wall, with light coming through it. */
  wheel(r, x, y, z, yaw, size, slow) {
    const g = this.add(new THREE.Group()), light = new THREE.Mesh(this.keep(new THREE.CircleGeometry(size, 8)), this.keep(new THREE.MeshBasicMaterial({ color: this.look.lamp }))), ring = new THREE.Mesh(this.keep(new THREE.TorusGeometry(size, 0.3, 4, 8)), this.keep(new THREE.MeshLambertMaterial({ color: '#5b576a', flatShading: true }))), blades = new THREE.Mesh(this.keep(fanShape(size)), MATTE);
    light.position.z = 0.1; ring.position.z = blades.position.z = 0.35; g.add(light, ring, blades); g.position.set(x, y, z); g.rotation.y = yaw;
    this.moving.push((t) => { blades.rotation.z = t * (slow ? 1.1 : 2.6); });
  }
  tank(r, x, way, z, look, pile, k) {
    const c = x + way * 3.2 * k, y = r.base, s = look.tint.map((v) => v * 1.1);
    pile.tube('sheet', [c, r.y0, z], [c, y + 5.5 * k, z], 2.5 * k, s, true); pile.tube('pipe', [c, y + 5 * k, z], [c, r.y1 - 8, z], 0.5 * k, s); pile.tube('pipe', [c, r.y1 - 8.2, z], [x, r.y1 - 8.2, z], 0.5 * k, s);
    for (const h of [0.4, 4.6]) pile.tube('hazard', [c, y + h * k, z], [c, y + (h + 0.5) * k, z], 2.58 * k, [1, 1, 1]);
    this.puffs.push({ x: c + way * 1.2 * k, y: y + 5.6 * k, z: z + 0.8 * k, off: noise(z), size: k * 1.3, beat: 2.4 });
  }
  pipes(r, x, way, z, look, pile, k) {
    for (const [dz, rad, out, tone] of [[-2.4, 0.55, 1, 1.1], [-0.9, 0.35, 0.8, 0.8], [0.6, 0.7, 1.2, 1], [2.3, 0.35, 0.8, 1.2]]) { pile.tube('pipe', [x + way * out * k, r.y0, z + dz * k], [x + way * out * k, r.y1 - 7, z + dz * k], rad * k, look.tint.map((v) => v * tone)); pile.tube('hazard', [x + way * out * k, r.base + 3 * k, z + dz * k], [x + way * out * k, r.base + 3.5 * k, z + dz * k], rad * k + 0.07, [1, 1, 1]); }
    const wheel = this.add(new THREE.Mesh(this.keep(new THREE.TorusGeometry(0.75 * k, 0.12 * k, 4, 8)), this.keep(new THREE.MeshLambertMaterial({ color: '#d0303a', flatShading: true })))); wheel.position.set(x + way * 2.1 * k, r.base + 1.8 * k, z + 0.6 * k); wheel.rotation.y = Math.PI / 2;
    this.puffs.push({ x: x + way * 1.9 * k, y: r.base + 6 * k, z: z - 0.9 * k, off: noise(z * 3), size: k * 0.8, beat: 4 });
  }
  /** Something hot that runs out of the wall into the pit. */
  pour(r, x, way, z, look, pile, k) {
    const c = x + way * 2.6 * k, y = r.base + 3.6 * k, s = look.tint;
    pile.box('panel', Math.min(x, c + way * k), Math.max(x, c + way * k), y - 0.7 * k, y, z - 1.7 * k, z + 1.7 * k, s); for (const e of [-1, 1]) pile.box('panel', Math.min(x, c + way * k), Math.max(x, c + way * k), y, y + 0.8 * k, z + e * 1.7 * k - 0.2, z + e * 1.7 * k + 0.2, s);
    const flow = this.keep(this.tiles.lava.map.clone()), paint = this.keep(new THREE.MeshBasicMaterial({ map: flow, side: THREE.DoubleSide })), tall = y - r.y0, sheet = this.keep(new THREE.PlaneGeometry(2.8 * k, tall)), over = this.keep(new THREE.PlaneGeometry(Math.abs(c + way * k - x), 2.8 * k)); flow.repeat.set(1, 1);
    const uv = sheet.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i), uv.getY(i) * tall / 5);
    const fall = this.add(new THREE.Mesh(sheet, paint)), top = this.add(new THREE.Mesh(over, paint)); fall.position.set(c + way * 1.05 * k, y - tall / 2 + 0.2, z); fall.rotation.y = Math.PI / 2; top.rotation.x = -Math.PI / 2; top.position.set((x + c + way * k) / 2, y + 0.2, z);
    this.moving.push((t) => { flow.offset.y = Math.floor(t * 26) / 32 % 1; });
    this.puffs.push({ x: c + way * k, y: r.y0 + 2, z, off: noise(z), size: k * 2, beat: 3 });
  }
  /** What holds a floor up: four posts, and a cross on each long side. */
  legs({ x, z, w, d, y }, low, look, pile) {
    if (y - low < 3) return;
    const a = w / 2 - 1.2, b = d / 2 - 1.2, s = look.tint.map((v, i) => v * 0.4 + look.pit[i] * 0.16);
    for (const i of [-1, 1]) for (const k of [-1, 1]) pile.beam('girder', [x + a * i, low, z + b * k], [x + a * i, y, z + b * k], 1.5, 1.5, s);
    for (const k of [-1, 1]) { pile.beam('panel', [x - a, low, z + b * k], [x + a, y, z + b * k], 0.5, 0.5, s); pile.beam('panel', [x - a, y, z + b * k], [x + a, low, z + b * k], 0.5, 0.5, s); }
  }
  /** The parts you can stand on or under: belts and stampers. */
  floors(map) {
    for (const b of map.belts ?? []) {
      const roll = this.keep(this.tiles.rubber.map.clone()), long = Math.abs(b.dx) > 0, w = b.x1 - b.x0, d = b.z1 - b.z0, run = long ? w : d, wide = long ? d : w, g = this.keep(new THREE.PlaneGeometry(wide, run)), uv = g.attributes.uv;
      for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(wide / 4)), uv.getY(i) * run / 2.5);
      const top = this.add(new THREE.Mesh(g, this.keep(new THREE.MeshLambertMaterial({ map: roll })))); top.receiveShadow = true;
      top.rotation.set(-Math.PI / 2, 0, Math.atan2(-b.dx, -b.dz)); top.position.set((b.x0 + b.x1) / 2, b.y + 0.02, (b.z0 + b.z1) / 2);
      const speed = Math.hypot(b.dx, b.dz) / 2.5; this.moving.push((t) => { roll.offset.y = -Math.floor(((t * speed) % 1) * 32) / 32; });
    }
    this.stamps = (map.stampers ?? []).map((s) => {
      const k = s.size / 3.2, head = this.add(new THREE.Mesh(headShape, MATTE)), plate = this.add(new THREE.Mesh(this.keep(new THREE.PlaneGeometry(s.size + 0.6, s.size + 0.6)), this.tiles.hazard)), lamp = this.add(new THREE.Mesh(this.keep(new THREE.BoxGeometry(s.size * 0.7, 0.25, s.size * 1.09)), this.dull));
      head.scale.set(k, 1, k); head.castShadow = true; plate.rotation.x = -Math.PI / 2; plate.position.set(s.x, s.y + 0.025, s.z); plate.receiveShadow = true;
      return { s, head, lamp };
    });
  }
  /** clock: the campaign's own time, for whatever can hit you. */
  update(time, clock) {
    if (!this.map) return;
    for (const move of this.moving) move(time);
    for (const { s, head, lamp } of this.stamps) {
      const at = stamperAt(s, clock), shake = at.part === 'warn' ? Math.sin(time * 70) * 0.05 : 0;
      head.position.set(s.x + shake, s.y + at.high, s.z); lamp.position.set(s.x, s.y + at.high + 1.55, s.z); lamp.material = at.part === 'warn' || at.part === 'fall' || at.part === 'down' ? this.red : this.dull;
    }
    const { m, q, p, s, up } = this, count = this.goods.map(() => 0); let h = 0;
    for (const c of this.chains) {
      const long = c.z1 - c.z0;
      for (let i = 0; i < c.n; i++) {
        const u = (((i / c.n + (time * 1.3 * c.way) / long) % 1) + 1) % 1, z = c.z0 + u * long, sway = Math.sin(time * 1.7 + i * 1.3) * 0.05, kind = (i + c.from) % this.goods.length;
        q.setFromAxisAngle(up, c.way > 0 ? 0 : Math.PI); s.setScalar(c.size);
        this.hooks.setMatrixAt(h++, m.compose(p.set(c.x, c.y - 2.2 * c.size, z), q, s));
        const n = count[kind]++; m.compose(p.set(c.x + sway, c.y - 4 * c.size, z), q, s);
        for (const part of this.goods[kind]) part?.setMatrixAt(n, m);
      }
    }
    if (this.hooks) { this.hooks.instanceMatrix.needsUpdate = true; for (const parts of this.goods) for (const part of parts) if (part) part.instanceMatrix.needsUpdate = true; }
    if (this.clouds) {
      q.identity();
      this.puffs.forEach((o, j) => { for (let i = 0; i < PUFFS; i++) { const u = ((time + o.off) / o.beat + i * 0.09) % 1, k = u < 0.75 ? Math.sin((u / 0.75) * Math.PI) : 0; this.clouds.setMatrixAt(j * PUFFS + i, m.compose(p.set(o.x + Math.sin(i * 2.4) * u * o.size, o.y + u * 4.5 * o.size, o.z + Math.cos(i * 2.4) * u * o.size), q, s.setScalar(Math.max(0.001, k * (0.5 + i * 0.12) * o.size * 1.3)))); } });
      this.clouds.instanceMatrix.needsUpdate = true;
    }
  }
}
