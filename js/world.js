// The solid world: floor heights and ray tests. No graphics in here, so the same
// code can later run AI opponents or a multiplayer server.

export const GRAVITY = 22;

/** Height of a solid's top surface at x,z (ramps slope, everything else is flat). */
export function topAt(s, x, z) {
  if (!s.ramp) return s.y1;
  const r = s.ramp;
  const lo = r.axis === 'x' ? s.x0 : s.z0;
  const hi = r.axis === 'x' ? s.x1 : s.z1;
  let t = ((r.axis === 'x' ? x : z) - lo) / (hi - lo);
  t = Math.min(1, Math.max(0, t));
  if (r.sign < 0) t = 1 - t;
  return r.low + (s.y1 - r.low) * t;
}

/** Rise per metre of a ramp, pointing uphill. */
export function slopeOf(s) {
  const length = s.ramp.axis === 'x' ? s.x1 - s.x0 : s.z1 - s.z0;
  return ((s.y1 - s.ramp.low) / length) * s.ramp.sign;
}

/** First solid hit by a ray. o and d are {x,y,z}; d must be unit length. */
export function raycast(solids, o, d, maxDist = 500) {
  let best = null;
  for (const s of solids) {
    let near = 0, far = best ? best.t : maxDist;
    let nx = 0, ny = 0, nz = 0, ok = true;
    // Clip the ray by each face; `side` is how far outside the face the start is.
    const clip = (side, along, ax, ay, az) => {
      if (Math.abs(along) < 1e-9) { if (side > 0) ok = false; return; }
      const t = -side / along;
      if (along < 0) { if (t > near) { near = t; nx = ax; ny = ay; nz = az; } }
      else if (t < far) far = t;
      if (near > far) ok = false;
    };
    clip(o.x - s.x1, d.x, 1, 0, 0);
    if (ok) clip(s.x0 - o.x, -d.x, -1, 0, 0);
    if (ok) clip(o.z - s.z1, d.z, 0, 0, 1);
    if (ok) clip(s.z0 - o.z, -d.z, 0, 0, -1);
    if (ok) clip(s.y0 - o.y, -d.y, 0, -1, 0);
    if (ok) {
      if (s.ramp) {
        const k = slopeOf(s), onX = s.ramp.axis === 'x';
        const len = Math.hypot(1, k);
        const base = topAt(s, s.x0, s.z0);
        const run = onX ? o.x - s.x0 : o.z - s.z0;
        const ax = onX ? -k / len : 0, az = onX ? 0 : -k / len;
        clip((o.y - base - k * run) / len, (d.y - k * (onX ? d.x : d.z)) / len, ax, 1 / len, az);
      } else clip(o.y - s.y1, d.y, 0, 1, 0);
    }
    if (ok && near > 0 && near < far) best = { t: near, normal: { x: nx, y: ny, z: nz }, solid: s };
  }
  return best;
}

/** Distance along a ray to a ball, or null. */
export function raySphere(o, d, c, r) {
  const x = o.x - c.x, y = o.y - c.y, z = o.z - c.z;
  const b = x * d.x + y * d.y + z * d.z, q = b * b - (x * x + y * y + z * z - r * r);
  if (q < 0) return null;
  const t = -b - Math.sqrt(q);
  return t > 0 ? t : null;
}

/** Launch velocity that carries something from one point to another in an arc, `lift` above the higher end. */
export function launchVelocity(from, to, lift = 2.2) {
  const apex = Math.max(from.y, to.y) + lift;
  const vy = Math.sqrt(2 * GRAVITY * (apex - from.y));
  const time = vy / GRAVITY + Math.sqrt((2 * (apex - to.y)) / GRAVITY);
  return { x: (to.x - from.x) / time, y: vy, z: (to.z - from.z) / time };
}
