// Plays the songs in js/songs.js with the instruments in js/instruments.js, note by note, so the band can
// follow the fight: main.js says what is going on (see cueFor) and the music gets heavier or calmer in time.
import { PLAYERS, RATE, hall, record } from './instruments.js';
import { BOSS_SONGS, QUIET_SONG, SONGS, WAVE_SONGS } from './songs.js';
import { GARDEN_EVERY } from './waves.js';

const SECTION = 4;      // bars
const AHEAD = 0.3;      // seconds written ahead, so a slow frame never makes the band stumble
const BAD = 7, EASED = 2; // a fight turns bad with this many enemies alive, and eases off at this few
const DRUM = { X: [1], x: [0.62], o: [0.3], r: [0.55, 0.75] };
const DULL = ['drone', 'choir', 'keys', 'pluck', 'finger', 'dust']; // nothing up high, so half the memory will do

// ---------- What to play when ----------
/**
 * now: { menu, garden, waves, wave, phase, boss, alive, paused, out, hush, silence }. before: the last answer.
 * Gives { song, level, muffled, dying }. Level 0 waits, 1 is a fight, 2 is a bad one.
 */
export function cueFor(now, before = {}) {
  const calm = { level: 0, muffled: false, dying: false };
  if (now.silence) return { ...calm, song: null }; // somebody is angry with you
  if (now.garden) return { ...calm, song: 'compost' };
  if (now.menu) return { ...calm, song: 'wilted' };
  const cue = { ...calm, muffled: !!now.paused, dying: !!now.out || !!now.hush };
  if (!now.waves) return { ...cue, song: WAVE_SONGS[0], level: 1 }; // practice
  if (now.arena) { // a boss's arena, also while you wait for it and after it's gone
    if (now.arena === 'oopsie' && (!now.boss || ['mercy', 'gone'].includes(now.boss.state))) return { ...cue, song: QUIET_SONG };
    const { boss } = now, awake = boss?.alive && (boss.state !== 'intro' || boss.clock > 5.8); // it all drops in when the boss's name does
    return { ...cue, song: BOSS_SONGS[now.arena], level: awake ? (boss.enraged || boss.stage > 1 ? 2 : 1) : 0 };
  }
  const song = WAVE_SONGS[Math.floor((now.wave - 1) / GARDEN_EVERY) % WAVE_SONGS.length];
  if (now.phase !== 'fight') return { ...cue, song };
  const bad = now.alive >= BAD || (before.song === song && before.level === 2 && now.alive > EASED);
  return { ...cue, song, level: bad ? 2 : 1 };
}

// ---------- Reading the songs ----------
/** One step of a bar: null to carry on, 'stop', or a list of { note, loud, style }. */
export function readStep(token, drum) {
  if (token === '.' || token === undefined) return null;
  if (token === '_') return 'stop';
  if (drum) return DRUM[token].map((loud) => ({ loud }));
  const rings = token.endsWith('!');
  return (rings ? token.slice(0, -1) : token).split('+').map((n) => ({ note: Number(n), loud: 1, rings }));
}
export const splitBar = (bar, drum) => (drum ? [...bar] : bar.split(' '));
/** What a part has to play in a section, or undefined when it sits out. */
export const barsOf = (part, section) => part[section] ?? part['*'];
/** Which recording a note needs: [voice, midi, style]. */
function recordingFor(song, part, hit, take = 0) {
  const { drum } = PLAYERS[part.play];
  if (drum) return [part.play, 0, take];
  const style = part.play === 'guitar' ? !hit.rings : part.play === 'acid' ? hit.rings : false;
  return [part.play, song.root + (part.up ?? 0) - (part.down ?? 0) + hit.note, style];
}
/** Every recording a song needs. */
export function recordingsOf(song) {
  const all = new Map();
  for (const part of song.parts) {
    const { drum, takes = 1 } = PLAYERS[part.play];
    for (const section of new Set(song.form)) for (const bar of barsOf(part, section) ?? []) for (const token of splitBar(bar, drum)) {
      const hits = readStep(token, drum);
      if (hits && hits !== 'stop') for (const hit of hits) for (let t = 0; t < takes; t++) { const r = recordingFor(song, part, hit, t); all.set(r.join(), r); }
    }
  }
  return all;
}

// ---------- The recordings ----------
const ready = new Map(); // 'voice,midi,style': AudioBuffer
function keep(key, args, recorded) {
  const half = DULL.includes(args[0]) ? 2 : 1, sides = recorded.map((d) => (half === 1 ? d : d.filter((_, i) => i % 2 === 0)));
  const buffer = new AudioBuffer({ length: sides[0].length, numberOfChannels: sides.length, sampleRate: RATE / half });
  sides.forEach((d, i) => buffer.copyToChannel(d, i));
  ready.set(key, buffer);
}
/** Someone to do the recording: next door if the browser allows it, or else here, with pauses for the game. */
function studio() {
  const here = async (args) => { await new Promise((done) => setTimeout(done, 4)); return record(...args); };
  let worker = null;
  try { worker = new Worker(import.meta.resolve('./instruments.js'), { type: 'module' }); } catch { return { ask: here, close() {} }; }
  const ask = (args) => (!worker ? here(args) : new Promise((done) => {
    worker.onmessage = ({ data }) => done(data);
    worker.onerror = () => { worker = null; done(here(args)); };
    worker.postMessage(args);
  }));
  return { ask, close: () => worker?.terminate() };
}
/** Makes every recording, one after another. The menu's song comes first. */
export async function prepareMusic() {
  const { ask, close } = studio();
  for (const song of Object.values(SONGS)) {
    for (const [key, args] of recordingsOf(song)) if (!ready.has(key)) keep(key, args, await ask(args));
    song.ready = true;
  }
  close();
}

// ---------- The band ----------
export class Band {
  constructor(ctx, out) {
    this.ctx = ctx;
    this.cue = {}; this.playing = null; this.sounding = new Set();
    // Everybody, then the wall you hear them through when the game is paused, then a hand on the loudest peaks.
    this.desk = ctx.createGain(); this.wall = ctx.createBiquadFilter(); this.level = ctx.createGain();
    const hold = ctx.createDynamicsCompressor(), lows = ctx.createBiquadFilter(), echo = ctx.createConvolver();
    this.desk.gain.value = 0.3; this.wall.type = 'lowpass'; this.wall.frequency.value = 20000; this.wall.Q.value = 0.5;
    hold.threshold.value = -15; hold.ratio.value = 4; hold.attack.value = 0.004; hold.release.value = 0.14; hold.knee.value = 8;
    const sides = hall(ctx.sampleRate), room = ctx.createBuffer(2, sides[0].length, ctx.sampleRate);
    sides.forEach((d, i) => room.copyToChannel(d, i));
    lows.type = 'lowshelf'; lows.frequency.value = 95; lows.gain.value = -4; // leaves room for the guns
    echo.normalize = false; echo.buffer = room;
    this.hall = ctx.createGain(); this.hall.connect(echo).connect(this.desk);
    this.desk.connect(lows).connect(hold).connect(this.wall).connect(this.level).connect(out);
  }

  /** Call as often as you like with what should be playing. */
  follow(cue) {
    const { ctx, cue: old } = this, now = ctx.currentTime;
    this.cue = cue;
    if (!cue.song) { if (this.playing) this.end(0.04); return; }
    if (cue.muffled !== old.muffled) {
      this.wall.frequency.cancelScheduledValues(now); this.wall.frequency.setTargetAtTime(cue.muffled ? 420 : 20000, now, cue.muffled ? 0.09 : 0.2);
      this.level.gain.setTargetAtTime(cue.muffled ? 0.7 : 1, now, 0.1);
    }
    if (cue.dying && !old.dying) this.powerDown();
    else if (cue.song !== this.playing?.name && !cue.dying) this.start(cue.song);
    else if (old.dying && !cue.dying) this.start(cue.song);
  }
  start(name) {
    const song = SONGS[name], now = this.ctx.currentTime;
    this.end(0.5);
    if (!song?.ready) { this.playing = null; return; } // still being made: follow() asks again
    const bus = this.ctx.createGain(), send = this.ctx.createGain();
    bus.gain.value = send.gain.value = song.loud ?? 1;
    bus.connect(this.desk); send.connect(this.hall);
    this.playing = { name, song, bus, send, step: 0, bar: 0, at: now + 0.12, level: this.cue.level, held: new Map(), quiet: 0 };
  }
  /** The song that is on fades away. */
  end(seconds) {
    const old = this.playing, now = this.ctx.currentTime;
    this.playing = null;
    if (!old) return;
    for (const g of [old.bus, old.send]) g.gain.setTargetAtTime(0, now, seconds / 4);
    for (const s of this.sounding) if (s.owner === old) s.source.stop(Math.max(now, s.at) + seconds * 1.5);
  }
  /** You're knocked out: the whole band runs down like a tape machine that lost its plug. */
  powerDown() {
    const now = this.ctx.currentTime;
    for (const { source, at } of this.sounding) {
      if (at > now + 0.02) { source.stop(at); continue; } // not started yet, and now it never will
      source.playbackRate.cancelScheduledValues(now); source.playbackRate.setValueAtTime(source.playbackRate.value, now);
      source.playbackRate.exponentialRampToValueAtTime(0.08, now + 1.2);
    }
    this.end(1.5);
  }

  /** Writes down the notes for the next moment. Runs a few times a second. */
  write(until = this.ctx.currentTime + AHEAD) {
    const p = this.playing;
    if (!p) return;
    const steps = p.song.steps ?? 16, length = 240 / p.song.bpm / steps, now = this.ctx.currentTime;
    while (p.at < until) {
      this.changeLevel(p, steps);
      // After a hiccup, skip what should already have sounded instead of playing it all at once.
      if (p.at >= now) this.playStep(p, steps, length);
      p.at += length;
      if (++p.step === steps) { p.step = 0; p.bar++; }
    }
  }
  /** Danger rises on the next half bar, and the song starts over from its first riff. It only drops after two calmer bars. */
  changeLevel(p, steps) {
    const want = this.cue.level;
    if (want === p.level) { p.quiet = 0; return; }
    if (want > p.level) {
      if (p.step % (steps / 2)) return;
      if (p.level === 0) { p.bar = 0; p.step = 0; }
    } else if (want > 0) { if (p.step || ++p.quiet < 3) return; } else if (p.step % (steps / 4)) return;
    p.level = want; p.quiet = 0;
    for (const [part, held] of p.held) if (!part.levels.includes(want)) { this.cut(held, p.at, want ? 0.02 : 0.5); p.held.delete(part); }
    if (!want) this.hit(p, { play: 'crash', gain: 0.4, hall: 0.4 }, { loud: 1 }, p.at); // the last chord of a fight rings out
  }
  playStep(p, steps, length) {
    const { song, step, bar } = p, section = song.form[Math.floor(bar / SECTION) % song.form.length];
    const late = step % 2 ? (song.swing ?? 0) * length : 0;
    for (const part of song.parts) {
      if (!part.levels.includes(p.level)) continue;
      const { drum } = PLAYERS[part.play], bars = barsOf(part, section);
      const hits = bars ? readStep(splitBar(bars[bar % SECTION % bars.length], drum)[step], drum) : step ? null : 'stop';
      if (!hits) continue;
      if (hits === 'stop') { const held = p.held.get(part); if (held) this.cut(held, p.at); p.held.delete(part); continue; }
      hits.forEach((hit, i) => this.hit(p, part, hit, p.at + late + (drum ? (i * length) / 2 : i * 0.006)));
    }
  }
  hit(p, part, { loud, ...hit }, at) {
    const { drum, solo, takes = 1 } = PLAYERS[part.play], { ctx } = this;
    const buffer = ready.get(recordingFor(p.song, part, hit, Math.floor(Math.random() * takes)).join());
    if (!buffer) return;
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer;
    if (drum) source.playbackRate.value = 1 + (Math.random() - 0.5) * 0.02;
    gain.gain.value = part.gain * loud * (0.95 + Math.random() * 0.1);
    source.connect(gain).connect(p.bus);
    if (part.hall) { const send = ctx.createGain(); send.gain.value = part.hall; gain.connect(send).connect(p.send); }
    if (solo) { const held = p.held.get(part); if (held) this.cut(held, at); p.held.set(part, { source, gain }); }
    source.start(at);
    const mine = { source, at, owner: p };
    this.sounding.add(mine);
    source.onended = () => { this.sounding.delete(mine); gain.disconnect(); };
  }
  cut({ source, gain }, at, seconds = 0.012) {
    gain.gain.setTargetAtTime(0, at, seconds / 3);
    source.stop(at + seconds * 2);
  }
}
