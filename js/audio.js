// Every sound is made on the fly, so there are no audio files to download.
let ctx = null, master = null, noise = null, volume = 0.5;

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
  g.gain.setValueAtTime(gain, ctx.currentTime);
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
  shoved: () => tone('sine', 180, 90, 0.18, 0.5),
  empty: () => tone('square', 900, 700, 0.03, 0.08),
  reload: () => { tone('triangle', 300, 620, 0.09, 0.25); },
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
  oopsie: () => { tone('sawtooth', 620, 110, 0.75, 0.25); },
};
export function play(name) { if (ctx && volume > 0) SOUNDS[name]?.(); }
