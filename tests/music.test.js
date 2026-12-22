import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLAYERS, record } from '../js/instruments.js';
import { Band, barsOf, cueFor, readStep, recordingsOf, splitBar } from '../js/music.js';
import { BOSS_SONGS, SONGS, WAVE_SONGS } from '../js/songs.js';
import { BOSSES_ABOUT } from '../js/waves.js';

test('every song is written correctly', () => {
  for (const [name, song] of Object.entries(SONGS)) for (const part of song.parts) {
    assert.ok(PLAYERS[part.play], `${name}: nobody plays ${part.play}`);
    const { drum } = PLAYERS[part.play];
    for (const section of Object.keys(part).filter((k) => /^([A-Z]|\*)$/.test(k))) {
      assert.ok(section === '*' || song.form.includes(section), `${name}: ${part.play} has a section ${section} that never comes`);
      assert.equal(4 % part[section].length, 0, `${name}: ${part.play} ${section} doesn't fit in 4 bars`);
      for (const bar of part[section]) {
        const steps = splitBar(bar, drum);
        assert.equal(steps.length, song.steps ?? 16, `${name}: ${part.play} ${section}: "${bar}"`);
        for (const hits of steps.map((s) => readStep(s, drum))) if (Array.isArray(hits)) for (const h of hits) assert.ok(drum || Number.isInteger(h.note), `${name}: "${bar}"`);
      }
    }
  }
});

test('something is playing in every bar, at every level of danger', () => {
  const levels = (name) => (WAVE_SONGS.includes(name) || Object.values(BOSS_SONGS).includes(name) ? [0, 1, 2] : [0]);
  for (const [name, song] of Object.entries(SONGS)) for (const level of levels(name)) for (const section of new Set(song.form)) {
    assert.ok(song.parts.filter((p) => p.levels.includes(level) && barsOf(p, section)).length >= 3, `${name} ${section} at level ${level} is nearly empty`);
  }
});

test('every recording is sound, and none is too loud', () => {
  const seen = new Set();
  for (const song of Object.values(SONGS)) for (const [key, args] of recordingsOf(song)) {
    if (seen.has(key)) continue;
    seen.add(key);
    for (const side of record(...args)) {
      const top = side.reduce((a, x) => (Number.isNaN(x) ? NaN : Math.max(a, Math.abs(x))), 0);
      assert.ok(top > 0.1 && top <= 1, `${key} peaks at ${top}`);
    }
  }
});

test('the music follows the game', () => {
  const wave = { waves: true, wave: 1, phase: 'fight', alive: 2 };
  assert.equal(cueFor({ menu: true }).song, 'wilted');
  assert.equal(cueFor({ ...wave, garden: true }).song, 'compost');
  assert.deepEqual([1, 2, 3, 5, 7].map((n) => cueFor({ ...wave, wave: n }).song), ['weedkiller', 'weedkiller', 'rootrot', 'thorns', 'weedkiller']);
  assert.equal(cueFor({ ...wave, phase: 'calm' }).level, 0);
  assert.equal(cueFor(wave).level, 1);
  const bad = cueFor({ ...wave, alive: 7 });
  assert.equal(bad.level, 2);
  assert.equal(cueFor({ ...wave, alive: 4 }, bad).level, 2, 'stays bad until it really eases off');
  assert.equal(cueFor({ ...wave, alive: 2 }, bad).level, 1);
  assert.equal(cueFor({ ...wave, paused: true }).muffled, true);
  assert.equal(cueFor({ ...wave, out: true }).dying, true);
  for (const kind of BOSSES_ABOUT) {
    const fight = (boss) => cueFor({ waves: true, wave: 10, phase: 'boss', arena: kind, boss });
    assert.ok(SONGS[fight(null).song], `${kind} has a song`);
    assert.equal(fight({ alive: true, state: 'intro', clock: 2 }).level, 0);
    assert.equal(fight({ alive: true, state: 'intro', clock: 6 }).level, 1);
    assert.equal(fight({ alive: true, state: 'idle', enraged: true }).level, 2);
    assert.equal(fight({ alive: false, state: 'dying', enraged: true }).level, 0);
  }
});

/** Just enough of a browser to count the bars. */
function pretend() {
  const node = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : (t[k] = ['gain', 'frequency', 'Q', 'threshold', 'ratio', 'attack', 'release', 'knee'].includes(k) ? { value: 0, setTargetAtTime() {}, cancelScheduledValues() {} } : k === 'connect' ? (n) => n : () => {})) });
  return { currentTime: 0, sampleRate: 48000, createGain: node, createBiquadFilter: node, createDynamicsCompressor: node, createConvolver: node, createBuffer: (_, length, sampleRate) => ({ length, sampleRate, copyToChannel() {} }) };
}
test('a fight starts on the beat with the first riff, and only calms down after a while', () => {
  const ctx = pretend(), band = new Band(ctx, {}), song = SONGS.weedkiller, bar = 240 / song.bpm;
  song.ready = true;
  const run = (level, seconds) => { for (const end = ctx.currentTime + seconds; ctx.currentTime < end; ctx.currentTime += 0.05) { band.follow({ song: 'weedkiller', level, muffled: false, dying: false }); band.write(); } };
  run(0, bar * 2.7);
  assert.equal(band.playing.level, 0);
  run(1, bar * 0.7);
  assert.equal(band.playing.level, 1);
  assert.ok(band.playing.bar <= 1, 'the song starts over when the fight does');
  run(2, bar);
  assert.equal(band.playing.level, 2);
  run(1, bar);
  assert.equal(band.playing.level, 2, 'not yet');
  run(1, bar * 3);
  assert.equal(band.playing.level, 1);
  ctx.currentTime += 5; // the browser froze
  band.write();
  assert.ok(band.playing.at >= ctx.currentTime && band.playing.at < ctx.currentTime + 1);
});

test('the echo is made for the speed the computer runs its sound at', () => {
  // Browsers refuse any other, and then there is no music at all. Most Windows computers use 48000.
  for (const rate of [44100, 48000, 96000]) {
    let echo;
    const ctx = pretend(), made = ctx.createConvolver;
    new Band({ ...ctx, sampleRate: rate, createConvolver: () => (echo = made()) }, {});
    assert.equal(echo.buffer.sampleRate, rate);
    assert.ok(Math.abs(echo.buffer.length / rate - 1.6) < 0.01);
  }
});

test('music has its own slider', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url)).toString();
  assert.match(page, /<input type="range" id="music"/);
});
