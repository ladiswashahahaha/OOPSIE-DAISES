// How each gun moves while it reloads. Only numbers in here, no graphics.
// Time runs from 0 (reload starts) to 1 (you can fire), so changing a gun's reload
// seconds in guns.js speeds the whole animation up or down with it.
// Places are [side, along, down] in pixels of the gun's picture; side is negative to the left.

const ease = (k) => k * k * (3 - 2 * k);
const mix = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k);
/** Follows [time, value] stops. A third entry of 'snap' speeds into that stop instead of easing. */
export function track(t, stops) {
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    const [t0, from] = stops[i - 1], [t1, to, how] = stops[i];
    if (t < t1) { const k = (t - t0) / (t1 - t0); return mix(from, to, how === 'snap' ? k * k : ease(k)); }
  }
  return stops.at(-1)[1];
}
/** A knock at time `at` that dies away over `length`. */
const knock = (t, at, length) => (t < at || t > at + length ? 0 : (1 - (t - at) / length) ** 2);
const add = (a, b) => a.map((v, i) => v + b[i]);

// gun: from guns.js, which says where its magazine and bolt are and where the left hand rests.
function magazine(t, rounds, { hold: RIFLE_GRIP, mag: MAG_GRIP, bolt: BOLT }) {
  // The magazine leaves with the hand, and a fresh one comes up from below.
  const drop = t < 0.3
    ? track(t, [[0.13, 0], [0.24, 17, 'snap']])
    : track(t, [[0.33, 40], [0.47, 8], [0.51, 8], [0.56, 0, 'snap']]);
  const mag = [0, drop * 0.3, drop];
  const bolt = track(t, [[0.71, 0], [0.8, -8], [0.84, -8], [0.87, 0, 'snap']]);
  let left;
  if (t < 0.12) left = track(t, [[0, RIFLE_GRIP], [0.12, MAG_GRIP]]);
  else if (t < 0.58) left = t > 0.24 && t < 0.33 ? track(t, [[0.24, add(MAG_GRIP, [0, 5.1, 17])], [0.33, add(MAG_GRIP, [0, 12, 40])]]) : add(MAG_GRIP, mag);
  else if (t < 0.71) left = track(t, [[0.58, MAG_GRIP], [0.71, BOLT]]);
  else if (t < 0.87) left = add(BOLT, [0, bolt, 0]);
  else left = track(t, [[0.87, BOLT], [0.99, RIFLE_GRIP]]);
  const slam = knock(t, 0.56, 0.12), clack = knock(t, 0.87, 0.1);
  return {
    turn: add(track(t, [[0, [0, 0, 0]], [0.14, [0.5, 0.5, -0.5]], [0.58, [0.45, 0.55, -0.55]], [0.72, [0.2, 0.45, 0.25]], [0.87, [0.2, 0.42, 0.25]], [1, [0, 0, 0]]]), [slam * 0.13 - clack * 0.09, 0, clack * 0.06]),
    move: add(track(t, [[0, [0, 0, 0]], [0.14, [-3, 6, 3]], [0.58, [-3, 6, 2]], [0.72, [-3, 6, 3]], [0.87, [-3, 6, 3]], [1, [0, 0, 0]]]), [0, clack * 2, slam * -4]),
    curl: track(t, [[0, 1], [0.05, 0], [0.12, 1], [0.24, 1], [0.27, 0], [0.33, 1], [0.58, 1], [0.63, 0.2], [0.71, 0.8], [0.87, 0.2], [0.98, 1]]),
    left, mag, bolt, magShown: t < 0.24 || t >= 0.33, pump: 0, shells: null,
  };
}

const POUCH = [-4, 26, 40], PORT = [0, 34, 17];
const LOAD_FROM = 0.13, LOAD_TO = 0.73;
/** Shells go in two at a time, so a full reload still fits. */
export const pushes = (rounds) => Math.max(1, Math.ceil(rounds / 2));
function shotgun(t, rounds, { hold: PUMP_GRIP }) {
  const n = pushes(rounds);
  let left, shells = null, shove = 0;
  if (t < LOAD_FROM) left = track(t, [[0, PUMP_GRIP], [LOAD_FROM, POUCH]]);
  else if (t < LOAD_TO) {
    const u = ((t - LOAD_FROM) / (LOAD_TO - LOAD_FROM)) * n, i = Math.min(n - 1, Math.floor(u)), k = u - i;
    left = track(k, [[0, POUCH], [0.5, add(PORT, [0, -4, 3])], [0.58, add(PORT, [0, -4, 3])], [0.75, add(PORT, [0, 4, -1]), 'snap'], [1, i === n - 1 ? PORT : POUCH]]);
    if (k < 0.75) shells = { at: add(left, [0, 5, -4]), count: i === n - 1 && rounds % 2 ? 1 : 2 };
    shove = knock(k, 0.72, 0.28);
  } else left = track(t, [[LOAD_TO, PORT], [0.81, PUMP_GRIP]]);
  const pump = track(t, [[0.82, 0], [0.87, -9, 'snap'], [0.89, -9], [0.93, 0, 'snap']]);
  if (t > 0.81) left = add(PUMP_GRIP, [0, pump, 0]);
  const back = knock(t, 0.87, 0.06), forward = knock(t, 0.93, 0.07);
  return {
    turn: add(track(t, [[0, [0, 0, 0]], [0.12, [0.45, 0.5, -0.75]], [0.73, [0.42, 0.55, -0.8]], [0.82, [0.35, 0.25, 0.1]], [0.93, [0.3, 0.2, 0.1]], [1, [0, 0, 0]]]), [shove * 0.05 + back * 0.12 - forward * 0.12, 0, 0]),
    move: add(track(t, [[0, [0, 0, 0]], [0.12, [-3, 7, 2]], [0.73, [-3, 7, 2]], [0.82, [-1, 3, 2]], [0.93, [-1, 3, 2]], [1, [0, 0, 0]]]), [0, shove * 1.5, back * 4 - forward * 3 - shove * 1.5]),
    curl: track(t, [[0, 1], [0.05, 0.2], [LOAD_FROM, 0.8], [LOAD_TO, 0.8], [0.76, 0.2], [0.81, 1]]),
    left, mag: [0, 0, 0], bolt: 0, magShown: true, pump, shells,
  };
}

export const HINGE = [34, 12]; // where Double Trouble breaks open: along, down
const OPEN = 0.62;             // how far, in radians
const BREECH = [0, 38, 6];
const swung = ([side, along, down], angle) => { // a place on the barrels, once they hang open
  const x = along - HINGE[0], y = down - HINGE[1], c = Math.cos(angle), s = Math.sin(angle);
  return [side, HINGE[0] + x * c - y * s, HINGE[1] + y * c + x * s];
};
function breakOpen(t, rounds, { hold }) {
  const tip = track(t, [[0.1, 0], [0.24, OPEN, 'snap'], [0.76, OPEN], [0.86, 0, 'snap']]), port = swung(BREECH, OPEN), rest = swung(hold, OPEN);
  let left, shells = null;
  if (t < 0.28) left = swung(hold, tip);
  else if (t < 0.7) {
    left = track(t, [[0.28, rest], [0.42, POUCH], [0.56, add(port, [0, -7, -2])], [0.62, port, 'snap'], [0.7, rest]]);
    if (t > 0.42 && t < 0.62) shells = { at: add(left, [0, 4, 0]), count: rounds > 1 ? 2 : 1 };
  } else left = swung(hold, tip);
  const pop = knock(t, 0.24, 0.12), shut = knock(t, 0.86, 0.12);
  return {
    turn: add(track(t, [[0, [0, 0, 0]], [0.16, [0.3, 0.4, -0.3]], [0.72, [0.3, 0.45, -0.35]], [1, [0, 0, 0]]]), [shut * 0.14 - pop * 0.1, 0, 0]),
    move: add(track(t, [[0, [0, 0, 0]], [0.16, [-3, 5, 3]], [0.72, [-3, 5, 3]], [1, [0, 0, 0]]]), [0, 0, pop * 3 - shut * 4]),
    curl: track(t, [[0, 1], [0.28, 1], [0.33, 0.2], [0.42, 0.8], [0.62, 0.8], [0.65, 0.2], [0.7, 1]]),
    left, mag: [0, 0, 0], bolt: 0, magShown: true, pump: 0, shells, tip,
  };
}

// Nothing to click in or out: the whole can goes down into the water, comes up full, and drips.
function dip(t, rounds, { hold }) {
  const full = knock(t, 0.8, 0.16);
  return {
    ...REST, left: hold,
    turn: add(track(t, [[0, [0, 0, 0]], [0.22, [-0.55, 0.12, 0.1]], [0.6, [-0.4, 0.12, 0.16]], [0.8, [0.3, 0.05, 0]], [1, [0, 0, 0]]]), [full * 0.06, 0, 0]),
    move: add(track(t, [[0, [0, 0, 0]], [0.22, [-2, -22, 4]], [0.4, [-2, -26, 4]], [0.6, [-2, -22, 4]], [0.8, [0, 3, 2]], [1, [0, 0, 0]]]), [0, full * -2, 0]),
  };
}

/** By the `load` of a gun in guns.js: pose(t, rounds, gun). */
export const POSES = { mag: magazine, shells: shotgun, break: breakOpen, dip };

/** [time, sound] for each click and clack, in order. */
export function cues(load, rounds) {
  if (load === 'mag') return [[0.13, 'magOut'], [0.56, 'magIn'], [0.72, 'boltBack'], [0.87, 'boltHome']];
  if (load === 'dip') return [[0.16, 'pour']];
  if (load === 'break') return [[0.23, 'boltBack'], [0.61, 'shell'], [0.86, 'magIn']];
  const n = pushes(rounds);
  const loads = Array.from({ length: n }, (_, i) => [LOAD_FROM + ((LOAD_TO - LOAD_FROM) * (i + 0.75)) / n, 'shell']);
  return [...loads, [0.87, 'boltBack'], [0.93, 'boltHome']];
}

/** Gadgets never stop to reload: the front end is pushed back, then snaps home as a charge returns. */
export function blasterPull(charges, full) {
  if (charges >= full) return 0;
  return track(charges % 1, [[0, -7], [0.86, -7], [1, 0, 'snap']]);
}
export const REST = { turn: [0, 0, 0], move: [0, 0, 0], left: null, curl: 1, mag: [0, 0, 0], bolt: 0, magShown: true, pump: 0, shells: null, tip: 0 };
