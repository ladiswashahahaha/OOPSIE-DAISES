// What happens in the break between two waves: now and then, instead of nothing, one of the EVENTS below.
// Never during a wave, and never when The Garden opens. This decides what happens; eventview.js draws it.
// With friends the host's computer picks the event and keeps the score (`share`), everybody plays it for
// themselves and tells the host what they hit. What you buy or win is always your own.
//
// To add one: an entry in EVENTS, a plan (where everything goes, made by the host, only plain numbers and
// lists in it, no { x, y, z }), whatever it needs in step() and strike(), and a look in eventview.js.
import { raycast, raySphere } from './world.js';
import { SPECIALS, weapon } from './guns.js';
import { BOOSTS } from './boosts.js';

export const EVENTS = {
  shop: { name: "Honest Morel's Guns", hint: 'One gun each. He takes payment in health.', time: 40 },
  machine: { name: 'Lucky Dip', hint: 'Punch it for a prize. Three goes. It bites.', time: 30 },
  daisies: { name: 'Golden Hour', hint: 'Pop the golden daisies!', time: 30, race: true, prize: 'gold' },
  rings: { name: 'Ring Run', hint: 'Fly through the rings!', time: 30, race: true, prize: 'wind' },
  pinata: { name: 'Piñata Party', hint: 'Hit it until the sweets come out!', time: 20, race: true, prize: 'sugar' },
};
export const RULES = {
  from: 3,        // the first wave that can have an event after it. Only the odd ones do: the others have The Garden
  chance: 0.7,    // that there is one. Never twice in a row without
  ready: 2.4,     // seconds to read what it is before the clock starts
  reach: 2.7,     // metres from which you can press something
  leastHealth: 50, // Morel won't take you below this much max health
  daisies: [10, 5], showing: [5, 2], // how many to pop, how many at once: alone, and for every friend
  rings: 8, ringSize: 2.3,
  pinata: [900, 0.05], // health on your own, and how much more of it every wave
  pulls: 3, bust: [0.12, 0.3, 0.5], jackpot: 0.16, bite: 30, // the machine: chance that each go blows up in your face, and what that costs
};
export const PINATA = { size: 1.35, rope: 9, high: 14.5 };
const LINES = {
  hello: ['Psst. Hey. Flower. Want to see something illegal?', 'Everything here fell off a boat. I pushed the boat.', 'No receipts, no refunds, no eye contact.', 'Honest Morel. That is my name, not a promise.'],
  sold: ['Pleasure. You never saw me.', 'It only explodes when it is supposed to. Mostly.', 'You will not miss those petals. I will enjoy them.'],
  broke: ['You cannot afford that. You would fall apart, and I just mopped.'],
  shot: ['Hey! That is my good coat!', 'Shoot the merchandise, not the merchant!', 'Do that again and prices go up.'],
  bye: ['Fine. Walk away from a bargain.', 'Tell your friends. Actually, do not.'],
  dud: ['It is a sock. A single sock.', 'You won some air. Fresh air!', 'A coupon for a different machine.', 'It just made a noise at you.'],
};
const any = (list, random = Math.random) => list[Math.floor(random() * list.length)];
const shuffle = (list, random) => list.map((v) => [random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
const r2 = (n) => Math.round(n * 100) / 100, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const list3 = (o) => [r2(o.x), r2(o.y), r2(o.z)];

/** From somewhere on a stall to the world. at: [x, y, z, turn], x is to the right as he stands, z towards you. */
export const onStall = ([x, y, z, turn], [dx, dy, dz]) => ({ x: x + Math.cos(turn) * dx + Math.sin(turn) * dz, y: y + dy, z: z - Math.sin(turn) * dx + Math.cos(turn) * dz });
export const STALL = { morel: [0, 0, -1.3], guns: [[-2, 0, 0.5], [0, 0, 0.9], [2, 0, 0.5]], bell: [3.3, 0, -0.7], machine: [0, 0, 0], machineBell: [2.2, 0, 0] };
/** Where the piñata hangs, this many seconds in. hurt: 0 to 1, it swings wilder the worse it gets. */
export function swing([x, y, z], t, hurt = 0) {
  const wide = 0.42 + hurt * 0.16, a = Math.sin(t * 1.45) * wide, b = Math.sin(t * 1.03 + 1) * wide;
  return { x: x + Math.sin(a) * PINATA.rope, y: y + PINATA.high - Math.cos(a) * Math.cos(b) * PINATA.rope, z: z + Math.sin(b) * PINATA.rope };
}

// ---------- Where to put things ----------
/** A flat, open piece of floor near the player that you can walk to: [x, y, z, turn]. sky: metres of room needed above it. */
export function findStage(map, nav, near, { sky = 4, swings = false } = {}) {
  const from = nav.locate(near.x, near.y, near.z, 5);
  if (from) nav.aimAt(from);
  const list = nav.nodes.filter((n) => !n.onPad && nav.dist[n.id] < Infinity && flat(n, near) > 6.5).map((n) => ({ n, far: flat(n, near) + Math.abs(n.y - near.y) * 3 })).sort((a, b) => a.far - b.far);
  const good = (n, turn) => {
    for (let x = -3.6; x <= 3.9; x += 1.25) for (let z = -2; z <= 3; z += 1.25) {
      const p = onStall([n.x, n.y, n.z, turn], [x, 0, z]);
      if (Math.abs(nav.ground(p.x, p.z, n.y) - n.y) > 0.06 || !nav.fits(p.x, p.z, n.y)) return false;
      if (map.pads.some((pad) => flat(pad, p) < pad.radius + 0.5 && Math.abs(pad.y - n.y) < 2)) return false;
    }
    if (raycast(map.solids, { x: n.x, y: n.y + 0.3, z: n.z }, { x: 0, y: 1, z: 0 }, sky)) return false;
    if (swings) for (let t = 0; t < 14; t += 0.4) { const c = swing([n.x, n.y, n.z], t, 1), r = PINATA.size + 0.2; if (map.solids.some((o) => c.x > o.x0 - r && c.x < o.x1 + r && c.y > o.y0 - r && c.y < o.y1 + r && c.z > o.z0 - r && c.z < o.z1 + r)) return false; }
    return true;
  };
  for (const aside of swings ? [0] : [0, 0.8, -0.8, 1.6, -1.6, 3.14]) for (const { n } of list) { const turn = Math.atan2(near.x - n.x, near.z - n.z) + aside; if (good(n, turn)) return [...list3(n), r2(turn)]; } // facing you if it can
  const home = map.spawns?.[0];
  if (home && near !== home) return findStage(map, nav, home, { sky, swings }); // you are up on some ledge: put it where everybody starts
  const n = list[0]?.n ?? near; // no such place: anywhere will do
  return [...list3(n), r2(Math.atan2(near.x - n.x, near.z - n.z))];
}
/** Places for the golden daisies: spread out, but not on the other side of the map. */
export function findPatches(nav, near, count, random = Math.random) {
  const open = shuffle(nav.nodes.filter((n) => !n.onPad), random), out = [];
  for (const [least, most, apart] of [[9, 36, 6], [5, 60, 3], [0, 1e9, 0]]) for (const n of open) {
    if (out.length >= count) return out.map(list3);
    const d = flat(n, near);
    if (d >= least && d <= most && Math.abs(n.y - near.y) < 14 && !out.some((o) => flat(o, n) < apart)) out.push(n);
  }
  return out.map(list3);
}
/** A course of rings to run: [x, y, z, turn] each, and never a wall right in front of the next one if it can be helped. */
export function findCourse(map, nav, near, count, random = Math.random) {
  const start = nav.locate(near.x, near.y, near.z, 5);
  if (start) nav.aimAt(start);
  const open = nav.nodes.filter((n) => !n.onPad && nav.dist[n.id] < Infinity), out = [];
  let last = { x: near.x, y: near.y, z: near.z }, dir = null;
  for (let i = 0; i < count; i++) {
    let best = null, most = -Infinity;
    for (const n of shuffle(open.filter((o) => { const d = flat(o, last); return d > 12 && d < 21 && Math.abs(o.y - last.y) < 5; }), random).slice(0, 40)) {
      const d = flat(n, last), way = { x: (n.x - last.x) / d, z: (n.z - last.z) / d }, eye = { x: last.x, y: last.y + 1.7, z: last.z }, long = Math.hypot(d, n.y - last.y);
      const clear = !raycast(map.solids, eye, { x: way.x * d / long, y: (n.y - last.y) / long, z: way.z * d / long }, long);
      const room = !raycast(map.solids, { x: n.x, y: n.y + 0.3, z: n.z }, { x: 0, y: 1, z: 0 }, 4.5);
      const score = (clear ? 3 : 0) + (room ? 2 : 0) + (dir ? way.x * dir.x + way.z * dir.z : 0) - (out.some((o) => flat(o, n) < 8) ? 4 : 0);
      if (score > most) { most = score; best = { n, way }; }
    }
    if (!best) break;
    out.push({ x: best.n.x, y: best.n.y + (i % 3 === 2 ? 3 : 2.2), z: best.n.z, turn: Math.atan2(best.way.x, best.way.z) });
    last = best.n; dir = best.way;
  }
  return out.map((o) => [...list3(o), r2(o.turn)]);
}
const courseLength = (near, rings) => rings.reduce(([sum, last], [x, y, z]) => [sum + Math.hypot(x - last.x, y - last.y, z - last.z), { x, y, z }], [0, near])[0];

export class Events {
  /** battle: whose waves these are. game: what main.js offers a battle; from it this uses player, eyes, free, health, title, announce, play, boost, deal, bitten and forget. */
  constructor(battle, game, random = Math.random) { Object.assign(this, { battle, game, random }); this.bag = []; this.skipped = false; this.last = null; this.clear(); }
  /** Forgets everything, for a new run. */
  reset() { this.bag = []; this.skipped = false; this.last = null; this.clear(); }
  clear() {
    this.unbuild();
    Object.assign(this, { kind: null, data: null, clock: 0, targets: [], popped: new Set(), passed: 0, votes: new Set(), done: false, closing: 0, sold: null, pulls: 0, won: [], prize: null, health: 1, full: 1, sore: 0, line: '', lineLeft: 0, shake: 0 });
  }
  get on() { return !!this.kind; }
  get info() { return EVENTS[this.kind]; }
  get guest() { return !!this.battle.link?.guest; }
  /** The clock is running. */
  get live() { return this.on && this.clock > RULES.ready; }
  get racing() { return this.live && !!this.info.race; }
  get time() { return this.data?.time ?? this.info.time; }
  get left() { return Math.max(0, RULES.ready + this.time - this.clock); }
  share(what, ...args) { if (this.battle.link) this.battle.share('event', what, ...args); else this.hear(what, ...args); }
  /** What the host says. */
  hear(what, ...args) { if (['open', 'pop', 'ring', 'dent', 'close'].includes(what)) this[what](...args); }
  say(moment) { this.line = any(LINES[moment]); this.lineLeft = 2 + this.line.length * 0.05; this.game.play('mutter'); }

  // ---------- When, and which ----------
  /** Is there an event after this wave? */
  due(wave, odd) {
    if (!odd || wave < RULES.from) return false;
    if (!this.skipped && this.random() >= RULES.chance) { this.skipped = true; return false; }
    this.skipped = false;
    return true;
  }
  /** Goes through all of them before one comes back. The shop is one of the first two. */
  next() {
    if (!this.bag.length) {
      this.bag = shuffle(Object.keys(EVENTS), this.random);
      const at = this.bag.indexOf('shop');
      if (at > 1) [this.bag[1], this.bag[at]] = [this.bag[at], this.bag[1]];
      if (this.bag[0] === this.last) this.bag.push(this.bag.shift());
    }
    return (this.last = this.bag.shift());
  }
  /** The host starts one. */
  begin(kind = this.next()) {
    const { battle } = this, { map, nav } = battle, lead = battle.team[0]?.body ?? this.game.player(), near = { x: lead.x, y: lead.y, z: lead.z }, more = (battle.link?.players ?? 1) - 1;
    const data = {};
    if (kind === 'shop') { data.at = findStage(map, nav, near); data.stock = this.stock(); }
    if (kind === 'machine') data.at = findStage(map, nav, near);
    if (kind === 'daisies') { data.goal = RULES.daisies[0] + RULES.daisies[1] * more; data.showing = RULES.showing[0] + RULES.showing[1] * more; data.spots = findPatches(nav, near, data.goal + data.showing - 1, this.random); }
    if (kind === 'rings') { data.rings = findCourse(map, nav, near, RULES.rings, this.random); data.time = Math.round(8 + courseLength(near, data.rings) / 6); if (data.rings.length < 4) return this.begin('daisies'); }
    if (kind === 'pinata') { data.at = findStage(map, nav, near, { sky: 16, swings: true }); data.health = Math.round(RULES.pinata[0] * (1 + RULES.pinata[1] * battle.wave) * (1 + more)); }
    this.share('open', kind, data);
  }
  /** One special gun for each slot. */
  stock() { return [0, 1, 2].map((slot) => any(SPECIALS.filter((s) => s.slot === slot), this.random).id); }

  open(kind, data) {
    this.clear();
    if (!EVENTS[kind]) return;
    this.kind = kind; this.data = data;
    if (kind === 'daisies') this.targets = data.spots.map((s, i) => this.target(i, s, 1.75, 0.95));
    if (kind === 'pinata') { this.health = this.full = data.health; const at = swing(data.at, 0); this.targets = [this.target(0, [at.x, at.y, at.z], 0, PINATA.size)]; this.targets[0].health = data.health; }
    this.bloom();
    this.build();
    this.game.title(this.info.name.toUpperCase(), this.info.hint);
    this.game.play('gong');
  }
  target(i, [x, y, z], high, size) {
    const body = { x, y, z, vx: 0, vy: 0, vz: 0, height: 1.8, grounded: true };
    return { event: true, i, kind: this.kind, body, size, alive: false, health: 1, weight: 40, facing: 0, flash: 0, centre: () => ({ x: body.x, y: body.y + high, z: body.z }) };
  }
  /** Which targets are there to hit right now. */
  bloom() {
    if (this.kind === 'pinata') { this.targets[0].alive = this.health > 0; return; }
    if (this.kind !== 'daisies') return;
    let showing = 0;
    for (const t of this.targets) t.alive = !this.popped.has(t.i) && showing++ < this.data.showing;
  }
  /** Stalls are solid, but never on top of somebody. */
  build() {
    if (!this.data.at || this.kind === 'pinata') return;
    const block = (place, half, high) => { const p = onStall(this.data.at, place); return { x0: p.x - half, x1: p.x + half, y0: p.y, y1: p.y + high, z0: p.z - half, z1: p.z + half, kind: 'event', ramp: null }; };
    this.solids = this.kind === 'shop' ? [block(STALL.morel, 0.5, 1.9), ...STALL.guns.map((g) => block(g, 0.4, 0.95))] : [block(STALL.machine, 0.6, 2.3)];
    const p = this.game.player();
    this.solids = this.solids.filter((s) => p.x < s.x0 - 0.6 || p.x > s.x1 + 0.6 || p.z < s.z0 - 0.6 || p.z > s.z1 + 0.6 || p.y > s.y1 || p.y + 1.8 < s.y0);
    this.battle.map.solids.push(...this.solids);
    this.floor = this.battle.map.solids;
  }
  unbuild() {
    for (const s of this.solids ?? []) { const at = this.floor.indexOf(s); if (at >= 0) this.floor.splice(at, 1); }
    this.solids = null; this.floor = null;
  }

  // ---------- Every moment ----------
  step(dt) {
    if (!this.on) return;
    const was = this.live;
    this.clock += dt; this.lineLeft -= dt; this.shake = Math.max(0, this.shake - dt); this.sore = Math.max(0, this.sore - dt);
    if (this.kind === 'shop' && !was && this.live) this.say('hello');
    if (this.kind === 'pinata') { const t = this.targets[0]; Object.assign(t.body, swing(this.data.at, this.clock, this.hurt)); t.flash = Math.max(0, t.flash - dt); }
    if (this.live && this.kind === 'rings' && this.game.free()) this.flyThrough();
    if (this.guest || !this.live) return;
    if (this.info.race) { if (this.left <= 0) this.share('close', false); return; }
    const all = this.battle.team.length > 0 && this.battle.team.every((m) => this.votes.has(m.id));
    if (all) this.closing += dt;
    if (this.closing > 1.6 || this.left <= 0) this.share('close', false);
  }
  get hurt() { return 1 - Math.max(0, this.health) / this.full; }
  flyThrough() {
    const ring = this.data.rings[this.passed], p = this.game.player();
    if (!ring || Math.hypot(p.x - ring[0], p.y + 0.9 - ring[1], p.z - ring[2]) > RULES.ringSize) return;
    if (this.guest) this.battle.link.send({ k: 'event', w: 'ring', i: this.passed }); else this.score('ring', this.passed);
    if (this.guest) this.ring(this.passed); // no need to wait for the answer
  }
  /** The host counts it, whoever did it. */
  score(w, i, n = 0) {
    if (!this.live) return;
    if (w === 'ring' && this.kind === 'rings' && i === this.passed) { this.share('ring', i); if (this.passed >= this.data.rings.length) this.share('close', true); }
    if (w === 'pop' && this.kind === 'daisies' && this.targets[i] && !this.popped.has(i)) { this.share('pop', i); if (this.popped.size >= this.data.goal) this.share('close', true); }
    if (w === 'dent' && this.kind === 'pinata' && n > 0) { this.share('dent', Math.max(0, Math.round(this.health - n))); if (this.health <= 0) this.share('close', true); }
  }
  /** A friend tells what they did. */
  from(id, { w, i, n }) {
    if (w === 'done') this.votes.add(id); else this.score(w, i, Number.isFinite(n) ? Math.min(n, 5000) : 0);
  }
  ring(i) {
    if (this.kind !== 'rings' || i < this.passed) return;
    this.passed = i + 1;
    const [x, y, z] = this.data.rings[i];
    this.battle.effects.burst({ x, y, z }, ['#4fd0ff', '#ffffff', '#ffc21a'], 24, 9, 0.9);
    this.game.play('ringPass');
  }
  pop(i) {
    if (this.kind !== 'daisies' || this.popped.has(i) || !this.targets[i]) return;
    this.popped.add(i);
    const at = this.targets[i].centre();
    this.battle.effects.burst(at, ['#ffd84a', '#fff3a0', '#ffffff'], 40, 10, 1.4);
    this.game.play('pop', at);
    this.bloom();
  }
  dent(left) {
    if (this.kind !== 'pinata') return;
    const t = this.targets[0];
    this.health = left; t.health = Math.max(1, left); t.flash = 0.12;
    this.battle.effects.burst(t.centre(), ['#ff5fa8', '#4fd0ff', '#ffc21a', '#86dd36'], 5, 7, 0.8);
  }
  close(won) {
    if (!this.on) return;
    const { info, kind } = this, { effects } = this.battle;
    if (kind === 'pinata' && won) { effects.burst(this.targets[0].centre(), ['#ff5fa8', '#4fd0ff', '#ffc21a', '#86dd36', '#ffffff'], 150, 15, 1.7); this.game.play('candy'); }
    if (this.data.at && !info.race) { const p = onStall(this.data.at, [0, 1, 0]); effects.burst(p, ['#8d8aa0', '#5b586e', '#f4efe4'], 70, 9, 2.4); this.game.play('land'); }
    if (info.race) {
      if (won) { const b = BOOSTS[info.prize]; this.game.boost(info.prize); this.game.title(b.name.toUpperCase(), b.text); this.game.play('candy'); }
      else { this.game.title('OUT OF TIME', 'No prize. It happens to the best flowers.'); this.game.play('dud'); }
    }
    this.clear();
    if (!this.guest) this.battle.eventOver();
  }

  // ---------- What the guns need ----------
  get list() { return this.live ? this.targets.filter((t) => t.alive) : []; }
  /** The closest thing along a ray, or null. */
  hit(o, d, far) {
    if (this.kind === 'shop' && this.live && this.lineLeft < 0) { const p = onStall(this.data.at, [0, 1.3, -1.3]), t = raySphere(o, d, p, 0.9); if (t !== null && t <= far + 0.5) this.say('shot'); }
    let best = null;
    for (const target of this.list) { const t = raySphere(o, d, target.centre(), target.size); if (t !== null && t < (best?.t ?? far)) best = { t, target, crit: false }; }
    return best;
  }
  /** Returns whether that finished it off. */
  strike(t, amount) {
    if (!this.live || !t.alive || this.targets[t.i] !== t) return false;
    const w = this.kind === 'pinata' ? 'dent' : 'pop', { i } = t;
    if (this.guest) { this.battle.link.send({ k: 'event', w, i, n: Math.round(amount) }); if (w === 'pop') this.pop(i); else t.flash = 0.12; return w === 'pop'; }
    this.score(w, i, amount);
    return !this.on || !t.alive;
  }

  // ---------- Things to press ----------
  /** What is in front of you: { what, n, at }, or null. */
  get near() {
    if (!this.live || this.info.race || this.done || !this.game.free()) return null;
    const p = this.game.player(), { yaw } = this.game.eyes(), shop = this.kind === 'shop', things = [];
    if (shop) this.data.stock.forEach((id, n) => { if (n !== this.sold) things.push({ what: 'gun', n, id, at: STALL.guns[n] }); }); else things.push(this.prize ? { what: 'take', id: this.prize, at: STALL.machine } : { what: 'pull', at: STALL.machine });
    things.push({ what: 'bell', at: shop ? STALL.bell : STALL.machineBell });
    let best = null, most = 0.35;
    for (const t of things) {
      const at = onStall(this.data.at, t.at), dx = at.x - p.x, dz = at.z - p.z, d = Math.hypot(dx, dz);
      if (d > RULES.reach || Math.abs(at.y - p.y) > 2) continue;
      const score = (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / (d || 1) - d * 0.12 + 0.12;
      if (score > most) { most = score; best = t; }
    }
    return best;
  }
  price(id) { return weapon[id].price; }
  /** The punch key, next to something. Returns whether there was anything to press. */
  press() {
    const t = this.near;
    if (!t) return false;
    if (t.what === 'bell') { this.game.play('gong'); if (this.kind === 'shop') this.say('bye'); this.finished(); }
    else if (t.what === 'gun') this.buy(t);
    else if (t.what === 'take') { this.game.deal(t.id, 0); this.prize = null; this.finished(); }
    else this.pull();
    return true;
  }
  buy({ id, n }) {
    if (!this.game.deal(id, this.price(id))) { this.say('broke'); this.game.play('dud'); return; }
    this.sold = n; this.say('sold'); this.finished();
  }
  /** One go on the machine. The longer you push your luck, the likelier it takes everything back. */
  pull() {
    const at = onStall(this.data.at, [0, 1.2, 0.5]), n = this.pulls++;
    this.shake = 0.5;
    this.battle.share('sound', 'crank', { x: at.x, y: at.y, z: at.z });
    if (this.random() < RULES.bust[n]) {
      this.battle.share('boom', { ...at, y: at.y - 0.6 }, 3);
      for (const id of this.won) this.game.forget(id);
      this.game.bitten(RULES.bite, at);
      this.line = this.won.length ? 'It took your prizes back. And some of your petals.' : 'It bit you.'; this.lineLeft = 4; this.won = [];
      this.finished();
      return;
    }
    const left = Object.keys(BOOSTS).filter((id) => !this.won.includes(id));
    if (this.random() < RULES.jackpot) {
      this.prize = any(SPECIALS, this.random).id;
      this.line = `JACKPOT! ${weapon[this.prize].name}! Take it, or ring the bell and leave it.`; this.lineLeft = 5; this.game.play('candy');
      return;
    }
    if (this.random() < 0.22) { this.line = any(LINES.dud); this.lineLeft = 3.5; this.game.play('dud'); }
    else { const id = any(left, this.random), b = BOOSTS[id]; this.won.push(id); this.game.boost(id); this.line = `${b.name}! ${b.text}`; this.lineLeft = 4; this.game.play('candy'); }
    if (this.pulls >= RULES.pulls) this.finished();
  }
  /** You are done here. When everybody is, the wave comes. */
  finished() { this.done = true; if (this.guest) this.battle.link.send({ k: 'event', w: 'done' }); else this.votes.add(this.battle.link?.me ?? 0); }

  /** For the display: what is going on, how much of it is done and how much time there is, both 0 to 1. */
  get board() {
    if (!this.on) return null;
    const { kind, data } = this, [have, goal] = kind === 'daisies' ? [this.popped.size, data.goal] : kind === 'rings' ? [this.passed, data.rings.length] : [0, 0];
    const text = !this.live ? 'Get ready' : goal ? `${have} of ${goal}` : kind === 'pinata' ? '' : this.done ? (this.battle.team.length > 1 ? 'Waiting for your friends' : '') : kind === 'machine' ? `${RULES.pulls - this.pulls} ${RULES.pulls - this.pulls === 1 ? 'go' : 'goes'} left` : 'Ring the bell to skip';
    return { name: this.info.name, text, seconds: this.live ? Math.ceil(this.left) : null, left: this.live ? this.left / this.time : 1, full: goal ? have / goal : kind === 'pinata' ? this.hurt : null };
  }

  // ---------- A friend who comes in halfway ----------
  pack() { return this.on ? { kind: this.kind, data: this.data, clock: this.clock, popped: [...this.popped], passed: this.passed, health: this.health } : null; }
  join({ kind, data, clock, popped, passed, health }) {
    this.open(kind, data);
    Object.assign(this, { clock, popped: new Set(popped), passed, health });
    this.bloom();
  }
}
