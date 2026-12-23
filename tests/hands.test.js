import test from 'node:test';
import assert from 'node:assert/strict';
import { PAD, PAUSE, Pad, brandOf, buttonName, stick, thumb, turnSpeed } from '../js/pad.js';
import { Assist, HELP } from '../js/assist.js';
import { nextBox } from '../js/focus.js';

const controller = (index = 0, id = 'Xbox Wireless Controller') => ({ index, id, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });

test('a controller has a button for everything you need, and pause is free', () => {
  for (const what of ['fire', 'aim', 'jump', 'slide', 'punch', 'reload', 'othergun', 'gadget', 'gun1', 'gun2', 'gun3']) assert.ok(Object.values(PAD).includes(what), what);
  assert.equal(PAD[PAUSE], undefined);
});

test('buttons are called what is printed on your controller', () => {
  assert.equal(brandOf('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'), 'sony');
  assert.equal(brandOf('Pro Controller (Vendor: 057e Product: 2009)'), 'nintendo');
  assert.equal(brandOf('something else'), 'xbox');
  assert.equal(buttonName('jump', 'xbox'), 'A'); assert.equal(buttonName('jump', 'sony'), '\u2715'); assert.equal(buttonName('jump', 'nintendo'), 'B');
  assert.equal(buttonName('slide'), 'B'); assert.equal(buttonName('punch'), 'RB'); assert.equal(buttonName(PAUSE, 'sony'), 'Options');
});

test('a stick at rest does nothing, and a worn one still reaches all the way', () => {
  assert.deepEqual(stick(0.1, -0.08), { x: 0, y: 0 });
  assert.ok(Math.abs(Math.hypot(stick(0.67, 0.67).x, stick(0.67, 0.67).y) - 1) < 1e-9);
  assert.ok(stick(0.5, 0).x > 0.2 && stick(0.5, 0).x < 0.6);
  assert.ok(turnSpeed({ x: 0.3, y: 0 }).yaw < turnSpeed({ x: 1, y: 0 }).yaw * 0.15);
});

test('presses and releases are told once, also when the controller falls out', () => {
  const p = controller(); let list = [null, p];
  const pad = new Pad(() => list);
  assert.equal(pad.read().used, false);
  p.buttons[7] = { pressed: false, value: 0.8 }; // a trigger that only says how far
  assert.deepEqual(pad.read().down, [7]); assert.deepEqual(pad.read().down, []);
  list = [];
  assert.deepEqual(pad.read().up, [7]); assert.equal(pad.on, false);
  assert.deepEqual(pad.read().up, []);
  assert.equal(new Pad(() => { throw new Error('not allowed'); }).read().used, false);
});

test('the controller you touch is the one that plays', () => {
  const a = controller(0), b = controller(1, 'DualSense 054c'), pad = new Pad(() => [a, b]);
  pad.read(); assert.equal(pad.brand, 'xbox');
  b.buttons[0] = { pressed: true, value: 1 };
  assert.deepEqual(pad.read().down, [0]); assert.equal(pad.brand, 'sony');
});

test('holding a direction in a menu waits, then repeats', () => {
  const p = controller(), pad = new Pad(() => [p]);
  p.axes[1] = 1;
  let steps = 0;
  for (let t = 0; t < 1; t += 1 / 60) if (pad.steps(pad.read(), 1 / 60) === 'down') steps++;
  assert.ok(steps >= 5 && steps <= 8, `${steps}`);
});

test('the next button is the one you would point at', () => {
  const box = (left, top, w = 100, h = 30) => ({ left, top, right: left + w, bottom: top + h });
  const boxes = [box(0, 40), box(110, 40), box(0, 80), box(150, 0)];
  assert.equal(nextBox(box(0, 0), boxes, 'down'), 0);
  assert.equal(nextBox(box(0, 0), boxes, 'right'), 3);
  assert.equal(nextBox(box(110, 40), boxes, 'left'), 0);
  assert.equal(nextBox(box(0, 0), boxes, 'up'), -1);
  assert.equal(nextBox(box(0, 0), boxes, 'left'), -1);
});

test('the thumb stick has a quiet middle and an edge', () => {
  assert.deepEqual(thumb(3, 2, 50), { x: 0, y: 0 });
  assert.ok(Math.abs(thumb(200, 0, 50).x - 1) < 1e-9);
  assert.ok(Math.abs(thumb(0, -25, 50).y + 0.5) < 1e-9);
});

const enemy = (x, y, z, size = 0.6) => ({ key: 'e', at: { x, y, z }, size });
const look = { eye: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, clear: () => true };

test('aim help slows you down near an enemy and pulls towards it, never past it', () => {
  const help = new Assist(), aim = { ...look };
  for (let i = 0; i < 240; i++) { const t = help.step(1 / 60, { ...aim, targets: [enemy(0.8, 0, -15)] }); aim.yaw += t.yaw; aim.pitch += t.pitch; }
  const bearing = Math.atan2(-0.8, 15);
  assert.ok(help.on && help.slow < 0.7);
  assert.ok(aim.yaw < 0 && aim.yaw > bearing - 1e-6, `${aim.yaw} ${bearing}`);
});

test('aim help does nothing for enemies far off, behind walls or behind you, or while your thumbs rest', () => {
  const still = (given, t) => { const help = new Assist(), turn = help.step(1 / 60, { ...look, targets: [t], ...given }); assert.deepEqual([turn.yaw, turn.pitch], [0, 0]); return help; };
  assert.equal(still({}, enemy(6, 0, -15)).slow, 1);
  assert.equal(still({}, enemy(0, 0, 15)).slow, 1);
  assert.equal(still({}, enemy(0.8, 0, -HELP.far - 5)).slow, 1);
  assert.equal(still({ clear: () => false }, enemy(0.8, 0, -15)).on, null);
  still({ active: false }, enemy(0.8, 0, -15));
});

test('aim help follows a runner only part of the way, and less against people', () => {
  const run = (strength) => { const help = new Assist(); let yaw = 0; for (let i = 0; i <= 30; i++) yaw += help.step(1 / 60, { ...look, yaw, strength, targets: [enemy(i * 0.02, 0, -15)] }).yaw; return Math.abs(yaw); };
  const all = Math.atan2(0.6, 15);
  assert.ok(run(1) < all && run(1) > all * 0.4); assert.ok(run(HELP.versus) < run(1));
});

test('aim help does not swing along when an enemy is suddenly somewhere else', () => {
  const help = new Assist();
  help.step(1 / 60, { ...look, targets: [enemy(-0.9, 0, -15)] });
  assert.ok(Math.abs(help.step(1 / 60, { ...look, targets: [enemy(0.9, 0, -15)] }).yaw) < 0.02);
});
