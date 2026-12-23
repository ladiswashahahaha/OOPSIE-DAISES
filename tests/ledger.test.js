import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Ledger, shareText, wordFor, clock, headline, LINK } from '../js/ledger.js';
import { Build, EQUIPMENT } from '../js/upgrades.js';
import { SHOTS } from '../js/gunners.js';

const shelf = () => { const kept = {}; return { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } }; };
const names = { demolisher: 'THE DEMOLISHER', oopsie: 'THE OOPSIE' };
const book = (store = shelf(), more = {}) => { const l = new Ledger(store, (k) => names[k]); l.open({ wave: 1, seed: 'sunny-goose-1', version: 'abc', ...more }); return l; };

test('it knows what killed you, and what came before it', () => {
  const l = book();
  l.step(5, { wave: 3 });
  l.hurt(8, { how: 'dart' }); l.step(1.5, { wave: 3 }); l.hurt(20, { who: 'zoomy', how: 'bite' }); l.down();
  const run = l.close('died');
  assert.equal(run.killer.name, 'Zoomy McZoomface'); assert.equal(run.killer.way, 'bite');
  assert.deepEqual(run.killer.hits.map((h) => [h.who, h.ago]), [['shooty', 1.5], ['zoomy', 0]]);
  assert.deepEqual(run.waves, [{ wave: 3, seconds: 7, taken: 28 }]);
});

test('a boss is timed apart from the wave clock, and beating it is noted', () => {
  const l = book(), boss = { kind: 'demolisher', level: 1 };
  l.step(10, { wave: 9 }); l.step(30, { wave: 10, boss }); l.hurt(18, { how: 'wave', here: 'demolisher' });
  l.step(1, { wave: 10 }); l.step(12.5, { wave: 10, boss }); // back again: still the same fight
  l.dealt('rifle', 400, true, true); l.beaten('demolisher');
  l.step(3, { wave: 20, boss: { kind: 'demolisher', level: 2 } });
  const run = l.close('quit');
  assert.deepEqual(run.bosses.map((b) => [b.wave, b.seconds, b.beaten, b.taken, b.dealt]), [[10, 42.5, true, 18, 400], [20, 3, false, 0, 0]]);
  assert.equal(run.taken[0].ways[0].way, 'shockwave');
  assert.equal(run.killer, null);
});

test('weapons are sorted by what they did, items and parries included', () => {
  const l = book();
  l.step(60, { wave: 2 });
  l.dealt('rifle', 50); l.dealt('bee', 70, true); l.dealt('parry', 10); l.dealt(null, 999); l.dealt('rifle', 60, true);
  assert.deepEqual(l.close('died').weapons, [{ id: 'rifle', name: 'Assault Rifle', damage: 110, kills: 1 }, { id: 'bee', name: 'Guard Bee', damage: 70, kills: 1 }, { id: 'parry', name: 'Parried shots', damage: 10, kills: 0 }]);
});

test('the last run survives a reload, a quick look around does not replace it, and broken saves are ignored', () => {
  const store = shelf(), l = book(store);
  l.step(30, { wave: 4 });
  const run = l.close('died');
  assert.deepEqual(new Ledger(store, () => '').last, run);
  l.open({ wave: 1, seed: 'x' }); l.step(3, { wave: 1 });
  assert.equal(l.close('quit'), null); assert.equal(l.last, run); assert.equal(l.close('died'), null);
  for (const bad of ['{', '7', '{"wave":3}', 'null']) assert.equal(new Ledger({ getItem: () => bad }, () => '').last, null);
});

test('the text has everything in it, and a daily run has its title and the link', () => {
  const l = book(shelf(), { players: 2 }), build = new Build();
  build.take('bee'); build.take('bee');
  l.step(75, { wave: 10, boss: { kind: 'demolisher', level: 1 }, players: 2 }); l.dealt('shotgun', 200, true); l.killed(); l.hurt(100, { how: 'beam', here: 'demolisher' }); l.down();
  const run = l.close('died', { team: 9, build }), text = shareText(run);
  for (const part of ['You reached wave 10', '1 kills (9 together, 2 players) in 1:15', 'Killed by: THE DEMOLISHER (lava beam)', 'not beaten after 1:15', 'Shotgun 200', 'Guard Bee 2', 'sunny-goose-1', 'version abc']) assert.ok(text.includes(part), part);
  assert.ok(!/undefined|NaN|null/.test(text), text); assert.ok(!text.includes(LINK));
  const daily = shareText(run, { day: '2026-12-23', name: '23 December 2026' });
  assert.ok(daily.split('\n')[0].endsWith('Daily run, 23 December 2026')); assert.equal(daily.split('\n').at(-1), LINK);
});

test('every kind of hit in the game has a word for it', () => {
  for (const look of Object.keys(SHOTS)) assert.ok(wordFor('oopsie', look), look);
  for (const kind of ['demolisher', 'devourer', 'landlord', 'overseer', 'toelicker', 'sole', 'reaper', 'grudge', 'hunger', 'oopsie', 'boss', 'enemies', 'specials']) {
    const code = readFileSync(new URL(`../js/${kind}.js`, import.meta.url), 'utf8'), who = kind === 'grudge' ? 'gardener' : kind;
    for (const [, how] of code.matchAll(/how: '(\w+)'/g)) assert.ok(wordFor(who, how), `${kind} ${how}`);
    for (const call of code.matchAll(/api\.hurt\(.*?\{([^{}]*)\}\)/g)) assert.match(call[1], /\bhow\b/, `${kind}: ${call[0]}`);
  }
  assert.ok(EQUIPMENT.length);
  assert.equal(clock(59.7), '1:00'); assert.equal(headline({ fight: 'oopsie', fightName: 'THE OOPSIE', end: 'won' }), 'You beat THE OOPSIE');
});
