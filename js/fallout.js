// What a nuclear bomb does to a fight. The bomb itself is in arsenal.js, its cloud in nuke.js.

import { NUKE } from './arsenal.js';
import { weapon } from './guns.js';

const ASH = ['#fff1b0', '#ff7a1c', '#ff3a1a', '#3a2c40', '#1d1626'];

export class Fallout {
  constructor(battle) { this.battle = battle; this.clear(); }
  clear() { this.fires = []; } // the bombs that just went off
  /** Whoever was still on the way never gets here, and everyone else goes when the wave reaches them. */
  drop(at) {
    const { battle } = this, { link, queue } = battle;
    if (link?.guest) { link.scorch(at); return; } // only the host knows every enemy
    this.fires.push({ x: at.x, y: at.y, z: at.z, age: 0, by: link?.hand ?? link?.me, count: queue.length, boss: false });
    battle.kills += queue.length; if (this.yours(link?.hand ?? link?.me)) for (let i = 0; i < queue.length; i++) battle.game.nuked?.(0);
    battle.queue = [];
  }
  step(dt) {
    const { battle } = this, { horde } = battle;
    for (const f of this.fires) {
      f.age += dt;
      const far = f.age * NUKE.speed, over = far >= NUKE.reach, reached = (c) => over || Math.hypot(c.x - f.x, c.y - f.y, c.z - f.z) < far;
      for (const e of [...horde.list]) if (e.alive && reached(horde.centre(e))) { this.ash(e, f.by); f.count++; }
      const { heart } = battle;
      if (heart && !f.boss && reached(battle.centre(heart))) {
        f.boss = true;
        const { x, y, z } = battle.centre(heart);
        battle.share('bits', { x, y, z }, ASH, 60, 24, 4);
        battle.share('announce', 'DIRECT HIT!');
        this.credit(f.by, () => battle.game.struck(heart, battle.boss.maxHealth * weapon.nuke.nuke.boss, true, { x, y, z }, false, this.yours(f.by) ? 'nuke' : null));
      } else if (over && f.count && !f.boss) battle.share('announce', `${f.count} VAPORIZED`);
      if (over) f.done = true;
    }
    if (this.fires.some((f) => f.done)) this.fires = this.fires.filter((f) => !f.done);
  }
  ash(e, by) {
    this.battle.share('bits', this.battle.horde.centre(e), ASH, 18, 16, 2.2);
    if (this.yours(by)) this.battle.game.nuked?.(Math.max(0, e.health));
    this.credit(by, () => { e.health = 0; this.battle.kill(e); });
  }
  /** Is this player the one at this computer? */
  yours(by) { return by === this.battle.link?.me; }
  /** Counts what happens in here for whoever threw it. */
  credit(by, work) {
    const { link } = this.battle, hand = link?.hand;
    if (link) link.hand = by;
    try { work(); } finally { if (link) link.hand = hand; }
  }
}
