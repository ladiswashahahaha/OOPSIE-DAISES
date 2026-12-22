// What each wave holds and how the difficulty climbs. Change numbers here to retune the mode.
export const BOSS_EVERY = 10;
export const GARDEN_EVERY = 2; // the Garden opens after every second wave
export const BOSSES_ABOUT = ['demolisher', 'devourer', 'landlord', 'overseer']; // any of them can turn up on any boss wave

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
];

/** How much more every extra player brings with them: more enemies, a bit tougher, and much tougher bosses. */
export const FRIENDS = { budget: 0.65, alive: 0.35, health: 0.15, boss: 0.75 };

/** Everything about wave n. Health and damage never stop growing; the rest levels off. */
export function waveSpec(n, players = 1) {
  const extra = players - 1;
  return {
    n,
    boss: n % BOSS_EVERY === 0,
    bossLevel: Math.ceil(n / BOSS_EVERY),
    budget: (4 + n * 1.8) * (1 + FRIENDS.budget * extra),
    bossHealth: 1 + FRIENDS.boss * extra,
    health: (1 + (n - 1) * 0.05) * (1 + FRIENDS.health * extra),
    damage: 1 + (n - 1) * 0.035,
    speed: Math.min(1.35, 1 + (n - 1) * 0.012),
    maxAlive: Math.round(Math.min(20, 6 + Math.floor(n * 0.6)) * (1 + FRIENDS.alive * extra)),
    gap: Math.max(0.25, 0.9 - n * 0.03) / (1 + FRIENDS.budget * extra), // seconds between arrivals
  };
}

/** Which boss turns up next. Never the one you just had. */
export function pickBoss(last = null, random = Math.random) {
  const left = BOSSES_ABOUT.filter((kind) => kind !== last);
  return left[Math.floor(random() * left.length)];
}

/** The enemies of a wave, in the order they arrive. A newcomer always leads its first wave. */
export function waveEnemies(n, random = Math.random, players = 1) {
  const open = ROSTER.filter((r) => r.from <= n);
  const total = open.reduce((sum, r) => sum + r.weight, 0);
  const list = open.filter((r) => r.from === n).map((r) => r.kind);
  let left = waveSpec(n, players).budget - open.filter((r) => r.from === n).reduce((sum, r) => sum + r.cost, 0);
  while (left > 0) {
    let roll = random() * total;
    const pick = open.find((r) => (roll -= r.weight) < 0) ?? open[0];
    list.push(pick.kind);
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
