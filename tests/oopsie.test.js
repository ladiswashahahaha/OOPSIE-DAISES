import test from 'node:test';
import assert from 'node:assert/strict';
import { Nightmare, NIGHTMARE, corrupt, middleOf } from '../js/nightmare.js';
import { Oopsie, CUT, RALLY } from '../js/oopsie.js';
import { Voice, LINES } from '../js/voice.js';
import { Horde } from '../js/enemies.js';
import { Nav } from '../js/nav.js';
import { Returned } from '../js/punch.js';
import { Build, KEEPSAKES, offer } from '../js/upgrades.js';
import { cueFor } from '../js/music.js';
import { createPlayer, stepPlayer } from '../js/player.js';
import { raycast } from '../js/world.js';
import { generateMap } from '../js/mapgen.js';
import { buildLavaPit } from '../js/lavapit.js';
import { buildAcidWell } from '../js/acidwell.js';

const DT = 1 / 60;
const still = { forward: 0, right: 0, jump: false, slide: false, yaw: 0 };
/** A battle without graphics: the nightmare, the boss, its shots and a player with a health bar. */
function setUp(map = generateMap('Oopsie'), wave = 6) {
  const log = [], sounds = new Set(), hits = [];
  const g = { log, sounds, hits, health: 100, player: createPlayer(map.spawns[0]), won: null };
  const game = {
    player: () => g.player, play: (n) => sounds.add(n), shake() {}, blackout: (on) => log.push(on ? 'black' : 'light'), white: (on) => log.push(on ? 'white' : 'clear'),
    enter(next) { b.map = next; b.nav = next.nav ??= new Nav(next); b.horde = new Horde(next, b.nav, b.api); b.boss = null; g.player = createPlayer(next.spawns[0]); b.footing = { x: g.player.x, y: g.player.y, z: g.player.z }; },
    eyes: () => ({ x: g.player.x, y: g.player.y + 1.6, z: g.player.z, yaw: 0, pitch: 0 }),
    ready() { g.health = 100; }, wake(n) { g.health = n; log.push('wake'); }, heal() { g.health = 100; }, reward: () => log.push('reward'), rematchOver: (won) => log.push(won ? 'rematch won' : 'rematch lost'),
  };
  const b = {
    map, wave, returned: new Returned(), clearShots() { this.horde.shots = []; }, freshArena: () => buildLavaPit(), carryOn: () => log.push('next wave'),
    api: {
      hurt(n) { hits.push(n); g.health -= n; b.dream.struck(); }, fire: (look, from, dir, damage) => b.horde.fire({ damage }, look, from, dir), clash: () => log.push('clash'), say: (...a) => b.dream.voice.say(...a), clearShots: () => b.clearShots(),
      explosion(at, r, _, { damage }) { const p = g.player, d = Math.hypot(p.x - at.x, p.y + 0.3 - at.y, p.z - at.z); if (d < r) b.api.hurt(damage * (1 - 0.6 * d / r)); },
      sound: (n) => sounds.add(n), shake() {}, announce() {}, warn: () => log.push('warn'), burst() {}, splash() {}, bossDone: () => { log.push('beaten'); b.dream.beaten(); },
    },
  };
  b.dream = new Nightmare(b, game);
  game.enter(map);
  return Object.assign(g, {
    b, game,
    run(seconds, each = () => {}) {
      for (let t = 0; t < seconds; t += DT) {
        each(t);
        b.dream.step(DT);
        if (!b.dream.phase || b.dream.holds) continue;
        b.horde.step(DT, g.player, b.map.lavaLevel);
        b.boss?.step(DT, g.player, b.footing);
      }
    },
    /** Asleep, up to the shiny thing, and touched. */
    wakeIt() { this.run(6); Object.assign(g.player, { ...b.dream.shiny, x: b.dream.shiny.x + 1 }); assert.ok(b.dream.touch()); },
  });
}
const calm = (boss) => { boss.enter('idle'); boss.wait = 99; };

test('any arena can turn into the nightmare, with a way to the shiny thing', () => {
  for (const map of [...Array.from({ length: 14 }, (_, i) => generateMap(`dream ${i}`)), buildLavaPit(), buildAcidWell()]) {
    const read = () => JSON.stringify(map.solids, (k, v) => (k === 'slab' ? undefined : v)), before = read(), dead = corrupt(map), nav = dead.nav ?? new Nav(dead), from = map.spawns[0], at = middleOf(dead, nav, from);
    assert.equal(read(), before, 'the real map is left alone');
    assert.deepEqual([dead.boss, dead.solids.length], ['oopsie', map.solids.length]);
    nav.aimAt(nav.locate(at.x, at.y, at.z));
    assert.ok(nav.dist[nav.locate(from.x, from.y, from.z, 5).id] < Infinity, `${map.seed}: no way there`);
    assert.ok(Math.hypot(at.x, at.z) < (map.boss ? 40 : 28), /* the bosses live in a ring */ `${map.seed}: not in the middle`);
    assert.ok(!raycast(dead.solids, { x: at.x, y: at.y + 0.5, z: at.z }, { x: 0, y: 1, z: 0 }, 6), `${map.seed}: hidden`);
  }
});

test('it goes dark, nothing happens until you touch the light, and then it wakes', () => {
  const g = setUp(), home = g.b.map;
  g.b.dream.begin();
  g.run(1); assert.deepEqual(g.log, []); // a moment to see that the wave is over
  g.run(5); assert.deepEqual(g.log, ['black', 'light']);
  assert.ok(g.b.map !== home && g.b.map.dream && g.b.dream.sad === 1);
  g.run(20); assert.equal(g.b.boss, null);
  assert.equal(g.b.dream.touch(), false); // too far away
  g.health = 30;
  g.wakeIt();
  assert.equal(g.health, 100); // a fair start
  assert.ok(g.b.boss instanceof Oopsie);
  assert.equal(g.b.boss.hit({ x: g.b.boss.x, y: g.b.boss.y + 1.3, z: g.b.boss.z + 5 }, { x: 0, y: 0, z: -1 }, 50), null); // not yet
  g.run(8);
  assert.notEqual(g.b.boss.state, 'intro');
});

test('losing: he stands over you, everything goes white, and you go on with 1 health', () => {
  const g = setUp(), home = g.b.map, { dream } = g.b;
  dream.begin(); g.wakeIt(); g.run(9);
  g.health = -5;
  assert.equal(dream.fall(), true);
  assert.equal(g.b.horde.shots.length, 0);
  let near = Infinity, last = dream.film({ x: 0, y: 0, z: 0, yaw: 0 });
  g.run(8.2, () => {
    const eye = dream.film({ x: g.player.x, y: g.player.y, z: g.player.z, yaw: 0 }), { boss } = g.b;
    assert.ok(eye && Object.values(eye).every(Number.isFinite));
    assert.ok(Math.hypot(eye.x - last.x, eye.y - last.y, eye.z - last.z) < 0.4, 'the camera never jumps');
    last = eye; near = Math.hypot(boss.x - eye.x, boss.z - eye.z);
  });
  assert.ok(near < 2.2, `he ends up over you, not ${near} m away`);
  assert.ok(last.y - g.player.y < 0.6, 'and you are on the ground');
  g.run(8);
  assert.deepEqual(g.log.filter((l) => !['clash', 'warn'].includes(l)), ['black', 'light', 'white', 'wake', 'clear', 'next wave']);
  assert.equal(g.health, NIGHTMARE.wakeWith);
  assert.equal(g.b.map, home);
  assert.deepEqual([dream.phase, dream.sad, dream.glitch, dream.film({})], [null, 0, 0, null]);
});

test('losing can end the run instead, with one switch', () => {
  const g = setUp();
  g.b.dream.begin(); g.wakeIt(); g.run(8);
  NIGHTMARE.losingEndsRun = true;
  try { assert.equal(g.b.dream.fall(), false); } finally { NIGHTMARE.losingEndsRun = false; }
});

test('winning: the colour comes back, you wake up healed and get your reward', () => {
  const g = setUp(), { dream } = g.b;
  dream.begin(); g.wakeIt(); g.run(9);
  const { boss } = g.b;
  calm(boss);
  boss.damage(1e6);
  assert.ok(boss.alive && boss.health >= boss.maxHealth * 0.4, 'you can\'t skip its second half');
  g.run(0.1); assert.equal(boss.state, 'snap');
  assert.equal(boss.damage(1e6), false); // not while it snaps
  g.run(4); assert.ok(boss.enraged);
  calm(boss); assert.equal(boss.damage(1e6), true);
  assert.equal(dream.fall(), true); // too late to die
  g.run(3); assert.ok(dream.sad < 0.6);
  g.run(9);
  assert.deepEqual(g.log.slice(-5), ['beaten', 'white', 'clear', 'next wave', 'reward']);
  assert.equal(g.health, 100);
});

test('a rematch from the Index ends in the menu, won or lost', () => {
  for (const win of [true, false]) {
    const g = setUp();
    g.b.dream.begin(true);
    assert.deepEqual(g.log, ['black']); // straight there
    g.wakeIt(); g.run(9);
    if (win) { const { boss } = g.b; boss.enraged = true; calm(boss); boss.damage(1e6); } else g.b.dream.fall();
    g.run(16);
    assert.equal(g.log.at(-1), win ? 'rematch won' : 'rematch lost');
    assert.ok(!g.log.includes('next wave') && !g.log.includes('reward'));
  }
});

test('every attack starts, warns you, ends, and never gets lost', () => {
  for (const [enraged, cornered] of [[false, false], [true, false], [true, true]]) for (const move of ['cuts', 'dive', 'flower', 'spiral', 'thorns', 'mimic', 'guard']) {
    const g = setUp(generateMap(`fight ${move}`));
    g.b.dream.begin(); g.wakeIt(); g.run(7.2);
    const { boss } = g.b;
    Object.assign(boss, { enraged, cornered }); boss.enter(move);
    let first = null, time = 0, most = 0;
    g.run(12, (t) => {
      g.health = 100;
      if (first === null && (g.hits.length || g.b.horde.shots.length)) first = t;
      most = Math.max(most, g.b.horde.shots.length);
      if (boss.state === move) time = t; else boss.wait = 99;
      assert.ok([boss.x, boss.y, boss.z, boss.yaw].every(Number.isFinite), move);
      assert.ok(Math.hypot(boss.x - g.player.x, boss.y - g.player.y, boss.z - g.player.z) < 40, `${move}: wandered off`);
    });
    assert.ok(time > 1 && time < 9, `${move} takes ${time} s`);
    if (move !== 'guard') assert.ok(first > 0.3, `${move}: first danger after ${first} s`);
    assert.ok(most < 450, `${move}: ${most} bullets`);
    assert.equal(boss.state, 'idle');
  }
});

test('its blade can be parried, only when it comes, and that leaves it wide open', () => {
  const g = setUp();
  g.b.dream.begin(); g.wakeIt(); g.run(7.2);
  const { boss } = g.b, { player } = g;
  const look = () => { const c = boss.centre(), eye = { x: player.x, y: player.y + 1.6, z: player.z }, d = Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z); return [eye, { x: (c.x - eye.x) / d, y: (c.y - eye.y) / d, z: (c.z - eye.z) / d }]; };
  boss.enter('cuts');
  let early = null, caught = null;
  g.run(1.2, () => {
    if (caught || boss.state !== 'cuts') return;
    const [eye, aim] = look();
    if (boss.clock < CUT.wind - 0.25) early ??= boss.parried(eye, aim); else if (boss.live) caught = boss.parried(eye, aim);
  });
  assert.equal(early, null);
  assert.ok(caught && Number.isFinite(caught.x));
  assert.ok(g.log.includes('clash') && g.hits.length === 0);
});

test('with folded arms it takes no bullets and sends them back', () => {
  const g = setUp();
  g.b.dream.begin(); g.wakeIt(); g.run(7.2);
  const { boss } = g.b;
  boss.enter('guard'); g.run(0.6);
  const hit = boss.hit({ x: boss.x, y: boss.y + 1.35, z: boss.z + 6 }, { x: 0, y: 0, z: -1 }, 50);
  assert.ok(hit.blocked);
  g.run(0.1);
  assert.equal(g.b.horde.shots.length, 1);
});

test('running and jumping gets you through most of it', () => {
  // Someone who only runs in circles and jumps now and then: no dodging on sight, no parries.
  const map = { solids: [{ x0: -60, x1: 60, y0: -2, y1: 0, z0: -60, z1: 60, ramp: null, kind: 'floor' }], pads: [], spots: [], spawns: [{ x: 0, y: 0, z: 9 }], seed: 'flat', lavaLevel: -60 };
  const g = setUp(map);
  Object.assign(g.b.dream, { phase: 'duel' });
  const damage = (input) => {
    g.hits.length = 0; g.player = createPlayer({ x: 0, y: 0, z: 9 });
    g.b.boss = new Oopsie(6, g.b.map, g.b.nav, g.b.api, g.player); g.b.horde.shots = [];
    const start = g.b.dream.clock;
    for (let r = 0; r < 60; r += DT) { stepPlayer(g.player, input(r), DT, g.b.map); g.player.events.length = 0; g.b.horde.step(DT, g.player, -60); g.b.boss.step(DT, g.player, g.player); }
    assert.equal(g.b.dream.clock, start);
    return g.hits.reduce((a, n) => a + n, 0);
  };
  const lazy = damage(() => still), busy = damage((t) => ({ ...still, forward: 1, yaw: t * 0.9, jump: t % 1.6 < 0.1, slide: t % 3 > 2.4 }));
  assert.ok(lazy > 250, `standing still costs ${lazy}`);
  assert.ok(busy < lazy * 0.6, `running costs ${busy}, standing still ${lazy}`);
});

test('its blade goes where you are heading, so running straight on does not save you', () => {
  const map = { solids: [{ x0: -90, x1: 90, y0: -2, y1: 0, z0: -90, z1: 90, ramp: null, kind: 'floor' }], pads: [], spots: [], spawns: [{ x: 0, y: 0, z: 0 }], seed: 'flat', lavaLevel: -60 };
  const cut = (turns) => {
    let hits = 0;
    for (let i = 0; i < 20; i++) {
      const g = setUp(map); Object.assign(g.b.dream, { phase: 'duel' });
      const boss = new Oopsie(6, map, g.b.nav, g.b.api, g.player); boss.enter('cuts');
      boss.spotNear = (p, far) => ({ x: p.x + Math.sin(i / 20 * 2 * Math.PI) * far, y: 0.1, z: p.z + Math.cos(i / 20 * 2 * Math.PI) * far }); // from every side
      let way = 1;
      for (let t = -0.6; t < 0.75; t += DT) {
        if (turns && boss.clock > CUT.locks + 0.04) way = -1;
        stepPlayer(g.player, { ...still, right: way }, DT, map); g.player.events.length = 0;
        if (t >= 0 && !boss.cut) boss.step(DT, g.player, g.player); // only its first cut
      }
      hits += g.hits.length;
    }
    return hits;
  };
  const straight = cut(false), turning = cut(true);
  assert.ok(straight >= 18, `${straight} of 20 hit someone running straight on`);
  assert.ok(turning <= 10, `${turning} of 20 hit someone who turns round`);
});

test('near the end it stops resting', () => {
  const g = setUp();
  g.b.dream.begin(); g.wakeIt(); g.run(7.2);
  const { boss } = g.b;
  boss.enraged = true; const before = boss.tempo;
  calm(boss); boss.health = boss.maxHealth * 0.19; g.run(0.1);
  assert.ok(boss.cornered && boss.tempo > before);
  for (let i = 0; i < 20; i++) { boss.rest(); assert.equal(boss.wait, 0); }
});

test('with friends one attack goes for everyone still standing', () => {
  const g = setUp(), a = createPlayer({ x: 0, y: 0, z: 0 }), b = createPlayer({ x: 9, y: 0, z: 0 }), gone = createPlayer({ x: 0, y: 0, z: 9 }), boss = new Oopsie(5, g.b.map, g.b.nav, g.b.api, a);
  assert.equal(boss.mark(3, a), a); // alone
  boss.crowd = [a, b];
  assert.deepEqual([0, 1, 2].map((n) => boss.mark(n, b) === b), [true, false, true]);
  assert.equal(boss.mark(1, gone), gone);
});

test('swinging over and over gets you nowhere, and a parry now and then does', () => {
  const damage = (every, echoes) => {
    const g = setUp(), boss = new Oopsie(6, g.b.map, g.b.nav, g.b.api, g.player), away = createPlayer({ x: 0, y: 500, z: 0 });
    let done = 0, bats = 0, seen = 0, swings = 0;
    for (let t = 0; t < 20; t += every, swings++) { // every punch catches as much as it can: thirty shots
      boss.punched(); if (boss.punch.wise) seen++;
      for (let i = 0; i < 30 * (1 + echoes); i++) { const n = boss.rally(boss.punch, i < 30 ? 130 : 65); if (n === 'bat') bats++; else done += n; }
      for (let s = 0; s < every; s += DT) boss.harm(DT, away);
    }
    return { done, bats, seen, swings };
  };
  for (const echoes of [0, 2]) {
    const spam = damage(0.55, echoes), calm = damage(1.4, echoes);
    assert.equal(calm.seen, 0, 'with a second and a half between punches they all count');
    assert.ok(spam.seen > spam.swings * 0.5, `${spam.seen} of ${spam.swings} seen through`);
    assert.equal(spam.bats, spam.seen * RALLY.most);
    assert.ok(calm.done <= calm.swings * RALLY.cap && calm.done > 0);
    assert.ok(spam.done < 6200 * 0.5, `spamming does ${spam.done}`);
  }
});

test('a punch it saw coming does not stop its blade, and a shot it bats back flies at you', () => {
  const g = setUp(), boss = new Oopsie(5, g.b.map, g.b.nav, g.b.api, createPlayer({ x: 0, y: 0, z: 0 }), { x: 0, y: 0, z: 1.5 }), eye = { x: 0, y: 1.6, z: 0 }, aim = { x: 0, y: 0, z: 1 };
  const swing = () => { Object.assign(boss, { state: 'cuts', live: true }); return boss.parried(eye, aim); };
  for (let i = 0; i < 4; i++) boss.punched();
  assert.equal(swing(), null);
  boss.rhythm = 0; boss.punched();
  assert.ok(swing());
  boss.bat(createPlayer({ x: 0, y: 0, z: -9 }));
  const s = g.b.horde.shots.at(-1);
  assert.ok(s.look === 'batted' && s.vz < -20);
});

test('its voice says whole lines, one word at a time, and not the same one twice', () => {
  const words = [], v = new Voice((w) => words.push(w));
  assert.ok(v.say('intro')); assert.equal(v.say('taunt'), false); // it doesn't interrupt itself
  const seen = new Set();
  for (let t = 0; t < 4; t += DT) { v.step(DT); seen.add(v.text); }
  assert.ok(LINES.intro.includes([...seen].filter(Boolean).at(-1)));
  assert.equal(v.text, '');
  assert.equal(words.length, [...seen].filter(Boolean).at(-1).split(' ').length);
  for (let i = 0, before = ''; i < 20; i++) { v.say('taunt', true); const line = v.words.join(' '); assert.notEqual(line, before); before = line; }
  v.clear();
  let said = 0;
  for (let t = 0; t < 120; t += DT) { const was = v.left; v.step(DT, true); if (v.left > was) said++; }
  assert.ok(said >= 6 && said <= 14, `${said} lines in two minutes`);
});

test('the Torn Scarf sends parried shots back as three, and the Garden never has it', () => {
  const b = new Build();
  assert.equal(b.stats.echoes, 0);
  for (let i = 0; i < 200; i++) assert.ok(!Object.values(offer(b)).flat().some((u) => KEEPSAKES.includes(u)));
  b.take('scarf');
  const foes = { list: [], hit: () => null }, count = (echoes) => { const r = new Returned(); r.catch([[{ shots: [{ x: 0, y: 1.6, z: -1, r: 0.2 }] }, 'shots']], foes, [], { x: 0, y: 1.6, z: 0 }, { x: 0, y: 0, z: -1 }, echoes); return r.list; };
  assert.equal(count(0).length, 1);
  const three = count(b.stats.echoes);
  assert.equal(three.length, 3);
  assert.ok(three[1].damage < three[0].damage);
});

test('it has its own music, and none in the dark', () => {
  const now = { waves: true, wave: 4, phase: 'dream', arena: 'oopsie' };
  assert.equal(cueFor(now).song, 'forgetmenot');
  assert.equal(cueFor({ ...now, boss: { alive: true, state: 'idle' } }).song, 'neverwatered');
  assert.equal(cueFor({ ...now, boss: { alive: true, state: 'idle', enraged: true } }).level, 2);
  assert.equal(cueFor({ ...now, boss: { alive: true, state: 'mercy' } }).song, 'forgetmenot');
  assert.ok(cueFor({ ...now, hush: true }).dying);
});

/** Two computers in one room. What the host tells takes a trip over the wire; `up` is who can still stand. */
function together() {
  const host = setUp(), guest = setUp(), up = [true, true], told = [];
  const pass = (what, ...args) => { told.push(what); guest.b.dream[what](...JSON.parse(JSON.stringify(args))); };
  host.b.link = { players: 2, get hope() { return up.some(Boolean); }, tell: (name, args) => pass(...args) };
  host.b.share = (name, what, ...args) => { host.b.dream[what](...args); pass(what, ...args); };
  guest.b.link = { guest: true, touch: () => host.b.dream.touchedBy(guest.player) };
  for (const g of [host, guest]) g.game.rise = () => g.log.push('rise');
  const run = (seconds) => { for (let t = 0; t < seconds; t += DT) for (const g of [host, guest]) { g.b.dream.step(DT); if (g === host && !g.b.dream.holds) g.b.boss?.step(DT, g.player, g.b.footing); } };
  const wakeIt = () => { host.b.dream.share('begin'); run(6); Object.assign(guest.player, guest.b.dream.shiny); assert.ok(guest.b.dream.touch()); };
  const copy = () => { guest.b.boss = new Oopsie(5, guest.b.map, guest.b.nav, guest.b.api, guest.player); guest.b.boss.unpack(JSON.parse(JSON.stringify(host.b.boss.pack()))); };
  return { host, guest, up, told, run, wakeIt, copy };
}

test('with friends you all fall asleep together, and any of you can wake him', () => {
  const { host, guest, wakeIt, run } = together();
  wakeIt();
  assert.equal(guest.b.map.seed, host.b.map.seed);
  assert.deepEqual([host.b.dream.phase, guest.b.dream.phase, guest.b.dream.shiny], ['duel', 'duel', null]);
  assert.equal(guest.b.boss, null, 'only the host makes him');
  const alone = new Oopsie(5, host.b.map, host.b.nav, host.b.api, host.player);
  assert.ok(host.b.boss.maxHealth > alone.maxHealth * 1.5);
  run(3.2); assert.equal(guest.b.dream.voice.text.split(' ')[0], host.b.dream.voice.text.split(' ')[0]);
});

test('with friends going down is not the end, but all of you going down is: 1 health, and on you go', () => {
  const { host, guest, up, wakeIt, run, copy, told } = together();
  wakeIt(); run(8);
  assert.equal(host.b.dream.fall(), false); // you go down as usual
  up[0] = false; run(4);
  assert.equal(host.b.dream.phase, 'duel');
  copy(); up[1] = false; run(2);
  assert.deepEqual([host.b.dream.phase, guest.b.dream.phase], ['mercy', 'mercy']);
  run(16);
  for (const g of [host, guest]) { assert.equal(g.health, NIGHTMARE.wakeWith); assert.equal(g.b.dream.phase, null); assert.ok(!g.b.map.dream); }
  assert.equal(host.log.filter((l) => l === 'next wave').length, 1);
  assert.ok(!guest.log.includes('next wave'), 'only the host moves on');
  assert.deepEqual(told.filter((w) => w !== 'speak'), ['begin', 'sleep', 'shine', 'rouse', 'lost', 'wake']);
});

test('beating him together rewards everyone', () => {
  const { host, guest, wakeIt, run } = together();
  wakeIt(); run(8);
  for (const g of [host, guest]) g.b.dream.beaten();
  run(8);
  for (const g of [host, guest]) assert.equal(g.log.at(-1), 'reward');
});

test('a friend who comes in halfway ends up in the same dream', () => {
  for (const [when, phase] of [[1, 'before'], [3, 'slip'], [6, 'quiet'], [null, 'duel']]) {
    const { host, wakeIt, run } = together(), late = setUp();
    late.b.link = { guest: true };
    if (when) { host.b.dream.share('begin'); run(when); } else wakeIt();
    late.b.dream.join(JSON.parse(JSON.stringify(host.b.dream.pack())));
    assert.equal(late.b.dream.phase, phase);
    assert.equal(!!late.b.map.dream, !!host.b.map.dream);
    if (phase === 'quiet') assert.ok(late.b.dream.shiny);
  }
});

test('a cut hits each player once, also on a copy, and a parry holds until the host has heard', () => {
  const g = setUp(), at = { x: 0, y: 0, z: 0 }, copy = new Oopsie(5, g.b.map, g.b.nav, g.b.api, g.player, at), p = createPlayer(at), row = { state: 'cuts', clock: 0.55, did: 2, x: 0, y: 0, z: 1, vx: 0, vy: 0, vz: 0, yaw: 0, up: 1, glitch: 0, enraged: false, loose: 0, live: true, slashing: true, swing: 1, blinks: 1, health: 100, maxHealth: 100, hot: false, trail: [] };
  copy.unpack(row); copy.harm(DT, p); copy.unpack(row); copy.harm(DT, p);
  assert.equal(g.hits.length, 1);
  copy.unpack({ ...row, swing: 2, slashing: false });
  assert.ok(copy.parried({ x: 0, y: 1.6, z: -1.5 }, { x: 0, y: 0, z: 1 }));
  copy.unpack({ ...row, swing: 2 }); copy.harm(DT, p);
  assert.equal(copy.state, 'reel'); assert.equal(g.hits.length, 1);
  copy.unpack({ ...row, x: 9, blinks: 1.5 }); assert.equal(copy.x, 0, 'never half way through a blink');
});
