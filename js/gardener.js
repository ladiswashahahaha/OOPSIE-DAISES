// What the gardener from Tel Aviv says in The Garden and in the opening scene, and when.
// He is proud of where he comes from, so every line he has gets there in the end; a test checks it.
// In between he whistles, see whistle.js.
// No sound or page elements in here: garden.js and opening.js show `text`.
import { Whistle } from './whistle.js';

export const LINES = {
  hello: [
    'Shalom! I water, you shoot. In Tel Aviv we call this teamwork.', 'You made it! Sit, drink something. In Tel Aviv nobody grows on an empty stomach.',
    'Look who is back. You look tired. You need one week in Tel Aviv.', 'Ah, my favourite daisy! And I have met daisies. In Tel Aviv we have several.',
  ],
  chat: [
    'I am from Tel Aviv, did I mention?', 'Nice sunset. In Tel Aviv it comes with a beach.', 'This soil is good. Not Tel Aviv good. But good.',
    'In Tel Aviv I once found a parking spot. They wrote a song about me.', 'You know what goes well with bullets? Hummus. Ask anyone in Tel Aviv.',
    'Too many explosions here. In Tel Aviv the loudest thing is the paddle ball on the beach.', 'I came for one weekend. My plants in Tel Aviv think I am dead.',
    'Is it hot in here or am I just from Tel Aviv?', 'My cousin has a balcony in Tel Aviv. Three tomatoes. He calls it a farm.', 'I had a scooter in Tel Aviv. Then I had half a scooter.',
    'In Tel Aviv even the cats have a favourite cafe.', 'You want an iced coffee? Me too. The nearest one is in Tel Aviv.', 'Fig trees on every street in Tel Aviv. Look up, or wear a hat.',
    'I tried not to talk about Tel Aviv today. It was a hard four seconds.', 'Rent here is free? In Tel Aviv this room is a penthouse.', 'Sabich! Aubergine, egg, bread. One bite and you live in Tel Aviv now.',
    'I sent my mother a postcard of this place. She framed the stamp. Greetings from Tel Aviv.', 'Winter in Tel Aviv is one Tuesday.', 'The boss is big, yes. You have not seen the queue at my bakery in Tel Aviv.',
    'I water at sunrise. In Tel Aviv that is when people go home.', 'They say a garden is never finished. Same as the roadworks in Tel Aviv.', 'Flip-flops are safety shoes. In Tel Aviv, at least.',
  ],
  body: ['Very nice! In Tel Aviv you would be on a poster.', 'Now you are beach ready. Tel Aviv beach, the serious one.', 'Strong! Like a fig tree in Tel Aviv, you break the pavement.'],
  weapon: ['A bit much, no? In Tel Aviv I used a garden hose.', 'Shiny. My scooter in Tel Aviv had one of those.', 'That will scare the pigeons. Not the ones from Tel Aviv, though.'],
  equipment: ['I saw this at the market in Tel Aviv. Half the price.', 'Good choice! My neighbour in Tel Aviv has two.', 'Careful with that. Long story. It starts in Tel Aviv.'],
  swap: ['Swapping? At the flea market in Tel Aviv you would get a lamp with it.', 'The old one was fine. But new is new, we say in Tel Aviv.'],
  ready: ['Go, go! And if you see the sea, turn left. Tel Aviv!', 'Done already? In Tel Aviv we would still be looking for parking.'],
  poked: ['Hey! That is my good side! I got it in Tel Aviv.', 'You press me like a lift button in Tel Aviv. It does not come faster.', 'Stop, I am ticklish! Everybody in Tel Aviv knows this.'],
  // Somebody won't leave him alone, and it gets worse every time.
  cross: ['Enough now. In Tel Aviv I would have said it louder.', 'I am asking nicely. This is the nice voice. Ask Tel Aviv.', 'Hands off the pot. It is from Tel Aviv and so is my temper.'],
  angry: ['STOP IT. They heard that in Tel Aviv.', 'I left Tel Aviv for some peace and quiet. This is not it.', 'You want to see why I had to leave Tel Aviv? Do you?'],
  livid: ['ONE MORE TIME. The last one who did that in Tel Aviv is compost.', 'I am counting to three. In Tel Aviv nobody ever heard me say three.'],
  // After you beat him. He is a little ashamed.
  sorry: ['Take my watering can. Please. I have another one in Tel Aviv.', 'Shalom. We do not talk about it. Not here, not in Tel Aviv.', 'I got a little angry. Tel Aviv, sorry. You, also sorry.', 'My head hurts. You hit like a bus in Tel Aviv.'],
  flinch: ['AH! Sorry. Sorry! Whatever you need. Tel Aviv style, on the house.', 'Not the face! It is the only one they had in Tel Aviv.', 'Yes! Good morning! Very nice clicking. Tel Aviv quality.'],
  arrive: ['Parking! Right by the door! In Tel Aviv this never happens.', 'Sorry, sorry, traffic. All the way from Tel Aviv.', 'Good morning! In Tel Aviv we water before the coffee.'],
  grown: ['Look at that! Big, like in Tel Aviv!', 'Beautiful. I will send a photo to Tel Aviv.', 'And they said nothing grows outside Tel Aviv!'],
};
const PER_WORD = 0.16, STAYS = 3.4;  // seconds
const QUIET = [16, 28];              // seconds before he says something by himself, from and to
const TUNES = [9, 17];               // and before he whistles his tune again. The first time comes sooner
const POKES = 4, POKE_TIME = 3.5;    // this many presses in this many seconds is too many

/**
 * How angry he is. Every press counts, whoever does it, and he cools down again if you let him. at: how many presses
 * it takes to make him cross, angry, livid, and then something else. cools: presses he forgives a second.
 */
export const TEMPER = { at: [4, 8, 12, 17], cools: 0.5, again: 1.3 };
const MOODS = [null, 'cross', 'angry', 'livid'];
export class Temper {
  constructor() { this.calm(); }
  calm() { this.heat = 0; this.last = 0; this.level = 0; }
  /** One more press, at this many seconds. Returns true when he has gone up a step: `level` 4 is too far. */
  poke(now) {
    this.heat = Math.max(0, this.heat - (now - this.last) * TEMPER.cools) + 1; this.last = now;
    const level = TEMPER.at.filter((n) => this.heat >= n).length, up = level > this.level;
    this.level = level;
    return up;
  }
}

export class Gardener {
  /** speak(): makes one syllable. note: one note of his whistle, see whistle.js. */
  constructor(speak, random = Math.random, note = () => {}) { this.tune = new Whistle(note); this.speak = speak; this.random = random; this.used = {}; this.hush(); }
  hush() { this.tune.stop(); this.tuneWait = 2; this.words = []; this.said = 0; this.clock = 0; this.left = 0; this.wait = QUIET[0]; this.pokes = []; this.time = 0; this.level = 0; }
  /** Says something for this moment. He goes through all his lines before he repeats one. */
  say(moment) {
    const all = LINES[moment];
    let used = this.used[moment] ??= [];
    if (used.length >= all.length) used = this.used[moment] = used.slice(-1); // never the same line twice in a row
    const open = all.filter((l) => !used.includes(l)), line = open[Math.floor(this.random() * open.length)];
    used.push(line);
    this.tune.stop(); // nobody does both
    this.words = line.split(' '); this.said = 0; this.clock = 0;
    this.left = this.words.length * PER_WORD + STAYS;
    this.wait = QUIET[0] + this.random() * (QUIET[1] - QUIET[0]);
    return line;
  }
  /** Somebody made him this angry (see Temper). */
  mind(level) { this.level = level; if (MOODS[level]) { this.said0 = this.time; this.say(MOODS[level]); } }
  /** Pressed while he may lose his temper: the angrier, the less he chats. */
  nag() { if (!MOODS[this.level]) return this.say('chat'); if (this.time - this.said0 > TEMPER.again) this.mind(this.level); return null; }
  /** Somebody pressed him. */
  poke() {
    this.pokes = [...this.pokes.filter((t) => this.time - t < POKE_TIME), this.time];
    if (this.pokes.length < POKES) return this.say('chat');
    this.pokes = [];
    return this.say('poked');
  }
  /** What he has said of the line so far. */
  get text() { return this.left > 0 ? this.words.slice(0, this.said).join(' ') : ''; }
  get talking() { return this.left > 0 && this.said < this.words.length; }
  /** chatty: whether he may start by himself. */
  step(dt, chatty = false) {
    this.time += dt;
    if (this.left > 0) {
      this.left -= dt; this.clock += dt;
      while (this.said < this.words.length && this.clock >= this.said * PER_WORD) { this.said++; this.speak(); }
    } else if (this.tune.on) this.tune.step(dt);
    else if (chatty && (this.wait -= dt) <= 0) this.say('chat');
    else if (chatty && !this.level && (this.tuneWait -= dt) <= 0) { this.tuneWait = TUNES[0] + this.random() * (TUNES[1] - TUNES[0]); this.tune.start(); }
  }
}
