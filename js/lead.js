// The host's side of a fight with friends: its battle.js runs the enemies as always, and this tells the
// others what happens, a few times a second, and takes in what they hit.
import { plain, packEnemy, packShot, packThrown, THROWN } from './wire.js';
import { moves } from './nightmare.js';

const EVERY = 0.05; // seconds between messages
/** What the others may show on everybody's screen. */
export const SHOWS = new Set(['boom', 'sound', 'bits', 'fired', 'gear', 'bolt', 'field', 'streak']);
const number = (n, most) => (Number.isFinite(n) ? Math.max(-most, Math.min(most, n)) : 0);
const vector = (v, most) => ({ x: number(v?.x, most), y: number(v?.y, most), z: number(v?.z, most) });

export class Lead {
  /** coop: { you, members, room, clock() }. main: { chill, mark } from the host's own gadgets. */
  constructor(battle, coop, gadgets) {
    Object.assign(this, { battle, coop, gadgets, guest: false, me: 0, hand: null, news: [], shook: 0, sent: 0, shots: 0, arena: 0, patience: 0 });
  }
  // ---------- What battle.js asks ----------
  get everyone() { return [this.coop.you, ...this.coop.members.values()]; }
  get team() { return this.everyone.filter((m) => m.up); }
  get players() { return this.everyone.filter((m) => m.state !== 'late').length || 1; }
  /** Someone is still standing. Someone in the Garden will be back, so then there is still hope. */
  get hope() { return this.everyone.some((m) => m.state === 'up' || m.state === 'garden'); }
  get out() { return !this.coop.you.up; }
  /** The next wave waits for whoever is still in the Garden or watching the opening scene, though not for ever. */
  get waiting() {
    if (!this.everyone.some((m) => m.state === 'garden' || m.now?.c)) { this.patience = 0; return false; }
    if (!this.patience && this.everyone.some((m) => m.up)) this.patience = this.coop.clock() + 60;
    return !this.patience || this.coop.clock() < this.patience;
  }
  tell(name, args, from = 0) {
    if (moves(name, args)) this.arena++;
    this.news.push([Math.round(this.coop.clock() * 1000) / 1000, name, plain(args), from]);
  }
  shake(n) { this.shook = Math.max(this.shook, n); }
  /** A shot that is gone before its time: it hit someone, or was shot down, sent back or burst. */
  spent(s) { if (s.id) this.tell('-', [s.id]); }
  /** After every step: anything new in the air is news. */
  after() {
    const { horde, boss } = this.battle;
    for (const s of horde.shots) if (!s.id) { s.id = ++this.shots; this.news.push([this.coop.clock(), '+', packShot(s), 0]); }
    if (boss) for (const list of THROWN) for (const o of boss[list] ?? []) if (!o.id) { o.id = ++this.shots; this.news.push([this.coop.clock(), '++', [list, packThrown(o)], 0]); }
  }
  drop(id) {
    const { horde, boss, effects } = this.battle;
    horde.shots = horde.shots.filter((s) => s.id !== id);
    if (boss) for (const list of THROWN) if (boss[list]) boss[list] = boss[list].filter((s) => { if (s.id !== id) return true; if (s.to) effects.unwarn(s.to); return false; });
  }

  flush() { if (this.news.length) this.coop.room.all({ k: 'news', t: this.coop.clock(), e: this.news }); this.news = []; }
  frame() {
    const now = this.coop.clock();
    if (now - this.sent < EVERY) return;
    this.sent = now;
    this.flush();
    const { battle } = this, { boss } = battle;
    if (!battle.on) return;
    this.coop.room.all({
      k: 'snap', t: Math.round(now * 1000) / 1000, a: this.arena, q: plain(this.shook), w: [battle.wave, battle.phase, battle.queue.length, battle.kills],
      e: battle.horde.list.filter((e) => e.alive).map(packEnemy),
      b: boss ? { kind: battle.map.boss, level: boss.level, ...deep(boss.pack()) } : null,
      p: this.everyone.map((m) => [m.id, m.now]),
    }, true);
    this.shook = 0;
  }

  // ---------- What the others did ----------
  receive(from, m) {
    const { battle } = this, e = m.id ? battle.horde?.list.find((o) => o.id === m.id && o.alive) : null;
    if (!battle.on || !battle.horde) return;
    this.hand = from;
    try {
      if (m.k === 'hurt' && e) battle.damage(e, Math.max(0, number(m.n, 5000)));
      else if (m.k === 'hurt' && m.part !== undefined && battle.boss) { const p = battle.boss.part(String(m.part)); if (p) battle.damage(p, Math.max(0, number(m.n, 50000))); }
      else if (m.k === 'shove' && e) battle.shove(e, vector(m.d, 1.5), number(m.f, 100));
      else if (m.k === 'push' && e) battle.push(e, number(m.x, 60), number(m.y, 60), number(m.z, 60));
      else if (m.k === 'warp' && e) battle.warp(e, vector(m.at, 1e4));
      else if (m.k === 'punt' && e) battle.punted(e, vector(m.d, 1));
      else if (m.k === 'chill' && e) this.gadgets.chill(e, number(m.n, 10));
      else if (m.k === 'mark' && e) this.gadgets.mark(e, number(m.n, 1));
      else if (m.k === 'scorch') battle.scorch(vector(m.at, 1e4));
      else if (m.k === 'air') battle.airBlast(vector(m.from, 1e4), vector(m.aim, 1));
      else if (m.k === 'blade') battle.boss?.stoppedByFriend?.();
      else if (m.k === 'bat') { const { body } = this.coop.members.get(from) ?? {}; if (body) battle.boss?.bat?.(body); }
      else if (m.k === 'folded' && battle.boss?.guarding) battle.boss.owes++;
      else if (m.k === 'event') battle.events.from(from, { w: String(m.w), i: number(m.i, 1e4), n: number(m.n, 5000) });
      else if (m.k === 'poke') battle.poke();
      else if (m.k === 'touch') battle.dream.touchedBy(vector(this.coop.members.get(from)?.now, 1e4));
      else if (m.k === '-') { this.drop(m.s); this.tell('-', [m.s], from); }
      else if (m.k === 'show' && SHOWS.has(m.n) && Array.isArray(m.a)) { const a = m.n === 'boom' ? m.a.slice(0, 2) : m.a; // only the host's explosions hurt
        battle.by = from; battle.each(() => battle.acts[m.n](...a)); this.tell(m.n, a, from);  }
    } catch (error) { console.warn('Odd message from a friend', m, error); } finally { this.hand = null; battle.by = 0; }
  }
}
/** plain(), for a boss: its lists of numbers get shorter but nothing is left out. */
function deep(v) {
  if (typeof v === 'number') return Math.round(v * 100) / 100;
  if (Array.isArray(v)) return v.map(deep);
  return v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, o]) => [k, deep(o)])) : v;
}
