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
  parry: () => { // a bright ring over a heavy thump
    hiss(5200, 0.09, 0.9, 'highpass'); tone('sine', 140, 40, 0.3, 1);
    for (const [f, g] of [[1318, 0.4], [1976, 0.3], [2637, 0.2], [3322, 0.12]]) tone('triangle', f, f * 0.985, 0.7, g);
  },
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
  oopsie: () => { tone('sawtooth', 620, 110, 0.75, 0.25); },
};
/** loud: 1 is right next to you, 0 is too far away to hear. */
export function play(name, loud = 1) {
  if (!ctx || volume <= 0 || loud < 0.03) return;
  loudness = loud;
  SOUNDS[name]?.();
  loudness = 1;
}
