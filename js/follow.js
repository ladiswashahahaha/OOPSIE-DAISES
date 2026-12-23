// A friend's side of a fight: acts out what the host's lead.js tells, a tenth of a second behind so it can
// slide smoothly from one message to the next. What you shoot is decided here and reported to the host.
import { eatSlab } from './acidwell.js';
import { moves } from './nightmare.js';
import { blend, kindOf, plain, unpackEnemy, unpackShot, THROWN } from './wire.js';

const BEHIND = 0.1, MOST_BEHIND = 0.35; // seconds
const TRUST = 0.45;                      // how long your own hits count before the host's word is final
const ONE = { health: 1, damage: 1, speed: 1 };

export class Follow {
  /** coop: { you, members, room, clock(), find(id) }. fights: BOSSES from battle.js */
  constructor(battle, coop, fights) {
    Object.assign(this, { battle, coop, fights, guest: true, news: [], snaps: [], late: null, behind: BEHIND, at: 0, known: new Map(), gone: new Map(), arena: 0, shakes: 0 });
  }
  get me() { return this.coop.you.id; }
  get out() { return !this.coop.you.up; }
  get team() { return [this.coop.you, ...this.coop.members.values()].filter((m) => m.up); }
  send(m) { this.coop.room.send(0, m); }

  // ---------- What battle.js asks ----------
  tell(name, args) { this.send({ k: 'show', n: name, a: plain(args) }); }
  spent(s) { if (s.id) this.send({ k: '-', s: s.id }); }
  shove(e, dir, force) { this.send({ k: 'shove', id: e.id, d: plain3(dir), f: force }); }
  push(e, x, y, z) { this.send({ k: 'push', id: e.id, x: r3(x), y: r3(y), z: r3(z) }); }
  warp(e, at) { this.send({ k: 'warp', id: e.id, at: plain3(at) }); }
  punt(e, dir) { this.send({ k: 'punt', id: e.id, d: plain3(dir) }); }
  airBlast(from, aim) { this.send({ k: 'air', from: plain(from), aim: plain3(aim) }); }
  scorch(at) { this.send({ k: 'scorch', at: plain3(at) }); }
  poke() { this.send({ k: 'poke' }); }
  touch() { this.send({ k: 'touch' }); }
  /** You parried the boss's own blade. */
  blade() { this.send({ k: 'blade' }); }
  /** It sent your shot back at you. */
  bat() { this.send({ k: 'bat' }); }
  /** You shot at folded arms. */
  folded() { const now = this.coop.clock(); if (now < (this.foldWait ?? 0)) return; this.foldWait = now + 0.1; this.send({ k: 'folded' }); }
  afflict(e, what, n) { this.send({ k: what, id: e.id, n }); }
  /** Returns whether that finished it off, as far as you can tell. */
  damage(t, amount) {
    const { battle } = this;
    if (!t.body) { if (battle.boss) { battle.boss.flash = 0.1; this.send({ k: 'hurt', part: battle.boss.nameOf(t), n: amount }); } return false; }
    if (!t.alive) return false;
    this.send({ k: 'hurt', id: t.id, n: r3(amount) });
    if (battle.horde.guarded(t)) amount = Math.min(amount, Math.max(0, t.health - 1)); // a Healy won't let it die
    t.flash = 0.12; t.health -= amount;
    (t.owed ??= []).push([this.coop.clock() + TRUST + this.behind, amount]);
    if (t.health > 0) return false;
    t.alive = false; this.gone.set(t.id, this.coop.clock() + 1.2); // if the host never agrees, it comes back
    return true;
  }

  // ---------- What the host says ----------
  receive(m) {
    const now = this.coop.clock(), lag = now - m.t;
    if (!Number.isFinite(lag)) return;
    if (m.k === 'news') { this.news.push(...m.e); return; }
    if (m.a < this.arena || m.t <= (this.snaps.at(-1)?.t ?? -1)) return;
    this.late = this.late === null || lag < this.late ? lag : this.late + (lag - this.late) * 0.01; // the two clocks don't agree
    this.snaps.push(m);
    for (const [id, state] of m.p) if (id !== this.me) this.coop.members.get(id)?.take(state);
    this.battle.game.shake(m.q);
  }
  /** Once per picture. */
  frame(dt) {
    if (this.late === null || !this.battle.horde) return;
    const now = this.coop.clock() - this.late, last = this.snaps.at(-1);
    if (last && now - this.behind > last.t) this.behind = Math.min(MOST_BEHIND, this.behind + dt * 0.5); // running dry: hang back a little more
    else this.behind = Math.max(BEHIND, this.behind - dt * 0.004);
    this.at = Math.max(this.at, now - this.behind);
    while (this.news.length && this.news[0][0] <= this.at) this.hear(this.news.shift());
    while (this.snaps.length > 1 && (this.snaps[1].t <= this.at || this.snaps[0].a < this.arena)) this.snaps.shift();
    const [a, b] = this.snaps;
    if (a && a.a === this.arena && a.t <= this.at) this.show(a, b?.a === a.a ? b : null, b ? Math.max(0, Math.min(1, (this.at - a.t) / (b.t - a.t))) : 0);
  }
  hear([, name, args, from]) {
    const { battle, coop } = this;
    if (from && from === this.me) return;
    try {
      if (name === '+') battle.horde.shots.push(unpackShot(args, (id) => coop.find(id)));
      else if (name === '++') battle.boss?.[args[0]]?.push({ ...args[1] });
      else if (name === '-') this.drop(args[0]);
      else if (name === 'fell') { if (!this.gone.has(args[0])) battle.acts.fell(...args); else { battle.kills++; battle.game.defeated(args[1], args[4] === this.me, args[3], args[0]); } this.remove(args[0]); }
      else if (name === 'crumble') { battle.acts.crumble(...args); const slab = battle.map.slabs[args[0]]; eatSlab(slab, !!args[1]); if (battle.boss) battle.boss.puddles = battle.boss.puddles.filter((p) => p.slab !== slab); }
      else {
        if (moves(name, args)) { this.arena++; this.known.clear(); this.gone.clear(); }
        battle.by = from; battle.each(() => battle.acts[name]?.(...args));
      }
    } catch (error) { console.warn('Odd news from the host', name, args, error); } finally { battle.by = 0; }
  }
  drop(id) {
    const { horde, boss, effects } = this.battle;
    const s = horde.shots.find((o) => o.id === id);
    if (s) { horde.shots = horde.shots.filter((o) => o !== s); if (s.look === 'orb') { this.battle.each(() => { this.battle.api.sound('split', s); this.battle.api.splash(s); }); } }
    if (boss) for (const list of THROWN) if (boss[list]) boss[list] = boss[list].filter((o) => { if (o.id !== id) return true; if (o.to) effects.unwarn(o.to); return false; });
  }
  remove(id) { const e = this.known.get(id); if (e) e.alive = false; this.known.delete(id); }
  /** Puts everything where it was, k of the way from one message to the next. */
  show(a, b, k) {
    const { battle, known } = this, now = this.coop.clock(), rows = new Map(b?.e.map((r) => [r[0], r]));
    [battle.wave, battle.phase, , battle.kills] = a.w; battle.queue = { length: a.w[2] };
    const here = new Set();
    for (const row of a.e) {
      const id = row[0];
      here.add(id);
      if (this.gone.has(id)) { if (now < this.gone.get(id)) continue; this.gone.delete(id); }
      let e = known.get(id);
      if (!e) {
        if (b && !rows.has(id)) continue; // about to go: its end is in the news
        e = battle.horde.add(kindOf(row), { x: row[3], y: row[4], z: row[5] }, ONE, !!(row[2] & 1), !!(row[2] & 2));
        battle.horde.list.pop();
        Object.assign(e, { id, maxHealth: row[10] });
        known.set(id, e);
      }
      unpackEnemy(e, row, rows.get(id), k);
      if (e.owed?.length) e.owed = e.owed.filter(([until]) => until > now);
      e.health = row[10] - (e.owed ?? []).reduce((sum, [, n]) => sum + n, 0);
      if (e.health <= 0) e.health = 1; // only the host, or a hit of your own, ends it
      e.alive = true;
    }
    for (const id of [...known.keys()]) if (!here.has(id)) this.remove(id);
    for (const id of [...this.gone.keys()]) if (!here.has(id) && now > this.gone.get(id)) this.gone.delete(id);
    battle.horde.list = [...known.values()].filter((e) => e.alive);
    if (battle.dream.holds) return; // in the scene he is where your own computer puts him
    if (!a.b) { battle.boss = null; return; }
    if (!battle.boss) {
      battle.boss = new this.fights[a.b.kind].Fight(a.b.level, battle.map, battle.nav, battle.api, battle.game.player());
      battle.boss.swallow = () => {}; // it goes on inhaling for the others
    }
    const { kind, level, ...state } = b?.b ? blend(a.b, b.b, k) : a.b;
    battle.boss.unpack(state);
  }
  step(dt) { for (const e of this.battle.horde.list) e.flash = Math.max(0, e.flash - dt); }
}
const r3 = (n) => Math.round(n * 1000) / 1000;
const plain3 = (v) => ({ x: r3(v.x), y: r3(v.y), z: r3(v.z) });
