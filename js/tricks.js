// The trickier half of The Garden: what the second growths do, and the items and mods that react to how you play.
// gadgets.js owns one of these. No graphics in here: gadgetview.js draws the coins, the cloud and the fire.
import { raycast, GRAVITY } from './world.js';

const HOT = 4;          // seconds a punch warms up your guns with the Golden Glove
const FRESH = 0.8;      // seconds a gun counts as just drawn
const WIND = 3;         // seconds of Second Wind
const LINKS = 5;        // most daisies in a Daisy Chain
const RAGE = 0.4;       // Rage Sap wakes up below this share of your health
const SIP = 6;          // most health one shot can bring back with Night Bloom
const LUCKY = 3;        // how much harder a lucky shot hits
const CREDIT = 0.4;     // a kill this soon after a shot was that gun's work, whatever finished it
const COIN = { life: 2.8, up: 8.5, fall: 0.42, size: 0.75, most: 6, reach: 45 };
const CLOUD = { speed: 17, high: 2.6, near: 1.6, sulk: 7 }; // sulk: seconds without anyone to zap before it goes home
const TRAIL = { every: 1.1, radius: 1.35, burn: 1.5, most: 40 };
const ROT = 0.16;       // seconds before a Corpse Flower goes off, so a chain of them ripples outwards

const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export class Tricks {
  constructor(gadgets) { this.gadgets = gadgets; this.reset(); }
  reset() {
    this.hot = 0; this.wind = 0; this.drawn = 9; this.links = 0; this.linkTime = 0; this.last = null; this.time = 0;
    this.coins = []; this.trail = []; this.rotting = []; this.laid = null; this.slipWait = 0; this.chime = 0;
    this.sky = { mood: 'home', target: null, x: 0, y: 0, z: 0, wait: 0, idle: 0, flash: 0 };
  }
  get game() { return this.gadgets.game; }
  get own() { return this.gadgets.own; }
  get traits() { return this.gadgets.stats.traits; }

  // ---------- How hard your guns hit ----------
  get raging() { const h = this.game.health?.(); return !!this.traits.rage && !!h && h.now > 0 && h.now < h.max * RAGE; }
  /** Everything that makes your guns hit harder right now, added up. It never multiplies, so it can't run away. */
  bonus() {
    const { traits, own } = this, p = this.game.player();
    return (traits.glass ?? 0) + (p.grounded ? traits.ground ?? 0 : traits.air ?? 0) + (this.raging ? traits.rage : 0) + (this.hot > 0 ? traits.glove ?? 0 : 0)
      + (this.wind > 0 ? this.breeze : 0) + (own.garland ? own.garland.each * this.links : 0);
  }
  /** What the gun's own mods add to this shot. left: bullets still in the magazine, this one included. */
  mods(g, left) { return (g.last && left <= Math.max(1, Math.ceil(g.clip / 3)) ? g.last : 0) + (g.fresh && this.drawn < FRESH ? g.fresh : 0); }
  /** Is this the lucky one? Returns what the damage is multiplied by. */
  luck() {
    if (!this.own.clover || Math.random() >= this.own.clover.chance) return 1;
    if (this.chime <= 0) { this.game.sound('lucky'); this.chime = 0.3; }
    return LUCKY;
  }
  /** One of your guns is about to hurt someone. Returns how much it really does. */
  shot(g, target, damage, crit, at) {
    const { traits } = this, p = this.game.player();
    damage *= (crit ? traits.head : traits.elsewhere) ?? 1;
    if (g.near) damage *= 1 + g.near.close + (g.near.far - g.near.close) * Math.max(0, Math.min(1, (gap(at, { x: p.x, y: p.y + 1, z: p.z }) - 6) / 8));
    this.last = { slot: g.slot, g, time: this.time };
    if (target.look) return damage; // a bullet, not somebody
    if (traits.drain) this.game.heal(Math.min(SIP, (this.game.foes().strength?.(damage, target) ?? damage) * traits.drain));
    if (this.own.cloud && this.sky.target !== target) { Object.assign(this.sky, { target, idle: 0 }); this.leave(); }
    return damage;
  }

  // ---------- Things that happen to you ----------
  /** A punch landed, or a parry. at: whoever it hit, if anyone. */
  punched(at) { if (this.traits.glove) this.hot = HOT; if (at) this.toss(at); }
  drew() { this.drawn = 0; }
  /** The gadget in your hand did something. */
  used(g) { if (g.air?.wind) { this.wind = WIND; this.breeze = g.air.wind; } }
  /** You start to slide. Returns how many bullets go back in the magazine. */
  slid(g) {
    if (!g.slip || this.slipWait > 0) return 0;
    this.slipWait = 1;
    return Math.max(1, Math.round(g.slip * g.clip));
  }
  /** You came down from a dive. */
  slammed(p) {
    const { dive } = this.traits;
    if (!dive) return;
    this.game.boom({ x: p.x, y: p.y + 0.2, z: p.z }, dive.radius, 'quake');
    this.gadgets.blast({ x: p.x, y: p.y + 0.4, z: p.z }, dive.radius, dive.damage, 12, 1, 'diveroots');
  }
  /** You beat someone. at: where they were. */
  killed(at) {
    const { own, game, traits, last } = this;
    if (traits.snack) game.heal(traits.snack);
    if (own.garland) { this.links = Math.min(LINKS, this.links + 1); this.linkTime = own.garland.time; }
    if (own.pinwheel) { game.charge?.(own.pinwheel.charge); Object.assign(game.player(), { flapped: 0, walled: 0 }); }
    if (last?.g.mulch && this.time - last.time < CREDIT) game.load?.(last.slot, last.g.mulch);
    if (!at) return;
    if (own.penny) this.toss(at);
    if (own.corpse && this.rotting.length < 14) this.rotting.push({ x: at.x, y: at.y, z: at.z, wait: ROT });
  }

  // ---------- Every step ----------
  step(dt, p, foes) {
    this.time += dt; this.drawn += dt;
    for (const k of ['hot', 'wind', 'slipWait', 'chime']) this[k] = Math.max(0, this[k] - dt);
    if (this.links && (this.linkTime -= dt) <= 0) { this.links = 0; this.game.sound('snap'); }
    if (this.rotting.length) this.rot(dt);
    if (this.coins.length) this.spin(dt);
    if (this.own.cloud) this.drift(dt, p, foes);
    if (this.own.skates || this.trail.length) this.skate(dt, p, foes);
  }
  rot(dt) {
    const { corpse } = this.own, ripe = [];
    this.rotting = this.rotting.filter((r) => (r.wait -= dt) > 0 || !ripe.push(r)); // the ones it beats rot from the next step on
    if (corpse) for (const at of ripe) {
      this.game.boom(at, corpse.radius, 'stink');
      this.game.sound('stink', at);
      this.gadgets.blast(at, corpse.radius, corpse.damage * this.gadgets.power, 5, undefined, 'corpse');
    }
  }

  // ---------- The coins ----------
  toss(at) {
    if (!this.own.penny) return;
    if (this.coins.length >= COIN.most) this.coins.shift();
    this.coins.push({ x: at.x, y: at.y + 0.4, z: at.z, vy: COIN.up, age: 0 });
    this.game.sound('coin', at);
  }
  spin(dt) {
    const solids = this.game.solids();
    this.coins = this.coins.filter((c) => {
      c.age += dt; c.vy -= GRAVITY * COIN.fall * dt;
      const by = c.vy * dt, wall = raycast(solids, c, { x: 0, y: Math.sign(by) || 1, z: 0 }, Math.abs(by) + 0.25);
      if (wall) { c.vy = by < 0 ? 0 : -1; } else c.y += by;
      return c.age < COIN.life;
    });
  }
  /** Does this shot hit a coin? Then it goes on from there, through every other coin it can see, and into somebody. */
  flip(from, aim) {
    if (!this.coins.length) return false;
    const { gadgets, game } = this, foes = game.foes();
    const line = (c) => { const t = (c.x - from.x) * aim.x + (c.y - from.y) * aim.y + (c.z - from.z) * aim.z; return { t, off: gap(c, { x: from.x + aim.x * t, y: from.y + aim.y * t, z: from.z + aim.z * t }) }; };
    let at = this.coins.filter((c) => { const { t, off } = line(c); return t > 0.5 && off < COIN.size + t * 0.012 && gadgets.clear(from, c); }).sort((a, b) => line(a).t - line(b).t)[0];
    if (!at) return false;
    let count = 0;
    for (let next = at; next; count++) {
      this.coins.splice(this.coins.indexOf(next), 1);
      if (next !== at) game.beam(at, next);
      at = next;
      [next] = this.coins.filter((c) => gadgets.clear(at, c)).sort((a, b) => gap(a, at) - gap(b, at));
    }
    const me = game.player(), safe = (e) => e.kind !== 'explody' || gap(foes.centre(e), { x: me.x, y: me.y + 0.9, z: me.z }) > 6.5;
    const near = foes.list.filter((e) => e.alive && !(e.appear > 0) && safe(e) && gap(foes.centre(e), at) < COIN.reach && gadgets.clear(at, foes.centre(e))).sort((a, b) => gap(foes.centre(a), at) - gap(foes.centre(b), at))[0] ?? foes.heart;
    game.boom(at, 0.8, 'coin');
    game.sound('ding', at);
    if (near) {
      const c = foes.centre(near), to = { x: c.x, y: c.y, z: c.z };
      game.beam(at, to);
      game.strike(near, this.own.penny.damage * count * gadgets.power, to, false, 'penny');
    }
    return true;
  }

  // ---------- The cloud ----------
  /** Off to work. It starts from over your shoulder. */
  leave() {
    if (this.sky.mood !== 'home') return;
    Object.assign(this.sky, this.gadgets.spot('cloud', 0), { mood: 'out', wait: 0.5 });
  }
  drift(dt, p, foes) {
    const { sky, own: { cloud }, game } = this;
    sky.flash = Math.max(0, sky.flash - dt * 4);
    if (sky.mood === 'home') return;
    // gone is true for a lost piece of the Devourer; on the Demolisher it is the name of a move.
    const alive = (e) => e && e.alive !== false && e.gone !== true && (e.body ? foes.list.includes(e) : !!foes.heart);
    if (!alive(sky.target)) {
      sky.target = null; sky.idle += dt;
      const next = foes.list.filter((e) => e.alive && !(e.appear > 0) && gap(foes.centre(e), sky) < 9).sort((a, b) => gap(foes.centre(a), sky) - gap(foes.centre(b), sky))[0]; // someone else to be grumpy at, close by
      if (next) Object.assign(sky, { target: next, idle: 0 }); else if (sky.idle > CLOUD.sulk) { sky.mood = 'home'; return; }
    }
    if (!sky.target) return;
    const c = foes.centre(sky.target), to = { x: c.x, y: c.y + CLOUD.high, z: c.z }, far = gap(to, sky), go = Math.min(1, (CLOUD.speed * dt) / (far || 1));
    for (const k of ['x', 'y', 'z']) sky[k] += (to[k] - sky[k]) * go;
    sky.wait -= dt;
    if (sky.wait > 0 || far > CLOUD.near) return;
    if (sky.target.kind === 'explody' && gap(c, { x: p.x, y: p.y + 0.9, z: p.z }) < 6.5) return; // it would pop you too
    sky.wait = cloud.every; sky.flash = 1;
    const at = { x: c.x, y: c.y, z: c.z };
    game.beam({ x: sky.x, y: sky.y, z: sky.z }, at);
    game.sound('zap', at);
    game.strike(sky.target, cloud.damage * this.gadgets.power, at, true, 'cloud');
  }

  // ---------- The trail of fire ----------
  skate(dt, p, foes) {
    const { skates } = this.own;
    this.trail = this.trail.filter((f) => (f.left -= dt) > 0);
    if (skates && p.sliding && p.grounded && (!this.laid || gap(p, this.laid) > TRAIL.every)) {
      if (!this.laid) this.game.sound('sizzle');
      this.laid = { x: p.x, y: p.y, z: p.z };
      if (this.trail.length >= TRAIL.most) this.trail.shift();
      this.trail.push({ ...this.laid, left: skates.time, met: new Map() });
      this.game.boom({ x: p.x, y: p.y + 0.12, z: p.z }, TRAIL.radius, 'ember');
    }
    if (!p.sliding) this.laid = null;
    if (!skates) return;
    for (const f of this.trail) for (const e of foes.list) {
      if (!e.alive || e.appear > 0 || Math.hypot(e.body.x - f.x, e.body.z - f.z) > TRAIL.radius + 0.4 || Math.abs(e.body.y - f.y) > 1.3) continue;
      if (e.kind === 'explody' && gap(e.body, p) < 6.5) continue;
      if ((this.gadgets.fires.get(e)?.ticks ?? 0) < 2) this.gadgets.ignite(e, { dps: skates.dps * this.gadgets.power, time: TRAIL.burn }, undefined, 'skates');
    }
  }
}
