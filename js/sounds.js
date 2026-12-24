// What every sound is made of. There are no recordings: each sound is built from layers, once, when the
// game loads, and js/audio.js plays the result. The style is heavy machines, struck metal and meat:
// a hard crack first, a body with some dirt on it, and weight underneath. No clean beeps, no cheerful
// sweeps up, no chimes. To add a sound, add a recipe at the bottom.

/** Overtones that don't line up with each other, the high ones dying first: [pitch, loudness, seconds]. */
export const METAL = [[1, 0.55, 0.6], [1.013, 0.4, 0.55], [2.76, 1, 0.5], [2.81, 0.7, 0.45], [5.4, 0.9, 0.3], [5.52, 0.5, 0.26], [8.93, 0.7, 0.16], [13.3, 0.4, 0.08]];

/** A sound source with its own volume curve: up in a blink, then fading away. hold: seconds at full volume first. */
export function strike(source, to, start, gain, length, attack = 0.001, hold = 0) {
  const g = to.context.createGain();
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(gain, start + attack);
  g.gain.setTargetAtTime(0, start + attack + hold, length / 4);
  source.connect(g).connect(to);
  source.start(start); source.stop(start + attack + hold + length * 2);
}
export function whiteNoise(ctx) {
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return noise;
}
export const dirtCurve = (drive) => Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * drive) / Math.tanh(drive));

const some = (from, to) => from + Math.random() * (to - from);
/** Lips, not a machine: it slides up into the note, and there is air around it. An A; play() makes the others out of it. */
function whistled(k, hold, attack = 0.018) {
  k.tone(0, 'sine', 838, 880, 1, 0.1, { attack, hold, over: 0.05 });
  k.tone(0, 'sine', 1690, 1762, 0.05, 0.07, { attack, hold, over: 0.05 });
  k.hiss(0, 'bandpass', 900, 900, 0.5, 0.08, { q: 9, attack, hold });
  k.hiss(0, 'highpass', 3200, 3200, 0.025, 0.05, { attack: 0.01, hold });
}

/** The layers. Every one starts at t (seconds) and takes a loudness and a length in seconds. */
function layers(ctx, out, noise) {
  const filter = (type, from, to, t, over, q) => {
    const f = ctx.createBiquadFilter();
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t);
    if (to !== from) f.frequency.exponentialRampToValueAtTime(to, t + over);
    return f;
  };
  const osc = (type, from, to, t, over) => {
    const o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(from, t);
    if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + over);
    return o;
  };
  const chain = (source, ...nodes) => {
    nodes.reduce((a, b) => a.connect(b), source);
    return { connect: (n) => nodes.at(-1).connect(n), start: (t) => (source.buffer ? source.start(t, Math.random() * 0.9) : source.start(t)), stop: (t) => source.stop(t) };
  };
  const air = () => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; return s; };

  const k = {
    /** Filtered noise, from one pitch to another. */
    hiss(t, type, from, to, gain, length, { q = 0.7, attack = 0.001, hold = 0, over = attack + hold + length * 0.6 } = {}) {
      strike(chain(air(), filter(type, from, to, t, over, q)), out, t, gain, length, attack, hold);
    },
    tone(t, type, from, to, gain, length, { attack = 0.002, hold = 0, over = attack + hold + length * 0.5 } = {}) {
      strike(osc(type, from, to, t, over), out, t, gain, length, attack, hold);
    },
    /** The snap at the very front of a hit. */
    crack(t, gain, length = 0.03) { k.hiss(t, 'highpass', 2400, 2400, gain, length, { attack: 0.0004 }); },
    /** The weight underneath: a low note that falls away. */
    thump(t, from, to, gain, length) { k.tone(t, 'sine', from, to, gain, length, { over: length * 0.35 }); },
    metal(t, pitch, gain, length = 1) {
      for (const [ratio, loud, seconds] of METAL) if (pitch * ratio < 15000) strike(osc('sine', pitch * ratio * 1.03, pitch * ratio, t, 0.03), out, t, loud * gain * 0.42, seconds * length);
    },
    /** One small steel part hitting another. */
    clack(t, pitch, gain) {
      k.crack(t, gain * 0.9, 0.012);
      k.hiss(t, 'bandpass', pitch * 1.6, pitch, gain * 1.6, 0.05, { q: 1.6 });
      k.metal(t, pitch * 0.9, gain * 0.35, 0.16);
      k.thump(t, 210, 90, gain * 0.5, 0.05);
    },
    /** A throat or an engine: three rough voices beating against each other, muffled by cut (Hz). */
    growl(t, from, to, gain, length, { cut = 900, cutTo = cut, rough = 31, depth = 0.5, attack = 0.02, hold = 0, type = 'sawtooth' } = {}) {
      const over = attack + hold + length * 0.6;
      for (const off of [0.988, 1, 1.507]) {
        const shake = ctx.createGain(), wobble = osc('triangle', rough * off, rough * off * 0.8, t, over), amount = ctx.createGain();
        shake.gain.value = 1 - depth / 2; amount.gain.value = depth;
        wobble.connect(amount).connect(shake.gain); wobble.start(t); wobble.stop(t + over + length * 2);
        strike(chain(osc(type, from * off, to * off, t, over), shake, filter('lowpass', cut, cutTo, t, over, 1.4)), out, t, gain * (off > 1 ? 0.5 : 0.8), length, attack, hold);
      }
    },
    /** Something huge with a mouth: breath and rough voices, both shaped by a throat that opens and closes. */
    voice(t, from, to, gain, length, { mouth = [420, 980, 2300], shut = 0.6, rough = 38, attack = 0.08, hold = 0 } = {}) {
      const over = attack + hold + length * 0.7;
      mouth.forEach((f, i) => {
        const loud = gain * [1, 0.75, 0.4][i];
        for (const off of [0.98, 1, 1.03]) {
          const shake = ctx.createGain(), wobble = osc('sawtooth', rough * off, rough * off * 0.7, t, over), amount = ctx.createGain();
          shake.gain.value = 0.55; amount.gain.value = 0.5;
          wobble.connect(amount).connect(shake.gain); wobble.start(t); wobble.stop(t + over + length * 2);
          strike(chain(osc('sawtooth', from * off, to * off, t, over), shake, filter('bandpass', f, f * shut, t, over, 3)), out, t, loud, length, attack, hold);
        }
        k.hiss(t, 'bandpass', f * 1.2, f * shut, loud * 0.9, length, { q: 2.2, attack, hold, over });
      });
      k.tone(t, 'sine', from / 2, to / 2, gain * 0.3, length, { attack, hold, over });
    },
    /** Meat: a handful of small wet slaps over a length of time. */
    wet(t, gain, length, count = 7) {
      for (let i = 0; i < count; i++) {
        const at = t + (i ? some(0, length) : 0), f = some(320, 1300);
        k.hiss(at, 'bandpass', f, f * 0.4, gain * some(0.6, 1.4) * (1 - (at - t) / length / 2), some(0.03, 0.08), { q: 2.5, attack: 0.004 });
        k.thump(at, some(190, 300), some(60, 95), gain * 0.4, 0.05);
      }
    },
    whoosh(t, from, to, gain, rise, fall, q = 1.2) { k.hiss(t, 'bandpass', from, to, gain, fall, { q, attack: rise, over: rise + fall * 0.6 }); },
    /** Overdriven strings, root and fifth. */
    chord(t, root, gain, length, { cut = 2600, cutTo = 260, hold = 0, attack = 0.004 } = {}) {
      for (const ratio of [0.5, 1, 1.006, 1.498, 2.004]) strike(chain(osc('sawtooth', root * ratio, root * ratio * 0.995, t, length), filter('lowpass', cut, cutTo, t, hold + length * 0.7, 0.9)), out, t, gain * 0.5, length, attack, hold);
    },
  };
  return k;
}

/**
 * seconds: how long. db: how loud it ends up, whatever the layers add up to. room: how much stone hall
 * is behind it. drive: how dirty. takes: how many different versions to make, for sounds you hear a lot.
 */
const sound = (seconds, db, make, { room = 0.1, drive = 2.4, takes = 1, wander = 0.03 } = {}) => ({ seconds, db, make, room, drive, takes, wander });

export const RECIPES = {
  // ---------- Guns ----------
  rifle: sound(0.4, -17, (k) => {
    k.crack(0, 1.6, 0.03); k.hiss(0, 'bandpass', 2100, 700, 1.8, 0.09, { q: 0.8 }); k.hiss(0, 'lowpass', 900, 240, 1.4, 0.15);
    k.thump(0, 185, 52, 1.5, 0.13); k.clack(0.045, 1900, 0.22);
  }, { drive: 4, takes: 4, room: 0.12 }),
  shotgun: sound(1.1, -9, (k) => {
    k.crack(0, 2.2, 0.05); k.hiss(0, 'lowpass', 5200, 260, 2.6, 0.42, { over: 0.2 }); k.hiss(0.004, 'bandpass', 800, 260, 2, 0.24);
    k.thump(0, 150, 34, 2.4, 0.42); k.growl(0, 95, 38, 0.7, 0.22, { cut: 1400, cutTo: 200, attack: 0.002 });
    k.clack(0.38, 780, 0.42); k.hiss(0.39, 'bandpass', 1500, 2300, 0.12, 0.1, { q: 2, attack: 0.03 }); // pump back
    k.clack(0.54, 1050, 0.55); // and forward
  }, { drive: 5, takes: 2, room: 0.32 }),
  air: sound(0.7, -12, (k) => {
    k.crack(0, 0.7, 0.02); k.thump(0, 130, 30, 2.4, 0.34); k.hiss(0, 'lowpass', 3400, 180, 2, 0.34, { over: 0.2 });
    k.whoosh(0.01, 1500, 300, 1.1, 0.02, 0.4); k.clack(0.02, 620, 0.3);
  }, { takes: 3, room: 0.26 }),
  whacker: sound(0.25, -20, (k) => { k.crack(0, 1.3, 0.018); k.hiss(0, 'bandpass', 2700, 1100, 1.6, 0.05, { q: 1 }); k.thump(0, 230, 80, 1.1, 0.07); k.growl(0, 190, 150, 0.4, 0.05, { cut: 2600, rough: 71, attack: 0.002 }); }, { drive: 4.5, takes: 4, room: 0.08, wander: 0.05 }),
  thorn: sound(0.9, -12, (k) => { k.crack(0, 2, 0.045); k.hiss(0, 'bandpass', 2600, 600, 2, 0.13, { q: 0.8 }); k.thump(0, 175, 42, 2, 0.24); k.metal(0, 720, 0.25, 0.3); k.clack(0.16, 1200, 0.4); k.clack(0.24, 900, 0.45); }, { drive: 4.5, takes: 3, room: 0.3 }),
  sprinkler: sound(0.3, -19, (k) => { k.crack(0, 1.3, 0.02); k.hiss(0, 'lowpass', 2100, 400, 1.6, 0.07); k.thump(0, 150, 55, 1.6, 0.1); k.clack(0.01, 700, 0.35); }, { drive: 4.5, takes: 4, room: 0.1, wander: 0.05 }),
  sunlamp: sound(0.22, -22, (k) => { k.growl(0, 118, 112, 1, 0.08, { cut: 2300, cutTo: 1400, rough: 59, depth: 0.7, attack: 0.004, hold: 0.05 }); k.hiss(0, 'highpass', 4200, 3000, 0.5, 0.07, { hold: 0.04 }); }, { drive: 5, takes: 4, room: 0.05, wander: 0.02 }),
  wasps: sound(0.35, -20, (k) => { k.crack(0, 0.8, 0.012); k.thump(0, 190, 75, 1, 0.07); k.growl(0, 205, 165, 0.9, 0.16, { cut: 2700, cutTo: 1500, rough: 83, depth: 0.9, attack: 0.006 }); }, { drive: 4, takes: 4, room: 0.06, wander: 0.07 }),
  double: sound(1, -9, (k) => { k.crack(0, 2.4, 0.05); k.hiss(0, 'lowpass', 6200, 300, 2.8, 0.34, { over: 0.16 }); k.thump(0, 140, 32, 2.6, 0.4); k.growl(0, 110, 40, 0.8, 0.2, { cut: 1700, cutTo: 200, attack: 0.002 }); }, { drive: 6, takes: 3, room: 0.34 }),
  pumpkin: sound(0.7, -13, (k) => { k.crack(0, 0.7, 0.02); k.thump(0, 145, 38, 2.6, 0.26); k.hiss(0, 'lowpass', 1300, 220, 1.8, 0.18); k.clack(0.02, 420, 0.5); k.whoosh(0.02, 300, 700, 0.6, 0.04, 0.2); }, { drive: 3.5, takes: 2, room: 0.2 }),
  squash: sound(1.4, -10, (k) => { k.crack(0, 1.6, 0.05); k.hiss(0, 'lowpass', 3000, 130, 2.6, 0.55, { over: 0.25 }); k.thump(0, 125, 28, 2.8, 0.55); k.wet(0.03, 1.4, 0.45, 16); }, { drive: 4.5, takes: 3, room: 0.3 }),
  lightning: sound(1.1, -11, (k) => { k.crack(0, 2.4, 0.05); for (let i = 0; i < 14; i++) k.crack(some(0.01, 0.38), some(0.5, 1.5), 0.012); k.hiss(0, 'bandpass', 3600, 700, 1.8, 0.2, { q: 0.8 }); k.growl(0, 170, 58, 1, 0.38, { cut: 3200, cutTo: 500, rough: 67, depth: 0.9, attack: 0.003 }); k.thump(0, 130, 34, 2.2, 0.4); }, { drive: 5.5, takes: 3, room: 0.34 }),
  saw: sound(0.7, -13, (k) => { k.crack(0, 1.2, 0.02); k.clack(0, 650, 0.9); k.metal(0, 540, 0.6, 0.6); k.growl(0, 260, 190, 0.8, 0.32, { cut: 3000, cutTo: 1600, rough: 97, depth: 0.9, attack: 0.01 }); k.thump(0, 150, 50, 1.4, 0.15); }, { drive: 4, takes: 3, room: 0.18 }),
  sawBounce: sound(0.6, -17, (k) => { k.crack(0, 1.6, 0.02); k.metal(0, 780, 0.9, 0.5); k.hiss(0, 'bandpass', 3400, 2300, 0.9, 0.12, { q: 1.4 }); k.thump(0, 190, 80, 0.7, 0.07); }, { drive: 3.2, takes: 3, room: 0.22, wander: 0.08 }),
  dragon: sound(0.5, -17, (k) => { k.hiss(0, 'lowpass', 820, 420, 2.4, 0.3, { attack: 0.05, hold: 0.12 }); k.hiss(0, 'bandpass', 2300, 1300, 0.9, 0.24, { attack: 0.04, hold: 0.1 }); k.growl(0, 74, 58, 0.9, 0.28, { cut: 700, cutTo: 260, rough: 31, depth: 0.8, attack: 0.04, hold: 0.1 }); k.crack(some(0.02, 0.2), 0.35, 0.02); }, { drive: 4.5, takes: 5, room: 0.08, wander: 0.06 }), // ten a second, they run together into a roar
  vine: sound(0.5, -17, (k) => { k.clack(0, 700, 1); k.thump(0, 170, 60, 1.3, 0.1); k.whoosh(0.01, 700, 2300, 1.2, 0.05, 0.2); for (let i = 0; i < 6; i++) k.clack(0.05 + i * 0.03, 1700, 0.2); }, { drive: 3, takes: 2, room: 0.14 }),
  hooked: sound(0.4, -17, (k) => { k.crack(0, 1.2, 0.02); k.clack(0, 520, 1.2); k.metal(0, 330, 0.4, 0.35); k.thump(0, 160, 55, 1.3, 0.12); }, { drive: 3.5, takes: 2, room: 0.2 }),
// The campaign's guns: office things that hit much too hard.
  backspace: sound(0.45, -14, (k) => { k.crack(0, 1.9, 0.03); k.hiss(0, 'bandpass', 2300, 800, 1.7, 0.08, { q: 0.8 }); k.thump(0, 200, 56, 1.8, 0.15); k.clack(0.03, 1500, 0.6); k.clack(0.075, 1050, 0.4); }, { drive: 4.5, takes: 4, room: 0.16 }),
  replyall: sound(1.1, -9, (k) => { k.crack(0, 2.2, 0.05); k.hiss(0, 'lowpass', 5600, 280, 2.6, 0.38, { over: 0.18 }); k.thump(0, 155, 34, 2.4, 0.4); for (let i = 0; i < 6; i++) k.whoosh(0.05 + i * 0.035, 2600, 900, 0.35, 0.006, 0.05); k.clack(0.36, 780, 0.42); k.clack(0.5, 1050, 0.55); }, { drive: 5, takes: 3, room: 0.32 }),
  forward: sound(0.3, -21, (k) => { k.crack(0, 1, 0.012); k.whoosh(0, 3000, 1100, 1.1, 0.006, 0.12); k.thump(0, 190, 80, 0.8, 0.07); }, { drive: 3.5, takes: 4, room: 0.12, wander: 0.06 }),
  stapler: sound(0.22, -19, (k) => { k.clack(0, 1750, 1); k.crack(0, 1.2, 0.014); k.thump(0, 240, 85, 1.3, 0.07); k.clack(0.03, 1150, 0.6); k.metal(0, 1320, 0.2, 0.12); }, { drive: 4.2, takes: 5, room: 0.08, wander: 0.05 }),
  attachment: sound(0.7, -12, (k) => { k.crack(0, 0.8, 0.02); k.thump(0, 160, 38, 2.8, 0.28); k.hiss(0, 'lowpass', 1500, 220, 1.8, 0.2); k.clack(0.02, 380, 0.7); k.whoosh(0.02, 300, 900, 0.8, 0.04, 0.22); }, { drive: 4, takes: 2, room: 0.22 }),
  spinner: sound(0.8, -13, (k) => { k.thump(0, 130, 42, 2.2, 0.24); k.growl(0, 70, 165, 1, 0.35, { cut: 900, cutTo: 2600, rough: 33, depth: 0.9, attack: 0.05 }); k.clack(0, 560, 0.7); }, { drive: 4, takes: 2, room: 0.2 }),
  whirr: sound(0.26, -28, (k) => { k.growl(0, 92, 88, 1, 0.09, { cut: 1300, rough: 41, depth: 0.8, attack: 0.02, hold: 0.06 }); }, { drive: 4, takes: 3, room: 0.05, wander: 0.03 }),
  grind: sound(0.3, -17, (k) => { k.growl(0, 118, 96, 1, 0.12, { cut: 2600, rough: 71, depth: 0.9, attack: 0.006, hold: 0.05 }); k.metal(0, 610, 0.4, 0.16); k.wet(0, 0.8, 0.1, 5); }, { drive: 5, takes: 4, room: 0.1, wander: 0.06 }),
  railgun: sound(1.8, -8, (k) => { k.crack(0, 2.8, 0.06); k.hiss(0, 'bandpass', 5200, 500, 2.4, 0.4, { q: 0.7, over: 0.22 }); k.thump(0, 170, 26, 3, 0.6); k.metal(0, 420, 0.8, 1); k.growl(0.01, 520, 46, 1.2, 0.55, { cut: 5200, cutTo: 260, rough: 83, depth: 0.9, attack: 0.002 }); }, { drive: 6, takes: 2, room: 0.45 }),
  railReady: sound(0.8, -17, (k) => { k.growl(0, 60, 240, 0.8, 0.26, { cut: 600, cutTo: 3000, rough: 50, depth: 0.6, attack: 0.2 }); k.clack(0.26, 900, 1); k.clack(0.32, 1400, 0.8); k.thump(0.26, 170, 70, 1.4, 0.12); }, { drive: 3.5, room: 0.16 }),
  capslock: sound(1.2, -8, (k) => { k.crack(0, 1.6, 0.04); k.chord(0, 156, 1.2, 0.3, { cut: 4800, cutTo: 900, hold: 0.12 }); k.growl(0, 156, 120, 1.4, 0.4, { cut: 5000, cutTo: 500, rough: 47, depth: 0.8, attack: 0.002, hold: 0.1 }); k.thump(0, 150, 30, 2.8, 0.45); k.hiss(0, 'lowpass', 4200, 240, 1.6, 0.35); }, { drive: 6.5, takes: 3, room: 0.36 }),
// The campaign's own machinery: the chair, the doors, and what is on the screens.
  ask: sound(0.35, -19, (k) => { k.clack(0, 980, 0.9); k.clack(0.07, 1320, 0.7); k.thump(0, 240, 110, 0.9, 0.08); }, { drive: 3, takes: 3, room: 0.08 }),
  answer: sound(0.3, -17, (k) => { k.clack(0, 620, 1); k.thump(0, 180, 70, 1.3, 0.08); k.hiss(0.02, 'bandpass', 1800, 900, 0.5, 0.05); }, { drive: 3.4, takes: 3, room: 0.06 }),
  strain: sound(0.6, -13, (k) => { k.growl(0, 48, 74, 1.2, 0.26, { cut: 700, cutTo: 1500, rough: 23, depth: 0.9, attack: 0.03 }); k.clack(0.05, 430, 1); k.metal(0.05, 260, 0.7, 0.4); k.thump(0.04, 130, 44, 1.8, 0.2); }, { drive: 4.5, takes: 4, room: 0.2 }),
  strapSnap: sound(1.4, -8, (k) => { k.crack(0, 2.6, 0.05); k.metal(0, 230, 1.2, 1); k.thump(0, 150, 30, 2.8, 0.5); for (let i = 0; i < 6; i++) k.clack(0.05 + i * 0.07, 1400 - i * 130, 0.8 - i * 0.1); k.hiss(0, 'lowpass', 3600, 240, 1.8, 0.4); }, { drive: 5, room: 0.36 }),
  gateShut: sound(1, -12, (k) => { k.hiss(0, 'bandpass', 500, 1300, 0.8, 0.12, { attack: 0.08 }); k.thump(0.12, 120, 30, 3, 0.4); k.metal(0.12, 180, 1, 0.8); k.clack(0.12, 420, 1.2); k.clack(0.2, 640, 0.7); }, { drive: 4.5, takes: 2, room: 0.34 }),
  gateOpen: sound(1.1, -14, (k) => { k.clack(0, 700, 1); k.clack(0.08, 520, 0.9); k.growl(0.1, 58, 82, 1, 0.5, { cut: 900, rough: 27, depth: 0.7, attack: 0.08, hold: 0.2 }); k.thump(0.62, 110, 40, 1.8, 0.22); }, { drive: 4, takes: 2, room: 0.3 }),
  steam: sound(0.9, -21, (k) => { k.hiss(0, 'bandpass', 4200, 2600, 1.6, 0.4, { q: 0.9, attack: 0.04, hold: 0.35 }); k.clack(0, 520, 0.8); k.clack(0.3, 520, 0.8); k.clack(0.6, 520, 0.9); }, { drive: 3, takes: 2, room: 0.2 }),
  stamp: sound(1.3, -10, (k) => { k.crack(0, 1.8, 0.04); k.thump(0, 105, 24, 3.2, 0.5); k.metal(0, 160, 1.1, 0.9); k.metal(0.02, 410, 0.4, 0.4); k.hiss(0.05, 'lowpass', 1800, 240, 1.2, 0.35); }, { drive: 4.5, takes: 3, room: 0.34 }),
  machine: sound(2.2, -31, (k) => { k.thump(0, 88, 34, 2, 0.3); k.metal(0.04, 210, 0.5, 0.7); k.clack(0.5, 380, 0.8); k.hiss(0.55, 'bandpass', 2600, 1500, 0.8, 0.5, { attack: 0.12, hold: 0.15 }); k.thump(1.1, 70, 32, 1.4, 0.3); k.metal(1.12, 160, 0.4, 0.6); }, { drive: 3, takes: 4, room: 0.4, wander: 0.08 }), // somewhere further down the hall
  freed: sound(0.9, -14, (k) => { k.crack(0, 1.4, 0.03); k.metal(0, 460, 0.7, 0.6); k.clack(0.09, 900, 0.9); k.clack(0.17, 1240, 0.9); k.thump(0, 200, 70, 1.6, 0.18); }, { drive: 3.6, takes: 2, room: 0.24 }),
// The scooter. An electric motor with a few summers in it.
  scootOn: sound(0.9, -14, (k) => { k.clack(0, 620, 0.9); k.clack(0.09, 940, 0.7); k.growl(0.1, 70, 260, 1, 0.4, { cut: 1500, cutTo: 3400, rough: 44, depth: 0.7, attack: 0.12 }); k.thump(0.1, 120, 45, 1.5, 0.2); }, { drive: 4, room: 0.12 }),
  scootHum: sound(0.24, -27, (k) => { k.growl(0, 150, 158, 1, 0.09, { cut: 1700, rough: 57, depth: 0.5, attack: 0.02, hold: 0.06 }); }, { drive: 4, takes: 3, room: 0.04, wander: 0.015 }),
  scootTrick: sound(0.5, -17, (k) => { k.whoosh(0, 420, 2600, 1.8, 0.09, 0.2, 1.6); k.clack(0, 1300, 0.35); }, { drive: 3, takes: 3, room: 0.1 }),
  scootLand: sound(0.5, -14, (k) => { k.thump(0, 170, 46, 2, 0.2); k.clack(0, 520, 1); k.clack(0.035, 780, 0.5); k.hiss(0, 'bandpass', 1700, 600, 0.7, 0.1); }, { drive: 4, takes: 3, room: 0.14 }),
  scootGrind: sound(0.3, -20, (k) => { k.hiss(0, 'bandpass', 3100, 2500, 1.4, 0.1, { q: 3, attack: 0.02, hold: 0.06 }); k.metal(0, 1150, 0.35, 0.2); k.growl(0, 230, 215, 0.6, 0.1, { cut: 3200, rough: 91, depth: 0.9, hold: 0.05 }); }, { drive: 5, takes: 4, room: 0.08, wander: 0.06 }),
  scootDrift: sound(0.3, -25, (k) => { k.hiss(0, 'bandpass', 1500, 1150, 1.2, 0.1, { q: 4, attack: 0.02, hold: 0.06 }); k.growl(0, 520, 470, 0.5, 0.09, { cut: 2400, rough: 73, depth: 0.8, hold: 0.04 }); }, { drive: 4, takes: 3, wander: 0.05 }),
  scootRam: sound(0.9, -9, (k) => { k.crack(0, 1.8, 0.04); k.thump(0, 180, 36, 2.8, 0.34); k.wet(0.01, 1.4, 0.24, 10); k.metal(0, 330, 0.4, 0.3); k.hiss(0, 'lowpass', 2600, 240, 1.6, 0.2); }, { drive: 5, takes: 4, room: 0.22 }),
  scootHorn: sound(1.1, -11, (k) => { for (const t of [0, 0.13, 0.26]) { const last = t > 0.2 ? 0.34 : 0.04; k.chord(t, 311, 1, 0.1, { cut: 4200, cutTo: 2600, hold: last }); k.growl(t, 311, 306, 0.6, 0.1, { cut: 3600, rough: 62, depth: 0.5, attack: 0.004, hold: last }); } }, { drive: 6, room: 0.26 }),
  scootBank: sound(0.8, -14, (k) => { k.clack(0, 1500, 0.9); k.clack(0.07, 1900, 0.9); k.metal(0.07, 1240, 0.5, 0.5); k.thump(0.07, 200, 60, 1.6, 0.2); }, { drive: 3, room: 0.2 }),
  scootCrash: sound(1.4, -9, (k) => { k.crack(0, 2, 0.05); k.thump(0, 160, 34, 2.6, 0.4); for (let i = 0; i < 7; i++) k.clack(0.02 + i * (0.05 + i * 0.012), 1500 - i * 130, 1 - i * 0.09); k.hiss(0.05, 'bandpass', 2400, 500, 1, 0.5, { q: 2 }); }, { drive: 5, takes: 2, room: 0.28 }),
  dash: sound(0.55, -15, (k) => { k.crack(0, 0.7, 0.015); k.whoosh(0, 500, 2700, 1.8, 0.04, 0.28); k.thump(0, 140, 40, 2, 0.2); k.growl(0, 130, 230, 0.6, 0.16, { cut: 2000, rough: 61, attack: 0.01 }); }, { drive: 3.5, takes: 3, room: 0.18 }),
  toss: sound(0.45, -18, (k) => { k.thump(0, 170, 55, 1.8, 0.14); k.hiss(0, 'lowpass', 1200, 300, 1.2, 0.09); k.whoosh(0.01, 350, 900, 0.9, 0.05, 0.17); k.clack(0, 560, 0.5); }, { drive: 3, takes: 3, room: 0.12 }),
  tulipOpen: sound(2.4, -14, (k) => { k.crack(0, 0.9, 0.03); k.thump(0, 95, 28, 2.4, 0.5); k.growl(0, 40, 92, 1, 0.3, { cut: 420, cutTo: 1900, rough: 21, depth: 0.8, attack: 0.3, hold: 1.4 }); k.hiss(0, 'bandpass', 300, 1500, 0.9, 0.2, { q: 2.2, attack: 1.6, hold: 0.2 }); }, { drive: 3.5, room: 0.26 }),
  shroomGrow: sound(0.6, -18, (k) => { k.wet(0, 1.2, 0.2, 8); k.thump(0.03, 80, 150, 1.8, 0.16); k.growl(0.02, 60, 110, 0.5, 0.18, { cut: 800, rough: 29 }); }, { drive: 3, takes: 2, room: 0.12 }),
  banana: sound(0.6, -15, (k) => { k.crack(0, 0.8, 0.014); k.thump(0, 180, 60, 1.6, 0.14); for (let i = 0; i < 3; i++) k.whoosh(0.02 + i * 0.09, 600, 1500, 1 - i * 0.25, 0.03, 0.07); k.clack(0, 480, 0.4); }, { drive: 3.4, takes: 3, room: 0.12 }),
  catch: sound(0.3, -16, (k) => { k.crack(0, 0.9, 0.012); k.clack(0, 380, 0.9); k.thump(0, 210, 80, 1.4, 0.08); k.wet(0, 0.5, 0.05, 3); }, { drive: 3, takes: 3, room: 0.06 }),
  bowPull: sound(0.8, -25, (k) => { k.growl(0, 48, 92, 0.9, 0.12, { cut: 700, cutTo: 1700, rough: 19, depth: 0.95, attack: 0.5 }); k.hiss(0, 'bandpass', 500, 1300, 0.4, 0.1, { q: 3, attack: 0.55 }); }, { drive: 3, takes: 2, room: 0.05 }),
  bowReady: sound(0.25, -20, (k) => { k.clack(0, 900, 1); k.thump(0, 160, 90, 0.8, 0.06); }, { drive: 3, room: 0.05 }),
  bow: sound(0.6, -12, (k) => { k.crack(0, 1.6, 0.02); k.thump(0, 230, 55, 2.2, 0.16); k.growl(0, 150, 95, 0.9, 0.16, { cut: 2200, cutTo: 700, rough: 47, depth: 0.7, attack: 0.002 }); k.whoosh(0.01, 2600, 800, 1.1, 0.01, 0.16); }, { drive: 4, takes: 3, room: 0.2 }),
  burrs: sound(0.3, -19, (k) => { k.crack(0, 1, 0.012); k.thump(0, 200, 80, 1.3, 0.07); k.clack(0, 760, 0.6); k.hiss(0, 'bandpass', 1800, 900, 0.9, 0.05); }, { drive: 4, takes: 4, room: 0.06, wander: 0.07 }),
  burrPop: sound(0.8, -13, (k) => { for (let i = 0; i < 6; i++) { const t = i ? some(0, 0.12) : 0; k.crack(t, some(0.8, 1.6), 0.025); k.thump(t, some(150, 230), 45, 1.1, 0.14); } k.hiss(0, 'lowpass', 2600, 240, 1.6, 0.2); }, { drive: 4.5, takes: 3, room: 0.2 }),
  melon: sound(0.8, -12, (k) => { k.crack(0, 0.9, 0.02); k.thump(0, 120, 32, 2.8, 0.3); k.hiss(0, 'lowpass', 1000, 180, 1.8, 0.2); k.clack(0.02, 300, 0.7); }, { drive: 3.8, takes: 2, room: 0.2 }),
  bowled: sound(0.6, -14, (k) => { k.crack(0, 1.4, 0.02); k.clack(0, 540, 1.1); k.clack(0.05, 760, 0.7); k.clack(0.09, 640, 0.5); k.thump(0, 150, 45, 2.2, 0.16); }, { drive: 3.8, takes: 3, room: 0.22, wander: 0.06 }),
  gnome: sound(0.5, -15, (k) => { k.crack(0, 0.7, 0.015); k.thump(0, 165, 50, 2, 0.16); k.whoosh(0.01, 400, 900, 0.9, 0.05, 0.16); k.clack(0, 420, 0.6); }, { drive: 3.3, takes: 2, room: 0.14 }),
  gnomeLand: sound(0.5, -17, (k) => { k.thump(0, 140, 45, 2, 0.12); k.clack(0.02, 620, 0.8); k.voice(0.12, 210, 150, 0.9, 0.12, { mouth: [520, 1300, 2500], rough: 46, attack: 0.02 }); }, { drive: 3.2, takes: 3, room: 0.12 }),
  gnomeShot: sound(0.35, -21, (k) => { k.crack(0, 1.3, 0.02); k.thump(0, 210, 70, 1.4, 0.08); k.hiss(0, 'bandpass', 2100, 700, 1, 0.06); }, { drive: 4.2, takes: 4, room: 0.12, wander: 0.07 }),
  gnomeDone: sound(0.7, -17, (k) => { k.voice(0, 260, 120, 1.1, 0.2, { mouth: [560, 1200, 2400], rough: 41, attack: 0.02 }); k.crack(0.16, 1.4, 0.03); k.thump(0.16, 140, 40, 1.8, 0.18); }, { drive: 3.6, takes: 2, room: 0.16 }),
  scythe: sound(0.6, -13, (k) => { k.whoosh(0, 500, 3200, 2.2, 0.05, 0.16); k.metal(0.05, 1150, 0.7, 0.5); k.hiss(0.04, 'bandpass', 4200, 2400, 0.9, 0.12, { q: 1.8 }); k.thump(0.03, 130, 48, 1.6, 0.14); }, { drive: 3.4, takes: 3, room: 0.18 }),
  swap: sound(0.7, -13, (k) => { k.whoosh(0, 2600, 300, 1.6, 0.03, 0.12); k.crack(0.12, 1.5, 0.025); k.thump(0.12, 170, 38, 2.4, 0.24); k.growl(0.1, 220, 80, 0.8, 0.18, { cut: 2400, cutTo: 500, rough: 71, attack: 0.01 }); }, { drive: 3.8, takes: 2, room: 0.22 }),
  rewind: sound(1.1, -12, (k) => { for (let i = 0; i < 7; i++) k.clack(i * 0.045, 1000 - i * 90, 0.5); k.whoosh(0, 300, 2400, 1.6, 0.32, 0.05); k.crack(0.36, 1.5, 0.03); k.thump(0.36, 150, 34, 2.6, 0.3); }, { drive: 3.6, takes: 2, room: 0.24 }),
  bubblePop: sound(0.45, -15, (k) => { k.crack(0, 1.7, 0.02); k.wet(0, 1.1, 0.12, 6); k.thump(0, 230, 75, 1.4, 0.1); }, { drive: 3.2, takes: 3, room: 0.14 }),
  boing: sound(0.7, -14, (k) => { k.thump(0, 95, 36, 2.2, 0.2); k.hiss(0, 'lowpass', 1100, 260, 1.4, 0.1); k.wet(0, 0.8, 0.08, 4); k.growl(0.02, 75, 165, 0.9, 0.3, { cut: 1100, cutTo: 600, rough: 17, depth: 0.7 }); }, { drive: 3.5, takes: 3, room: 0.16 }),
  jarBreak: sound(1.1, -14, (k) => { k.crack(0, 1.8, 0.04); for (let i = 0; i < 9; i++) k.hiss(some(0, 0.16), 'bandpass', some(3000, 6500), 3000, some(0.4, 0.9), 0.05, { q: 5 }); k.wet(0.03, 1.6, 0.6, 14); k.thump(0, 120, 45, 1.8, 0.25); }, { drive: 3, takes: 2, room: 0.18 }),
  empty: sound(0.12, -27, (k) => { k.clack(0, 1500, 0.8); k.clack(0.028, 2300, 0.35); }, { room: 0.03 }),
  reload: sound(0.25, -27, (k) => { k.clack(0, 900, 0.7); k.whoosh(0.02, 500, 900, 0.4, 0.05, 0.12); }, { room: 0.04 }),
  magOut: sound(0.3, -21, (k) => { k.clack(0, 1300, 0.8); k.hiss(0.02, 'bandpass', 1500, 2600, 0.5, 0.09, { q: 2.5, attack: 0.03 }); k.clack(0.09, 700, 0.45); }, { room: 0.05 }),
  magIn: sound(0.3, -18, (k) => { k.hiss(0, 'bandpass', 2300, 1300, 0.4, 0.05, { q: 2.5, attack: 0.02 }); k.clack(0.04, 560, 1.3); k.thump(0.04, 170, 60, 1.2, 0.1); }, { room: 0.06 }),
  boltBack: sound(0.22, -20, (k) => { k.clack(0, 1700, 0.6); k.hiss(0, 'bandpass', 1700, 3000, 0.6, 0.07, { q: 3, attack: 0.025 }); k.clack(0.05, 1200, 0.7); }, { room: 0.05 }),
  boltHome: sound(0.25, -17, (k) => { k.clack(0, 980, 1.3); k.clack(0.014, 1900, 0.6); k.thump(0, 200, 70, 0.9, 0.08); }, { room: 0.08 }),
  shell: sound(0.2, -20, (k) => { k.hiss(0, 'bandpass', 900, 1500, 0.4, 0.05, { q: 2, attack: 0.02 }); k.clack(0.035, 1150, 1); k.thump(0.035, 160, 80, 0.8, 0.06); }, { takes: 3, room: 0.05 }),
  ready: sound(0.2, -24, (k) => { k.clack(0, 1450, 0.8); k.thump(0, 150, 70, 0.7, 0.08); }, { room: 0.06 }),
  charged: sound(0.35, -23, (k) => { k.hiss(0, 'bandpass', 700, 2600, 0.6, 0.08, { q: 2, attack: 0.06 }); k.clack(0.075, 800, 1); k.thump(0.075, 140, 60, 0.9, 0.1); }, { room: 0.08 }),

  // ---------- Hitting things ----------
  hit: sound(0.16, -20, (k) => { k.crack(0, 0.8, 0.012); k.hiss(0, 'bandpass', 1700, 600, 1.6, 0.05, { q: 1.2 }); k.thump(0, 260, 85, 1.2, 0.07); }, { drive: 3.5, takes: 4, room: 0.04, wander: 0.06 }),
  crit: sound(0.4, -16, (k) => { k.crack(0, 1.4, 0.02); k.hiss(0, 'bandpass', 2300, 700, 1.7, 0.07); k.thump(0, 230, 60, 1.6, 0.12); k.metal(0, 610, 0.42, 0.45); }, { drive: 3.5, takes: 3, room: 0.14, wander: 0.05 }),
  pop: sound(0.7, -14, (k) => { // a kill
    k.crack(0, 1.4, 0.03); k.hiss(0, 'lowpass', 3200, 240, 2, 0.2, { over: 0.1 }); k.thump(0, 170, 36, 2.2, 0.28);
    k.wet(0.015, 1, 0.3, 11); k.clack(0.02, 430, 0.35);
  }, { drive: 3.5, takes: 4, room: 0.16, wander: 0.06 }),
  swing: sound(0.35, -22, (k) => { k.whoosh(0, 350, 1300, 1.4, 0.06, 0.15, 1); k.whoosh(0.02, 140, 320, 1.6, 0.05, 0.14, 1); }, { takes: 2, room: 0.05 }),
  punch: sound(0.55, -11, (k) => {
    k.crack(0, 1.6, 0.03); k.hiss(0, 'lowpass', 2600, 300, 2.2, 0.13, { over: 0.07 }); k.thump(0, 165, 34, 2.8, 0.3);
    k.wet(0, 0.7, 0.09, 4); k.metal(0, 240, 0.35, 0.35);
  }, { drive: 4, takes: 2, room: 0.18 }),
  // The other fists, see fists.js. reaped: the scythe goes through someone. windup: a heavy mitt on its way.
  reaped: sound(0.6, -11, (k) => { k.crack(0, 1.5, 0.025); k.metal(0, 880, 0.8, 0.35); k.wet(0, 1.3, 0.14, 7); k.thump(0, 150, 40, 2.4, 0.22); k.hiss(0, 'bandpass', 3800, 1200, 1, 0.12, { q: 1.6 }); }, { drive: 3.8, takes: 3, room: 0.18 }),
  windup: sound(0.5, -17, (k) => { k.whoosh(0, 130, 700, 2.2, 0.16, 0.1, 1); k.growl(0, 48, 120, 0.9, 0.08, { cut: 500, cutTo: 1500, rough: 23, attack: 0.16 }); }, { drive: 3, takes: 2, room: 0.1 }),
  thunder: sound(1.3, -8, (k) => { k.crack(0, 2.4, 0.05); k.crack(0.05, 1.4, 0.05); k.thump(0, 130, 26, 3.4, 0.55); k.hiss(0, 'lowpass', 4200, 140, 2.4, 0.6, { over: 0.4 }); k.metal(0, 190, 0.5, 0.5); }, { drive: 4.6, takes: 2, room: 0.34 }),
  slap: sound(0.25, -15, (k) => { k.crack(0, 1.9, 0.018); k.hiss(0, 'bandpass', 1900, 800, 1.3, 0.045); k.thump(0, 260, 95, 1.2, 0.06); }, { drive: 3.8, takes: 5, room: 0.12, wander: 0.09 }),
  chomp: sound(0.45, -12, (k) => { k.crack(0, 1.4, 0.02); k.clack(0, 340, 1.2); k.clack(0.02, 520, 0.8); k.wet(0.02, 1.5, 0.16, 8); k.thump(0, 170, 45, 2.3, 0.18); }, { drive: 4, takes: 3, room: 0.14 }),
  gulp: sound(0.7, -13, (k) => { k.wet(0.05, 1.4, 0.18, 6); k.voice(0.08, 150, 70, 1.2, 0.2, { mouth: [360, 800, 2100], rough: 27, attack: 0.03 }); k.thump(0.22, 90, 150, 1.8, 0.14); }, { drive: 3.4, takes: 2, room: 0.1 }),
  spit: sound(0.6, -12, (k) => { k.crack(0, 1.2, 0.02); k.wet(0, 1.5, 0.1, 6); k.hiss(0, 'bandpass', 1500, 500, 1.6, 0.12); k.thump(0, 200, 48, 2.2, 0.18); k.voice(0, 190, 110, 0.9, 0.12, { mouth: [620, 1100, 2400], rough: 37, attack: 0.01 }); }, { drive: 3.8, takes: 2, room: 0.14 }),
  uppercut: sound(0.7, -10, (k) => { k.crack(0, 1.8, 0.03); k.thump(0, 70, 210, 2.4, 0.2); k.thump(0, 160, 36, 2.4, 0.26); k.hiss(0, 'lowpass', 2800, 400, 1.8, 0.12); k.whoosh(0.04, 300, 2000, 1.2, 0.08, 0.16); }, { drive: 4, takes: 2, room: 0.2 }),
  spring: sound(0.6, -15, (k) => { k.clack(0, 700, 1); for (let i = 0; i < 6; i++) k.metal(i * 0.032, 420 + i * 95, 0.32, 0.09); k.whoosh(0, 400, 1800, 1.3, 0.05, 0.12); k.thump(0, 210, 80, 1.3, 0.08); }, { drive: 3.2, takes: 3, room: 0.14 }),
  pigeon: sound(0.6, -14, (k) => { k.crack(0, 0.9, 0.015); k.thump(0, 170, 50, 1.9, 0.16); for (let i = 0; i < 4; i++) k.hiss(0.03 + i * 0.07, 'bandpass', 900, 500, 1.1 - i * 0.2, 0.05, { q: 1.2 }); k.voice(0.02, 330, 250, 0.8, 0.14, { mouth: [500, 900, 2200], rough: 24, attack: 0.02 }); }, { drive: 3.2, takes: 3, room: 0.14 }),
  cooBoom: sound(1, -9, (k) => { k.crack(0, 2, 0.05); k.thump(0, 125, 30, 3, 0.4); k.hiss(0, 'lowpass', 3000, 200, 2, 0.4, { over: 0.2 }); k.hiss(0.05, 'bandpass', 1400, 700, 0.6, 0.25); }, { drive: 4.2, takes: 2, room: 0.26 }),
  shoved: sound(0.4, -17, (k) => { k.hiss(0, 'lowpass', 900, 200, 1.6, 0.16); k.thump(0, 120, 42, 1.8, 0.2); k.whoosh(0.01, 500, 200, 0.7, 0.03, 0.2); }, { takes: 2 }),
  clang: sound(0.8, -18, (k) => { k.crack(0, 1.6, 0.025); k.hiss(0, 'bandpass', 1300, 900, 1.2, 0.07); k.metal(0, 395, 0.8, 0.7); k.thump(0, 180, 70, 0.7, 0.09); }, { drive: 2.8, takes: 3, room: 0.24, wander: 0.07 }),
  // The Atom Blossom: it lands, it counts, it goes off. nukeReady is the gun telling you it is full at last.
  nukeReady: sound(1.3, -13, (k) => { k.clack(0, 380, 1.2); k.thump(0, 95, 34, 2, 0.3); k.growl(0.05, 46, 92, 1, 0.5, { cut: 500, cutTo: 1500, rough: 17, depth: 0.7, attack: 0.3, hold: 0.2 }); k.clack(0.55, 300, 1.3); k.metal(0.55, 150, 0.6, 0.8); }, { drive: 3.5, room: 0.25, wander: 0 }),
  nukeArm: sound(1, -11, (k) => { k.crack(0, 1.4, 0.03); k.thump(0, 110, 30, 2.6, 0.4); k.metal(0, 120, 0.9, 0.9); k.clack(0.16, 340, 1.1); }, { drive: 3.5, room: 0.25 }),
  nukeTick: sound(0.95, -10, (k) => { k.growl(0, 196, 188, 1.2, 0.2, { cut: 1700, cutTo: 900, rough: 43, depth: 0.7, attack: 0.02, hold: 0.32 }); k.growl(0, 98, 94, 1, 0.2, { cut: 900, rough: 21, depth: 0.6, attack: 0.02, hold: 0.32 }); k.clack(0, 420, 0.9); k.thump(0, 90, 40, 1.4, 0.2); }, { drive: 4.5, room: 0.3, wander: 0 }), // an old air raid horn
  nukeSuck: sound(1.05, -9, (k) => { k.whoosh(0, 140, 2600, 2.2, 0.9, 0.06, 1); k.growl(0, 40, 170, 1.4, 0.05, { cut: 300, cutTo: 2600, rough: 29, depth: 0.8, attack: 0.9 }); k.clack(0, 420, 0.7); }, { drive: 4, room: 0.1, wander: 0 }), // all the air rushes in, then nothing
  nukeBoom: sound(6.5, -4, (k) => {
    k.crack(0, 3.4, 0.2); k.crack(0.9, 2, 0.1); k.thump(0.9, 90, 22, 3, 1.4); k.hiss(0, 'lowpass', 7000, 60, 3.4, 4.4, { over: 1.8, hold: 0.15 }); k.thump(0, 105, 19, 3.4, 2.6); k.thump(0.35, 62, 17, 2.8, 3.4);
    k.growl(0.1, 44, 21, 1.4, 3, { cut: 420, cutTo: 90, rough: 9, depth: 0.7, attack: 0.15, hold: 0.8 });
    for (let i = 0; i < 26; i++) k.hiss(some(0.5, 4.2), 'bandpass', some(200, 1500), 160, some(0.15, 0.5), 0.14);
  }, { drive: 5.5, room: 0.45, wander: 0 }),
  boom: sound(1.8, -9, (k) => {
    k.crack(0, 2, 0.06); k.hiss(0, 'lowpass', 4200, 110, 3, 0.95, { over: 0.4 }); k.thump(0, 120, 26, 3, 0.75);
    for (let i = 0; i < 9; i++) k.hiss(some(0.08, 0.75), 'bandpass', some(500, 2400), 400, some(0.1, 0.4), 0.06); // bits coming down
  }, { drive: 5, takes: 3, room: 0.34 }),

  // ---------- You ----------
  jump: sound(0.25, -26, (k) => { k.hiss(0, 'lowpass', 700, 260, 1, 0.06); k.whoosh(0, 420, 1100, 0.8, 0.04, 0.12); k.thump(0, 130, 65, 0.8, 0.07); }, { takes: 3, room: 0.04, wander: 0.05 }),
  land: sound(0.25, -25, (k) => { k.hiss(0, 'lowpass', 900, 220, 1.4, 0.07); k.thump(0, 120, 50, 1.2, 0.09); k.clack(0.006, 520, 0.16); }, { takes: 3, room: 0.06, wander: 0.05 }),
  landHard: sound(0.7, -14, (k) => { k.crack(0, 0.7, 0.03); k.hiss(0, 'lowpass', 1500, 140, 2.4, 0.26); k.thump(0, 105, 32, 2.4, 0.34); k.clack(0.01, 340, 0.4); }, { drive: 3.5, takes: 2, room: 0.22 }),
  slide: sound(0.7, -25, (k) => { k.hiss(0, 'bandpass', 2100, 800, 1, 0.45, { q: 0.9, attack: 0.03 }); k.hiss(0, 'bandpass', 420, 260, 1, 0.4, { q: 2, attack: 0.02 }); k.growl(0, 210, 120, 0.12, 0.35, { cut: 1800, rough: 47, depth: 0.9 }); }, { takes: 2 }),
  pad: sound(0.9, -14, (k) => { // a piston lets go
    k.clack(0, 460, 1); k.thump(0, 110, 34, 2.4, 0.3); k.hiss(0, 'lowpass', 2600, 300, 1.4, 0.16); k.metal(0, 170, 0.5, 0.5);
    k.whoosh(0.02, 260, 1500, 1.3, 0.12, 0.4, 0.9); k.growl(0.01, 62, 118, 0.5, 0.3, { cut: 700, rough: 23 });
  }, { drive: 3, takes: 2, room: 0.22 }),
  burn: sound(0.6, -17, (k) => { k.hiss(0, 'highpass', 3600, 1800, 0.8, 0.35, { attack: 0.008 }); k.hiss(0, 'lowpass', 700, 200, 1.6, 0.25, { attack: 0.01 }); for (let i = 0; i < 12; i++) k.crack(some(0, 0.35), some(0.4, 1.2), 0.008); }, { drive: 3, takes: 3 }),
  hurt: sound(0.45, -14, (k) => { k.crack(0, 0.8, 0.02); k.hiss(0, 'lowpass', 1700, 250, 2, 0.13); k.thump(0, 135, 40, 2.2, 0.2); k.growl(0, 150, 62, 0.6, 0.16, { cut: 1300, cutTo: 300, attack: 0.003, rough: 53 }); }, { drive: 4.5, takes: 3, room: 0.1 }),
  oopsie: sound(1.7, -12, (k) => { // the power goes out
    k.crack(0, 1.4, 0.04); k.thump(0, 125, 28, 2.6, 0.5); k.metal(0, 160, 0.6, 1); k.hiss(0, 'lowpass', 2600, 120, 1.6, 0.5);
    k.growl(0.02, 220, 26, 1, 1.1, { cut: 2600, cutTo: 120, rough: 19, depth: 0.6, attack: 0.004 });
  }, { drive: 4, room: 0.35, wander: 0 }),

  // ---------- Enemies ----------
  arrive: sound(0.9, -18, (k) => { k.hiss(0, 'bandpass', 260, 1500, 1.2, 0.12, { q: 1.4, attack: 0.2 }); k.growl(0, 48, 92, 0.6, 0.12, { cut: 900, rough: 27, attack: 0.2 }); k.crack(0.2, 1, 0.03); k.thump(0.2, 130, 34, 2.2, 0.3); k.metal(0.2, 205, 0.4, 0.5); }, { drive: 3.5, takes: 3, room: 0.24 }),
  zoom: sound(0.5, -18, (k) => { k.growl(0, 135, 310, 0.9, 0.22, { cut: 1500, cutTo: 3200, rough: 61, attack: 0.02 }); k.whoosh(0, 600, 2100, 0.9, 0.07, 0.22); k.clack(0, 900, 0.4); }, { drive: 5, takes: 3 }),
  bite: sound(0.35, -14, (k) => { k.clack(0, 720, 1.1); k.crack(0, 1.2, 0.02); k.wet(0.01, 1, 0.08, 4); k.thump(0, 190, 55, 1.6, 0.12); k.growl(0, 170, 80, 0.5, 0.12, { cut: 1500, rough: 57, attack: 0.004 }); }, { drive: 4, takes: 3 }),
  charge: sound(0.75, -18, (k) => { // a coil under load: this is your warning
    k.growl(0, 95, 270, 0.7, 0.07, { cut: 500, cutTo: 3400, rough: 44, depth: 0.8, attack: 0.5 }); k.hiss(0, 'bandpass', 700, 3800, 0.6, 0.07, { q: 4, attack: 0.5 }); k.clack(0, 850, 0.35);
  }, { drive: 4, takes: 2 }),
  spit: sound(0.35, -17, (k) => { k.crack(0, 1, 0.018); k.hiss(0, 'bandpass', 1500, 380, 1.8, 0.12, { q: 1.3 }); k.thump(0, 240, 60, 1.5, 0.13); k.tone(0, 'sawtooth', 420, 85, 0.45, 0.12); }, { drive: 4.5, takes: 4, wander: 0.05 }),
  pip: sound(0.14, -24, (k) => { k.crack(0, 0.7, 0.01); k.hiss(0, 'bandpass', 1200, 500, 1.4, 0.05, { q: 1.6 }); k.thump(0, 230, 85, 1.1, 0.06); }, { drive: 4, takes: 4, room: 0.04, wander: 0.05 }),
  whirr: sound(0.95, -18, (k) => { // a gun drum running up to speed
    k.growl(0, 42, 165, 0.9, 0.1, { cut: 600, cutTo: 2600, rough: 36, depth: 0.7, attack: 0.65 });
    for (let t = 0, gap = 0.12; t < 0.68; t += gap, gap = Math.max(0.028, gap * 0.82)) k.clack(t, 1100, 0.35 + t * 0.5);
  }, { drive: 3.5, takes: 2 }),
  aimed: sound(0.45, -14, (k) => { k.clack(0, 1900, 1.2); k.metal(0, 640, 0.5, 0.35); k.growl(0.02, 210, 330, 0.6, 0.06, { cut: 2600, rough: 70, depth: 0.8, attack: 0.02, hold: 0.22 }); }, { drive: 4, takes: 2, wander: 0 }), // the laser has stopped moving: now
  slug: sound(1.1, -11, (k) => { k.crack(0, 2, 0.04); k.hiss(0, 'lowpass', 5200, 260, 2.4, 0.3); k.thump(0, 170, 32, 2.6, 0.35); k.metal(0, 210, 0.5, 0.6); }, { drive: 5, takes: 2, room: 0.34 }),
  hook: sound(0.8, -14, (k) => { k.crack(0, 1.2, 0.03); k.thump(0, 140, 45, 1.8, 0.18); k.whoosh(0, 380, 1500, 1, 0.08, 0.3); for (let i = 0; i < 9; i++) k.clack(0.04 + i * 0.045, 700 + (i % 3) * 130, 0.45); }, { drive: 4, takes: 2 }), // and the chain after it
  quake: sound(1.4, -10, (k) => { k.crack(0, 1.6, 0.05); k.hiss(0, 'lowpass', 2400, 110, 2.6, 0.6, { over: 0.3 }); k.thump(0, 105, 25, 3, 0.7); for (let i = 0; i < 7; i++) k.hiss(some(0.08, 0.6), 'bandpass', some(300, 1300), 260, some(0.2, 0.5), 0.07); }, { drive: 4.5, takes: 2, room: 0.3 }),
  mend: sound(0.7, -21, (k) => { k.growl(0, 72, 118, 0.8, 0.15, { cut: 900, cutTo: 2300, rough: 23, depth: 0.7, attack: 0.18, hold: 0.12 }); k.clack(0, 620, 0.5); k.wet(0.1, 0.5, 0.3, 5); }, { drive: 3, takes: 2 }),
  hiss: sound(0.6, -13, (k) => { k.hiss(0, 'bandpass', 3400, 1700, 1.8, 0.1, { q: 1.2, attack: 0.05, hold: 0.28 }); k.growl(0, 88, 140, 0.7, 0.1, { cut: 1200, rough: 34, attack: 0.05, hold: 0.25 }); k.clack(0, 1300, 0.8); }, { drive: 4, takes: 2, wander: 0.05 }), // it is right next to you
  lock: sound(0.55, -20, (k) => { for (let i = 0; i < 3; i++) { k.clack(i * 0.17, 1500, 1); k.tone(i * 0.17, 'square', 185, 185, 0.4, 0.02, { hold: 0.05 }); } }, { drive: 3.5, takes: 2 }),
  launch: sound(0.6, -17, (k) => { k.crack(0, 1, 0.03); k.thump(0, 150, 45, 1.6, 0.16); k.hiss(0, 'bandpass', 500, 2300, 1.4, 0.32, { attack: 0.03, q: 0.9 }); k.growl(0.01, 80, 130, 0.4, 0.25, { cut: 1500, rough: 49 }); }, { drive: 4, takes: 3, wander: 0.05 }),
  gulp: sound(1, -17, (k) => { k.voice(0, 46, 74, 0.8, 0.12, { mouth: [260, 520, 1100], shut: 1.5, rough: 17, attack: 0.5, hold: 0.15 }); k.wet(0.05, 0.7, 0.65, 11); }, { drive: 3.5, takes: 2 }),
  split: sound(0.5, -16, (k) => { k.crack(0, 1.4, 0.03); k.wet(0, 1.1, 0.16, 8); k.hiss(0, 'bandpass', 2600, 600, 1.2, 0.15); k.thump(0, 160, 45, 1.6, 0.18); k.metal(0, 500, 0.25, 0.3); }, { drive: 4, takes: 3 }),
  bash: sound(0.8, -12, (k) => { k.crack(0, 1.3, 0.03); k.hiss(0, 'lowpass', 2200, 220, 2, 0.2); k.thump(0, 135, 34, 2.4, 0.3); k.metal(0, 145, 0.9, 0.7); }, { drive: 4, takes: 2, room: 0.24 }),
  fuse: sound(0.85, -15, (k) => { [0, 0.2, 0.36, 0.49, 0.59].forEach((t, i) => { k.clack(t, 1250 + i * 160, 1); k.tone(t, 'sawtooth', 150 + i * 28, 150 + i * 28, 0.6, 0.03, { hold: 0.04 }); }); k.hiss(0, 'bandpass', 1800, 5200, 0.5, 0.05, { q: 1.5, attack: 0.66 }); }, { drive: 4.5, takes: 2 }),
  lob: sound(0.6, -15, (k) => { k.thump(0, 115, 40, 2.4, 0.24); k.hiss(0, 'lowpass', 1500, 220, 1.8, 0.2); k.wet(0.01, 0.6, 0.14, 5); k.whoosh(0.03, 280, 700, 0.7, 0.08, 0.28); }, { drive: 3.5, takes: 3, room: 0.18, wander: 0.05 }),

  // ---------- Bosses ----------
  alarm: sound(1.3, -13, (k) => { // a siren as old as the pit
    for (let i = 0; i < 4; i++) { const f = i % 2 ? 98 : 131; k.growl(i * 0.27, f, f * 0.98, 0.9, 0.06, { cut: 1900, rough: 13, depth: 0.25, attack: 0.012, hold: 0.17 }); k.clack(i * 0.27, 380, 0.4); }
  }, { drive: 6, room: 0.4, wander: 0 }),
  beam: sound(3.6, -10, (k) => {
    k.crack(0, 2, 0.08); k.thump(0, 95, 26, 2.6, 0.7);
    k.hiss(0, 'lowpass', 2600, 1300, 1.5, 0.35, { attack: 0.05, hold: 2.85 }); k.hiss(0, 'bandpass', 420, 300, 1.4, 0.35, { attack: 0.05, hold: 2.85, q: 1.2 });
    k.growl(0, 58, 47, 1.3, 0.35, { cut: 1500, cutTo: 800, rough: 21, depth: 0.7, attack: 0.05, hold: 2.85 }); k.growl(0, 173, 139, 0.4, 0.35, { cut: 2200, rough: 33, depth: 0.9, attack: 0.08, hold: 2.8 });
  }, { drive: 5, room: 0.3, wander: 0 }),
  swoosh: sound(1.7, -13, (k) => { k.whoosh(0, 160, 620, 2.2, 0.75, 0.75, 0.9); k.whoosh(0.1, 500, 1500, 0.6, 0.7, 0.6); k.growl(0, 34, 66, 0.8, 0.5, { cut: 420, rough: 15, attack: 0.7 }); }, { drive: 3, room: 0.3 }),
  slam: sound(2.2, -7, (k) => {
    k.crack(0, 2, 0.06); k.hiss(0, 'lowpass', 3200, 90, 3, 1.1, { over: 0.45 }); k.thump(0, 92, 22, 3.4, 1.1); k.thump(0.02, 190, 48, 1.6, 0.25); k.metal(0, 88, 0.8, 1.3);
    for (let i = 0; i < 12; i++) k.hiss(some(0.1, 1), 'bandpass', some(300, 1500), 260, some(0.15, 0.5), 0.09);
  }, { drive: 5, takes: 2, room: 0.42 }),
  rumble: sound(3.4, -13, (k) => {
    k.hiss(0, 'lowpass', 130, 230, 3, 0.8, { attack: 0.7, hold: 1.4 }); k.tone(0, 'sine', 31, 44, 1.6, 0.8, { attack: 0.6, hold: 1.4 }); k.growl(0, 37, 49, 0.9, 0.8, { cut: 260, rough: 9, depth: 0.8, attack: 0.7, hold: 1.3 });
    for (let i = 0; i < 16; i++) k.hiss(some(0.2, 2.4), 'bandpass', some(200, 900), 180, some(0.2, 0.7), some(0.05, 0.16));
  }, { drive: 3.5, room: 0.3 }),
  roar: sound(2.9, -8, (k) => { k.voice(0, 88, 41, 1.3, 1.2, { mouth: [390, 860, 2100], shut: 0.55, rough: 33, attack: 0.13, hold: 0.75 }); k.growl(0, 44, 27, 1.1, 1.2, { cut: 900, cutTo: 240, rough: 18, depth: 0.8, attack: 0.1, hold: 0.7 }); }, { drive: 5.5, takes: 2, room: 0.45 }),
  breach: sound(1.6, -11, (k) => { k.hiss(0, 'lowpass', 3600, 260, 2.4, 0.8, { attack: 0.03 }); k.thump(0, 85, 27, 2.6, 0.6); k.wet(0.05, 0.8, 0.8, 18); k.growl(0, 52, 34, 0.7, 0.6, { cut: 500, rough: 17 }); }, { drive: 3.5, takes: 2, room: 0.34 }),
  chomp: sound(1, -8, (k) => { k.crack(0, 1.8, 0.03); k.clack(0, 290, 1.4); k.clack(0.045, 410, 0.8); k.thump(0, 125, 30, 3, 0.42); k.wet(0.02, 1.4, 0.32, 12); k.growl(0.02, 92, 40, 0.9, 0.36, { cut: 1100, cutTo: 260, rough: 29 }); }, { drive: 5, takes: 2, room: 0.26 }),
  horn: sound(2, -12, (k) => { for (const f of [49, 58.3, 73.4]) k.growl(0, f, f * 0.96, 0.6, 0.7, { cut: 500, cutTo: 1300, rough: 11, depth: 0.25, attack: 0.09, hold: 0.7 }); k.hiss(0, 'bandpass', 500, 380, 0.7, 0.7, { attack: 0.1, hold: 0.6 }); k.thump(0, 90, 30, 1.8, 0.5); }, { drive: 5.5, room: 0.45, wander: 0 }),
  inhale: sound(4, -12, (k) => { k.hiss(0, 'bandpass', 260, 900, 2.4, 0.3, { q: 1.3, attack: 0.9, hold: 2.4 }); k.hiss(0, 'bandpass', 900, 2700, 0.8, 0.3, { q: 1.6, attack: 1.4, hold: 1.9 }); k.voice(0, 34, 61, 0.7, 0.3, { mouth: [240, 610, 1500], shut: 1.7, rough: 14, attack: 0.9, hold: 2.4 }); }, { drive: 4, room: 0.32, wander: 0 }),
  gurgle: sound(1.1, -13, (k) => { k.voice(0, 62, 43, 0.9, 0.3, { mouth: [230, 480, 1000], shut: 0.8, rough: 12, attack: 0.08, hold: 0.45 }); k.wet(0, 1.1, 0.75, 20); }, { drive: 4, takes: 2, room: 0.24 }),
  gag: sound(1.3, -10, (k) => { for (let i = 0; i < 4; i++) { k.voice(i * 0.19, 105 - i * 12, 48, 1, 0.12, { mouth: [360, 840, 1900], shut: 0.5, rough: 27, attack: 0.02, hold: 0.04 }); k.wet(i * 0.19, 1, 0.12, 4); } }, { drive: 5, room: 0.3 }),
  screech: sound(2.6, -9, (k) => { k.voice(0, 265, 83, 1, 1, { mouth: [760, 1650, 3100], shut: 0.45, rough: 52, attack: 0.05, hold: 0.6 }); k.growl(0, 61, 34, 1.1, 1, { cut: 1000, cutTo: 260, rough: 26, depth: 0.8, attack: 0.06, hold: 0.6 }); }, { drive: 6, takes: 2, room: 0.45 }),

  // ---------- The nightmare and The Oopsie ----------
  slip: sound(3.2, -10, (k) => { // the ground goes, and the lights with it
    k.crack(0, 2, 0.05); k.thump(0, 140, 24, 3, 0.9); k.growl(0, 240, 21, 1.1, 1.7, { cut: 3000, cutTo: 90, rough: 37, depth: 0.9, attack: 0.005 }); k.metal(0, 118, 0.8, 1.5);
    k.hiss(0.05, 'lowpass', 3600, 90, 1.8, 1.2); k.voice(0.5, 74, 38, 0.5, 0.9, { mouth: [330, 760, 1800], attack: 0.4, hold: 0.3 });
  }, { drive: 5, room: 0.45, wander: 0 }),
  touch: sound(2.6, -11, (k) => { // gold on the outside, rotten inside
    k.metal(0, 392, 0.8, 1.6); k.metal(0.09, 587, 0.5, 1.2); k.crack(0, 0.8, 0.02); k.hiss(0.2, 'bandpass', 300, 2400, 1, 0.08, { q: 1.5, attack: 0.55 });
    k.crack(0.8, 2, 0.05); k.thump(0.8, 125, 25, 3, 0.8); k.growl(0.8, 82, 33, 1, 0.9, { cut: 1700, cutTo: 200, rough: 23, attack: 0.005 }); k.wet(0.82, 1.1, 0.5, 14);
  }, { drive: 4, room: 0.42, wander: 0 }),
  blink: sound(0.32, -18, (k) => { k.hiss(0, 'bandpass', 900, 4200, 1.3, 0.03, { q: 1.6, attack: 0.05 }); k.crack(0.055, 1.5, 0.018); k.thump(0.055, 210, 55, 1.5, 0.12); k.growl(0.055, 310, 90, 0.7, 0.1, { cut: 3200, cutTo: 500, rough: 91, depth: 1, attack: 0.002 }); }, { drive: 4.5, takes: 4, room: 0.18, wander: 0.06 }),
  glint: sound(0.55, -16, (k) => { k.crack(0, 1, 0.012); k.metal(0, 1240, 1, 0.55); k.metal(0.02, 1655, 0.5, 0.4); k.hiss(0, 'bandpass', 5200, 3800, 0.6, 0.1, { q: 3 }); }, { drive: 2.6, takes: 3, room: 0.24, wander: 0.03 }),
  slice: sound(0.6, -12, (k) => { k.whoosh(0, 700, 4600, 2, 0.025, 0.14, 1); k.crack(0.01, 1.2, 0.03); k.metal(0.015, 880, 0.5, 0.45); k.thump(0, 170, 45, 1.6, 0.14); k.growl(0, 260, 120, 0.5, 0.12, { cut: 3400, cutTo: 700, rough: 79, attack: 0.004 }); }, { drive: 4, takes: 3, room: 0.2, wander: 0.05 }),
  sliced: sound(0.55, -12, (k) => { k.crack(0, 1.8, 0.03); k.wet(0, 1.5, 0.18, 9); k.hiss(0, 'bandpass', 3100, 700, 1.6, 0.1); k.thump(0, 170, 38, 2.2, 0.24); k.metal(0, 690, 0.35, 0.3); }, { drive: 4, takes: 3, room: 0.14 }),
  shriek: sound(2.5, -9, (k) => { // two throats, and one of them is a machine
    k.voice(0, 330, 118, 0.9, 0.9, { mouth: [820, 1750, 3300], shut: 0.5, rough: 61, attack: 0.03, hold: 0.55 }); k.voice(0.03, 347, 97, 0.6, 0.9, { mouth: [640, 1380, 2900], shut: 0.6, rough: 23, attack: 0.05, hold: 0.5 });
    k.growl(0, 66, 30, 1, 1, { cut: 1300, cutTo: 260, rough: 29, depth: 0.9, attack: 0.03, hold: 0.5 }); k.metal(0, 233, 0.5, 1.4);
  }, { drive: 6, takes: 2, room: 0.45 }),
  snap: sound(2.4, -8, (k) => { for (const [t, p] of [[0, 610], [0.07, 480], [0.11, 760]]) { k.crack(t, 2, 0.03); k.metal(t, p, 0.6, 0.5); } k.wet(0.02, 1.2, 0.3, 12); k.crack(0.3, 2, 0.06); k.thump(0.3, 130, 23, 3.4, 1); k.chord(0.3, 73.4, 1, 1.4, { hold: 0.3, cut: 3600 }); k.hiss(0.3, 'lowpass', 4600, 120, 2.2, 0.8, { over: 0.35 }); }, { drive: 6, room: 0.45, wander: 0 }),
  bloom: sound(0.6, -14, (k) => { k.crack(0, 1.2, 0.02); k.hiss(0, 'bandpass', 700, 2900, 1.4, 0.16, { q: 1.1, attack: 0.01 }); k.thump(0, 180, 60, 1.6, 0.16); k.wet(0, 0.7, 0.1, 6); k.metal(0, 466, 0.3, 0.4); }, { drive: 3.8, takes: 3, room: 0.2, wander: 0.05 }),
  thornshot: sound(0.45, -14, (k) => { k.crack(0, 1.8, 0.025); k.whoosh(0, 3400, 900, 1.4, 0.008, 0.16); k.thump(0, 220, 58, 1.7, 0.12); k.metal(0, 980, 0.35, 0.25); }, { drive: 4.5, takes: 4, room: 0.18, wander: 0.05 }),
  guardUp: sound(0.8, -13, (k) => { for (let i = 0; i < 8; i++) k.clack(i * 0.028, 820 + i * 70, 0.7); k.metal(0.24, 311, 0.9, 0.7); k.thump(0.24, 130, 42, 2, 0.24); }, { drive: 3.5, room: 0.22, wander: 0 }),
  // One word, with the meaning taken out.
  babble: sound(0.26, -19, (k) => { const f = some(105, 165), open = some(0.8, 1.5); k.voice(0, f, f * some(0.72, 1.15), 1, 0.05, { mouth: [430 * open, 1150 * open, 2500], shut: some(0.6, 1.4), rough: some(24, 70), attack: 0.018, hold: some(0.03, 0.08) }); if (Math.random() < 0.5) k.crack(0, 0.7, 0.012); if (Math.random() < 0.35) k.hiss(some(0.03, 0.09), 'bandpass', 3400, 3000, 1, 0.03, { q: 3 }); }, { drive: 4.5, takes: 12, room: 0.22, wander: 0.05 }),
  babbleLoud: sound(0.38, -12, (k) => { const f = some(190, 270), open = some(1.1, 1.7); k.voice(0, f, f * some(0.55, 0.8), 1.2, 0.09, { mouth: [520 * open, 1250 * open, 2900], shut: some(0.6, 1), rough: some(45, 90), attack: 0.012, hold: 0.1 }); k.growl(0, f / 3, f / 4, 0.8, 0.12, { cut: 1500, rough: 41, attack: 0.008, hold: 0.08 }); k.crack(0, 1, 0.02); }, { drive: 6.5, takes: 6, room: 0.32, wander: 0.05 }),
  // The gardener from Tel Aviv: small, warm and pleased with himself
  mutter: sound(0.2, -23, (k) => { const f = some(190, 280), open = some(0.85, 1.35); k.voice(0, f, f * some(0.85, 1.3), 0.9, 0.04, { mouth: [560 * open, 1500 * open, 2700], shut: some(0.75, 1.3), rough: some(18, 30), attack: 0.014, hold: some(0.025, 0.06) }); if (Math.random() < 0.3) k.crack(0, 0.3, 0.008); }, { drive: 2.2, takes: 12, room: 0.1, wander: 0.07 }),
  // One note of his whistle (whistle.js): nearly clean, with breath in it. The Far ones are what is left of it across the map.
  whistle: sound(0.42, -19, (k) => whistled(k, 0.1), { drive: 1.1, takes: 3, room: 0.22, wander: 0.004 }),
  whistleLong: sound(0.85, -19, (k) => whistled(k, 0.3), { drive: 1.1, takes: 3, room: 0.22, wander: 0.004 }),
  whistleFar: sound(0.5, -17, (k) => whistled(k, 0.1, 0.03), { drive: 1.1, takes: 3, room: 1.1, wander: 0.007 }),
  whistleFarLong: sound(0.95, -17, (k) => whistled(k, 0.32, 0.03), { drive: 1.1, takes: 3, room: 1.1, wander: 0.007 }),
  // And the same one when he has stopped being pleased with anything. Then the light going, and the static he leaves in.
  roarLow: sound(0.9, -10, (k) => { k.voice(0, some(58, 66), 44, 1.3, 0.34, { mouth: [360, 840, 1900], shut: 0.6, rough: 27, attack: 0.02, hold: 0.16 }); k.thump(0, 78, 30, 2.2, 0.3); k.hiss(0, 'bandpass', 1800, 700, 0.8, 0.2); }, { drive: 5, takes: 3, room: 0.2 }),
  watercan: sound(0.24, -23, (k) => { k.hiss(0, 'bandpass', 2400, 1700, 0.9, 0.1, { q: 0.9, attack: 0.01, hold: 0.04 }); k.wet(0, 0.8, 0.09, 5); k.thump(0, 190, 90, 0.7, 0.06); }, { drive: 2.6, takes: 4, room: 0.08, wander: 0.07 }),
  // Something with thorns comes up out of the ground.
  thorns: sound(0.4, -21, (k) => { k.crack(0, 1.1, 0.014); k.hiss(0, 'bandpass', 900, 2600, 1.2, 0.09, { q: 1.4 }); k.thump(0, 150, 60, 1.3, 0.1); k.clack(0.02, some(500, 760), 0.6); }, { drive: 3.6, takes: 4, room: 0.1, wander: 0.08 }),
  mutterLow: sound(0.5, -15, (k) => { const f = some(68, 84); k.voice(0, f, f * 0.86, 1, 0.14, { mouth: [330, 820, 2100], shut: 0.7, rough: some(9, 15), attack: 0.03, hold: 0.09 }); k.hiss(0, 'bandpass', 2300, 1700, 0.35, 0.09, { q: 2, attack: 0.03 }); }, { drive: 3.6, takes: 5, room: 0.4, wander: 0.04 }),
  lightsout: sound(1.4, -13, (k) => { k.clack(0, 520, 1.3); k.thump(0, 88, 27, 2.6, 0.5); k.growl(0.02, 60, 22, 0.8, 0.6, { cut: 420, cutTo: 90, rough: 11 }); }, { drive: 3, room: 0.7 }),
  static: sound(0.42, -14, (k) => { for (let i = 0; i < 9; i++) k.crack(some(0, 0.3), some(0.5, 1.2), 0.012); k.hiss(0, 'highpass', 1400, 2600, 1.5, 0.05, { attack: 0.004, hold: 0.31 }); k.hiss(0, 'bandpass', 620, 380, 0.9, 0.05, { q: 1.2, attack: 0.004, hold: 0.31 }); }, { drive: 3.4, takes: 3, room: 0.04 }),
  pour: sound(1.1, -24, (k) => { k.hiss(0, 'bandpass', 2600, 1900, 0.7, 0.15, { q: 0.8, attack: 0.12, hold: 0.6 }); k.hiss(0.1, 'lowpass', 700, 420, 0.9, 0.2, { attack: 0.1, hold: 0.5 }); for (let i = 0; i < 26; i++) { const f = some(420, 1300); k.tone(some(0.12, 0.85), 'sine', f, f * 1.7, some(0.1, 0.35), 0.03); } }, { drive: 1.6, takes: 3, room: 0.12 }),
  // Between the waves (events.js): the bell that opens a stall, a ring you fly through, the machine's lever, a prize, and no prize.
  // The Reaper. Nothing here is loud except the wail: it is what you can only just hear that gets you.
  heartbeat: sound(0.5, -14, (k) => { k.thump(0, 74, 34, 2.4, 0.16); k.thump(0.17, 62, 30, 1.7, 0.2); k.hiss(0, 'lowpass', 210, 90, 0.7, 0.1); k.hiss(0.17, 'lowpass', 180, 80, 0.5, 0.1); }, { drive: 3, takes: 2, room: 0.1, wander: 0.02 }),
  bonecrack: sound(0.5, -13, (k) => { for (const [t, p] of [[0, 640], [0.03, 420], [0.055, 880], [0.1, 510], [0.13, 720]]) { k.crack(t, some(0.8, 1.5), 0.012); k.hiss(t, 'bandpass', p * 2, p, 1.6, 0.03, { q: 2.4 }); } k.thump(0.02, 150, 60, 1.2, 0.08); }, { drive: 4, takes: 4, room: 0.34, wander: 0.08 }),
  // The Hunger. Wet, dry and hollow: teeth, a nose with nothing over it, and a body that is mostly opening.
  gnaw: sound(0.9, -12, (k) => { for (let i = 0; i < 4; i++) { const t = i * 0.2 + some(0, 0.05); k.wet(t, 1.3, 0.14, 7); k.crack(t + 0.05, some(0.8, 1.5), 0.014); k.hiss(t + 0.05, 'bandpass', some(700, 1300), 380, 1.2, 0.05, { q: 2 }); k.thump(t, 130, 55, 0.9, 0.07); } }, { drive: 3.4, takes: 3, room: 0.4, wander: 0.05 }),
  sniff: sound(1.5, -11, (k) => { for (const [t, l] of [[0, 0.1], [0.24, 0.1], [0.5, 0.42]]) { k.hiss(t, 'bandpass', 900, 2600, 1.5, 0.05, { q: 1.9, attack: l, hold: 0.02 }); k.growl(t, 70, 96, 0.5, 0.05, { cut: 700, rough: 31, attack: l }); } }, { drive: 4, takes: 3, room: 0.5, wander: 0.04 }),
  tear: sound(1.4, -9, (k) => { for (let i = 0; i < 22; i++) k.crack(0.02 + i * 0.03 + some(0, 0.02), some(0.5, 1.6), 0.014); k.hiss(0, 'bandpass', 520, 2900, 1.8, 0.2, { q: 1, attack: 0.3, hold: 0.25 }); k.wet(0.05, 2, 0.7, 26); k.thump(0.62, 110, 27, 2.6, 0.5); k.growl(0.1, 54, 38, 0.8, 0.6, { cut: 600, cutTo: 200, rough: 17, attack: 0.1, hold: 0.3 }); }, { drive: 4.4, takes: 2, room: 0.4 }),
  starve: sound(3, -7, (k) => { // all the way up from the bottom of it
    k.voice(0, 118, 640, 0.7, 0.5, { mouth: [520, 1500, 3100], shut: 1.7, rough: 47, attack: 0.5, hold: 0.8 }); k.voice(0.06, 111, 588, 0.6, 0.6, { mouth: [760, 1900, 3600], shut: 1.3, rough: 71, attack: 0.55, hold: 0.8 }); k.voice(0.1, 84, 52, 0.9, 1.1, { mouth: [300, 700, 1700], shut: 0.6, rough: 19, attack: 0.1, hold: 1 });
    k.growl(0, 41, 27, 1.2, 1.2, { cut: 620, cutTo: 160, rough: 13, depth: 0.9, attack: 0.1, hold: 1 }); k.wet(0.3, 1.2, 1.3, 22); k.hiss(0.3, 'bandpass', 2600, 900, 0.9, 0.9, { q: 1.1, attack: 0.3, hold: 0.5 });
  }, { drive: 6, takes: 2, room: 0.6 }),
  retch: sound(0.8, -11, (k) => { k.voice(0, 88, 49, 1, 0.24, { mouth: [430, 900, 2100], shut: 0.7, rough: 29, attack: 0.03, hold: 0.14 }); k.wet(0.06, 2.2, 0.36, 18); k.thump(0.05, 140, 44, 1.6, 0.18); k.hiss(0.05, 'lowpass', 1900, 300, 1.4, 0.24); }, { drive: 4.4, takes: 3, room: 0.3, wander: 0.05 }),
  squelch: sound(0.5, -15, (k) => { k.wet(0, 2.1, 0.2, 13); k.thump(0, 160, 46, 1.8, 0.14); k.hiss(0, 'bandpass', 1300, 380, 1.5, 0.12, { q: 1.1 }); k.crack(0.01, 0.8, 0.02); }, { drive: 3.8, takes: 5, room: 0.2, wander: 0.09 }),
  hush: sound(2.4, -14, (k) => { k.hiss(0, 'bandpass', 3600, 2300, 1.2, 0.6, { q: 1.3, attack: 0.12, hold: 0.6 }); k.voice(0.1, 44, 39, 0.4, 0.8, { mouth: [220, 560, 1400], shut: 0.8, rough: 9, attack: 0.4, hold: 0.7 }); }, { drive: 2.4, room: 0.7, wander: 0 }),
  creak: sound(0.7, -14, (k) => { for (let i = 0; i < 16; i++) k.crack(i * 0.026 + (i % 3) * 0.004, some(0.4, 0.9), 0.008); k.growl(0, 92, 230, 0.6, 0.06, { cut: 1500, rough: 43, attack: 0.3 }); }, { drive: 3.4, takes: 4, room: 0.34, wander: 0.07 }),
  drag: sound(0.8, -11, (k) => { k.whoosh(0, 260, 1700, 2.4, 0.06, 0.34); k.hiss(0, 'lowpass', 1500, 260, 1.8, 0.3, { attack: 0.03, hold: 0.12 }); k.growl(0, 66, 38, 0.8, 0.3, { cut: 700, rough: 23, attack: 0.02 }); for (let i = 0; i < 10; i++) k.clack(some(0, 0.4), some(500, 1200), some(0.1, 0.35)); }, { drive: 3.8, takes: 3, room: 0.26, wander: 0.05 }),
  scuttle: sound(0.8, -10, (k) => { for (let i = 0; i < 11; i++) { const t = i * 0.052; k.clack(t, some(330, 620), 0.9); k.thump(t, 120, 46, 1.5, 0.05); k.wet(t, 0.5, 0.05, 2); } k.growl(0, 78, 142, 0.9, 0.2, { cut: 1300, rough: 37, attack: 0.04, hold: 0.4 }); }, { drive: 4.2, takes: 3, room: 0.24, wander: 0.05 }),
  climb: sound(1, -13, (k) => { k.whoosh(0, 300, 1900, 1.8, 0.05, 0.4); for (let i = 0; i < 7; i++) { k.clack(0.05 + i * 0.07, 420 + i * 40, 0.8 - i * 0.08); k.crack(0.05 + i * 0.07, 0.6, 0.01); } k.metal(0.5, 140, 0.4, 0.5); }, { drive: 3.4, takes: 2, room: 0.5 }),
  whispers: sound(2.6, -18, (k) => { for (let i = 0; i < 15; i++) { const t = some(0, 2), p = some(1500, 3800); k.hiss(t, 'bandpass', p, p * some(0.6, 1.5), some(0.4, 1), some(0.06, 0.16), { q: 3.4, attack: 0.03, hold: some(0, 0.07) }); } k.voice(0, 47, 41, 0.35, 0.9, { mouth: [210, 520, 1400], shut: 0.8, rough: 9, attack: 0.6, hold: 0.9 }); }, { drive: 2.4, takes: 3, room: 0.6, wander: 0.05 }),
  breathing: sound(1.2, -11, (k) => { k.hiss(0, 'bandpass', 700, 1900, 1.4, 0.2, { q: 1.7, attack: 0.18, hold: 0.12 }); k.voice(0.05, 92, 58, 0.9, 0.5, { mouth: [310, 720, 1900], shut: 0.7, rough: 17, attack: 0.08, hold: 0.3 }); }, { drive: 4.5, takes: 2, room: 0.3 }),
  wail: sound(3, -8, (k) => { // everyone he has, at once
    for (const [t, from, to] of [[0, 415, 196], [0.04, 392, 233], [0.1, 587, 277], [0.02, 208, 98]]) k.voice(t, from, to, 0.7, 1.3, { mouth: [700, 1250, 2800], shut: 0.4, rough: 23, attack: 0.16, hold: 0.7 });
    k.growl(0, 52, 29, 1.2, 1.3, { cut: 700, cutTo: 200, rough: 15, depth: 0.9, attack: 0.1, hold: 0.8 }); k.hiss(0, 'bandpass', 1500, 500, 0.8, 1.2, { q: 1.2, attack: 0.2, hold: 0.6 });
  }, { drive: 5, takes: 2, room: 0.6 }),
  gong: sound(2.4, -14, (k) => { k.crack(0, 1, 0.03); k.metal(0, 196, 1.2, 2.2); k.metal(0.01, 131, 0.7, 2.4); k.thump(0, 120, 48, 1.8, 0.35); }, { drive: 2.8, room: 0.35, wander: 0.01 }),
  ringPass: sound(0.6, -14, (k) => { k.crack(0, 1, 0.02); k.whoosh(0, 600, 2400, 1.6, 0.03, 0.25); k.metal(0, 460, 0.7, 0.5); k.thump(0, 150, 50, 1.4, 0.14); }, { drive: 3, takes: 2, room: 0.2, wander: 0.04 }),
  crank: sound(0.9, -13, (k) => { k.clack(0, 520, 1.3); k.thump(0, 140, 50, 1.6, 0.14); for (let i = 0; i < 7; i++) k.clack(0.12 + i * 0.055, 900 + i * 60, 0.5); k.clack(0.56, 380, 1.3); k.metal(0.56, 240, 0.4, 0.4); }, { drive: 3.2, takes: 2, room: 0.14 }),
  candy: sound(1.2, -12, (k) => { k.crack(0, 1.6, 0.04); k.thump(0, 150, 42, 2.2, 0.26); k.metal(0.02, 330, 0.8, 0.8); for (let i = 0; i < 18; i++) k.clack(some(0.05, 0.75), some(900, 2100), some(0.2, 0.6)); }, { drive: 3, room: 0.2 }),
  dud: sound(0.9, -16, (k) => { k.clack(0, 420, 0.9); k.growl(0.03, 120, 52, 1, 0.45, { cut: 900, cutTo: 220, rough: 14, depth: 0.7, attack: 0.02 }); k.wet(0.05, 0.5, 0.3, 5); }, { drive: 3.5, room: 0.12, wander: 0 }),
  sprout: sound(1.1, -13, (k) => { k.hiss(0, 'lowpass', 500, 1500, 1.4, 0.12, { attack: 0.16 }); k.growl(0, 60, 190, 0.7, 0.1, { cut: 900, cutTo: 1800, rough: 21, attack: 0.18 }); k.crack(0.2, 1.1, 0.03); k.thump(0.2, 130, 38, 2.4, 0.3); k.wet(0.2, 0.7, 0.25, 6); k.metal(0.34, 233, 0.35, 0.7); }, { drive: 3, takes: 3, room: 0.24, wander: 0.05 }),
  // Losing
  fell: sound(1.6, -10, (k) => { k.crack(0, 0.8, 0.03); k.thump(0, 120, 30, 3, 0.4); k.hiss(0, 'lowpass', 1400, 140, 2, 0.3); k.clack(0.12, 420, 0.8); k.thump(0.28, 95, 32, 1.8, 0.24); k.clack(0.3, 610, 0.5); k.growl(0.05, 130, 28, 0.8, 0.8, { cut: 1300, cutTo: 120, rough: 17, attack: 0.01 }); }, { drive: 3.6, room: 0.3, wander: 0 }),
  footstep: sound(0.6, -15, (k) => { k.thump(0, 95, 34, 2.4, 0.2); k.hiss(0, 'lowpass', 900, 160, 1.4, 0.12); k.clack(0.012, some(330, 420), 0.7); k.hiss(0.1, 'bandpass', 2300, 1500, 0.5, 0.16, { q: 2, attack: 0.05 }); }, { drive: 3.2, takes: 4, room: 0.4, wander: 0.05 }), // and the scrape of the bad leg
  heartbeat: sound(0.7, -13, (k) => { k.thump(0, 78, 38, 3, 0.16); k.hiss(0, 'lowpass', 260, 120, 1.6, 0.09); k.thump(0.2, 68, 33, 2.2, 0.18); k.hiss(0.2, 'lowpass', 220, 110, 1.1, 0.09); }, { drive: 3.4, room: 0.05, wander: 0 }),
  whiteout: sound(3.4, -12, (k) => { k.crack(0, 1.4, 0.04); k.hiss(0, 'highpass', 1500, 5200, 1, 1.5, { attack: 0.02, hold: 0.7 }); for (const f of [2093, 2110, 3136]) k.tone(0, 'sine', f, f * 0.995, 0.35, 1.6, { attack: 0.03, hold: 0.8 }); k.thump(0, 110, 26, 2.6, 0.7); k.metal(0, 262, 0.5, 1.8); }, { drive: 2.4, room: 0.4, wander: 0 }),
  gasp: sound(1.5, -15, (k) => { k.voice(0, 95, 170, 0.35, 0.08, { mouth: [520, 1300, 2600], shut: 1.4, rough: 21, attack: 0.38 }); k.hiss(0, 'bandpass', 900, 2600, 1.5, 0.08, { q: 1.3, attack: 0.42 }); k.hiss(0.62, 'bandpass', 1500, 600, 0.9, 0.4, { q: 1.2, attack: 0.08 }); k.clack(0.7, 520, 0.4); }, { drive: 3, room: 0.12, wander: 0 }),

  // ---------- Waves ----------
  wave: sound(2.1, -13, (k) => { k.crack(0, 1, 0.04); k.thump(0, 110, 29, 2.6, 0.6); k.metal(0, 98, 0.5, 1.2); k.chord(0, 73.4, 0.9, 1.1, { hold: 0.25 }); }, { drive: 6, room: 0.34, wander: 0 }),
  clear: sound(2.6, -14, (k) => { k.thump(0, 100, 28, 2.2, 0.5); k.chord(0, 65.4, 0.8, 0.12, { hold: 0.12, cut: 1600, cutTo: 500 }); k.crack(0.3, 0.9, 0.04); k.thump(0.3, 120, 30, 2.4, 0.6); k.metal(0.3, 131, 0.5, 1.3); k.chord(0.3, 98, 0.9, 1.4, { hold: 0.3, cut: 3200 }); }, { drive: 6, room: 0.36, wander: 0 }),
  page: sound(0.45, -23, (k) => { // old paper, unfolded
    k.hiss(0, 'bandpass', 2600, 4200, 1, 0.05, { q: 1.2, attack: 0.02 }); k.hiss(0.07, 'bandpass', 4600, 2400, 1, 0.12, { attack: 0.03 }); k.hiss(0.19, 'bandpass', 2200, 1500, 0.8, 0.1, { attack: 0.01 });
    for (let i = 0; i < 9; i++) k.crack(some(0, 0.28), some(0.2, 0.6), 0.006);
  }, { takes: 2, room: 0.12 }),

  // ---------- The Garden ----------
  shutterDown: sound(1.1, -11, (k) => { for (let i = 0; i < 7; i++) k.clack(i * 0.042, 640 + i * 20, 0.55); k.hiss(0, 'bandpass', 420, 900, 1, 0.05, { attack: 0.26, q: 1.2 }); k.crack(0.3, 1.4, 0.04); k.thump(0.3, 100, 28, 3, 0.5); k.metal(0.3, 118, 1, 1); k.hiss(0.3, 'lowpass', 2000, 160, 2, 0.3); }, { drive: 4, room: 0.32, wander: 0 }),
  shutterUp: sound(1, -16, (k) => { k.growl(0, 46, 78, 0.8, 0.08, { cut: 900, rough: 24, depth: 0.6, attack: 0.05, hold: 0.52 }); for (let i = 0; i < 12; i++) k.clack(i * 0.05, 700, 0.45); k.clack(0.61, 330, 1.3); k.thump(0.61, 120, 40, 1.8, 0.2); }, { drive: 3.5, room: 0.24, wander: 0 }),
  gardenOpen: sound(3, -19, (k) => { k.chord(0.35, 55, 0.7, 1.5, { hold: 0.6, attack: 0.35, cut: 300, cutTo: 900 }); k.hiss(0.2, 'bandpass', 3000, 900, 0.7, 0.9, { attack: 0.15 }); k.metal(0.62, 165, 0.35, 1.6); }, { drive: 2.5, room: 0.4, wander: 0 }),
  hover: sound(0.08, -33, (k) => { k.hiss(0, 'bandpass', 1900, 1300, 1, 0.022, { q: 2 }); k.thump(0, 190, 120, 0.4, 0.03); }, { takes: 3, room: 0.02 }),
  select: sound(0.25, -22, (k) => { k.clack(0, 830, 1); k.thump(0, 140, 60, 1.1, 0.1); }, { takes: 2, room: 0.08 }),
  confirm: sound(0.7, -15, (k) => { k.clack(0, 1100, 0.7); k.clack(0.085, 470, 1.4); k.thump(0.085, 125, 36, 2.2, 0.26); k.metal(0.085, 150, 0.5, 0.6); }, { drive: 3.5, room: 0.2, wander: 0 }),
  servo: sound(0.5, -22, (k) => { k.growl(0, 88, 205, 0.7, 0.04, { cut: 1500, rough: 63, depth: 0.7, attack: 0.03, hold: 0.14 }); k.growl(0.18, 200, 120, 0.7, 0.05, { cut: 1500, cutTo: 700, rough: 58, depth: 0.7, attack: 0.02, hold: 0.1 }); k.hiss(0, 'bandpass', 2400, 2000, 0.25, 0.08, { q: 3, attack: 0.05, hold: 0.24 }); k.clack(0.34, 760, 0.7); }, { drive: 3, takes: 2, room: 0.08 }),
  weld: sound(0.65, -17, (k) => { k.tone(0, 'sawtooth', 100, 100, 0.7, 0.05, { hold: 0.42 }); k.tone(0, 'square', 50, 50, 0.5, 0.05, { hold: 0.42 }); k.hiss(0, 'highpass', 2600, 3400, 0.4, 0.06, { hold: 0.4 }); for (let i = 0; i < 22; i++) k.crack(some(0, 0.45), some(0.5, 1.8), some(0.008, 0.03)); }, { drive: 5, takes: 2, room: 0.12 }),
  fitted: sound(1.4, -10, (k) => { k.crack(0, 1.8, 0.04); k.hiss(0, 'bandpass', 1100, 700, 1.4, 0.1); k.metal(0, 262, 1.1, 1); k.thump(0, 145, 32, 2.8, 0.42); k.clack(0.07, 520, 0.8); k.hiss(0.1, 'bandpass', 2600, 1200, 0.4, 0.4, { attack: 0.06 }); }, { drive: 3.2, room: 0.32, wander: 0 }),
  allDone: sound(2, -15, (k) => { k.clack(0, 420, 1); k.thump(0, 110, 32, 2.2, 0.4); k.chord(0, 73.4, 0.9, 1.1, { hold: 0.2, cut: 3000 }); k.metal(0, 147, 0.4, 1); }, { drive: 6, room: 0.32, wander: 0 }),

  // ---------- Special equipment ----------
  sonic: sound(1.2, -10, (k) => { k.crack(0, 2, 0.05); k.thump(0, 150, 26, 2.8, 0.55); k.hiss(0, 'bandpass', 4200, 420, 2, 0.4, { over: 0.22, q: 1.4 }); k.metal(0, 330, 0.4, 0.7); for (let i = 0; i < 8; i++) k.crack(some(0.03, 0.25), some(0.3, 0.9), 0.02); }, { drive: 4, takes: 2, room: 0.34 }),
  // Two dull knocks on a wet pipe, so it says 'message' without being anybody's ringtone.
  message: sound(0.6, -15, (k) => { for (const [t, high] of [[0, 1], [0.11, 0.72]]) { k.clack(t, 620 * high, 1.1); k.thump(t, 210 * high, 70, 1.8, 0.12); k.wet(t + 0.01, 0.6, 0.1, 4); k.metal(t, 300 * high, 0.35, 0.3); } k.hiss(0.02, 'bandpass', 3800, 900, 0.9, 0.2); }, { drive: 3.5, takes: 2, room: 0.16 }),
  refill: sound(0.4, -27, (k) => { k.hiss(0, 'bandpass', 500, 1500, 0.8, 0.05, { q: 2.5, attack: 0.16 }); k.clack(0.17, 1000, 0.8); }, { room: 0.08 }),
  sting: sound(0.2, -23, (k) => { k.crack(0, 1, 0.015); k.hiss(0, 'bandpass', 3000, 1100, 1.3, 0.06, { q: 1.6 }); k.growl(0, 260, 140, 0.4, 0.07, { cut: 2600, rough: 90, attack: 0.002 }); }, { drive: 4, takes: 3, wander: 0.06 }),
  petalsBreak: sound(0.8, -13, (k) => { k.crack(0, 1.8, 0.04); k.metal(0, 720, 0.7, 0.6); k.thump(0, 150, 42, 1.8, 0.22); for (let i = 0; i < 9; i++) k.clack(some(0.02, 0.35), some(1500, 3200), some(0.15, 0.4)); }, { drive: 3, takes: 2, room: 0.24 }),
  petalsBack: sound(0.5, -23, (k) => { k.hiss(0, 'bandpass', 600, 1900, 0.7, 0.05, { q: 1.6, attack: 0.15 }); k.clack(0.15, 640, 1); k.metal(0.15, 440, 0.3, 0.4); }, { room: 0.14 }),
  needles: sound(0.4, -17, (k) => { for (let i = 0; i < 7; i++) k.crack(i * 0.012, 1.1, 0.014); k.hiss(0, 'bandpass', 3400, 900, 1.3, 0.13); k.thump(0, 180, 55, 1.4, 0.12); }, { drive: 3.5, takes: 2, room: 0.14 }),
  coin: sound(0.35, -22, (k) => { k.clack(0, 1900, 0.8); k.metal(0, 1250, 0.7, 0.35); k.metal(0.05, 1420, 0.35, 0.25); }, { drive: 2.6, takes: 3, room: 0.12, wander: 0.06 }),
  ding: sound(0.9, -12, (k) => { k.crack(0, 2, 0.03); k.metal(0, 980, 1.2, 0.9); k.clack(0, 1500, 0.9); k.thump(0, 180, 45, 2, 0.2); k.hiss(0.01, 'bandpass', 4600, 1200, 1.2, 0.18, { q: 1.4 }); }, { drive: 3.6, takes: 2, room: 0.26 }),
  stink: sound(0.8, -16, (k) => { k.wet(0, 1.6, 0.3, 12); k.thump(0, 120, 34, 2, 0.28); k.growl(0.01, 96, 52, 0.9, 0.26, { cut: 620, cutTo: 240, rough: 24, depth: 0.8 }); k.hiss(0.02, 'lowpass', 1500, 220, 1.3, 0.35, { attack: 0.03 }); }, { drive: 3.6, takes: 3, room: 0.16 }),
  zap: sound(0.4, -20, (k) => { k.crack(0, 1.8, 0.02); for (let i = 0; i < 6; i++) k.crack(some(0.01, 0.12), some(0.4, 1), 0.01); k.growl(0, 190, 82, 0.9, 0.12, { cut: 3000, cutTo: 700, rough: 97, depth: 0.9, attack: 0.002 }); k.thump(0, 140, 50, 1, 0.1); }, { drive: 5, takes: 3, room: 0.18, wander: 0.05 }),
  lucky: sound(0.5, -17, (k) => { k.crack(0, 1.4, 0.02); k.clack(0, 1100, 1); k.clack(0.06, 1450, 1); k.metal(0.06, 760, 0.6, 0.4); k.thump(0, 170, 48, 1.8, 0.16); }, { drive: 3.6, takes: 2, room: 0.18 }),
  snap: sound(0.25, -25, (k) => { k.crack(0, 1, 0.012); k.hiss(0, 'bandpass', 1700, 700, 1.2, 0.05, { q: 1.8 }); k.wet(0.01, 0.5, 0.08, 3); }, { takes: 2, room: 0.06 }),
  sizzle: sound(0.8, -21, (k) => { k.hiss(0, 'highpass', 3200, 2200, 1, 0.4, { attack: 0.02, hold: 0.06 }); k.hiss(0, 'lowpass', 700, 260, 1.8, 0.3, { attack: 0.03 }); for (let i = 0; i < 10; i++) k.crack(some(0, 0.45), some(0.2, 0.7), 0.01); }, { drive: 3, takes: 2, room: 0.1 }),
  lunge: sound(0.5, -17, (k) => { k.clack(0, 640, 0.7); k.whoosh(0, 400, 2100, 1.8, 0.05, 0.24); k.thump(0, 150, 48, 1.8, 0.16); k.growl(0, 90, 170, 0.5, 0.14, { cut: 1500, rough: 43 }); }, { drive: 3.2, takes: 2, room: 0.14 }),
  kickOff: sound(0.35, -18, (k) => { k.thump(0, 190, 56, 2.2, 0.12); k.hiss(0, 'bandpass', 1300, 420, 1.6, 0.08); k.clack(0, 760, 0.5); k.whoosh(0.02, 500, 1200, 0.7, 0.04, 0.14); }, { drive: 3, takes: 3, room: 0.14 }),
  dive: sound(0.5, -19, (k) => { k.whoosh(0, 1500, 320, 1.9, 0.05, 0.32); k.growl(0, 150, 70, 0.7, 0.24, { cut: 1100, cutTo: 400, rough: 37 }); k.clack(0, 520, 0.4); }, { drive: 3, takes: 2, room: 0.12 }),
  slam: sound(1.1, -11, (k) => { k.crack(0, 1.8, 0.04); k.hiss(0, 'lowpass', 2400, 110, 2.6, 0.5, { over: 0.26 }); k.thump(0, 118, 26, 3, 0.5); k.metal(0, 140, 0.6, 0.6); k.wet(0.04, 0.6, 0.3, 7); }, { drive: 4.4, takes: 2, room: 0.28 }),
  quake: sound(1.2, -11, (k) => { k.hiss(0, 'lowpass', 1900, 100, 2.8, 0.6, { over: 0.3 }); k.thump(0, 100, 25, 3, 0.6); k.metal(0, 92, 0.5, 0.7); for (let i = 0; i < 6; i++) k.hiss(some(0.08, 0.5), 'bandpass', some(300, 1200), 260, some(0.2, 0.5), 0.07); }, { drive: 4, takes: 2, room: 0.3 }),
  mow: sound(0.45, -17, (k) => { k.growl(0, 155, 74, 1, 0.18, { cut: 2600, cutTo: 700, rough: 71, depth: 0.9, attack: 0.004 }); k.clack(0, 1250, 0.6); k.wet(0.02, 0.7, 0.12, 5); }, { drive: 5, takes: 3 }),
  flap: sound(0.4, -18, (k) => { k.hiss(0, 'lowpass', 1500, 260, 2, 0.13, { attack: 0.012 }); k.thump(0, 110, 48, 1.6, 0.14); k.whoosh(0.03, 420, 1000, 0.8, 0.06, 0.18); }, { takes: 2 }),
  bounce: sound(0.25, -21, (k) => { k.clack(0, 980, 0.9); k.metal(0, 510, 0.4, 0.25); k.whoosh(0, 1800, 3200, 0.4, 0.02, 0.09); }, { drive: 3, takes: 3, room: 0.12, wander: 0.08 }),
  podPop: sound(0.45, -15, (k) => { k.crack(0, 1.2, 0.025); k.hiss(0, 'lowpass', 2800, 300, 1.8, 0.14, { over: 0.08 }); k.thump(0, 190, 48, 1.8, 0.18); k.wet(0.01, 0.8, 0.14, 5); }, { drive: 4, takes: 3, room: 0.16 }),
  springBack: sound(2.8, -9, (k) => { // back from the dead: a held breath, then a slam
    k.hiss(0, 'bandpass', 240, 2400, 1.4, 0.05, { q: 1.2, attack: 0.42 }); k.growl(0, 36, 110, 1, 0.05, { cut: 400, cutTo: 2400, rough: 25, attack: 0.42 });
    k.crack(0.45, 2, 0.06); k.thump(0.45, 130, 26, 3, 0.8); k.metal(0.45, 196, 0.9, 1.4); k.chord(0.45, 98, 1, 1.4, { hold: 0.35, cut: 3600 });
  }, { drive: 6, room: 0.42, wander: 0 }),
};

/** Same loudness for every version of a sound: how strong its strongest 50 ms is, not counting deep bass that most speakers lose. */
function level(data, rate, db) {
  const keep = Math.exp((-2 * Math.PI * 130) / rate), block = Math.round(rate * 0.025), sums = [];
  let last = 0, high = 0, sum = 0, peak = 0;
  for (let i = 0; i < data.length; i++) {
    high = keep * (high + data[i] - last); last = data[i];
    sum += high * high; peak = Math.max(peak, Math.abs(data[i]));
    if (i % block === block - 1 || i === data.length - 1) { sums.push(sum); sum = 0; }
  }
  let most = 0;
  for (let i = 0; i < sums.length; i++) most = Math.max(most, sums[i] + (sums[i + 1] ?? 0));
  const scale = Math.min(10 ** (db / 20) / Math.sqrt(most / (block * 2) || 1), 1 / (peak || 1)), fade = Math.round(rate * 0.02);
  for (let i = 0; i < data.length; i++) data[i] *= scale * Math.min(1, (data.length - i) / fade);
}

/** Builds one version of a sound. Works before the player has clicked anything. */
export async function render(name, rate = 44100) {
  const { seconds, db, make, drive } = RECIPES[name];
  const ctx = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, Math.ceil(seconds * rate), rate);
  const mix = ctx.createGain(), dirt = ctx.createWaveShaper(), clean = ctx.createBiquadFilter();
  const lows = ctx.createBiquadFilter(), bite = ctx.createBiquadFilter();
  mix.gain.value = 0.5;
  // Bass wins every fight inside the dirt, and small speakers can't play it: hold it back and push the bite.
  lows.type = 'lowshelf'; lows.frequency.value = 160; lows.gain.value = -9;
  bite.type = 'highshelf'; bite.frequency.value = 650; bite.gain.value = 7;
  dirt.curve = dirtCurve(drive); dirt.oversample = '2x';
  clean.type = 'highpass'; clean.frequency.value = 28; // rumble nobody can hear only eats loudness
  mix.connect(lows).connect(bite).connect(dirt).connect(clean).connect(ctx.destination);
  make(layers(ctx, mix, whiteNoise(ctx)));
  const buffer = await ctx.startRendering();
  level(buffer.getChannelData(0), rate, db);
  return buffer;
}
