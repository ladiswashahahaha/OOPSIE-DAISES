// How enemies find their way. The map is sampled into a grid of standing places joined by
// walks, drops, leaps and jump pads. One search from the player then tells every enemy its
// next step at once, so a big horde costs no more than a single enemy. No graphics in here.
import { topAt, raycast } from './world.js';

const CELL = 1.5;
const STEP = 0.4;      // a little under what a body can really step up
const LEAP_UP = 3.3;   // highest ledge an enemy can leap onto
const LEAP_GAP = 4;    // widest gap, in cells
const BODY = 0.47, TALL = 1.8; // a little wider than a real body, so nobody scrapes along corners

export class Nav {
  constructor(map) {
    this.map = map;
    const real = map.solids.filter((s) => s.kind !== 'veil'), xs = real.flatMap((s) => [s.x0, s.x1]), zs = real.flatMap((s) => [s.z0, s.z1]); // nobody stands on a wall you can't see
    this.x0 = Math.min(...xs); this.z0 = Math.min(...zs);
    this.w = Math.ceil((Math.max(...xs) - this.x0) / CELL); this.d = Math.ceil((Math.max(...zs) - this.z0) / CELL);
    // Which solids are near each cell, so lookups don't search the whole map.
    this.near = Array.from({ length: this.w * this.d }, () => []);
    for (const s of map.solids) {
      for (let cz = this.cz(s.z0 - 1); cz <= this.cz(s.z1 + 1); cz++) for (let cx = this.cx(s.x0 - 1); cx <= this.cx(s.x1 + 1); cx++) this.solidsIn(cx, cz)?.push(s);
    }
    this.nodes = [];
    this.cells = Array.from({ length: this.w * this.d }, () => []);
    this.addNodes();
    this.addLinks();
    this.ways = []; // the way to each player: { goal, dist, next }. dist and next are the first one's
    Object.assign(this, { dist: this.way(0).dist, next: this.way(0).next });
  }
  cx(x) { return Math.floor((x - this.x0) / CELL); }
  cz(z) { return Math.floor((z - this.z0) / CELL); }
  inGrid(cx, cz) { return cx >= 0 && cz >= 0 && cx < this.w && cz < this.d; }
  solidsIn(cx, cz) { return this.inGrid(cx, cz) ? this.near[cz * this.w + cx] : null; }
  nodesIn(cx, cz) { return this.inGrid(cx, cz) ? this.cells[cz * this.w + cx] : []; }

  /** Highest surface at or below y (plus a step). Lava pools count as nothing. */
  ground(x, z, y) {
    let best = -Infinity, hazard = false;
    for (const s of this.solidsIn(this.cx(x), this.cz(z)) ?? []) {
      if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1 || s.kind === 'rock' || s.kind === 'veil') continue; // the ragged rim is no place to run
      const top = topAt(s, x, z);
      if (top <= y + STEP && top > best) { best = top; hazard = !!s.hazard; }
    }
    return hazard ? -Infinity : best;
  }
  /** Room for a body to stand here? */
  fits(x, z, y) {
    return !(this.solidsIn(this.cx(x), this.cz(z)) ?? []).some((s) =>
      x + BODY > s.x0 && x - BODY < s.x1 && z + BODY > s.z0 && z - BODY < s.z1 && topAt(s, x, z) > y + STEP && s.y0 < y + TALL);
  }

  addNodes() {
    for (let cz = 0; cz < this.d; cz++) for (let cx = 0; cx < this.w; cx++) {
      const x = this.x0 + (cx + 0.5) * CELL, z = this.z0 + (cz + 0.5) * CELL;
      const tops = new Set();
      for (const s of this.solidsIn(cx, cz)) {
        if (!s.hazard && s.kind !== 'rock' && s.kind !== 'veil' && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) tops.add(topAt(s, x, z));
      }
      for (const y of tops) {
        if (this.ground(x, z, y) !== y && this.ground(x, z, y - STEP) !== y) continue; // buried under something
        if (!this.fits(x, z, y)) continue;
        const node = { id: this.nodes.length, x, y, z, cx, cz, into: [], onPad: this.map.pads.some((p) => Math.hypot(p.x - x, p.z - z) < p.radius + 0.4 && Math.abs(p.y - y) < 0.5) };
        this.nodes.push(node);
        this.cells[cz * this.w + cx].push(node);
      }
    }
  }
  link(from, to, kind, cost) { to.into.push({ from, to, kind, cost: cost + (to.onPad ? 5 : 0) }); }

  /** Can a body simply walk from a to b? Follows the surface in small steps. */
  canWalk(a, b) {
    let y = a.y;
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.2)); // small steps, so ramp sides aren't mistaken for slopes
    for (let i = 1; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n;
      const g = this.ground(x, z, y);
      if (g < y - STEP || !this.fits(x, z, Math.min(y, g))) return false;
      y = g;
    }
    return Math.abs(y - b.y) < 0.6;
  }
  canLeap(a, b) {
    const top = Math.max(a.y, b.y) + 1.3;
    if (!this.fits(a.x, a.z, a.y) || raycast(this.map.solids, { x: a.x, y: a.y + 0.1, z: a.z }, { x: 0, y: 1, z: 0 }, top + TALL - a.y)) return false;
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    if ([0.2, 1.6].some((h) => raycast(this.map.solids, { x: a.x, y: top + h, z: a.z }, { x: dx / len, y: 0, z: dz / len }, len))) return false;
    const under = raycast(this.map.solids, { x: b.x, y: top + 0.2, z: b.z }, { x: 0, y: -1, z: 0 }, top - b.y + 1);
    return !!under && Math.abs(top + 0.2 - under.t - b.y) < 0.6; // nothing in the way on the way down
  }

  addLinks() {
    for (const a of this.nodes) {
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const long = dx && dz ? 1.41 : 1;
        let open = false;
        for (const b of this.nodesIn(a.cx + dx, a.cz + dz)) {
          const rise = b.y - a.y;
          if (this.canWalk(a, b)) { this.link(a, b, 'walk', long); open = true; }
          else if (dx && dz) continue;
          else if (rise < -STEP && this.fits(b.x, b.z, a.y) && this.ground(b.x, b.z, a.y) === b.y) { this.link(a, b, 'drop', long + 1); }
          else if (rise > 0 && rise <= LEAP_UP && this.canLeap(a, b)) this.link(a, b, 'leap', 3 + rise);
        }
        if (open || (dx && dz)) continue;
        for (let far = 2; far <= LEAP_GAP; far++) { // a gap or a drop next door: look across it
          const b = this.nodesIn(a.cx + dx * far, a.cz + dz * far).find((n) => n.y - a.y <= 2 && n.y - a.y > -2.5)
            ?? (this.nodesIn(a.cx + dx, a.cz + dz).length ? null : this.nodesIn(a.cx + dx * far, a.cz + dz * far).find((n) => n.y < a.y && n.y - a.y > -14));
          if (!b) continue;
          if (this.canLeap(a, b)) this.link(a, b, 'leap', far + 3);
          break;
        }
      }
    }
    for (const p of this.map.pads) {
      const from = this.locate(p.x, p.y, p.z), to = this.locate(p.to.x, p.to.y, p.to.z);
      if (from && to) to.into.push({ from, to, kind: 'pad', cost: 4, at: p });
    }
  }

  /** The standing place closest to (or under) a point, or null. */
  locate(x, y, z, reach = 3) {
    return this.closest(x, y, z, reach, 0.8) ?? this.closest(x, y, z, reach, 6); // down on the rim: the edge above
  }
  closest(x, y, z, reach, above) {
    const cx = this.cx(x), cz = this.cz(z);
    let best = null, bestScore = Infinity;
    for (let r = 0; r <= reach; r++) {
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        for (const n of this.nodesIn(cx + dx, cz + dz)) {
          if (n.y > y + above) continue;
          const score = Math.hypot(n.x - x, n.z - z) + Math.abs(y - n.y) * 0.7;
          if (score < bestScore) { best = n; bestScore = score; }
        }
      }
      if (best && r > 0) return best;
    }
    return best;
  }

  way(n) { return (this.ways[n] ??= { goal: null, dist: new Float32Array(this.nodes.length).fill(Infinity), next: new Array(this.nodes.length).fill(null) }); }
  /** Works out the way to a goal from everywhere. dist is in cells; next is the link to take. n: which player it is for. */
  aimAt(goal, n = 0) {
    const way = this.way(n), { dist, next } = way;
    if (!goal || goal === way.goal) return;
    way.goal = goal;
    dist.fill(Infinity); next.fill(null);
    dist[goal.id] = 0;
    const buckets = [[goal]]; // whole-number buckets are close enough, and much faster than sorting
    for (let i = 0; i < buckets.length; i++) {
      for (let k = 0; k < (buckets[i]?.length ?? 0); k++) {
        const node = buckets[i][k];
        if (Math.floor(dist[node.id]) !== i) continue;
        for (const l of node.into) {
          const d = dist[node.id] + l.cost;
          if (d >= dist[l.from.id] - 1e-4) continue;
          dist[l.from.id] = d; next[l.from.id] = l;
          (buckets[Math.floor(d)] ??= []).push(l.from);
        }
      }
    }
  }
}
