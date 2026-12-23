// The five enemies that change how you have to play: one makes you jump, one drags you in, one makes you take
// cover, one has to die first and one makes you look behind you. This is the thinking only; enemies.js holds
// their numbers (KINDS) and specialmodels.js their looks.
import { launchVelocity } from './world.js';

export const STOMP = { wind: 0.55, near: 4, far: 19, lift: 5, speed: 12, reach: 15, high: 0.75 }; // high: jump over it by this much
export const HOOK = { wind: 0.75, far: 30, damage: 0.35, reel: 1.3 };
export const SNIPE = { wind: 1.75, lock: 0.4, far: 70 }; // lock: the last moment, when it no longer follows you
export const MEND = { reach: 15, snap: 19, share: 0.1, near: 4 };
export const BONES = { down: 2.6, pile: 0.3, back: 0.6 }; // seconds in a pile, and how much health it has in there and after
export const SNEAK = { wind: 0.5, strike: 5, flee: 2.6 };

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const level = (e, reach) => { const c = Math.cos(e.extra); return { x: Math.sin(e.facing) * c * reach, y: Math.sin(e.extra) * reach, z: Math.cos(e.facing) * c * reach }; };
/** Which way Snipey's laser points. */
export const laser = (e) => level(e, 1);

/** Mixed into Horde, so `this` is the horde. e.extra is one number the other computers get to know as well. */
export const specials = {
  /** Jumps on you from far off. The landing sends a shockwave along the ground: be in the air when it comes. */
  stompy(e, dt, player, dist, rise) {
    const b = e.body;
    if (e.act === 'stomp') { // back on the ground
      e.act = 'chase'; e.wait = 1.7 + Math.random();
      b.vx = b.vz = 0;
      this.api.ring?.({ x: b.x, y: b.y, z: b.z }, e.damage, e.lava);
      this.api.sound('quake', b);
      return;
    }
    if (e.act === 'crouch') {
      this.facePlayer(e, player, dt);
      if (e.clock < STOMP.wind) return;
      const to = this.landing(b, player);
      if (!to) { e.act = 'chase'; e.wait = 0.5; return; }
      const v = launchVelocity(b, to, STOMP.lift);
      Object.assign(b, { vx: v.x, vy: v.y, vz: v.z, grounded: false, jumped: true });
      e.leap = { x: v.x, z: v.z, time: 4 };
      e.act = 'stomp'; e.clock = 0;
      this.api.sound('zoom', b);
      return;
    }
    if (e.wait <= 0 && e.sees && dist > STOMP.near && dist < STOMP.far && Math.abs(rise) < 7 && this.landing(b, player)) { e.act = 'crouch'; e.clock = 0; this.api.sound('gulp', b); return; }
    if (e.sees && dist < STOMP.near + 1) this.strafe(e, dt, player, dist, 8, 14);
    else this.go(e, this.chase(e, player, dist, rise), dt);
  },
  /** Solid ground near where the player is heading, with open sky on the way there. */
  landing(b, player) {
    const n = this.nav.locate(player.x + player.vx * 0.45, player.y, player.z + player.vz * 0.45, 3);
    if (!n || Math.abs(n.y - b.y) > 8) return null;
    const top = { x: (b.x + n.x) / 2, y: Math.max(b.y, n.y) + STOMP.lift + 0.5, z: (b.z + n.z) / 2 };
    const clear = (p) => this.canSee({ x: top.x, y: top.y, z: top.z }, { x: p.x, y: p.y, z: p.z });
    return clear(b) && clear(n) ? n : null;
  },

  /** Throws a hook. If it catches you, you go to it, and then it hits you. */
  yoinky(e, dt, player, dist, rise) {
    if (e.act === 'bash') { this.shieldy(e, dt, player, dist, rise); return; }
    if (e.act === 'aim') {
      this.facePlayer(e, player, dt);
      if (e.clock < HOOK.wind) return;
      const from = this.eye(e), t = dist / 30;
      from.x += Math.sin(e.facing) * 0.7; from.z += Math.cos(e.facing) * 0.7;
      const dx = player.x + player.vx * t * 0.8 - from.x, dy = player.y + 0.9 - from.y, dz = player.z + player.vz * t * 0.8 - from.z, len = Math.hypot(dx, dy, dz) || 1;
      this.fire(e, 'hook', from, { x: dx / len, y: dy / len, z: dz / len }, HOOK.damage);
      this.api.sound('hook', e.body);
      Object.assign(e, { act: 'burst', clock: 0 });
      return;
    }
    if (e.act === 'burst') { // reels in
      this.facePlayer(e, player, dt);
      if (dist < 4 && Math.abs(rise) < 2.2) Object.assign(e, { act: 'bash', clock: 0.1, bitten: false });
      else if (e.clock > HOOK.reel) { e.act = 'chase'; e.wait = 1.8 + Math.random(); }
      return;
    }
    if (dist < 3.2 && Math.abs(rise) < 2.2) { if (e.wait <= 0) Object.assign(e, { act: 'bash', clock: 0, bitten: false }); else this.facePlayer(e, player, dt); return; }
    if (e.sees && dist < HOOK.far && e.wait <= 0) { e.act = 'aim'; e.clock = 0; this.api.sound('lock', e.body); return; }
    if (e.sees && dist < 16) this.strafe(e, dt, player, dist, 7, 13);
    else this.go(e, this.chase(e, player, dist, rise), dt);
  },

  /** Points a laser at you, holds still for a blink, and fires. Lose it behind a wall and it has to start over. */
  snipey(e, dt, player, dist, rise) {
    if (e.act === 'aim') {
      const from = this.eye(e), locked = e.clock > SNIPE.wind - SNIPE.lock;
      if (!locked) {
        e.unseen = e.sees ? 0 : (e.unseen ?? 0) + dt;
        if (e.unseen > 0.45) { e.act = 'chase'; e.wait = 0.8; return; }
        this.facePlayer(e, player, dt);
        const pitch = Math.atan2(player.y + 1.2 - from.y, dist || 1);
        e.extra += Math.max(-2.4 * dt, Math.min(2.4 * dt, pitch - e.extra));
      } else if (!e.locked) { e.locked = true; this.api.sound('aimed', e.body); }
      if (e.clock < SNIPE.wind) return;
      const d = laser(e);
      this.fire(e, 'slug', { x: from.x + d.x * 0.9, y: from.y + d.y * 0.9, z: from.z + d.z * 0.9 }, d);
      this.api.sound('slug', e.body);
      Object.assign(e, { act: 'burst', clock: 0 });
      return;
    }
    if (e.act === 'burst') { if (e.clock > 0.6) { e.act = 'chase'; e.wait = 1.6 + Math.random() * 1.2; } return; }
    if (e.sees && dist < SNIPE.far) {
      if (e.wait <= 0) { Object.assign(e, { act: 'aim', clock: 0, locked: false, unseen: 0, extra: 0 }); this.api.sound('lock', e.body); return; }
      this.strafe(e, dt, player, dist, 24, 48);
    } else this.go(e, this.chase(e, player, dist, rise), dt);
  },

  /** Keeps one of the others alive: as long as its beam holds, that one heals and can't be killed. */
  healy(e, dt, player, dist, rise) {
    const c = this.centre(e);
    let friend = this.list.find((o) => o.id === e.extra);
    if (!friend || !this.mends(e, friend, MEND.snap)) friend = null;
    e.pickWait = (e.pickWait ?? 0) - dt;
    if (e.pickWait <= 0) {
      e.pickWait = 0.5;
      const taken = new Set(this.list.filter((o) => o !== e && o.kind === 'healy').map((o) => o.extra));
      const hurt = (o) => o.health / o.maxHealth + flat(o.body, e.body) * 0.01 - (o === friend ? 0.15 : 0);
      const near = this.list.filter((o) => !taken.has(o.id) && this.mends(e, o, MEND.reach)).sort((a, b) => hurt(a) - hurt(b));
      const next = near[0] ?? friend;
      if (next && next !== friend) this.api.sound('mend', c);
      friend = next ?? null;
    }
    e.extra = friend?.id ?? 0;
    if (friend) {
      e.act = 'mend';
      friend.health = Math.min(friend.maxHealth, friend.health + friend.maxHealth * MEND.share * dt);
    } else e.act = 'chase';
    if (e.sees && dist < 16) { this.strafe(e, dt, player, dist, 18, 26); return; } // it would rather not meet you
    const to = friend ?? this.list.filter((o) => o.kind !== 'healy' && o.alive).sort((a, b) => flat(a.body, e.body) - flat(b.body, e.body))[0];
    if (friend && flat(friend.body, e.body) < 9) { this.face(e, Math.atan2(friend.body.x - e.body.x, friend.body.z - e.body.z), dt); return; }
    if (to && this.nav.canWalk(e.body, to.body)) this.go(e, { x: to.body.x - e.body.x, z: to.body.z - e.body.z }, dt);
    else this.go(e, this.chase(e, player, dist, rise), dt);
  },
  /** Can this Healy reach that one with its beam? */
  mends(e, o, reach) {
    if (!o.alive || o === e || o.kind === 'healy' || o.appear > 0 || o.act === 'fuse') return false;
    const a = this.centre(e), b = this.centre(o);
    return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < reach && this.canSee(a, { x: b.x, y: b.y - 1.2, z: b.z });
  },
  /** Is somebody keeping this one alive? */
  guarded(e) { return !e.look && this.list.some((o) => o.kind === 'healy' && o.alive && o.act === 'mend' && o.extra === e.id); },

  /** Almost invisible until it strikes, and gone again after. It hisses when it is about to. */
  sneaky(e, dt, player, dist, rise) {
    if (e.act === 'flee') {
      if (e.clock > SNEAK.flee) { e.act = 'chase'; e.wait = 0.4; return; }
      this.strafe(e, dt, player, dist, 60, 70);
      return;
    }
    if (e.act === 'crouch') { if (this.spring(e, dt, player, dist, rise, SNEAK.wind)) e.wait = 0; return; }
    if (e.struck) { e.struck = false; e.act = 'flee'; e.clock = 0; return; } // it jumped: hit or miss, off it goes
    if (dist < SNEAK.strike && Math.abs(rise) < 3 && e.wait <= 0 && e.sees && this.nav.ground(player.x, player.z, player.y) > e.body.y - 3) {
      e.act = 'crouch'; e.clock = 0; e.struck = true;
      this.api.sound('hiss', e.body);
      return;
    }
    const way = this.chase(e, player, dist, rise), len = Math.hypot(way.x, way.z) || 1;
    e.weave = e.id % 2 ? 1 : -1;
    const bend = e.sees && dist > 7 && dist < 26 && !way.slow ? 1.1 * e.weave : 0; // comes round the side
    const dx = way.x / len - (way.z / len) * bend, dz = way.z / len + (way.x / len) * bend, dl = Math.hypot(dx, dz) || 1;
    this.go(e, bend && this.floorAhead(e.body, dx / dl, dz / dl, 2.4) ? { x: dx, z: dz } : way, dt);
  },

  // ---------- Shockwaves ----------
  /** Every computer moves the rings itself, and checks its own player. */
  stepRings(dt, player) {
    for (const w of this.rings) {
      w.r += STOMP.speed * dt;
      const high = player.y - w.y;
      if (!w.hit && Math.abs(flat(w, player) - w.r) < 0.6 && high < STOMP.high && high > -1.2) { w.hit = true; this.api.hurt(w.damage, w, { burn: w.burn, shove: 9, who: 'stompy', how: 'wave' }); }
    }
    if (this.rings.some((w) => w.r > STOMP.reach)) this.rings = this.rings.filter((w) => w.r <= STOMP.reach);
  },

  /** Runs at you and swipes. The first time you kill it, it only falls apart: hit the pile before it finds all its pieces. */
  bony(e, dt, player, dist, rise) {
    if (e.act === 'heap') {
      if (e.clock < BONES.down) return;
      e.act = 'chase'; e.wait = 0.4; e.health = Math.max(e.health, e.maxHealth * BONES.back);
      this.api.sound('snap', e.body);
      return;
    }
    if (e.act === 'crouch') { if (this.spring(e, dt, player, dist, rise, 0.34)) e.wait = 1.1 + Math.random() * 0.6; return; }
    if (dist < 6 && Math.abs(rise) < 3 && e.wait <= 0 && e.sees) { e.act = 'crouch'; e.clock = 0; return; }
    this.go(e, this.chase(e, player, dist, rise), dt);
  },
  /** Does this hit only knock it to pieces? */
  collapses(e) {
    if (e.kind !== 'bony' || e.fell) return false;
    Object.assign(e, { fell: true, act: 'heap', clock: 0, leap: null, health: e.maxHealth * BONES.pile });
    return true;
  },
};
