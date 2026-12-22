// The band. Every note the music uses is worked out here from scratch, once, as a short recording in
// memory: no samples from anywhere else. Guitars are plucked strings pushed through a far too loud amp.
// What they play is in js/songs.js, and js/music.js plays it.

const RATE = 44100;
const { PI, sin, exp, tanh, abs, max, min, floor, round, sqrt } = Math;
const hertz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const blank = (seconds) => new Float32Array(round(seconds * RATE));

/** The same "random" numbers every time, so the band sounds the same on every visit. */
function dice(seed) {
  let a = seed * 7919 + 1;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Adds make(t, i) to a recording, t in seconds. */
function add(data, make, from = 0) {
  for (let i = round(from * RATE), n = 0; i < data.length; i++, n++) data[i] += make(n / RATE, n);
  return data;
}

// ---------- Shaping ----------
/** An equaliser band. type: low, high (cuts), band, peak, lowshelf. Changes the recording itself. */
function eq(data, type, freq, q = 0.707, db = 0) {
  const w = (2 * PI * min(freq, RATE * 0.45)) / RATE, c = Math.cos(w), al = sin(w) / (2 * q), A = 10 ** (db / 40);
  let b0, b1, b2, a0, a1, a2;
  if (type === 'low') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'high') { b1 = -(1 + c); b0 = b2 = (1 + c) / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'band') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'peak') { b0 = 1 + al * A; b1 = a1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
  else { const s = 2 * sqrt(A) * al; b0 = A * (A + 1 - (A - 1) * c + s); b1 = 2 * A * (A - 1 - (A + 1) * c); b2 = A * (A + 1 - (A - 1) * c - s); a0 = A + 1 + (A - 1) * c + s; a1 = -2 * (A - 1 + (A + 1) * c); a2 = A + 1 + (A - 1) * c - s; }
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < data.length; i++) {
    const x = data[i], y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x; y2 = y1; y1 = y; data[i] = y;
  }
  return data;
}
/** Distortion, worked out at twice the speed so it growls instead of whistling. */
function dirt(data, drive, lean = 0) {
  const off = tanh(lean);
  let before = 0;
  for (let i = 0; i < data.length; i++) {
    const x = data[i], half = (before + x) / 2;
    data[i] = (tanh(half * drive + lean) + tanh(x * drive + lean)) / 2 - off;
    before = x;
  }
  return data;
}
/** Makes the loudest moment `peak`, and takes the click off the end. */
function finish(data, peak = 0.9, tail = 0.02) {
  let top = 1e-9;
  for (const x of data) top = max(top, abs(x));
  const fade = min(data.length, round(tail * RATE));
  for (let i = 0; i < data.length; i++) data[i] *= (peak / top) * min(1, (data.length - i) / fade);
  return data;
}
/** Evens out how loud the start of a note is, so no pitch sticks out of a riff. */
function even(data, loud) {
  let sum = 0;
  const n = min(data.length, round(0.12 * RATE));
  for (let i = 0; i < n; i++) sum += data[i] ** 2;
  const k = loud / sqrt(sum / n + 1e-9);
  for (let i = 0; i < data.length; i++) data[i] *= k;
  return data;
}

// ---------- Where notes come from ----------
/** A plucked string (Karplus-Strong). ring: seconds until it has died out. bright: 0 to 1. */
function string(freq, seconds, { ring = 4, bright = 0.6, pick = 0.13, seed = 1 } = {}) {
  const random = dice(seed), out = blank(seconds), period = RATE / freq - 0.5, whole = floor(period - 0.3), part = period - whole;
  const line = new Float32Array(whole), pluck = new Float32Array(whole), stretch = (1 - part) / (1 + part), keep = 10 ** (-3 / (freq * ring));
  let soft = 0, mean = 0;
  for (let i = 0; i < whole; i++) { soft += (random() * 2 - 1 - soft) * bright; pluck[i] = soft; mean += soft / whole; }
  const gap = max(1, round(whole * pick));
  for (let i = 0; i < whole; i++) line[i] = pluck[i] - pluck[(i - gap + whole) % whole] * 0.9 - mean * 0.1;
  let at = 0, last = 0, x1 = 0, y1 = 0;
  for (let i = 0; i < out.length; i++) {
    const x = line[at], blend = keep * 0.5 * (x + last), y = stretch * blend + x1 - stretch * y1;
    last = x; x1 = blend; y1 = y;
    out[i] = x; line[at] = y; at = (at + 1) % whole;
  }
  return out;
}
/** A saw wave with its corners rounded off, so high notes stay clean. pitch(t): how far off the note, as a ratio. */
function saw(data, freq, gain, pitch = () => 1, phase = 0) {
  let p = phase;
  for (let i = 0; i < data.length; i++) {
    const step = (freq * pitch(i / RATE)) / RATE;
    let y = 2 * p - 1;
    if (p < step) { const k = p / step; y -= k + k - k * k - 1; } else if (p > 1 - step) { const k = (p - 1) / step; y -= k * k + k + k + 1; }
    data[i] += y * gain;
    p += step; if (p >= 1) p -= 1;
  }
  return data;
}
const noise = (seconds, seed) => { const random = dice(seed), d = blank(seconds); for (let i = 0; i < d.length; i++) d[i] = random() * 2 - 1; return d; };
const mix = (into, data, gain, from = 0) => { const s = round(from * RATE); for (let i = 0; i < data.length && i + s < into.length; i++) into[i + s] += data[i] * gain; return into; };
/** Fades a recording: up over `attack`, then dying with `decay` seconds to a third. */
const fade = (data, decay, attack = 0.0005) => { for (let i = 0; i < data.length; i++) { const t = i / RATE; data[i] *= min(1, t / attack) * exp(-t / decay); } return data; };
/** Struck metal: overtones that don't line up, the high ones dying first. */
const METAL = [1, 1.51, 2.76, 2.81, 4.13, 5.4, 6.83, 8.93, 11.2];
const metal = (data, freq, gain, decay) => { for (const m of METAL) if (freq * m < 16000) add(data, (t) => gain * sin(2 * PI * freq * m * t) * exp((-t * m ** 0.6) / decay)); return data; };

// ---------- Guitars and bass ----------
/** One guitarist, one power chord. */
function chord(midi, muted, take) {
  const seconds = muted ? 0.3 : 2.6, sum = blank(seconds);
  const off = take ? 1.0018 : 0.9985; // two players are never quite in tune
  [0, 7, 12].forEach((n, i) => mix(sum, string(hertz(midi + n) * off * (1 + i * 0.0007), seconds, { ring: muted ? 0.5 : 7, bright: muted ? 0.45 : 0.75, pick: 0.11 + take * 0.03, seed: 11 + i + take * 5 + (muted ? 50 : 0) }), [1, 0.8, 0.6][i], i * (take ? 0.0011 : 0.0006)));
  eq(sum, 'high', 95); eq(sum, 'peak', 750, 0.8, 7);
  dirt(sum, 9); eq(sum, 'high', 60); dirt(sum, 3.2, 0.25);
  // The speaker: no real highs, a bark in the middle, and a thud from the box.
  eq(sum, 'high', 72); eq(sum, 'peak', 115, 1.1, muted ? 6 : 3); eq(sum, 'peak', 480, 1, -4); eq(sum, 'peak', 2300, 1, 5);
  eq(sum, 'low', 4700, 0.8); eq(sum, 'low', 5600, 0.7);
  fade(sum, muted ? 0.085 : 2.4, 0.0015);
  return finish(even(sum, 0.2), 0.62, muted ? 0.04 : 0.3);
}
const BASS_LENGTH = 1.8;
function bass(midi) {
  const f = hertz(midi), s = string(f, BASS_LENGTH, { ring: 5, bright: 0.5, pick: 0.2, seed: 5 });
  even(s, 0.25);
  saw(s, f, 0.09); eq(s, 'low', 2600); dirt(s, 3.5, 0.15);
  eq(s, 'peak', 900, 1, 4); eq(s, 'low', 3200);
  add(s, (t) => 0.45 * sin(2 * PI * f * t));
  eq(s, 'high', 30);
  return finish(fade(s, 1.3, 0.002), 0.8, 0.1);
}
/** A round bass for the garage: fingers, no dirt. */
function finger(midi) {
  const f = hertz(midi), s = string(f, 1.8, { ring: 3, bright: 0.18, pick: 0.35, seed: 8 });
  even(s, 0.25); eq(s, 'low', 750);
  add(s, (t) => 0.3 * sin(2 * PI * f * t) * exp(-t / 0.9));
  return finish(fade(s, 1, 0.004), 0.8, 0.1);
}
/** A clean, dull string that rings in the dark. */
const pluck = (midi, _, take) => finish(eq(string(hertz(midi) * (take ? 1.002 : 0.998), 3, { ring: 4, bright: 0.28, pick: take ? 0.3 : 0.22, seed: 21 + take }), 'low', 2400), 0.7, 0.5);

/** A harpsichord with nobody left to tune it: two bright strings an octave apart, and the click of the quill. */
function harpsi(midi, _, take) {
  const f = hertz(midi) * (take ? 1.004 : 0.997), s = string(f, 1.4, { ring: 1.8, bright: 0.95, pick: 0.07, seed: 71 + take });
  mix(s, string(f * 2.003, 1.4, { ring: 1.2, bright: 0.95, pick: 0.09, seed: 74 + take }), 0.55);
  even(s, 0.2); eq(s, 'high', 240); dirt(s, 1.6); eq(s, 'peak', 3100, 0.9, 5); eq(s, 'low', 8200);
  return finish(fade(s, 0.55, 0.0008), 0.65, 0.2);
}

// ---------- Machines ----------
/** A lead that sounds like a siren being strangled. */
function lead(midi, _, take) {
  const s = blank(1.8), f = hertz(midi), sway = (t) => 1 + 0.007 * min(1, max(0, t - 0.15) * 4) * sin(2 * PI * 5.6 * t) - 0.03 * exp(-t / 0.03);
  saw(s, f * (take ? 1.006 : 0.994), 0.5, sway, 0.1); saw(s, f * (take ? 0.997 : 1.003), 0.5, sway, 0.6); saw(s, f / 2, 0.35, sway);
  eq(s, 'high', 180); dirt(s, 3.5, 0.2); eq(s, 'peak', 1300, 1, 5); eq(s, 'low', 3600); eq(s, 'low', 5200);
  return finish(fade(s, 1.8, 0.006), 0.6, 0.2);
}
/** The squelch: one saw through a filter that bites and shuts. accent opens it wider. */
function acid(midi, accent) {
  const s = saw(blank(0.4), hertz(midi), 0.7);
  let low = 0, band = 0;
  for (let i = 0; i < s.length; i++) {
    const t = i / RATE, cut = 170 + (accent ? 3300 : 1100) * exp(-t / (accent ? 0.11 : 0.05)), g = 2 * sin((PI * cut) / RATE / 2);
    for (let n = 0; n < 2; n++) { const high = s[i] - low - 0.17 * band; band += g * high; low += g * band; }
    s[i] = low;
  }
  dirt(s, accent ? 2.6 : 1.8); eq(s, 'high', 60);
  return finish(fade(s, accent ? 0.3 : 0.16, 0.002), accent ? 0.7 : 0.5, 0.05);
}
/** People who are not there, singing "oh". */
function choir(midi, _, take) {
  const s = blank(5), random = dice(31 + take), f = hertz(midi);
  for (const n of [0, 0, 0, 7, 12, 12]) { const speed = 4.3 + random() * 1.4, deep = 0.004 + random() * 0.004, start = random() * 6, off = 1 + (random() - 0.5) * 0.014; saw(s, f * 2 ** (n / 12) * off, 0.2, (t) => 1 + deep * sin(speed * 2 * PI * t + start), random()); }
  mix(s, noise(5, 40 + take), 0.05);
  const throat = blank(5);
  for (const [freq, q, gain] of [[430, 5, 1], [820, 7, 0.7], [2500, 9, 0.16], [3300, 9, 0.08]]) mix(throat, eq(s.slice(), 'band', freq, q), gain);
  add(throat, () => 0);
  for (let i = 0; i < throat.length; i++) { const t = i / RATE; throat[i] *= min(1, t / 0.35) * min(1, (5 - t) / 1.6); }
  return finish(throat, 0.6, 0.1);
}
/** A room with something running underneath it. */
function drone(midi, _, take) {
  const s = blank(9), f = hertz(midi);
  for (const off of [0.996, 1.003, 2.005]) saw(s, f * off * (take ? 1.0015 : 1), off > 2 ? 0.2 : 0.5, undefined, off % 1);
  dirt(s, 1.5);
  const wind = eq(noise(9, 60 + take), 'band', 420, 0.8);
  eq(s, 'low', 210); eq(s, 'low', 320);
  for (let i = 0; i < s.length; i++) { const t = i / RATE; s[i] = (s[i] * (0.75 + 0.25 * sin(t * 1.7 + take * 2)) + wind[i] * 0.35 * (0.5 + 0.5 * sin(t * 0.7 + take * 3))) * min(1, t / 1.8) * min(1, (9 - t) / 2.6); }
  return finish(s, 0.6, 0.1);
}
/** An electric piano that has been in a damp garage for years. */
function keys(midi, _, take) {
  const s = blank(3), f = hertz(midi) * (take ? 1.002 : 0.999);
  add(s, (t) => sin(2 * PI * f * t + 1.5 * exp(-t / 0.5) * sin(2 * PI * f * t) + 0.35 * exp(-t / 0.06) * sin(2 * PI * f * 7 * t)) * (0.85 + 0.15 * sin(2 * PI * 4.4 * t + take * PI)));
  dirt(s, 1.3, 0.2); eq(s, 'low', 1900); eq(s, 'high', 120);
  return finish(fade(s, 1.1, 0.003), 0.6, 0.3);
}

// ---------- Drums ----------
const DRUMS = {
  kick() {
    const s = blank(0.4);
    let phase = 0;
    add(s, (t) => { phase += (47 + 135 * exp(-t / 0.022) + 260 * exp(-t / 0.004)) / RATE; return sin(2 * PI * phase) * exp(-t / 0.12); });
    mix(s, fade(eq(noise(0.03, 1), 'high', 2500), 0.004), 0.6);
    dirt(s, 2.6); eq(s, 'peak', 330, 1, -5); eq(s, 'peak', 3400, 1, 4);
    return finish(s, 0.95, 0.08);
  },
  snare(take) {
    const s = blank(0.42);
    add(s, (t) => 0.8 * sin(2 * PI * (188 * t - 1.1 * exp(-t / 0.012))) * exp(-t / 0.06) + 0.45 * sin(2 * PI * 334 * t) * exp(-t / 0.04));
    mix(s, fade(eq(eq(noise(0.42, 2 + take), 'high', 1300), 'peak', 4200, 0.8, 5), 0.075), 0.75);
    mix(s, fade(eq(noise(0.42, 4 + take), 'band', 900, 0.7), 0.13, 0.004), 0.5); // the room
    return finish(dirt(s, 2.8), 0.92, 0.1);
  },
  /** For the bosses: a snare the size of a door. */
  slab() {
    const s = blank(0.9);
    let phase = 0;
    add(s, (t) => { phase += (120 + 130 * exp(-t / 0.02)) / RATE; return sin(2 * PI * phase) * exp(-t / 0.13); });
    mix(s, fade(eq(noise(0.9, 7), 'high', 900), 0.1), 0.8);
    mix(s, fade(eq(noise(0.9, 8), 'low', 1500), 0.28, 0.006), 0.8);
    metal(s, 236, 0.09, 0.3);
    return finish(dirt(s, 3.2), 0.95, 0.3);
  },
  rim: () => finish(eq(add(mix(blank(0.16), fade(eq(noise(0.16, 9), 'band', 1900, 1.2), 0.018), 1), (t) => 0.5 * sin(2 * PI * 410 * t) * exp(-t / 0.02)), 'low', 4200), 0.7),
  hat: (take) => finish(eq(metal(mix(blank(0.09), fade(noise(0.09, 12 + take), 0.018), 0.8), 3170, 0.12, 0.05), 'high', 6800), 0.6),
  open: () => finish(eq(metal(mix(blank(0.5), fade(noise(0.5, 14), 0.13), 0.8), 3170, 0.12, 0.3), 'high', 6000), 0.6, 0.1),
  ride: () => finish(eq(metal(mix(blank(0.9), fade(noise(0.9, 15), 0.12), 0.25), 1740, 0.2, 0.6), 'high', 3200), 0.6, 0.3),
  crash(take) {
    const s = mix(blank(2.4), fade(eq(noise(2.4, 16 + take), 'high', 2600), 0.55, 0.002), 1);
    return finish(eq(metal(s, 987 + take * 60, 0.05, 1.2), 'high', 1400), 0.75, 0.6);
  },
  china: () => finish(eq(dirt(metal(mix(blank(1.1), fade(eq(noise(1.1, 18), 'band', 2600, 0.6), 0.2, 0.001), 2), 610, 0.13, 0.5), 2.6), 'high', 900), 0.75, 0.3),
  tom() {
    const s = blank(0.5);
    let phase = 0;
    add(s, (t) => { phase += (82 + 70 * exp(-t / 0.04)) / RATE; return sin(2 * PI * phase) * exp(-t / 0.13); });
    mix(s, fade(eq(noise(0.5, 19), 'band', 700, 0.8), 0.03), 0.6);
    return finish(dirt(s, 2.2), 0.85, 0.1);
  },
  /** Pipe on girder. */
  clank: (take) => finish(eq(dirt(metal(mix(blank(0.6), fade(noise(0.02, 20), 0.004), 1), take ? 520 : 437, 0.3, 0.13), 2.5), 'high', 250), 0.6, 0.1),
  /** The forge: a hammer the player should be worried about. */
  hammer() {
    const s = metal(blank(2), 171, 0.3, 0.6);
    mix(s, fade(noise(0.06, 22), 0.01), 1.2);
    let phase = 0;
    add(s, (t) => { phase += (44 + 90 * exp(-t / 0.03)) / RATE; return 1.3 * sin(2 * PI * phase) * exp(-t / 0.25); });
    return finish(dirt(s, 2.4), 0.9, 0.4);
  },
  steam: () => finish(fade(eq(noise(0.8, 24), 'band', 4300, 0.7), 0.2, 0.08), 0.5, 0.2),
  /** Dust on an old record. */
  dust() {
    const s = blank(4), random = dice(26);
    for (let i = 0; i < 46; i++) s[floor(random() * (s.length - 100))] = (random() - 0.5) * (random() < 0.1 ? 2.5 : 1);
    return finish(mix(eq(s, 'band', 2100, 0.6), eq(noise(4, 27), 'band', 1200, 0.4), 0.006), 0.35, 0.05);
  },
};

// wide: recorded twice, one for each ear. solo: a new note cuts off the one before it.
export const PLAYERS = {
  guitar: { make: chord, wide: true, solo: true },
  bass: { make: bass, solo: true }, finger: { make: finger, solo: true }, acid: { make: acid, solo: true },
  lead: { make: lead, wide: true, solo: true },
  pluck: { make: pluck, wide: true }, harpsi: { make: harpsi, wide: true }, choir: { make: choir, wide: true, solo: true }, drone: { make: drone, wide: true }, keys: { make: keys, wide: true },
};
for (const name in DRUMS) PLAYERS[name] = { make: DRUMS[name], drum: true, takes: ['snare', 'hat', 'crash', 'clank'].includes(name) ? 2 : 1 };

/** One recording: one or two channels of samples. style: accent for acid, muted for guitar, which take for drums. */
export function record(voice, midi, style) {
  const { make, wide, drum } = PLAYERS[voice];
  if (drum) return [make(style)];
  return wide ? [make(midi, style, 0), make(midi, style, 1)] : [make(midi, style, 0)];
}

/** The hall the band plays in. rate: the speed the computer's sound runs at; browsers refuse an echo made for any other. */
export function hall(rate) {
  return [0, 1].map((side) => {
    const d = noise((1.6 * rate) / RATE, 70 + side);
    let soft = 0;
    for (let i = 0; i < d.length; i++) { const k = i / d.length; soft += (d[i] - soft) * (0.55 - 0.48 * k); d[i] = soft * (1 - k) ** 3.2 * min(1, i / (rate * 0.007)); }
    let sum = 0;
    for (const x of d) sum += x * x;
    return d.map((x) => x / sqrt(sum));
  });
}
export { RATE };

// This file also runs on its own beside the game (see js/music.js), so recording never slows a fight down.
if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) {
  onmessage = ({ data }) => { const sides = record(...data); postMessage(sides, sides.map((d) => d.buffer)); };
}
