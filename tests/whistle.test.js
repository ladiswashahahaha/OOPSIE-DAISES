// The gardener's tune: he whistles it from the start, and it follows you out there once he has gone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TUNE, Echo, Whistle, nearness } from '../js/whistle.js';
import { Gardener } from '../js/gardener.js';
import { SONGS } from '../js/songs.js';
import { GRUDGE_WAVE } from '../js/waves.js';

const DT = 1 / 60;

test('the tune plays all its notes, in key with the radio in The Garden, and stops', () => {
  const heard = [], w = new Whistle((p) => heard.push(p)); let t = 0;
  w.step(1); assert.equal(heard.length, 0);
  for (w.start(); w.on; t += DT) { w.step(DT); assert.ok(t < 8); }
  assert.equal(heard.length, TUNE.filter(([n]) => n !== null).length);
  assert.equal(SONGS.compost.root % 12, 9, 'the radio plays in A minor');
  for (const [n] of TUNE) if (n !== null) assert.ok([0, 2, 3, 5, 7, 8, 10].includes(n % 12), `${n}`);
  w.start(); w.step(DT); w.stop(); const n = heard.length; w.step(5); assert.equal(heard.length, n);
});

test('he whistles in between, but never while he talks or when he is cross', () => {
  let notes = 0; const him = new Gardener(() => {}, Math.random, () => { notes++; assert.ok(!him.text); });
  him.say('hello');
  for (let t = 0; t < 15; t += DT) him.step(DT, true);
  assert.ok(notes > 5, 'you hear it on the first visit');
  for (let t = 0; t < 200; t += DT) { if (Math.random() < DT / 5) him.poke(); him.step(DT, true); }
  him.mind(2); notes = 0;
  for (let t = 0; t < 60; t += DT) him.step(DT, true);
  assert.equal(notes, 0);
});

test('out there it gets fainter the closer he is, but never quite goes before you find him', () => {
  for (let w = 3; w < GRUDGE_WAVE - 1; w++) assert.ok(nearness(w + 1) < nearness(w));
  assert.ok(nearness(3) > 0.7); assert.ok(nearness(29) > 0.1 && nearness(29) < 0.15); assert.equal(nearness(GRUDGE_WAVE), 0);
});

test('you only hear it on his route, now and then, and when it is quiet enough', () => {
  const quiet = { grudge: true, map: {}, wave: 8, phase: 'calm', horde: { list: [] } };
  const count = (now) => { const e = new Echo(); let n = 0; for (let t = 0; t < 600; t += DT) if (e.step(DT, { ...quiet, ...now })) n++; return n; };
  const n = count({}); assert.ok(n >= 8 && n <= 18, `${n}`);
  for (const now of [{ grudge: false }, { wave: GRUDGE_WAVE }, { map: { boss: 'gardener' } }, { map: { dream: true } }, { phase: 'fight', horde: { list: Array(12) } }]) assert.equal(count(now), 0);
});
