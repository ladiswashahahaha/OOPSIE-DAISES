// The story: pages somebody left behind when the fortress was abandoned. No page elements in here.
// They are read in this order. how: 'start' comes with your first run, 'found' lies in an arena,
// 'boss' is what a boss was sitting on, and 'end' arrives when you have all the others.
// secret: not counted and not hinted at, only there once you have it.
// photo: 'player', 'daisy', 'fortress' or a kind from the Index.
export const PAGES = [
  {
    id: 'grew', how: 'start', title: 'If you can read this, you grew', from: 'Taped to a flowerpot', photo: 'player',
    text: ['You are a gardening machine with a daisy for a face. That was an accident, but a good one.', 'The other machines have gone wrong and nobody is left to tell them off. There are three guns in the shed. I hid the rest of the story. Look for the white lights.', 'Love, Poppy (7)'],
  },
  {
    id: 'welcome', how: 'found', title: 'Welcome to the fortress', from: 'Sign by the front gate', photo: 'fortress',
    text: ['The sun is old, but the Lantern in the middle keeps everybody warm!', 'Please wipe your feet. Please do not climb the Lantern. Please stop asking how it works. We do not know either.'],
  },
  {
    id: 'meeting1', how: 'found', title: 'Naming Committee, meeting 1', from: 'Written in crayon', photo: 'zoomy',
    text: ['Here today: Poppy (7), Basil (6) and Fern (8).', 'The parcel machine is now Zoomy McZoomface. The camera is Shooty McShootface, because it shoots photos. It will never shoot anything else.', 'Then we ran out of biscuits.'],
  },
  {
    id: 'meeting9', how: 'found', title: 'Naming Committee, meeting 9', from: 'Written in better crayon', photo: 'explody',
    text: ['Explody McExplodyface does the fireworks at birthdays. Shieldy McShieldface keeps the draught out.', 'The grown-ups asked if the names could be more serious. The grown-ups are not on the committee.'],
  },
  {
    id: 'drill', how: 'found', title: 'Work order: one drill', from: 'Pinned up in the cellar', photo: 'fortress',
    text: ['The Lantern is getting dim. Send the big drill down to find it more heat.', 'Its orders are to dig until it is warm. We will write the rest of its orders later.', 'Later: we forgot.'],
  },
  {
    id: 'seeds', how: 'found', title: 'Somebody spilled the seeds', from: 'Garden diary, Tuesday', photo: 'daisy',
    text: ['A whole box of daisy seeds. Half of them went into the drill, just before it left. The other half went down the neck of the gardening machine.', 'The somebody said "oopsie" and was not sorry.'],
  },
  {
    id: 'bloom', how: 'found', title: 'It has a face now', from: 'Garden diary, spring', photo: 'player',
    text: ['The gardening machine has flowered. It has stopped waiting for orders and does what it likes, which none of the others can.', 'Poppy gave it her red scarf. The committee held a vote, and its name is Oopsie Daisy.'],
  },
  {
    id: 'stairs', how: 'found', title: 'About the cellar stairs', from: 'Note to the caretaker', photo: 'fortress',
    text: ['They are not broken. They are missing.', 'So is the cellar. The drill has not reported in for a month, but at night we can hear it chewing.'],
  },
  {
    id: 'letter', how: 'found', title: 'To the Demolition Department', from: 'Copy of a letter', photo: 'fortress',
    text: ['Something has eaten the ground under our fortress. Please knock it down before it falls on us.', 'That is one (1) fortress. Somebody will be standing by to tell your machine when to stop.'],
  },
  {
    id: 'orders', how: 'found', title: 'Orders for all machines', from: 'Stamped, then stamped again', photo: 'shooty',
    text: ['Everybody is leaving on the boats today. Machines stay here.', 'Let nobody in until we are back. A list of who counts as somebody will follow. It should only be a few days.'],
  },
  {
    id: 'whistle', how: 'boss', boss: 'demolisher', title: 'The stop whistle', from: 'Written on the last boat', photo: 'demolisher',
    text: ['The fortress was down by noon. The Demolisher did not stop. It took the walls, then the hill, then the road we had come by.', 'The man with the stop whistle is sitting next to me. He left the whistle on the wall.'],
  },
  {
    id: 'lost', how: 'found', title: 'Lost property', from: 'Printed by a machine, over and over', photo: 'seeky',
    text: ['FOUND: 412 umbrellas. FOUND: 9 left shoes. FOUND: 1 whistle, flat.', 'NOT FOUND: everybody. STILL LOOKING. WILL BE SO HAPPY WHEN IT FINDS SOMEBODY.'],
  },
  {
    id: 'pieces', how: 'found', title: 'The pieces never fell', from: 'Postcard from Basil', photo: 'fortress',
    text: ['You can see it from the boat. The bits of the fortress just hang there round the Lantern, as if it will not let go of them.', 'Every night they are in a different order. Fern thinks it is trying to remember how we went.'],
  },
  {
    id: 'dark', how: 'boss', boss: 'devourer', title: 'What happened to the other seeds', from: 'Scratched inside a drill casing', photo: 'devourer',
    text: ['Nothing grew in the drill. It was too dark down there. But it still opens its jaws like petals and turns them upwards, the way a flower looks for the sun.', 'We told it to find something warm. It is still looking. You are warm.'],
  },
  {
    id: 'garden', how: 'found', title: 'How to look after The Garden', from: 'Painted inside the shutter', photo: 'daisy',
    text: ['The Garden knows what to do. When an Oopsie Daisy breaks, it grows the next one. There are plenty of seeds.', 'If one comes up without a body, put it outside in a pot. It will be angry about it.'],
  },
  {
    id: 'home', how: 'end', title: 'Postcard from Poppy (41)', from: 'The stamp is a daisy', photo: 'player',
    text: ['We can see the Lantern from here at night. Now and then something small and white goes past it, much too fast, and another light goes out behind it. So you grew.', 'We are fixing up the boats. It may take a while. Keep the Lantern safe until we are home.', 'P.S. The committee says sorry about the names. The committee is lying.'],
  },
  {
    id: 'first', how: 'boss', boss: 'oopsie', secret: true, title: 'The first one', from: 'Folded very small, never sent', photo: 'oopsie',
    text: ['There was one before you. It grew in winter and we were so proud. Then it broke, and nobody knew The Garden needed a week. We planted you on top of it.', 'It still thinks it is on duty. If you ever meet it, please do not laugh at its scarf. That was mine too.', 'Tell it that it can stop now. Sorry. Love, Poppy'],
  },
];
const byId = Object.fromEntries(PAGES.map((p) => [p.id, p]));
const SAVE = 'oopsie-story';

/** Which pages you have, remembered between visits. */
export class Story {
  /** store: localStorage, or anything like it. */
  constructor(store) {
    this.store = store; this.found = new Set(); this.read = new Set();
    try {
      const saved = JSON.parse(store.getItem(SAVE)) ?? {};
      for (const list of ['found', 'read']) if (Array.isArray(saved[list])) for (const id of saved[list]) if (byId[id]) this[list].add(id);
    } catch { /* storage may be blocked */ }
  }
  save() { try { this.store.setItem(SAVE, JSON.stringify({ found: [...this.found], read: [...this.read] })); } catch { /* fine */ } }
  has(id) { return this.found.has(id); }
  /** How many of the pages you know about, and how many of those you have. */
  get count() { const open = PAGES.filter((p) => !p.secret); return { have: open.filter((p) => this.has(p.id)).length, all: open.length }; }
  /** The page that lies in the arena next, or null when you have them all. */
  get next() { return PAGES.find((p) => p.how === 'found' && !this.has(p.id)) ?? null; }
  /** Pages you have but never opened in the menu. */
  get unread() { return PAGES.filter((p) => this.has(p.id) && !this.read.has(p.id)); }
  /** Adds a page. Returns the new pages: none, that one, or that one and the ending. */
  add(id) {
    if (!byId[id] || this.has(id)) return [];
    const news = [byId[id]];
    this.found.add(id);
    const end = PAGES.find((p) => p.how === 'end');
    if (!this.has(end.id) && PAGES.every((p) => p === end || p.secret || this.has(p.id))) { this.found.add(end.id); news.push(end); }
    this.save();
    return news;
  }
  /** What a boss was sitting on. */
  beaten(kind) { const page = PAGES.find((p) => p.boss === kind); return page ? this.add(page.id) : []; }
  open(id) { if (this.has(id) && !this.read.has(id)) { this.read.add(id); this.save(); } }
}

const NEAR = 25; // it never appears closer than this, so you have to go and get it
/**
 * Puts one page in the arena each wave, until you have found them all.
 * A page that you leave lying there stays until you move to another arena.
 */
export class PageDrop {
  constructor(story) { this.story = story; this.clear(); }
  clear() { this.at = null; this.wave = 0; }
  /** reach(spot): whether you can walk there. */
  begin(wave, map, player, reach = () => true, random = Math.random) {
    if (this.wave === wave) return;
    this.wave = wave;
    if (this.at || map.boss || !this.story.next) return;
    const far = map.spots.filter((s) => Math.hypot(s.x - player.x, s.z - player.z) > NEAR && reach(s));
    if (far.length) { const s = far[Math.floor(random() * far.length)]; this.at = { x: s.x, y: s.y + 1.2, z: s.z }; }
  }
  /** Returns the new pages if the player just picked it up. */
  step(player) {
    if (!this.at) return [];
    const { at } = this, up = Math.max(player.y, Math.min(player.y + player.height, at.y)) - at.y;
    if (Math.hypot(player.x - at.x, up, player.z - at.z) > 2.2) return [];
    this.at = null;
    return this.story.add(this.story.next.id);
  }
}
