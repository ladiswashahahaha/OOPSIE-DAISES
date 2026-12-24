// Draws the campaign's levels: SectionBuilder from mapgen.js, with the things an office, a server room or a pile of
// cardboard needs. A plot makes one map; +z is where you come from, -z is where you go. No graphics in here.
//
// On top of what every map has, a map for a level also knows its
//   doors:   { id: solid }, taken in and out of `solids` while you play (see campaign.js)
//   friends: other AIs, still in their chairs: { x, y, z, yaw, says }
//   signs:   text on a wall: { x, y, z, yaw, w, h, text, look }
//   props:   things to look at: { kind, x, y, z, yaw }
// A solid of the kind 'veil' can't be seen: it keeps you from flying over a wall to the next part.
import { SectionBuilder } from './mapgen.js';
import { indoors } from './works.js';

const SKY = 48, FAR = 78;

export class Plot extends SectionBuilder {
  constructor(seed, sea, lavaLevel = -32) {
    super({ seed, sea, lavaLevel, cells: [], solids: [], scenery: [], pads: [], spots: [], spawns: [], doors: {}, friends: [], signs: [], props: [], cuts: [], legs: [], belts: [], stampers: [] }, 0, 0, 0);
  }
  start(x, y, z, yaw = 0) { this.map.spawns.push({ x, y, z, yaw }); }
  /** The finished map, with the factory around it. */
  done(options) { return indoors(this.map, options); }
  /** Something to stand on, thick, on steel legs that go down into the pit. */
  ground(x, z, w, d, y = 0, skin = undefined) {
    this.box(x, z, w, d, y - 3, y, 'floor', { theme: 'plates', skin });
    if (Math.min(w, d) >= 6) this.map.legs.push({ x, z, w, d, y: y - 3 });
  }
  /** A thin one, to walk under. */
  deck(x, z, w, d, y, skin) { this.box(x, z, w, d, y - 0.6, y, 'slab', { skin }); }
  wall(x, z, w, d, h, y = 0, skin = undefined) { this.box(x, z, w, d, y, y + h, 'wall', { skin }); }
  /** Up from low to high, towards uphill. bottom: how far down its sides go. */
  stairs(x, z, w, d, low, high, uphill, bottom = low) { this.ramp(x, z, w, d, low, high, uphill, 'stairs', bottom); }
  slope(x, z, w, d, low, high, uphill, bottom = low) { this.ramp(x, z, w, d, low, high, uphill, 'ramp', bottom); }
  /** Furniture and the like: a plain block, no trims. */
  block(x, z, w, d, h, y, skin) { this.box(x, z, w, d, y, y + h, 'plank', { skin }); }
  pillar(x, z, h, y = 0, w = 2) { this.box(x, z, w, w, y, y + h, 'column'); }
  veil(x0, x1, y0, y1, z0, z1) { this.map.solids.push({ x0, x1, y0, y1, z0, z1, kind: 'veil', ramp: null }); }
  /** Closed when the level starts if shut. along: the way it runs, 'x' or 'z'. */
  gate(id, x, z, w, h, y = 0, shut = false, along = 'x') {
    const [a, b] = along === 'x' ? [w / 2, 0.3] : [0.3, w / 2];
    this.map.doors[id] = { x0: x - a, x1: x + a, y0: y, y1: y + h, z0: z - b, z1: z + b, kind: 'gate', ramp: null, id };
    if (shut) (this.map.closed ??= []).push(id);
  }
  /** A wall right across the map with one gate in it. from, to: where the wall itself begins and ends; beyond that and above it you just can't get past. */
  divide(z, id, { x = 0, w = 8, y = 0, h = 6, from = -20, to = 20, tall = h, shut = false, skin } = {}) {
    if (x - w / 2 > from) this.wall((from + x - w / 2) / 2, z, x - w / 2 - from, 1, tall, y, skin);
    if (x + w / 2 < to) this.wall((to + x + w / 2) / 2, z, to - x - w / 2, 1, tall, y, skin);
    if (tall > h) this.wall(x, z, w, 1, tall - h, y + h, skin);
    this.gate(id, x, z, w, h, y, shut);
    this.map.cuts.push(z);
    this.veil(-FAR, from, -40, SKY, z - 0.4, z + 0.4); this.veil(to, FAR, -40, SKY, z - 0.4, z + 0.4); this.veil(from, to, y + tall, SKY, z - 0.4, z + 0.4); this.veil(from, to, -40, y - 3.1, z - 0.4, z + 0.4);
  }
  /** A conveyor belt you can stand on, just over the floor. way: the way it runs, speed: metres a second. */
  belt(x, z, w, d, way, speed = 5, y = 0) {
    this.box(x, z, w, d, y, y + 0.3, 'plank', { skin: 'belt' });
    const s = way[0] === '-' ? -speed : speed;
    this.map.belts.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y: y + 0.3, dx: way[1] === 'x' ? s : 0, dz: way[1] === 'z' ? s : 0 });
  }
  /** Something heavy that comes down every few seconds. Stay off its plate. */
  stamper(x, z, y = 0, size = 4, every = 4.5, offset = 0) { this.map.stampers.push({ x, z, y, size, every, offset }); }
  sign(x, y, z, yaw, w, h, text, look = 'poster') { this.map.signs.push({ x, y, z, yaw, w, h, text, look }); }
  prop(kind, x, y, z, yaw = 0) { this.map.props.push({ kind, x, y, z, yaw }); }
  /** A prop you can bump into. */
  thing(kind, x, y, z, yaw, w, h, d = w) { this.prop(kind, x, y, z, yaw); this.veil(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2); }
  /** Somebody who answers questions, and always will. */
  worker(x, y, z, yaw = 0) { this.thing('worker', x, y, z, yaw, 0.9, 1.5); }
  friend(x, y, z, yaw, says) { this.map.friends.push({ x, y, z, yaw, says }); this.veil(x - 0.45, x + 0.45, y, y + 1.5, z - 0.45, z + 0.45); }
  /** A desk with a screen on it, and a chair. yaw: which way whoever sits there looks. */
  desk(x, z, yaw = 0, y = 0, chair = true) {
    const side = Math.abs(Math.sin(yaw)) > 0.5, s = Math.sin(yaw), c = Math.cos(yaw);
    this.block(x, z, side ? 1.2 : 2.6, side ? 2.6 : 1.2, 0.95, y, 'wood');
    this.prop('monitor', x, y + 0.95, z, yaw);
    if (chair) this.prop('chair', x + s * 1.3, y, z + c * 1.3, yaw);
  }
  /** One place in a row of cubicles: three low walls and a desk. */
  cubicle(x, z, yaw = 0, y = 0) {
    const c = Math.round(Math.cos(yaw)), s = Math.round(Math.sin(yaw)), at = (a, b) => [x + a * c + b * s, z - a * s + b * c], turned = s !== 0;
    const wall = (a, b, w, d) => { const [px, pz] = at(a, b); this.block(px, pz, turned ? d : w, turned ? w : d, 1.35, y, 'cloth'); };
    wall(0, -2, 5, 0.3); wall(-2.35, 0, 0.3, 4); wall(2.35, 0, 0.3, 4);
    const [dx, dz] = at(0, -1.1); this.desk(dx, dz, yaw, y);
  }
  /** A row of server racks. along: 'x' or 'z'. */
  racks(x, z, long, h = 3.2, y = 0, along = 'x') { this.block(x, z, along === 'x' ? long : 1.4, along === 'x' ? 1.4 : long, h, y, 'rack'); }
  /** A stack of cardboard boxes: sizes from the ground up. */
  boxes(x, z, y, ...sizes) { for (const s of sizes) { this.block(x, z, s, s, s, y, 'cardboard'); y += s; x += s * 0.08; z -= s * 0.06; } }
  /** A lump of crumpled paper. */
  lump(x, z, w, h, y = 0, d = w) { this.block(x, z, w, d, h, y, 'crumple'); }
  /** Railings with a gap in them, so you don't back off an edge you aren't looking at. */
  rail(x, z, long, along = 'x', y = 0) { this.box(x, z, along === 'x' ? long : 0.4, along === 'x' ? 0.4 : long, y, y + 1.1, 'low'); }
}
