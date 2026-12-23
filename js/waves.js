// What each wave holds and how the difficulty climbs. Change numbers here to retune the mode.
export const BOSS_EVERY = 10;
export const GARDEN_EVERY = 2; // the Garden opens after every second wave
export const BOSSES_ABOUT = ['demolisher', 'devourer', 'landlord', 'overseer']; // any of them can turn up on any boss wave
export const SUMMONS = 'organs-for-feet'; // a map code. A run from the start on that map has the Hunger waiting at the first boss wave
/** Is this what you type to wake him up? However you space it or shout it. */
export const summons = (code) => String(code).trim().toLowerCase().replace(/[\s_-]+/g, '-') === SUMMONS;
export const GRUDGE_WAVE = 30; // where the gardener is waiting, once you have made him angry. Until then no boss turns up at all
export const STATIC_FROM = 15; // from here on you go in and out of The Garden through static on that route, not through the shutter
/** Until then the maps get greener every wave: how overgrown this one is, from 0 to 1. */
export const growth = (wave) => Math.max(0, Math.min(1, (wave - GARDEN_EVERY) / (GRUDGE_WAVE - GARDEN_EVERY)));
export const HARD_BOSSES = ['toelicker', 'reaper']; // from HARD_FROM on they can too, and twice as often as each of the others
export const HARD_FROM = 20;

// weight: how common it is. cost: how much of the wave it uses up. from: first wave it appears in.
const ROSTER = [
  { kind: 'zoomy', from: 1, weight: 5, cost: 1 },
  { kind: 'explody', from: 2, weight: 3, cost: 1.3 },
  { kind: 'shooty', from: 3, weight: 3, cost: 1.5 },
  { kind: 'floaty', from: 3, weight: 3.5, cost: 1.5 },
  { kind: 'spinny', from: 4, weight: 3.5, cost: 1.8 },
  { kind: 'shieldy', from: 5, weight: 2, cost: 2.5 },
  { kind: 'splitty', from: 6, weight: 2.5, cost: 2.2 },
  { kind: 'seeky', from: 7, weight: 2.5, cost: 1.9 },
  { kind: 'stompy', from: 8, weight: 2, cost: 2.4, most: 4 },
  { kind: 'yoinky', from: 9, weight: 2, cost: 2.4, most: 3 },
  { kind: 'snipey', from: 11, weight: 1.6, cost: 2.2, most: 3 },
  { kind: 'healy', from: 13, weight: 1.6, cost: 2.4, most: 2 },
  { kind: 'sneaky', from: 16, weight: 2, cost: 1.8, most: 4 },
];
// most: how many of them one wave can have (more with friends), so none of them takes over.

/**
 * From THEMES_FROM on, some waves are about one thing. of: how common each kind is in it. from: first wave it can come.
 * gap: how much quicker they arrive. alive: how many more there can be at once.
 */
export const THEMES_FROM = 12;
const THEMES = [
  { name: 'Stampede', from: 12, of: { zoomy: 6, explody: 3, stompy: 1.5, sneaky: 1 }, gap: 0.6, alive: 1.25 },
  { name: 'Chance of bullets', from: 12, of: { floaty: 3, spinny: 3, splitty: 2, seeky: 2, shooty: 2 } },
  { name: 'Hop to it', from: 14, of: { stompy: 5, explody: 2, zoomy: 2, spinny: 1 }, most: 2.5 },
  { name: 'Come here', from: 14, of: { yoinky: 4, shieldy: 3, explody: 3 }, most: 2.5 },
  { name: 'Stay out of the light', from: 16, of: { snipey: 3, shieldy: 2, floaty: 2, zoomy: 2 }, most: 2 },
  { name: 'House call', from: 17, of: { healy: 2, shieldy: 2, splitty: 2, stompy: 2, yoinky: 1.5 }, most: 2 },
  { name: 'Behind you', from: 19, of: { sneaky: 5, floaty: 2, shooty: 1.5 }, most: 3 },
];
/** What wave n is about, or null for a mixed one. About every other wave has a theme, and never one that brings a newcomer. */
export function waveTheme(n, random = Math.random) {
  const wild = wildness(n);
  if (n < THEMES_FROM || n % BOSS_EVERY === 0 || ROSTER.some((r) => r.from === n) || (!wild && random() > 0.55)) return null;
  const open = THEMES.filter((t) => t.from <= n), draw = () => open.splice(Math.min(open.length - 1, Math.floor(random() * open.length)), 1)[0];
  const one = draw();
  if (wild < TWO_AT_ONCE) return one;
  const two = draw(), of = { ...one.of };
  for (const [kind, weight] of Object.entries(two.of)) of[kind] = (of[kind] ?? 0) + weight;
  return { name: `${one.name} + ${two.name}`, of, gap: Math.min(one.gap ?? 1, two.gap ?? 1), alive: Math.max(one.alive ?? 1, two.alive ?? 1), most: Math.max(one.most ?? 1, two.most ?? 1) };
}

/** How much more every extra player brings with them: more enemies, a bit tougher, and much tougher bosses. */
export const FRIENDS = { budget: 0.65, alive: 0.35, health: 0.15, boss: 0.75 };

/** After this wave it climbs a bit faster than before. */
const LATE = 15;
/**
 * After this wave it goes crazy. By now you have so many upgrades that holding the trigger would be enough, so besides
 * tougher enemies it brings things you can't just shoot at: packs that drop in together, faster bullets, burning
 * enemies that burst into a ring of bullets when they die, and a theme every wave (two at once a little later).
 */
export const WILD = 30;
export const wildness = (n) => Math.max(0, n - WILD);
const TWO_AT_ONCE = 6; // this many waves in
export const CROWD = 56;      // never more than this at once, however many friends: computers have limits too

/** Everything about wave n. Health and damage never stop growing; the rest levels off. */
export function waveSpec(n, players = 1) {
  const extra = players - 1, late = Math.max(0, n - LATE), wild = wildness(n);
  return {
    n,
    boss: n % BOSS_EVERY === 0,
    bossLevel: Math.ceil(n / BOSS_EVERY),
    budget: (4 + n * 1.8 + late * 0.3) * (1 + wild * 0.04) * (1 + FRIENDS.budget * extra),
    bossHealth: 1 + FRIENDS.boss * extra,
    health: (1 + (n - 1) * 0.05 + late ** 2 * 0.0004) * 1.05 ** wild * (1 + FRIENDS.health * extra),
    damage: (1 + (n - 1) * 0.035 + late * 0.006) * 1.02 ** wild,
    speed: Math.min(1.35, 1 + (n - 1) * 0.012) + Math.min(0.35, wild * 0.015),
    maxAlive: Math.min(CROWD, Math.round((Math.min(20, 6 + Math.floor(n * 0.6)) + Math.min(5, Math.floor(late / 7)) + (wild && Math.min(18, 3 + Math.floor(wild * 0.9)))) * (1 + FRIENDS.alive * extra))),
    haste: Math.min(1.3, 1 + late * 0.01) + (wild && Math.min(1.2, 0.1 + wild * 0.05)), // how much shorter they wait between attacks
    bigs: n < 12 ? 0 : Math.min(0.2, (n - 8) * 0.01) + Math.min(0.15, wild * 0.01), // the chance that one of them is a big one
    burning: wild && Math.min(0.6, 0.18 + wild * 0.03), // the chance that one comes burning, and bursts when it dies
    pack: wild && Math.min(8, 3 + Math.floor(wild / 4)),  // how many arrive together
    zip: 1 + (wild && Math.min(0.6, 0.08 + wild * 0.025)), // how much faster their bullets fly
    gap: Math.max(0.25, 0.9 - n * 0.03) / (1 + FRIENDS.budget * extra), // seconds between arrivals
  };
}

/** Which boss turns up on this wave. Never the one you just had. */
export function pickBoss(last = null, random = Math.random, wave = BOSS_EVERY) {
  const hard = wave >= HARD_FROM ? HARD_BOSSES : [], left = [...BOSSES_ABOUT, ...hard, ...hard].filter((kind) => kind !== last);
  return left[Math.floor(random() * left.length)];
}

/** The enemies of a wave, in the order they arrive. A newcomer always leads its first wave. */
export function waveEnemies(n, random = Math.random, players = 1, theme = null) {
  const known = ROSTER.filter((r) => r.from <= n);
  const open = theme ? known.filter((r) => theme.of[r.kind]).map((r) => ({ ...r, weight: theme.of[r.kind] })) : known;
  const count = {}, limit = Math.min(4, (theme?.most ?? 1) * (1 + Math.max(0, n - 20) * 0.02)) * (1 + (players - 1) * 0.5);
  const list = open.filter((r) => r.from === n).map((r) => r.kind);
  let left = waveSpec(n, players).budget - open.filter((r) => r.from === n).reduce((sum, r) => sum + r.cost, 0);
  for (const kind of list) count[kind] = 1;
  while (left > 0) {
    const may = open.filter((r) => !r.most || (count[r.kind] ?? 0) < r.most * limit);
    let roll = random() * may.reduce((sum, r) => sum + r.weight, 0);
    const pick = may.find((r) => (roll -= r.weight) < 0) ?? may[0];
    list.push(pick.kind); count[pick.kind] = (count[pick.kind] ?? 0) + 1;
    left -= pick.cost;
  }
  return list;
}

/** What each step on the way to the next boss is. */
export function waveTrack(wave) {
  const first = Math.floor((wave - 1) / BOSS_EVERY) * BOSS_EVERY + 1;
  return Array.from({ length: BOSS_EVERY }, (_, i) => {
    const n = first + i;
    return [n % BOSS_EVERY === 0 ? 'boss' : n % GARDEN_EVERY === 0 ? 'garden' : '', n < wave ? 'past' : n === wave ? 'now' : ''].filter(Boolean).join(' ');
  });
}
