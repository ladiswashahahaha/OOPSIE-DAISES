// Everything you can wear, how you earn it, and what you have on. It is all for show: nothing in
// here may change how the game plays. What the hats and scarves look like is in js/costumes.js.
//
// To add one: an entry below, and a drawing in js/costumes.js if it is a hat or a scarf.
// how: [what is counted, how many]. Counted are the kinds of enemies and bosses from the Index, and the ones in HOW.
// secret: shown as "???", without saying how to get it.

const HOW = {
  kills: (n) => `Destroy ${n} enemies`,
  clear: (n) => (n === 1 ? 'Clear the first wave' : `Clear wave ${n}, starting from wave 1`),
  parries: (n) => `Parry ${n} shots`,
  speed: (n) => `Go ${n} km/h`,
  falls: (n) => `Fall off the map ${n} times`,
  daisies: (n) => `Pop ${n} daisies in Practice`,
  gardens: (n) => `Visit The Garden ${n} times`,
  revives: (n) => `Get a friend back up ${n} times`,
  together: (n) => `Clear ${n} waves with friends`,
  zoomy: (n) => `Destroy ${n} of Zoomy McZoomface`, shooty: (n) => `Destroy ${n} of Shooty McShootface`,
  explody: (n) => `Destroy ${n} of Explody McExplodyface`, shieldy: (n) => `Destroy ${n} of Shieldy McShieldface`,
  floaty: (n) => `Destroy ${n} of Floaty McFloatface`, splitty: (n) => `Destroy ${n} of Splitty McSplitface`,
  gardener: () => 'Keep pressing', hunger: () => 'Say its name',
  demolisher: (n) => (n === 1 ? 'Beat The Demolisher' : `Beat The Demolisher ${n} times`),
  devourer: (n) => (n === 1 ? 'Beat The Devourer' : `Beat The Devourer ${n} times`),
  spinny: (n) => `Destroy ${n} of Spinny McSpinface`, seeky: (n) => `Destroy ${n} of Seeky McSeekface`,
  oopsie: () => '???',
  punches: (n) => `Land ${n} punches`,
  nukes: (n) => (n === 1 ? 'Set off an Atom Blossom' : `Set off ${n} Atom Blossoms`),
  duels: (n) => `Take out ${n} opponents in Versus`,
  rounds: (n) => `Win ${n} rounds in Versus`,
  wins: (n) => (n === 1 ? 'Win 7 rounds in one Versus match' : `Win 7 rounds in one Versus match, ${n} times`),
  flawless: () => 'Win 7 rounds in a row in Versus',
};

export const SLOTS = [['hat', 'Hats'], ['scarf', 'Scarves'], ['paint', 'Paint'], ['gun', 'Guns']];
/** The first of each is what everybody starts with. */
export const ITEMS = {
  hat: {
    none: { name: 'Just Petals', line: 'You were born with these.' },
    pot: { name: 'Flower Pot', line: 'Going home is only a matter of balance.', how: ['clear', 3] },
    straw: { name: 'Sun Hat', line: 'A flower that shades itself. Bold.', how: ['daisies', 25] },
    gardener: { name: 'His Hat', line: 'It still smells of sun cream. He did not ask for it back.', how: ['gardener', 1], secret: true },
    cone: { name: 'Stop Cone', line: 'Warns people about the edge. Did not warn you.', how: ['falls', 15] },
    party: { name: 'Party Hat', line: 'It is somebody\'s birthday somewhere.', how: ['kills', 100] },
    propeller: { name: 'Propeller Cap', line: 'Provides no lift. We checked.', how: ['speed', 120] },
    beehive: { name: 'Beehive', line: 'Everyone inside is very happy with the view.', how: ['floaty', 30] },
    tophat: { name: 'Top Hat', line: 'Violence, but make it formal.', how: ['clear', 15] },
    horns: { name: 'Demolition Horns', line: 'Still warm. Mind the door frames.', how: ['demolisher', 1] },
    teeth: { name: 'Second Set of Teeth', line: 'It bit off more than it could chew.', how: ['devourer', 1] },
    crown: { name: 'Crown of Thorns and Petals', short: 'Petal Crown', line: 'Long live the oopsie.', how: ['clear', 30] },
    nest: { name: 'Bird Nest', line: 'You stood still for one second.', how: ['clear', 5] },
    duck: { name: 'Rubber Duck', line: 'It floats in lava. You do not.', how: ['falls', 40] },
    cake: { name: 'Birthday Cake', line: 'The candles were a mistake.', how: ['kills', 1000] },
    glove: { name: 'Sucker Punch', line: 'For when your hands are full.', how: ['punches', 100] },
    disco: { name: 'Disco Ball', line: 'Spinny would have loved this.', how: ['spinny', 30] },
    dish: { name: 'Tracking Dish', line: 'It gets every channel and all of them are you.', how: ['seeky', 30] },
    cloud: { name: 'Mushroom Cloud', line: 'A small one. Practically a pet.', how: ['nukes', 3] },
    cowboy: { name: 'Sheriff\'s Hat', line: 'This island ain\'t big enough for the both of us.', how: ['duels', 10] },
    laurel: { name: 'Winner\'s Wreath', line: 'Leaves on a flower. Very fancy.', how: ['wins', 1] },
    trophy: { name: 'Trophy Cup', line: 'No shelf at home was big enough.', how: ['wins', 10] },
    volcano: { name: 'Pocket Volcano', line: 'Your thoughts, but on the outside.', how: ['clear', 40] },
    planets: { name: 'Center of Everything', short: 'The Center', line: 'It really does all revolve around you.', how: ['clear', 50] },
    halo: { name: 'Broken Halo', line: 'It let you keep this. It seemed relieved.', how: ['oopsie', 1], secret: true },
  },
  scarf: {
    poppy: { name: 'Red Scarf', line: 'The classic. Goes with everything, especially red.' },
    stripes: { name: 'Stripy Scarf', line: 'Stripes make you faster. (They don\'t.)', how: ['clear', 2] },
    hazard: { name: 'Hazard Tape', line: 'Do not cross. Do not wash.', how: ['explody', 25] },
    finish: { name: 'Finish Line', line: 'You keep passing it.', how: ['speed', 90] },
    garland: { name: 'Garland', line: 'Relatives, probably. Don\'t ask.', how: ['gardens', 3] },
    knit: { name: 'Bobble Scarf', line: 'Knitted by a friend with more love than skill.', how: ['together', 5] },
    cape: { name: 'Hero Cape', line: 'For people who hit bullets back.', how: ['parries', 30] },
    intestines: { name: 'Intestines Cape', short: 'Intestines', line: 'It has no use for them now. Still warm. Do not ask whose they were.', how: ['hunger', 1], secret: true },
    ember: { name: 'Ember Scarf', line: 'On fire at the end. That is how you know it\'s good.', how: ['clear', 20] },
    bandana: { name: 'Bandit Bandana', line: 'Nobody will recognise you, giant daisy.', how: ['duels', 3] },
    bunting: { name: 'Party Bunting', line: 'You won some rounds, so here are some flags.', how: ['rounds', 10] },
    banner: { name: 'Victory Banner', line: 'Wave it at people who lost.', how: ['wins', 5] },
    chain: { name: 'Anchor Chain', line: 'Keeps you grounded. In theory.', how: ['shieldy', 30] },
    lights: { name: 'Fairy Lights', line: 'It is always the season for it.', how: ['gardens', 20] },
    boa: { name: 'Feather Boa', line: 'Fabulous, and a fire hazard.', how: ['floaty', 75] },
    wings: { name: 'Leaf Wings', line: 'Still not enough to fly. Keep blasting.', how: ['speed', 160] },
    comet: { name: 'Comet Tail', line: 'Make a wish. Then duck.', how: ['clear', 35] },
  },
  paint: {
    daisy: { name: 'Daisy White', line: 'Fresh out of the flower bed.' },
    rust: { name: 'Rust Bucket', line: 'This is what falling in lava does for your skin.', how: ['falls', 5], colours: { white: '#b5623a', under: '#3b2f2e', glove: '#5a4a44', gold: '#8a9aa0', eye: '#8ff0e0', petal: '#d8a070' } },
    bumble: { name: 'Bumblebee', line: 'Zoomy never saw you coming. You were too yellow.', how: ['zoomy', 40], colours: { white: '#ffc21a', under: '#1f1a24', glove: '#1f1a24', gold: '#2a2430', eye: '#ffffff', petal: '#f4efe4' } },
    midnight: { name: 'Midnight', line: 'Blooms after dark.', how: ['clear', 8], colours: { white: '#3a4686', under: '#191b33', glove: '#252a4e', gold: '#8fd0ff', eye: '#a8e4ff', petal: '#c9d4ff' } },
    gum: { name: 'Bubblegum', line: 'Sweet, sticky and impossible to get rid of.', how: ['splitty', 25], colours: { white: '#ff86bd', under: '#5c2f55', glove: '#8a4a80', gold: '#ffffff', eye: '#ffffff', petal: '#ffd0e6' } },
    moss: { name: 'Overgrown', line: 'Somebody forgot to weed you.', how: ['gardens', 10], colours: { white: '#6f9440', under: '#2c3524', glove: '#4a3b28', gold: '#c49a58', eye: '#e8ff8a', petal: '#dbe6ae' } },
    magma: { name: 'Magma', line: 'Best served at a distance.', how: ['demolisher', 3], colours: { white: '#4a363a', under: '#1d1518', glove: '#2c2024', gold: '#ff6a1a', eye: '#ff7a2a', petal: '#ff8f3a' } },
    venom: { name: 'Venom', line: 'Do not lick.', how: ['devourer', 2], colours: { white: '#5d4284', under: '#21182f', glove: '#33264a', gold: '#9dff3a', eye: '#b6ff4a', petal: '#a8e85a' } },
    gold: { name: 'Solid Gold', line: 'Heavy, soft and completely impractical.', how: ['kills', 2000], colours: { white: '#f0b428', under: '#4a3216', glove: '#6e4a1c', gold: '#fff3c0', eye: '#ffffff', petal: '#ffd860' } },
    blueprint: { name: 'Blueprint', line: 'Still in the planning stage.', how: ['kills', 500], colours: { white: '#2f66d0', under: '#142a5c', glove: '#1d3f8a', gold: '#eaf4ff', eye: '#ffffff', petal: '#cfe4ff' } },
    lobster: { name: 'Lobster', line: 'Hard outside, soft inside, angry throughout.', how: ['shieldy', 25], colours: { white: '#d8321e', under: '#4a1410', glove: '#8a1e14', gold: '#ffc890', eye: '#ffffff', petal: '#ff9a7a' } },
    frog: { name: 'Poison Frog', line: 'Bright colours are nature\'s way of saying no.', how: ['seeky', 40], colours: { white: '#1f86f0', under: '#10141f', glove: '#151a2a', gold: '#ffe01a', eye: '#ffe01a', petal: '#ffe860' } },
    ghost: { name: 'Ghost Flower', line: 'You have fallen enough times to qualify.', how: ['falls', 75], colours: { white: '#a8e8dc', under: '#2c5a60', glove: '#5a9a9c', gold: '#e8fffa', eye: '#eafffa', petal: '#d0fff4' } },
    fallout: { name: 'Fallout', line: 'You glow now. This is fine.', how: ['nukes', 5], colours: { white: '#4a5230', under: '#1a1d12', glove: '#2a2e1c', gold: '#d8ff1a', eye: '#e4ff3a', petal: '#e8ff6a' } },
    panda: { name: 'Panda', line: 'Eats, shoots and leaves.', how: ['duels', 50], colours: { white: '#f6f2ec', under: '#121016', glove: '#17141c', gold: '#17141c', eye: '#ffffff', petal: '#2c2834' } },
    captain: { name: 'Team Captain', line: 'Carries the team. Tells everyone about it.', how: ['wins', 3], colours: { white: '#22306e', under: '#0f1530', glove: '#c8202e', gold: '#ffd23f', eye: '#ffffff', petal: '#ffffff' } },
    mint: { name: 'Mint Condition', line: 'Not a single scratch.', how: ['flawless', 1], colours: { white: '#6fe0b0', under: '#1d5a50', glove: '#f0fff8', gold: '#ffffff', eye: '#ffffff', petal: '#e0fff0' } },
    sunset: { name: 'Sunset', line: 'The last thing they see before bedtime.', how: ['clear', 35], colours: { white: '#ff7a4a', under: '#3c1a5a', glove: '#8a2f7a', gold: '#ffd84a', eye: '#ffe88a', petal: '#ffb03a' } },
    chrome: { name: 'Chrome', line: 'People can check their hair in you.', how: ['clear', 45], colours: { white: '#b8cce0', under: '#28323e', glove: '#5a6c80', gold: '#4fe0ff', eye: '#6fe8ff', petal: '#e4f2ff' } },
    dream: { name: 'Bad Dream', line: 'You woke up like this.', how: ['oopsie', 1], secret: true, colours: { white: '#2b2632', under: '#121016', glove: '#17141c', gold: '#5d5564', eye: '#ff1f3a', petal: '#8a8094' } },
  },
  gun: {
    factory: { name: 'Factory Finish', line: 'As they were made.' },
    tape: { name: 'Held by Tape', line: 'Structural tape. Do not remove.', how: ['clear', 1] },
    candy: { name: 'Candy Cane', line: 'Tastes like gun.', how: ['parries', 10] },
    toy: { name: 'Water Pistol', line: 'Not for ages three and up.', how: ['daisies', 50] },
    camo: { name: 'Leaf Pattern', line: 'Hides the gun. Not the muzzle flash.', how: ['shooty', 40] },
    medic: { name: 'Field Medic', line: 'First, do some harm.', how: ['revives', 3] },
    frost: { name: 'Frostbite', line: 'Keep your tongue away from it.', how: ['clear', 12] },
    magma: { name: 'Molten', line: 'The cracks are normal. Probably.', how: ['demolisher', 1] },
    venom: { name: 'Acid Etched', line: 'It still drips a bit.', how: ['devourer', 1] },
    gold: { name: 'Solid Gold', line: 'Every bullet costs a fortune.', how: ['clear', 25] },
    wood: { name: 'Whittled', line: 'Took all winter. Fires the same.', how: ['gardens', 7] },
    cow: { name: 'Cow Print', line: 'Moo.', how: ['explody', 75] },
    zebra: { name: 'Zebra', line: 'Nobody can agree on which stripes are the paint.', how: ['zoomy', 100] },
    circuit: { name: 'Circuit Board', line: 'Now with 40% more beeping. (No beeping.)', how: ['seeky', 15] },
    china: { name: 'Fine China', line: 'Only for special occasions, like this one.', how: ['parries', 75] },
    warhead: { name: 'Warhead', line: 'The stripes mean stay back. They mean it.', how: ['nukes', 1] },
    comic: { name: 'Comic Book', line: 'POW, and so on.', how: ['duels', 25] },
    checks: { name: 'Victory Lap', line: 'Several laps, actually.', how: ['rounds', 25] },
    trophy: { name: 'Engraved Silver', line: 'It has your name on it. Someone spelled it wrong.', how: ['wins', 10] },
    rainbow: { name: 'Rainbow', line: 'Every colour. We could not decide.', how: ['clear', 40] },
    galaxy: { name: 'Galaxy', line: 'Billions of stars, one trigger.', how: ['clear', 50] },
    dream: { name: 'Nobody\'s Gun', line: 'It was in your hands when you woke up.', how: ['oopsie', 1], secret: true },
  },
};
export const FIRST = Object.fromEntries(SLOTS.map(([slot]) => [slot, Object.keys(ITEMS[slot])[0]]));
const all = SLOTS.flatMap(([slot]) => Object.entries(ITEMS[slot]).map(([id, item]) => ({ slot, id, key: `${slot}:${id}`, ...item })));
export const howTo = ({ how, secret }) => (!how ? 'Yours from the start' : secret ? 'Some things find you, not the other way round' : HOW[how[0]](how[1]));

/** Only what exists. A style can come from an old save or someone else's computer. */
export function cleanStyle(style) {
  return Object.fromEntries(SLOTS.map(([slot]) => { const id = style?.[slot]; return [slot, typeof id === 'string' && Object.hasOwn(ITEMS[slot], id) ? id : FIRST[slot]]; }));
}

const SAVE = 'oopsie-wardrobe';
export class Closet {
  /** progress: from progress.js, which counts enemies. store: localStorage, or anything like it. best: the best wave so far, from before there was a wardrobe. */
  constructor(progress, store, best = 0) {
    Object.assign(this, { progress, store });
    let saved = null;
    try { saved = JSON.parse(store.getItem(SAVE)); } catch { /* storage may be blocked */ }
    this.stats = {};
    for (const what of Object.keys(HOW)) { const n = saved?.stats?.[what]; if (Number.isFinite(n) && n > 0) this.stats[what] = n; }
    this.stats.clear = Math.max(this.stats.clear ?? 0, best - 1);
    this.seen = new Set(Array.isArray(saved?.seen) ? saved.seen : []);
    this.have = new Set(all.filter((i) => this.unlocked(i)).map((i) => i.key));
    this.style = cleanStyle(saved?.style);
    for (const [slot] of SLOTS) if (!this.have.has(`${slot}:${this.style[slot]}`)) this.style[slot] = FIRST[slot];
  }
  save() { try { this.store.setItem(SAVE, JSON.stringify({ stats: this.stats, seen: [...this.seen], style: this.style })); } catch { /* fine */ } }
  count(what) {
    const { counts } = this.progress;
    if (what === 'kills') return Object.values(counts).reduce((a, b) => a + b, 0);
    return counts[what] ?? this.stats[what] ?? 0;
  }
  unlocked({ how }) { return !how || this.count(how[0]) >= how[1]; }
  list(slot) { return all.filter((i) => i.slot === slot); }
  /** What was unlocked since the last time you asked. */
  news() {
    const fresh = all.filter((i) => !this.have.has(i.key) && this.unlocked(i));
    for (const i of fresh) this.have.add(i.key);
    return fresh;
  }
  /** One more of something. */
  add(what) { this.stats[what] = (this.stats[what] ?? 0) + 1; this.save(); return this.news(); }
  /** A new record, if it is one. */
  reach(what, n) { n = Math.floor(n); if (!(n > (this.stats[what] ?? 0))) return []; this.stats[what] = n; this.save(); return this.news(); }
  /** Unlocked, but not looked at yet. */
  get unseen() { return all.filter((i) => i.how && this.have.has(i.key) && !this.seen.has(i.key)); }
  look(item) { if (!this.have.has(item.key) || this.seen.has(item.key)) return; this.seen.add(item.key); this.save(); }
  /** Returns whether you may. */
  wear(item) { if (!this.unlocked(item)) return false; this.style = { ...this.style, [item.slot]: item.id }; this.save(); return true; }
}

// ---------- Gun skins ----------
// A gun is a small picture, and a skin gives each of its pixels another colour. Lights keep theirs, because they mean something.
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** Dark, middle and light, by how bright the pixel was. */
const ramp = (...colours) => { const [a, b, c] = colours.map(hex); return (l) => (l < 0.5 ? mix(a, b, l * 2) : mix(b, c, l * 2 - 1)); };
const noise = (x, y) => { const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return n - Math.floor(n); };
const blobs = (x, y, size) => { // which patch of random patches a pixel is in, and how close to its edge
  let near = [9, 9], id = 0;
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) {
    const cx = Math.floor(x / size) + i, cy = Math.floor(y / size) + j, d = Math.hypot(cx + noise(cx, cy) - x / size, cy + noise(cy, cx + 7) - y / size);
    if (d < near[0]) { near = [d, near[0]]; id = noise(cx + 3, cy); } else if (d < near[1]) near[1] = d;
  }
  return [id, near[1] - near[0]];
};
// metal, colour: ramps for the grey parts and for the coloured ones. over(x, y, light): a ramp to use there instead, or nothing.
const R = {
  tapeA: ramp('#7a6a48', '#d8c48e', '#fff0c4'), white: ramp('#6d6676', '#e2dce4', '#ffffff'), red: ramp('#5c0c16', '#d3222f', '#ff8a8a'),
  dark: ramp('#120e16', '#3a3242', '#7a7088'), ember: ramp('#8a2408', '#ff6a1a', '#ffe07a'),
  bark: ramp('#241008', '#5c3418', '#a87848'), trace: ramp('#5a7a1a', '#c8f04a', '#f4ffc0'), blue: ramp('#0c2468', '#2a5ad0', '#88b0ff'), yolk: ramp('#7a4a04', '#ffc21a', '#fff0a0'),
  dots: ramp('#1c1440', '#ff7a1a', '#ffd890'), engraved: ramp('#3a2408', '#c08a20', '#ffe48a'),
  star: ramp('#c8d8ff', '#f4f8ff', '#ffffff'), nebula: ramp('#4a1060', '#c83ac0', '#ffb0f0'), deep: ramp('#1c1450', '#4a38b0', '#a898ff'), space: ramp('#0a0820', '#221c58', '#6a60b0'),
  rainbow: [['#6a0c18', '#f0303c', '#ffb0a8'], ['#7a3404', '#ff8a1a', '#ffe0a0'], ['#7a5a04', '#ffd83a', '#fffac0'], ['#0c4a1c', '#3ac84a', '#c0ffb0'], ['#0c3a7a', '#2a90f0', '#b0e8ff'], ['#3a1470', '#9a4af0', '#e0c0ff']].map((c) => ramp(...c)),
};
export const SKINS = {
  factory: null,
  tape: { over: (x, y) => { const at = (x + y * 0.35) % 17; return at < 6 ? R.tapeA : null; } },
  candy: { metal: R.white, colour: ramp('#1c6a4a', '#48d8a0', '#d0fff0'), over: (x, y) => ((x + y) % 10 < 5 ? R.red : null) },
  toy: { metal: ramp('#0c5a78', '#2ac0f0', '#c8f6ff'), colour: ramp('#a83c06', '#ff8a1a', '#ffe08a') },
  camo: { colour: ramp('#3b2818', '#8a6238', '#d0a468'), over: (x, y, metal) => { if (!metal) return null; const [id] = blobs(x, y, 6); return id < 0.33 ? ramp('#1c2c16', '#44702a', '#8cc050') : id < 0.66 ? ramp('#16240f', '#2c4a20', '#5a8a3a') : ramp('#3c4418', '#96a040', '#dce28a'); } },
  medic: { metal: R.white, colour: R.red, over: (x, y) => { const u = Math.floor(x % 22) - 6, v = y - 9; return Math.abs(u) + Math.abs(v) < 4 && (Math.abs(u) < 1 || Math.abs(v) < 1) ? R.red : null; } },
  frost: { metal: ramp('#2c5a8a', '#8ad0f0', '#ffffff'), colour: ramp('#5a7ab0', '#d0ecff', '#ffffff') },
  magma: { metal: R.dark, colour: R.ember, over: (x, y) => (blobs(x, y, 7)[1] < 0.12 ? R.ember : null) },
  venom: { metal: ramp('#1e1430', '#5d4284', '#b090e0'), colour: ramp('#2c5a10', '#8ae82a', '#eaffb0'), over: (x, y) => { const [id, edge] = blobs(x, y, 9); return id > 0.72 && edge > 0.25 ? ramp('#2c5a10', '#8ae82a', '#eaffb0') : null; } },
  gold: { metal: ramp('#6a3c08', '#e8a820', '#fff6c0'), colour: ramp('#4a0a3a', '#c02a6a', '#ffb0d0') },
  wood: { metal: ramp('#3c2010', '#9a6434', '#e0b070'), colour: ramp('#1f3a14', '#5a9a34', '#c0e88a'), over: (x, y, metal) => (metal && Math.sin(y * 1.9 + Math.sin(x * 0.16) * 2.6) > 0.72 ? R.bark : null) },
  cow: { metal: R.white, colour: ramp('#8a3a50', '#f090a8', '#ffd8e0'), over: (x, y) => (blobs(x, y, 8)[0] < 0.42 ? R.dark : null) },
  zebra: { metal: R.white, colour: ramp('#0f5a50', '#22c8a8', '#c0fff0'), over: (x, y, metal) => (metal && Math.sin(x * 0.95 + Math.sin(y * 0.5) * 1.9) > 0.1 ? R.dark : null) },
  circuit: {
    metal: ramp('#06281c', '#0f6a44', '#4ac088'), colour: ramp('#6a4a10', '#e0b040', '#fff0b0'),
    over: (x, y, metal) => { if (!metal) return null; const lane = Math.floor(y / 4), at = Math.floor(noise(lane, 5) * 9), on = noise(lane, Math.floor((x + at) / 9)) < 0.62; return on && y % 4 === 1 ? R.trace : on && (x + at) % 9 === 0 && y % 4 > 1 ? R.trace : null; },
  },
  china: { metal: ramp('#7a8aa8', '#e8eef8', '#ffffff'), colour: ramp('#0c2468', '#2a5ad0', '#a8c8ff'), over: (x, y, metal) => { if (!metal) return null; const u = (x % 12) - 5.5, v = (y % 12) - 5.5, r = Math.hypot(u, v), a = Math.atan2(v, u); return Math.abs(r - 2.2 - Math.cos(a * 5) * 1.4) < 0.75 ? R.blue : null; } },
  warhead: { metal: ramp('#2c3420', '#66743c', '#b4c080'), colour: ramp('#8a1408', '#f03a1a', '#ffb090'), over: (x, y, metal) => { const at = x % 34; return metal && at > 10 && at < 24 ? ((x + y) % 7 < 4 ? R.yolk : R.dark) : null; } },
  comic: { metal: ramp('#1c1440', '#ffd21a', '#fff8c0'), colour: ramp('#5a0a2a', '#f02a50', '#ffc0cc'), over: (x, y, metal) => (metal && (x + (Math.floor(y / 3) % 2) * 2) % 4 < 2 && y % 3 < 2 ? R.dots : null) },
  checks: { metal: R.white, colour: ramp('#7a0c14', '#e02a34', '#ffb0b0'), over: (x, y, metal) => (metal && (Math.floor(x / 4) + Math.floor(y / 4)) % 2 ? R.dark : null) },
  trophy: { metal: ramp('#3a4458', '#b8c4d8', '#ffffff'), colour: ramp('#6a3c08', '#e8a820', '#fff6c0'), over: (x, y, metal) => (metal && Math.abs(Math.sin(x * 0.42) * 3 - ((y % 11) - 5)) < 0.7 ? R.engraved : null) },
  rainbow: { over: (x, y) => R.rainbow[Math.floor((x + y * 0.6) / 5) % 6] },
  galaxy: { colour: ramp('#0a4a6a', '#3ae0ff', '#e0ffff'), over: (x, y, metal) => { if (!metal) return null; if (noise(x, y) > 0.955) return R.star; const n = Math.sin(x * 0.17 + Math.sin(y * 0.31) * 1.7) + Math.sin(y * 0.4 - x * 0.09); return n > 0.7 ? R.nebula : n > -0.4 ? R.deep : R.space; } },
  dream: { metal: ramp('#08060a', '#26212c', '#665e70'), colour: ramp('#4a0410', '#ff1f3a', '#ffb0b8') },
};
/** The paint of a special gun: dark metal stays dark, everything else gets its three colours. */
export function repaint(tint, r, g, b) {
  const most = Math.max(r, g, b), light = Math.min(1, (0.3 * r + 0.59 * g + 0.11 * b) / 235), metal = most < 40 || (most - Math.min(r, g, b)) / most < 0.32;
  return (metal && light < 0.42 ? R.dark : ramp(...tint))(Math.min(1, light * 1.25 + 0.08));
}
/** The new colour of a pixel, as [r, g, b] from 0 to 255. x and y: its place in the gun's own picture. */
export function reskin(id, x, y, [r, g, b]) {
  const s = SKINS[id];
  if (!s) return [r, g, b];
  const most = Math.max(r, g, b), light = Math.min(1, (0.3 * r + 0.59 * g + 0.11 * b) / 235), metal = most < 40 || (most - Math.min(r, g, b)) / most < 0.32;
  const by = s.over?.(x, y, metal) ?? (metal ? s.metal : s.colour);
  return by ? by(light) : [r, g, b];
}
