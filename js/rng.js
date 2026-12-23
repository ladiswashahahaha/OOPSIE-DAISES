// Seeded random numbers: the same seed text always builds the same map.
export function makeRng(seedText) {
  let h = 1779033703 ^ seedText.length;
  for (let i = 0; i < seedText.length; i++) {
    h = Math.imul(h ^ seedText.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + next() * (hi - lo),
    int: (n) => Math.floor(next() * n),
    pick: (list) => list[Math.floor(next() * list.length)],
    shuffle(list) {
      const out = list.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}

const FIRST = ['wobbly', 'soggy', 'grumpy', 'bouncy', 'sneaky', 'dizzy', 'crispy', 'fancy', 'sleepy', 'spicy', 'giddy', 'lumpy'];
const SECOND = ['teapot', 'pickle', 'badger', 'waffle', 'turnip', 'goose', 'noodle', 'muffin', 'cactus', 'walrus', 'pudding', 'daisy'];

export function randomSeedName(random = Math.random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  return `${pick(FIRST)}-${pick(SECOND)}-${Math.floor(random() * 100)}`;
}
