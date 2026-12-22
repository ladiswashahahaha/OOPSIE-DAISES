// Every sound is made on the fly, so there are no audio files to download.
let ctx = null, master = null, noise = null, volume = 0.5, loudness = 1;

export function wakeAudio() {
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  ctx.resume();
}
export function setVolume(v) { volume = v; if (master) master.gain.value = v; }

function envelope(gain, length) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(Math.max(0.0011, gain * loudness), ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + length);
  g.connect(master);
  return g;
}
function tone(type, from, to, length, gain) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, ctx.currentTime);
  o.frequency.exponentialRampToValueAtTime(to, ctx.currentTime + length);
  o.connect(envelope(gain, length));
  o.start(); o.stop(ctx.currentTime + length);
}
function hiss(cutoff, length, gain, type = 'lowpass') {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
  s.buffer = noise; f.type = type; f.frequency.value = cutoff;
  s.connect(f).connect(envelope(gain, length));
  s.start(0, Math.random() * 0.3); s.stop(ctx.currentTime + length);
}

// ---------- The parry ----------
// Tones that start on a clean chime sound like a doorbell. Struck metal is a hard crack first, then
// overtones that don't line up with each other, the high ones dying first, in a big stone room.
const METAL = [[1, 0.55, 0.6], [1.013, 0.4, 0.55], [2.76, 1, 0.5], [2.81, 0.7, 0.45], [5.4, 0.9, 0.3], [5.52, 0.5, 0.26], [8.93, 0.7, 0.16], [13.3, 0.4, 0.08]]; // pitch, loudness, seconds
let room = null;
function buildRoom() {
  const length = Math.round(ctx.sampleRate * 0.9), echo = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = echo.getChannelData(c);
    let soft = 0;
    for (let i = 0; i < length; i++) { const k = i / length; soft += (Math.random() * 2 - 1 - soft) * (0.6 - 0.5 * k); data[i] = soft * (1 - k) ** 3; } // gets duller as it fades
  }
  room = ctx.createConvolver();
  room.buffer = echo;
  room.connect(master);
}
/** A sound source with its own volume curve: up in a blink, then fading away. */
function strike(source, to, start, gain, length, attack = 0.001) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(gain, start + attack);
  g.gain.setTargetAtTime(0, start + attack, length / 4);
  source.connect(g).connect(to);
  source.start(start); source.stop(start + attack + length * 2);
}
function parried(strength) {
  if (!room) buildRoom();
  const now = ctx.currentTime, out = ctx.createGain(), dirt = ctx.createWaveShaper(), send = ctx.createGain();
  out.gain.value = 0.62 * strength * loudness;
  dirt.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 2.4) / Math.tanh(2.4)); // drives everything a little, so it bites
  send.gain.value = 0.3;
  out.connect(dirt).connect(master);
  dirt.connect(send).connect(room);
  const osc = (type, from, to = from, over = 0) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, now); if (over) o.frequency.exponentialRampToValueAtTime(to, now + over); return o; };
  const hissing = (type, cutoff, q = 0.7) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = type; f.frequency.value = cutoff; f.Q.value = q; s.connect(f); return { source: s, filter: f, start: (t) => s.start(t, Math.random() * 0.5), stop: (t) => s.stop(t), connect: (n) => f.connect(n) }; };
  strike(hissing('highpass', 2200), out, now, 2.6, 0.045, 0.0004);              // the crack
  strike(hissing('bandpass', 1100, 0.9), out, now, 1.6, 0.1);          // and its body
  const pitch = 520 * (0.97 + Math.random() * 0.06);                   // never quite the same twice
  for (const [ratio, loud, length] of METAL) strike(osc('sine', pitch * ratio * 1.03, pitch * ratio, 0.03), out, now, loud * 0.42, length * (0.4 + 0.6 * strength));
  if (strength < 1) return;
  const low = ctx.createGain();                                        // kept apart, or it would drown the metal
  low.gain.value = loudness; low.connect(master);
  strike(osc('sine', 230, 48, 0.09), low, now, 0.6, 0.26, 0.002);      // the weight behind it
  const launch = hissing('bandpass', 500, 1.1);                        // and off it goes when the pause ends
  launch.filter.frequency.setValueAtTime(500, now + 0.2); launch.filter.frequency.exponentialRampToValueAtTime(3800, now + 0.36);
  strike(launch, out, now + 0.2, 0.22, 0.22, 0.07);
}

/** The rest of a sound, a moment later and just as loud. */
function later(ms, make) { const loud = loudness; setTimeout(() => { loudness = loud; make(); loudness = 1; }, ms); }

const SOUNDS = {
  rifle: () => { tone('square', 210 + Math.random() * 30, 55, 0.08, 0.28); hiss(4200, 0.07, 0.5); hiss(700, 0.12, 0.4); },
  shotgun: () => {
    tone('sawtooth', 150, 32, 0.3, 0.6); hiss(2400, 0.35, 1); hiss(500, 0.45, 0.8);
    setTimeout(() => hiss(2600, 0.05, 0.35, 'bandpass'), 380); // pump back
    setTimeout(() => hiss(3600, 0.05, 0.4, 'bandpass'), 540); // and forward
  },
  air: () => { tone('sine', 340, 45, 0.3, 0.7); hiss(1500, 0.38, 0.9, 'bandpass'); hiss(5000, 0.15, 0.3, 'highpass'); },
  swing: () => { hiss(1100, 0.13, 0.55, 'bandpass'); tone('sine', 210, 90, 0.1, 0.2); },
  punch: () => { hiss(900, 0.14, 1.2); tone('sine', 170, 38, 0.2, 1.1); tone('square', 120, 45, 0.08, 0.4); },
  parry: () => parried(1),
  parryMore: () => parried(0.35), // the rest of a burst: the same metal, further back
  shoved: () => tone('sine', 180, 90, 0.18, 0.5),
  empty: () => tone('square', 900, 700, 0.03, 0.08),
  reload: () => { tone('triangle', 300, 620, 0.09, 0.25); },
  magOut: () => { hiss(2600, 0.05, 0.45, 'bandpass'); tone('square', 420, 190, 0.05, 0.14); },
  magIn: () => { hiss(1500, 0.07, 0.8, 'bandpass'); tone('square', 170, 75, 0.08, 0.35); },
  boltBack: () => { hiss(3000, 0.06, 0.5, 'bandpass'); tone('square', 520, 380, 0.03, 0.1); },
  boltHome: () => { hiss(3800, 0.05, 0.7, 'bandpass'); tone('square', 260, 110, 0.06, 0.25); },
  shell: () => { hiss(2100, 0.045, 0.5, 'bandpass'); tone('triangle', 330, 520, 0.05, 0.25); },
  charged: () => { tone('sine', 520, 1040, 0.09, 0.2); hiss(4200, 0.05, 0.25, 'bandpass'); },
  ready: () => { tone('triangle', 620, 900, 0.08, 0.28); },
  hit: () => tone('triangle', 950, 750, 0.05, 0.28),
  crit: () => tone('triangle', 1400, 1100, 0.07, 0.32),
  pop: () => { hiss(900, 0.2, 0.8); tone('square', 240, 50, 0.16, 0.35); tone('sine', 700, 1500, 0.1, 0.25); },
  jump: () => tone('sine', 260, 430, 0.1, 0.16),
  land: () => hiss(500, 0.09, 0.3),
  landHard: () => { hiss(400, 0.18, 0.6); tone('sine', 110, 50, 0.15, 0.4); },
  slide: () => hiss(1300, 0.4, 0.22, 'bandpass'),
  pad: () => { tone('sine', 220, 1100, 0.3, 0.4); tone('triangle', 330, 1650, 0.3, 0.15); },
  burn: () => hiss(3000, 0.2, 0.4, 'highpass'),
  hurt: () => { tone('square', 190, 80, 0.12, 0.35); hiss(900, 0.1, 0.4); },
  clang: () => { tone('square', 1850, 1500, 0.09, 0.16); tone('triangle', 2700, 2300, 0.16, 0.2); },
  arrive: () => { tone('sawtooth', 90, 420, 0.25, 0.2); hiss(1800, 0.2, 0.2, 'bandpass'); },
  zoom: () => tone('sawtooth', 500, 1300, 0.16, 0.16),
  bite: () => { hiss(2200, 0.06, 0.6); tone('square', 420, 160, 0.09, 0.3); },
  charge: () => tone('sine', 260, 980, 0.5, 0.3),
  spit: () => { tone('square', 620, 190, 0.1, 0.22); hiss(1600, 0.06, 0.2); },
  pip: () => tone('square', 480, 260, 0.05, 0.1),
  whirr: () => { tone('sawtooth', 90, 520, 0.7, 0.22); hiss(1200, 0.7, 0.25, 'bandpass'); },
  lock: () => { for (let i = 0; i < 3; i++) setTimeout(() => ctx && tone('square', 1150, 1150, 0.06, 0.12), i * 170); },
  launch: () => { hiss(1900, 0.25, 0.45, 'bandpass'); tone('sawtooth', 240, 620, 0.18, 0.16); },
  gulp: () => { tone('sine', 120, 300, 0.7, 0.45); },
  split: () => { tone('sine', 760, 180, 0.2, 0.35); hiss(2600, 0.14, 0.5); },
  bash: () => { hiss(700, 0.16, 0.7); tone('sine', 150, 60, 0.16, 0.6); },
  fuse: () => { for (let i = 0; i < 5; i++) setTimeout(() => ctx && tone('square', 900 + i * 180, 900 + i * 180, 0.06, 0.2), [0, 200, 360, 490, 590][i]); },
  boom: () => { hiss(900, 0.6, 1.1); tone('sine', 120, 28, 0.5, 0.9); },
  lob: () => { hiss(600, 0.25, 0.6); tone('sine', 90, 200, 0.25, 0.4); },
  alarm: () => { for (let i = 0; i < 4; i++) setTimeout(() => ctx && tone('square', i % 2 ? 520 : 780, i % 2 ? 520 : 780, 0.2, 0.22), i * 270); },
  beam: () => { hiss(1300, 3, 1.1); tone('sawtooth', 75, 58, 3, 0.55); tone('sawtooth', 112, 90, 3, 0.3); },
  swoosh: () => { hiss(500, 1.3, 0.9, 'bandpass'); tone('sawtooth', 50, 95, 1.3, 0.3); },
  slam: () => { hiss(420, 0.9, 1.4); tone('sine', 85, 22, 0.8, 1.2); tone('square', 60, 30, 0.3, 0.4); },
  rumble: () => { hiss(170, 2.6, 1.8); tone('sine', 34, 48, 2.6, 0.7); },
  roar: () => { tone('sawtooth', 130, 48, 1.9, 0.6); tone('sawtooth', 137, 44, 1.9, 0.6); tone('square', 66, 30, 1.9, 0.35); hiss(750, 1.8, 0.9); },
  breach: () => { hiss(520, 0.8, 1.2); hiss(2400, 0.5, 0.5); tone('sine', 70, 30, 0.6, 0.8); },
  chomp: () => { hiss(1100, 0.3, 1.3); tone('square', 95, 34, 0.35, 0.7); tone('sawtooth', 700, 120, 0.12, 0.3); },
  horn: () => { for (const f of [147, 185, 220]) tone('sawtooth', f, f * 0.97, 0.9, 0.24); hiss(900, 0.8, 0.4, 'bandpass'); },
  inhale: () => { hiss(700, 3.4, 1.1, 'bandpass'); hiss(2600, 3.4, 0.4, 'bandpass'); tone('sawtooth', 42, 96, 3.4, 0.5); },
  gurgle: () => { for (let i = 0; i < 6; i++) setTimeout(() => ctx && tone('sine', 90 + (i % 2) * 60, 190 - (i % 3) * 40, 0.14, 0.5), i * 110); },
  gag: () => { hiss(1500, 0.4, 0.9, 'bandpass'); for (let i = 0; i < 4; i++) setTimeout(() => ctx && tone('sawtooth', 230 - i * 30, 70, 0.22, 0.5), i * 190); },
  screech: () => { tone('sawtooth', 900, 210, 1.5, 0.35); tone('sawtooth', 961, 190, 1.5, 0.35); tone('square', 110, 45, 1.6, 0.4); hiss(1900, 1.4, 0.7, 'bandpass'); },
  wave: () => { tone('square', 196, 196, 0.14, 0.2); setTimeout(() => ctx && tone('square', 294, 294, 0.3, 0.2), 150); },
  clear: () => { [392, 494, 587].forEach((f, i) => setTimeout(() => ctx && tone('triangle', f, f, 0.2, 0.3), i * 110)); },
  page: () => { hiss(3400, 0.09, 0.5, 'bandpass'); later(70, () => hiss(5200, 0.16, 0.45, 'bandpass')); later(190, () => hiss(2300, 0.12, 0.3, 'bandpass')); }, // paper, unfolded
  // The Garden
  shutterDown: () => { hiss(900, 0.3, 0.7, 'bandpass'); for (let i = 0; i < 6; i++) later(i * 45, () => hiss(2400, 0.035, 0.45, 'bandpass')); later(300, () => { tone('sine', 95, 32, 0.32, 1); hiss(600, 0.25, 0.9); }); },
  shutterUp: () => { tone('sawtooth', 62, 128, 0.6, 0.16); for (let i = 0; i < 11; i++) later(i * 52, () => hiss(2000 + i * 120, 0.035, 0.32, 'bandpass')); later(610, () => { tone('sine', 120, 60, 0.14, 0.6); hiss(1400, 0.08, 0.5); }); },
  gardenOpen: () => { [262, 330, 392, 494, 587].forEach((f, i) => later(420 + i * 85, () => { tone('triangle', f, f, 0.5, 0.2); tone('sine', f * 2, f * 2, 0.35, 0.07); })); },
  hover: () => tone('sine', 1250, 1350, 0.03, 0.06),
  select: () => { tone('square', 660, 990, 0.06, 0.09); hiss(3800, 0.03, 0.3, 'bandpass'); },
  confirm: () => { hiss(2200, 0.06, 0.6, 'bandpass'); tone('square', 330, 330, 0.07, 0.14); later(75, () => tone('square', 495, 495, 0.12, 0.14)); },
  servo: () => { tone('sawtooth', 170, 410, 0.17, 0.13); later(170, () => tone('sawtooth', 390, 250, 0.14, 0.12)); hiss(2700, 0.3, 0.13, 'bandpass'); },
  weld: () => { for (let i = 0; i < 11; i++) later(i * 38 + Math.random() * 16, () => { hiss(4200 + Math.random() * 2500, 0.045, 0.32 + Math.random() * 0.3, 'highpass'); tone('sawtooth', 100, 92, 0.035, 0.12); }); },
  fitted: () => { parried(0.3); hiss(1500, 0.09, 1.1, 'bandpass'); tone('sine', 190, 44, 0.24, 0.95); [523, 659, 784, 1047].forEach((f, i) => later(90 + i * 60, () => tone('triangle', f, f, 0.3, 0.2))); },
  allDone: () => { [392, 523, 659, 784].forEach((f, i) => later(i * 90, () => { tone('square', f, f, 0.14, 0.1); tone('triangle', f / 2, f / 2, 0.25, 0.22); })); },
  // Special equipment
  sonic: () => { tone('sine', 160, 30, 0.42, 1.1); tone('sine', 2100, 280, 0.24, 0.32); hiss(5200, 0.3, 0.55, 'highpass'); hiss(700, 0.3, 0.9); },
  refill: () => { tone('sine', 720, 1180, 0.09, 0.16); later(60, () => hiss(6000, 0.09, 0.2, 'highpass')); },
  sting: () => { tone('sawtooth', 1500, 480, 0.07, 0.13); tone('square', 250, 230, 0.06, 0.05); },
  petalsBreak: () => { tone('triangle', 1700, 520, 0.2, 0.4); hiss(3400, 0.16, 0.6, 'bandpass'); },
  petalsBack: () => { [784, 1175].forEach((f, i) => later(i * 70, () => tone('sine', f, f, 0.2, 0.16))); },
  needles: () => { hiss(3600, 0.14, 0.8, 'bandpass'); tone('square', 880, 240, 0.09, 0.2); },
  quake: () => { hiss(460, 0.4, 1.2); tone('sine', 105, 28, 0.4, 1.1); },
  mow: () => { tone('sawtooth', 300, 95, 0.12, 0.32); hiss(2900, 0.1, 0.6, 'bandpass'); },
  flap: () => { hiss(850, 0.15, 0.8, 'bandpass'); tone('sine', 230, 530, 0.12, 0.22); },
  bounce: () => tone('sine', 640, 1350, 0.07, 0.18),
  podPop: () => { hiss(1300, 0.16, 0.7); tone('square', 520, 90, 0.12, 0.25); },
  springBack: () => { tone('sine', 110, 880, 0.55, 0.45); [523, 659, 784, 1047, 1319].forEach((f, i) => later(180 + i * 70, () => tone('triangle', f, f, 0.4, 0.22))); },
  oopsie: () => { tone('sawtooth', 620, 110, 0.75, 0.25); },
};
/** loud: 1 is right next to you, 0 is too far away to hear. */
export function play(name, loud = 1) {
  if (!ctx || volume <= 0 || loud < 0.03) return;
  loudness = loud;
  SOUNDS[name]?.();
  loudness = 1;
}
