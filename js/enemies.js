// The regular enemies: what they are and how they think. The four that fill the air with bullets
// think in gunners.js, and the five that make you play differently in specials.js. No graphics in here; see enemymodels.js for their looks.
// Everything they do to the player goes through `api`:
//   hurt(amount, from, { burn, shove })   explosion(at, radius, enemy)   sound(name, at)
// With friends, one computer does the thinking (lead) and every computer checks what hits its own player
// (harm, stepShots), so you only get hurt by what you saw.
import { raycast, raySphere, launchVelocity } from './world.js';
import { createPlayer, stepPlayer, pushPlayer } from './player.js';
import { gunners, SHOTS } from './gunners.js';
import { specials } from './specials.js';
import { dread } from './dread.js';

// weight: how hard it is to shove. head: a hit here counts 1.5x. half/tall: body size. flies: never touches the ground.
export const KINDS = {
  zoomy: { name: 'Zoomy McZoomface', health: 34, speed: 12.5, weight: 0.8, damage: 10, half: 0.42, tall: 1.0, head: { y: 0.95, r: 0.42 } },
  shooty: { name: 'Shooty McShootface', health: 60, speed: 7, weight: 1, damage: 8, half: 0.45, tall: 1.5, head: { y: 1.65, r: 0.42 } },
  shieldy: { name: 'Shieldy McShieldface', health: 150, speed: 4.6, weight: 2.2, damage: 26, half: 0.65, tall: 2, head: { y: 2.15, r: 0.4 } },
  explody: { name: 'Explody McExplodyface', health: 42, speed: 8.6, weight: 1, damage: 48, half: 0.6, tall: 1.5, head: null },
  floaty: { name: 'Floaty McFloatface', health: 48, speed: 9, weight: 0.7, damage: 7, half: 0.6, tall: 1.4, head: { y: 0.8, r: 0.38 }, flies: true },
  spinny: { name: 'Spinny McSpinface', health: 80, speed: 6.2, weight: 1.3, damage: 6, half: 0.6, tall: 1.5, head: { y: 1.65, r: 0.36 } },
  splitty: { name: 'Splitty McSplitface', health: 120, speed: 4.8, weight: 1.8, damage: 8, half: 0.7, tall: 1.9, head: null },
  seeky: { name: 'Seeky McSeekface', health: 65, speed: 6.6, weight: 1.1, damage: 10, half: 0.5, tall: 1.5, head: { y: 1.5, r: 0.38 } },
  stompy: { name: 'Stompy McStompface', health: 130, speed: 5.2, weight: 2, damage: 18, half: 0.7, tall: 1.7, head: { y: 1.95, r: 0.4 } },
  yoinky: { name: 'Yoinky McYoinkface', health: 125, speed: 5.4, weight: 2, damage: 22, half: 0.6, tall: 1.8, head: { y: 2, r: 0.38 } },
  snipey: { name: 'Snipey McSnipeface', health: 55, speed: 6.4, weight: 1, damage: 32, half: 0.45, tall: 1.9, head: { y: 2.1, r: 0.4 } },
  healy: { name: 'Healy McHealface', health: 70, speed: 7.8, weight: 0.9, damage: 0, half: 0.5, tall: 1.5, head: { y: 1.7, r: 0.38 } },
  sneaky: { name: 'Sneaky McSneakface', health: 45, speed: 10, weight: 0.8, damage: 22, half: 0.45, tall: 1.4, head: { y: 1.5, r: 0.38 } },
  bony: { name: 'Bony McBoneface', health: 46, speed: 9.5, weight: 0.7, damage: 14, half: 0.42, tall: 1.5, head: { y: 1.62, r: 0.36 } }, // only the Reaper brings these
};
const BIG = { size: 1.45, health: 2.6, damage: 1.25, speed: 0.92, weight: 2 }; // now and then a wave brings a big one
const NEVER_BIG = new Set(['healy', 'sneaky', 'bony']);
const LAVA = { health: 1.5, damage: 1.25, speed: 1.15 }; // the Demolisher's own versions
const TURN = { zoomy: 14, shooty: 9, shieldy: 1.7, explody: 9, floaty: 6, spinny: 7, splitty: 4, seeky: 8, stompy: 6, yoinky: 6, snipey: 5, healy: 9, sneaky: 12, bony: 9 }; // radians per second
const FUSE = 0.7, BLAST = 5.5;

const RANGED = new Set(['shooty', 'spinny', 'splitty', 'seeky', 'snipey']); // happy to stand still while they can see you

const still = { forward: 0, right: 0, jump: false, slide: false, yaw: 0 };
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const turnTo = (from, to, most) => {
  const gap = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + Math.max(-most, Math.min(most, gap));
};

let made = 0; // every enemy has its own number, so computers can agree on which one they mean

export class Horde {
  constructor(map, nav, api) {
    this.map = map; this.nav = nav; this.api = api;
    this.list = []; this.shots = []; this.rings = [];
    this.embers = []; // where a burning one fell, about to burst
    this.aimWait = 0;
    this.dread = 0; // how scared they are of who is coming: see dread.js
    this.follows = false; // true when another computer does the thinking
  }
  /** scale: { health, damage, speed, haste } from waveSpec. haste: how much shorter it waits between attacks. */
  add(kind, at, scale, lava = false, big = false) {
    const k = KINDS[kind], more = lava ? LAVA : { health: 1, damage: 1, speed: 1 }, grown = big && !NEVER_BIG.has(kind) ? BIG : { size: 1, health: 1, damage: 1, speed: 1, weight: 1 };
    const e = {
      id: ++made, kind, lava, body: { ...createPlayer(at), passesPads: false }, weight: k.weight * grown.weight, alive: true, size: grown.size, haste: scale.haste ?? 1, zip: scale.zip ?? 1, bursts: lava && !!scale.burning, might: scale.damage, extra: 0,
      health: k.health * scale.health * more.health * grown.health, damage: k.damage * scale.damage * more.damage * grown.damage, speed: k.speed * scale.speed * more.speed * grown.speed,
      facing: Math.random() * 6.28, appear: 0.5, flash: 0, phase: Math.random() * 6,
      act: 'chase', clock: 0, wait: 0.6 + Math.random(), weave: 1, weaveWait: 0,
      sees: false, lookWait: Math.random() * 0.2, leap: null, stuck: 0, stuckAt: { x: at.x, y: at.y, z: at.z }, shotsLeft: 0,
    };
    e.maxHealth = e.health;
    this.list.push(e);
    return e;
  }
  /** Sends one flying in an arc, as when the Demolisher spits it out. */
  fling(e, to, lift) {
    const v = launchVelocity(e.body, to, lift);
    Object.assign(e.body, { vx: v.x, vy: v.y, vz: v.z, grounded: false, jumped: true });
    e.leap = { x: v.x, z: v.z, time: 6 };
    e.appear = 0;
  }
  eye(e) { return { x: e.body.x, y: e.body.y + KINDS[e.kind].tall * 0.9 * (e.size ?? 1), z: e.body.z }; }
  centre(e) { return { x: e.body.x, y: e.body.y + KINDS[e.kind].tall * 0.6 * (e.size ?? 1), z: e.body.z }; }

  step(dt, player, floor) {
    this.lead(dt, [{ body: player, way: 0 }], floor);
    this.harm(player);
    this.stepShots(dt, player);
    this.bury();
  }
  bury() { if (this.list.some((e) => !e.alive)) this.list = this.list.filter((e) => e.alive); }
  /** Who an enemy is after: whoever is closest, but it doesn't change its mind all the time. */
  preyOf(e, dt, team) {
    if (team.length === 1) return (e.prey = team[0]);
    e.preyWait = (e.preyWait ?? 0) - dt;
    if (e.preyWait > 0 && team.includes(e.prey)) return e.prey;
    e.preyWait = 1 + Math.random();
    const far = (m) => Math.hypot(m.body.x - e.body.x, (m.body.y - e.body.y) * 2, m.body.z - e.body.z) * (m === e.prey ? 0.7 : 1);
    return (e.prey = team.reduce((a, b) => (far(b) < far(a) ? b : a)));
  }
  /** Everything the enemies decide and do. team: the players they can go after, as { body, way }, where way is their number in nav.js. */
  lead(dt, team, floor) {
    this.stepEmbers(dt);
    this.aimWait -= dt;
    if (this.aimWait <= 0) {
      this.aimWait = 0.2;
      for (const { body: p, way } of team) this.nav.aimAt(this.nav.locate(p.x, p.y, p.z, 5), way);
    }
    for (const e of this.list) {
      if (!e.alive) continue;
      e.flash = Math.max(0, e.flash - dt);
      if (e.appear > 0) { e.appear -= dt; continue; }
      const b = e.body, player = this.preyOf(e, dt, team).body;
      if (KINDS[e.kind].flies) {
        this.fly(e, dt, player, floor);
        if (b.y < floor) this.api.lost(e);
        continue;
      }
      this.think(e, dt, player);
      if (!e.alive) continue;
      if (e.leap) { // a leap keeps its aim, so bumping a ledge on the way up doesn't spoil it
        const { to } = e.leap;
        if (to && (to.x - b.x) * e.leap.x + (to.z - b.z) * e.leap.z <= 0) { e.leap.x = 0; e.leap.z = 0; } // far enough: fall straight down
        b.vx = e.leap.x; b.vz = e.leap.z; e.leap.time -= dt;
      }
      stepPlayer(b, e.leap ? still : e.input, dt, this.map);
      if (e.leap && (b.grounded || e.leap.time <= 0 || b.events.includes('pad'))) e.leap = null;
      b.events.length = 0;
      if (b.y < floor || (b.grounded && b.support?.hazard)) this.api.lost(e);
    }
    this.spread(dt);
  }
  /** What touches this player: a bite, a stab, a bash, or a Stompy on your head. */
  harm(player) {
    for (const e of this.list) {
      if (!e.alive || e.appear > 0) continue;
      if (e.act === 'pounce' || e.act === 'stomp') this.bite(e, player);
      else if (e.act !== 'bash') e.got = false;
      else if (e.clock >= 0.5 && !e.got) {
        e.got = true;
        const dx = player.x - e.body.x, dz = player.z - e.body.z, dist = Math.hypot(dx, dz);
        const ahead = (dx * Math.sin(e.facing) + dz * Math.cos(e.facing)) / (dist || 1);
        if (dist < 3.6 * (e.size ?? 1) && Math.abs(player.y - e.body.y) < 2.2 && ahead > 0.5) this.api.hurt(e.damage, e.body, { burn: e.lava, shove: 15, who: e.kind, how: 'bash' });
      }
    }
  }

  // ---------- Getting around ----------
  /** Is there floor a little way off in this direction? */
  floorAhead(b, dx, dz, far = 1.6) { return this.nav.ground(b.x + dx * far, b.z + dz * far, b.y) > b.y - Math.max(1.6, far * 0.9); }
  /** Floor all the way to that distance? */
  floorAlong(b, dx, dz, far) {
    for (let d = 1.5; d < far; d += 1.5) if (!this.floorAhead(b, dx, dz, d)) return false;
    return this.floorAhead(b, dx, dz, far);
  }
  steer(e, dx, dz, speed = e.speed) {
    const len = Math.hypot(dx, dz);
    e.input = len < 1e-3 ? still : { forward: 1, right: 0, jump: false, slide: false, yaw: Math.atan2(-dx, -dz), speed };
  }
  /** One step along the way to the player. Returns the direction, or null when there is no way. */
  follow(e) {
    const { nav } = this, b = e.body;
    const here = nav.locate(b.x, b.y, b.z);
    const next = nav.ways?.[e.prey?.way ?? 0]?.next ?? nav.next;
    let link = here && next[here.id];
    if (!link) return null;
    if (link.kind === 'walk') { // cut the corner if that is clear, and line up first if even the next step isn't
      const after = next[link.to.id];
      let to = link.to;
      if (after?.kind === 'walk' && nav.canWalk(b, after.to)) to = after.to;
      else if (!nav.canWalk(b, to) && flat(b, link.from) > 0.25) to = link.from;
      return { x: to.x - b.x, z: to.z - b.z, slow: to === link.from };
    }
    if (link.kind === 'drop' && b.y - link.to.y < 2.5) return { x: link.to.x * 2 - link.from.x - b.x, z: link.to.z * 2 - link.from.z - b.z, slow: true }; // well past the edge
    if (link.kind === 'pad') return { x: link.at.x - b.x, z: link.at.z - b.z };
    const dx = link.from.x - b.x, dz = link.from.z - b.z;
    if (Math.hypot(dx, dz) > 0.35) return { x: dx, z: dz, slow: true };
    const v = launchVelocity(b, link.to, 1.2), deep = b.y - link.to.y > 2.5;
    if (deep) { // off a high ledge: get clear of the edge first, then drop
      const far = flat(b, link.to) || 1;
      v.x = ((link.to.x - b.x) / far) * 6; v.z = ((link.to.z - b.z) / far) * 6; v.y = 4;
    }
    Object.assign(b, { vx: v.x, vy: v.y, vz: v.z, grounded: false, jumped: true });
    // A drop starts right beside the edge, so aim a little past the landing place to clear it.
    const past = link.kind === 'drop' ? 0.5 : 0;
    e.leap = { x: v.x, z: v.z, time: 2.5, to: deep ? { x: link.to.x + (link.to.x - link.from.x) * past, z: link.to.z + (link.to.z - link.from.z) * past } : null };
    return { x: 0, z: 0 };
  }

  look(e, dt, player) {
    e.lookWait -= dt;
    if (e.lookWait <= 0) { e.lookWait = 0.2; e.sees = this.canSee(this.eye(e), player); }
    e.wait -= dt * (e.haste ?? 1); e.clock += dt;
  }
  think(e, dt, player) {
    const b = e.body, dist = flat(b, player), rise = player.y - b.y;
    this.look(e, dt, player);
    e.input = still;
    if (!b.grounded || e.leap) return;
    if (e.act === 'pounce') {
      e.act = 'chase';
      if (e.careful) { b.vx *= 0.1; b.vz *= 0.1; } // dig in instead of sliding off the edge
    }
    if (this.scared(e, dt, player)) return;
    this[e.kind](e, dt, player, dist, rise);
    this.unstick(e, dt, dist);
  }
  /** Heads for the player: straight at them when it can, otherwise along the map. */
  chase(e, player, dist, rise) {
    const b = e.body;
    if (e.sees && dist < 9 && Math.abs(rise) < 1.2) {
      const dx = (player.x - b.x) / (dist || 1), dz = (player.z - b.z) / (dist || 1);
      if (this.nav.canWalk(b, player)) return { x: dx, z: dz };
    }
    return this.follow(e) ?? { x: 0, z: 0 };
  }
  go(e, way, dt) {
    this.steer(e, way.x, way.z, way.slow ? Math.min(e.speed, 4) : e.speed);
    if (way.x || way.z) this.face(e, Math.atan2(way.x, way.z), dt);
  }
  face(e, angle, dt) { e.facing = turnTo(e.facing, angle, TURN[e.kind] * dt); }
  facePlayer(e, player, dt) { this.face(e, Math.atan2(player.x - e.body.x, player.z - e.body.z), dt); }
  /** Anything that gets nowhere for a while is quietly moved, so a wave can always end. */
  unstick(e, dt, dist) {
    if (flat(e.body, e.stuckAt) > 1.5 || dist < 4 || (RANGED.has(e.kind) && e.sees)) { e.stuck = 0; e.stuckAt = { x: e.body.x, z: e.body.z }; return; }
    e.stuck += dt;
    if (e.stuck > 5) { e.stuck = 0; this.api.relocate(e); }
  }

  // ---------- The first four ----------
  zoomy(e, dt, player, dist, rise) {
    const b = e.body;
    e.weaveWait -= dt;
    if (e.weaveWait <= 0) { e.weaveWait = 0.18 + Math.random() * 0.4; e.weave = (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.8); }
    if (e.act === 'crouch') { if (this.spring(e, dt, player, dist, rise, 0.24)) e.wait = 0.9 + Math.random() * 0.5; return; }
    if (dist < 7 && Math.abs(rise) < 3 && e.wait <= 0 && e.sees && this.nav.ground(player.x, player.z, player.y) > b.y - 3) { e.act = 'crouch'; e.clock = 0; return; }
    const way = this.chase(e, player, dist, rise), len = Math.hypot(way.x, way.z) || 1;
    let dx = way.x / len, dz = way.z / len;
    const pace = Math.hypot(b.vx, b.vz);
    if (pace > 6 && !this.floorAlong(b, b.vx / pace, b.vz / pace, Math.max(2.4, pace * 0.28))) { this.steer(e, -b.vx, -b.vz, 1); return; } // brake at edges
    if (!way.slow) { // zigzag, but never off an edge
      const wx = dx - dz * e.weave, wz = dz + dx * e.weave, wl = Math.hypot(wx, wz) || 1;
      if (this.floorAhead(b, wx / wl, wz / wl, 2.2)) {
        dx = wx / wl; dz = wz / wl;
        if (Math.random() < dt * 1.1 && pace > 4 && this.floorAlong(b, b.vx / pace, b.vz / pace, pace * 0.75 + 4)) b.jumpBuffer = 0.1; // it can't steer in the air
      }
    }
    this.go(e, { x: dx, z: dz, slow: way.slow }, dt);
  }
  /** A blink of warning, then it jumps at you. Returns whether it has jumped. */
  spring(e, dt, player, dist, rise, warning) {
    const b = e.body;
    this.facePlayer(e, player, dt);
    if (e.clock < warning) { this.steer(e, -b.vx, -b.vz, 0.5); return false; } // skids to a stop
    const lead = 0.25, dx = player.x + player.vx * lead - b.x, dz = player.z + player.vz * lead - b.z, len = Math.hypot(dx, dz) || 1;
    const safe = this.floorAlong(b, dx / len, dz / len, 12);
    e.careful = !safe;
    const pace = safe ? Math.min(19, len / 0.4) : Math.min(12, dist / 0.55); // near an edge it lands on you, not past you
    pushPlayer(b, (dx / len) * pace - b.vx, 5.5 + Math.max(0, Math.min(4, rise * 2)), (dz / len) * pace - b.vz);
    e.act = 'pounce';
    this.api.sound('zoom', b);
    return true;
  }
  bite(e, player) {
    if (e.got || !this.touching(e.body, player, 1.15 * (e.size ?? 1))) return;
    e.got = true;
    this.api.hurt(e.damage, e.body, { burn: e.lava, who: e.kind, how: e.act === 'stomp' ? 'landing' : 'bite' });
    this.api.sound('bite', e.body);
    e.body.vx *= -0.5; e.body.vz *= -0.5;
  }
  touching(b, player, reach) { return flat(b, player) < reach && player.y < b.y + 1.6 && player.y + player.height > b.y - 0.2; }

  shooty(e, dt, player, dist, rise) {
    const b = e.body;
    if (e.act === 'aim' || e.act === 'burst') {
      this.facePlayer(e, player, dt);
      if (e.act === 'aim' && e.clock > 0.55) { e.act = 'burst'; e.shotsLeft = 4; e.clock = 1; }
      if (e.act === 'burst' && e.clock > 0.11) {
        e.clock = 0; this.shoot(e, player);
        if (--e.shotsLeft <= 0) { e.act = 'chase'; e.wait = 1.5 + Math.random(); }
      }
      return;
    }
    if (e.sees && dist < 38) {
      if (e.wait <= 0) { e.act = 'aim'; e.clock = 0; this.api.sound('charge', b); return; }
      this.strafe(e, dt, player, dist, 13, 26);
      return;
    }
    this.go(e, this.chase(e, player, dist, rise), dt);
  }
  /** Circles the player, between `near` and `far` metres away, without losing sight of them or falling off. */
  strafe(e, dt, player, dist, near, far) {
    const b = e.body;
    e.weaveWait -= dt;
    if (e.weaveWait <= 0) { e.weaveWait = 0.8 + Math.random(); e.weave = Math.random() < 0.5 ? -1 : 1; }
    const dx = (player.x - b.x) / (dist || 1), dz = (player.z - b.z) / (dist || 1);
    const away = dist < near ? -1.4 : dist > far ? 0.8 : 0;
    const mx = dx * away - dz * e.weave, mz = dz * away + dx * e.weave, ml = Math.hypot(mx, mz) || 1;
    if (e.lookWait === 0.2) { // just looked: would going that way lose sight of the player? Then hold this spot
      const eye = this.eye(e);
      eye.x += (mx / ml) * 1.8; eye.z += (mz / ml) * 1.8;
      e.hold = !this.canSee(eye, player);
      if (e.hold) e.weave = -e.weave; // try the other side at the next look
    }
    if (!this.floorAhead(b, mx / ml, mz / ml, 1.8)) e.weaveWait = 0;
    else if (!e.hold) this.steer(e, mx, mz);
    this.facePlayer(e, player, dt);
  }
  /** Fires at where the player will be, so running in a straight line gets you hit. */
  shoot(e, player) {
    const from = this.eye(e);
    from.x += Math.sin(e.facing) * 0.6; from.z += Math.cos(e.facing) * 0.6;
    const chest = { x: player.x, y: player.y + 0.9, z: player.z };
    let t = 0;
    for (let i = 0; i < 3; i++) t = Math.min(1.6, Math.hypot(chest.x + player.vx * t - from.x, chest.y - from.y, chest.z + player.vz * t - from.z) / (SHOTS.dart.speed * (e.zip ?? 1)));
    const rise = player.grounded ? 0 : Math.max(-6, Math.min(6, player.vy * t * 0.5));
    const miss = () => (Math.random() - 0.5) * 0.05;
    const dx = chest.x + player.vx * t - from.x, dy = chest.y + rise - from.y, dz = chest.z + player.vz * t - from.z, len = Math.hypot(dx, dy, dz) || 1;
    this.fire(e, 'dart', from, { x: dx / len + miss(), y: dy / len + miss(), z: dz / len + miss() });
    this.api.sound('spit', from);
  }

  shieldy(e, dt, player, dist, rise) {
    const near = dist < 3 && Math.abs(rise) < 2.2;
    if (e.act === 'bash') { // rears back, then shoves the shield forward
      if (e.clock < 0.5) this.facePlayer(e, player, dt * 0.6);
      else if (!e.bitten) {
        e.bitten = true; // harm() sees to whoever is in front of it
        this.api.sound('bash', e.body);
      } else if (e.clock > 1) { e.act = 'chase'; e.wait = 0.9; }
      return;
    }
    if (near && e.wait <= 0) { e.act = 'bash'; e.clock = 0; e.bitten = false; return; }
    if (near) { this.facePlayer(e, player, dt); return; }
    const way = this.chase(e, player, dist, rise);
    this.go(e, way, 0);
    if (e.sees) this.facePlayer(e, player, dt); else this.face(e, Math.atan2(way.x, way.z), dt);
  }
  /** Does Shieldy's shield stop something travelling this way? */
  blocks(e, dir) {
    if (e.kind !== 'shieldy' || (e.act === 'peek' && e.clock > 0.2)) return false; // looking behind it, the shield goes along
    const len = Math.hypot(dir.x, dir.z);
    if (len < 0.35) return false; // from right above
    return (dir.x * Math.sin(e.facing) + dir.z * Math.cos(e.facing)) / len < -0.25;
  }

  explody(e, dt, player, dist, rise) {
    if (e.act === 'fuse') {
      if (e.clock > FUSE) { this.api.killed(e); return; }
    } else if (dist < 3.4 && Math.abs(rise) < 2.5 && e.sees) {
      e.act = 'fuse'; e.clock = 0;
      this.api.sound('fuse', e.body);
    }
    const way = this.chase(e, player, dist, rise);
    this.go(e, way, dt);
    if (e.act === 'fuse' && e.input.speed) e.input.speed *= 0.6;
  }

  // ---------- Shared ----------
  canSee(from, player) {
    const dx = player.x - from.x, dy = player.y + 1.2 - from.y, dz = player.z - from.z, len = Math.hypot(dx, dy, dz);
    return len < 90 && !raycast(this.map.solids, from, { x: dx / len, y: dy / len, z: dz / len }, len);
  }
  /** Keeps them from standing inside each other. */
  spread(dt) {
    for (let i = 0; i < this.list.length; i++) for (let k = i + 1; k < this.list.length; k++) {
      const a = this.list[i].body, b = this.list[k].body;
      const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz);
      if (d > 1.2 || d < 1e-3 || Math.abs(a.y - b.y) > 1.5 || !a.grounded || !b.grounded) continue;
      const push = (40 * dt * (1.2 - d)) / d;
      a.vx += dx * push; a.vz += dz * push; b.vx -= dx * push; b.vz -= dz * push;
    }
  }
  stepShots(dt, player) {
    if (this.rings.length) this.stepRings(dt, player);
    for (const s of this.shots) {
      if (s.health <= 0) { s.life = 0; this.api.spent?.(s); continue; } // shot down: gone, without bursting
      s.life -= dt;
      const prey = s.prey?.body ?? player; // who it was meant for; it can still hit anyone in the way
      if (s.seek) this.home(s, dt, prey);
      if (this.hitsWall(s, dt)) {
        s.life = 0; this.api.splash(s);
        if (s.fuse) this.burst(s, prey);
        continue;
      }
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      if (s.split && (s.life <= 0 || this.passed(s, prey))) { s.life = 0; this.burst(s, prey); continue; }
      const r = s.r ?? SHOTS.dart.r;
      if (flat(s, player) < 0.4 + r && s.y > player.y - r && s.y < player.y + player.height + r) {
        s.life = 0; this.api.spent?.(s);
        this.api.hurt(s.damage, { x: s.x - s.vx, z: s.z - s.vz }, { burn: s.burn, shove: s.shove, how: s.look }); // a hook shoves the wrong way: towards whoever threw it
      }
    }
    if (this.shots.some((s) => s.life <= 0)) this.shots = this.shots.filter((s) => s.life > 0);
  }
  /** Closest enemy along a ray: { t, target, crit, blocked } or null. withShots: homing shots and orbs count too. */
  hit(o, d, far, withShots = false) {
    let best = null;
    for (const e of this.list) {
      if (!e.alive) continue;
      const { head } = KINDS[e.kind], b = e.body, size = e.size ?? 1, half = KINDS[e.kind].half * size, flatOut = e.act === 'heap', tall = KINDS[e.kind].tall * size * (flatOut ? 0.4 : 1);
      const box = raycast([{ x0: b.x - half, x1: b.x + half, y0: b.y, y1: b.y + tall, z0: b.z - half, z1: b.z + half, ramp: null }], o, d, far);
      const top = !head || flatOut ? null : raySphere(o, d, { x: b.x, y: b.y + head.y * size, z: b.z }, head.r * size);
      const t = Math.min(box?.t ?? Infinity, top ?? Infinity);
      if (t >= (best?.t ?? far)) continue;
      const blocked = this.blocks(e, d);
      best = { t, target: e, blocked, crit: !blocked && (e.kind === 'shieldy' || t === top) }; // Shieldy's back is all weak spot
    }
    if (withShots) for (const s of this.shots) {
      if (!(s.health > 0) || s.life <= 0) continue;
      const t = raySphere(o, d, s, s.r + 0.2); // a little generous, they're small and quick
      if (t !== null && t < (best?.t ?? far)) best = { t, target: s, blocked: false, crit: false };
    }
    return best;
  }
}
Object.assign(Horde.prototype, gunners, specials, dread);
export { BLAST, FUSE };
