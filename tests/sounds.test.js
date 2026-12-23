import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { RECIPES } from '../js/sounds.js';
import { WEAPONS } from '../js/guns.js';
import { cues } from '../js/reload.js';

test('every sound the game asks for exists', () => {
  const root = new URL('../js/', import.meta.url), asked = new Set(WEAPONS.map((g) => g.sound));
  for (const file of readdirSync(root)) {
    const code = readFileSync(new URL(file, root)).toString();
    for (const [, inside] of code.matchAll(/\b(?:play|sound)\(([^),]*)/g)) for (const [, name] of inside.matchAll(/'([a-zA-Z]+)'/g)) asked.add(name);
    for (const [, name] of code.matchAll(/events\.push\('(\w+)'\)/g)) asked.add(name);
  }
  for (const load of ['mag', 'shells', 'break', 'dip']) for (const [, name] of cues(load, 3)) asked.add(name);
  assert.ok(asked.size > 60, `only found ${asked.size}`);
  const made = new Set([...Object.keys(RECIPES), 'parry', 'parryMore']);
  assert.deepEqual([...asked].filter((name) => !made.has(name)), []);
});
