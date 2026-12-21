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
  bean: () => { tone('square', 520 + Math.random() * 60, 140, 0.07, 0.13); hiss(3500, 0.05, 0.2); },
  popper: () => { tone('sawtooth', 200, 45, 0.18, 0.35); hiss(1800, 0.25, 0.7); },
  bulb: () => { tone('sine', 120, 420, 0.16, 0.5); hiss(900, 0.12, 0.3); },
  boom: () => { tone('sine', 130, 32, 0.5, 0.9); hiss(700, 0.5, 0.9); },
  empty: () => tone('square', 900, 700, 0.03, 0.08),
  reload: () => { tone('triangle', 300, 620, 0.09, 0.25); },
  ready: () => { tone('triangle', 620, 900, 0.08, 0.28); },
  hit: () => tone('triangle', 950, 750, 0.05, 0.28),
  crit: () => tone('triangle', 1400, 1100, 0.07, 0.32),
  pop: () => { tone('sine', 300, 1300, 0.13, 0.5); hiss(2500, 0.12, 0.3, 'highpass'); },
  jump: () => tone('sine', 260, 430, 0.1, 0.16),
  land: () => hiss(500, 0.09, 0.3),
  landHard: () => { hiss(400, 0.18, 0.6); tone('sine', 110, 50, 0.15, 0.4); },
  slide: () => hiss(1300, 0.4, 0.22, 'bandpass'),
  pad: () => { tone('sine', 220, 1100, 0.3, 0.4); tone('triangle', 330, 1650, 0.3, 0.15); },
  burn: () => hiss(3000, 0.2, 0.4, 'highpass'),
  oopsie: () => { tone('sawtooth', 620, 110, 0.75, 0.25); },
};
export function play(name) { if (ctx && volume > 0) SOUNDS[name]?.(); }
