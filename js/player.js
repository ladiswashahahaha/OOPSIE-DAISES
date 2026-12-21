// How a body moves: run, jump, slide, ramps, jump pads. It only sees an input and the
// world, so AI opponents and online players can use exactly the same movement.
import { GRAVITY, topAt, slopeOf } from './world.js';

export const TUNING = {
  runSpeed: 9.5,
  crouchSpeed: 4.5,
  groundAccel: 95,
  groundFriction: 9,
  airAccel: 32,
  jumpSpeed: 8.2,
  slideBoost: 5,
  slideBoostMax: 17,
  slideDrag: 4,
  slideCooldown: 1.1,
  maxSpeed: 30,
};

const RADIUS = 0.4;
const STAND = 1.8;
const LOW = 1.05;
const STEP = 0.5;
const EPS = 1e-4;
const COYOTE = 0.1; // you can still jump this long after leaving an edge

export function createPlayer(spawn) {
  return {
    x: spawn.x, y: spawn.y, z: spawn.z,
    vx: 0, vy: 0, vz: 0,
    height: STAND,
    grounded: true, support: null,
    sliding: false, boostWait: 0,
    airTime: 0, jumpBuffer: 0, jumped: false,
    stepUp: 0,
    events: [],
  };
}

const touches = (p, s) =>
  p.x + RADIUS > s.x0 + EPS && p.x - RADIUS < s.x1 - EPS && p.z + RADIUS > s.z0 + EPS && p.z - RADIUS < s.z1 - EPS;

function hasRoom(p, solids, y, height) {
  return !solids.some((s) => touches(p, s) && topAt(s, p.x, p.z) > y + EPS && s.y0 < y + height - EPS);
}

function moveAxis(p, solids, axis, dist) {
  if (!dist) return;
  p[axis] += dist;
  for (const s of solids) {
    if (!touches(p, s)) continue;
    const top = topAt(s, p.x, p.z);
    if (p.y >= top - EPS || p.y + p.height <= s.y0 + EPS) continue;
    const rise = top - p.y;
    if (rise <= STEP && hasRoom(p, solids, top, p.height)) {
      p.y = top;
      p.stepUp += rise;
      continue;
    }
    p[axis] = dist > 0 ? s[axis + '0'] - RADIUS : s[axis + '1'] + RADIUS;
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

/** input: { forward, right (-1..1), jump, slide, yaw } */
export function stepPlayer(p, input, dt, map) {
  const { solids, pads } = map;
  const T = TUNING;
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
    p.vy = T.jumpSpeed;
    p.grounded = false;
    p.jumped = true;
    p.jumpBuffer = 0;
    p.sliding = false;
    p.events.push('jump');
  }

  let speed = Math.hypot(p.vx, p.vz);
  if (p.grounded) {
    if (!input.slide || speed < 4.5) p.sliding = false;
    else if (!p.sliding && speed > 6) {
      p.sliding = true;
      if (p.boostWait <= 0 && speed < T.slideBoostMax) {
        const boosted = Math.min(T.slideBoostMax, speed + T.slideBoost);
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
          dx += wx * 1.6 * dt; dz += wz * 1.6 * dt;
          const l = Math.hypot(dx, dz) || 1;
          dx /= l; dz /= l;
        }
        p.vx = dx * keep; p.vz = dz * keep;
      }
    } else {
      const target = (p.height < STAND ? T.crouchSpeed : T.runSpeed);
      // Carried-over speed bleeds off gently instead of stopping dead.
      const friction = wants && speed > target ? T.groundFriction * 0.35 : T.groundFriction;
      const slowed = Math.max(0, speed - Math.max(speed, 3) * friction * dt);
      if (speed > 0) { p.vx *= slowed / speed; p.vz *= slowed / speed; }
      if (wants) accelerate(p, wx, wz, T.groundAccel * dt, Math.max(target, slowed));
    }
  } else if (wants) {
    accelerate(p, wx, wz, T.airAccel * dt, Math.max(T.runSpeed, speed));
  }

  speed = Math.hypot(p.vx, p.vz);
  if (speed > T.maxSpeed) { p.vx *= T.maxSpeed / speed; p.vz *= T.maxSpeed / speed; }

  // Move in short hops so fast players never pass through walls.
  const onRamp = p.grounded && p.support?.ramp ? p.support : null;
  const climb = onRamp ? slopeOf(onRamp) * (onRamp.ramp.axis === 'x' ? p.vx : p.vz) : 0;
  const hops = Math.max(1, Math.ceil((Math.hypot(p.vx, p.vz) * dt) / 0.2));
  for (let i = 0; i < hops; i++) {
    moveAxis(p, solids, 'x', (p.vx * dt) / hops);
    moveAxis(p, solids, 'z', (p.vz * dt) / hops);
  }

  if (p.grounded) {
    const ground = findGround(p, solids, p.y + STEP, p.y - STEP);
    if (p.sliding && climb > 3 && !ground?.solid.ramp) {
      p.grounded = false; // sliding over the top of a ramp launches you
      p.vy = Math.min(climb, 9);
    } else if (ground && ground.top <= p.y + EPS) {
      p.y = ground.top; p.support = ground.solid; p.vy = 0;
    } else {
      p.grounded = false; p.vy = 0;
    }
    p.airTime = 0;
  } else {
    p.airTime += dt;
    p.support = null;
    p.vy = Math.max(-45, p.vy - GRAVITY * dt);
    const ny = p.y + p.vy * dt;
    if (p.vy <= 0) {
      const ground = findGround(p, solids, p.y, ny);
      if (ground) {
        if (p.airTime > 0.15) p.events.push(p.vy < -14 ? 'landHard' : 'land');
        p.y = ground.top; p.vy = 0;
        p.grounded = true; p.jumped = false; p.airTime = 0; p.support = ground.solid;
      } else p.y = ny;
    } else {
      let ceiling = Infinity;
      for (const s of solids) if (touches(p, s) && s.y0 >= p.y + p.height - 0.01) ceiling = Math.min(ceiling, s.y0);
      if (ny + p.height > ceiling) { p.y = Math.max(p.y, ceiling - p.height); p.vy = 0; } else p.y = ny;
    }
  }

  for (const pad of pads) {
    if (Math.hypot(p.x - pad.x, p.z - pad.z) < pad.radius && p.y > pad.y - 0.1 && p.y < pad.y + 0.35 && p.vy <= 0.01) {
      p.vx = pad.velocity.x; p.vy = pad.velocity.y; p.vz = pad.velocity.z;
      p.grounded = false; p.sliding = false; p.jumped = true; p.support = null; p.airTime = 1;
      p.events.push('pad');
    }
  }
}

/** Push towards a direction, without ever going past `limit` overall speed. */
function accelerate(p, wx, wz, amount, limit) {
  p.vx += wx * amount;
  p.vz += wz * amount;
  const speed = Math.hypot(p.vx, p.vz);
  if (speed > limit) { p.vx *= limit / speed; p.vz *= limit / speed; }
}

/** Explosions and shotgun kicks. */
export function pushPlayer(p, x, y, z) {
  p.vx += x; p.vy = Math.max(p.vy, 0) + y; p.vz += z;
  if (y > 0.5) { p.grounded = false; p.sliding = false; p.support = null; p.jumped = true; }
}

export const eyeHeight = (p) => (p.height < STAND ? 0.85 : 1.6);
