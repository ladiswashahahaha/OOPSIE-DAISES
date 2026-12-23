// The hard bosses: what the Toelicker, its soul and the Reaper have in common. They only turn up from HARD_FROM in waves.js on, when
// you have upgrades and special guns, so they are built to survive those. No graphics in here.
import { Boss } from './boss.js';

/**
 * A fight in three parts. However much damage you do at once, it never skips one: at each of these shares of its health
 * it stops losing any until it has shown you what comes next.
 */
const PARTS = [0.66, 0.33];
const DAZED = { time: 2.3, more: 1.7 }; // after you punch its blow away: how long it is open, and how much more it takes

export class Ordeal extends Boss {
  constructor(level, map, nav, api, health) { super(level, map, nav, api, health); this.parts = PARTS; this.stage = 0; this.quick = 1; this.spared = 0; }
  get tempo() { return super.tempo * this.quick; }
  /** Its health can't go below this yet. */
  get least() { return this.stage < this.parts.length ? this.maxHealth * this.parts[this.stage] : 0; }
  /** Time for the next part? Call it between two moves. Returns whether it began. */
  turns(state) {
    if (this.stage >= this.parts.length || this.health > this.least + 1) return false;
    this.stage++; this.enraged = this.stage === this.parts.length;
    this.enter(state);
    return true;
  }
  think(dt, player, footing) { super.think(dt, player, footing); this.spared = Math.max(0, this.spared - dt); }

  /** Returns true when this finished it off. */
  damage(amount) {
    if (!this.alive) return false;
    if (this.state === 'dazed') amount *= DAZED.more;
    this.health = Math.max(this.least, this.health - amount); this.flash = 0.1;
    if (this.health > 0) return false;
    this.dies();
    return true;
  }

  // ---------- Punching its blow away ----------
  /** The blow you can punch right now, or null: { x, y, z, reach }. */
  get blow() { return null; }
  /** Your fist meets it. Returns where, or null. */
  parried(eye, aim) {
    const b = this.spared > 0 ? null : this.blow;
    if (!b) return null;
    const dx = b.x - eye.x, dy = b.y - eye.y, dz = b.z - eye.z, d = Math.hypot(dx, dy, dz) || 1;
    if (d > b.reach || (d > 1.5 && (dx * aim.x + dy * aim.y + dz * aim.z) / d < 0.2)) return null;
    this.spared = 0.6;
    this.dazes();
    this.api.clash(this);
    return { x: eye.x + dx * 0.4, y: eye.y + dy * 0.4, z: eye.z + dz * 0.4 };
  }
  dazes() { this.enter('dazed'); this.api.sound('screech', this); this.api.shake(0.7); }
  /** A friend says they did. That took a moment to get here, so it may have moved on a little. */
  stoppedByFriend() { if (this.alive && !['intro', 'dazed', ...this.turning].includes(this.state)) this.dazes(); }
  /** Its states in which it changes, and shouldn't be disturbed. */
  get turning() { return []; }
  dazedFor() { return this.clock < DAZED.time * this.tempo; }
}
