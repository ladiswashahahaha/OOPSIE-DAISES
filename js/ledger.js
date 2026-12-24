// Keeps the books of one run of waves mode: what hurt you, what you hurt, and how long each boss took. The end
// screen (report.js) shows it, and shareText turns it into words to paste somewhere. Everyone's browser counts for
// its own player, and nothing is sent anywhere. No graphics and no page in here.
import { KINDS } from './enemies.js';
import { weapon } from './guns.js';
import { ALL } from './upgrades.js';

export const LINK = 'https://ladiswashahahaha.github.io/OOPSIE-DAISES/';
const SAVE = 'oopsie-last-run';
const LAST = 5;      // how many of the hits before you fell are kept
const SHORT = 20;    // seconds: a run you left sooner than this isn't worth remembering

/** Whose bullet that was. */
const SHOOTER = { dart: 'shooty', spiral: 'spinny', rain: 'floaty', seeker: 'seeky', orb: 'splitty', shard: 'splitty', bit: 'splitty', hook: 'yoinky', slug: 'snipey', spark: 'spark', petal: 'oopsie', pellet: 'oopsie', thorn: 'oopsie', batted: 'oopsie' };
const PLACES = { lava: 'The lava', fall: 'The long way down', spark: 'A burning enemy', stamper: 'A stamper', unknown: 'Something' };
/** What each kind of hit is called. A boss can have its own word for one. */
const WORDS = {
  wave: 'shockwave', bolt: 'bullet', strike: 'strike from above', blob: 'thrown lump', touch: 'you touched it', burn: 'you were on fire',
  bite: 'bite', bash: 'bash', landing: 'landed on you', blast: 'blew up', burst: 'burst into bullets',
  dart: 'dart', spiral: 'spiral of bullets', rain: 'rain of bullets', seeker: 'homing shot', orb: 'orb', shard: 'orb splinter', bit: 'orb splinter', hook: 'hook', slug: 'sniper shot', spark: 'burst into bullets',
};
const THEIRS = {
  demolisher: { slam: 'fist', sweep: 'arm sweep', beam: 'lava beam', blob: 'magma' },
  devourer: { charge: 'charge', bite: 'swallowed you', blob: 'acid', puddle: 'acid puddle', bolt: 'spit' },
  landlord: { stomp: 'foot', jump: 'jumped on you', vent: 'hot air from below', wrecker: 'wrecking ball', blob: 'furniture' },
  overseer: { gaze: 'stare', beam: 'turning beam', strike: 'lightning' },
  toelicker: { tongue: 'tongue', swallow: 'ate your toe', flood: 'bath water', breath: 'breath', sweep: 'tongue sweep', bolt: 'toenail', blob: 'spit' },
  sole: { othershoe: 'the other shoe', stomp: 'stomp', bolt: 'toenail' },
  reaper: { jump: 'came down on you', scythe: 'scythe', thrown: 'thrown scythe', finger: 'pointed at you', deadline: 'missed a deadline' },
  gardener: { swing: 'scooter swing', hose: 'watering can', hat: 'hat', eyes: 'eyes in the dark', ball: 'paddle ball', strike: 'weeds', blob: 'fig', bolt: 'flower', touch: 'you touched him' },
  hunger: { sweep: 'arm', drop: 'fell on you', swallow: 'breathed you in', strike: 'hand', blob: 'insides', bolt: 'spit' },
  oopsie: { blade: 'blade', dive: 'dive', petal: 'petals', thorn: 'thorn', pellet: 'your own shotgun', batted: 'your own shot' },
};
export const wordFor = (who, how) => THEIRS[who]?.[how] ?? WORDS[how] ?? '';
const upgrade = Object.fromEntries(ALL.map((u) => [u.id, u.name]));
/** What did the damage: a weapon, a fist, one of your special items, or a shot you sent back. */
export const toolName = (id) => (id === 'parry' ? 'Parried shots' : weapon[id]?.name ?? upgrade[id] ?? 'Something else');

const tenth = (n) => Math.round(n * 10) / 10;
export const clock = (s) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
const most = (key) => (a, b) => b[key] - a[key];

export class Ledger {
  /** store: localStorage, or anything like it. bossName(kind): what a boss is called. */
  constructor(store, bossName) {
    Object.assign(this, { store, bossName, on: false, last: null });
    try { const old = JSON.parse(store.getItem(SAVE)); if (Number.isFinite(old?.wave) && [old.bosses, old.weapons, old.taken, old.waves].every(Array.isArray)) this.last = old; } catch { /* storage may be blocked */ }
  }
  /** The one you fight if you started from the Index, if any. */
  open({ wave, seed, fight = null, players = 1, version = '' }) {
    Object.assign(this, { on: true, start: wave, seed, fight, players, version, wave, seconds: 0, kills: 0, bosses: [], waves: {}, tools: {}, sources: {}, hits: [], downs: [], falls: 0, boss: null });
  }
  nameOf(who) { return KINDS[who]?.name ?? PLACES[who] ?? this.bossName(who) ?? PLACES.unknown; }

  // ---------- While you play ----------
  /** boss: { kind, level } while there is one to fight. busy: is there a fight on? Between waves only the run's own clock counts. */
  step(dt, { wave, boss = null, busy = true, players = 1 }) {
    if (!this.on) return;
    this.seconds += dt; this.wave = wave; this.players = Math.max(this.players, players);
    if (busy) this.page.seconds += dt;
    if (!boss) { this.boss = null; return; }
    if (this.boss?.kind !== boss.kind || this.boss.wave !== wave) {
      this.boss = this.bosses.find((b) => b.kind === boss.kind && b.wave === wave && !b.beaten); // you were away for a moment
      if (!this.boss) this.bosses.push(this.boss = { kind: boss.kind, name: this.nameOf(boss.kind), wave, level: boss.level ?? 1, seconds: 0, beaten: false, taken: 0, dealt: 0, downs: 0 });
    }
    this.boss.seconds += dt;
  }
  get page() { return (this.waves[this.wave] ??= { seconds: 0, taken: 0 }); }
  /** Something cost you health. who: an enemy, a boss, 'lava' or 'fall'. how: the kind of hit, or the look of the shot. here: the boss of this arena, which is who it was if nobody else says so. */
  hurt(amount, { who, how, here } = {}) {
    const by = who ?? SHOOTER[how] ?? here ?? 'unknown', cause = { who: by, how: how ?? '' };
    if (!this.on || !(amount > 0)) return cause;
    const s = (this.sources[by] ??= { damage: 0, hits: 0, ways: {} });
    s.damage += amount; s.hits++; s.ways[cause.how] = (s.ways[cause.how] ?? 0) + amount;
    this.page.taken += amount; if (this.boss) this.boss.taken += amount;
    this.hits.push({ ...cause, damage: amount, at: this.seconds });
    if (this.hits.length > LAST) this.hits.shift();
    return cause;
  }
  /** You're knocked out, by whatever hit you last. */
  down() {
    if (!this.on) return;
    if (this.boss) this.boss.downs++;
    const hit = this.hits.at(-1);
    this.downs.push({ wave: this.wave, who: hit?.who ?? 'unknown', how: hit?.how ?? '', damage: hit?.damage ?? 0, hits: this.hits.map((h) => ({ ...h, ago: this.seconds - h.at })) });
    this.hits = [];
  }
  /** You hurt something. by: the id of the weapon or item. */
  dealt(by, amount, killed = false, boss = false) {
    if (!this.on || !by) return;
    const t = (this.tools[by] ??= { damage: 0, kills: 0 });
    t.damage += Math.max(0, amount); if (killed) t.kills++;
    if (boss && this.boss) this.boss.dealt += Math.max(0, amount);
  }
  killed() { if (this.on) this.kills++; }
  beaten(kind) { const b = this.on && this.bosses.findLast((o) => o.kind === kind); if (b) b.beaten = true; }

  // ---------- Afterwards ----------
  /** The run is over. end: 'died', 'won' or 'quit'. more: { wave, team: everyone's kills, build, daily }. Returns it as plain data, and keeps it as `last`. */
  close(end, { wave = this.wave, team = this.kills, build = null, daily = null, when = new Date() } = {}) {
    if (!this.on) return null;
    this.on = false;
    if (end === 'quit' && this.seconds < SHORT) return null;
    const fell = end === 'won' ? null : this.downs.at(-1), named = (o) => ({ ...o, name: this.nameOf(o.who), way: wordFor(o.who, o.how), damage: tenth(o.damage) });
    const run = {
      end, wave, start: this.start, seed: this.seed, fight: this.fight, fightName: this.fight && this.bossName(this.fight), players: this.players, version: this.version, when: when.toISOString().slice(0, 10), daily,
      seconds: tenth(this.seconds), kills: this.kills, team, downs: this.downs.map(({ hits, ...d }) => named(d)),
      killer: end === 'died' && fell ? { ...named(fell), hits: fell.hits.map((h) => ({ ...named(h), ago: tenth(h.ago) })) } : null,
      bosses: this.bosses.map((b) => ({ ...b, seconds: tenth(b.seconds), taken: Math.round(b.taken), dealt: Math.round(b.dealt) })),
      weapons: Object.entries(this.tools).map(([id, t]) => ({ id, name: toolName(id), damage: Math.round(t.damage), kills: t.kills })).sort(most('damage')),
      taken: Object.entries(this.sources).map(([who, s]) => ({ who, name: this.nameOf(who), damage: Math.round(s.damage), hits: s.hits, ways: Object.entries(s.ways).map(([how, n]) => ({ how, way: wordFor(who, how), damage: Math.round(n) })).sort(most('damage')) })).sort(most('damage')),
      waves: Object.entries(this.waves).map(([n, w]) => ({ wave: Number(n), seconds: Math.round(w.seconds), taken: Math.round(w.taken) })),
      upgrades: Object.entries(build?.levels ?? {}).map(([id, level]) => ({ id, name: upgrade[id] ?? id, level })), loadout: (build?.loadout ?? []).map(toolName), health: build?.stats.maxHealth ?? 100,
    };
    this.last = run;
    try { this.store.setItem(SAVE, JSON.stringify(run)); } catch { /* fine */ }
    return run;
  }
}

/** What to call it. */
export function headline(run) {
  if (run.fight && run.end === 'won') return `You beat ${run.fightName}`;
  if (run.fight) return run.end === 'died' ? `${run.fightName} won` : `You left ${run.fightName} waiting`;
  return run.end === 'quit' ? `You left on wave ${run.wave}` : `You reached wave ${run.wave}`;
}
/** Everything about a run in words, to paste to a friend, or to whoever balances the game. daily: { name } if it was the daily run. */
export function shareText(run, daily = run.daily) {
  const list = (items, none = 'none') => items.join(', ') || none, way = (o) => (o.way ? ` (${o.way})` : '');
  const lines = [
    `OOPSIE DAISIES: ${daily ? `Daily run, ${daily.name}` : run.when}`,
    `${headline(run)}${run.start > 1 && !run.fight ? `, started at wave ${run.start}` : ''}. ${run.kills} kills${run.players > 1 ? ` (${run.team} together, ${run.players} players)` : ''} in ${clock(run.seconds)}.`,
    ...(run.killer ? [`Killed by: ${run.killer.name}${way(run.killer)}`, `Last hits: ${list(run.killer.hits.map((h) => `${h.name}${way(h)} ${Math.round(h.damage)}, ${h.ago} s before`)).replaceAll(' s before, ', ' s before; ')}`] : []),
    `Bosses: ${list(run.bosses.map((b) => `${b.name} on wave ${b.wave} ${b.beaten ? 'beaten in' : 'not beaten after'} ${clock(b.seconds)} (level ${b.level}, cost you ${b.taken} health${b.downs ? `, down ${b.downs}x` : ''}, you did ${b.dealt})`)).replaceAll('), ', '); ')}`,
    `Damage done: ${list(run.weapons.map((w) => `${w.name} ${w.damage} (${w.kills} kills)`))}`,
    `Damage taken: ${list(run.taken.map((t) => `${t.name} ${t.damage} in ${t.hits} hits${t.ways.length > 1 ? ` (${t.ways.map((w) => `${w.way || 'other'} ${w.damage}`).join(', ')})` : ''}`))}`,
    ...(run.downs.length > 1 ? [`Knocked out: ${list(run.downs.map((d) => `wave ${d.wave} by ${d.name}${way(d)}`))}`] : []),
    `Waves (seconds/health lost): ${list(run.waves.map((w) => `${w.wave}: ${w.seconds}/${w.taken}`))}`,
    `Guns: ${list(run.loadout)}. Max health ${run.health}.`,
    `Upgrades: ${list(run.upgrades.map((u) => (u.level > 1 ? `${u.name} ${u.level}` : u.name)))}`,
    `Map ${run.seed}, version ${run.version}`,
  ];
  if (daily) lines.push(LINK);
  return lines.join('\n');
}
