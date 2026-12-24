// Turns a map into its picture: walls with rows and light slits, real steps, capped columns,
// trimmed edges, rock, and light worked out per corner so that nooks are dark and lamps glow.
import * as THREE from 'three';
import { topAt } from './world.js';
import { SKINS } from './systemtiles.js';

const TILE = 2.5;       // size of a floor or wall tile
const CELL = 1.25;      // surfaces are cut this small, so light can vary across them
const AMBER = [1.5, 0.62, 0.16], LAVA = [1.9, 0.5, 0.1], BLUE = [0.15, 0.7, 1.5];
const HOT = [1.5, 0.34, 0.05], ASH = [0.16, 0.16, 0.2], BELOW = { vault: [0.32, 0.2, 0.36], office: [0.62, 0.58, 0.42], bin: [0.4, 0.48, 0.18], update: [0.62, 0.6, 0.72], dawn: [0.9, 0.42, 0.34], acid: [0.34, 1.1, 0.1], tar: [0.8, 0.46, 0.12], storm: [0.6, 0.26, 1.25], bath: [0.3, 0.95, 0.85], belly: [0.5, 1, 0.12], mist: [0.14, 0.5, 0.8], pond: [0.12, 0.5, 0.3], larder: [0.3, 0.05, 0.04], void: ASH }; // what the sea below throws up at undersides
const TINT = { // a little colour per kind of thing, so shapes read from far away
  floor: [1, 0.98, 1], wall: [0.98, 0.9, 0.92], slab: [1.05, 1, 1.02], column: [1.22, 1.12, 1.06], spire: [0.8, 0.7, 0.8], turret: [0.8, 0.7, 0.8],
  toe: [1.75, 1.12, 0.92], nail: [1.75, 1.6, 1.2], flesh: [1.7, 0.5, 0.58], bone: [1.7, 1.58, 1.35], // the Toelicker's bath, and its insides
  soil: [0.86, 0.72, 0.6], pot: [1.75, 0.82, 0.5], plank: [1.2, 0.95, 0.72], // the gardener's own garden
  low: [1.1, 1.02, 1], stairs: [1.16, 1.08, 1.05], ramp: [1.05, 1, 1.05], rock: [0.95, 0.72, 0.7], trim: [1.42, 1.3, 1.22],
};
const KIND = { steel: 'wall', brick: 'wall', plate: 'slab' }; // the boss arena's names

/** Quick "is this point inside something solid", and "what is around here". */
class Around {
  constructor(solids) {
    this.map = new Map();
    for (const s of solids) for (let i = Math.floor(s.x0 / 4); i <= Math.floor(s.x1 / 4); i++) for (let k = Math.floor(s.z0 / 4); k <= Math.floor(s.z1 / 4); k++) {
      const key = i * 4096 + k;
      if (!this.map.has(key)) this.map.set(key, []);
      this.map.get(key).push(s);
    }
  }
  at(x, z) { return this.map.get(Math.floor(x / 4) * 4096 + Math.floor(z / 4)) ?? []; }
  inside(x, y, z, not) {
    for (const s of this.at(x, z)) if (s !== not && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && y > s.y0 && y < topAt(s, x, z)) return s;
    return null;
  }
}

class Batch {
  positions = []; normals = []; uvs = []; colours = []; index = [];
  quad(corners, normal, uvs, colours) {
    const base = this.positions.length / 3;
    for (let i = 0; i < 4; i++) { this.positions.push(...corners[i]); this.normals.push(...normal); this.uvs.push(...uvs[i]); this.colours.push(...colours[i]); }
    // Cut along the diagonal that keeps shading even.
    const sum = (c) => c[0] + c[1] + c[2];
    if (sum(colours[0]) + sum(colours[2]) > sum(colours[1]) + sum(colours[3])) this.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else this.index.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    for (const [name, list, size] of [['position', this.positions, 3], ['normal', this.normals, 3], ['uv', this.uvs, 2], ['color', this.colours, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    g.setIndex(this.index);
    return g;
  }
}

const cuts = (from, to, step, start = 0) => { // from, every multiple of step in between, to
  const out = [from];
  for (let v = Math.floor((from - start) / step) * step + start + step; v < to - 0.01; v += step) if (v > from + 0.01) out.push(v);
  out.push(to);
  return out;
};
const noise = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };

/** Returns { batches: { tile: geometry }, lights } for a map. No scene objects in here. */
export function buildSurfaces(map) {
  if (map.solids.some((s) => s.kind === 'veil')) map = { ...map, solids: map.solids.filter((s) => s.kind !== 'veil') }; // nothing to see
  const around = new Around(map.solids), batches = {}, bottom = (map.lavaLevel ?? -60) > -30 ? -8 : -40, dead = map.sea === 'void';
  const into = (tile) => (batches[tile] ??= new Batch());

  // ---------- Light ----------
  const lights = [];
  for (const s of map.solids) {
    const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2;
    if (s.kind === 'pylon') lights.push({ x, y: s.y0 + 2.2, z, reach: 8, colour: AMBER });
    if (s.kind === 'lava') for (const px of cuts(s.x0, s.x1, 5)) for (const pz of cuts(s.z0, s.z1, 5)) lights.push({ x: px, y: s.y1, z: pz, reach: 6.5, colour: LAVA, soft: 0.55 });
  }
  for (const l of map.hall?.lamps ?? []) lights.push(l);
  for (const p of map.pads) lights.push({ x: p.x, y: p.y + 0.6, z: p.z, reach: 4.5, colour: BLUE });
  if (dead) for (const l of lights) if (l.colour !== BLUE) l.colour = ASH;
  const near = new Map();
  for (const l of lights) for (let i = Math.floor((l.x - l.reach) / 8); i <= Math.floor((l.x + l.reach) / 8); i++) for (let k = Math.floor((l.z - l.reach) / 8); k <= Math.floor((l.z + l.reach) / 8); k++) {
    const key = i * 4096 + k;
    if (!near.has(key)) near.set(key, []);
    near.get(key).push(l);
  }
  const seen = new Map();
  /** Light at a point on a surface facing n: darker near other things, coloured near lamps and lava. */
  function light(x, y, z, n) {
    const key = `${Math.round(x * 16)},${Math.round(y * 16)},${Math.round(z * 16)},${n[0].toFixed(1)}${n[1].toFixed(1)}${n[2].toFixed(1)}`;
    const old = seen.get(key);
    if (old) return old;
    const a = Math.abs(n[1]) > 0.7 ? [1, 0, 0] : [0, 1, 0];
    const b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]];
    let hidden = 0, total = 0;
    for (let i = 0; i < 9; i++) {
      const ang = (i / 8) * 6.283 + 0.35, flat = i === 8 ? 0 : 0.8, up = i === 8 ? 1 : 0.6, ca = Math.cos(ang) * flat, sa = Math.sin(ang) * flat;
      const dx = n[0] * up + a[0] * ca + b[0] * sa, dy = n[1] * up + a[1] * ca + b[1] * sa, dz = n[2] * up + a[2] * ca + b[2] * sa;
      for (const [far, weight] of [[0.5, 1], [1.4, 0.9], [3, 0.7], [5.5, 0.4]]) {
        total += weight;
        if (around.inside(x + dx * far, y + dy * far, z + dz * far)) { for (const w of [1, 0.9, 0.7, 0.4]) if (w <= weight) hidden += w; break; }
      }
    }
    const open = 1 - 0.8 * Math.min(1, hidden / 27);
    const c = [open * open, open * open, open * open * 1.04];
    if (y < -3) { // the sea far below lights the undersides
      const heat = Math.min(1, (-3 - y) / -bottom) ** 1.3;
      const below = BELOW[map.sea] ?? HOT;
      for (let i = 0; i < 3; i++) c[i] += below[i] * heat;
    }
    for (const l of near.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8)) ?? []) {
      const dx = l.x - x, dy = l.y - y, dz = l.z - z, d = Math.hypot(dx, dy, dz);
      if (d >= l.reach) continue;
      const facing = Math.max(0, (dx * n[0] + dy * n[1] + dz * n[2]) / (d || 1)) * 0.7 + 0.3;
      const k = (1 - d / l.reach) ** 2 * facing * (l.soft ?? 1) * 1.7;
      for (let i = 0; i < 3; i++) c[i] += l.colour[i] * k;
    }
    seen.set(key, c);
    return c;
  }
  function quad(tile, corners, n, uvs, tint = [1, 1, 1]) {
    into(tile).quad(corners, n, uvs, corners.map(([x, y, z]) => { const c = light(x + n[0] * 0.04, y + n[1] * 0.04, z + n[2] * 0.04, n); return [c[0] * tint[0], c[1] * tint[1], c[2] * tint[2]]; }));
  }
  /** A plain block for trims and mouldings, in one tile. */
  function block(tile, x0, x1, y0, y1, z0, z1, tint, size = TILE) {
    const w = (x1 - x0) / size, h = (y1 - y0) / size, d = (z1 - z0) / size, uv = (u, v) => [[0, 0], [u, 0], [u, v], [0, v]];
    quad(tile, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], uv(w, h), tint);
    quad(tile, [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], uv(w, h), tint);
    quad(tile, [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], uv(d, h), tint);
    quad(tile, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], uv(d, h), tint);
    quad(tile, [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], uv(w, d), tint);
    quad(tile, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], uv(w, d), tint);
  }

  // ---------- Flat tops, and slopes ----------
  const tintOf = (s, kind) => (s.skin ? SKINS[s.skin].tint : TINT[kind]);
  const floorAt = (x, y, z) => { const s = around.inside(x, y - 0.1, z); return !!s && s.kind !== 'rock'; };
  function topTile(s, kind, x, y, z) {
    if (s.skin) return SKINS[s.skin].top;
    if (kind !== 'floor') return { wall: 'concrete', slab: 'rivets', spire: 'concrete', turret: 'concrete', column: 'concrete', low: 'concrete', lava: 'lava', soil: 'dirt', pot: 'dirt', plank: 'crate', rock: 'rock', crate: 'crate', pylon: 'rivets', ramp: 'striped', flesh: 'rock' }[kind] ?? 'concrete';
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => !floorAt(x + dx * 1.9, y, z + dz * 1.9))) return 'concrete'; // a border all round
    const cell = map.cells.reduce((best, c) => (!best || Math.hypot(c.x - x, c.z - z) < Math.hypot(best.x - x, best.z - z) ? c : best), null);
    if (cell && (Math.abs(x - cell.x) < TILE || Math.abs(z - cell.z) < TILE)) return 'rivets'; // paths that lead to the landmark
    return 'plates';
  }
  function top(s, kind) {
    const tint = tintOf(s, kind), start = kind === 'crate' ? null : 0;
    const xs = kind === 'crate' ? [s.x0, s.x1] : cuts(s.x0, s.x1, CELL, start), zs = kind === 'crate' ? [s.z0, s.z1] : cuts(s.z0, s.z1, CELL, start);
    const size = kind === 'crate' ? 1.3 : TILE;
    const k = s.ramp ? (s.y1 - s.ramp.low) / (s.ramp.axis === 'x' ? s.x1 - s.x0 : s.z1 - s.z0) * s.ramp.sign : 0, len = Math.hypot(1, k);
    const n = !s.ramp ? [0, 1, 0] : s.ramp.axis === 'x' ? [-k / len, 1 / len, 0] : [0, 1 / len, -k / len];
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
      const [x0, x1, z0, z1] = [xs[i], xs[i + 1], zs[j], zs[j + 1]], mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, y = topAt(s, mx, mz);
      const covered = (x, z) => { const o = around.inside(x, topAt(s, x, z) + 0.02, z, s); return o && !o.ramp; };
      if (covered(mx, mz) && covered(x0 + 0.02, z0 + 0.02) && covered(x1 - 0.02, z1 - 0.02) && covered(x0 + 0.02, z1 - 0.02) && covered(x1 - 0.02, z0 + 0.02)) continue;
      const own = kind === 'crate' ? [s.x0, s.z0] : [0, 0], uv = (x, z) => [(x - own[0]) / size, (z - own[1]) / size];
      quad(topTile(s, kind, mx, y, mz), [[x0, topAt(s, x0, z0), z0], [x0, topAt(s, x0, z1), z1], [x1, topAt(s, x1, z1), z1], [x1, topAt(s, x1, z0), z0]], n, [uv(x0, z0), uv(x0, z1), uv(x1, z1), uv(x1, z0)], tint);
    }
  }
  function under(s, kind) {
    const tile = kind === 'slab' || map.hall ? 'plates' : 'rock';
    const xs = cuts(s.x0, s.x1, TILE), zs = cuts(s.z0, s.z1, TILE);
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
      const [x0, x1, z0, z1] = [xs[i], xs[i + 1], zs[j], zs[j + 1]];
      if (around.inside((x0 + x1) / 2, s.y0 - 0.05, (z0 + z1) / 2, s)) continue;
      quad(tile, [[x0, s.y0, z0], [x1, s.y0, z0], [x1, s.y0, z1], [x0, s.y0, z1]], [0, -1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => [x / TILE, z / TILE]), TINT[kind]);
    }
  }

  // ---------- Walls ----------
  const facesOf = (s) => [
    { a: [s.x0, s.z1], u: [1, 0], w: s.x1 - s.x0, n: [0, 0, 1] }, { a: [s.x1, s.z0], u: [-1, 0], w: s.x1 - s.x0, n: [0, 0, -1] },
    { a: [s.x1, s.z1], u: [0, -1], w: s.z1 - s.z0, n: [1, 0, 0] }, { a: [s.x0, s.z0], u: [0, 1], w: s.z1 - s.z0, n: [-1, 0, 0] },
  ];
  function wallTile(kind, c, cols, r, rows) {
    if (kind === 'crate' || kind === 'pylon') return kind === 'crate' ? 'crate' : 'panel';
    if (kind === 'rock' || kind === 'lava') return 'rock';
    if (kind === 'floor') return r === rows - 1 ? 'panel' : map.hall ? 'girder' : 'rock';
    if (kind === 'slab') return 'panel';
    if (['column', 'toe', 'nail', 'bone'].includes(kind)) return 'concrete';
    if (kind === 'flesh') return 'rock';
    if (kind === 'soil') return r === rows - 1 ? 'grass' : 'dirt';
    if (kind === 'pot') return 'concrete';
    if (kind === 'plank') return 'crate';
    if (kind === 'low') return 'brick';
    if (kind === 'spire' || kind === 'turret') return cols > 1 ? 'plates' : 'panel';
    if (rows >= 2 && r === rows - 1) return 'panel';
    const beat = Math.abs(c - (cols - 1) / 2) % 3; // evenly spaced, and the same from both ends
    if (rows >= 3 && r === rows - 2 && beat < 0.6) return 'ember';
    if (rows >= 3 && r === 0 && beat >= 1 && beat < 1.6) return 'vent';
    return 'brick';
  }
  function walls(s, kind) {
    const tall = s.y1 - s.y0, size = kind === 'crate' ? 1.3 : kind === 'rock' ? 5 : TILE, tint = tintOf(s, kind);
    for (const { a, u, w, n } of facesOf(s)) {
      const cols = Math.max(1, Math.round(w / size)), rows = Math.max(1, Math.round(tall / size));
      const split = kind === 'crate' || kind === 'rock' ? 1 : 2, nu = cols * split, nv = rows * split;
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        const [u0, u1, v0, v1] = [i / nu, (i + 1) / nu, j / nv, (j + 1) / nv];
        const px = (t) => a[0] + u[0] * w * t, pz = (t) => a[1] + u[1] * w * t, py = (t) => s.y0 + tall * t;
        const buried = (t, v) => around.inside(px(t) + n[0] * 0.03, py(v), pz(t) + n[2] * 0.03, s);
        const e = 0.02;
        if (buried((u0 + u1) / 2, (v0 + v1) / 2) && buried(u0 + e / w, v0 + e / tall) && buried(u1 - e / w, v1 - e / tall) && buried(u0 + e / w, v1 - e / tall) && buried(u1 - e / w, v0 + e / tall)) continue;
        const c = Math.floor(i / split), r = Math.floor(j / split), uv = (x, y) => [x * cols - c, y * rows - r];
        quad(s.skin ? SKINS[s.skin].side : wallTile(kind, c, cols, r, rows), [[px(u0), py(v0), pz(u0)], [px(u1), py(v0), pz(u1)], [px(u1), py(v1), pz(u1)], [px(u0), py(v1), pz(u0)]], n, [uv(u0, v0), uv(u1, v0), uv(u1, v1), uv(u0, v1)], tint);
      }
      // Buttresses break up long, high walls.
      if (kind === 'wall' && tall >= 3.5 && w >= 7 && !s.skin) {
        const count = Math.max(2, Math.round(w / 5) + 1);
        for (let i = 0; i < count; i++) {
          const at = 0.55 + ((w - 1.1) * i) / (count - 1), x = a[0] + u[0] * at, z = a[1] + u[1] * at;
          if (around.inside(x + n[0] * 0.5, s.y0 + tall / 2, z + n[2] * 0.5, s) || around.inside(x + n[0] * 0.5, s.y0 + 0.4, z + n[2] * 0.5, s) || around.inside(x + n[0] * 0.5, s.y1 - 0.4, z + n[2] * 0.5, s)) continue;
          const hx = u[0] ? 0.5 : 0.16, hz = u[1] ? 0.5 : 0.16, cx = x + n[0] * 0.16, cz = z + n[2] * 0.16;
          block('concrete', cx - hx, cx + hx, s.y0, s.y1 - 0.3, cz - hz, cz + hz, TINT.column);
          block('concrete', cx - hx - (n[0] ? 0.12 : 0.1), cx + hx + (n[0] ? 0.12 : 0.1), s.y0, s.y0 + 0.7, cz - hz - (n[2] ? 0.12 : 0.1), cz + hz + (n[2] ? 0.12 : 0.1), TINT.column);
        }
      }
    }
  }
  /** A lip along every top edge that you could walk off, however the blocks below are joined. */
  function trims(s, kind) {
    const deep = kind === 'floor' ? 0.55 : kind === 'low' ? 0.22 : 0.4, out = kind === 'low' ? 0.07 : 0.16;
    for (const { a, u, w, n } of facesOf(s)) {
      const parts = Math.max(1, Math.round(w / CELL));
      let from = null;
      const finish = (to) => {
        if (from === null) return;
        const x0 = a[0] + u[0] * from, z0 = a[1] + u[1] * from, x1 = a[0] + u[0] * to, z1 = a[1] + u[1] * to;
        const lo = (p, q, k) => Math.min(p, q) - Math.max(0, -n[k] * out) - (n[k] ? 0.12 * Math.max(0, n[k]) : 0), hi = (p, q, k) => Math.max(p, q) + Math.max(0, n[k] * out) + (n[k] ? 0.12 * Math.max(0, -n[k]) : 0);
        block('concrete', lo(x0, x1, 0), hi(x0, x1, 0), s.y1 - deep, s.y1 + 0.035, lo(z0, z1, 2), hi(z0, z1, 2), TINT.trim);
        from = null;
      };
      for (let i = 0; i < parts; i++) {
        const at = ((i + 0.5) / parts) * w, x = a[0] + u[0] * at + n[0] * 0.1, z = a[1] + u[1] * at + n[2] * 0.1;
        const free = !around.inside(x, s.y1 - 0.12, z, s) && !around.inside(x, s.y1 + 0.1, z, s) && !around.inside(x - n[0] * 0.25, s.y1 + 0.1, z - n[2] * 0.25, s);
        if (free) from ??= (i / parts) * w; else finish((i / parts) * w);
      }
      finish(w);
    }
  }
  function steps(s) {
    const { axis, sign, low } = s.ramp, onX = axis === 'x', length = onX ? s.x1 - s.x0 : s.z1 - s.z0, rise = s.y1 - low;
    const count = Math.max(2, Math.round(rise / 0.36)), deep = length / count;
    for (let i = 0; i < count; i++) {
      const y1 = low + (rise * (i + 0.5)) / count, from = sign > 0 ? i * deep : length - (i + 1) * deep;
      const x0 = onX ? s.x0 + from : s.x0, x1 = onX ? x0 + deep : s.x1, z0 = onX ? s.z0 : s.z0 + from, z1 = onX ? s.z1 : z0 + deep;
      const shade = i % 2 ? TINT.stairs : TINT.stairs.map((v) => v * 0.9);
      const wide = onX ? cuts(z0, z1, TILE) : cuts(x0, x1, TILE), up = rise / count;
      for (let k = 0; k < wide.length - 1; k++) {
        const [p, q] = [wide[k], wide[k + 1]];
        const [ax, bx, az, bz] = onX ? [x0, x1, p, q] : [p, q, z0, z1];
        const uv = [[0, 0], [0, 0.45], [1, 0.45], [1, 0]];
        quad('concrete', [[ax, y1, az], [ax, y1, bz], [bx, y1, bz], [bx, y1, az]], [0, 1, 0], onX ? [[0, 0], [1, 0], [1, 0.45], [0, 0.45]] : uv, shade);
        const face = onX ? (sign > 0 ? ax : bx) : (sign > 0 ? az : bz), y0 = y1 - up;
        const riser = onX ? [[face, y0, sign > 0 ? az : bz], [face, y0, sign > 0 ? bz : az], [face, y1, sign > 0 ? bz : az], [face, y1, sign > 0 ? az : bz]]
          : [[sign > 0 ? bx : ax, y0, face], [sign > 0 ? ax : bx, y0, face], [sign > 0 ? ax : bx, y1, face], [sign > 0 ? bx : ax, y1, face]];
        quad('concrete', riser, onX ? [-sign, 0, 0] : [0, 0, -sign], [[0, 0.5], [1, 0.5], [1, 0.62], [0, 0.62]], shade.map((v) => v * 0.8));
      }
    }
    // The last riser, from the top step up to the ground behind it. Without it you see through the gap.
    const face = onX ? (sign > 0 ? s.x1 : s.x0) : (sign > 0 ? s.z1 : s.z0), y0 = s.y1 - rise / count / 2 - 0.02;
    const wide = onX ? cuts(s.z0, s.z1, TILE) : cuts(s.x0, s.x1, TILE), shade = TINT.stairs.map((v) => v * 0.8);
    for (let k = 0; k < wide.length - 1; k++) {
      const [p, q] = (onX ? sign > 0 : sign < 0) ? [wide[k], wide[k + 1]] : [wide[k + 1], wide[k]];
      const at = (t, y) => (onX ? [face, y, t] : [t, y, face]);
      quad('concrete', [at(p, y0), at(q, y0), at(q, s.y1), at(p, s.y1)], onX ? [-sign, 0, 0] : [0, 0, -sign], [[0, 0.5], [1, 0.5], [1, 0.62], [0, 0.62]], shade);
    }
  }
  /** The sloping sides of ramps and stairs, with a lip along the top. */
  function slopeSides(s) {
    for (const { a, u, w, n } of facesOf(s)) {
      const parts = Math.max(1, Math.round(w / CELL));
      const along = s.ramp.axis === 'x' ? u[0] !== 0 : u[1] !== 0;
      for (let i = 0; i < parts; i++) {
        const [t0, t1] = [(i / parts) * w, ((i + 1) / parts) * w], p = (t) => [a[0] + u[0] * t, a[1] + u[1] * t];
        const [[x0, z0], [x1, z1]] = [p(t0), p(t1)], h0 = topAt(s, x0, z0), h1 = topAt(s, x1, z1);
        const mx = (x0 + x1) / 2 + n[0] * 0.05, mz = (z0 + z1) / 2 + n[2] * 0.05, mh = (h0 + h1) / 2;
        if (!around.inside(mx, s.y0 + 0.05, mz, s) || !around.inside(mx, mh - 0.05, mz, s)) {
          quad('brick', [[x0, s.y0, z0], [x1, s.y0, z1], [x1, h1, z1], [x0, h0, z0]], n, [[t0, s.y0], [t1, s.y0], [t1, h1], [t0, h0]].map(([q, r]) => [q / TILE, r / TILE]), TINT.wall);
        }
        if (!along || around.inside(mx, mh + 0.05, mz, s) || around.inside(mx, mh - 0.3, mz, s)) continue;
        const o = 0.14, rim = 0.24, drop = 0.4, X = n[0] * o, Z = n[2] * o, bx = -n[0] * 0.22, bz = -n[2] * 0.22, uv = [[0, 0], [0.5, 0], [0.5, 0.2], [0, 0.2]];
        quad('concrete', [[x0 + X, h0 - drop, z0 + Z], [x1 + X, h1 - drop, z1 + Z], [x1 + X, h1 + rim, z1 + Z], [x0 + X, h0 + rim, z0 + Z]], n, uv, TINT.trim);
        quad('concrete', [[x0 + X, h0 + rim, z0 + Z], [x1 + X, h1 + rim, z1 + Z], [x1 + bx, h1 + rim, z1 + bz], [x0 + bx, h0 + rim, z0 + bz]], [0, 1, 0], uv, TINT.trim);
        quad('concrete', [[x1 + bx, h1 - 0.1, z1 + bz], [x0 + bx, h0 - 0.1, z0 + bz], [x0 + bx, h0 + rim, z0 + bz], [x1 + bx, h1 + rim, z1 + bz]], [-n[0], 0, -n[2]], uv, TINT.trim);
      }
    }
  }
  function ringed(s) { // base, head and light slits for columns and landmarks
    const w = s.x1 - s.x0, d = s.z1 - s.z0, tall = s.y1 - s.y0;
    const band = (y0, y1, o) => block('concrete', s.x0 - o, s.x1 + o, y0, y1, s.z0 - o, s.z1 + o, TINT.trim);
    if (tall > 2.5) { band(s.y0, s.y0 + 0.6, 0.2); band(s.y1 - 0.5, s.y1, 0.22); }
    if (tall > 6) band(s.y1 - 0.85, s.y1 - 0.5, 0.1);
    if (s.kind === 'column') return;
    for (let y = s.y0 + 4; y < s.y1 - 2; y += 4) band(y, y + 0.35, 0.14);
    if (s.kind === 'spire') for (const { a, u, w: wide, n } of facesOf(s)) {
      const slit = Math.min(0.5, wide * 0.16), mid = wide / 2, o = 0.05;
      for (let y = s.y0 + 0.9; y < s.y1 - 2.4; y += 4) {
        const p = (t, h) => [a[0] + u[0] * t + n[0] * o, h, a[1] + u[1] * t + n[2] * o], y1 = Math.min(y + 2.9, s.y1 - 1);
        into('glow').quad([p(mid - slit, y), p(mid + slit, y), p(mid + slit, y1), p(mid - slit, y1)], n, [[0, 0], [1, 0], [1, 1], [0, 1]], [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]]);
      }
    }
    // It narrows towards the top.
    const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2;
    let y = s.y1;
    for (const [k, h] of [[0.72, 0.9], [0.42, 1.6], [0.16, 3]]) { block(s.kind === 'spire' && k === 0.42 ? 'lava' : 'panel', x - (w / 2) * k, x + (w / 2) * k, y, y + h, z - (d / 2) * k, z + (d / 2) * k, TINT.spire); y += h; }
  }

  for (const s of map.solids) {
    if (s.kind === 'barrel') continue;
    const kind = KIND[s.kind] ?? s.kind;
    if (s.ramp) {
      if (s.kind === 'stairs' || s.kind === 'plate') steps(s); else top(s, 'ramp');
      slopeSides(s); under(s, 'slab');
      continue;
    }
    top(s, kind); under(s, kind); walls(s, kind);
    if (['floor', 'wall', 'slab', 'low'].includes(kind)) trims(s, kind);
    if (['column', 'spire', 'turret'].includes(kind)) ringed(s);
    if (kind === 'rock') boulders(s);
  }
  for (const s of map.scenery ?? []) { top(s, 'rock'); under(s, 'rock'); walls(s, 'rock'); boulders(s); }
  /** Lumps on the rock, so islands look broken off instead of cut out. */
  function boulders(s) {
    if (s.y0 > s.y1 - 1) return;
    facesOf(s).forEach(({ a, u, w, n }, f) => {
      for (let t = 1.5; t < w - 1; t += 3.5) {
        const r = noise(s.x0 + t, s.z0 + f * 7.3 + s.y0), q = noise(t * 3.1 + s.y1, s.x1 + f);
        if (r < 0.35) continue;
        const half = 0.8 + q * 1.5, out = 0.4 + r * 1.3, x = a[0] + u[0] * t, z = a[1] + u[1] * t, y1 = s.y1 - 0.4 - q * (s.y1 - s.y0) * 0.5, y0 = Math.max(s.y0 - 1.5, y1 - 2 - r * 3);
        if (around.inside(x + n[0] * (out + 0.4), y1, z + n[2] * (out + 0.4), s)) continue;
        const hx = u[0] ? half : out, hz = u[1] ? half : out;
        block('rock', x - hx, x + hx, y0, y1, z - hz, z + hz, TINT.rock.map((v) => v * (0.8 + q * 0.4)), 5);
      }
    });
  }
  const out = {};
  for (const [tile, batch] of Object.entries(batches)) out[tile] = batch.geometry();
  return out;
}
