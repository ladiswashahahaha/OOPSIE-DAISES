// Playing with friends: who is in the room, how they are doing, and starting and ending a run together.
// net.js carries the messages; lead.js and follow.js keep the fight the same for everyone.
import { createPlayer } from './player.js';
import { Room, tidyCode } from './net.js';
import { Lead } from './lead.js';
import { Follow } from './follow.js';
import { cleanStyle } from './cosmetics.js';
import { VersusLink } from './versuslink.js';

const REPORT = 1 / 30; // seconds between telling the host where you are
export const REVIVE = { reach: 3, time: 2.5, health: 40, bleed: 30, grace: 2, wakeWith: 0.5 }; // metres, seconds, health, seconds, seconds, share of your health when a wave ends
export const COLOURS = ['#e2323c', '#3f9bff', '#86dd36', '#b86aff', '#ffb52e', '#35d6c0', '#ff7ac2', '#f4efe4']; // everyone's own, by number
export const TOGETHER = 4; // the most players in waves mode. Versus takes a whole room
const STATES = ['up', 'down', 'out', 'garden', 'late']; // late: hasn't jumped in yet
const cleanName = (n) => String(n ?? '').replace(/[^\p{L}\p{N} _.!?-]/gu, '').trim().slice(0, 12) || 'Daisy';
const number = (n) => (Number.isFinite(n) ? n : 0);

/** A friend, as seen from here. */
export class Member {
  constructor(id, name) {
    Object.assign(this, { id, way: id, name: cleanName(name), body: createPlayer({ x: 0, y: -900, z: 0 }), state: 'late', now: null, since: 0, yaw: 0, pitch: 0, gun: 0, health: 100, maxHealth: 100, revive: 0, bleed: 0, ready: false, set: false, side: 0, hook: null, ride: null, levels: {}, loadout: null, style: cleanStyle(), footing: { x: 0, y: 0, z: 0 } });
  }
  get up() { return this.state === 'up' && !!this.now; }
  get alive() { return this.up; }
  take(s) {
    if (!s || typeof s !== 'object') return;
    const first = !this.now;
    this.now = Object.fromEntries(['x', 'y', 'z', 'vx', 'vy', 'vz', 'yaw', 'pitch', 'f', 'g', 'h', 'm', 'r', 'b', 'o', 'c'].map((k) => [k, number(s[k])]));
    this.now.s = STATES.includes(s.s) ? s.s : 'late';
    this.now.k = Array.isArray(s.k) ? s.k.slice(0, 3).map(number) : null;
    this.ride = Array.isArray(s.e) ? Array.from({ length: 6 }, (_, i) => number(s.e[i])) : null; // on a scooter: its pose, and how wild
    this.since = 0;
    const n = this.now, b = this.body;
    this.state = n.s; this.gun = Math.max(0, Math.min(2, n.g | 0)); this.health = n.h; this.maxHealth = n.m || 100; this.revive = n.r; this.bleed = n.b; this.ready = !!n.o; this.hook = n.k;
    Object.assign(b, { vx: n.vx, vy: n.vy, vz: n.vz, grounded: !!(n.f & 1), sliding: !!(n.f & 2), height: n.f & 4 ? 1.05 : 1.8 });
    if (first || Math.hypot(n.x - b.x, n.y - b.y, n.z - b.z) > 7) Object.assign(b, { x: n.x, y: n.y, z: n.z });
    if (b.grounded && this.up) Object.assign(this.footing, { x: n.x, y: n.y, z: n.z });
  }
  /** Slides on to where they must be by now. */
  glide(dt) {
    if (!this.now) return;
    this.since = Math.min(0.25, this.since + dt);
    const n = this.now, b = this.body, k = 1 - Math.exp(-18 * dt), t = this.since;
    b.x += (n.x + n.vx * t - b.x) * k; b.y += (n.y + (b.grounded ? 0 : n.vy * t) - b.y) * k; b.z += (n.z + n.vz * t - b.z) * k;
    this.yaw += Math.atan2(Math.sin(n.yaw - this.yaw), Math.cos(n.yaw - this.yaw)) * k; this.pitch += (n.pitch - this.pitch) * k;
  }
}

export class Coop {
  /**
   * game: { version, battle, versus, fights, gadgets, body(), footing(), status(), state(), start(message), over(wave, kills, won), matchOver(score), left(text), changed(), dressed(member), arms(kind) }
   * state(): how you are doing, as Member.take wants it. changed(): the list of players or the connection is different.
   */
  constructor(game) {
    this.game = game; this.members = new Map(); this.room = null; this.role = null; this.running = false; this.note = ''; this.plan = null; // the boss the host is choosing weapons for
    this.you = { id: 0, way: 0, side: 0, name: 'Daisy', get body() { return game.body(); }, get footing() { return game.footing(); }, get now() { return game.state(); }, get state() { return game.status(); }, get up() { return game.status() === 'up'; } };
  }
  clock() { return performance.now() / 1000; }
  get connected() { return !!this.role && (this.role === 'host' ? !!this.code : this.welcome); }
  find(id) { return id === this.you.id ? this.you : this.members.get(id); }
  get everyone() { return [this.you, ...this.members.values()].sort((a, b) => a.id - b.id); }

  // ---------- The room ----------
  open(role, name, code) {
    this.close();
    this.role = role; this.you.id = this.you.way = 0; this.you.name = cleanName(name); this.code = role === 'guest' ? tidyCode(code) : ''; this.welcome = false; this.note = role === 'host' ? 'Making a room…' : 'Knocking…';
    const room = this.room = new Room({
      open: (c) => { this.code = c; this.note = ''; this.game.changed(); },
      trying: () => { this.note = 'No luck yet. Trying another way…'; this.game.changed(); },
      join: (id) => { if (this.role === 'guest') room.send(0, { k: 'hi', v: this.game.version, name: this.you.name }); },
      message: (id, m) => { if (this.room === room) this.hear(id, m); },
      leave: (id) => { if (this.room !== room) return; if (this.role === 'guest') this.drop('The host left, so the room is closed.'); else this.lost(id); },
      fail: (text) => { if (this.room === room) this.drop(text); },
    });
    if (role === 'host') room.host(); else room.join(code);
    this.game.changed();
  }
  /** Leaves the room, if there is one. */
  close() {
    const { room } = this;
    this.room = null; this.role = null; this.code = ''; this.note = ''; this.welcome = false; this.plan = null; this.members.clear();
    this.end();
    if (!room) return;
    try { room.all({ k: 'bye' }); } catch { /* going anyway */ }
    setTimeout(() => room.close(), 150); // time for the goodbye
  }
  drop(text) { const ran = this.running; this.close(); this.note = text; this.game.left(text, ran); this.game.changed(); }
  lost(id) {
    const m = this.members.get(id);
    if (!m) return;
    this.members.delete(id);
    this.game.gone(m);
    if (this.running && this.link.versus) this.link.versus.lost(id);
    this.roster();
  }
  roster() { this.room?.all({ k: 'roster', list: this.everyone.map((m) => ({ id: m.id, name: m.name, side: m.side })) }); this.game.changed(); }
  /** Over to the other team, for versus mode. */
  switchSide() { if (this.role === 'guest') this.room.send(0, { k: 'side' }); else { this.you.side = 1 - this.you.side; if (this.role) this.roster(); else this.game.changed(); } }
  /** The team with the most room. */
  get smaller() { const on = (n) => this.everyone.filter((m) => m.side === n).length; return on(1) < on(0) ? 1 : 0; }

  hear(id, m) {
    if (m.k === 'bye') { if (this.role === 'guest') this.drop('The host left, so the room is closed.'); else { const link = this.room.links.get(id); if (link) this.room.lose(link); } return; }
    if (this.role === 'host') { this.hearGuest(id, m); return; }
    if (m.k === 'no') { this.drop(String(m.why).slice(0, 120)); return; }
    if (m.k === 'welcome') { this.you.id = this.you.way = m.id; this.welcome = true; this.note = ''; this.game.changed(); this.dress(); return; }
    if (m.k === 'roster' && Array.isArray(m.list)) {
      for (const { id: n, name, side } of m.list) { if (n !== this.you.id && !this.members.has(n)) this.members.set(n, new Member(n, name)); const who = this.find(n); if (who) who.side = side ? 1 : 0; }
      for (const old of [...this.members.values()]) if (!m.list.some((o) => o.id === old.id)) { this.members.delete(old.id); this.game.gone(old); }
      this.game.changed(); return;
    }
    if (m.k === 'look') { this.wear(m.id, m); return; }
    if (m.k === 'arms') { this.plan = typeof m.kind === 'string' ? m.kind : null; this.game.arms(this.plan); return; }
    if (m.k === 'begin') this.plan = null;
    if (m.k === 'begin' && m.versus) { this.end(); this.launch(new VersusLink(this.game.versus, this, true)); this.game.start(m); return; }
    if (m.k === 'begin') { this.end(); this.launch(new Follow(this.game.battle, this, this.game.fights)); this.link.arena = m.a; this.game.start(m); return; }
    if (m.k === 'over') { if (this.running) { this.end(); if (Array.isArray(m.score)) this.game.matchOver(m.score.map(number)); else this.game.over(number(m.wave), number(m.kills), m.won); } return; }
    if (this.running && ['news', 'snap', 'do'].includes(m.k)) this.link.receive(m);
  }
  hearGuest(id, m) {
    const member = this.members.get(id);
    if (m.k === 'hi') {
      if (member) return;
      if (m.v !== this.game.version) { this.room.send(id, { k: 'no', why: 'You two have different versions of the game. Both refresh the page and try again.' }); return; }
      if (this.running && !this.link.versus && this.members.size + 1 >= TOGETHER) { this.room.send(id, { k: 'no', why: 'They are busy surviving waves, and that takes four at most.' }); return; }
      const fresh = new Member(id, m.name);
      fresh.side = this.smaller;
      this.members.set(id, fresh);
      this.room.send(id, { k: 'welcome', id });
      this.roster(); this.dress();
      for (const o of this.members.values()) if (o.loadout) this.room.send(id, { k: 'look', id: o.id, levels: o.levels, loadout: o.loadout, style: o.style });
      if (this.plan) this.room.send(id, { k: 'arms', kind: this.plan });
      if (this.running) { this.link.flush(); this.room.send(id, this.beginning()); } // the others first hear what led up to this
      return;
    }
    if (!member) return;
    if (m.k === 'me') member.take(m.s);
    else if (m.k === 'set') { member.set = !!m.on; this.game.changed(); }
    else if (m.k === 'side') { member.side = 1 - member.side; this.roster(); }
    else if (m.k === 'look') { this.wear(id, m); this.room.all({ k: 'look', id, levels: m.levels, loadout: m.loadout, style: cleanStyle(m.style) }, false, id); }
    else if (this.running) this.link.receive(id, m);
  }
  /** Tells everyone which upgrades, guns, hats and so on you have on. */
  dress() {
    if (!this.connected) return;
    const { levels, loadout, style } = this.game.look();
    if (this.role === 'host') this.room.all({ k: 'look', id: 0, levels, loadout, style }); else this.room.send(0, { k: 'look', levels, loadout, style });
  }
  wear(id, { levels, loadout, style }) {
    const m = this.members.get(id);
    if (!m || !Array.isArray(loadout) || !levels || typeof levels !== 'object') return;
    m.levels = levels; m.loadout = loadout.map(String); m.style = cleanStyle(style);
    this.game.dressed(m);
  }

  /** The host is about to fight this boss, so everyone can choose their weapons. kind: null when it's off. */
  plans(kind) {
    this.plan = kind;
    for (const m of this.members.values()) m.set = false;
    if (this.role === 'host') this.room.all({ k: 'arms', kind });
  }
  /** Tells the host whether your weapons are chosen. */
  set(on) { if (this.role === 'guest') this.room.send(0, { k: 'set', on }); }

  // ---------- A run together ----------
  launch(link) { this.link = link; this.game.battle.link = link.versus ? null : link; this.running = true; for (const m of this.members.values()) { m.state = 'late'; m.now = null; } }
  /** A match of versus mode. */
  beginMatch() { this.end(); this.launch(new VersusLink(this.game.versus, this, false)); }
  finishMatch(score) { this.link.flush(); this.room.all({ k: 'over', score }); this.end(); this.game.matchOver(score); }
  /** The host starts a run of waves mode. */
  begin() { this.end(); this.plan = null; this.launch(new Lead(this.game.battle, this, this.game.gadgets)); }
  announce() { this.link.news = []; /* all of it is in here */ this.room.all({ ...this.beginning(), fresh: true }); this.dress(); }
  beginning() {
    if (this.link.versus) return { k: 'begin', versus: this.link.versus.pack() };
    const { battle } = this.game, { dream } = battle, map = battle.map.dream ? dream.home : battle.map;
    return { k: 'begin', a: this.link.arena, boss: map.boss ?? null, seed: map.seed, dream: dream.pack(), event: battle.events.pack(), wave: battle.wave, start: battle.startWave, grudge: battle.grudge, made: battle.made, duel: battle.duel, gone: (map.slabs ?? []).flatMap((s, i) => (s.gone ? [[i, s.forever]] : [])) };
  }
  end() { this.running = false; this.link = null; this.game.battle.link = null; this.fallen = 0; }

  /** Once per picture, also while a menu is open. */
  frame(dt) {
    if (!this.role) return;
    for (const m of this.members.values()) m.glide(dt);
    if (!this.running) return;
    this.link.frame(dt);
    if (!this.running) return;
    const now = this.clock();
    if (this.role === 'guest') {
      if (now - (this.told ?? 0) >= REPORT) { this.told = now; this.room.send(0, { k: 'me', s: this.you.now }, true); }
      return;
    }
    // Everyone is down: that's it. Unless it was only a dream.
    this.fallen = this.link.versus || this.link.hope || this.game.battle.won || this.game.battle.dream.saves ? 0 : this.fallen + dt;
    if (this.fallen > 1.8) this.finish();
  }
  /** The host ends the run for everyone. won: only after a boss fight from the Index. */
  finish(won = this.game.battle.duel ? false : undefined) {
    const { wave, kills } = this.game.battle;
    this.room.all({ k: 'over', wave, kills, won });
    this.end();
    this.game.over(wave, kills, won);
  }
}
