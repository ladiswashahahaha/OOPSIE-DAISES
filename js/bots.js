// The bots of versus mode. They play by your rules: the same body, health, guns and upgrades, and they have to
// turn, aim and reload like you do. No graphics in here; crew.js draws them like any friend.
import { createPlayer, stepPlayer, pushPlayer, boostPlayer, eyeHeight } from './player.js';
import { raycast } from './world.js';
import { Nav } from './nav.js';
import { Horde } from './enemies.js';
import { Arsenal } from './arsenal.js';
import { Gadgets } from './gadgets.js';
import { Build, CATEGORIES, fits, offer, offerWeapons } from './upgrades.js';
import { ITEMS } from './cosmetics.js';
import { Member } from './coop.js';
import { mostFor } from './pvp.js';
import { Side, RULES, centreOf, rayFighters } from './versus.js';

export const NAMES = ['Basil', 'Fern', 'Herb', 'Moss', 'Petunia', 'Thistle', 'Reed', 'Rosemary', 'Sprout', 'Nettle', 'Clover', 'Bud', 'Ivy', 'Parsley'];
// miss: how far off they aim, in radians. turn: radians per second. react: seconds before they shoot at someone
// they just saw. late: how many seconds old their idea of where you are is, so moving fast helps.
export const SKILLS = {
  easy: { name: 'Easy', miss: 0.095, turn: 4.5, react: 0.8, late: 0.22, rest: 0.9 },
  normal: { name: 'Normal', miss: 0.062, turn: 7, react: 0.42, late: 0.13, rest: 0.45 },
  hard: { name: 'Hard', miss: 0.028, turn: 12, react: 0.2, late: 0.05, rest: 0.12 },
};
const SKIPS = new Set(['bounce', 'popper', 'fireflies', 'mower', 'spring', 'arms', 'back',
  'clover', 'garland', 'penny', 'corpse', 'cloud', 'skates', 'pinwheel', 'laststraw', 'slipload', 'quickdraw', 'closetalker', 'mulcher']); // upgrades a bot has no use for
const HARD = new Set(['chomper', 'patty', 'beanstalk']); // fists that take more thought than a bot has
const still = { forward: 0, right: 0, jump: false, slide: false, yaw: 0 };
const pickOf = (list) => list[Math.floor(Math.random() * list.length)];
const gap = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const off = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15; // mostly close to 0
const along = (p, d, t) => ({ x: p.x + d.x * t, y: p.y + d.y * t, z: p.z + d.z * t });

export class Bot extends Member {
  constructor(id, name, team, versus) {
    super(id, name);
    Object.assign(this, { versus, team, weight: 1, build: new Build(), side: new Side(versus, id), skill: SKILLS[versus.skill] ?? SKILLS.normal, prey: { way: id }, now: {} });
    this.style = Object.fromEntries(['hat', 'scarf', 'paint', 'gun'].map((slot) => [slot, pickOf(Object.keys(ITEMS[slot]).filter((k) => !ITEMS[slot][k].secret))]));
    const show = (what, ...args) => versus.show(id, what, args), strike = (t, damage) => { this.side.damage(t, damage); };
    this.gadgets = new Gadgets({
      foes: () => this.side, solids: () => this.map.solids, player: () => this.body, yaw: () => this.yaw, eye: () => this.eye(), aim: () => this.aim(),
      strike, sound: (what, at) => { if (at) show('sound', what, at); }, burst() {}, boom: (at, radius, look) => show('gear', at, radius, look), beam: (a, b) => show('streak', a, b),
      heal: (n) => { this.health = Math.min(this.maxHealth, this.health + n); }, afflict: (t, what, n) => { this.side.afflict(t, what, n); return true; },
    });
    this.arsenal = new Arsenal({
      foes: () => this.side, solids: () => this.map.solids, player: () => this.body, floor: () => -60, gadgets: this.gadgets, strike,
      shove: (t, dir, force) => this.side.shove(t, dir, force), nudge: (t, x, y, z) => this.side.push(t, x, y, z), sound() {}, burst() {}, boom() {}, landed() {}, look: () => ({ from: this.eye(), dir: this.aim() }),
    });
    this.equip();
  }
  get up() { return this.state === 'up'; }
  get alive() { return this.up; }
  equip() { const { stats } = this.build; this.stats = stats; this.guns = stats.guns; this.levels = this.build.levels; this.loadout = this.build.loadout; this.maxHealth = stats.maxHealth; this.gadgets.equip(stats); }
  /** A visit to The Garden: one of each, and now and then another gun. */
  grow() {
    const build = new Build(), old = this.build; // never changed, only replaced, like everyone's
    Object.assign(build, { levels: { ...old.levels }, loadout: [...old.loadout], passed: old.passed });
    const useful = (o) => !SKIPS.has(o.id) && !o.on && o.gun !== 2 && !build.full(o.id) && fits(o, build.loadout);
    for (const [kind, list] of Object.entries(offer(build))) { // nothing useful on show? Then anything useful at all, and in the end the extras that never run out
      const all = CATEGORIES[kind].filter(useful), u = [list.filter((o) => !o.spare && useful(o)), all.filter((o) => !o.spare), all].map(pickOf).find(Boolean);
      if (u) build.take(u.id);
    }
    if (Math.random() < 0.6) build.swap(pickOf(offerWeapons(build).filter((w) => w.slot !== 2 && !HARD.has(w.id))).id);
    this.build = build;
    this.equip();
  }
  spawn(at, map) {
    this.map = map;
    this.nav = map.nav ??= new Nav(map);
    this.legs = map.legs ??= new Horde(map, this.nav, {}); // knows how to walk, leap and look
    this.home = at;
    this.gadgets.reset(); this.arsenal.reset(); this.equip();
    Object.assign(this, { state: 'up', health: this.maxHealth, ammo: this.guns.map((g) => g.clip), wait: [0, 0, 0], gun: 0, reload: 0, target: null, sees: false, seen: 0, looked: 0, pitch: 0, yaw: at.yaw, hitBy: null, sinceHurt: 9, cold: 0, markTime: 0, marked: 0, punchWait: 0, pushWait: 3, heat: 0, weave: 1, weaveWait: 0, slideTime: 0, stuck: 0, lostTime: 0, bank: [0, 0], bankTo: [0, 0], bankWait: 0, pathWait: Math.random() * 0.3, thinkWait: 0 });
    this.place(at);
  }
  place(at) {
    this.body = createPlayer(at); this.leap = null; this.stuckAt = { ...at };
    Object.assign(this.body, { tuning: this.stats.tuning, passesPads: false });
  }
  eye() { return { x: this.body.x, y: this.body.y + eyeHeight(this.body), z: this.body.z }; }
  aim() { const c = Math.cos(this.pitch); return { x: -Math.sin(this.yaw) * c, y: Math.sin(this.pitch), z: -Math.cos(this.yaw) * c }; }
  /** The same as a friend's computer would tell: see report() in main.js. */
  report() {
    const r = (n) => Math.round(n * 100) / 100, b = this.body;
    return { x: r(b.x), y: r(b.y), z: r(b.z), vx: r(b.vx), vy: r(b.vy), vz: r(b.vz), yaw: r(this.yaw), pitch: r(this.pitch), f: (b.grounded ? 1 : 0) + (b.sliding ? 2 : 0) + (b.height < 1.5 ? 4 : 0), g: this.gun, h: Math.ceil(this.health), m: this.maxHealth, s: this.state };
  }

  // ---------- What others do to it ----------
  suffer(by, what, args) {
    this.hitBy = { by, time: this.versus.time };
    if (what === 'shove') { this.leap = null; boostPlayer(this.body, args[0], args[1]); }
    else if (what === 'push') pushPlayer(this.body, ...args);
    else if (what === 'warp') { const [x, y, z] = args; this.leap = null; Object.assign(this.body, { x, y, z, grounded: false, support: null, flight: null }); this.stuckAt = { x, z }; }
    else if (what === 'chill') [this.cold] = args;
    else if (what === 'mark') { [this.marked] = args; this.markTime = 5; }
    else if (what === 'hurt') {
      if (this.gadgets.guard()) return;
      this.lose(Math.min(mostFor(this), args[0] * (1 + (this.markTime > 0 ? this.marked : 0))) * this.stats.armour);
      this.gadgets.hurt(this.body);
      const from = this.versus.players.get(by); // turns on whoever shoots it in the back
      if (from?.up && !this.sees) { this.target = from; this.thinkWait = 0.6; }
    }
  }
  lose(n) { this.health -= n; this.sinceHurt = 0; }
  die() {
    if (!this.up) return;
    this.state = 'out';
    this.gadgets.fires.clear(); this.arsenal.reset();
    this.versus.share('fell', this.id, this.hitBy && this.versus.time - this.hitBy.time < 6 ? this.hitBy.by : null);
  }

  // ---------- Every step ----------
  step(dt) {
    const { body: b, versus } = this;
    this.sinceHurt += dt;
    for (const k of ['cold', 'markTime', 'reload', 'punchWait', 'pushWait', 'slideTime']) this[k] = Math.max(0, this[k] - dt);
    if (versus.wilting) this.health -= versus.wiltOf(this.maxHealth) * dt;
    else if (this.sinceHurt > this.stats.regenWait) this.health = Math.min(this.maxHealth, this.health + this.stats.regenRate * dt);
    this.think(dt);
    this.speed = this.stats.tuning.runSpeed * (this.cold > 0 ? 0.5 : 1);
    const input = this.walk(dt);
    if (this.leap) { // a leap keeps its aim, see enemies.js
      const { to } = this.leap;
      if (to && (to.x - b.x) * this.leap.x + (to.z - b.z) * this.leap.z <= 0) { this.leap.x = 0; this.leap.z = 0; }
      b.vx = this.leap.x; b.vz = this.leap.z; this.leap.time -= dt;
    }
    stepPlayer(b, this.leap ? still : input, dt, this.map);
    if (this.leap && (b.grounded || this.leap.time <= 0 || b.events.includes('pad'))) this.leap = null;
    if (b.events.includes('landHard')) this.gadgets.landed(b);
    b.events.length = 0;
    if (b.grounded && b.support?.hazard) this.lose(36 * dt);
    this.stare(dt);
    this.gadgets.step(dt); this.arsenal.step(dt, false);
    if (this.up) this.fight(dt);
    if (b.y < versus.floor) {
      if (this.health > RULES.fall) { this.lose(RULES.fall); this.place(this.home); } else this.health = 0;
    }
    if (this.health <= 0) this.die();
  }
  /** Who to go after, and can it see them? */
  think(dt) {
    this.thinkWait -= dt; this.looked -= dt;
    const rivals = this.side.list;
    if (this.thinkWait <= 0 || !rivals.includes(this.target)) {
      this.thinkWait = 0.5 + Math.random() * 0.4;
      const eye = this.eye(), far = (f) => Math.hypot(f.body.x - this.body.x, (f.body.y - this.body.y) * 2, f.body.z - this.body.z) * (f === this.target ? 0.75 : 1) * (this.legs.canSee(eye, f.body) ? 0.45 : 1);
      this.target = rivals.map((f) => [far(f), f]).sort((x, y) => x[0] - y[0])[0]?.[1] ?? null;
    }
    if (this.looked <= 0) { this.looked = 0.12; this.sees = !!this.target && this.legs.canSee(this.eye(), this.target.body); }
    this.seen = this.sees ? this.seen + dt : Math.max(0, Math.min(this.seen, this.skill.react) - dt * 0.5);
  }
  /** The keys it holds down. */
  walk(dt) {
    const { body: b, target, legs, nav } = this;
    if (!b.grounded) { this.recover(); return this.keys ?? still; }
    this.keys = null;
    if (!target || this.leap) return still;
    this.weaveWait -= dt;
    const dx = target.body.x - b.x, dz = target.body.z - b.z, dist = Math.hypot(dx, dz) || 1, pace = Math.hypot(b.vx, b.vz);
    const go = (x, z, speed = this.speed, more = {}) => { const l = Math.hypot(x, z); return l < 1e-3 ? still : { forward: 1, right: 0, jump: false, slide: false, yaw: Math.atan2(-x / l, -z / l), speed, ...more }; };
    if (this.sees && dist < this.reach().far) { // a fight: keep moving sideways, at the distance this gun likes
      if (this.weaveWait <= 0) { this.weaveWait = 0.5 + Math.random() * 0.9; this.weave = Math.random() < 0.5 ? -1 : 1; this.hop = Math.random() < 0.4; if (Math.random() < 0.2) this.slideTime = 0.55; }
      const near = this.reach().near, come = dist > near * 1.25 ? 0.9 : dist < near * 0.7 ? -0.8 : 0;
      for (const way of [this.weave, -this.weave]) {
        const x = (dx / dist) * come - (dz / dist) * way, z = (dz / dist) * come + (dx / dist) * way, l = Math.hypot(x, z);
        if (!legs.floorAlong(b, x / l, z / l, 3)) continue;
        this.weave = way;
        const clear = pace > 4 && legs.floorAlong(b, b.vx / pace, b.vz / pace, pace * 0.75 + 3.5);
        const jump = this.hop && clear; if (jump) this.hop = false;
        return (this.keys = go(x, z, this.speed, { jump, slide: this.slideTime > 0 && clear }));
      }
      return still;
    }
    this.pathWait -= dt;
    if (this.pathWait <= 0) { this.pathWait = 0.35; const p = target.body; nav.aimAt(nav.locate(p.x, p.y, p.z, 5), this.id); }
    const way = legs.follow(this);
    this.free(dt, !!way);
    if (!way) return go(dx, dz, 3);
    if (this.dodge > 0) { this.dodge -= dt; const x = -way.z * this.weave, z = way.x * this.weave, l = Math.hypot(x, z) || 1; if (legs.floorAhead(b, x / l, z / l, 1.8)) return go(x, z); }
    const keys = go(way.x, way.z, way.slow ? Math.min(this.speed, 4) : this.speed);
    if (!way.slow && pace > 7 && !legs.floorAlong(b, b.vx / pace, b.vz / pace, 2.2)) keys.speed = 5;
    return keys;
  }
  /** Getting nowhere? First to the side, and in the end back to the start. */
  free(dt, found) {
    const b = this.body;
    if (Math.hypot(b.x - this.stuckAt.x, b.z - this.stuckAt.z) > 1.5 && found) { this.stuck = 0; this.stuckAt = { x: b.x, z: b.z }; return; }
    this.stuck += dt;
    if (this.stuck > 1.5 && !(this.dodge > 0) && Math.random() < dt * 2) { this.dodge = 0.5; this.weave = -this.weave; }
    if (this.stuck > 6) { this.stuck = 0; this.place(this.home); }
  }
  /** Blown off the edge: the air blaster gets it back, if it has a charge. */
  recover() {
    const b = this.body;
    if (this.leap || b.flight || b.vy > -5 || this.pushWait > 0 || this.nav.ground(b.x, b.z, b.y) > -Infinity) return;
    const n = this.nav.locate(b.x, b.y + 4, b.z, 8);
    if (!n) return;
    const x = n.x - b.x, z = n.z - b.z, l = Math.hypot(x, z) || 1, up = { x: (x / l) * 0.6, y: 0.8, z: (z / l) * 0.6 };
    this.pushWait = 0.7; this.puffs = (this.puffs ?? 0) + 1;
    if (this.puffs > 2) { this.pushWait = 6; this.puffs = 0; }
    boostPlayer(b, up, this.guns[2].push);
    this.versus.show(this.id, 'fired', [2, this.eye(), { x: -up.x, y: -up.y, z: -up.z }, []]);
  }
  /** Turns towards what it wants to see, no faster than it can. */
  stare(dt) {
    const { skill, target } = this, eye = this.eye();
    let yaw = this.yaw, pitch = 0;
    this.bankWait -= dt;
    if (this.bankWait <= 0) { // where it thinks it should aim wanders about
      this.bankWait = 0.18 + Math.random() * 0.3;
      const v = target?.body, rush = v ? 1 + Math.hypot(v.vx, v.vz) / 22 : 1;
      this.bankTo = [off() * skill.miss * rush, off() * skill.miss * 0.7 * rush];
    }
    for (const i of [0, 1]) this.bank[i] += (this.bankTo[i] - this.bank[i]) * (1 - Math.exp(-7 * dt));
    if (target && (this.sees || this.seen > 0)) {
      const c = centreOf(target), { vx, vy, vz } = target.body, l = skill.late;
      const x = c.x - vx * l - eye.x, y = c.y + 0.1 - vy * l * 0.5 - eye.y, z = c.z - vz * l - eye.z;
      yaw = Math.atan2(-x, -z) + this.bank[0]; pitch = Math.atan2(y, Math.hypot(x, z)) + this.bank[1];
    } else if (Math.hypot(this.body.vx, this.body.vz) > 1) yaw = Math.atan2(-this.body.vx, -this.body.vz);
    const most = skill.turn * dt;
    this.off = Math.hypot(gap(this.yaw, yaw), pitch - this.pitch);
    this.yaw += Math.max(-most, Math.min(most, gap(this.yaw, yaw)));
    this.pitch += Math.max(-most, Math.min(most, pitch - this.pitch));
  }

  // ---------- Guns ----------
  /** How far away the gun in its hands likes someone to be. */
  reach(g = this.guns[this.gun]) {
    if (g.cone) return { near: g.cone.range * 0.5, far: 30 };
    if (g.pellets > 1) return { near: 6, far: 34 };
    if (g.shot === 'melon' || g.shot === 'gnome') return { near: 10, far: 28 };
    if (g.shot === 'pumpkin') return { near: 11, far: 30 };
    if (g.range) return { near: 12, far: Math.min(36, g.range * 0.8) };
    return g.scope ? { near: 26, far: 70 } : { near: 14, far: 45 };
  }
  fight(dt) {
    const { target } = this;
    for (let i = 0; i < 3; i++) this.wait[i] -= dt;
    this.rest = (this.rest ?? 0) - dt;
    const dist = target ? Math.hypot(target.body.x - this.body.x, target.body.y - this.body.y, target.body.z - this.body.z) : Infinity;
    const [first, second] = this.guns, close = second.cone ? second.cone.range - 1.5 : second.shot === 'melon' || second.shot === 'gnome' ? 22 : second.pellets > 1 ? 14 : second.shot === 'pumpkin' ? 22 : 34;
    if (this.reloading !== undefined && this.reload <= 0) { this.ammo[this.reloading] = this.guns[this.reloading].clip; this.reloading = undefined; }
    // The secondary up close, the primary further off, and whichever is loaded in between.
    const want = dist < close && this.ammo[1] > 0 ? 1 : this.ammo[0] > 0 || this.ammo[1] <= 0 || dist > close * 2 ? 0 : 1;
    if (want !== this.gun && this.wait[this.gun] < 0.4) { this.gun = want; this.reload = 0; this.reloading = undefined; this.wait[want] = Math.max(this.wait[want], 0.2); }
    const g = this.gun === 1 ? second : first;
    if (this.reloading === undefined && (this.ammo[this.gun] <= 0 || (!this.sees && this.ammo[this.gun] < g.clip * 0.5))) { this.reloading = this.gun; this.reload = g.reload; }
    if (!target || !this.sees || this.seen < this.skill.react) return;
    const { fist } = this.stats, arm = fist.far ? fist.far * 0.6 : fist.dash ? 6 : fist.blast ? 4 : 3.2;
    if (dist < arm && this.punchWait <= 0 && this.off < 0.3) this.punch(target, dist);
    if (dist < 7 && this.pushWait <= 0 && this.guns[2].use === 'blast' && Math.random() < dt * 0.6) this.puff(target);
    if (this.reloading !== undefined || this.wait[this.gun] > 0 || this.rest > 0 || dist > (g.cone?.range ?? g.range ?? 65)) return;
    if (this.off > 0.05 + 0.8 / dist) return;
    this.shoot(g);
    this.ammo[this.gun]--;
    this.wait[this.gun] = g.delay * (g.scope ? 1.8 : 1);
    if (g.auto && Math.random() < 0.06) this.rest = this.skill.rest * (0.5 + Math.random()); // bursts, not one endless stream
    else if (!g.auto) this.rest = this.skill.rest * 0.6 * Math.random();
  }
  shoot(g) {
    const from = this.eye(), aim = this.aim(), power = this.gadgets.boost(Math.hypot(this.body.vx, this.body.vz));
    let ends = [];
    if (g.shot) this.arsenal.launch(g, from, g.spread ? this.scatter(aim, g.spread) : aim, power);
    else if (g.chain) ends = this.arsenal.bolt(g, from, aim, power);
    else if (g.cone) ends = [along(from, aim, this.arsenal.breathe(g, from, aim, power))];
    else ends = this.bullets(g, from, aim, power);
    this.versus.show(this.id, 'fired', [this.gun, from, aim, ends]);
  }
  scatter(aim, spread) {
    const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * spread, side = { x: Math.cos(this.yaw), z: -Math.sin(this.yaw) };
    const d = { x: aim.x + side.x * Math.cos(a) * r, y: aim.y + Math.sin(a) * r, z: aim.z + side.z * Math.cos(a) * r }, l = Math.hypot(d.x, d.y, d.z);
    return { x: d.x / l, y: d.y / l, z: d.z / l };
  }
  bullets(g, from, aim, power) {
    const hits = new Map(), ends = [], range = g.range ?? 200;
    for (let i = 0; i < g.pellets; i++) {
      const dir = this.scatter(aim, g.spread), wall = raycast(this.map.solids, from, dir, range), hit = rayFighters(this.side.list, from, dir, wall?.t ?? range);
      ends.push(along(from, dir, hit?.t ?? wall?.t ?? range));
      if (!hit) continue;
      if (g.focus) { this.heat = this.heated === hit.target && this.versus.time - this.heatTime < 0.3 ? Math.min(1, this.heat + g.delay / g.focus.time) : 0; this.heated = hit.target; this.heatTime = this.versus.time; }
      const sum = hits.get(hit.target) ?? { damage: 0, shots: 0 };
      sum.damage += g.damage * power * (hit.crit ? g.crit ?? 1.5 : 1) * (g.focus ? 1 + (g.focus.most - 1) * this.heat : 1); sum.shots++;
      hits.set(hit.target, sum);
    }
    for (const [t, sum] of hits) {
      this.side.damage(t, sum.damage);
      this.side.push(t, aim.x * g.shove * sum.shots, 0, aim.z * g.shove * sum.shots);
      if (g.burn) this.gadgets.ignite(t, g.burn);
    }
    return ends;
  }
  punch(target, dist) {
    const aim = this.aim(), { fist, punch } = this.stats, b = this.body, far = Math.hypot(b.vx, b.vz);
    this.punchWait = 1.6;
    if (fist.dash && dist > 3) { // only where there is floor to land on
      if (!b.grounded || !this.legs.floorAlong(b, aim.x, aim.z, 9)) return;
      boostPlayer(b, { x: aim.x, y: 0, z: aim.z }, fist.dash.push * (far > 6 ? 0.6 : 1));
    }
    this.side.shove(target, { x: aim.x, y: 0.3, z: aim.z }, fist.shove);
    this.side.damage(target, fist.damage * punch.damage);
    this.versus.show(this.id, 'sound', [fist.hit, this.eye()]);
    this.versus.show(this.id, 'fired', [3, this.eye(), aim, fist.far ? [centreOf(target)] : []]);
  }
  /** Its air blaster, in your face. */
  puff(target) {
    this.pushWait = 6;
    this.side.shove(target, this.aim(), this.guns[2].air.force * 0.75);
    this.versus.show(this.id, 'fired', [2, this.eye(), this.aim(), []]);
  }
}
