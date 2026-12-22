// Versus with friends: what the computers tell each other. The host's passes everything on.
// What a match does with it is in versus.js.
import { plain } from './wire.js';

const EVERY = 0.05; // seconds between two messages about where everyone is
/** What anybody may show on everybody's screen. */
const SHOWS = new Set(['sound', 'bits', 'fired', 'gear', 'streak']);
/** What a fighter can do to another besides hurting and shoving, and the most each number may be. */
const DOES = { push: [60, 60, 60], warp: [1e4, 1e4, 1e4], chill: [10], mark: [1] };
const HURT = 1e4; // versus.js decides how much of it counts
const number = (n, most) => (Number.isFinite(n) ? Math.max(-most, Math.min(most, n)) : 0);
/** Only what makes sense. It comes from someone else's computer. */
export function tidy(what, args) {
  if (!Array.isArray(args)) return null;
  if (what === 'shove') return [{ x: number(args[0]?.x, 1.5), y: number(args[0]?.y, 1.5), z: number(args[0]?.z, 1.5) }, Math.max(0, number(args[1], 60))];
  if (what === 'hurt') return [Math.max(0, number(args[0], HURT))];
  if (!Object.hasOwn(DOES, what)) return null;
  const list = DOES[what].map((most, i) => number(args[i], most));
  return what === 'push' || what === 'warp' ? list : list.map((n) => Math.max(0, n));
}

export class VersusLink {
  /** coop: { you, members, room, clock() } */
  constructor(versus, coop, guest) { Object.assign(this, { versus, coop, guest, news: [], sent: 0, seen: -1 }); versus.link = this; }
  /** Something for everyone to see. from: whose doing it is, if not the host's own. */
  tell(name, args, from = this.coop.you.id) {
    if (this.guest) this.post({ k: 'show', n: name, a: plain(args) }); else this.news.push([name, name === 'vs' ? args : plain(args), from]);
  }
  /** A guest's word to the host. */
  post(m) { this.coop.room.send(0, m); }
  /** The host's word to one guest. */
  pass(id, m) { this.coop.room.send(id, m); }
  flush() { if (this.news.length) this.coop.room.all({ k: 'news', e: this.news }); this.news = []; }
  frame(dt) {
    const { versus, coop } = this;
    for (const f of versus.players.values()) if (this.guest && !coop.members.has(f.id) && f !== versus.you) f.glide(dt); // the bots
    if (this.guest) return;
    const now = coop.clock();
    if (now - this.sent < EVERY) return;
    this.sent = now;
    this.flush();
    coop.room.all({ k: 'snap', t: now, p: [...[coop.you, ...coop.members.values()].map((m) => [m.id, m.now]), ...versus.bots.filter((b) => versus.players.has(b.id)).map((b) => [b.id, b.report()])] }, true);
  }
  /** On the host from is who sent it; on a guest there is only the message. */
  receive(from, m) {
    const { versus, coop } = this;
    try {
      if (this.guest) { this.hear(from); return; }
      if (m.k === 'do') { const args = tidy(m.w, m.a); if (args) versus.send(from, m.to, m.w, args); }
      else if (m.k === 'dead' && m.n === versus.round && versus.phase === 'fight' && versus.players.has(from)) versus.share('fell', from, versus.players.has(m.by) ? m.by : null);
      else if (m.k === 'back' && m.n === versus.round) versus.back.add(from);
      else if (m.k === 'show' && SHOWS.has(m.n) && Array.isArray(m.a) && coop.members.has(from)) { versus.game.show(from, m.n, m.a); this.tell(m.n, m.a, from); }
    } catch (error) { console.warn('Odd message from a friend', m, error); }
  }
  hear(m) {
    const { versus, coop } = this, me = coop.you.id;
    if (m.k === 'do') { const args = tidy(m.w, m.a); if (args) versus.suffer(m.by, m.w, args); return; }
    if (m.k === 'snap') {
      if (!(m.t > this.seen)) return;
      this.seen = m.t;
      for (const [id, state] of m.p) if (id !== me) (coop.members.get(id) ?? versus.players.get(id))?.take?.(state);
      return;
    }
    for (const [name, args, from] of m.e ?? []) {
      try {
        if (name === 'vs') versus.happen(args[0], args.slice(1)); else if (from !== me && SHOWS.has(name)) versus.game.show(from, name, args);
      } catch (error) { console.warn('Odd news from the host', name, args, error); }
    }
  }
}
