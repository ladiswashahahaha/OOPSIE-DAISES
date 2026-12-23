// Plays the sounds. What they are made of is in js/sounds.js; only the parry is built here, on the spot.
// The music is in js/music.js; here it only gets its own volume.
import { Band } from './music.js';
import { METAL, RECIPES, dirtCurve, render, strike, whiteNoise } from './sounds.js';

let ctx = null, master = null, noise = null, volume = 0.5, loudness = 1;

export function wakeAudio() {
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (navigator.audioSession) navigator.audioSession.type = 'playback'; // iPhones: also with the ringer off, like any other game
    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    noise = whiteNoise(ctx);
    buildRoom();
    stage = ctx.createGain();
    stage.gain.value = musicVolume;
    stage.connect(ctx.destination);
    band = new Band(ctx, stage);
    setInterval(keepPlaying, 60);
  }
  ctx.resume();
}
export function setVolume(v) { volume = v; if (master) master.gain.value = v; }

// ---------- Music ----------
let band = null, stage = null, musicVolume = 0.4, cue = null;
export function setMusicVolume(v) { musicVolume = v; if (stage) stage.gain.setTargetAtTime(v, ctx.currentTime, 0.03); }
/** What should be playing: an answer from cueFor in js/music.js. */
export function setMusic(next) { cue = next; }
function keepPlaying() {
  if (document.hidden || musicVolume <= 0) { if (band.playing) band.end(0.3); return; } // follow() starts it again
  if (ctx.state !== 'running' || !cue) return;
  band.follow(cue);
  band.write();
}

// ---------- The big stone room everything echoes in ----------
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

// ---------- The parry ----------
// Tones that start on a clean chime sound like a doorbell. Struck metal is a hard crack first, then
// overtones that don't line up with each other, the high ones dying first, in a big stone room.
function parried(strength) {
  const now = ctx.currentTime, out = ctx.createGain(), dirt = ctx.createWaveShaper(), send = ctx.createGain();
  out.gain.value = 0.62 * strength * loudness;
  dirt.curve = dirtCurve(2.4); // drives everything a little, so it bites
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

// ---------- Everything else ----------
const ready = {}; // name: its finished versions
const making = {};
function prepare(name) {
  return making[name] ??= (async () => {
    for (let i = 0; i < RECIPES[name].takes; i++) (ready[name] ??= []).push(await render(name));
  })().catch((e) => console.warn(`No sound for ${name}`, e));
}
/** Makes every sound, one at a time, so the game never has to wait for them. */
export async function prepareSounds() { for (const name in RECIPES) await prepare(name); }

const last = {}; // name: when it last played, how loud, and which version
function start(name, loud, pitch) {
  const { room: echo, wander } = RECIPES[name], takes = ready[name], before = last[name], now = ctx.currentTime;
  if (before && now - before.at < 0.02 && loud <= before.loud) return; // twelve pellets landing at once are one hit
  let pick = Math.floor(Math.random() * takes.length);
  if (pick === before?.pick) pick = (pick + 1) % takes.length;
  last[name] = { at: now, loud, pick };
  const source = ctx.createBufferSource(), gain = ctx.createGain(), send = ctx.createGain();
  source.buffer = takes[pick];
  source.playbackRate.value = pitch * (1 + (Math.random() * 2 - 1) * wander);
  gain.gain.value = loud; send.gain.value = echo;
  source.connect(gain).connect(master);
  gain.connect(send).connect(room);
  source.start();
}

/** loud: 1 is right next to you, 0 is too far away to hear. pitch: 2 is twice as high and twice as short. */
export function play(name, loud = 1, pitch = 1) {
  if (!ctx || volume <= 0 || loud < 0.03) return;
  if (name === 'parry' || name === 'parryMore') { // parryMore is the rest of a burst: the same metal, further back
    loudness = loud;
    parried(name === 'parry' ? 1 : 0.35);
    loudness = 1;
  } else if (ready[name]?.length) start(name, loud, pitch);
  else if (RECIPES[name]) { // still being made: play it if it's done in a blink, or not at all
    const asked = ctx.currentTime;
    prepare(name).then(() => { if (ready[name]?.length && ctx.currentTime - asked < 0.1) start(name, loud, pitch); });
  }
}
