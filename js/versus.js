// Versus mode: two teams, last team standing takes the round. Everyone visits The Garden after every few rounds.
// A match has no end of its own: upgrades keep stacking until somebody ends it from the menu.
// main.js owns the player and passes in `game`. With friends the host's computer keeps the score and thinks for the
// bots; every computer decides what its own player's shots hit, and what that does to its own player.
// The bots are in bots.js, the messages in versuslink.js. No graphics in here.
import { raycast, raySphere } from './world.js';
import { Bot, NAMES } from './bots.js';
import { Member } from './coop.js';
import { PVP, strength, mostFor } from './pvp.js';

export const TEAMS = [{ name: 'Roses', colour: '#ff4458', petal: '#ff5a68' }, { name: 'Violets', colour: '#5f7dff', petal: '#7f98ff' }];
export const SIZES = [1, 2, 3, 4]; // players in a team
export const RULES = {
  garden: 2,                // rounds between two visits to The Garden
  set: 7,                   // so many rounds won count as a win for the Wardrobe, and so many in a row as a perfect one
  behind: 4,                // bots on a team this many points behind grow twice per visit
  countdown: 3, after: 3.2, // seconds before a round, and after it
  wilt: 40, wiltRate: 1,    // after this many seconds everybody loses this much of every 100 health a second, so a round always ends
  seek: 30,                 // from then on you see where the others are
  gather: 25, visit: 90,    // the longest a match waits for friends who still have to click, or are still in The Garden
  fall: 99,                 // what falling off the map costs
};
const REMEMBER = 6;         // seconds after a hit that a fall still counts for whoever hit you
const BODY = 0.46, HEAD = 0.34;
export const FIRST_BOT = 10; // people have the numbers below this

export const centreOf = (f) => ({ x: f.body.x, y: f.body.y + f.body.height * 0.6, z: f.body.z });
/** Who of these a ray hits first: { t, target, crit } or null. */
export function rayFighters(list, o, d, far) {
  let best = null;
  for (const f of list) {
    const b = f.body, neck = b.height - 0.36;
    const box = raycast([{ x0: b.x - BODY, x1: b.x + BODY, y0: b.y, y1: b.y + neck, z0: b.z - BODY, z1: b.z + BODY, ramp: null }], o, d, far);
    const head = raySphere(o, d, { x: b.x, y: b.y + b.height - 0.2, z: b.z }, HEAD), t = Math.min(box?.t ?? Infinity, head ?? Infinity);
    if (t < (best?.t ?? far)) best = { t, target: f, crit: t === head };
  }
  return best;
}

/** The two islands the teams start on: a pair that lies across the middle. n picks which. */
export function startsOf(map, n = 0) {
  const pairs = [];
  map.spawns.forEach((a, i) => {
    let j = -1, near = Infinity;
    map.spawns.forEach((b, k) => { const d = Math.hypot(a.x + b.x, a.z + b.z); if (k !== i && d < near) { near = d; j = k; } });
    if (i < j) pairs.push([a, map.spawns[j]]);
  });
  return pairs[n % pairs.length];
}
/** Where number n of a team starts: beside each other, never over an edge. */
export function placeOf(map, start, n) {
  const side = (n % 2 ? -1 : 1) * Math.ceil(n / 2) * 2.2, x = start.x + Math.cos(start.yaw) * side, z = start.z - Math.sin(start.yaw) * side;
  const down = raycast(map.solids, { x, y: start.y + 2.5, z }, { x: 0, y: -1, z: 0 }, 3.2);
  return down && !down.solid.hazard && down.solid.kind !== 'rock' ? { x, y: start.y + 2.5 - down.t, z, yaw: start.yaw } : { ...start };
}

/** What the guns and gadgets of one fighter can hit: the other team. Offers what battle.js does for enemies. */
export class Side {
  constructor(versus, id) { Object.assign(this, { versus, id }); }
  get list() { return this.versus.rivalsOf(this.id); }
  hit(o, d, far) { return rayFighters(this.list, o, d, far); }
  centre(t) { return centreOf(t); }
  /** What is left of it between players. t: whoever it hits. */
  strength(damage, t) { return Math.min(mostFor(t), strength(damage)); }
  /** Nobody is out until their own computer says so, so this never knows. The news comes as 'fell'. */
  damage(t, amount) { this.versus.send(this.id, t.id, 'hurt', [this.strength(amount, t)]); return false; }
  shove(t, dir, force) { this.versus.send(this.id, t.id, 'shove', [{ x: dir.x, y: dir.y, z: dir.z }, force * PVP.shove]); }
  push(t, x, y, z) { this.versus.send(this.id, t.id, 'push', [x, y, z]); }
  warp(t, { x, y, z }) { this.versus.send(this.id, t.id, 'warp', [x, y, z]); }
  /** what: 'chill' or 'mark'. Some gadgets touch you all the time, so not every touch is a message. */
  afflict(t, what, n) {
    const now = this.versus.time, key = what + t.id, told = this.told ??= {};
    if (now < (told[key] ?? -1)) return;
    told[key] = now + 0.25;
    this.versus.send(this.id, t.id, what, [n]);
  }
}
/** Who on this computer the thrown things of others work on: hostile ones on you and your bots, friendly ones on the bots against you. */
class Caught extends Side {
  constructor(versus, hostile) { super(versus, null); this.hostile = hostile; }
  get list() { const { versus, hostile } = this; return versus.phase !== 'fight' ? [] : versus.standing.filter((f) => (f === versus.you || f instanceof Bot) && (f.team === versus.you.team) === hostile); }
  damage() { return false; } shove() {} push() {} afflict() {}
}

export class Versus {
  /**
   * game: { you(): { id, name, body, state }, people(): everyone here, member(id), look(), enter(seed), spawn(at), sitOut(), garden(played), finish(score),
   *   suffer(what, args, by), scored(wins, streak), full(): your max health, fell(victim, by), show(by, name, args), title, announce, sound, dressed(member), teamed() }
   */
  constructor(game) {
    this.game = game; this.link = null; this.on = false;
    this.you = { get id() { return game.you().id; }, team: 0, weight: 1, get body() { return game.you().body; }, get state() { return game.you().state; }, get up() { return this.state === 'up'; }, get alive() { return this.up; }, get name() { return game.you().name; }, get maxHealth() { return game.full() ?? 100; } };
    this.side = new Side(this, 0); this.hostile = new Caught(this, true); this.friendly = new Caught(this, false);
    this.clear();
  }
  clear() {
    this.players = new Map(); this.bots = []; this.dead = new Set(); this.score = [0, 0]; this.round = 0; this.phase = null; this.clock = 0; this.time = 0;
    this.home = null; this.wilting = false; this.kills = 0; this.wins = 0; this.streak = 0; this.hitBy = null; this.feed = []; this.away = []; this.back = new Set(); this.roster = []; this.seed = null; this.last = null;
  }
  stop() { this.on = false; this.link = null; this.clear(); }

  // ---------- Who is who ----------
  get leads() { return !this.link?.guest; }
  /** Everyone but you, for drawing them. */
  get others() { return new Map([...this.players].filter(([, f]) => f !== this.you)); }
  get standing() { return [...this.players.values()].filter((f) => f.up && !this.dead.has(f.id)); }
  rivalsOf(id) {
    if (this.phase !== 'fight') return [];
    const team = this.players.get(id)?.team;
    return this.standing.filter((f) => f.team !== team);
  }
  isRival(id) { const f = this.players.get(id); return !!f && f.team !== this.you.team; }
  /** Nobody can do a thing yet. */
  get frozen() { return this.on && !['fight', 'after'].includes(this.phase); }
  get playing() { return this.players.has(this.you.id); }
  /** How many of a team are still in it, and how many started. */
  count(team) { const all = [...this.players.values()].filter((f) => f.team === team); return [all.filter((f) => !this.dead.has(f.id)).length, all.length]; }

  // ---------- The match, on the computer that leads ----------
  /** size: players in a team. skill: how good the bots are, see bots.js. */
  start({ size = 1, skill = 'normal', seed }) {
    this.clear();
    Object.assign(this, { on: true, size, skill, seed, phase: 'gather', lap: Math.floor(Math.random() * 4) });
    if (!this.link) this.nextRound();
  }
  /** How often everyone has been to The Garden. */
  get visits() { return Math.floor(this.round / RULES.garden); }
  /** How much health the wilting takes from someone every second. The same share for everyone, or big health would drag a round on. */
  wiltOf(maxHealth) { return RULES.wiltRate * Math.max(1, maxHealth / 100); }
  people() { return this.game.people().filter((m) => m.state !== 'late'); }
  /** Something everyone sees happen. */
  share(name, ...args) { this.link?.tell('vs', [name, ...args]); this.happen(name, args); }
  happen(name, args) { if (Object.hasOwn(HAPPENS, name)) HAPPENS[name].call(this, ...args); }

  /** Puts bots in every empty spot. They keep what they have grown. */
  fill(people) {
    const teams = [0, 1].map((team) => people.filter((p) => p.side === team)), size = Math.max(this.size, ...teams.map((t) => t.length)), playing = [];
    for (const team of [0, 1]) {
      const mine = this.bots.filter((b) => b.team === team);
      for (let i = mine.length; i < size - teams[team].length; i++) {
        const taken = this.bots.map((b) => b.name), free = NAMES.filter((n) => !taken.includes(n));
        const bot = new Bot(FIRST_BOT + this.bots.length, free[Math.floor(Math.random() * free.length)], team, this);
        for (let n = 0; n < this.visits; n++) bot.grow();
        this.bots.push(bot); mine.push(bot);
      }
      playing.push(...mine.slice(0, size - teams[team].length));
    }
    return playing;
  }
  nextRound() {
    const people = this.people(), bots = this.fill(people);
    if (this.round && this.round % RULES.garden === 0) this.seed = this.game.newSeed();
    this.share('round', {
      n: this.round + 1, seed: this.seed, lap: this.lap + Math.floor(this.round / 2), score: this.score,
      roster: [...people.map((p) => ({ id: p.id, name: p.name, team: p.side })), ...bots.map((b) => ({ id: b.id, name: b.name, team: b.team, levels: b.build.levels, loadout: b.build.loadout, style: b.style }))],
    });
  }
  step(dt) {
    if (!this.on) return;
    this.time += dt; this.clock += dt;
    this.feed = this.feed.filter((f) => f.until > this.time);
    for (const k of ['cold', 'markTime']) this.you[k] = Math.max(0, (this.you[k] ?? 0) - dt);
    if (!this.leads) return;
    if (this.phase === 'fight') for (const b of this.players.values()) if (b instanceof Bot && !this.dead.has(b.id)) b.step(dt);
    if (this.phase === 'gather' && (this.clock > RULES.gather || !this.game.people().some((m) => m.state === 'late'))) this.nextRound();
    else if (this.phase === 'intro' && this.clock >= RULES.countdown) this.share('go');
    else if (this.phase === 'fight') {
      const left = [0, 1].map((team) => this.count(team)[0]);
      if (!left[0] || !left[1]) {
        const winner = left[0] ? 0 : left[1] ? 1 : null, score = this.score.map((s, team) => s + (team === winner ? 1 : 0));
        this.share('won', winner, score);
      } else if (!this.wilting && this.clock > RULES.wilt) this.share('wilt');
    } else if (this.phase === 'after' && this.clock > RULES.after) {
      if (this.round % RULES.garden === 0) this.share('garden'); else this.nextRound();
    } else if (this.phase === 'garden' && this.clock > 1) {
      const waiting = this.away.some((id) => !this.back.has(id) && (id === this.you.id || this.game.member(id)));
      if (!waiting || (this.link && this.clock > RULES.visit)) this.nextRound();
    }
  }
  /** Somebody has had enough. Only for the computer that leads. */
  finish() { if (this.on && this.leads) this.game.finish(this.score); }
  /** Someone left in the middle of it. */
  lost(id) { if (this.on && this.leads && this.players.has(id) && !this.dead.has(id) && this.phase === 'fight') this.share('fell', id, null); }

  // ---------- You ----------
  /** Your health ran out, or you fell with too little of it. */
  youFell() {
    const by = this.hitBy && this.time - this.hitBy.time < REMEMBER ? this.hitBy.by : null;
    if (this.leads) this.share('fell', this.you.id, by); else this.link.post({ k: 'dead', n: this.round, by });
  }
  /** You are done in The Garden. */
  youAreBack() { if (this.leads) this.back.add(this.you.id); else this.link.post({ k: 'back', n: this.round }); }

  // ---------- What fighters do to each other ----------
  /** by and to: numbers. what: 'hurt', 'shove', 'push', 'chill' or 'mark'. Ends up on the computer that decides about `to`. */
  send(by, to, what, args) {
    if (!this.leads) { this.link.post({ k: 'do', to, w: what, a: args }); return; }
    const from = this.players.get(by), f = this.players.get(to);
    if (this.phase !== 'fight' || !from || !f || from.team === f.team || this.dead.has(to)) return;
    if (f instanceof Bot) f.suffer(by, what, args); else if (f === this.you) this.suffer(by, what, args); else this.link.pass(to, { k: 'do', by, w: what, a: args });
  }
  suffer(by, what, args) {
    if (this.phase !== 'fight' || !this.you.up) return;
    this.hitBy = { by, time: this.time };
    if (what === 'chill') this.you.cold = args[0];
    else if (what === 'mark') { this.you.marked = args[0]; this.you.markTime = 5; } else this.game.suffer(what, what === 'hurt' ? [Math.min(mostFor(this.you), args[0] * (1 + (this.you.markTime > 0 ? this.you.marked : 0)))] : args, this.players.get(by));
  }
  /** Something to see or hear that a bot does. */
  show(by, name, args) { this.game.show(by, name, args); this.link?.tell(name, args, by); }

  // ---------- For someone who joins ----------
  pack() { return { last: this.last, phase: this.phase, clock: this.clock, dead: [...this.dead], seed: this.seed, score: this.score, wilting: this.wilting }; }
  join({ last, phase, clock, dead, seed, score, wilting }) {
    this.clear(); this.on = true; this.seed = seed;
    if (last) this.line(last);
    Object.assign(this, { phase, clock, score, wilting, dead: new Set(dead) });
  }
  /** Everyone takes their places. */
  line({ n, seed, score, roster }) {
    this.round = n; this.score = score; this.seed = seed; this.roster = roster;
    this.side.id = this.you.id;
    this.players = new Map();
    for (const r of roster) {
      let f;
      if (r.id === this.you.id) f = this.you;
      else if (r.id < FIRST_BOT) f = this.game.member(r.id);
      else if (this.leads) f = this.bots.find((b) => b.id === r.id);
      else { f = this.known?.get(r.id) ?? new Member(r.id, r.name); (this.known ??= new Map()).set(r.id, f); f.name = r.name; f.levels = r.levels; f.loadout = r.loadout; f.style = r.style; }
      if (!f) continue;
      f.team = r.team;
      this.players.set(r.id, f);
    }
  }
}

/** What happens to everyone at once. Runs on every computer, with `this` the match. */
const HAPPENS = {
  round(info) {
    this.last = info;
    this.line(info);
    this.phase = 'intro'; this.clock = 0; this.dead.clear(); this.wilting = false; this.hitBy = null; this.you.cold = this.you.markTime = 0;
    const map = this.game.enter(info.seed), pair = startsOf(map, info.lap), places = [0, 0];
    this.home = null;
    for (const r of info.roster) {
      const at = placeOf(map, pair[(r.team + info.n) % 2], places[r.team]++), f = this.players.get(r.id);
      if (f === this.you) this.home = at; else if (f instanceof Bot) f.spawn(at, map);
    }
    this.game.teamed(); // before anyone is drawn
    for (const f of this.players.values()) if (f.id >= FIRST_BOT) this.game.dressed(f);
    if (this.home) this.game.spawn(this.home); else this.game.sitOut();
    this.game.title(`ROUND ${info.n}`, this.home ? `You're with the ${TEAMS[this.you.team].name}` : "You're in from the next round");
    this.game.sound('arrive');
  },
  go() { this.phase = 'fight'; this.clock = 0; this.game.announce('FIGHT!'); this.game.sound('wave'); },
  fell(id, by) {
    const f = this.players.get(id), killer = this.players.get(by);
    if (!f || this.dead.has(id)) return;
    this.dead.add(id);
    if (f instanceof Bot || (!this.leads && id >= FIRST_BOT)) f.state = 'out';
    this.feed = [...this.feed, { by: killer?.name ?? null, team: killer?.team, who: f.name, whose: f.team, until: this.time + 6 }].slice(-4);
    if (by === this.you.id && f !== this.you) this.kills++;
    if (killer instanceof Bot && killer !== f) killer.gadgets.killed(null);
    this.game.fell(f, killer);
  },
  wilt() { this.wilting = true; this.game.announce('WILTING!'); this.game.sound('wave'); },
  won(team, score) {
    this.phase = 'after'; this.clock = 0; this.score = score; this.wilting = false;
    const points = `${score[0]} : ${score[1]}`;
    this.game.title(team === null ? 'NOBODY LEFT' : `${TEAMS[team].name.toUpperCase()} WIN`, team === null ? 'Nobody gets the point' : this.round % RULES.garden === 0 ? `${points}. Off to The Garden` : points);
    this.game.sound('clear');
    if (!this.playing) return;
    if (team !== this.you.team) { this.streak = 0; return; }
    this.wins++; this.streak++;
    this.game.scored?.(this.wins, this.streak);
  },
  garden() {
    this.phase = 'garden'; this.clock = 0; this.back = new Set(); this.away = [...this.players.keys()].filter((id) => id < FIRST_BOT);
    if (this.leads) for (const b of this.bots) for (let n = this.score[1 - b.team] - this.score[b.team] >= RULES.behind ? 2 : 1; n; n--) b.grow();
    if (this.playing) this.game.garden(this.round); else this.youAreBack();
  },
};
