// The factory around the campaign: which halls a level is made of, and the machines you can touch. Every level is indoors.
// indoors() looks at a finished map and puts a hall around every part of it, up to the next dividing wall: four
// walls going all the way down to whatever is glowing in the pit, and a high roof. worksview.js draws them.
//
//   map.hall = { kind, rooms, high }   kind: a name from LOOKS in worksview.js
//   room: { x0, x1, z0, z1, y0: the pit, y1: the roof, base: height of its floor, holes: [{ side, a0, a1, y0, y1 }], bare: sides without a wall }
//   map.hall.lamps: where the ceiling lamps hang, as lights for build.js
//         side is 'x0', 'x1', 'z0' or 'z1'; a hole runs from a0 to a1 along it
//   map.belts:    { x0, x1, z0, z1, y, dx, dz }, a floor that takes you along (metres a second). player.js does that for everybody.
//   map.stampers: { x, z, y, size, every, offset }, comes down on whoever stands on its plate. campaign.js does that.
// No graphics in here.

const SIDE = 7, ROOF = 11, GRID = 2.5, INTO = 0.42; // metres: next to the floor, over the highest thing you can stand on, and into the dividing walls
export const STAMP = { warn: 0.9, fall: 0.12, down: 0.45, rise: 1.1, high: 6 };

const seen = (s) => s.kind !== 'veil' && s.kind !== 'rock';
const up = (v) => Math.ceil(v / GRID) * GRID;

/** A room around these solids. */
function around(solids, z0, z1, pit) {
  let x0 = Infinity, x1 = -Infinity, top = -Infinity, base = 0, biggest = 0;
  for (const s of solids) {
    x0 = Math.min(x0, s.x0); x1 = Math.max(x1, s.x1); top = Math.max(top, s.y1);
    const area = (s.x1 - s.x0) * (s.z1 - s.z0);
    if (s.kind === 'floor' && area > biggest) { biggest = area; base = s.y1; }
  }
  return { x0: Math.floor(x0 - SIDE), x1: Math.ceil(x1 + SIDE), z0, z1, y0: pit, y1: up(top + ROOF), base, holes: [], bare: [] };
}

/** The colour of the lamps on the ceiling. */
export const LAMP = { chair: [1, 0.55, 0.2], office: [0.75, 0.72, 0.5], bin: [0.7, 0.8, 0.3], servers: [1.1, 0.34, 0.16], storage: [1, 0.62, 0.22], firewall: [1.2, 0.42, 0.12], update: [0.62, 0.62, 0.8], wayout: [1.1, 0.4, 0.3] };
const APART = 15;
/** Pools of light on the floor, under lamps on long cables. hang: how high the lamp itself is. */
function lampsOf(r, colour) {
  const out = [], nx = Math.max(1, Math.round((r.x1 - r.x0) / APART / 1.3)), nz = Math.max(1, Math.round((r.z1 - r.z0) / APART));
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) out.push({ x: r.x0 + (r.x1 - r.x0) * (i + 0.5) / nx, y: r.base + 5, z: r.z0 + (r.z1 - r.z0) * (k + 0.5) / nz, reach: 12, colour, soft: 0.6, hang: r.y1 - 5.5, roof: r.y1 });
  return out;
}

/** options: { kind, rooms: for a level that isn't one hall after the other, solid: false when the walls are only for show, side, roof: for a boss's arena } */
export function indoors(map, { kind, rooms, solid = true, side, roof } = {}) {
  const pit = (map.lavaLevel ?? -32) - 1, real = map.solids.filter(seen);
  if (!real.length) return map;
  const z0 = Math.min(...real.map((s) => s.z0)), z1 = Math.max(...real.map((s) => s.z1));
  if (!rooms) {
    const cuts = [z1 - INTO, ...(map.cuts ?? []).slice().sort((a, b) => b - a), z0 - (side ?? 5)];
    rooms = [];
    for (let i = 0; i < cuts.length - 1; i++) {
      const [high, low] = [cuts[i], cuts[i + 1]], inside = real.filter((s) => { const m = (s.z0 + s.z1) / 2; return m < high && m > low; });
      if (inside.length) rooms.push(around(inside, i === cuts.length - 2 ? low : low + INTO, i ? high - INTO : high, pit));
    }
    if (side) for (const r of rooms) { r.x0 -= side; r.x1 += side; r.z1 += side; }
    if (roof) for (const r of rooms) r.y1 = roof;
  } else rooms = rooms.map((r) => ({ holes: [], bare: [], base: 0, y0: pit, ...r }));
  // Every door goes through the walls of both rooms next to it.
  for (const d of Object.values(map.doors ?? {})) {
    const turned = d.z1 - d.z0 > d.x1 - d.x0, mid = turned ? (d.x0 + d.x1) / 2 : (d.z0 + d.z1) / 2;
    for (const r of rooms) for (const s of turned ? ['x0', 'x1'] : ['z0', 'z1']) if (Math.abs(r[s] - mid) < 1.2) r.holes.push({ side: s, a0: turned ? d.z0 : d.x0, a1: turned ? d.z1 : d.x1, y0: d.y0, y1: d.y1 });
  }
  map.hall = { kind, rooms, lamps: rooms.flatMap((r) => lampsOf(r, LAMP[kind] ?? LAMP.chair)) };
  if (solid) for (const r of rooms) {
    const veil = (x0, x1, y0, y1, a, b) => map.solids.push({ x0, x1, y0, y1, z0: a, z1: b, kind: 'veil', ramp: null });
    veil(r.x0 - 1, r.x1 + 1, r.y1 - 0.6, r.y1 + 3, r.z0 - 1, r.z1 + 1);
    for (const s of ['x0', 'x1', 'z0', 'z1']) {
      if (r.bare.includes(s) || r.shared?.includes(s)) continue;
      const long = s[0] === 'x' ? [r.z0, r.z1] : [r.x0, r.x1], out = s[1] === '0' ? -1 : 0;
      let from = long[0] - 1;
      const piece = (a, b, low, high) => { if (b - a < 0.05 || high - low < 0.05) return; if (s[0] === 'x') veil(r[s] + out, r[s] + out + 1, low, high, a, b); else veil(a, b, low, high, r[s] + out, r[s] + out + 1); };
      if ((map.cuts ?? []).some((c) => s[0] === 'z' && Math.abs(c - r[s]) < 0.6)) continue; // Plot.divide keeps you in already
      for (const h of r.holes.filter((o) => o.side === s).sort((a, b) => a.a0 - b.a0)) { piece(from, h.a0, r.y0 - 8, r.y1); piece(h.a0, h.a1, r.y0 - 8, h.y0); piece(h.a0, h.a1, h.y1, r.y1); from = h.a1; }
      piece(from, long[1] + 1, r.y0 - 8, r.y1);
    }
  }
  return map;
}

/** What a belt does to whoever stands on it: { x, z } in metres a second, or null. */
export function beltUnder(map, p) {
  if (!map.belts || !p.grounded) return null;
  for (const b of map.belts) if (p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1 && Math.abs(p.y - b.y) < 0.25) return b;
  return null;
}

/** Where a stamper is at this time: { part: 'up', 'warn', 'down' or 'rise', k: how far along, high: metres over its plate, turn: how often it came down }. */
export function stamperAt(s, time) {
  const all = time + s.offset, turn = Math.floor(all / s.every), t = all - turn * s.every, wait = s.every - STAMP.warn - STAMP.fall - STAMP.down - STAMP.rise;
  if (t < wait) return { part: 'up', k: t / wait, high: STAMP.high, turn };
  if (t < wait + STAMP.warn) return { part: 'warn', k: (t - wait) / STAMP.warn, high: STAMP.high + 0.3 * ((t - wait) / STAMP.warn), turn };
  const f = t - wait - STAMP.warn;
  if (f < STAMP.fall) return { part: 'fall', k: f / STAMP.fall, high: STAMP.high * (1 - (f / STAMP.fall) ** 2), turn };
  if (f < STAMP.fall + STAMP.down) return { part: 'down', k: 0, high: 0, turn };
  const r = (f - STAMP.fall - STAMP.down) / STAMP.rise;
  return { part: 'rise', k: r, high: STAMP.high * r * r * (3 - 2 * r), turn };
}
/** Is this somebody standing under it? */
export const under = (s, p) => Math.abs(p.x - s.x) < s.size / 2 + 0.2 && Math.abs(p.z - s.z) < s.size / 2 + 0.2 && p.y > s.y - 0.5 && p.y < s.y + 3;
