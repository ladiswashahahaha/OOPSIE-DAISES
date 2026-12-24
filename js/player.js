// How a body moves: run, jump, slide, ramps, jump pads. It only sees an input and the
// world, so AI opponents and online players can use exactly the same movement.
import { GRAVITY, topAt, slopeOf } from './world.js';
import { beltUnder } from './works.js';

// There is no top speed: every gain below adds up for as long as you keep it going.
export const TUNING = {
  runSpeed: 9.5,
  crouchSpeed: 4.5,
  groundAccel: 95,
  groundFriction: 9,
  airAccel: 32,
  airGain: 1,        // extra speed per second for holding a direction in the air
  hopGain: 0.6,      // extra speed for jumping again right after landing
  jumpSpeed: 8.2,
  slideBoost: 3.5,
  slideDrag: 2,
  slideSteer: 1.6,   // how sharply you can turn while sliding
  overspeedDrag: 1,  // how gently speed above running pace fades on the ground
  slideCooldown: 1.1,
};

const RADIUS = 0.4;
const STAND = 1.8;
const LOW = 1.05;
const STEP = 0.5;
const EPS = 1e-4;
const CALM = { x: 0, y: 0, z: 0 };
const PAD_NUDGE = 1.2, PAD_STEER = 5; // on a pad flight you can shift your landing this far, this quickly (metres)
const GLIDE = 3.4; // how fast you fall with a Seed Glider
const DIVE = 38; // and with Crash Roots
const KICK = { reach: 0.4, away: 7.5 }; // a wall jump: how close the wall has to be, and how hard it throws you off
const COYOTE = 0.1; // you can still jump this long after leaving an edge

export function createPlayer(spawn) {
  return {
    x: spawn.x, y: spawn.y, z: spawn.z,
    vx: 0, vy: 0, vz: 0,
    height: STAND,
    grounded: true, support: null,
    sliding: false, boostWait: 0,
    airTime: 0, groundTime: 1, jumpBuffer: 0, jumped: false,
    airJumps: 0, flapped: 0, jumpHeld: false, // jumps in the air: how many you have, how many you used
    wallJumps: 0, walled: 0, // the same for jumps off a wall
    glides: false, gliding: false, dives: false, diving: false,
    passesPads: true, // jump pads leave you alone when you run away from their landing place (enemies always take them)
    flight: null, // the jump pad flight you are on, if any
    stepUp: 0,
    events: [],
  };
}

const touches = (p, s) =>
  p.x + RADIUS > s.x0 + EPS && p.x - RADIUS < s.x1 - EPS && p.z + RADIUS > s.z0 + EPS && p.z - RADIUS < s.z1 - EPS;

/** step: how much higher a neighbouring surface may be without counting as in the way. */
function hasRoom(p, solids, y, height, step = EPS) {
  return !solids.some((s) => touches(p, s) && topAt(s, p.x, p.z) > y + step && s.y0 < y + height - EPS);
}

function moveAxis(p, solids, axis, dist) {
  if (!dist) return;
  const before = p[axis];
  p[axis] += dist;
  for (const s of solids) {
    if (!touches(p, s)) continue;
    const top = topAt(s, p.x, p.z);
    if (p.y >= top - EPS || p.y + p.height <= s.y0 + EPS) continue;
    const rise = top - p.y;
    if (rise <= STEP && hasRoom(p, solids, top, p.height, STEP)) {
      p.y = top;
      p.stepUp += rise;
      continue;
    }
    // Stop at the near face. Already over this solid (a ramp, say)? Then just don't move.
    const face = dist > 0 ? s[axis + '0'] - RADIUS : s[axis + '1'] + RADIUS;
    p[axis] = Math.abs(face - before) <= Math.abs(dist) + EPS ? face : before;
    p['v' + axis] = 0;
  }
}

function findGround(p, solids, from, to) {
  let best = null, bestTop = -Infinity;
  for (const s of solids) {
    if (!touches(p, s)) continue;
    const top = topAt(s, p.x, p.z);
    if (top <= from + EPS && top >= to - EPS && top > bestTop) { best = s; bestTop = top; }
  }
  return best && { solid: best, top: bestTop };
}

/** About to touch down anyway? Then a press of jump is for the next hop, not for a flap. */
const landsWithin = (p, solids, time) => p.vy < 0 && !!findGround(p, solids, p.y, p.y + p.vy * time - 0.05);

/** Which way a wall right next to you faces, or null. */
function wallBeside(p, solids) {
  let best = null, near = KICK.reach;
  for (const s of solids) {
    if (s.y0 > p.y + 1.2 || topAt(s, p.x, p.z) < p.y + 0.6) continue;
    const x = p.x < s.x0 ? s.x0 - p.x - RADIUS : p.x > s.x1 ? p.x - s.x1 - RADIUS : -1, z = p.z < s.z0 ? s.z0 - p.z - RADIUS : p.z > s.z1 ? p.z - s.z1 - RADIUS : -1, gap = Math.max(x, z);
    if (gap < -0.1 || gap >= near) continue;
    near = gap; best = x >= z ? { x: p.x < s.x0 ? -1 : 1, z: 0 } : { x: 0, z: p.z < s.z0 ? -1 : 1 };
  }
  return best;
}

/** input: { forward, right (-1..1), jump, slide, yaw, speed (running speed, if not the player's), dive (pressed this moment, for a body that can) } */
export function stepPlayer(p, input, dt, map) {
  const { solids, pads } = map;
  const T = p.tuning ?? TUNING; // upgrades give a body numbers of its own
  const runSpeed = input.speed ?? T.runSpeed;
  p.boostWait -= dt;

  // Direction the player wants to go.
  const sin = Math.sin(input.yaw), cos = Math.cos(input.yaw);
  let wx = -sin * input.forward + cos * input.right;
  let wz = -cos * input.forward - sin * input.right;
  const wl = Math.hypot(wx, wz);
  if (wl > 1) { wx /= wl; wz /= wl; }
  const wants = wl > 0.01;

  // Low stance for sliding and crouching; only stand up when there is headroom.
  if (input.slide) p.height = LOW;
  else if (p.height < STAND && hasRoom(p, solids, p.y, STAND)) p.height = STAND;

  // Jumping. Holding the key keeps hopping, which keeps your speed.
  p.jumpBuffer = input.jump ? 0.1 : p.jumpBuffer - dt;
  const canJump = p.grounded || (p.airTime < COYOTE && !p.jumped);
  if (p.jumpBuffer > 0 && canJump) {
    // Off an upward blast or ramp, a jump adds to the climb instead of replacing it.
    p.vy = Math.max(p.vy, 0) + T.jumpSpeed;
    const moving = beltUnder(map, p); if (moving) { p.vx += moving.dx; p.vz += moving.dz; } // jump off a belt and you keep its speed
    const pace = Math.hypot(p.vx, p.vz);
    if (pace > 5 && p.groundTime < 0.2) {
      p.vx *= 1 + T.hopGain / pace; p.vz *= 1 + T.hopGain / pace;
    }
    p.grounded = false;
    p.jumped = true;
    p.jumpBuffer = 0;
    p.sliding = false;
    p.events.push('jump');
  } else if (input.jump && !p.jumpHeld && !p.grounded && p.walled < p.wallJumps && !landsWithin(p, solids, 0.1) && kickOff(p, solids, T.jumpSpeed)) {
    p.events.push('kickOff');
  } else if (input.jump && !p.jumpHeld && !p.grounded && p.flapped < p.airJumps && !landsWithin(p, solids, 0.1)) {
    p.flapped++;
    p.vy = Math.max(p.vy, 0) + T.jumpSpeed;
    p.jumped = true; p.jumpBuffer = 0;
    p.flight = null;
    p.events.push('flap');
  }
  p.jumpHeld = !!input.jump;
  if (p.grounded) p.flapped = p.walled = 0;
  if (input.dive && p.dives && !p.grounded && !p.diving) { p.diving = true; p.flight = null; p.vy = Math.min(p.vy, -DIVE); p.events.push('dive'); }

  let speed = Math.hypot(p.vx, p.vz);
  if (p.grounded) {
    if (!input.slide || speed < 4.5) p.sliding = false;
    else if (!p.sliding && speed > 6) {
      p.sliding = true;
      if (p.boostWait <= 0) {
        const boosted = speed + T.slideBoost;
        p.vx *= boosted / speed; p.vz *= boosted / speed;
        p.boostWait = T.slideCooldown;
      }
      p.events.push('slide');
    }

    if (p.sliding) {
      if (p.support?.ramp) { // downhill is free speed
        const pull = -slopeOf(p.support) * 20 * dt;
        if (p.support.ramp.axis === 'x') p.vx += pull; else p.vz += pull;
      }
      speed = Math.hypot(p.vx, p.vz);
      const keep = Math.max(0, speed - T.slideDrag * dt);
      if (speed > 0) {
        let dx = p.vx / speed, dz = p.vz / speed;
        if (wants) { // gentle steering
          dx += wx * T.slideSteer * dt; dz += wz * T.slideSteer * dt;
          const l = Math.hypot(dx, dz) || 1;
          dx /= l; dz /= l;
        }
        p.vx = dx * keep; p.vz = dz * keep;
      }
    } else {
      const target = (p.height < STAND ? T.crouchSpeed : runSpeed);
      // Carried-over speed bleeds off gently instead of stopping dead.
      const friction = wants && speed > target ? T.overspeedDrag : T.groundFriction;
      const slowed = Math.max(0, speed - Math.max(speed, 3) * friction * dt);
      if (speed > 0) { p.vx *= slowed / speed; p.vz *= slowed / speed; }
      if (wants) accelerate(p, wx, wz, T.groundAccel * dt, Math.max(target, slowed));
    }
  } else if (p.flight) flyToLanding(p, wx, wz, dt);
  else if (wants) {
    // Steering grips harder the faster you go, so high speed stays controllable.
    const gain = p.vx * wx + p.vz * wz > 0 ? T.airGain * dt : 0;
    accelerate(p, wx, wz, T.airAccel * dt * Math.max(1, speed / runSpeed), Math.max(runSpeed, speed + gain));
  }

  // Move in short hops so fast players never pass through walls.
  const onRamp = p.grounded && p.support?.ramp ? p.support : null;
  const climb = onRamp ? slopeOf(onRamp) * (onRamp.ramp.axis === 'x' ? p.vx : p.vz) : 0;
  const belt = beltUnder(map, p), blown = p.wind ?? CALM; // both carry you along without changing your own speed
  const wind = belt ? { x: blown.x + belt.dx, y: blown.y, z: blown.z + belt.dz } : blown;
  const hops = Math.max(1, Math.ceil((Math.hypot(p.vx + wind.x, p.vz + wind.z) * dt) / 0.4));
  for (let i = 0; i < hops; i++) {
    moveAxis(p, solids, 'x', ((p.vx + wind.x) * dt) / hops);
    moveAxis(p, solids, 'z', ((p.vz + wind.z) * dt) / hops);
  }

  if (p.grounded) {
    const ground = findGround(p, solids, p.y + STEP, p.y - STEP);
    if (p.sliding && climb > 3 && !ground?.solid.ramp) {
      p.grounded = false; // sliding over the top of a ramp launches you
      p.vy = climb;
    } else if (ground && ground.top <= p.y + EPS) {
      p.y = ground.top; p.support = ground.solid; p.vy = 0;
    } else {
      p.grounded = false; p.vy = 0;
    }
    p.airTime = 0; p.groundTime += dt;
  } else {
    p.airTime += dt;
    p.support = null;
    p.vy -= GRAVITY * dt;
    // Only on a fall longer than a hop, so holding jump to keep hopping still works.
    p.gliding = p.glides && !p.diving && !p.flight && !!input.jump && (p.gliding ? p.vy < 0 : p.vy < -T.jumpSpeed - 0.8);
    if (p.gliding && p.vy < -GLIDE) p.vy = Math.min(-GLIDE, p.vy + GRAVITY * dt + (-GLIDE - p.vy) * Math.min(1, 10 * dt));
    const ny = p.y + (p.vy + wind.y) * dt;
    if (p.vy <= 0) {
      const ground = findGround(p, solids, p.y, ny);
      if (ground) {
        if (p.airTime > 0.15) p.events.push(p.vy < -14 ? 'landHard' : 'land');
        if (p.diving) p.events.push('slam');
        p.y = ground.top; p.vy = 0;
        if (p.flight) { // the speed you brought to the pad comes back, the way you're holding
          if (wants && p.flight.pace > Math.hypot(p.vx, p.vz)) { p.vx = wx * p.flight.pace; p.vz = wz * p.flight.pace; }
          p.flight = null;
        }
        p.grounded = true; p.jumped = p.diving = p.gliding = false; p.airTime = 0; p.groundTime = 0; p.support = ground.solid;
      } else p.y = ny;
    } else {
      let ceiling = Infinity;
      for (const s of solids) if (touches(p, s) && s.y0 >= p.y + p.height - 0.01) ceiling = Math.min(ceiling, s.y0);
      if (ny + p.height > ceiling) { p.y = Math.max(p.y, ceiling - p.height); p.vy = 0; } else p.y = ny;
    }
  }

  for (const pad of pads) {
    if (Math.hypot(p.x - pad.x, p.z - pad.z) < pad.radius && p.y > pad.y - 0.1 && p.y < pad.y + 0.35 && p.vy <= 0.01 && !(p.passesPads && leavingFrom(p, pad))) {
      const v = pad.velocity, across = Math.hypot(v.x, v.z), far = Math.hypot(pad.to.x - pad.x, pad.to.z - pad.z);
      p.flight = { to: pad.to, top: across * 1.3 + 8, left: across > 0.01 ? far / across : v.y / GRAVITY, pace: Math.hypot(p.vx, p.vz), nudgeX: 0, nudgeZ: 0 };
      p.vx = v.x; p.vy = v.y; p.vz = v.z;
      p.grounded = false; p.sliding = false; p.jumped = true; p.support = null; p.airTime = 1; p.flapped = p.walled = 0; p.diving = false;
      p.events.push('pad');
    }
  }
}

/** Off a wall: up, and away from it. */
function kickOff(p, solids, up) {
  const n = wallBeside(p, solids);
  if (!n) return false;
  const into = Math.min(0, p.vx * n.x + p.vz * n.z);
  p.vx += n.x * (KICK.away - into); p.vz += n.z * (KICK.away - into);
  p.vy = Math.max(p.vy, 0) + up;
  p.walled++; p.jumped = true; p.jumpBuffer = 0; p.flight = null; p.diving = false;
  return true;
}

/** Heading clearly away from where the pad would take you? Then it lets you run over it instead of throwing you back. */
function leavingFrom(p, pad) {
  const dx = pad.to.x - pad.x, dz = pad.to.z - pad.z, speed = Math.hypot(p.vx, p.vz);
  return speed > 3 && p.vx * dx + p.vz * dz < -0.35 * speed * Math.hypot(dx, dz);
}

/** A jump pad always takes you to its landing place, however you arrived and whatever keys you hold.
 *  You can shift the landing a little. A strong gun blast or an air jump breaks you out. */
function flyToLanding(p, wx, wz, dt) {
  const f = p.flight;
  if (p.vy < 0 && p.y < f.to.y - 1) { p.flight = null; return; } // missed it: you have the controls again
  f.left -= dt;
  f.nudgeX += wx * PAD_STEER * dt; f.nudgeZ += wz * PAD_STEER * dt;
  const n = Math.hypot(f.nudgeX, f.nudgeZ);
  if (n > PAD_NUDGE) { f.nudgeX *= PAD_NUDGE / n; f.nudgeZ *= PAD_NUDGE / n; }
  const left = Math.max(f.left, 0.12);
  p.vx = (f.to.x + f.nudgeX - p.x) / left; p.vz = (f.to.z + f.nudgeZ - p.z) / left;
  const pace = Math.hypot(p.vx, p.vz);
  if (pace > f.top) { p.vx *= f.top / pace; p.vz *= f.top / pace; } // no jerks when something was in the way
}

/** Push towards a direction, without ever going past `limit` overall speed. */
function accelerate(p, wx, wz, amount, limit) {
  p.vx += wx * amount;
  p.vz += wz * amount;
  const speed = Math.hypot(p.vx, p.vz);
  if (speed > limit) { p.vx *= limit / speed; p.vz *= limit / speed; }
}

/** Gun knockback. It simply adds up, so aiming down slows a fall or lifts you. */
export function pushPlayer(p, x, y, z) {
  p.vx += x; p.vy += y; p.vz += z;
  if (Math.hypot(x, y, z) > 3) p.flight = null; // rifle kicks are too small to leave a pad flight
  if (y > 0.5) { p.grounded = false; p.sliding = false; p.support = null; p.jumped = true; }
}

/** The air blaster: first cancels any movement against the push, then adds the push. */
export function boostPlayer(p, dir, amount) {
  const against = Math.min(0, p.vx * dir.x + p.vy * dir.y + p.vz * dir.z);
  const total = amount - against;
  pushPlayer(p, dir.x * total, dir.y * total, dir.z * total);
}

export const eyeHeight = (p) => (p.height < STAND ? 0.85 : 1.6);
