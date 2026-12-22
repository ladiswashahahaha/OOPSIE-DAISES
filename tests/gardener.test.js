import test from 'node:test';
import assert from 'node:assert/strict';
import { LINES, Gardener } from '../js/gardener.js';
import { Cutscene } from '../js/cutscene.js';

test('he never stops mentioning Tel Aviv', () => {
  const all = Object.values(LINES).flat();
  assert.equal(new Set(all).size, all.length, 'a line is in there twice');
  for (const line of all) { assert.match(line, /Tel Aviv/); assert.ok(line.length < 95, `too long for his bubble: ${line}`); }
});

test('every press gives a new line, and he goes through all of them before he repeats one', () => {
  const him = new Gardener(() => {}), heard = [];
  for (let i = 0; i < LINES.chat.length; i++) { heard.push(him.poke()); him.step(5); }
  assert.equal(new Set(heard).size, LINES.chat.length);
  assert.notEqual(him.poke(), heard.at(-1));
});

test('pressing him too much annoys him, and he talks by himself when it is quiet', () => {
  let words = 0;
  const him = new Gardener(() => { words++; });
  for (let i = 0; i < 3; i++) assert.ok(LINES.chat.includes(him.poke()));
  assert.ok(LINES.poked.includes(him.poke()));
  him.step(60);
  assert.equal(him.text, '');
  assert.ok(words > 3);
  for (let i = 0; i < 400; i++) him.step(0.1, false);
  assert.equal(him.text, '', 'only when he may');
  let spoke = false;
  for (let i = 0; i < 400; i++) { him.step(0.1, true); spoke ||= !!him.text; }
  assert.ok(spoke);
});

test('a scene in its own room ends by itself or when you skip it, and is done once', () => {
  for (const skip of [true, false]) {
    const c = new Cutscene(); let done = 0;
    c.play({ room: {}, shots: [{ until: 2, view: () => ({ at: { x: 0, y: 0, z: 1 }, look: { x: 0, y: 0, z: 0 } }) }], done: () => done++ });
    assert.ok(c.room);
    for (let t = 0; t < 1; t += 0.01) c.step(0.01);
    if (skip) assert.ok(c.skip()); else for (let t = 0; t < 1.2; t += 0.01) c.step(0.01);
    assert.equal(c.room, null); assert.equal(done, 1);
  }
});
