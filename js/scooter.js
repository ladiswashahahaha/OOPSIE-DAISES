// The gardener's scooter: a gadget you ride. Speed, tricks, grinding, running people over, and the score for all of it.
// Unlocked for good by beating the gardener (see `needs` in guns.js). No graphics in here: scooterview.js draws it.
//
// How it plays: you steer by looking. Jump off anything, and press the slide key in the air for a trick; the direction you
// hold decides which. Hold the slide key on the ground to drift, and along an edge to grind it. Everything you do in one go
// is a combo: its points add up, times the number of things you did. The higher that number, the harder you hit whoever you
// run over. Stop for a moment and the combo is banked. Land halfway through a trick and you lose it all.
//
// What it is good for: tricks put rounds back in your guns, so you can keep shooting without ever reloading. Running
// people over heals you a little. Get off in the middle of a combo and the scooter flies on without you, to wherever you
// look, and blows up: the longer the combo, the bigger the bang. That is also how you hurt a boss you can't reach.
import { topAt } from './world.js';
import { TUNING, pushPlayer, boostPlayer } from './player.js';

export const RIDE = {
  time: 16,                  // seconds on a full battery. Everything you pull off puts some of it back
  start: 14, base: 25, accel: 34, float: 9, // float: the same in the air. start: how fast you push off
                             // gets to this speed by itself, this quickly
  gain: 1.8,                 // and then keeps on gaining this much every second, for as long as you like
  brake: 30, jump: 11.5,
  turn: 5.2, drift: 8.5, air: 3.2, lean: 0.75, // radians per second towards where you look. lean: how far left and right take you off that
  boost: 1.6,                // extra speed for every trick you land
  wall: 7,                   // ride into a wall this fast and you go up it
  window: 2.4,               // seconds to do the next thing before the combo is banked
  slack: 0.18,               // how much of a turn may be missing when you land
  ram: { speed: 8, damage: 35, more: 2.6, most: 75, again: 0.6, grace: 0.3 }, // more: damage for every metre per second, up to `most` of them
  home: { far: 16, wide: 0.3 }, // someone this close, and this little off your way (radians): it steers into them for you
  rounds: 1600,              // points of a trick for a full magazine
  heal: { kill: 6, boss: 3 },
  save: 9,                   // getting on in mid air throws you up this fast, once until you land
  // get off with at least this many steps and it flies on. The bang: damage and metres, and what every step adds, up to `most` steps
  toss: { least: 3, damage: 45, each: 30, blast: 4, wider: 0.22, most: 26, shove: 15, cost: 0.2 }, // cost: battery
  power: { each: 0.1, most: 3 }, // how much harder you ram for every step of the combo
};
// flip and spin: turns. whip: turns of the scooter under your feet. time: seconds it takes.
export const TRICKS = {
  whip: { name: 'TAILWHIP', points: 200, time: 0.36, whip: 1 },
  front: { name: 'FRONTFLIP', points: 350, time: 0.52, flip: 1 },
  back: { name: 'BACKFLIP', points: 350, time: 0.52, flip: -1 },
  left: { name: '360 SPIN', points: 250, time: 0.44, spin: 1 },
  right: { name: '360 SPIN', points: 250, time: 0.44, spin: -1 },
  corkL: { name: 'CORKSCREW', points: 550, time: 0.66, flip: 1, spin: 1 },
  corkR: { name: 'CORKSCREW', points: 550, time: 0.66, flip: 1, spin: -1 },
  mistL: { name: 'MISTY MOUNTAIN', points: 600, time: 0.7, flip: -1, spin: 1, whip: 1 },
  mistR: { name: 'MISTY MOUNTAIN', points: 600, time: 0.7, flip: -1, spin: -1, whip: 1 },
};
/** What gets shouted when the combo reaches this many steps. */
export const SHOUTS = [[4, 'RUDE!'], [8, 'DISGUSTING!'], [13, 'ILLEGAL!'], [19, 'UNINSURED!'], [26, 'NO BRAKES!!'], [35, 'TEL AVIV RUSH HOUR!!!'], [50, 'WHO GAVE YOU THIS?!']];
const WILD = 26;             // the screen is as wild as it gets at this many
const EDGE = 2.2;            // metres: an edge this close can be ground
const SAVE = 'oopsie-scooter';

/** Which trick the keys ask for. */
export const trickFor = (forward, right) => TRICKS[forward && right ? `${forward > 0 ? 'cork' : 'mist'}${right < 0 ? 'L' : 'R'}` : right ? (right < 0 ? 'left' : 'right') : forward ? (forward > 0 ? 'front' : 'back') : 'whip'];
const swing = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class Scooter {
  /**
   * game: { player(), foes(), solids(), strike(target, damage, at), shove(e, dir, force), touch(e): what frost and pollen do, grace(seconds),
   *   sound(name, loud, pitch), burst(at, colours, count, speed), shout(text, big), landed(name): a trick is done, reload(share): that much of a magazine back in your guns, heal(amount),
   *   toss(damage, radius): the scooter flies on by itself, off(crashed): you are on foot again }
   */
  constructor(game, store = null) {
    Object.assign(this, { game, store, best: 0, spent: false }); // spent: you already got on in mid air
    try { this.best = Math.max(0, Number(store?.getItem(SAVE)) || 0); } catch { /* storage may be blocked */ }
    this.clear();
  }
  clear() { this.on = false; this.fuel = 0; this.g = null; this.score = 0; this.wipe(); this.trick = null; this.grind = null; this.climb = null; this.drift = 0; this.lean = 0; this.squat = 0; this.air = 0; this.met = new Map(); this.held = true; this.flight = null; this.hum = 0; this.stuck = 0; }
  wipe() { this.points = 0; this.steps = 0; this.time = 0; this.seen = new Map(); this.names = []; this.shouted = 0; this.slid = 0; }

  // ---------- Getting on and off ----------
  mount(g, yaw = 0) {
    const p = this.game.player();
    const saved = this.spent && !p.grounded;
    this.clear();
    Object.assign(this, { on: true, fuel: 1, g });
    if (p.grounded) pushPlayer(p, 0, 3.5, 0); // hop on
    else if (!saved) { pushPlayer(p, 0, Math.max(0, RIDE.save - p.vy), 0); this.spent = true; } // back up from a fall
    const push = RIDE.start - Math.hypot(p.vx, p.vz);
    if (push > 0) pushPlayer(p, -Math.sin(yaw) * push, 0, -Math.cos(yaw) * push);
  }
  /** What it would do if you got off now: { damage, blast }, or null when the combo is too short. */
  get bang() {
    const { toss } = RIDE, n = Math.min(toss.most, this.steps);
    return this.on && this.steps >= toss.least ? { damage: toss.damage + toss.each * n, blast: toss.blast + toss.wider * n } : null;
  }
  /** Steps off, with the points. throws: and lets it fly on, if the combo is long enough. Returns how much of the battery is left. */
  hop(throws = false) {
    if (!this.on) return 0;
    const bang = throws && this.bang;
    this.bank();
    if (bang) { this.fuel -= RIDE.toss.cost; this.game.toss(bang.damage, bang.blast); }
    const left = Math.max(0, this.fuel), p = this.game.player();
    this.on = false; this.trick = this.grind = this.climb = null;
    if (p.vy < 6) pushPlayer(p, 0, 6 - p.vy, 0);
    this.game.off(false);
    return left;
  }
  /** Whatever happened, you are not on it any more, and the combo is gone. */
  drop() { if (!this.on) return; this.on = false; this.wipe(); this.trick = this.grind = this.climb = null; this.game.off(false); }
  crash() {
    const p = this.game.player(), lost = this.total;
    this.on = false; this.wipe(); this.trick = this.grind = this.climb = null;
    p.vx *= 0.35; p.vz *= 0.35; p.vy = 0; pushPlayer(p, 0, 7, 0);
    this.game.burst({ x: p.x, y: p.y + 0.6, z: p.z }, ['#ffffff', '#86dd36', '#4b485c', '#ff3b30'], 40, 11);
    this.game.sound('scootCrash');
    this.game.shout(lost > 0 ? `WIPEOUT! -${lost}` : 'WIPEOUT!', true);
    this.game.off(true);
  }

  // ---------- The score ----------
  get total() { return Math.round(this.points) * this.steps; }
  /** 0 to 1: how far out of hand this is getting. */
  get wild() { return this.on ? Math.min(1, this.steps / WILD) : 0; }
  get power() { return Math.min(RIDE.power.most, 1 + RIDE.power.each * Math.max(0, this.steps - 1)); }
  /** One more thing in the combo. The same thing again is worth less every time. charge: how much battery it gives back.
   *  After a few times it no longer makes the combo longer either, unless it is about people (crowd). Returns what it was worth, 0 to 1. */
  add(name, points, charge, crowd = false) {
    const again = this.seen.get(name) ?? 0, worth = 1 / (1 + again * 0.4);
    this.seen.set(name, again + 1);
    this.points += points * worth; if (crowd || again < 4) this.steps++;
    this.fuel = Math.min(1, this.fuel + charge * worth);
    this.time = RIDE.window; this.slid = 0;
    if (this.names.at(-1)?.name === name) this.names.at(-1).times++; else this.names.push({ name, times: 1 });
    if (this.names.length > 4) this.names.shift();
    this.game.landed(name);
    const next = SHOUTS[this.shouted];
    if (next && this.steps >= next[0]) { this.shouted++; this.game.shout(next[1], false); this.game.sound('scootHorn', 1, 1 + this.shouted * 0.05); }
    return worth;
  }
  bank() {
    const { total } = this;
    this.score += total;
    if (this.steps > 1) { this.game.sound('scootBank'); this.game.shout(total > this.best ? `NEW BEST: ${total}` : `+${total}`, false); }
    if (total > this.best) { this.best = total; try { this.store?.setItem(SAVE, String(total)); } catch { /* fine */ } }
    this.wipe();
  }

  /** Every step you stand on something, riding or not. */
  stand() { this.spent = false; }

  // ---------- Riding ----------
  /** Before the body moves. input: from readInput in main.js. Returns the input the body gets instead. */
  before(input, dt) {
    const p = this.game.player(), solids = this.game.solids();
    this.tuning ??= { ...TUNING, runSpeed: RIDE.base, groundAccel: 0, groundFriction: 0, overspeedDrag: 0, airAccel: 0, airGain: 0, jumpSpeed: RIDE.jump };
    p.tuning = this.tuning; p.airJumps = Math.max(1, p.airJumps); p.glides = false;
    const slide = !!input.slide, pressed = slide && !this.held;
    this.held = slide; this.keys = input;
    this.wasGrounded = p.grounded; this.was = { x: p.x, y: p.y, z: p.z };
    if (p.flight) this.flight = p.flight.pace;
    if (p.grounded) this.air = 0; else this.air += dt;

    // A trick, one for every press.
    if (pressed && !p.grounded && !this.trick) { this.trick = { ...trickFor(input.forward, input.right), at: 0 }; this.game.sound('scootTrick', 1, 1 + this.wild * 0.6); }
    if (this.trick && (this.trick.at += dt / this.trick.time) >= 1) this.finish();

    // Along an edge, if there is one. Otherwise it's a drift.
    if (this.grind && (!slide || !p.grounded || p.support !== this.grind.solid)) this.leaveEdge(p);
    if (!this.grind && slide && p.grounded && !this.trick) this.grind = this.edge(p, solids);
    this.drift = slide && p.grounded && !this.grind ? this.drift + dt : 0;

    if (!p.flight && !this.climb) this.steer(p, input, dt);
    if (this.climb) this.goUp(p, dt);
    if (this.grind) this.follow(p, dt);
    this.speed = Math.hypot(p.vx, p.vz);
    this.pace = { x: p.vx, z: p.vz };
    return { forward: 0, right: 0, jump: input.jump, slide: false, yaw: input.yaw };
  }
  steer(p, input, dt) {
    let speed = Math.hypot(p.vx, p.vz);
    const want = this.toward(p, input.yaw - input.right * RIDE.lean), now = speed > 1 ? Math.atan2(-p.vx, -p.vz) : want, off = swing(want - now);
    const rate = (p.grounded ? (this.drift ? RIDE.drift : RIDE.turn) : RIDE.air) * dt, heading = now + clamp(off, -rate, rate);
    if (p.grounded) speed = input.forward < 0 ? Math.max(0, speed - RIDE.brake * dt) : speed < RIDE.base ? Math.min(RIDE.base, speed + RIDE.accel * dt) : speed + RIDE.gain * dt;
    else if (speed < RIDE.base && input.forward >= 0) speed = Math.min(RIDE.base, speed + RIDE.float * dt);
    p.vx = -Math.sin(heading) * speed; p.vz = -Math.cos(heading) * speed;
    this.lean += (clamp(off * 0.9 - input.right * 0.25, -0.6, 0.6) - this.lean) * (1 - Math.exp(-9 * dt));
    if (this.drift) { this.points += this.steps ? 90 * dt : 0; this.slid += dt; if (this.slid < 2.5) this.time = Math.max(this.time, 0.6); } // keeps a combo going, for a while
  }
  /** The way you want to go, or into someone who is almost there. */
  toward(p, want) {
    const foes = this.game.foes(), { far, wide } = RIDE.home;
    let best = want, near = far;
    for (const e of foes.list) {
      if (!e.alive || e.appear > 0 || this.met.has(e)) continue;
      const c = foes.centre(e), x = c.x - p.x, z = c.z - p.z, d = Math.hypot(x, z), way = Math.atan2(-x, -z);
      if (d < near && d > 2 && Math.abs(c.y - p.y - 1) < 2.5 && Math.abs(swing(way - want)) < wide) { near = d; best = way; }
    }
    return best;
  }
  finish() {
    const t = this.trick;
    this.trick = null;
    const worth = this.add(t.name, t.points, 0.075);
    this.game.reload((t.points / RIDE.rounds) * worth);
    const p = this.game.player(), speed = Math.hypot(p.vx, p.vz);
    if (speed > 1) { p.vx *= 1 + RIDE.boost / speed; p.vz *= 1 + RIDE.boost / speed; }
  }

  /** The closest edge of whatever you stand on that has nothing next to it, and that you roughly ride along. */
  edge(p, solids) {
    const s = p.support, speed = Math.hypot(p.vx, p.vz);
    if (!s || s.ramp || speed < 6) return null;
    let best = null, near = EDGE;
    for (const [axis, across, side] of [['z', 'x', 0], ['z', 'x', 1], ['x', 'z', 0], ['x', 'z', 1]]) {
      const line = s[across + side], gap = Math.abs(p[across] - line), way = p[`v${axis}`] / speed;
      if (gap >= near || Math.abs(way) < 0.6) continue;
      const beside = { [across]: line + (side ? 0.7 : -0.7), [axis]: p[axis] };
      if (solids.some((o) => o !== s && beside.x > o.x0 && beside.x < o.x1 && beside.z > o.z0 && beside.z < o.z1 && topAt(o, beside.x, beside.z) > p.y - 0.6 && o.y0 < p.y + 1.6)) continue;
      near = gap; best = { solid: s, axis, across, line: line + (side ? -0.05 : 0.05), sign: Math.sign(way) };
    }
    if (!best) return null;
    this.add('GRIND', 150, 0.05);
    this.game.sound('scootLand');
    return best;
  }
  follow(p, dt) {
    const { axis, across, line, sign } = this.grind, speed = Math.max(RIDE.base * 0.8, Math.hypot(p.vx, p.vz)) + 5 * dt;
    p[across] += clamp(line - p[across], -14 * dt, 14 * dt);
    p[`v${across}`] = 0; p[`v${axis}`] = sign * speed;
    this.points += 420 * dt; this.time = RIDE.window; this.fuel = Math.min(1, this.fuel + 0.05 * dt);
    if (Math.random() < dt * 50) this.game.burst({ x: p.x, y: p.y + 0.1, z: p.z }, ['#ffffff', '#ffd23f', '#ff7a1c'], 2, 7);
  }
  leaveEdge(p) { this.grind = null; if (!p.grounded && p.vy < 5 && p.vy > -2) p.vy = 5; } // a little hop off the end
  /** Up a wall, and over it with the speed you had. */
  goUp(p, dt) {
    const c = this.climb;
    c.time -= dt;
    if (p.grounded || p.flight) { this.climb = null; return; }
    if (c.time <= 0) { this.climb = null; p[`v${c.axis}`] = -c.sign * 9; return; } // too high: it lets you go
    if (!c.free) p.vy = Math.max(p.vy, 9);
    p[`v${c.axis}`] = c.sign * (c.free ? c.speed : 5);
    if (c.free) this.climb = null;
  }

  /** After the body moved. */
  after(dt) {
    const p = this.game.player();
    if (!this.on) return;
    this.met.forEach((left, e) => { if (left <= dt) this.met.delete(e); else this.met.set(e, left - dt); });
    // Did a wall take our speed away?
    const { climb } = this;
    for (const axis of ['x', 'z']) {
      const had = this.pace[axis], now = p[`v${axis}`];
      if (climb?.axis === axis) { if (now !== 0) climb.free = true; continue; }
      if (climb || this.grind || p.flight || now !== 0 || !had) continue;
      if (Math.abs(had) < RIDE.wall && (this.stuck += dt) < 0.4) continue; // slowly against a wall: up it after a moment, or you would just stand there
      p.vy = Math.max(p.vy, Math.min(21, 8 + Math.abs(had) * 0.4));
      p.grounded = false; p.jumped = true; p.support = null; p.flapped = 0;
      this.climb = { axis, sign: Math.sign(had), speed: Math.max(10, Math.abs(had) * 0.85), time: 0.5 + Math.min(1, Math.max(10, Math.abs(had)) * 0.02), free: false };
      this.add('WALL RIDE', 200, 0.03);
      this.game.sound('scootLand', 0.8, 1.2);
    }
    if (this.climb || Math.hypot(p.vx, p.vz) > 3) this.stuck = 0;
    if (p.grounded && !this.wasGrounded) this.touchDown(p);
    if (!this.on) return;
    this.ram(p);
    this.squat = Math.max(0, this.squat - dt * 3);
    this.fuel -= dt / RIDE.time;
    this.rumble(dt, p);
    if (this.steps && !this.grind && !this.trick && (this.time -= p.grounded ? dt : dt * 0.35) <= 0 && p.grounded) this.bank(); // the clock runs slower in the air
    if (this.fuel <= 0) { this.fuel = 0; if (p.grounded && !this.grind) this.hop(); }
  }
  touchDown(p) {
    const { trick } = this;
    if (trick) {
      if (trick.at > RIDE.slack && trick.at < 1 - RIDE.slack) { this.crash(); return; }
      if (trick.at >= 1 - RIDE.slack) this.finish(); else this.trick = null;
    }
    if (this.air > 1.3) this.add(this.air > 2.4 ? 'STUPID AIR' : 'BIG AIR', 140 * this.air, 0.04);
    if (this.flight !== null) { // off a jump pad: on with the speed you brought
      const speed = Math.max(this.flight, RIDE.base, Math.hypot(p.vx, p.vz)), yaw = this.keys.yaw;
      p.vx = -Math.sin(yaw) * speed; p.vz = -Math.cos(yaw) * speed; this.flight = null;
    }
    this.squat = 1;
    this.game.sound('scootLand', Math.min(1, 0.4 + this.air * 0.5));
  }
  rumble(dt, p) {
    if ((this.hum -= dt) > 0) return;
    this.hum = 0.11;
    if (this.grind) this.game.sound('scootGrind', 0.9, 0.9 + this.wild * 0.5);
    else if (this.drift && p.grounded) this.game.sound('scootDrift', 0.8);
    this.game.sound('scootHum', 0.7, 0.7 + Math.min(1.1, this.speed / 55) + this.wild * 0.3);
  }

  /** Runs over whoever is in the way. */
  ram(p) {
    const { game, was } = this, foes = game.foes(), v = { x: p.vx, y: 0, z: p.vz }, speed = Math.hypot(p.vx, p.vz) || 1, { ram } = RIDE;
    if (speed < ram.speed) return;
    const dir = { x: v.x / speed, y: 0, z: v.z / speed }, wide = this.g.air.range, force = this.g.air.force;
    const damage = (ram.damage + Math.min(ram.most, speed) * ram.more) * this.power;
    const mx = p.x - was.x, mz = p.z - was.z, long = mx * mx + mz * mz;
    for (const e of [...foes.list]) {
      if (!e.alive || e.appear > 0 || this.met.has(e)) continue;
      const c = foes.centre(e), k = long ? clamp(((c.x - was.x) * mx + (c.z - was.z) * mz) / long, 0, 1) : 0;
      if (Math.hypot(c.x - was.x - mx * k, c.z - was.z - mz * k) > wide || Math.abs(c.y - p.y - 1) > 2) continue;
      this.met.set(e, ram.again);
      const at = { x: c.x, y: c.y, z: c.z };
      p.flapped = 0; game.grace(ram.grace); // you may jump in the air again
      game.touch(e);
      if (foes.punted?.(e, { x: dir.x, y: 0.4, z: dir.z })) { this.add('SPECIAL DELIVERY', 300, 0.06, true); game.sound('scootRam'); continue; }
      game.shove(e, { x: dir.x * 0.8, y: 0.6, z: dir.z * 0.8 }, force + speed * 0.3);
      game.strike(e, damage, at);
      game.burst(at, ['#c1121f', '#ffffff', '#ffd23f'], 20, 12);
      game.sound('scootRam', 1, 1 + this.wild * 0.3);
      if (e.alive === false) { this.add('ROADKILL', 300, 0.09, true); game.heal(RIDE.heal.kill); } else this.add(this.air > 0.3 ? 'FACE PLANT' : 'HIT AND RUN', 150, 0.05, true);
    }
    // A boss is a wall that minds.
    const chest = { x: p.x, y: p.y + 1.1, z: p.z }, big = foes.hit(chest, dir, 2.4);
    if (!big || foes.list.includes(big.target) || big.target.look || this.met.has('boss')) return;
    this.met.set('boss', 0.9);
    const at = { x: chest.x + dir.x * big.t, y: chest.y, z: chest.z + dir.z * big.t };
    game.grace(ram.grace); game.strike(big.target, damage, at);
    game.burst(at, ['#ffffff', '#ffd23f'], 26, 12); game.sound('scootRam');
    boostPlayer(p, { x: -dir.x, y: 0, z: -dir.z }, speed * 0.7); pushPlayer(p, 0, Math.max(0, 11 - p.vy), 0);
    p.flapped = 0; this.climb = this.grind = null;
    this.add('PARKING OFFENCE', 500, 0.08); game.heal(RIDE.heal.boss);
  }

  /** How it all stands right now, for drawing it here and on friends' screens: [flip, spin, whip, lean, squat], in radians and 0 to 1. */
  get pose() {
    const t = this.trick, k = t ? t.at * t.at * (3 - 2 * t.at) * Math.PI * 2 : 0, up = this.climb && !this.climb.free ? -0.9 : 0;
    return [(t?.flip ?? 0) * k + up, (t?.spin ?? 0) * k + (this.grind ? 0.5 : 0), (t?.whip ?? 0) * k + (this.drift ? clamp(this.lean * 1.4, -0.7, 0.7) : 0), this.lean, Math.max(this.squat, this.grind ? 0.8 : this.drift ? 0.6 : 0)];
  }
}
