import test from 'node:test';
import assert from 'node:assert/strict';
import { Versus, RULES, startsOf, placeOf, FIRST_BOT } from '../js/versus.js';
import { PVP, strength, mostFor } from '../js/pvp.js';
import { Bot, SKILLS } from '../js/bots.js';
import { VersusLink, tidy } from '../js/versuslink.js';
import { Coop, Member } from '../js/coop.js';
import { WEAPONS } from '../js/guns.js';
import { ALL, Build, catchUp } from '../js/upgrades.js';
import { generateMap } from '../js/mapgen.js';
import { createPlayer } from '../js/player.js';

const DT = 1 / 120;
const quiet = (extra = {}) => new Proxy(extra, { get: (o, k) => o[k] ?? (() => {}) });
const maps = new Map();
const mapOf = (seed) => { if (!maps.has(seed)) maps.set(seed, generateMap(seed)); return maps.get(seed); };

/** A match with a player who stands still, or lets a bot play for them. */
function match({ size = 1, skill = 'normal', auto = null, seed = 'sunny-goose-1' } = {}) {
  const log = [], me = { id: 0, side: 0, name: 'Me', state: 'up', body: createPlayer({ x: 0, y: 0, z: 0 }), health: 100 };
  let seeds = 0;
  const game = quiet({
    you: () => me, people: () => [me], member: () => null, newSeed: () => `fresh-${++seeds % 2}`,
    enter: (s) => { versus.floor = -38.5; return mapOf(s); },
    spawn: (at) => { me.state = 'up'; me.health = 100; me.body = createPlayer(at); log.push(['spawn', at]); },
    suffer: (what, args) => { if (what !== 'hurt' || me.state !== 'up') return; me.health -= args[0]; if (me.health <= 0) { me.state = 'out'; versus.youFell(); } },
    garden: (n) => { log.push(['garden', n]); versus.youAreBack(); }, finish: (score) => { log.push(['over', score]); versus.stop(); },
    fell: (f, by) => log.push(['fell', f.id, by?.id]), show: (by, name, args) => log.push(['show', by, name, args]),
  });
  const versus = new Versus(game);
  versus.start({ size, skill, seed });
  if (auto) { // a bot in your place
    const line = versus.line.bind(versus);
    versus.bots.unshift(new Bot(FIRST_BOT + 50, 'You', 0, versus));
    versus.fill = (people) => { const n = { 0: 0, 1: 0 }; while (versus.bots.length < size * 2) versus.bots.push(new Bot(FIRST_BOT + versus.bots.length, 'B', versus.bots.filter((b) => b.team === 0).length < size ? 0 : 1, versus)); return versus.bots; };
    versus.people = () => [];
    versus.line = line; versus.nextRound();
  }
  return { versus, me, log };
}
/** Hits a fighter until they are out. */
const finish = (m, f) => { for (let t = 0; t < 5 && f.up; t += DT) { m.versus.side.damage(f, 999); m.versus.step(DT); } };
const play = (m, seconds, until = () => false) => { let t = 0; for (; t < seconds && m.versus.on && !until(); t += DT) m.versus.step(DT); return t; };

test('nothing takes someone from full health to nothing in one hit, but everything still hurts', () => {
  const fresh = { maxHealth: 100 };
  assert.ok(PVP.most < 100); assert.equal(mostFor(fresh), 70); assert.equal(mostFor({ maxHealth: 250 }), 175, 'big hits keep counting against somebody who has grown');
  for (const w of WEAPONS) if (w.damage) assert.ok(strength(w.damage) > 1, w.id);
  const { versus } = match();
  assert.equal(versus.side.strength(2000, fresh), PVP.most); assert.equal(versus.side.strength(50, fresh), 50 * PVP.damage); assert.equal(strength(-5), 0);
});

test('the teams start across the map from each other, on solid ground', () => {
  for (const seed of ['sunny-goose-1', 'a', 'b', 'c', 'Oopsie']) for (let n = 0; n < 4; n++) {
    const map = mapOf(seed), [a, b] = startsOf(map, n);
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 50, `${seed} ${n}`);
    const spots = [a, b].flatMap((s) => [0, 1, 2, 3].map((i) => placeOf(map, s, i)));
    assert.ok(spots.every((s) => s.y > -20));
  }
});

test('a round goes countdown, fight, point, and the next one swaps sides', () => {
  const m = match(), { versus, log } = m, first = versus.home;
  assert.equal(versus.phase, 'intro'); assert.ok(versus.frozen);
  assert.equal(versus.side.list.length, 0, 'nobody to shoot at yet');
  play(m, RULES.countdown + 0.1);
  assert.equal(versus.phase, 'fight'); assert.equal(versus.side.list.length, 1);
  const bot = versus.side.list[0];
  versus.side.damage(bot, 5000); assert.ok(bot.up, 'even a nuclear bomb leaves something');
  finish(m, bot);
  assert.ok(!bot.up); assert.ok(log.some((l) => l[0] === 'fell' && l[1] === bot.id && l[2] === 0)); assert.equal(versus.kills, 1);
  play(m, 1); assert.deepEqual(versus.score, [1, 0]); assert.equal(versus.phase, 'after');
  play(m, RULES.after); assert.equal(versus.round, 2);
  assert.ok(Math.hypot(versus.home.x - first.x, versus.home.z - first.z) > 50);
});

test('The Garden comes after every two rounds, on a new map, and it goes on until somebody ends it', () => {
  const m = match(), { versus, log } = m, scored = [];
  versus.game = new Proxy(versus.game, { get: (o, k) => (k === 'scored' ? (...a) => scored.push(a) : o[k]) });
  for (let rounds = 1; rounds <= 60; rounds++) {
    play(m, 60, () => versus.phase === 'fight');
    assert.equal(versus.round, rounds);
    finish(m, versus.side.list[0]);
    play(m, 60, () => versus.phase !== 'fight');
    if (rounds === RULES.garden + 1) assert.notEqual(versus.seed, 'sunny-goose-1');
  }
  assert.ok(versus.on); assert.deepEqual(versus.score, [60, 0]);
  assert.deepEqual(log.filter((l) => l[0] === 'garden').map((l) => l[1]).slice(0, 4), [2, 4, 6, 8]);
  assert.deepEqual(scored.at(-1), [60, 60], 'rounds won, and in a row');
  versus.finish();
  assert.deepEqual(log.at(-1), ['over', [60, 0]]); assert.ok(!versus.on);
});

test('bots never stop growing, and grow faster when their team is far behind', () => {
  const { versus } = match(), bot = versus.bots[0], picks = () => Object.values(bot.build.levels).reduce((a, b) => a + b, 0);
  for (let i = 0; i < 80; i++) { const before = picks(); bot.grow(); assert.equal(picks(), before + 3, `visit ${i}`); }
  let before = picks(); versus.score = [RULES.behind - 1, 0]; versus.share('garden'); assert.equal(picks(), before + 3);
  before = picks(); versus.score = [RULES.behind, 0]; versus.share('garden'); assert.equal(picks(), before + 6);
});

test('there is always something to pick, and joining late starts you level with the others', () => {
  const build = new Build();
  catchUp(build, 100);
  assert.equal(Object.keys(build.levels).length > 20, true);
  assert.ok(build.stats.maxHealth > 200);
  for (const id of ['compost', 'grease']) assert.ok(build.level(id) > 0, id);
  const late = new Build(); catchUp(late, 3);
  assert.ok(Object.values(late.levels).reduce((a, b) => a + b, 0) >= 7);
});

test('bots grow in The Garden, and only things that do something for them', () => {
  const { versus } = match(), bot = versus.bots[0];
  for (let i = 0; i < 6; i++) bot.grow();
  assert.ok(Object.keys(bot.build.levels).length >= 6);
  for (const id of ['fireflies', 'bounce', 'popper', 'spring']) assert.ok(!bot.build.levels[id]);
  assert.equal(bot.build.loadout[2], 'blaster');
  assert.ok(Object.keys(bot.build.levels).every((id) => ALL.some((u) => u.id === id)));
});

test('a bot finds someone who stands still and wins, whoever they are', () => {
  for (const [skill, seed] of [['easy', 'a'], ['normal', 'b'], ['hard', 'c']]) {
    const m = match({ skill, seed }), took = play(m, 90, () => m.versus.phase === 'after');
    assert.deepEqual(m.versus.score, [0, 1], `${skill} after ${took}`);
  }
});

test('bots fight whole matches against each other, with every gun, and rounds always end', () => {
  const m = match({ size: 3, auto: true, seed: 'd' }), { versus, log } = m;
  const guns = WEAPONS.filter((w) => w.slot < 2);
  let longest = 0, fight = 0;
  const step = versus.nextRound.bind(versus); let n = 0;
  versus.nextRound = () => { for (const b of versus.bots) { b.build.swap(guns[n++ % guns.length].id); b.equip(); } step(); };
  for (let t = 0; t < 600 && versus.on; t += DT) { versus.step(DT); fight = versus.phase === 'fight' ? versus.clock : 0; longest = Math.max(longest, fight); }
  assert.ok(versus.on, 'and the match goes on'); assert.ok(versus.round > 12, `${versus.round}`);
  assert.ok(longest < RULES.wilt + 100 / RULES.wiltRate, `${longest}`);
  const kills = log.filter((l) => l[0] === 'fell'), mine = kills.filter((l) => l[2] !== undefined);
  assert.ok(mine.length > kills.length * 0.6, `${mine.length} of ${kills.length} were somebody's doing`);
});

test('the round ends by itself when nobody finds anybody', () => {
  const m = match(), { versus } = m;
  versus.bots[0].step = function (dt) { if (versus.wilting) { this.health -= versus.wiltOf(this.maxHealth) * dt; if (this.health <= 0) this.die(); } };
  versus.bots[0].maxHealth = 300; versus.bots[0].health = 300;
  play(m, RULES.wilt + 100 / RULES.wiltRate + 5, () => versus.phase === 'after');
  assert.deepEqual(versus.score, [1, 0]);
});

test('what others send is checked before it does anything', () => {
  assert.ok(Number.isFinite(tidy('hurt', [1e99])[0])); assert.deepEqual(tidy('hurt', [-5]), [0]); assert.deepEqual(tidy('hurt', ['x']), [0]);
  assert.equal(tidy('constructor', [1]), null); assert.equal(tidy('hurt', null), null);
  assert.deepEqual(tidy('shove', [{ x: 9, y: 'no' }, 1e9]), [{ x: 1.5, y: 0, z: 0 }, 60]);
});

// ---------- With friends ----------
/** Two or more computers, joined by a wire that always works. */
function party(count, { size = 1 } = {}) {
  const sent = (v) => JSON.parse(JSON.stringify(v)), ones = [];
  for (let n = 0; n < count; n++) {
    const me = { state: n ? 'late' : 'up', body: createPlayer({ x: 0, y: 0, z: 0 }), health: 100, gardens: 0 }, one = { me, log: [] };
    const battle = { link: null, dream: {} };
    const coop = one.coop = new Coop({ version: '1', battle, body: () => me.body, status: () => me.state, changed() {}, dressed() {}, gone() {}, look: () => ({ levels: {}, loadout: ['rifle', 'shotgun', 'blaster'], style: {} }),
      state: () => ({ x: me.body.x, y: me.body.y, z: me.body.z, vx: 0, vy: 0, vz: 0, f: 1, h: me.health, m: 100, s: me.state }),
      start(m) { versus.link = coop.link; versus.join(m.versus); me.state = 'out'; }, matchOver: (score) => { one.log.push(['over', score]); versus.stop(); } });
    const versus = one.versus = coop.game.versus = new Versus(quiet({
      you: () => coop.you, people: () => coop.everyone, member: (id) => coop.members.get(id), newSeed: () => 'b', enter: (s) => { versus.floor = -38.5; return mapOf(s); },
      spawn: (at) => { me.state = 'up'; me.health = 100; me.body = createPlayer(at); }, sitOut: () => { me.state = 'out'; },
      suffer: (what, args) => { one.log.push([what, ...args]); if (what === 'hurt' && me.state === 'up') { me.health -= args[0]; if (me.health <= 0) { me.state = 'out'; versus.youFell(); } } },
      garden: () => { me.gardens++; me.state = 'garden'; }, finish: (score) => coop.finishMatch(score), fell: (f, by) => one.log.push(['fell', f.id, by?.id]), show: (by, name) => one.log.push(['show', by, name]),
    }));
    let now = 0; coop.clock = () => now; one.tick = (dt) => { now += dt; coop.frame(dt); if (versus.on) versus.step(dt); };
    ones.push(one);
  }
  const [host, ...guests] = ones, links = new Map();
  host.coop.role = 'host'; host.coop.code = 'AAAAA';
  host.coop.room = { links, send: (id, m) => ones[id].coop.hear(0, sent(m)), all: (m, quick, except) => { for (const g of guests) if (g.id !== except) g.coop.hear(0, sent(m)); } };
  guests.forEach((g, i) => { g.id = i + 1; g.coop.role = 'guest'; g.coop.room = { send: (_, m) => host.coop.hear(g.id, sent(m)) }; g.coop.room.send(0, { k: 'hi', v: '1', name: `Guest ${g.id}` }); });
  host.coop.beginMatch(); host.versus.link = host.coop.link; host.versus.start({ size, skill: 'normal', seed: 'a' }); host.coop.announce();
  const run = (seconds, until = () => false) => { for (let t = 0; t < seconds && !until(); t += DT) for (const o of ones) o.tick(DT); };
  return { ones, host, guests, run };
}

test('friends: one against one, over the wire, to the end of a match', () => {
  const p = party(2), { host, guests: [guest] } = p;
  assert.equal(guest.coop.you.side, 1, 'they start on the other team');
  p.run(5, () => host.versus.phase === 'fight' && guest.versus.phase === 'fight'); p.run(0.2);
  assert.equal(guest.versus.phase, 'fight'); assert.equal(host.versus.bots.length, 0);
  assert.deepEqual(host.versus.side.list.map((f) => f.id), [1]); assert.deepEqual(guest.versus.side.list.map((f) => f.id), [0]);
  host.versus.side.damage(host.versus.side.list[0], 60);
  assert.equal(guest.me.health, 100 - 60 * PVP.damage, 'their own computer takes it off');
  guest.versus.side.shove(guest.versus.side.list[0], { x: 1, y: 0, z: 0 }, 20);
  assert.equal(host.log.at(-1)[0], 'shove');
  for (let i = 0; i < 2; i++) guest.versus.side.damage(guest.versus.side.list[0], 300);
  p.run(0.2);
  assert.deepEqual(host.versus.score, [0, 1]); assert.deepEqual(guest.versus.score, [0, 1]); assert.equal(guest.versus.kills, 1);
  for (let i = 0; i < 60 && (host.versus.score[1] < 9 || host.versus.phase === 'garden'); i++) {
    p.run(20, () => !host.versus.on || host.versus.phase === 'garden' || (guest.versus.phase === 'fight' && guest.versus.side.list.length));
    if (!host.versus.on) break;
    if (host.versus.phase === 'garden') {
      p.run(3); assert.equal(host.versus.phase, 'garden', 'it waits for both');
      for (const o of p.ones) { o.me.state = 'up'; o.versus.youAreBack(); }
      p.run(1, () => host.versus.phase !== 'garden'); assert.equal(host.versus.phase, 'intro'); continue;
    }
    for (let k = 0; k < 3; k++) if (guest.versus.side.list[0]) guest.versus.side.damage(guest.versus.side.list[0], 300);
    p.run(0.3);
  }
  const { score, round } = host.versus;
  assert.ok(score[1] > 7, 'no number of wins ends it'); assert.equal(guest.me.gardens, Math.floor((round - 1) / RULES.garden));
  guest.versus.finish(); assert.ok(host.versus.on, 'only the host can end it');
  host.versus.finish();
  assert.deepEqual(guest.log.at(-1), ['over', score]); assert.deepEqual(host.log.at(-1), ['over', score]);
  assert.ok(!guest.coop.running && !host.coop.running);
});

test('friends: bots fill up the teams and everyone sees them, and one who leaves is replaced', () => {
  const p = party(3, { size: 2 }), { host, guests: [a, b] } = p;
  assert.deepEqual(host.coop.everyone.map((m) => m.side), [0, 1, 0]);
  p.run(5, () => a.versus.phase === 'fight'); p.run(0.3);
  assert.equal(host.versus.bots.length, 1); assert.equal(a.versus.players.size, 4);
  const bot = host.versus.bots[0], copy = a.versus.players.get(bot.id);
  assert.ok(Math.hypot(copy.body.x - bot.body.x, copy.body.z - bot.body.z) < 3, 'the bot is in the same place for everyone');
  assert.ok(b.versus.side.list.includes(b.versus.players.get(bot.id)), 'and can be shot at');
  const before = bot.health; b.versus.side.damage(b.versus.players.get(bot.id), 40); assert.ok(bot.health < before);
  b.coop.room = { send() {} }; host.coop.room.all = (m) => a.coop.hear(0, JSON.parse(JSON.stringify(m)));
  host.coop.lost(2);
  assert.ok(host.versus.dead.has(2));
  host.versus.side.damage(host.versus.players.get(1), 999); host.versus.side.damage(host.versus.players.get(1), 999);
  host.versus.side.damage(bot, 999); host.versus.side.damage(bot, 999);
  p.run(8, () => host.versus.round === 2 && host.versus.phase === 'fight');
  assert.equal(host.versus.players.size, 4); assert.ok(!host.versus.players.has(2)); assert.equal(host.versus.bots.length, 2);
});

test('friends: someone who joins halfway watches, and plays the next round', () => {
  const p = party(2, { size: 1 }), { host, guests: [guest] } = p;
  p.run(5, () => host.versus.phase === 'fight');
  guest.versus.stop(); guest.coop.end(); guest.me.state = 'late'; host.coop.lost(1);
  guest.coop.room.send(0, { k: 'hi', v: '1', name: 'Back again' });
  assert.ok(guest.versus.on); assert.equal(guest.me.state, 'out');
  p.run(8, () => guest.versus.round === 2);
  assert.equal(guest.me.state, 'up'); assert.ok(guest.versus.playing);
});

test('only rounds won by your own team count for you', () => {
  const { versus } = match();
  let mine = 0;
  versus.game = quiet({ scored: () => mine++ });
  const { team } = versus.you;
  versus.share('won', 1 - team, [0, 1]); versus.share('won', null, [0, 1]);
  assert.equal(mine, 0);
  versus.share('won', team, [1, 1]);
  assert.equal(mine, 1); assert.equal(versus.streak, 1);
  versus.share('won', 1 - team, [1, 2]); assert.deepEqual([versus.wins, versus.streak], [1, 0]);
});
