import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTIONS, defaultBinds, readBinds, assign, actionFor, refusal, keyName } from '../js/keybinds.js';
import { Progress, ENEMY_GOAL, BOSS_GOAL } from '../js/progress.js';

const shelf = () => { const kept = {}; return { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } }; };

test('every action starts with a key, and no key does two things', () => {
  const all = Object.values(defaultBinds()).flat().filter(Boolean);
  assert.equal(new Set(all).size, all.length);
  for (const a of ACTIONS) { assert.ok(a.keys.some(Boolean), a.name); for (const k of a.keys) if (k) assert.equal(refusal(k), null); }
});

test('giving a key to another action takes it from the first', () => {
  const binds = defaultBinds();
  assert.equal(assign(binds, 'jump', 1, 'KeyW'), 'forward');
  assert.deepEqual(binds.jump, ['Space', 'KeyW']);
  assert.deepEqual(binds.forward, [null, 'ArrowUp']);
  assert.equal(actionFor(binds, 'KeyW'), 'jump');
  assert.equal(assign(binds, 'jump', 0, 'KeyW'), null); // swaps its own two keys
  assert.deepEqual(binds.jump, ['KeyW', 'Space']);
  assign(binds, 'jump', 0, null);
  assert.equal(actionFor(binds, 'KeyW'), null);
});

test('saved keys come back, and broken saves are repaired', () => {
  const binds = defaultBinds();
  assign(binds, 'fire', 0, 'KeyF');
  assert.deepEqual(readBinds(JSON.parse(JSON.stringify(binds))), binds);
  for (const bad of [null, 7, 'x', [], {}]) assert.deepEqual(readBinds(bad), defaultBinds());
  const fixed = readBinds({ jump: ['KeyR', 'KeyR'], slide: ['ControlLeft', 5] });
  assert.deepEqual(fixed.jump, ['KeyR', null]);
  assert.deepEqual(fixed.slide, [null, null]);
  assert.deepEqual(fixed.reload, [null, null]); // the player already uses R for jumping
});

test('keys that belong to the browser are refused, and names follow the keyboard', () => {
  for (const code of ['Escape', 'ControlLeft', 'MetaLeft', 'F5', 'F11', '']) assert.ok(refusal(code), code);
  assert.equal(keyName('KeyQ'), 'Q');
  assert.equal(keyName('Semicolon', { Semicolon: 'ö' }), 'Ö');
  assert.equal(keyName('Mouse0'), 'Left click');
});

test('the Index unlocks an enemy on the 15th kill and a boss on the first, and remembers', () => {
  const store = shelf(), goals = { zoomy: ENEMY_GOAL, demolisher: BOSS_GOAL };
  let p = new Progress(goals, store);
  for (let i = 0; i < 14; i++) assert.equal(p.add('zoomy'), false);
  p = new Progress(goals, store);
  assert.equal(p.unlocked('zoomy'), false);
  assert.equal(p.add('zoomy'), true);
  assert.equal(p.add('zoomy'), false); // only news once
  assert.equal(p.add('demolisher'), true);
  p = new Progress(goals, store);
  assert.ok(p.unlocked('zoomy') && p.unlocked('demolisher'));
  assert.equal(new Progress(goals, null).counts.zoomy, 0); // storage blocked
});
