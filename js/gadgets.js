// How the special equipment works during a fight, and the marks some weapon mods leave on enemies.
// No graphics in here: gadgetview.js draws what `state` says. main.js passes in `game`.
import { raycast } from './world.js';
import { KINDS } from './enemies.js';
import { Tricks } from './tricks.js';

const HOLD = 0.45;       // seconds between two bottles, so they don't all go off on one enemy
const GRACE = 0.4;       // after the petals take a hit, the rest of that burst is stopped too
const SAFE = 6.5;        // Explody closer than this is launched instead of popped, or it would pop you too
const DYNAMO_FROM = 11, DYNAMO_FULL = 27.8; // metres per second; the second is 100 km/h
const DELIVER = 0.2;     // a group chat passes damage on this often, all added up
const TICK = 0.5;        // fire hurts this often

// They keep to the edges of your view, so they never hide what you aim at: [angle from ahead, how far out, how high]
const FLOATS = {
  bottle: [[-0.75, 1.7, 1], [0.75, 1.7, 1], [3.1, 1.5, 1.2]],
  chat: [[-0.78, 1.8, 1.6]],
  cloud: [[2.5, 0.55, 2.35]], // over your shoulder, out of your sight
  bee: [[0.62, 1.8, 2.15], [-0.62, 1.8, 2.15], [2.6, 1.5, 2.1]],
};
/** near: less than 1 pulls them in. */
export function floatSpot(kind, n, time, p, yaw, near = 1) {
  const [angle, far, high] = FLOATS[kind][n], out = far * near, quick = kind === 'bee' ? 2.6 : 1;
  const a = yaw + angle + Math.sin(time * 1.3 * quick + n * 2) * 0.08;
  return { x: p.x - Math.sin(a) * out, y: p.y + high + Math.sin(time * 2.1 * quick + n) * 0.07, z: p.z - Math.cos(a) * out };
}

/** How solid the petals under you are. They fade as you look down, so they never hide where you land. */
export const petalFade = (pitch) => 1 - 0.8 * Math.min(1, Math.max(0, (-pitch - 0.1) / 0.3));

export class Gadgets {
  /**
   * game: { foes(), solids(), player(), yaw(), eye(), aim(), strike(target, damage, at, quiet, by), sound(name, at), burst, boom(at, radius, look), beam(from, to), heal(amount), afflict(e, what, n)?: true if a friend's computer sees to it,
   *   health()?: { now, max }, charge(n)?: fills your gadget, load(slot, n)?: puts bullets back }
   */
  constructor(game) { this.game = game; this.tricks = new Tricks(this); this.reset(); }
  reset() {
    this.time = 0; this.bottles = []; this.hold = 0; this.stings = []; this.petals = 0; this.grace = 0;
    this.mail = 0; this.chat = new Map(); this.chatTime = 0; this.deliver = 0; this.passing = false; this.ping = 0; // chat: enemy -> damage it still has to hear about
    this.tricks.reset();
    this.needles = 0; this.fires = new Map(); this.states = new Set(); this.mown = new Map(); this.nectar = 0;
  }
  /** stats: from upgrades.js. Call it after every upgrade. Everything new starts charged. */
  equip(stats) {
    this.stats = stats; this.own = stats.gadgets; this.power = stats.gadgetPower;
    this.bottles = Array.from({ length: this.own.perfume?.bottles ?? 0 }, () => 1);
    this.stings = Array.from({ length: this.own.bee?.bees ?? 0 }, (_, i) => 0.3 + i * 0.3);
    this.petals = this.own.petals ? 1 : 0;
    this.mail = this.own.whatsapp ? 1 : 0; this.chat.clear();
    this.needles = 0;
  }

  /** Is there a cloud? For gadgetview.js. */
  get cloud() { return +!!this.own?.cloud; }

  /** Where bottle or bee n is now. */
  spot(kind, n) { return floatSpot(kind, n, this.time, this.game.player(), this.game.yaw()); }

  step(dt) {
    const { own, game } = this, p = game.player(), foes = game.foes();
    this.time += dt; this.hold -= dt; this.grace -= dt; this.needles -= dt;
    this.burn(dt, foes); this.wearOff(dt);
    if (own.petals && this.petals < 1) {
      this.petals = Math.min(1, this.petals + dt / own.petals.refill);
      if (this.petals === 1) game.sound('petalsBack');
    }
    this.bottles = this.bottles.map((full, i) => {
      const now = Math.min(1, full + dt / own.perfume.refill);
      if (now === 1 && full < 1) game.sound('refill', this.spot('bottle', i));
      return now;
    });
    if (own.perfume && this.hold <= 0) this.spray(p, foes);
    if (own.whatsapp) this.stepChat(dt, p, foes);
    this.stings = this.stings.map((wait, i) => (wait > 0 ? wait - dt : this.sting(i, p, foes) ? own.bee.every : 0.12));
    this.tricks.step(dt, p, foes);
    if (own.mower && p.sliding && Math.hypot(p.vx, p.vz) > 7) this.mow(p, foes);
  }

  // ---------- Each gadget ----------
  /** The perfume: goes off when something comes close, or when you are right up against a boss. */
  spray(p, foes) {
    const n = this.bottles.indexOf(1);
    if (n < 0) return;
    const { trigger, damage, radius } = this.own.perfume, chest = { x: p.x, y: p.y + 1, z: p.z };
    const near = foes.list.some((e) => { if (!e.alive || e.appear > 0) return false; const c = foes.centre(e); return Math.hypot(c.x - chest.x, c.y - chest.y, c.z - chest.z) < trigger && this.clear(chest, c); });
    const eye = this.game.eye(), aim = this.game.aim(), big = near ? null : this.bossAt(eye, aim, trigger + 3, foes);
    if (!near && !big) return;
    this.bottles[n] = 0; this.hold = HOLD;
    const at = this.spot('bottle', n);
    this.game.boom(at, radius, 'sonic');
    this.game.sound('sonic');
    this.blast(chest, radius, damage * this.power, 13, undefined, 'perfume');
    if (big) this.game.strike(big.target, damage * this.power, big.at, false, 'perfume');
  }
  /** The WhatsApp Perfume: puts enemies in a group chat, and passes on what happens to one of them. */
  stepChat(dt, p, foes) {
    const { whatsapp: own } = this.own, { chat, game } = this;
    this.ping = Math.max(0, this.ping - dt * 3);
    if (this.mail < 1 && (this.mail = Math.min(1, this.mail + dt / own.refill)) === 1) game.sound('refill', this.spot('chat', 0));
    for (const e of chat.keys()) if (!e.alive || !foes.list.includes(e)) chat.delete(e);
    if (chat.size) {
      this.chatTime -= dt; this.deliver -= dt;
      if (this.deliver <= 0) { this.deliver = DELIVER; this.passOn(p, foes); }
      if (this.chatTime <= 0) chat.clear();
      return;
    }
    if (this.mail < 1) return;
    const nose = this.spot('chat', 0), far = (e) => { const c = foes.centre(e); return Math.hypot(c.x - p.x, c.y - p.y - 1, c.z - p.z); };
    const near = foes.list.filter((e) => e.alive && !(e.appear > 0) && far(e) < own.reach).sort((a, b) => far(a) - far(b));
    if (near.length < 2 || !near.some((e) => this.clear(nose, foes.centre(e)))) return; // nobody to talk to
    for (const e of near.slice(0, own.members)) chat.set(e, 0);
    this.mail = 0; this.chatTime = own.time; this.deliver = DELIVER; this.ping = 1;
    game.boom(nose, 0.9, 'chat');
    game.sound('message');
  }
  /** One of your hits landed. If that enemy is in the chat, the others will hear about it. */
  heard(target, damage) {
    if (this.passing || !this.chat.has(target)) return;
    const share = damage * this.own.whatsapp.share * this.power;
    for (const [e, owed] of this.chat) if (e !== target) this.chat.set(e, owed + share);
  }
  passOn(p, foes) {
    this.passing = true; // what is passed on isn't passed on again
    for (const [e, owed] of this.chat) {
      if (owed <= 0 || !e.alive) continue;
      const c = foes.centre(e);
      if (e.kind === 'explody' && Math.hypot(c.x - p.x, c.y - p.y - 0.9, c.z - p.z) < SAFE) continue; // it would pop you too
      this.chat.set(e, 0); this.ping = 1;
      this.game.strike(e, owed, c, true, 'whatsapp');
    }
    this.passing = false;
  }
  /** Where the speech bubbles go: just over their heads. */
  bubbles() { return [...this.chat.keys()].filter((e) => e.alive).map((e) => ({ x: e.body.x, y: e.body.y + (KINDS[e.kind]?.tall ?? 1.8) + 1.1, z: e.body.z })); }
  bossAt(from, dir, far, foes) {
    const wall = raycast(this.game.solids(), from, dir, far), hit = foes.hit(from, dir, wall?.t ?? far);
    if (!hit || foes.list.includes(hit.target)) return null;
    return { target: hit.target, at: { x: from.x + dir.x * hit.t, y: from.y + dir.y * hit.t, z: from.z + dir.z * hit.t } };
  }
  sting(i, p, foes) {
    const from = this.spot('bee', i), { damage } = this.own.bee;
    let best = null, far = 30;
    for (const e of foes.list) {
      if (!e.alive || e.appear > 0) continue;
      const c = foes.centre(e), d = Math.hypot(c.x - from.x, c.y - from.y, c.z - from.z);
      if (d >= far || (e.kind === 'explody' && d < SAFE + 0.5) || !this.clear(from, c)) continue;
      best = { target: e, at: c }; far = d;
    }
    best ??= this.bossAt(this.game.eye(), this.game.aim(), 90, foes);
    if (!best) return false;
    this.game.beam(from, best.at);
    this.game.sound('sting', from);
    this.game.strike(best.target, damage * this.power, best.at, false, 'bee');
    return true;
  }
  mow(p, foes) {
    for (const [e, until] of this.mown) if (until < this.time) this.mown.delete(e);
    for (const e of [...foes.list]) {
      if (!e.alive || this.mown.has(e) || Math.hypot(e.body.x - p.x, e.body.z - p.z) > 1.9 || Math.abs(e.body.y - p.y) > 1.7) continue;
      this.mown.set(e, this.time + 0.6);
      const pace = Math.hypot(p.vx, p.vz) || 1, dir = { x: p.vx / pace, y: 0.45, z: p.vz / pace };
      this.game.sound('mow');
      if (foes.punted?.(e, dir)) continue;
      foes.shove(e, dir, 11);
      this.game.strike(e, this.own.mower.damage * this.power, foes.centre(e), false, 'mower');
    }
  }
  /** Did the player come down hard? */
  landed(p) {
    const { stomp } = this.own;
    if (!stomp) return;
    this.game.boom({ x: p.x, y: p.y + 0.2, z: p.z }, stomp.radius, 'quake');
    this.game.sound('quake');
    this.blast({ x: p.x, y: p.y + 0.4, z: p.z }, stomp.radius, stomp.damage * this.power, 10, 0.9, 'stomp');
  }
  /** Something is about to hurt the player. Returns whether the petals take it. */
  guard() {
    if (this.grace > 0) return true;
    if (!this.own.petals || this.petals < 1) return false;
    this.petals = 0; this.grace = GRACE;
    this.game.sound('petalsBreak');
    return true;
  }
  /** The player got hurt: the cactus answers. */
  hurt(p) {
    const { cactus } = this.own;
    if (!cactus || this.needles > 0) return;
    this.needles = cactus.wait;
    const at = { x: p.x, y: p.y + 1, z: p.z };
    this.game.boom(at, cactus.radius, 'needles');
    this.game.sound('needles');
    this.blast(at, cactus.radius, cactus.damage * this.power, 6, undefined, 'cactus');
  }
  /** at: where they were, if anyone knows. */
  killed(at) { if (this.own.nectar) this.game.heal(this.own.nectar.heal); this.tricks.killed(at); }
  /** How much harder the guns hit at this speed. */
  boost(speed) { return 1 + this.whirr(speed) + this.tricks.bonus(); }
  whirr(speed) {
    const { dynamo } = this.own;
    return dynamo ? dynamo.most * Math.max(0, Math.min(1, (speed - DYNAMO_FROM) / (DYNAMO_FULL - DYNAMO_FROM))) : 0;
  }

  /** See Tricks.shot: what a hit of one of your guns really does. */
  shot(g, target, damage, crit, at) { return this.tricks.shot(g, target, damage, crit, at); }

  // ---------- Shared ----------
  clear(a, b) {
    const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, far = Math.hypot(x, y, z);
    return far < 0.3 || !raycast(this.game.solids(), a, { x: x / far, y: y / far, z: z / far }, far - 0.2);
  }
  /** Hurts and throws enemies, never the player. by: the id of what does it, for the numbers after the run. */
  blast(at, radius, damage, force, lift = 0.4, by) {
    const foes = this.game.foes(), p = this.game.player();
    for (const e of [...foes.list]) {
      if (!e.alive) continue;
      const c = foes.centre(e), x = c.x - at.x, y = c.y - at.y, z = c.z - at.z, far = Math.hypot(x, y, z);
      if (far >= radius || !this.clear(at, c)) continue;
      const level = Math.hypot(x, z) || 1, dir = { x: x / level, y: lift, z: z / level };
      if (Math.hypot(c.x - p.x, c.y - p.y - 0.9, c.z - p.z) < SAFE && foes.punted?.(e, dir)) continue;
      foes.shove(e, dir, force);
      this.game.strike(e, damage * (1 - 0.4 * (far / radius)), c, false, by);
    }
  }
  /** Sets something alight. at: where to show it if it is a boss. */
  ignite(target, { dps, time }, at, by) { this.fires.set(target, { by, dps, ticks: Math.round(time / TICK), wait: this.fires.get(target)?.wait ?? TICK, at }); }
  burn(dt, foes) {
    for (const [target, f] of this.fires) {
      f.wait -= dt;
      if (target.alive === false || target.gone === true) { this.fires.delete(target); continue; }
      if (f.wait > 0) continue;
      f.wait += TICK;
      const at = target.body ? foes.centre(target) : f.at;
      this.game.burst(at, ['#ff5a1f', '#ffd23f'], 6, 4);
      this.game.strike(target, f.dps * TICK, at, true, f.by);
      if (--f.ticks <= 0) this.fires.delete(target);
    }
  }
  /** The blaster's marks. e.speed goes back to normal when the cold wears off. */
  chill(e, time) { if (this.game.afflict?.(e, 'chill', time)) return; e.warm ??= e.speed; e.speed = e.warm * 0.5; e.cold = time; this.states.add(e); }
  mark(e, share) { if (this.game.afflict?.(e, 'mark', share)) return; e.marked = share; e.markTime = 5; this.states.add(e); }
  wearOff(dt) {
    for (const e of this.states) {
      if (!e.alive) { this.states.delete(e); continue; }
      if (e.cold > 0 && (e.cold -= dt) <= 0) e.speed = e.warm;
      if (e.markTime > 0 && (e.markTime -= dt) <= 0) e.marked = 0;
      if (Math.random() < dt * 9) this.game.burst(this.game.foes().centre(e), [e.cold > 0 ? '#bfefff' : '#ffe14a'], 1, 2);
      if (!(e.cold > 0) && !(e.markTime > 0)) this.states.delete(e);
    }
  }
}
